# History of `jeu`: langues

Text moved as it was from `docs/domaines/jeu.md` by `tools/docs/domaine.py`. Never read by default: search it (`grep -n <word> docs/domaines/jeu/histoire/langues.md`). The rules in force are in `docs/domaines/jeu/langues.md`; a decision replaced by a later one stays only here. New history is appended at the end.

## Languages (T751, owner, 29 Dec; `jeu/textes.ts`, `jeu/langue.ts`, `jeu/vite-textes.ts`) (as written before the split)

- **In the game:** the screens, buttons, aria labels and instructions follow the browser: first supported entry of `navigator.languages`, then `navigator.language`, by primary subtag (`fr-CA` → fr), among fr, en, es, de, it, pt, ru, ar, zh, hi (every `zh-*` → simplified Chinese, every `pt-*` → Brazilian Portuguese, hi in Devanagari; owner, 29 Dec); none → English. Pseudos are proper names: never translated. No menu, no URL parameter, nothing stored; resolved once at load, `<html lang>` says which.
- **Where texts live:** all in `client/src/jeu/textes.ts`, one `key: { fr, en, … hi }` per text (`PAGE`: only the page's scripts; `JEU`: the game, and the page too). French is the source: French players read the same texts as before. Variables are `{x}`, each language writes the whole sentence (never glued pieces).
- **Add a text:** one entry in `textes.ts`. In TypeScript `t('key', { x })` (`langue.ts`; `ordinal()` for ranks). In `index.html` write the French text in place and mark the element `data-t="key"` (content) or `data-ta="key"` (aria-label). `shared/` keeps French strings and never reads the browser: translate by id on the client. The server sends codes only.
- **Add a language:** its code in `Langue` (`textes.ts`) and in the list of `scriptTextes` (`vite-textes.ts`), then tsc names every missing entry.
- **Arabic:** the layout is not mirrored. `:lang(ar) *{unicode-bidi:plaintext}` gives each element its own direction and `t()` isolates every inserted value (pseudo, time, km/h). A run such as `{a}/{b}` or `{v} km/h` is also held in one left-to-right block, or it reads backwards: `bloc()` (`langue.ts`) for the same runs built outside `t()`. No letter-spacing for ar and hi (joined letters, Devanagari), pedal line-height 1.35. System fonts only.
- **No plurals to choose:** ru and ar word the phrase so that the number stands alone (« Игроков: {n} »). Long button words and race titles carry a soft hyphen (`\u00AD`), or a smaller font for their language (`#batte` in de, `#souffle` in ru). Measure a new round label against its disc in all ten.
- **Cost:** page 4 361,87 → 4 495,59 kB (+133,72), gzip 2 271,98 → 2 324,20 kB (+52,22), against main at e45e9b52; the review fixes add about 1 kB. Nothing added in the frame loop.
- **Page:** the loading screen shows before the game script, so `vite-textes.ts` (Vite plugin) injects a head script holding only the keys the page names; French changes nothing. Text set by an inline script uses `window.tx`; the reload card (T752, `#recharge`) calls `mot('key', 'French')`, whose keys the plugin also collects, so it works without the game. Teleport refusals and failures (T753) are `refus*` and `raison*` entries; the technical reason of the copied report stays French.
- **Not translated:** the 3D world and map (signs, posters, street and place names, also on the map), player names and pseudos, the title, credits and licences, developer screens (bench, report, fps line, console).
- **Limits:** none of the nine translations was proofread by a native speaker. Seen in Chromium on Linux only, not on an iPhone (fonts differ). The mass-start title and rule were looked at in a race in ar, ru, de and it (667×375), not the other on-screen titles.

## Files (as written before the split)

- languages (T751): `jeu/textes.ts` (all texts, ten languages), `jeu/langue.ts` (`t()`, `ordinal()`), `jeu/vite-textes.ts` (head script of the page)

## Checks (as written before the split)

- `langue.test.ts` in vitest (T751: browser list order, regional subtags, English fallback, same variables in the ten languages, loading phrases by stage, no text in `index.html` outside `data-t`/`data-ta`, French equal to the page and to `shared/`). Browser scripts run with `locale: 'fr-FR'` (`navigateur.mjs`).
