-- Schéma de la base du correcteur.
-- Exécuté automatiquement par l'image MariaDB au premier démarrage (volume vide).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `admin` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(255) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  UNIQUE INDEX `unique_email` (`email`)
);

CREATE TABLE IF NOT EXISTS `user` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX `unique_email` (`email`)
);

-- Un groupe d'exercices = un parcours. L'admin peut l'ouvrir ou le fermer.
CREATE TABLE IF NOT EXISTS `exercise_group` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `name` VARCHAR(255) NOT NULL,
  UNIQUE INDEX `unique_name` (`name`)
);

-- kind :
--   ssh     : le correcteur doit réussir à se connecter en SSH au serveur de l'élève
--   command : `command` est exécutée en SSH, sa sortie doit valoir `expected`
--   sgbdr   : le correcteur doit réussir à se connecter à MariaDB (via le tunnel SSH)
--   query   : `query` est exécutée sur la base de l'élève, la première colonne
--             de la première ligne doit valoir `expected`
CREATE TABLE IF NOT EXISTS `exercise` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `group_id` INT NOT NULL,
  `question_number` INT NOT NULL,
  `kind` ENUM('ssh', 'command', 'sgbdr', 'query') NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `clue` TEXT NOT NULL,
  `command` TEXT DEFAULT NULL,
  `query` TEXT DEFAULT NULL,
  `expected` VARCHAR(255) NOT NULL DEFAULT '',
  `points` INT NOT NULL DEFAULT 1,
  FOREIGN KEY (`group_id`) REFERENCES `exercise_group` (`id`),
  UNIQUE INDEX `unique_question` (`group_id`, `question_number`)
);

-- Informations de connexion fournies par l'élève (une ligne ssh, une ligne sgbdr).
CREATE TABLE IF NOT EXISTS `meta_user_info` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `id_user` INT NOT NULL,
  `type` ENUM('ssh', 'sgbdr') NOT NULL,
  `host` VARCHAR(255) NOT NULL,
  `port` INT NOT NULL,
  `username` VARCHAR(64) NOT NULL,
  `password` VARCHAR(255) DEFAULT NULL,
  FOREIGN KEY (`id_user`) REFERENCES `user` (`id`) ON DELETE CASCADE,
  UNIQUE INDEX `unique_user_type` (`id_user`, `type`)
);

-- Résultat de la dernière correction de chaque élève.
CREATE TABLE IF NOT EXISTS `user_exercise` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `id_user` INT NOT NULL,
  `last_exercice_validate_id` INT DEFAULT NULL,
  `points` INT NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`id_user`) REFERENCES `user` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`last_exercice_validate_id`) REFERENCES `exercise` (`id`) ON DELETE SET NULL,
  UNIQUE INDEX `unique_user` (`id_user`)
);
