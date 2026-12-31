# Domain: pedestrians, crowds and animals

**How to read this domain (T1125).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/comportements/histoire/<topic>.md` holds the trials, measurements and replaced versions, moved as they were: never read whole, searched (`grep -n T220 docs/domaines/comportements/histoire/*.md`). Gestures between people (hug, punch, kick, takedown, climbing, seats of the player): `jeu.md`. How ordinary bodies are drawn, pose layers, the people pack: `personnages.md`; how the crowds are drawn is here. Zones: `zones.md`. Budgets and the quality guard: `performance.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force at the top ("Rules in force"), in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes and a topic not named below. Method: `docs/domaines/METHODE.md`; plan of the split: `tools/docs/plan-comportements.txt`.

## What is in the game

36 pedestrians with goals (walking in groups, crossing, looking at monuments, selfies, phones, queueing at the crêpe truck, joining the concert audience, climbing over what is in the way), who react to the player and to each other (flee, hit back, hug, become a friend, rare scuffles, witnesses) and remember him; fourteen named characters with a conduct of their own, ten on the square and four in zones; an ambient crowd of 200 and a concert audience of 150, drawn as instanced crowd bodies that become full people near the camera and silhouettes far away; a crêpe truck with its vendor and queue; pigeons; in the zones, passers-by, seated people who get up and sit again, children at shop windows. All of it is local to each phone.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `shared/peds.ts`, `shared/maths.ts`, `comportements/groupe.ts`, `grimpe.ts`, `chemin.ts`, `voie.ts`: walking, walking zones, groups, climbing, getting unstuck | `docs/domaines/comportements/marche.md` |
| `shared/but.ts`, `comportements/registre.ts`, `etat.ts`, `traverser.ts`, `regarder.ts`, `selfie.ts`, `trottoir.ts`, `telephone.ts`: goals, adding a goal | `docs/domaines/comportements/buts.md` |
| `shared/npc.ts`, `shared/friend.ts`, `comportements/esprit.ts`, `riposte*.ts`, `spontane.ts`, `ami.ts`, `rixe.ts`, `temoins.ts`, `public-spontane.ts`: reactions, friends, spontaneous gestures, scuffles, witnesses | `docs/domaines/comportements/actions.md` |
| `comportements/caractere.ts`, `memoire.ts`, `bagarre.ts`, `foule-fiches.ts`, `jeu/foule-memoire.ts`: temperaments, memory of the player, fights, who gets a reserve slot | `docs/domaines/comportements/memoire.md` |
| `comportements/reactions.ts`, `reaction-genres.ts`, `jeu/reactions.ts`, `personnages/reaction.ts`: visible reactions, nuances of character, brain–body contract | `docs/domaines/comportements/reactions.md` |
| `shared/crepes.ts`, `shared/camion.ts`, `comportements/file-crepes.ts`, `file-places.ts`, `client/src/crepes.ts`: truck, vendor, queue, the crêpe in hand | `docs/domaines/comportements/crepes.md` |
| `shared/ambiance.ts`, `shared/pigeons.ts`, `client/src/densite.ts`: the 200 ambient people (places, groups, walkers, seed), pigeons | `docs/domaines/comportements/ambiance.md` |
| `shared/concert.ts`, `shared/foule-humeur.ts`, `comportements/concert-public.ts`, `client/src/concert-fond.ts`, `concert-coulisses.ts`, `decor/public-nuit.ts`: stage, backdrop, spectators, joining the audience, standing crowd's reactions | `docs/domaines/comportements/concert.md` |
| `personnages/foule.ts`, `materiaux.ts` (crowd part), `foule-ombre.ts`, `crowd-data.ts`, `tools/humans/foule.py`, `foule.mjs`: crowd bodies, bake, outfits, look-alikes, textures | `docs/domaines/comportements/foule-corps.md` |
| `client/src/concert.ts` (who is drawn how), `personnages/foule-fine.ts`, `silhouettes.ts`, `foule-marche.ts`, `ombre-public.ts`, `eclaircie.ts`: full people near the camera, levels, silhouettes, swaps, shadows, guard thinning | `docs/domaines/comportements/foule-niveaux.md` |
| `personnages/attitudes.ts`, `foule-telephone.ts`, `foule-parole.ts`, `concertView.sortir`, `people.reprend`: crowd stances, stride, attitudes, phones, leaving the crowd | `docs/domaines/comportements/foule-poses.md` |
| `comportements/vie-zones.ts`, `enfants.ts`, `assis.ts`, `margelles.ts`, `lever.ts`, `rasseoir.ts`, `flaner.ts`, `allee.ts`: zone passers-by, children, seated people, turnover | `docs/domaines/comportements/vie-zones.md` |
| `comportements/caracteres/` common part (`postes.ts`, `pas.ts`, `etat.ts`, `registre.ts`, `places.ts`, `detour.ts`, `velo.ts`), `jeu/caracteres-pas.ts`: ranks, common step, adding a character, zone posts | `docs/domaines/comportements/caracteres.md` |
| One character's file (`serveur.ts`, `taxi.ts`, `agent.ts`…): what each does | `docs/domaines/comportements/conduites.md`, after `caracteres.md` |
| `comportements/police.ts`, `police-butte.ts`: police of the Butte, tackle, arrest, dodge | `docs/domaines/comportements/police.md` |

## Rules in force for the whole domain

- **Same rules for everyone** (`CLAUDE.md` §3): every action between people is coded once in `shared/`, actor-agnostic; a pedestrian, a person out of a crowd, a character and a child go through the same paths (`promote`, `peds.ts`), with the exceptions each topic names (`Ped.enf`, `epingle`).
- **Deterministic simulation.** `shared/` has no rendering import, no clock, no `Math.random`; trigonometry and chance go through `shared/maths.ts`. Golden digests (`GOLD` in `comportements.test.ts`, `TRACES` in `grimpe.test.ts`) pin the pedestrians' run: they are recorded again only on purpose, after showing why they moved (`tests.md`).
- **A new behaviour draws from its own stream.** A goal, a crowd place or a character added must leave the others' draws bit for bit: own random stream (`Goals.rc`), places appended after the existing ones (`asseoirPlace`, `Crowd.vitr`), characters placed after `makePeds`' draw.
- **One file per behaviour, one registry line:** a goal in `comportements/` and `BUTS` (`buts.md`), a character in `caracteres/` and `CONDUITES` (`caracteres.md`); `peds.ts`, `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts` stay thin entry points keeping their exports.
- **Local to each phone.** Pedestrians, crowds, characters, crêpes and pigeons are simulated by each phone for itself; nothing of them is on the network (`reseau.md`). What must look the same on two phones is a pure function of rank and clock.
- **No mind per crowd person.** A crowd person becomes a pedestrian only while someone acts on it, in one of six reserve slots (not raised); every new use of the reserve says which slots it leaves free (`memoire.md`, `concert.md`).
- **Crowds cost draw calls, not triangles.** One instanced mesh per body and level, one shader program with no attribute left, everything in the scene from load, nothing created in play (`foule-corps.md`, `foule-niveaux.md`, `performance.md`). Give draw calls, triangles, programs and page size before and after.
- **Every change of body, level or state has a margin and carries the pose** (`foule-niveaux.md`, `foule-poses.md`); nobody leaves or changes body during a gesture.
- **Crowd figures compare only on the same draw:** the ambient seed, the pack and the camera fix who stands where; a count measured on another seed or base is not a regression.

## Traps (symptom: rule)

- `GOLD` or `TRACES` change after an unrelated change: a draw was taken from the pedestrians' stream, a static moved, or one of the first six character posts moved (`buts.md`, `caracteres.md`).
- The crowd program no longer links: a tenth vertex attribute was added; carry the data in an existing one (`foule-corps.md`).
- A hand or foot jumps when someone is hit in a crowd: a pose layer keeps state that `people.reprend` does not carry (`foule-poses.md`).
- Crowd bodies and full people differ in colour at 14 to 16 m after a light, pack or bake change: the crowd shader's constants are stale; fit again (`foule-niveaux.md`).
- A zone door test turns late after a change to where passers-by stand: recount `ETAPES` (`vie-zones.md`).
- A test looks for a drawn person and finds none: its camera is behind the concert screen (`concert.md`), or the guard cut the rank: loops read `pedVus`, actions ask `concertView.montre(i)` (`foule-niveaux.md`).
- `garde-boucle.test.ts` fails after a character change: `caracteres.ts` imported something of `decor/` (`caracteres.md`).
- The crêpe queue empties or blocks: `HOLD_T`, `APRES_CREPE_CD`, `BLOQUE_TETE` and the number of ordinary walkers hold together (`crepes.md`, `caracteres.md`).
- A walker pushes a character off his post, or walks through a seated group: `AU_LARGE` and the places marked by `peuplerPas` (`marche.md`, `vie-zones.md`).

## Known limits

- Nothing of this domain is verified on a real iPhone unless `docs/regles/projet.md` §2 says so; frame time was not measured for most tasks after 23 Dec. Each topic file lists its own.
- Everything is local to each phone: two players do not see the same pedestrian at the same place, nor the same queue, spectators or characters (B41).
- Inside the concert audience the 24 full-person places run out and people change body in view (`foule-niveaux.md`).
- The ambient crowd never joins the audience or the queue; it only stands, talks, walks and reacts (B692).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/comportements/*.md`); `node test/docs.mjs` reads them all. Entry points shared by every behaviour: `shared/peds.ts`, `shared/maths.ts`, `client/src/jeu/foule.ts`, `client/src/jeu/pnj.ts`, `client/src/concert.ts`.

## Checks

Each topic file lists its tests under "Checks". For any change here: `npm run types`, the vitest files named for the files touched (always `comportements.test.ts` for a change in `shared/`), `node test/docs.mjs`; rendering tests (`but`, `npc`, `crepes`, `concert`, `densite`, `foules.mjs`, `t83.mjs`, `ab.mjs`) only after the owner's yes (`CLAUDE.md` §7).
