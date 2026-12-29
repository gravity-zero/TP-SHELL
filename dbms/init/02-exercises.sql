-- Le parcours par défaut, calqué sur le cours https://docs.glassworks.tech/unix-shell
-- (la partie MariaDB, en fin de parcours, vient du TP d'origine et n'est pas dans le cours).
--
-- Ce fichier n'est lu qu'à la création de la base. Ensuite, on modifie la table
-- `exercise` directement (voir README).
--
-- {{PUBLIC_KEY}} est remplacé par la clé publique du correcteur au moment de l'affichage.
-- Les descriptions et indices sont affichés en HTML : écrire &lt; pour un chevron.
-- Les commandes sont exécutées dans le dossier personnel de l'élève. Elles affichent ok si
-- l'exercice est validé ; sinon elles écrivent sur la sortie d'erreur ce qui manque, et
-- ce message est montré à l'élève : f "message" dans les commandes ci-dessous.
-- Dans une chaîne SQL, une apostrophe se double ('') et un antislash aussi (\\).
SET NAMES utf8mb4;

INSERT INTO `exercise_group` (`id`, `is_active`, `name`) VALUES (1, TRUE, 'Production');

INSERT INTO `exercise` (`group_id`, `question_number`, `kind`, `name`, `points`, `description`, `clue`, `command`, `query`, `expected`) VALUES
(1, 1, 'ssh', 'SSH - Ouvrir la porte au correcteur', 3,
 'Le correcteur doit pouvoir se connecter à votre serveur en SSH. Autorisez sa clé publique sur votre compte, puis indiquez l''adresse du serveur, votre nom d''utilisateur et le port SSH dans le formulaire.<br><code>{{PUBLIC_KEY}}</code>',
 'La clé publique se colle, sur une seule ligne, à la fin du fichier <code>~/.ssh/authorized_keys</code> de votre utilisateur. Le dossier <code>~/.ssh</code> doit avoir les droits 700 et le fichier les droits 600. Cours : <a href="https://docs.glassworks.tech/unix-shell/packages-reseau-internet/060-reseau/ssh" target="_blank" rel="noopener">SSH</a>.',
 NULL, NULL, ''),

(1, 2, 'command', 'Répertoires - Préparer le terrain', 1,
 'Tout le TP se passe dans un dossier <code>tp</code>, à la racine de votre dossier personnel. Créez-le, avec trois sous-dossiers : <code>docs</code>, <code>scripts</code> et <code>prive</code>.',
 'Votre dossier personnel s''écrit <code>~</code>. Les commandes utiles : <code>pwd</code>, <code>cd</code>, <code>mkdir</code>, <code>ls</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/fichiers-et-repertoires/030-fichiers/navigation" target="_blank" rel="noopener">Navigation</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -d tp ]; } || f "Le dossier tp n''existe pas dans votre dossier personnel"; { [ -d tp/docs ]; } || f "Le dossier tp/docs est introuvable"; { [ -d tp/scripts ]; } || f "Le dossier tp/scripts est introuvable"; { [ -d tp/prive ]; } || f "Le dossier tp/prive est introuvable"; echo ok', NULL, 'ok'),

(1, 3, 'command', 'Fichiers - Créer, éditer, copier', 2,
 'Créez un fichier <code>tp/docs/notes.txt</code> dont la première ligne est exactement <code>Bonjour</code> (ajoutez ce que vous voulez en dessous). Faites-en ensuite une copie identique nommée <code>tp/docs/notes.bak</code>.',
 'Pour éditer un fichier : <code>nano</code>. Pour le relire : <code>cat</code> ou <code>head</code>. Pour le copier : <code>cp</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/fichiers-et-repertoires/030-fichiers/edition" target="_blank" rel="noopener">Edition des fichiers</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/docs/notes.txt ]; } || f "Le fichier tp/docs/notes.txt est introuvable"; { [ "$(head -n 1 tp/docs/notes.txt)" = "Bonjour" ]; } || f "La première ligne de tp/docs/notes.txt est « $(head -n 1 tp/docs/notes.txt | head -c 60) » : il faut exactement « Bonjour » (attention aux majuscules et aux espaces)"; { [ -f tp/docs/notes.bak ]; } || f "La copie tp/docs/notes.bak est introuvable"; { cmp -s tp/docs/notes.txt tp/docs/notes.bak; } || f "tp/docs/notes.bak n''est pas identique à tp/docs/notes.txt"; echo ok', NULL, 'ok'),

