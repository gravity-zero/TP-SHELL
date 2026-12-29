# TP Terminal

Un TP pour découvrir (ou redécouvrir) le terminal : SSH, fichiers, permissions, pipes, puis installation et utilisation de MariaDB.

L'élève travaille sur **son propre serveur Linux**. Ce projet est le **correcteur** : une petite API, avec une page web, qui se connecte en SSH au serveur de l'élève et vérifie chaque exercice. Tant qu'un exercice n'est pas validé, l'élève voit son énoncé, un indice, et le message d'erreur obtenu.

## Démarrage

Il faut un serveur avec Docker et Docker Compose, rien d'autre.

```bash
git clone https://github.com/gravity-zero/TP-SHELL.git && cd TP-SHELL
cp .env.example .env     # puis remplir .env
docker compose up -d
```

Le fichier `.env` :

| Variable | Rôle | |
|----------|------|-|
| `DOMAIN` | Le nom de domaine du site, sans `https://`. Vide = essai en local, en HTTP. | pour la mise en ligne |
| `REGISTER_CODE` | Le code à donner à l'élève pour s'inscrire. | obligatoire |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Le compte administrateur. | pour consulter les résultats |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Le compte Gmail qui envoie le lien de connexion. | pour l'envoi d'emails |

Au premier démarrage :

- l'image du correcteur est construite ;
- la base est créée et remplie avec le parcours par défaut (`dbms/init/`) ;
- une paire de clés SSH est générée pour le correcteur. L'élève installe la clé publique sur son serveur, c'est le premier exercice ;
- le mot de passe de la base et le secret de signature des jetons sont générés ;
- le compte administrateur de `.env` est créé.

Sans `DOMAIN`, le site est sur http://localhost (ou `http://localhost:8080` avec `HTTP_PORT=8080` dans `.env`).

Après une mise à jour du code : `git pull && docker compose up -d --build`.

## Côté élève

1. Ouvrir la page, s'inscrire avec son nom, son email et le **code d'inscription** (`REGISTER_CODE`).
2. Ouvrir le lien de connexion reçu par email (valable 30 minutes). La connexion dure ensuite 30 jours sur ce navigateur. Après une déconnexion ou sur un autre appareil, « Déjà inscrit ? Se reconnecter » renvoie un lien avec la seule adresse email.
3. Suivre les exercices dans l'ordre. Le bouton "Vérifier mon travail" relance la correction.

A chaque correction, tout le parcours est rejoué depuis le début sur le serveur de l'élève : s'il casse un exercice déjà validé, il y redescend.

Le parcours par défaut (25 exercices, 50 points) suit les chapitres du cours https://docs.glassworks.tech/unix-shell. Chaque indice renvoie vers la page du cours concernée.

| # | Exercice | Chapitre du cours | Points |
|---|----------|-------------------|--------|
| 1 | Autoriser la clé SSH du correcteur | SSH | 3 |
| 2 | Créer l'arborescence `~/tp` | Navigation | 1 |
| 3 | Créer, éditer, copier un fichier | Edition des fichiers | 2 |
| 4 | Fichier caché et lien symbolique | Fichiers spéciaux | 2 |
| 5 | Un dossier en 700 | Droits | 2 |
| 6 | Un fichier en lecture seule | Droits | 1 |
| 7 | Un `.gitkeep` dans chaque sous-dossier | find | 2 |
| 8 | Installer `wget`, `zip`, `unzip` | Packages | 1 |
| 9 | Archiver un dossier | Téléchargement (zip) | 2 |
| 10 | Filtrer et compter | Pipes | 2 |
| 11 | Capturer un message d'erreur | Redirections | 1 |
| 12 | Chercher et remplacer | sed | 2 |
| 13 | Additionner une colonne | awk | 2 |
| 14 | Un script avec un paramètre | Scripts | 2 |
| 15 | Un script avec une condition | Conditions | 2 |
| 16 | Un script avec une boucle | Boucles | 2 |
| 17 | Une variable d'environnement permanente | Variables | 1 |
| 18 | Publier une page avec Apache | Configurer Apache | 3 |
| 19 | Un dépôt Git et un premier commit | Git | 2 |
| 20 | Une branche et une fusion | Git, branches | 3 |
| 21 | Installer et démarrer MariaDB | hors cours | 2 |
| 22 | Créer une base `rgpd` et un utilisateur | hors cours | 3 |
| 23 | Créer une table | hors cours | 2 |
| 24 | Insérer des données | hors cours | 2 |
| 25 | Exporter la base | hors cours | 3 |

