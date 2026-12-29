import jwt from 'jsonwebtoken';
import { config } from '../config';

const ISSUER = 'tp-terminal';

export type Audience = 'student' | 'admin' | 'magic';

export interface IStudentToken {
  userId: number;
  groupId: number;
}

export interface IAdminToken {
  adminId: number;
}

export function signToken(payload: object, audience: Audience, expiresInSeconds: number): string {
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    issuer: ISSUER,
    audience,
    expiresIn: expiresInSeconds,
  });
}

/** Renvoie la charge utile, ou lève une erreur si le jeton est invalide ou expiré. */
export function verifyToken<T>(token: string, audience: Audience): T {
  return jwt.verify(token, config.jwtSecret, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience,
  }) as T;
}
