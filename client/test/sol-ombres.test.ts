// T118 (revue) : la cuisson du sol peint bien l'ombre de la scène du concert, chaque pièce avec sa couverture. On lance la
// vraie `groundTextures` sur une toile qui enregistre chaque remplissage (tracé et opacité) au lieu de peindre.
import { describe, expect, it } from 'vitest';
import { ombresScene, STAGE } from '@shared/concert';
import { boxU, boxV, groundAt, MATS_LED, PARKED, SLAB_H, STATICS, WORLD, type BoxShape } from '@shared/world';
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
const { groundTextures, ombresGarees, ombreVolume, coinsBoite, PAVILLON_H, PAVILLON_HERBES, GAREE_OMBRE, FUT_MAT, MAT_LED_H, PILE_COUV, PILE_H } = await import('../src/decor/sol-texture');
const H = 1024, cuisson = groundTextures(H);

describe('ombre de la scène du concert dans la cuisson du sol', () => {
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

// T172 (B306, B363) : mâts LED, paquets de barrières et voitures garées dans la même cuisson (toile qui enregistre)
describe('ombres cuites du mobilier ajouté et des voitures garées (T172)', () => {
  const W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4, px = ([x, y]: number[]) => [(x + WORLD.halfW) * W / (WORLD.halfW * 2), (WORLD.halfH - y) * H / (WORLD.halfH * 2)];
  const meme = (a: number[][], b: number[][]) => a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-6 && Math.abs(p[1] - b[i][1]) < 1e-6);
  const trouve = (pts: number[][]) => remplis.filter(r => meme(r.pts, pts.map(px)));
  const dedans = (P: number[][], x: number, y: number) => P.every((a, i) => { const b = P[(i + 1) % P.length]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= -1e-9; });
  const copie = () => copies.find(c => c.source === trouve(ombresScene(SH.dx, SH.dy, SH.k)[0].pts)[0].toile)!;

  it('ombreVolume : enveloppe convexe de l\'emprise et de son image le long du soleil, d\'un seul tenant', () => {
    const P = ombreVolume([[0, 0], [2, 0], [2, 1], [0, 1]], 1), ox = SH.dx * SH.k, oy = SH.dy * SH.k;
    expect(P.length).toBe(6);
    for (const [x, y] of [[0, 0], [2, 0], [0, 1], [2 + ox, oy], [2 + ox, 1 + oy], [ox, 1 + oy], [1 + ox / 2, 0.5 + oy / 2]]) expect(dedans(P, x, y), `${x},${y}`).toBe(true);
    // rien au-delà du bout de l'ombre ni du côté du soleil
    expect(dedans(P, 2 + ox + 0.05, 0.5 + oy)).toBe(false); expect(dedans(P, -0.05, 0.5)).toBe(false); expect(dedans(P, ox / 2 - 0.2, 1 + oy / 2 + 0.2)).toBe(false);
  });
  it('B306 : chaque paquet de barrières porte une ombre d\'un seul remplissage, à demi-couverture, dans la carte des personnes', () => {
    const piles = STATICS.filter(s => s.tag === 'pile'); expect(piles.length).toBe(2);
    for (const s of piles) { if (s.kind !== 'box') throw new Error('paquet sans boîte');
      const r = trouve(ombreVolume([[s.x - s.hw, s.y - s.hh], [s.x + s.hw, s.y - s.hh], [s.x + s.hw, s.y + s.hh], [s.x - s.hw, s.y + s.hh]], PILE_H));
      expect(r.length).toBe(1); expect(r[0].alpha).toBe(PILE_COUV); expect(r[0].rang).toBeLessThan(copie().rang); }
    expect(PILE_COUV).toBeGreaterThan(0.3); expect(PILE_COUV).toBeLessThan(0.8);
  });
  it('B306 : chaque mât LED porte une ombre fine sur toute sa longueur, et rien à côté', () => {
    // la toile d'essai ne peint rien : la couverture lue dans la texture ne vient que des ombres calculées texel par texel (fûts)
    const d = cuisson.map.image.data as Uint8Array, lire = (x: number, y: number) => { const [i, j] = px([x, y]); let m = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = Math.round(i) + a, jj = H - 1 - (Math.round(j) + b); if (ii >= 0 && ii < W && jj >= 0 && jj < H) m = Math.max(m, d[(jj * W + ii) * 2 + 1]); }
      return m; };
    expect(MATS_LED.length).toBe(5); expect(MAT_LED_H).toBeCloseTo(8.2, 5);
    const L = MAT_LED_H * SH.k; let lus = 0;
    for (const m of MATS_LED) for (const t of [0.25, 0.5, 0.75]) { const x = m.x + SH.dx * L * t, y = m.y + SH.dy * L * t;
      if (Math.abs(x) > WORLD.halfW - 1 || Math.abs(y) > WORLD.halfH - 1) continue;
      lus++; expect(lire(x, y), `mât ${m.x},${m.y} à ${t}`).toBeGreaterThan(255 * FUT_MAT[3] * 0.25);
      // 1,6 m en travers, d'un côté au moins (l'ombre d'un candélabre voisin peut passer de l'autre) : plus d'ombre
      expect(Math.min(lire(x - SH.dy * 1.6, y + SH.dx * 1.6), lire(x + SH.dy * 1.6, y - SH.dx * 1.6))).toBeLessThan(4); }
    expect(lus).toBeGreaterThanOrEqual(12);
  });
  it('B363 : chaque voiture garée a ses deux pièces d\'ombre cuites, pleines, avant la carte des personnes', () => {
    const O = ombresGarees(); expect(O.length).toBe(PARKED.length * 2);
    for (const o of O) { const r = trouve(o); expect(r.length).toBe(1); expect(r[0].alpha).toBe(1); expect(r[0].rang).toBeLessThan(copie().rang); }
    for (const [caisse, toit] of GAREE_OMBRE) { expect(toit[3]).toBeGreaterThan(caisse[3]); expect(toit[2]).toBeLessThan(caisse[2]); expect(toit[0]).toBeGreaterThanOrEqual(caisse[0]); expect(toit[1]).toBeLessThan(caisse[1]); }
  });
  it('B363 : chaque ombre cuite suit le cap de sa voiture : le nez et la queue de `PARKED` sont dans l\'ombre de la caisse', () => {
    const O = ombresGarees();
    PARKED.forEach((v, k) => {
      // à 1,8 m du centre le long du cap, au-delà des cercles solides : une ombre tournée d'un quart de tour ne tient pas les deux
      for (const d of [-1.8, 1.8]) { const x = v.x + Math.cos(v.h) * d, y = v.y + Math.sin(v.h) * d;
        expect(dedans(O[k * 2], x, y), `voiture ${k} à ${d} m`).toBe(true); }
    });
  });
  it('B363 : l\'ombre cuite couvre le dessus des trottoirs surélevés qu\'elle atteint (la tache à 3 cm y passait sous la dalle)', () => {
    // points à 20 cm de pas dans chaque ombre, hors de l'emprise de la voiture : ceux qui tombent sur une dalle surélevée alors
    // que la voiture est sur la chaussée
    const O = ombresGarees(); let hauts = 0, voitures = 0;
    PARKED.forEach((v, k) => { if (groundAt(v.x, v.y) !== 0) return; let n = 0;
      for (let x = v.x - 6; x <= v.x + 6; x += 0.2) for (let y = v.y - 6; y <= v.y + 6; y += 0.2)
        if (groundAt(x, y) === SLAB_H && (dedans(O[k * 2], x, y) || dedans(O[k * 2 + 1], x, y))) n++;
      hauts += n; if (n) voitures++; });
    expect(voitures).toBeGreaterThan(0); expect(hauts).toBeGreaterThan(20);
  });
});

