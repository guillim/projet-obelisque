# Jeu : le match PSG – Arsenal au Parc des Princes (`shared/match*.ts`, `jeu/match-*.ts`, `client/src/match/`, `decor/parc*.ts`, `audio-match.ts`)

Un match de football solo (propriétaire, 1er janv. 2027), **sans aucun bouton d'action** : pouce gauche pour courir, traits sur la moitié droite de l'écran pour passer, tirer, tacler. T1400 a posé le socle ; les parties A à D remplacent chacune leurs bouchons.

## Règles en vigueur

- **Les noms** : les 22 de `docs/personnes-autorisees.md`, pour ce match seulement ; ni remplaçant, ni arbitre nommé. Un nom retiré devient un joueur inventé : l'effectif n'est que des données. Ni écusson, ni sponsor, ni nom d'un jeu du commerce. Nom, écran, sons et gestes sont les nôtres.
- **Entrée** : le point « Parc des Princes » de la carte (`PARC`, `carte-plan.ts`), à sa vraie place, toujours montré et nommé (ce n'est pas un secret), aussi dans la vue TOUT PARIS. Un simple toucher (`ToucherBref`, 9 px, moins de 0,55 s) ouvre la carte de confirmation ; l'appui long aussi. On arrive droit sur la pelouse.
- **Sortie** : une petite croix en haut à droite, seul bouton de l'écran. Au lever du doigt resté dessus : « Quitter ? » pendant 2 s, un second toucher quitte ; un trait parti du coin ne quitte pas.
- **Paris n'est pas touché** : au retour, même véhicule à sa place (arrêté), mêmes pièces et amis, tour et chrono des pièces suspendus. Stade non chargé : rien n'a changé.
- **But contre son camp ou sans auteur** (`buts[k]` à -1) : ni nom ni visage, l'équipe qui marque seule.
- **Une panne ne coûte rien** : sans stade, on reste à sa place dans Paris et la raison s'affiche (phrases de `teleport-panne.ts`). 20 s sans un octet : abandon. 15 s au plus pour monter stade et joueurs.

## Décisions et raisons

- **Ni un lieu, ni un autre monde.** Le vrai Parc est à 5,7 km : le serveur ramène toute position au-delà de 3 500 m (`BORNE_M`), et un lieu a ses budgets et se ferme seul. Le terrain est donc dessiné dans la scène de Paris, à `SITE` (0, -2000). Pas à l'origine : les personnes y lisent l'ombre cuite de la place, et les joueurs auraient celle de l'obélisque.
- **Deux aiguillages.** Première ligne de `step()` (`pas.ts`) et de `render()` (`rendu.ts`) : au match, `pasDuMatch` et `imageMatch` prennent la place. Piétons, circulation, lieux et concert s'arrêtent net ; le marcheur (`walker`) ne bouge jamais.
- **Paris caché, pas démonté** (`match-paris.ts`). Rien ne regroupe la ville : tout est enfant direct de la scène. Le `visible` de chaque objet est noté puis éteint, sauf lumières, ciel, personnes (`userData.corps`, posé par `horsDevant` dans `monde.ts`, donc aussi sur un paquet de modèles arrivé tard) et groupes du match. Un balayage par image éteint ce qui arrive ou se rallume, et le rend allumé à la sortie. Même scène, mêmes lumières, même brume : aucun programme de plus (le plafond est plein).
- **Le ciel** est recentré sur la caméra par le match : `imageDesZones`, qui le fait à Paris, s'arrête là.
- **Les corps** : les 24 places des spectateurs proches du concert (`SLOT_SPEC`), que seul le concert écrit. À l'entrée et à la sortie, `concertView.vider()` les rend ; le concert se rhabille seul.
- **Le son de la ville** (`couperVille`, `audio.ts`) : tout ce que ce fichier fait entendre passe par une seule sortie, fermée pendant le match. Les sons du match vont droit à `ctx.destination` (`sonCommun`) : **un son d'`audio.ts` appelé pendant le match est muet**.
- **En ligne** : `etatAbsent`, comme pendant la course ; on est vu debout à sa place. Ni protocole ni serveur à changer.
- **Paris figé** (`figerParis`, `etat.ts`) du noir de l'entrée à la sortie : `step` ne fait rien (sinon `enSaut` fait descendre d'un engin), et `hoteMatch` neutralise `descendre` et `annuler`. En ligne, ma voiture est rendue et l'on me voit debout à côté ; au retour `claim(i, true)` la reprend, sinon (prise ou refusée) on reste à pied.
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
| D (T1399) : caméra, écran, traits au doigt, son, carte de fin | `jeu/match-entree.ts`, `match-vue.ts`, `match-camera.ts`, `match-hud.ts`, `match-traits.ts`, `match-marques.ts`, `match-lecon.ts`, `actions/match.ts`, `audio-match.ts` |

