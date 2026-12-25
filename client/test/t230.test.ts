// T230 — chevaux sculptés, seconde passe : cheval de biais sur son piédestal, pièces fines à une maille plus serrée, les deux
// groupes d'une paire en pendants dans un seul maillage, niveau lointain. Les figures sont maillées ici comme dans le jeu, et
// la pièce `bords` construite sans navigateur, ses tâches différées jouées.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { OSM_HORSES } from '@shared/map-data';
import { Decor } from '../src/decor/contexte';
import { bords } from '../src/decor/bords';
import { materiauxPalais } from '../src/decor/palais';
import { aile, ECHELLE, FIN, groupe, LACET, LOIN_D, LOIN_MARGE, marly, miroir, morceau, PIVOT, REPERES, SOCLE, T210_TRIANGLES } from '../src/decor/chevaux';
import { RECOUVRE, Sculpt } from '../src/sculpture';

const degrade = () => ({ addColorStop() { /* rien */ } });
const ctx2d = () => new Proxy({} as Record<string | symbol, unknown>, { get: (_t, k) => k === 'getImageData' || k === 'createImageData' ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
  : k === 'createLinearGradient' || k === 'createRadialGradient' ? degrade : k === 'measureText' ? () => ({ width: 0 }) : () => undefined, set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() { /* rien */ } }) };

type P3 = [number, number, number];
const E = ECHELLE, tri = (g: THREE.BufferGeometry) => Math.min(g.index!.count, g.drawRange.count) / 3;
/** Sommets de la figure (au-dessus de la tablette), en mètres du modèle, dans le repère du cheval : x en travers, hauteur
 *  au-dessus du piédestal, z vers l'avant du cheval ; `m` : les mêmes dans le repère du groupe. */
function figure(g: THREE.BufferGeometry): { c: P3[]; m: P3[] } {
  const p = g.attributes.position, c: P3[] = [], m: P3[] = [], co = Math.cos(LACET), si = Math.sin(LACET);
  for (let i = 0; i < p.count; i++) if (p.getY(i) > SOCLE + 0.03) { const x = p.getX(i) / E, y = (p.getY(i) - SOCLE) / E, z = p.getZ(i) / E - PIVOT;
    m.push([x, y, z + PIVOT]); c.push([x * co - z * si, y, x * si + z * co + PIVOT]); }
  return { c, m };
}
const min = (v: P3[], k: number) => v.reduce((a, q) => Math.min(a, q[k]), 1e9), max = (v: P3[], k: number) => v.reduce((a, q) => Math.max(a, q[k]), -1e9);
const pieces = (s: () => Sculpt) => [morceau(s(), 'gros'), morceau(s(), 'fin')];
const PM = pieces(marly), PA = pieces(aile), gm = groupe(PM), ga = groupe(PA), lm = groupe([morceau(marly(), 'loin')]), la = groupe([morceau(aile(), 'loin')]), M = figure(gm), A = figure(ga);
/** Sommets sous le ventre, entre postérieurs et antérieurs : le jour par où le cheval se lit de loin. */
const sousVentre = (v: P3[]) => v.filter(q => q[2] > 0.3 && q[2] < 0.9 && q[1] > 0.75 && q[1] < 1.6 && Math.abs(q[0]) < 0.7).length;

