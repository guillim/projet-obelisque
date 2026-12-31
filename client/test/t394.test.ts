// T394 — mur des terrasses des Tuileries (section, balustrade, carte du mur, lierre) et rive d'en face (immeubles distincts, pont).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EDGE, EDGE_LAMPS, WORLD } from '@shared/world';

const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: () => ({ data: new Uint8ClampedArray(4) }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 1 }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }), createElementNS: () => ({ style: {}, getContext: ctx2d, addEventListener() {}, removeEventListener() {} }) };
const { carteMur, CARTE, geometrieMur, GLSL_MUR, HEURE_MUR, heureMur, LIERRE, MUR_FACE, MUR_L, MUR_TUILERIES, piliers } = await import('../src/decor/mur');
const { buildLointain, CARTES_MASSIFS, FACADES_LOIN } = await import('../src/lointain');
const { flaquesMesh, MUR_FLAQUE, surMur } = await import('../src/decor/nuit');
const { lampesPont } = await import('../src/decor/sud');
const { lanternes } = await import('../src/decor/reverberes');
const { SH } = await import('../src/soleil');

const { OSM_REF } = await import('@shared/map-data');
const { CARTE_N } = await import('../src/decor/arbres-loin');
const Q0 = OSM_REF.south.farBankY - 14;

const carte = carteMur(), ligne = (h: number) => Math.min(CARTE.lignes - 1, Math.floor(CARTE.garde + h / CARTE.haut * (CARTE.lignes - 2 * CARTE.garde)));
/** Canal `k` de la carte du côté `c` au point (s, h). */
const lire = (c: number, s: number, h: number, k: number) => carte[(((c > 0 ? 0 : CARTE.lignes) + ligne(h)) * CARTE.l + Math.min(CARTE.l - 1, Math.floor(s / MUR_L * CARTE.l))) * 4 + k];