(1, 4, 'command', 'Fichiers spéciaux - Caché et lien', 2,
 'Créez un fichier caché <code>.secret</code> dans <code>tp</code>. Créez aussi, dans <code>tp</code>, un lien symbolique nommé <code>raccourci</code> qui pointe vers <code>docs/notes.txt</code>.',
 'Un fichier est caché quand son nom commence par un point : <code>ls -a</code> le montre. Un lien symbolique se crée avec <code>ln -s</code>, et <code>ls -l</code> affiche vers quoi il pointe. Cours : <a href="https://docs.glassworks.tech/unix-shell/fichiers-et-repertoires/030-fichiers/fichiers-speciaux" target="_blank" rel="noopener">Fichiers spéciaux</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/.secret ]; } || f "Le fichier caché tp/.secret est introuvable"; { [ -L tp/raccourci ]; } || f "tp/raccourci n''existe pas, ou n''est pas un lien symbolique"; { [ "$(readlink -f tp/raccourci)" = "$(readlink -f tp/docs/notes.txt)" ]; } || f "Le lien tp/raccourci ne mène pas à tp/docs/notes.txt : il pointe vers « $(readlink tp/raccourci) »"; echo ok', NULL, 'ok'),

(1, 5, 'command', 'Droits - Un dossier privé', 2,
 'Le dossier <code>tp/prive</code> ne doit être accessible qu''à vous : tous les droits pour le propriétaire, aucun pour le groupe ni pour les autres.',
 'Les droits se règlent avec <code>chmod</code>. <code>ls -ld tp/prive</code> doit afficher <code>drwx------</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/droits/050-droits/droits-sur-les-fichiers" target="_blank" rel="noopener">Préciser les droits</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -d tp/prive ]; } || f "Le dossier tp/prive est introuvable"; { [ "$(stat -c %a tp/prive)" = 700 ]; } || f "Les droits de tp/prive sont $(stat -c %A tp/prive) : il faut tout pour le propriétaire et rien pour le groupe ni pour les autres"; echo ok', NULL, 'ok'),

(1, 6, 'command', 'Droits - Une copie en lecture seule', 1,
 'Protégez votre copie <code>tp/docs/notes.bak</code> : vous devez pouvoir la lire mais plus la modifier, et personne d''autre ne doit y avoir accès.',
 'En notation octale, lecture = 4, écriture = 2, exécution = 1, et on donne un chiffre pour le propriétaire, un pour le groupe, un pour les autres. Cours : <a href="https://docs.glassworks.tech/unix-shell/droits/050-droits/droits-sur-les-fichiers" target="_blank" rel="noopener">Préciser les droits</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/docs/notes.bak ]; } || f "Le fichier tp/docs/notes.bak est introuvable"; { [ "$(stat -c %a tp/docs/notes.bak)" = 400 ]; } || f "Les droits de tp/docs/notes.bak sont $(stat -c %A tp/docs/notes.bak) : il faut la lecture seule pour le propriétaire, et rien pour le groupe ni pour les autres"; echo ok', NULL, 'ok'),

(1, 7, 'command', 'Recherches - find', 2,
 'Avec une seule commande <code>find</code>, créez un fichier vide et caché nommé <code>.gitkeep</code> dans chacun des sous-dossiers de <code>tp</code>.',
 '<code>find</code> sait filtrer par type (<code>-type d</code> pour les dossiers) et lancer une commande sur chaque résultat avec <code>-exec ... {} \\;</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/recherches/040-recherches/find" target="_blank" rel="noopener">find</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -n "$(find tp -mindepth 1 -type d)" ]; } || f "Le dossier tp n''a aucun sous-dossier"; { [ -z "$(find tp -mindepth 1 -type d ! -exec test -e {}/.gitkeep \\; -print)" ]; } || f "Il manque le fichier .gitkeep dans : $(find tp -mindepth 1 -type d ! -exec test -e {}/.gitkeep \\; -print | tr ''\\n'' '' '')"; echo ok', NULL, 'ok'),

