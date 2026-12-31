# Place de la République (T806, lieu `republique`, premier brouillon)

Bout du parcours Opéra → République ; parent `saintmartin` (pas encore en jeu), lieu fermé (`horsJeu`). Porte (2550 ; 1553,5), normale (0,977 ; 0,215) : sur la chaussée réelle du boulevard Saint-Martin (axe relevé à y 1553,7 pour x 2550), non déplacée. Repère du lieu : cap 12,41°. La place est tournée de -15,7° au jeu.

## Mesures (relevé, pas à l'estime)
| Chose | Valeur | Source |
|---|---|---|
| Façade à façade | environ 290 × 117 m ; publié 283 × 119 m | OSM ; Wikipédia |
| Esplanade (entre bordures) | environ 213 × 66 m | OSM, bordures de la Ville |
| Côté sud | chaussée ≈ 23 m, trottoir ≈ 12 m | bordures de la Ville (coupes à u -20, 40, 80 m du monument) |
| Côté nord | voie de desserte ≈ 7 m, trottoir ≈ 9 m | idem ; voie réservée (bus, livraisons) |
| Circulation | double sens à l'ouest (magenta) et au sud ; pas un rond-point (réaménagement de 2013) | OSM ; Wikipédia |
| Amorces (largeur) | Magenta 30, L. Jouhaux 14, Fbg du Temple 24, av. de la République 30, Voltaire 30, bd du Temple 38, rue du Temple 45 (fourche), R. Boulanger 12 m | OSM, mesuré au rayon |
| Hauteurs à l'égout | 17,5 à 24 m ; caserne 21 m | OpenCities (IGN BD TOPO) |
| Monument | centre (2721,5 ; 1567), emprise 13 × 15 m ; statue de bronze 9,5 m sur piédestal de 15,5 m (≈ 25 m en tout : somme non publiée) | OSM ; article Wikipédia (recherche web) |
| Bassin du monument | margelle ronde, rayon ≈ 9 m ; bassin de 3 m | OSM ; dossier TVK |
| Miroir d'eau | 23 × 12 m (276 m²), jets de brume, à l'ouest ; relevé x 2650–2675, y 1575–1593 | dossier de presse TVK ; OSM |
| Café de l'esplanade | 1 niveau vitré, égout 5 m, x 2627–2653, y 1587–1600 (relevé ≈ 230 m² ; publié 162 m²) | OSM ; TVK |
| Métro | édicule classé à l'est du monument (2752 ; 1558) ; nombreuses bouches (lignes 3, 5, 8, 9, 11) | OSM ; Wikipédia |
| Arbres | 232 au relevé (platanes surtout) ; 71 dessinés dans le paquet | OSM |
| Bancs, mobilier | 24 bancs au relevé ; 17 bancs Davioud posés en 2022 ; 34 mâts d'éclairage ; blocs de granit anti-voiture | OSM ; Wikipédia ; dossier TVK |

## Ce qu'on voit (photos regardées)
Quatre photos de rue libres, Panoramax (`api.panoramax.xyz`), CC BY-SA 4.0, 2023 et 2025, non commitées : `8f49308c`, `688b4fe1`, `67a390d6`, `354769dc`.
- Sol : grandes dalles rectangulaires gris clair à deux tons (environ `#b4b0aa` et `#a29e98`, lus à l'œil).
- Monument : socle rond à degrés, bande de reliefs en bronze foncé, trois allégories assises de pierre blanche (Liberté, Égalité, Fraternité), fût clair, statue vert sombre tenant un rameau ; le lion est au pied (non vu sur ces photos).
- Fronts : pierre crème `#d8cbb0`, toits d'ardoise et de zinc, devantures sombres ; la caserne a un pavillon à toit bombé.
- Monument couvert d'inscriptions et de drapeaux à certaines dates : à ne pas reproduire.

## Auteurs et droits
- Monument (1883) : Léopold Morice (1846–1919) et Charles Morice (1848–1908), domaine public (dates non vérifiées à la source).
- Magasins Réunis (nord, aujourd'hui l'hôtel du n° 10) : Gabriel Davioud, 1866 ; caserne Vérines : 1854 (Degrove, selon Wikipédia).
- **Protégés, à ne pas reproduire sans accord** : réaménagement, café-kiosque et mobilier de 2013 (TVK, P.-A. Trévelo et A. Viger-Kohler, vivants ; paysage Areal) ; mosaïques d'un artiste vivant (x 2626/y 1456, 2743/1623, 2841/1515). Le premier jet n'en dessine aucune ; le café n'est qu'un volume.

## Ce que le brouillon fait et ne fait pas
- Fait : sol, chaussées, bordures, fronts, amorces fermées à 20–30 m, arbres, réverbères, bancs, terrasses (2), voitures garées (17), passants, solides.
- Sans potelets (`sans_potelets`) : l'esplanade en a très peu depuis 2013 et le paquet en posait 714.
- Pas fait : monument, miroir d'eau, bassin, édicule, pavillon de la caserne, enseignes, dallage propre à l'esplanade, mobilier de 2013. Le café est un volume d'un niveau.
- Budgets (`node test/lieu.mjs republique --neuf`) : 1,10 Mo sur 2,10, 23 836 triangles au pire sur 60 000, 23 appels sur 40, 17,5 Mio de textures sur 24. Monument : ≤ 15 000 triangles (moitié du reste : 18 000).
- Constructeur `commun/republique.py` : murs dessinés au dedans de l'aire rendus solides ; `style.solides_plus` pour le café et les recoins.
- Au raccord : `catalogue.parent` "saintmartin", `fermeture` "barriere", `porte` -2.
