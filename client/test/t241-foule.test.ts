// T241 (B312, B120) : téléphones et selfies de la foule d'ambiance. La vue du concert est construite sans page, avec le paquet ; les os de
// la personne sont lus dans ce qui est dessiné (personnage complet, ou ligne de la texture des os de son corps de foule).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd, type Pusher } from '@shared/concert';
import { stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE } from '../src/personnages/foule';
import { boitiers, tailleBoitier, telephonesFoule, TEL_BOUCLES } from '../src/personnages/foule-telephone';

const NEAR = 24, HANCHE = 0, TETE = 5, MAINS = [9, 13], AVANT = [8, 12], PIEDS = [16, 20], TOUS = [HANCHE, TETE, ...MAINS, ...AVANT, ...PIEDS];
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array, L = 0;
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), l0 = c.loop.slice();
const tels = telephonesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 3), gens = Array.from(tels.role).flatMap((r, i) => r ? [i] : []);
beforeAll(async () => {
  b = await banc(1 + NEAR); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR);
  foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name));
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); const im = sh.uniforms.uBones.value.image; os = im.data; L = os.length / im.height;
});
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3();
type Corps = { complet: boolean; p: THREE.Vector3[]; ligne: number; /** avant de la tête, dans le monde */ regard: THREE.Vector3 };
const avant = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixColumn(m, 0).normalize();
function corps(i: number): Corps {
  const k = vue.near.indexOf(i);
  if (k >= 0) return { complet: true, ligne: -1, regard: (b.P.os(1 + k, TETE, M, R), avant(M)), p: TOUS.map(o => { b.P.os(1 + k, o, M, R); return R.clone().applyMatrix4(M); }) };
  for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - specX(c, i)) > 1e-3 || Math.abs(I.elements[14] + specY(c, i)) > 1e-3) continue;
    const s = +m.name[6], r = Math.round((m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(j));
    const lire = (o: number) => { const q = r * L + o * 12; return M.set(os[q], os[q + 1], os[q + 2], os[q + 3], os[q + 4], os[q + 5], os[q + 6], os[q + 7], os[q + 8], os[q + 9], os[q + 10], os[q + 11], 0, 0, 0, 1); };
    return { complet: false, ligne: r, regard: avant(lire(TETE).premultiply(I)), p: TOUS.map(o => { const J = FOULE[s].joints[o]; lire(o); return new THREE.Vector3(J[0], J[1], J[2]).applyMatrix4(M).applyMatrix4(I); }) }; }
  throw new Error('personne ' + i + ' pas dessinée');
}
let t = 100;
const image = (i: number, d: number, a = 0.5, dt = 1 / 60, pousse: Pusher[] = []) => { stepAmbient(c, dt, pousse); stepCrowd(c, pousse, dt); stepHumeur(c, pousse, [], dt); t += dt; const x = specX(c, i), y = specY(c, i), cap = c.h[i] + a; cam.position.set(x + d * Math.cos(cap), 2.9, -(y + d * Math.sin(cap))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); vue.update(t, cam, 0, t); return corps(i); };
/** Boîtier de la personne i à cette image : point tenu et taille, ou null. */
const boite = (i: number) => { for (let k = 0; k < boitiers.n; k++) if (boitiers.k[k] === i) return { p: new THREE.Vector3().fromArray(boitiers.v, k * 7), taille: boitiers.v[k * 7 + 6] }; return null; };
/** Point tenu d'après les os dessinés : le poignet droit prolongé de 8,5 cm. */
const tenu = (r: Corps) => r.p[3].clone().addScaledVector(r.p[3].clone().sub(r.p[5]).normalize(), 0.085);

