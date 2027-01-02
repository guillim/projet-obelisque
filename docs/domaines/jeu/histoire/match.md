# Histoire de `jeu` : match

Texte sorti de `docs/domaines/jeu/match.md`, jamais lu d'office : le chercher (`grep -n <mot> docs/domaines/jeu/histoire/match.md`). Les règles en vigueur sont dans `docs/domaines/jeu/match.md`.

## Qui possède quoi (aucun fichier à deux)

| Partie | Fichiers |
|---|---|
| Socle (T1400) | le contrat, `jeu/match-paris.ts`, les lignes de branchement dans `pas.ts`, `rendu.ts`, `carte-plan.ts`, `teleport*.ts`, `audio.ts`, `concert.ts`, `zones.ts`, `sons.ts`, `cube.ts`, `explosions.ts` |
| A (T1396) : règles, ballon, IA, traits en mètres | `shared/match.ts`, `match-balle.ts`, `match-ia.ts`, `match-regles.ts`, `match-trait.ts`, `match-effectif.ts` |
| B (T1397) : stade, pelouse, public | `decor/parc*.ts`, `tools/parc/`, `client/public/match/parc-v1.txt` |
| C (T1398) : joueurs, gestes, ballon dessiné | `match/corps.ts`, `allures.ts`, `cousu.ts`, `ballon.ts`, `personnages/football.ts` |
| D (T1399) : caméra, écran, traits au doigt, son, carte de fin | `jeu/match-entree.ts`, `match-vue.ts`, `match-camera.ts`, `match-hud.ts`, `match-traits.ts`, `match-marques.ts`, `match-lecon.ts`, `actions/match.ts`, `audio-match.ts` |

## Le contact (T1396), mesures d'avant et d'après

- **Équilibre** (1 000 matchs, niveau 0,5, mêmes graines) : PSG gagne 42,1 % (avant 45,3), nul 25,6 (24,1), perd 32,3 (30,6). Sur les 200 graines des essais : 40 / 32,5 / 27,5 (avant 45 / 26,5 / 28,5), 3,33 buts (3,6). Un lot de 200 varie d'environ 5 points d'un échantillon à l'autre.
- La partie B ajoute aussi `tools/parc/` et `client/public/match/` au tableau de `docs/regles/domaines.md` en les créant : un chemin encore absent y est refusé.

## Le ballon dessiné : réglages (T1401, sortis de `match.md` par T1490 pour la place)

- **Il grossit** de 1 (à 7 m de la caméra) à 1,6 (dès 24 m), sans palier ; il reste posé sur l'herbe.
- **L'ombre s'écarte** de 0,6 m par mètre de hauteur, du côté opposé au soleil, et pâlit : l'écart vrai du soleil la sortirait de l'image sur une balle haute.
- **La traînée** naît entre 15 et 23 m/s, 2,6 m au plus, jamais quand quelqu'un porte le ballon ; elle grandit en huit images et s'éteint vers sa queue et ses bords.

## Caméra et visages : le détail (sorti de `match.md` par T1490 pour la place)

Le réglage d'abord prévu (26 m, 30°) plongeait trop : on ne voyait que du gazon. De loin et au téléobjectif, le regard est presque à plat et la tribune d'en face entre dans l'image. Le champ suit la distance au ballon pour que les joueurs gardent leur taille.

- À 844 × 390 (calcul de `match-camera.test.ts`) : ballon au centre, champ 20,6°, joueur de 39 px, tribune dans les 17 % du haut, ballon un peu sous le milieu. Touche proche 34 px, touche lointaine 40 px.

- **Visages** (`jeu/match-visages.ts`) : la règle joue l'entrée et la joie dos à nous ou à l'ombre des tribunes. Le faux match du ralenti porte une mise en scène que seul le dessin lit : cap `FACE` à 30° du soleil, loin de l'ombre, couloir vidé jusqu'à la caméra (`ecarter`). Une coupe l'encadre de chaque côté. Caméra à 1,45 m du visage (1,9 m au buste), à hauteur des yeux, sur la tête dessinée (`corps.tete`) ; à la coupe, on cadre deux fois, puis 0,2 s sans retard (`POSE`), sinon l'image saute.
