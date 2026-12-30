# Cars: debris — shards and pieces of a crash, obstacles, baked shade, pushing (`debris.ts`, `ecarterDebris` in `jeu/explosions.ts`)

What a crash throws on the ground. Particles: `docs/domaines/voitures/effets.md`. Which hit throws what, the lost wheel's choice: `docs/domaines/voitures/accidents.md`.

## Rules in force

- **Two meshes with fixed pools, one shader program, at most 2 draw calls and none at rest (T67, T69);** only the pool slots already used are drawn. 848 one-triangle shards, not instanced since T69 (the birth state is written for the three vertices; the tests' software renderer charges each instance), and 36 instanced pieces picking one of seven shapes in a shared geometry (hubcap, bumper strip, panel, shred, mirror, rubber strip and, since T126, a whole wheel: 72 triangles, `debris.roue`; 156 triangles per piece in all).
- **The CPU writes only at birth:** bounces with damping, rolling, fluttering and resting flat are computed in the vertex shader from the birth state. Opaque, sun term in the vertex shader, no shadow, a dithered fade over the last 1.5 s.
- **Never popped (T69):** a slot still alive is never overwritten. Debris lie 22 to 30 s; after each jet, the debris in the next 400 shard and 12 piece slots are dismissed with the fade (1.5–2.4 s), so at most 448 shards and 24 pieces stay on the ground; a debris with no free slot is not thrown.
- **Debris stop before obstacles (T117, B141):** at birth, the path of each debris seen from above (six chords for the rolling hubcap) must cross no static, no car at rest or under 2 m/s and nobody standing (`debris.obstacles`, fed by `jeu/explosions.ts`; what covers the point of impact does not count); else its momentum is halved, and after five halvings it drops in place. A point of impact inside a static is first moved out; a throw that would rest off the map is shortened. No per-frame work, nothing allocated per frame.
- **The wreck's wheel (T126, T132):** it rolls on an arc, slows and lies down like the hubcap; the car's speed carries it but never more than 8 m (`ROUE_M`); it reads what stands around it when it leaves, like every jet. A full pool refuses it and says so.
- **Debris in baked shade (T185, B141; `eclairage`, `debris.ts`):** the vertex shader reads the people's copy of the baked shadow layer once per vertex, at the ground point the sun ray reaches, and keeps only the ambient share there, cooled like the ground's shadow, without sparkle; in the sun the formula is unchanged. Nothing per pixel, same program for both meshes. **Outside the square** (far ground, zones) the layer does not exist: debris there are lit as in full sun (two `step` per vertex).
- **Paint colours:** debris follow `teinteProfonde` (`docs/domaines/voitures/peinture.md`).
- **Pushing resting debris (T221, B141; `pousse` in `debris.ts`, `ecarterDebris` in `jeu/explosions.ts`).** Anything moving faster than 0.4 m/s (me on foot, shared and AI cars, other players, pedestrians) shoves the resting debris it covers: a disc of 0.45 m for a person, the car's axis widened by its wheel-circle radius for a car; a car turning on the spot pushes too. The piece restarts from its exact resting place and orientation (read back from its birth state by the shader's own formulas; three shader modes, no attribute, mesh, program or draw call more), slides sideways and a little forward, turns and stops; its life and baked shade are unchanged.
- **A pushed piece never goes through** scenery, a resting car or a standing person, nor across a step of the ground of 2 cm or more (kerbs stop it).
- **Bounded:** at most 8 pieces tried per step, taken in turn (stuck pieces do not starve the others); someone standing on a top (above `MEME_H`) does not touch the ground's debris; nothing runs when no debris is alive; a push sends only the touched range of the buffer.
- **Debris are local to each phone.**

## Limits

- Height is not counted at birth (a debris also stops before a low block it could have flown over); what arrives after the crash, and moving cars, are passed through by flying or rolling debris.
- A piece still flying or rolling is not pushed; a car faster than the slide overtakes the piece; at the game camera the shards are small specks.
- The shade is the day's baked one, also at night; the dynamic shadow is not read.
- Frame time not measured for T185 (three texture reads per shard in the vertex stage) nor T221; debris in shade seen in vitest only.

## Files

- `debris.ts` (T67: shards and pieces thrown by a crash)

## Checks

One line per test; what each proves in full: `histoire/debris.md`, "Checks".

- `solides.test.ts` (T221, B141: resting debris moved by a walker and a car, 8 a step at most, none through a balustrade, orientation unchanged at the push, wiring read from source).
- `node test/t69.mjs` (T69 crash effects: frames at the game camera and close-ups in `qa/t69/`, outside Git (`node test/t69.mjs <page> avant` only captures, for a before/after sheet); a light hit seen from the driver's seat spreads at least 1.5 times the car's width on screen and stays under the struck car's roof, no flame for light and medium hits, engine smoke after 0.3 s, fireball gone within a second) …
- `epaves-t126.test.ts` in vitest (T126: the lost wheel is one of four, the most damaged corner, the same for the same damage; every baked wheel of the mid, far and hull levels is marked and the shader's rule folds the right one, whole and alone, nothing for a wreck with four wheels; the real fleet built without a browser: the wreck state reaches paint, glass, trim, mid, far and hull) …
- `voitures-t185.test.ts` in vitest (T185, B412: mid rim darker at the hub than at the edge on both sides with the same 120 vertices, its mean within 20 % of the far rim, no wheel vertex inside the glazing rule; one baked tint per pane at the mid and far levels and on the hull, each inside the rule; 16 rail triangles on the SUV's mid level only, facing out, on the near rails' line) … Also: `decor/ciel.ts`, `ombres-t185.test.ts`.
- Also: `solides.test.ts` (T117: debris against a balustrade, from inside it, and against a body; T132: the wheel of a wreck against a wall and a body), `dommages.test.ts`, `explosion.test.ts`, `voitures.test.ts` and `sim.test.ts` in vitest.

History, measurements and replaced versions: `histoire/debris.md` (search it, do not read it whole).
