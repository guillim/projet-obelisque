# Le Louvre : plan du lot et histoire

Référence, à chercher par `grep`. Règles en vigueur : `docs/domaines/zones.md`.

## Demande du propriétaire (26 déc.)

« Après le parc des Tuileries, c'est le Louvre. Accessible à la fois via rue Rivoli et les quais, mais aussi la cour intérieure et son accès depuis le jardin des Tuileries. Aussi réaliste que possible. Sers-toi des photos récentes sur Wikimedia ou Wikipédia ou OpenStreetMap et utilise aussi les vraies sculptures. On se fiche s'il y a des droits d'auteur ou pas. Reproduire la même architecture que les places précédentes pour que ça reste fluide. »

Lecture retenue : les vraies œuvres (pyramide, arc, chevaux, cavalier, statues) sont représentées fidèlement, comme les deux sculptures de la gare. Un **fichier** de scan n'entre dans le dépôt public que si sa licence permet de le redistribuer (CC0, CC BY, CC BY-SA, MIT), avec son crédit ; sinon l'œuvre est modelée par notre code d'après les photos.

## Découpage prévu (x vers l'est depuis l'obélisque, axe du jardin)

| Lieu | Étendue | Parent |
|---|---|---|
| `carrousel` | fin du jardin (x 590) : grand bassin rond, parterres, terrasse, jardin du Carrousel, arc | `tuileries` |
| `louvre` | place du Carrousel, cour Napoléon, pyramide, guichets vers la rue de Rivoli et le quai | `carrousel` |
| `carree` | pavillon de l'Horloge, cour Carrée | `louvre` |
| `rivoli`, `quai` | de la place au Louvre par la rue et par le quai : boucle, donc moteur d'abord | place et `louvre` |

## Tâches

| ID | Étape |
|---|---|
| T491 | Relevé d'architecture, `docs/details-louvre.md` |
| T492 | Sculptures : emplacements, scans et licences, `docs/details-louvre-sculptures.md` ; outil `tools/lieux/commun/scans.py`, 18 modèles réduits |
| T493 | Étude du moteur : distance, boucle, voitures |
| T494 et suite | Fabrication, une ligne ici par étape |
