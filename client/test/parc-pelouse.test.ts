// T1403 : la pelouse : bandes de tonte selon le regard, usure déchirée, brins des plans rapprochés seulement ; montée depuis le vrai paquet.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { SITE, TERRAIN as T } from '@shared/match-types';
import type { Parc } from '../src/match/types';
import { PRETES } from '../src/decor/outils';
import { lireParc, monterParc, PARC } from '../src/decor/parc';
import { BRINS, distanceLigne, HERBE, herbeDePres, peindreHerbe } from '../src/decor/parc-pelouse';
import { SH } from '../src/soleil';

let parc: Parc, brins: THREE.InstancedMesh, pelouse: THREE.Mesh, lignes: THREE.Mesh;
beforeAll(async () => {
  for (const k of ['plat', 'carte', 'grille'] as const) PRETES[k] ??= k === 'carte' ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial();
  const p = await lireParc(readFileSync(new URL(`../public/match/${PARC.FICHIER}`, import.meta.url), 'latin1')); let r: Parc | null = null; while (!r) r = monterParc(p, 50);
  parc = r; const de = (n: string) => parc.groupe.getObjectByName(n) as THREE.Mesh; brins = de('parc-brins') as THREE.InstancedMesh; pelouse = de('parc-pelouse'); lignes = de('parc-lignes');
}, 60000);
afterAll(() => parc.liberer());
const tri = (o: THREE.Mesh) => o.geometry.index!.count / 3, camera = new THREE.PerspectiveCamera(30, 2);
const placer = (x: number, y: number, z: number, vx: number, vy: number, vz: number) => { camera.position.set(SITE.x + x, z, -SITE.y - y); camera.lookAt(SITE.x + vx, vz, -SITE.y - vy); camera.updateMatrixWorld(); };
/** Lumière moyenne (normale · soleil) des sommets au soleil des bandes claires et des bandes sombres vues de dos, avec la matrice que Three calculera. */
const soleil = new THREE.Vector3(-SH.dx, 1 / SH.k, SH.dy).normalize();
function bandes(o = pelouse) {
  parc.groupe.updateMatrixWorld(true); const M = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld), N = new THREE.Matrix3().getNormalMatrix(M); o.normalMatrix.getNormalMatrix(M); N.copy(o.normalMatrix);
  const q = o.geometry.attributes.normal, s = soleil.clone().transformDirection(camera.matrixWorldInverse), v = new THREE.Vector3(), r = [0, 0, 0, 0]; let min = 9, max = 0;
  for (let i = 0; i < q.count; i++) { const t = q.getZ(i); if (Math.abs(t) < 0.9) continue; v.fromBufferAttribute(q, i).applyMatrix3(N); const l = v.length(); min = Math.min(min, l); max = Math.max(max, l); const c = v.normalize().dot(s), k = t > 0 ? 0 : 2; r[k] += c; r[k + 1]++; }
  return { ecart: r[0] / r[1] - r[2] / r[3], moyenne: (r[0] + r[2]) / (r[1] + r[3]), min, max };
}

it('caméra du match : moins d’appels et pas un triangle de plus qu’avant (T1397 : 19 et 51 120), aucun brin', () => {
  const m = parc.groupe.children.filter(o => o !== brins) as THREE.Mesh[]; expect(m.length).toBeLessThanOrEqual(18); expect(m.reduce((s, o) => s + tri(o), 0)).toBeLessThanOrEqual(51120);
  for (const [x, y] of [[0, 0], [42, 4], [-50, -30], [50, 30]]) { placer(x, y - 26, 14, x, y, 1); herbeDePres(camera, x, y); expect(brins.visible).toBe(false); expect(brins.count).toBe(0); }
});

it('tonte : les bandes s’échangent quand on passe de l’autre côté, sans saut, et la pelouse garde sa clarté', () => {
  placer(0, -26, 14, 0, 0, 1); const a = bandes(), l = bandes(lignes); placer(0, 26, 14, 0, 0, 1); const b = bandes();
  expect(Math.abs(a.ecart)).toBeGreaterThan(0.1); expect(b.ecart).toBeLessThan(-0.5 * a.ecart); expect(a.ecart * l.ecart).toBeGreaterThan(0);
  for (const r of [a, b]) { expect(r.moyenne).toBeGreaterThan(0.5); expect(r.moyenne).toBeLessThan(0.68); expect(r.min).toBeGreaterThan(0.5); expect(r.max).toBeLessThan(1.5); }
  let avant = NaN, saut = 0; for (let k = 0; k <= 360; k++) { const t = k * Math.PI / 180; placer(26 * Math.sin(t), -26 * Math.cos(t), 14, 0, 0, 1); const e = bandes().ecart; if (k) saut = Math.max(saut, Math.abs(e - avant)); avant = e; }
  expect(saut).toBeLessThan(0.01);
});

it('tonte : passage doux d’une bande à l’autre, bord jamais droit', () => {
  const p = pelouse.geometry.attributes.position, q = pelouse.geometry.attributes.normal, bord: number[] = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 5.25; if (Math.abs(x) < 0.4 && Math.abs(q.getZ(i)) > 0.9) bord.push(x); }
  expect(bord.length).toBeGreaterThan(40); expect(Math.min(...bord.map(Math.abs))).toBeGreaterThan(0.03);
  const d = bord.filter(x => x > 0), m = d.reduce((s, x) => s + x, 0) / d.length; expect(Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / d.length)).toBeGreaterThan(0.02);
});