## Caméra (T1399, `jeu/match-camera.ts`, réglages dans `REGIE`)

- **46 m de recul, 13 m de haut, champ serré de 16 à 43°.** Le réglage d'abord prévu (26 m, 30°) plongeait trop : on ne voyait que du gazon. De loin et au téléobjectif, le regard est presque à plat et la tribune d'en face entre dans l'image. Le champ suit la distance au ballon pour que les joueurs gardent leur taille.
- À 844 × 390 (calcul de `match-camera.test.ts`) : ballon au centre, champ 20,6°, joueur de 39 px, tribune dans les 17 % du haut, ballon un peu sous le milieu. Touche proche 34 px, touche lointaine 40 px.
- **La caméra reste devant le balcon de notre tribune** (y = -53,9 ; 11,4 à 12,5 m de haut) : plus de recul mettrait du béton devant le jeu. Elle s'arrête à 39 m du centre en long.
- **Trois ressorts critiques** (long, travers, avance), jamais de lerp. L'avance est de 5 m vers le but si le PSG a le ballon, 3 m dans l'autre sens sinon, sur le ressort le plus lent. Coupe franche aux engagements seulement, où les joueurs sont replacés.

## Traits (`jeu/match-traits.ts`)

- Moitié droite, le doigt dessine où il veut : au lever, le trait est ramené au ballon et projeté sur la pelouse (`versSol`), puis donné à `jouerTrait` entre deux pas. Le tacle aussi : seule sa direction va au joueur dirigé.
- Frappe armée : un nouveau trait est ignoré, elle part à son heure (sinon on gardait le ballon en retraçant).
- Appel reçu ou page cachée (`blur`, `visibilitychange`) : le doigt perdu est oublié.
- **La trace naît dans l'événement du doigt**, pas à l'image suivante. Blanche sous le doigt ; au lever, 0,25 s de la couleur de ce que la règle a compris : bleu passe ou remise, jaune tir, rouge tacle, blanc dégagement, gris rien.
- Moins de 14 px : un toucher, pas un trait. La force vient de la vitesse du doigt, en hauteurs d'écran par seconde.
- Un seul doigt trace, le pouce gauche court en même temps. `pointercancel`, écran tourné ou plan rapproché : le trait ne compte pas. Portrait : pause.

## Écran et leçons (`jeu/match-hud.ts`, `match-lecon.ts`, `match-marques.ts`)

- Score, minute et joueur dirigé en haut à gauche, mots du match en haut au centre, rien sous les pouces. Au sol : anneau et pointe or pour le joueur dirigé, anneau pour le receveur visé. Le texte n'est réécrit que s'il change.
- **Trois leçons, sans bouton** : un doigt fantôme trace la passe, le tir, le tacle quand le moment dure depuis 0,35 s ; chacune disparaît pour toujours dès que le geste a été compris (`obelisque.match`). Il se cache pendant que le joueur trace.

## Plans, ralenti, carte (`jeu/match-vue.ts`, `match-entree.ts`)

