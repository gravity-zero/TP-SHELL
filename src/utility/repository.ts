import bcrypt from 'bcryptjs';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { ConnectionType, IConnectionInfo, IExercise } from '../types';
import { db } from './DB';

// --- Élèves

export async function findOrCreateUser(email: string, fullName: string): Promise<number> {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id FROM user WHERE email = ?', [email]);
  if (rows.length > 0) return rows[0].id;

  const [created] = await db().query<ResultSetHeader>(
    'INSERT INTO user (email, full_name) VALUES (?, ?)',
    [email, fullName],
  );
  return created.insertId;
}

export async function findUserByEmail(email: string): Promise<{ id: number; full_name: string } | undefined> {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id, full_name FROM user WHERE email = ?', [email]);
  return rows[0] as { id: number; full_name: string } | undefined;
}

export async function userExists(userId: number): Promise<boolean> {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id FROM user WHERE id = ?', [userId]);
  return rows.length > 0;
}

export async function saveConnectionInfo(userId: number, info: IConnectionInfo): Promise<void> {
  await db().query(
    `INSERT INTO meta_user_info (id_user, type, host, port, username, password) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE host = VALUES(host), port = VALUES(port), username = VALUES(username), password = VALUES(password)`,
    [userId, info.type, info.host, info.port, info.username, info.password],
  );
}

export async function getConnectionInfo(userId: number, type: ConnectionType): Promise<IConnectionInfo | undefined> {
  const [rows] = await db().query<RowDataPacket[]>(
    'SELECT type, host, port, username, password FROM meta_user_info WHERE id_user = ? AND type = ?',
    [userId, type],
  );
  return rows[0] as IConnectionInfo | undefined;
}

export async function saveResult(userId: number, lastExerciseId: number | null, points: number): Promise<void> {
  await db().query(
    `INSERT INTO user_exercise (id_user, last_exercice_validate_id, points) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE last_exercice_validate_id = VALUES(last_exercice_validate_id), points = VALUES(points)`,
    [userId, lastExerciseId, points],
  );
}

// --- Exercices

export interface IExerciseGroup {
  id: number;
  is_active: boolean;
  name: string;
}

export async function getGroup(groupId: number): Promise<IExerciseGroup | undefined> {
  const [rows] = await db().query<RowDataPacket[]>(
    'SELECT id, is_active, name FROM exercise_group WHERE id = ?',
    [groupId],
  );
  if (rows.length === 0) return undefined;
  return { id: rows[0].id, name: rows[0].name, is_active: !!rows[0].is_active };
}

export async function getAllGroups(): Promise<IExerciseGroup[]> {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id, is_active, name FROM exercise_group ORDER BY id');
  return rows.map((row) => ({ id: row.id, name: row.name, is_active: !!row.is_active }));
}

/** Renvoie false si aucun groupe ne porte ce nom. */
export async function setGroupState(name: string, state: boolean): Promise<boolean> {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id FROM exercise_group WHERE name = ?', [name]);
  if (rows.length === 0) return false;
  await db().query('UPDATE exercise_group SET is_active = ? WHERE id = ?', [state, rows[0].id]);
  return true;
}

export async function insertGroup(name: string): Promise<number> {
  const [created] = await db().query<ResultSetHeader>(
    'INSERT INTO exercise_group (is_active, name) VALUES (TRUE, ?)',
    [name],
  );
  return created.insertId;
}

export async function getExercises(groupId: number): Promise<IExercise[]> {
  const [rows] = await db().query<RowDataPacket[]>(
    'SELECT * FROM exercise WHERE group_id = ? ORDER BY question_number',
    [groupId],
  );
  return rows as IExercise[];
}

// --- Administration

export interface IStudentResult {
  full_name: string;
  email: string;
  points: number;
  last_exercise: string | null;
  updated_at: string | null;
}

export async function getStudentsResults(): Promise<IStudentResult[]> {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT u.full_name, u.email, COALESCE(ue.points, 0) AS points, e.name AS last_exercise, ue.updated_at
     FROM user AS u
     LEFT JOIN user_exercise AS ue ON ue.id_user = u.id
     LEFT JOIN exercise AS e ON e.id = ue.last_exercice_validate_id
     ORDER BY u.full_name ASC`,
  );
  return rows as IStudentResult[];
}

let dummyHash: string | undefined;

/** Renvoie l'id de l'admin si le couple email / mot de passe est bon. */
export async function checkAdminLogin(email: string, password: string): Promise<number | undefined> {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id, password FROM admin WHERE email = ?', [email]);
  // On compare toujours un hash, même si le compte n'existe pas, pour ne pas
  // révéler par le temps de réponse quels emails sont connus.
  dummyHash ??= await bcrypt.hash('aucun-compte', 10);
  const hash = rows[0]?.password || dummyHash;
  const valid = await bcrypt.compare(password, hash);
  return valid && rows.length > 0 ? rows[0].id : undefined;
}

/** Crée le compte admin décrit par la configuration, ou met à jour son mot de passe. */
export async function upsertAdmin(email: string, password: string): Promise<void> {
  const hash = await bcrypt.hash(password, 10);
  await db().query(
    'INSERT INTO admin (email, password) VALUES (?, ?) ON DUPLICATE KEY UPDATE password = VALUES(password)',
    [email, hash],
  );
}
