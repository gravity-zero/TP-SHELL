import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { utils } from 'ssh2';
import { config } from '../config';

let cached: { privateKey: string; publicKey: string } | undefined;

/**
 * Paire de clés SSH du correcteur. Elle est générée au premier démarrage et
 * conservée dans le dossier de données : l'élève installe la clé publique
 * sur son serveur pour donner accès au correcteur.
 */
export function graderKey(): { privateKey: string; publicKey: string } {
  if (cached) return cached;

  const privatePath = join(config.dataDir, 'grader_key');
  const publicPath = privatePath + '.pub';

  if (!existsSync(privatePath) || !existsSync(publicPath)) {
    mkdirSync(config.dataDir, { recursive: true });
    const pair = utils.generateKeyPairSync('ed25519', { comment: 'tp-correcteur' });
    writeFileSync(privatePath, pair.private, { mode: 0o600 });
    writeFileSync(publicPath, pair.public.trim() + '\n', { mode: 0o644 });
    chmodSync(privatePath, 0o600);
    console.info('Nouvelle paire de clés SSH générée dans ' + config.dataDir);
  }

  cached = {
    privateKey: readFileSync(privatePath, 'utf8'),
    publicKey: readFileSync(publicPath, 'utf8').trim(),
  };
  return cached;
}
