import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { randomBytes } from 'crypto';
import { join } from 'path';

const dataDir = process.env.DATA_DIR || 'data';

/** Le secret de signature des jetons : celui de l'environnement, sinon un secret généré une fois et conservé. */
function jwtSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;

  const path = join(dataDir, 'jwt_secret');
  if (!existsSync(path)) {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(path, randomBytes(48).toString('hex'), { mode: 0o600 });
  }
  return readFileSync(path, 'utf8').trim();
}

/** L'adresse publique du site : PUBLIC_URL, sinon déduite du domaine, sinon l'adresse locale. */
function publicUrl(): string {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '');
  if (process.env.DOMAIN) return 'https://' + process.env.DOMAIN;
  const port = process.env.HTTP_PORT || '80';
  return 'http://localhost' + (port === '80' ? '' : ':' + port);
}

/** Le mot de passe de la base : dans l'environnement, ou dans le fichier préparé par docker-compose. */
function dbPassword(): string {
  if (process.env.DB_PASSWORD) return process.env.DB_PASSWORD;
  const file = process.env.DB_PASSWORD_FILE;
  if (file && existsSync(file)) return readFileSync(file, 'utf8').trim();
  console.error("Mot de passe de la base introuvable : ni DB_PASSWORD, ni fichier DB_PASSWORD_FILE");
  process.exit(1);
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Variable d'environnement manquante : ${name} (voir .env.example)`);
    process.exit(1);
  }
  return value;
}

function bool(name: string): boolean {
  return ['1', 'true', 'yes'].includes((process.env[name] || '').toLowerCase());
}

export const config = {
  port: parseInt(process.env.PORT || '5050', 10),

  /** Secret de signature des JWT (HS256). */
  jwtSecret: jwtSecret(),

  /** Code à fournir pour s'inscrire : évite que n'importe qui utilise le correcteur. */
  registerCode: required('REGISTER_CODE'),

  /** Compte administrateur créé (ou mis à jour) au démarrage, si renseigné. */
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',

  /**
   * Envoi du lien de connexion par email. Sans GMAIL_USER, aucun email n'est
   * envoyé et l'inscription renvoie directement le jeton d'accès.
   */
  mail: {
    user: process.env.GMAIL_USER || '',
    password: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, ''),
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465', 10),
    fromName: process.env.MAIL_FROM_NAME || 'TP Terminal',
  },

  /** Adresse publique de la page, utilisée dans le lien envoyé par email. */
  publicUrl: publicUrl(),

  db: {
    host: process.env.DB_HOST || 'dbms',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'tp',
    password: dbPassword(),
    database: process.env.DB_DATABASE || 'tp',
  },

  /** Dossier persistant où vit la paire de clés SSH du correcteur. */
  dataDir,

  /** Autoriser le correcteur à se connecter à des IP privées (bac à sable local uniquement). */
  allowPrivateHosts: bool('ALLOW_PRIVATE_HOSTS'),

  /** Nombre de reverse proxies devant l'API (1 : le Caddy du docker-compose). */
  trustProxy: parseInt(process.env.TRUST_PROXY ?? '1', 10) || 0,

  /** Base de données que l'élève doit créer sur son serveur. */
  studentDatabase: 'rgpd',

  sshTimeoutMs: 10_000,
};
