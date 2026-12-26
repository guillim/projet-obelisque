// T155, deuxième passe : la silhouette lointaine a la surface et la largeur du corps de foule qu'elle relaie, modèle par modèle
// (la première forme, la même pour tous, couvrait 1,29 fois les pixels du corps : le changement de corps sautait aux yeux).
// Les deux corps de chaque personne d'ambiance à l'arrêt sont lus dans la scène (banc-pose.ts, aucune page), le corps de foule
// posé par ses os comme le fait son nuanceur, puis peints de face, de profil et de trois quarts sur une trame de 1 cm.
// T155_MESURE=1 imprime les mesures par modèle.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, TENUE } from '../src/personnages/foule';
import { ANNEAUX, poserFoule, sommetSilhouette } from '../src/personnages/silhouettes';

const SIL = 'foule-silhouettes', MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T155_MESURE;
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array, large: number;
const c = addAmbient(makeCrowd(), makeProps()), n0 = c.n0;
const cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.5, 1500);
beforeAll(async () => {
  b = await banc(5); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, 4); foules = b.S.children.filter((o): o is THREE.InstancedMesh => o.name.startsWith('foule-'));
  // la texture des os de la foule, telle que le matériau la donne à son nuanceur
  const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never);
  const t = sh.uniforms.uBones.value as THREE.DataTexture; os = t.image.data as Float32Array; large = t.image.width;
});

/** Triangles peints sur une trame de 1 cm, vus de face (cap 0 : z, y), de profil (cap π/2 : x, y) ou de biais ; rend la trame 300 × 220. */
function peindre(P: ArrayLike<number>, ix: ArrayLike<number>, cap: number): Uint8Array {
  const G = new Uint8Array(300 * 220), kx = Math.sin(cap), kz = Math.cos(cap), U = (v: number) => kx * P[v] + kz * P[v + 2];
  for (let j = 0; j < ix.length; j += 3) {
    const a = ix[j] * 3, bb = ix[j + 1] * 3, cc = ix[j + 2] * 3, ax = U(a), ay = P[a + 1], bx = U(bb), by = P[bb + 1], cx = U(cc), cy = P[cc + 1];
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
    const u0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) + 1.5) * 100)), u1 = Math.min(299, Math.ceil((Math.max(ax, bx, cx) + 1.5) * 100)), v0 = Math.max(0, Math.floor(Math.min(ay, by, cy) * 100)), v1 = Math.min(219, Math.ceil(Math.max(ay, by, cy) * 100));
    for (let gu = u0; gu <= u1; gu++) for (let gv = v0; gv <= v1; gv++) {
      const px = (gu + 0.5) / 100 - 1.5, py = (gv + 0.5) / 100, l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
      if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) G[gv * 300 + gu] = 1;
    }
  }
  return G;
}
/** Surface (m²) entre deux hauteurs, et plus grande largeur d'une ligne (m). */
function mesure(G: Uint8Array, y0 = 0, y1 = 2.2): { aire: number; large: number } {
  let n = 0, l = 0;
  for (let gv = Math.round(y0 * 100); gv < Math.round(y1 * 100); gv++) { let a = 300, z = -1; for (let gu = 0; gu < 300; gu++) if (G[gv * 300 + gu]) { n++; a = Math.min(a, gu); z = gu; } l = Math.max(l, z - a + 1); }
  return { aire: n / 1e4, large: l / 100 };
}
const instance = (m: THREE.InstancedMesh, i: number) => { const a = m.instanceMatrix.array, x = specX(c, i), z = -specY(c, i); for (let k = 0; k < m.count; k++) if (Math.abs(a[k * 16 + 12] - x) < 1e-3 && Math.abs(a[k * 16 + 14] - z) < 1e-3) return k; return -1; };
function regarder(i: number, d: number): void { const x = specX(c, i), y = specY(c, i); cam.position.set(x + d, 2.9, -y); cam.lookAt(x, 0.9, -y); cam.updateMatrixWorld(); vue.update(0, cam, 150, 0); }
const index = (g: THREE.BufferGeometry) => g.getIndex()!.array;
/** Corps de foule de la personne i tel qu'il est dessiné à 46 m, juste avant le relais (son modèle, son maintien, sa taille), dans le repère du
 *  corps. T262 : 30 m avant ; à cette distance les gens debout prennent des attitudes (bras levé, main à la nuque), défaites au-delà de 44 m. */
