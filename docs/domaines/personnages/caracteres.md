# Characters: look of a named character (`personnages/caracteres/`, `personnages/caractere.ts`, `jeu/allures.ts`)

How a named character (`docs/personnages-memorables.md`; conduct: `docs/domaines/comportements.md`, "Caractères") gets his outfit, props, gestures, bubble and sound (T856b). The drawing follows `Caractere.rang` at every frame, never a fixed pedestrian. Example to copy: the waiter, `personnages/caracteres/serveur.ts`. Per-character decisions (concierge, chair attendant, influencer, pigeon lady, lady on the bench, bookseller, officer, cyclist, taxi, valet), their costs and limits one by one: `histoire/caracteres.md`.

## Rules in force

**Recipe: one file and one line.**

1. `client/src/personnages/caracteres/<nom>.ts` exports an `Allure` (`allure.ts`); one line in `ALLURES` (`registre.ts`). Nothing else to edit: `jeu/allures.ts`, `objets.ts`, `bulle.ts` and the pose layer `personnages/caractere.ts` know nobody by name.
2. `habit: Habit`: `corps` (pack model by rank), `profil` (body without the pack), `coiffure` (rank in the model's `cheveux` list of the pack manifest), `haut`, `bas` (linear RGB), `motif` (code of `motifs.ts`). **Put on or off only when that person is out of the camera's view or has never been drawn**; it also removes the bag and glasses.
3. `gestes`: one `Geste` per number his conduct uses. `p` arrives at zero. `droite` / `gauche(p, x, y, z, coude, vrille, flex)` put the wrist in metres in the body's frame for a 1.75 m body; `buste`, `tete`. **Do not blend:** the layer smooths from one gesture to the next and caps the speed of the hands; it gives way to hugs, blows, falls and vehicles. Crouching or kneeling (T859b): `jambes(...)`; the ankle is raised by itself so that no part of the foot goes below the ground, and the layer gets up less fast (`RELEVE`) when a hug or blow cuts it. Aiming: give the look a `vise(c, p, s, out)` that writes a world point; the gesture receives it in the body's frame with `cas`.
4. `objets(a: Atelier)`: called once at load, returns what places the props at every frame. `a.objet(geometry)` (vertex colours) gives an `Objet`; `poser(m)` with a **world** matrix draws it for this frame, not calling it hides it. In the hand: `k.main(...)`; on a body: `k.os(b)`; on the ground or a table: the matrix of that place, a pure function of the gesture and its age (`placeTasse`, `serveur-regles.ts`). `a.vetement(...)`: a grid sewn again on each new body from its own measures and bent by its bones. Hats: `coiffes.ts`; coat pieces `pan` and `manche`: `coutures.ts`.
5. `son(geste, volume)`: called when a gesture starts within `portee` (14 m by default; bell 26, whistle 34).
6. Lines come from `PHRASES`, painted at load by `bulle.ts`: 30 characters on two lines at most.
7. Tests: copy `client/test/caracteres-allure.test.ts` (hand on the prop for several pedestrians, hands without a jump at 60 and 120 Hz, one gesture per number).
8. **Before pushing run `comportements` and `grimpe`** (their fingerprints move with any of the first six posts: T858b turned CI red) and the guards that read the sources: `garde-boucle`, `jeu-domaines`, `hypot`, `motifs`, `t123`, `t245-reprise`, `t390`, `t258`, `t295`, `sosies`.

**Decisions that hold for every character.**

- **One plain mesh, `caracteres`, for every prop of everybody**, each vertex reading its matrix in a small float texture. **Never a `SkinnedMesh`:** the build strips Three's skinning code from the shaders (`docs/domaines/performance.md`), it draws nothing. Drawn up to `OBJETS_D` (90 m, 4 m margin), hidden when nobody placed anything, sent only when a played character or a post with something left on it is in view (`dansLeChamp`, T870b). No cast shadow. Self-lit parts are vertex colours above 1: no light, no call.
- **Every character stands on the same leg** (`APPUI`, through `Pose.maintien`): with each pedestrian's own stance the hand stopped 15 to 20 cm above the table.
- **Bubble:** mesh `bulle-caracteres`, one quad in screen space; `placer` keeps it off the edges and interface corners (`COINS`), then beside the head.
- **Leaning back** (`recul(p, m)`) moves the whole trunk, pelvis included, and keeps both ankles (`jambe-tenue.ts`, shared with `freinage.ts`); moving every bone but the pelvis tore the clothes at the waist.
- **What stays without him:** `fixes(a)` places props by the post (it receives `(c, dt)`), so they do not vanish when he is culled. **What he leaves on the ground:** `sol(scene)`, one mesh of its own created at load (the washed doorstep `seuil-lave`, `gardienne-sol.ts`: no render target; drawn within `SOL_LAVE.loin`, faded before).
- **An arm raised in one gesture must be held in the resting one too:** released then taken back within a few images, the hand jumped 13.6 cm in one image.
- **Props only on the requested pack body** (`habille`); captures need the pack: `node --import ./test/avec-paquet.mjs <script>`.
- **A skirt has a computed radius** (`rayonJupe`), not the measured hips (hanging hands leaked into the measure); its back seam gives both legs equal weight.
- **A seated character's arms** are applied at `ORDRE.TENUE + 1.5`, after the seated pose of `assis.ts`; `poseLever` (`jeu/vie-zones.ts`) does not erase a character's seat. **A character's bike** is drawn by `jeu/velo-caractere.ts` with the park rides' mesh and the pose of `selle.ts` (`PIED_A_TERRE`, `A_COTE`, `Pose.lacheG/lacheD`); no second bike or scooter model.
- **Furniture of a post** goes in the ornaments mesh (`decor/terrasse.ts`), not in the props: no call.
- **A gesture that must read on a phone** (T933): at the game camera a person 8 m away is about 20 px of head and hand. Play it under 6 m, facing the player, beside the trunk or on a plain background, held 3 s or more, swings slower than 5 rad/s, prop enlarged 1.4 to 2.1 times while shown. White gloves and kepi made the officer read at 15 to 20 m (T869b). **Never a dark object at the end of an arm stretched towards someone:** at 20 px it reads as a weapon (refused; `docs/regles/projet.md`). Judge on a capture with the player where the conduct really fires, never a close-up.
- **Cost rule:** 0 call and 0 triangle at the obelisk with nobody in view; one call near a played character; aim at 1,000 triangles of props per character (figures per character in the history).

## Limits

- Hands have no shape: a raised finger, a counting hand or a glove is a prop; hands are near what they hold, not closed on it.
- Props stop nobody (suitcase, tripod); shape and outfit do not fit a child; without the pack outfits are plain. From straight behind the player hides part of the character; his bubble can cover the player's emote bubble.
- Several sounds were never listened to (whistle, mop, bucket, ticket). Several scenes were seen posed, not in their real conduct. Night makes dark outfits hard to find. Never on an iPhone.
- The full list, character by character: `histoire/caracteres.md`.

## Files

- `personnages/caracteres/` (T856b, "Look of a character"): `allure.ts` (types and gesture tools), `registre.ts` (`ALLURES`), `objets.ts` (common mesh), `bulle.ts`, `serveur.ts`, `serveur-regles.ts`, `coiffes.ts` (hats), `touriste.ts`, `boulistes.ts`, `taxi.ts`, `taxi-regles.ts`, `voiturier.ts`, `voiturier-regles.ts`, `influenceur.ts`, `pigeons.ts`, `coutures.ts` (coat skirt and sleeves), `gardienne.ts`, `gardienne-regles.ts`, `gardienne-sol.ts` (wet doorstep and footprints), `chaisiere.ts`, `chaisiere-regles.ts` (ticket ribbon, skirt), `dame-banc.ts`, `bouquiniste.ts`, `cycliste.ts`, `agent.ts`, `agent-regles.ts`, `gants.ts` (white gloves, shared with the valet); `personnages/caractere.ts` (pose layer: `Pose.carac`, `geste`, `gesteT`); `jeu/allures.ts` (each frame), `jeu/velo-caractere.ts` (the cyclist's bike).
- `personnages/jambe-tenue.ts` (T858b: an ankle that stays while the pelvis moves)

## Checks

One line per test; what each proves in full: `histoire/caracteres.md`, "Checks".

- vitest `caracteres-allure.test.ts` (T856b: hand on the table for seven pedestrians, jumps of hands and feet at 60 and 120 Hz, outfit and hair, distance margin, cup, bubble)
- vitest `caracteres-allure-taxi-voiturier.test.ts` (T858b, T860b: jumps at 60 and 120 Hz, trunk back with ankles still, 3 cm off the metal, hand through the window, roof light green, red or absent, hat returned)
- vitest `caracteres-allure-gardienne-chaisiere.test.ts` (T865b, T871b: jumps at 60 and 120 Hz, pole through both hands and mop on the ground or the footprint, seated on the bucket, doorstep distance margin and drying, ticket in front of a seated face, ribbon length and dragging)
- vitest `caracteres-allure-cycliste-agent.test.ts` (T866b, T869b: hands on the bar and feet on the pedals, foot on the ground when stopped, hand on the pushed bike, bike left behind when hugged, jumps at 60 and 120 Hz, STOP arm, one sound per `klaxons`, baton, pad and ticket)
- vitest `caracteres-allure-dame-bouquiniste.test.ts` and `caracteres-allure-t870.test.ts` (T933: raised hand never past 0.9 of the arm's length nor 0.42 m in front of the shoulder, seated or standing; glasses never leave the head, fingers on them at both ends, no jump even interrupted at 60 and 120 Hz, height of the taps; counting hand beside the face, one finger per bird, closes when cut)
- vitest `caracteres-allure-t857.test.ts` (T857b, T859b: hand on the jack at every distance of the conduct, feet, knees and head above the ground, jumps at 60 and 120 Hz, map turned a real quarter, upside down, never flat, suitcase, boules, tape)

History, measurements and replaced versions: `histoire/caracteres.md` (search it, do not read it whole).
