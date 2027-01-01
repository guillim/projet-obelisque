---
name: ajouter-un-lieu
description: Ajouter un lieu au jeu au-delà de la place (rue, quai, pont, jardin, quartier). À utiliser dès que le propriétaire demande « ajoute-moi un lieu », « ajoute le… » ou « ajoute la… » suivi d'un nom de lieu, un nouveau quartier, une nouvelle rue ou un nouveau jardin, ou d'agrandir la carte.
---
# Ajouter un lieu (pour l'orchestrateur)

Les agents n'ont pas cette compétence : tout passe par le brief. `<nom>` : un mot en minuscules.

## Règles du lot
- **Une PR par lieu, dès que prêt et raccordé** ; `origin/main` fusionné juste avant. Branche `lieu-<nom>`, un agent à la fois ; voisins en parallèle.
- **Tableau « Rues en cours » de `PLAN.md`** : avant tout, lire les lignes de toutes les branches (commande sur place), pousser la sienne, la tenir à chaque étape. Une porte inscrite ne bouge plus sans prévenir la voisine.
- Une tâche et deux numéros B par étape.
- Budgets donnés au départ : premier paquet à 75 % au plus des octets, triangles et textures (`lieu.mjs --neuf`). Du reste : 1/2 notables, 1/3 sol et façades, 1/6 arbres et vie ; 95 % au plus. Si une rue doit suivre, garder 4 000 triangles, 6 appels, 62 Ko.
- **Un brief, un livrable** ; modèle, taille, attente : lire `docs/lieux/modeles.md`. Étape finie : tout écrire, proposer `/compact`.
- **Raccord, fusion, correction : `effort: "low"`** (essai ; si mauvais, `medium`, noté ici).

## a. Faisabilité (l'orchestrateur, 2 min, 10 k jetons)
1. **Contact.** `grep -hA4 '"porte":' tools/lieux/*/fiche.json ; grep -A4 'export const GATES' shared/world.ts`. **Au bout d'un lieu : un lieu enfant** (`parent`, porte en biais permise). **Avant tout dessin** : `node test/lieu.mjs --raccord <parent> --porte x,y,nx,ny` : alléger avant le relevé, ou changer le tracé.
2. **Distance** : depuis la place, environ 700 m ; par lieux enfants, 2 100 m essayés (`clichy`), deux chargés au plus.
3. **Cadre** : environ 250 × 500 m ; au-delà, découper en lieux chaînés.
4. **Moteur.** Au sud, vérifier d'abord la grille des marcheurs (`shared/walker.ts`) ; les voies des voitures IA y passent : la zone les suit ou les borne ; changer `LANES` ou `AI_CARS` casse les paires page/serveur (`moteur.md`, « Limits »).
5. **À pied** (`pietons: true`, voitures arrêtées au bord de la place) ou avec voitures. Porte du nord, sud ou ouest : `fermeture: 'lisses'` et `porte` = son rang.
6. **Style** : `--style rue|boulevard|jardin` (`fiche.md`). Rue en biais : `style.repere`. Un pont ou un quai n'en a pas : parapets et eau à la main. La place dessine déjà le lointain de ce côté : la zone le remplace (`remplace`) ; au sud, découper d'abord ce lointain (B716).
7. Budget des **édifices notables** (`notables.md`) et des **vrais commerces** (`enseignes.md`) réservé d'abord.

## b. Dossier complet, avant tout dessin
Le relevé rend, **en une fois** : notables et œuvres (`notables.json`), chaque commerce réel avec son nom de jeu essayé aux sons (`commerces.md`), dimensions, teintes. Puis **une seule question groupée** au propriétaire (œuvres protégées, noms douteux, limites), sans attendre.

### Relevé et brouillon (`builder`, `model: sonnet` ; 35 appels, contexte 120 k)
Sortie : `docs/details-<nom>.md` (6 Ko au plus), fiche, paquet. Arrêt : `npm run check -- --lieu <nom>` vert.
> Tâche <T>, backlog <B>, <B>. Branche `lieu-<nom>`, pousse-la. Lis en entier `zones.md`, `docs/lieux/fiche.md`, `controle.md`, `notables.md` et `enseignes.md` ; les autres domaines par section seulement. 1) `docs/details-<nom>.md`, 6 Ko au plus : dimensions mesurées de chaque chose (<liste>), teintes, sources ; rien à l'estime sans le dire. 2) `python3 tools/lieux/lieu.py <nom> --nouveau [--style <style>] --cadre <x0,x1,y0,y1> --porte <x,y,nx,ny> --releve`, puis porte, aire, fermeture, pelouses, puis `python3 tools/lieux/lieu.py <nom>`. Lieu enfant : `--nouveau` ne pose ni `parent`, ni barrière, ni repère, et met `grille` et `pietons: true` : écris-les à la main, avec `horsJeu` jusqu'au raccord ; bâtis l'enfant, puis le parent, deux tours. 3) `lieu.py <nom> --notables`, `notables.json` rempli ; commerces (`opencities.md`), triés par `qui_est_la.py`, dans `commerces.md`. 4) `npm run check -- --lieu <nom>` vert, aucun `ATTENTION`.