(1, 8, 'command', 'Paquets - Installer des outils', 1,
 'Installez les programmes <code>wget</code>, <code>zip</code> et <code>unzip</code> sur votre serveur.',
 'Sur Debian et Ubuntu, les paquets s''installent avec <code>apt</code>, précédé de <code>sudo</code>. Pensez à <code>sudo apt update</code> avant d''installer. Cours : <a href="https://docs.glassworks.tech/unix-shell/packages-reseau-internet/060-reseau/packages" target="_blank" rel="noopener">Installer des packages supplémentaires</a>.',
 'f() { echo "$1" >&2; exit 1; }; { command -v wget > /dev/null; } || f "Le programme wget n''est pas installé"; { command -v zip > /dev/null; } || f "Le programme zip n''est pas installé"; { command -v unzip > /dev/null; } || f "Le programme unzip n''est pas installé"; echo ok', NULL, 'ok'),

(1, 9, 'command', 'Archives - Compresser un dossier', 2,
 'Créez une archive <code>tp/docs.zip</code> qui contient le dossier <code>docs</code> et tout son contenu.',
 '<code>zip -r</code> archive un dossier entier, <code>unzip -l</code> liste le contenu d''une archive sans l''extraire. Cours : <a href="https://docs.glassworks.tech/unix-shell/packages-reseau-internet/060-reseau/telechargement" target="_blank" rel="noopener">Télécharger des fichiers</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/docs.zip ]; } || f "L''archive tp/docs.zip est introuvable"; { command -v unzip > /dev/null; } || f "Le programme unzip n''est plus installé : le correcteur en a besoin pour lire l''archive"; { unzip -l tp/docs.zip 2> /dev/null | grep -q ''docs/notes.txt$''; } || f "L''archive tp/docs.zip ne contient pas docs/notes.txt : est-ce bien le dossier docs entier qui a été archivé ?"; echo ok', NULL, 'ok'),

(1, 10, 'command', 'Pipes - Filtrer et compter', 2,
 'Écrivez les nombres de 1 à 100, un par ligne, dans <code>tp/nombres.txt</code>. Comptez ensuite combien de ces lignes contiennent le chiffre 7, et écrivez ce nombre (le nombre seul) dans <code>tp/sept.txt</code>.',
 '<code>seq</code> génère une suite de nombres, <code>grep</code> garde les lignes qui contiennent un motif, <code>wc -l</code> compte des lignes. On enchaîne avec un pipe <code>|</code> et on écrit dans un fichier avec <code>&gt;</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/pipes-et-redirections/110-pipes" target="_blank" rel="noopener">Pipes et redirections</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/nombres.txt ]; } || f "Le fichier tp/nombres.txt est introuvable"; { seq 1 100 | cmp -s - tp/nombres.txt; } || f "tp/nombres.txt ne contient pas exactement les nombres de 1 à 100, un par ligne (il fait $(wc -l < tp/nombres.txt) lignes)"; { [ -f tp/sept.txt ]; } || f "Le fichier tp/sept.txt est introuvable"; { [ "$(tr -d ''[:space:]'' < tp/sept.txt)" = "$(grep -c 7 tp/nombres.txt)" ]; } || f "tp/sept.txt contient « $(head -c 40 tp/sept.txt) » : ce n''est pas le nombre de lignes de tp/nombres.txt qui contiennent un 7"; echo ok', NULL, 'ok'),

