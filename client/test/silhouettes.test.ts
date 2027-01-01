// T155 : une personne de la foule d'ambiance dans le champ de la caméra est dessinée à toute distance, une seule fois : corps de
// foule jusqu'à la distance de relais, silhouette lointaine au-delà (avant : rien au-delà de 46 m). La vue du concert est
// construite sans page (banc-pose.ts) ; ce qui est dessiné est lu dans les matrices d'instance des maillages de la scène.
import { cachee } from '../src/personnages/caches';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, AMB_N } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { AMB_ETALE, AMB_LOIN, AMB_MARGE, buildConcertView, relaisDe, type ConcertView } from '../src/concert';
import { FOULE, TENUE, geometriesFoule, teinteLoin } from '../src/personnages/foule';
import { moyennesFoule, PHASE_GAUCHE } from '../src/personnages/silhouettes';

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
// images laissées à la foule réduite par le garde-fou pour retirer ou rendre les gens de l'image (concert.ts : 0,8 s)
const GARDE = 70;
// une personne d'ambiance à l'arrêt, gardée par la foule réduite (premier tiers), et une autre que la foule réduite retire
const tiers = Math.round(AMB_N / 3);
const gardee = () => { for (let i = n0; i < n0 + tiers; i++) if (c.amb.kind[i] !== 1) return i; throw new Error('personne'); };
const retiree = () => { for (let i = n0 + tiers; i < c.n; i++) if (c.amb.kind[i] !== 1) return i; throw new Error('personne'); };