describe('T230 : chevaux sculptés, seconde passe', () => {
  it('le piédestal seul garde l\'enveloppe de toujours (mouluré depuis T252 : 146 triangles, `t252.test.ts`) ; la figure tient au-dessus de sa tablette, seules les ailes en débordent', () => {
    const p = groupe(); p.computeBoundingBox();
    expect(tri(p)).toBe(146); expect(p.boundingBox!.min.toArray().map(v => +v.toFixed(3) + 0)).toEqual([-1.9, 0, -3]); expect(p.boundingBox!.max.toArray().map(v => +v.toFixed(3))).toEqual([1.9, SOCLE, 3]);
    for (const v of [M.m, A.m]) { expect(max(v, 2) * E).toBeLessThan(3); expect(min(v, 2) * E).toBeGreaterThan(-3); expect(max(v, 0) * E).toBeLessThan(1.9); }
    expect(min(M.m, 0) * E).toBeGreaterThan(-1.9); expect(min(A.m, 0) * E).toBeGreaterThan(-2.25);
    expect(min(A.m.filter(q => Math.abs(q[0]) * E > 1.9), 1)).toBeGreaterThan(2.8);
  });
  it('budget : au plus 1 250 triangles de plus que le groupe de T210, moins de 600 au loin ; indexé, couleur à trois composantes, sans uv', () => {
    expect(tri(gm)).toBeLessThanOrEqual(T210_TRIANGLES.marly + 1250 + 122); expect(tri(ga)).toBeLessThanOrEqual(T210_TRIANGLES.aile + 1250 + 122);
    expect(tri(gm)).toBeGreaterThan(2600); expect(tri(ga)).toBeGreaterThan(2600);
    for (const g of [lm, la]) { expect(tri(g)).toBeLessThan(600 + 122); expect(tri(g)).toBeGreaterThan(300 + 122); }
    for (const g of [gm, ga, lm, la]) { expect(g.attributes.color.itemSize).toBe(3); expect(g.attributes.uv).toBeUndefined(); expect(g.attributes.normal.count).toBe(g.attributes.position.count); }
  });
  it('cheval cabré : oreilles au sommet, tête longue et ramenée, antérieurs en l\'air, postérieurs posés, queue en panache', () => {
    for (const v of [M.c, A.c]) {
      const axe = v.filter(q => Math.abs(q[0]) < 0.75 && q[2] > 0.4), haut = axe.reduce((a, q) => q[1] > a[1] ? q : a), nez = axe.filter(q => q[1] > 3 && q[1] < 3.6).reduce((a, q) => q[2] > a[2] ? q : a);
      // les oreilles dépassent la nuque ; le bout du nez est loin en avant d'elles et bien plus bas : une tête longue, pas une boule
      expect(haut[1]).toBeGreaterThan(REPERES.nuque[1] + 0.3); expect(nez[2]).toBeGreaterThan(haut[2] + 0.45); expect(nez[1]).toBeLessThan(haut[1] - 0.9);
      // l'encolure est plus mince que le tronc : à mi-hauteur, en avant de la crinière, sa demi-largeur est moindre que celle du tronc
      const demi = (y: number, z0: number, z1: number, large: number) => max(v.filter(q => q[1] > y - 0.13 && q[1] < y + 0.13 && q[2] > z0 && q[2] < z1 && Math.abs(q[0]) < large).map(q => [Math.abs(q[0]), 0, 0] as P3), 0);
      expect(demi(3.5, 0.45, 1.0, 0.34)).toBeLessThan(0.3); expect(demi(3.5, 0.45, 1.0, 0.34)).toBeGreaterThan(0.12); expect(demi(2.3, -0.5, 0.1, 0.6)).toBeGreaterThan(0.36);
      // rien ne touche le sol en avant du poitrail ; les sabots postérieurs sont posés ; la queue monte au-dessus de la croupe et retombe
      const devant = v.filter(q => q[2] > 1.05 && q[2] < 1.5 && Math.abs(q[0]) < 0.5 && q[1] < 3);
      expect(min(devant, 1)).toBeGreaterThan(1.6); expect(min(devant, 1)).toBeLessThan(2.1);
      expect(min(v.filter(q => q[2] < -0.3 && q[2] > -0.9 && Math.abs(q[0]) > 0.15 && Math.abs(q[0]) < 0.5), 1)).toBeLessThan(0.1);
      const queue = v.filter(q => q[2] < -1.5 && Math.abs(q[0]) < 0.6);
      expect(max(queue, 1)).toBeGreaterThan(REPERES.croupe[1] + 0.45); expect(min(queue, 1)).toBeLessThan(1.1);
    }
  });
  it('du jour sous le ventre, entre postérieurs et antérieurs ; le rocher de T210 le bouchait (témoin)', () => {
    expect(sousVentre(M.c)).toBe(0); expect(sousVentre(A.c)).toBe(0);
    const s = new Sculpt(0xffffff, 0); s.ell([0, 0.75, -0.02], [0.46, 0.95, 0.62], undefined, 0.2, undefined, undefined, 0.035);
    const p = s.mesh(0.2, 0.01, 0.02).attributes.position, t: P3[] = []; for (let i = 0; i < p.count; i++) t.push([p.getX(i), p.getY(i), p.getZ(i)]);
    expect(sousVentre(t)).toBeGreaterThan(8);
  });
  it('le cheval est posé de biais : la tête du côté extérieur, la queue de l\'autre', () => {
    // le bout du nez (le point de la tête le plus en avant du cheval) et le bout de la queue (le plus en arrière), dans le repère du groupe
    for (const v of [M, A]) { const nez = v.c.reduce((a, q, k) => Math.abs(q[0]) < 0.6 && q[1] > 3 && q[1] < 3.6 && q[2] > v.c[a][2] ? k : a, 0), bout = v.c.reduce((a, q, k) => q[2] < v.c[a][2] ? k : a, 0);
      expect(v.m[nez][0]).toBeGreaterThan(0.5); expect(v.m[bout][0]).toBeLessThan(-0.9); }
  });
  it('Marly a son palefrenier debout devant le cheval, bras levé vers la bride ; le groupe du jardin a deux ailes et un cavalier', () => {
    const pal = M.m.filter(q => q[0] > 0.6 && q[2] > 1.6), ici = A.m.filter(q => q[0] > 0.6 && q[2] > 1.6);
    expect(min(pal, 1)).toBeLessThan(0.15); expect(max(pal, 1)).toBeGreaterThan(2.2); expect(ici.length).toBe(0);
    // jambes écartées : du jour entre elles à mi-mollet
    const mollets = pal.filter(q => q[1] > 0.3 && q[1] < 0.45).map(q => q[2]).sort((a, b) => a - b);
    expect(Math.max(...mollets.slice(1).map((z, k) => z - mollets[k]))).toBeGreaterThan(0.2);
    for (const sx of [-1, 1]) { expect(max(A.c.filter(q => q[0] * sx > 0.75 && q[2] < -0.3), 1)).toBeGreaterThan(3.6); expect(M.c.filter(q => q[0] * sx > 0.75 && q[2] < -0.3 && q[1] > 3).length).toBe(0); }
    const dos = (v: P3[]) => max(v.filter(q => Math.abs(q[0]) < 0.35 && q[2] < -0.45 && q[2] > -0.9), 1);
    expect(dos(A.c)).toBeGreaterThan(3.9); expect(dos(M.c)).toBeLessThan(3.2);
  });
  it('deux mailles du même champ : pièces fines plus serrées, aucun jour entre les deux zones, normales inchangées', () => {
    const arete = (g: THREE.BufferGeometry) => { const p = g.attributes.position, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(); let s = 0;
      for (let i = 0; i < ix.count; i += 3) s += a.fromBufferAttribute(p, ix.getX(i)).distanceTo(b.fromBufferAttribute(p, ix.getX(i + 1))); return s / (ix.count / 3); };
    expect(arete(PM[1])).toBeLessThan(arete(PM[0]) * 0.75);
    // toute la surface maillée d'un seul tenant à la maille fine est couverte par l'une des deux zones, à moins d'une maille large
    const tout = marly().mesh(FIN, 0.01, 0.02).attributes.position, pts: P3[] = [];
    for (const g of PM) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) pts.push([p.getX(i), p.getY(i), p.getZ(i)]); }
    let pire = 0; for (let i = 0; i < tout.count; i += 2) { const x = tout.getX(i), y = tout.getY(i), z = tout.getZ(i); let d = 1e9; for (const q of pts) { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (e < d) d = e; } if (d > pire) pire = d; }
    expect(Math.sqrt(pire)).toBeLessThan(RECOUVRE);
    // la normale d'un sommet reste le gradient du champ entier (les primitives écartées autour du sommet n'y comptaient pas)
    const s = marly(), g = s.mesh(0.2, 0.01, 0.02), p = g.attributes.position, n = g.attributes.normal, e = 0.1; s.grow = 0.02;
    for (let i = 0; i < p.count; i += 7) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = new THREE.Vector3(s.field(x + e, y, z) - s.field(x - e, y, z), s.field(x, y + e, z) - s.field(x, y - e, z), s.field(x, y, z + e) - s.field(x, y, z - e)).normalize();
      expect(Math.abs(v.x - n.getX(i)) + Math.abs(v.y - n.getY(i)) + Math.abs(v.z - n.getZ(i))).toBeLessThan(1e-5); }
  });
  it('le pendant est le miroir du groupe, faces vers l\'extérieur', () => {
    const dehors = (g: THREE.BufferGeometry) => { const p = g.attributes.position, n = g.attributes.normal, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(); let ok = 0;
      for (let i = 0; i < ix.count; i += 3) { const i0 = ix.getX(i), i1 = ix.getX(i + 1), i2 = ix.getX(i + 2); a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1).sub(a); c.fromBufferAttribute(p, i2).sub(a); b.cross(c);
        m.fromBufferAttribute(n, i0).add(a.fromBufferAttribute(n, i1)).add(a.fromBufferAttribute(n, i2)); if (b.dot(m) > 0) ok++; }
      return ok / (ix.count / 3); };
    const r = miroir(gm); expect(dehors(gm)).toBeGreaterThan(0.995); expect(dehors(r)).toBeGreaterThan(0.995);
    for (let i = 0; i < gm.attributes.position.count; i += 97) { expect(r.attributes.position.getX(i)).toBe(-gm.attributes.position.getX(i)); expect(r.attributes.position.getY(i)).toBe(gm.attributes.position.getY(i)); }
  });
  it('dans le décor : un maillage par paire et un par niveau, têtes vers l\'extérieur de la paire, bascule au loin avec sa marge', () => {
    const d = new Decor(new THREE.Scene(), null as never); d.skyTex = new THREE.CanvasTexture(document.createElement('canvas')); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize();
    materiauxPalais(d); bords(d); for (const f of d.differe) f();
    const nord = OSM_HORSES[0][1] > 0 ? 0 : 1, yN = OSM_HORSES[nord][1], yS = OSM_HORSES[1 - nord][1];
    for (const [nom, un, cx] of [['marly', gm, OSM_HORSES[0][0] - 1.2], ['ailes', ga, -OSM_HORSES[0][0] + 1.2]] as const) {
      const pres = d.scene.getObjectByName('t230-' + nom) as THREE.InstancedMesh, loin = d.scene.getObjectByName('t230-' + nom + '-loin') as THREE.InstancedMesh;
      expect(pres.count).toBe(1); expect(tri(pres.geometry)).toBe(2 * tri(un)); expect(tri(loin.geometry)).toBeLessThan(1200 + 244); expect(tri(loin.geometry)).toBeGreaterThan(600);
      // l'avant de chaque groupe (son point le plus avancé vers la place : nez du cheval, palefrenier) est du côté extérieur de la
      // paire, au nord de son piédestal pour le groupe nord, au sud pour l'autre, et les deux groupes ont la même hauteur
      const p = pres.geometry.attributes.position, nez = [[1e9, 0, 0], [1e9, 0, 0]], haut = [0, 0];
      for (let i = 0; i < p.count; i++) { const k = p.getZ(i) < 0 ? 0 : 1; if (p.getY(i) < SOCLE + 0.5) continue; if (Math.abs(p.getX(i)) < Math.abs(nez[k][0])) nez[k] = [p.getX(i), p.getY(i), p.getZ(i)]; haut[k] = Math.max(haut[k], p.getY(i)); }
      expect(-nez[0][2]).toBeGreaterThan(yN + 0.5); expect(-nez[1][2]).toBeLessThan(yS - 0.5); expect(haut[0]).toBeCloseTo(haut[1], 4); expect(haut[0]).toBeGreaterThan(SOCLE + 5.3);
      for (const a of nez) expect(Math.abs(a[0])).toBeLessThan(Math.abs(cx) - 1.5);
      // bascule : en s'éloignant du milieu de la paire par pas de 20 cm, une seule bascule, à LOIN_D + marge ; au retour, une seule, à LOIN_D − marge
      const cy = (yN + yS) / 2, dir = cx < 0 ? 1 : -1, etat = (dist: number) => { for (const f of d.lods) f(cx + dir * dist, cy); expect(pres.visible).toBe(!loin.visible); return pres.visible; };
      const bascules: number[] = []; let avant = etat(LOIN_D - 10); expect(avant).toBe(true);
      for (let x = LOIN_D - 10; x <= LOIN_D + 10; x += 0.2) { const v = etat(x); if (v !== avant) bascules.push(x); avant = v; }
      for (let x = LOIN_D + 10; x >= LOIN_D - 10; x -= 0.2) { const v = etat(x); if (v !== avant) bascules.push(x); avant = v; }
      expect(bascules.length).toBe(2); expect(bascules[0]).toBeGreaterThan(LOIN_D + LOIN_MARGE - 0.01); expect(bascules[0]).toBeLessThan(LOIN_D + LOIN_MARGE + 0.21);
      expect(bascules[1]).toBeLessThan(LOIN_D - LOIN_MARGE + 0.01); expect(bascules[1]).toBeGreaterThan(LOIN_D - LOIN_MARGE - 0.21);
      // un va-et-vient de 20 cm autour de chaque seuil, après la bascule, ne change plus rien
      etat(LOIN_D + LOIN_MARGE + 0.1); for (const x of [-0.1, 0.1, -0.1, 0.1]) expect(etat(LOIN_D + LOIN_MARGE + x)).toBe(false);
      etat(LOIN_D - LOIN_MARGE - 0.1); for (const x of [0.1, -0.1, 0.1, -0.1]) expect(etat(LOIN_D - LOIN_MARGE + x)).toBe(true);
    }
  });
});
