# Scenery: edges of the square: Tuileries wall, exits, quay, bridge (`decor/mur.ts`, `decor/verdure.ts`, `decor/bords.ts`, `decor/sud.ts`, `decor/sorties-est.ts`, `decor/portail.ts`)

What closes the play area and what is seen just behind it. Far city: `lointain.md`. Zones behind the gates: `zones.md`.

## Rules in force

- **Standing height (T146).** The renderer stands soles and wheels at `groundAt` (0 on roadway and plaza, `SLAB_H` = 0.10 m on island, blocks, pavements, refuges), smoothed by `groundSmooth`. **Whatever a wheel or a sole can reach is drawn at that height:** bridge deck, avenue and rue Royale roadways have their top at 0 (they were at +0.10 and +0.02: wheels sank), parapets stand on the deck, and the rue Royale's roadway starts at the map edge. The far ground lies at −0.06 m.
- **Tuileries wall (T394, replaces T159's wall; `decor/mur.ts`).** One profile extruded along each half (`geometrieMur`): battered plinth, face, moulded coping, balustrade, wide piers topped by an urn (`piliers`), thin strips between. Constants `MUR_TUILERIES`, `MUR_FACE`, `MUR_L`, `NL_MUR`, `ombreChaperon` live in `mur.ts`. **Only faces seen from the square exist** (T256: the wall has no east face). It stops at |y| 158 (`MUR_BATI`) with an end pier (T501).
  - **Balusters are computed in the shader** on one recessed opaque plane (`aSoot.y` = 3) and blend to their mean under a pixel: no alpha, no triangles.
  - **Wall map** (`carteMur`, texture `t394-mur`, computed at load, always the same): R share of sun (greenery, lamp posts, piers), G ivy, B stone tone, A moss. The only texture read added per wall pixel. Ivy leaves are hashed cells under G, fading to a mean colour far away. `heureMur` / `HEURE_MUR` set its tints per world.
  - Kept version: worn smooth ashlar with ivy (clean stone with regular channels read as a built set).
  - `LIERRE` stays off the lamps' night pools (tested). **Christmas ivy: snow in pads covering several leaves**, thick at the coping; snow drawn leaf by leaf striped, then sparkled when walking.
- **Greenery over the wall is tree pictures (T232, list redone by T394; `decor/verdure.ts`).** Clumps `TOUFFES`, placed by hand at uneven lengths and gaps, **none behind a lamp** (behind a shaft a clump reads as a small tree's crown). Each is a handful of T141 tree pictures at 0.15 to 0.35 of a tree's size in three rows (`RANGS`), appended **in front of** the far masses' list in the same instanced mesh (`t210-massifs`, `verdureEtMassifs`: nearest first), with the far flag; same material as the trees, so night tint and Christmas frost come for free. Their shade on the stone is in the wall map (`ombreVerdure`, `OMBRE`, `ombreDecalage`). `RANGS` sizes set the alpha-tested fill: `t232.test.ts` bounds the square metres per metre of clump. Tried and removed: a draped leaf mesh (T159, T164: dark tarpaulin, then spiky plastic), clumps of vertex-coloured spheres (green plastic lumps).
- **Quay and bridge (T111, B53, B235; T394).** One material of their own, `t111-quai`, **created before the river's material so the quay is drawn first** and spares the river the pixels it covers. Photo limestone plus the computed bond, unsettled, blocks about 1.25 × 0.62 m; on faces turned to the sky the bond keeps 45 % of its strength (paving, not a wall laid flat). Colours `QUAI` (`pierre.ts`): wall `0xc8c4b8`, bridge `0xcfcbbf`, parapets `0xdbd7cb`; the far quay of `lointain.ts` uses the same. The bridge's roadway, dashes, pavements, parapet blocks and lamps (`PONT`) are all in the `t111-quai` mesh.
- **Bridge lamps** (`lampesPont`, `decor/sud.ts`) are the **last entries of `lanternes()`**, so the square's night and Christmas glows and ground pools light them with no draw call; the glow sits in front of the lantern's face towards the square, three per lantern; `bord` stops the pool at the parapet.
- **East exits (T501; `shared/world.ts`, `decor/sorties-est.ts`).** Two gates at the end of `GATES`, ranks 3 (105, 165.2) and 4 (105, −165.2), closed until a zone declares them. No AI lane; `LANES`, `makeProps()` and the order of older `STATICS` are unchanged.
  - `SORTIES_EST` holds the kerbs, `CHAUSSEES_EST` the carriageways: `surfaceAt` says road there, `PAVEMENTS` is cut there.
  - **Seeded draws read `surfaceSansSorties`** (specks, leaves, plates, ambient crowd), otherwise every speck of the square moves; what falls on the new roads is removed after the draw. The two crossings (`PASSAGES_EST`) stay out of `CROSSINGS` for the same reason.
  - Behind the barriers each zone replaces its own street: `rivoli-loin` (T502), `quai-loin` (own tints `Q_*`, copied from the open place so nothing changes tone when the gate opens, `t580-quai-ferme`; the parapet's backlit street face takes a fill light `appoint`, B883), `quai-est` (`sud.ts`, T503: bank past x = 106 and far footbridge, its top in the plane of the zone's road).
- **Bridge fences (T788, B1246):** two blocks of the merged temporary mesh (`CLOTURES`, `decor/portail.ts`) slide off the bridge in 4 s while the south gate is held open (`PONT`, `pasPont`, `shared/world.ts`). **Never put scenery behind them on the bridge: it would show.** Closing pushes people towards the square (`t788-traversee`).
- **Garden gate** (T192, `decor/portail.ts`): two leaves rotated in place in the merged mesh.

## Limits

- The four street openings are closed by solid obstacles (T33a); rue Royale, bridge and avenue (T121) have lifting barriers for AI cars: under a barrier raised for one a player can nose in up to the invisible limit 1.7 m behind it, and is pushed back when it lowers.
- The wall greenery reads as shrubs, not ivy trails; a picture turns to the camera 0.62 to 0.88 m in front of the map edge, so along the wall a clump stands out up to about 2.5 m over the pavement between 2.2 and 7 m up (nothing solid). The tree wind moves its tops like a full tree. Under `?feuilles=0` there is no greenery.
- Baked shadows of the coping do not follow the night's lighter shadow colour (as T84).
- The far river is unchanged; the bridge glows are placed for viewers on the square.
- No depth flicker between far ground and roadways was seen from 170 m up on a Mac GPU; not on an iPhone.

## Files

- `client/src/decor/sorties-est.ts` (T501: the rue de Rivoli and the quay seen behind the closed east gates)
- `decor/mur.ts` (T394: the Tuileries wall, its map and its shader block)
- `decor/sud.ts` (quay, bridge, Seine)
- `decor/bords.ts` (horses, avenue, garden railings, Tuileries wall)
- `decor/verdure.ts` (T232: the greenery over the Tuileries wall, tree pictures added to the far masses' mesh, and its shadow baked into the wall)
- `decor/portail.ts` (T192: the two leaves of the Tuileries gate, rotated in place in the merged temporary meshes; see `zones.md`).

## Checks

One line per test; what each proves in full: `histoire/bords.md`, "Checks".

- `t501.test.ts` in vitest (T501: a walker and a car stopped at the closed east gates, through once open; no way round the barrier; the ground changes at the two corners only; nothing solid on the new roads, no AI lane within 25 m; wall end, far streets)
- `node test/ouvertures.mjs` (T33a: the four street openings closed by solid visible obstacles; a car at 16 m/s and a walker stop on each, the barriers (six arms since T121) lowered and raised by AI cars, a walker pushed back when it lowers; 20 checks before lot 7 (21 Dec), fewer since: rules moved to vitest; contact sheets `qa/ouv-*.jpg`)
- `t159.test.ts` in vitest (T159: a pediment stands, apex on its axis and widest at its base, which the old prism fails; its width, pitch, recessed tympanum without hole or overlap, ridge without a notch, roof closed to the slate; the lit triangle of the tympanum from `OMBRE_FACADE`; the four pavilions in the built palaces and nothing pointing beside them) …
- `t394.test.ts` in vitest (T394: the wall map is the same at each load, its tone varies along the wall and darkens at the foot; ivy in uneven sheets, never on a lamp's pool; balustrade plane, urns, nothing past the coping; one texture read in the wall's block; the far quay's blocks differ in height, trees before them and none before the palace). `t232.test.ts` no longer checks shadow patches, which are gone.
- `t232.test.ts` in vitest (T232: the wall sizes `verdure.ts` assumes are those of `bords.ts`, the picture sizes those of the T141 material; each clump and its shadow patch between two pilasters; every picture in front of the coping, over its clump, its frame's bottom above 2.1 m; the back row above the parapet, the strands narrow, lower and uneven; no mesh more) …

History, measurements and replaced versions: `histoire/bords.md` (search it, do not read it whole).
