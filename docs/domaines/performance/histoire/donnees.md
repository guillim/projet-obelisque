# History of `performance`: donnees

Text moved as it was from `docs/domaines/performance.md` by `tools/docs/domaine.py`. Never read by default: search it (`grep -n <word> docs/domaines/performance/histoire/donnees.md`). The rules in force are in `docs/domaines/performance/donnees.md`; a decision replaced by a later one stays only here. New history is appended at the end.

## Decisions (as written before the split)

- **Ground textures at load (B51, looked at in T122, not done).** Chrome, Apple M5: the whole ground painting is about 0.28 s, of which canvas drawing 185 ms, `getImageData` 42 ms, grain 5 ms, luma/chroma planes 36 ms. A GPU conversion could only save the last three (about 80 ms) for a change of picture rounding; no texture unseen at the first view costs enough to defer.
- Embedded compactly (T11): geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64), decoded synchronously by `client/src/blob.ts` (a small inflate written in the repo; CRC checked in vitest). Since T120 the inflate throws on damaged data instead of reading past the end for ever (a zeroed file, or one whose second half is zeros: it also decodes the people pack's geometry, which comes from the network or the Cache API): one comparison per input byte fetched, at most 3 bytes read past the end by a valid stream. Measured in Node on the 9 deflate blocks of the game and of the pack (1,130,801 bytes compressed, 2,121,788 decoded, identical to zlib before and after): 22.4 ms before, 21.9 ms after (medians of 25 alternated passes; minima 12.6 and 12.9). `inflate.test.ts`. Body and face textures are stored as Y + half-resolution Cb/Cr planes in one greyscale WebP per map, split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.

## Files (as written before the split)

- `blob.ts` (synchronous decoder of the compact data blocks written by `tools/blob.py`)
- `ycc.ts` (luma + chroma textures)
