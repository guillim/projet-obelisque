# Result cards of the mini-games (T1360, T1371, T1372)

The common model of the card shown at the end of a mini-game: my score against the **absolute record** (best of all players, with the pseudo). Read `interface.md` and `langues.md` too. **Every mini-game with a final score uses it, and a new one must** (owner, 1 Jan: the style is approved).

## Rules in force

- **One component, data only:** `montrerCarte(resultat, { boutons, compacte, toucher })` returns `{ el, maj, fermer }`. A game never writes layout or CSS for its card; a need the data cannot express is added to `Resultat` for every game.
- **The obelisk is the gauge:** gilded tip = absolute record, « Toi » = my level. Higher is better: score / record. Lower is better: record / (record + 4 × lateness), so that a few per cent already show.
- **Order of reading:** score, record beside it, verdict and gap, then my own record and details in small, then the buttons.
- **Data (`Resultat`):** `jeu`, `lieu` (street plaque), `mesure` (`points`, `temps`, `hauteur`), `sens`, `score`, `legende`, `unite`, `unite1` (the translated word of a `points` unit other than « pts », and its singular: croquettes), `sansRecord` (`perso` only: what the empty record box says instead of « Première partie »), `absolu` and `perso` **as they were before this run**, `echec`, `sceau` (round seal: medal, note out of 100, race rank), `details` (3 or 4), `classement`. Labels come already translated.
- **The gap is computed on the displayed values** (points 1, seconds 0.01, metres 0.1): equal on screen is a tie.
- **States**, first match wins: `rate` (never a record, whatever the score), `perso` (`absolu: 'perso'`: no common board for this game, so the tip is my own earlier record, named as mine; an absolute record is never announced), `inconnu` (offline, no answer: the card never claims an absolute record), `premier` (empty table), `egal`, `absolu`, `pres` (level ≥ 0.95), `loin`. A beaten personal record replaces the title of `pres`, `loin` and `inconnu`.
- **Absolute record beaten is the great moment:** the whole card turns to blue enamel and gold; nothing else uses that look.
- **A list that overflows keeps its finger drag** (`touchmove` stopped at the list): `input.ts` cancels every drag on the page, so no card list scrolled by finger before T1372.
- **A running figure (a countdown) goes through `carte.detail(i, valeur)`:** that text alone changes, the list keeps its scroll and the entrance goes on.
- **`maj` rewrites the open card** (record arriving late, rival finishing): the list keeps its scroll, the buttons stay awake, the entrance is not replayed unless the record turns out beaten.
- **Buttons** act on `pointerdown`, sleep 600 ms (`ATTENTE_MS`), at least 44 px high; one `principal` (replay), the others outlined. The `click` the page sends when the finger lifts is swallowed (`avaler()`): it would hit the menu the button has just opened.
- **Short form (`compacte`):** top of the screen, lets every touch through, no button, no ranking. The game closes it. `toucher` makes the rectangle of the card alone touchable (the Arc: a touch closes it); everywhere else the touch goes to the game. The card of the lap and the stars also closes when the plan opens, on a teleport and on leaving the car, like the Arc's; the lap's hides the lap line (`#lap`, same records, half covered in landscape) while it shows.
- **Who shows what:**

| Game | Call | Form | Compared with |
|---|---|---|---|
| Pigeon | `conclure()`, `jeu/pigeon-vue.ts` | full | board (`noterJeu`) |
| Grand Prix | `montrerArriveeGp()`, `jeu/gp-record.ts` | full, ranking | board, best lap of the race |
| Stadium (ski, biathlon, speed skating) | `montrerArrivee()`, `jeu/stade.ts` | full, ranking | board |
| Bumps run of the Butte | `montrerNote()`, `jeu/descente-vue.ts` | full, note /100 as the seal | board, time |
| Jump from the Arc | `ecrireNote()`, `jeu/arc-vue.ts` | short, closed by a touch | board (`noterJeu`), **lowest wins** |
| Lap of the square, 14 stars | `suivreCarte()`, `jeu/hud.ts` | short, 6 s | board |
| Greyhound races, only with a bet on the race | `ecrireBilan()`, `jeu/levriers-vue.ts` | full, finish and my bets as the list, one button (QUITTER) | `perso`: best gain of one race |
| Football match at the Parc | `conclure()`, `jeu/match-entree.ts` | full, shots, possession and passes as the list, final score as the seal | `perso`: best goal difference, never a defeat |

- **Only boards the server keeps give an absolute record.** Pigeon and Arc (T1370, `noterJeu` in `jeu/records.ts`) keep `'perso'` until the server of this visit announces `pigeon-1` / `arc-1` (older server, no answer); on an empty board a score outside the bounds is not « premier ».
- **Compare with the record of before:** `avant()`, `faceA()` and `noter()` of `jeu/records.ts` read it before the new time enters the phone's copy. A run without a valid trace that would beat the board is shown `inconnu`: the server will never have it.
- **No record beaten without an answer of the server during this visit** (`envois.connu()`): the board kept from another visit shows a record my time does not beat, otherwise the card says `inconnu`, never `absolu` nor `premier`. Grand Prix: the answer must come before the end of the first lap. What is sent does not depend on this.
- **The pseudo is asked once the card has gone** (`noter(…, true)`, then `envois.relancer()`): its panel covers the card. Never on a restart, over the lights or the start. Stadium and Butte keep a flag (`dette`), read at each step: asked once the player is really out, whatever the way (menu closed, QUITTER in a race, area or season left, released by the police). Pigeon: on leaving the game (`sortirPigeon`). Arc: when the short card closes, not when it closes because I climb again.
- **Nothing is created during a round:** the card is born at the end, and its style with the first card.
- **Forbidden:** `backdrop-filter`, endless animation, animating anything but `transform` and `opacity`, external font or image, emoji, `innerHTML` with a value (pseudos go through text nodes).

## Limits

- Its texts are in `jeu/textes.ts`, ten languages, not proofread by native speakers.
- Grand Prix: the three best laps of the board are no longer on the results; stadium: nor are the faults of each rival.
- At 320 × 568 the ranking shows three lines at a time and scrolls.
- Three measures only.
- Seen in Chromium on Linux only.

## Files

- `jeu/carte-resultat.ts` (`lire()`: pure reading of the data; `montrerCarte()`: the DOM; `STYLE`)

## Checks

- `carte-resultat.test.ts`: gap in both directions, rounding, each state, ten languages, hostile pseudo kept as text, sleeping buttons, swallowed click, `maj`, short form, style without endless animation or external resource.
- `fin-etoiles.test.ts` (stars: one card, the record of before, gone after 6 s, the pseudo only then; plan, teleport, car left, lap line hidden); `records-avant.test.ts` (second visit offline); `stade-pseudo.test.ts` (each way out of the stadium); the card of each other game in `arc-vue.test.ts`, `descente-vue.test.ts`, `gp-record.test.ts`, `pigeon-jeu.test.ts`, `levriers-carte.test.ts`. The stadium card is only checked in a browser (`test/stade.mjs`).
- Page weight (T1360): 5,342.45 to 5,360.34 kB (gzip 2,671.91 to 2,678.13), against the same `main` without the cards.
