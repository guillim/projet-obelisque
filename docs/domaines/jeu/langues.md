# Game: languages of the interface (`jeu/textes.ts`, `jeu/langue.ts`, `jeu/vite-textes.ts`)

Every text the player reads on screen. The rule that code comments, commits, docs and the French source text stay French is in `docs/regles/strictes.md`, which cites `docs/domaines/jeu.md` for the translated interface: this file holds it.

## Rules in force

- **The interface follows the browser (T751, owner, 29 Dec):** first supported entry of `navigator.languages`, then `navigator.language`, by primary subtag (`fr-CA` → fr), among fr, en, es, de, it, pt, ru, ar, zh, hi (every `zh-*` → simplified Chinese, every `pt-*` → Brazilian Portuguese, hi in Devanagari); none → English. No menu, no URL parameter, nothing stored; resolved once at load; `<html lang>` says which.
- **French is the source.** All texts live in `client/src/jeu/textes.ts`, one `key: { fr, en, … hi }` per text (`PAGE`: only the page's scripts; `JEU`: the game, and the page too). French players read the same texts as before. Variables are `{x}`; each language writes the whole sentence, never glued pieces.
- **Add a text:** one entry in `textes.ts`. In TypeScript `t('key', { x })` (`langue.ts`; `ordinal()` for ranks). In `index.html` write the French text in place and mark the element `data-t="key"` (content) or `data-ta="key"` (aria-label): no text in `index.html` outside them (`langue.test.ts`). **`shared/` keeps French strings and never reads the browser: translate by id on the client. The server sends codes only.**
- **Add a language:** its code in `Langue` (`textes.ts`) and in the list of `scriptTextes` (`vite-textes.ts`); tsc then names every missing entry.
- **Never translated:** pseudos and player names (proper names), the 3D world and the map (signs, posters, street and place names), the title, credits and licences, developer screens (bench, report, fps line, console); the technical reason of the copied report stays French.
- **Arabic:** the layout is not mirrored. `:lang(ar) *{unicode-bidi:plaintext}` gives each element its own direction and `t()` isolates every inserted value (pseudo, time, km/h). A run such as `{a}/{b}` or `{v} km/h` is held in one left-to-right block: `bloc()` (`langue.ts`) for the same runs built outside `t()`. No letter-spacing for ar and hi, pedal line-height 1.35. System fonts only.
- **No plurals to choose:** ru and ar word the phrase so that the number stands alone (« Игроков: {n} »). Long button words and race titles carry a soft hyphen (`\u00AD`) or a smaller font for their language (`#batte` in de, `#souffle` in ru). **Measure a new round label against its disc in all ten.**
- **The page before the game script:** the loading screen shows first, so `vite-textes.ts` (Vite plugin) injects, after the link preview tags (T1261), a head script holding only the keys the page names. Text set by an inline script uses `window.tx`; the reload card (T752, `#recharge`) calls `mot('key', 'French')`, whose keys the plugin also collects, so it works without the game. Teleport refusals and failures (T753) are `refus*` and `raison*` entries.
- **A failure shown to the player says why** (owner, 29 Dec; every new message too): `docs/domaines/jeu/carte.md`.
- **Cost:** about +134 kB of page (+52 kB gzip) for the ten languages; nothing in the frame loop.
- Browser test scripts run with `locale: 'fr-FR'` (`navigateur.mjs`).

## Limits

- None of the nine translations was proofread by a native speaker. Seen in Chromium on Linux only, not on an iPhone (fonts differ).
- The mass-start title and rule were looked at in a race in ar, ru, de and it (667×375), not the other on-screen titles.

## Files

- languages (T751): `jeu/textes.ts` (all texts, ten languages), `jeu/langue.ts` (`t()`, `ordinal()`), `jeu/vite-textes.ts` (head script of the page)

## Checks

One line per test; what each proves in full: `histoire/langues.md`, "Checks".

- `langue.test.ts` in vitest (T751: browser list order, regional subtags, English fallback, same variables in the ten languages, loading phrases by stage, no text in `index.html` outside `data-t`/`data-ta`, French equal to the page and to `shared/`). Browser scripts run with `locale: 'fr-FR'` (`navigateur.mjs`).
- `langue.test.ts` (no text in `index.html` outside `data-t` and `data-ta`, every key in every language).

History, measurements and replaced versions: `histoire/langues.md` (search it, do not read it whole).
