# Les commerces de la carte : noms, tri, coût, ordre (T552)

Relevé du 26 décembre 2026. Bâtis : rue Tronchet (T553, `tronchet.md`), rue du Havre et abords de la gare (T557, `havre.md`), rue Royale et place de la Madeleine (T566, `royale.md`, `madeleine.md`) ; les autres à faire (T557). Règle : `enseignes.md`. Tableaux façade par façade : `details-royale-tuileries.md` (rue Royale, place de la Madeleine), `details-tronchet.md`, `details-haussmann.md` section 7, `details-havre.md`, `details-augustin.md`, `details-concorde.md`. Les deux grands magasins sont faits (T530).

## Ce qui est sûr, ce qui ne l'est pas
- **Qui est là** : OpenStreetMap, chargé les 25 et 26 décembre. La date de chaque ligne est celle du dernier passage noté sur le point ; plusieurs ont plus de deux ans.
- **À quoi ça ressemble** : photos Panoramax redressées sur le plan de chaque façade, avec des outils jetables. Sûr : Tronchet, Havre, est de la Madeleine (octobre 2026). Moyen : Haussmann, Augustin (février 2025). Vieux : rue Royale (novembre 2024), ouest de la Madeleine (juin 2024).
- **T570 (27 déc.)** : OSM relu (dates de 2026 pour les grands noms du boulevard), photos sphériques d'octobre 2026 au haut de la rue Tronchet : trois commerces de plus. Ailleurs sur le boulevard, rien de plus récent que février et juillet 2025. Guirlande, Tempérance et Ilvanelle : cherchés sur le web, aucun commerce du même métier trouvé ; registre non consulté.
- **Wikimedia Commons n'a pas servi** : le site a refusé nos demandes (erreur 429). Ni Google Maps ni Street View.
- **Rien vu** : boulevard Haussmann au sud entre s 290 et 440, bout nord-ouest de la rue Royale, arcades de Rivoli, intérieur du passage du Havre.
- Travaux et palissades vus sur les photos : ne pas les dessiner.

## Les marques : table unique (T722)
**Décision du propriétaire (28 déc. 2026)** : « Il faut être vachement plus proche du mot d'origine. Genre 1 lettre ou deux de diff max sauf si ça s'y prête bien comme Leroy merlin en Leroy mage car on reconnaît très bien l'enseigne et le jeu de mot est bien. » Avant elle, le même jour : « Carrefour doit être renommé carrouf partout. Carrouf city, carrouf market... ». Ajustement, le même jour : « Les petits indépendants peuvent être listés tel quel », et quatre noms choisis par lui : Décathlan, Burger Kinq, Quik, Oranje. Le tout remplace la règle de T553 et T571 (deux lettres et deux sons d'écart au moins).

- **Cette table est la source de tous les lieux**, présents et à venir : une marque connue y a un seul nom, à une ou deux lettres du vrai (accents, espaces, ponctuation et casse ne comptent pas), jamais identique. Les tableaux par lieu le recopient ; `t553-commerces.test.mjs` compare tout.
- **Jeu de mots** (écart plus grand admis, marque reconnue d'un coup d'œil) : en *italique*. Rien d'autre n'y entre sans le propriétaire.
- **Entre parenthèses** : la part du vrai nom que l'enseigne n'écrit pas. Une enseigne peut ajouter son métier ou sa place (« Hôtel Faucon », « Café Faucon », « Hayati Parfums ») ; les grands magasins gardent « Lafayotte Gourmet » et « Lafayotte Maison » sur leurs façades.
- **Petit indépendant** (une seule boutique ou une toute petite maison du quartier ; ni chaîne, ni marque connue, ni luxe) : **son vrai nom, tel que sur la rue**, marqué « (réel) » dans les tableaux par lieu, dans nos lettres, sans son logo ni rien de moqueur. Seulement si le relevé (OSM ou photo) donne le nom ; nom non lu, incertain, fermé : le nom d'avant reste. Dans le doute, c'est une marque : elle entre dans la table.
- **Sans nom propre** : banques, pharmacies, écoles, soins, culte, ambassades, bureaux et agences d'intérim gardent un nom de métier. Le siège de banque du boulevard garde son nom d'avant (Société Généreuse).
- **Recherche** (28 déc., moteur de recherche, quelques noms à risque seulement) : écartés parce que portés par un vrai commerce du même métier ou trop près de lui : Alliance (assurance), Francia (immobilier), Planète Sushi. Les autres noms n'ont pas été cherchés un par un, et **la base des marques de l'INPI refuse les robots : tout est à vérifier à la main** avant que le jeu rapporte de l'argent. À une lettre du vrai nom, le risque de contestation est plus grand qu'avant : `enseignes.md`.

### Courses et maison du quotidien
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Carrefour City | *Carrouf City* | Carrefour Market | *Carrouf Market* | Carrefour Express | *Carrouf Express* |
| Monoprix | Monopris | Monop' | Monopo' | Franprix | Franpris |
| Biocoop | Biocoup | Naturalia | Naturalio | Nicolas | Vinicolas |
| PrimaPrix | Primapris | Mon-marché.fr | Ton-marché.fr | NOUS anti-gaspi | VOUS anti-gaspi |
| La Vie Claire | La Vie Éclaire | Au Forum du Bâtiment | Au Forum du Bâtimant | Vapostore | Vapostor |
| Auchan | Auchon | Picard | Pikard | Schmidt | Schmidi |
| Chez Gladines | Chez Gladinas | Napoli Gang | Napoli Bang | Havas Voyages | Havane Voyages |
| Sevetys | Sevetos | Mademoiselle bio | Mademoiselle Bia | Sézane | Suzane |

### Grands magasins
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Galeries Lafayette | Galeries Lafayotte | Galeries Lafayette Gourmet | Galeries Lafayotte Gourmet | Galeries Lafayette Maison | Galeries Lafayotte Maison |
| Le Printemps | Le Primetemps | Benlux | Benluxe | Le 66 | Le 67 |
| 86 Champs | 68 Champs | (La) Samaritaine | Samaritune |   |   |

### Équipement, culture, services de rue
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Fnac | Fnak | Darty | Darti | Leroy Merlin | *Leroy Mage* |
| Normal | Anormal | HEMA | Théma | Flying Tiger | Frying Tiger |
| King Jouet | King Jouer | Lapeyre | Lapère | LDLC | LDLD |
| Samsung | Samsing | Apple Store | Appel Store | Orange | Oranje |
| Tesla | Testa | Renault | Renaud | VinFast | VinFaste |
| Bureau Vallée | Bureau Valise | Mini Sou | Mini Sous | Pop Mart | Pop Smart |
| France Loisirs | France Plaisirs | Galignani | Galignard | Smith&Son | Smith&Sun |
| Copy-Top | Copy-Stop | Yvert et Tellier | Yvert et Sellier | Monceau Fleurs | Morceau Fleurs |
| Le Carré d'Encre | Le Carré d'Ancre | Bouncewear | Bouncebear | Kinougarde | Kidougarde |
| Kangourou Kids | Kangourous Kids | Pointcode | Pontcode | City-Locker | City-Looker |
| Paris Story | Paris Storia | Vivre Mobile | Vivre Immobile | René Pierre | René Pierrot |
| Bulles en tête | Billes en tête | Animalis | Animalos | Office Depot | Office Despot |
| Tchip | Tchap | Relay | Relai |   |   |

### Mode et lingerie
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Zara | Zaza | H&M | H&N | Uniqlo | Uniklo |
| Mango | Mangue | Etam | Étame | Aubade | Aubaine |
| Princesse tam.tam | Princesse tim.tom | Intimissimi | Intimissimo | Oysho | Oyshow |
| Arthur | Arthus | Eres | Cérès | Pain de Sucre | Bain de Sucre |
| Bleu Forêt | Bleu Furet | COS | Cosy | & Other Stories | & Other Stores |
| A.P.C. | A.B.C. | Caroll | Carole | Morgan | Morgon |
| Marella | Marelle | Marina Rinaldi | Marina Rinaldo | Massimo Dutti | Massimo Tutti |
| Maje | Mage | Sandro | Sandra | The Kooples | The Couples |
| Zadig & Voltaire | Zadig & Volontaire | Claudie Pierlot | Claudie Pierrot | Comptoir des Cotonniers | Comptoir des Cantonniers |
| Gérard Darel | Gérard Dorel | Iro | Miro | Falconeri | Falconerie |
| Kujten | Kuiten | Weill | Veille | Christine Laure | Christine Faure |
| Armand Thiery | Armand Théory | Damart | Damarre | Manoukian | Malounian |
| Ilva | Silva | On Paris | Oh Paris | Atelier NA | Atelier NB |
| Dégrif des stocks | Dégrif des Socks |   |   |   |   |
| Sud Express | Sud Exprès |   |   |   |   |

### Mode, chemises, extérieur
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Lacoste | Lacôte | Levi's | Elvi's | Calvin Klein | Calvin Clean |
| Ralph Lauren | Ralph Laurel | Hugo Boss | Hugo Bosse | Eden Park | Éden Parc |
| Saint James | Saint Jamais | Slowear | Slowbear | Luca Faloni | Luca Falone |
| Figaret | Figarot | Café Coton | Café Bouton | Vilebrequin | Vilebouquin |
| Nodus | Modus | Capel | Chapel | Stanbridge | Stonebridge |
| Bruno Saint-Hilaire | Bruno Saint-Hilare | Hilditch & Key | Hilditch & Keys | Charvet | Charret |
| Canada Goose | Canada Gousse | Moncler | Monclair | Éric Bompard | Éric Bombard |
| Philipp Plein | Philipp Plain | Les Nouveaux Ateliers | Les Nouveaux Râteliers | TBS | TBZ |
| Compose | Compote | Anthony Garçon | Anthony Garson | Indies | Andies |
| Esthème | Esthète | Nina Kendosa | Nina Kendoza | Avedis | Avidis |
| Franck Namani | Franck Nomani | Eden | Edenne | Stock Griffes | Stock Gaffes |
| Saga des marques | Saga des marquis | smati | smarti |   |   |

### Enfants et mariage
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Bonpoint | Rondpoint | Jacadi | Jacadit | Ikks Junior | Kikks Junior |
| Petit Bateau | Petit Gâteau | Okaïdi | Okapi | Natalys | Natalyse |
| Rosa Clará | Rosa Clarté |   |   |   |   |

### Couture et maroquinerie
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Chanel | Chenal | Dior | D'or | Gucci | Glucci |
| Louis Vuitton | Louis Huitton | Hermès | Thermès | Saint Laurent | Saint Laurène |
| Balenciaga | Balanciaga | Bottega Veneta | Bodega Veneta | Kenzo | Kenza |
| Carven | Carvène | Jacquemus | Jacquemuse | Elie Saab | Elie Raab |
| Stéphane Rolland | Stéphane Rollant | Marni | Mardi | Off-white | Oeuf-white |
| Paco Rabanne | Paco Cabanne | Lancel | Lancelot | Longchamp | Longchant |
| Lancaster | Lancastre | Goyard | Goyave | Polène | Pollen |
| Pinel & Pinel | Pinel & Pinelle | La Bagagerie | La Bagagère |   |   |

### Sport
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Adidas | Adadas | Nike | Mike | Decathlon | Décathlan |
| JD Sports | JP Sports | Foot Locker | Foot Looker | Lululemon | Lulumelon |
| Salomon | Saumon | Alo | Allo | i-Run | i-Rune |
| Onitsuka Tiger | Onitsuka Tigre | Boutique PSG | Boutique PSJ | PSG Café | PSJ Café |

### Chaussures
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Bocage | Blocage | Carel | Caramel | Geox | Néox |
| Dr. Martens | Dr. Martiens | Clarks | Clarke | Camper | Campeur |
| Paraboot | Paraboat | J.M. Weston | J.M. Western | Bowen | Rowen |
| Finsbury | Finsberry | Manfield | Mainfield | Rudy's | Ruby's |
| Giuseppe Zanotti | Giuseppe Zenotti | Sergio Bossi | Sergio Bossa | Tamaris | Tamarin |

### Montres
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Rolex | Relax | Audemars Piguet | Audemars Piquet | Breitling | Breitlong |
| Breguet | Briquet | Blancpain | Blancbain | Jaeger-LeCoultre | Jaeger-LeCoudre |
| Patek Philippe | Patak Philippe | Hublot | Hulot | IWC | IVC |
| Omega | Homega | Panerai | Panerail | TAG Heuer | TAG Heure |
| Tissot | Tissu | Swatch | Smatch | Grand Seiko | Grand Seika |
| Wempe | Wampe | Herbelin | Herberlin | Louis Pion | Louis Lion |
| Dubail | Dubaï | Royal Quartz | Royal Quarts | Rubber B | Rubber D |
| A. Lange & Söhne | A. Langue & Söhne |   |   |   |   |

### Joaillerie
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Cartier | Quartier | Boucheron | Bûcheron | Van Cleef & Arpels | Van Clef & Arpels |
| Chaumet | Calumet | Chopard | Léopard | Bulgari | Bulgarie |
| Piaget | Piageot | Graff | Agraffe | Damiani | Damiano |
| Pomellato | Pommelato | Mikimoto | Mikimoko | Courbet | Courbette |
| Lorenz Baumer | Lorenz Baume | Mauboussin | Maubousson | Tiffany & Co | Tiffanie & Co |
| Dinh Van | Dinh Vent | Pandora | Pandore | Marli | Marlin |
| Arthus-Bertrand | Arthur-Bertrand | Martin Du Daffoy | Martin Du Daffay | KARAT Diamant Gems | KARAT Diamant Gemme |
| Miller | Millier | Lydia Courteille | Lydia Corneille | Pascale Monvoisin | Pascale Bonvoisin |
| Marc Deloche | Marc Deroche | Léopol | Léopold | 58 Facettes | 58 Facéties |
| Ocarat | Ocaras |   |   |   |   |

### Table, maison, literie
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Christofle | Christophe | Lalique | Laïque | Bernardaud | Bernardeau |
| Saint-Louis | Saint-Loup | Daum & Haviland | Daim & Haviland | Villeroy & Boch | Villeroy & Bock |
| J.L Coquet | J.L Coquette | Ercuis, Raynaud | Ercuit, Raynaut | Le Creuset | Le Creusé |
| Sabre | Sable | Laguiole en Aubrac | Baguiole en Aubrac | Madura | Mandura |
| Bolia | Bolida | bulthaup | bulthaupe | Cosentino | Consentino |
| La Compagnie du Lit | La Compagnie du Nid | Maison de la Literie | Maison de la Loterie | Tempur | Tempura |
| (Les) Coupons de Saint-Pierre | Poupons de Saint-Pierre | Draeger | Braeger | La Boutique du Dos | La Boutique du Dodo |
| Mister Garden | Mister Jardin |   |   |   |   |

### Beauté
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Sephora | Séphola | Marionnaud | Marionneau | Yves Rocher | Yves Rocker |
| Guerlain | Guerlaine | Lancôme | Lancône | Payot | Pavot |
| Sabon | Savon | Aroma-Zone | Aroma-Zen | Fragonard | Dragonard |
| Durance | Endurance | Ex Nihilo | Ex Nihilou | Arabian Oud | Arabian Wood |
| Al-Jazeera Perfume | Al-Jazeera Parfum | Hayari | Hayati | Guinot | Guignot |
| Body Minute | Body Minuit | L'Atelier du Sourcil | L'Atelier du Sourcier | L'Onglerie | L'Anglerie |
| Dépil Tech | Dépil Teck | Franck Provost | Franck Prévost | Biguine | Béguine |
| Joffo | Coiffo | L'Atelier Parfum | L'Atelier Parfumé | Club des Vapoteurs | Club des Vapeurs |
| Color Forever | Color Fever |   |   |   |   |

### Optique et audition
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Afflelou | Affleloup | GrandOptical | GrandOptimal | Optic 2000 | Optic 3000 |
| Optical Center | Optical Centaur | Krys | Kriss | Solaris | Solarix |
| Lafont | Lafonte | Dita | Dito | E B Meyrowitz | E B Meyerowitz |
| Amplifon | Amplifond | VivaSon | VivaSonne |   |   |

### Restauration rapide et cafés
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Burger King | Burger Kinq | KFC | KFD | Five Guys | Five Gars |
| McDonald's | McDonard's | Quick | Quik | Starbucks | Starbocks |
| Paul | Paulo | Pret A Manger | Prêt à Ranger | Krispy Kreme | Krispy Crème |
| Dunkin' | Dindin' | Brioche Dorée | Brioche Adorée | Pomme de Pain | Paume de Pain |
| Le Pain Quotidien | Le Bain Quotidien | Planet Sushi | Plante Sushi | Pitaya | Pitayam |
| Flam's | Flan's | Frichti | Frichto | Cojean | Cojeanne |
| spok | spock | Lina's | Lino's | Label Ferme | La Belle Ferme |
| Land&Monkeys | Land&Donkeys | Mongoo | Mangoo | Xing Fu Tang | Xing Fou Tang |
| Indiana Café | Indiano Café | Jean Louis David | Jean Louis Davit | Karafun | Karafin |
| Promovacances | Promovacanses | Boulinier | Boulimier | | |
| Amorino | Amorina | Comptoirs Richard | Comptoirs Richarde | Good News | Good Nems |
| Midoré | Mi-Dorée | Bacha Coffee | Pacha Coffee | Café Kitsuné | Café Kitsouné |
| Drinks&Co | Drings&Co | L'Écluse | L'Éclisse | Copains | Copines |
| Jour | Jours | Djawa | Djava | Maître Kebabier | Maître Kebabière |
| Noir | Noire | Chez Meunier | Chez Meunière | Ernest & Valentin | Ernest & Valentine |
| Pizza di Loretta | Pizza di Loretto | Café di Roma | Café di Rome | Hubsy | Hubsi |
| Latte Cisternino | Latte Cisternina | Yapoké | Yapokou | Açai & You | Açai & Youpi ✓ |
| Puffy Cookies | Puffin Cookies |   |   |   |   |
| Popeyes | Popeyas | Free | Frie | O'Tacos | O'Tocos |
| Intersport | Interspot | Habitat | Habitot | Bouygues (Telecom) | Bouygles |
| Crowne Plaza | Crown Plaza |  |  |  |  |