describe('T394 — mur des terrasses des Tuileries', () => {
  it('la carte est la même à chaque chargement', () => { expect(carteMur().every((v, i) => v === carte[i])).toBe(true); });
  it('le mur n\'est plus d\'un seul ton : clair et foncé alternent en grand, le pied est plus sombre que le milieu', () => {
    for (const c of [1, -1]) { const tons: number[] = []; let pied = 0, milieu = 0; for (let s = 2; s < MUR_L; s += 0.5) { tons.push(lire(c, s, 2, 2)); pied += lire(c, s, 0.3, 2); milieu += lire(c, s, 2.4, 2); }
      tons.sort((a, b) => a - b); expect(tons[Math.floor(tons.length * 0.95)] - tons[Math.floor(tons.length * 0.05)]).toBeGreaterThan(30); expect(pied).toBeLessThan(milieu * 0.9); }
  });
  it('lierre en nappes inégales : ni partout ni à pas régulier, de la pierre nue entre elles', () => {
    for (const c of [1, -1]) { let couvert = 0, n = 0, bas = 9; for (let s = 0; s < MUR_L; s += 0.25) for (let h = 0.8; h < 4.3; h += 0.2) { n++; if (lire(c, s, h, 1) > 128) { couvert++; bas = Math.min(bas, h); } }
      expect(couvert / n).toBeGreaterThan(0.06); expect(couvert / n).toBeLessThan(0.3); expect(bas).toBeLessThan(2); }
    for (const [c, s, dl] of LIERRE) { expect([1, -1]).toContain(c); expect(s + dl).toBeLessThan(MUR_L + 1); }
  });
  it('la lumière de nuit tombe sur la pierre : sous chaque réverbère du mur, pas de nappe de lierre à hauteur de la flaque', () => {
    const L = EDGE_LAMPS.filter(([x, y]) => surMur(x, y)); expect(L.length).toBeGreaterThan(3);
    for (const [, y] of L) { let v = 0, n = 0; for (let ds = -1; ds <= 1; ds += 0.25) for (let h = MUR_FLAQUE.bas; h < 3; h += 0.2) { n++; if (lire(Math.sign(y), Math.abs(y) - EDGE.gateHalf + ds, h, 1) > 128) v++; } expect(v / n).toBeLessThan(0.1); }
  });
  it('la balustrade est un plan en retrait derrière son appui ; les vases coiffent les contreforts ; rien ne dépasse vers la place', () => {
    const g = geometrieMur(), p = g.attributes.position, a = g.attributes.aSoot, b = MUR_TUILERIES.balustrade; let plan = 0, haut = 0;
    for (let i = 0; i < p.count; i++) { expect(p.getX(i)).toBeGreaterThanOrEqual(-MUR_TUILERIES.chaperon.saillie - 1e-6); haut = Math.max(haut, p.getY(i));
      if (a.getY(i) === 3) { plan++; expect(p.getX(i)).toBeCloseTo(b.plan, 6); expect(p.getY(i)).toBeGreaterThan(b.bas - 1e-6); expect(p.getY(i)).toBeLessThan(b.haut + 1e-6); } }
    expect(plan).toBe(12); expect(haut).toBeGreaterThan(b.dessus + 1); expect(piliers().filter(q => q.fort).length).toBeGreaterThan(4); expect(MUR_FACE).toBeCloseTo(WORLD.halfW + 0.3, 6);
  });
  it('par pixel : une lecture de texture de plus, balustres et feuilles ramenés à leur moyenne sous le pixel ; ombres de soleil réduites la nuit', () => {
    const s = GLSL_MUR(); expect(s.match(/texture2D/g)!.length).toBe(1); expect(s.match(/fwidth/g)!.length).toBe(2); expect(s).toContain('uMur.w');
    // Noël : la neige du lierre est une variante, sans lecture de texture ; de jour rien n'en est compilé
    const neige = s.split('#ifdef NEIGE').slice(1).map(q => q.split('#endif')[0]).join(); expect(neige).toContain('na'); expect(neige).not.toContain('texture2D'); expect(s.replace(/#ifdef NEIGE[\s\S]*?#endif/g, '')).not.toContain('float na');
    heureMur('nuit'); expect(HEURE_MUR.value.w).toBeLessThan(0.5); heureMur('jour'); expect(HEURE_MUR.value.toArray()).toEqual([1, 1, 1, 1]);
  });
});

describe('T394 — rive d\'en face', () => {
  FACADES_LOIN.length = 0; buildLointain(new THREE.Scene(), SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
  it('les immeubles du quai ont des hauteurs distinctes : plus de 8 m entre le plus bas et le plus haut, des marches d\'un voisin à l\'autre', () => {
    // façades tournées vers le nord, au bord du quai
    const F = FACADES_LOIN.filter(([a, b]) => Math.abs(a[2] - b[2]) < 0.01 && Math.abs(-a[2] - Q0) < 0.6 && Math.abs(a[0]) < 425 && Math.abs(a[0]) > 65).sort((p, q) => p[0][0] - q[0][0]), H = F.map(f => f[2]);
    expect(H.length).toBeGreaterThan(15); expect(Math.max(...H) - Math.min(...H)).toBeGreaterThan(8);
    const m = H.slice(1).map((h, k) => Math.abs(h - H[k])); expect(m.reduce((x, y) => x + y, 0) / m.length).toBeGreaterThan(2.2);
  });
  it('des arbres devant eux, aucun devant le palais ni au débouché du pont', () => {
    let n = 0; for (let k = 0; k < CARTES_MASSIFS.length; k += CARTE_N) { const x = CARTES_MASSIFS[k], y = CARTES_MASSIFS[k + 1]; if (y > Q0 && y < Q0 + 13 && Math.abs(x) < 430) { n++; expect(Math.abs(x)).toBeGreaterThan(70); } }
    // T788 : ceux de l'ouest suivent le quai en biais (`t788-lointain.test.ts`)
    expect(n).toBeGreaterThan(12);
  });
  it('le pont est éclairé la nuit comme la place : ses lanternes sont dans la liste commune, leurs flaques sur le tablier, jamais au-dessus de l\'eau', () => {
    const pont = lampesPont(), ls = lanternes(); expect(pont.filter(l => l.r > 0).length).toBeGreaterThan(6);
    // en dernier : les rangs des autres lampes, que lisent les allumeurs, ne bougent pas
    expect(ls.slice(-pont.length)).toEqual(pont);
    for (const l of pont) { expect(l.z).toBeGreaterThan(WORLD.halfH); expect(Math.abs(l.x)).toBeLessThan(EDGE.bridgeHalf); }
    const g = flaquesMesh(ls); let r = g.next(); while (!r.done) r = g.next();
    const m = r.value as THREE.Mesh, p = m.geometry.attributes.position, debuts = m.userData.debuts as Int32Array; let n = 0, loin = 0;
    pont.forEach((l, k) => { const o = debuts[ls.length - pont.length + k]; expect(o >= 0).toBe(l.r > 0); if (o < 0) return; n++;
      for (let i = o; i < o + 33; i++) { expect(Math.abs(p.getX(i))).toBeLessThanOrEqual(EDGE.bridgeHalf - 0.8 + 1e-4); loin = Math.max(loin, Math.abs(p.getX(i) - l.x)); } });
    expect(n).toBeGreaterThan(6); expect(loin).toBeGreaterThan(8);
  });
});