Ne sont pas couverts : les disques et partitions, les processus, le réseau, `scp` et Docker (difficiles à vérifier à distance sans risque pour le serveur de l'élève), ni le déploiement GitLab (il dépend du serveur de l'école).

La connexion MariaDB passe par un tunnel dans la session SSH : l'élève n'a pas à exposer le port 3306.

## Envoi des emails avec Gmail

Le lien de connexion est envoyé depuis un compte Gmail, par SMTP. Dans `.env` :

```bash
GMAIL_USER=votre.adresse@gmail.com
GMAIL_APP_PASSWORD=abcdefghijklmnop
```

- `GMAIL_APP_PASSWORD` est un **mot de passe d'application**, pas le mot de passe du compte. Il se crée sur https://myaccount.google.com/apppasswords, une fois la validation en deux étapes activée, et se révoque au même endroit.
- Le lien envoyé utilise l'adresse du site, déduite de `DOMAIN`.
- Si `GMAIL_USER` est vide, aucun email n'est envoyé : l'inscription connecte directement (pratique en local et avec le bac à sable).

Le code d'inscription reste obligatoire : sans lui, n'importe qui pourrait faire envoyer des emails depuis ce compte.

## Bac à sable : essayer sans serveur

`docker-compose.sandbox.yml` ajoute une fausse machine d'élève (Debian, compte `eleve`, mot de passe `eleve`, `sudo` sans mot de passe).

```bash
docker compose -f docker-compose.yml -f docker-compose.sandbox.yml up -d
ssh eleve@127.0.0.1 -p 2222
```

Dans le formulaire SSH de la page : hôte `sandbox`, utilisateur `eleve`, port `22`.
Dans le bac à sable il n'y a pas de systemd : les services se démarrent avec `sudo service apache2 start` et `sudo service mariadb start`.

A réserver aux essais en local : le mot de passe est trivial, et ce mode autorise le correcteur à joindre des adresses privées.

## Administration

L'administration se fait par l'API, avec `curl` :

```bash
API=https://tp.example.org

# Connexion : le jeton est valable 30 minutes
TOKEN=$(curl -s -X POST $API/admin/login -H 'Content-Type: application/json' \
  -d '{"email": "vous@example.org", "password": "..."}' | jq -r .jwt)

# Résultats des élèves
curl -s $API/admin/results -H "Authorization: Bearer $TOKEN" | jq

# Liste des parcours
curl -s $API/admin/exercise_list -H "Authorization: Bearer $TOKEN" | jq

# Fermer (false) ou rouvrir (true) un parcours
curl -s -X POST $API/admin/exercise -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"name": "Production", "state": false}'

# Créer un parcours vide
curl -s -X POST $API/admin/add_exercise_group -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"name": "Mon parcours"}'
```

### Modifier les exercices

Les exercices sont des lignes de la table `exercise`. Le fichier `dbms/init/02-exercises.sql` n'est lu qu'à la création de la base : ensuite, on modifie la table directement.

```bash
docker compose exec dbms sh -c 'mariadb -u tp -p"$(cat /secrets/db_password)" tp'
```

Chaque exercice a un type (`kind`) :

| kind | Validé quand |
|------|--------------|
| `ssh` | le correcteur se connecte en SSH au serveur de l'élève |
| `command` | la sortie de `command`, exécutée en SSH dans le dossier personnel, vaut `expected` |
| `sgbdr` | le correcteur se connecte à la base `rgpd` de l'élève, via le tunnel SSH |
| `query` | la première colonne de la première ligne de `query` vaut `expected` |

