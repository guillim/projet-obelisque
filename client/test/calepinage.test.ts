// T253 — calepinage de la demi-place est : géométrie des cours et des bandes (pure), puis la vraie `groundTextures` lancée sur
// une toile qui enregistre remplissages et traits (style, tracé, arcs, taille de la toile à cet instant : le jeu la remet à
// zéro une fois lue) au lieu de peindre.
import { describe, expect, it } from 'vitest';
import { PLAZA, surfaceAt, WORLD } from '@shared/world';
import { OSM_FOUNTAINS, OSM_ISLAND } from '@shared/map-data';

type Toile = { width: number; height: number; getContext(): unknown };
type Trace = { toile: Toile; w: number; h: number; style: string; trait: boolean; large: number; pts: number[][]; arcs: number[][]; rang: number };
const traces: Trace[] = [];
let rang = 0;
function contexte(toile: Toile): unknown {
  const e: Record<string, unknown> = { globalAlpha: 1, canvas: toile, fillStyle: '', strokeStyle: '', lineWidth: 1 }; let pts: number[][] = [], arcs: number[][] = [];
  const donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  const note = (trait: boolean) => traces.push({ toile, w: toile.width, h: toile.height, style: String(trait ? e.strokeStyle : e.fillStyle), trait, large: e.lineWidth as number, pts: pts.slice(), arcs: arcs.slice(), rang: rang++ });
  const m: Record<string, unknown> = {
    beginPath: () => { pts = []; arcs = []; }, moveTo: (x: number, y: number) => pts.push([x, y]), lineTo: (x: number, y: number) => pts.push([x, y]),
    arc: (x: number, y: number, r: number) => arcs.push([x, y, r]),
    fill: () => note(false), stroke: () => note(true),
    getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h),
    createRadialGradient: () => ({ addColorStop() { /* rien */ } }), createLinearGradient: () => ({ addColorStop() { /* rien */ } }),
    measureText: () => ({ width: 10 }),
  };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } });
}
(globalThis as Record<string, unknown>).document = { createElement: () => { let c: unknown; const toile: Toile = { width: 0, height: 0, getContext: () => c ??= contexte(toile) }; return toile; } };
(globalThis as Record<string, unknown>).Path2D = class { constructor() { return new Proxy(this, { get: () => () => undefined }); } };
const { groundTextures, DETAIL_TILE } = await import('../src/decor/sol-texture');
const { AIRES, CALEPIN, TUILE, rives, rangs, MASQUE_PAVE, partPave } = await import('../src/decor/calepinage');
const { tirerDalles, tirerTaches, PLACE_TACHE } = await import('../src/sol-vie');
const H = 1024; groundTextures(H);
const W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4, MW = Math.round(W / 3), MH = Math.round(H / 3);
const pres = (a: number, b: number) => Math.abs(a - b) < 1e-6;

