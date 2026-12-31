# Tenue en tissu des joueurs (T1161)

Produit `client/public/tex/t1-<modèle>-tenue.txt` : le haut et le pantalon des joueurs, avec six jeux de plis simulés par corps.
Ne sert que hors ligne. Il faut `numpy`, `scipy`, `numba`, `scikit-image` et `pillow` (essayé avec numpy 2.5.5, scipy 1.18.1, numba 0.68.1, pillow 13.0.0), et `npm ci` dans `client/`.

Dans un dossier de travail hors du dépôt, `OUTILS` étant le chemin de ce dossier-ci :

1. `cd client && TENUE_POSES=<travail>/poses npx vitest run test/tenue-poses.test.ts` : corps de repos et matrices des poses du jeu.
2. `python $OUTILS/cuire.py h1` puis `f1` : patron coupé sur le corps (`coupe.py`, `reglages.py`), une simulation par pose (`sim.py`), ombre des creux ; écrit `<m>-cuit.npz` et `<m>-poses.jpg`.
3. `python $OUTILS/livrer.py h1 <dépôt>/client/public/tex` puis `f1` : maillage allégé, plis creusés, fichier livré.
4. `cd client && EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts` : empreintes de la copie locale.

Un fichier changé prend un nouveau nom : `TENUE_VERSION` (`client/src/personnages/paquet.ts`) et le `t1-` de `livrer.py`.
Le patron est coupé d'après les corps Rocketbox déjà utilisés (MIT, notice dans `../proches/`) ; rien ne vient d'ailleurs.