(1, 11, 'command', 'Redirections - Capturer une erreur', 1,
 'Lancez la commande <code>ls /dossier-inexistant</code> : elle échoue. Relancez-la en envoyant son message d''erreur dans le fichier <code>tp/erreur.txt</code>.',
 'Les messages d''erreur ne sortent pas sur la sortie standard mais sur la sortie d''erreur, qui porte le numéro 2. Cours : <a href="https://docs.glassworks.tech/unix-shell/pipes-et-redirections/110-pipes/redirections" target="_blank" rel="noopener">Redirections des fichiers</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/erreur.txt ]; } || f "Le fichier tp/erreur.txt est introuvable"; { [ -s tp/erreur.txt ]; } || f "tp/erreur.txt existe mais il est vide : le message d''erreur est parti ailleurs que dans le fichier"; { grep -q ''dossier-inexistant'' tp/erreur.txt; } || f "tp/erreur.txt ne contient pas le message d''erreur de la commande ls /dossier-inexistant"; echo ok', NULL, 'ok'),

(1, 12, 'command', 'sed - Chercher et remplacer', 2,
 'Sans modifier <code>tp/docs/notes.txt</code>, produisez un fichier <code>tp/docs/salut.txt</code> : le même contenu, où chaque <code>Bonjour</code> est remplacé par <code>Salut</code>.',
 '<code>sed ''s/ancien/nouveau/g''</code> remplace un texte par un autre dans ce qu''il reçoit, et écrit le résultat sur sa sortie. Cours : <a href="https://docs.glassworks.tech/unix-shell/pipes-et-redirections/110-pipes/sed" target="_blank" rel="noopener">sed</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/docs/salut.txt ]; } || f "Le fichier tp/docs/salut.txt est introuvable"; { ! grep -q ''Bonjour'' tp/docs/salut.txt; } || f "Il reste des « Bonjour » dans tp/docs/salut.txt : $(grep -c ''Bonjour'' tp/docs/salut.txt) ligne(s) concernée(s)"; { sed ''s/Bonjour/Salut/g'' tp/docs/notes.txt | cmp -s - tp/docs/salut.txt; } || f "En dehors du remplacement de Bonjour par Salut, tp/docs/salut.txt devrait être identique à tp/docs/notes.txt"; echo ok', NULL, 'ok'),

(1, 13, 'command', 'awk - Additionner une colonne', 2,
 'Avec <code>awk</code>, calculez la somme de tous les nombres de <code>tp/nombres.txt</code> et écrivez-la (le nombre seul) dans <code>tp/somme.txt</code>.',
 '<code>awk</code> exécute un bloc pour chaque ligne, où <code>$1</code> est la première colonne, puis un bloc <code>END</code> à la fin : de quoi cumuler dans une variable et l''afficher. Cours : <a href="https://docs.glassworks.tech/unix-shell/pipes-et-redirections/110-pipes/awk" target="_blank" rel="noopener">awk</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/somme.txt ]; } || f "Le fichier tp/somme.txt est introuvable"; { [ "$(tr -d ''[:space:]'' < tp/somme.txt)" = 5050 ]; } || f "tp/somme.txt contient « $(head -c 40 tp/somme.txt) » : ce n''est pas la somme des nombres de 1 à 100"; echo ok', NULL, 'ok'),

(1, 14, 'command', 'Scripts - Un script avec un paramètre', 2,
 'Écrivez un script <code>tp/scripts/bonjour.sh</code> qui affiche <code>Bonjour</code> suivi de son premier paramètre : <code>tp/scripts/bonjour.sh monde</code> doit afficher <code>Bonjour monde</code>. Il doit pouvoir être lancé directement, sans écrire <code>bash</code> devant.',
 'Un script commence par <code>#!/bin/bash</code>, reçoit son premier paramètre dans <code>$1</code>, et doit avoir le droit d''exécution. Cours : <a href="https://docs.glassworks.tech/unix-shell/scripts/210-scripts/execute-script" target="_blank" rel="noopener">Exécuter un script</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/scripts/bonjour.sh ]; } || f "Le script tp/scripts/bonjour.sh est introuvable"; { [ -x tp/scripts/bonjour.sh ]; } || f "tp/scripts/bonjour.sh n''a pas le droit d''exécution (droits actuels : $(stat -c %A tp/scripts/bonjour.sh))"; { [ "$(tp/scripts/bonjour.sh monde 2>&1)" = "Bonjour monde" ]; } || f "« tp/scripts/bonjour.sh monde » affiche « $(tp/scripts/bonjour.sh monde 2>&1 | head -c 200) » au lieu de « Bonjour monde »"; { [ "$(tp/scripts/bonjour.sh Linux 2>&1)" = "Bonjour Linux" ]; } || f "« tp/scripts/bonjour.sh Linux » affiche « $(tp/scripts/bonjour.sh Linux 2>&1 | head -c 200) » : le script ne tient pas compte de son paramètre"; echo ok', NULL, 'ok'),

