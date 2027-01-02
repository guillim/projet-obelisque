# Têtes de joueurs pour les plans rapprochés (T1402) : maquette

Hors du jeu : rien ici n'est lu par `client/`. Fabrique deux têtes inventées (`a`, peau foncée, cheveux crépus en dégradé ; `b`, peau claire, cheveux texturés) et la page Three.js qui les dessine en temps réel.
Il faut Python avec `numpy`, `scipy`, `numba`, `pillow`, `opencv-python-headless`, `npm ci` dans `client/`, et environ 6 Go de mémoire libre : **une seule tête à la fois**, deux `peau.py` ensemble sont tués.

Ordre, dans un dossier de travail hors du dépôt : `stade.py`, `iris.py` (une fois), puis par tête `forme.py`, `report.py` (peau d'origine ramenée sur notre maille), `cuit.py` (ombre propre, épaisseur, tangentes), `peau.py` (cartes de couleur et de relief), `poils.py` (un ruban par brin), `maillot.py`. `page/` se réunit avec esbuild ; `capture.mjs` prend les images.

Pour le jeu (T1451) : `python3 tools/humans/joueur/jeu/ranger.py <dossier> b --commun` écrit les fichiers `client/public/match/tete-*` (jamais commis) depuis le palier léger ; règles dans `docs/domaines/jeu/match-tetes.md`.

À savoir :
- **L'implantation se juge d'abord en carte** : `cheveux`, `pavillon`, `fondu`, `sourcil`, `barbe`, `cou` (`peau.py`) donnent une densité de 0 à 1, lue à la fois par la teinte du cuir chevelu et par les brins. La dessiner sur la tête nue avant tout rendu : les défauts de l'étape 2 (carré nu sur l'oreille, arrière chauve, ligne front-joue, points du cou) y étaient tous visibles.
- **La peau est validée par le propriétaire.** `dessous` et `GRAINS` la tiennent en place, les tirages des poils ont leur propre générateur (`rp`) : changer une coupe ne la déplace pas.
- Les pentes du relief s'annulent au bord de chaque carte, sinon un pli marque la couture du cou.
- Brins opaques, jamais fondus par l'échantillonnage multiple : au loin on en retire au hasard, sinon ils disparaissent ou scintillent. Les brins de barbe vus par la tranche sont retirés (`uRas`), sinon la mâchoire porte un trait noir.
- Côtés et dessus se peignent dans le même sens, depuis l'épi : deux sens contraires ouvrent une raie.
- **Palier léger** (celui qui tient dans les plafonds du jeu) : après les étapes ci-dessus, `peau.py <nom> <nu> nu` (peau sans poils), `leger.py <nom> <plein> <sortie>` puis `cartes.py <nom> <plein> <nu> <sortie>`, et `&tete=bl` dans la page. Peau non subdivisée avec le relief dans la carte ; un poil sur trois livré loin des bords, les autres semés sur l'appareil ; ombre des cheveux par la peau gonflée à la hauteur de la coupe ; teinte nue partagée et petit calque par joueur ; normales livrées au cou seulement. Il faut `npm ci` dans `tools/humans/` et `astc-encoder-py`.
