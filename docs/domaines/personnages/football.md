# Characters: football gestures (`personnages/football.ts`, match at the Parc)

The poses of the PSG – Arsenal match (T1401). Who plays which gesture and when: `shared/match.ts`; bodies and kits: `client/src/match/corps.ts` (`docs/domaines/jeu/match.md`). The layer contract is in `rendu.md`.

## Rules in force

- **`Pose.foot` at 0 changes nothing in Paris, to the bit.** With no gesture running or fading, each step returns on its first line. `football.test.ts` compares the bones with and without the layer.
- **A gesture is a table of keys** (`CLES`) on 39 channels (pelvis, chest, head, ankles, hands), joined by monotone curves, then followed by a two-bone solver per limb. The curves are baked at the first gesture played, never at page load; nothing is allocated per image after that.
- **One side is written, the other is its mirror** (`SEULS`, `PAIRES`): kicks with the right foot, falls to the left. `footK` above 0 falls to the player's left. A kick in motion uses the leg that is behind; at a standstill one person in four is left-footed.
- **The foot meets the ball at `CONTACT` (0.36 of the gesture)**, the value of `shared/match.ts`: change both or neither. A ball led at speed is farther ahead (0.035 m per m/s), and so is the foot.
- **The support foot is held in the world** from just before the contact until the body has passed it. Any change to that step must keep the slip under 1 cm in the test.
- **Changing gesture never jumps:** the gap of every channel is kept and faded in 0.16 s, so a tackle goes into the getting-up, a catch into the volley, and a gesture cut at any moment goes back to the run. The support foot, held in the world, is poured into the channels at that moment (let go at once, it jumped 52 cm).
- **No violence, everybody gets up:** tackle and dive have their own way up, played by `auSol` or, without it, by the fade of the gesture.
- **Nothing under the grass:** at the end of its step the whole body is raised by what is missing (`EPAIS`: body thickness round each bone). A layer that moves the body after `APPUI` + 0.5 must leave a playing gesture alone: `freinage.ts` does (`Pose.foot`), its braking step pushed a tackler's hand 2.8 cm under the grass.
- **`Pose.footV`** (0 to 1): a footballer's tight turn, which leans the whole body further into the bend. The match sets it, Paris never.
- **Joy and disappointment keep the stride** of who is running: only the arms and chest belong to the gesture.

## Limits

- At 60 images per second the fastest foot moves 26 cm in one image, relative to the pelvis, in a shot taken on the run: it is the length the simulation gives to the gesture (0.5 s).
- The hands do not follow the real ball, they go where the simulation holds it (0.32 m ahead, 1.15 m high). In the header and the volley the meeting depends on the simulation's timing.
- The fingers keep the hand pose of the body: no grip on the ball.

## Files

- `personnages/football.ts`: channels, key tables, choice of the variant, three steps (`FOOT`, `APPUI` + 0.5, `RACINE` − 0.5) and the turn (`VIRAGE` + 0.5).

## Checks

- `test/football.test.ts`: every gesture, side and four bodies, 60 and 120 images per second; start, end, cut at five moments, cut by another gesture; nothing under the grass; foot at the ball, support foot; falls and getting up; Paris unchanged to the bit, with a control. `MESURE=1` prints the figures without judging.
- `test/match-ballon.test.ts`: the ball. `test/t245-reprise.test.ts`: four football scenes, for the state per person.