(1, 15, 'command', 'Scripts - Conditions', 2,
 'Écrivez un script exécutable <code>tp/scripts/majeur.sh</code> qui reçoit un âge en paramètre et affiche <code>majeur</code> à partir de 18 ans, <code>mineur</code> en dessous.',
 '<code>if [ ... ]; then ... else ... fi</code>, avec les comparaisons numériques <code>-lt</code>, <code>-ge</code>, etc. Cours : <a href="https://docs.glassworks.tech/unix-shell/scripts/210-scripts/conditions" target="_blank" rel="noopener">Conditions</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/scripts/majeur.sh ]; } || f "Le script tp/scripts/majeur.sh est introuvable"; { [ -x tp/scripts/majeur.sh ]; } || f "tp/scripts/majeur.sh n''a pas le droit d''exécution"; { [ "$(tp/scripts/majeur.sh 17 2>&1)" = "mineur" ]; } || f "Pour 17, le script affiche « $(tp/scripts/majeur.sh 17 2>&1 | head -c 200) » au lieu de « mineur »"; { [ "$(tp/scripts/majeur.sh 18 2>&1)" = "majeur" ]; } || f "Pour 18, le script affiche « $(tp/scripts/majeur.sh 18 2>&1 | head -c 200) » au lieu de « majeur »"; { [ "$(tp/scripts/majeur.sh 42 2>&1)" = "majeur" ]; } || f "Pour 42, le script affiche « $(tp/scripts/majeur.sh 42 2>&1 | head -c 200) » au lieu de « majeur »"; echo ok', NULL, 'ok'),

(1, 16, 'command', 'Scripts - Boucles', 2,
 'Écrivez un script exécutable <code>tp/scripts/compte.sh</code> qui reçoit un nombre N en paramètre et affiche les nombres de 1 à N, un par ligne, à l''aide d''une boucle.',
 'Une boucle <code>while [ ... ]; do ... done</code> avec un compteur fait l''affaire. On incrémente avec <code>COUNT=$(($COUNT + 1))</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/scripts/210-scripts/boucles" target="_blank" rel="noopener">Boucles</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/scripts/compte.sh ]; } || f "Le script tp/scripts/compte.sh est introuvable"; { [ -x tp/scripts/compte.sh ]; } || f "tp/scripts/compte.sh n''a pas le droit d''exécution"; { [ "$(tp/scripts/compte.sh 5 2>&1 | tr ''\\n'' '' '')" = "1 2 3 4 5 " ]; } || f "Pour 5, le script affiche « $(tp/scripts/compte.sh 5 2>&1 | head -c 200 | tr ''\\n'' '' '') » au lieu de 1 2 3 4 5 (un nombre par ligne)"; { [ "$(tp/scripts/compte.sh 3 2>&1 | tr ''\\n'' '' '')" = "1 2 3 " ]; } || f "Pour 3, le script affiche « $(tp/scripts/compte.sh 3 2>&1 | head -c 200 | tr ''\\n'' '' '') » : il ne tient pas compte de son paramètre"; echo ok', NULL, 'ok'),

(1, 17, 'command', 'Variables - Une variable d''environnement permanente', 1,
 'Faites en sorte que la variable d''environnement <code>TP_ENV</code> vaille <code>production</code> à chaque ouverture d''un terminal sur votre serveur.',
 'Une variable devient une variable d''environnement avec <code>export</code>. Le fichier <code>~/.bashrc</code> est lu à chaque nouveau terminal. Cours : <a href="https://docs.glassworks.tech/unix-shell/scripts/210-scripts/variables" target="_blank" rel="noopener">Variables</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f .bashrc ]; } || f "Le fichier ~/.bashrc est introuvable"; { grep -qE "^[[:space:]]*export[[:space:]]+TP_ENV=[\\"'']?production[\\"'']?[[:space:]]*\\$" .bashrc; } || f "Aucune ligne de ~/.bashrc n''exporte la variable TP_ENV avec la valeur production"; echo ok', NULL, 'ok'),

