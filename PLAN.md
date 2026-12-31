# Projet Obélisque — shared plan

Open tasks and owners. Why: `CLAUDE.md`, `docs/regles/`, `docs/domaines/`. Finished: `PLAN-archive.md`.

## How to use this file

1. **Read** `CLAUDE.md`, then only your task's row: `grep -n '^| T18 ' PLAN.md`, then the `docs/domaines/` files of the paths you will touch (table in `docs/regles/domaines.md`).
2. **Claim** a task before starting: set `Status` to `doing` and put your name in `Owner`. Commit that first.
3. **One task, one owner.** To change someone else's task, add a note under it.
4. **Finish** by setting `Status` to `review` or `blocked` (`docs.mjs` refuses a `done` row here), with `Result` in at most 600 characters (state, what remains, limits), and add a line to the top of "Log" in `PLAN-archive.md`. The detail goes to the task's section of `PROGRESS.md`.
5. When a task is merged, the orchestrator (or the merger) moves its row to "Tâches terminées" in `PLAN-archive.md` and adds one line at the top of "Done" there. A backlog row that is settled moves to "Backlog clos" there with its reason; if an idea remains, a short row keeps it here under the same ID. `node test/docs.mjs` fails above 50,000 bytes.
6. **New ideas** go in the backlog (one line, at most 200 characters) under an ID reserved for you in your brief; never pick one yourself (`CLAUDE.md` §9). None left: put the line in your report. Do not start them unless the owner or the orchestrator ordered them into "Next".
7. **Never mark `done` on trust.** `done` means the checks of §7 (`docs/regles/verifications.md`) ran and passed. If something was only checked in emulation, say so.

Status values: `todo`, `doing`, `blocked`, `done`, `dropped`.

## Waiting on the owner

| ID | What | Since |
|---|---|---|
| T1100 | Mesurer la charge sur l'iPhone : demander d'abord la mise à jour de l'artefact « Test de charge » (`livraison.md`), l'ouvrir dans Safari (adresse : `performance.md`, « Load limits on a real iPhone »), renvoyer le texte copié. Ses chiffres passent avant la fluidité (B370, B424, B775) | 30 déc. |

## Next (ordered)

