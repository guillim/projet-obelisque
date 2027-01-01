# Climb of the Arc: history (`jeu/arc.md`)

- **REMONTER removed (T1287, owner, 31 Dec).** The jump card offered a way back up to the terrace; it now has QUITTER only: jumping again means climbing again.
- **One resume per climb (T1292, from the review of PR 492).** A page hidden during the run-up or the fall put the jumper back at the edge every time (T1284), so switching apps replayed the jump without end after a single climb.
- **The wide field stayed (T1292, browser check).** A second hidden page during the fall stopped the game without the fade, so `filmer()`, the only place resetting the fall's +12°, never ran again: 72° on the ground instead of 60, still there 50 s later. Same path for a move by the map or the server and for DESCENDRE, which also kept the Arc camera for the next climb's entry. The reset moved to `sortie()`.
- **Figures moved out of `jeu/arc.md` (T1292, size cap).** Change from the climb camera to the terrace one: 0.18 m a frame at most, 0.54 before the slowing (T1285).
- **QUITTER removed (T1293, owner on the live version).** "Brought back to the start of the climb" after a jump. Main cause, found by the browser run: the obstacle crossing of `shared/escalade.ts` ran while the Arc held the player. It read the Arc's height as a roof, called `lacher()` and armed a way down to the ground where the climb began; the Arc rewrote the place at each step, so it played once free (18 m in 2 s, stick ignored). Second cause, smaller: `sortie()` left `footYaw` at its terrace value. The first diagnosis (view only) was wrong: 200 simulated jumps did not go through `jeu/pas.ts`. Now `escalader()` is closed and emptied while `arcTient()`.

- **Summit moved (T1294).** Block and dome on the terrace, walkway around it; positions in `shared/arc.ts` changed with it, and the walk to the stand goes round the block.
- **Terrace eye and card (T1384, review of PR 539).** The eye, 4.2 m behind, could go down to 0.86 m and sat 1.22 m under 1.53 m of stone 8 m east of the centre. First floor: `plancherToit`, widened for a lowered view (`baisse`). The card waiting behind the map showed between the map closing and the teleport's move.
- **Stair pavilion again (T1385, review of PR 540).** The widening of T1384 was full only at -0.1 rad: near plane in the roof around the rest view (1,763 of 562,192 rest poses, flag included), and the floor jumped 0.63 m in one frame on a quick gesture, 82 m/s on a half-turn against the block. Now the floor ignores the pitch, the 3.4 m target over the hut is gone (a step of 2.5 m in the target when the view was low), and `horsPierre` limits the vertical speed: at most 12 m/s on the gesture itself, 6 m/s on a half-turn, no pose in the stone.
- **Holes closed (moved out of `jeu/arc.md`, T1283, pack `etoile` v13):** tops of the four pedestals (5.9), of the impost (22.25), of the architrave (34.9), of the cornice (40.75 to 41) and of the crown moulding (49.0), drawn above a camera height of 5.5 m.

- **Shader programs (moved out of `jeu/arc.md`, T1285):** instanced marks and bags because the scenery has its smooth vertex-colour program in instances only; a plain mesh linked three more.

**Task table (moved out of `jeu/arc.md`, T1293, size cap).**

| Task | What | Files |
|---|---|---|
| T1281 | the rule, its robots, the server's height | `shared/`, `server/` |
| T1282 | poses, parachute, holds, sounds | `personnages/`, one drawing file in `jeu/`, one `audio-` file |
| T1283 | the terrace and Paris seen from 50 m | `tools/lieux/`, pack `etoile`, `zones/` |
| T1284 | steps, buttons, cameras, gauge, altimeter, card, texts; whole loop played once | `client/src/jeu/` |

## Budgets

- On the ground nothing changes: what belongs to the climb and the top is created at load, hidden, and shown only near or above. No full-screen pass, no new light.
- From the foot to the top: at most 60,000 triangles for the place in the worst direction, the city included (T1285, `docs/lieux/moteur.md`; player and sky come on top), and 150 draw calls; at most 1 extra texture of 512.
- Cost on the wall: at most 4 extra calls.

## Limits

- If the groups of the Arc are redrawn, `arc-relief.ts` must be redone: the mesh check fails first.
- Played by a script through the real buttons, at 844 × 390 (T1284), never by hand or on a phone.
- Sounds not heard. In the landing roll the seated frame floats slightly above the ground.
- The lines vanish when the jumper rolls or is under the cloth; the canopy does not collide with trees or walls.
- **Tag game kept as is (owner, 31 Dec):** a « chat » up there cannot touch the ground players; no rule passes the role after a delay.
