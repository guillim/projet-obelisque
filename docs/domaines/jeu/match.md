# Jeu : le match PSG – Arsenal au Parc des Princes (`shared/match*.ts`, `jeu/match-*.ts`, `client/src/match/`, `decor/parc*.ts`, `audio-match.ts`)

Un match de football solo (propriétaire, 1er janv. 2027), **sans aucun bouton d'action** : pouce gauche pour courir, traits sur la moitié droite de l'écran pour passer, tirer, tacler. T1400 a posé le socle ; les parties A à D remplacent chacune leurs bouchons.

## Règles en vigueur

- **Les noms** : les 22 de `docs/personnes-autorisees.md`, pour ce match seulement ; ni remplaçant, ni arbitre nommé. Un nom retiré devient un joueur inventé : l'effectif n'est que des données. Ni écusson, ni sponsor, ni nom d'un jeu du commerce. Nom, écran, sons et gestes sont les nôtres.
- **Entrée** : le point « Parc des Princes » de la carte (`PARC`, `carte-plan.ts`), à sa vraie place, toujours montré et nommé (ce n'est pas un secret), aussi dans la vue TOUT PARIS. Un simple toucher (`ToucherBref`, 9 px, moins de 0,55 s) ouvre la carte de confirmation ; l'appui long aussi. On arrive droit sur la pelouse.
- **Sortie** : une petite croix en haut à droite, seul bouton de l'écran. On se retrouve exactement où l'on était.
- **Une panne ne coûte rien** : sans stade, on reste à sa place dans Paris et la raison s'affiche (phrases de `teleport-panne.ts`). 20 s sans un octet : abandon. 15 s au plus pour monter stade et joueurs.

## Décisions et raisons

- **Ni un lieu, ni un autre monde.** Le vrai Parc est à 5,7 km : le serveur ramène toute position au-delà de 3 500 m (`BORNE_M`), et un lieu a ses budgets et se ferme seul. Le terrain est donc dessiné dans la scène de Paris, à `SITE` (0, -2000). Pas à l'origine : les personnes y lisent l'ombre cuite de la place, et les joueurs auraient celle de l'obélisque.
- **Deux aiguillages.** Première ligne de `step()` (`pas.ts`) et de `render()` (`rendu.ts`) : au match, `pasDuMatch` et `imageMatch` prennent la place. Piétons, circulation, lieux et concert s'arrêtent net ; le marcheur (`walker`) ne bouge jamais.
- **Paris caché, pas démonté** (`match-paris.ts`). Rien ne regroupe la ville : tout est enfant direct de la scène. Le `visible` de chaque objet est noté puis éteint, sauf lumières, ciel, personnes (`userData.corps`, posé par `horsDevant` dans `monde.ts`, donc aussi sur un paquet de modèles arrivé tard) et groupes du match. Un balayage par image éteint ce qui arrive ou se rallume, et le rend allumé à la sortie. Même scène, mêmes lumières, même brume : aucun programme de plus (le plafond est plein).
- **Le ciel** est recentré sur la caméra par le match : `imageDesZones`, qui le fait à Paris, s'arrête là.
- **Les corps** : les 24 places des spectateurs proches du concert (`SLOT_SPEC`), que seul le concert écrit. À l'entrée et à la sortie, `concertView.vider()` les rend ; le concert se rhabille seul.
- **Le son de la ville** (`couperVille`, `audio.ts`) : tout ce que ce fichier fait entendre passe par une seule sortie, fermée pendant le match. Les sons du match vont droit à `ctx.destination` (`sonCommun`) : **un son d'`audio.ts` appelé pendant le match est muet**.
- **En ligne** : `etatAbsent`, comme pendant la course ; on est vu debout à sa place. Ni protocole ni serveur à changer.
- **Verrou et abri** tiennent tout le match : aucun geste de Paris ne part, aucun coup n'est reçu. La croix s'écoute hors du registre des actions, que le verrou rend sourd.
- **L'écran ne s'éclaire** qu'après deux images du match, 2 s au plus.
- **Rien au chargement** : écran, style, terrain et joueurs naissent à la première entrée.

## Contrat

`shared/match-types.ts`, `client/src/match/types.ts`, `jeu/match-etat.ts` : figés, seul l'orchestrateur les change.

- Mètres et secondes, origine au point central, +x vers le but attaqué par le PSG aux deux périodes, +y vers la touche opposée à la caméra. Le rendu ajoute `SITE` et place en (x, z, -y), `rotation.y = h`.
- `m.ev` est vidé au début de chaque pas : le lire après **chaque pas**, pas par image.
- `monterParc` et `monterCorps` rendent null tant qu'ils ne sont pas prêts : on les rappelle à l'image suivante.
- Tout maillage du match porte `userData.devant = false`. `liberer()` rend géométries et textures, jamais les matières communes.
- `chargerParc` dit ses pannes avec les mots de `zones/zones.ts` : « paquet absent (404) », « Failed to fetch ».
- `Pose.foot`, `footT`, `footD`, `footK` (`couche.ts`) : geste (`GESTE`), secondes, durée, nuance ; 0 d'office (`posee`).

## Qui possède quoi (aucun fichier à deux)

| Partie | Fichiers |
|---|---|
| Socle (T1400) | le contrat, `jeu/match-paris.ts`, les lignes de branchement dans `pas.ts`, `rendu.ts`, `carte-plan.ts`, `teleport*.ts`, `audio.ts`, `concert.ts`, `zones.ts`, `sons.ts`, `cube.ts`, `explosions.ts` |
| A (T1396) : règles, ballon, IA, traits en mètres | `shared/match.ts`, `match-balle.ts`, `match-ia.ts`, `match-regles.ts`, `match-trait.ts`, `match-effectif.ts` |
| B (T1397) : stade, pelouse, public | `decor/parc*.ts`, `tools/parc/`, `client/public/match/parc-v1.txt` |
| C (T1398) : joueurs, gestes, ballon dessiné | `match/corps.ts`, `allures.ts`, `cousu.ts`, `ballon.ts`, `personnages/football.ts` |
| D (T1399) : caméra, écran, traits au doigt, son, carte de fin | `jeu/match-entree.ts`, `match-vue.ts`, `match-hud.ts`, `match-traits.ts`, `actions/match.ts`, `audio-match.ts` |

## Bouchons du socle

- `shared/match.ts` : 22 joueurs immobiles, un ballon qui va et vient, aucun trait joué.
- `decor/parc.ts` : pelouse à bandes, sans lignes, buts ni tribunes ; rien n'est téléchargé.
- `match/corps.ts` : personne n'est dessiné.

## Le ballon dessiné (T1401, `client/src/match/ballon.ts`)

- **Aucun programme de plus** : `vcSmooth` n'est liée qu'instanciée, donc le ballon est un `InstancedMesh` d'un seul exemplaire ; l'ombre est une tache de `contact.ts` ; la traînée a la géométrie des lueurs du décor (couleur à quatre valeurs, normales, pas d'`uv`, une face). Changer un de ces détails lie un programme : `match-ballon.test.ts` les compte.
- **Il roule de ce qu'il a avancé** (distance sur rayon affiché), au plus 0,5 rad par image : au-delà les pentagones sembleraient tourner à l'envers. Porté à plus de 0,6 m, il ne tourne pas ; remis en jeu ailleurs (2,5 m d'un coup), non plus.
- **Il grossit** de 1 (à 7 m de la caméra) à 1,6 (dès 24 m), sans palier ; il reste posé sur l'herbe.
- **L'ombre s'écarte** de 0,6 m par mètre de hauteur, du côté opposé au soleil, et pâlit : l'écart vrai du soleil la sortirait de l'image sur une balle haute.
- **La traînée** naît entre 15 et 23 m/s, 2,6 m au plus, jamais quand quelqu'un porte le ballon ; elle grandit en huit images et s'éteint vers sa queue et ses bords.
- `match-traits.ts`, `audio-match.ts` : vides. `match-hud.ts` : la croix seule.

## Limites

- Paris est arrêté pendant le match : piétons et voitures sans conducteur reprennent où ils étaient. Les autres joueurs, eux, avancent.
- Sur un petit écran, dans TOUT PARIS, le bout gauche du nom peut sortir de l'écran ; le rond, non.
- Aucun temps d'image mesuré, aucun essai sur iPhone.

## Files

- `shared/` : `match-types.ts` (contrat), `match.ts` (bouchon des règles).
- `client/src/match/` : `types.ts` (contrat), `corps.ts`, `ballon.ts` (bouchons).
- `client/src/jeu/` : `match-etat.ts` (contrat), `match-entree.ts` (entrée, sortie), `match-paris.ts` (Paris caché puis remis), `match-vue.ts`, `match-hud.ts`, `match-traits.ts`, `actions/match.ts`.
- `client/src/decor/parc.ts`, `audio-match.ts` (bouchons).
- Chaque partie ajoute ici ses nouveaux fichiers. La partie B ajoute aussi `tools/parc/` et `client/public/match/` au tableau de `docs/regles/domaines.md` en les créant : un chemin encore absent y est refusé.

## Essais

- `match-jeu.test.ts` : le jeu entier sans navigateur ; rien au chargement, entrée, pannes, silence de 20 s, envoi en ligne, sortie objet par objet, et toute garde `enGp()` qui oublierait le match.
- `carte.test.ts` (le point), `teleport.test.ts` (toucher bref), `sons.test.ts` (sortie commune).
