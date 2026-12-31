# Performance: data embedded in the page, texture planes (`blob.ts`, `ycc.ts`, `tools/blob.py`)

How geometry, clips and textures travel inside the single page and are decoded at load (T11, T120). Page-size rule: `docs/domaines/performance/budgets.md`. Photo and people packs: `textures-hd.md`. Bone textures sent per frame: `docs/domaines/performance/personnes.md`.

## Rules in force

- **Embedded compactly (T11):** geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64) and are decoded synchronously by `client/src/blob.ts`, a small inflate written in the repo (CRC checked in vitest, `inflate.test.ts`).
- **The inflate throws on damaged data (T120)** instead of reading past the end for ever (a zeroed file, or one whose second half is zeros): it also decodes the people pack's geometry, which comes from the network or the Cache API. One comparison per input byte fetched; a valid stream reads at most 3 bytes past the end.
- **Body and face textures are Y + half-resolution Cb/Cr planes in one greyscale WebP per map,** split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.
- **Ground textures stay painted on the processor at load (B51, looked at in T122, not done):** a GPU conversion could only save about 80 ms of 0.28 s for a change of picture rounding; no texture unseen at the first view costs enough to defer.

## Limits

- Decode time was measured in Node only (about 22 ms for the 9 deflate blocks of game and pack); WebP textures and the blob decoder were never verified on iOS Safari.

## Files

- `blob.ts` (synchronous decoder of the compact data blocks written by `tools/blob.py`)
- `ycc.ts` (luma + chroma textures)

History, measurements and replaced versions: `histoire/donnees.md` (search it, do not read it whole).
