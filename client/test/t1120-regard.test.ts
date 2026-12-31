// T1120 : la caméra à l'épaule et le regard au pouce, avec les règles que lit src/jeu/rendu.ts (src/jeu/regard.ts, `cadrePied` de src/tuning.ts).
import { STATICS, staticZ, WORLD } from '@shared/world';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cadrePied, cam as auto, foot } from '../src/tuning';
import { creerRegard, epaule, murPres, oublierRegard, poserRegard, REGARD, tournerRegard } from '../src/jeu/regard';

const camera = new THREE.PerspectiveCamera(auto.fov, 844 / 390, 0.5, 1600), DT = 1 / 60;
/** La vue du jeu : joueur en (x, y), cap h, regard ajouté `a`. */
function vue(x: number, y: number, h: number, a: number, { sol = 0, bloque = false } = {}) {
  const r = creerRegard(); r.a = a; if (bloque) r.orbite = 0;
  const c = { ...cadrePied(0, 0, 0) }, cx = Math.cos(h), cy = Math.sin(h);
  camera.position.set(x - cx * c.recul + c.cote * cy, c.haut, -(y - cy * c.recul - c.cote * cx));
  const v = new THREE.Vector3(x + cx * 2 + c.cote * cy, c.vise, -(y + cy * 2 - c.cote * cx)); poserRegard(r, camera.position, v, x, y, sol, bloque, DT);
  camera.lookAt(v); camera.updateMatrixWorld(); return { incl: Math.asin(-camera.matrixWorld.elements[9]) * 180 / Math.PI, loin: Math.hypot(camera.position.x - x, -camera.position.z - y) };
}
const ecran = (x: number, y: number, z: number) => { const p = new THREE.Vector3(x, z, -y).project(camera); return [p.x, p.y]; };

describe('T1120 : le regard au pouce', () => {
  it('le doigt vers le haut lève les yeux, jusqu\'à 35 à 40° au-dessus de l\'horizon ; vers le bas, 20 à 32° sous lui ; pouce posé ou levé, il reste', () => {
    const r = creerRegard(); for (let i = 0; i < 60; i++) tournerRegard(r, -20, true, false, true, DT); expect(r.a).toBe(foot.lookHaut);
    const haut = vue(0, 0, 0, r.a).incl; expect(haut).toBeGreaterThan(35); expect(haut).toBeLessThan(40);
    for (let i = 0; i < 300; i++) tournerRegard(r, 0, false, false, true, DT); expect(r.a).toBe(foot.lookHaut);
    for (let i = 0; i < 60; i++) tournerRegard(r, 20, true, false, true, DT); expect(r.a).toBe(-foot.lookBas);
    const bas = vue(0, 0, 0, r.a).incl; expect(bas).toBeLessThan(-20); expect(bas).toBeGreaterThan(-32);
  });
  it('au pied de l\'obélisque, regard levé, sa pointe (23 m) est dans le cadre ; regard droit, non (témoin)', () => {
    const h = 3 * Math.PI / 4; vue(9, -9, h, foot.lookHaut); const [x, y] = ecran(0, 0, 23); expect(Math.abs(x)).toBeLessThan(0.7); expect(y).toBeLessThan(0.98); expect(y).toBeGreaterThan(0);
    vue(9, -9, h, 0); expect(ecran(0, 0, 23)[1]).toBeGreaterThan(1.2);
  });
  it('jamais sous le sol ni sous la neige, à toute inclinaison : elle se rapproche ; gênée derrière, elle reste en place', () => {
    let pres = 9;
    for (const sol of [0, 0.4, 1]) for (let a = -foot.lookBas; a <= foot.lookHaut; a += 0.01) { const v = vue(0, 0, 0, a, { sol }); expect(camera.position.y, `sol ${sol}, ${a}`).toBeGreaterThanOrEqual(sol + REGARD.sol - 1e-9); pres = Math.min(pres, v.loin); }
    expect(pres).toBeLessThan(2); expect(pres).toBeGreaterThan(0.9);
    const v = vue(0, 0, 0, foot.lookHaut, { bloque: true }); expect(camera.position.y).toBeCloseTo(foot.camHeight, 6); expect(camera.position.x).toBeCloseTo(-foot.camDist, 6); expect(v.incl).toBeGreaterThan(30);
  });
  it('l\'image suit le pouce sans saut, d\'un bout à l\'autre', () => {
    let av: THREE.Vector3 | null = null, q = new THREE.Quaternion();
    for (let a = -foot.lookBas; a <= foot.lookHaut; a += 0.005) { vue(0, 0, 0, a); if (av) { expect(av.distanceTo(camera.position), `${a}`).toBeLessThan(0.05); expect(q.angleTo(camera.quaternion)).toBeLessThan(0.006); } av = camera.position.clone(); q = camera.quaternion.clone(); }
  });
  for (const hz of [60, 120]) it(`en marche, pouce levé, il revient à l'horizon sans à-coup, à ${hz} images par seconde ; pouce posé, il n'est pas tiré`, () => {
    const r = creerRegard(), dt = 1 / hz; r.a = foot.lookHaut;
    for (let i = 0; i < hz * 3; i++) tournerRegard(r, 0, true, true, true, dt); expect(r.a).toBe(foot.lookHaut);
    let v = 0, saut = 0; const suite: number[] = [];
    for (let i = 0; i < hz * 4; i++) { const a = r.a; tournerRegard(r, 0, false, true, true, dt); const w = (a - r.a) / dt; saut = Math.max(saut, Math.abs(w - v)); v = w; suite.push(r.a); }
    // départ arrêté : la vitesse ne saute jamais de plus de 0,04 rad/s d'une image à l'autre
    expect(saut).toBeLessThan(0.04); expect(suite[hz - 1]).toBeLessThan(0.7 * foot.lookHaut); expect(suite[hz * 4 - 1]).toBeLessThan(0.03);
    // le pouce reposé au milieu du retour l'arrête net
    r.a = 0.4; r.doux = 1; tournerRegard(r, 0, true, true, true, dt); expect(r.a).toBe(0.4);
  });
  it('ce que le pouce glisse au volant ou au manège ne tourne pas la vue au retour à pied', () => {
    const r = creerRegard(); expect(tournerRegard(r, -300, true, false, false, DT)).toBe(false); expect(tournerRegard(r, -300, true, false, true, DT)).toBe(true); expect(r.a).toBe(0);
    tournerRegard(r, -50, true, false, true, DT); expect(r.a).toBeCloseTo(50 * foot.lookSensV, 9);
    oublierRegard(r); expect(r.a).toBe(0); tournerRegard(r, -300, true, false, true, DT); expect(r.a).toBe(0);
  });
});

