import { Duplex } from 'stream';
import { Client } from 'ssh2';

const MAX_OUTPUT = 64 * 1024;

export interface IExecResult {
  stdout: string;
  stderr: string;
  code: number | null;
}

/** Une session SSH ouverte sur le serveur de l'élève. */
export class SshSession {
  private constructor(private readonly client: Client) {}

  static connect(params: {
    host: string;
    port: number;
    username: string;
    privateKey: string;
    timeoutMs: number;
  }): Promise<SshSession> {
    return new Promise((resolve, reject) => {
      const client = new Client();
      client.once('ready', () => resolve(new SshSession(client)));
      // Le listener reste en place après la connexion : sans lui, une erreur
      // réseau tardive ferait tomber tout le processus.
      client.on('error', (err) => reject(err));
      client.connect({
        host: params.host,
        port: params.port,
        username: params.username,
        privateKey: params.privateKey,
        readyTimeout: params.timeoutMs,
      });
    });
  }

  /** Exécute une commande, avec une durée maximale (ex. boucle infinie côté élève). */
  exec(command: string, timeoutMs: number): Promise<IExecResult> {
    return new Promise((resolve, reject) => {
      this.client.exec(command, (err, stream) => {
        if (err) return reject(err);

        let stdout = '';
        let stderr = '';
        const timer = setTimeout(() => {
          stream.close();
          reject(new Error(`La commande n'a pas répondu en ${timeoutMs / 1000} secondes`));
        }, timeoutMs);

        stream.on('data', (chunk: Buffer) => {
          if (stdout.length < MAX_OUTPUT) stdout += chunk.toString('utf8');
        });
        stream.stderr.on('data', (chunk: Buffer) => {
          if (stderr.length < MAX_OUTPUT) stderr += chunk.toString('utf8');
        });
        stream.on('close', (code: number | null) => {
          clearTimeout(timer);
          resolve({ stdout, stderr, code });
        });
      });
    });
  }

  /** Ouvre un tunnel TCP depuis le serveur de l'élève vers host:port. */
  forwardOut(host: string, port: number): Promise<Duplex> {
    return new Promise((resolve, reject) => {
      this.client.forwardOut('127.0.0.1', 0, host, port, (err, stream) => {
        if (err) return reject(err);
        resolve(stream);
      });
    });
  }

  close(): void {
    this.client.end();
  }
}