describe('T200 (B294) : ombre portée, ombre de contact et herbes des pavillons sur leur emprise tournée', () => {
  const W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4, px = ([x, y]: number[]) => [(x + WORLD.halfW) * W / (WORLD.halfW * 2), (WORLD.halfH - y) * H / (WORLD.halfH * 2)];
  const meme = (a: number[][], b: number[][]) => a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-6 && Math.abs(p[1] - b[i][1]) < 1e-6);
  const trouve = (pts: number[][]) => remplis.filter(r => meme(r.pts, pts.map(px)));
  const pav = STATICS.filter((s): s is BoxShape => s.kind === 'box' && s.tag === 'pavilion');
  const droit = (p: BoxShape, e = 0) => [[p.x - p.hw - e, p.y - p.hh - e], [p.x + p.hw + e, p.y - p.hh - e], [p.x + p.hw + e, p.y + p.hh + e], [p.x - p.hw - e, p.y + p.hh + e]];

  it('les huit pavillons sont tournés, et leurs coins sont ceux du maillage', () => {
    expect(pav.length).toBe(8);
    for (const p of pav) { expect(p.ca).toBeDefined(); expect(Math.abs(p.ca! * p.sa!)).toBeGreaterThan(0.3);
      for (const [x, y] of coinsBoite(p)) { expect(Math.abs(boxU(p, x, y))).toBeCloseTo(p.hw, 9); expect(Math.abs(boxV(p, x, y))).toBeCloseTo(p.hh, 9); }
      // un coin tourné sort de plus de 0,9 m du carré droit d'avant
      expect(Math.max(...coinsBoite(p).map(([x, y]) => Math.max(Math.abs(x - p.x), Math.abs(y - p.y)))) - p.hw).toBeGreaterThan(0.9); }
  });
  it('ombre portée : un remplissage plein par pavillon, enveloppe de l\'emprise tournée et de son image ; plus de carré droit', () => {
    for (const p of pav) { const vol = trouve(ombreVolume(coinsBoite(p), PAVILLON_H));
      expect(vol.length).toBe(1); expect(vol[0].alpha).toBe(1);
      expect(trouve(droit(p)).length).toBe(0); }
    // l'enveloppe contient les quatre coins tournés et leur image au bout de l'ombre
    const p = pav[0], env = ombreVolume(coinsBoite(p), PAVILLON_H), dans = (x: number, y: number) => { let d = false; for (let i = 0, j = env.length - 1; i < env.length; j = i++) if ((env[i][1] > y) !== (env[j][1] > y) && x < (env[j][0] - env[i][0]) * (y - env[i][1]) / (env[j][1] - env[i][1]) + env[i][0]) d = !d; return d; };
    for (const [x, y] of coinsBoite(p, -0.01)) { expect(dans(x, y)).toBe(true); expect(dans(x + SH.dx * PAVILLON_H * SH.k * 0.999, y + SH.dy * PAVILLON_H * SH.k * 0.999)).toBe(true); }
  });
  it('ombre de contact : le pied plein est tracé sur les quatre coins tournés, hors du calque d\'ombre', () => {
    for (const p of pav) { const pied = trouve(coinsBoite(p)), ombre = trouve(ombreVolume(coinsBoite(p), PAVILLON_H))[0].toile;
      expect(pied.length).toBe(1); expect(pied[0].toile).not.toBe(ombre); }
  });
  it('herbes folles : 36 touffes par pavillon, toutes sur le carré tourné à PAVILLON_HERBES du mur', () => {
    for (const p of pav) { let n = 0, droites = 0;
      for (const [x, y] of cuisson.tufts) { if (Math.hypot(x - p.x, y - p.y) > 7) continue;
        if (Math.abs(Math.max(Math.abs(boxU(p, x, y)), Math.abs(boxV(p, x, y))) - p.hw - PAVILLON_HERBES) < 1e-6) n++;
        if (Math.abs(Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) - p.hw - PAVILLON_HERBES) < 1e-6) droites++; }
      expect(n).toBe(36); expect(droites).toBeLessThan(6); }
  });
});