it('image : deux bandes ordinaires vertes, usure devant le but sans disque, peinte par petites tranches', () => {
  const g = peindreHerbe(); let n = 1, r = g.next(); while (!r.done) { n++; r = g.next(); } expect(n).toBeGreaterThan(250);
  const { px } = r.value, m = 5 * HERBE.col / HERBE.cote, h = HERBE.long / HERBE.haut, marge = (HERBE.col - 5.25) / 2;
  const jaune = (x: number, y: number) => { const c = Math.min(2, Math.floor((x - T.demiL + 15.75) / 5.25)), X = Math.round(((2 + c) * HERBE.col + marge + x - (T.demiL - 15.75 + c * 5.25)) / m), Y = Math.round((y + HERBE.long / 2) / h); let s = 0; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const k = ((Y + j) * HERBE.cote + X + i) * 4; s += px[k] / px[k + 1]; } return s / 169; };
  let vert = 0; for (let k = 0; k < px.length; k += 4 * 997) { const x = k / 4 % HERBE.cote * m; if (x < 2 * HERBE.col) vert = Math.max(vert, px[k] / px[k + 1]); } expect(vert).toBeLessThan(0.95);
  // à 1,1 m de la ligne l'herbe est râpée, à 9 m elle ne l'est pas ; à distance égale du cœur de l'usure, rien d'uniforme
  expect(jaune(T.demiL - 1.1, 0.3)).toBeGreaterThan(jaune(T.demiL - 8.5, 4) + 0.12);
  const tour = Array.from({ length: 24 }, (_, i) => jaune(T.demiL - 1.6 + 0.8 * Math.cos(i * 0.2618), 0.3 + 2 * Math.sin(i * 0.2618))); expect(Math.max(...tour) - Math.min(...tour)).toBeGreaterThan(0.1);
});

it('brins : 1 appel, 40 000 triangles au plus, entiers de près, rentrés avant leur limite sans saut quand on recule ou quand le point bouge', () => {
  const H = () => { const a = brins.instanceMatrix.array, m = new Map<string, number>(); for (let i = 0; i < brins.count; i++) m.set(`${a[i * 16 + 12].toFixed(2)} ${a[i * 16 + 14].toFixed(2)}`, a[i * 16 + 5]); return m; };
  const saut = (a: Map<string, number>, b: Map<string, number>) => { let s = 0; for (const k of new Set([...a.keys(), ...b.keys()])) s = Math.max(s, Math.abs((a.get(k) ?? 0) - (b.get(k) ?? 0))); return s * BRINS.haut; };
  let max = 0; for (const [x, y] of [[8, 2], [0, 0], [41.5, 0], [51.3, 33], [-3.17, 12.91]]) { placer(x + 2, y - 3, 0.4, x, y, 0.2); herbeDePres(camera, x, y); max = Math.max(max, brins.count); expect(brins.visible).toBe(true); }
  expect(max).toBeGreaterThan(110); expect(max * tri(brins)).toBeLessThanOrEqual(40000); placer(10, -1, 0.4, 8, 2, 0.2); herbeDePres(camera, 8, 2); expect(Math.max(...H().values())).toBeGreaterThan(0.95);
  // recul de 2 cm par image entre 5 et 8 m ; puis le point avance de 2 cm, la caméra avec lui (4 mm de brin par image au plus)
  let a = H(), pire = 0; for (let d = 3.6; d < 8; d += 0.02) { placer(8, 2 - d, 0.5, 8, 2, 0.2); herbeDePres(camera, 8, 2); const b = H(); if (d > 3.7) pire = Math.max(pire, saut(a, b)); a = b; } expect(brins.visible).toBe(false); expect(pire).toBeLessThan(0.004);
  a = new Map(); pire = 0; for (let x = 20; x < 24; x += 0.02) { placer(x, -1, 0.5, x, 2, 0.2); herbeDePres(camera, x, 2); const b = H(); if (a.size) pire = Math.max(pire, saut(a, b)); a = b; } expect(pire).toBeLessThan(0.004);
});

it('brins : râpés là où l’herbe l’est, devant les deux buts', () => {
  const moyenne = (x: number, y: number) => { placer(x - Math.sign(x) * 2, y - 2, 0.5, x, y, 0.2); herbeDePres(camera, x, y); const a = brins.instanceMatrix.array; let s = 0, n = 0; for (let i = 0; i < brins.count; i++) if (Math.hypot(a[i * 16 + 12] - x, -a[i * 16 + 14] - y) < 0.7) { s += a[i * 16 + 5]; n++; } return s / n; };
  for (const s of [1, -1]) expect(moyenne(s * (T.demiL - 1.2), 0.3 * s)).toBeLessThan(0.6 * moyenne(s * 45, 15));
});

it('brins : couchés comme la bande où ils sont, courts sur les lignes', () => {
  placer(5.25, -1, 0.5, 5.25, 2, 0.2); herbeDePres(camera, 5.25, 2); const a = brins.instanceMatrix.array, sens = new Set<string>(); for (let i = 0; i < brins.count; i++) sens.add(`${a[i * 16 + 12] >= 5.25} ${a[i * 16 + 6] > 0}`); expect(sens.size).toBe(2);
  placer(30, 31, 0.5, 30, 34, 0.2); herbeDePres(camera, 30, T.demil); for (let i = 0; i < brins.count; i++) if (Math.abs(-a[i * 16 + 14] - T.demil + 0.06) < 0.1) expect(a[i * 16 + 5]).toBeLessThan(0.31);
  for (const [x, y] of [[0, 20], [T.demiL - 0.06, 20], [T.demiL - T.surfaceX + 0.06, 10], [T.demiL - T.penalty, 0], [T.rond - 0.06, 0]]) expect(distanceLigne(x, y), `${x} ${y}`).toBeLessThan(0.02); expect(distanceLigne(25, 15)).toBeGreaterThan(2);
});
