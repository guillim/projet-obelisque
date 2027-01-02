# Jeu : les têtes détaillées des plans de visage (T1451, `client/src/match/tetes*.ts`, `match/programmes.ts`)

À lire avec `docs/domaines/jeu/match.md` dès qu'on touche ces fichiers.

## Règles en vigueur

- **Une ligne par joueur** : `TETES` (`tetes-table.ts`), rang puis fichiers. Le rang 18 porte `b` en attendant la table de T1450. Un rang absent garde la tête de son corps.
- **Aucun binaire de tête dans le dépôt** (`.gitignore`) : `python3 tools/humans/joueur/jeu/ranger.py <dossier> b --commun` les écrit dans `client/public/match/` (`tete-commun`, `tete-forme-*`, `tete-peau-*`, `-v1.txt`). Changer de cuisson : changer `VERSION`. Sans fichiers, le jeu joue les têtes ordinaires.
- **Repli** : `dans <= 1` et la tête pas prête, tout ce plan garde la tête du corps. Tête présente ou non se décide à la coupe, jamais pendant le plan.
- **Chargement** après l'entrée seulement, un fichier à la fois : premier visage de l'entrée, les autres, puis qui vient de marquer et `BUTEURS`. 3 ms de décodage et 4 ms de fabrication par image, une carte envoyée par image, rien pendant un visage. Trois têtes vivantes au plus.
- **Hors d'un plan de visage** : deux comparaisons par image, aucun appel.

## Décisions et raisons

- **Programmes** (`programmes.ts`) : le plafond est plein à Paris. À l'entrée, dans le noir, on rend ceux de la Seine, de Marly, des fontaines, des balustres et des massifs (`PRETES`), **puis** on lie les trois des têtes, **puis** les repères au sol ; dans un autre ordre, la pointe passe au-dessus de Paris. Au retour, les têtes partent d'abord. Une matière rendue qu'un autre objet porte aussi ne rend rien : vérifier avec l'essai.
- **Ombre** : la carte du jeu, resserrée sur la tête le temps du plan (`OMBRE`), rendue ensuite telle quelle. Les porteurs sont des `InstancedMesh` d'un exemplaire avec la matière d'ombre commune, `count` 0 hors de la passe d'ombre : un maillage simple liait un programme de plus.
- **Raccord** : le maillot détaillé garde sa forme au col, rejoint la surface du corps plus bas et prend sa couleur par `tenueFoot` ; la bande foncée peinte sous le col du corps y est évitée, le maillot ayant son propre col. La rotation tête-buste se partage sur le cou (`partCou`), et la peau sous le tissu suit la même part que lui, sinon elle perce le col.
- **Ton** : tissu réglé sur le corps, au soleil et à l'ombre ; une retouche de la matière du corps se reporte dans `tissu()`.
- **Poils** : le code parcourt les sortes du fichier (`cheveux2` compris). `ras` vaut 1 pour la barbe si le fichier n'en dit rien, sinon un trait noir revient sous la mâchoire.
- **Caméra** : pendant les 0,2 s après la coupe (`POSE`, `match-vue.ts`), elle suit la tête sans retard : le corps y quitte encore sa pose d'avant, et l'image sautait.

## Files

- `tetes.ts` (cycle de vie, plan, ombre, regard), `tetes-paquet.ts` (flux, cache), `tetes-corps.ts` (calcul pur : brins, poids, couture, paupières), `tetes-nuances.ts` (trois matières), `tetes-table.ts`, `programmes.ts`.

## Checks

- `match-tetes.test.ts` (paquets fabriqués) : programmes vivants à chaque instant, ordre, repli, trois têtes, ombre rendue, sortes de poils, mémoire rendue. `programmes.test.ts` : texte des trois nuanceurs. `MESURE=1` écrit les comptes.

## Limites

- **Le plan de visage coûte 3 à 4 fois plus** en rendu logiciel (chiffres : T1451 dans `PROGRESS.md`), dont environ la moitié pour les brins ; ce que cela fait sur un téléphone n'est pas mesuré. Pour alléger : moins de brins dans les fichiers, pas de code.
- Pendant ce plan, les voisins perdent leur ombre portée pour une ombre couchée au sol : la carte ne sert qu'à la tête.
- Première arrivée au stade : 10,7 Mo de texte à recevoir ; en réseau moyen le premier visage garde la tête ordinaire.
- Regard et clignement seulement ; pas d'expression. Le teint de la tête n'est pas accordé aux mains du corps. Jamais vu sur un iPhone.
