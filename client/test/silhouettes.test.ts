// T155 : une personne de la foule d'ambiance dans le champ de la caméra est dessinée à toute distance, une seule fois : corps de
// foule jusqu'à la distance de relais, silhouette lointaine au-delà (avant : rien au-delà de 46 m). La vue du concert est
// construite sans page (banc-pose.ts) ; ce qui est dessiné est lu dans les matrices d'instance des maillages de la scène.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, AMB_N } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { AMB_LOIN, AMB_MARGE, buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, TENUE, geometriesFoule } from '../src/personnages/foule';
import { formeSilhouette, moyennesFoule, PHASE_GAUCHE } from '../src/personnages/silhouettes';

const NEAR = 4, SIL = 'foule-silhouettes';
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[];
const c = addAmbient(makeCrowd(), makeProps()), n0 = c.n0;
// la caméra du jeu au format du téléphone (844 × 390, 60° de champ vertical, 2,9 m de haut)
const cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.5, 1500);
beforeAll(async () => { b = await banc(1 + NEAR); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); foules = b.S.children.filter((o): o is THREE.InstancedMesh => o.name.startsWith('foule-')); });

/** Maillages de foule qui dessinent quelqu'un à la place de la personne i (à 1 mm près), une entrée par instance. */
function dessins(i: number): string[] {
  const x = specX(c, i), z = -specY(c, i), out: string[] = [];
  for (const m of foules) { const a = m.instanceMatrix.array; for (let k = 0; k < m.count; k++) if (Math.abs(a[k * 16 + 12] - x) < 1e-3 && Math.abs(a[k * 16 + 14] - z) < 1e-3) out.push(m.name); }
  return out;
}
/** Caméra à d m de la personne i (distance au sol), du côté donné, qui la regarde ; puis une image. */
function regarder(i: number, d: number, cap = 0.7, amb = AMB_N): string[] {
  const x = specX(c, i), y = specY(c, i);
  cam.position.set(x + d * Math.cos(cap), 2.9, -(y + d * Math.sin(cap))); cam.lookAt(x, 0.9, -y); cam.updateMatrixWorld();
  vue.update(0, cam, 150, 0, amb);
  return dessins(i);
}
// une personne d'ambiance à l'arrêt, gardée par la foule réduite (premier tiers), et une autre que la foule réduite retire
const tiers = Math.round(AMB_N / 3);
const gardee = () => { for (let i = n0; i < n0 + tiers; i++) if (c.amb.kind[i] !== 1) return i; throw new Error('personne'); };
const retiree = () => { for (let i = n0 + tiers; i < c.n; i++) if (c.amb.kind[i] !== 1) return i; throw new Error('personne'); };

