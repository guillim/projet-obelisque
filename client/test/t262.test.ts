// T262 : attitudes de la foule d'ambiance (silhouettes de 14 à 30 m), contraste au loin, tailles. La vue du concert est construite sans
// page, avec le paquet ; les os sont lus dans ce qui est dessiné (personnage complet, ou ligne de la texture des os du corps de foule).
// T262_MESURE=1 affiche les chiffres.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, TENUE, TAILLE, CARRURE } from '../src/personnages/foule';
import { poserFoule } from '../src/personnages/silhouettes';
import { B } from '../src/personnages/squelette';
import { telephonesFoule, TEL_BOUCLES, TEL_F } from '../src/personnages/foule-telephone';
import { ATTITUDES, ATT_BOUCLES, ATT_F, ATT_MONTE, ECART, boucleAttitude, fonduAttitude } from '../src/personnages/attitudes';
import { attitudesFoule, type AttFoule } from '../src/personnages/foule-attitudes';
import { CONTRASTE_LOIN } from '../src/personnages/materiaux';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const NEAR = 24, TOUS = [0, 5, 9, 13, 8, 12, 16, 20], MAINS = [2, 3], PIEDS = [6, 7], dire = (...a: unknown[]) => { if (process.env.T262_MESURE) process.stderr.write('T262 ' + a.join(' ') + '\n'); };
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array, L = 0, lignes = 0, atts: AttFoule, gens: number[] = [], autres: number[] = [];
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), l0 = c.loop.slice();
const tels = telephonesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 3);
const debout = (i: number) => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 3 && !tels.role[i], maintien = (i: number) => vue.tenues.t[i * TENUE + 12];
beforeAll(async () => {
  b = await banc(1 + NEAR); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR);
  foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name));
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  (foules[0].material as THREE.Material).onBeforeCompile(sh as never, null as never); const im = sh.uniforms.uBones.value.image; os = im.data; L = os.length / im.height; lignes = im.height;
  atts = attitudesFoule(c.n, i => debout(i) && (maintien(i) === 6 || maintien(i) === 7) ? maintien(i) - 6 : -1);
  for (let i = c.n0; i < c.n; i++) if (atts.qui[i]) gens.push(i); else if (debout(i)) autres.push(i);
});
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3();
type Corps = { complet: boolean; p: THREE.Vector3[]; ligne: number };
function corps(i: number): Corps {
  const k = vue.near.indexOf(i);
  if (k >= 0) return { complet: true, ligne: -1, p: TOUS.map(o => { b.P.os(1 + k, o, M, R); return R.clone().applyMatrix4(M); }) };
  for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - specX(c, i)) > 1e-3 || Math.abs(I.elements[14] + specY(c, i)) > 1e-3) continue;
    const s = +m.name[6], r = Math.round((m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(j));
    const lire = (o: number) => { const q = r * L + o * 12; return M.set(os[q], os[q + 1], os[q + 2], os[q + 3], os[q + 4], os[q + 5], os[q + 6], os[q + 7], os[q + 8], os[q + 9], os[q + 10], os[q + 11], 0, 0, 0, 1); };
    return { complet: false, ligne: r % (lignes / FOULE.length), p: TOUS.map(o => { const J = FOULE[s].joints[o]; lire(o); return new THREE.Vector3(J[0], J[1], J[2]).applyMatrix4(M).applyMatrix4(I); }) }; }
  throw new Error('personne ' + i + ' pas dessinée');
}
let t = 100;
const image = (i: number, d: number, dt = 1 / 60) => { stepAmbient(c, dt, []); stepCrowd(c, [], dt); stepHumeur(c, [], [], dt); t += dt; const x = specX(c, i), y = specY(c, i), cap = c.h[i] + 0.5; cam.position.set(x + d * Math.cos(cap), 2.9, -(y + d * Math.sin(cap))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); vue.update(t, cam, 0, t); return corps(i); };
/** Premier instant après t0 où la personne i tient une attitude (poids 1) pendant au moins `marge` s ; ou, `passe`, où elle la prend (poids vers 0,3). */
const instant = (i: number, t0: number, marge: number, passe = false) => { for (let s = t0; s < t0 + 900; s += 0.05) { const w = atts.poids(i, s); if (passe ? w > 0.2 && w < 0.4 && atts.poids(i, s + 0.2) > w : w === 1 && atts.poids(i, s - 0.5) === 1 && Array.from({ length: Math.ceil(marge / 0.3) + 1 }, (_, k) => atts.poids(i, s + Math.min(marge, k * 0.3))).every(v => v === 1)) return s; } throw new Error('pas d\'attitude pour ' + i); };
/** Premier instant après t0 où elle n'a aucune attitude pendant une demi-seconde au moins. */
const repos = (i: number, t0: number) => { for (let s = t0; s < t0 + 3000; s += 0.05) if (atts.poids(i, s) === 0 && atts.poids(i, s + 0.5) === 0) return s + 0.1; throw new Error('toujours en attitude : ' + i); };
const ecartPieds = (r: Corps) => Math.hypot(r.p[PIEDS[0]].x - r.p[PIEDS[1]].x, r.p[PIEDS[0]].z - r.p[PIEDS[1]].z);
const bouge = (a: Corps, q: Corps, os: number[]) => Math.max(...os.map(o => a.p[o].distanceTo(q.p[o])));