| ID | Task | Status | Owner | Notes |
|---|---|---|---|---|
| T1230 | **Nouvelle tête du héros dans le jeu** (propriétaire, 31 déc. : « we should definitely implement that », fluidité d'abord) | review | builder-visual | Joueur h1 : tête sculptée à toute distance, 3 niveaux (5 177, 2 703, 759 triangles), cinq expressions, paupières. Mini-mesure contre `main` : +0,4 à +4,0 % sur quatre vues ; `regression` sans écart. Reçu + 830 087 octets, carte graphique + 470 560. 127 programmes, accordés. Reste : avis sur iPhone, étreinte et coup vus de près. `docs/domaines/personnages/tete.md` |
| T1231 | **Têtes des passants proches à la même qualité** : même maillage et mêmes programmes, visages, âges, peaux et coiffures variés, hommes et femmes | todo | builder-visual | Après T1230 (mêmes fichiers) |
| T1232 | **Passants de loin ressemblant aux nouveaux** : niveaux moyens, foule et silhouettes reprennent peau, coiffure, barbe et carrure de la personne ; relais sans saut visible | todo | builder-visual | Après T1231 |
| T880 | Bd des Batignolles | review | | `docs/lieux/batignolles.md` |
| T1210 | Bd des Batignolles, Rome – Villiers | review | | `docs/lieux/villiers.md` |
| T821 | Louvre to Notre-Dame (owner, 29 Dec): five chained places, by car along the quay, on foot from the cour Carrée | doing | orchestrator | In the game; `rue:` rows in `PLAN-archive.md`. `ZONES_PROTO` 21 needed, so closed online until the server is redeployed by hand |
| T822 | `arts`: quai, pont des Arts | review | builder | v13, porte est ouverte (T824) ; `details-arts.md` |
| T972 | **Devantures de la gare, seconde vague (`pepiniere`, `amsterdam`)** : rues et relevé T770 (`docs/details-havre.md`) | todo | builder-devanture-simple | 8 rue d'Amsterdam fait (T1042). Le reste, 25 devantures, est arrêté par le propriétaire (30 déc.) : ne rien lancer sans son accord. Intérieurs : T1230b. Un dessinateur par numéro, `devantures.md` |
| T970 | Compteur de joueurs `/stats` | review | builder | `STATS_CLE` |
| T823 | `colonnade`: Colonnade, place du Louvre | review | builder | v11, en jeu, relue, corrigée ; reste porte sud ; image et iPhone non mesurés : `docs/lieux/colonnade.md` |
| T800–T806 | **Grands Boulevards, Opéra to République** (owner, 29 Dec): seven chained places; state, order and backlog (B1200–B1218): `docs/lieux/grands-boulevards.md` | blocked | | `capucines` et `montmartre` en jeu ; les cinq autres, brouillons, en pause (propriétaire, 30 déc.) |
| B1160 | Grand Prix, review of PR #349 | review | builder | Merged; not seen on iPhone; detail: `PLAN-archive.md`, `PROGRESS.md` |
| T740 | `paix`: the other façades | todo | builder-visual | Textures full (`docs/lieux/paix.md`) |
| B912 | (T594) Basin rims block three faces | todo | | Owner's choice |
| B1005 | Place Vendôme, what is left: `docs/lieux/vendome.md`; on the map its name flips twice at scale 0.09 | todo | | Owner decides |
| T457 | **Heavy bakes off the main thread** (ground, wall, clouds, hair), same pixels | todo | builder | After T444 |
| T700, T704, T705 | **Champs-Élysées jusqu'à l'Étoile**, la suite : `docs/lieux/champs-reste.md` | todo | | T700: rendering run, ask the owner |
| T72 | **Realistic people, then the square** (owner, 22 Dec: "pedestrians look really bad"; he likes cars, fluidity and gameplay) | doing | orchestrator | Stay on WebGL2. Limits: judged on a recent iPhone; same start, at most 25 MB loaded after play starts; crowd size stays, far detail gives way first; no character customisation; MIT files allowed if needed; reference shots never enter the repo. Now: T295 (daylight), independent look |
| T1061 | Rattacher environ 40 commerces à une pièce qui existe (accord du propriétaire, 30 déc. ; après T1062 ; sa propre PR) | todo | builder-devanture | 25 `cantine asiatique` vers `asiatique`, 8 `emploi` et 7 `voyages` vers `agence` ; vérifier chaque enseigne, certaines clés sont mal étiquetées ; aux Mathurins (T1063) : `mtkochi`, `mtbol`, `mthako`, `mthako2`, `mtnouilles`, `mtnusa` |
| T1243 | Butte Montmartre : relevé et brouillon du lieu `butte` | review | builder-simple | `docs/details-butte.md`, `tools/lieux/butte/`, commerces. Volumes et relief repris par T1244. Teintes et commerces non vérifiés sur photo. |
| T1242 | Basilique du Sacré-Cœur (PR 453, OrqueStoique21) | review | builder-gameplay | `commun/sacre_coeur.py`, posée dans `butte` par T1244 (`docs/details-sacre-coeur.md`, §14). Reste : l'image par seconde, le relevé (B1649), les sculptures (B1650). |
| T1244 | Butte Montmartre : sol, relief, murs, marches de `butte`, basilique posée | review | builder-visual | Hors jeu. On monte de la place Saint-Pierre au porche (49 m) et on redescend, par chaque volée et chaque allée : `client/test/t1244-butte.test.mjs`. 32 978 triangles de près sans la basilique, 22 appels, textures 19,9 Mio. Reste : funiculaire, halle, carrousel (T1245), ski ; `proto` et serveur avant d'ouvrir. Image par seconde et iPhone non mesurés. Détail : `docs/details-butte.md`, `PROGRESS.md`. |
| T1246 | Butte Montmartre : Paris vu du parvis, façade sud de la basilique | review | builder-visual | Hors jeu. Nappe de toits (1 788 triangles, 1 appel), repères à leur vraie direction (témoin `butte-loin`), horizon inchangé ailleurs. Façade sud lisible (la cuisson ignorait la carte d'environnement). Reste : B1657 ; image par seconde et iPhone non mesurés. Détail : `docs/details-butte.md`. |
| T1245 | Butte Montmartre : funiculaire, halle Saint-Pierre, carrousel, prêts à poser | review | builder-visual | `docs/lieux/monuments-butte.md`. 3 916 triangles, 5 appels, aucune texture ; cabines (fermées) et manège sur l'heure commune. Reste : pose et `animerButte` dans `butte` (T1244), altitudes à recaler, hauteurs estimées. Jamais vu en jeu. |
| T1249 | Butte Montmartre : assemblage et entrée dans le jeu | review | builder-visual | Funiculaire, halle et carrousel posés de plain-pied, cabines et manège à l'heure commune, vie sur le relief, ouverte par la carte (niveau 25). 48 111 triangles au pire, 25 appels, 1,11 Mo compressés. **Serveur à redéployer AVANT la page**, sinon lieu gris. Reste : ski et police (PR suivante), B1663, B1664 ; image par seconde et iPhone non mesurés. Détail : `docs/details-butte.md`, `PROGRESS.md`. |
| T1122 | `CLAUDE.md` court (propriétaire, 30 déc. : « en dessous de 3 ko ») | review | builder | `CLAUDE.md` 29 996 → 2 509 octets : interdits, règles les plus oubliées, table « avant de… lis… » qui porte §1 à §9. Le reste dans `docs/regles/` (5 fichiers, 28 477 octets, lus au besoin). `docs.mjs` : plafonds, fichiers nommés, numéros § ; 8 essais rouges. Agents builder et relecteur lisent `strictes.md` et `verifications.md`. Supprimé : état du 23 déc. détaillé, récits d'incidents (`PROGRESS.md`). Non lancés : vitest entier, rendu |
| T1123 | Docs de domaine lisibles : `decor.md` d'abord (propriétaire, 30 déc.) | review | builder | `decor.md` 310 913 → 10 249 octets, lu en entier ; 11 sujets dans `docs/domaines/decor/` (3 817 à 15 788 octets) ; l'ancien texte tel quel dans `decor/histoire/` (cherché, jamais lu). `docs.mjs` : plafond 16 000, sujets nommés et existants, « Files » lus dans les sujets ; 5 essais vus rouges. Recette : `docs/domaines/METHODE.md`, outil `tools/docs/domaine.py`. 241 numéros et 321 noms de fichiers retrouvés, 0 manquant. Non lancés : vitest entier, rendu. Reste : autres domaines (B1552) |
| T1124 | Docs de domaine lisibles : `personnages.md` (propriétaire, 30 déc.) | review | builder | `personnages.md` 269 863 → 10 011 octets ; 12 sujets dans `docs/domaines/personnages/` (7 211 à 15 811), ancien texte dans `histoire/`. Couverture : 161 numéros, 290 fichiers, 0 manquant. Suite : histoire de `paquet` et `tenues` relue en entier, règles remises, 3 erreurs corrigées (PROGRESS). Restent : ligne « Files » périmée de `rendu.md` (`FAR_PAQUET` 18 m, vaut 13,5) ; 2 renvois dans `comportements.md`. Non lancés : vitest entier, rendu |
| T1125 | Docs de domaine lisibles : `comportements.md` (suite de T1123 ; propriétaire, 30 déc.) | review | builder | `comportements.md` 209 932 → 10 176 octets, lu en entier ; 13 sujets dans `docs/domaines/comportements/` (6 425 à 13 252 octets) ; ancien texte tel quel dans `comportements/histoire/`. Couverture : 177 numéros et 296 noms de fichiers retrouvés, 0 manquant ; 30 numéros en histoire seule. Constantes et fonctions citées cherchées dans le code : aucune disparue. `docs.mjs` vert. Non lancés : vitest, rendu. Reste : renvois « Caractères » de `jeu.md` et `personnages.md` (autres agents) |
| T1126 | Docs de domaine lisibles : `jeu.md` (propriétaire, 30 déc.) | review | builder | `jeu.md` 166 454 → 9 568 octets, lu en entier ; 14 sujets dans `docs/domaines/jeu/` (3 408 à 14 150 octets) ; l'ancien texte tel quel dans `jeu/histoire/`. Plan `tools/docs/plan-jeu.txt`. T1130 de `main` reporté dans `interface.md`. Couverture : 0 numéro, 0 fichier introuvable. Constantes citées confrontées au code : seule `vientDeHaut` n'existe plus (déjà dit). Renvois d'autres docs pointés sur les sujets. Aucun code, aucun essai de rendu. |
| T1134 | Docs de domaine lisibles : `reseau.md` et `livraison.md` (propriétaire, 30 déc.) | review | builder | Fait, `docs.mjs` vert. Reste : décision du propriétaire sur les identifiants d'artefact dans `livraison/histoire/copies.md` (PROGRESS). Débits non refaits, réglages Render et GitHub non vérifiés. Texte entier : `PLAN-archive.md`. |
| T1135 | Docs de domaine lisibles : `tests.md`, le dernier (propriétaire, 30 déc.) | review | builder | `tests.md` 39 475 → 8 475 octets, lu en entier ; 4 sujets dans `docs/domaines/tests/` (`commande`, `vitest`, `navigateur`, `depot` ; 8 161 à 13 716 octets) ; ancien texte tel quel dans `tests/histoire/`. Plan `tools/docs/plan-tests.txt`. Couverture : 77 numéros, 120 fichiers, 0 introuvable. Options, ports, plafonds relus dans le code ; budget du banc chaud corrigé (150 appels, non 140). Reste : relecture. Aucun essai vitest ni de rendu lancé. |
| T1131 | Docs de domaine lisibles : `lumiere.md` (propriétaire, 30 déc.) | review | builder | `lumiere.md` 149 281 → 9 614 octets, lu en entier ; 13 sujets dans `docs/domaines/lumiere/` (4 854 à 12 619 octets) ; l'ancien texte tel quel dans `lumiere/histoire/`. Plan `tools/docs/plan-lumiere.txt`. Couverture : 0 numéro, 0 fichier introuvable. 390 noms cités confrontés au code : seule `RIDEAUX` n'existe plus (dit dans `pierre.md`) ; lueur des pièces tranchée à 0,62. Renvois de `main` (4) reportés. Aucun code, aucun essai de rendu, vitest non lancé. |
| T1132 | Docs de domaine lisibles : `voitures.md` (propriétaire, 30 déc.) | review | builder | `voitures.md` 122 427 → 10 826 octets, lu en entier ; 13 sujets dans `docs/domaines/voitures/` (3 850 à 10 512 octets) ; l'ancien texte tel quel dans `voitures/histoire/`. Plan `tools/docs/plan-voitures.txt`. Couverture : 0 numéro, 0 fichier introuvable. Environ 190 identifiants cités confrontés au code : tous existent. Renvoi de la batte (`strictes.md`) pointé sur son sujet. Aucun code, aucun essai de rendu, vitest non lancé. |
| T1170 | Barrières de trottoir et lampadaires à une lanterne dans le mobilier commun (propriétaire, 30 déc. : « vas-y lance les barrières et lampadaires ») | review | builder-visual | 560 travées, 131 lisses de bornes et 134 lanternes remplacées près du joueur dans 10 lieux, par rangées entières ; plafond de 9 000 inchangé, 0 appel de plus. Près de l'Opéra : + 0,7 à + 2,7 % de temps d'image. Retouches après relecture : `t1170-retouches`. Restent simples : autres dessins (B1600). À 20 m, la diagonale devient une croix. Jamais vu sur iPhone. `moteur.md`, « Mobilier commun » |
| T1230b | Rue d'Amsterdam : intérieurs partagés posés par l'outil, sans retouche (T1230 avant la fusion : numéro pris par la tête du héros) | review | builder-devanture | 37 façades sur 61, détail dans `PROGRESS.md`. Non faits : vitest entier, essais de rendu, photos après retrait, iPhone |
| T1205 | (B1629) CI : un lot dont le choix des essais échoue ne partage pas seul | review | builder-gameplay | Avec `--lot` et `--selection`, un choix impossible est repris deux fois puis arrête le lot en rouge avant vitest. Sans `--lot`, tout lancer, comme avant. Essais rouges sans la correction. Pas vu sur GitHub avec un vrai raté de Git |
| T1220 | (T1221 à T1225) Passe des défauts vus en jouant : bras droit de la course, tremblement à bord du train, câlin à côté d'un tiers, demi-tour en trottinette, bruit des moteurs, explosion | review | Straussette | Restent : écoute des sons et vue sur iPhone. Voitures : aucune dans les lieux piétons, moins de places au Louvre, à la Pépinière, au Pont-Neuf et aux jardins des Champs ; en ajouter demande de refaire ces paquets |
| T1240 | Relief par lieu (sol en hauteur), repris de la PR 308 (OrqueStoique21), pour la future `butte` | review | builder-gameplay | `shared/relief.ts`, champ `sim.relief` du paquet ; aucun lieu ne s'en sert, rien de visible. Mode d'emploi : `docs/lieux/moteur.md`. Reste : les lecteurs qui l'ignorent (B1646). Aucun essai de rendu. |
| T1241 | Lieu « sans rue », joint par la carte seulement, pour la future `butte` (propriétaire, 31 déc.) | review | builder-gameplay | Marque `sansRue` (catalogue, fiche, `lieu.py --sans-rue`, contrôle), relief écrit depuis la fiche (`paquet.relief`), grille des marcheurs sous 1 ms en médiane à 2 850 m (Node). Aucun lieu ne s'en sert. Mode d'emploi : `docs/lieux/moteur.md`. Reste pour `butte` : son `proto`, `ZONES_PROTO` relevé, serveur redéployé avant la page. Aucun essai de rendu. |
| T1243 | Butte Montmartre : relevé et brouillon du lieu `butte` | review | builder-simple | `docs/details-butte.md`, `tools/lieux/butte/`, commerces. Volumes et relief repris par T1244. Teintes et commerces non vérifiés sur photo. |
| T1242 | Basilique du Sacré-Cœur (PR 453, OrqueStoique21) | review | builder-gameplay | `commun/sacre_coeur.py`, posée dans `butte` par T1244 (`docs/details-sacre-coeur.md`, §14). Reste : l'image par seconde, le relevé (B1649), les sculptures (B1650). |
| T1244 | Butte Montmartre : sol, relief, murs, marches de `butte`, basilique posée | review | builder-visual | Hors jeu. On monte de la place Saint-Pierre au porche (49 m) et on redescend, par chaque volée et chaque allée : `client/test/t1244-butte.test.mjs`. 32 978 triangles de près sans la basilique, 22 appels, textures 19,9 Mio. Reste : funiculaire, halle, carrousel (T1245), panorama, ski ; `proto` et serveur avant d'ouvrir. Image par seconde et iPhone non mesurés. Détail : `docs/details-butte.md`, `PROGRESS.md`. |
| T1251 | Butte : la neige et les skis cachés | review | builder-visual | Skis derrière la gare basse, fondu de 3 s, jour gris, piste, filets, passants écartés, retour de l'été à l'identique. Aucun programme de plus ; au pire 30 appels et 56 521 triangles sur 60 000. À pied, la piste est fermée. Interface pour T1252 et T1253 : `docs/domaines/jeu/neige-butte.md`. Reste : image par seconde et iPhone non mesurés. |
| T1252 | Butte : les policiers branchés au jeu (B1659) | review | builder-gameplay | Viennent et partent avec la neige : cinq corps prêtés, ESQUIVER, plaquage, menottes, carton, reprise au pied ; applaudissent au départ du skieur. Rondes hors piste. Interface T1253 : `police.md`. Reste : allègement du calcul (B1667), équilibre par l'est (B1668), image par seconde, tenue avec le paquet de personnes, iPhone. |
| T1253 | Butte : la descente à ski sur bosses, branchée au jeu (B1661) | review | builder-gameplay | CHAUSSER, S'ÉLANCER, ABSORBER, figures, VUE, ralenti, note sur 100, REJOUER, QUITTER, épreuve `bosses`, police jointe : `docs/domaines/jeu/bosses.md`. Reste : image par seconde, sons, iPhone, joueur distant, montée à pied, partie jouée par une personne. |
| T1247 | Butte : règle des policiers | review | builder-gameplay | Règle et essais, pas branchée (B1659). `comportements/police.md`. |
| T1248 | Butte : règle de la descente à ski (`shared/bosses.ts`), épreuve `bosses` | review | builder | Rien dans le jeu : `docs/domaines/jeu/bosses.md`. Jamais joué par une personne. |
| T1226 | Pigeons de la place redessinés : forme lisse, plumages, pattes, ombre au sol, vrais battements d'ailes (propriétaire, 31 déc.) | review | builder | `pigeons-dessin.ts`. 306 triangles sous 13 m, 82 au-delà (24 avant) ; + 1 appel au plus, 0 dans la vue de départ ; page + 6,3 Ko ; 124 programmes, inchangé. Non mesuré : temps d'image. Limites : pas d'ombre des arbres ou des monuments sur les oiseaux ; ils peuvent passer tout près de la caméra à l'envol. Suite : plus d'objet créé par image, fin de la suite sans chute. Reste : vue sur iPhone |
| T1260 | Caméra variable, essai (propriétaire, 31 déc.) | review | builder-visual | À pied 2 m à l'arrêt, 2,6 en marche (inchangé), 3 au sprint ; voiture 6,3 m. Pas d'approche contre une voiture : près des garées, souvent 2,6 m. Non mesuré : temps d'image. Reste : avis sur planches, iPhone |

## Rues en cours

One row per street being built, kept by its own branch (owner, 28 Dec). Read every branch's rows before starting: `git fetch -q origin; git grep -h '^| rue:' $(git branch -r | grep -v '>') -- PLAN.md | sort -u` (the row of the branch it names is the right one). To agree with a neighbour, edit your row and comment on its PR.

| Rue | Branche | Fait | Portes (x ; y) et raccord | Touche aussi |
|---|---|---|---|---|
| rue:poissonniere | `claude/peaceful-carson-rl6lf8` (fusionnée) | brouillon, en pause (propriétaire, 30 déc.) | `montmartre` → `poissonniere` (1109 ; 1291), n (0,977 ; 0,211) |  |
| rue:bonnenouvelle | `claude/peaceful-carson-rl6lf8` (fusionnée) | brouillon, en pause (propriétaire, 30 déc.) | `poissonniere` → `bonnenouvelle` (1466 ; 1366), n (0,979 ; 0,203) |  |
| rue:saintdenis | `claude/peaceful-carson-rl6lf8` (fusionnée) | brouillon, en pause (propriétaire, 30 déc.) | `bonnenouvelle` → `saintdenis` (1797 ; 1416,5), n (0,996 ; 0,091) |  |
| rue:saintmartin | `claude/peaceful-carson-rl6lf8` (fusionnée) | brouillon, en pause (propriétaire, 30 déc.) | `saintdenis` → `saintmartin` (2128,6 ; 1458), n (0,993 ; 0,121) |  |
| rue:republique | `claude/peaceful-carson-rl6lf8` (fusionnée) | brouillon, en pause (propriétaire, 30 déc.) | `saintmartin` → `republique` (2550 ; 1553,5), n (0,977 ; 0,215) |  |
| rue:batignolles | `claude/lieu-batignolles` | à relire | `clichy` → `batignolles` (-507 ; 1962) | `clichy` |
| rue:villiers | `claude/lieu-villiers` | à relire | `batignolles` → `villiers` (-813 ; 1677), n (-0,732 ; -0,681) | `batignolles`, `shared/proto.ts` |

## Pris ailleurs (relevé du 30 déc.)

Sujets tenus par une autre branche ou une autre session. Avant d'en prendre un, ou de toucher ces fichiers : `gh api repos/guillim/projet-obelisque/pulls`. Une ligne s'ôte quand sa PR est fusionnée ou fermée.

| Qui | Sujet | À ne pas toucher en parallèle |
|---|---|---|
| PR 424 | T1100, page de mesure de charge sur iPhone | `client/charge/` ; ses chiffres d'abord, puis la fluidité (B370, B424, B775) |
| PR 425 | T1070, corrections du mobilier commun | `zones/mobilier.ts`, `haussmann`, `garnier` ; B748, B1112 |
| Session « intérieurs magasin » | T1061 à T1063, intérieurs des boutiques | `tools/lieux/commun/metier_*`, `mathurins`, `tronchet`, `vignon` ; B740, B1057 à B1059, B1320, B1324, B1381, B1382, B1385, B1444, B1488, B1493 |
| PR 395 (Straussette) | T880, `batignolles`, de `clichy` au métro Rome ; cinq morceaux suivent vers l'Étoile | `clichy`, `amsterdam`, `shared/proto.ts` ; B1037, B1038 |
| PR 419, 420 (Robirobz) | Train Saint-Lazare – Pont-Cardinet | `shared/train.ts`, `jeu/train.ts` |
| PR 279, 310, 379, 401, 410, 412 (OrqueStoique21) | Nuit du festival : sapin, papillon, manège, gong, tenue à vélo, Envol | `decor/festival.ts`, `decor/nuit.ts`, `jeu/passage.ts`, `jeu/rendu.ts`, `shared/festival.ts` ; B537, B542, B551 |
| PR 308 (OrqueStoique21) | Butte Montmartre : relief par lieu repris sur `main` par T1240, métro abandonné pour l'instant (propriétaire, 31 déc.) | `zones/zones.ts`, `zones/paquet.ts`, `zones/cycle.ts`, `shared/world.ts`, `relief.ts`, `walker.ts` ; B443, B904 |

## Backlog (not ordered, not started)

Closed rows, each with its reason: "Backlog clos" in `PLAN-archive.md`.

| ID | Idea |
|---|---|
| B1550 | (T1120, d'après le code) Manèges, traîneau, train : le pouce ne tourne plus la vue à l'horizontale, `rendu.ts` remet `look.dx` à zéro avant que leur caméra le lise ; la verticale marche | todo |
| B1551 | (T1120) Trous étroits du sol au pied d'une façade : `tronchet` (-14,3 ; 934,1), `orfevres` vers (2116 ; -414) et (2117 ; -411) ; trouvés par les essais, non vus en jeu | todo |
| B1594 | (T1161) À plusieurs, quand le vrai tissu passe d'un joueur à un autre (0,5 s), les manches de l'autre paraissent déchirées en vue agrandie | todo |
| B1590 | (T1161) Cheveux du héros : longues mèches qui bougent et lisière du front, vue de près en touffes ; aujourd'hui des cartes fixes sur le crâne | todo |
| B1591 | (T1161) Jean du héros vu de face en plein soleil : taches claires dures au genou et à l'entrejambe (normales creusées de `livrer.py`) | todo |
| B537 | Rouvert (T1034 ; fermé à tort par T1021) : monde de Noël, vus de (36 ; 14) vers le nord, trois morceaux vert sombre du sapin (`noel-sapin-aiguilles`) flottent dans le ciel. La PR #279 s'occupe du sapin | todo |
| B1486 | (T1034, d'après le code, non vu en jeu) Les passants d'un lieu évitent la place d'un deux-roues, pas l'endroit où un joueur l'a reposé : leur grille est calculée à l'ouverture | todo |
| B1464 | (T824) `pontneuf`: Monnaie, Mazarine, Institut, Palais and the prow of the Vert-Galant are plain shapes from the bridge | todo |
| B1157 | (T703) Rond-Point: background buildings (front near y -118) stand over the real gardens and hide the Grand Palais court and Palais d'Antin; open them, then give Antin its relief |
| B1037 | Clichy: refuge signs, beacons, lights; small round west refuge (`details-clichy.md`) |
| B1038 | Clichy: planted bed of the west esplanade |
| B2 | Battle-royale style mode, the owner's second gameplay option after free roam |
| B25 | Square, not built: signal cabinets, lane separators, planters, plaques, dropped kerbs, kerb line, event layer (list: `PLAN-archive.md`) |
| B31 | After T21: **same rules for everyone**: pedestrians should also stop an AI car by standing in its way, take it, drive off and leave it. Looked at in T121, not started: needs a driving mind for NPCs and a server that knows them. Detail: `PLAN-archive.md` |
| B68 | (after B307; detail: PLAN-archive.md, « B68 ») Statues, Marly horses and fountain figures have no faces, hands or drapery: sculpt them offline if the owner wants |
| B77 | After T8, cars: metallic flake, far-side window tint, supermini collision length, brake flag online. Detail: `PLAN-archive.md` |
| B72 | (T130 did the fall forward and the prone get-up) Still open: a real pivot clip, start/stop clips. Neither pack has them: write them with `Body` of `tools/anim/prise.py` (PROGRESS, T129). A forward fall must still raise `tilt` (T116 reads it in `guet.ts`). |
| B102 | T40: far blocks from OpenStreetMap footprints; bend the Seine west of the bridge. Detail: `PLAN-archive.md` |
| B100 | T38: soft car reflections (128 px cube faces); a 1024 × 512 source costs about +4.7 MB: iPhone first. Detail: `PLAN-archive.md` |
| B533 | T251: crash smoke still cuts on walls, posts and cars: a clip plane per puff. Detail: `PLAN-archive.md`. Regardée le 30 déc. (T1024) : la seule bonne voie est un plan de coupe par bouffée (shader) |
| B284 | T112: outline of parked cars at the 75/80 m switch; the hull could also serve AI and shared cars beyond 120 m; needs the frame-time run. Whole text in `PLAN-archive.md` |
| B323 | T129: the river side of the south pavement is no quay spot: a walking zone on the promenade (full text: `PLAN-archive.md`) | todo |
| B424 | T184: 47 players in view give 356,994 triangles (over 350,000); crowd body for far players, fewer name labels | todo |
| B425 | T184: a detail-level change is still a pop per person: give it the screen-door dissolve. Detail: `PLAN-archive.md` |
| B130 | `t5` needs ~20–25 min (renders every frame on purpose; cap 40 min): make it cheaper. Regardée le 30 déc. (T1020) : l'essai rend chaque image exprès ; l'alléger demande de le lancer |
| B172 | Shadows beyond the ground and kerbs (T81): lawns, gardens, far ground, cars, people and barriers do not receive the dynamic shadow; none is nearly free (T115). Whole text in `PLAN-archive.md` |
| B775 | Triangles over 350,000 (T160, B543, B615, B713, B790): concert from the stage 460,000, inside the audience 368,000 to 408,000, night obelisk at 30 m 372,000, Tuileries near the limit; ideas: far shapes for `ornements`, fewer crowd details |
| B779 | T425: ground under an opened building is one flat colour; zone generators still write the T284 screens; church gate posts (±5, 492) have no solid |
| B237 | Crowd hair still a helmet beyond the 40 nearest people (T371, T398 done). T97 dropped by the owner; its code: 562efb25 |
| B370 | After T155: concert spectators are 110-triangle skinned bodies at any distance (16,500 triangles from across the square); far ones could take the far silhouettes of `personnages/silhouettes.ts` if raised arms and dance can be hinted. Detail: `PLAN-archive.md` |
| B422 | T183: paint wear on asphalt is a soft speckle; real paint cracks in plates of 5 to 20 cm. Detail: `PLAN-archive.md` |
| B445 | T288, T381 done. From a zone, still drawn at any distance: pigeons, scooters, balloons, truck, booths; street throat (y < 200) at 134 to 137 calls (`moteur.md`). Regardée le 30 déc. (T1028) : restent ballons, camion, cabines et scène, quelques appels à gagner |
| B442 | (T191) Opening rue Royale: atlas upload is one step of 182 to 270 ms (software; limit 30): iPhone first. Detail: `PLAN-archive.md` |
| B443 | rue Royale: church steps cannot be climbed; night look (B570). Regardée le 30 déc. (T1024) : demande des surfaces praticables dans `shared/` et dans le paquet |
| B591 | (T272) Stance: asymmetric feet, a step at each leg change; bake in `retarget.py` |
| B496 | (T230) Winged groups of the garden gate: rider hidden, wing reads as a blade; remodel both. Detail: `PLAN-archive.md` |
| B497 | (T230) Seen from outside a pair at about 35° off its pedestal's axis, a horse group is head-on and reads as a narrow column; give the head-on view a silhouette (forelegs spread sideways, croup and shoulders at different yaws) |
| B490 | T220: the crowd body's coarse level starts at 16 m and shows on people who stand (full text: `PLAN-archive.md`) |
| B542 | Festival night: lamps light neither reliefs nor kerbs and shine through columns; windows pale at 30 to 60 m; far blocks and west gardens too light (Christmas done, T435) |
| B754 | Found in T397: the horses' far level (`LOIN`) loses the hind legs and floats; T397 only pushed it from 120 to 200 m. Decimate the near mesh instead | todo | builder-visual | |
| B551 | T257: the south bank at night is a dark band: lit windows and quay lamps in `nuit-flaques`. Detail: `PLAN-archive.md` |
| B553 | T258: baked self-shade missing on pack bodies at levels 2 and 3; refit colour bands at the 14 m swap (full text: `PLAN-archive.md`) |
| B652 | (T302) Flowers and road-side roofs done in pack 17. Left: the City kiosk set is not parsed into real stall and kiosk footprints |
| B656 | (T302) Place de la Madeleine: the slab's north kerb is straight at y = 648 where the survey has it askew (y 642 in the west to 652 in the east); moving it moves the north road, its two crossings, lamps and the cycle track's end |
| B657 | (T302) Flower cards: soft under 2 m, one-sided, no buckets on the ground; plain trough parapets. Detail: `PLAN-archive.md` |
| B616 | T288: nothing ties `ZoneCat.ecran` to the pack's real walls (pixel probe not in the suite). Regardée le 30 déc. (T1020) : un paquet seul n'est pas étanche (sauf `madeleine`), il faut ses voisins et les maillages de la place |
| B613 | T287: tan pack block floats on the south gate pier's back (108.3, -15.6). Regardée le 30 déc. (T1021) : le bloc vient de `tools/map/zones_tuileries.py` (dos des deux piles) : paquet des Tuileries à refaire |
| B504 | T233, T250: soft leaves within 11 m: 1024 px atlas or fine leaf grain, measured (full text: `PLAN-archive.md`) |
| B692 | T351 : la foule ambiante ne danse pas au concert ; il faut une boucle de danse sur l'horloge musicale dans `concert.ts` (corps de foule et personnes entières, téléphones, attitudes, sortie de foule). Regardée le 30 déc. (T1023) : boucle de danse à créer pour les deux corps, calée sur la musique |
| B634 | No sitting on the bus shelter benches of the square (`SIEGES_PLACE`); garden armchairs: B653. Regardée le 30 déc. (T1023) : l'abri est un seul solide : le couper, donc revoir la grille des marcheurs |
| B662 | T303: h4's sleeves, f3's top hem: one tint too few (`pack.py`). Regardée le 30 déc. (T1023) : modèles bruts à retélécharger, paquet des gens à refaire |
| B653 | T320: the garden's low armchairs are in the pack (`fauteuil` rows) but not offered: the upright sitting pose hovers above their tilted seat; they need a reclined pose |
| B654 | T320: garden figures: blank faces, mitten hands, marble grain too faint; the 34 m switch was not sampled frame by frame |
| B655 | T320: far lawn beds east of x = 600 are our own rectangles, not the surveyed outlines; the look changes at x = 612 where the pack's flowers stop |
| B673 | T326: selfie camera and emote gestures while riding (the camera can turn round a stopped rider with no phone); pedestrians do not ride | later |
| B712 | Caméra à pied : dos à une façade ordinaire, elle entre dans le mur (terrasses, kiosques, palais faits, T573). Regardée le 30 déc. (T1024) : l'étendre aux façades de rue heurte la règle des immeubles qui s'ouvrent et demande une mesure dans chaque lieu |
| B744 | Crowd bodies in the shade by day: dark tops about twice too light (linear) against the full person (T391). Regardée le 30 déc. (T1023) : teintes à raccorder dans le shader, avec images de comparaison |
| B639 | T303: no truly fat body yet | later |
| B740 | T384 : Tronchet, bossages du n° 7 peu lisibles à l'ombre, branches hautes encore claires. Regardée le 30 déc. (T1022) : à faire avec T995, `tronchet` en chantier |
| B785 | T402 : aux portes des rues en chaîne, voitures garées, passants et passages peints de la rue voisine n'apparaissent qu'à l'ouverture (sauf le passage de la porte du Havre). Regardée le 30 déc. (T1022) : touche au mécanisme des portes entre lieux |
| B748 | `haussmann` : 39 appels sur 40, textures 23,9 Mio sur 24 : réunir des feuilles de peinture avant tout ajout | todo |
| B714 | Église, terrasses à massifs et semis de statues encore hors de la bibliothèque des lieux (T363) | todo |
| B722 | T371: re-bake the 300-triangle crowd bodies: their switch shows (h4) | todo |
| B816 | (T444) `hd.mjs` décrit encore l'ancien départ ; finesse au minimum, les photos lient 19 programmes en jeu. Regardée le 30 déc. (T1020) : les contrôles de `hd.mjs` sont à réécrire navigateur ouvert |
| B824 | (T474) Eight programs differ only by one instance: share them (−5 % of shader code). Regardée le 30 déc. (T1028) : maillages à convertir en instances pour le seul premier chargement, gain non mesurable sans iPhone |
| B856 | (T555) Notables to draw first: Assumption (`royale`) | todo |
| B857 | Rank 2 notables still "à faire" in `tools/lieux/*/notables.json`: Invalides, Albert Ier, lions, Tuileries rivers and beasts, `augustin`, `haussmann` | todo |
| B866 | (T563) Parent and child packs read each other: a new version needs a copy first | todo |
| B865 | (T561) `champs`, then: four garden pavilions, Jean Moulin (1,000 triangles left) | todo |
| B904 | (T572) `champs`: climb the palace steps (flat world: raised floor or gesture) | todo |
| B906 | (T573) `champs`: Petit Palais porch, (-481 ; -140) heading 225: the raised camera sees sky through missing faces of the pack. Regardée le 30 déc. (T1022) : le ciel se voit toujours entre les colonnes ; `champs` est plein, il faut y retirer autant qu'on ajoute puis refaire `caches.txt` |
| B1062 | (T581) `havre`: mansards with round windows south of it; free 1,500 triangles first | todo |
| B870 | (T490) notables marked B870 (`notables.json`): Olympic cauldron, Mort de Laïs, caryatids, pediments | todo |
| B378 | Carried things in a hug or a hold (T158): they fade out for both people instead of being avoided; make the partner's hands land on the backpack (the hug's trunk template of `calin.ts` grown by the bag) so the bag can stay |
| B627 | T316: reserve passers-by of a zone and seated people who saw a blow do not step away. Regardée le 30 déc. (T1026) : demande une mémoire par passant et un comportement pour se lever |
| B691 | T350: listeners turn only the head, never step or turn the body to the new speaker. Regardée le 30 déc. (T1026) : un cap à part ferait sauter les mains : travail de pose à juger à l'œil |
| B772 | T194: hide the rue Royale lane end from the crossing and the last 45 m of the street too (deeper cross street: move the separators, extend the area) | todo |
| B786 | Rue du Havre is asked for only once the gate of rue Tronchet is out of sight: up to 7 s of wait at its barrier. Regardée le 30 déc. (T1026) : avancer le Havre impose de céder Tronchet plus tôt ou de dépasser la mémoire |
| B380 | After T159: flat pediment tympana: try a relief in a small texture, no new draw call. Detail: `PLAN-archive.md` |
| B574 | T260: rue Royale: frame time on its fullest views and a night look not done: ask the owner. Detail: `PLAN-archive.md` |
| B575 | Rue Royale: windows in relief north of the crossing (trees done, T271) |
| B819 | (T510) Christmas with the people pack not measured (400k triangles); hatched rink snow bank; grey stadium side walls; biathlon knock-down while aiming not handled | todo |
| B900 | (T570) Shops left out: Café Grenat, rue Auber, works at s 110–165 | todo |
| B908 | (T575) Sit on the six `Salon` seats. Regardée le 30 déc. (T1026) : paquet des Champs à regénérer, chaque pose à juger |
| B923 | (T715) `fayette` first box must turn 31° from `opera`'s gate; Le Peletier photos missing | todo |
| B1027 | T720b: 10 joins of 30 blocked (`PROGRESS.md`): `pepiniere` (-351 ; 1025) a car sticks; `haussmann`, `augustin`, `havre`, `opera`/`garnier`, `louvre` with `rohan`, `carrousel` | todo |
| B1121 | (T580) Cour Carrée: caryatids illegible, three identical pediments | todo |
| B1122 | (T580) Louvre quays: lower walkers stand still; no bus stops or terraces | todo |
| B1057 | Godot south of Sèze: nos. 1–4 out of reach, bare corner (`vignon.md`) | todo |
| B1058 | Godot shops misplaced, Grainette (`vignon.md`) | todo |
| B1059 | Beside Godot no. 8: nos. 6, 10 and its door unlike the photo (`vignon.md`) | todo |
| B1032 | T726: `havre`: 151 draw calls at (58 ; 659), rebuild, bare horizon, lamp-post (8.1 ; 889) hit in a tight turn. Detail: `PLAN-archive.md` |
| B1112 | (B1101) Loose leaf tufts, small trees: shared model, 19 packs | todo |
| B1142 | (T767) Near HD fronts: skip objects out of view or behind the frontage | todo | ×0.89–0.91 at 3 m; needs a proven wall rectangle per street |
| B1085 | (T738) Ouvrir `paix` : raccord avec `vendome` (`docs/lieux/paix.md`), bras Capucines/Casanova et hôtels d'angle | todo |
| B1156 | (T702) `georgev` seen from the Étoile (`repli-*`): add lamps and car silhouettes (`silhouettes`) | todo |
| B1294 | (T823) `colonnade`: the car-park ramp in the square and its black railing (1.3 m) are not drawn. Regardée le 30 déc. (T1033) : demande un trou dans le sol et des collisions ; textures à 97 %, relevé manquant |
| B1227 | (T823) `colonnade`: isolated bright, red or cyan pixels on façades at 2x, cause not found (full text: `PLAN-archive.md`) | todo |
| B1288 | (T826) `caches.py`: relever un modèle ajouré. Regardée le 30 déc. (T1025) : matière ajourée comptée opaque au relevé : passe non occultante, relevé neuf et paquet `notredame` à refaire |
| B1380 | T826 square: lawns, fountain rim | todo |
| B1313 | (T891) `rondpoint`: large bare grey back wall (`rondpoint-murs-dos-b`) at the `elysees` gate, north side, seen from (-962; 30) heading 173°. Regardée le 30 déc. (T1033) : toujours là ; `rondpoint` n'a plus que 40 triangles libres |
| B1314 | (T892) `caches.py` with `vus_de` still culls walls hidden only by the place's own closed ends (`coupes`), undrawn once that gate is open: judge each gate state; recheck the other places with a `caches.txt` | todo |
| B1320 | (T900) HD floors at z 0.10 mix with the street ground; fascia mirrors the sky: fixed in `tronchet` only | todo |
| B1324, B1381, B1382, B1444 | `tronchet` HD, small finds: `docs/lieux/devantures-hd.md`, « Petits restes » | todo |
| B1382 | (T934) Thin N in EDENNE and LAND&DONKEYS (HD): `francs='N'`. Regardée le 30 déc. (T1025) : paquet `tronchet` à refaire, lieu en travaux ailleurs |
| B1385 | (T901) `bijoux` interior: plain blue panel (Pierre Cuvex) hides half the room. Regardée le 30 déc. (T1033) : à faire avec T995 : écrans de 1,6 m derrière les seuls bustes (`dossiers`, recette `cuvex`) |
| B1261 | (T855) Same trap, not checked: `elysees`, `georgev` and `pepiniere` removed hidden faces with their own eyes only, though their neighbours see them; redo their `caches.txt` with `vus_de` | todo |
| B1479 | (T995) `pierrot`, simple front: a strip of wall stone shows between the door and the right pile | todo |
| B1453 | (T971 gare) `havre-pepiniere`: bare stone where the café of 43 rue Pasquier stands, seen from the forecourt towards (-281.5; 1103). Regardée le 30 déc. (T1028) : `havre-pepiniere` à refaire avec T972, gare en travaux ailleurs |
| B1485 | (T1027, vu) Raccord `bourbon`–`esplanade`, porte fermée de face à 72 m : une bande verticale en treillis, haute comme l'image, devant la vue ; la même avec `IMAGES=anciennes`. Cause à chercher | todo |
| B1481 | (T991) George V: nothing behind the doors of `lansquenet`, `jeandegand`, `louisvoyageur` (`PORTE_NUE` in `t553`) | todo |
| B1488 | (T1049) Trade `bijoux`: no silverware (cutlery, cups, dishes), so `orfevre` shops show jewels; `builder-interieur` | todo |
| B1442 | (T961) `georgev`: two one-storey bumps drawn 19.5 m high, (-1600; -33) and (-1713; 28), same defect as B1399 | todo |
| B1454 | (T971 gare) `photo_devanture.py` does not find the 2025 photos that exist around the station: cause to find | todo |
| B1493 | (T1051) `poste` (rue Vignon) : un mur brun du lieu cache le fond de la salle ; à couper avant la pose | todo |
| B1622 | (T1201) La fiche `capucines` donne à une boîte d'aire une demi-largeur de -0,125 m (vers 634 ; 1023) : boîte vide, sans effet connu. Voir si le survol attendait une bande de 25 cm, et la corriger dans la fiche |
| B1623 | (T1201) Essais encore chargés : `inflateRaw` en JavaScript (les bancs cachent `DecompressionStream`, chaque réouverture redéplie le paquet ; 20 % de `t928-traversee-capucines`) et `pasZones` (8 % de `t825`, réparti sur toute la boucle) |
| B1626 | (T1203) `shared/gp-enligne.ts` (ligne 2) cite encore `client/test/gp-enligne.test.mjs`, devenu `gp-enligne-banc.mjs` et ses 4 morceaux : commentaire à corriger (T1203 ne touchait pas `shared/`). |
| B1627 | (T1203) Encore au-dessus de 60 s sur GitHub après la coupe : les deux marches de `t1111-mobilier-partout` (9,6 et 7,3 s sur le Mac, une boucle sur toutes les zones aux compteurs cumulés, plus 2 s de préparation par fichier) et `t1084-bassins` (Tuileries seules, deux essais de 5 et 6 s). À alléger dans le calcul, ou à couper par zone si les compteurs le permettent. |
| B1628 | (T1203) `durees-essais.json` garde `t1130`, qui n'a plus de fichier. |
| B1631 | (T1227) Le pas de côté (`PedGo.face`) joue la foulée avant ; reculer : bon (T1230). |
| B1637 | (T1230) Empoignade, petit face à grand : saisir plus bas, visage trop près. |
| B1635 | (T1229) Stick à fond (6,2 m/s) compte comme une course : 21 à 37 % des passants sursautent, 0 % au pas (seuil `VITE` 3,5) ; à juger. |
| B1636 | Le joueur peut empoigner à son tour, avec le même code pour tous ; bouton ou geste à choisir avec le propriétaire. |
| B1629 | (T1204) Si le choix des essais échoue dans un seul lot d'une PR (erreur passagère de Git), ce lot partage « tout » quand les autres partagent le choix : des essais choisis peuvent ne tourner nulle part, sans rouge. Lu dans `selection.mjs` et `check.mjs`, jamais observé |
| B1640 | (T1230) Tête sculptée de près : mèches qui bougent au vent et à la course. |
| B1669 | Butte : un officier à l'écran quand la police démarre reste en civil jusqu'à sortir du champ (vu au portillon, T1253). |
| B1670 | Butte : les autres joueurs, restés en été, voient le skieur glisser debout sur le sol, sans skis ni pose (T1253). |

## For later: multiplayer and server deployment

Owner, 23 Dec: everything about multiplayer and the server deployment is for later. Nobody starts a row of this section until he says so. Actions already relayed must not be broken by other work, but nothing new is built or tested for them.

| ID | What | Status |
|---|---|---|
| T10 | Real-phone multiplayer test: hug, hit relay, shared props, tag between two iPhones. Needs T156 | later |
| B205 | Server trusts too much (PR #11): `obst` (a driver at rest can wreck a distant free car), `coup` does not tie the hit point to the player's side, `batte` relays its gesture with no range check. | later |
| B372 | Wake-up time of the Render server seen from an iPhone (asleep after 15 min; about a minute announced). The rest of this row was checked on 24 Dec (`reseau.md`). | later |
| B233 | Before a deployment: the 26 night solids exist on the night player's phone only, others are seen going through them (T64c). | later |
| B116 | Multiplayer: since T54 the online lap board (top 5) and the player count show only with `?debug`; bring back a discreet, player-facing version when a server is deployed (T9). | later |
| B7 | Install as a home-screen app (manifest, icons) once hosted on a real URL | later |
| B13 | After T2: `Pose.phase` (and `phase` in `shared/peds.ts`, `walkPhase` in `client/src/jeu/rendu.ts`) is no longer read by the animation, which measures distance itself; remove it when the protocol is next touched | later |
| B41 | T24: spectators taken out of the concert crowd are local to each phone; relay if the owner wants it (full text: `PLAN-archive.md`) | later |
| B74 | Shared crowd: pedestrians are simulated on each phone, so in multiplayer nobody sees the same pedestrian at the same place (punch, takedown and hug on a … (suite: PLAN-archive.md) | later |
| B81 | After T28: a player taking down a pedestrian online (or a pedestrian taking down a player) is not shown as a ground takedown on the other phones: they see the old standing gesture (`npc` relay). Relay the duo for pedestrians too | later |
| B82 | After T28, online: the two bodies of a takedown can be off by the network delay (no clock sync). Detail: `PLAN-archive.md` |
| B83 | After T28: a friend (T22) defending me against another player kicks instead of taking down (a pedestrian ground takedown on a remote player is not relayed) | later |
| B84 | After T28: an AI car hitting a ground takedown is judged on each phone from the shared anchor; a player's car hitting a remote pair ends it only on the driver's and the hit player's phones | later |
| B86 | On a phone, a pedestrian can stand inside a remote player: remote players don't push local pedestrians (from the T24 builder) | later |
| B90 | Pseudo (T35): no bad-word filter on typed names; decide with the owner before a public server (T9, T10) | later |
| B92 | Multiplayer: a remote player's name label texture (256×64) is created when they join, a first-use upload in play (T34 covers solo only): pool the labels or use one atlas | later |
| B105 | Running hug between two players: they can stop farther apart than planned under load (0.84 m seen). Detail: `PLAN-archive.md` |
| B106 | T39 review: AI traffic is server-owned, so one idle player standing under a lifted gate holds a whole lane for everyone (the gate stays up). Needs a rule: the car goes around, or the gate ignores an idle player. | later |
| B111 | T49: another player's car smoke is deduced from its position only (state carries no speed); add a `multi` check with a sliding remote car seen from the second client. | later |
| B179 | Un serveur qui répond à une demande de voiture après 1,5 s : la réponse est ignorée par le client, la voiture reste au nom du joueur (déjà sur main). | later |
| B202 | `multi.mjs` hung for 20 min on 22 Dec, cause not found (T86 stopped optimising it). Before T9: bound every wait with a message saying what was awaited. | later |
| B248 | Climbing online: the end message cuts the relayed move, speed is not relayed, `multi` never run with climbing | later |
| B382 | Server: joining and leaving in a loop starves it: a cadence on `bonjour`, or props in one message (full text: `PLAN-archive.md`) | T156 review, 24 Dec |
| B383 | Server: the 24 h traffic guard counts HTTP answers too, so a `GET /health` loop can lock players out: count sockets only (full text: `PLAN-archive.md`) | T156 review, 24 Dec |
| B776 | Scuffles differ between phones if started at once | later |
| B1450 | (T970) Compter les lieux |
| B1496 | `gp-salon.test.mjs` (T764, classement attendu) est instable : rouge une fois sur `main` (30 déc., run 52733574721), 23/23 trois fois de suite en local ; cause non cherchée | todo |
| B544 | Left of B365/B364 (T246): a relayed player's climb gets no kept speed, no hands along an oblique edge, no reach, no sloped top; needs the message and the server (see B248) |
| B249 | Climbing (T56c), online: relay path length, edge normal, post centre and radius, share of a jump down. Detail: `PLAN-archive.md` |
| B492 | Server (T221, B247): gestures between two people on top. `server/index.ts`: feet within 0.35 m of each other (`memeNiveau`) instead of `low`, height carried in `take`, `npc`, `guard`; then lift the online limits (`niveauDistant`, `findTake`, `npcTarget`) and send the friend message from a top. Detail: `PLAN-archive.md` |
| B28 | Pedestrians' answers to emotes are decided on each phone and not relayed, so two players can see the same pedestrian answer differently (the gestures themselves were done in T119) |
| B576 | T270, narrowed by T300: a zone parked car still in its place cannot be dented or climbed (once taken it can); needs the server to know their ranks |
| B630 | T300: the server should keep which parked place a spare slot holds (snapshot `src`, its own return rule), so late joiners never see a duplicate and abandoned square cars go home online; needs a republished server |
| B631 | T300: only 4 spare slots for taken AI and parked cars; raising it changes `CAR_SLOTS`, so server and page together |
| B672 | T326: the relay should hold the scooters' places (late joiners, two phones disagreeing) and take a rider's hit on another player | later |
| B1515 | (T1060) Bouts d'immeubles minces : deux façades dos à dos de moins de 12 m de haut ont chacune un comble profond de toute l'épaisseur, leurs pignons se croisent et dépassent (`facades.py`, `comble`). Trouvé sur plan, pas regardé : `elysees` (-1352 ; -35), `etoile` (-1880 ; -103), `rondpoint` (-719 ; -91) et (-860 ; 111), `maubeuge4` (1346 ; 2736). Les autres lieux au bord de l'eau perdront leurs bateaux du relevé à leur prochaine construction : à regarder |
| B1516 | (T1060) `esplanade` : le port des Invalides, en contrebas du quai, n'est pas dessiné (sol plat jusqu'à la Seine) ; le creuser et y amarrer les deux péniches du relevé (`berge_gauche.py` en a le modèle) |
| B1507 | T1041 : une capture de `lieu.mjs --images` attend 44 à 50 s le départ du jeu (préparation complète au GPU, sans objet pour une photo) ; un départ de sonde sans cette préparation raccourcirait surtout `--seul` (93 s) | later |
| B1508 | (T1041) Une vingtaine de fichiers de `commun/numeros/` citent de vraies marques en en-tête, contre `enseignes.md` (« ni dans le code ») : les retirer à l'assemblage de T972, puis durcir T722 | todo |
| B1540 | (T1063) Orfèvres : genre « argenterie » pour `bijoux` (couverts, chandeliers, services) ; Chrysalia et Ercuit, Raynaut (rue des Mathurins) ont une salle de bijoutier derrière une vitrine peinte d'argenterie, l'échange se voit |
| B1541 | (T1063) Boutiques automatiques au soleil : cadre clair presque blanc et soubassement plus clair que la devanture simple (`dehors`, `pres_auto.py` : ×2,3, quand la feuille au soleil est à ×0,62) ; vaut pour la rue Tronchet, donc paquets livrés à refaire |
| B1542 | (T1063, T1064) Passer de `mathurins` à `vignon`, à deux pas, par la carte : dans l'essai `t743`, `vignon` ne s'ouvre pas tant que `mathurins` reste ouvert ; l'écran de chargement pourrait attendre. Non vérifié en jeu |
| B1543 | (T1064) `pres_auto.py --retirer` : le mur qu'une rue voisine cachait pour la boutique ôtée n'est rendu qu'au prochain bâti de cette voisine (invisible, derrière la vitrine peinte) |
| B1511 | (T1043) `amsterdam` rebâti sans rien changer diffère de sa v18 (sources communes modifiées depuis) : regarder cet écart à l'assemblage de T972 |
| B1530 | (T1070) Apporter aux trottoirs des rues les rangs de pavés, le caniveau et l'usure du sol de la place (même shader déjà) |
| B1600 | (T1170) Barrières d'un autre dessin, encore simples : barrières mobiles grises (`fermetures.py`), barrières de l'`esplanade` (environ 1 470 m), grille de `mathurins`, une rangée de `montmartre` croisée par une autre |
| B1525 | (T1090) Façades des palais creusées en géométrie ou en couleurs de sommets (sous-face des corniches, appuis, bandeau) : repeintes sur leurs toiles seulement, elles ne se voyaient pas à la caméra du jeu |
| B1526 | (T1090) Faire suivre le soleil doré à ce qui garde le soleil de T91 (`JOUR`, `OMBRE_JOUR`) : ombres cuites des murs, paquets de lieux à recuire (ville lointaine et chaussée de la rue Royale faites par T1160) |
| B1592 | (T1160) Un groupe à la limite ombre / soleil et les palais de biais ne gagnent pas en grandes masses : bord d'ombre plus doux de loin, fenêtres et joints des palais à l'ombre moins contrastés |
| B1552 | (T1122) Fichiers de `docs/domaines/` trop gros pour « lire en entier » : 1 500 197 octets ; `decor` 310 899, `personnages` 266 176, `comportements` 209 918, `jeu` 165 564 |
| B1554 | (T1123) `.claude/agents/builder-devanture.md` et la compétence `ajouter-un-lieu` disent encore « `decor.md` par section (grep) » : depuis T1123 c'est `decor.md` en entier (10 ko) puis les sujets touchés ; non modifiés par le builder (réglages des agents) | todo |
| B1556 | (T1062) `Atelier.face` (`devanture_pres.py`) perd sans le dire les points d'un contour au-delà du quatrième. Un seul appel en dépend : les joues de l'abat-jour de `lampe` (`metier_librairie.py`), contours de 5 points, un triangle manque à chacune. Découper cette joue en deux (`poly` de `metier_couture.py`), `lieu.py --metier librairie`, puis lever une erreur dans `face`, avec un essai |
| B1558 | (T1125) `docs/domaines/performance.md` (« far silhouettes », ligne des tours de main) dit encore 36 triangles par silhouette et un relais à 40 m : depuis la 2e passe de T155 c'est 50 triangles et un relais par personne de 48 à 54 m (`AMB_LOIN`, `concert.ts`) ; `personnages.md` renvoie à `comportements.md`, « Caractères » : c'est `comportements/caracteres.md` **T1133 : corrigé des deux côtés (`performance/budgets.md`, note dans `performance/histoire/budgets.md` ; `personnages/caracteres.md`).** | review |
| B1562 | (T1131) La compétence `ajouter-un-lieu` dit encore « `decor.md`, `lumiere.md` par section (grep) » alors que ces deux documents sont courts avec des sujets : le corriger demande de raccourcir ailleurs, la compétence est à 7 167 octets pour 7 168 permis (`docs.mjs`). Les deux agents `builder-devanture` et `builder-interieur` sont corrigés pour `lumiere.md`. |
| B1624 | (T1202) `lieu-*.test` : le temps est dans le banc `client/test/lieu/` (`poser` 18 % sur `lieu-1`, puis `camera`, `arrets`, `tri` au profil) : calculs répétés à retirer. |
| B1646 | (T1240) Corps couchés et étreintes (posés à plat, `personnages/calin.ts`), contact au pied des murs, ombre et caméra des voitures ignorent le relief d'un lieu ; l'ombre du soleil le suit depuis T1249 (liste : `PROGRESS.md`, T1240). |
| B1653 | (T1244) Butte, voies restées fermées : rue Azaïs, escaliers à l'est du square (x > 69), bouts de la rue du Cardinal-Dubois et de la place. |
| B1657 | (T1246) Butte : cartes peintes du Panthéon et de Notre-Dame dans l'horizon, à leur vraie direction. |
| B1652 | (T1243) `strictes.md` §3 ne cite pas la Licence Ouverte 2.0 (IGN RGE ALTI, BD TOPO), créditée au README : à ajouter, sur accord du propriétaire. |
| B1660 | (T1247) Police : équilibrer l'esquive (`police.md`). |
| B1667 | (T1252) Police : étaler le calcul de la vue sur plusieurs pas (0,23 ms par pas à cinq, T1247) et remesurer. |
| B1668 | (T1252) Police sous la neige : une montée par l'est au banc, puis régler pour que s'y cacher serve. |
| B1661 | (T1248) Brancher la descente à ski au jeu (`docs/domaines/jeu/bosses.md`). |
| B1662 | (T1248) Régler la descente à la main (durée, saut 2 court). |
| B1651 | (T1243) Butte : replier la carte peinte de la butte (`CASE.butte`, `lointain.ts`) quand on s'y tient, et poser une nappe de toits au sud du parvis (`docs/details-butte.md`). |
| B1652 | (T1243) `strictes.md` §3 ne cite pas la Licence Ouverte 2.0 (IGN RGE ALTI, BD TOPO) : à ajouter et créditer au README quand le relief entre en jeu. |
| B1649 | (T1242) Sacré-Cœur : relever au LiDAR HD de l'IGN les axes des coupoles, les étages du campanile, le chevet et les toits, aujourd'hui posés à l'estime (`docs/details-sacre-coeur.md`, §14). |
| B1650 | (T1242) Sacré-Cœur, étape 2 : reliefs de façade (tympans, médaillons, damiers) dans l'atlas du lieu ; fût du campanile nu ; saut-de-loup et grille à dessiner avec `butte`. |
| B1655 | (T1245) Funiculaire de la butte : monter dans une cabine (elles sont fermées), portes et trajet du joueur sur l'heure commune. |
| B1656 | (T1245) `sacre_coeur.py` (T1242) et `monument_cuit.py` cuisent la lumière chacun de leur côté : un seul calcul commun. |
| B1663 | (T1249) Butte : fontaine adossée au grand mur du square (485 ; 2 721), au milieu du couloir de ski, à dessiner avec la descente. |
| B1664 | (T1249) Butte sur la carte : îlots gris du quartier, `tools/map/carte.py` à relancer (seules les avenues y sont). |
| B1630 | (T1230b) Retirées, à reposer : `amcadets`, `ampharma2`, `ampassepied` (étoile de soleil), `amvizir`, `ambrochecoin`, `ampixelou`, `amquille`, `amcourrier` (essais) |
| B1646 | (T1240) Ombre du soleil, ombre et caméra des voitures, contact au pied des murs et corps couchés ignorent le relief d'un lieu (liste : `PROGRESS.md`, T1240). |
