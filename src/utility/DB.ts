import mysql, { Pool } from 'mysql2/promise';
import { config } from '../config';

let pool: Pool | undefined;

/** Pool de connexions unique vers la base du correcteur. */
export function db(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: config.db.database,
      connectionLimit: 5,
    });
  }
  return pool;
}

/** Attendre que la base réponde (elle peut démarrer après l'API). */
export async function waitForDb(attempts = 30, delayMs = 2000): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await db().query('SELECT 1');
      return;
    } catch (err: any) {
      if (i >= attempts) throw err;
      console.info(`Base de données indisponible (${err.code || err.message}), nouvel essai ${i}/${attempts}`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
