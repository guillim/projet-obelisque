# Têtes sculptées : le héros (T1230), la joueuse et les passants (T1231, T1233)

Produit `client/public/tex/v2-h1-tete.txt` (maillage à trois niveaux, expressions, brins) et ses deux cartes ASTC `v1-h1-tete-c`, `v1-h1-tete-n`.
Ne sert que hors ligne. Il faut `numpy`, `scipy`, `numba`, `pillow`, `trimesh` et `astc-encoder-py` (essayé avec numpy 2.5.3, scipy 1.18.1, numba 0.68.1, pillow 13.0.0, trimesh 5.2.6, astc-encoder-py 0.1.12), `npm ci` dans `client/` (meshoptimizer), et une copie de https://github.com/ICT-VGL/ICT-FaceKit.

Dans un dossier de travail hors du dépôt, `OUTILS` étant le chemin de ce dossier-ci :

1. `ICT=<copie d'ICT-FaceKit> python $OUTILS/charge.py` : formes et topologie du visage de base (`formes.npz`, `topo.npz`).
2. `python $OUTILS/cuit.py` : le visage du personnage (`ident.py`, une personne inventée), ses cartes de peau en 2048, ses expressions. `EL` : les sept livrées (clignement et six humeurs, T1357) ; `EX` : cinq anciennes, qui ne servent plus qu'à alléger la maille et ranger ses sommets, **à ne pas toucher** : les changer change la forme des têtes. Le visage s'immobilise à la couture du front (`co`), et là seulement : la maille du crâne passe aussi derrière les paupières et les lèvres.
3. `python $OUTILS/cheveux.py` : cheveux, barbe, sourcils et cils, une courbe par brin (`meches.npz`).
4. `CLIENT=<dépôt>/client python $OUTILS/livrer.py h1 <dépôt>/client/public/tex` : maillage allégé (`alleger.mjs`), coque de cheveux, ombre propre, atlas, fichiers livrés. Les nombres de `REGLAGES` se changent en fin de ligne (`cheveux=700 pts=4`…) pour essayer un palier.
5. `ICT=<copie> CLIENT=<dépôt>/client python $OUTILS/passants.py <dépôt>/client/public/tex` : les huit autres visages (`v4-gens-tete.txt`, cartes `v4-*`). `origine.py` lit la forme et l'atlas de chaque corps du paquet, couche dessus la maille du héros et marque les cheveux à garder ; `passants.py` écrit la topologie commune, un relief commun et une couleur par visage ; `coiffure.py` refait les cheveux de ceux que nomme `COUPES` (T1233) : nappe et brins.
6. `cd client && EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts` : empreintes de la copie locale.

Mêmes entrées, mêmes octets : tous les tirages ont une graine fixe.
Un fichier changé prend un nouveau nom : formes et expressions par `TETE_HEROS_FORME`, `TETES_GENS_FORME` (`client/src/personnages/paquet.ts`) et `FORME` (`livrer.py`, `passants.py`) ; cartes par `TETE_HEROS`, `TETES_GENS` et `VERSION`. Les deux sont séparés pour ne pas renvoyer les cartes (environ 2 Mo) quand seules les expressions changent. Après une expression changée, compare les fichiers table par table : seules `morphe`, `morphn` et l'échelle `ech` doivent différer.
Dents : deux arcades construites par `bouche` (`livrer.py`). Paupières : `clin` (ce qui ferme l'œil), `RENTRE` (globe reculé) et le trait des cils sont dans `passants.py` ; changer ce trait change les cartes.
Un autre visage : `docs/domaines/personnages/tete.md`, « Adding a face ».
Le visage de base est sous licence MIT (`LICENCE-ICT-FaceKit-MIT.md`, recopiée à côté du fichier livré) ; peau, yeux, cheveux et barbe sont faits ici.