Une commande de vérification affiche `ok` quand l'exercice est validé ; sinon, ce qu'elle écrit sur sa sortie d'erreur est montré à l'élève comme diagnostic. Les commandes du parcours par défaut utilisent pour cela une petite fonction `f "ce qui manque"`.

Les exercices sont joués dans l'ordre de `question_number`. Un exercice `command` doit venir après l'exercice `ssh`, un exercice `query` après l'exercice `sgbdr`. `description` et `clue` sont affichés en HTML ; `{{PUBLIC_KEY}}` y est remplacé par la clé publique du correcteur.

Attention à ce qu'un exercice ne soit pas invalidé par un exercice suivant (exemple vécu : compter les lignes de `/etc/passwd`, puis installer un paquet qui crée un compte système).

## API élève

La page web n'utilise que quatre routes, utilisables aussi avec `curl` :

```bash
# Inscription. Avec l'email configuré : envoie le lien et renvoie { "sent": true }.
# Sans email : renvoie directement { "access": "<jeton>", "expires_in": 2592000 }.
curl -s -X POST $API/user/register -H 'Content-Type: application/json' \
  -d '{"email": "eleve@example.org", "full_name": "Prénom Nom", "code": "<REGISTER_CODE>"}'

# Reconnexion d'un élève déjà inscrit : renvoie un lien par email, sans le code
curl -s -X POST $API/auth/link -H 'Content-Type: application/json' -d '{"email": "eleve@example.org"}'

# Echanger le jeton du lien reçu (ce qui suit #jwt=) contre un jeton d'accès
curl -s -X POST $API/auth/login -H 'Content-Type: application/json' -d '{"jwt": "<jeton du lien>"}'

# Enregistrer les informations SSH et corriger
curl -s -X POST $API/production/exercise -H "Authorization: Bearer <jeton>" \
  -H 'Content-Type: application/json' \
  -d '{"name": "ssh", "test": {"host": "203.0.113.10", "username": "ubuntu", "port": 22}}'

# Enregistrer les informations MariaDB et corriger
curl -s -X POST $API/production/exercise -H "Authorization: Bearer <jeton>" \
  -H 'Content-Type: application/json' \
  -d '{"name": "sgbdr", "test": {"username": "...", "password": "...", "host": "127.0.0.1", "port": 3306}}'

# Relancer la correction
curl -s -X POST $API/production/exercise -H "Authorization: Bearer <jeton>"
```

Exemple de réponse (abrégée) :

```json
{
  "error": {
    "title": "Clé refusée",
    "message": "ubuntu@203.0.113.10:22 - All configured authentication methods failed",
    "status_code": 422,
    "checks": [
      { "label": "Trouver l'adresse 203.0.113.10", "status": "ok" },
      { "label": "Joindre le port 22", "status": "ok" },
      { "label": "Se connecter en tant que ubuntu avec la clé du correcteur", "status": "ko" }
    ],
    "help": "Le serveur a répondu mais a refusé la clé du correcteur..."
  },
  "finished": false,
  "kind": "ssh",
  "question_number": 1,
  "name": "SSH - Ouvrir la porte au correcteur",
  "description": "...",
  "clue": "...",
  "user_points": 0,
  "exercise_points": 3,
  "total_point": 50,
  "passed": { "exercises": [] },
  "total_steps": 25,
  "connections": { "ssh": { "host": "203.0.113.10", "port": 22, "username": "ubuntu" }, "sgbdr": null }
}
```

- `error.checks` : ce que le correcteur a testé, dans l'ordre, jusqu'au contrôle qui a échoué.
- `error.help` : une piste en français. `error.message` : le constat brut sur le serveur de l'élève.
- `total_steps` : le nombre d'étapes. Les étapes à venir ne sont pas dévoilées : l'élève ne voit que l'étape en cours et sa progression.
- `connections` : les informations déjà enregistrées, sans le mot de passe.

## Mise en ligne sur un VPS