### Bouche
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Ladurée | Ladorée | Fauchon | Faucon | Angelina | Angélica |
| Sébastien Gaudard | Sébastien Gaufrard | Michalak | Michelak | Mariage Frères | Mirage Frères |
| Betjeman & Barton | Betjeman & Carton | Maille | Maillet | Maison de la Truffe | Saison de la Truffe |
| Caviar Kaspia | Caviar Kaspla | Prunier | Prunelier | Nespresso | Nespressé |
| Lindt | Linda | Jeff de Bruges | Jeff de Bourges | Jean-Paul Hévin | Jean-Paul Levain |
| Patrick Roger | Patrick Rocher | (Le Chocolat) Alain Ducasse | Alain Ducarré | Michel Cluizel | Michel Croizel |
| (Les chocolats) Yves Thuriès | Yves Thurière | La Cure Gourmande | La Cuve Gourmande | Venchi | Vinchi |
| Palais des Thés | Palais des Fées | Voisin | Voisine | Louis Roederer | Louis Rôderer |
| The Whisky Shop | The Whisky Chop | Global Spirits | Global Esprits | Edwart | Edward |
| Le Chat Bleu | Le Chat Bleuté | Aux Merveilleux | Aux Merveilles | Odette | Odetta |
| Mûre | Mûres | La Varenne Versailles | La Garenne Versailles | Pierre Oteiza | Pierre Oteizac |
| Gontran | Goûtran | Maison Pradier | Maison Bradier |   |   |

### Restaurants, spectacles, hôtels
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Maxim's | Maxime's | Minim's | Minime's | Le Fouquet's | Le Bouquet's |
| Café de la Paix | Café de la Paie | Café Lapérouse | Café Lapérousse | Lucas Carton | Lucas Carbon |
| Brasserie Mollard | Brasserie Morillard | Brasserie Wepler | Brasserie Kepler | Pathé Palace | Épathé Palace |
| Pathé Wepler | Épathé Kepler | Cinéma Mac-Mahon | Cinéma Mac-Macon | Best Western | Rest Western |
| The Westin | The Westie | Le Meurice | Le Maurice | Le Laurent | Le Laurence |
| Kinugawa | Kinugava | L'Alsace | L'Alsacia | Mun | Mune |
| Café Georges V | Café Georges VI | Flora Danica | Flora Danika | L'Arc | L'Arche |
| Le Duplex | Le Duplexe | Hôtel Regina | Hôtel Régine | Hôtel Saint-James & Albany | Hôtel Saint-James & Albanie |
| Hôtel Banke | Hôtel Banko | Hôtel Exe (Paris Centre) | Hôtel Axe | Austin's Saint-Lazare | Austen's Saint-Lazare |
| New Hotel Saint-Lazare | Now Hotel Saint-Lazare | Au Pullman | Au Pulman | Océanic | Océanie |
| Hôtel Brighton | Hôtel Brightown | Park Hyatt | Park Hiatt |   |   |

### Services, voyages, bureaux
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Allianz | Alliant | Gan Assurances | Gant Assurances | MMA | EMMA |
| GMF | GMT | Maaf | Paaf | Macif | Massif |
| Meilleurtaux | Meilleursaut | Century 21 | Century 22 | Foncia | Fonzia |
| Appel Médical | Rappel Médical | Randstad | Randstade | Proman | Promain |
| Selectour | Sélectout | Kuoni | Kuona | Air China | Air Chine |
| Avis et Budget | Avisé et Budgeté | Enterprise | Entreprise | Regus | Rébus |
| Wojo | Mojo | Deskeo | Deskéa | Western Union | Western Onion |
| FedEx | FedOx | Gold Union | Gold Réunion | No Smoking Club | No Smocking Club |
| Artcurial | Artcordial | Tajan | Trajan | Episod | Épisode |
| ERA | ÈRE | La Poste | La Posta | Sirius Interim | Sérius Interim |
| Moriss Immobilier | Morisse Immobilier | Koala Pressing | Koala Dressing |   |   |

Même commerce, même nom partout. Noms déjà pris par un vrai commerce, à ne pas reprendre : Herbemont, Herbelune, Payotine, Bolinette, Morgane, Tempora, Maillon, Kenzou, La Malletterie, Damaris, Clerks, Burger Baron, Heima, Prêt à Goûter, Prêt à Croquer, Le Comptoir du Malt, Mariella, L'Échappée, L'Arceau, Le Mirador, Le Moussaillon.
| Cafpi | Cafpy |   |   |   |   |

### Grands Boulevards (T800)
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Maty | Mati | Huawei | Huawey | Burma | Birma |
| Nocibé | Nocibay | Vorwerk | Vorwerc | Hippopotamus | Hippopotamos |
| Boggi | Bogi | Calzedonia | Calzédonio | UGC | UGS |
| Noura | Nourra | Le Paradis du Fruit | Le Parady du Fruit | Paradox Museum | Paradoxe Museum |
| Thermomix | Thermomik | Kobold | Koboll |  |  |
| Hanoï Cà Phê | Hanoï Cà Pho | La Brigade (maison à viande) | La Brigande | Shu Yuan | Shu Yan |
| Red Noodle | Red Noddle |  |  |  |  |

### Ajoutées pour montmartre (T801)

| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Chipotle | Chipotla | Subway | Subwai |  |  |
| Kilo Shop | Kilo Chop | Victoria Station | Victoria Nation | Bistrot Romain | Bistrot Roman |
| Café Grévin | Café Grévan |  |  |  |  |
| Musée Grévin | Musée Grévan | De Fursac | De Fursak |  |  |
| La Tête dans les Nuages | La Tête dans les Rouages |  |  |  |  |

### Grands Boulevards est (`poissonniere`, T802)
Noms proposés le 29 déc., non cherchés sur le web.
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Maisons du Monde | Maisons du Ronde | La Grande Récré | La Grande Récro | SFR | SFE |
| Utile | Utila | Café Oz | Café Ox | Corcoran's | Corcovan's |
| O'Sullivans | O'Sullimans | The Coffee | The Coffey | Tennis Point | Tennis Pont |
| Dice | Dive |    |    |    |    |

### Boulevard Saint-Denis et Saint-Martin (`saintdenis`, T804)
OSM (OpenCities, 61 noms dans le couloir), 29 déc. ; noms proposés non cherchés sur le web, statut d'indépendant non vérifié.
| Réel | Jeu | Réel | Jeu | Réel | Jeu |
|---|---|---|---|---|---|
| Celio | Celyo | G20 | G21 | Générale d'Optique | Générale d'Optiqua |
| BO&MIE | BO&MIA |  |  |  |  |

