// T322 — palais du nord : leurs ombres prennent la lumière chaude renvoyée par la place ; Madeleine et platanes lointains, vus de la place.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { LOGGIA, OMBRE_PALAIS, ombreGalerie, ombreLoggia, ombreNue } from '../src/facades';
import { Maille, MADELEINE, madeleine, PLATANES_LOIN, platanesLoin, relaisRoyale, lointainNuit, TEMPLE_LOIN, TEMPLE_NUIT } from '../src/lointain';
import { arbresLoin, CARTE_N } from '../src/decor/arbres-loin';
import { verdureEtMassifs } from '../src/decor/verdure';
import { SH, basculerRenvois, suivreRenvois } from '../src/soleil';

type V3 = readonly number[];
const G = globalThis as unknown as Record<string, unknown>;
const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
G.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const lum = (c: V3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// (plafondArc : au-dessus de la clé des arcades, 6,14 m)
const FROID = OMBRE_PALAIS[0] / OMBRE_PALAIS[2], plafondArc = 6.2;

describe('T322 : murs à l\'ombre des palais du nord', () => {
  it('de jour : la même pierre, chaude, nettement plus sombre qu\'au soleil, plus claire vers le sol, plus sombre sous le plafond', () => {
    expect(FROID).toBeLessThan(0.9);
    for (const o of [ombreLoggia(LOGGIA.bas), ombreLoggia(13), ombreGalerie(0), ombreGalerie(2), ombreNue()]) {
      // T1124 : le portique est une masse sombre derrière ses colonnes (0,45 à 0,8 de la pierre au soleil avant), à peine chaude, jamais ardoise
      expect(o[0] / o[2]).toBeGreaterThan(1.02); expect(o[0] / o[2]).toBeLessThan(1.45); expect(o[0]).toBeGreaterThan(o[1]); expect(o[1]).toBeGreaterThan(o[2]);
      expect(lum(o)).toBeGreaterThan(0.24); expect(lum(o)).toBeLessThan(0.5); }
    for (const [f, y] of [[ombreLoggia, [LOGGIA.bas, 13, 17.5, LOGGIA.haut]], [ombreGalerie, [0, 2, 4, plafondArc]]] as const)
      for (let k = 1; k < y.length; k++) expect(lum(f(y[k]))).toBeLessThan(lum(f(y[k - 1])));
    expect(lum(ombreLoggia(LOGGIA.haut)) / lum(ombreLoggia(LOGGIA.bas))).toBeLessThan(0.65); expect(lum(ombreGalerie(plafondArc)) / lum(ombreGalerie(0))).toBeLessThan(0.5);
  });
  it('de nuit : les valeurs d\'avant, au bit près (les arcades éclairées ne changent pas)', () => {
    const fois = (k: number) => OMBRE_PALAIS.map(c => c * k);
    for (const [o, k] of [[ombreLoggia(LOGGIA.bas, 'nuit'), 1.65], [ombreLoggia(LOGGIA.haut, 'nuit'), 1.35], [ombreGalerie(0, 'nuit'), 0.8], [ombreGalerie(plafondArc, 'nuit'), 0.3], [ombreNue('nuit'), 1]] as const)
      fois(k).forEach((c, i) => expect(o[i]).toBeCloseTo(c, 12));
  });
  it('les abonnés sont appelés une fois par changement de monde, jamais deux fois pour le même', () => {
    const vus: string[] = []; suivreRenvois(m => vus.push(m));
    for (const m of ['nuit', 'nuit', 'jour', 'noel', 'jour', 'jour'] as const) basculerRenvois(m);
    expect(vus).toEqual(['nuit', 'jour', 'noel', 'jour']);
  });
});

/** Triangles tournés vers la place (sud) : centre [x, y de la simulation, hauteur], aire vue de face, luminance. */
function faces(m: Maille): { c: V3; a: number; l: number }[] {
  const r = []; for (let t = 0; t < m.i.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => m.i[t + k] * 3), P = m.p, aire = ((P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a])) / 2;
    if (aire > 1e-6) r.push({ c: [(P[a] + P[b] + P[c]) / 3, -(P[a + 2] + P[b + 2] + P[c + 2]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3], a: aire, l: (lum(m.c.slice(a, a + 3)) + lum(m.c.slice(b, b + 3)) + lum(m.c.slice(c, c + 3))) / 3 }); }
  return r;
}
const moyenne = (F: { a: number; l: number }[]) => F.reduce((s, f) => s + f.a * f.l, 0) / F.reduce((s, f) => s + f.a, 0);
const lumiere = (nx: number, ny: number, nz: number): [number, number, number] => { const l = 0.4 + 0.6 * Math.max(0, nz * 0.6 + ny * 0.5 - nx * 0.6); return [l, l, l]; };

