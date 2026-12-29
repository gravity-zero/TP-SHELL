import { timingSafeEqual } from 'crypto';
import { Router } from 'express';
import { config } from '../config';
import { requireStudent } from '../middleware';
import { runExercises } from '../service/ExerciseRunner';
import { IConnectionInfo } from '../types';
import { ApiError } from '../utility/ApiError';
import { mailEnabled, sendMagicLink } from '../utility/Email';
import { IStudentToken, signToken, verifyToken } from '../utility/JWT';
import { findOrCreateUser, findUserByEmail, getGroup, saveConnectionInfo, userExists } from '../utility/repository';
import * as v from '../utility/validate';

const TOKEN_LIFETIME = 30 * 24 * 3600;
const MAGIC_LIFETIME = 30 * 60;

/** Un nom d'hôte ou une IP, rien d'autre (pas d'espace, pas d'option glissée dans le champ). */
const HOST = /^[a-zA-Z0-9]([a-zA-Z0-9.:-]{0,253}[a-zA-Z0-9])?$/;
const USERNAME = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,63}$/;

/** Les corrections en cours : une seule à la fois par élève. */
const running = new Set<number>();

function sameCode(given: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(config.registerCode);
  return a.length === b.length && timingSafeEqual(a, b);
}

function parseConnection(body: Record<string, unknown>): IConnectionInfo | undefined {
  if (body.name === undefined && body.test === undefined) return undefined;

  if (body.name !== 'ssh' && body.name !== 'sgbdr') {
    throw new ApiError(400, 'validation/failed', 'name : "ssh" ou "sgbdr" attendu');
  }
  const test = v.object(body.test, 'test');

  const username = v.text(test.username, 'test.username', 64);
  if (!USERNAME.test(username)) throw new ApiError(400, 'validation/failed', "test.username : nom d'utilisateur invalide");

  if (body.name === 'ssh') {
    const host = v.text(test.host, 'test.host');
    if (!HOST.test(host)) throw new ApiError(400, 'validation/failed', "test.host : nom d'hôte ou adresse IP attendu");
    return {
      type: 'ssh',
      host,
      port: test.port === undefined || test.port === '' ? 22 : v.integer(test.port, 'test.port', 1, 65535),
      username,
      password: null,
    };
  }

  const host = test.host === undefined || test.host === '' ? '127.0.0.1' : v.text(test.host, 'test.host');
  if (!HOST.test(host)) throw new ApiError(400, 'validation/failed', "test.host : nom d'hôte ou adresse IP attendu");
  if (typeof test.password !== 'string' || test.password.length > 255) {
    throw new ApiError(400, 'validation/failed', 'test.password : texte attendu');
  }
  return {
    type: 'sgbdr',
    host,
    port: test.port === undefined || test.port === '' ? 3306 : v.integer(test.port, 'test.port', 1, 65535),
    username,
    password: test.password,
  };
}

export const studentRouter = Router();

/**
 * Inscription (ou reconnexion) d'un élève.
 * - Si l'envoi d'email est configuré : un lien de connexion part à son adresse,
 *   et la réponse est { "sent": true }.
 * - Sinon : la réponse contient directement le jeton d'accès.
 */
studentRouter.post('/user/register', async (req, res) => {
  const body = v.object(req.body);
  const email = v.email(body.email);
  const fullName = v.text(body.full_name, 'full_name');
  const code = v.text(body.code, 'code');
  const groupId = body.group_id === undefined ? 1 : v.integer(body.group_id, 'group_id', 1, 1_000_000);

  if (!sameCode(code)) throw new ApiError(403, 'auth/invalid-code', "Code d'inscription invalide");
  if (!(await getGroup(groupId))) throw new ApiError(404, 'sql/not-found', "Ce parcours n'existe pas");

  const userId = await findOrCreateUser(email, fullName);
  const payload: IStudentToken = { userId, groupId };

  if (mailEnabled()) {
    // Le jeton est placé après le # : le navigateur ne l'envoie pas au serveur, il ne finit donc pas dans les journaux.
    const link = `${config.publicUrl}/#jwt=${encodeURIComponent(signToken(payload, 'magic', MAGIC_LIFETIME))}`;
    try {
      await sendMagicLink(email, fullName, link);
    } catch (err: any) {
      console.error("Envoi d'email impossible :", err?.message || err);
      throw new ApiError(502, 'mail/failed', "L'email n'a pas pu être envoyé, prévenez l'administrateur");
    }
    res.json({ sent: true });
    return;
  }

  res.json({
    access: signToken(payload, 'student', TOKEN_LIFETIME),
    expires_in: TOKEN_LIFETIME,
  });
});