describe('T253 calepinage : géométrie', () => {
  const surJoint = (y: number, pas: number) => { const k = (y + WORLD.halfH) / pas; return Math.abs(k - Math.round(k)) < 1e-9; };
  it('les bandes est-ouest et les rangs de pavés tombent sur un joint des grandes dalles et des petites', () => {
    expect(TUILE).toBe(DETAIL_TILE);
    for (const b of CALEPIN.bandes) if (!b.ns) for (const y of [b.y0, b.y1]) { expect(surJoint(y, DETAIL_TILE / 3)).toBe(true); expect(surJoint(y, DETAIL_TILE / 4)).toBe(true); }
    for (const y of CALEPIN.travees) expect(surJoint(y, DETAIL_TILE / 3)).toBe(true);
    // un rang de pavés remplace exactement un rang de grandes dalles (0,8 m)
    expect(CALEPIN.rang).toBeCloseTo(DETAIL_TILE / 3, 9);
  });
  it('aucun cours n\'a moins de deux pixels du masque de large', () => {
    const px = WORLD.halfH * 2 / (3072 / 3);
    for (const l of [CALEPIN.cours, CALEPIN.rive, CALEPIN.rang, 2 * CALEPIN.fil.demi, ...CALEPIN.obelisque.map(([a, b]) => b - a)]) expect(l).toBeGreaterThanOrEqual(2 * px);
  });
  it('les cours sont des pavés adoucis, plus francs au pied des bordures ; le creux du caniveau est léger et étroit', () => {
    const { bordure, rang } = MASQUE_PAVE;
    // rouge + bleu seulement (le vert en ferait des dalles) ; parts mesurées à l'image dans decor.md
    for (const h of [bordure, rang]) expect(h.slice(3, 5)).toBe('00');
    expect(partPave('#ff0000')).toBe(1); expect(partPave('#800080')).toBeCloseTo(0.5, 9);
    expect(partPave(bordure)).toBeGreaterThan(0.5); expect(partPave(bordure)).toBeLessThan(0.6);
    expect(partPave(rang)).toBeGreaterThan(0.38); expect(partPave(rang)).toBeLessThan(0.46);
    // creux : au plus un tiers des 18 % de la passe d'avant, plus étroit que le cours de pavés (texel de 11 cm)
    const fonce = 1 - CALEPIN.creux.reduce((q, [, a]) => q * (1 - a), 1), large = (2 * Math.max(...CALEPIN.creux.map(c => c[0])) + 1) * 0.112;
    expect(fonce).toBeGreaterThan(0.03); expect(fonce).toBeLessThan(0.06); expect(large).toBeLessThan(CALEPIN.fil.demi);
    // ses pavés sont peints 4 à 7 % plus clairs que ceux des rangs : vus dans sa longueur ils tombaient 8 à 10 % sous les dalles
    const v = (h: string) => parseInt(h.slice(3, 5), 16), gain = v(CALEPIN.paveFil) / v(CALEPIN.pave);
    expect(gain).toBeGreaterThan(1.04); expect(gain).toBeLessThan(1.07);
  });
  it('rives dans leur bande, rangs hors des bandes, caniveau sur la demi-place', () => {
    for (const b of CALEPIN.bandes) { const r = rives(b); expect(r.length).toBe(2);
      for (const [x0, x1, y0, y1] of r) { expect(x0 >= b.x0 && x1 <= b.x1 && y0 >= b.y0 && y1 <= b.y1).toBe(true); expect(Math.min(x1 - x0, y1 - y0)).toBeCloseTo(CALEPIN.rive, 9); } }
    for (const y of CALEPIN.travees) for (const b of CALEPIN.bandes) if (!b.ns) expect(y + CALEPIN.rang < b.y0 - 2 || y > b.y1 + 2).toBe(true);
    expect(rangs().length).toBe(CALEPIN.travees.length + 1);
    let n = 0, sur = 0; for (let y = -100; y <= 100; y += 1) { n++; if (surfaceAt(CALEPIN.fil.x, y) === 'plaza') sur++; }
    expect(sur / n).toBeGreaterThan(0.95);
    // chaque rang traverse bien la demi-place quelque part
    for (const y of CALEPIN.travees) { let k = 0; for (let x = -24; x <= 100; x += 0.5) if (surfaceAt(x, y + 0.4) === 'plaza') k++; expect(k).toBeGreaterThan(40); }
  });
  it('ni dalle teintée ni tache sur les cours de l\'obélisque et le tablier des fontaines ; taches de la demi-place réduites', () => {
    const d = tirerDalles(), surCours = (x: number, y: number, m: number) => CALEPIN.obelisque.some(([r0, r1]) => { const q = Math.hypot(x, y); return q > r0 - m && q < r1 + m; })
      || OSM_FOUNTAINS.some(([fx, fy, fr]) => Math.hypot(x - fx, y - fy) < fr + CALEPIN.couronne + CALEPIN.tablier + m);
    expect(d.filter(([x, y]) => surCours(x + 0.6, y + 0.3, 0.6)).length).toBe(0);
    // des dalles teintées restent entre les deux cours et autour : l'exclusion ne vide pas le terre-plein
    expect(d.filter(([x, y]) => Math.hypot(x + 0.6, y + 0.3) < 20).length).toBeGreaterThan(20);
    const t = tirerTaches(), place = t.filter(([x, y]) => surfaceAt(x, y) === 'plaza'), dalles = t.filter(([x, y]) => surfaceAt(x, y) !== 'plaza');
    expect(place.length).toBeGreaterThan(200);
    // 0,57 m et 0,22 au plus avant T253 (encore vrai sur les dallages, ligne suivante)
    expect(PLACE_TACHE.rayon).toBeLessThan(0.7); expect(PLACE_TACHE.alpha).toBeLessThan(0.8);
    expect(Math.max(...place.map(q => q[2]))).toBeLessThan(0.36);
    expect(Math.max(...place.map(q => q[4]))).toBeLessThan(0.16);
    expect(Math.max(...dalles.map(q => q[2]))).toBeGreaterThan(0.5);
  });
});