describe('téléphones de la foule d\'ambiance (T241)', () => {
  it('des gens vraiment seuls, variés, jamais un marcheur ni quelqu\'un d\'un groupe', () => {
    const debout = Array.from({ length: c.n }, (_, i) => i).filter(i => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 3), role = (r: number) => gens.filter(i => tels.role[i] === r).length;
    console.log('T241 foule :', debout.length, 'debout ;', role(1), role(2), 'au téléphone,', role(3), 'font des selfies');
    for (const i of gens) { expect(i).toBeGreaterThanOrEqual(c.n0); expect(c.amb.kind[i]).not.toBe(1); expect(l0[i]).toBe(3); }
    expect(gens.length).toBeGreaterThanOrEqual(6); expect(gens.length / 200).toBeLessThan(0.12); expect(role(1)).toBeGreaterThan(1); expect(role(2)).toBeGreaterThan(1); expect(role(3)).toBeGreaterThan(1); expect(role(3)).toBeLessThan(6);
    // personne à moins de 2,5 m (dans un groupe, 1,35 m au plus) ; témoin : la plupart des gens debout sans parler ont un voisin
    const voisin = (i: number) => Math.min(...Array.from({ length: c.n }, (_, j) => j === i ? 1e9 : Math.hypot(c.hx[j] - c.hx[i], c.hy[j] - c.hy[i])));
    for (const i of gens) expect(voisin(i), `voisin de ${i}`).toBeGreaterThan(2.5);
    expect(debout.filter(i => voisin(i) < 1.4).length).toBeGreaterThan(40);
  });
  it('même pose des deux côtés de la bascule, boîtier compris', () => {
    let pire = 0, pireB = 0, n = 0, main = 0;
    for (const i of gens) for (const [d0, d1] of [[14.5, 13.5], [15.5, 16.5]]) { let av: Corps | null = null, bv: THREE.Vector3 | null = null;
      for (let k = 0; k <= 90; k++) { const r = image(i, d0 + (d1 - d0) * Math.min(1, k / 12)), q = boite(i);
        expect(q, `boîtier de ${i}`).not.toBeNull(); expect(q!.taille).toBe(1); main = Math.max(main, q!.p.distanceTo(tenu(r)));
        if (av && av.complet !== r.complet) { n++; pire = Math.max(pire, ...r.p.map((p, o) => p.distanceTo(av!.p[o]))); pireB = Math.max(pireB, q!.p.distanceTo(bv!)); } av = r; bv = q!.p; } }
    console.log(`T241 bascule : ${n}, os au plus ${(100 * pire).toFixed(1)} cm, boîtier au plus ${(100 * pireB).toFixed(1)} cm, boîtier hors de la main ${(100 * main).toFixed(2)} cm`);
    expect(n).toBeGreaterThanOrEqual(gens.length * 2 - 2); expect(pire).toBeLessThan(0.05); expect(pireB).toBeLessThan(0.05); expect(main).toBeLessThan(0.005);
  });
  it('bras plié devant, tête penchée ; selfie : main au-dessus de l\'épaule, montée et descente sans saut, sur les deux corps', () => {
    for (const d of [10, 20]) for (const i of gens) {
      let haut = -9, bas = 9, pas = 0, av: Corps | null = null, leve = 0; const long = tels.role[i] === 3 ? 31 * 60 : 60; for (let k = 0; k < 90; k++) image(i, d);
      for (let k = 0; k < long; k++) { const r = image(i, d), y = r.p[3].y - r.p[1].y; haut = Math.max(haut, y); bas = Math.min(bas, y); if (tels.leve(i, t)) leve++; if (av) pas = Math.max(pas, r.p[3].distanceTo(av.p[3])); av = r; expect(r.complet).toBe(d === 10); }
      expect(bas, `${i} à ${d} m`).toBeGreaterThan(-0.5); expect(bas).toBeLessThan(-0.15);
      if (tels.role[i] === 3) { expect(haut).toBeGreaterThan(0.0); expect(leve / 60).toBeGreaterThan(7); expect(leve / 60).toBeLessThan(10); expect(pas, `${i} à ${d} m`).toBeLessThan(d === 10 ? 0.08 : 0.16); }
      else expect(haut).toBeLessThan(-0.15);
    }
  });
  it('personne ne change de corps pendant que le bras monte ou descend, et la bascule se fait juste après', () => {
    let essais = 0;
    for (const i of gens) if (tels.role[i] === 3) for (const [d0, d1] of [[13, 16.6], [17, 13.6]]) for (const leve of [true, false]) {
      let r = image(i, d0); for (let k = 0; k < 60; k++) r = image(i, d0);
      for (let k = 0; k < 40 * 60 && !(tels.depuis(i, t) > 0 && tels.depuis(i, t) < 0.05 && tels.leve(i, t) === leve); k++) r = image(i, d0);
      const de = r.complet; expect(de).toBe(d0 < 14); let n = 0; for (r = image(i, d1); tels.depuis(i, t) > 0; r = image(i, d1), n++) expect(r.complet, `${i} vers ${d1} m, ${tels.depuis(i, t).toFixed(2)} s`).toBe(de);
      expect(n).toBeGreaterThan(25); for (let k = 0; k < 4; k++) r = image(i, d1); expect(r.complet).toBe(!de); essais++;
    }
    expect(essais).toBe(4 * gens.filter(i => tels.role[i] === 3).length);
  });
  it('le coup d\'œil devant soi tombe au même instant sur les deux corps', () => {
    let pire = 0, n = 0, leve = 0;
    for (const i of gens) if (tels.role[i] < 3) for (const u of [0.09, 0.5]) for (const [d0, d1] of [[17, 13.6], [13, 16.6]]) {
      let r = image(i, d0); for (let k = 0; k < 120; k++) r = image(i, d0);
      for (let k = 0; k < 900 && Math.abs(c.ph[i] - u) > 0.004; k++) r = image(i, d0);
      let a = r, z = image(i, d1); for (let k = 0; k < 4 && z.complet === a.complet; k++) { a = z; z = image(i, d1); } expect(z.complet).toBe(!a.complet); pire = Math.max(pire, a.regard.angleTo(z.regard) * 180 / Math.PI); n++; if (u < 0.1) leve = Math.max(leve, a.regard.y); else expect(a.regard.y).toBeLessThan(-0.2);
    }
    console.log(`T241 coup d'œil : tête au plus ${pire.toFixed(1)}° d'écart sur ${n} bascules`); expect(n).toBeGreaterThan(16); expect(leve).toBeGreaterThan(-0.15); expect(pire).toBeLessThan(5);
  });
  it('bousculé, il garde la tête à son téléphone : aucun saut quand la boucle d\'attente s\'interrompt puis reprend', () => {
    let pire = 0, pas = 0;
    for (const i of gens.filter(j => tels.role[j] < 3).slice(0, 4)) for (const u of [0.08, 0.3, 0.6, 0.95]) {
      for (let k = 0; k < 90; k++) image(i, 8); let r = image(i, 8); for (let k = 0; k < 900 && Math.abs(c.ph[i] - u) > 0.004; k++) r = image(i, 8);
      const q = { x: c.hx[i] - 1.2, y: c.hy[i] + 0.1, r: 0.35 }; let marche = 0;
      for (let k = 0; k < 240; k++) { q.x += 1.6 / 60; const z = image(i, 8, 0.5, 1 / 60, [q]); if (c.loop[i] === 5) marche++; pire = Math.max(pire, Math.abs(Math.asin(z.regard.y) - Math.asin(r.regard.y)) * 180 / Math.PI); r = z; }
      expect(marche, `${i} poussé`).toBeGreaterThan(5); pas++;
    }
    // hauteur du regard seule : poussé, le corps se tourne pour faire ses pas, et la tête avec lui ; 12 à 18° par image à la première version de T241
    console.log(`T241 bousculade : tête au plus ${pire.toFixed(1)}° par image sur ${pas}`); expect(pire).toBeLessThan(3);
  }, 30000);
  it('le boîtier rapetisse au loin au lieu de disparaître, et rien de plus n\'est dessiné', () => {
    let max = 0; for (let d = 14; d < 40; d += 0.05) max = Math.max(max, Math.abs(tailleBoitier(d) - tailleBoitier(d + 0.05))); expect(max).toBeLessThan(0.011); expect(tailleBoitier(20)).toBe(1); expect(tailleBoitier(33)).toBe(0);
    const noms = b.S.children.length; image(gens[0], 20); expect(b.S.children.length).toBe(noms); expect(corps(gens[0]).ligne).toBeGreaterThan(0); expect(TEL_BOUCLES).toBe(14);
  });
});