describe('T322 : la Madeleine et ses platanes, vus de la place', () => {
  it('façade sud : huit fûts clairs sur un fond noir, ombre sous la corniche, tympan entre rampants plus clairs, perron en bandes', () => {
    const m = new Maille(lumiere); madeleine(m); const F = faces(m), so = MADELEINE.socle, he = so + MADELEINE.col, ht = he + MADELEINE.ent, ys = MADELEINE.y - MADELEINE.d / 2;
    const futs = F.filter(f => f.c[2] > so + 1 && f.c[2] < he - 1.8 && Math.abs(f.c[1] - ys - 1.7) < 1), cella = F.filter(f => f.c[2] > so + 1 && f.c[2] < he && f.c[1] > ys + 8 && f.c[1] < ys + 14 && f.a > 50);
    expect(new Set(futs.map(f => Math.round((f.c[0] + MADELEINE.w / 2 - 1.7) / ((MADELEINE.w - 3.4) / 7)))).size).toBe(8);
    expect(cella.length).toBeGreaterThan(0); expect(moyenne(futs) / moyenne(cella)).toBeGreaterThan(5);
    const larmier = F.filter(f => f.c[2] > he + 2.1 && f.c[2] < he + 2.6 && f.a > 5 && Math.abs(f.c[1] - ys) < 0.01), corniche = F.filter(f => f.c[2] > he + 2.7 && f.c[2] < ht && f.a > 5);
    expect(moyenne(corniche) / moyenne(larmier)).toBeGreaterThan(2);
    const tympan = F.filter(f => f.c[2] > ht && f.a > 100), rampants = F.filter(f => f.c[2] > ht && f.a > 10 && f.a < 60 && Math.abs(f.c[1] - ys) < 0.01);
    expect(tympan.length).toBe(1); expect(rampants.length).toBeGreaterThan(1); expect(moyenne(rampants) / tympan[0].l).toBeGreaterThan(1.5);
    // girons au soleil et contremarches à l'ombre, à tour de rôle
    const marches = F.filter(f => f.c[2] < so && f.a > 5 && Math.abs(f.c[0]) < 10 && f.c[1] < 502.4).sort((a, b) => a.c[2] - b.c[2]); expect(marches.length).toBeGreaterThanOrEqual(12);
    expect(Math.max(...marches.map(f => f.l)) / Math.min(...marches.map(f => f.l))).toBeGreaterThan(1.4);
    expect(m.i.length / 3).toBeLessThan(500);
  });
  it('rien ne dépasse de l\'église de la zone, qui l\'enveloppe quand la rue est ouverte (le témoin : 0,4 m plus au sud, il dépasse)', async () => {
    const C = ZONES.find(z => z.nom === 'madeleine')!, t: string = readFileSync('public/zones/' + nomPaquet(C), 'utf8'), Z = lirePaquet(await decompresser(deBase64(t)), C, t.length), eglise = new THREE.Group();
    for (const q of Z.mailles.filter(q => q.nom.startsWith('madeleine-eglise'))) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(q.att.position.a), 3)); g.setIndex([...q.idx!]); eglise.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); }
    eglise.updateMatrixWorld(true);
    const m = new Maille(lumiere), r = new THREE.Raycaster(), n = new THREE.Vector3(), d = new THREE.Vector3(); madeleine(m);
    const dehors = (sud: number): number => { let k = 0; for (const o of [[3, 6, -440], [-15, 6, -460], [28, 6, -470]].map(p => new THREE.Vector3(...p))) for (let i = 0; i < m.i.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(q => new THREE.Vector3(...m.p.slice(m.i[i + q] * 3, m.i[i + q] * 3 + 3))); for (const q of [a, b, c]) q.z += sud;
      if (n.copy(b).sub(a).cross(c.clone().sub(a)).dot(d.copy(o).sub(a)) <= 0) continue;
      for (const [u, v] of [[0.33, 0.33], [0.1, 0.1], [0.8, 0.1], [0.1, 0.8]]) { const p = a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v); if (p.y < 0.05) continue;
        const D = d.copy(p).sub(o).length(); r.set(o, d.normalize()); const h = r.intersectObject(eglise, true)[0]; if (!h || h.distance > D + 0.005) k++; } } return k; };
    expect(dehors(0)).toBe(0); expect(dehors(0.4)).toBeGreaterThan(20);
  });
  it('le soir, le temple est éclairé (teinte chaude, à lui seul) ; de jour elle est neutre', () => {
    lointainNuit(true); expect(TEMPLE_LOIN.value.toArray()).toEqual([...TEMPLE_NUIT]); expect(TEMPLE_NUIT[0]).toBeGreaterThan(TEMPLE_NUIT[2] * 2);
    lointainNuit(false); expect(TEMPLE_LOIN.value.toArray()).toEqual([1, 1, 1]);
  });
  it('platanes : des images d\'arbres en queue des massifs, que la zone de la rue coupe en ouvrant ; plus aucune boîte de feuillage', () => {
    const P = platanesLoin(), n = P.length / CARTE_N; expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(80);
    for (const [x0, x1, y0, y1] of PLATANES_LOIN) { let k = 0; for (let q = 0; q < P.length; q += CARTE_N) if (P[q] > x0 - 1 && P[q] < x1 + 1 && P[q + 1] > y0 - 1 && P[q + 1] < y1 + 1) k++; expect(k).toBeGreaterThanOrEqual(3); }
    const s = new THREE.Scene(); expect(arbresLoin(s, new THREE.Object3D(), 8)).not.toBeNull();
    const seul = verdureEtMassifs(new THREE.Scene(), [])!, w = verdureEtMassifs(s, [], P)!;
    expect(w.count).toBe(seul.count + n); expect(w.userData.garde).toBe(seul.count); expect(seul.userData.garde).toBeUndefined();
    expect(ZONES.find(z => z.nom === 'royale')!.remplace).toContain(w.name);
    // au-dessus de 6 m, l'ancien relais portait six boîtes : rien n'y reste dans les bandes
    const m = new Maille(() => [1, 1, 1]); relaisRoyale(m); let dedans = 0;
    for (let k = 0; k < m.p.length; k += 3) { const x = m.p[k], y = -m.p[k + 2]; if (m.p[k + 1] > 5.9 && m.p[k + 1] < 17.6 && PLATANES_LOIN.some(q => x >= q[0] && x <= q[1] && y >= q[2] && y <= q[3])) dedans++; }
    expect(dedans).toBe(0); expect(SH).toBeDefined();
  });
});