1. Faire pointer le nom de domaine vers le serveur : un enregistrement DNS de type A (par exemple `tp.example.org`) vers son adresse IP.
2. Ouvrir les ports 80 et 443 du serveur (pare-feu du serveur et de l'hébergeur).
3. Mettre `DOMAIN=tp.example.org` dans `.env`, puis `docker compose up -d`.

Le reverse proxy intégré (Caddy) obtient alors un certificat Let's Encrypt et le renouvelle tout seul : le site est sur `https://tp.example.org`, et le HTTP est redirigé vers le HTTPS. Si le certificat n'arrive pas : `docker compose logs caddy` (la cause est presque toujours le DNS ou un port fermé).

Le serveur doit aussi pouvoir sortir en SSH vers le serveur de l'élève, et le serveur de l'élève accepter les connexions SSH qui en viennent.

Seul Caddy est exposé : ni l'API ni la base ne sont joignables directement depuis Internet.

### Si un serveur web occupe déjà les ports 80 et 443

`docker compose up -d` échoue alors avec `listen tcp4 0.0.0.0:80: bind: address already in use`. Pour savoir qui tient le port : `sudo ss -ltnp | grep -E ':(80|443) '`.

Dans ce cas, le TP se place derrière le serveur web existant, qui garde la charge du HTTPS. Dans `.env` :

```bash
DOMAIN=
BIND_ADDRESS=127.0.0.1
HTTP_PORT=8080
HTTPS_PORT=8443
PUBLIC_URL=https://tp.example.org
TRUST_PROXY=2
```

Puis `docker compose up -d`, et dans le serveur web existant, un site pour le domaine qui renvoie vers `http://127.0.0.1:8080`.

Avec nginx (`/etc/nginx/sites-available/tp`, puis lien dans `sites-enabled`, `sudo nginx -t && sudo systemctl reload nginx`, et `sudo certbot --nginx -d tp.example.org` pour le certificat) :

```nginx
server {
    listen 80;
    server_name tp.example.org;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Avec Apache (modules `proxy` et `proxy_http` activés) :

```apache
<VirtualHost *:80>
    ServerName tp.example.org
    ProxyPreserveHost On
    ProxyPass / http://127.0.0.1:8080/
    ProxyPassReverse / http://127.0.0.1:8080/
</VirtualHost>
```

Ce qui protège le correcteur une fois en ligne :

- l'inscription exige le code `REGISTER_CODE` ;
- l'inscription, les connexions et la correction sont limitées en nombre de requêtes ;
- le correcteur refuse de se connecter à une adresse privée ou locale ;
- une seule correction à la fois par élève, avec un délai maximal de 10 secondes par connexion et par commande.

A savoir : le mot de passe MariaDB donné par l'élève est stocké en clair dans la base du correcteur (il est nécessaire pour rejouer la correction). L'énoncé lui demande d'utiliser un mot de passe dédié.

Les données vivent dans des volumes Docker, à sauvegarder : `dbms-data` (comptes et résultats), `secrets` (mot de passe de la base), `api-data` (clé SSH du correcteur : si elle change, l'élève doit réinstaller la nouvelle clé publique) et `caddy-data` (certificats).

Commandes utiles :

```bash
docker compose ps                 # état des services
docker compose logs -f api        # journal du correcteur
docker compose down               # arrêter (les données sont conservées)
docker compose down -v            # arrêter et tout effacer
```

## Développement

```bash
npm install
# une base MariaDB joignable (DB_HOST, DB_PASSWORD) et REGISTER_CODE dans l'environnement, puis :
npm run dev         # relance le serveur à chaque modification
npm run typecheck
```

```
src/
  server.ts                  démarrage, limites de débit, routes
  config.ts                  variables d'environnement
  routes/student.ts          inscription et correction
  routes/admin.ts            administration
  service/ExerciseRunner.ts  le moteur de correction
  utility/                   SSH, base de données, JWT, email, clé du correcteur
public/index.html            la page de l'élève
caddy/Caddyfile              le reverse proxy (HTTPS automatique)
dbms/init/                   schéma et parcours par défaut
sandbox/                     la fausse machine d'élève
```
