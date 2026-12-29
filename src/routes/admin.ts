import { Router } from 'express';
import { requireAdmin } from '../middleware';
import { ApiError } from '../utility/ApiError';
import { IAdminToken, signToken } from '../utility/JWT';
import { checkAdminLogin, getAllGroups, getStudentsResults, insertGroup, setGroupState } from '../utility/repository';
import * as v from '../utility/validate';

const TOKEN_LIFETIME = 30 * 60;

export const adminRouter = Router();

adminRouter.post('/login', async (req, res) => {
  const body = v.object(req.body);
  const email = v.email(body.email);
  const password = v.text(body.password, 'password');

  const adminId = await checkAdminLogin(email, password);
  if (adminId === undefined) throw new ApiError(401, 'auth/invalid-login', 'Identifiants invalides');

  const payload: IAdminToken = { adminId };
  res.json({ jwt: signToken(payload, 'admin', TOKEN_LIFETIME), expires_in: TOKEN_LIFETIME });
});

adminRouter.use(requireAdmin);

/** La liste des parcours et leur état. */
adminRouter.get('/exercise_list', async (req, res) => {
  res.json(await getAllGroups());
});

/** Ouvrir ou fermer un parcours : { "name": "Production", "state": false } */
adminRouter.post('/exercise', async (req, res) => {
  const body = v.object(req.body);
  const found = await setGroupState(v.text(body.name, 'name'), v.boolean(body.state, 'state'));
  if (!found) throw new ApiError(404, 'sql/not-found', "Aucun parcours ne porte ce nom");
  res.json({ ok: true });
});

/** Les résultats de tous les élèves. */
adminRouter.get('/results', async (req, res) => {
  res.json(await getStudentsResults());
});

/** Créer un parcours vide : { "name": "..." } */
adminRouter.post('/add_exercise_group', async (req, res) => {
  const body = v.object(req.body);
  try {
    res.status(201).json({ id: await insertGroup(v.text(body.name, 'name')) });
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'sql/duplicate', 'Un parcours porte déjà ce nom');
    throw err;
  }
});
