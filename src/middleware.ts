import { NextFunction, Request, Response } from 'express';
import { ApiError } from './utility/ApiError';
import { Audience, IAdminToken, IStudentToken, verifyToken } from './utility/JWT';

function bearer<T>(req: Request, audience: Audience): T {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new ApiError(401, 'auth/missing-header', 'En-tête Authorization: Bearer manquant');
  }

  try {
    return verifyToken<T>(header.slice('Bearer '.length).trim(), audience);
  } catch (err: any) {
    if (err?.name === 'TokenExpiredError') {
      throw new ApiError(401, 'auth/access-token-expired', 'Jeton expiré, reconnectez-vous');
    }
    throw new ApiError(401, 'auth/invalid-access-token', 'Jeton invalide');
  }
}

export function requireStudent(req: Request, res: Response, next: NextFunction) {
  const token = bearer<IStudentToken>(req, 'student');
  if (!Number.isInteger(token.userId) || !Number.isInteger(token.groupId)) {
    throw new ApiError(401, 'auth/invalid-access-token', 'Jeton invalide');
  }
  res.locals.student = token;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = bearer<IAdminToken>(req, 'admin');
  if (!Number.isInteger(token.adminId)) {
    throw new ApiError(401, 'auth/invalid-access-token', 'Jeton invalide');
  }
  res.locals.admin = token;
  next();
}

export function notFound(req: Request, res: Response) {
  res.status(404).json(new ApiError(404, 'http/not-found', `Route inconnue : ${req.method} ${req.path}`).json);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(error: any, req: Request, res: Response, next: NextFunction) {
  if (error instanceof ApiError) {
    res.status(error.httpCode).json(error.json);
    return;
  }

  // Corps de requête illisible (JSON mal formé, trop gros...)
  if (error?.type && typeof error.status === 'number' && error.status < 500) {
    res.status(error.status).json(new ApiError(error.status, 'http/bad-body', 'Corps de requête invalide').json);
    return;
  }

  // Tout le reste est de notre faute : on journalise, sans rien divulguer au client.
  console.error(error);
  res.status(500).json(new ApiError(500, 'internal/unknown', 'Erreur interne').json);
}
