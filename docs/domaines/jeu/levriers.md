# Game: greyhound races on the Invalides esplanade (T1320)

Owner, 31 Dec: greyhound races on the Invalides, everything invented; players bet on dogs with funny names, with odds; a tiercé among ten dogs; the result is drawn first, with chances faithful to the odds, and the picture makes the suspense (overtakings, falls, "whatever is fun"). **Play money only** ("croquettes"), kept in the device: nothing is bought, sold or exchanged, and no race copies a real dog, track or bookmaker.

## The loop

One race every 100 s, the same for everybody (`HORAIRE`, from the wall clock): parade and bets 0 to 42 s, boxes, start at 50 s, 1.5 laps (382 m, 27.4 s, the finish in slow motion), result at 80.18 s (`RESULTAT`; the result card for whoever bet, the finish panel for the others), back to the kennel. On foot in front of the counter the shared use button reads PARIER (`ajouterUsageMonter`, no new button); QUITTER gives the control back at once.

## Rules in force

- **The draw comes first.** `partants(n)` gives ten dogs out of fifty-two, their strength and odds from the race number alone; `arrivee(n)` draws the finish by those same strengths (each place in proportion to the strength of those left); `ecrireCourse(n)` then writes a run whose finish is that one, always. Never change the run without the test "l'arrivée est celle qui a été tirée".
- **Odds** pay `RENDU` (92 %) of the fair price, rounded: win, place (first three), tiercé in order or not. On the tiercé tab each dog shows its win odds and its chance of a top-three finish (owner, 1 Jan: "total random" without them). A tiercé pays `PLAFOND` times at most. The odds change at each race.
- **Six scenarios dress the drawn finish, they never choose it** (`SCENARIOS`; owner, 1 Jan: "not a photo finish 100% of the time"): photo, pack, breakaway that holds, breakaway caught near the line, comeback from ten metres back (wins two times in three), duel. Photo finish about one race in five. Win margins go from a nose to 14 m.
- **The commentary says what is on screen**: a breakaway, a gap, a comeback are announced from the gaps measured in the written run (`raconter`), not at a fixed time; small talk gives way. Each event has two to seven phrases, used in turn (`PHRASES`), in ten languages.
- **Incidents never cheat the draw**: a fall, a pee, a wrong way, a sit-down only happen to dogs drawn last (8th to 10th); a stumble may hit a top-three dog, who recovers. A dog that falls always gets up and finishes: nobody is hurt.
- **Purse** (`obelisque.levriers.1`): 200 to start, stakes 10, 50, 100 or all, five bets per race; under 10 with no bet running, 100 are given. Bets settle once, by race number, even after a reload.
- **`shared/levriers.ts` is pure and deterministic**: two phones see the same race with no server message.
- **How to bet (T1490; owner, 2 Jan: too much "for insiders"):** a page over the bets says win, top 3, tiercé, the odds and the play money in five lines; the odds example is the next race's favourite, its real number. It opens by itself to who has no purse saved yet, until J'AI COMPRIS, and from the « ? » beside the tabs; the countdown stays in view. It must fit 568 × 270 without scrolling in the ten languages.
- **Result (T1372):** with a bet on the race, the common card (`cartes-resultat.md`): the race's gain (all my bets) against my best gain of one race before it, never an absolute record (no server board); the first three and my bets are its list, purse and next race below. A lost race is `echec` (no score). No bet: the finish panel, no card. `record` of the purse is the best gain of one **race** (`Regle.avant` keeps the value to beat); same saved format.
- The card is full, not short: the short form has no list for the finish and the bets. It covers the screen's QUITTER on a narrow phone, so it carries its own; it closes on quitting and when the next race opens. The countdown rewrites its own text only (`carte.detail`), every second from the start; nothing else is rebuilt. Record 0 (played, never won): no « Ton record 0 », the empty box says « Pas encore de gain » (`sansRecord`) and a first gain is « Premier record ». One croquette is singular (`unite1`, `levCroquette1`); Russian says « ед. корма » inside a sentence, « Корм: {n} » alone.
- **TV direction** (`levriers-vue.ts`, `choisirPlan`): boxes, side, front, high, incident, line, winner; VUE rides behind my dog. The view-opening rule is off while the TV is on (`viserSujet(…, false)`). Until T1373 the winner's camera followed him into the kennel: the dogs vanished in front of it. After `HORAIRE.retour` it stays outside (`rentree`); while bets are open the dog is framed to the right of the panel (`decal`).
- **No dog appears or vanishes in view**: they do it between the two curtains of the kennel (`CHENIL.rideau`, `rideaux`), which drop while the race runs through the tent.
- **A dog is one skin over a skeleton of 29 bones**, sculpted once at mount (`sculpture`), posed by `animer`: a planted foot stays where it is (the phase advances with the ground covered, `foulee`), the back folds and stretches, each part of the gait is joined gently. Never set a pose value in one step: go through `vers`.
- **The run is read as a curve** (`lire`, a B-spline), not point to point: at 20 points a second a straight reading jerks. The camera rolls with the pack and only catches up its offsets; both advance on the race clock, never on the frame.
- The game strips Three.js's own skeleton code from its shaders (`elague.ts`): a `SkinnedMesh` shows nothing. The dogs carry theirs (`squelette`), one row of a texture per dog.
- The decor hangs on the place `esplanade` through `completerZone`; it lives and leaves with it. Its solids are `solidesLevriers()`: no rail crosses the track. Both rails are vaulted, in and out (T1403, tag `zone-lice`, drawn heights), except where a stand is right behind; counter, board and stands block.
- **The stands (T1374; owner, 1 Jan: "un truc bien bien énervé")**: `TRIBUNES` in `shared/`, a big one from the boxes along the back straight, two small ones before and after the finish; always on a straight, since each has one box as solid. About 640 people (crowd bodies, farthest level; 48-triangle figures when the eye is more than `LOIN` = 32 m from the stand, without which the alley view cost 12 % more), each with two poses blended on the graphics card: calm, arms up. Four numbers a frame drive everybody (`U`: time, excitement, wave, its strength). Excitement follows the clock: low at the bets, a wave that goes round from one stand to the next, standing at the boxes, mad when the pack passes and at the finish.
- **Around the crowd**: thirty flags in the crowd's mesh, invented banners about the dogs, a giant unfolded banner as betting closes (TV shot `tribune`), coloured smoke and flame jets (one mesh of sprites), a drum that quickens, a horn. No real club, slogan or supporter group.
- Names, dogs and the counter clerk are invented; the owner picked the last twenty-two and keeps Couscous Boulette and Belle-Maman. A new name: no brand, no real person, funny, readable by a child.

