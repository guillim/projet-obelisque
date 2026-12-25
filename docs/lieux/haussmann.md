# Boulevard Haussmann (lieu `haussmann`)

## T385, le brouillon (25 déc.)

Bout droit de la rue Tronchet (x ±14, y 957 à 1016), puis 440 m de boulevard au cap 14,2°. **Pas encore dans le jeu** (`horsJeu`). Cotes : `docs/details-haussmann.md` ; champs de la fiche : `fiche.md`, « Lieu en biais ».

- **Aire** : sept boîtes calées sur les fronts du relevé, au lieu d'une de 227 × 14,7 centrée en (205, 1075) : le milieu des fronts passe 0,7 m plus au sud, le front nord recule de 14,8 à 15,9 m de l'axe d'ouest en est, le front sud avance de 15 à 12,5 m au dernier îlot. Fin à 440 m, juste avant la traversée de la Chaussée d'Antin.
- **Chaussée, refuges, terre-plein, place ronde** : tirés des bordures de la Ville, sans rien écrire à la main. 70 arbres, 36 mâts (éclairage public), 20 passages, les 10 bouches de métro du relevé (glissées de 6 m au plus entre les arbres), 44 voitures garées.
- **Grands magasins** : emprise du relevé, hauteurs du relevé (25,2, 28,3, 30,7, 34 m). Quatre tours d'angle aux arrondis de l'emprise ; celle du sud-ouest est à (-0,1 ; 1041,8), le fond de Tronchet la dessine à (-1 ; 1039) : à accorder au raccord. Auvents, baies, gradins, combles, hauteurs des tours et des passerelles : à l'estime. L'entrée des passages reste nue.
- **Coupole non dessinée** : sommet à 43 m, 40 m derrière un front de 34 m ; du trottoir d'en face il faudrait 78 m, du fond de la place ronde 51 m (calcul).
- **Opéra** : son vrai contour, à 30 m de haut (à l'estime) ; la cage de scène (58 m) n'est pas dessinée.
- **Rue du Havre** : maillage `loin-havre`, deux fronts et le pavillon à horloge à sa place (-164, 1241). À 270 m le cadran se perd dans la pierre du fronton à la résolution de la sonde.
- **Immeubles ordinaires** : les façades de l'atlas, comme à Tronchet ; un noyau nu derrière (les angles arrondis du relevé n'ont pas de façade, on voyait au travers et des pignons flottaient).
- **Porte** : la barrière `porte` est dans le paquet ; restent le repli de Tronchet, `porte-haussmann` et la vue lointaine chez Tronchet. Rien n'est dessiné au sud de y 957.
- `lieu.mjs haussmann --neuf` : toutes les règles passent, 1 338 360 octets (64 %), 43 022 triangles au pire (72 %), 26 appels (65 %), 17,9 Mio de textures (75 %), aucun `ATTENTION`. Au plus 108 appels et 212 604 triangles sur les cinq vues de la planche, le lieu seul, sans Tronchet.
- Temps d'image non mesuré ; rien sur iPhone ; jamais vu enchaîné.

**Ce que la compétence `ajouter-un-lieu` dit mal ou ne dit pas** : « pas de porte de zone à zone » (faux depuis T381) ; 250 × 500 m et 700 m de l'obélisque au plus (592 m de long et 1 200 m passent ici) ; `--nouveau` ne sait ni parent, ni barrière, ni repère : la fiche s'écrit à la main ; rien sur un lieu en biais, ni sur un brouillon tenu hors du jeu ; `controle.md` ne dit pas que la sonde d'un lieu enfant a besoin de tous ses parents.