describe('silhouettes lointaines de la foule d\'ambiance (T155)', () => {
  it('le maillage existe dès la création, vide, en un seul appel de dessin d\'au plus 52 triangles et 60 sommets par personne', () => {
    // trois niveaux et le niveau fin de T371 (corps, mèches) par modèle, plus les silhouettes
    expect(foules.length).toBe(FOULE.length * 5 + 1);
    const sil = foules.filter(m => m.name === SIL);
    expect(sil.length).toBe(1);
    expect(sil[0].count).toBe(0);
    const tri = sil[0].geometry.index!.count / 3;
    expect(tri).toBeLessThanOrEqual(52); expect(sil[0].geometry.getAttribute('position').count).toBeLessThanOrEqual(60);
    expect(sil[0].geometry.getAttribute('map')).toBeUndefined();
    expect((sil[0].material as THREE.MeshBasicMaterial).map).toBeNull();
  });

  it('à 60, 100 et 180 m dans le champ, la personne est dessinée une fois, en silhouette ; sous 46 m, en corps de foule', () => {
    const i = gardee();
    for (const d of [60, 100, 180, 300]) expect(regarder(i, d), `à ${d} m`).toEqual([SIL]);
    for (const d of [20, 30, 45.5]) expect(regarder(i, d), `à ${d} m`).toEqual([`foule-${c.pf[i]}-2`]);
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
        // T391 : sauf qui est entièrement derrière la toile de fond du concert
        if (cachee(px, py, 2.9, specX(c, i), specY(c, i), 0)) { expect(d.length, `personne ${i}, cachée`).toBe(0); continue; }
        dans++; max = Math.max(max, dist);
        expect(d.length, `personne ${i} à ${dist.toFixed(0)} m`).toBe(1);
        if (dist > AMB_LOIN + AMB_ETALE + AMB_MARGE) { loin++; expect(d[0]).toBe(SIL); }
        if (dist < AMB_LOIN - AMB_MARGE && dist > 17) expect(d[0]).toBe(`foule-${c.pf[i]}-2`);
      }
      // la scène éprouve bien le lointain : des dizaines de personnes au-delà du relais, jusqu'à plus de 200 m
      expect(dans).toBeGreaterThan(60); expect(loin).toBeGreaterThan(40); expect(max).toBeGreaterThan(200);
      expect(vue.etat().loin).toBeGreaterThanOrEqual(loin);
    }
  });

  it('relais avec marge : un seul changement à l\'aller, un seul au retour, jamais deux dessins ni aucun', () => {
    const i = gardee(), R = relaisDe(i), suite = (ds: number[]) => ds.map(d => { const r = regarder(i, d); expect(r.length, `à ${d.toFixed(1)} m`).toBe(1); return r[0] === SIL ? 1 : 0; });
    regarder(i, R - 8);
    const pas: number[] = []; for (let d = R - 6.1; d <= R + 6.01; d += 0.2) pas.push(d);
    const aller = suite(pas), retour = suite([...pas].reverse());
    const change = (s: number[]) => s.reduce((n, v, k) => n + (k > 0 && v !== s[k - 1] ? 1 : 0), 0);
    expect(change(aller)).toBe(1); expect(change(retour)).toBe(1);
    const dAller = pas[aller.indexOf(1)], dRetour = [...pas].reverse()[retour.indexOf(0)];
    expect(dAller).toBeGreaterThan(R + AMB_MARGE); expect(dAller).toBeLessThan(R + AMB_MARGE + 0.25);
    expect(dRetour).toBeLessThan(R - AMB_MARGE); expect(dRetour).toBeGreaterThan(R - AMB_MARGE - 0.25);
    // la marge fait au moins 3 m
    expect(dAller - dRetour).toBeGreaterThan(3);
    // ±0,2 m autour de chaque seuil et au milieu de la marge, vingt allers-retours : le dessin ne change plus
    for (const [d0, arrivee] of [[R + AMB_MARGE, R - 8], [R - AMB_MARGE, R + 8], [R, R - 8], [R, R + 8]]) {
      regarder(i, arrivee);
      const s = suite(Array.from({ length: 40 }, (_, k) => d0 + (k % 2 ? 0.2 : -0.2)));
      expect(change(s), `autour de ${d0} m en venant de ${arrivee} m`).toBeLessThanOrEqual(1);
      expect(change(s.slice(2))).toBe(0);
    }
  });

  it('relais propre à chacun : jamais de silhouette sous 46 m, et un groupe ne change pas de corps d\'un bloc', () => {
    const r: number[] = []; for (let i = n0; i < c.n; i++) r.push(relaisDe(i));
    // sous 46 m tout le monde a son corps de foule, comme avant T155
    expect(Math.min(...r) - AMB_MARGE).toBeGreaterThanOrEqual(46);
    expect(Math.max(...r)).toBeLessThan(AMB_LOIN + AMB_ETALE); expect(Math.max(...r) - Math.min(...r)).toBeGreaterThan(AMB_ETALE - 0.5);
    for (let k = 1; k < r.length; k++) expect(Math.abs(r[k] - r[k - 1])).toBeGreaterThan(2);
    // le groupe le plus serré (une personne à l'arrêt et ses 7 plus proches voisins à l'arrêt), approché de 70 à 40 m par pas de
    // 0,2 m : les 8 changements de corps s'étalent sur un trajet plus long que la profondeur du groupe le long du regard (avec un
    // relais commun ils tiendraient dans cette profondeur), jamais plus de 2 au même pas
    const debout = [...Array(c.n - n0).keys()].map(k => k + n0).filter(k => c.amb.kind[k] !== 1), ecart = (a: number, q: number) => Math.hypot(specX(c, a) - specX(c, q), specY(c, a) - specY(c, q));
    const proches = (i: number) => [...debout].sort((a, q) => ecart(a, i) - ecart(q, i)).slice(0, 8);
    const i = debout.reduce((m, k) => ecart(proches(k)[7], k) < ecart(proches(m)[7], m) ? k : m), groupe = proches(i), prof = Math.max(...groupe.map(k => specX(c, k))) - Math.min(...groupe.map(k => specX(c, k)));
    expect(ecart(groupe[7], i)).toBeLessThan(6);
    regarder(i, 80, 0); let avant = groupe.map(k => dessins(k)[0]), pire = 0, total = 0, d0 = 0, d1 = 0;
    expect(avant.every(v => v === SIL)).toBe(true);
    for (let d = 70; d >= 40; d -= 0.2) { regarder(i, d, 0); const ap = groupe.map(k => dessins(k)[0]), n = ap.filter((v, k) => v !== avant[k]).length; if (n) { d0 ||= d; d1 = d; } pire = Math.max(pire, n); total += n; avant = ap; }
    console.log(`T155 : groupe de 8 profond de ${prof.toFixed(1)} m, changements de corps de ${d0.toFixed(1)} à ${d1.toFixed(1)} m, ${pire} au plus au même pas`);
    expect(total).toBe(8); expect(pire).toBeLessThanOrEqual(2); expect(d0 - d1).toBeGreaterThan(prof + 0.5);
    expect(avant.every(v => v !== undefined && v !== SIL)).toBe(true);
  });

  it('foule réduite par le garde-fou (image refaite au même instant : l\'état voulu), personne sortie de la foule : dessinée une fois ou pas du tout, jamais deux', () => {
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

  it('foule réduite par le garde-fou : hors de l\'image d\'un coup, dans l\'image les plus loin d\'abord et quelques-uns par image', () => {
    const P = new THREE.Vector3(), dansImage = (i: number) => { P.set(specX(c, i), 0.9, -specY(c, i)).applyMatrix4(cam.matrixWorldInverse); if (P.z >= 0) return false; P.applyMatrix4(cam.projectionMatrix); return Math.abs(P.x) < 1 && Math.abs(P.y) < 1; };
    let horloge = 100; const voir = (amb: number, dt = 1 / 60) => { horloge += dt; vue.update(0, cam, 150, horloge, amb); const d = new Uint8Array(c.n); for (let i = n0; i < c.n; i++) d[i] = dessins(i).length; return d; };
    cam.position.set(-150, 2.9, 170); cam.lookAt(60, 1, -80); cam.updateMatrixWorld();
    const dist = (i: number) => Math.hypot(specX(c, i) + 150, specY(c, i) + 170);
    for (let k = 0; k < GARDE; k++) voir(AMB_N);
    for (const [vers, sens] of [[tiers, 0], [AMB_N, 1]] as [number, number][]) {
      let avant = voir(vers === tiers ? AMB_N : tiers); const aChanger = [...avant.keys()].filter(i => i >= n0 + tiers && dansImage(i));
      // la scène éprouve la règle : des dizaines de gens de l'image à retirer (130 de 194 dans la revue)
      expect(aChanger.length).toBeGreaterThan(40);
      let images = 0, faits = 0, pire = 0;
      for (; images < GARDE && faits < aChanger.length; images++) {
        const ap = voir(vers), change = aChanger.filter(i => ap[i] !== avant[i]), reste = aChanger.filter(i => ap[i] !== sens);
        // quelques-uns par image : 120 par seconde, ou 2,5 fois par seconde ceux qui restaient (toute la foule à changer comptée)
        expect(change.length, `image ${images}`).toBeLessThanOrEqual(Math.ceil(Math.max(120, (AMB_N - tiers) * 2.5) / 60));
        // les plus loin d'abord : personne de ceux qui restent n'est plus loin qu'un de ceux qui viennent de changer
        if (change.length && reste.length) expect(Math.max(...reste.map(dist))).toBeLessThanOrEqual(Math.min(...change.map(dist)) + 1e-6);
        pire = Math.max(pire, change.length); faits += change.length; avant = ap;
      }
      expect(faits).toBe(aChanger.length); expect(images).toBeLessThan(60); expect(images).toBeGreaterThan(12); expect(pire).toBeGreaterThanOrEqual(2);
      // et tout le monde de l'image est dessiné une fois (gardés) ou pas du tout (retirés)
      for (let i = n0; i < c.n; i++) if (dansImage(i)) expect(avant[i], `personne ${i}`).toBe(i - n0 < vers ? 1 : 0);
    }
    // hors de l'image : la caméra retournée découvre la foule déjà réduite, sans attendre
    cam.position.set(150, 2.9, -170); cam.lookAt(400, 1, -400); cam.updateMatrixWorld(); voir(AMB_N); voir(tiers);
    cam.lookAt(-60, 1, 80); cam.updateMatrixWorld(); const d = voir(tiers);
    // (la caméra s'est retournée d'une image à l'autre : les retirés étaient hors de l'image quand la foule a été réduite)
    let vus = 0; for (let i = n0 + tiers; i < c.n; i++) if (dansImage(i)) { vus++; expect(d[i], `personne ${i}`).toBe(0); }
    expect(vus).toBeGreaterThan(40);
    for (let k = 0; k < GARDE; k++) voir(AMB_N);
    // une image refaite au même instant, ou après un saut de l'horloge : l'état voulu tout de suite, même dans l'image
    for (const saut of [0, 3]) { const e = voir(tiers, saut); for (let i = n0 + tiers; i < c.n; i++) expect(e[i], `saut ${saut} s, personne ${i}`).toBe(0); for (let k = 0; k < GARDE; k++) voir(AMB_N); }
  });

  it('la silhouette a la taille, le cap et les couleurs de la personne', () => {
    const geos = geometriesFoule(), moy = moyennesFoule(geos), sil = foules.find(m => m.name === SIL)!, M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Vector3(), E = new THREE.Euler();
    let vus = 0;
    for (let i = n0; i < c.n && vus < 40; i++) {
      if (c.amb.kind[i] === 1) continue;
      expect(regarder(i, 60)).toEqual([SIL]);
      const x = specX(c, i), z = -specY(c, i), a = sil.instanceMatrix.array; let k = -1;
      for (let q = 0; q < sil.count; q++) if (Math.abs(a[q * 16 + 12] - x) < 1e-3 && Math.abs(a[q * 16 + 14] - z) < 1e-3) k = q;
      M.fromArray(a, k * 16).decompose(T, Q, S); E.setFromQuaternion(Q, 'YXZ');
      const o = i * TENUE, t = vue.tenues.t, s = c.pf[i];
      // taille et carrure : celles du corps de foule de la personne (même matrice ; la forme du modèle : silhouettes-forme.test.ts)
      expect(S.y).toBeCloseTo(t[o + 10], 5); expect(S.x).toBeCloseTo(t[o + 11], 5); expect(S.z).toBeCloseTo(t[o + 11], 5);
      expect(sil.geometry.getAttribute('aPas').getZ(k)).toBe(s);
      let dh = E.y - c.h[i]; dh -= 2 * Math.PI * Math.round(dh / (2 * Math.PI)); expect(Math.abs(dh)).toBeLessThan(1e-4);
      const lire = (nom: string) => { const at = sil.geometry.getAttribute(nom); return [at.getX(k), at.getY(k), at.getZ(k)]; };
      // haut, bas, cheveux : la teinte de la personne, ou la moyenne du vêtement d'origine de son modèle
      for (const [nom, q, cl] of [['aShirt', 0, 1], ['aBas', 3, 2], ['aChev', 6, 3]] as [string, number, number][]) {
        const v = lire(nom), att = t[o + q] < 0 ? [...moy[s].subarray(cl * 3, cl * 3 + 3)] : [0, 1, 2].map(x => cl === 3 ? teinteLoin(s, t[o + q + x]) : t[o + q + x]);
        v.forEach((w, j) => expect(w).toBeCloseTo(att[j], 5));
      }
      lire('aPeau').forEach((w, j) => expect(w).toBeCloseTo(moy[s][12 + j] * t[o + 9], 5));
      expect(sil.geometry.getAttribute('aPas').getY(k)).toBe(0);
      vus++;
    }
    expect(vus).toBe(40);
    // moyennes par modèle : une peau plus rouge que verte et plus verte que bleue, rien de noir ni de saturé
    moy.forEach(m => {
      expect(m[12]).toBeGreaterThan(m[13]); expect(m[13]).toBeGreaterThan(m[14]);
      for (let q = 3; q < 15; q++) { expect(m[q]).toBeGreaterThan(0.001); expect(m[q]).toBeLessThan(0.95); }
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