describe('attitudes de la foule d\'ambiance (T262)', () => {
  it('les lignes cuites suivent celles des téléphones, et la plupart des gens debout prennent des attitudes', () => {
    expect(ATT_BOUCLES).toBe(TEL_BOUCLES + TEL_F.length); expect(ATT_F.length).toBe(2 + 4 * ATTITUDES.length); expect(boucleAttitude(ATTITUDES.length - 1, 1) + 1).toBe(ATT_BOUCLES + ATT_F.length - 1);
    dire(gens.length, 'prennent des attitudes,', autres.length, 'autres debout ; lignes de la texture des os', lignes, '(', lignes * L * 4, 'octets )');
    expect(gens.length).toBeGreaterThan(autres.length); expect(autres.length).toBeGreaterThan(10);
  });
  it('voisins différents : moins de paires proches dans la même silhouette qu\'avec les seuls maintiens fixes de la même scène', () => {
    const tous = [...gens, ...autres], paires: [number, number][] = [];
    for (const i of tous) for (const j of tous) if (i < j && Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) < 2.5) paires.push([i, j]);
    const cle = (i: number, s: number) => atts.qui[i] && atts.poids(i, s) > 0.5 ? 100 + atts.att(i, s) * 2 + atts.cote[i] : maintien(i);
    let memes = 0, fixes = 0, vus = 0, pris = 0; const sortes = new Set<number>();
    for (let s = 200; s < 500; s += 7) { for (const [i, j] of paires) { vus++; if (cle(i, s) === cle(j, s)) memes++; if (maintien(i) === maintien(j)) fixes++; } for (const i of gens) { if (atts.poids(i, s) > 0.5) { pris++; sortes.add(atts.att(i, s)); } } }
    dire('paires à moins de 2,5 m', paires.length, ': même silhouette', (memes / vus).toFixed(3), 'contre', (fixes / vus).toFixed(3), 'maintiens seuls ; en attitude', (pris / gens.length / 43).toFixed(2), 'du temps');
    expect(paires.length).toBeGreaterThan(20); expect(memes / vus).toBeLessThan(0.5 * fixes / vus); expect(sortes.size).toBe(ATTITUDES.length); expect(pris / gens.length / 43).toBeGreaterThan(0.6);
  });
  it('pieds écartés sur le corps de foule, et les mains loin de celles de l\'appui simple', () => {
    const temoin = autres.slice(0, 8).map(i => { t = 300; return ecartPieds(image(i, 20)); }), larges: number[] = [], mains: number[] = [];
    for (const i of gens.slice(0, 16)) { t = instant(i, 300, 3); const r = image(i, 20); expect(r.complet).toBe(false); expect(r.ligne).toBeGreaterThanOrEqual(boucleBase()); larges.push(ecartPieds(r));
      const a = atts.att(i, t); t = repos(i, 300); const r0 = image(i, 20); expect(atts.poids(i, t)).toBe(0); mains.push(bouge(r, r0, MAINS)); expect(Math.abs(ecartPieds(r0) - ecartPieds(r)), `pieds de ${i} (${ATTITUDES[a].nom})`).toBeLessThan(0.01); }
    dire('écart des chevilles : attitudes', Math.min(...larges).toFixed(3), 'à', Math.max(...larges).toFixed(3), 'm ; maintiens fixes', Math.min(...temoin).toFixed(3), 'à', Math.max(...temoin).toFixed(3), '; mains déplacées de', Math.min(...mains).toFixed(2), 'à', Math.max(...mains).toFixed(2), 'm');
    // seuil tiré de la scène : au-dessus du plus large des maintiens fixes, de la moitié de ce que l'écart voulu ajoute
    expect(Math.min(...larges)).toBeGreaterThan(Math.max(...temoin) + (2 * ECART - Math.max(...temoin)) / 2); expect(Math.max(...larges)).toBeLessThan(2 * ECART + 0.05); expect(Math.max(...mains)).toBeGreaterThan(0.4); expect(Math.min(...mains)).toBeGreaterThan(0.03);
  });
  it('même pose des deux côtés de la bascule (14 m et 16 m), pieds compris', () => {
    let pire = 0, pirePieds = 0, n = 0; const vues = new Set<number>();
    for (const i of gens.slice(0, 20)) for (const [d0, d1] of [[14.6, 13.4], [15.4, 16.6]]) { t = instant(i, 300 + 40 * n, 3); vues.add(atts.att(i, t)); let av: Corps | null = null;
      for (let k = 0; k <= 80; k++) { const r = image(i, d0 + (d1 - d0) * Math.min(1, k / 12)); if (av && av.complet !== r.complet) { n++; pire = Math.max(pire, bouge(r, av, [0, 1, 2, 3, 4, 5])); pirePieds = Math.max(pirePieds, bouge(r, av, PIEDS)); } av = r; } }
    dire('bascules', n, ': os au plus', (100 * pire).toFixed(1), 'cm, pieds', (100 * pirePieds).toFixed(1), 'cm');
    expect(n).toBeGreaterThanOrEqual(36); expect(pire).toBeLessThan(0.06); expect(pirePieds).toBeLessThan(0.03); expect(vues.size, 'attitudes vues à la bascule').toBe(ATTITUDES.length);
  });
  it('pas de changement de corps pendant qu\'on prend une attitude ; les pieds ne bougent pas, les mains sans saut', () => {
    let saut = 0, glisse = 0, n = 0, course = 0;
    for (const i of gens.slice(0, 10)) { const tp = instant(i, 300, 1, true); t = tp - 2; image(i, 40); let av = image(i, 15), change = -1; const debut = av;
      // corps de foule à 15 m, puis la caméra passe à 13 m au milieu de la montée : il attend la fin
      for (let k = 0; k < 300; k++) { const r = image(i, t < tp ? 15 : 13); if (r.complet && change < 0) { change = atts.poids(i, t); n++; } if (r.complet === av.complet) { saut = Math.max(saut, bouge(r, av, MAINS)); glisse = Math.max(glisse, bouge(r, av, PIEDS)); } av = r; }
      expect(change, `bascule de ${i} au poids`).toBe(1); course = Math.max(course, bouge(av, debut, MAINS)); }
    dire('montées', n, ': main au plus', (100 * saut).toFixed(1), 'cm par image pour', (100 * course).toFixed(0), 'cm de course, pied', (100 * glisse).toFixed(2), 'cm');
    // le corps de foule monte en ATT_MONTE images cuites : aucune marche plus haute que 2,2 fois la course partagée également
    expect(n).toBe(10); expect(glisse).toBeLessThan(0.012); expect(saut).toBeLessThan(2.2 * course / ATT_MONTE);
  });
  it('en approchant, les bras se défont sans saut et les pieds restent en place', () => {
    expect(fonduAttitude(8.5)).toBe(0); expect(fonduAttitude(12)).toBe(1); expect(fonduAttitude(30)).toBe(1); expect(fonduAttitude(46)).toBe(0); let saut = 0, glisse = 0, bras = 0;
    for (const i of gens.slice(0, 8)) { t = instant(i, 300, 6); let av = image(i, 13.5); for (let k = 0; k < 30; k++) av = image(i, 13.5); const haut = av;
      for (let k = 0; k < 220; k++) { const r = image(i, Math.max(7.5, 13.5 - k * 1.6 / 60)); expect(r.complet).toBe(true); saut = Math.max(saut, bouge(r, av, MAINS)); glisse = Math.max(glisse, bouge(r, av, PIEDS)); av = r; }
      bras = Math.max(bras, bouge(av, haut, MAINS)); expect(atts.poids(i, t)).toBe(1); }
    dire('approche : main au plus', (100 * saut).toFixed(1), 'cm par image, pied', (100 * glisse).toFixed(2), 'cm ; bras défaits de', bras.toFixed(2), 'm');
    expect(saut).toBeLessThan(0.05); expect(glisse).toBeLessThan(0.004); expect(bras).toBeGreaterThan(0.3);
  });
  it('aucune aile : pour chaque attitude, modèle, niveau et côté, aucun long bord du buste ou du haut du bras ne s\'étire au-delà de 1,5 fois l\'appui', () => {
    // Bras levé sur un corps de 110 triangles : un triangle du buste part avec le coude (revue de T262, « cape » rose de l'aisselle au coude).
    // Mesure : triangles dont un sommet suit surtout le buste, une clavicule ou le haut d'un bras ; plus long bord posé (plus de 15 cm)
    // rapporté au même bord dans l'appui pieds écartés. Les cinq attitudes gardées : 1,44 au plus ; bras qui appelle d'avant : 1,95 à 2,10.
    const ZONE = new Set([B.spine_01, B.spine_02, B.spine_03, B.clavicle_l, B.clavicle_r, B.upperarm_l, B.upperarm_r]), par = lignes / FOULE.length, pires = ATTITUDES.map(() => 0);
    const base = (l: number) => { let k = boucleBase(); for (let q = 0; q < l - ATT_BOUCLES; q++) k += ATT_F[q]; return k; }, v = (Q: Float32Array, k: number) => new THREE.Vector3(Q[k * 3], Q[k * 3 + 1], Q[k * 3 + 2]);
    let vus = 0;
    for (const m of foules) { const s = +m.name[6], g = m.geometry, ix = g.getIndex()!.array, bo = g.getAttribute('aOs'), po = g.getAttribute('aPoids'), dom = (k: number) => Math.round(bo.getComponent(k, po.getX(k) >= 0.5 ? 0 : 1));
      for (const c of [0, 1]) { const A = poserFoule(g, os, (s * par + base(boucleAttitude(-1, c))) * L);
        ATTITUDES.forEach((_, a) => { const P = poserFoule(g, os, (s * par + base(boucleAttitude(a, c))) * L);
          for (let q = 0; q < ix.length; q += 3) { const k3 = [ix[q], ix[q + 1], ix[q + 2]]; if (!k3.some(k => ZONE.has(dom(k)))) continue;
            const bord = (Q: Float32Array) => Math.max(v(Q, k3[0]).distanceTo(v(Q, k3[1])), v(Q, k3[1]).distanceTo(v(Q, k3[2])), v(Q, k3[2]).distanceTo(v(Q, k3[0])));
            if (bord(P) > 0.15) { vus++; pires[a] = Math.max(pires[a], bord(P) / bord(A)); } } }); } }
    dire('plus long bord, attitude / appui :', ATTITUDES.map((at, a) => `${at.nom} ${pires[a].toFixed(2)}`).join(', '), ';', vus, 'triangles jugés sur', foules.length, 'maillages');
    expect(foules.length).toBe(FOULE.length * 3); expect(vus).toBeGreaterThan(1000); for (const [a, at] of ATTITUDES.entries()) { expect(pires[a], at.nom).toBeLessThan(1.5); expect(pires[a], at.nom).toBeGreaterThan(1.02); }
  });
  it('contraste au loin : rien à la prise de corps (14 m), plein à 18,5 m ; tailles étalées', () => {
    const m = /LOIN_FOULE = vec2\( ([\d.]+), ([\d.]+) \)/.exec(CONTRASTE_LOIN)!, d0 = +m[1], d1 = +m[2], f = (d: number) => THREE.MathUtils.smoothstep(d, d0, d1);
    dire('contraste à 14 / 16 / 17 / 20 m :', f(14), f(16).toFixed(2), f(17).toFixed(2), f(20));
    expect(f(14)).toBe(0); expect(f(16)).toBeLessThan(0.35); expect(f(17)).toBeGreaterThan(0.5); expect(f(20)).toBe(1);
    const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    (foules[0].material as THREE.Material).onBeforeCompile(sh as never, null as never); expect(sh.vertexShader).toContain('occ = mix( occ, pow( occ, LOIN_OMBRE ), loinF )'); expect(sh.vertexShader.split('smoothstep( LOIN_FOULE.x').length).toBe(2);
    const T = Array.from({ length: c.n - c.n0 }, (_, k) => vue.tenues.t[(c.n0 + k) * TENUE + 10]), Cr = Array.from({ length: c.n - c.n0 }, (_, k) => vue.tenues.t[(c.n0 + k) * TENUE + 11]);
    expect(Math.max(...T) - Math.min(...T)).toBeGreaterThan(0.9 * (TAILLE[1] - TAILLE[0])); expect(TAILLE[1] - TAILLE[0]).toBeGreaterThan(0.12); expect(Math.max(...Cr)).toBeLessThan(CARRURE[1] + 1e-6); expect(Math.min(...Cr)).toBeGreaterThan(CARRURE[0] - 1e-6);
  });
});
function boucleBase(): number { let k = 0; for (const f of [24, 24, 24, 24, 24, 72, 12, 12, 12, 12, 12, 12, 10, 10, ...TEL_F]) k += f; return k; }
