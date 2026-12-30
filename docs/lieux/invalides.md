# Lieu `invalides`

Hôtel des Invalides, de la grille du fossé au pied du Dôme : relevé (T786), dessiné en quatre étapes (T787, 29 déc.), ouvert à pied au bout d'`esplanade` (T789, niveau 19). Parcours, cotes, choix des étapes, sources, droits et noms : `docs/details-invalides.md`.

## Histoire courte

- **T786** : relevé OpenStreetMap et brouillon fermé. Wikimedia Commons a répondu 429 : les photos viennent des documents du musée de l'Armée.
- **T787** : volumes, façades, notables, puis arbres et vie.
- **T789** : ouverture (`docs/details-esplanade.md`, « Ouverture vers `invalides` »). Chaque lieu montre de loin les vrais volumes de l'autre ; le mur invisible du pont est ôté.

## Décisions

- Enfant d'`esplanade` : on passe par le pont du fossé ; `porte-invalides`, sans solide, ferme la porte et se couche.
- Porte fermée, l'hôtel est fait des triangles de son propre paquet : façade aux couleurs de ses matériaux, Dôme en tour de 10 pans, pan plein derrière les baies (`fiche.md`, « Vue du voisin »).
- La cour d'honneur et les galeries se marchent ; fossé, église et cours latérales non.

## Coûts (au pire, à l'ouverture)

| Paquet | Octets | Triangles | Appels | Textures |
|---|---|---|---|---|
| `invalides` v8 | 1 472 904 | 59 858 (reste 142) | 33 | 12,3 Mio |
| `esplanade` v12 | 2 052 148 (45 004 sous la limite) | 58 691 | 39 | 20,0 Mio |

Les deux lieux ouverts, vue entière au pire regardé : 71 appels, 157 k triangles (mesuré avec v11 et v6). `bourbon` passe en v14.

## Limites connues

- Porte fermée, le Dôme est un peu plus jaune qu'une fois ouvert.
- B1262 : au bout de la galerie est, contre le mur en avancée de 1,2 m, on s'arrête environ 2 s. Non corrigé.
- Œuvres peut-être protégées, non dessinées : buste du général Gouraud, stèle Taine.
- Les notables (`tools/lieux/invalides/notables.json`) sont classés sur plan.
- Marge d'environ 2 Kio sur les octets d'`esplanade` : plus rien à y ajouter sans rendre.
- **Serveur** : niveau 19, à redéployer à la main ; un serveur d'avant garde la porte fermée.
- **Non vérifié** : rien vu sur iPhone, aucun temps d'image, jamais à deux joueurs ; suites de rendu non lancées.
