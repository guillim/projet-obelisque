# Network: joining, cuts, and the server's guards (`net.ts`, `server/prises.ts`, `garde.ts`, `page.ts`)

Where a page finds a server, what happens when the link drops, and what keeps a public server standing on a free plan. Hosting and redeploys: `docs/domaines/livraison/serveur.md`. Messages of the game: `docs/domaines/reseau/relais.md`.

## Rules in force

- **Where a server can answer (T131, T156; `adresseServeur` in `net.ts`).** A page served by `localhost`, `*.local`, a loopback or private IPv4 uses its own host (`hoteLocal`, `shared/proto.ts`); the GitHub Pages page (`PAGE_HOTE`) calls `SERVEUR_PUBLIC`; anywhere else (the artifact blocks WebSocket) SE CONNECTER is greyed and `connect()` opens no socket. A local file is accepted only for test scripts.
- **A server that sleeps (T156, T706).** Opening the page asks for `/leaderboard`, never awaited, which wakes it. SE CONNECTER waits `DELAIS.rejoindre` (90 s; 5 s locally), retrying every 3 s; after 4 s the screen says the server is waking and offers JOUER EN SOLO.
- **A cut (T156).** After `welcome`, a lost link (`bye` on SIGTERM, a close, nothing for 12 s) leaves the game running, says so in one line (`#avis`, `net.onAvis`) and retries for `DELAIS.retour` (120 s, counted from when a hidden page is visible again: **a hidden page never retries**, so it cannot keep the server awake). Back on a page, the link gets 3 s to show life. First retry after a random 0.3 to 3.3 s, then ±25 % jitter, so a redeploy does not bring everyone back at the same instant. A restarted server has lost its state: cars, damage, props, lap board and traffic are the server's on rejoin.
- **Token (T156).** The first `welcome` carries `jeton` (16 random bytes), kept in memory by the page and sent in `hello`: it gives back the same player (number, tag, lap time) even on a full server, drops the old socket, frees his car which the page takes back (`claim` `re`). Never relayed, never logged; the bare number would let someone steal a place. Forgotten once the player is removed.
- **Who gets in (T156, T211; `server/garde.ts`, `LIMITES`).** `Origin` checked at the upgrade (GitHub Pages, local and private hosts; no header: accepted locally only). 48 players (`LIMITE_JOUEURS` can lower it, never raise it), 128 sockets in all; per address 48 players and 72 sockets (beyond: 429 at the upgrade). The per-address count reads `cf-connecting-ip` only, which Render's front proxy writes itself (seen on the live service, 24 Dec: it applies and cannot be forged); never `x-forwarded-for`; without the header, no per-address cap.
- **Who is removed (`server/prises.ts`).** No `hello` in 10 s: closed; a repeated `hello` is ignored. No message for 60 s: removed (`muet`, the page rejoins). No move of more than 3 m and no own action for 10 min: `non` `absent`, back to solo with a REVENIR button (`revenir` in `net.ts`). Rate: a burst of 200 messages then 50 a second, the excess dropped, 600 dropped before the bucket refills close the socket. More than 256 KB waiting to be read: closed. Every relay has its own delay (`cadence`).
- **Nothing about a player is logged.** `/health` gives `ok` and the protocol number and never waits for the base. On Render (`RENDER` set) no page is served: `/` redirects to GitHub Pages.
- **Compression.** Render's proxy removes `permessage-deflate`, so size comes from the message (`docs/domaines/reseau/debit.md`); no compression offer is refused, one with a reduced server window is ignored.
- **Traffic guard (T156).** Bytes sent counted over a sliding 24 h, in memory: past 400 MB (`TRAFIC_PLEIN`) new players get `non` `quota`, past 500 MB (`TRAFIC_COUPE`) everyone. It bounds a day, not the month.
- **Free plan limits** (Render's documentation, not tested): 5 GB out a month and 750 instance hours shared by all the account's free services; past either, all are suspended until the next month. The game stays playable solo.
- **Checking the live service (T162):** the manual workflow « Contrôle du serveur » (`.github/workflows/controle-serveur.yml`) or `cd server && node controle.mjs` from a home connection. **Never from an agent's container:** its proxy strips the compression header and changes address at each connection, so the figures are wrong. Expected: 72 of 76 sockets then 0 of 76 with a forged header, « forme compacte : oui », under 900 bytes a second for one idle player, `/` answering 302, `/health` ok.

## Limits

- A bare machine name, a tunnel, a VPN address or a cloud dev host counts as public; the owner's blog copy is on `PAGE_HOTE` too, so its button is active.
- Not cheat-proof: someone who forges the origin from a script can fill the 48 places, from one address.
- The traffic count restarts at zero on a sleep, restart or deploy, and does not count the TLS added by the proxy: ten days at 500 MB pass the 5 GB.
- A visit of the public page wakes the server for 15 min (accepted).
- Render free gives 0.1 CPU: not measured there. Never tried between real phones (T10).

## Files

- `server/` — `prises.ts` (sockets: who gets in, who is removed, shutdown).
- `server/` — `garde.ts` (limits, origin, rate).
- `server/` — `page.ts` (`/health`, the page for local use).
- `server/` — `controle.mjs` (check of a live server).
- `net.ts` (the page's side of the link: `adresseServeur`, `DELAIS`, retries, token, `revenir`, and the reading of frames).
- `.github/workflows/controle-serveur.yml` (manual check of the live server; listed with the workflows in `docs/domaines/livraison/ci.md`).

## Checks

One line per test; what each proves in full: `histoire/lien.md`, "Checks".

- `test/lien.test.mjs` (the server, about 14 s, its tests side by side) and `test/lien-page.test.mjs` (the page's `net.ts`, about 5 s, its timers and `performance.now` faked: the test moves the page's time and waits for the server's answer), shared tools in `test/lien-outils.mjs` (T156, T161; part of `npx vitest run`), against the real server: origins, protocol, caps, hello, silent and idle players, rate, SIGTERM …
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `demarrage`, `emote`, `accueil` (joining, no-server message), and `server` (build).

History, measurements and replaced versions: `histoire/lien.md` (search it, do not read it whole).
