import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { join } from 'path';
import { config } from './config';
import { errorHandler, notFound } from './middleware';
import { adminRouter } from './routes/admin';
import { studentRouter } from './routes/student';
import { waitForDb } from './utility/DB';
import { mailEnabled } from './utility/Email';
import { graderKey } from './utility/graderKey';
import { upsertAdmin } from './utility/repository';

const limited = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { code: 429, structured: 'http/too-many-requests', message: 'Trop de requêtes, réessayez plus tard' },
  });

async function main() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  // Les routes qui devinent un secret ou déclenchent des connexions sortantes sont limitées.
  app.use('/user/register', limited(15 * 60_000, 20));
  app.use('/admin/login', limited(15 * 60_000, 20));
  app.use('/auth/login', limited(15 * 60_000, 20));
  app.use('/auth/link', limited(15 * 60_000, 5));
  app.use('/production/exercise', limited(60_000, 30));

  app.use(studentRouter);
  app.use('/admin', adminRouter);

  // La page web de l'élève
  app.use(express.static(join(__dirname, '..', 'public')));

  app.use(notFound);
  app.use(errorHandler);

  await waitForDb();
  graderKey();

  if (config.adminEmail && config.adminPassword) {
    await upsertAdmin(config.adminEmail.toLowerCase(), config.adminPassword);
    console.info('Compte administrateur prêt : ' + config.adminEmail);
  }

  console.info(mailEnabled() ? `Lien de connexion envoyé par email depuis ${config.mail.user}` : "Email non configuré : l'inscription connecte directement");

  app.listen(config.port, () => {
    console.info('API en écoute sur le port ' + config.port + ', adresse publique : ' + config.publicUrl);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
