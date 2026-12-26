// T435 : à Noël, la ville lointaine appartient au même soir que la place : murs bleus, neige sur les toits et les saillies, fenêtres
// allumées. La vraie ville est construite sans navigateur ; les mondes passent par le vrai `basculerRenvois` / `eclairer`.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import palaisSource from '../src/decor/palais.ts?raw';

/** Contexte 2D qui note chaque rectangle peint (couleur, opacité, place) dans `journal` ; `null` : rien n'est noté. */
let journal: string[] | null = null;
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }),
  fillRect(this: Record<string, unknown>, ...a: number[]) { journal?.push(`${typeof this.fillStyle === 'string' ? this.fillStyle : 'degrade'}|${a.map(v => v.toFixed(2)).join(',')}`); } } as Record<string, unknown>,
{ get: (o, k: string) => o[k] ?? (() => undefined), set: (o, k: string, v) => { o[k] = v; return true; } });
const toile = () => { const c = ctx2d(); return { width: 0, height: 0, style: {}, getContext: () => c, addEventListener() {}, removeEventListener() {} }; };
(globalThis as unknown as Record<string, unknown>).document = { createElement: toile, createElementNS: toile };

const { buildLointain, FACADES_LOIN, V_FAC, V_MAN, V_SOL_SEUIL, V_ZINC } = await import('../src/lointain');
const { HIVER, LUMIERE_NOEL, lumiereHiver } = await import('../src/decor/hiver-loin');
const { NOEL } = await import('../src/decor/noel');
const { FENETRES_NOEL, fenetresLoin, LOIN } = await import('../src/decor/fenetres-nuit');
const { basculerRenvois, renvoyer, SH } = await import('../src/soleil');
const { OSM_REF } = await import('@shared/map-data');
const { EDGE } = await import('@shared/world');
const { chantiers } = await import('../src/temporaire');

const scene = new THREE.Scene(); FACADES_LOIN.length = 0;
buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
const VILLE = ['lointain-ville', 'tuileries-loin', 'louvre-loin', 'lointain-royale'].map(n => scene.getObjectByName(n) as THREE.Mesh);
/** Parcourt les triangles : sommet, normale unité, v de texture. */
function triangles(g: THREE.BufferGeometry, f: (s: number[], n: THREE.Vector3, v: number) => void): void {
  const p = g.attributes.position, uv = g.attributes.uv, ix = g.index!, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < ix.count; t += 3) { const s = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)];
    A.fromBufferAttribute(p, s[0]); B.fromBufferAttribute(p, s[1]).sub(A); C.fromBufferAttribute(p, s[2]).sub(A); B.cross(C); if (B.lengthSq() < 1e-8) continue; f(s, B.normalize(), uv.getY(s[0])); }
}
const couleurs = (m: THREE.Mesh) => m.geometry.attributes.color as THREE.BufferAttribute;