/**
 * Reconnexion d'un élève déjà inscrit : { "email": "..." }. Un nouveau lien part à
 * son adresse, sans redemander le code d'inscription (aucun email ne peut partir
 * vers une adresse qui ne s'est pas déjà inscrite avec le code).
 * La réponse est la même que l'adresse soit connue ou non, pour ne pas révéler qui est inscrit.
 */
studentRouter.post('/auth/link', async (req, res) => {
  const body = v.object(req.body);
  const email = v.email(body.email);
  const groupId = body.group_id === undefined ? 1 : v.integer(body.group_id, 'group_id', 1, 1_000_000);

  if (!mailEnabled()) {
    throw new ApiError(400, 'mail/disabled', "La reconnexion par email n'est pas disponible : réinscrivez-vous avec le code d'inscription");
  }

  const user = await findUserByEmail(email);
  if (user && (await getGroup(groupId))) {
    const payload: IStudentToken = { userId: user.id, groupId };
    const link = `${config.publicUrl}/#jwt=${encodeURIComponent(signToken(payload, 'magic', MAGIC_LIFETIME))}`;
    try {
      await sendMagicLink(email, user.full_name, link);
    } catch (err: any) {
      console.error("Envoi d'email impossible :", err?.message || err);
      throw new ApiError(502, 'mail/failed', "L'email n'a pas pu être envoyé, prévenez l'administrateur");
    }
  }

  res.json({ sent: true });
});

/** Echange le jeton du lien reçu par email contre un jeton d'accès : { "jwt": "..." } */
studentRouter.post('/auth/login', async (req, res) => {
  const body = v.object(req.body);
  const magic = v.text(body.jwt, 'jwt', 2000);

  let payload: IStudentToken;
  try {
    const decoded = verifyToken<IStudentToken>(magic, 'magic');
    payload = { userId: decoded.userId, groupId: decoded.groupId };
  } catch {
    throw new ApiError(401, 'auth/invalid-magic-link-token', 'Lien invalide ou expiré, recommencez l\'inscription');
  }

  if (!Number.isInteger(payload.userId) || !(await userExists(payload.userId))) {
    throw new ApiError(401, 'auth/invalid-magic-link-token', 'Lien invalide ou expiré, recommencez l\'inscription');
  }

  res.json({
    access: signToken(payload, 'student', TOKEN_LIFETIME),
    expires_in: TOKEN_LIFETIME,
  });
});

/**
 * Lancer la correction. Le corps peut contenir des informations de connexion
 * à enregistrer avant de corriger :
 *   { "name": "ssh",   "test": { "host": "...", "username": "...", "port": 22 } }
 *   { "name": "sgbdr", "test": { "username": "...", "password": "...", "host": "127.0.0.1", "port": 3306 } }
 * Un corps vide relance simplement la correction.
 */
studentRouter.post('/production/exercise', requireStudent, async (req, res) => {
  const { userId, groupId } = res.locals.student as IStudentToken;
  const connection = parseConnection(v.object(req.body ?? {}));

  if (!(await userExists(userId))) throw new ApiError(401, 'auth/invalid-access-token', 'Compte supprimé, réinscrivez-vous');

  if (running.has(userId)) throw new ApiError(429, 'exercise/already-running', 'Une correction est déjà en cours');
  running.add(userId);
  try {
    if (connection) await saveConnectionInfo(userId, connection);
    res.json(await runExercises(userId, groupId));
  } finally {
    running.delete(userId);
  }
});
