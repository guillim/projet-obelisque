# Bas des Champs-Élysées et avenue Winston-Churchill (lieu `champs`)

## T490, premier jet (26 déc.)

Cotes et sources : `docs/details-champs.md`. Première sortie à l'ouest de la place (porte 2) : on y entre à pied, en voiture, à moto, en quad.

- **Constructeur** `champs` (`tools/lieux/commun/champs.py`) : le brouillon `boulevard`, plus les deux palais posés sur leur façade du relevé (`PALAIS`), le reste de leur tour (`_flancs`) et leur dedans en solides rentrés sous les murs en biais (`_emplir` : les boîtes de 2 m du brouillon dépassaient d'autant que le mur penche).
- **Dessin des palais** : `palais.py`, en couleurs de sommet, sans texture ni programme : `mur` (baies cintrées à vraie embrasure), `colonne`, `entablement`, `balustrade`, `perron`, `dome`, `verriere`, puis `petit` et `grand`. Réutilisable pour tout palais à colonnade.
- **Le lointain de l'ouest est découpé** (B716, moitié ouest) : maillage `champs-loin`, images `champs-massifs`, chaussée `champs-chaussee`, que le lieu remplace. L'ordre des tirages est gardé : le reste de la ville ne bouge pas. Trois appels de plus en regardant l'ouest, lieu fermé.
- **Le lointain ment moins** : des îlots haussmanniens bordaient l'avenue de x -446 à -770 ; le relevé y a des jardins. Ils sont tirés sans être dessinés, des massifs prennent leur place. Le pont doré est dans l'axe de l'avenue Winston-Churchill.
- **Seine et quai gardés** : `voile` sans `t38-seine` ni `t111-quai` (l'avenue finit sur eux), par `style.main`.
- **Feuille du sol au pas de 4 niveaux** sur 256 : 70 Ko de moins. Le même arrondi avant la mise en forme alourdissait le paquet (les teintes `sol-c` ne se compriment plus).
- **Budgets** (`lieu.mjs`) : voir la dernière ligne ci-dessous. Au-dessus des 75 % conseillés à un premier paquet : ce premier jet contient déjà les palais, il n'est pas suivi d'une passe de monuments.
- **Écorce des platanes** : `zones_royale_platanes.py` reprend celle du paquet `royale` quand le site de la photo est injoignable.
- **Essai** : `client/test/champs.test.mjs` (aller et retour en voiture par la place Clemenceau et entre les palais, silhouettes, pont dans l'axe).
- `proto` 6, `ZONES_PROTO` 6 : **un serveur pas redéployé laisse la sortie fermée en ligne** ; hors ligne elle s'ouvre. `augustin`, écrit pour 6, devra prendre 7.

**Mesures v1** : 1 920 360 octets (92 %), 36 appels sur 40, textures 17,0 Mio sur 24, 150 passants, 44 voitures garées.

**À décider (propriétaire)** : avec ce paquet (1,43 Mo en gzip), l'ensemble des paquets passe de 14,78 à 16,21 Mo téléchargeables, au-dessus du plafond de 15 Mo ; `paquets-poids.test.mjs` échoue, laissé tel quel. Aucun joueur ne télécharge tout d'un coup : une zone ne se charge qu'à son approche. `augustin`, compté lui aussi, pèse 1,31 Mo.

**Non vérifié** : iPhone, temps d'image. **À l'estime** : tout le décor des palais. **Reste** : sculptures des porches et quadriges, théâtre et restaurant d'après photos, l'avenue au-delà de x -606.