## Files

- `levriers.ts` in `shared/` (track, stable, odds, draw, written run, clock, solids)
- `client/src/decor/levrier.ts` (the ten dogs in one mesh and one draw call: sculpture, bones, gaits, coats, numbered vests, the sausage lure), `client/src/decor/tribune.ts` (stands, crowd, banners, smoke and flames), `client/src/decor/levriers.ts` (track, rails, arch, kennel, counter, board, boxes)
- **Betting screen**: the ten dogs take the whole height of the panel, stakes in a column beside them. Stacked below the grid, they covered dogs 5 and 10 on a screen under about 330 px high (`node test/levriers.mjs` taps every corner at four phone sizes).
- `client/src/jeu/levriers.ts` (the race at each frame), `jeu/levriers-bourse.ts` (purse), `jeu/levriers-vue.ts` (screens, commentary, cameras), `jeu/actions/levriers.ts`, `audio-levriers.ts` in `client/src/`

## Checks

- `client/test/levriers.test.ts`: odds against 60,000 draws, order kept, suspense, incidents, no dog out of the track or through another, no jump over the 100 s, solids off the track, purse.
- `client/test/levriers-carte.test.ts`: the card of the real counter (won, lost, record, no bet), its closing, the record per race.
  The stands: on a straight, people inside their stand.
- `client/test/levriers-chien.test.ts`: skin on its surface, planted feet within 2 cm, no bone that jumps, no jerk in the run read at 60 images a second.
- `client/test/levriers.mjs` (step `levriers`): the real buttons, two bets paid, the next race, control given back, budgets. `COURSE=<number>` picks a race, an argument `47,53,60.5` the seconds photographed (`qa/levriers/`).

## Cost

Against the esplanade without the track (`ab-zones.mjs esplanade`, 6 pairs, software renderer): frame time −24 % at the counter (it hides the lawn), +1.7 % on the lawn, −3.6 % in the alley; 4 to 11 draw calls and about 39,000 triangles more, dogs included. In a race: 62 draw calls, 279,000 triangles at most with the stands (100,000 for the crowd); the stands alone cost +2.4 % of frame time at the counter, +4.1 % on the lawn, +0.5 % in the alley (the dogs: one call, 49,000 triangles, 18,000 when the eye is more than `PRES` = 28 m from every dog, `deLoin`).

## Known limits

- A purse saved before T1372 holds its best single bet as record, possibly below a race where several bets won: the first « Record personnel » may be generous once.
- The card covers 63 to 68 % of the screen at 844 × 390, 77 to 83 % at 568 wide: most of the winner's shot. Narrow screens (≤ 640 px) wrap the dogs' names in the list; low ones (≤ 290 px) shrink the card. Seen in Chrome (software rendering) at 844 × 390, 568 × 320 and 270, Arabic included; in portrait the game's « turn your phone » panel covers it. Not seen on a real iPhone.
- Other players' bets are not shown. Dogs can brush each other for a few frames (about 5 a race).
- The crowd casts no shadow. The stands are walls: nobody climbs them.
- Not tried on an iPhone.
