// T244 (B186) — la vraie toile d'environnement (`toileEnv`), sur une toile factice qui garde ses pixels : quand la photo remplace le
// ciel peint dans les reflets, la clarté moyenne ne saute pas, un nuage gris reste gris, et la teinte que relit la Seine ne bouge pas.
import { beforeAll, describe, expect, it } from 'vitest';

type Source = (u: number, v: number) => number[];
/** Toile à vrais pixels pour drawImage (la source est une fonction de 0-1, 0-1), getImageData et putImageData ; le reste ne dessine rien. */
function toile() {
  const c = { width: 0, height: 0, px: null as Uint8ClampedArray | null, getContext: () => g }, tout = () => c.px ??= new Uint8ClampedArray(c.width * c.height * 4);
  const g = new Proxy({
    drawImage(s: Source, ...a: number[]) { const [sy, sh, dx, dy, dw, dh] = a.length === 4 ? [0, 512, ...a] : [a[1], a[3], ...a.slice(4)], p = tout();
      for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) p.set([...s((x + 0.5) / dw, (sy + (y + 0.5) / dh * sh) / 512), 255], ((dy + y) * c.width + dx + x) * 4); },
    getImageData(x: number, y: number, w: number, h: number) { const d = new Uint8ClampedArray(w * h * 4), p = tout(); for (let j = 0; j < h; j++) d.set(p.subarray(((y + j) * c.width + x) * 4, ((y + j) * c.width + x + w) * 4), j * w * 4); return { data: d, width: w, height: h }; },
    putImageData(im: { data: Uint8ClampedArray; width: number; height: number }, x: number, y: number) { const p = tout(); for (let j = 0; j < im.height; j++) p.set(im.data.subarray(j * im.width * 4, (j + 1) * im.width * 4), ((y + j) * c.width + x) * 4); },
    createLinearGradient: () => ({ addColorStop() { /* rien */ } }),
  } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
  return c;
}
(globalThis as { document?: unknown }).document = { createElement: toile };
const { TEINTE_T36, toileEnv } = await import('../src/decor/ciel');

const W = 512, H = 128;
// ciel peint : bleu, pâle à l'horizon ; photo : plus claire, moins bleue, avec des nuages gris
const PEINT: Source = (_, v) => [50 + 90 * v, 105 + 75 * v, 165 + 45 * v];
const nuage = (u: number, v: number) => Math.sin(u * 40) * Math.sin(v * 9) > 0.4, PHOTO: Source = (u, v) => nuage(u, v) ? [205, 205, 205] : [105 + 70 * v, 145 + 50 * v, 185 + 25 * v];
const env = (s: Source, photo: boolean) => { const g = toileEnv(s as unknown as CanvasImageSource, photo); let r = g.next(); while (!r.done) r = g.next(); return (r.value as unknown as ReturnType<typeof toile>).px!; };
/** Moyennes linéaires de la moitié ciel, pondérées pour une surface horizontale (la mesure de T80), et leur clarté. */
const moyenne = (lit: (x: number, y: number, c: number) => number) => { const m = [0, 0, 0]; let p = 0; for (let y = 0; y < H; y++) { const e = (1 - (y + 0.5) / H) * Math.PI / 2, w = Math.sin(e) * Math.cos(e); p += w * W; for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) m[c] += w * Math.pow(lit(x, y, c) / 255, 2.2); } return m.map(v => v / p); };
const clarte = (m: number[]) => 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2], de = (px: Uint8ClampedArray) => moyenne((x, y, c) => px[(y * W + x) * 4 + c]);

describe('T244, B186 : la photo entre dans les reflets sans saut de clarté ni de teinte', () => {
  let peint: Uint8ClampedArray, photo: Uint8ClampedArray, teinte: number[], apres: number[];
  beforeAll(() => { peint = env(PEINT, false); teinte = [...TEINTE_T36]; photo = env(PHOTO, true); apres = [...TEINTE_T36]; });
  it('ciel peint : ramené canal par canal à la moyenne de T36', () => { const m = de(peint); [0.0943, 0.2283, 0.6299].forEach((v, c) => expect(m[c] / v).toBeCloseTo(1, 1)); expect(teinte).not.toEqual([1, 1, 1]); });
  it('photo : la clarté moyenne du ciel peint, à 3 % près, quand la photo brute en est loin', () => {
    expect(Math.abs(clarte(de(photo)) / clarte(de(peint)) - 1)).toBeLessThan(0.03);
    expect(clarte(moyenne((x, y, c) => PHOTO((x + 0.5) / W, (y + 0.5) / H)[c])) / clarte(de(peint))).toBeGreaterThan(1.5);
  });
  it('photo : un seul gain pour les trois canaux, un nuage gris reste gris', () => {
    let gris = 0; for (let y = 4; y < H; y += 7) for (let x = 3; x < W; x += 11) { const s = PHOTO((x + 0.5) / W, (y + 0.5) / H), o = (y * W + x) * 4, k = [0, 1, 2].map(c => photo[o + c] / s[c]);
      expect(Math.max(...k) - Math.min(...k)).toBeLessThan(0.02); if (s[0] === s[2]) { gris++; expect(photo[o + 2] - photo[o]).toBe(0); } } expect(gris).toBeGreaterThan(50);
  });
  it('la teinte relue par la Seine et la nuit reste celle du ciel peint', () => expect(apres).toEqual(teinte));
});