describe('T435 : la ville lointaine sous le soir de Noël', () => {
  const jour = VILLE.map(m => couleurs(m)), copie = jour.map(a => Float32Array.from(a.array));
  it('la même lumière que les palais : lune et ciel de `NOEL`, une seule source', () => {
    expect(NOEL.lune).toBe(LUMIERE_NOEL.lune); expect(NOEL.hemi).toBe(LUMIERE_NOEL.hemi); expect(NOEL.plat).toBe(LUMIERE_NOEL.plat);
    // une face vers la lune reçoit plus qu'une face qui lui tourne le dos, toutes deux bleues
    const vers = lumiereHiver(-SH.dx / Math.hypot(SH.dx, SH.dy), 0, SH.dy / Math.hypot(SH.dx, SH.dy)), dos = lumiereHiver(1, 0, 0);
    expect(vers[0]).toBeGreaterThan(dos[0] * 1.5); for (const l of [vers, dos]) expect(l[2]).toBeGreaterThan(l[0] * 1.2);
  });
  it('façades, pignons et souches : bleus à Noël, chauds le jour ; toits et dessus : neige', () => {
    basculerRenvois('noel');
    let murs = 0, pignons = 0, toits = 0, dessus = 0, pentes = 0;
    VILLE.forEach((m, k) => { const c = couleurs(m); expect(c).not.toBe(jour[k]); expect(c.count).toBe(jour[k].count);
      triangles(m.geometry, (s, n, v) => { const p = m.geometry.attributes.position, y = -p.getZ(s[0]), temple = y > 480 && Math.abs(p.getX(s[0])) < 26;
        for (const i of s) { const r = c.getX(i), b = c.getZ(i), J = jour[k];
          if (v <= V_FAC[1] + 1e-4) { murs++; if (!(b > r * 1.3)) expect([m.name, i, r, b]).toBe('façade bleue'); }
          else if (v >= V_MAN[0] - 1e-4 && v <= V_MAN[1] + 1e-4) { pentes++; if (!(b > r * 1.2)) expect([m.name, i, r, b]).toBe('mansarde bleue'); }
          else if (v >= V_ZINC[0] - 1e-4 && v <= V_ZINC[1] + 1e-4) { toits++; const l = lumiereHiver(n.x, n.y, n.z); expect(r).toBeCloseTo(l[0], 3); expect(b).toBeCloseTo(l[2], 3); }
          else if (v > 0.9 && v <= V_SOL_SEUIL && !temple) {
            if (n.y > 0.95) { dessus++; const l = lumiereHiver(n.x, n.y, n.z); expect(r).toBeCloseTo(HIVER.neige[0] * l[0], 3); expect(b).toBeCloseTo(HIVER.neige[2] * l[2], 3); }
            // une pierre blonde le jour (rouge > bleu) a perdu son jaune
            else if (n.y < 0.2 && J.getX(i) > J.getZ(i) * 1.1 && J.getX(i) < J.getZ(i) * 2.4) { pignons++; if (!(b > r)) expect([m.name, i, r, b]).toBe('pignon bleu'); }
          } } }); });
    for (const n of [murs, pignons, toits, dessus, pentes]) expect(n).toBeGreaterThan(300);
  });
  it('le jour et la nuit du festival gardent leurs couleurs, au bit près et le même tampon', () => {
    for (const monde of ['jour', 'noel', 'nuit', 'noel', 'jour'] as const) { basculerRenvois(monde);
      VILLE.forEach((m, k) => { if (monde === 'noel') { expect(couleurs(m)).not.toBe(jour[k]); return; } expect(couleurs(m)).toBe(jour[k]); expect((jour[k].array as Float32Array).every((v, i) => v === copie[k][i])).toBe(true); }); }
  });
  it('la texture : neige sur la corniche, les balcons et les toits à Noël seulement ; le jour se repeint à l\'identique', () => {
    const peint = (monde: 'jour' | 'nuit' | 'noel') => { journal = []; basculerRenvois(monde); const j = journal; journal = null; return j; };
    const noel = peint('noel'), jourApres = peint('jour'), nuit = peint('nuit'), blanc = (j: string[], y: number) => j.filter(q => q.startsWith('#eef3fb|') && Math.abs(+q.split(',')[1] - y) < 0.01).length;
    expect(jourApres.length).toBeGreaterThan(200); expect(nuit).toEqual([]);
    // Noël = le jour, puis la neige par-dessus
    expect(noel.slice(0, jourApres.length)).toEqual(jourApres); expect(noel.length).toBeGreaterThan(jourApres.length + 200);
    expect(blanc(noel, 190)).toBeGreaterThan(15); for (const f of [1, 2, 3, 4, 5]) expect(blanc(noel, 448 - f * 49 + 43)).toBeGreaterThan(8);
    expect(jourApres.some(q => q.startsWith('#eef3fb'))).toBe(false); expect(noel.some(q => q.startsWith('rgba(232,239,250,0.9)|0.00,42.00,256.00,56.00'))).toBe(true);
  });
});

