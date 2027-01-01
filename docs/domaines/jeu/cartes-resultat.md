# Result cards of the mini-games (T1341)

The common model of the card shown at the end of a mini-game: my score against the **absolute record** (best of all players, with the pseudo). Read `interface.md` and `langues.md` too. **No game uses it yet**: first step, shown to the owner in pictures before being applied.

## Rules in force

- **One component, data only:** `montrerCarte(resultat, { boutons, compacte })` returns `{ el, maj, fermer }`. A game never writes layout or CSS for its card; a need the data cannot express is added to `Resultat` for every game.
- **The obelisk is the gauge:** gilded tip = absolute record, « Toi » = my level. Higher is better: score / record. Lower is better: record / (record + 4 × lateness), so that a few per cent already show.
- **Order of reading:** score, record beside it, verdict and gap, then my own record and details in small, then the buttons.
- **Data (`Resultat`):** `jeu`, `lieu` (street plaque), `mesure` (`points`, `temps`, `hauteur`), `sens`, `score`, `legende`, `absolu` and `perso` **as they were before this run**, `echec`, `sceau` (round seal: medal, note out of 100, race rank), `details` (3 or 4), `classement`. Labels come already translated.
- **The gap is computed on the displayed values** (points 1, seconds 0.01, metres 0.1): equal on screen is a tie.
- **States**, first match wins: `rate` (never a record, whatever the score), `inconnu` (offline, no answer: the card never claims an absolute record), `premier` (empty table), `egal`, `absolu`, `pres` (level ≥ 0.95), `loin`. A beaten personal record replaces the title of `pres`, `loin` and `inconnu`.
- **Absolute record beaten is the great moment:** the whole card turns to blue enamel and gold; nothing else uses that look.
- **`maj` rewrites the open card** (record arriving late, rival finishing): the list keeps its scroll, the buttons stay awake, the entrance is not replayed unless the record turns out beaten.
- **Buttons** act on `pointerdown`, sleep 600 ms (`ATTENTE_MS`), at least 44 px high; one `principal` (replay), the others outlined.
- **Short form (`compacte`):** top of the screen, lets every touch through, no button, no ranking. The game closes it.
- **Forbidden:** `backdrop-filter`, endless animation, animating anything but `transform` and `opacity`, external font or image, emoji, `innerHTML` with a value (pseudos go through text nodes).

## Limits

- Its texts are in `MOTS` of the component; they move to `textes.ts` when the first game uses the card. Not proofread by native speakers.
- Three measures only; the unit of points is « pts ».
- Seen in Chromium on Linux only.

## Files

- `jeu/carte-resultat.ts` (`lire()`: pure reading of the data; `montrerCarte()`: the DOM; `STYLE`, `MOTS`)

## Checks

- `carte-resultat.test.ts`: gap in both directions, rounding, each state, ten languages, hostile pseudo kept as text, sleeping buttons, `maj`, short form, style without endless animation or external resource.