describe('T253 calepinage : dans la vraie cuisson du sol', () => {
  const masques = [...new Set(traces.filter(t => t.w === MW && t.h === MH).map(t => t.toile))];
  const couleur = traces.find(t => t.w === W && t.h === H && /^#/.test(t.style))!.toile;
  const mat = masques.find(m => traces.some(t => t.toile === m && t.style === '#0000ff'))!, alpha = masques.find(m => m !== mat)!;
  const pxm = ([x, y]: number[]) => [(x + WORLD.halfW) * MW / (WORLD.halfW * 2), (WORLD.halfH - y) * MH / (WORLD.halfH * 2)];
  const meme = (a: number[][], b: number[][]) => a.length === b.length && a.every((p, i) => pres(p[0], b[i][0]) && pres(p[1], b[i][1]));
  const boite = (x0: number, x1: number, y0: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(pxm);
  const place = traces.find(t => t.toile === alpha && !t.trait && t.style === '#fff' && meme(t.pts, PLAZA.map(pxm)))!;
  const ile = traces.filter(t => t.toile === alpha && !t.trait && t.style === '#000' && t.rang > place.rang && t.pts.length > 20)[0];

  it('masque : bandes en dallage, intérieur en petites dalles, rives et rangs en pavés, avant le noir des dallages surélevés', () => {
    expect(masques.length).toBe(2); expect(place).toBeDefined(); expect(ile).toBeDefined();
    for (const b of CALEPIN.bandes) {
      expect(traces.filter(t => t.toile === mat && !t.trait && t.style === '#00ff00' && meme(t.pts, boite(b.x0, b.x1, b.y0, b.y1))).length).toBe(1);
      const noir = traces.filter(t => t.toile === alpha && !t.trait && t.style === '#000' && meme(t.pts, boite(b.x0, b.x1, b.y0, b.y1)));
      expect(noir.length).toBe(1); expect(noir[0].rang).toBeGreaterThan(place.rang);
      for (const [x0, x1, y0, y1] of rives(b)) { const blanc = traces.filter(t => t.toile === alpha && !t.trait && t.style === '#fff' && meme(t.pts, boite(x0, x1, y0, y1)));
        expect(blanc.length).toBe(1); expect(blanc[0].rang).toBeGreaterThan(noir[0].rang); expect(blanc[0].rang).toBeLessThan(ile.rang); }
    }
    for (const [x0, x1, y0, y1] of rangs()) for (const [toile, style] of [[mat, MASQUE_PAVE.rang], [alpha, '#fff']] as const)
      // (T291, B536 : le même rang est repeint une fois par aire surélevée de l'est, découpé à l'aire : `t291.test.ts`)
      expect(traces.filter(t => t.toile === toile && !t.trait && t.style === style && meme(t.pts, boite(x0, x1, y0, y1))).length).toBe(1 + AIRES.length);
    // caniveau : les pavés des rangs, peint avant les bandes, qui le recouvrent là où ils se croisent (un seul des deux se lit)
    { const f = CALEPIN.fil, c = traces.filter(t => t.toile === mat && !t.trait && t.style === MASQUE_PAVE.rang && meme(t.pts, boite(f.x - f.demi, f.x + f.demi, f.y0, f.y1)));
      expect(c.length).toBe(1);
      for (const b of CALEPIN.bandes) expect(traces.find(t => t.toile === mat && !t.trait && t.style === '#00ff00' && meme(t.pts, boite(b.x0, b.x1, b.y0, b.y1)))!.rang).toBeGreaterThan(c[0].rang); }
    // cours de pavés des bordures : un trait de deux fois sa largeur sur chaque canal, avant le noir du terre-plein
    for (const [toile, style] of [[mat, MASQUE_PAVE.bordure], [alpha, '#fff']] as const) { const tous = traces.filter(t => t.toile === toile && t.trait && t.style === style && pres(t.large, 2 * CALEPIN.cours * MW / (WORLD.halfW * 2))), tr = tous.filter(t => t.pts.length > 100);
      expect(tous.length).toBe(1 + AIRES.length); expect(tr.length).toBe(1); expect(tr[0].rang).toBeLessThan(ile.rang);
      // le trait a débordé sur les dallages surélevés : le terre-plein est repeint en dallage après lui sur le masque des matériaux
      if (toile === mat) expect(traces.filter(t => t.toile === mat && !t.trait && t.style === '#00ff00' && t.rang > tr[0].rang && meme(t.pts, OSM_ISLAND.map(pxm))).length).toBe(1); }
  });
  it('masque : les deux cours de pavés de l\'obélisque, après le noir du terre-plein', () => {
    const s = MW / (WORLD.halfW * 2), [ox, oy] = pxm([0, 0]);
    for (const [r0, r1] of CALEPIN.obelisque) { const a = traces.filter(t => t.toile === alpha && !t.trait && t.style === '#fff' && t.arcs.length === 2 && pres(t.arcs[0][0], ox) && pres(t.arcs[0][1], oy) && pres(t.arcs[0][2], r1 * s) && pres(t.arcs[1][2], r0 * s));
      expect(a.length).toBe(1); expect(a[0].rang).toBeGreaterThan(ile.rang); }
  });
  it('couleur : plus de trait brun autour de l\'obélisque ni de reprise d\'enrobé, les cours en pavés gris entre deux joints', () => {
    const c = traces.filter(t => t.toile === couleur), s = W / (WORLD.halfW * 2);
    expect(c.filter(t => /150,\s*120,\s*80/.test(t.style)).length).toBe(0);
    expect(c.filter(t => !t.trait && /^rgba\((70,68,66|150,148,144),/.test(t.style)).length).toBe(0);
    for (const [r0, r1] of CALEPIN.obelisque) {
      expect(c.filter(t => !t.trait && t.style === CALEPIN.pave && t.arcs.length === 2 && pres(t.arcs[0][2], r1 * s) && pres(t.arcs[1][2], r0 * s)).length).toBe(1);
      for (const r of [r0, r1]) expect(c.filter(t => t.trait && t.style === CALEPIN.joint && t.arcs.length === 1 && pres(t.arcs[0][2], r * s)).length).toBe(1);
    }
    for (const [, , fr] of OSM_FOUNTAINS) expect(c.filter(t => !t.trait && t.style === CALEPIN.dalleTablier && t.arcs.length === 2 && pres(t.arcs[0][2], (fr + CALEPIN.couronne + CALEPIN.tablier) * s)).length).toBe(1);
    expect(c.filter(t => !t.trait && t.style === CALEPIN.bande && t.pts.length === 4).length).toBe(CALEPIN.bandes.length);
  });
});
