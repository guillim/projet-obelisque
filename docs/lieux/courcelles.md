# Lieu `courcelles` : boulevard de Courcelles, parc Monceau – rue de Courcelles

Relevé et cotes : `docs/details-courcelles.md`. Commerces : `commerces.md`. Quatrième des six morceaux de Clichy à l'Étoile.

## T1297 (31 déc. 2026) : paquet v1
- **Constructeur `courcelles`** (`tools/lieux/commun/courcelles.py`, sous-classe de `monceau`, père de `ternes` et `wagram`). `style.parc` y ajoute `massifs` (bandes de haie) et `services` (portail plein du passage de service). `style.recents` et `recente` : immeubles d'après 1950, façade lisse à bandeaux.
- **Porte** avec `monceau` (-1541,8 ; 1090,5), direction du cap 223,93°, voitures comprises. `monceau` v2 : bout ouvert, boîte d'aire élargie.
- **Coût** (`lieu.mjs`) : 78 % des octets, 69 % des triangles, 98 % des appels, 83 % des textures.
- **Raccord** `monceau` : bon, 16 sur 16.

### Limites
- On n'entre pas dans le parc.
- Appels à 98 % : rien à ajouter sans en rendre.
