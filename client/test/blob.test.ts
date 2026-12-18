import { describe, expect, it } from 'vitest';
import { inflateRaw, unpackBlob } from '../src/blob';
import { META, BIN } from '../src/humans-data';
import { ANIM, ANIM_BIN } from '../src/anim-data';

const crc32 = (a: Uint8Array) => { let c = ~0; for (const v of a) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
// T11 : décodeur des blocs compacts (deflate écrit en JavaScript, transformations inverses de tools/blob.py)
describe('blocs compacts', () => {
  // compression par la plateforme (CompressionStream, deflate brut) ; données en partie répétitives, en partie aléatoires (blocs stockés possibles)
  const deflate = async (d: Uint8Array) => new Uint8Array(await new Response(new Blob([d as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);
  it('inflate rend exactement ce que la plateforme a compressé', async () => {
    let r = 7; const rnd = () => (r = (r * 1103515245 + 12345) >>> 0) / 2 ** 32;
    const data = new Uint8Array(200000); for (let i = 0; i < data.length; i++) data[i] = i % 977 < 400 ? (i * 7) & 31 : Math.floor(rnd() * 256);
    expect(same(inflateRaw(await deflate(data), data.length), data)).toBe(true);
    const noise = data.map((_, i) => (i * 2654435761) >>> 24); expect(same(inflateRaw(await deflate(noise), noise.length), noise)).toBe(true);
    const tiny = await deflate(new TextEncoder().encode('abcabcabcabc'));
    expect(new TextDecoder().decode(inflateRaw(tiny, 12))).toBe('abcabcabcabc');
  });
  it('les personnes se décodent à l’identique (CRC), indices dans le maillage', () => {
    const buf = unpackBlob(BIN, META.blob.segs, META.blob.size);
    expect(buf.byteLength).toBe(META.blob.size);
    const hi = new Uint16Array(buf, META.hi[0], META.hi[1]); let mx = 0; for (const v of hi) mx = Math.max(mx, v);
    expect(mx).toBeLessThan(META.nC);
    expect(crc32(new Uint8Array(buf))).toBe(META.blob.crc);   // octet pour octet la sortie de bake.py
    const p = META.profiles[3];
    const pq = new Int16Array(buf, p.pos[0], p.pos[1]); let ymax = -1e9; for (let i = 1; i < pq.length; i += 3) ymax = Math.max(ymax, pq[i] / 32767 * 1.25 + 1);
    expect(ymax).toBeGreaterThan(p.height - 0.05); expect(ymax).toBeLessThan(p.height + 0.15);
  });
  it('les clips se décodent', () => {
    const buf = unpackBlob(ANIM_BIN, ANIM.blob.segs, ANIM.blob.size);
    const last = ANIM.clips[ANIM.clips.length - 1];
    expect(buf.byteLength).toBe((last.off + last.n * ANIM.stride) * 2);
    expect(crc32(new Uint8Array(buf))).toBe(ANIM.blob.crc);
  });
});

describe('troisième niveau de détail des personnes (T33d)', () => {
  it('far-data.ts est tiré du humans-data.ts présent (relancer tools/humans/loin.mjs après pack.py) et ne cite que ses sommets', async () => {
    const { FAR_LOD, FAR_BIN } = await import('../src/far-data');
    expect(FAR_LOD.src).toBe(META.blob.crc);
    const buf = unpackBlob(FAR_BIN, FAR_LOD.segs, FAR_LOD.size), max = (r: number[]) => new Uint16Array(buf, r[0], r[1]).reduce((a, v) => Math.max(a, v), 0);
    expect(FAR_LOD.body[1]).toBeGreaterThan(0); expect(FAR_LOD.body[1] % 3).toBe(0);
    expect(max(FAR_LOD.body)).toBeLessThan(META.nC);
    expect(FAR_LOD.extra.length).toBe(META.profiles.length);
    META.profiles.forEach((p, i) => { expect(FAR_LOD.extra[i][1] % 3).toBe(0); if (FAR_LOD.extra[i][1]) expect(max(FAR_LOD.extra[i])).toBeLessThan(META.nC + p.nE); });
  });
});
