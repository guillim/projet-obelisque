# Monuments de la butte construits à part (T1245)

Funiculaire, halle Saint-Pierre (façade seule) et carrousel de la place Saint-Pierre, posés dans le lieu `butte` par T1249 (`MONUMENTS`, `tools/lieux/commun/butte_plan.py`). La basilique a sa propre note (T1242).

## Pièces

| Monument | Module (`tools/lieux/commun/`) | Pose x, y, cap, z | Origine locale | Triangles | Lots |
|---|---|---|---|---|---|
| Funiculaire | `funiculaire.py` `Funiculaire` | -44, -6,5, 0, 9,1 | bout bas de la voie, y vers le haut | 706 + 2 × 154 | `funiculaire`, `cabines` (2 copies) |
| Halle | `halle_saint_pierre.py` `Halle` | 93,5, 0, 0, 3,0 | milieu de l'emprise, façade vers -x | 1 434 | `halle` |
| Carrousel | `manege.py` `Manege` | -2,5, -10,5, 0, 6,1 | sur l'axe | 48 + 1 420 | `manege-socle`, `manege` (1 copie) |

Ensemble : 3 916 triangles (plafond 4 000), 5 appels (plafond 5), aucune texture, matériau `vcFlat` déjà dans le jeu, donc aucun programme nouveau.

## Poser

```python
ZO.tourner_soleil(math.radians(30.25))        # avant toute construction ; au soleil, une seule fois
M = Halle(self.O, x, y, rot, z=altitude, poser=self.solide).batir()
```

- `x`, `y`, `rot` (radians) dans le repère du lieu, `z` absolu (z 0 du lieu = 71,6 m NGF).
- `M.mailles` : lots fixes, déjà en place. `M.mobiles()` : lots de `inst` avec leurs poses. `M.solides()`, `M.emprises()`, `M.exclusion()`, `M.dans()` : comme la basilique.
- Mouvement : `animerButte(cabines, manege)` (`client/src/zones/butte-mobiles.ts`) prend les deux `InstancedMesh` montés par `monterCopies`, sans niveau de détail, et rend une fonction à appeler à chaque image avec l'heure commune en secondes (celle de `client/src/jeu/train.ts`). Ne plus l'appeler arrête tout sur place (nuit, neige).
- Couloir de ski (x 4..16, y -20..140) : libre ; le carrousel s'arrête à x 2,90.

## Mouvement

`shared/butte-mobiles.ts` : arrêt 25 s, trajet 45 s, cycle de 140 s ; la seconde cabine est à 1 moins la place de la première, elles se croisent au milieu. Manège : un tour en 24 s. Seule l'heure commune compte, sans état ni hasard.

**Cabines fermées** : la spécification dit « monter dedans si le budget le permet, sinon backlog » ; reporté (B1655).

## Ce qui est mesuré, ce qui est inventé

- Mesuré (OpenStreetMap, IGN) : emprises, voie de 108 m et dénivelé d'environ 35 m (35,47 m bâtis, d'un seuil de gare à l'autre).
- **Estimé** : hauteurs des trois monuments, nombre de travées de la halle (12 à l'ouest, 6 au sud), étage du manège. Non vérifié sur photo.
- Inventé exprès : forme et couleurs des cabines et des gares, décor du manège (losanges, rayons, festons).

## Limites

- Altitudes recalées sur le relief de T1244 ; à refaire si le plan bouge (`t1244-butte.test.mjs` le dit : seuils des gares et socle du manège contre le sol marchable).
- La lumière des lots mobiles est cuite sans ombre portée d'une position ; celle des autres bâtiments et de la basilique n'est pas comptée.
- Pas de niveau lointain : les trois ensemble tiennent déjà dans le budget.

## Lumière en jeu (T1249)

Le jeu ajoute sa carte d'environnement à la couleur cuite : la cuisson compte donc la même lumière que la basilique (`ambiance`). À l'ombre, gares et halle restaient plus claires qu'elle (173 contre 152 en sRGB, sur capture) : leur renvoi (`RENVOI`) vaut 40 % du sien ; le manège garde le plein.

## Contrôle

`python3 -I tools/lieux/commun/monuments_butte_controle.py [dossier des vues]` (environ 1 min) : budget, trous, faces confondues, ombre cuite relue par rayons, angle du soleil, solides à 9 cm, voie, croisement, gares, couloir. `--defauts [mot]` remet 16 défauts un par un et exige que chacun rougisse. Mouvement : `client/test/butte-mobiles.test.ts`.
