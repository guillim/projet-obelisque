# Réactions visibles des PNJ (T1227 à T1231)

Demande du propriétaire (31 déc.) : que chaque PNJ ait un peu son caractère et réagisse de façon crédible quand on s'approche, qu'on le touche ou qu'on agit avec lui, et entre PNJ. Avant T1231, la logique existait (fuir, rendre, se souvenir) mais les corps la montraient peu.

## Rules in force

- **Deux couches de caractère.** Le tempérament (`memoire.ts` : craintif, bagarreur, ordinaire) décide de fuir ou de rendre. La **nuance** (`timide`, `jovial`, `grincheux`, `curieux`, `presse`) décide des réactions sociales. Elle est une fonction pure du rang et de la graine, tirée d'un flux à elle, jamais de `Mind.r`.
- **Le corps d'abord, dans l'ordre humain :** sursaut (tête et épaules avant les bras, bras avant les jambes), regard, buste, puis pieds. Un regard précède toujours un pas.
- **Lisible de loin :** à 4,5 m un petit geste ne se voit pas. Préférer un pas, un buste qui penche, deux bras levés.
- **Rien en boucle.** Une approche, une séquence du planté : chaque étape (2, 5, 9 s) n'arrive qu'une fois ; elle recommence après 5 s à plus de 3 m, ou si on bouscule ou frappe de nouveau. Chaque réaction a une fin, un repos par PNJ et une limite de PNJ qui réagissent ensemble : au plus 3 réactions sociales à la fois autour d'un joueur. La plupart des croisements ne donnent qu'un coup d'œil : l'indifférence polie est la norme.
- **Une réaction n'est jamais un coup.** Son poids est nul avant tout contact (poing 0,2 s, pied 0,3 s) et elle cède à un coup, une chute, une étreinte.
- **On n'attaque que provoqué.** Provoque qui vient de lui-même (à plus de 0,3 m/s vers la personne, à moins de 1,7 m, et sur au moins 0,2 m avant que le temps planté compte), qui la suit, la touche ou la frappe. Poussé par d'autres (stick lâché depuis 0,3 s, sans engin), on n'a voulu aucune vitesse : ni reproche ni approche. Qui est venu à un joueur immobile le croise : coup d'œil, au plus un petit recul s'il entre dedans. Coller quelqu'un donne d'abord recul puis avertissement ; seul un bagarreur averti deux fois empoigne. Les enfants ne frappent ni n'empoignent et ne sont pas empoignés.
- **Aucun doigt articulé :** une « prise » est un poignet amené par IK sur le corps de l'autre, poing fermé (`poing.ts`).
- Les personnages de `GARDE` gardent leur conduite : ils ne prennent que regard, sursaut et recul.
- Un joueur à l'abri (ou après une étreinte) n'est ni empoigné ni tenu.
- Local à chaque téléphone, rien sur le réseau.
- D'un joueur distant on ne sait pas s'il est poussé : sa vitesse compte telle quelle.

## Contrat entre cerveau et corps

`shared/comportements/reaction-genres.ts` porte les genres, rien d'autre :

```ts
/** T1231 : genres de réaction visible, écrits par le cerveau (reactions.ts) et lus par le corps (personnages/reaction.ts). */
export const REAC_RIEN = 0
export const REAC_SURSAUT = 1
export const REAC_RECUL = 2
export const REAC_PAUMES = 3
export const REAC_FIGE = 4
export const REAC_PROTEGE = 5
export const REAC_PROTESTE = 6
export const REAC_COUP_OEIL = 7
export const REAC_SALUT_TETE = 8
export const REAC_EPAULE = 9
export const REAC_BRAS_CROISES = 10
export const REAC_CHASSE = 11
export const REAC_MONTRE = 12
export const REAC_EMPOIGNE = 13
export const REAC_EMPOIGNE_SUBIE = 14  // T1230 : la personne tenue
```

`Pose` porte `reac` (genre), `reacT` (âge en s), `reacD` (durée en s), `reacVers` (cap monde vers la cause, en radians) et `reacW` (force 0 à 1), plus `reacSur` (T1230 : place de rendu de l'autre, pour l'empoignade). Le corps fait seul montée, tenue et descente.

