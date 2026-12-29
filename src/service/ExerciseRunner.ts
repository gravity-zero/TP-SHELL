import mysql, { Connection } from 'mysql2/promise';
import { RowDataPacket } from 'mysql2';
import { connect as tcpConnect } from 'net';
import { config } from '../config';
import {
  ICheck,
  IConnectionInfo,
  IConnectionSummary,
  IErrorExercise,
  IExercise,
  IExercisePublic,
  IExerciseResponse,
  IStep,
} from '../types';
import { graderKey } from '../utility/graderKey';
import { resolvePublicHost } from '../utility/hostGuard';
import { getConnectionInfo, getExercises, getGroup, saveResult } from '../utility/repository';
import { SshSession } from '../utility/SSH';

const MAX_SHOWN_OUTPUT = 2000;

/** Les connexions ouvertes pendant une correction, partagées entre les exercices. */
interface IRunContext {
  userId: number;
  sshInfo?: IConnectionInfo;
  dbInfo?: IConnectionInfo;
  ssh?: SshSession;
  db?: Connection;
}

function fail(title: string, message: string, status_code = 422, extra: Partial<IErrorExercise> = {}): IErrorExercise {
  return { title, message, status_code, ...extra };
}

/** Construit la liste des contrôles : ceux avant `failedAt` sont réussis, les suivants n'ont pas été tentés. */
function checklist(labels: string[], failedAt: number): ICheck[] {
  return labels.map((label, index) => ({
    label,
    status: index < failedAt ? 'ok' : index === failedAt ? 'ko' : 'skipped',
  }));
}

function clip(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > MAX_SHOWN_OUTPUT ? trimmed.slice(0, MAX_SHOWN_OUTPUT) + '\n[...]' : trimmed;
}

function render(text: string): string {
  return text.replaceAll('{{PUBLIC_KEY}}', graderKey().publicKey);
}

function toPublic(exercise: IExercise): IExercisePublic {
  return {
    question_number: exercise.question_number,
    name: exercise.name,
    description: render(exercise.description),
    clue: render(exercise.clue),
    points: exercise.points,
    group_id: exercise.group_id,
  };
}

function summary(info: IConnectionInfo | undefined): IConnectionSummary | null {
  return info ? { host: info.host, port: info.port, username: info.username } : null;
}

function unavailable(message: string): IExerciseResponse {
  return {
    error: fail('Indisponible', message, 403),
    finished: false,
    name: '',
    description: message,
    clue: '',
    kind: null,
    question_number: 0,
    user_points: 0,
    exercise_points: 0,
    total_point: 0,
    passed: { exercises: [] },
    steps: [],
    connections: { ssh: null, sgbdr: null },
  };
}

