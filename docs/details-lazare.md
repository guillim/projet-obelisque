# Intérieur de la gare Saint-Lazare (`lazare`) : relevé et choix

Lieu enfant de `havre` (porte centrale cour de Rome, travées 6, 7 et 8 du corps de quinze arcades). Sources consultées le 27 déc. 2026 : notice Mérimée `PA00088816`, ConstruirAcier (*Cœur de gare, Paris Saint-Lazare*, AREP / Duthilleul, 2003–2012), Wikipédia (*Gare de Paris-Saint-Lazare*), site du centre commercial (`st-lazare-paris.klepierre.fr`), et cotes de `docs/details-haussmann.md`. Aucune photo ni donnée de tiers dans Git.

## 1. Repères et raccord à `havre`
- **Façade sud** (`havre`, `facade_gare.py`) : `axe = [0.5, 214.4, 1.84°]` dans le repère de `havre` (`[-43, 1063, 124.7°]`), `centre = [-119.5, -44.4, 1.25]` (75,1 m, 15 travées de 5,007 m, hauteur 16,1 m).
- **Repère du lieu `lazare`** : origine à la porte centrale (travée 7, `s = -81,95`, nu extérieur `d = -1,25`), soit **(-229,74 ; 1189,756)** dans le jeu, axe `y` entrant vers les voies au cap **126,54°**, normale unitaire **(-0,595384 ; 0,803441)**. Distance à la porte de `havre` : 225,7 m (≥ 210 m requis par `chaine.mjs`).
- **Seuil et sol** : même hauteur `SLAB_H = 0,10 m` que le parvis de la cour de Rome (aucune marche).
- **Trois baies d'entrée** (travées 6, 7 et 8) : largeur 3,5 m chacune, axes `x = -5,007 ; 0 ; +5,007`, séparées par deux piles de pierre de 1,507 m (`x = ±2,503`), ouverture sous cintre 5,55 m (vantaux ouverts en acier sombre laissant 1,94 m libre par baie).