## Les enseignes
`tools/lieux/commun/enseignes_rue.py` : un alphabet au trait, capitales et bas de casse, en trois genres (bâton, plume à empattements, penché), les enseignes (une ligne chacune : texte, fond, lettres, graisse, part du bandeau) et seize drapeaux à pictogramme de métier. `python3 enseignes_rue.py planche.png` les dessine ; la construction refuse des lettres sous 60 % du bandeau ou un trait sous 0,16.
- **Emblèmes à nous** : petit gâteau (T722, à la place de la baleine, qui disait l'ancien nom), macaron, cadran, javelot, beignet, comète, lune, quartier de mandarine, grappe. Retirés à la relecture, trop près d'une forme déposée : voilier (T571), montagne, double chevron, carré orange. Interdits de même : couronne, losange, trois bandes, sirène, lettres croisées ou dos à dos, damier.
- Les teintes de la planche sont remontées à la main depuis les photos ; les mesures brutes sont dans les tableaux.

## Le tri
- **`royale`**. Vitrine profonde : Maxime's, Laïque, Rondpoint, Relax, Glucci, Chenal, Ladorée, Ralph Laurel. Enseigne propre : Minime's, Christophe, Bernardeau, Saint-Loup, Breitlong, Audemars Piquet, Daim & Haviland, Émile Léon, D'or, Wampe, Massimo Tutti. Le reste en devanture teintée.
- **`madeleine`**. Vitrine profonde : Testa, Faucon, Caviar Kaspla, Décathlan. Enseigne propre : Patrick Rocher, Maillet, Faucon, Prunelier, Saison de la Truffe, Leroy Mage, Magdalena, Paris London, Figarot, Oyshow. Le reste en devanture teintée.
- **`tronchet`**. Vitrine profonde : Petit Gâteau, Arthus, Étame, Mandura, Le Creusé, Rosa Clarté. Enseigne propre : Café Madeleine, Michel Croizel, Saint Jamais, Cosy, Jacadit, Le Week-end, Aubaine, Colombine et Arlequin, Comptoir des Cantonniers, Marionneau, Bain de Sucre, Cérès, Pierre Cuvex, Caramel, Falconerie, La Bagagère, Village Madeleine, Palais des Fées, Bolida, Natalyse, Éden Parc, Vinchi. Le reste en devanture teintée.
- **`haussmann`**. Vitrine profonde : Zaza, JP Sports, Pop Smart. Enseigne propre : Les Thés d'Émilie, Blocage, Mangue, Paulo, Guerlaine, Vinchi, Adadas, Lafayotte Gourmet. Le reste en devanture teintée.
- **`opera`** (fait, T569). Vitrine profonde : Lafayotte Maison, Lafayotte Gourmet. Enseigne propre : H&N, Étame, Séphola. Le reste en devanture teintée. Siège de banque : Société Généreuse.
- **`havre`**. Vitrine profonde : Théma, Frying Tiger, Krispy Crème, Fnak, Burger Kinq. Enseigne propre : Paulo, Carole, Morgon, Oranje, Fnak, Café Le Saint-Lazare, La Ville d'Argentan, Drings&Co, Grande Pharmacie, Brasserie Morillard, Starbocks. Le reste en devanture teintée.
- **`malesherbes`** (T584). Vitrine profonde : Testa, Pinel & Pinelle, Louis Rôderer, Vinicolas, Anthony Garson, Hôtel Faucon, VinFaste, Franpris, Chapel, La Perle Noire. Les autres et leurs teintes : `details-malesherbes.md` ; lignes : `boutiques_malesherbes.py`.
- **`augustin`**. Vitrine profonde : Aroma-Zen, Vinicolas, La Compagnie du Nid, Renaud, Augé. Enseigne propre : Damarre, GrandOptimal, Éric Bombard, Le Colonel Moutarde, Le Chat Bleuté, Brasserie Pastis, Triadou Haussmann, Affleloup, L'Arcade, Maison du Diamant, Voisine, Café Saint-Augustin, Monopris, Maison de la Loterie, L'évasion, Pharmacie. Le reste en devanture teintée.

## L'essai de trois devantures
Roi Artus, Étamine et Sérénade, rue Tronchet côté ouest, y 831 à 856, posées dans la page qui tourne ; rien n'en reste dans Git.
- **835 triangles pour 25 m** : une vitrine profonde à trois mannequins 243, cinq simples 80 chacune, une porte 10, un bandeau et son enseigne 12, un store 8, un drapeau 10. Les façades peintes et la terrasse inventée retirées au même endroit en comptaient 1 227 : **refaire une façade peut en rendre**, à condition d'ôter l'ancienne.
- Trois maillages de plus. Trois programmes de plus dans l'essai, parce que ses matières sont des copies ; T553 doit reprendre celles du jeu.
- Corrigé par T553 : **les lettres fines se perdent dès 8 m**, donner aux lettres au moins 60 % de la hauteur du bandeau ; **les trois boutiques montrent les mêmes robes**, il faut des pièces par métier (lingerie, enfant, cocottes, montres, pains, chocolats, flacons) ; un tronc ou un mât cache souvent l'enseigne, la répéter sur le store ou en drapeau ; fermer le jour entre le haut des vitrines et le bandeau.

## Le coût
Compté avec les pièces de l'essai (P 380 triangles, E 135, T 12), une enseigne de 256 × 32 texels (128 × 24 pour T), la moitié des silhouettes de T530, 0,136 octet par texel mesuré sur la planche compressée ; 30 octets par triangle est une **estimation**. Sans compter ce que rendent les façades ôtées.

| Lieu | P / E / T | Triangles posés | Feuille 1024 × | Mio | Octets | Marge du paquet : triangles, appels, Mio, octets |
|---|---|---|---|---|---|---|
| `royale` (fait) | 8 / 11 / 15 | voir `royale.md` | 1024 | 2.7 | 313 ko | 23 724, 10, 1.5, 481 924 (T566) |
| `madeleine` (fait) | 5 / 12 / 13 | voir `madeleine.md` | 1024 | 2.6 | 335 ko | 3 967, 1, 2.6, 108 628 (T566, boulevard et dôme compris) |
| `tronchet` (fait) | 6 / 22 / 24 | voir `tronchet.md` | 624 | 3.3 | 139 ko | 10 255, 1, 0.4, 330 352 (v15) |
| `haussmann` (fait) | 3 / 8 / 10 | voir `haussmann.md` | 384 | — | — | 5 289, 1, 0,1, 155 184 |
| `opera` (fait) | 2 / 3 / 1 | voir `opera.md` | — | — | — | 20 078, 15, 0.9, 431 108 (T569, siège de banque et Maison compris) |
| `havre` (fait) | 5 / 11 / 13 | voir `havre.md` | 416 | 2,3 | 107 ko | 1 192, 5, 4,1, 312 680 (v11) |
| `augustin` (fait) | 5 / 14 / 14 | voir `augustin.md` | 496 | — | — | 523, 4, 1,0, 25 732 (T570) |

Appels : 2 à 3 par lieu (une feuille par bloc de rue, une vitre) ; 0 sur le boulevard, où tout entre dans les maillages de T530. **Aucun programme nouveau.**

**Où le reprendre**
- `royale` et `madeleine` : `facade-m` est déjà à 256 × 512 (T556) ; le sol pèse 12 Mio contre 3,6 à 6,3 dans les quatre autres rues : le réduire rend plusieurs Mio, mais il est sous les yeux, à juger à la caméra du jeu.
- `augustin` (T570) : rangs vides de l'atlas des façades ôtés, triangles jamais vus retirés (`caches.py`), rez-de-chaussée à plat entre les commerces. `caches.py` sert à tout lieu plein.

**Téléchargement** : plus de plafond pour toute la carte (propriétaire, 26 déc., `louvre.md`, « Poids »), un par lieu : 2 097 152 octets, 1 600 000 téléchargés (`zones.md`, Budgets ; règle `budget-octets`). La colonne « Octets » est donc la seule contrainte ; le total n'est qu'affiché par `node test/lieu.mjs`. Estimations : 1,1 Mo pour les commerces des six lieux, 0,3 pour le découpage ci-dessous (sol et murs en double).

## Découper `royale` à la Madeleine
**Fait (T556), à y 443 et non 457 : `madeleine.md`.** La proposition d'origine :
- **`royale`** garde la rue, y 213 à 457 ; **`madeleine`** prend la place et l'église, y 457 à 662. Les maillages propres à la place et à l'église font déjà 27 467 triangles : deux paquets d'environ 30 000, moitié pleins, chacun avec sa feuille de façades.
- `madeleine` devient l'enfant de `royale` et le parent de `tronchet` : deux lieux chargés au plus, comme aujourd'hui.
- **Le prix** : l'église ferme la rue Royale, il faut sa façade sud en doublure dans `royale` (`voisin.py`), et la rue en doublure vue des marches. Place de la porte, règle `catalogue` et passage sans à-coup : à prouver avant de dessiner les boutiques. Tâche à part, avant les commerces de la rue.

**« Société Généreuse » : nom validé par le propriétaire le 27 déc.** (siège de banque du boulevard Haussmann, `opera`).

## Ordre conseillé (T557)
1. **Tronchet** : fait (T553). Prêt à Ranger et Vinchi, au-delà de y 960, sont dans `haussmann` (T570).
2. **Havre** : fait (T557).
3. **Royale et Madeleine** : faits (T566). Aucune photo plus récente trouvée.
4. **Haussmann** (ouest) et **Augustin** : faits (T570) ; l'est du boulevard est T569, dans `opera`.
5. **Vendôme** : place et rue de Castiglione faites (T659, `vendome_decor.py` ; vitrines en volume T690, `vendome_vitrines.py` ; noms dans `details-vendome-commerces.md`) ; rue Saint-Honoré : à faire.

## Capucines (T800, recoupé T846, 29 déc. 2026)

Lieu `capucines` (boulevard des Capucines, « C », et début du boulevard des Italiens, « I ») : devantures ordinaires sans nom posées (T853), aucune devanture propre encore dessinée. Recoupé numéro par numéro (`qui_est_la.py`, photos Panoramax du 29 oct. 2026) : positions, teintes, stores, terrasses vitrées, doutes et ordre de dessin dans `capucines-commerces.md`. Sortis : Jōyō (fermé le 1er juin 2026, Sirene), Noodle inn (la photo montre Red Noodle), « L'hôtel du Crédit Lyonnais » (la photo montre LCL). Noms neufs non vérifiés à l'INPI ; la recherche web du 29 déc. n'a trouvé ni « La Brigande », ni « Shu Yan », ni « Red Noddle », ni « Hanoï Cà Pho ».

| n° | position | métier | nom réel | nom du jeu | preuve |
|---|---|---|---|---|---|
| 8 C | y 9, nord | grand magasin | Lancel | Lancelot | photo 2026-10-29 |
| 11 C | y 10, sud | bijouterie | Maty | Mati | photo 2026-10-29 |
| devant 8 C | y 15, nord | kiosque | Le Kiosque de Paris | Kiosque | OSM 2026-01-17, non vu |
| 9 C | y 23, sud | téléphonie | Huawei | Huawey | photo 2026-10-29 (à confirmer) |
| 8 C | y 25, nord | vêtements | Burma | Birma | photo 2026-10-29 |
| 8 C | y 32, nord | vêtements | Zara | Zaza | photo 2026-10-29 |
| 7 C | y 37, sud | téléphonie | Orange | Oranje | photo 2026-10-29 |
| 6 C | y 44, nord | parfumerie | Nocibé | Nocibay | photo 2026-10-29 |
| 5 C | y 50, sud | maison | Vorwerk | Vorwerc | photo 2026-10-29 |
| 6 C | y 60, nord | vêtements | Mango | Mangue | photo 2026-10-29 |
| 3 C | y 64, sud | café | Starbucks | Starbocks | photo 2026-10-29 (à confirmer : travaux) |
| 4 C | y 78, nord | café | Le Grand Café Capucines | Le Grand Café Capucines (réel) | photo 2026-10-29 |
| 1 C | y 89, sud | restaurant | Hippopotamus | Hippopotamos | photo 2026-10-29 |
| 2 C | y 89, nord | cinéma | Pathé Palace | Épathé Palace | photo 2026-10-29 |
| 31 I | y 124, sud | kiosque | Kiosque de Paris | Kiosque | OSM 2025-08-08 |
| 31 I | y 129, sud | cinéma | Pathé BNP Paribas | Épathé | OSM sans date (à confirmer) |
| 38 I | y 132, nord | vêtements | Boggi | Bogi | photo 2026-10-29 |
| 38 I | y 140, nord | musée | Paradox Museum | Paradoxe Museum | OSM 2026-07-09 (à confirmer) |
| 31 I | y 144, sud | banque | BNP Paribas | Banque | photo 2026-10-29 |
| 38 I | y 151, nord | vêtements | Calzedonia | Calzédonio | photo 2026-10-29 |
| 29 I | y 170, sud | restaurant | Shu Yuan | Shu Yan | photo 2026-10-29 |
| 36 I | y 177, nord | restauration rapide | Burger King | Burger Kinq | photo 2026-10-29 |
| 29 I | y 187, sud | restaurant | Noura | Nourra | photo 2026-10-29 |
| 34 I | y 189, nord | restauration rapide | McDonald's | McDonard's | photo 2026-10-29 |
| 32 I | y 195, nord | hôtel | Hôtel London | Hôtel London (réel) | photo 2026-10-29, OSM 2025-08-26 |
| 27 I | y 199, sud | restauration rapide | Quick | Quik | photo 2026-10-29 |
| 32 I | y 207, nord | cinéma | UGC Opéra | UGS Opéra | photo 2026-10-29 |
| 27 I | y 213, sud | restaurant | Shinko | Shinko (réel) | photo 2026-10-29 |
| 30 I | y 218, nord | restaurant | Shinko Grill | Shinko Grill (réel) | photo 2026-10-29, Sirene 2026-06-01 |
| 25 I | y 222, sud | restaurant | La Brigade | La Brigande | photo 2026-10-29 |
| 30 I | y 228, nord | restaurant | Le Paradis du Fruit | Le Parady du Fruit | photo 2026-10-29 |
| 23 I | y 231, sud | bar | Le Vénitien | Le Vénitien (réel) | photo 2026-10-29 |
| 26 I | y 238, nord | café, restaurant | Hanoï Cà Phê | Hanoï Cà Pho | photo 2026-10-29 |
| 23 I | y 245, sud | restaurant | Red Noodle | Red Noddle | photo 2026-10-29, Sirene 2025-05-21 |
| 26-28 I | y 271, nord | restaurant | Ma! Le Bouillon Chic Italien | Ma! Le Bouillon Chic Italien (réel) | photo 2026-10-29 |
| 19 I | y 290, sud | banque | LCL | Banque (métier) | photo 2026-10-29 |
| 24 I | y 297, nord | bar | La Citadelle | La Citadelle (réel) | photo 2026-10-29 |
| 20-22 I | y 331, nord | banque | BNP Paribas | Banque | photo 2026-10-29 |
| 15 I | y 335, sud | café | Le Gramont | Le Gramont (réel) | photo 2026-10-29 |
| 13 I | y 359, sud | banque | Crédit Coopératif | Banque (métier) | OSM 2025-10-28 (à confirmer : y 365) |

## Maubeuge nord (`maubeuge3`, T712, 27 déc.)

État des noms (B1011) : ✓ cherché sur le web (27 déc. ; 28 déc. pour T722), aucun commerce de ce nom et de ce métier relevé ; (métier) nom de métier, rien à chercher ; (repris) nom déjà en jeu ; (réel) petit indépendant gardé tel quel ; plus aucun nom inventé sans marque (B962, clos le 29 déc.). Le registre des marques (INPI) n'est pas accessible aux robots : tout reste à y vérifier à la main.

T655, étape 3 (27 déc.) : les 33 noms sans marque de `maubeuge3` (ce tableau et la fin de celui de `maubeuge2`, depuis le n° 57 impair et le n° 76 pair) cherchés sur le web, 41 recherches (nom et métier seuls), puis marqués ✓. Sept remplacés : Bistrot du Toucan (un bistrot « Le Toucan » à Saint-Germain-en-Laye, un autre à Paris) devient Bistrot du Tamanoir ; La Griffe Nacrée (un salon de manucure « Griffe » à Paris) devient La Nacre Mutine ; Le Tarbouche Bleu (des restaurants « Le Tarbouche » hors de France) devient Le Zaatar Funambule ; La Cardamome Bleue (« Cardamome Café », restaurant indien à Paris) devient Le Fenugrec Rieur ; Café de l’Alambic (plusieurs cafés et bars « L'Alambic »), Pizza Mandoline (« La Mandoline », pizzeria à Grenoble) et Hôtel Maison Mirabelle (« Mirabelle », hôtel-restaurant à Langres) deviennent des noms de métier, leurs remplaçants cherchés ayant eux aussi un homonyme (Café du Watt Joyeux : une chaîne de cafés « Joyeux » ; Pizza du Grillon Ténor : des pizzerias « Le Grillon » ; Hôtel Maison Reinette : « Maison Rinette » à Dijon). Le théâtre du carrefour (`notables.json`) aurait pour nom Théâtre du Sextant Rieur ✓ ; il n'est pas dessiné (hors du cadre). Non posés dans le paquet v3, faute de pièces de vitrine ou de place au budget : fleuriste (L’Atelier Renoncule), cycles (Turin-Nice), les agences d'emploi et d'intérim, Le Linteau Bleu, Immobilière du Phare Rond, Antenne Colibri, Coiffure Mauve, le café du n° 65 (aucun front tourné vers l'axe à sa place), Le Cabas Rebondi, la garde d'enfants, les locaux sans nom ; le code de la route et l'auto-école (n° 89 et 91) sont au-delà de la porte de `maubeuge4`.

Source : OpenStreetMap (date du dernier passage), numéros rapprochés de la base d'adresses de la ville (à un numéro près). T714 : deux devantures vues sur Panoramax (85 et 104, 2026-10) ; **les autres non vues** (aucune photo lisible), teintes à relever. Noms : Carrouf City et Franpris comme à « Maubeuge sud », Café Fnak d'après la table unique.

| N° | Position, côté | Activité, donnée | Réel | Jeu | Doute |
|---|---|---|---|---|---|
| 83 | (1297, 2494) O | café, 2025-10 | Le Cheval Noir | Le Cheval Noir (réel) | |
| 85 | (1335, 2535) O | café d'angle : store rouge, toile rayée beige, lettres cursives blanches (vu 2026-10) | Le Bouquet du Nord | Le Bouquet du Nord (réel) | |
| 89 | (1350, 2574) O | code de la route, 2026-03 | Pointcode | Pontcode (repris) | |
| 91 | (1356, 2587) O | auto-école, 2026-03 | Libre Conduite | Libre Conduite (réel) | |
| 104 | (1363, 2524) E | supérette : bandeau blanc à lettres vertes (vu 2026-10) | Carrefour City | Carrouf City (repris) | nom repris de « Maubeuge sud » |
| 104 | (1361, 2539) E | électroménager, 2026-03 | (indépendant) | Dépannage Ménager (métier) | |
| 104–106 | (1365, 2549) E | garde d'enfants, 2026-11 | Kinougarde | Kidougarde (repris) | |
| 110 | (1402, 2788) E | location de voitures, 2023-12 | Enterprise | Entreprise (repris) | donnée ancienne |
| 112 | gare | café de librairie (annuaire) | Fnac Café | Café Fnak (repris) | non confirmé ; face rue ? |
| 112 | gare | supérette (annuaire) | Franprix | Franpris (repris) | non confirmé ; face rue ? |

## Maubeuge sud (T711, 27 décembre 2026)

État des noms (B1011) : ✓ cherché sur le web (27 déc. ; 28 déc. pour T722), aucun commerce de ce nom et de ce métier relevé ; (métier) nom de métier, rien à chercher ; (repris) nom déjà en jeu ; (réel) petit indépendant gardé tel quel ; plus aucun nom inventé sans marque (B962, clos le 29 déc.). Le registre des marques (INPI) n'est pas accessible aux robots : tout reste à y vérifier à la main.

T653 (27 déc.) : les 32 noms propres de `maubeuge1` restés sans marque cherchés sur le web (40 recherches, nom et métier seuls), aucun commerce de ce nom relevé. Un remplacé : « La Feuille Somnolente » (une boutique du même métier porte à Paris un nom bâti de même) devient « L’Herbier Somnolent », cherché à son tour. Restent sans marque les noms de `maubeuge2` (après la Friperie solidaire).

T654, étape 3 (27 déc.) : les 25 noms propres de `maubeuge2` restés sans marque cherchés (28 recherches, nom et métier seuls), aucun commerce de ce nom. Voisins de nom, gardés : un café « Le Fennec » à Montréal ; « Le Yack » (Clermont-Ferrand) et « The Laughing Yak » (Londres) ; des salons « Ambre Coiffure ». Écartés pour Le Fennec Gourmet : Le Dromadaire Dodu (plusieurs « Le Dromadaire »), La Calebasse Rieuse (« La Calebasse », Québec), Le Tajine Funambule.

Source : OpenStreetMap (chargé le 27 déc. ; dates de vérification de 2024 à 2026, beaucoup de points sans date) et adresses de la Ville. Devantures regardées en partie sur photos (T713, liste plus bas) ; les autres restent à voir avant de dessiner. Position = numéro et (x, y) du jeu ; pairs côté sud-est, impairs côté nord-ouest ; le numéro est le plus proche du point. Noms de jeu comparés aux sons à l’œil (au moins une syllabe d’écart), état ci-dessous. `~` : nom douteux. Cabinets et praticiens écartés ; indépendants à nom de personne : métier seul.

### Vu sur photos (T713, 2024-2025 ; s de l'axe)

Confirmés, avec teintes : Café M (n° 1, store vert amande, menuiserie noire, jardinières à l'étage) ; Monceau Fleurs (bâche marine, étal sur le trottoir) ; Carrefour City (façade blanche, lettres vertes) ; L'Atelier du Sourcil et Détente et Nails (bandeaux noirs, lettres claires et or) ; Rêve d'Orient (beige) ; Chez Sab (store rouge « Happy Hour ») ; Selectour (orange) ; animalerie 11b (noir) ; Repaire Phone (noir) ; PharmaVance (n° vers 46, blanc et bleu) ; Carrefour Market (noir et rouge) ; MMA (gris) ; Sushi Boubou (rouge) ; César & Brutus (noir) ; Petros Multi Service (bandeau bleu) ; pharmacie du 58 (bardage bois) ; Franprix (noir, lettres blanches, filet rouge) ; Au Forum du Bâtiment (bleu) ; Providence Immobilier (taupe).

Vus et absents du tableau :

| s, côté | Métier | Vu | Jeu |
|---|---|---|---|
| -23, impair | brasserie d'angle, store jaune et brique | bois brun | Brasserie du Coin (métier) |
| -23, impair | opticien, chaîne (carré bleu) | gris clair | Optique Belle-Mirette ✓ |
| 320, pair | hôtel | crème, lettres noires | Hôtel du Palmier Nain ✓ |
| 320, impair | opticien, soins, massage | blanc, bordeaux | Lunettes, Massage (métier) |
| 355, pair | chauffage et plomberie, chaîne | bandeau marine | Chauffe-Goutte ✓ |
| 395, pair | hôtel ou résidence, club de sport | marine | Résidence, Gymnase (métier) |
| 425, impair | brasserie | bleu roi | La Terrasse aux Pigeons ✓ |
| 425, impair | coiffeur | noir, lettres blanches | Coiffure Boucle d’Ambre ✓ |
| 430, pair | studio photo | blanc, lettres cursives | Atelier Sépia Nomade ✓ |
| 470, rue pavée d'angle | serrurier, institut | rouge sombre, bois | Serrurerie, L’Écorce Rose ✓ |

### `maubeuge1` (de Châteaudun à La Tour d’Auvergne)

| N° (x, y) | Métier | Réel | Jeu |
|---|---|---|---|
| 1 (728,1658) | kiosque | Le Kiosque de Paris | Kiosque (métier) |
| 1 (740,1678) | café | Café M | Café M (réel) |
| 2 (767,1670) | supérette, chaîne | Carrefour City | Carrouf City (repris) |
| 6 (782,1709) | soins, chaîne | Body Minute | Body Minuit (repris) |
| 6 (789,1718) | restaurant | Au Bercail | Au Bercail (réel) |
| 5 (766,1734) | plombier-électricien | (artisan) | Le Coude de Cuivre ✓ |
| 5 (770,1733) | fleuriste, chaîne | Monceau Fleurs | Morceau Fleurs (repris) |
| 8 (792,1726) | restaurant | Pristine | Pristine (réel) |
| 8 (796,1732) | pharmacie | (pharmacie) | Pharmacie (métier) |
| 7 (783,1756) | laverie | Laverie Éclat | Laverie Éclat (réel) |
| 10 (805,1747) | caviste | Fro Paris Est | Fro Paris Est (réel) |
| 10 (808,1750) | serrurier | Serrurerie | Serrurerie (métier) |
| 7 (787,1763) (doublon probable du 8) | pharmacie | (pharmacie) | Pharmacie (métier) |
| 10 (815,1753) | opticien | Autre Vue | Autre Vue (réel) |
| 7 (790,1771) | coiffeur, chaîne | Biguine | Béguine (repris) |
| 7b (796,1779) | agence immobilière | La Tour Immo | La Tour Immo (réel) |
| 12 (817,1772) | restaurant | Creime | Creime (réel) |
| 7b (799,1787) | CBD | GreenClub CBD | GreenClub CBD (réel) |
| 12 (823,1778) | hôtel | Beige | Hôtel Beige (réel) |
| 14 (823,1788) | restauration rapide | Thym Sauvage | Thym Sauvage (réel) |
| 14 (827,1796) | massage, ongles | Détente et Nails | Détente et Nails (réel) |
| 16 (829,1800) | beauté, chaîne | L'Atelier du Sourcil | L'Atelier du Sourcier (repris) |
| 9 (813,1812) | audioprothèse, chaîne | Amplifon | Amplifond (repris) |
| 16 (833,1805) | bar | Chez Sab | Chez Sab (réel) |
| 16 (835,1808) | restauration rapide | Restaurant MBH Iris | Restaurant MBH Iris (réel) |
| 18 (838,1816) | beauté | Rêve d'Orient | Rêve d'Orient (réel) |
| 9b (823,1833) | immobilier, chaîne | Century 21 | Century 22 (repris) |
| 9b (822,1843) | immobilier, chaîne | Foncia | Fonzia (repris) |
| 20 (848,1836) | mobilier ergonomique | La Boutique du Dos | La Boutique du Dodo ✓ |
| 20 (852,1841) | téléphonie | MBG Mobile | MBG Mobile (réel) |
| 22 (855,1847) | agence immobilière | AGC | Agence (métier) |
| 22 (861,1854) | pressing | Pressing - Laverie | Pressing (métier) |
| 24 (860,1858) | primeur | Primeur Éthique | Primeur Éthique (réel) |
| 11 (838,1872) | épicerie bio, chaîne | Biocoop | Biocoup (repris) |
| 24 (865,1859) | librairie | La Petite Découverte | La Petite Découverte (réel) |
| 11 (849,1878) | immobilier | Moriss Immobilier | Morisse Immobilier ✓ |
| 26 (873,1876) | voyages, chaîne | Selectour | Sélectout (repris) |
| 11b (854,1886) | animalerie | C4V | C4V (réel) |
| 11b (856,1887) | téléphonie | Repaire Phone | Repaire Phone (réel) |
| 13 (862,1897) | vêtements | Le Sourire Multicolore | Le Sourire Multicolore (réel) |
| 26 (878,1891) | immobilier | Gemalia | Gemalia (réel) |
| 13 (865,1904) | vêtements | Bouncewear | Bouncebear (repris) |
| 28 (885,1900) | beauté | Néo-Image | Néo-Image (réel) |
| 15 (867,1910) | confiserie | La Varenne Versailles | La Garenne Versailles (repris) |
| 28 (885,1905) | cordonnier | Passion Souliers | Passion Souliers (réel) |
| 30 (890,1910) | vêtements | Conjuguez vos Envies | Conjuguez vos Envies (réel) |
| 15 (871,1920) | opticien | (opticien) | Opticien (métier) |
| 32 (899,1928) | boutique solidaire : ni nom ni emblème | Croix-Rouge | Friperie solidaire (métier) |
| 17 (881,1939) | restaurant | Fama | Fama (réel) |
| 17 (886,1945) | restaurant | Phô Neuf | Phô Neuf (réel) |
| 19 (887,1948) | pâtisserie | Pâtisserie Rayonnance | Pâtisserie Rayonnance (réel) |
| 29 (924,2012) | bar | Le Chauve qui rit | Le Chauve qui rit (réel) |
| 44 (953,2015) | restauration rapide | Snack Attack | Snack Attack (réel) |
| 44 (950,2018) | café | Le Disque Bleu | Le Disque Bleu (réel) |
| 31 (934,2031) | boulangerie | Pâtisserie Hubert | Pâtisserie Hubert (réel) |
| 33 (941,2051) | supermarché, chaîne | Carrefour Market | Carrouf Market (repris) |
| 46 (966,2042) | pharmacie | (pharmacie) | Pharmacie (métier) |
| 46 (978,2062) | café | Odette & Aimé | Odette & Aimé (réel) |
| 35 (964,2080) | soin | Centre dentaire Smile Only | Centre dentaire (métier) |
| 35 (977,2096) | billards, baby-foot | René Pierre | René Pierrot ✓ |
| 50 (995,2084) | immobilier | César & Brutus | César & Brutus (réel) |
| 52 (999,2089) | restaurant | Sushi Boubou | Sushi Boubou (réel) |
| 52 (1003,2093) | couture | Au Fil d'Amel (broderie, vu) | Au Fil d'Amel (réel) |
| 54 (1005,2097) | assurance, chaîne | MMA | EMMA (repris) |

### `maubeuge2` (jusqu’à Magenta)

| N° (x, y) | Métier | Réel | Jeu |
|---|---|---|---|
| 54 (1008,2101) | local sans nom au relevé | — | (devanture sans enseigne) (métier) |
| 37 (998,2118) | restaurant | Delices du Sahel | Delices du Sahel (réel) |
| 54 (1013,2108) | téléphonie, services | Petros Multi Service | Petros Multi Service (réel) |
| 37 (998,2125) | hôtel | Hôtel de Paris | Hôtel de Paris (réel) |
| 56 (1017,2112) | assurance, chaîne | Gan Assurances | Gant Assurances (repris) |
| 39 (1011,2133) | fleuriste | Sidney Fleurs | Sidney Fleurs (réel) |
| 41 (1022,2148) | maroquinerie | Ohso | Ohso (réel) |
| 43 (1026,2154) | restaurant | Bella Luna | Bella Luna (réel) |
| 58 (1046,2140) | pharmacie | (pharmacie) | Pharmacie (métier) |
| 43 (1031,2161) | restaurant | Tibet Kitchen | Tibet Kitchen (réel) |
| 60 (1053,2153) | intérim | BGI | Emploi (métier) |
| 45 (1039,2166) | publicité (bureau) | Publi Provence | (plaque discrète) (métier) |
| 60 (1065,2162) | supermarché, chaîne | Franprix | Franpris (repris) |
| 47 (1048,2178) | caviste, table | Taverna Baraonda | Taverna Baraonda (réel) |
| 47 (1054,2185) | quincaillerie | Au Forum du Bâtiment | Au Forum du Bâtimant (repris) |
| 49 (1057,2190) | immobilier | Providence Immobilier | Providence Immobilier (réel) |
| 62 (1082,2189) | motos | City Bikes | City Bikes (réel) |
| 51 (1072,2208) | beauté | L'Atelier de Beauté | L'Atelier de Beauté (réel) |
| 62 (1088,2196) | intérim | Sopratec | Intérim (métier) |
| 53 (1078,2215) | intérim, chaîne | Sirius Interim | Sérius Interim ✓ |
| 74 (1096,2205) | restauration rapide | Gang Nam | Gang Nam (réel) |
| 55 (1085,2222) | coiffeur | Hoji | Hoji (réel) |
| 74 (1101,2211) | épicerie | Saisonniers | Saisonniers (réel) |
| 55 (1089,2226) | intérim | SPI Interim | Intérim (métier) |
| 76 (1106,2215) | boucherie au relevé, métier à vérifier | Aux Cloches Vertes | Aux Cloches Vertes (réel) |
| 76 (1108,2219) | intérim | GEM France | Emploi (métier) |
| 57 (1093,2233) | jeu d’évasion | You have Sixty Minutes | You have Sixty Minutes (réel) |
| 78 (1112,2223) | café | Léandrés | Léandrés (réel) |
| 57 (1097,2238) | plombier | Le Plombier Royal | Le Plombier Royal (réel) |
| 78 (1115,2229) | restauration rapide | Açai & You | Açai & Youpi |
| 59 (1102,2242) | caviste | Âme et Esprit du Vin | Âme et Esprit du Vin (réel) |
| 80 (1121,2232) | restaurant | Bistrot Paco | Bistrot Paco (réel) |
| 80 (1129,2238) | banque : nom neutre | Banque Populaire | Banque (métier) |
| 59 (1107,2256) | audioprothèse, chaîne | VivaSon | VivaSonne (repris) |
| 61 (1139,2296) | restaurant | Sao Mai | Sao Mai (réel) |
| 82 (1164,2283) | restaurant | 82 | 82 (réel) |
| 61 (1147,2302) | pharmacie | Pharmacie Centrale | Pharmacie (métier) |
| 61 (1154,2305) | immobilier | Agence du Faubourg | Agence du Faubourg (réel) |
| 82 (1172,2295) | restaurant | Yamadaya | Yamadaya (réel) |
| 63 (1157,2312) | pressing | Pressing Harmony | Pressing Harmony (réel) |
| 84 (1178,2301) | fleuriste | Le Studio Adonis Paris | Le Studio Adonis Paris (réel) |
| 63 (1163,2317) | beauté | Paris 09 | Paris 09 (réel) |
| 65 (1165,2321) | coiffeur | (salon) | Coiffure Mauve (métier) |
| 84 (1183,2307) | boulangerie (farine Banette) | Ammy | Ammy (réel) |
| 65 (1169,2324) | boucherie | Boucherie Charcuterie | Boucherie (métier) |
| 65 (1170,2327) | confiserie | Sous les Amandiers | Sous les Amandiers (réel) |
| 65 (1176,2333) | café | L'Energie | L'Energie (réel) |
| 84 (1199,2318) | pharmacie | (pharmacie) | Pharmacie (métier) |
| 67 (1191,2356) | coiffeur, chaîne | Frank Provost | Franck Prévost (repris) |
| 86 (1211,2342) | immobilier | Atlanthe Immobilier | Atlanthe Immobilier (réel) |
| 67 (1199,2359) | ongles | Mini Nail | Mini Nail (réel) |
| 86 (1218,2343) | restauration rapide | Bellucci | Bellucci (réel) |
| 86 (1217,2346) | local sans nom au relevé | — | (devanture sans enseigne) (métier) |
| 69 (1204,2367) | restaurant | Ehden | Ehden (réel) |
| 69 (1207,2370) | intérim, chaîne | Proman | Promain (repris) |
| 69 (1210,2372) | cycles | Milano-San Remo | Milano-San Remo (réel) |
| 88 (1231,2359) | hôtel | Maison du Pré | Hôtel Maison du Pré (réel) |
| 69 (1215,2376) | intérim, chaîne | Proman | Promain (repris) |
| 71 (1219,2386) | intérim | Morgan Services | Intérim (métier) |
| 90 (1241,2379) | restaurant | Vidji | Vidji (réel) |
| 90 (1246,2383) | téléphonie | Mobile Store | Mobile Store (réel) |
| 92 (1248,2386) | téléphonie | TS Telecom | TS Telecom (réel) |
| 73 (1236,2403) | épicerie bio, chaîne | Naturalia | Naturalio (repris) |
| 92 (1253,2392) | beauté | Priya Indienne Esthétique | Priya Indienne Esthétique (réel) |
| 92 (1259,2399) | restaurant | Wiloo | Wiloo (réel) |
| 94 (1274,2407) | supérette | Shalu City Market | Shalu City Market (réel) |
| 75 (1250,2428) | logistique (bureau) | ManPro | (plaque discrète) (métier) |
| 94 (1275,2415) | coiffeur | Miss Fairouz | Miss Fairouz (réel) |
| 94 (1279,2422) | intérim | SPI Travail Temporaire | Intérim (métier) |
| 77 (1265,2439) | intérim | Vox Spi Intérim | Intérim (métier) |
| 96 (1287,2430) | intérim | Technic MCM Intérim | Intérim Technique (métier) |
| 77 (1271,2447) | restaurant | Goût Prospère | Goût Prospère (réel) |
| 79 (1278,2454) | hôtel | Hôtel de Maubeuge | Hôtel de Maubeuge (réel) |
| 100 (1302,2448) | intérim | Mapil Intérim | Intérim (métier) |
| 81 (1285,2461) | massage | Nadis Spa | Nadis Spa (réel) |
| 100 (1307,2455) | pressing | Koala Pressing | Koala Dressing ✓ |
| 81 (1291,2469) | local sans nom au relevé | — | (devanture sans enseigne) (métier) |
| 102 (1312,2462) | coiffeur | Makéda | Makéda (réel) |
| 83 (1296,2477) | immobilier | Rew Immobilier | Rew Immobilier (réel) |
| 83 (1299,2481) | local sans nom au relevé | — | (devanture sans enseigne) (métier) |
| 102 (1317,2468) | pharmacie | (pharmacie) | Pharmacie (métier) |
| 83 (1304,2486) | boulangerie | Ô Grain | Ô Grain (réel) |
| 102 (1326,2473) | café-tabac | Le Balto | Le Balto (réel) |

## La Fayette et Le Peletier (T715, 27 déc. 2026)
Futurs `fayette` (jusqu'à s 311) et `peletier`. Qui est là : OpenStreetMap du 27 déc. (dates de passage surtout vides ou 2025-2026), non recoupé sur le web ; devantures vues sur Panoramax (juillet 2024 et 2025) côté La Fayette seulement. G = nord-ouest, D = sud-est ; s depuis la porte d'`opera`. Noms repris : H&N, Monopris, Galeries Lafayotte. Banques, pharmacies, bâtiments publics : nom de métier.

État des noms (B1011) : ✓ cherché sur le web (27 déc. ; 28 déc. pour T722), aucun commerce de ce nom et de ce métier relevé ; (métier) nom de métier, rien à chercher ; (repris) nom déjà en jeu ; (réel) petit indépendant gardé tel quel ; plus aucun nom inventé sans marque (B962, clos le 29 déc.). Le registre des marques (INPI) n'est pas accessible aux robots : tout reste à y vérifier à la main.

| s ; côté (x, y) | N° | Métier | Réel | Jeu |
|---|---|---|---|---|
| 0-55 G | | grand magasin | Galeries Lafayette | Galeries Lafayotte (repris) |
| 49 G (434,1174) | 1-3 La Fayette | vêtements | H&M | H&N (repris) |
| 58 D (461,1159) | | local vide | (ex Minelli) | rideau baissé (métier) |
| 83 D (477,1178) | 4 La Fayette | café | Paul Et Julienne | Paul Et Julienne (réel) |
| 92 D (483,1185) | | boulangerie | Ernest & Valentin | Ernest & Valentine (repris) |
| 99-107 D (490,1192) | | maroquinerie ; bar | Maroquinerie Lafayette ; Le Royal | Maroquinerie Lafayette (réel) ; Le Royal (réel) |
| 114 D (499,1201) | | pharmacie | Pharmacie Harrane | Pharmacie (métier) |
| 122 D (503,1208) | | restauration rapide | Pomme de Pain | Paume de Pain (repris) |
| 130 D (509,1214) | 10 La Fayette | café, chaîne | Comptoirs Richard | Comptoirs Richarde (repris) |
| 136 G (494,1235) | 5 La Fayette | restaurant | Tivoli | Tivoli (réel) |
| 136-143 D (513,1218) | | restaurants | Gandhi Jis ; Midi 12 | Gandhi Jis (réel) ; Midi 12 (réel) |
| 142 G (494,1243) | | hôtel | Excelsior | Hôtel Excelsior (réel) |
| 150 G (504,1245) | | jeux | Le Damier de l'Opéra | Le Damier de l'Opéra (réel) |
| 156 D (526,1232) | | téléphones | Vivre Mobile | Vivre Immobile ✓ |
| 157-164 (509,1250 ; 532,1238) | | café ; restaurant | The Family ; À Côté | The Family (réel) ; À Côté (réel) |
| 172 D (538,1244) | | vêtements | Bruno Saint-Hilaire | Bruno Saint-Hilare (repris) |
| 181 D (543,1251) | | déstockage | Dégrif des stocks | Dégrif des Socks ✓ |
| 181 G (525,1268) | | supérette | Monop' | Monopo' (repris) |
| 205, 224 G (542,1285) | | pharmacies | Lafayette ; Haggiac | Pharmacie (métier) |
| 209-212 G (544,1289) | 11 La Fayette | restauration rapide | Malatang Chenpanpan ; Krêp | Malatang Chenpanpan (réel) ; Krêp (réel) |
| 243 D (588,1294) | | hôtel (auvents rouges) | Hôtel Banke | Hôtel Banko (repris) |
| 250 G (569,1321) | 13 La Fayette | primeur | Mon-marché.fr | Ton-marché.fr (repris) |
| 271 G (586,1334) | 15 La Fayette | intérim | Appel Médical ; Randstad | Rappel Médical (repris) ; Randstade (repris) |
| 294 G (596,1355) | | restaurant | Il Palazzo | Il Palazzo (réel) |
| 313 D (632,1349) | 22 La Fayette | assurance | Allianz | Alliant (repris) |
| 320 D (637,1354) | 22 La Fayette | timbres | Yvert et Tellier | Yvert et Sellier (repris) |
| 333 D (646,1363) | 24 La Fayette | café (devanture vert sombre) | Good News | Good Nems (repris) |
| 338 G (627,1388) | | mutuelle | Carac | Mutuelle (métier) |
| 343 D (653,1370) | | coiffeur | Claude Pascal | Claude Pascal (réel) |
| 377-389 D (680,1391) | | banque ; restauration | Crédit Mutuel ; Cojean | Banque (métier) ; Cojeanne (repris) |
| 438 G (699,1457) | | restaurant (bandeau blanc) | Wowcrab | Wowcrab (réel) |
| 446 G (704,1463) | | salle des ventes | Leducq | Leducq (réel) |
| 464-482 G (720,1480) | 37-39 La Fayette | restaurant ; vide | Mûre ; (ex Long & Tee) | Mûres (repris) ; vide (métier) |
| 510 D (771,1495) | | tailleur | Atelier NA | Atelier NB ✓ |
| 536-545 D (770,1535) | 43 La Fayette | restauration | Med'eat ; Pizza di Loretta ; Dayz | Med'eat (réel) ; Pizza di Loretto (repris) ; Dayz (réel) |
| 537-548 G (740,1535) | | restauration, cordonnier | Label Ferme ; Gontran ; Kisoro Sushi ; Cordonnier | La Belle Ferme (repris) ; Goûtran ✓ ; Kisoro Sushi (réel) ; Cordonnier (métier) |
| 553 D (761,1544) | | beauté | Color Forever | Color Fever ✓ |
| 567 D (770,1562) | | restauration | mongoo | Mangoo (repris) |
| 581 D (757,1573) | 38 Le Peletier | supérette | PrimaPrix | Primapris (repris) |
| 586 G (733,1573) | | administration | DRAC Île-de-France | plaque lisse (métier) |
| 621 D (748,1611) | | reprographie | Copy-Top | Copy-Stop (repris) |
| 622 G (730,1610) | | restauration | Goutu | Goutu (réel) |
| 625 G (729,1613) | | opticien | Krys | Kriss (repris) |
| 628 D (748,1619) | | librairie de BD | Bulles en tête | Billes en tête ✓ |
| 635-637 G (720,1622) | | bar, restauration, serrurier | Le Monaco ; district cooking ; artisan | Le Monaco (réel) ; district cooking (réel) ; Serrurier (métier) |

## amsterdam (T616, T618, T622, 27 déc.) : relevé ; 58 commerces dessinés (T622)

Ordre et position d'après OSM ; « vue MM/AA » : lu sur une photo (T618, vues de `details-amsterdam.md`), « OSM seul » : non vu. y en mètres depuis la porte côté gare. Noms : règle de T722 (table unique) ; homonymes non cherchés, registre non consulté. Même nom qu'ailleurs pour les chaînes déjà nommées.

**Côté pair (nord-est)**

| y | Réel | Jeu | Source |
|---|---|---|---|
| 0 | Grand hôtel de Normandie | Grand hôtel de Normandie (réel) | OSM seul |
| -9 | La Ville d'Argentan (brasserie) | La Ville d'Argentan (réel) | photo 10/26 de `details-havre.md` ; passée de `havre` à ce lieu (T668b), le mur étant à lui |
| 14 | La Poste | La Posta | OSM seul ; jaune paille et bleu ardoise, aucun logo (T668b) ; registre INPI à vérifier à la main |
| 26 | Okaïdi | Okapi | vue 07/26 |
| 37 | King Jouet | King Jouer | vue 07/26 |
| 42 | Deskeo | Deskéa (bureaux) | OSM seul |
| 54 | La Caravelle | La Caravelle (réel) | vue 07/26 (tabac, store rouge) |
| 75 | Grand Hôtel du Havre | Grand Hôtel du Havre (réel) | vue 09/23, 07/26 (pierre, lettres dorées) |
| 81 | Pita Kebab | Pita Kebab (réel) | OSM seul |
| 89 | Hôtel du Calvados | Hôtel du Calvados (réel) | OSM seul |
| 97 | Hôtel de Dieppe | Hôtel de Dieppe (réel) | OSM seul |
| 100 | Mélodie | Mélodie (réel) | vue 07/26 (brasserie, lettres rouges) |
| 107 | Hôtel Phileas | Hôtel Phileas (réel) | OSM seul |
| 114 | Austin's Saint-Lazare | Austen's Saint-Lazare | OSM seul |
| 120 | L'Atlantique | L'Atlantique (réel) | vue 07/26 (brasserie noire) |
| 124 | Éphèse ; ERA | Éphèse (réel) ; ÈRE | OSM seul |
| 183 | Pret A Manger (place, en retrait) | Prêt à Ranger | OSM seul |
| 196 | Kiosque à journaux | Journaux | OSM seul |
| 205 | Hôtel de Genève (en retrait) | Hôtel de Genève (réel) | OSM seul |
| 214 | Les Hirondelles (en retrait) | Les Hirondelles (réel) | vue 07/25 (angle y 214, store rouge et blanc) |
| 232 | Maison Dujardin | Maison Dujardin (réel) | OSM seul |
| 234 | GrandOptical ; Hainque-Perrin | GrandOptimal ; Hainque-Perrin (réel) | GrandOptical vue 07/25 ; l'autre OSM |
| 243 | Hôtel Opéra Deauville | Hôtel Opéra Deauville (réel) | vue 07/26 (store bleu) |
| 250 | Ultra | Ultra (réel) | OSM seul |
| 262 | Maxi destockage | Maxi destockage (réel) | OSM seul |
| 302 | Krys | Kriss | vue 07/26 (bleu, angle de Milan) |
| 323 | La Belle Quille | La Belle Quille (réel) | OSM seul |
| 326 | Pixou | Pixou (réel) | OSM seul |
| 330 | Melina M Styliste | Melina M Styliste (réel) | OSM seul |
| 333 | Mikä | Mikä (réel) | OSM seul |
| 343 | Tim Pouce (deux vitrines) | Tim Pouce (réel) | vue 07/26 (pierre, lettres dorées) |
| 378 | Land&Monkeys | Land&Donkeys | vue 07/26 (devanture bleu clair, nom non lu) |
| 392 | Saga des marques | Saga des marquis | OSM seul |
| 396 | Stock Griffes | Stock Gaffes | OSM seul |
| 405 | R & S | R & S (réel) | OSM seul |
| 407 | La Dinette de Louis (angle de Liège) | La Dinette de Louis (réel) | OSM seul |

**Côté impair (la gare, puis sud-ouest)**

| y | Réel | Jeu | Source |
|---|---|---|---|
| 16 | 13 Dunkin' | Dindin' | OSM ; rien sur la rue (gare) |
| 36 | Aux Merveilleux | Aux Merveilles | OSM ; rien sur la rue (gare) |
| 57 | Starbucks | Starbocks | OSM ; rien sur la rue (gare) |
| 122 | Avis et Budget | Avisé et Budgeté (location) | OSM seul |
| 168 | Mini Market | Mini Market (réel) | vue 07/26 |
| 179 | Club des Vapoteurs | Club des Vapeurs | OSM seul |
| 191 | 21 Pacha Kebab | Pacha Kebab (réel) | vue 07/25 (rouge) |
| 195 | Pharmacie d'Amsterdam | Pharmacie | vue 07/25, 07/26 |
| 235 | Midoré | Mi-Dorée | OSM seul |
| 247 | Bro's | Bro's (réel) | OSM seul |
| 251 | Bai Wei | Bai Wei (réel) | OSM seul |
| 257 | Europe Audition | Audition Continentale | OSM seul |
| 273 | Europe Vision | Europe Vision (réel) | OSM seul |
| 279 | Hôtel Exe Paris Centre | Hôtel Axe | vue 07/26 |
| 294 | 31 Pharmacie de l'Europe | Pharmacie | OSM seul |
| 311 | Sergio Bossi | Sergio Bossa ✓ | vue 07/26 (rouge) |
| 318 | Optical Service | Optical Service (réel) | OSM seul |
| 323 | Yapoké | Yapokou | OSM seul |
| 328 | Urbano Café | Urbano Café (réel) | OSM seul |
| 334 | Frichti | Frichto | OSM seul |
| 341 | La Bonbonnerie | La Bonbonnerie (réel) | OSM seul |
| 347 | 39 La Gavotte | La Gavotte (réel) | vue 07/26 (crêperie) |
| 355 | Saga Des Marques | Saga des marquis | OSM seul |
| 362 | Promotion 7 | Promotion 7 (réel) | OSM seul |
| 370 | Poké'up | Poké'up (réel) | OSM seul |
| 379 | Entier | Entier (réel) | vue 07/26 (vert sombre) |
| 384 | Mister Garden | Mister Jardin ✓ | vue 07/26 (store bleu) |
| 389 | Howard's | Howard's (réel) | OSM seul |
| 392 | Millions Bijoux | Millions Bijoux (réel) | OSM seul |
| 395 | cordonnier (sans nom) | Cordonnerie | OSM seul |
| 399 | Tabac Le Liège ; Demain Peut être (angle) | Tabac Le Liège (réel) ; Demain Peut être (réel) | OSM seul |
| 411 | Le Kiosque de Paris | Journaux | OSM seul |

**Vus, absents du relevé** : y -5 pair, restauration rapide Burger King (09/23) → « Burger Kinq » ; vers y 270 pair, matériel médical (nom lu en partie) → « Santé Confort » ; angle de Liège, banque (logo vert, 04/26) → « Banque » ; La Grande Récré (09/23) a laissé la place à King Jouet (« King Jouer »).

**Sans boutique** : aucune devanture vue sur le flanc de la gare (y 30–130) : les trois enseignes OSM y 16, 36, 57 sont sans doute à l'intérieur, à ne pas dessiner.

**Dessiné (T622, `amsterdam.md`)** : 58 devantures de la fiche, 30 côté pair et 28 côté impair, dans l'ordre du tableau, réparties dans la maison qui les porte (les largeurs ne sont pas mesurées). **Pas dessinés** : les commerces des deux immeubles modernes (pair y 24–44, impair y 122 : leurs lignes de `BOUTIQUES` existent, le genre `v` ne les perce pas), l'agence et les copies (place prise), ceux de la place de Budapest en retrait, les kiosques, la banque de l'angle de Liège, les trois enseignes de l'intérieur de la gare.

**T660** : posées en plus quatre devantures (pair y 25–41, impair y 123,5–131,5) sous les immeubles modernes, et Prêt à Ranger sous l'immeuble courbe de la place de Budapest : 62 devantures. Restent non dessinés : Burelio, Copies Perrault, l'hôtel et le café de l'îlot au nord de la place, les kiosques, la banque de l'angle de Liège.

## Rue d'Amsterdam haute et place de Clichy (T617)

OSM, relevé du 27 décembre 2026. **Façades et enseignes non relevées une à une** (brasserie et banques aperçues sur Panoramax). T621 : dessinés autour de la place et dans la rue à partir de 185 m (`commun/clichy.py`, `ENSEIGNES`) ; sous 185 m, rien encore (budget). Noms : tableau ci-dessous, règle de T722 ; ni web ni INPI. Mètres depuis la rue de Liège.

### Droite en montant, depuis la rue de Liège

| Où | Métier | Réel | Jeu |
|---|---|---|---|
| 10 | banque | Crédit Agricole | Banque |
| 18 | vêtements | Passé Simple | Passé Simple (réel) |
| 24 | restaurant | Au 62 | Au 62 (réel) |
| 24 | restauration rapide | Enfin ! | Enfin ! (réel) |
| 32 | épicerie | Carrefour Express | Carrouf Express |
| 37 | vêtements | 1Pas2plus | 1Pas2plus (réel) |
| 47 | café de travail | Hubsy | Hubsi |
| 55 | vêtements | Crystal'S | Crystal'S (réel) |
| 60 | vêtements | Sonia L | Sonia L (réel) |
| 65 | vêtements | Jay Collection | Jay Collection (réel) |
| 71 | vêtements | SV Collection | SV Collection (réel) |
| 76 | restaurant | Chonbou | Chonbou (réel) |
| 106 | restaurant | Loyal | Loyal (réel) |
| 119 | maquettes | Au Pullman | Au Pulman |
| 128 | salon de thé | Xing Fu Tang | Xing Fou Tang |
| 132 | soins | Mïsa Thaï | Mïsa Thaï (réel) |
| 140 | restauration rapide | O bun's | O bun's (réel) |
| 146 | livres | Le Passé Composé | Le Passé Composé (réel) |
| 173 | café | Le Parme | Le Parme (réel) |
| 189 | boulangerie | Gabin dans le Pétrin | Gabin dans le Pétrin (réel) |
| 196 | informatique | OrdiPhone Services | OrdiPhone Services (réel) |
| 203 | ongles | Bar À Ongles | Bar À Ongles (réel) |
| 227 | intérim | Saint-Lazare Intérim | Saint-Lazare Intérim (réel) |
| 231 | garde d'enfants | Kangourou kids | Kangourous Kids |
| 244 | épicerie | NOUS anti-gaspi | VOUS anti-gaspi |
| 293 | bar | Infinity Club | Infinity Club (réel) |
| 302 | papeterie | Bureau Vallée | Bureau Valise |
| 330 | café | Mia café | Mia café (réel) |
| 338 | restauration rapide | Pleiku | Pleiku (réel) |
| 359 | restaurant | Yakiochi | Yakiochi (réel) |

### Gauche en montant

| Où | Métier | Réel | Jeu |
|---|---|---|---|
| 13 | bar | Brasserie Jaja | Brasserie Jaja (réel) |
| 16 | téléphones | PRC | PRC (réel) |
| 28 | restaurant | Cava | Cava (réel) |
| 33 | restaurant | Mitsumi | Mitsumi (réel) |
| 38 | restaurant | Mi Jia | Mi Jia (réel) |
| 46 | opticien | Optic 2000 | Optic 3000 |
| 60 | hôtel | New Hotel Saint-Lazare | Now Hotel Saint-Lazare |
| 117 | syndic | La boutique de copropriétés | La boutique de copropriétés (réel) |
| 164 | restaurant | Mi Tierra | Mi Tierra (réel) |
| 170 | restauration rapide | ByCaliceAlto | ByCaliceAlto (réel) |
| 173 | coiffeur | Sylvie | Sylvie (réel) |
| 259 | café | Lets | Lets (réel) |
| 296 | herboristerie | Herboristerie de la Place Clichy | Herboristerie de la Place Clichy (réel) |
| 332 | menuiserie | Lapeyre | Lapère |
| 340 | courtier | Meilleurtaux | Meilleursaut |
| 352 | conseil | Aremis | Cabinet Orme |
| 374 | banque | CIC | Banque |
| 389 | boîte de nuit | La Fête | La Fête (réel) |

### Autour de la place, du nord-est par le nord, puis l'ouest, le sud et l'est

| Où | Métier | Réel | Jeu |
|---|---|---|---|
| NE | kiosque | Kiosque de Paris | Kiosque |
| NE | journaux | (sans nom) | Journaux |
| N | brasserie | Brasserie Wepler | Brasserie Kepler |
| N | banque | LCL | Banque |
| N | journaux | (sans nom) | Journaux |
| NO | restauration rapide | Quick | Quik |
| NO | bar | Break Time | Break Time (réel) |
| NO | livres | Librairie de Paris | Librairie de Paris (réel) |
| NO | studios de sport | Episod | Épisode |
| O | café | Le Cyrano | Le Cyrano (réel) |
| O | café | Le Petit Poucet | Le Petit Poucet (réel) |
| O | restaurant | Little Italy | Little Italy (réel) |
| S | banque | BNP Paribas | Banque |
| SE | jeux | Club Montmartre | Club Montmartre (réel) |
| E | restauration rapide | Pitaya | Pitayam |
| E | restauration rapide | Dunkin' | Dindin' |
| E | tabac | La Havane | La Havane (réel) |
| E | pharmacie | Pharmacie Européenne | Pharmacie |

## Colonnade (`colonnade`, T823, 29 déc.)

OSM du 29 décembre 2026, départagé par `qui_est_la.py` ; façades non relevées une à une, noms à l'ardoise non essayés en jeu. Clefs : `docs/details-colonnade.md`, étape 5. Hors champ : rue de Rivoli (85 à 91) et quai du Louvre (14 à 30), pour les lieux qui les longent.

| Où | Métier | Réel | Jeu |
|---|---|---|---|
| 6 rue de l'Amiral de Coligny | restaurant | Le Fumoir | Le Fumoir (réel) |
| 6 rue de l'Amiral de Coligny | courtier | Cafpi | Cafpy |
| 6 rue de l'Amiral de Coligny | tourisme | Paris Tourisme | Paris Tourisme (réel) |
| ancienne mairie, place du Louvre | café | Café QJ | Café QJ (réel) |
| 1 rue Perrault | restaurant | Le Louvre ripaille | Le Louvre ripaille (réel) |
| 3 rue Perrault | bijouterie | Ocarat | Ocaras |
| angle du quai, sud | café | Café des Arts | Café des Arts (réel) |

## pontneuf (T824) : relevé des commerces, quatre vraies devantures (`pontneuf.md`)

OpenStreetMap par OpenCities, 29 décembre 2026 ; sondage `qui_est_la.py` (15 et 19 place Dauphine, 13 place du Pont-Neuf, 26 et 30 quai du Louvre : OSM confirmé, le 13 n'est connu que par la Ville). **Façades et enseignes non lues une à une ; les autres numéros ne sont pas recoupés.** Noms du jeu essayés aux sons, sans recherche de doublon. Les commerces de la rive gauche (hors de portée) sont laissés de côté.

| Où (x, y) | Métier | Réel | Jeu |
|---|---|---|---|
| (1569, -29) | café | Café des Arts | Café des Arts (réel) |
| (1588, -27) | souvenirs | Cadeaux - Souvenirs | Souvenirs (métier) |
| (1591, -23) | tabac | Tabac | Tabac (métier) |
| (1595, -27) | soins de beauté | Pont neuf beauté | Pont neuf beauté (réel) |
| (1602, -21) | souvenirs | Souvenirs de Paris | Souvenirs de Paris (réel) |
| (1611, -24) | restauration rapide | Resto Louvre | Resto Louvre (réel) |
| (1617, -20) | restauration rapide | La Pyramide | La Pyramide (réel) |
| (1623, -21) | sacs | Oskar | Oskar (réel) |
| (1629, -18) | cadeaux | Foroh | Foroh (réel) |
| (1650, -16) | restaurant | Crêperie Parisienne | Crêperie Parisienne (réel) |
| (1699, -41) | restaurant | Bonne Table sur Seine | Bonne Table sur Seine (réel) |
| (1760, -214) | bijoux | Jeanne Danjou & Rousselet | Jeanne Danjou & Rousselet (réel) |
| (1763, -187) | antiquités | Raphaël Bedos | Raphaël Bedos (réel) |
| (1763, -195) | bar | Taverne Henry IV | Taverne Henry IV (réel) |
| (1767, -217) | bar | Fluctuat | Fluctuat (réel) |
| (1772, -221) | restaurant | Ha Noi 1988 | Ha Noi 1988 (réel) |
| (1774, -191) | papeterie | Papeteries Gaubert | Papeteries Gaubert (réel) |
| (1779, -184) | chaussures | Paire & fils | Paire & fils (réel) |
| (1781, -196) | restaurant | Ma Salle à Manger | Ma Salle à Manger (réel) |
| (1785, -212) | pâtisserie | Philippe Conticini | Pâtisserie (métier) |
| (1798, -226) | art | Galerie des Orfèvres | Galerie des Orfèvres (réel) |
| (1804, -191) | restaurant | La Rose de France | La Rose de France (réel) |
| (1814, -228) | restaurant | Le Caveau du Palais | Le Caveau du Palais (réel) |
| (1816, -189) | restaurant | Le Dauphin | Le Dauphin (réel) |
| (1817, -173) | art | Design Festa Gallery | Design Festa Gallery (réel) |
| (1828, -235) | restaurant | Le Bar Du Caveau | Le Bar Du Caveau (réel) |
| (1829, -186) | vin | Napa | Napa (réel) |
| (1832, -170) | café | Fu de Cha | Fu de Cha (réel) |
| (1840, -249) | restaurant | Restaurant Paul | Restaurant Paul (réel) |

## Orfèvres (T825, 29 déc. 2026) : relevé, rien de dessiné

OSM, Sirene et terrasses de la Ville (`qui_est_la.py`), 29 décembre 2026 ; façades et enseignes non relevées une à une. Coordonnées du jeu.

| Où | Métier | Réel | Jeu |
|---|---|---|---|
| 3 boulevard du Palais (2145,-237), angle | café | Les Deux Palais | Les Deux Palais (réel) |
| 3 boulevard du Palais (2143,-246) | tailleur | Maison Bosc | Maison Bosc (réel) |
| 5 boulevard du Palais (2142,-258) | restaurant | L'Annexe | L'Annexe (réel) |
| 5 boulevard du Palais | souvenirs | (sans nom) | Souvenirs |
| angle quai du Marché-Neuf (2130,-328) | restauration rapide | Stratto | Stratto (réel) |
| angle quai du Marché-Neuf (2130,-339) | restaurant | Le Soleil d'or | Le Soleil d'or (réel) |
| 6 quai du Marché-Neuf (2155,-344) | souvenirs | Souvenir factory . Paris | Souvenir's Factory . Paris (réel, à confirmer) |
| quai du Marché-Neuf (2171,-343) | souvenirs | Signé France | Signé France (réel) |

Non retenus : la buvette du Palais (dans la cour), le bureau de tabac du 5 (fermé, Sirene 2026), l'accueil de jour du 1 (social, sans enseigne), les commerces de la rive gauche et de la place Dauphine (hors du lieu).

## notredame (T826, 29 déc.) : quatre vraies devantures (✓), douze ordinaires
OpenStreetMap par OpenCities (dates du 13 mai 2025 au 6 novembre 2026, plusieurs sans date), places recoupées par photo rue d'Arcole seulement. Teintes des stores vues sur photo : les huit de la rue d'Arcole, La Rosace, Au Jongleur ; les six autres supposées ; enseignes non relevées. Clefs : `docs/details-notredame.md`. Aucune marque reconnue : noms réels de petits indépendants (supposés tels). « L'anal Souvenirs » est à lire sur photo (faute de saisie probable) : nom inventé d'ici là.

| Où | Métier | Nom réel | Nom du jeu |
|---|---|---|---|
| rue d'Arcole (2443 ; -282), n° 23 | café | Aux Tours de Notre-Dame | Aux Tours de Notre-Dame (réel) ✓ |
| rue d'Arcole (2442 ; -274), n° 23 | souvenirs | Galerie Notre Dame | Galerie Notre Dame (réel) ✓ |
| rue d'Arcole (2441 ; -268) | souvenirs | L'anal Souvenirs | Souvenirs de la Cité |
| rue d'Arcole (2441 ; -257) | souvenirs | Manal Souvenirs | Souvenirs de la Cité |
| rue d'Arcole (2441 ; -252) | souvenirs | Notre-Dame Cadeaux | Notre-Dame Cadeaux (réel) |
| rue d'Arcole (2440 ; -242) | souvenirs | Cadeaux Souvenirs | Cadeaux Souvenirs (réel) |
| rue d'Arcole (2441 ; -237) | souvenirs | Paris Label | Paris Label (réel) |
| rue d'Arcole (2441 ; -232) | souvenirs | Paris Touch | Paris Touch (réel) |
| rue du Cloître (2460 ; -284) | café | L'ombre de Notre-Dame | L'ombre de Notre-Dame (réel) |
| rue du Cloître (2466 ; -284) | souvenirs | Aux chimères de Notre-Dame | Aux chimères de Notre-Dame (réel) |
| rue du Cloître (2480 ; -284) | restaurant | Crêperie du Cloître | Crêperie du Cloître (réel) |
| rue du Cloître (2522 ; -283), n° 8 | restaurant | La Rosace | La Rosace (réel) ✓ |
| rue du Cloître (2533 ; -283), n° 8 | souvenirs | Au Jongleur de Notre Dame | Au Jongleur de Notre Dame (réel) ✓ |
| rue du Cloître (2599 ; -283) | souvenirs | AMR Souvenirs | AMR Souvenirs (réel) |
| rue du Cloître (2623 ; -283) | souvenirs | Paris Forever | Paris Forever (réel) |
| rue du Cloître (2632 ; -283) | pâtisserie | Flan de Notre-Dame | Flan de Notre-Dame (réel) |

## Esplanade des Invalides (`esplanade`, T784, 29 déc.) : trois devantures ordinaires (T785), sans nom

OpenStreetMap (ODbL), aspects vus sur Panoramax ; rue de Constantine sans commerce relevé. Divellec (18 rue Fabert, photo de 2021) est noté fermé ou vacant : ne pas le dessiner.

| Nom réel | Nom du jeu | Où (u ; v) | Source |
|---|---|---|---|
| Le Nusa | Le Nusa (réel) | 370 ; −137, 36 rue Fabert, clef `nusa` | OSM 2026-09, confirmé par `qui_est_la.py` ; dessiné |
| Sandwicherie | Sandwicherie (métier) | 424 ; −137, 40 bis rue Fabert, clef `sandwicherie` | OSM 2026-08, confirmé par `qui_est_la.py` ; dessinée |
| La calèche dorée | La calèche dorée (réel) | 214 ; 84, kiosque | OSM 2026-11 ; dessiné (`esplanade_decor.py`) |
| Le Transit | Le Transit (réel) | 123 ; 100, aérogare | OSM sans date |
| Bonne journée | Bonne journée (réel) | 10 ; 44, gare | OSM sans date |
| Relay | Relai | 32 ; 58 et 158 ; 49, gare | OSM sans date |
| Guichet Transilien | Guichet (métier) | 43 à 49 ; 51 à 73, gare | OSM sans date |

À confirmer avant de dessiner : les quatre noms sans date (peut-être en sous-sol, dans la gare). Speedy (368 ; 98, OSM) : garage sans devanture attendue, non dessiné.

## montmartre (T801, recoupé T866, 29 déc. 2026)

Lieu `montmartre` (fin du boulevard des Italiens « It. », carrefour Drouot, début du boulevard Montmartre « Mont. ») : rien de dessiné. Recoupé par les fonctions de `qui_est_la.py` et les photos Panoramax du 29 oct. 2026 : devantures, teintes, terrasses, ordre de dessin et doutes dans `montmartre-commerces.md`. Les passages Jouffroy et des Panoramas (intérieurs) ne sont pas listés.

| n° | position | métier | nom réel | nom du jeu | preuve |
|---|---|---|---|---|---|
| 13 It. | y 0, sud | banque | Crédit Coopératif | Banque (métier) | photo 2026-10-29 |
| 11 It. | y 30, sud | caviste | Nicolas | Vinicolas | photo 2026-10-29 |
| 11 It. | y 33, sud | café, restaurant | Café Le Marivaux | Café Le Marivaux (réel) | photo 2026-10-29 |
| 11 It. | y 47, sud | boulangerie | Merci Jérôme ! | Merci Jérôme ! (réel) | photo 2026-10-29 |
| 9 It. | y 65, sud | banque | Société Générale | Banque (métier) | photo 2026-10-29 |
| 9 It. | y 95, sud | restaurant | Villa Maasai | Villa Maasai (réel) | photo 2026-10-29 |
| 3 It. | y 146, sud | salle de jeux | La Tête dans les Nuages | La Tête dans les Rouages | photo 2026-10-29 |
| 1 It. | y 172, sud | bar, café | Le Cardinal | Le Cardinal (réel) | photo 2026-10-29 |
| 2 bd Haussmann | y 197, nord | bazar | HEMA | Théma | photo 2026-10-29 |
| 23 Mont. | y 208, sud | vêtements | De Fursac | De Fursak | photo 2026-10-29 |
| 20 Mont. | y 208, nord | restauration rapide | McDonald's | McDonard's | OSM 2026-08, non lu |
| 20 Mont. | y 217, nord | restauration rapide | Chipotle | Chipotla | photo 2026-10-29 |
| 23 Mont. | y 220, sud | restaurant | Le Phénix | Le Phénix (réel) | photo 2026-10-29 |
| 20 Mont. | y 227, nord | restauration rapide | KFC | KFD | photo 2026-10-29 |
| 21 Mont. | y 233, sud | banque | Crédit Agricole | Banque (métier) | photo 2026-10-29 |
| 18 Mont. | y 234, nord | restauration rapide | Novettino Grands Boulevards | Novettino Grands Boulevards (réel) | photo 2026-10-29 |
| 19-21 Mont. | y 240, sud | restauration rapide | Taqueria Nomás | Taqueria Nomás (réel) | photo 2026-10-29 |
| 18 Mont. | y 241, nord | café | Starbucks | Starbocks | photo 2026-10-29 |
| 19 Mont. | y 249, sud | café, beignets | Dunkin' | Dindin' | photo 2026-10-29 |
| 18 Mont. | y 252, nord | restaurant | Indiana Café | Indiano Café | OSM 2025-11, non lu |
| 17 Mont. | y 258, sud | restaurant | Au P’tit Paname | Au P’tit Paname (réel) | photo 2026-10-29 |
| 17 Mont. | y 264, sud | tabac | La Tabatière | La Tabatière (réel) | OSM 2026-05 |
| 17 Mont. | y 268, sud | restaurant | Ohayō | Ohayō (réel) | OSM 2026-08 |
| 15 Mont. | y 283, sud | restauration rapide | Subway | Subwai | photo 2026-10-29 |
| 15 Mont. | y 288, sud | restaurant | Mian Fan | Mian Fan (réel) | photo 2026-10-29 |
| 16 Mont. | y 288, nord | livres | L'Escarboucle | L'Escarboucle (réel) | OSM 2026-06 |
| 15 Mont. | y 294, sud | banque | BRED | Banque (métier) | photo 2026-10-29 |
| 15 Mont. | y 304, sud | rachat d’or | Companie Générale de l’Or | Rachat d’or (métier) | OSM 2026-08 |
| 10-12 Mont. | y 327, nord | café | Le Café Zéphyr | Le Café Zéphyr (réel) | photo 2026-10-29 |
| 13 Mont. | y 328, sud | boulangerie, café | Bo & Mie | BO&MIA | photo 2026-10-29 |
| 11 Mont. | y 339, sud | salon de thé | Bobo Paris Bubble Tea | Bobo Paris Bubble Tea (réel) | OSM 2026-08 |
| 10 Mont. | y 341, nord | vêtements | Kilo Shop | Kilo Chop | OSM 2026-10 |
| 9 Mont. | y 344, sud | restaurant | Victoria Station | Victoria Nation | photo 2026-10-29 |
| 10 Mont. | y 350, nord | musée | Musée Grévin | Musée Grévan | photo 2026-10-29 |
| 9 Mont. | y 351, sud | restauration rapide | Mezzencore | Mezzencore (réel) | photo 2026-10-29 |
| 5 Mont. | y 374, sud | maison | Maisons du Monde | Maisons du Ronde | photo 2026-10-29 |
| 6-8 Mont. | y 375, nord | bar | Café Oz | Café Ox | photo 2026-10-29 |

## Boulevard Poissonnière (`poissonniere`, T802, 29 déc.)

Source : OpenCities/OSM (© les contributeurs d'OpenStreetMap, ODbL), date du dernier passage. Commerces à façade sur le boulevard seulement (48), rues latérales exclues ; **aucun recoupé** par `qui_est_la.py`, devantures à voir avant de dessiner. N° « ? » : adresse non donnée. N : côté 9e ; S : côté 2e.

| N° | Position, côté | Activité, date | Réel | Jeu |
|---|---|---|---|---|
| Boulevard | (1104, 1313) N | pub, 2026-02-04 | Café Oz | Café Ox |
| ? | (1113, 1274) S | meubles, 2026-05-05 | Maisons du Monde | Maisons du Ronde |
| ? | (1120, 1314) N | boulangerie, 2026-02-04 | Brioche dorée | Brioche Adorée |
| ? | (1142, 1320) N | boulangerie, 2026-02-04 | Land&Monkeys | Land&Donkeys |
| 1 | (1152, 1283) S | pub, sans date | O'Sullivans café bar | O'Sullimans café bar |
| ? | (1163, 1325) N | café, 2026-08-27 | Le Brébant | Le Brébant (réel) |
| ? | (1173, 1282) S | restauration rapide, sans date | Dice Poké Shapers | Dive Poké Shapers |
| ? | (1176, 1287) S | café, 2026-08-27 | La Porte Montmartre | La Porte Montmartre (réel) |
| ? | (1188, 1289) S | habillement, 2026-10-03 | Levi's | Elvi's |
| ? | (1207, 1293) S | jouets, 2026-08-27 | La Grande Récré | La Grande Récro |
| ? | (1203, 1334) N | restaurant, sans date | Gloria | Gloria (réel) |
| ? | (1209, 1336) N | bar, 2026-08-27 | Flora Caffe | Flora Caffe (réel) |
| ? | (1214, 1336) N | habillement, sans date | Boulevard D’Stocks | Boulevard D’Stocks (réel) |
| ? | (1226, 1296) S | librairie, 2026-06-05 | Ici Librairie | Ici Librairie (réel) |
| 25 | (1228, 1292) S | café, 2026-01-02 | Apapacho Café | Apapacho Café (réel) |
| ? | (1234, 1341) N | chaussures, sans date | Muses | Muses (réel) |
| ? | (1247, 1299) S | pub, 2026-08-27 | Corcoran's Grands Boulevard | Corcovan's Grands Boulevard |
| ? | (1240, 1342) N | cigarettes électroniques, sans date | Le Petit Fumeur | Le Petit Fumeur (réel) |
| 26 | (1254, 1346) N | fournitures de coiffure, sans date | La Boutique du Coiffeur | La Boutique du Coiffeur (réel) |
| 23 | (1269, 1307) S | restaurant, 2026-03-31 | Chez Suzette | Chez Suzette (réel) |
| ? | (1267, 1348) N | bar, 2026-03-04 | Sunset | Sunset (réel) |
| ? | (1276, 1308) S | maroquinerie, 2026-06-05 | Jonfa | Jonfa (réel) |
| ? | (1278, 1308) S | café, 2026-06-05 | The Coffee | The Coffey |
| 19 | (1283, 1308) S | supérette, 2026-08-27 | Franprix | Franpris |
| ? | (1278, 1348) N | cinéma, 2025-02-12 | Max Linder Panorama | Max Linder Panorama (réel) |
| 24 | (1283, 1348) N | théâtre, 2025-12-05 | Théâtre des Nouveautés | Théâtre des Nouveautés (réel) |
| ? | (1299, 1311) S | téléphonie, 2026-08-27 | SFR | SFE |
| ? | (1308, 1314) S | pub, 2026-08-27 | James Hetfeeld’s | James Hetfeeld’s (réel) |
| ? | (1322, 1314) S | habillement, 2026-08-27 | Donald | Donald (réel) |
| 20 | (1322, 1358) N | café, 2026-11-24 | Terrah | Terrah (réel) |
| ? | (1333, 1316) S | puériculture, 2026-08-27 | L'Armoire de Bébé | L'Armoire de Bébé (réel) |
| 20 | (1329, 1358) N | café, 2026-10-16 | GoodNews | Good Nems |
| ? | (1336, 1362) N | restauration rapide, 2026-03-06 | Cojean | Cojeanne |
| ? | (1348, 1324) S | réparation, 2026-06-05 | Tech Réparateur | Tech Réparateur (réel) |
| ? | (1359, 1367) N | sport, sans date | Tennis Point | Tennis Pont |
| ? | (1359, 1367) N | sport, sans date | Tennis Point | Tennis Pont |
| ? | (1384, 1328) S | vélos, 2026-06-05 | Voltaire | Voltaire (réel) |
| ? | (1392, 1328) S | cigarettes électroniques, 2026-06-05 | Vapor Light | Vapor Light (réel) |
| ? | (1398, 1330) S | tabac, 2026-06-05 | Au Sultan | Au Sultan (réel) |
| ? | (1404, 1330) S | restauration rapide, 2026-06-05 | Greekia | Greekia (réel) |
| ? | (1408, 1333) S | opticien, 2026-06-05 | DesignOptic | DesignOptic (réel) |
| ? | (1403, 1374) N | banque, 2025-08-01 | LCL | Banque (métier) |
| ? | (1421, 1336) S | bar, 2026-06-05 | Les Pipelettes du Boulevard | Les Pipelettes du Boulevard (réel) |
| 12 | (1421, 1378) N | café, 2025-08-01 | Le Matin | Le Matin (réel) |
| 12 | (1428, 1380) N | restaurant, 2026-11-24 | Little Panda | Little Panda (réel) |
| ? | (1434, 1382) N | restauration rapide, 2026-11-08 | Bollynan Grands Boulevards | Bollynan Grands Boulevards (réel) |
| ? | (1451, 1341) S | café, 2025-08-01 | Starbucks | Starbocks |
| ? | (1463, 1344) S | supérette, 2025-08-09 | Utile Paris Poissonnière | Utila Paris Poissonnière |

## Boulevard de Bonne-Nouvelle (`bonnenouvelle`, T803, 29 déc.)

Source : OpenCities/OSM (© les contributeurs d'OpenStreetMap, ODbL), date du dernier passage. Commerces à façade sur le boulevard, de la porte à la suivante (37), rues latérales exclues ; **aucun recoupé** par `qui_est_la.py`, devantures à voir avant de dessiner. N° « ? » : adresse non donnée. N : côté 9e et 10e ; S : côté 2e. Aucun n'est encore dessiné.

| N° | Position, côté | Activité, date | Réel | Jeu |
|---|---|---|---|---|
| 6 | (1465, 1389) N | restauration rapide, 2025-08-01 | Fête à Crêpe | Fête à Crêpe (réel) |
| ? | (1474, 1346) S | restauration rapide, 2025-08-01 | New Crêperie | New Crêperie (réel) |
| ? | (1476, 1391) N | atelier, sans date | Paint Invaders | Paint Invaders (réel) |
| ? | (1484, 1348) S | club, 2025-06-18 | Rex Club | Rex Club (réel) |
| ? | (1492, 1383) N | presse, 2025-08-01 | kiosque de paris | kiosque de paris (réel) |
| ? | (1507, 1353) S | cinéma, 2026-05-27 | Le Grand Rex | Le Grand Rex (réel) |
| ? | (1517, 1399) N | restaurant, 2026-10-07 | Marie Belle | Marie Belle (réel) |
| ? | (1536, 1356) S | restauration rapide, 2026-05-21 | Momo House | Momo House (réel) |
| ? | (1532, 1401) N | restaurant, 2025-06-18 | Indiana Café | Indiano Café |
| ? | (1540, 1362) S | bar, 2026-05-21 | Madeleine | Madeleine (réel) |
| ? | (1546, 1404) N | glacier, 2025-06-18 | Amorino | Amorina |
| ? | (1559, 1364) S | restaurant, 2026-05-21 | Bambina | Bambina (réel) |
| 35 | (1567, 1366) S | restaurant, 2026-05-21 | Bistro Jad | Bistro Jad (réel) |
| 35 | (1576, 1368) S | restaurant, 2026-05-21 | Babille | Babille (réel) |
| ? | (1591, 1368) S | restaurant, 2026-09-18 | Rosie Lou | Rosie Lou (réel) |
| ? | (1623, 1366) S | restaurant, 2026-09-18 | Chez Tara J'ai Faim | Chez Tara J'ai Faim (réel) |
| ? | (1624, 1373) S | opticien, 2026-09-18 | Panam'Optic | Panam'Optic (réel) |
| ? | (1633, 1375) S | restaurant, 2026-09-18 | Little Yak | Little Yak (réel) |
| ? | (1640, 1375) S | restaurant, 2026-09-18 | Famille Géorgienne | Famille Géorgienne (réel) |
| ? | (1645, 1377) S | café, 2025-12-09 | Broadway | Broadway (réel) |
| ? | (1655, 1376) S | supérette, 2026-09-18 | Carrefour City | *Carrouf City* |
| ? | (1672, 1381) S | bar, 2026-09-18 | Liam's | Liam's (réel) |
| ? | (1685, 1383) S | bar, 2026-09-18 | Le Grand B | Le Grand B (réel) |
| 19 | (1694, 1383) S | pharmacie, 2026-09-18 | Pharmacie du Globe | Pharmacie du Globe (réel) |
| 17 | (1700, 1385) S | restauration rapide, 2026-09-18 | Almanara | Almanara (réel) |
| ? | (1706, 1385) S | beauté, 2026-09-18 | Vanilla Beauty | Vanilla Beauty (réel) |
| 11 | (1728, 1387) S | bar, 2026-09-18 | Pratolina | Pratolina (réel) |
| 9 | (1746, 1388) S | décoration, 2026-09-18 | Deco Bazar | Deco Bazar (réel) |
| 9 | (1758, 1392) S | chaussures, 2026-09-18 | Pegashoes | Pegashoes (réel) |
| ? | (1762, 1433) N | café, 2026-05-22 | Au Petit Duc | Au Petit Duc (réel) |
| ? | (1761, 1436) N | restauration rapide, 2026-08-16 | Le Cristal 1981 | Le Cristal 1981 (réel) |
| 7 | (1773, 1394) S | librairie, 2026-09-18 | Boulinier | Boulimier |
| ? | (1781, 1435) N | pharmacie, 2026-05-22 | Pharmacie Bonne Nouvelle | Pharmacie Bonne Nouvelle (réel) |
| ? | (1788, 1436) N | habillement, 2026-05-22 | D&M Outlet | D&M Outlet (réel) |
| ? | (1796, 1393) S | cigarettes électroniques, 2025-12-09 | Naturo vape | Naturo vape (réel) |
| 10bis | (1795, 1437) N | bijoux, 2026-05-22 | Bijoux Bonne Nouvelle | Bijoux Bonne Nouvelle (réel) |
| ? | (1802, 1439) N | café, 2026-05-22 | Foam | Foam (réel) |

## Boulevard Saint-Denis (`saintdenis`, T804, 29 déc.) : relevé, statut d’indépendant non vérifié
| Réel | Jeu |
|---|---|
| LCL | Banque (métier) |
| Pharmacie Porte Saint-Denis | Pharmacie (métier) |
| SG | Banque (métier) |
| Al Shoes | Al Shoes (réel) |
| Attrape Cœur | Attrape Cœur (réel) |
| Café Botelli | Café Botelli (réel) |
| Café de l'Arc | Café de l'Arc (réel) |
| Casa do pastel | Casa do pastel (réel) |
| Classic Beauty | Classic Beauty (réel) |
| Foam | Foam (réel) |
| Gaston & Marlo | Gaston & Marlo (réel) |
| Gov Denim | Gov Denim (réel) |
| Hair | Hair (réel) |
| Korean Seoson | Korean Seoson (réel) |
| L'Amour Vache | L'Amour Vache (réel) |
| L'Appartement Saint-Martin | L'Appartement Saint-Martin (réel) |
| La Violette | La Violette (réel) |
| Le Kiosque de Paris | Kiosque (métier) |
| Le Saint-Denis | Le Saint-Denis (réel) |
| Louisette | Louisette (réel) |
| Maison Nassiri | Maison Nassiri (réel) |
| Mina Market | Mina Market (réel) |
| Naturo vape | Naturo vape (réel) |
| New Style | New Style (réel) |
| Optic Duroc | Optic Duroc (réel) |
| Sürpriz Berliner Kebab | Sürpriz Berliner Kebab (réel) |
| Théa | Théa (réel) |
| VIP beauté | VIP beauté (réel) |
| www. Floxy hair | www. Floxy hair (réel) |
| Le concept | Le concept (réel) |
| Master Poulet | Master Poulet (réel) |
| Thair | Thair (réel) |
| Strasbourg Informatique | Strasbourg Informatique (réel) |
| La Nuit à Paris | La Nuit à Paris (réel) |
| DEMAIN | DEMAIN (réel) |
| K’Osmetics | K’Osmetics (réel) |
| Burger & Fries | Burger & Fries (réel) |
| Chaussures Anov | Chaussures Anov (réel) |
| Bijoux Bonne Nouvelle | Bijoux Bonne Nouvelle (réel) |
| Wokantine | Wokantine (réel) |
| Marché D8D | Marché D8D (réel) |
| Chaotianmen Hotpot | Chaotianmen Hotpot (réel) |
| Kind | Kind (réel) |
| Crispy Soul | Crispy Soul (réel) |
| Riz Djondjon | Riz Djondjon (réel) |
| Sonny's pizza | Sonny's pizza (réel) |
| Fuugaya | Fuugaya (réel) |
| Ami Telecom | Ami Telecom (réel) |
| Coiffure Mixte | Coiffure Mixte (réel) |
| Gold Nails | Gold Nails (réel) |
| Tong Fan | Tong Fan (réel) |

## Boulevard Saint-Martin (`saintmartin`, T805, 29 déc.)

Relevé OpenStreetMap (adresse et date de la donnée) pour les façades du boulevard des deux rives, numéro « ? » quand OSM n'en donne pas. Recoupement par `qui_est_la.py` et lecture des enseignes sur photos : **pas faits**. Aucune devanture dessinée : le brouillon pose des vitrines ordinaires. Les indépendants gardent leur nom (à recouper). Les commerces de la rue René-Boulanger ne sont pas listés.

| N° | Position | Activité, date | Réel | Jeu |
|---|---|---|---|---|
| ? N | (2149, 1491) | café, 2025-08-11 | Bistrot Renaissance | Bistrot Renaissance (réel) |
| ? N | (2154, 1484) | restaurant, 2025-10-27 | Baci Baci | Baci Baci (réel) |
| ? N | (2157, 1490) | théâtre, 2025-06-10 | Théâtre de la Renaissance | Théâtre de la Renaissance (réel) |
| ? N | (2166, 1486) | restaurant, 2025-10-27 | La Petite Porte | La Petite Porte (réel) |
| ? N | (2188, 1503) | théâtre, 2025-06-10 | Théâtre de la Porte-Saint-Martin | Théâtre de la Porte-Saint-Martin (réel) |
| ? N | (2233, 1501) | peinture, 2025-06-23 | 75 Shop | 75 Shop (réel) |
| ? N | (2238, 1507) | disques ou électronique, sans date | DDD Records | DDD Records (réel) |
| 10 N | (2256, 1506) | café, 2025-10-27 | Oni Coffee Shop | Oni Coffee Shop (réel) |
| 8 N | (2269, 1510) | restaurant, 2025-06-23 | L'Attirail Café | L'Attirail Café (réel) |
| 6 N | (2278, 1510) | restaurant, 2025-10-27 | Chuan Chuan | Chuan Chuan (réel) |
| ? N | (2283, 1511) | bar, 2025-06-23 | V/M Café | V/M Café (réel) |
| ? N | (2298, 1515) | agence de voyages, 2025-06-23 | Dounya travel | Agence de voyages (métier) |
| ? N | (2413, 1558) | restaurant, 2026-07-24 | Han Shi Fang | Han Shi Fang (réel) |
| ? N | (2426, 1560) | café, 2026-07-24 | Guimi House | Guimi House (réel) |
| ? N | (2433, 1560) | restauration rapide, 2023-03-18 | Pause Croissants | Pause Croissants (réel) |
| ? N | (2437, 1560) | retouches, 2023-03-18 | MD retouches | MD retouches (réel) |
| ? N | (2442, 1561) | bar, 2026-07-24 | The 46 bar | The 46 bar (réel) |
| ? N | (2456, 1564) | café, 2026-07-09 | Tea'ke your Time | Tea'ke your Time (réel) |
| ? N | (2478, 1569) | restaurant, 2023-03-18 | Martin | Martin (réel) |
| ? N | (2495, 1572) | beauté, sans date | Belle et Zen | Belle et Zen (réel) |
| ? N | (2500, 1572) | bar, sans date | The 38 Bar | The 38 Bar (réel) |
| ? N | (2502, 1576) | bar, 2025-06-23 | The Englishman Cocktail Club | The Englishman Cocktail Club (réel) |
| ? N | (2510, 1580) | livres, 2024-09-06 | Un livre et une tasse de thé | Un livre et une tasse de thé (réel) |
| ? N | (2530, 1569) | restaurant, 2025-06-23 | Le Pachyderme | Le Pachyderme (réel) |
| 53 S | (2139, 1440) | pharmacie, 2026-08-04 | La Croix de Malte | Pharmacie (métier) |
| 53 S | (2147, 1442) | bar, 2026-02-04 | Le Marigny | Le Marigny (réel) |
| 51 S | (2155, 1442) | soins, 2026-02-04 | Thai Michok Spa | Massage (métier) |
| 51 S | (2160, 1443) | restaurant, 2026-04-24 | Jamaican Creative Promotion | Jamaican Creative Promotion (réel) |
| ? S | (2214, 1455) | coiffeur, sans date | Wizzy barber shop | Wizzy barber shop (réel) |
| 43 S | (2220, 1456) | coiffeur, 2025-06-23 | Aime la Coiffure | Aime la Coiffure (réel) |
| ? S | (2224, 1457) | mode, 2026-03-05 | Vai Willy Via Boutique | Vai Willy Via Boutique (réel) |
| ? S | (2252, 1463) | beauté, sans date | Challenge Service plus | Challenge Service plus (réel) |
| 39 S | (2257, 1464) | restaurant, 2025-06-23 | Le Petit Saint Martin | Le Petit Saint Martin (réel) |
| ? S | (2271, 1467) | restaurant, 2026-02-04 | CM Nina | CM Nina (réel) |
| ? S | (2276, 1468) | coiffeur, 2026-02-04 | Black & white concept | Black & white concept (réel) |
| ? S | (2301, 1473) | mode, sans date | Universape | Universape (réel) |
| ? S | (2305, 1475) | banque, 2026-02-04 | BRED | Banque (métier) |
| 31 S | (2328, 1482) | mode, 2026-02-04 | moda.mia | moda.mia (réel) |
| 31 S | (2336, 1483) | supérette, 2025-06-23 | African Makanaki | African Makanaki (réel) |
| ? S | (2365, 1490) | coiffeur, sans date | La Lionne d'Afrique | La Lionne d'Afrique (réel) |
| 27 S | (2371, 1491) | café, 2026-02-04 | Fouta Djalon | Fouta Djalon (réel) |
| ? S | (2385, 1494) | chaussures, 2026-02-04 | Aller Retour | Aller Retour (réel) |
| 23 S | (2400, 1496) | agence de voyages, 2026-02-04 | Lord Travel | Agence de voyages (métier) |
| 21 S | (2407, 1499) | mode, 2025-06-23 | Comptoir de Kimono | Comptoir de Kimono (réel) |
| 19 S | (2423, 1501) | théâtre, 2026-02-04 | Théâtre B0 | Théâtre B0 (réel) |
| 19 S | (2431, 1504) | restaurant, 2026-02-04 | Auciel | Auciel (réel) |
| ? S | (2445, 1506) | supérette, 2026-08-29 | Carrefour City | Carrouf City (repris) |
| ? S | (2459, 1511) | opticien, 2025-06-23 | Vision Net | Vision Net (réel) |
| 15 S | (2463, 1512) | bar, 2025-06-23 | Ti'Cap | Ti'Cap (réel) |
| 15 S | (2472, 1514) | coiffeur, 2026-07-24 | Evolu'tif | Evolu'tif (réel) |
| 13 S | (2482, 1517) | restauration rapide, 2026-07-24 | Hak Yolu | Hak Yolu (réel) |
| ? S | (2492, 1520) | restaurant, 2026-07-24 | Fuji Tomy | Fuji Tomy (réel) |
| ? S | (2504, 1522) | restauration rapide, sans date | Poppa | Poppa (réel) |
| 11 S | (2510, 1524) | mode, 2026-01-02 | Au clown de la République | Au clown de la République (réel) |
| ? S | (2518, 1525) | café, 2024-03-20 | Queen bar | Queen bar (réel) |
| ? S | (2539, 1530) | audition, 2026-02-04 | Audika | Audition (métier) |
| ? S | (2545, 1532) | vapotage, 2026-02-04 | Vapostore | Vapostor |
## Place de la République (`republique`, T806, 29 déc.)

Source : OpenCities/OSM (© les contributeurs d'OpenStreetMap, ODbL), date du dernier passage. Commerces à façade sur la place et ses amorces ; **aucun recoupé** par `qui_est_la.py` ni par photo, devantures à voir avant de dessiner ; le premier jet n'écrit aucune enseigne. N° « ? » : adresse non donnée.

| N° | Position | Activité, date | Réel | Jeu |
|---|---|---|---|---|
| 1 | (2877, 1593) | opticien, 2026-11-13 | Optic 2000 | Optic 3000 |
| 5 | (2804, 1477) | pharmacie, 2025-10-25 | Pharmacie de la place de la République | Pharmacie |
| 7 | (2788, 1483) | téléphonie, 2025-10-25 | SFR | SFE |
| 9 | (2780, 1485) | habillement, 2025-10-25 | Etam | Étame |
| 9 | (2763, 1491) | café, 2025-10-25 | Café République | Café République (réel) |
| 10 | (2800, 1612) | sport, 2026-11-13 | Intersport | Interspot |
| 10 | (2845, 1601) | hôtel, sans date | Crowne Plaza | Crown Plaza |
| 11 | (2750, 1495) | habillement, 2025-10-25 | Celio | Celyo |
| 11 | (2754, 1493) | salon de thé, 2023-11-01 | Xing Fu Tang | Xing Fou Tang |
| 15 | (2662, 1518) | banque, 2025-08-11 | BNP Paribas | Banque |
| 17 | (2634, 1524) | restaurant, 2026-02-04 | Bouillon de Paris | Bouillon de Paris (réel) |
| 18 | (2640, 1591) | café de l'esplanade, 2026-01-02 | Fluctuat nec mergitur | Fluctuat nec mergitur (réel) |
| 19 | (2620, 1531) | restauration rapide, 2026-02-04 | McDonald's | McDonard's |
| ? | (2582, 1582) | téléphonie, 2025-08-16 | Bouygues Telecom | Bouygles |
| ? | (2589, 1603) | téléphonie, sans date | Free | Frie |
| ? | (2607, 1535) | restauration rapide, 2026-04-10 | KFC | KFD |
| ? | (2644, 1517) | restauration rapide, 2026-05-15 | Popeyes | Popeyas |
| ? | (2709, 1504) | restauration rapide, 2025-10-25 | Five Guys | Five Gars |
| ? | (2783, 1616) | meubles, 2026-11-13 | Habitat | Habitot |
| ? | (2864, 1491) | café, 2026-11-13 | Starbucks | Starbocks |
| ? | (2565, 1577) | café, 2026-01-02 | République of Coffee | République of Coffee (réel) |
| ? | (2871, 1504) | restaurant, 2026-11-13 | Piccola Mia | Piccola Mia (réel) |
| ? | (2747, 1504) | kiosque, 2023-11-01 | Le kiosque de Paris | Le kiosque de Paris (réel) |

## Boulevard des Batignolles (`batignolles`, T880, 29 déc.)

Source : OpenCities/OSM (© les contributeurs d'OpenStreetMap, ODbL), date du dernier passage ; Office Depot, Animalis, Crédit Mutuel, Copy-Top, Le Comptoir d'Or, Maison Lefranc et Nocibé vus sur photo (juin 2026, `docs/details-batignolles.md`). Position : au nu de la façade.

| Côté | Position | Activité, date | Réel | Jeu |
|---|---|---|---|---|
| 8e | (-503, 1937) | grill, 2026-10-22 | Hippopotamus | Hippopotamos |
| 8e | (-518, 1922) | épicerie, sans date | Auchan | Auchon |
| 8e | (-537, 1905) | cave, sans date | Nicolas | Vinicolas (repris) |
| 8e | (-542, 1900) | beauté, 2024-02-09 | Julia Léo Beauté | Julia Léo Beauté (réel) |
| 8e | (-547, 1896) | grill, sans date | Crunchy Poulet | Crunchy Poulet (réel) |
| 8e | (-552, 1891) | cave, sans date | Les Gouttes de Dieu | Les Gouttes de Dieu (réel) |
| 8e | (-566, 1878) | pressing, sans date | Pressing Sekenet | Pressing Sekenet (réel) |
| 8e | (-572, 1872) | bazar, sans date | Digital Smoker | Digital Smoker (réel) |
| 8e | (-577, 1868) | mode, sans date | Ava Store | Ava Store (réel) |
| 8e | (-586, 1859) | primeur, 2026-10-22 | Naturalia | Naturalio (repris) |
| 8e | (-600, 1847) | animalerie, 2026-10-22 | Animalis | Animalos |
| 8e | (-611, 1836) | bazar, 2026-10-22 | Office Depot | Office Despot |
| 8e | (-635, 1814) | boulangerie, 2026-10-22 | Les Saveurs de Batignolles | Les Saveurs de Batignolles (réel) |
| 8e | (-641, 1809) | restaurant, 2026-10-22 | Le 27 Gourmand | Le 27 Gourmand (réel) |
| 8e | (-646, 1803) | fleuriste, 2026-10-22 | Flor des Batignolles | Flor des Batignolles (réel) |
| 8e | (-656, 1795) | primeur, 2026-10-22 | Légende Fruits | Légende Fruits (réel) |
| 8e | (-662, 1789) | surgelés, 2026-10-22 | Picard | Pikard |
| 8e | (-683, 1769) | boulangerie, 2026-10-22 | O'Batignolles | O'Batignolles (réel) |
| 8e | (-692, 1761) | cuisines, 2026-10-22 | Schmidt | Schmidi |
| 8e | (-704, 1750) | beauté, sans date | Vase de beauté | Vase de beauté (réel) |
| 8e | (-719, 1736) | coiffeur, sans date | Tchip | Tchap |
| 8e | (-727, 1728) | restaurant, sans date | Au soleil levant | Au soleil levant (réel) |
| 8e | (-776, 1683) | épicerie, 2026-10-22 | Carrefour City | Carrouf City (repris) |
| 17e | (-525, 1974) | restaurant, sans date | Le Paradis du Fruit | Le Parady du Fruit |
| 17e | (-535, 1964) | grill, 2026-10-22 | James Bun | James Bun (réel) |
| 17e | (-545, 1955) | café, 2026-10-22 | Buna | Buna (réel) |
| 17e | (-553, 1948) | brasserie, 2026-10-22 | Le Moncey | Le Moncey (réel) |
| 17e | (-567, 1934) | restaurant, 2026-10-22 | Yamato | Yamato (réel) |
| 17e | (-580, 1923) | primeur, 2026-10-22 | La Récolte | La Récolte (réel) |
| 17e | (-600, 1903) | grill, 2026-10-22 | Traiteur Panda | Traiteur Panda (réel) |
| 17e | (-618, 1887) | beauté, 2025-10-31 | Nocibé | Nocibay |
| 17e | (-626, 1880) | épicerie, 2026-10-22 | Maison Lefranc | Maison Lefranc (réel) |
| 17e | (-631, 1875) | bijoux, sans date | Le Comptoir d'Or | Le Comptoir d'Or (réel) |
| 17e | (-636, 1870) | bazar, 2024-09-02 | Copy-Top | Copy-Stop (repris) |
| 17e | (-676, 1833) | informatique, 2026-05-19 | Informatique des Batignolles | Informatique des Batignolles (réel) |
| 17e | (-682, 1827) | numismate, sans date | A La Bourse d'Or | A La Bourse d'Or (réel) |
| 17e | (-693, 1817) | opticien, sans date | Olivier Pancer | Olivier Pancer (réel) |
| 17e | (-711, 1801) | restaurant, 2026-10-22 | Il Rosso | Il Rosso (réel) |
| 17e | (-822, 1697) | brasserie, 2026-10-22 | Le Paris Rome | Le Paris Rome (réel) |
| 8e | (-559, 1885) | pharmacie | nom non relevé | Pharmacie (métier) |
| 17e | (-671, 1838) | pharmacie | nom non relevé | Pharmacie (métier) |
| 17e | (-644, 1863) | banque | Crédit Mutuel | Banque (métier) |

## Boulevard des Batignolles, ouest (`villiers`, T1210, 30 déc.)

Source : OpenStreetMap (© les contributeurs, ODbL) et photos Panoramax de l'IGN (Licence Ouverte 2.0), regardées seulement. Théâtre Hébertot : nom réel gardé, comme les autres théâtres. Non dessinés, faute de place dans le budget : Mondial fenêtres, Secret Soleil, un photographe, un marchand de portes, The pipeline store, Alexandre Gouin, Batignolles optique ; les commerces de la rue de Lévis et des rues de côté.

| Côté | Place (jeu) | Métier | Vrai nom | Nom dans le jeu |
|---|---|---|---|---|
| 8e | (-945, 1526) | maison | ID Rangements | ID Rangements (réel) |
| 8e | (-950, 1521) | épicerie | Gastronomie Russe | Gastronomie Russe (réel) |
| 8e | (-961, 1511) | restaurant | Le Bar à sushi Izumi | Le Bar à sushi Izumi (réel) |
| 8e | (-967, 1505) | restaurant | Cosy 55 | Cosy 55 (réel) |
| 8e | (-1002, 1472) | bazar | La Boutique aux 2 Balais | La Boutique aux 2 Balais (réel) |
| 8e | (-1026, 1450) | mode | Sézane | Suzane |
| 8e | (-1082, 1398) | banque | LCL | Banque (métier) |
| 8e | (-1100, 1381) | or | Saint Or - Achat d'Or | Saint Or - Achat d'Or (réel) |
| 8e | (-1104, 1377) | boulangerie | Pâtisserie Pages Blanches | Pâtisserie Pages Blanches (réel) |
| 8e | (-1115, 1368) | restaurant | Maison Sauvage | Maison Sauvage (réel) |
| 17e | (-880, 1643) | café | Le Chaptal | Le Chaptal (réel) |
| 17e | (-889, 1635) | restaurant | Chez Gladines | Chez Gladinas |
| 17e | (-899, 1625) | grill | Le Savoureux Kebab | Le Savoureux Kebab (réel) |
| 17e | (-913, 1612) | maison | Atout Cœur | Atout Cœur (réel) |
| 17e | (-922, 1604) | pharmacie | nom non relevé | Pharmacie (métier) |
| 17e | (-957, 1572) | restaurant | Anona | Anona (réel) |
| 17e | (-966, 1564) | restaurant | Raja's | Raja's (réel) |
| 17e | (-971, 1559) | serrurier | Cogeferm | Cogeferm (réel) |
| 17e | (-975, 1555) | beauté | One Pulse | One Pulse (réel) |
| 17e | (-987, 1544) | bazar | Sanitaire Monceau | Sanitaire Monceau (réel) |
| 17e | (-994, 1537) | vétérinaire | Sevetys | Sevetos |
| 17e | (-1001, 1531) | voyages | Havas Voyages | Havane Voyages |
| 17e | (-1006, 1526) | opticien | Optical Center | Optical Centaur (repris) |
| 17e | (-1012, 1521) | restaurant | Sakata | Sakata (réel) |
| 17e | (-1017, 1516) | primeur | Bio Prestige | Bio Prestige (réel) |
| 17e | (-1024, 1509) | pub | La Bastide | La Bastide (réel) |
| 17e | (-1034, 1500) | restaurant | Au Bon Couscous | Au Bon Couscous (réel) |
| 17e | (-1038, 1496) | épicerie | Queijaria Nacional | Queijaria Nacional (réel) |
| 17e | (-1042, 1493) | beauté | Mademoiselle bio | Mademoiselle Bia |
| 17e | (-1053, 1482) | café | Briquettes | Briquettes (réel) |
| 17e | (-1068, 1469) | banque | BRED | Banque (métier) |

## Boulevard de Courcelles, est (`monceau`, T1251, 31 déc.)

Source : OpenStreetMap (© les contributeurs, ODbL) et photos Panoramax de l'IGN (Licence Ouverte 2.0), regardées seulement. Aux deux angles du boulevard Malesherbes, deux terrasses vitrées sans nom. Non dessinés : le collège et l'école du 17e, un cabinet médical, les commerces des rues de côté.

| Côté | Place (jeu) | Métier | Vrai nom | Nom dans le jeu |
|---|---|---|---|---|
| 8e | (-1144, 1364) | pâtisserie | Lenôtre | Lenotte |
| 8e | (-1151, 1359) | audition | Anthony Athuil | Anthony Athuil (réel) |
| 8e | (-1156, 1355) | agence | Breteuil | Breteil |
| 8e | (-1161, 1351) | mode homme | Gentlemen's Club | Gentlemen's Club (réel) |
| 8e | (-1246, 1289) | coiffeur | Infinity | Infinity (réel) |
| 8e | (-1251, 1285) | épicerie fine | La Casa de los Franceses | La Casa de los Franceses (réel) |
| 8e | (-1263, 1277) | fleuriste, chaîne | Monceau Fleurs | Morceau Fleurs (repris) |
| 17e | (-1165, 1393) | banque | BNP Paribas | Banque (métier) |
| 17e | (-1178, 1384) | coiffeur | Le Courcelles Coiffure | Le Courcelles Coiffure (réel) |
| 17e | (-1184, 1379) | caviste | La Cave de Villers | La Cave de Villers (réel) |
| 17e | (-1196, 1370) | pressing | Alaska Pressing | Alaska Pressing (réel) |
| 17e | (-1201, 1367) | réparation | nom non relevé | Répar Phone (métier) |
| 17e | (-1217, 1355) | coiffeur | 1 2 3 ciseaux | 1 2 3 ciseaux (réel) |
| 17e | (-1222, 1352) | pizzeria | nom non relevé | Pizza Mia (inventé) |
| 17e | (-1228, 1347) | pizzeria | Pizza di Loretta | Pizza di Loretto (repris) |
| 17e | (-1232, 1344) | retouches | Kaplan Retouches | Kaplan Retouches (réel) |
| 17e | (-1237, 1340) | auto-école | La Navette | La Navette (réel) |
| 17e | (-1245, 1334) | bijouterie | Ange | Ange (réel) |
| 17e | (-1302, 1293) | beauté | Nicolao | Nicolao (réel) |

## Butte Montmartre (`butte`, T1243, 31 déc. 2026)

Commerces bordant le cadre marchable, d'après OpenCities/OpenStreetMap (ODbL). Positions en repère du lieu (x à droite, y vers la basilique ; `docs/details-butte.md`). **Rien n'est recoupé par photo** : ni existence, ni teintes, ni enseigne. Indépendants supposés tels, à confirmer.

| x, y | Métier | Nom réel | Nom du jeu | Vérifié au (source) |
|---|---|---|---|---|
| -61, -60 | parfumerie | Fragonard | Dragonard | 19 déc. 2026 |
| -49, -56 | souvenirs | Shop Souvenirs | Souvenirs (métier) | sans date |
| -46, -56 | pâtisserie | Félicité | Félicité (réel) | 19 déc. 2026 |
| -40, -55 | souvenirs | I (love) Paris | J'aime Paris | sans date |
| -37, -54 | souvenirs | Paris Sacré-Cœur | Paris Sacré-Cœur (réel) | sans date |
| -31, -55 | souvenirs | C.T.B | Souvenirs (métier) | sans date |
| -28, -55 | souvenirs | Souvenirs de Montmartre | Souvenirs de Montmartre (réel) | sans date |
| -21, -54 | restaurant | Sweet Rawmance | Sweet Rawmance (réel) | sans date |
| -6, -55 | café | Le Studio Café | Le Studio Café (réel) | 30 août 2026 |
| 9, -55 | bar | Le Ronsad | Le Ronsad (réel) | 30 août 2026 |
| 10, -61 | restauration rapide | Le Poulet d'Amélie | Le Poulet d'Amélie (réel) | 28 déc. 2024 |
| 11, -71 | souvenirs | B. Adam Souvenirs | Souvenirs de la Butte | sans date |
| -2, -67 | chocolatier | Lindt | Linda | 28 déc. 2024 |
| 96, -57 | tissus | Reine | Reine (réel) | à relever |
| 117, -55 | tissus | Les Coupons de Saint-Pierre | Poupons de Saint-Pierre | à relever |
| 94, -90 | supérette | Franprix | Franpris | à relever |
| -67, 93 | bar | Le Corcoran's Sacré Coeur | Le Corcovan's | sans date |
| -65, 101 | cadeaux | Le Café Cœur Sacré | Le Café Cœur Sacré (réel) | sans date |

## Boulevard de Courcelles, milieu (`courcelles`, T1297, 31 déc.)

Source : OpenStreetMap (© les contributeurs, ODbL) et photos Panoramax de l'IGN (Licence Ouverte 2.0), regardées seulement.

| Côté | Place (jeu) | Métier | Vrai nom | Nom dans le jeu |
|---|---|---|---|---|
| 8e | (-1847, 772) | banque | banque | Banque (métier) |
| 8e | (-1854, 765) | mode | nom non relevé | Sans enseigne |
| 8e | (-1856, 763) | mode | nom non relevé | Sans enseigne |
| 8e | (-1860, 759) | boulangerie | Mi-dorée | Mi-dorée (réel) |
| 8e | (-1864, 755) | épicerie | Franprix | Franpris |
| 8e | (-1869, 751) | bazar | Stockmarc | Stockmarc (réel) |
| 17e | (-1575, 1083) | enfants | Jacadi | Jacadit |
| 17e | (-1771, 894) | restaurant | Le Vigny | Le Vigny (réel) |
| 17e | (-1778, 887) | décoration | Maison Jo | Maison Jo (réel) |
| 17e | (-1808, 859) | caviste | Caves à Cigares | Caves à Cigares (réel) |
| 17e | (-1822, 846) | restaurant | Le Courcelles | Le Courcelles (réel) |
| 17e | (-1878, 791) | chaussures | J.M. Weston | J.M. Western |

## Boulevard de Courcelles, ouest, et place des Ternes (`ternes`, T1298, 31 déc.)

Source : OpenStreetMap (© les contributeurs, ODbL) et photos Panoramax de l'IGN (Licence Ouverte 2.0), regardées seulement.

| Côté | Place (jeu) | Métier | Vrai nom | Nom dans le jeu |
|---|---|---|---|---|
| 8e | (-1880, 740) | magasin | station-service | Station Service (métier) |
| 8e | (-1884, 736) | agence | agence | Immobilier (métier) |
| 8e | (-1887, 733) | optique, audition | Benhamou | Benhamou (réel) |
| 8e | (-1891, 728) | coiffeur | Alex | Alex (réel) |
| 8e | (-1911, 710) | mode | Wicket | Wicket (réel) |
| 8e | (-1940, 682) | agence | David Immobilier | David Immobilier (réel) |
| 8e | (-1951, 671) | boulangerie | La Boulangerie Méditerranéenne | La Boulangerie Méditerranéenne (réel) |
| 8e | (-1973, 650) | maison | Cinna | Cina |
| 8e | (-1994, 629) | restaurant | Totti | Totti (réel) |
| 8e | (-2055, 571) | restaurant | Les Gourmets des Ternes | Les Gourmets des Ternes (réel) |
| 8e | (-2061, 565) | restaurant | Le Visconti | Le Visconti (réel) |
| 8e | (-2073, 554) | restaurant | La Lorraine | La Lorraine (réel) |
| 17e | (-1917, 753) | épicerie | Petrossian | Petrossyan |
| 17e | (-1923, 747) | restaurant | Mantchouk | Mantchouk (réel) |
| 17e | (-1932, 739) | pharmacie | pharmacie | Pharmacie de Courcelles (métier) |
| 17e | (-1957, 714) | agence | Barnes | Barnos |
| 17e | (-1968, 704) | coiffeur | Atelier Sophie Very | Atelier Sophie Very (réel) |
| 17e | (-1975, 697) | décoration | galerie | Galerie (métier) |
| 17e | (-2004, 669) | décoration | Maison Blanche | Maison Blanche (réel) |
| 17e | (-2020, 654) | mode | nom non relevé | Sans enseigne |
| 17e | (-2029, 645) | restaurant | Le P'tit Bougnat | Le P'tit Bougnat (réel) |
| 17e | (-2076, 600) | optique, audition | VivaSon | Vivasonne |
| place | (-2082, 527) | commerce | La Lorraine | La Lorraine (réel) |
| place | (-2082, 541) | brasserie | brasserie | Brasserie (métier) |
| place | (-2100, 479) | commerce | Hippopotamus | Hippopotamos |
| place | (-2109, 461) | restaurant | restaurant | Steak House (métier) |
| place | (-2086, 480) | pharmacie | pharmacie | Pharmacie (métier) |
| place | (-2145, 465) | commerce | Acuitis | Acuitisse |
| place | (-2156, 470) | commerce | Acuitis | Acuitisse |
| place | (-2156, 470) | commerce | Save | Sauve |
| place | (-2176, 520) | banque | banque | Banque (métier) |
| place | (-2176, 520) | bijoutier | bijoutier | Gemmes (métier) |
| place | (-2176, 520) | chaussures | chaussures | Chaussures (métier) |
| place | (-2176, 520) | tabac | tabac | Tabac (métier) |
| place | (-2176, 538) | chocolatier | chocolatier | Chocolats (métier) |
| place | (-2175, 546) | commerce | Bowen | Rowen |
| place | (-2171, 556) | optique | optique | Optique (métier) |
| place | (-2168, 562) | commerce | La Compagnie du Lit | La Compagnie du Nid |
| place | (-2142, 592) | banque | banque | Banque (métier) |
| place | (-2107, 580) | banque | banque | Banque (métier) |

## Avenue de Wagram (`wagram`, T1299, 31 déc.)

Source : OpenStreetMap (© les contributeurs, ODbL) et photos Panoramax de l'IGN (Licence Ouverte 2.0), regardées seulement.

| Côté | Place (jeu) | Métier | Vrai nom | Nom dans le jeu |
|---|---|---|---|---|
| 8e | (-2108, 463) | restaurant | Hippopotamus | Hippopotamos |
| 8e | (-2108, 446) | réparation de téléphones | nom non relevé | Sans enseigne |
| 8e | (-2108, 435) | chiens et chats | Moustaches | Moustaches (réel) |
| 8e | (-2108, 426) | coiffeur | Jean Louis David | Jean Louis Davit |
| 8e | (-2108, 409) | bagages | Samsonite | Samsounite |
| 8e | (-2108, 402) | maison | Literie Store | Literie Store (réel) |
| 8e | (-2108, 372) | restaurant | Le Paradis du Fruit | Le Paradis du Bruit |
| 8e | (-2108, 349) | magasin | Decathlon | Décathlan |
| 8e | (-2108, 340) | mode | nom non relevé | Sans enseigne |
| 8e | (-2108, 282) | optique, audition | Best Regards | Best Regards (réel) |
| 8e | (-2108, 258) | restaurant | César | César (réel) |
| 8e | (-2108, 252) | coiffeur | Mod's Hair | Mod's Hare |
| 8e | (-2108, 246) | pharmacie | pharmacie | Pharmacie de l'Arc (métier) |
| 8e | (-2108, 238) | restauration rapide | Terre d'Azur | Terre d'Azur (réel) |
| 8e | (-2108, 233) | bazar | La Civette Wagram | La Civette Wagram (réel) |
| 8e | (-2108, 227) | caviste | Nicolas | Vinicolas |
| 8e | (-2108, 219) | restaurant | Leïla | Leïla (réel) |
| 8e | (-2108, 189) | restaurant | La Flamme | La Flamme (réel) |
| 8e | (-2108, 176) | restaurant | L'Étoile 1903 | L'Étoile 1903 (réel) |
| 17e | (-2144, 464) | optique, audition | Acuitis | Acuitisse |
| 17e | (-2144, 445) | restaurant | The Place To... | The Place To... (réel) |
| 17e | (-2144, 434) | glacier | Häagen-Dazs | Häagen-Dass |
| 17e | (-2144, 427) | restaurant | Le Petit Wagram | Le Petit Wagram (réel) |
| 17e | (-2144, 420) | chaussures | Finsbury | Finsberry |
| 17e | (-2144, 411) | chaussures | La Scarpa | La Scarpa (réel) |
| 17e | (-2144, 397) | maison | Maison XXL | Maison XXL (réel) |
| 17e | (-2144, 382) | hôtel | Renaissance | Renaissence |
| 17e | (-2144, 358) | mode | Uniqlo | Uniklo |
| 17e | (-2144, 344) | chaussures | Quatorze | Quatorze (réel) |
| 17e | (-2144, 326) | maison | Maisons du Monde | Maisons du Ronde |
| 17e | (-2144, 302) | cuisines | Darty Cuisine | Darti Cuisine |
| 17e | (-2144, 290) | restaurant | Thaï Siam | Thaï Siam (réel) |
| 17e | (-2144, 280) | café | Starbucks | Starbocks |
| 17e | (-2144, 272) | hôtel | Hôtel Plaza Étoile | Hôtel Plaza Étoile (réel) |
| 17e | (-2144, 245) | restaurant | Le Général | Le Général (réel) |
| 17e | (-2144, 230) | restauration rapide | O'Tacos | O'Tocos |
| 17e | (-2144, 224) | cadeaux | L'Heure d'Écrire | L'Heure d'Écrire (réel) |
| 17e | (-2144, 210) | restauration rapide | McDonald's | McDonard's |
| 17e | (-2144, 182) | restaurant | Monte Carlo | Monte Carlo (réel) |
| 17e | (-2144, 171) | restauration rapide | Burger King | Burger Kinq |
