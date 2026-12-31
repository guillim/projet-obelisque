# Game: sounds of bodies (`audio.ts`, `audio-corps.ts`, `guet.ts`, `jeu/sons.ts`)

Footsteps, falls, murmur, and strikes heard from afar. Concert music and the night's techno: `comportements.md`, `docs/domaines/jeu/nuit.md`. Crash sounds: `voitures.md`.

## Rules in force

- **Observed, not wired into the actions (T116, B1):** `guet.ts` looks at each drawn person after the frame; one rule covers every body and every cause, and `pas.ts`, `calins.ts`, `shared/peds.ts` are untouched. `guet.ts` has no audio and no rendering.
- **Footsteps:** mine and those of the two nearest walking people under 12 m (pedestrians, other players, walkers of the ambient crowd through `voirFoule`, B293: not one voice more), when the drawn foot touches down (stride phase `people.foulee`: 0.05 of the stride walking, 0.11 jogging and running, and half a stride later), with a different tone on the road, the pedestrian half-square and the raised slabs. Each half stride counts once; once a person stops, one last step at most.
- **Falls:** a soft thump when anyone reaches the ground (lying above 1.2 rad AND back on the ground; again only after the tilt went back under 0.6). A ground takedown has its own thud and is muted here.
- **No sound for** a jump of more than 1.5 m in a frame, a gap over 0.3 s or a person not drawn the frame before.
- **Murmur:** grows with the people drawn within 14 m, level (people/30)^0.35, quieter in a car.
- **Voices (`audio-corps.ts`):** 4 for steps, 2 for falls and the murmur, created once at the audio unlock; afterwards only gain ramps: **no node is created per sound**, the oldest voice is reused. Gains: step 0.23 (0.37 running; road ×1.25), fall 0.3 (noise up to 900 Hz over a 68–77 Hz sine), murmur 0.12.
- **Strikes and takedowns between others (B292, T173):** full up to 2 m from me, fading to silence at 25 m (`porteeCoup` in `guet.ts`, `deLoin` and `sonDe` in `jeu/coups.ts`): punch, kick, stamp, miss, takedown rush, the thud of a broken hold. Mine, and my car's hits (`audio.ts`), are unchanged.

- **Engines (T1224, `audio-moteur.ts`; owner: the old sound was « pourri »):** five engines (`MOTEURS`: car, single-seater, race bike, motocross, quad), each two loops computed on first use, off throttle and full throttle, built from its cylinders' firing times, exhaust resonances and breath; the playback rate follows the engine speed. A gearbox with hysteresis gives that speed (`pasRegime`: one gear at a time, throttle cut 0.13 s, no hunting at a held speed). No node is created while driving. Not real makes' sounds: original synthesis.

## Limits

- **Nobody has listened to it:** levels and tones are chosen without hearing them and tested on a fake audio context only.
- The nodes run at gain zero all the time (audio thread, not measured on a phone).
- Concert spectators have no steps; no footsteps of others while I drive; no water or grass sound.

## Files

- `audio.ts` (synthesised sound and concert music), `audio-moteur.ts` (T1224: the engines)
- `audio-corps.ts` (T116: the footstep, fall and murmur voices), `guet.ts` (T116: when a foot lands or a body reaches the ground; no audio, no rendering), `jeu/sons.ts` (T116: shows the game's people to the watcher after each frame, counts the murmur)

## Checks

One line per test; what each proves in full: `histoire/sons.md`, "Checks".

- `sons.test.ts` and `sons-jeu.test.ts` in vitest (T116: fake audio context; voices bounded, no node per sound, mute; no sound for a teleport, a pause or a takedown; on the really posed body every footfall has its step within 30 ms, 17 ms measured at worst at 1.4, 3 and 6 m/s on two profiles; 1.2 to 6 m/s at 60 and 120 Hz, gait changes, stops and starts: one step per half stride, shortest interval 225 ms) … Also: `shared/peds.ts`.
- `moteurs-t1224.test.ts` (loops without a click or saturation, firing rate, gears up and down one by one, no hunting, no node while driving, silence).
- `sons-coups.test.ts`, `coups-jeu.test.ts` (the real `jeu/coups.ts`), `sons-foule.test.ts` (B292, B293).

History, measurements and replaced versions: `histoire/sons.md` (search it, do not read it whole).