function corps(i: number): { P: Float32Array; ix: ArrayLike<number> } {
  regarder(i, 46);
  const m = foules.find(q => q.name === `foule-${c.pf[i]}-2`)!, k = instance(m, i); expect(k, `corps de foule de ${i}`).toBeGreaterThanOrEqual(0);
  const P = poserFoule(m.geometry, os, Math.round(m.geometry.getAttribute('aRow').getX(k)) * large * 4), a = m.instanceMatrix.array, e = [Math.hypot(a[k * 16], a[k * 16 + 1], a[k * 16 + 2]), a[k * 16 + 5], Math.hypot(a[k * 16 + 8], a[k * 16 + 9], a[k * 16 + 10])];
  for (let v = 0; v < P.length; v++) P[v] *= e[v % 3];
  return { P, ix: index(m.geometry) };
}
/** Silhouette de la personne i telle qu'elle est dessinée à 65 m ; `profil` : un autre profil que le sien (témoin). */
function silhouette(i: number, profil?: { pr: ArrayLike<number>; o: number }): { P: Float32Array; ix: ArrayLike<number> } {
  regarder(i, 65);
  const m = foules.find(q => q.name === SIL)!, k = instance(m, i); expect(k, `silhouette de ${i}`).toBeGreaterThanOrEqual(0);
  const g = m.geometry, an = g.getAttribute('aAnneau'), co = g.getAttribute('aCoin'), ja = g.getAttribute('aJambe'), pr = profil?.pr ?? (m.userData.profil as Float32Array), o = profil?.o ?? Math.round(g.getAttribute('aPas').getZ(k)) * ANNEAUX * 4;
  const a = m.instanceMatrix.array, e = [Math.hypot(a[k * 16], a[k * 16 + 1], a[k * 16 + 2]), a[k * 16 + 5], Math.hypot(a[k * 16 + 8], a[k * 16 + 9], a[k * 16 + 10])], P = new Float32Array(an.count * 3);
  for (let v = 0; v < an.count; v++) sommetSilhouette(pr, o, Math.round(an.getX(v)), co.getX(v), co.getY(v), ja.getX(v)).forEach((w, q) => { P[v * 3 + q] = w * e[q]; });
  return { P, ix: index(g) };
}
// Les dimensions de la première forme de T155, les mêmes pour tous les modèles (mises à la taille de la personne) : le témoin
// que ce test doit refuser.
// Par anneau : hauteur, demi-profondeur, demi-largeur, écart de la jambe, pour une taille de 1,74 m.
const PREMIERE = [0, 0.085, 0.055, 0.08, 0.9, 0.095, 0.08, 0.085, 0.9, 0.105, 0.2, 0, 1.17, 0.1075, 0.2125, 0, 1.45, 0.11, 0.225, 0, 1.45, 0.0975, 0.0825, 0, 1.74, 0.1, 0.085, 0];
// T155_MESURE : les chiffres sans juger
const juger = (f: () => void) => { if (!MESURE) f(); };
const med = (v: number[]) => [...v].sort((p, q) => p - q)[Math.floor(v.length / 2)];
const arretes = () => [...Array(c.n - n0).keys()].map(k => k + n0).filter(i => c.amb.kind[i] !== 1 && c.loop[i] !== 5);