## 2. Organisation réelle retenue (option A)
La gare est monument historique (inscrite en 1979/1984 : salle des pas perdus, hall d'embarquement) et réaménagée en 2012 autour d'un puits de lumière sur trois niveaux. La simulation étant plate (`z = 0,10 m`), les niveaux `-1` et `+1` sont en décor autour du rez-de-chaussée marchable :

| Zone (`y` local) | Dimensions | Contenu architectural |
|---|---|---|
| Sas d'entrée (`-4` à `1,2 m`) | 14,5 m × 5,2 m | Recouvrement de `havre`, traversée des trois arcades, deux piles pleines en solides. |
| **Salle des pas perdus** (`1` à `27 m`) | 72 m × 26 m | **Charpente Polonceau** en acier gris anthracite restaurée (13 fermes tous les 5 m, arbalétriers, poinçons, tirants, pannes) sous grande **verrière claire** (`z` de 14,2 à 21,6 m). Mur sud reprenant l'envers des 15 travées cintrées (pierre claire, balustrade d'étage à `z = 6,9 m`). |
| **Deux trémies centrales** (`x = ±[6,2 ; 19,8]`, `y = [9,5 ; 20,5]`) | 13,6 m × 11 m chacune | Cœur commercial moderne (puits de lumière vers le niveau `-1` / métro, sol percé jusqu'à `z = -4,8 m`) : paires d'**escalators croisés** en inox et caoutchouc noir, devantures éclairées en contrebas, poteaux d'acier apparent, garde-corps vitrés (`1,05 m`, solides assortis). Laisse une nef centrale de 12,4 m dans l'axe de l'entrée. |
| **Galerie commerciale & mezzanines** | Murs est/ouest (`x = ±36`) et retours sud | Deux rangées de boutiques au rez-de-chaussée (enseignes proches sans marque), coursives vitrées en mezzanine (`z = 6,2 m`) évoquant le niveau `+1`. |
| **Quai transversal** (`27` à `41 m`) | 72 m × 14 m | Poutre portique en acier riveté et plafond à caissons ivoire (`z = 11,4 m`) à bandes lumineuses. **Grande horloge suspendue** double face au centre (`x = 0, y = 26,8, z = 7,6 m`), **panneaux de départs** sombres à affichage ambre/blanc/cyan, signalétique directionnelle neutre (`VOIES 1–12`, `VOIES 13–24`, `SORTIE`), bancs bois/acier (sièges jouables), piano droit public en alcôve, corbeilles filaires, **ligne de portiques** vitrés à `y = 40,2 m`. |
| **Halles & voies** (`41` à `118 m`, décor) | 72 m × 77 m | 10 voies ferrées (ballast, traverses, rails, butoirs rouges à `y = 42,5 m`), 5 quais béton à bande podotactile jaune et totems numérotés `1` à `10`, 4 halles métalliques à verrière en berceau brisé sur colonnes de fonte, portiques caténaires, **3 rames modernes** à quai (sans marque ni logo), pignon nord vitré ouvert sur le ciel d'été. |

## 3. Matières, teintes et lumière (0 nouveau programme)
- **Sol (`z-sol`, base `sol`)** : granit clair beige-gris (`#cbc6bc` / `#bcb6aa`) à grands joints en damier discret et bandes de circulation plus sombres, baigné de **flaques de soleil chaud** venant des baies sud et de la verrière, ombres douces des fermes et des trémies (`occ`).
- **Murs, boutiques et signalétique (`z-mur` / `z-mur-dos`, base `t38-vitres`, `aFen = 0`)** : un seul atlas `1024 × 1024` (pierre appareillée intérieure, vitrines chaleureuses, enseignes inventées, grands écrans de départs, cadran d'horloge, bandes lumineuses de plafond, signalétique).
- **Charpente, trains et mobilier (`vcFlat`, `vcMetal`)** : acier Polonceau anthracite (`#2f353b`), pierre claire (`#ddd6c6`), bois chaud des bancs (`#8d6641`), inox des escalators et portiques (`vcMetal`, brillance 0,8–0,9), caisses de rames claires à bande bleu nuit/bordeaux (sans logo).
- **Verrières et garde-corps (`z-verre`, base `nappe-eau`, `ordre = 1`)** : ciel lumineux diffus pour la verrière, verre bleuté clair pour les garde-corps des trémies et les écrans vitrés de façade.

## 4. Enseignes et signalétique (règle `docs/lieux/enseignes.md`)
Aucune marque réelle ni logo ferroviaire (`SNCF`, `RATP`, `Transilien`, `RER`, etc. absents). Réutilisation des noms déjà validés dans `docs/lieux/commerces.md` complétés de noms de métiers neutres :
- Ouest (`x = -36`) : `PAULO` (boulangerie), `STARBOCKS` (café), `KRISPY CRÈME` (beignets), `PHARMACIE` (santé).
- Est (`x = +36`) : `FNAK` (livres & culture), `ORANJE` (téléphonie), `THÉMA` (bazar voyage), `FRYING TIGER` (papeterie).
- Retours sud et îlots : `PRESSE & LIVRES`, `BILLETTERIE`, `ACCUEIL`, `FLEURS DU QUAI`, `CAFÉ DES QUAIS`.
- Affichage départs (villes desservies, sans marque) : *ROUEN R.D.*, *LE HAVRE*, *CAEN*, *CHERBOURG*, *VERSAILLES R.D.*, *ST-GERMAIN*, *ARGENTEUIL*, *MANTES*, *NANTERRE U.*, *VERNON*, *EVREUX*, *PONTOISE*.

## 5. Budgets visés et limites
- Paquet `lazare-v1.txt` (piéton, `proto: 5`, `sansPlace: 0`) : visé ≤ 45 000 triangles (< 60 000), ≤ 25 appels (< 40), ≤ 1,2 Mo (< 2 Mo), ≤ 12 Mio de textures (< 24 Mio).
- **Limites connues** : niveaux `-1` et `+1` non marchables (trémies et mezzanine décoratives) ; portes de la gare et trains fixes ; pas de nuit (aucun lieu ouvert hors du jour, T190).
