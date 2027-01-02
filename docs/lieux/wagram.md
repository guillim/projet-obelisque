# Lieu `wagram` : avenue de Wagram, place des Ternes – place de l'Étoile

Relevé et cotes : `docs/details-wagram.md`. Commerces : `commerces.md`. Dernier des six morceaux : on va de la place de Clichy à l'Arc sans quitter la rue.

## T1299 (31 déc. 2026) : paquet v1 et raccord à `etoile`
- **Constructeur `wagram`** (`tools/lieux/commun/wagram.py`, sur `courcelles`). `style.vagues` : façade de verre bombé. `style.ceramic` : façade de Lavirotte.
- **Porte** avec `ternes` (-2126,2 ; 476), voitures comprises.
- **Lien avec `etoile`** (`catalogue.liens`, (-2124,7 ; 137), normale vers `wagram`) : une annexe de chaque côté, `wagram-etoile-v1` (l'Arc et la place vus de l'avenue) et `etoile-wagram-v1` (l'avenue vue de la place). L'hôtel de Günsburg est à cheval sur la porte : `etoile` le dessine en entier, `oter` retire l'immeuble de `wagram`.
- **`remplace` nomme `arc-loin`** : le vrai Arc vient de l'annexe ; sans cela, l'Arc peint de l'horizon restait derrière lui, en grande plaque pâle.
- **`atlas_ici`** (nouvelle clé d'annexe, `fiche.md`) : les façades de l'annexe lisent l'atlas du lieu hôte, déjà chargé. 4,54 à 1,72 Mio de textures.
- **Coût** (`lieu.mjs`) : 65 % des octets, 73 % des triangles, 93 % des appels, 85 % des textures.
- **Raccords** `ternes` et `etoile` : bons.

- **T1390** : « McDonard's » (`wa-donard`) a son intérieur de chaîne (`wadonard`, pose automatique), lieu en v2, photo de loin à 14,7 texels/m.
- **T1392** : « Burger Kinq » (`wa-burger`) a le sien (`waburger`, pose automatique), lieu en v3 ; photos de loin des deux boutiques à 9,6 texels/m.
- **T1455** : 19 boutiques de plus ont une vraie pièce (pose automatique), lieu en v4 ; `serre` actif, photos de loin à 12,9 texels/m. Refusées et raisons : `devantures-hd.md`, « Métiers proches ».

### Limites
- Salle Wagram, rues de côté : fermées, façades seules.
- `etoile` reste au ras de son plafond de triangles (67 559) : l'annexe y va sans feuillages.
