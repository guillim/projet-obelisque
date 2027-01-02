# Jeu : les têtes détaillées des plans de visage (T1451, T1453, `client/src/match/tetes*.ts`, `match/programmes.ts`)

À lire avec `docs/domaines/jeu/match.md` dès qu'on touche ces fichiers.

## Règles en vigueur

- **Une ligne par joueur** : la table `tete-joueurs`, tirée de `joueurs.json` (rang 0 à 21 = `ALLURES`) : forme, teinte, relief, iris, `gain`, ton, poils. Rien dans le code ne dépend d'une tête : de nouveaux fichiers au même format suffisent. Un rang absent garde la tête de son corps.
- **Aucun binaire de tête dans le dépôt** (`.gitignore`) : `python3 tools/humans/joueur/jeu/ranger.py <dossier page/d/l>` (numpy) les écrit dans `client/public/match/` (`tete-joueurs`, `tete-commun`, `tete-forme-*`, `tete-teinte-*`, `tete-relief-*`, `tete-iris-*`, `-v2.txt`). Changer de cuisson : changer `VERSION`. Sans fichiers, le jeu joue les têtes ordinaires ; à la publication, aucune tête ou les 22 (`deploy/publication.mjs`, `livraison/copies.md`).
- **Cartes partagées** : `E.partages` compte les têtes qui tiennent chaque fichier de teinte, de relief et d'iris ; la dernière les rend. Les cartes `calque` sont à une seule tête. De même la carte `blanc`, facultative, dans `tete-forme-*` (T1459) : sans elle, le blanc de l'œil commun.
- **Repli** : `dans <= 1` et la tête pas prête, tout ce plan garde la tête du corps. Tête présente ou non se décide à la coupe, jamais pendant le plan.
- **Chargement** après l'entrée seulement, un fichier à la fois, dans l'ordre de `voulus` : visages annoncés, qui vient de marquer, puis `BUTEURS`. 3 ms de décodage et 4 ms de fabrication (pousse des brins comprise) par image, une carte ou un maillage envoyé par image, rien pendant un visage. Trois têtes vivantes au plus ; la moins voulue part **avant** que la suivante prenne de la mémoire.
- **Hors d'un plan de visage** : deux comparaisons par image, aucun appel, aucun objet : pas de fermeture sur un paramètre ou une variable d'une fonction jouée à chaque image (V8 crée son contexte dès l'entrée, T1454).

## Décisions et raisons

- **Coût : d'abord les triangles.** `ranger.py` replie la peau de 28 068 à 9 000 triangles (`indL`) et la coque d'ombre à 3 500 (`indO`), mêmes sommets, une seule liste pour toutes les têtes, paupières et coutures tenues. Les brins poussent sur la liste entière (`ind`), sinon ils changent de place.
- **Brins** (`tetes-pousse.ts`) : rangés par la clé même dont la nuance écarte les trop fins, donc `instanceCount` coupe sans rien changer à l'image ; découpés en huit côtés et un dessus, un côté passé derrière l'horizon ne part pas. `FIN` (demi-pixel du plus mince) règle « moins de brins, plus larges ».
- **Teint du corps** : `teindre` change le gain de peau de la place (`people.look`) à la coupe et le rend à la fin. `ton` vient de `ranger.py` (base × gain ÷ marge), `PEAU_CORPS` est réglé à l'œil sur les bras au but. Un seul nombre : la clarté s'accorde, pas la nuance.
- **Paupières** : `uClin` négatif les relève (`OUVRE`), plus au but, où il ne cligne pas.
- **Programmes** (`programmes.ts`) : le plafond est plein à Paris. À l'entrée, dans le noir, on rend ceux de la Seine, de Marly, des fontaines, des balustres et des massifs (`PRETES`), **puis** on lie les trois des têtes, **puis** les repères au sol ; dans un autre ordre, la pointe passe au-dessus de Paris. Au retour, les têtes partent d'abord. Une matière rendue qu'un autre objet porte aussi ne rend rien : vérifier avec l'essai.
- **Ombre** : la carte du jeu, resserrée sur la tête le temps du plan (`OMBRE`), rendue ensuite telle quelle. Les porteurs sont des `InstancedMesh` d'un exemplaire avec la matière d'ombre commune, `count` 0 hors de la passe d'ombre : un maillage simple liait un programme de plus.
- **Raccord** : le maillot détaillé garde sa forme au col, rejoint la surface du corps plus bas et prend sa couleur par `tenueFoot` ; la bande foncée peinte sous le col du corps y est évitée, le maillot ayant son propre col. La rotation tête-buste se partage sur le cou (`partCou`), et la peau sous le tissu suit la même part que lui, sinon elle perce le col.
- **Ton** : tissu réglé sur le corps, au soleil et à l'ombre ; une retouche de la matière du corps se reporte dans `tissu()`.
- **Poils** : le code parcourt les sortes du fichier (`cheveux2` et `duvet`, sous les têtes bouclées, compris). `ras` vaut 1 pour la barbe si le fichier n'en dit rien, sinon un trait noir revient sous la mâchoire.
- **Caméra** : pendant les 0,2 s après la coupe (`POSE`, `match-vue.ts`), elle suit la tête sans retard : le corps y quitte encore sa pose d'avant, et l'image sautait.

## Têtes ordinaires (T1455, `match/allures.ts`)

- Une ligne par joueur : peau, corps, coupe, barbe, `pousse` (joues, moustache et menton, menton seul), `nuance` (pointes décolorées, mèches, barbe rousse). Tout tient dans la partie fractionnaire de `aShirt.w` (`codeFoot`) : **plus un bit libre** sous 1/8192, `SANS_TETE` et `SANS_PEAU` prennent le reste. Les marges de lecture valent 0,0005 : à 0,01 un code plein passait au rang suivant.
- Coupes, par corps (`coupeFoot`, sommets) : court = plaquée, relevée, ondulée ; crépu = rase, afro courte, boucles (les cartes de h3 ne sont gardées que là). Un seul corps `long`, sa nuque étirée vers l'épaule.
- **Contre le casque** : la part de cheveux (`teteFoot`) ne dépend que de la place sur le crâne, la même sur la boule de cheveux et sur la peau qu'elle touche. Ne pas la faire dépendre du masque de l'atlas. Les reprises de peau prennent `peauT`, le ton de la joue, pas `uPeau`.
- `peau` ne change pas le cou d'un plan de visage : `teindre` part du `ton` de la tête.
- Plafond de texte des nuanceurs (4,3 M de caractères) presque plein : `serre` enlève les espaces de ce qui entre dans `proches.ts`.

## Files

- `tetes.ts` (cycle de vie, plan, ombre, regard), `tetes-paquet.ts` (flux, cache), `tetes-corps.ts` (calcul pur : brins, poids, couture, paupières), `tetes-nuances.ts` (trois matières), `tetes-pousse.ts` (pousse, tri et découpe des brins, calcul pur), `tetes-table.ts`, `programmes.ts`.

## Checks

- `match-tetes.test.ts` (paquets fabriqués) : programmes vivants à chaque instant, ordre, repli, trois têtes, ombre rendue, sortes de poils, cartes partagées comptées, teint du corps rendu, mémoire rendue ; aucun brin visible n'est coupé. `programmes.test.ts` : texte des trois nuanceurs. `MESURE=1` écrit les comptes.

## Limites

- Têtes ordinaires : deux visages par corps, donc les traits restent communs ; Calafiori a les cheveux au col, pas aux épaules ; une découpe de peau se devine derrière l'oreille et à la tempe des têtes crépues à moins de 1,5 m.
- **Le plan de visage coûte 1,7 à 1,9 fois un plan à tête ordinaire, et 0,76 à 0,94 fois Paris au départ** en rendu logiciel (T1453 dans `PROGRESS.md`) ; ce que cela fait sur un téléphone n'est pas mesuré.
- Pendant ce plan, les voisins perdent leur ombre portée pour une ombre couchée au sol : la carte ne sert qu'à la tête.
- Avant le premier visage : environ 10 Mo de texte ; en réseau moyen il garde la tête ordinaire. Les trois visages de l'entrée : 22,5 Mo.
- Regard et clignement seulement ; pas d'expression. Sous un nuage, le bas du maillot détaillé se devine sur la poitrine au but ; points clairs à la couture de la manche (B1839). Jamais vu sur un iPhone.
