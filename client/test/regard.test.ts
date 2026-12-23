// La tête se tourne vers la personne regardée (T119, B70), sans navigateur : deux personnes posées image par image sur le banc de
// test/banc-pose.ts, à 120 Hz (deux poses par pas de simulation), horloge décalée de ±2 ms. Le lacet de la tête est lu sur l'os
// posé (rotation de la sonde), par rapport au cap rendu.
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { RAYON, GARDE_R, PART, MAX, VIT } from '../src/personnages/regard';
import { ACT_JAB } from '../src/personnages/gestes';

const NB = 22, TETE = 5, HZ = 120;
let b: Banc; const q = new THREE.Quaternion(), v = new THREE.Vector3(), q0 = new THREE.Quaternion();
let t = 9000, f = 0;
/** Lacet de la tête par rapport au buste, lu dans la sonde juste après la pose. */
function lacet(J: Float32Array): number {
  q.fromArray(J, NB * 3 + 1 + TETE * 4); q0.fromArray(J, NB * 3 + 1 + 3 * 4).invert(); v.set(1, 0, 0).applyQuaternion(q0.multiply(q));
  return Math.atan2(-v.z, v.x);
}
/** Une image : la personne 0 en (0, 0) cap 0, la personne 1 en (x, y), et un témoin (2) seul à 50 m, même profil, même pose, même
 *  tirage du maintien (cle, heure). Rend le lacet de la tête de 0 moins celui du témoin : ce que la couche ajoute, quel que soit le maintien. */
function image(x: number, y: number, o: Partial<Pose> = {}, voisin = true, v0 = 0): number {
  t += 1 / HZ + (f++ % 3 - 1) * 0.002;
  if (voisin) b.P.pose(1, { x, y, h: Math.PI, phase: 0, speed: 0 }, t); else b.P.hide(1);
  const J = b.P.probe(2); b.P.pose(2, { x: 50, y: 50, h: 0, phase: 0, speed: v0, cle: 7, heure: t, ...o }, t); const temoin = lacet(J);
  b.P.probe(0); b.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: v0, cle: 7, heure: t, ...o }, t); const moi = lacet(J);
  b.P.commit(0, 0);
  return moi - temoin;
}
const joue = (sec: number, x: number | ((s: number) => number), y: number, o: (s: number) => Partial<Pose> = () => ({}), voisin = true, v0 = 0) => {
  const out: number[] = []; for (let k = 0; k < sec * HZ; k++) out.push(image(typeof x === 'function' ? x(k / HZ) : x, y, o(k / HZ), voisin, v0)); return out;
};
const saut = (a: number[]) => { let m = 0; for (let k = 1; k < a.length; k++) m = Math.max(m, Math.abs(a[k] - a[k - 1])); return m; };
const fin = (a: number[]) => a[a.length - 1];

beforeAll(async () => { b = await banc(4); b.P.look(0, 0, 0x808080); b.P.look(1, 4, 0x808080); b.P.look(2, 0, 0x808080); joue(1, 2, 0, undefined, false); }, 120000);

describe('la tête se tourne vers la personne regardée (T119, B70)', () => {
  it('quelqu\'un devant à gauche : la tête tourne à gauche de PART fois l\'angle ; à droite : à droite ; personne : droit devant', () => {
    const seul = fin(joue(1.5, 2, 0, undefined, false)); expect(Math.abs(seul)).toBeLessThan(0.01);
    const g = fin(joue(1.5, 1.5, 1.5)); expect(g).toBeGreaterThan(Math.PI / 4 * PART - 0.05); expect(g).toBeLessThan(Math.PI / 4 * PART + 0.05);
    const d = fin(joue(1.5, 1.5, -1.5)); expect(d).toBeLessThan(-(Math.PI / 4 * PART - 0.05)); expect(d).toBeGreaterThan(-(Math.PI / 4 * PART + 0.05));
    expect(Math.abs(fin(joue(1.5, 1.5, -1.5, undefined, false)))).toBeLessThan(0.01);
    expect(Math.abs(g)).toBeLessThan(MAX + 0.05);
  });
  it('image par image : la tête ne tourne jamais plus vite que VIT, à l\'apparition, à la disparition, et quand la personne passe d\'un côté à l\'autre', () => {
    // pas de temps le plus long (±2 ms) à la vitesse VIT, plus 1 mrad
    const borne = VIT / HZ * (1 + 0.002 * HZ) + 0.001;
    joue(1, 2, 0, undefined, false);
    expect(saut(joue(1.2, 1.5, 1.5))).toBeLessThan(borne);                     // apparaît à 45° à gauche
    expect(saut(joue(0.6, 1.5, -1.5))).toBeLessThan(borne);                    // passe d'un coup à 45° à droite
    expect(saut(joue(1.2, 1.5, -1.5, undefined, false))).toBeLessThan(borne);  // disparaît
  });
  it('seuil de distance avec marge : pris à RAYON, gardé jusqu\'à GARDE_R, par pas de 0,2 m de part et d\'autre, un seul changement dans chaque sens', () => {
    joue(1, 2, 0, undefined, false);
    const etat = (d: number) => Math.abs(fin(joue(1.2, d * Math.SQRT1_2, d * Math.SQRT1_2))) > 0.1;
    const aller: boolean[] = [], retour: boolean[] = [], ds: number[] = []; for (let d = RAYON + 1; d > RAYON - 1; d -= 0.2) ds.push(d);
    for (const d of ds) aller.push(etat(d)); for (const d of [...ds].reverse()) retour.push(etat(d));
    const bascules = (a: boolean[]) => a.filter((x, k) => k > 0 && x !== a[k - 1]).length;
    expect(bascules(aller)).toBe(1); expect(bascules(retour)).toBe(1);
    const pris = ds[aller.indexOf(true)], perdu = [...ds].reverse()[retour.indexOf(false)];
    expect(pris).toBeLessThan(RAYON); expect(pris).toBeGreaterThan(RAYON - 0.21); expect(perdu).toBeGreaterThan(GARDE_R - 0.01); expect(perdu).toBeLessThan(GARDE_R + 0.21);
  });
  it('un geste, une chute ou la course ramènent la tête, sans saut ; derrière soi on ne regarde personne', () => {
    joue(1, 2, 0, undefined, false);
    expect(Math.abs(fin(joue(1.2, 1.5, 1.5)))).toBeGreaterThan(0.3);
    // un coup de poing : la tête revient à celle du coup seul (témoin), au plus à VIT, puis se retourne vers la personne après le geste
    const poing = joue(0.7, 1.5, 1.5, s => ({ act: ACT_JAB, actT: s })); expect(Math.abs(fin(poing))).toBeLessThan(0.02); expect(saut(poing)).toBeLessThan(VIT / HZ * (1 + 0.002 * HZ) + 0.02);
    expect(Math.abs(fin(joue(1.2, 1.5, 1.5)))).toBeGreaterThan(0.3);
    expect(Math.abs(fin(joue(0.6, 1.5, 1.5, () => ({ tilt: 1.2 }))))).toBeLessThan(0.02);                // au sol
    joue(1, 2, 0, undefined, false);
    joue(1.2, 1.5, 1.5); expect(Math.abs(fin(joue(1.5, 1.5, 1.5, () => ({}), true, 6)))).toBeLessThan(0.02);   // au sprint
    joue(1, 2, 0, undefined, false); expect(Math.abs(fin(joue(1.2, -1.5, 1.5)))).toBeLessThan(0.02);                // derrière soi
  });
});