describe('forme des silhouettes lointaines (T155, deuxième passe)', () => {
  it('même surface que le corps de foule en moyenne sur quatre directions, par modèle et par personne ; la première forme est refusée', () => {
    const R = FOULE.map(() => ({ tous: [] as number[], face: [] as number[], profil: [] as number[], biais: [] as number[], largeur: [] as number[], jambes: [] as number[], tronc: [] as number[], tete: [] as number[], avant: [] as number[], maintiens: new Set<number>() }));
    const CAPS = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4];
    for (const i of arretes()) {
      const s = c.pf[i], B = corps(i), S = silhouette(i), H = B.P.reduce((m, v, k) => k % 3 === 1 ? Math.max(m, v) : m, 0), r = R[s];
      const bf = CAPS.map(cap => peindre(B.P, B.ix, cap)), sf = CAPS.map(cap => peindre(S.P, S.ix, cap)), part = (y0?: number, y1?: number) => CAPS.map((_, q) => mesure(sf[q], y0, y1).aire / mesure(bf[q], y0, y1).aire), moy = (v: number[]) => v.reduce((p, q) => p + q, 0) / v.length;
      const t = part(); r.tous.push(moy(t)); r.face.push(t[0]); r.profil.push(t[1]); r.biais.push((t[2] + t[3]) / 2);
      r.largeur.push(mesure(sf[0], 0.5 * H, 0.8 * H).large / mesure(bf[0], 0.5 * H, 0.8 * H).large);
      r.jambes.push(moy(part(0, 0.45 * H))); r.tronc.push(moy(part(0.5 * H, 0.82 * H))); r.tete.push(moy(part(0.9 * H)));
      // témoin : la première forme, à la taille de la personne
      const e = H / 1.74, A = silhouette(i, { pr: PREMIERE.map(v => v * e), o: 0 }); r.avant.push(moy(CAPS.map((cap, q) => mesure(peindre(A.P, A.ix, cap)).aire / mesure(bf[q]).aire)));
      r.maintiens.add(c.loop[i] === 3 ? vue.tenues.t[i * TENUE + 12] : c.loop[i]);
      // la tête de la silhouette arrive à la hauteur du corps
      expect(Math.abs(S.P.reduce((m, v, k) => k % 3 === 1 ? Math.max(m, v) : m, 0) - H), `taille de ${i}`).toBeLessThan(0.02 + 0.03 * H);
    }
    const f = (v: number[]) => `${med(v).toFixed(2)} (${Math.min(...v).toFixed(2)} à ${Math.max(...v).toFixed(2)})`;
    R.forEach((r, s) => {
      if (MESURE) console.log(`T155 modèle ${s} : ${r.face.length} personnes, ${r.maintiens.size} maintiens ; surface silhouette / corps : quatre directions ${f(r.tous)}, face ${f(r.face)}, profil ${f(r.profil)}, trois quarts ${f(r.biais)}, jambes ${f(r.jambes)}, tronc ${f(r.tronc)}, tête ${f(r.tete)}, largeur hors tout du tronc ${f(r.largeur)} ; première forme, quatre directions ${f(r.avant)}`);
      juger(() => {
      // assez de gens et de maintiens pour juger
      // (T303 : sept corps se partagent les mêmes personnes ; la borne suit la part égale, elle valait 15 pour quatre corps, et
      // cinq maintiens : mesuré 13 à 28 personnes et 3 à 8 maintiens par corps, le moins servi étant h3)
      expect(r.face.length, `modèle ${s}`).toBeGreaterThan(0.6 * R.reduce((a, q) => a + q.face.length, 0) / R.length); expect(r.face.length, `modèle ${s}`).toBeGreaterThan(8); expect(r.maintiens.size).toBeGreaterThanOrEqual(3);
      // médiane du modèle : la surface moyenne sur quatre directions à 8 % près (mesuré : 1,01 à 1,06) ; chaque personne, quel que soit son maintien, à 15 % près
      expect(Math.abs(med(r.tous) - 1), `quatre directions, modèle ${s}`).toBeLessThan(0.08);
      expect(Math.min(...r.tous), `modèle ${s}`).toBeGreaterThan(0.85); expect(Math.max(...r.tous), `modèle ${s}`).toBeLessThan(1.15);
      // chaque direction : de face et de profil un peu sous le corps, de trois quarts un peu au-dessus (un pavé pour un corps rond)
      // (mesuré : face 0,94 à 0,98, profil 0,92 à 0,95, trois quarts 1,09 à 1,17)
      for (const [nom, v, max] of [['face', r.face, 1.08], ['profil', r.profil, 1.08], ['trois quarts', r.biais, 1.2]] as [string, number[], number][]) { expect(med(v), `${nom}, modèle ${s}`).toBeGreaterThan(0.85); expect(med(v), `${nom}, modèle ${s}`).toBeLessThan(max); }
      // jambes, tronc et tête chacun pour soi, et la largeur hors tout du tronc (bras compris)
      expect(Math.abs(med(r.jambes) - 1), `jambes, modèle ${s}`).toBeLessThan(0.15); expect(Math.abs(med(r.tronc) - 1), `tronc, modèle ${s}`).toBeLessThan(0.12); expect(Math.abs(med(r.tete) - 1), `tête, modèle ${s}`).toBeLessThan(0.2);
      expect(med(r.largeur), `largeur, modèle ${s}`).toBeGreaterThan(0.65); expect(med(r.largeur), `largeur, modèle ${s}`).toBeLessThan(1.1);
      });
    });
    // le témoin : la première forme dépasse la borne sur trois modèles au moins (elle était taillée sur le plus large)
    expect(R.filter(r => Math.abs(med(r.avant) - 1) >= 0.08).length).toBeGreaterThanOrEqual(3);
    // et les quatre profils diffèrent : la largeur de la poitrine varie de plus de 25 % d'un modèle à l'autre
    const pr = foules.find(q => q.name === SIL)!.userData.profil as Float32Array, poitrine = FOULE.map((_, s) => pr[(s * ANNEAUX + 3) * 4 + 2]);
    expect(Math.max(...poitrine) / Math.min(...poitrine)).toBeGreaterThan(1.25);
  });

  it('une forme de personne : jambes séparées, tronc plus large que le cou, tête plus étroite que les épaules', () => {
    const pr = foules.find(q => q.name === SIL)!.userData.profil as Float32Array;
    expect(pr.length).toBe(FOULE.length * ANNEAUX * 4);
    // (T303 : à la cheville, anneau 0, la jambe nue de h5 fait 1,85 cm de demi-largeur ; 2 cm et plus en pantalon)
    FOULE.forEach((_, s) => {
      const a = (r: number, q: number) => pr[(s * ANNEAUX + r) * 4 + q];
      for (let r = 0; r < ANNEAUX; r++) { expect(a(r, 1), `profondeur ${s}/${r}`).toBeGreaterThan(0.02); expect(a(r, 2), `largeur ${s}/${r}`).toBeGreaterThan(r ? 0.02 : 0.015); expect(a(r, 1)).toBeLessThan(0.25); expect(a(r, 2)).toBeLessThan(0.3); }
      // hauteurs dans l'ordre : sol, entrejambe (42 à 52 % de la taille), poitrine, cou (plus de 80 %), sommet
      const H = a(6, 0);
      expect(a(0, 0)).toBe(0); expect(a(1, 0) / H).toBeGreaterThan(0.42); expect(a(1, 0) / H).toBeLessThan(0.52); expect(a(2, 0)).toBe(a(1, 0));
      expect(a(3, 0)).toBeGreaterThan(a(2, 0) + 0.2); expect(a(4, 0)).toBeGreaterThan(a(3, 0) + 0.05); expect(a(4, 0) / H).toBeGreaterThan(0.8); expect(a(5, 0)).toBe(a(4, 0)); expect(H).toBeGreaterThan(1.6); expect(H).toBeLessThan(1.95);
      // les jambes ne se chevauchent pas, le cou est plus étroit que la poitrine et que la tête n'est large, la tête plus étroite que la poitrine
      expect(a(0, 3)).toBeGreaterThanOrEqual(a(0, 2) - 1e-6); expect(a(1, 3)).toBeGreaterThanOrEqual(a(1, 2) - 1e-6);
      expect(a(4, 2)).toBeLessThan(0.75 * a(3, 2)); expect(Math.max(a(5, 2), a(6, 2))).toBeLessThan(a(3, 2));
    });
  });
});
