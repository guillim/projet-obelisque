# Game: the snow of the Butte (`jeu/neige-butte.ts`)

T1251. A hidden winter of the place `butte`, on this phone only. It is **not a world** (`Monde`, `GEL.ailleurs`): the zone stays open, the square stays in daylight, nothing goes through the network.

## Interface (for the guards, T1252, and the ski, T1253)

`jeu/neige-butte.ts` imports nothing: any module of `jeu/` may read it.

- `enNeige()`: winter is in place. True from `debut` to `fin`.
- `neigeButte.phase`: `'ete'`, `'tombe'` (fade in), `'hiver'`, `'fond'` (fade out); `neigeButte.voile`: opacity of the white veil. Read only.
- `brancherNeige({ preparer?, debut?, fin? })`, once, when the module loads. `preparer` is a generator that builds what the module draws, slice by slice, before winter shows (never at the first gesture); `debut` runs under the full veil; `fin` runs just before summer comes back, **also when the fade in was cut short**: it must give everything back and accept that `debut` never ran. Entry in order of registration, exit in reverse.
- `demarrerNeige()`: 3 s fade. `arreterNeige()`: 3 s fade; `arreterNeige(true)`: at once (the player left the place). Each returns false when there was nothing to do.

## Files

- `jeu/neige-butte.ts`: the state, the fade, the subscribers.

## Checks

- `test/neige-butte.test.ts` (no browser): order of the subscribers, winter set under the full veil, exit at any moment, bounded wait.