describe('T1120 : l\'épaule', () => {
  // un mur dont la face est à y = −d : à droite d'un joueur qui regarde vers +x
  const mur = (d: number) => (_: number, y: number, m: number) => y + d < m, pas = (r: ReturnType<typeof creerRegard>, d: number, n = 1) => { let e = 0; for (let i = 0; i < n; i++) e = epaule(r, 0, 0, 1, 0, foot.camDist, foot.camCote, mur(d), DT); return e; };
  it('à droite en place libre ; à l\'autre, contre un mur à droite ; au centre quand rien n\'est libre', () => {
    const r = creerRegard(); expect(pas(r, 9, 200)).toBeCloseTo(foot.camCote, 3); expect(pas(r, 0.72, 200)).toBeCloseTo(0, 3); expect(pas(r, 0.42, 200)).toBeCloseTo(-foot.camCote, 3); expect(pas(r, 0.1, 200)).toBeCloseTo(0, 3); expect(pas(r, 9, 200)).toBeCloseTo(foot.camCote, 3);
  });
  it('le long d\'un mur, ±0,2 m autour de chaque seuil ne la fait pas changer deux fois, et elle glisse sans saut', () => {
    for (let d = 0.4; d < 1.4; d += 0.02) { const r = creerRegard(); pas(r, d, 100); let n = 0, ou = r.ou, av = pas(r, d); for (let k = 0; k < 240; k++) { const e = pas(r, d + 0.1 * Math.sin(k / 6)); expect(Math.abs(e - av)).toBeLessThan(0.04); av = e; if (r.ou !== ou) { n++; ou = r.ou; } } expect(n, `mur à ${d.toFixed(2)} m`).toBeLessThanOrEqual(1); }
  });
  it('la règle voit les murs hauts et le bord de l\'aire, pas la pleine place ni un socle bas', () => {
    expect(murPres(20, 40, 0.7)).toBe(false); expect(murPres(WORLD.halfW - 0.3, 40, 0.7)).toBe(true);
    const mur = STATICS.find(s => s.kind === 'box' && staticZ(s) > 1.7 && Math.max(s.hw, s.hh) > 0.5 && Math.abs(s.x) < 90 && Math.abs(s.y) < 150)!; expect(murPres(mur.x, mur.y, 0.7), mur.tag).toBe(true);
    // la première marche de l'obélisque, 1 m de haut
    expect(murPres(4, 0, 0.7)).toBe(false);
  });
});
