# Lieu `ternes` : fin du boulevard de Courcelles et place des Ternes

Relevé et cotes : `docs/details-ternes.md`. Commerces : `commerces.md`. Cinquième des six morceaux de Clichy à l'Étoile.

## T1298 (31 déc. 2026) : paquet v1
- **Constructeur `ternes`** (`tools/lieux/commun/ternes.py`, sur `courcelles`). `style.marche` : { `halles` [centre, cap, longueur, largeur], `guimard` }. `style.biais` : boutiques des murs qui ne suivent pas l'axe [a, b, s0, s1, nom, boiserie, store, terrasse]. `style.cathedrale` : [milieu du front, direction de la rue vers le boulevard].
- **Cathédrale Saint-Alexandre-Nevsky** : fond seulement, au bout de la rue Pierre-le-Grand fermée. `style.ouverts` garde ce bout de rue ouvert à la vue ; `cathedrale` pose aussi le sol qui manque au plan.
- **Porte** avec `courcelles` (-1885,7 ; 758,5), voitures comprises.
- **Coût** (`lieu.mjs`) : 75 % des octets, 80 % des triangles, 95 % des appels, 81 % des textures.
- **Raccord** `courcelles` : bon.

### Limites
- Avenue des Ternes, rue du Faubourg-Saint-Honoré et avenue de Wagram vers le nord : fermées.
- On n'entre pas dans les halles ; pas de fleuriste au comptoir.
- Au-dessus des 75 % visés pour un premier paquet (triangles, appels, textures).