describe('T435 : chantiers, grille du jardin et rue Royale', () => {
  it('le soubassement de grès du portail du jardin (B755) : blond le jour, bleu et enneigé à Noël, rendu intact', () => {
    basculerRenvois('jour'); const { mesh } = chantiers(), g = mesh.geometry, p = g.attributes.position, N = g.attributes.normal, jour = g.attributes.color, garde = Float32Array.from(jour.array);
    const portail: number[] = []; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - 106.3) < 0.25 && p.getY(i) < 0.6 && Math.abs(p.getZ(i)) < EDGE.gateHalf + 0.1 && jour.getX(i) > jour.getZ(i) * 1.5) portail.push(i);
    expect(portail.length).toBeGreaterThan(40);
    basculerRenvois('noel'); const c = g.attributes.color; let dessus = 0;
    for (const i of portail) { expect(c.getZ(i) * LUMIERE_NOEL.chantier[2]).toBeGreaterThan(c.getX(i) * 1.05);
      if (N.getY(i) > 0.9) { dessus++; expect(c.getX(i)).toBeCloseTo(HIVER.neige[0] * lumiereHiver(0, 1, 0)[0], 3); } }
    expect(dessus).toBeGreaterThan(4);
    basculerRenvois('jour'); expect(g.attributes.color).toBe(jour); expect((jour.array as Float32Array).every((v, i) => v === garde[i])).toBe(true);
  });
  it('un mur de rue garde sa couleur le jour et au festival, et prend son gain bleu à Noël seulement', () => {
    let c: number[] = []; renvoyer({ color: { setRGB: (...v: number[]) => { c = v; } } }, [1, 0.5, 0.25], [2, 2, 2], [0.5, 1, 2]);
    basculerRenvois('noel'); expect(c).toEqual([0.5, 0.5, 0.5]); basculerRenvois('nuit'); expect(c).toEqual([1, 0.5, 0.25]); basculerRenvois('jour'); expect(c).toEqual([2, 1, 0.5]);
    expect(palaisSource.match(/NOEL_RUE\)/g)!.length).toBe(3);
  });
});

describe('T435 : fenêtres allumées à Noël', () => {
  it('une minorité, irrégulière, chaude, sous le plafond ; le festival garde ses quads', () => {
    const lire = (R?: typeof FENETRES_NOEL) => { const pos: number[] = [], col: number[] = [], idx: number[] = []; const n = fenetresLoin(null, pos, col, idx, R); return { n, pos, col, idx }; };
    const noel = lire(FENETRES_NOEL), nuit = lire(), travees = FACADES_LOIN.reduce((s, q) => s + q[3] * 4 * 6, 0);
    expect(noel.n).toBeGreaterThan(200); expect(noel.n).toBeLessThan(FENETRES_NOEL.max * 1.2); expect(noel.n).toBeLessThan(travees * 0.2);
    expect(nuit.n).toBeGreaterThan(noel.n * 1.2); expect(nuit.idx.length).toBe(nuit.n * 6); expect(LOIN.max).toBe(900);
    for (let i = 0; i < noel.col.length; i += 4) expect(noel.col[i]).toBeGreaterThan(noel.col[i + 2] * 3);
    expect(Math.max(...noel.idx)).toBeLessThan(noel.pos.length / 3);
    // moins de triangles que les fenêtres du festival, clartés, vitrines et lanternes comprises
    expect(noel.idx.length).toBeLessThan(nuit.idx.length);
  });
  it('vitrines et leur clarté sur la neige rue Royale, lanternes sur les deux palais : aucune hors de son plan de façade', () => {
    const pos: number[] = [], col: number[] = [], idx: number[] = [], garde = FACADES_LOIN.splice(0); fenetresLoin(null, pos, col, idx, FENETRES_NOEL); FACADES_LOIN.push(...garde);
    const zl = -OSM_REF.north.facadeY + 0.25; let lanternes = 0, vitrines = 0, sol = 0;
    for (let i = 0; i < pos.length; i += 3) { const a = col[i / 3 * 4 + 3]; if (Math.abs(pos[i + 2] - zl) < 1e-6) { if (a > 0) lanternes++; } else if (pos[i + 1] > 0.35) vitrines++; else { sol++; expect(Math.abs(pos[i])).toBeLessThan(30); } }
    expect(lanternes).toBe(34); expect(vitrines).toBeGreaterThan(4 * 10); expect(sol).toBe(vitrines);
  });
});