| Genre | Corps | Durée |
|---|---|---|
| sursaut | tête rentrée, épaules hautes, coudes pliés, genoux fléchis ; tête vers 80 ms, épaules 110, bras 160, jambes 250 | 0,6 s |
| recul | buste et tête en arrière, menton rentré, un avant-bras devant | 0,8 s |
| paumes | deux paumes ouvertes à hauteur de poitrine, buste un peu en arrière | 1,5 s |
| figé | arrêt net, épaules serrées, bras contre le corps, balancement presque nul | 0,8 à 1,6 s |
| protège | avant-bras croisés devant la tête, dos rond ; tient en courant | 1,2 s |
| proteste | un bras qui s'ouvre paume en l'air, buste en avant | 1,4 s |
| coup d'œil | tête puis épaules par-dessus l'épaule ; tient en marchant et en courant | 0,7 s |
| salut de tête | un hochement | 0,6 s |
| épaule | épaule effacée de 25 à 35 degrés, en marchant, pour laisser passer | 0,7 s |
| bras croisés | bras croisés, poids sur une jambe | 2 à 5 s |
| chasse | la main qui écarte, « du balai » | 0,9 s |
| montre | bras tendu vers la cause | 1,5 s |
| empoigne | les deux poings sur les vraies épaules de l'autre, genoux pliés, bustes qui penchent l'un vers l'autre, puis les bras poussent | approche 1 s au plus, tenue 1 s, bourrade et retour 0,42 s |
| empoigné | secousse en arrière, buste qui résiste et balance, une main monte sur l'avant-bras qui tient | le temps de la tenue |

## Déclencheurs

| Ce qui se passe | Réactions selon le caractère |
|---|---|
| On croise quelqu'un en marchant (4 m puis 2,4 m) | un coup d'œil bref, yeux baissés vers 2,4 m ; jovial : salut de tête ; pressé : rien |
| On arrive droit et vite (course, trottinette) à moins de 3 m | sursaut puis pas de côté ; timide : recul ; grincheux : proteste une fois passé |
| On passe à moins de 0,8 m | épaule effacée, en marchant |
| On touche ou bouscule à peine | recul du côté touché, puis coup d'œil ; jovial : paumes ; grincheux : proteste |
| On reste planté à moins de 1,2 m, 2 s puis 5 s | se tourne de tout le corps ; 2 s : recul d'un pas ; 5 s : timide s'en va avec un coup d'œil, grincheux chasse, curieux reste, bagarreur bras croisés |
| On insiste après deux avertissements | bagarreur : empoigne puis repousse ; les autres s'éloignent |
| On suit quelqu'un 4 s (à moins de 4 m, dans son dos) | coup d'œil, accélère, puis se retourne et fait face |
| Coup vu ou bruit fort à moins de 10 m | sursaut, figé, puis recul, paumes ou montre selon la distance ; craintif : protège et fuit |
| Voiture rapide qui rase | sursaut, protège, bond ; puis proteste vers la voiture |
| Craintif coincé | figé puis protège, dos au mur |
| PNJ contre PNJ : trajets qui se frôlent | épaules effacées tous les deux ; parfois paumes d'excuse, parfois proteste |
| PNJ en groupe, l'un touché | les autres se tournent vers la cause ; un jovial s'interpose, paumes |
| Plusieurs PNJ regardent un point | les passants proches regardent aussi, un sur trois environ |

## D'où ça vient

La vidéo du propriétaire n'a pas pu être lue (contrôle anti-robot) ; seules trois images fixes ont été vues : une passante qui s'arrête et fait face, bras ouverts ; deux hommes qui s'empoignent aux épaules, genoux pliés. Le reste vient de lectures publiques : latences du sursaut (tête 60 à 120 ms, épaules 100 à 121, bras 125 à 195, jambes 145 à 395), indifférence polie (on regarde jusqu'à 2,4 m environ, puis les yeux baissent), espace personnel envahi (on se penche, on détourne le buste, on recule, on part), menace (on se fige, le corps bouge moins), traits de caractère stables distincts de la réaction du moment. Les durées, distances et parts du tableau sont nos réglages, à corriger à l'œil.

## Cerveau (T1227, joueurs seulement)

- `nuanceDe(rang)` (parts 20/18/15/22/25 ; graine choisie pour que les 36 passants d'ambiance donnent 7/7/5/8/9). Repos social 8 à 12 s, réflexes 2,5 s après la fin ; un contact passe avant le repos social.
- Les pieds : une consigne `PedGo` posée après toutes les autres (jamais sur une file, une rixe, le vendeur, qui retourne s'asseoir, ni sur la chaussée ; pendant l'assise, aucune réaction) ; `face` (`peds.ts`) garde les yeux sur la cause en reculant. Un pas n'est donné que si un mètre devant lui est libre ; sinon il se tourne seulement.
- Un promeneur arrêté à moins de 1,7 m d'un joueur lent reste et se tourne (le temps ne compte que sous 1,2 m, puis jusqu'à 1,8 m) au lieu de s'écarter.
- Limites : PNJ contre PNJ T1229 ; foules : voir plus bas. La marche arrière joue bien la foulée à l'envers (`locomotion.ts`, mesuré par T1230 : 0,70 tour en avant, -0,70 en arrière, à 1 m/s pendant 0,9 s) ; le pas de côté garde la foulée avant.

