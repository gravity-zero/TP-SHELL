export type ExerciseKind = 'ssh' | 'command' | 'sgbdr' | 'query';

/** Une ligne de la table `exercise`. */
export interface IExercise {
  id: number;
  group_id: number;
  question_number: number;
  kind: ExerciseKind;
  name: string;
  description: string;
  clue: string;
  command: string | null;
  query: string | null;
  expected: string;
  points: number;
}

/** Ce que l'élève a le droit de voir d'un exercice (ni la commande, ni la valeur attendue). */
export interface IExercisePublic {
  question_number: number;
  name: string;
  description: string;
  clue: string;
  points: number;
  group_id: number;
}

export type ConnectionType = 'ssh' | 'sgbdr';

/** Une ligne de la table `meta_user_info`. */
export interface IConnectionInfo {
  type: ConnectionType;
  host: string;
  port: number;
  username: string;
  password: string | null;
}

/** Les informations de connexion renvoyées à la page pour préremplir les formulaires (jamais le mot de passe). */
export interface IConnectionSummary {
  host: string;
  port: number;
  username: string;
}

/** Une étape du contrôle d'un exercice : ce que le correcteur a testé, et si ça a marché. */
export interface ICheck {
  label: string;
  status: 'ok' | 'ko' | 'skipped';
}

export interface IErrorExercise {
  title: string;
  /** Le message brut : ce que le serveur de l'élève a répondu. */
  message: string;
  status_code: number;
  /** Les contrôles effectués, dans l'ordre, jusqu'à celui qui a échoué. */
  checks?: ICheck[];
  /** Une piste, en français, pour comprendre et corriger. */
  help?: string;
  /** Ce que la commande de vérification a affiché sur le serveur de l'élève. */
  output?: { stdout: string; stderr: string };
}

/** Une ligne du sommaire du parcours. */
export interface IStep {
  question_number: number;
  name: string;
  points: number;
  kind: ExerciseKind;
  status: 'passed' | 'current' | 'todo';
}

/** Réponse standard de la correction : l'exercice en cours, et ceux déjà validés. */
export interface IExerciseResponse {
  /** false quand tout le parcours est validé. */
  error: IErrorExercise | false;
  finished: boolean;
  name: string;
  description: string;
  clue: string;
  kind: ExerciseKind | null;
  question_number: number;
  user_points: number;
  exercise_points: number;
  total_point: number;
  passed: { exercises: IExercisePublic[] };
  /** Tout le parcours, avec l'état de chaque étape. */
  steps: IStep[];
  /** Les informations de connexion déjà enregistrées. */
  connections: { ssh: IConnectionSummary | null; sgbdr: IConnectionSummary | null };
}
