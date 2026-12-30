// T291 — le sol cesse d'être un damier : petites dalles presque du même ton, joints qui vont et viennent, plus de bande
// d'enrobé devant l'Hôtel de la Marine, rustines au ton de leurs voisins, cours de pavés sur les aires de l'est (B536), sol
// vécu peint à grande échelle (sol-vecu.ts), écart de ton creusé la nuit du festival seulement. La vraie `groundTextures`
// tourne sur une toile qui enregistre remplissages et traits au lieu de peindre (comme `calepinage.test.ts`).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BLOCKS, EDGE, surfaceAt, WORLD } from '@shared/world';

type Toile = { width: number; height: number; getContext(): unknown };
type Trace = { toile: Toile; w: number; h: number; style: string; trait: boolean; large: number; pts: number[][]; rang: number; source?: Toile };
const traces: Trace[] = [];
let rang = 0;
function contexte(toile: Toile): unknown {
  const e: Record<string, unknown> = { globalAlpha: 1, canvas: toile, fillStyle: '', strokeStyle: '', lineWidth: 1 }; let pts: number[][] = [];
  const donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  const note = (trait: boolean) => traces.push({ toile, w: toile.width, h: toile.height, style: String(trait ? e.strokeStyle : e.fillStyle), trait, large: e.lineWidth as number, pts: pts.slice(), rang: rang++ });
  const m: Record<string, unknown> = {
    beginPath: () => { pts = []; }, moveTo: (x: number, y: number) => pts.push([x, y]), lineTo: (x: number, y: number) => pts.push([x, y]),
    // `Toile.rect` passe par `rect` : sans ce relevé, un rectangle rempli n'a aucun point et échappe à tous les filtres par boîte
    rect: (x: number, y: number, w: number, h: number) => pts.push([x, y], [x + w, y], [x + w, y + h], [x, y + h]),
    fill: () => note(false), stroke: () => note(true),
    drawImage: (source: Toile) => traces.push({ toile, w: toile.width, h: toile.height, style: 'copie', trait: false, large: 0, pts: [], rang: rang++, source }),
    getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h),
    createRadialGradient: () => ({ addColorStop() { /* rien */ } }), createLinearGradient: () => ({ addColorStop() { /* rien */ } }),
    measureText: () => ({ width: 10 }),
  };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } });
}
(globalThis as Record<string, unknown>).document = { createElement: () => { let c: unknown; const toile: Toile = { width: 0, height: 0, getContext: () => c ??= contexte(toile) }; return toile; } };
(globalThis as Record<string, unknown>).Path2D = class { constructor() { return new Proxy(this, { get: () => () => undefined }); } };
const { groundTextures, detailTexture, DETAIL_TILE, DALLE_TON, DALLE_JOINT, RUSTINE, VECU_DIV } = await import('../src/decor/sol-texture');
const { AIRES, CALEPIN, MASQUE_PAVE, tonsAires } = await import('../src/decor/calepinage');
const { VECU, CHEMINS, bruit, tronconner } = await import('../src/decor/sol-vecu');
const { tirerDalles } = await import('../src/sol-vie');
const { SOL_CARTE_GLSL } = await import('../src/decor/sol');
const { SOL_JOUR, SOL_VECU, SOL_VECU_JOUR, SOL_VECU_NUIT, solVecu } = await import('../src/soleil');
const { eclairer, NUIT } = await import('../src/decor/nuit');
const { NOEL } = await import('../src/decor/noel');
const H = 1024; groundTextures(H);
const W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4;
/** Boîte englobante d'un tracé, en mètres de la simulation : [x0, x1, y0, y1]. */
const boite = (t: Trace) => { const sx = t.w / (2 * WORLD.halfW), sy = t.h / (2 * WORLD.halfH), xs = t.pts.map(p => p[0] / sx - WORLD.halfW), ys = t.pts.map(p => WORLD.halfH - p[1] / sy);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
const WV = Math.round(W / VECU_DIV), MW = Math.round(W / 3);
const couleur = traces.filter(t => t.w === W), masque = traces.filter(t => t.w === MW);

describe('T291 : texture de détail des petites dalles', () => {
  const N = 512, d = detailTexture().image.data as Uint8Array, PX = N / DETAIL_TILE;
  const v = (px: number, py: number) => d[(py * N + px) * 4 + 1] / 255;
  it('huit dalles presque du même ton : l\'écart tient dans la constante, que l\'ancienne (0,14) dépasse', () => {
    const tons: number[] = [];
    for (let sj = 0; sj < 4; sj++) for (let si = 0; si < 2; si++) { let s = 0, n = 0; const off = sj % 2 ? 0.6 : 0;
      for (let y = sj * 0.6 + 0.08; y < sj * 0.6 + 0.52; y += 0.02) for (let x = off + si * 1.2 + 0.08; x < off + si * 1.2 + 1.12; x += 0.02) { s += v(Math.floor(x * PX) % N, Math.floor(y * PX) % N); n++; }
      tons.push(s / n); }
    const moy = tons.reduce((a, b) => a + b, 0) / tons.length, ecart = (Math.max(...tons) - Math.min(...tons)) / moy;
    // le tirage par dalle pèse `DALLE_TON` sur un ton de 0,53 ; les nappes de 0,6 m ajoutent un peu d'une dalle à l'autre
    expect(DALLE_TON).toBeLessThanOrEqual(0.04);
    expect(ecart).toBeLessThan(DALLE_TON / 0.53 + 0.035); expect(0.14 / 0.53 * 0.6).toBeGreaterThan(DALLE_TON / 0.53 + 0.035);
  });
  it('le joint va et vient : presque comblé par endroits, creux ailleurs', () => {
    // joints horizontaux (y multiple de 0,6 m) : le texel juste au-dessus du joint, comparé au texel 5 cm plus haut dans la dalle
    const parts: number[] = [];
    for (let sj = 0; sj < 4; sj++) for (let px = 0; px < N; px += 3) { const py = Math.round(sj * 0.6 * PX), j = v(px, py), p = v(px, (py + 11) % N); if (p > 0.3) parts.push(1 - j / p); }
    parts.sort((a, b) => a - b); const q = (k: number) => parts[Math.floor(parts.length * k)];
    expect(DALLE_JOINT[0]).toBeLessThan(0.4); expect(DALLE_JOINT[1]).toBe(1);
    expect(q(0.1), 'un joint sur dix est à peine marqué').toBeLessThan(0.3);
    expect(q(0.9), 'un sur dix est creux').toBeGreaterThan(0.45);
    expect(q(0.9) - q(0.1)).toBeGreaterThan(0.2);
  });
});

describe('T291 : cuisson', () => {
  it('plus de bande d\'enrobé devant l\'Hôtel de la Marine, ni en couleur ni dans le masque', () => {
    const estBande = (t: Trace) => { if (t.trait || t.pts.length !== 4) return false; const [x0, x1, y0, y1] = boite(t); return Math.abs(x0 + 20) < 0.5 && Math.abs(x1 - 60) < 0.5 && Math.abs(y0 - 141) < 0.5 && Math.abs(y1 - 149.5) < 0.5; };
    expect(couleur.filter(estBande)).toHaveLength(0); expect(masque.filter(estBande)).toHaveLength(0);
    // témoin : le même filtre par boîte voit bien un rectangle rempli par `Toile.rect`, en couleur comme dans le masque (l'enrobé
    // du pont, de même tracé que l'ancienne bande) ; sans le relevé de `rect` il ne voyait rien et le test passait à vide
    const pont = (t: Trace) => { if (t.trait || t.pts.length !== 4) return false; const [x0, x1, y0, y1] = boite(t); return Math.abs(x0 + EDGE.bridgeHalf) < 0.5 && Math.abs(x1 - EDGE.bridgeHalf) < 0.5 && Math.abs(y0 + WORLD.halfH) < 0.5 && Math.abs(y1 - EDGE.south) < 0.5; };
    expect(couleur.filter(t => pont(t) && t.style === '#726b60')).toHaveLength(1); expect(masque.filter(t => pont(t) && t.style === '#0000ff')).toHaveLength(1);
    // et il ne reste que trois enrobés sombres en couleur : quart sud-ouest, pont et sortie vers le quai (T501)
    expect(couleur.filter(t => !t.trait && t.style === '#726b60').length).toBe(3);
  });
  it('une rustine a le ton des pavés voisins (156) à 20 niveaux près, un joint fin et un liseré clair', () => {
    const rustines = couleur.filter(t => !t.trait && /^rgb\(\d+,\d+,\d+\)$/.test(t.style) && t.pts.length === 4).filter(t => { const [x0, x1, y0, y1] = boite(t); return x1 - x0 < 5 && y1 - y0 < 5; });
    expect(rustines.length).toBeGreaterThanOrEqual(10);
    for (const t of rustines) { const [r, g] = t.style.match(/\d+/g)!.map(Number); expect(Math.abs(r - 156)).toBeLessThanOrEqual(20); expect(Math.abs(g - 155)).toBeLessThanOrEqual(20); }
    // l'ancien ton (116 à 142, + 8 en rouge) sortait de cette marge sur une partie du tirage
    expect(Math.abs(116 + 8 - 156)).toBeGreaterThan(20); expect(RUSTINE.ton + 8).toBeGreaterThanOrEqual(136); expect(RUSTINE.creux).toBeLessThanOrEqual(0.12);
    const s = W / (2 * WORLD.halfW);
    for (const t of rustines) { const suite = couleur.filter(u => u.trait && u.rang > t.rang && u.rang <= t.rang + 2);
      expect(suite.map(u => u.style)).toEqual(['rgba(206,200,182,0.1)', 'rgba(44,44,48,0.28)']); expect(suite[1].large).toBeLessThan(0.06 * s); }
  });
  it('B536, T399 : chaque aire surélevée et le terre-plein reçoit son cours de pavés et ses rangs, en couleur et dans le masque', () => {
    expect(AIRES).toHaveLength(BLOCKS.length + 1);   // T399 : les aires de l'ouest et le terre-plein, non plus seulement les quatre de l'est
    for (const [k, b] of AIRES.entries()) {
      const xs = b.map(p => p[0]), ys = b.map(p => p[1]), memes = (t: Trace) => { const [x0, x1, y0, y1] = boite(t); return t.pts.length === b.length && Math.abs(x0 - Math.min(...xs)) < 0.4 && Math.abs(x1 - Math.max(...xs)) < 0.4 && Math.abs(y0 - Math.min(...ys)) < 0.4 && Math.abs(y1 - Math.max(...ys)) < 0.4; };
      // couleur : le cours en `pave` après le remplissage de l'aire
      const fond = couleur.filter(t => !t.trait && memes(t)), cours = couleur.filter(t => t.trait && memes(t) && t.style === CALEPIN.pave);
      expect(cours, `cours de l'aire ${k}`).toHaveLength(1); expect(cours[0].rang).toBeGreaterThan(fond[0].rang);
      expect(cours[0].large).toBeCloseTo(2 * CALEPIN.cours * W / (2 * WORLD.halfW), 6);
      // masque : matériau en `MASQUE_PAVE`, alpha en blanc, après le vert et le noir de l'aire
      for (const [style, avant] of [[MASQUE_PAVE.bordure, '#00ff00'], ['#fff', '#000']] as const) {
        const tr = masque.filter(t => t.trait && memes(t) && t.style === style), f = masque.filter(t => !t.trait && memes(t) && t.style === avant);
        expect(tr, `masque ${style} de l'aire ${k}`).toHaveLength(1); expect(f.length).toBeGreaterThan(0); expect(tr[0].rang).toBeGreaterThan(Math.max(...f.map(t => t.rang))); }
      // au moins deux travées de tons différents dans l'aire
      const bords = [-WORLD.halfH, ...CALEPIN.travees, WORLD.halfH], tons = new Set<number>();
      for (let i = 0; i + 1 < bords.length; i++) if (bords[i] < Math.max(...ys) - 2 && bords[i + 1] > Math.min(...ys) + 2) tons.add(tonsAires(k, i));
      expect(tons.size).toBeGreaterThanOrEqual(2); for (const t of tons) expect(Math.abs(t)).toBeLessThanOrEqual(0.075);
    }
  });
  it('sol vécu : crasse en plusieurs niveaux le long des bords, chemins foulés, dans des opacités bornées', () => {
    const toileVecu = traces.find(t => t.trait && t.w === WV && t.style.startsWith(`rgba(${VECU.rgb},`))!.toile, vecu = traces.filter(t => t.toile === toileVecu);
    const crasse = vecu.filter(t => t.trait && t.style.startsWith(`rgba(${VECU.rgb},`) && t.pts.length > 50), foulee = vecu.filter(t => t.trait && t.style.startsWith(`rgba(${VECU.gris},`) && t.pts.length > 20);
    const alpha = (t: Trace) => +t.style.match(/,([\d.]+)\)$/)![1];
    // dallages : (niveaux − 1) × piles ; demi-place : (niveaux − 1) × piles (les traits du fil d'eau de T293, plus courts, sont relevés par t293.test.ts)
    expect(crasse).toHaveLength((VECU.niveaux - 1) * (VECU.crasse.length + VECU.crassePlace.length));
    expect(foulee).toHaveLength((VECU.niveaux - 1) * VECU.foulee.length);
    expect(new Set(crasse.map(alpha)).size).toBeGreaterThanOrEqual(6);
    // au plus fort (niveau 3, traits empilés, avant le rongeur qui en retire plus du tiers en moyenne) : la crasse reste sous 50 % (45 % sur
    // la demi-place), au-dessus de ce que T291 posait (22 %) ; les chemins foulés pèsent moins qu'elle
    const fort = (p: readonly (readonly [number, number])[]) => p.reduce((a, [, x]) => a + x, 0) * (VECU.niveaux - 1);
    expect(fort(VECU.crasse)).toBeLessThan(0.5); expect(fort(VECU.crasse)).toBeGreaterThan(0.22); expect(fort(VECU.crassePlace)).toBeLessThan(0.45); expect(fort(VECU.foulee)).toBeLessThan(fort(VECU.crasse));
    // peint à part, sur une toile `VECU_DIV` fois moins définie, où rien d'autre n'est peint ; posée une fois sur la couleur, après la vie
    // du sol de T46 (ses dalles teintées) : rien de T46 ne la recouvre, et aucun trait large ne coûte en pleine définition
    expect(WV).toBeLessThan(MW); expect(couleur.filter(t => t.trait && t.style.startsWith(`rgba(${VECU.rgb},`) && t.pts.length > 50)).toHaveLength(0);
    const copies = couleur.filter(t => t.style === 'copie' && t.source === toileVecu), derniereDalle = Math.max(...couleur.filter(t => !t.trait && t.style.startsWith('rgba(70,64,56,')).map(t => t.rang));
    expect(copies).toHaveLength(1); expect(copies[0].rang).toBeGreaterThan(derniereDalle); expect(copies[0].rang).toBeGreaterThan(Math.max(...vecu.map(t => t.rang)));
  });
});

