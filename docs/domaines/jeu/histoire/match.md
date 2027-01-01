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