(1, 18, 'command', 'Apache - Publier une page web', 3,
 'Installez le serveur web Apache (paquet <code>apache2</code>), démarrez-le, et remplacez sa page d''accueil par une page <code>index.html</code> de votre cru qui contient le texte <code>Hello world</code>.',
 'Apache sert les fichiers du dossier <code>/var/www/html</code>, qui appartient à root. Le service se pilote avec <code>sudo systemctl start apache2</code> (ou <code>sudo service apache2 start</code>). Testez depuis le serveur avec <code>wget -qO- http://127.0.0.1/</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/configurer-apache/exercice1" target="_blank" rel="noopener">Configurer Apache</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -x /usr/sbin/apache2 ]; } || f "Apache n''est pas installé sur votre serveur"; { pgrep -x apache2 > /dev/null; } || f "Apache est installé, mais il ne tourne pas"; { command -v wget > /dev/null; } || f "Le programme wget n''est plus installé : le correcteur en a besoin pour lire la page"; { wget -qO- http://127.0.0.1/ | grep -q ''Hello world''; } || f "La page servie sur http://127.0.0.1/ ne contient pas le texte « Hello world »"; echo ok', NULL, 'ok'),

(1, 19, 'command', 'Git - Un premier dépôt', 2,
 'Installez <code>git</code>. Créez un dépôt dans un dossier <code>site</code>, à la racine de votre dossier personnel, et enregistrez-y un premier commit contenant un fichier <code>index.html</code>.',
 '<code>git init</code> crée le dépôt. Avant le premier commit, git veut connaître votre identité : <code>git config --global user.name</code> et <code>user.email</code>. Ensuite : <code>git add</code>, <code>git commit -m</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/git/410-git/010-notions-git" target="_blank" rel="noopener">Git, commandes</a>.',
 'f() { echo "$1" >&2; exit 1; }; { command -v git > /dev/null; } || f "Le programme git n''est pas installé"; { [ -d site ]; } || f "Le dossier site est introuvable dans votre dossier personnel"; { [ -d site/.git ]; } || f "Le dossier site existe, mais ce n''est pas un dépôt Git"; { git -C site rev-parse -q --verify HEAD > /dev/null 2>&1; } || f "Le dépôt site ne contient encore aucun commit"; { git -C site cat-file -e HEAD:index.html 2> /dev/null; } || f "Le dernier commit ne contient pas index.html : le fichier a peut-être été ajouté sans être commité"; echo ok', NULL, 'ok'),

(1, 20, 'command', 'Git - Branche et fusion', 3,
 'Dans le dépôt <code>site</code>, créez une branche <code>paragraphe</code>, ajoutez-y un commit qui modifie <code>index.html</code>, puis revenez sur votre branche principale et fusionnez-y <code>paragraphe</code>.',
 '<code>git checkout -b</code> crée une branche et s''y place, <code>git checkout</code> change de branche, <code>git merge</code> fusionne une branche dans celle où l''on se trouve. <code>git branch</code> indique où vous êtes. Cours : <a href="https://docs.glassworks.tech/unix-shell/git/410-git/020-branches-git" target="_blank" rel="noopener">Git, branches</a>.',
 'f() { echo "$1" >&2; exit 1; }; { git -C site rev-parse -q --verify refs/heads/paragraphe > /dev/null 2>&1; } || f "La branche paragraphe n''existe pas dans le dépôt site"; { [ "$(git -C site rev-list --count paragraphe)" -ge 2 ]; } || f "La branche paragraphe ne contient pas de nouveau commit"; { [ "$(git -C site branch --show-current)" != "paragraphe" ]; } || f "Vous êtes encore sur la branche paragraphe : revenez sur votre branche principale"; { git -C site merge-base --is-ancestor paragraphe HEAD; } || f "La branche paragraphe n''est pas encore fusionnée dans $(git -C site branch --show-current)"; echo ok', NULL, 'ok'),

