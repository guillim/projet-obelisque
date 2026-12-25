# Fiches de lieux et bibliothèque commune (T352)

## Dossiers

- `tools/lieux/<nom>/fiche.json` : tout ce qui est donnée ; `empreinte.json` à côté (écrite par la construction).
- `tools/lieux/commun/` : bibliothèque ; `fiches.py` (lecture, génération, empreinte).
- `shared/lieux/<nom>.ts` et `index.ts` : **générés**, jamais à la main. `shared/zones.ts` les rassemble (`ZONES`, `ROYALE_MURS`).
- Le code propre aux deux lieux reste dans `tools/map/zones_royale*.py` et `zones_tuileries*.py`.

## Champs de la fiche

`//` notes ; `rang` (ordre du catalogue) ; `paquet` : `version` (à monter à chaque changement du paquet), `constructeur`, `releve` (`bbox`, `cadre`), `osm_bbox` (rue Royale : extrait brut), `style` (brouillon : `hauteur`, `arbres_max`) ; `catalogue` : les champs de `ZoneCat` sauf nom et version ; `exports` : constantes publiées avec le lieu.

## Commandes

```
python3 tools/lieux/lieu.py <nom> [--releve]     # paquet, shared/lieux/, compte rendu (--releve : retélécharge)
python3 tools/lieux/lieu.py <nom> --nouveau --cadre x0,x1,y0,y1 --porte x,y,nx,ny [--hauteur 16] --releve
python3 tools/lieux/lieu.py --catalogue          # fiche changée hors paquet : sans relevé
```

`LIEUX_RACINE=<dossier>` : essai hors du jeu. `client/test/lieux.test.mjs` échoue si le catalogue généré ou le paquet ne suivent pas la fiche (le code des constructions n'est pas suivi). Repère : origine = obélisque, y vers la Madeleine.

## Brouillon (`--nouveau`)

Sol, chaussées et bordures, immeubles sur leurs emprises, platanes, mobilier relevé ; à pied, fermé par défaut. Passants et voitures : tirés par le jeu. Limites : cadre de 213 × 344 m au plus, pas d'ombres cuites ni de trottoirs surélevés, hors des rectangles les immeubles en biais gardent des solides minces par mur ; porte et aire à régler à la main ; jamais vu dans le jeu.

## Index de la bibliothèque

| Pièce (dessin et solide) | Où |
|---|---|
| Sol, chaussées, bordures | `commun/pieces.py` `Sol` |
| Immeubles sur emprise (façades de pierre) | `commun/pieces.py` `Rangees` |
| Grands platanes à niveaux de détail | `commun/pieces.py` `platanes` |
| Candélabre, borne, jardinière, corbeille, kiosque, colonne, banc, feu, potelet, cône | `commun/mobilier_rue.py` `rue` |
| Arceau, vélo, scooter | `commun/mobilier_rue.py` `deux_roues` |
| Socle, vase, urne, figure couchée, lampe, bancs, chaises, corbeille, garde-arbre, caisse d'oranger | `commun/mobilier_jardin.py` (le solide se pose avec la copie) |
| Atlas de façades (arcades, ardoises, zinc) ; bois et houppiers | `map/zones_royale_facades.py`, `map/zones_royale_platanes.py` |
| Bosquets taillés, haies, atlas découpé ; statues | `map/zones_tuileries_feuil.py`, `map/zones_tuileries_statues.py` |
| Ombres, reliefs, murs, peinture, feuille de sol | `map/zones_outils.py` |

Pas encore sortis : murs à balustres, bassins, jets, buvettes et terrasses, étals de fleurs, pelouses, passages piétons, clôtures.