## c. Fabrication (un sujet par agent `builder-visual` ; 45 appels, contexte 150 k chacun)
Ordre : **1. volumes, lumière, sol ; 2. façades ; 2 bis. devantures : toujours `builder-devanture-simple`, un par numéro (`devantures.md`) ; 3. notables (un agent pour deux) ; 4. arbres et vie ; 5. raccord, pour un lieu enfant**, en trois briefs (géométrie et budgets ; puis en `sonnet` traversées et essais ; voisins, catalogue, docs) ; **6. intérieurs**. Sortie : paquet, version, planche.
> Tâche <T>, backlog <B>, <B>. Branche `lieu-<nom>`, pousse-la. Un seul sujet : <sujet>. Lis `zones.md` en entier, `decor.md`, `lumiere.md`, `performance.md` par section (`grep`), `docs/details-<nom>.md`. Budget maximal : <octets> octets, <triangles> triangles. Avant et après, mêmes vues : `node test/lieu.mjs <nom> --vue x,y,cap …` (à 4 m et 8 m du sujet), copie la planche ; `node test/sheet.mjs avant.jpg apres.jpg --cols 2` vers `<scratchpad>/planches/<T>/`. Aucune suite de rendu. Fin : `npm run check -- --lieu <nom>` et tes essais, pas vitest entier.

Au brief, la leçon du sujet :
- 1 : dimensions avant décor ; teinte des ombres, grain, usure avant les façades.
- 2 : devantures ordinaires, **constructeur commun `boutiques.py`** (sinon l'aperçu refuse) ; de vrais renfoncements de 0,3 à 0,45 m, encadrements en relief ; deux voisines jamais pareilles. **Façades communes : saleté et vie par fenêtre obligatoires avant d'ouvrir** (`decor/facades.md`).
- 3 : la silhouette et les proportions d'abord, de près comme du fond.
- 4 : les arbres se jugent d'en dessous ; bancs et chaises sont des sièges (devant libre) ; passants sur toute la profondeur ; laisser une sortie aux voitures garées.
- 5 : `npm run raccord -- <parent> <enfant> --images` (depuis `client/` ; `controle.md`, « Raccord ») bâtit, juge, dit où corriger. Regarder sa planche : il ne voit ni trou de ciel ni pan en l'air.
- 6, **obligatoire** : `pres_auto.py <nom> --rue` pose l'intérieur de tout magasin au métier déjà dessiné (`devantures-hd.md`).

## d. Relecture unique, avant la fusion (`goldfish-reviewer` ; 30 appels, contexte 120 k) puis une correction (45 appels)
Le reste au backlog.
> Relis `lieu-<nom>` (tâches <T…>, planche <chemin>). `zones.md` en entier, le reste par section. Liste fixe : 1) tout parcouru **en marchant** (flèches), jamais par `setWalker` : mur invisible, traversée, piège ; 2) retour vers la place du fond et du milieu : 150 appels au plus, même aspect porte fermée et ouverte ; 3) `--notables` relancé, chaque « fait » reconnu, un absent est bloquant ; 4) à 4 m et 8 m : ombres, grain, saleté, fenêtres, renfoncements, voisines ; 5) arbres d'en dessous, sièges, voitures garées prises ; 6) pans nus, vitrines vides ou répétées, caméra dos aux murs ; 7) aucun vrai nom, enseignes entières, crédits.

## Fin
Fusionner la PR (accord du propriétaire, CI verte : elle seule lance vitest entier), publier. **En ligne, le lieu reste fermé tant que le serveur n'est pas redéployé à la main** (`livraison.md`) : seulement si le propriétaire le demande. Histoire : `docs/lieux/<nom>.md` ; règle nouvelle : une ligne dans `zones.md`. Licences, crédits : `CLAUDE.md` §3.
