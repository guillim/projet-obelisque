# Lieu `esplanade`

Esplanade des Invalides : relevé (T784), dessiné en cinq étapes (T785, 29 déc.), ouvert à pied derrière `bourbon` (T789, niveau 17) ; `invalides` s'ouvre à son bout (niveau 19, `docs/lieux/invalides.md`). Sources, cotes, étapes, mesures, limites et backlog : `docs/details-esplanade.md`.

## Raccord 2, `bourbon` → `esplanade` (T789, 29 déc.)

- **Ouvert** : `horsJeu` retiré ; porte au bout du quai de `bourbon` (−264,7 ; −451,3).
- **Une ligne départage les deux paquets** (`style.limite`), entrée tournée comme la porte, haies aux barrières proches : détail dans `docs/details-esplanade.md`, « Raccord ».
- **Serveur** : niveau 17 ; un serveur d'avant garde la barrière en place. À redéployer à la main.
- **Voisins** (brief 3) : rien d'autre à moins de 210 m de la porte ; hors `bourbon`, aucun lieu ne nomme les pièces cachées (`esplanade-loin`, `esplanade-massifs`), et une pièce cachée par deux lieux ne revient pas quand l'un s'en va (`zones.ts`, T500). `lieu.mjs` OK sur `royale`, `tuileries`, `champs`, `quai`, `rivoli`, `bourbon`, `esplanade`, `invalides`. Vérifié sans image.
- **Carte** : nom « Esplanade des Invalides » (les noms de lieux ne se traduisent pas) ; crédits dans `README.md`.
- **Porte fermée comme ouverte** (paquets v12 et v10) : chaque lieu montre de l'autre ses vrais triangles ; `t783-decor` compare.
- **Non vérifié** : suites de rendu, temps d'image, iPhone, deux joueurs.

## Raccord 3, `esplanade` → `invalides` (T789, 30 déc.)

- **Ouvert** : porte au bout sud (−196 ; −975,2). Détail : `docs/details-esplanade.md`, « Ouverture vers `invalides` » ; limites : `docs/lieux/invalides.md`.
- **Paquets** : `esplanade` v12 (2 052 148 octets, 58 691 triangles, 39 appels), `bourbon` v14 (sa vue de l'esplanade reprise). Les mesures du raccord 2 ci-dessus sont d'avant.
- Chiffres d'avant T1060.
- **Carte** : nom « Invalides » ; crédits dans `README.md`.

## Péniches et murs nus (T1060, 30 déc.)

- **Défaut** : au bord du quai, deux maisons de pierre de 7,5 m à combles, aux bouts bruns, un pan en l'air au-dessus. **Cause** : OpenStreetMap range parmi les `building` les bateaux à demeure (`boat`, `houseboat`), et le brouillon montait une façade sur chaque flanc des deux péniches du port des Invalides, (−457 ; −503) et (−489 ; −521). `plan_lieu.py` les écarte maintenant pour tout lieu (`BATEAUX`) ; `bourbon` écartait déjà les siens à la main.
- **Rien à leur place** : le port bas n'est pas dessiné (le sol reste au niveau du quai jusqu'à l'eau) ; une péniche y serait posée sur des pavés (B1516).
- **Murs de cour** : le noyau brun se voyait au fond de deux cours. `pan_nu` (T702, de `etoile`) les habille d'une façade et d'un toit, à partir de 2 m (`nu_mini`, 4 à l'Étoile), 10 cm derrière l'alignement (`RECUL_NU`) pour ne pas scintiller avec une façade voisine.
- **Les trois paquets se lisent l'un l'autre** : monter les versions, renommer les trois fichiers, puis bâtir `esplanade bourbon invalides` jusqu'à retrouver les mêmes octets.
- **Mesuré** (v12 → v13) : 2 052 148 → 2 054 928 octets (42 224 sous la limite), 58 691 → 58 948 triangles, 39 appels ; `bourbon` v15 1 547 964 octets (−2 400), `invalides` v10 1 472 732 (−176).
- **Non vérifié** : iPhone, temps d'image, suites de rendu.
- **Essai** : `t1060-bateaux`, rouge sur les paquets d'avant.

## Le cynodrome (T1320, 31 déc.)

Sur la pelouse ouest, posé par `completerZone('esplanade')` : piste ovale, guichet, tableau des cotes, chenil. Le paquet du lieu n'a pas changé. Règles, fichiers et essais : `docs/domaines/jeu/levriers.md`.
