import { ApiError } from './ApiError';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bad(message: string): never {
  throw new ApiError(400, 'validation/failed', message);
}

/** Le corps de la requête, garanti être un objet JSON. */
export function object(value: unknown, name = 'corps de la requête'): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) bad(`${name} : objet JSON attendu`);
  return value as Record<string, unknown>;
}

export function text(value: unknown, name: string, max = 255): string {
  if (typeof value !== 'string' || value.trim().length === 0) bad(`${name} : texte attendu`);
  if (value.length > max) bad(`${name} : ${max} caractères maximum`);
  return value.trim();
}

export function email(value: unknown, name = 'email'): string {
  const result = text(value, name).toLowerCase();
  if (!EMAIL.test(result)) bad(`${name} : adresse email invalide`);
  return result;
}

export function boolean(value: unknown, name: string): boolean {
  if (typeof value !== 'boolean') bad(`${name} : true ou false attendu`);
  return value;
}

export function integer(value: unknown, name: string, min: number, max: number): number {
  const result = typeof value === 'string' && /^\d+$/.test(value) ? parseInt(value, 10) : value;
  if (typeof result !== 'number' || !Number.isInteger(result) || result < min || result > max) {
    bad(`${name} : entier entre ${min} et ${max} attendu`);
  }
  return result;
}
