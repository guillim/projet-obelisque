# Game: the snow of the Butte (`jeu/neige-butte.ts`)

T1254. A hidden winter of the place `butte`, on this phone only. It is **not a world** (`Monde`, `GEL.ailleurs`): the zone stays open, the square stays in daylight, nothing goes through the network.

## In the game

- **Hidden skis.** Skis and a woolly hat lean on the wall of the lower funicular station that turns its back to the stairs (`SKIS_CACHES`, u -37.7, v -5), a little snow under them, in summer. Nothing on the map nor in the README. A walkable grass passage was added there (`airesNeige`); it is reached from the low square, west side, not from the lawn. Within 1.6 m the context button reads PRENDRE LES SKIS; same spot in winter, REPOSER LES SKIS.
- **Fade** of 3 s behind a white veil, card `HORS-PISTE` / `INTERDIT, BIEN SÛR`. Leaving the place by the map, or going 12 m past its edges, brings summer back at once.
- **Grey day** (`JOUR_GRIS`): the scene's own sun, sky light, fog, sky map and shadow, snapshotted and restored; no new light.
- **Snow is painted**: a twin geometry shares the buffers of the summer one and only replaces `color` (white on what faces the sky, `COUCHE`; risers 70 %, so steps can still be guessed) and, on stone, `aLocal` (no joints under snow). Leaves are frosted the same way (`GIVRE`: the leaf atlas has almost no blue; more blue shows compression noise). The ground is a `variante` of the square's. No shader program is created.
- **The run** (`decor/neige-butte-piste.ts`): heights from `altitudeNeige(u, v)`, a vertex row at every knot of `PROFIL`; orange nets, straw bales, start gate, sign « Interrompu : neige » at the funicular. Cabins and carousel stop (`figerMobiles`).
- **On foot.** Off the run, snow is paint: ordinary ground, ordinary collisions. **The run is closed to walkers**: one full solid from v -21.5 to 144.5, 0.6 m wider than the run on each side (`poserNeigeButte`); whoever stands there when it falls is pushed out sideways. Flying things meet it in 6 m sections at the height of the snow. The skier (T1253) must not call the walker's collisions. The two passages across the hill that cross the run are closed too: go round by the bottom or the top.
- **Passers-by** standing in the run are hidden in winter (`cacherPassants`, `jeu/vie-zones.ts`), then return like any distant one.
- **Skis on the shoulder** of the player, held in the resting pose of the bat; a real bat or a gesture comes first. Other players do not see them. `sendNpc` is muted (`setNpcMuet`).

## Cost (T1254, software renderer; frame time not measured)

- Place alone, upper bound with the whole winter in one view: 30 calls of 40, 56,521 triangles of 60,000, 20.2 MiB of textures of 24 (summer: 25, 48,111, 19.9). The test recomputes it.
- Whole frames: 133 programs in summer and in winter (figures taken before the police; with the police not measured); 266 geometries and 169 textures in summer, at most 285 and 175 in winter, 266 and 169 again after. Low square: 41 calls and 66,953 triangles in summer, 47 and 77,881 in winter; parvis in winter 46 and 85,801.
- Page: + 20.0 kB raw, + 8.1 kB gzip.

## Interface (for the guards, T1252, and the ski, T1253)

`jeu/neige-butte.ts` imports nothing: any module of `jeu/` may read it.

- `enNeige()`: winter is in place. True from `debut` to `fin`.
- `neigeButte.phase`: `'ete'`, `'tombe'` (fade in), `'hiver'`, `'fond'` (fade out); `neigeButte.voile`: opacity of the white veil. Read only.
- `brancherNeige({ preparer?, debut?, fin? })`, once, when the module loads. `preparer` is a generator that builds what the module draws, slice by slice, before winter shows (never at the first gesture); `debut` runs under the full veil; `fin` runs just before summer comes back, **also when the fade in was cut short**: it must give everything back and accept that `debut` never ran. Entry in order of registration, exit in reverse.
- `demarrerNeige()`: 3 s fade. `arreterNeige()`: 3 s fade; `arreterNeige(true)`: at once (the player left the place). Each returns false when there was nothing to do.

- `surEpaule()`, `mettreSurEpaule(on)`: the skis on the shoulder; the ski task takes them off while skiing. Back to true at each winter. Reposing them needs them on the shoulder.
- `shared/neige-butte.ts`, pure: `MANTEAU` (extent), `dansManteau(x, y)`, `poserNeigeButte(on)` (the solid of the run; the ski task may lift it).

## Limits

- Frame time and heat on a phone: not measured. Building the winter is sliced over the fade; its longest slice is not measured on a phone.
- A walker cannot step on the run at all, not even to cross it.
- The panorama of Paris roofs stays without snow, and so do the lamps and railings.

## Files

- `jeu/neige-butte.ts`: the state, the fade, the subscribers.
- `jeu/neige-butte-vue.ts`: veil, card, button, skis in hand; `jeu/actions/neige-butte.ts`: registration.
- `decor/neige-butte.ts`: paint, grey day, return to summer; `decor/neige-butte-piste.ts`: run, nets, bales, gate, flakes, skis.
- `neige-butte.ts` in `shared/`: where the skis are, the passage, the solid of the run.

## Checks

- `test/neige-butte.test.ts` (no browser): order of the subscribers, winter set under the full veil, exit at any moment, bounded wait.
- `test/neige-butte-lieu.test.ts` (real pack, no browser): skis reached on foot, run = the skier's surface, closed in winter and free in summer, summer returned identical twice and after a cut, budgets, zero allocation per image, nobody left in the run.