/** Tente d'ouvrir une simple connexion TCP : permet de distinguer un port fermé d'une clé refusée. */
function probe(host: string, port: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = tcpConnect({ host, port });
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      socket.destroy();
      resolve();
    });
    socket.once('timeout', () => {
      socket.destroy();
      reject(Object.assign(new Error('Aucune réponse'), { code: 'ETIMEDOUT' }));
    });
    socket.once('error', (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

// --- Vérification d'un exercice : renvoie null s'il est validé, sinon l'erreur à afficher.

async function checkSsh(ctx: IRunContext): Promise<IErrorExercise | null> {
  const info = ctx.sshInfo;
  if (!info) {
    return fail('En attente', 'Renseignez les informations de connexion SSH de votre serveur.', 400);
  }

  const target = `${info.username}@${info.host}:${info.port}`;
  const labels = [
    `Trouver l'adresse ${info.host}`,
    `Joindre le port ${info.port}`,
    `Se connecter en tant que ${info.username} avec la clé du correcteur`,
  ];

  let address: string;
  try {
    address = await resolvePublicHost(info.host);
  } catch (err: any) {
    return fail('Adresse introuvable', err.message, 422, {
      checks: checklist(labels, 0),
      help: "Vérifiez l'adresse saisie : il faut l'adresse IP publique de votre serveur, ou un nom de domaine qui pointe dessus. La commande « ip address », lancée sur le serveur, liste ses adresses.",
    });
  }

  try {
    await probe(address, info.port, config.sshTimeoutMs);
  } catch (err: any) {
    const refused = err.code === 'ECONNREFUSED';
    return fail(refused ? 'Port fermé' : 'Serveur injoignable', `${target} - ${err.message}`, 422, {
      checks: checklist(labels, 1),
      help: refused
        ? `Le serveur répond, mais rien n'écoute sur le port ${info.port}. Vérifiez le numéro de port (22 par défaut) et que le service SSH tourne : « sudo systemctl status ssh ».`
        : `Aucune réponse de ${info.host} sur le port ${info.port}. Soit l'adresse est fausse, soit le serveur est éteint, soit un pare-feu (celui du serveur ou de l'hébergeur) bloque ce port.`,
    });
  }

  try {
    ctx.ssh = await SshSession.connect({
      host: address,
      port: info.port,
      username: info.username,
      privateKey: graderKey().privateKey,
      timeoutMs: config.sshTimeoutMs,
    });
    return null;
  } catch (err: any) {
    const refusedKey = err.level === 'client-authentication';
    return fail(refusedKey ? 'Clé refusée' : 'Connexion SSH impossible', `${target} - ${err.message}`, 422, {
      checks: checklist(labels, 2),
      help: refusedKey
        ? `Le serveur a répondu mais a refusé la clé du correcteur pour l'utilisateur « ${info.username} ». À vérifier, dans l'ordre : le nom d'utilisateur ; que la clé publique est bien collée sur une seule ligne dans /home/${info.username}/.ssh/authorized_keys ; les droits (« chmod 700 ~/.ssh » et « chmod 600 ~/.ssh/authorized_keys ») ; que ces fichiers appartiennent bien à ${info.username}.`
        : `Le port ${info.port} est ouvert mais l'échange SSH n'a pas abouti. Vérifiez que c'est bien un serveur SSH qui écoute sur ce port.`,
    });
  }
}

/**
 * Une piste à partir de ce que la commande de vérification a écrit sur sa sortie
 * d'erreur. Les commandes du parcours y écrivent elles-mêmes ce qui manque, en
 * français : dans ce cas le message se suffit. On n'ajoute une piste que pour les
 * erreurs brutes du système.
 */
function commandHelp(stderr: string): string | undefined {
  if (/command not found/i.test(stderr)) {
    return "Un programme nécessaire n'est pas installé sur votre serveur : son nom est dans le message ci-dessous. Installez-le avec « sudo apt install ».";
  }
  if (/No such file or directory/i.test(stderr)) {
    return "Un fichier ou un dossier attendu est introuvable. Vérifiez son nom exact (majuscules, extension) et son emplacement : les chemins de l'énoncé partent de votre dossier personnel. « ls -la » montre ce qui existe.";
  }
  if (/Permission denied/i.test(stderr)) {
    return "Un droit manque. « ls -l » affiche les droits, « chmod » les modifie.";
  }
  if (stderr) return undefined;
  return "La vérification s'est déroulée sans erreur, mais le résultat n'est pas celui demandé. Relisez l'énoncé en détail : noms exacts, emplacement, contenu attendu.";
}

async function checkCommand(ctx: IRunContext, exercise: IExercise): Promise<IErrorExercise | null> {
  if (!ctx.ssh || !exercise.command) {
    return fail('Exercice mal configuré', "Cet exercice doit être placé après l'exercice de connexion SSH.", 500);
  }

  const labels = ['Lancer la vérification sur votre serveur', 'Obtenir le résultat attendu'];

  try {
    const result = await ctx.ssh.exec(exercise.command, config.sshTimeoutMs);
    if (result.stdout.trim() === exercise.expected.trim()) return null;

    const stderr = clip(result.stderr);
    return fail('Pas encore validé', stderr || "Le résultat obtenu n'est pas celui attendu.", 422, {
      help: commandHelp(stderr),
      output: { stdout: clip(result.stdout), stderr },
    });
  } catch (err: any) {
    return fail('Vérification interrompue', err.message, 422, {
      checks: checklist(labels, 0),
      help: "La vérification n'a pas pu aller au bout. Si un de vos scripts attend une saisie au clavier ou tourne en boucle, il bloque le correcteur.",
    });
  }
}

async function checkSgbdr(ctx: IRunContext): Promise<IErrorExercise | null> {
  if (!ctx.ssh) {
    return fail('Exercice mal configuré', "Cet exercice doit être placé après l'exercice de connexion SSH.", 500);
  }

  const info = ctx.dbInfo;
  if (!info) {
    return fail('En attente', 'Renseignez les informations de connexion à votre base MariaDB.', 400);
  }

  const database = config.studentDatabase;
  const target = `${info.username}@${info.host}:${info.port}`;
  const labels = [
    `Joindre MariaDB sur ${info.host}:${info.port} depuis votre serveur`,
    `S'identifier en tant que ${info.username}`,
    `Ouvrir la base ${database}`,
  ];

  let stream;
  try {
    // La connexion part du serveur de l'élève, à travers la session SSH.
    stream = await ctx.ssh.forwardOut(info.host, info.port);
  } catch (err: any) {
    return fail('MariaDB injoignable', `${target} - ${err.message}`, 422, {
      checks: checklist(labels, 0),
      help: `Depuis votre serveur, rien ne répond sur ${info.host}:${info.port}. Vérifiez que MariaDB tourne (« sudo systemctl status mariadb ») et gardez l'hôte 127.0.0.1 et le port 3306 sauf configuration particulière.`,
    });
  }

  try {
    ctx.db = await mysql.createConnection({
      stream,
      user: info.username,
      password: info.password || '',
      database,
      connectTimeout: config.sshTimeoutMs,
    });
    return null;
  } catch (err: any) {
    stream.destroy();

    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      return fail('Identifiants refusés', `${target} - ${err.message}`, 422, {
        checks: checklist(labels, 1),
        help: `MariaDB a refusé l'utilisateur « ${info.username} » ou son mot de passe. Vérifiez la saisie, et que l'utilisateur a bien été créé pour 'localhost'. Dans « sudo mariadb » : SELECT user, host FROM mysql.user;`,
      });
    }
    if (err.code === 'ER_DBACCESS_DENIED_ERROR' || err.code === 'ER_BAD_DB_ERROR') {
      return fail('Base inaccessible', `${target} - ${err.message}`, 422, {
        checks: checklist(labels, 2),
        help: `L'utilisateur et le mot de passe sont bons, mais la base « ${database} » n'existe pas ou l'utilisateur n'a aucun droit dessus. Dans « sudo mariadb » : SHOW DATABASES; puis SHOW GRANTS FOR '${info.username}'@'localhost';`,
      });
    }
    return fail('Connexion MariaDB impossible', `${target} - ${err.message}`, 422, {
      checks: checklist(labels, 1),
      help: "La connexion à MariaDB a échoué pour une raison inhabituelle : le message ci-dessous vient de votre serveur.",
    });
  }
}

async function checkQuery(ctx: IRunContext, exercise: IExercise): Promise<IErrorExercise | null> {
  if (!ctx.db || !exercise.query) {
    return fail('Exercice mal configuré', "Cet exercice doit être placé après l'exercice de connexion MariaDB.", 500);
  }

  const labels = [`Interroger la base ${config.studentDatabase}`, 'Obtenir le résultat attendu'];

  try {
    const [rows] = await ctx.db.query<RowDataPacket[]>({ sql: exercise.query, timeout: config.sshTimeoutMs });
    const first = Array.isArray(rows) && rows.length > 0 ? Object.values(rows[0])[0] : undefined;
    if (first !== undefined && first !== null && String(first).trim() === exercise.expected.trim()) return null;

    return fail('Pas encore validé', "Le résultat obtenu n'est pas celui attendu.", 422, {
      help: "La base répond, mais son contenu ne correspond pas encore à l'énoncé. Vérifiez les noms exacts (table, colonnes) et les quantités demandées.",
    });
  } catch (err: any) {
    return fail('Erreur SQL', err.message, 422, {
      checks: checklist(labels, 0),
      help:
        err.code === 'ER_NO_SUCH_TABLE'
          ? `La table demandée n'existe pas dans la base « ${config.studentDatabase} ». Vérifiez son nom, et que vous l'avez créée dans la bonne base (USE ${config.studentDatabase};).`
          : 'La requête de vérification a échoué sur votre base : le message ci-dessous vient de MariaDB.',
    });
  }
}

function check(ctx: IRunContext, exercise: IExercise): Promise<IErrorExercise | null> {
  switch (exercise.kind) {
    case 'ssh': return checkSsh(ctx);
    case 'command': return checkCommand(ctx, exercise);
    case 'sgbdr': return checkSgbdr(ctx);
    case 'query': return checkQuery(ctx, exercise);
  }
}

/**
 * Rejoue tout le parcours sur le serveur de l'élève, dans l'ordre, et s'arrête
 * au premier exercice non validé. Rien n'est acquis d'une correction à l'autre :
 * si l'élève casse quelque chose, il redescend.
 */
export async function runExercises(userId: number, groupId: number): Promise<IExerciseResponse> {
  const group = await getGroup(groupId);
  if (!group) return unavailable("Ce parcours n'existe pas.");
  if (!group.is_active) return unavailable("Ce parcours a été fermé par l'administrateur.");

  const exercises = await getExercises(groupId);
  if (exercises.length === 0) return unavailable('Ce parcours ne contient encore aucun exercice.');

  const totalPoints = exercises.reduce((sum, exercise) => sum + exercise.points, 0);
  const passed: IExercisePublic[] = [];
  const ctx: IRunContext = {
    userId,
    sshInfo: await getConnectionInfo(userId, 'ssh'),
    dbInfo: await getConnectionInfo(userId, 'sgbdr'),
  };
  const connections = { ssh: summary(ctx.sshInfo), sgbdr: summary(ctx.dbInfo) };
  let userPoints = 0;
  let lastPassedId: number | null = null;

  const steps = (currentIndex: number): IStep[] =>
    exercises.map((exercise, index) => ({
      question_number: exercise.question_number,
      name: exercise.name,
      points: exercise.points,
      kind: exercise.kind,
      status: index < currentIndex ? 'passed' : index === currentIndex ? 'current' : 'todo',
    }));

  try {
    for (const [index, exercise] of exercises.entries()) {
      const error = await check(ctx, exercise);

      if (error) {
        await saveResult(userId, lastPassedId, userPoints);
        const current = toPublic(exercise);
        return {
          error,
          finished: false,
          name: current.name,
          description: current.description,
          clue: current.clue,
          kind: exercise.kind,
          question_number: current.question_number,
          user_points: userPoints,
          exercise_points: current.points,
          total_point: totalPoints,
          passed: { exercises: passed },
          steps: steps(index),
          connections,
        };
      }

      userPoints += exercise.points;
      lastPassedId = exercise.id;
      passed.push(toPublic(exercise));
    }

    await saveResult(userId, lastPassedId, userPoints);
    return {
      error: false,
      finished: true,
      name: 'Parcours terminé',
      description: 'Bravo, tous les exercices sont validés !',
      clue: '',
      kind: null,
      question_number: 0,
      user_points: userPoints,
      exercise_points: 0,
      total_point: totalPoints,
      passed: { exercises: passed },
      steps: steps(exercises.length),
      connections,
    };
  } finally {
    ctx.db?.destroy();
    ctx.ssh?.close();
  }
}