describe('T291 : sol vécu, fonctions pures', () => {
  it('le bruit est lisse, borné, et le même à chaque appel', () => {
    for (let i = 0; i < 400; i++) { const x = i * 0.37 - 70, y = i * 0.91 - 150, b = bruit(x, y, VECU.maille, 3); expect(b).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(1);
      expect(bruit(x, y, VECU.maille, 3)).toBe(b); expect(Math.abs(bruit(x + 0.2, y, VECU.maille, 3) - b)).toBeLessThan(0.05); }
  });
  it('la crasse va et vient : tous les niveaux le long des bordures, le niveau nul sur 5 à 40 % de leur longueur, rien de perdu', () => {
    const polys = [...BLOCKS], tron = tronconner(polys, true, 3), long = (m: readonly (readonly [number, number])[]) => m.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - m[i][0], p[1] - m[i][1]), 0);
    const parNiveau = tron.map(n => n.reduce((a, m) => a + long(m), 0)), total = parNiveau.reduce((a, b) => a + b, 0);
    const perimetre = polys.reduce((a, b) => a + b.reduce((s, p, i) => s + Math.hypot(b[(i + 1) % b.length][0] - p[0], b[(i + 1) % b.length][1] - p[1]), 0), 0);
    expect(total).toBeCloseTo(perimetre, 6);
    for (const l of parNiveau) expect(l / total).toBeGreaterThan(0.05);
    expect(parNiveau[0] / total).toBeLessThan(0.4);
    expect(tronconner(polys, true, 3)).toEqual(tron);
  });
  it('les chemins foulés passent sur du dallage', () => {
    let n = 0, sur = 0;
    for (const ch of CHEMINS) for (let i = 0; i + 1 < ch.length; i++) for (let t = 0; t < 1; t += 0.05) { const x = ch[i][0] + (ch[i + 1][0] - ch[i][0]) * t, y = ch[i][1] + (ch[i + 1][1] - ch[i][1]) * t, k = surfaceAt(x, y);
      n++; if (k === 'island' || k === 'block' || k === 'walk' || k === 'plaza') sur++; }
    expect(CHEMINS.length).toBeGreaterThanOrEqual(14); expect(sur / n).toBeGreaterThan(0.9);
  });
  it('cinq fois moins de dalles teintées une à une, et plus légères', () => {
    const d = tirerDalles(); expect(d.length).toBeLessThan(2800); for (const [, , , a] of d) expect(a).toBeLessThanOrEqual(0.09 + 1e-9);
  });
});

