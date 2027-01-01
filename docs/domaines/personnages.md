# Domain: characters

**How to read this domain (T1124).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/personnages/histoire/<topic>.md` holds the trials, measurements, per-task limits and replaced versions, moved as they were: never read whole, searched (`grep -n T272 docs/domaines/personnages/histoire/*.md`). What people do and where the crowds stand: `comportements.md`. Actions between people as rules: `jeu.md`. Light and colour: `lumiere.md`. Draw calls, batches, warm-up: `performance.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force at the top ("Rules in force"), in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes, a topic not named below, a `.ts` of `client/src/personnages/` named in no "Files".

## What is in the game

Original people drawn at several levels of detail: ten built-in bodies (MakeHuman base, CC0) and, once the optional people pack has come, eight textured adults (Rocketbox, MIT) for players, the 36 pedestrians and the crowds drawn up close, with tinted hair, eyes at every distance, patterned tops, the player's jacket with its emblem, bags, hats, sunglasses, winter and festival clothes; light crowd bodies and silhouettes beyond; children in the zones; a dozen named characters with their props and bubble. They walk on a captured walk with planted feet, turn, brake and set off, stand with the weight on one leg and take stances, look, phone, eat a crêpe, take selfies, hold a balloon, talk in groups with gestures; they hug, punch with a closed fist, kick, swing a bat, stagger, fall on any side, get up, hold on the ground; they climb, vault and jump down by computed moves, skate, ski, ride and sit. Everything is a clip (Quaternius library, CC0) plus pose layers computed per person.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `people.ts`, `personnages/rendu.ts`, `couche.ts`, `registre.ts`, `raccord.ts`, `materiaux.ts`, `charge.ts`, pose-layer contract and order, levels of detail and their distances, body change and dissolve, `people.hand()` / `os()`, light on bodies | `docs/domaines/personnages/rendu.md` |
| `maintiens.ts`, `aplomb.ts`: standing stances, weight on one leg, small steps, idle | `docs/domaines/personnages/debout.md` |
| `attitudes.ts`, `foule-attitudes.ts`, `foule-parole.ts`: arms, feet and heads of the standing crowd, talk and turn-taking | `docs/domaines/personnages/attitudes.md` |
| `locomotion.ts`, `pieds.ts`, `cap.ts`, `freinage.ts`, `jambe-tenue.ts`, `marche-data.ts`, `tools/anim/`: walk, run, turns, braking, setting off, planted feet, heading | `docs/domaines/personnages/marche.md` |
| `emote.ts`, `regard.ts`, `telephone.ts`, `crepe.ts`, `selfie.ts`, `ballon.ts`, `visage.ts`: one-person gestures, gaze, held things, face | `docs/domaines/personnages/gestes.md` |
| `calin.ts`, `batte.ts`, `kick.ts`, `poing.ts`, strikes and reactions as poses, hands and fists | `docs/domaines/personnages/contacts.md` |
| `football.ts`: the gestures of the football match (pass, shot, tackle, dive, throw-in, joy), tight turns | `docs/domaines/personnages/football.md` |
| `chute.ts`, `ventre.ts`, `sol.ts`: stagger, falls on each side, lying, getting up, ground hold | `docs/domaines/personnages/chutes.md` |
| `escalade.ts`, `deux-os.ts`, `glisse.ts`, `trottinette.ts`, `selle.ts`, `assis.ts`, `foule-assis.ts`: climbing, sliding, rides, seats | `docs/domaines/personnages/escalade.md` |
| `paquet.ts`, `proches.ts`, `paquet-cache.ts`, `meches.ts`, `normales.ts`, `yeux.ts`, `proximite.ts`, `humans-data.ts`, `far-data.ts`, `yeux-data.ts`, `tools/humans/`: pack bodies, loading, masks, hair, faces, eyes, people against the lens | `docs/domaines/personnages/paquet.md` |
| `sosies.ts`, `motifs.ts`, `embleme.ts`, `accessoires.ts`, `tenues.ts`, `hiver.ts`, `bonnets.ts`: who wears what, patterns, the player's outfit, carried things, garment colours, winter and festival | `docs/domaines/personnages/tenues.md` |
| `tenue-heros.ts`, `tenue-fichier.ts`, `coiffe-heros.ts`, `tools/humans/tenue/`: the player's cloth outfit and hair strands | `docs/domaines/personnages/heros.md` |
| `tete-heros.ts`, `tete-fichier.ts`, `tools/humans/tete/`: the sculpted heads (player and pedestrians on a pack body), strands, expressions, adding a face | `docs/domaines/personnages/tete.md` |
| **Only to improve how people look** (faces, skin, hair, clothes, far pedestrians): choices made, dead ends, costs, remaining defects, next ideas. Not for a pose or a fix | `docs/domaines/personnages/synthese-graphismes.md` |
| `foule.ts`, `foule-*.ts`, `lots.ts`, `pieton-loin.ts`, `caches.ts`, `silhouettes.ts`, `enfants.ts`, `enfants-corps.ts`, `eclaircie.ts`, `ombre-public.ts`, `lampes.ts`: crowd bodies, batches, far pedestrians, children | `docs/domaines/personnages/foule.md` |
| `personnages/caracteres/`, `caractere.ts`, `jeu/allures.ts`: outfit, props, gestures, bubble and sound of a named character | `docs/domaines/personnages/caracteres.md` |

A file not listed: `grep -ln '<file>' docs/domaines/personnages/*.md`.

## Rules in force for the whole domain

- **Same rules for everyone** (`docs/regles/projet.md`): a pose, a reaction or a gesture is written once and plays the same on the player, a relayed player, a pedestrian and a crowd person drawn as a full person; nothing is keyed on who it is.
- **A new pose is a new file and one registration line** (`registre.ts`), a step at its order in `ORDRE`; no edit of `rendu.ts` for it. Per-person memory is declared (`Couche.etat`) so that it follows the person from one slot to another (`people.reprend`). Contract: `rendu.md`.
- **The simulation is never moved by a pose.** Layers read `Pose` (filled by `client/src/jeu/`) and write bones; what must be the same for both players of an action comes from `shared/`.
- **Nothing jumps:** every gesture, state change or level switch is sampled at every image, at 60 and 120 Hz (two images per simulation step), also interrupted and with the clock shifted by a few ms; tests bound the largest move per image of hands, feet and head. A layer that aims at a world point is in `cap.ts`'s lists (`marche.md`).
- **Every switch has a margin** (distance, rank or state) and both bodies of a swap show the same pose, tint and pattern: a GLSL text that paints people is shared by the near material and the crowd material (`MOTIF_GLSL`, `hiver()`, `teinteCheveux`, eyes).
- **No new draw call, material or program without its figure** (`performance.md`): people beyond the near level are drawn in batches (`lots.ts`); everything is in the scene and compiled at load, never created at first use; no `SkinnedMesh` (the build strips Three's skinning).
- **No vertex attribute is free on near bodies:** their dissolve uses 16 of the 16 WebGL guarantees; a new per-person value is packed into an existing attribute (`motifs.test.ts`; `tenues.md`).
- **Generated files are never edited:** `humans-data.ts`, `far-data.ts`, `yeux-data.ts`, `anim-data.ts`, `personnages/marche-data.ts`, `crowd-data.ts`, `foule-fin-data.ts`. `loin.mjs` always runs after `pack.py`.
- **Assets:** bodies are original or from the allowed libraries, notices kept; no real person, no brand, no mark on clothes (`docs/regles/projet.md`). Impacts are non-graphic; people always get up.
- **Judge at the game camera**, where a person 8 m away is about 20 px of head and hand; a close-up proves nothing. Captures with pack bodies need `node --import ./test/avec-paquet.mjs <script>`.

## Traps (symptom: rule)

- A hand or foot jumps for one image when a person leaves a crowd or changes slot: state not declared for `people.reprend`, or an array per person missing from the list of `t245-reprise.test.ts` (`rendu.md`, `foule.md`).
- A changed material shows nothing on far pack bodies: the `proche-*` and `foule-*` meshes are records, change the `lot-*` one (`foule.md`).
- A beard or dark triangle on a far face: a simplified level used the full mesh's normals (`paquet.md`).
- A garment reads as bare skin: tint too near a skin tone, `t371-peau.test.ts` (`tenues.md`).
- Feet slide when a standing person widens the stance: feet reach their width in the air or by a small step, never by `Ctx.large` alone (`debout.md`, `attitudes.md`).
- A hand misses a prop or a partner by centimetres: the layer is not in `cap.ts`'s lists, or it ran before the feet and heading (`marche.md`, `escalade.md`).
- A pose tuned on one body fails on another: per-profile tables fill lazily (`parProfil`); test on several pack bodies and on a fallback profile.
- `blob.test.ts` fails after a bake: `loin.mjs` was not run after `pack.py`; the eyes' checksum: `yeux.py` (`paquet.md`).
- A named character's hand floats above the table: every character stands on the same leg (`caracteres.md`).
- Fingerprints of `comportements` or `grimpe` move after a change to a post or a character: run them before pushing (`caracteres.md`).

## Known limits

- Hands have no finger bones: a closed fist and a relaxed hand, nothing closes on a rail, a strap or a prop.
- Expressions and real eyelids only on sculpted heads (`tete.md`): the standing crowd and people beyond 28 to 32 m have none (their heads are fitted to the sculpted ones, `foule.md`); hair is cards cut out by alpha test.
- Most poses are authored by eye and were judged on stills or strips in software rendering; frame time of most passes was not measured.
- **Nothing here was ever verified on a real iPhone** (list in `CLAUDE.md` §2); ASTC decoding and the emblem's shader were never run by WebKit.
- Limits task by task: "Limits" of each topic, then its history.

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/personnages/*.md`); `node test/docs.mjs` reads them all. Entry point and core: `client/src/people.ts`, `client/src/personnages/rendu.ts`, `couche.ts`, `registre.ts` (`rendu.md`). `client/src/personnages/menottes.ts` (handcuffs pose) belongs to `docs/domaines/comportements/police.md`; `skieur.ts` (ski pose, fall, figures) to `docs/domaines/jeu/bosses.md`; `grimpeur.ts` (climber's and jumper's pose) to `docs/domaines/jeu/arc.md`.

## Commands

The bake commands are in `CLAUDE.md` §6. `loin.mjs` always runs after `pack.py`.

## Checks

Each topic file lists its tests under "Checks". For any change to people: `npm run types`, the vitest files named for the files touched, `node test/docs.mjs`; a new pose also runs `t245-reprise.test.ts`. Rendering tests (`regression`, `anim.mjs`, `punch`, `kick`, `takedown`, `crepes`, `concert`, `demarrage`, `ab.mjs`) only after the owner's yes (`CLAUDE.md` §7).
