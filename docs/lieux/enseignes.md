# Les vrais commerces, sous un nom proche

Décision du propriétaire (26 déc.), après les grands magasins du boulevard : « pour chaque emplacement, on fasse des recherches réelles sur les magasins qui y sont actuellement et qu'on mette l'équivalent en charte graphique, en logo approximatif, pour avoir une version de Paris au plus proche de ce qui est possible ». Vaut pour tout lieu nouveau et pour les lieux déjà faits. Modèle : T530 (`haussmann.md`, `details-haussmann.md` section 6).

## Le relevé (étape b)
- **Qui est là** : `shop`, `amenity`, `tourism`, `office`, `name` et `brand` du relevé OpenStreetMap, avec l'adresse et la date de la donnée ; recoupés par des photos de moins de deux ans (Panoramax, Wikimedia Commons, Mapillary) et par le site du commerce. Un commerce fermé ou changé : prendre l'actuel. **Ni Google Maps ni Street View.**
- **Un tableau par lieu** dans `docs/details-<nom>.md` : position et longueur de façade, métier, nom réel, nom du jeu, teintes mesurées (devanture, store, lettres, lumière), forme et place de l'enseigne, ce que montre la vitrine, source et date. Les vrais noms ne sont écrits que là : ni dans le jeu, ni dans le code, ni dans un nom de fichier ou d'essai.
- **Trier** : devant les vues principales et les plus connus, enseigne et vitrine propres ; les autres, métier et couleurs justes avec un nom court ; le reste, devanture ordinaire à la bonne teinte.

## Le nom et le dessin
- Un nom **proche mais différent**, qu'on reconnaît par clin d'œil (« Galeries Fayolette », « Le Printanier »). Chercher sur le web qu'aucun commerce ne le porte ; le registre INPI refuse les robots, donc noter « à vérifier à la main ».
- **Reprendre** : couleurs, matière de la devanture, proportions et place de l'enseigne, genre de lettres (fines, grasses, à empattements), éclairage, ambiance de vitrine.
- **Dessiner nous-mêmes** lettres et emblème. Jamais le vrai nom, le vrai logo, un décalque, un monogramme ou un motif déposé identique, un slogan, un personnage, une vraie affiche, ni un produit copié.
- **Un petit commerce indépendant ou au nom d'une personne** n'est pas une marque connue : garder métier et couleurs, avec un nom tout à fait inventé.
- Jamais de moquerie ni de texte qui nuise au vrai commerce. Écoles, lieux de culte et de soin, ambassades : aucun détournement, un nom de métier neutre (« Pharmacie », « Banque ») suffit.
- Un même vrai commerce a le même nom partout : regarder d'abord `commerces.md` et la liste d'`enseignes.py`.
- La mention « enseignes inventées, sans lien avec des marques existantes » reste au README et à l'écran de départ. Une imitation peut être contestée même avec un autre nom : à revoir si le jeu rapporte un jour de l'argent, ou si un commerce le demande (l'enseigne se retire en changeant une ligne).

## La fabrication (étape c, sujet 2)
- Noms déjà choisis, tri et coût par lieu : `commerces.md` (T552).
- `enseignes_rue.py` (enseignes des rues, bas de casse), `enseignes.py` (lettres, emblèmes), `devantures.py`, `silhouettes.py`, `store`, `auvent`. Aucun programme de shader nouveau ; toutes les enseignes d'un lieu dans une même feuille d'atlas ; une enseigne est un rectangle, pas des lettres en volume.
- Vitrines profondes pour 3 à 10 commerces par lieu, les autres peintes. Deux voisines jamais pareilles.
- Se lire à 8 m à la caméra du jeu, jamais à l'envers ni coupée par un store ou une porte.
- Budgets inchangés : par paquet, par vue et 25 Mo téléchargés en tout (propriétaire, 26 déc.) (`paquets-poids.test.mjs`). Ce qui s'ajoute se reprend ailleurs.