describe('T291 : écart de ton du sol la nuit', () => {
  it('à Noël le facteur vaut exactement 1, de jour le gain du sol (T295) aux pavés ; la nuit il pivote sur le ton entre pavés et dallages', () => {
    expect(solVecu('noel')).toEqual([1, 0]); expect(solVecu('jour')[0] + solVecu('jour')[1] * SOL_VECU_JOUR.pivot).toBeCloseTo(SOL_JOUR, 6); expect(SOL_JOUR).toBeGreaterThan(0.7); expect(SOL_JOUR).toBeLessThan(0.96);   // T1124 : pavés au soleil remontés (0,75 avant), les grandes ombres reprennent la lumière
    const f = Math.fround, [x, y] = solVecu('nuit').map(f), k = (l: number) => f(x + f(y * f(l)));
    for (const l of [0, 0.2, 0.5, 0.82, 1]) expect(f(1 + f(0 * f(l)))).toBe(1);
    expect(k(SOL_VECU_NUIT.pivot)).toBeCloseTo(1, 6);
    // dallage (0,82) plus clair de moins de 20 %, pavés (0,6) à moins de 10 % sous leur ton, enrobé (0,42) jamais éteint
    expect(k(0.82)).toBeGreaterThan(1.05); expect(k(0.82)).toBeLessThan(1.2); expect(k(0.6)).toBeLessThan(0.97); expect(k(0.6)).toBeGreaterThan(0.9); expect(k(0.42)).toBeGreaterThan(0.6);
    // l'écart entre un dallage encrassé (0,75) et un chemin usé (0,86) est creusé d'au moins 7 % de plus que de jour
    expect(k(0.86) / k(0.75)).toBeGreaterThan(1.07);
  });
  it('le shader l\'applique à la couleur cuite, une fois, sans lecture de texture de plus', () => {
    expect(SOL_CARTE_GLSL.match(/solVecu/g)).toHaveLength(3);
    expect(SOL_CARTE_GLSL).toContain('diffuseColor.rgb *= groundLin( gF.r, gC.r, gC.g ) * ( solVecu.x + solVecu.y * gF.r );');
    expect(SOL_CARTE_GLSL.match(/texture2D\(/g)).toHaveLength(4);
  });
  it('posé par le vrai `eclairer` : la nuit du festival seulement, neutre à Noël, celui du jour au retour', () => {
    const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer;
    scene.fog = new THREE.Fog(0xffffff, 1, 100); scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
    eclairer(scene, rendu, NUIT); expect(SOL_VECU.value).toEqual(solVecu('nuit')); expect(SOL_VECU.value[1]).toBe(SOL_VECU_NUIT.pente);
    eclairer(scene, rendu, NOEL); expect(SOL_VECU.value).toEqual([1, 0]);
    eclairer(scene, rendu, NUIT); eclairer(scene, rendu, null); expect(SOL_VECU.value).toEqual(solVecu('jour'));
  });
});