describe('silhouettes lointaines de la foule d\'ambiance (T155)', () => {
  it('le maillage existe dès la création, vide, en un seul appel de dessin d\'au plus 40 triangles par personne', () => {
    expect(foules.length).toBe(FOULE.length * 3 + 1);
    const sil = foules.filter(m => m.name === SIL);
    expect(sil.length).toBe(1);
    expect(sil[0].count).toBe(0);
    const tri = sil[0].geometry.index!.count / 3;
    expect(tri).toBeLessThanOrEqual(40);
    expect(sil[0].geometry.getAttribute('map')).toBeUndefined();
    expect((sil[0].material as THREE.MeshBasicMaterial).map).toBeNull();
  });

  it('à 47, 100 et 180 m dans le champ, la personne est dessinée une fois, en silhouette ; plus près, en corps de foule', () => {
    const i = gardee();
    for (const d of [47, 100, 180, 300]) expect(regarder(i, d), `à ${d} m`).toEqual([SIL]);
    for (const d of [20, 30]) expect(regarder(i, d), `à ${d} m`).toEqual([`foule-${c.pf[i]}-2`]);
    // de dos à la personne : hors du champ, rien
    cam.position.set(specX(c, i) + 50, 2.9, -specY(c, i)); cam.lookAt(specX(c, i) + 100, 0.9, -specY(c, i)); cam.updateMatrixWorld(); vue.update(0, cam, 150, 0);
    expect(dessins(i)).toEqual([]);
  });

  it('toute la place vue d\'un coin : chaque personne d\'ambiance dans l\'image est dessinée une fois, personne deux fois', () => {
    for (const [px, py, tx, ty] of [[-150, -170, 60, 80], [150, 170, -60, -80], [0, -175, 0, 100]]) {
      cam.position.set(px, 2.9, -py); cam.lookAt(tx, 1, -ty); cam.updateMatrixWorld(); vue.update(0, cam, 150, 0);
      const P = new THREE.Vector3(); let dans = 0, loin = 0, max = 0;
      for (let i = n0; i < c.n; i++) {
        const d = dessins(i), dist = Math.hypot(specX(c, i) - px, specY(c, i) - py);
        expect(d.length, `personne ${i}`).toBeLessThanOrEqual(1);
        P.set(specX(c, i), 0.9, -specY(c, i)).applyMatrix4(cam.matrixWorldInverse); const devant = P.z < 0; P.applyMatrix4(cam.projectionMatrix);
        if (!devant || Math.abs(P.x) > 1 || Math.abs(P.y) > 1) continue;
        dans++; max = Math.max(max, dist);
        expect(d.length, `personne ${i} à ${dist.toFixed(0)} m`).toBe(1);
        if (dist > AMB_LOIN + AMB_MARGE) { loin++; expect(d[0]).toBe(SIL); }
        if (dist < AMB_LOIN - AMB_MARGE && dist > 17) expect(d[0]).toBe(`foule-${c.pf[i]}-2`);
      }
      // la scène éprouve bien le lointain : des dizaines de personnes au-delà du relais, jusqu'à plus de 200 m
      expect(dans).toBeGreaterThan(60); expect(loin).toBeGreaterThan(40); expect(max).toBeGreaterThan(200);
      expect(vue.etat().loin).toBeGreaterThanOrEqual(loin);
    }
  });

  it('relais avec marge : un seul changement à l\'aller, un seul au retour, jamais deux dessins ni aucun', () => {
    const i = gardee(), suite = (ds: number[]) => ds.map(d => { const r = regarder(i, d); expect(r.length, `à ${d.toFixed(1)} m`).toBe(1); return r[0] === SIL ? 1 : 0; });
    regarder(i, AMB_LOIN - 8);
    const pas: number[] = []; for (let d = AMB_LOIN - 6; d <= AMB_LOIN + 6.01; d += 0.2) pas.push(d);
    const aller = suite(pas), retour = suite([...pas].reverse());
    const change = (s: number[]) => s.reduce((n, v, k) => n + (k > 0 && v !== s[k - 1] ? 1 : 0), 0);
    expect(change(aller)).toBe(1); expect(change(retour)).toBe(1);
    const dAller = pas[aller.indexOf(1)], dRetour = [...pas].reverse()[retour.indexOf(0)];
    expect(dAller).toBeGreaterThan(AMB_LOIN + AMB_MARGE); expect(dAller).toBeLessThan(AMB_LOIN + AMB_MARGE + 0.25);
    expect(dRetour).toBeLessThan(AMB_LOIN - AMB_MARGE); expect(dRetour).toBeGreaterThan(AMB_LOIN - AMB_MARGE - 0.25);
    // la marge fait au moins 3 m
    expect(dAller - dRetour).toBeGreaterThan(3);
    // ±0,2 m autour de chaque seuil et au milieu de la marge, vingt allers-retours : le dessin ne change plus
    for (const [d0, arrivee] of [[AMB_LOIN + AMB_MARGE, AMB_LOIN - 8], [AMB_LOIN - AMB_MARGE, AMB_LOIN + 8], [AMB_LOIN, AMB_LOIN - 8], [AMB_LOIN, AMB_LOIN + 8]]) {
      regarder(i, arrivee);
      const s = suite(Array.from({ length: 40 }, (_, k) => d0 + (k % 2 ? 0.2 : -0.2)));
      expect(change(s), `autour de ${d0} m en venant de ${arrivee} m`).toBeLessThanOrEqual(1);
      expect(change(s.slice(2))).toBe(0);
    }
  });

  it('foule réduite par le garde-fou, personne sortie de la foule : dessinée une fois ou pas du tout, jamais deux', () => {
    const g = gardee(), r = retiree();
    for (const d of [30, 47, 100, 180]) {
      expect(regarder(g, d, 0.7, tiers).length, `gardée, à ${d} m`).toBe(1);
      expect(regarder(r, d, 0.7, tiers), `retirée, à ${d} m`).toEqual([]);
      expect(regarder(r, d).length, `revenue, à ${d} m`).toBe(1);
    }
    // sortie de la foule (frappée, enlacée : c'est alors un promeneur, dessiné par le rendu des personnages)
    c.out[g] = 1;
    for (const d of [30, 47, 100, 180]) expect(regarder(g, d), `sortie, à ${d} m`).toEqual([]);
    c.out[g] = 0;
    for (const d of [30, 47, 100, 180]) expect(regarder(g, d).length, `rentrée, à ${d} m`).toBe(1);
  });

  it('la silhouette a la taille, le cap et les couleurs de la personne', () => {
    const geos = geometriesFoule(), moy = moyennesFoule(geos), sil = foules.find(m => m.name === SIL)!, M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Vector3(), E = new THREE.Euler();
    const forme = formeSilhouette(); forme.computeBoundingBox(); const hForme = forme.boundingBox!.max.y;
    let vus = 0;
    for (let i = n0; i < c.n && vus < 40; i++) {
      if (c.amb.kind[i] === 1) continue;
      expect(regarder(i, 60)).toEqual([SIL]);
      const x = specX(c, i), z = -specY(c, i), a = sil.instanceMatrix.array; let k = -1;
      for (let q = 0; q < sil.count; q++) if (Math.abs(a[q * 16 + 12] - x) < 1e-3 && Math.abs(a[q * 16 + 14] - z) < 1e-3) k = q;
      M.fromArray(a, k * 16).decompose(T, Q, S); E.setFromQuaternion(Q, 'YXZ');
      const o = i * TENUE, t = vue.tenues.t, s = c.pf[i];
      // hauteur : celle du corps de foule de la personne (son modèle à sa taille), à 1 cm près
      expect(Math.abs(S.y * hForme - moy[s].haut * t[o + 10])).toBeLessThan(0.01);
      let dh = E.y - c.h[i]; dh -= 2 * Math.PI * Math.round(dh / (2 * Math.PI)); expect(Math.abs(dh)).toBeLessThan(1e-4);
      const lire = (nom: string) => { const at = sil.geometry.getAttribute(nom); return [at.getX(k), at.getY(k), at.getZ(k)]; };
      // haut, bas, cheveux : la teinte de la personne, ou la moyenne du vêtement d'origine de son modèle
      for (const [nom, q, cl] of [['aShirt', 0, 1], ['aBas', 3, 2], ['aChev', 6, 3]] as [string, number, number][]) {
        const v = lire(nom), att = t[o + q] < 0 ? [...moy[s].c.subarray(cl * 3, cl * 3 + 3)] : [t[o + q], t[o + q + 1], t[o + q + 2]];
        v.forEach((w, j) => expect(w).toBeCloseTo(att[j], 5));
      }
      lire('aPeau').forEach((w, j) => expect(w).toBeCloseTo(moy[s].c[12 + j] * t[o + 9], 5));
      expect(sil.geometry.getAttribute('aPas').getY(k)).toBe(0);
      vus++;
    }
    expect(vus).toBe(40);
    // moyennes par modèle : une taille d'adulte, une peau plus rouge que verte et plus verte que bleue, rien de noir ni de saturé
    moy.forEach(m => {
      expect(m.haut).toBeGreaterThan(1.6); expect(m.haut).toBeLessThan(1.95);
      expect(m.c[12]).toBeGreaterThan(m.c[13]); expect(m.c[13]).toBeGreaterThan(m.c[14]);
      for (let q = 3; q < 15; q++) { expect(m.c[q]).toBeGreaterThan(0.001); expect(m.c[q]).toBeLessThan(0.95); }
    });
  });

  it('un marcheur au loin bat des jambes, la gauche en avant quand le corps de foule a le pied gauche en avant', () => {
    // le cycle de marche d'un personnage complet est celui du corps de foule (ils se le passent au changement de corps)
    const { P, J } = b; P.look(0, 0, 0x808080); P.entree(0, 0);
    let t = 50, meilleur = -1, ou = 0;
    for (let k = 0; k < 600; k++, t += 1 / 60) {
      P.probe(0); P.pose(0, { x: k * 1.15 / 60, y: 0, h: 0, phase: 0, speed: 1.15 }, t);
      const ecart = J[16 * 3] - J[20 * 3];
      if (k > 120 && ecart > meilleur) { meilleur = ecart; ou = P.foulee(0); }
    }
    console.log(`T155 : pied gauche le plus en avant (${meilleur.toFixed(2)} m devant le droit) au cycle ${ou.toFixed(3)}`);
    let d = ou - PHASE_GAUCHE; d -= Math.round(d);
    expect(Math.abs(d)).toBeLessThan(0.06);
    // et la silhouette d'un marcheur reçoit son cycle et un battement, celle d'une personne arrêtée aucun
    const sil = foules.find(m => m.name === SIL)!, i = [...c.amb.kind.keys()].find(q => c.amb.kind[q] === 1 && c.loop[q] === 5)!;
    expect(regarder(i, 80)).toEqual([SIL]);
    const x = specX(c, i), z = -specY(c, i), a = sil.instanceMatrix.array; let k = -1;
    for (let q = 0; q < sil.count; q++) if (Math.abs(a[q * 16 + 12] - x) < 1e-3 && Math.abs(a[q * 16 + 14] - z) < 1e-3) k = q;
    const pas = sil.geometry.getAttribute('aPas');
    expect(pas.getY(k)).toBeGreaterThan(0.2);
    let dp = pas.getX(k) - (vue.pas(i) - PHASE_GAUCHE + 0.25); dp -= Math.round(dp); expect(Math.abs(dp)).toBeLessThan(1e-5);
  });
});