(1, 21, 'command', 'MariaDB - Installer et démarrer le serveur', 2,
 'Installez le serveur de base de données MariaDB (paquet <code>mariadb-server</code>) et démarrez-le. Cette partie va au-delà du cours : aidez-vous de la documentation.',
 'Le service se pilote avec <code>sudo systemctl start mariadb</code> (ou <code>sudo service mariadb start</code>). <code>ps -A</code> permet de voir s''il tourne. Cours : <a href="https://docs.glassworks.tech/unix-shell/gestion-de-la-machine/070-gestion/processus" target="_blank" rel="noopener">Les processus</a>.',
 'f() { echo "$1" >&2; exit 1; }; { command -v mariadb > /dev/null || command -v mysql > /dev/null; } || f "MariaDB n''est pas installé sur votre serveur"; { pgrep -x ''mariadbd|mysqld'' > /dev/null; } || f "MariaDB est installé, mais le serveur ne tourne pas"; echo ok', NULL, 'ok'),

(1, 22, 'sgbdr', 'MariaDB - Une base et un utilisateur', 3,
 'Créez une base de données <code>rgpd</code>, ainsi qu''un utilisateur MariaDB avec un mot de passe et tous les droits sur cette base. Indiquez ensuite cet utilisateur et son mot de passe dans le formulaire MariaDB.<br>Le correcteur se connecte à la base depuis votre serveur, à travers la connexion SSH : inutile d''ouvrir le port 3306 sur Internet.',
 'Ouvrez la console avec <code>sudo mariadb</code>, puis : <code>CREATE DATABASE</code>, <code>CREATE USER ''nom''@''localhost'' IDENTIFIED BY ''motdepasse''</code> et <code>GRANT ALL PRIVILEGES ON rgpd.* TO ...</code>. N''utilisez pas un mot de passe qui vous sert ailleurs.',
 NULL, NULL, ''),

(1, 23, 'query', 'SQL - Créer une table', 2,
 'Dans la base <code>rgpd</code>, créez une table <code>clients</code> avec au moins les colonnes <code>id</code>, <code>nom</code> et <code>email</code>.',
 'Sélectionnez la base avec <code>USE rgpd;</code> puis utilisez <code>CREATE TABLE</code>. <code>SHOW TABLES;</code> permet de vérifier.',
 NULL, 'SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = ''rgpd'' AND table_name = ''clients'' AND column_name IN (''id'', ''nom'', ''email'')', '3'),

(1, 24, 'query', 'SQL - Insérer des données', 2,
 'Ajoutez au moins trois clients dans la table <code>clients</code>.',
 'La commande est <code>INSERT INTO clients (nom, email) VALUES (...)</code>. Vérifiez avec <code>SELECT * FROM clients;</code>.',
 NULL, 'SELECT COUNT(*) >= 3 FROM clients', '1'),

(1, 25, 'command', 'Sauvegarde - Exporter la base', 3,
 'Exportez la base <code>rgpd</code> dans un fichier <code>tp/rgpd.sql</code>.',
 'L''outil s''appelle <code>mariadb-dump</code> (ou <code>mysqldump</code>) : il écrit la sauvegarde sur sa sortie, à rediriger vers un fichier avec <code>&gt;</code>. Cours : <a href="https://docs.glassworks.tech/unix-shell/pipes-et-redirections/110-pipes/redirections" target="_blank" rel="noopener">Redirections des fichiers</a>.',
 'f() { echo "$1" >&2; exit 1; }; { [ -f tp/rgpd.sql ]; } || f "Le fichier tp/rgpd.sql est introuvable"; { [ -s tp/rgpd.sql ]; } || f "tp/rgpd.sql existe mais il est vide : l''export a échoué"; { grep -q ''CREATE TABLE .clients.'' tp/rgpd.sql; } || f "tp/rgpd.sql ne contient pas la table clients : est-ce bien la base rgpd qui a été exportée ?"; echo ok', NULL, 'ok');