- Entrée (8 s) : plan large de face, les deux équipes marchent vers nous, puis trois visages de 1,6 s (`ENTREE`). But : 1,1 s de jeu, le buteur de face (buste, puis visage), puis le ralenti à 3,9 s. Fin : à 1 s, le dernier buteur du PSG, sinon le joueur dirigé, puis la carte à 2,9 s. Un toucher passe chaque séquence entière. Instants : `MOMENTS`.
- **Visages** (`jeu/match-visages.ts`) : la règle joue l'entrée et la joie dos à nous ou à l'ombre des tribunes. Le faux match du ralenti porte une mise en scène que seul le dessin lit : cap `FACE` à 30° du soleil, loin de l'ombre, couloir vidé jusqu'à la caméra (`ecarter`). Une coupe l'encadre de chaque côté. Caméra à 1,45 m du visage (1,9 m au buste), à hauteur des yeux, sur la tête dessinée (`corps.tete`) ; à la coupe, on cadre deux fois, sinon la deuxième image saute.
- **`VISAGES`** (exporté par `match-vue.ts`) : `rangs` et `n` (un à trois corps visés), `vu` (celui à l'écran, -1 sinon), `dans` (secondes avant le prochain visage, 0 pendant, Infinity sinon). Un but ou la fin ne prévient que 1,1 s et 1 s avant ; l'entrée, 3,2 s.
- `viserSujet(..., false)` à chaque image du match : sinon la règle de Paris (T398) efface en trame qui est à moins de 2,6 m de l'objectif.
- **Ralenti** : 190 pas gardés dans des tableaux réservés à l'entrée, rejoués dans un faux match par les mêmes corps. Pas de ralenti si le but vient avant que le tampon ait de quoi montrer.
- Un joueur qui attend ballon en main, sans geste, est dessiné dans `GESTE.capte` tenu à sa fin (`poserCorps`) : la règle n'en sait rien.
- Fin : carte commune, score = écart de buts contre le record du téléphone. Une défaite ne fait pas de record. Rejouer repart sans recharger le stade.

## Sons (`audio-match.ts`)

Tout est synthétisé. La foule est un bruit filtré à trois voies dont le volume suit le danger (place du ballon et camp qui l'a) ; un but du PSG la fait éclater, un but d'Arsenal à peine. Aucun chant, aucune voix.

## Le ballon dessiné (T1401, `client/src/match/ballon.ts`)

- **Aucun programme de plus** : `vcSmooth` n'est liée qu'instanciée, donc le ballon est un `InstancedMesh` d'un seul exemplaire ; l'ombre est une tache de `contact.ts` ; la traînée a la géométrie des lueurs du décor (couleur à quatre valeurs, normales, pas d'`uv`, une face). Changer un de ces détails lie un programme : `match-ballon.test.ts` les compte.
- **Il roule de ce qu'il a avancé** (distance sur rayon affiché), au plus 0,5 rad par image : au-delà les pentagones sembleraient tourner à l'envers. Porté à plus de 0,6 m, il ne tourne pas ; remis en jeu ailleurs (2,5 m d'un coup), non plus.
- **Il grossit** de 1 (à 7 m de la caméra) à 1,6 (dès 24 m), sans palier ; il reste posé sur l'herbe.
- **L'ombre s'écarte** de 0,6 m par mètre de hauteur, du côté opposé au soleil, et pâlit : l'écart vrai du soleil la sortirait de l'image sur une balle haute.
- **La traînée** naît entre 15 et 23 m/s, 2,6 m au plus, jamais quand quelqu'un porte le ballon ; elle grandit en huit images et s'éteint vers sa queue et ses bords.

## Les ombres des joueurs (T1403, `match/ombres.ts`)

- **Ombre au soleil** : 13 fuseaux par corps, posés sur ses os, dans un seul maillage que seule la carte d'ombre de la ville dessine (`count` 0 dans l'image). `cadrer` recentre cette carte sur l'action, par texels entiers (`BOITE`) ; `retirerOmbres` la rend à Paris.
- **Au sol** : une tache par semelle, effacée à 20 cm ; une sous un corps couché ; la silhouette de contact.ts hors de la boîte, ou pour tous si le garde-fou coupe la carte.
- **Pelouse** (classe `Pelouse`) : seuls les triangles qu'une ombre peut toucher lisent la carte ; lue partout, elle coûtait 10 % d'image. Couper l'herbe plus fin coûte plus.
- **Toit** : pour les corps, `ombrerCorps` remplace pendant le match la couche `OMBRE_U`/`OMBRE_K`.
- **Brins** : éteints quand les pieds du joueur filmé sont sous le cadre : tous les plans d'aujourd'hui (B1810).

## Le contact (T1396, `match-regles.ts`, `football.ts`)

Le ballon change de vitesse quand le corps dessiné le touche (à 2 pas près, au milieu des contacts mesurés).

- **L'élan** : la tête (8 pas), le contrôle (7) et la prise (8) partent avant le contact (`devancer`, qui prévoit le ballon sur une copie). Les règles de contact, le tirage et les trajectoires ne changent pas ; un geste lancé pour rien va à son terme et n'interdit pas le tacle (`Etat.devance`).
- **La volée du gardien** : toute frappe ballon en main se dessine en dégagement, et le ballon est lâché puis tombe à `VOLEE.pied` (0,66 m). La trajectoire et la durée restent celles de la passe ou du dégagement ; seul le départ est plus bas.
- **Le membre va au ballon** (`Pose.footB`, `ballonVu`) : pied qui joue, bassin à la tête et au contrôle, épaules et mains à la prise, à 7 m/s au plus. Le pied y va même quand le coureur a repris ses jambes au geste.
- **Équilibre** (1 000 matchs, niveau 0,5, mêmes graines) : PSG gagne 42,1 % (avant 45,3), nul 25,6 (24,1), perd 32,3 (30,6). Sur les 200 graines des essais : 40 / 32,5 / 27,5 (avant 45 / 26,5 / 28,5), 3,33 buts (3,6). Un lot de 200 varie d'environ 5 points d'un échantillon à l'autre.

## Limites

- Un ballon surgi à moins de 8 pas (contre, frappe de près) ne laisse pas d'élan : tête et prise restent à 27-32 cm au 9e contact sur 10. Le plongeon n'a pas d'instant de contact dessiné : ses mains suivent le ballon (16 cm au milieu, 25 au 9e sur 10).

- Les autres joueurs en ligne avancent pendant le match.
- En ligne, une voiture déplacée puis quittée par un autre pendant le match revient à ma place d'avant.
- Le nom « Parc des Princes » tient dans la carte sur tous les écrans essayés ; sur un petit, il s'éloigne de son point (83 px à 568 × 320).
- Les noms des maillots sont crénelés en plan rapproché (texture de la partie C).
- Aucun temps d'image mesuré, aucun essai sur iPhone.

## Files

- `shared/` : `match-types.ts` (contrat), `match.ts` et voisins (règles).
- `client/src/match/` : `types.ts` (contrat), `corps.ts`, `ballon.ts`.
- `client/src/jeu/` : `match-etat.ts` (contrat), `match-entree.ts` (entrée, sortie), `match-paris.ts` (Paris caché puis remis), `match-vue.ts` (plans, ralenti, boucle), `match-visages.ts` (visages : mise en scène, cadre, annonce), `match-camera.ts`, `match-hud.ts`, `match-traits.ts`, `match-marques.ts` (repères au sol), `match-lecon.ts`, `actions/match.ts`.
- `client/src/decor/parc.ts`, `audio-match.ts`.
- La partie B ajoute aussi `tools/parc/` et `client/public/match/` au tableau de `docs/regles/domaines.md` en les créant : un chemin encore absent y est refusé.

## Essais

- `match-jeu.test.ts` : le jeu entier sans navigateur ; rien au chargement, entrée, pannes, silence de 20 s, envoi en ligne, sortie objet par objet, et toute garde `enGp()` qui oublierait le match.
- `match-sortie.test.ts` : l'aller-retour avec le véritable hôte : scooter, voiture, pièces, amis, tour, chargement raté, voiture libre, prise ou refusée.
- `carte.test.ts` (le point), `teleport.test.ts` (toucher bref), `sons.test.ts` (sortie commune).
- `match-contact.test.ts` (banc `match-contact-banc.ts`) : à chaque geste de 3 matchs, écart en pas entre la règle et le geste dessiné, vide entre le membre et le ballon, saut par image. `SANS=1` retire le membre qui va au ballon : 8 essais sur 10 échouent.
- `match-partie.test.ts` : un match entier joué par de vrais événements du doigt, la carte, le record, rejouer, deux doigts, doigt annulé, trace, portrait, but passé d'un toucher ; les visages (taille, distance, soleil, couloir libre, annonce, sans à-coup).
- `match-camera.test.ts` : taille des joueurs, place de la tribune, ballon toujours dans l'image, aucun à-coup sur 2 min à 60 et 120 images par seconde.
- `alloc-match.test.ts` (aucun objet par image), `match-sons.test.ts` (sons sur un faux contexte), `match-ombres.test.ts`.