## Empoignade (T1230)

- Le bagarreur averti deux fois avance à 1,3 m/s ; à 0,9 m il saisit, finit d'approcher jusqu'à 0,82 m, tient 1 s, repousse. Une seule prise à la fois sur une même personne. Au bout d'une seconde sans contact (mur, obstacle), il renonce.
- **Les commandes ne sont jamais retenues :** partir à plus de 0,7 m/s, ou s'écarter au-delà de 1,1 m, défait la prise au pas même, sans bourrade. Un geste, une chute, une étreinte, un engin, s'asseoir ou grimper (`Acteur.occupe`) la défont ou l'empêchent.
- Le corps saisi se tourne vers l'autre à l'image seulement ; `walker.h` ne change qu'à la bourrade, pour qu'elle parte de face.
- Chaque corps laisse dans le monde un témoin (épaules, avant-bras) que l'autre lit à la même image ou à la suivante ; le buste avance de ce qui manque au bras le plus loin (`Ctx.serre`, 0,2 m au plus). Hystérésis de portée : 1,12 puis 1,24 longueur de bras.
- Écart mesuré du creux du poing à l'articulation de l'épaule pendant la tenue : 0,141 m au pire sur 7 paires de corps (la peau est à 8 cm environ de l'articulation).
- Second téléphone : chaque téléphone fait tourner ses propres promeneurs. L'autre peut voir sa version de la prise ou rien ; il voit toujours le recul de mon joueur. Un promeneur qui tient un joueur distant chez moi ne le pousse jamais.
- Limites : une personne petite face à une grande a le visage près de sa poitrine ; la main gauche seule tient si la droite porte quelque chose ; pas de doigts.


## Entre PNJ (T1229)

- Règle pure à part (`reactions-entre.ts`), flux de hasard à elle, paires revues par sixièmes (10 fois par seconde), à moins de 25 m de mon joueur ou de ma voiture seulement. Ni foules ni public.
- Frôlement : écart prévu sous 1 m d'ici 1 s, l'épaule s'efface chez chacun de ceux qui marchent ; sous 0,65 m, une fois sur deux au plus, un grincheux proteste ou un jovial ou timide montre les paumes, jamais les deux. Face à face sans se frôler : un jovial hoche (1 sur 2), un curieux regarde (3 sur 10), sinon rien.
- Groupe dont un est touché (à moins de 8 m) : les autres se tournent vers l'auteur ; un seul jovial (pas un enfant) vient entre les deux, paumes, et tient 2 s devant les témoins qui s'écartent.
- Regard suivi : deux personnes ou plus au même point (2 m) — un coup vu, un monument regardé —, un passant à moins de 8 m sur trois y jette un coup d'œil.
- Repos : même paire 45 s, personne 10 à 16 s (3 s après une épaule), regard 15 s. Rien ne part s'il y a déjà 2 réactions sociales en cours ; elles comptent dans le plafond de 3 ; les repos envers les joueurs ne sont pas touchés, et un joueur à moins de 2,4 m passe avant.
- Mesuré : joueur posé en quatre points, 10 minutes simulées, 3,5 passants à portée en moyenne : 16 épaules, 2 coups d'œil, 1 paumes, 1 protestation, aucun salut.


## Foules (T1228)

- Seuls les gens dessinés en personnage complet (24 places, `concertView.near`) et les gens des vitrines sont examinés ; même cerveau, même plafond de trois que les promeneurs.
- Spectateurs : un sur cinq est distrait et réagit comme les autres ; les quatre autres ne sentent qu'à l'épaule près (et un bruit à moins de 3 m), sans genre social hors coup d'œil et épaule. Aucun ne quitte sa place.
- Assis : sursaut, recul, paumes, protège, proteste, coup d'œil, salut ; tête, buste et bras, bassin et jambes inchangés. Pendant qu'on s'assoit ou se lève, rien.
- Debout et passants des lieux : se tournent et font un pas, que `stepCrowd` sépare des corps et du décor puis ramène. Marcheurs : le geste seul.
- Vitrines : sursaut, recul, figé, protège, coup d'œil ; le corps entier se tourne (pas de couche sur leur rig), l'enfant saisi fait un pas vers son adulte. Aucune prise ni provocation ; la foule n'empoigne jamais.
- Limites : au-delà de 14 m rien ne se voit (rangées cuites) ; le pas d'un enfant est court (le retour à sa place le freine) ; les promus gardent la voie des promeneurs.

## Files


Écrits par T1227 à T1231 ; chaque tâche ajoute les siens ici.
T1227 : `shared/comportements/reaction-genres.ts`, `shared/comportements/reactions.ts`, `client/src/jeu/reactions.ts` ; branchements dans `pnj.ts`, `temoins.ts`, `explosions.ts`, `rendu.ts`.

- `shared/comportements/reaction-genres.ts` (T1231, T1227) : les genres.
- `shared/comportements/reactions-entre.ts`, `client/src/jeu/reactions-entre.ts` (T1229) : entre PNJ ; branchés dans `pnj.ts` et `temoins.ts`.
- `client/src/personnages/reaction.ts` (T1231) : la couche du corps, ordre `REACTION`, après l'équilibre et avant les pieds. Un ressort amorti par grandeur, bras calculés par profil. Coût : rien à `reac` = 0, aucun objet créé, aucun appel de dessin.
- Crochets : `cap.ts` (montre et empoigne visent le monde), `freinage.ts` (sursaut, figé, protège, empoigne prennent le corps), `regard.ts` (la réaction tient la tête), `poing.ts` (mains serrées).

T1228 : `shared/comportements/reactions-foule.ts` (règles des foules), `client/src/jeu/reactions-foule.ts` (pas et pose), `concert.ts` (`reactions`, la pose des personnages complets), `Sujet.masque` (genres permis), branche « assis » de `reaction.ts`.

Limites du corps : en trottinette ou en patins, pas de geste ; au loin (corps simplifié), rien ne se voit ; `montre` garde la main ouverte. Sans `reacSur`, les mains d'`empoigne` restent à hauteur d'épaule.

T1230 : `client/src/personnages/empoignade.ts` (les bras, ordre `ETREINTE` ; rien hors d'une prise), `poseSaisi` de `client/src/jeu/reactions.ts`, branché dans `rendu.ts`. Page : voir PROGRESS.

## Checks

Chaque tâche ajoute ici ses essais.
« Qui vient vers qui » (`t1227-jeu.test.ts`) : petit pas vers un bagarreur, joueur bousculé ; joueur immobile, 36 passants venus à lui ; 90 s contre une personne de la foule, puis parti et revenu ; abri ; voiture d'un autre joueur ; plafond des foules entre PNJ. Ailleurs, les essais font venir le joueur.
T1229 : `test/t1229.test.ts` (chaque ligne, repos, plafond, mêmes tirages, aucun objet créé) ; dans `t1227-jeu.test.ts`, frôlement près et loin, groupe frappé et témoin sans groupe, monument regardé à deux puis à un, sursauts au pas (sous 5 %) et en courant.
T1227 : `test/t1227.test.ts` (déclencheurs, nuances, repos, plafond, gardés, enfants) et `test/t1227-jeu.test.ts` (vrai pas de jeu : branchement, mur et chaussée avec témoin, coup, promenade de 31 passants croisés). Aucun essai de rendu.

- `client/test/t1231-reaction.test.ts` : silhouette et retour de chaque genre, ordre du sursaut, reprise par coup, chute ou étreinte, enchaînements à 60 et 120 Hz, marche et course, coudes hors du buste, aucun objet créé. Le haut du corps revient exactement ; un pied tenu au sol garde moins de 1 mm. `T1231_MESURE=1` imprime les mesures. `t245-reprise.test.ts` porte deux scènes de réaction.
- `client/test/t1228.test.ts` (T1228) : chaque sorte de gens sur la vraie foule, plafond partagé avec témoin, aucun objet par pas, couche du corps sur un assis (bassin et jambes < 2 mm, tête > 3 cm) ; une scène dans `t1227-jeu.test.ts`.
- `client/test/t1230-empoignade.test.ts` (T1230) : poings sur les épaules sur 7 paires de corps avec témoin sans lien, bras hors des bustes, cause qui bouge, main occupée, prise défaite (départ, geste, mur), retour exact (sauf le pied posé, moins de 3 cm), vitesse des mains et des pieds à 60 et 120 Hz, enfant, une seule prise, aucun objet créé, foulée à l'envers. `T1230_MESURE=1` imprime les mesures. Dans `t1227-jeu.test.ts` : du vrai cerveau aux vrais os, puis bourrade et manche.
