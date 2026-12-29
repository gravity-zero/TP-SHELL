import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config';

let transport: Transporter | undefined;

/** L'envoi d'email est actif dès qu'un compte expéditeur est configuré. */
export function mailEnabled(): boolean {
  return config.mail.user !== '';
}

function mailer(): Transporter {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: config.mail.password ? { user: config.mail.user, pass: config.mail.password } : undefined,
      connectionTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transport;
}

/** Envoie le lien de connexion, valable 30 minutes. */
export async function sendMagicLink(to: string, fullName: string, link: string): Promise<void> {
  await mailer().sendMail({
    from: { name: config.mail.fromName, address: config.mail.user },
    to,
    subject: 'TP Terminal : votre lien de connexion',
    text:
      `Bonjour ${fullName},\n\n` +
      `Ouvrez ce lien pour accéder au TP. Il est valable 30 minutes :\n\n${link}\n\n` +
      `Si vous n'avez rien demandé, ignorez ce message.\n`,
    html:
      `<p>Bonjour,</p>` +
      `<p>Cliquez sur le lien pour accéder au TP. Il est valable 30 minutes.</p>` +
      `<p><a href="${link}">Accéder au TP</a></p>` +
      `<p>Si le lien ne fonctionne pas, copiez cette adresse dans votre navigateur :</p>` +
      `<pre style="white-space:pre-wrap;word-break:break-all">${link}</pre>` +
      `<p>Si vous n'avez rien demandé, ignorez ce message.</p>`,
  });
}
