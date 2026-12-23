// T118 (revue) : la cuisson du sol peint bien l'ombre de la scène du concert, chaque pièce avec sa couverture. On lance la
// vraie `groundTextures` sur une toile qui enregistre chaque remplissage (tracé et opacité) au lieu de peindre.
import { describe, expect, it } from 'vitest';
import { ombresScene, STAGE } from '@shared/concert';
import { WORLD } from '@shared/world';
import { SH } from '../src/soleil';

type Toile = { width: number; height: number; getContext(): unknown };
type Rempli = { toile: Toile; alpha: number; pts: number[][]; rang: number };
const remplis: Rempli[] = [], copies: { source: unknown; rang: number }[] = [];
let rang = 0;
function contexte(toile: Toile): unknown {
  const e: Record<string, unknown> = { globalAlpha: 1, canvas: toile }; let pts: number[][] = []; const pile: number[] = [];
  const donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  const m: Record<string, unknown> = {
    beginPath: () => { pts = []; }, moveTo: (x: number, y: number) => pts.push([x, y]), lineTo: (x: number, y: number) => pts.push([x, y]),
    fill: () => remplis.push({ toile, alpha: e.globalAlpha as number, pts: pts.slice(), rang: rang++ }),
    drawImage: (source: unknown) => copies.push({ source, rang: rang++ }),
    save: () => pile.push(e.globalAlpha as number), restore: () => { if (pile.length) e.globalAlpha = pile.pop(); },
    getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h),
    createRadialGradient: () => ({ addColorStop() { /* rien */ } }), createLinearGradient: () => ({ addColorStop() { /* rien */ } }),
    measureText: () => ({ width: 10 }),
  };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } });
}
(globalThis as Record<string, unknown>).document = { createElement: () => { let c: unknown; const toile: Toile = { width: 0, height: 0, getContext: () => c ??= contexte(toile) }; return toile; } };
// tracés gardés par le jeu (marquages, usure) : rien à enregistrer ici
(globalThis as Record<string, unknown>).Path2D = class { constructor() { return new Proxy(this, { get: () => () => undefined }); } };
const { groundTextures } = await import('../src/decor/sol-texture');

describe('ombre de la scène du concert dans la cuisson du sol', () => {
  const H = 1024; groundTextures(H);
  const W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4, px = ([x, y]: number[]) => [(x + WORLD.halfW) * W / (WORLD.halfW * 2), (WORLD.halfH - y) * H / (WORLD.halfH * 2)];
  const meme = (a: number[][], b: number[][]) => a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-6 && Math.abs(p[1] - b[i][1]) < 1e-6);
  const trouve = (pts: number[][], toile?: Toile) => remplis.filter(r => (!toile || r.toile === toile) && meme(r.pts, pts.map(px)));
  const O = ombresScene(SH.dx, SH.dy, SH.k), toileOmbre = trouve(O[0].pts)[0]?.toile;

  it('chaque pièce haute est peinte une fois sur le calque d\'ombre, avec sa couverture', () => {
    expect(toileOmbre).toBeDefined();
    expect(O.length).toBe(22);
    for (const o of O) { const r = trouve(o.pts, toileOmbre); expect(r.length, o.nom).toBe(1); expect(r[0].alpha, o.nom).toBe(o.couv); }
    expect(new Set(O.map(o => o.couv))).toEqual(new Set([1, 0.5]));
  });
  it('le plateau est peint plein, après la copie du calque pour les personnes', () => {
    const S = STAGE, ox = SH.dx * SH.k * S.z, oy = SH.dy * SH.k * S.z, P = [[S.x - S.hw, S.y - S.hh], [S.x + S.hw, S.y - S.hh], [S.x + S.hw, S.y + S.hh], [S.x - S.hw, S.y + S.hh]];
    const pieces = [P, P.map(([x, y]) => [x + ox, y + oy]), ...P.map((a, i) => { const b = P[(i + 1) % 4]; return [a, b, [b[0] + ox, b[1] + oy], [a[0] + ox, a[1] + oy]]; })];
    const copie = copies.find(c => c.source === toileOmbre)!; expect(copie).toBeDefined();
    for (const q of pieces) { const r = trouve(q, toileOmbre); expect(r.length).toBe(1); expect(r[0].alpha).toBe(1); expect(r[0].rang).toBeGreaterThan(copie.rang); }
    // les pièces hautes, elles, sont dans la carte des personnes
    for (const o of O) expect(trouve(o.pts, toileOmbre)[0].rang).toBeLessThan(copie.rang);
  });
});
