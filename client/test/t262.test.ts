// T262 : attitudes de la foule d'ambiance (silhouettes de 14 à 30 m), contraste au loin, tailles. La vue du concert est construite sans
// page, avec le paquet ; les os sont lus dans ce qui est dessiné (personnage complet, ou ligne de la texture des os du corps de foule).
// T262_MESURE=1 affiche les chiffres. T310 (second bloc) : attitudes gardées jusqu'à la caméra, voisins jamais dans la même attitude,
// main à la bretelle des porteurs de sac, parleurs pieds écartés, tête qui se promène.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { humeur, stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, TENUE, TAILLE, CARRURE } from '../src/personnages/foule';
import { poserFoule } from '../src/personnages/silhouettes';
import { B } from '../src/personnages/squelette';
import { telephonesFoule, TEL_BOUCLES, TEL_F } from '../src/personnages/foule-telephone';
import { ATTITUDES, ATT_BOUCLES, ATT_F, ATT_MONTE, ATT_PARLE, SEGMENTS, boucleAttitude, fonduAttitude, imageParole, lacetLent } from '../src/personnages/attitudes';
import { ASSIS_F } from '../src/personnages/foule-assis';
import { SAC, SACOCHE, porte } from '../src/personnages/accessoires';
import { graineTenue } from '../src/personnages/motifs';
import { RAYON_H, attitudesFoule, hanchesEnTrop, sansHanches, type AttFoule } from '../src/personnages/foule-attitudes';
import { parolesFoule, type Paroles } from '../src/personnages/foule-parole';
import { tenuesFoule } from '../src/personnages/foule';
import { CONTRASTE_LOIN } from '../src/personnages/materiaux';
import { FIN } from '../src/personnages/foule-fine';
import { lireGeo } from '../src/personnages/proches';
import { APLOMB, ecartDe } from '../src/personnages/aplomb';
import { inflateRaw } from '../src/blob';
import { fichierPaquet } from './paquet-commite';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const ECART = APLOMB.ecart, NEAR = 24, TOUS = [0, 5, 9, 13, 8, 12, 16, 20, B.upperarm_r, B.upperarm_l], EPAULES = [8, 9], NEZ = 10, MAINS = [2, 3], PIEDS = [6, 7], dire = (...a: unknown[]) => { if (process.env.T262_MESURE) process.stderr.write('T262 ' + a.join(' ') + '\n'); };
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array, L = 0, lignes = 0, atts: AttFoule, sansRegle: AttFoule, gens: number[] = [], autres: number[] = [], parleurs: number[] = [];
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), l0 = c.loop.slice();
const tels = telephonesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 3);
const parleur = (i: number) => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 4, sac = (i: number) => (porte(graineTenue(vue.tenues.t, i * TENUE), false) & (SAC | SACOCHE)) !== 0;
const debout = (i: number) => i >= c.n0 && c.amb.kind[i] !== 1 && l0[i] === 3 && !tels.role[i], maintien = (i: number) => vue.tenues.t[i * TENUE + 12];
const hancheFixe = (i: number) => debout(i) && (maintien(i) === 8 || maintien(i) === 11);
beforeAll(async () => {
  b = await banc(1 + NEAR); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR);
  foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name));
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); const im = sh.uniforms.uBones.value.image; os = im.data; L = os.length / im.height; lignes = im.height - (1 + NEAR);   // T391 : une ligne de plus par personne, au bout, pour les promeneurs éloignés
 
  // comme concert.ts : appui, sacs, places ; sansRegle : le même horaire sans la règle des voisins (témoin)
  const appui = (i: number) => parleur(i) || debout(i) && (maintien(i) === 6 || maintien(i) === 7) ? maintien(i) - 6 : -1;
  atts = attitudesFoule(c.n, appui, sac, c.hx, c.hy, sansHanches(c.n, hancheFixe, c.hx, c.hy)); sansRegle = attitudesFoule(c.n, appui, sac);
  const prend = orateurs(); for (let i = c.n0; i < c.n; i++) if (prend.has(i)) parleurs.push(i); else if (atts.qui[i]) gens.push(i); else if (debout(i)) autres.push(i);
});
/** Comme concert.ts (T350) : les groupes où quelqu'un discute, et ceux qui y prennent la parole ; qui parle à l'instant s. */
let paroles: Paroles, cercles: { gens: number[]; orateurs: number[]; genes?: readonly number[] }[] = [];
const orateurs = (): Set<number> => { const g = new Map<number, number[]>(); for (let i = c.n0; i < c.amb.fin; i++) if (c.amb.kind[i] !== 1 && c.amb.grp[i] >= 0 && !c.assis?.[i] && (l0[i] === 3 || l0[i] === 4)) g.set(c.amb.grp[i], [...(g.get(c.amb.grp[i]) ?? []), i]);
  cercles = vue.cercles.map(q => ({ gens: [...q.gens], orateurs: [...q.orateurs], genes: q.genes })); expect(cercles.length).toBe([...g.values()].filter(m => m.some(i => l0[i] === 4) && m.length > 1).length); paroles = parolesFoule(c.n, cercles); return new Set(cercles.flatMap(q => q.orateurs)); };
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3(), DEVANT = new THREE.Vector3(0.12, 0, 0);
type Corps = { complet: boolean; p: THREE.Vector3[]; ligne: number };
function corps(i: number): Corps {
  const k = vue.near.indexOf(i);
  if (k >= 0) { const p = TOUS.map(o => { b.P.os(1 + k, o, M, R); return R.clone().applyMatrix4(M); }); b.P.os(1 + k, B.head, M, R); p.push(R.clone().add(DEVANT).applyMatrix4(M)); return { complet: true, ligne: -1, p }; }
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
/** Premier instant après t0 où la personne i, dont c'est le tour de parler depuis 1 s et pour 4 s encore, est au milieu d'un geste. */
const pendant = (i: number, t0: number) => { for (let s = t0; s < t0 + 600; s += 0.05) if (paroles.parle(i, s - 1) && paroles.parle(i, s + 4) && paroles.numero(paroles.groupe[i], s - 1) === paroles.numero(paroles.groupe[i], s + 4) && paroles.place(i, s) > 0.8) return s; throw new Error('ne parle jamais : ' + i); };
/** Jusqu'à k personnes (et l'instant) qui tiennent l'attitude a au poids 1 pendant 4 s au moins. */
const tenants = (a: number, k: number): [number, number][] => { const r: [number, number][] = []; for (const i of gens) { if (r.length >= k) break; for (let s = 300; s < 1500; s += 0.5) if (atts.att(i, s) === a && atts.poids(i, s - 0.5) === 1 && atts.poids(i, s + 4) === 1 && atts.att(i, s + 4) === a) { r.push([i, s]); break; } } return r; };
const ecartPieds = (r: Corps) => Math.hypot(r.p[PIEDS[0]].x - r.p[PIEDS[1]].x, r.p[PIEDS[0]].z - r.p[PIEDS[1]].z);
const bouge = (a: Corps, q: Corps, os: number[]) => Math.max(...os.map(o => a.p[o].distanceTo(q.p[o])));

describe('attitudes de la foule d\'ambiance (T262)', () => {
  it('les lignes cuites suivent celles des téléphones, et la plupart des gens debout prennent des attitudes', () => {
    expect(ATT_BOUCLES).toBe(TEL_BOUCLES + TEL_F.length); expect(ATT_F.length).toBe(2 + 4 * ATTITUDES.length + 2 * SEGMENTS.length); expect(boucleAttitude(ATTITUDES.length - 1, 1) + 2).toBe(ATT_PARLE); expect(ATT_PARLE).toBe(ATT_BOUCLES + ATT_F.length - 2 * SEGMENTS.length);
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
  it('l\'écart des pieds est celui du modèle, le même de près et de loin (femmes : 27 cm, pas 33)', () => {
    let pire = 0; const vus = new Map<number, number>();
    for (const i of gens) { const s = vue.tenues.t && +(() => { t = 300; const x = specX(c, i), y = specY(c, i); image(i, 20); for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - x) < 1e-3 && Math.abs(I.elements[14] + y) < 1e-3) return m.name[6]; } return '-1'; })(); if ((vus.get(s) ?? 0) >= 2) continue; vus.set(s, (vus.get(s) ?? 0) + 1);
      t = repos(i, 300); let loin = image(i, 20); for (let k = 0; k < 20; k++) loin = image(i, 20); let pres = image(i, 9); for (let k = 0; k < 40; k++) pres = image(i, 9); expect([loin.complet, pres.complet]).toEqual([false, true]);
      const R = FOULE[s].joints.map(j => new THREE.Vector3(j[0], j[1], j[2])), veut = 2 * ecartDe(R); dire('modèle', s, ': loin', ecartPieds(loin).toFixed(3), 'près', ecartPieds(pres).toFixed(3), 'voulu', veut.toFixed(3)); pire = Math.max(pire, Math.abs(ecartPieds(loin) - ecartPieds(pres))); expect(Math.abs(ecartPieds(loin) - veut)).toBeLessThan(0.03); }
    expect(vus.size).toBeGreaterThanOrEqual(4); expect(pire).toBeLessThan(0.02);
  });
  it('même pose des deux côtés de la bascule (14 m et 16 m), pieds compris', () => {
    let pire = 0, pirePieds = 0, n = 0; const vues = new Set<number>();
    // T310 : trois personnes par attitude, pour que chacune soit vue à la bascule (la bretelle n'est prise que par les porteurs de sac)
    for (const [i, ta] of ATTITUDES.flatMap((_, a) => tenants(a, 3))) for (const [d0, d1] of [[14.6, 13.4], [15.4, 16.6]]) { t = ta; vues.add(atts.att(i, t)); let av: Corps | null = null;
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
  it('en approchant : une attitude gardée tient jusqu\'à 3,5 m, la main à l\'oreille se défait sans saut, les pieds restent en place', () => {
    const o = ATTITUDES.findIndex(at => at.nom === 'oreille'), cr = ATTITUDES.findIndex(at => at.nom === 'croises');
    expect(fonduAttitude(8.5, o)).toBe(0); expect(fonduAttitude(12, o)).toBe(1); expect(fonduAttitude(3, cr)).toBe(1); expect(fonduAttitude(30, cr)).toBe(1); expect(fonduAttitude(46, cr)).toBe(0); expect(fonduAttitude(46, o)).toBe(0);
    const approche = (i: number, ta: number, fin: number) => { let saut = 0, glisse = 0; t = ta; let av = image(i, 13.5); for (let k = 0; k < 30; k++) av = image(i, 13.5); const haut = av, t0 = t;
      for (let k = 0; t - t0 < 3.6; k++) { const r = image(i, Math.max(fin, 13.5 - k * 3 / 60)); expect(r.complet).toBe(true); saut = Math.max(saut, bouge(r, av, MAINS)); glisse = Math.max(glisse, bouge(r, av, PIEDS)); av = r; }
      expect(atts.poids(i, t)).toBe(1); return { saut, glisse, bras: bouge(av, haut, MAINS) }; };
    let saut = 0, glisse = 0, garde = 0, defait = 9, n = 0;
    for (const [a, at] of ATTITUDES.entries()) for (const [i, ta] of tenants(a, 2)) { const r = approche(i, ta, at.loin ? 7.5 : 3.5); n++; saut = Math.max(saut, r.saut); glisse = Math.max(glisse, r.glisse);
      if (at.nom === 'oreille') defait = Math.min(defait, r.bras); else if (!at.loin) garde = Math.max(garde, r.bras); }
    dire('approche', n, ': main au plus', (100 * saut).toFixed(1), 'cm par image, pied', (100 * glisse).toFixed(2), 'cm ; attitudes gardées : mains déplacées de', (100 * garde).toFixed(1), 'cm au plus ; oreille défaite de', defait.toFixed(2), 'm');
    expect(n).toBeGreaterThanOrEqual(2 * ATTITUDES.length - 2); expect(saut).toBeLessThan(0.05); expect(glisse).toBeLessThan(0.004); expect(defait).toBeGreaterThan(0.3); expect(garde).toBeLessThan(0.04);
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
    expect(foules.length).toBe(FOULE.length * 4); expect(vus).toBeGreaterThan(1000); for (const [a, at] of ATTITUDES.entries()) { expect(pires[a], at.nom).toBeLessThan(1.5); expect(pires[a], at.nom).toBeGreaterThan(1.02); }
  });
  it('contraste au loin : rien à la prise de corps (14 m), plein à 18,5 m ; tailles étalées', () => {
    const m = /LOIN_FOULE = vec2\( ([\d.]+), ([\d.]+) \)/.exec(CONTRASTE_LOIN)!, d0 = +m[1], d1 = +m[2], f = (d: number) => THREE.MathUtils.smoothstep(d, d0, d1);
    dire('contraste à 14 / 16 / 17 / 20 m :', f(14), f(16).toFixed(2), f(17).toFixed(2), f(20));
    expect(f(14)).toBe(0); expect(f(16)).toBeLessThan(0.35); expect(f(17)).toBeGreaterThan(0.5); expect(f(20)).toBe(1);
    const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); expect(sh.vertexShader).toContain('occ = mix( occ, pow( occ, LOIN_OMBRE ), loinF )'); expect(sh.vertexShader.split('smoothstep( LOIN_FOULE.x').length).toBe(2);
    const T = Array.from({ length: c.n - c.n0 }, (_, k) => vue.tenues.t[(c.n0 + k) * TENUE + 10]), Cr = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).filter(i => c.amb.kind[i] !== 1).map(i => vue.tenues.t[i * TENUE + 11]);
    expect(Math.max(...T) - Math.min(...T)).toBeGreaterThan(0.9 * (TAILLE[1] - TAILLE[0])); expect(TAILLE[1] - TAILLE[0]).toBeGreaterThan(0.12); expect(Math.max(...Cr)).toBeLessThan(CARRURE[1] + 1e-6); expect(Math.min(...Cr)).toBeGreaterThan(CARRURE[0] - 1e-6);
  });
});
function boucleBase(): number { let k = 0; for (const f of [24, 24, 24, 12, 1, 72, 12, 12, 12, 12, 12, 12, 10, 10, ...TEL_F]) k += f; return k; }

describe('attitudes de près, voisins, parleurs (T310)', () => {
  it('deux voisins à moins de 1,7 m ne tiennent jamais la même attitude ; sans la règle, la même scène en compte', () => {
    const gens = Array.from({ length: c.n }, (_, i) => i).filter(i => i >= c.n0 && atts.qui[i]), paires: [number, number][] = []; for (const i of gens) for (const j of gens) if (i < j && Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) < 1.7) paires.push([i, j]);
    const memes = (A: AttFoule) => { let m = 0, vus = 0; for (let s = 200; s < 1400; s += 1.3) for (const [i, j] of paires) if (A.poids(i, s) > 0 && A.poids(j, s) > 0) { vus++; if (A.att(i, s) === A.att(j, s)) m++; } return [m, vus]; };
    const [m, vus] = memes(atts), [m0, vus0] = memes(sansRegle); let pris = 0, tot = 0; const sortes = new Set<number>();
    for (let s = 200; s < 1400; s += 7) for (const i of gens) { tot++; if (atts.poids(i, s) > 0.5) { pris++; sortes.add(atts.att(i, s)); } }
    const h = ATTITUDES.findIndex(at => at.nom === 'hanches'); let hanches = 0; for (let s = 200; s < 1400; s += 7) for (const i of gens) if (atts.poids(i, s) > 0.5 && atts.att(i, s) === h) hanches++;
    dire('voisins à 1,7 m :', paires.length, 'paires ; même attitude', m, 'sur', vus, '; sans la règle', m0, 'sur', vus0, '; en attitude', (pris / tot).toFixed(2), 'du temps ; mains sur les hanches', (hanches / pris).toFixed(3), 'des attitudes tenues');
    expect(paires.length).toBeGreaterThan(15); expect(vus).toBeGreaterThan(0.5 * vus0); expect(m).toBe(0); expect(m0).toBeGreaterThan(0.08 * vus0); expect(sortes.size).toBe(ATTITUDES.length); expect(pris / tot).toBeGreaterThan(0.6);
    expect(hanches / pris).toBeLessThan(0.16); expect(hanches).toBeGreaterThan(0);
  });
  it('la main à la bretelle : seulement qui porte un sac, la main près de l\'épaule sur les deux corps', () => {
    const a = ATTITUDES.findIndex(at => at.nom === 'bretelle'); expect(ATTITUDES[a].sac).toBe(true);
    for (let s = 200; s < 1400; s += 3.1) for (const i of gens) if (atts.att(i, s) === a) expect(sac(i), `personne ${i}`).toBe(true);
    const porteurs = gens.filter(sac), mainEpaule = (r: Corps) => Math.min(...MAINS.flatMap(m => EPAULES.map(e => r.p[m].distanceTo(r.p[e])))), vus = tenants(a, 3);
    expect(porteurs.length).toBeGreaterThan(5); expect(porteurs.length).toBeLessThan(gens.length / 2); expect(vus.length).toBe(3);
    for (const [i, ta] of vus) for (const d of [20, 9]) { t = ta; let r = image(i, d); for (let k = 0; k < 20; k++) r = image(i, d); expect(r.complet).toBe(d < 14); const tenue = mainEpaule(r);
      t = repos(i, ta); let r0 = image(i, d); for (let k = 0; k < 20; k++) r0 = image(i, d); const pendue = mainEpaule(r0);
      dire('bretelle', i, 'à', d, 'm : main à', (100 * tenue).toFixed(1), 'cm de l\'épaule, pendue', (100 * pendue).toFixed(1)); expect(tenue).toBeLessThan(0.5 * pendue); expect(tenue).toBeLessThan(0.3); }
  });
  it('ceux qui parlent : pieds écartés sur le corps de foule (lignes de parole), mêmes os à la bascule de 14 m', () => {
    const temoin = autres.slice(0, 8).map(i => { t = 300; return ecartPieds(image(i, 20)); }), par = lignes / FOULE.length; let base = boucleBase(); for (let q = 0; q < ATT_PARLE - ATT_BOUCLES; q++) base += ATT_F[q];
    expect(parleurs.length).toBeGreaterThan(15); let pire = 0, pirePieds = 0, n = 0; const larges: number[] = [];
    for (const i of parleurs.slice(0, 10)) { t = pendant(i, 300); const r = image(i, 20); expect(r.complet).toBe(false); expect(r.ligne).toBeGreaterThanOrEqual(base); expect(r.ligne).toBeLessThan(base + ATT_F.slice(ATT_PARLE - ATT_BOUCLES).reduce((a, f) => a + f, 0)); expect(par).toBeGreaterThan(base); larges.push(ecartPieds(r));
      let av: Corps | null = null; for (let k = 0; k <= 80; k++) { const q = image(i, 14.6 - 1.2 * Math.min(1, k / 12)); if (av && av.complet !== q.complet) { n++; pire = Math.max(pire, bouge(q, av, [0, 1, 2, 3, 4, 5])); pirePieds = Math.max(pirePieds, bouge(q, av, PIEDS)); } av = q; } }
    dire('parleurs', parleurs.length, ': chevilles', Math.min(...larges).toFixed(3), 'à', Math.max(...larges).toFixed(3), 'm (maintiens fixes', Math.max(...temoin).toFixed(3), ') ; bascules', n, ': os', (100 * pire).toFixed(1), 'cm, pieds', (100 * pirePieds).toFixed(1), 'cm');
    expect(Math.min(...larges)).toBeGreaterThan(Math.max(...temoin) + (2 * ECART - Math.max(...temoin)) / 2); expect(n).toBeGreaterThanOrEqual(8); expect(pire).toBeLessThan(0.06); expect(pirePieds).toBeLessThan(0.03);
  });
  it('la tête d\'une personne debout dessinée en entier se promène : le nez bouge en 2 s, jamais vite', () => {
    // nez : 12 cm devant l'os de la tête ; chemin relatif à l'os sur 2 s, 60 images par seconde, personne au repos (aucune attitude)
    const chemin = (i: number) => { t = repos(i, 300); let av = image(i, 10), tot = 0, pas = 0; for (let k = 0; k < 40; k++) av = image(i, 10); for (let k = 0; k < 120; k++) { const r = image(i, 10); expect(r.complet).toBe(true); const e = r.p[NEZ].clone().sub(r.p[1]).distanceTo(av.p[NEZ].clone().sub(av.p[1])); tot += e; pas = Math.max(pas, e); av = r; } return [tot, pas]; };
    const prs = gens.filter(i => paroles.groupe[i] < 0).slice(0, 8).map(chemin), vmax = 0.2 * 2 * Math.PI / 7.3 + 0.1 * 2 * Math.PI / 3.1;
    dire('nez sur 2 s à 10 m :', prs.map(r => (100 * r[0]).toFixed(1)).join(' '), 'cm ; au plus par image', (1000 * Math.max(...prs.map(r => r[1]))).toFixed(2), 'mm');
    expect(Math.max(...prs.map(r => r[0]))).toBeGreaterThan(0.03); expect(prs.filter(r => r[0] > 0.012).length).toBeGreaterThanOrEqual(6);
    // borne : la vitesse de lacet de lacetLent (0,43 rad/s) sur 12 cm de bras de levier, plus la respiration du clip (moitié en plus)
    for (const r of prs) expect(r[1]).toBeLessThan(1.5 * vmax * 0.12 / 60); expect(Math.abs(lacetLent(3, 0.2))).toBeLessThanOrEqual(0.3);
  });
});

describe('gestes de celui qui parle, hanches entre voisins, tête vers l\'orateur (T340, T350)', () => {
  const horiz = (a: THREE.Vector3, q: THREE.Vector3) => Math.hypot(a.x - q.x, a.z - q.z);
  /** Quatre secondes de la personne i à d m, depuis t : plus grand écart horizontal main-épaule, course verticale, plus grand déplacement par image d'une main (repère du bassin). */
  const boucle = (i: number, d: number, hz = 60) => { for (let k = 0; k < 20; k++) image(i, d, 1 / hz); let av = image(i, d, 1 / hz); const env = [0, 0], bas = [9, 9], haut = [-9, -9]; let complet = av.complet, pas = 0;
    for (let k = 0; k < 4 * hz; k++) { const r = image(i, d, 1 / hz); complet &&= r.complet; for (const m of [0, 1]) { const y = r.p[MAINS[m]].y - r.p[0].y; bas[m] = Math.min(bas[m], y); haut[m] = Math.max(haut[m], y); env[m] = Math.max(env[m], Math.min(...EPAULES.map(e => horiz(r.p[MAINS[m]], r.p[e]))));
      pas = Math.max(pas, r.p[MAINS[m]].clone().sub(r.p[0]).distanceTo(av.p[MAINS[m]].clone().sub(av.p[0]))); } av = r; }
    return { env: Math.max(...env), pas, complet, monte: Math.max(haut[0] - bas[0], haut[1] - bas[1]) }; };
  const qui = () => parleurs.filter((_, k) => k % 4 === 0).slice(0, 8);
  it('se lit de loin : une main de qui parle s\'écarte de l\'épaule plus que chez quiconque se tient debout, sur les deux corps', () => {
    t = 300; const debouts = [...autres.slice(0, 6), ...gens.filter(i => paroles.groupe[i] < 0).slice(0, 6)].map(i => boucle(i, 20)), temoin = Math.max(...debouts.map(r => r.env)), fixes = Math.max(...debouts.slice(0, 6).map(r => r.monte));
    const parle = (d: number, hz = 60) => qui().map(i => { t = pendant(i, 300) - 0.7; return boucle(i, d, hz); }), loin = parle(20), pres = parle(10), pres120 = parle(10, 120);
    dire('T350 main-épaule à l\'horizontale : debout', temoin.toFixed(2), 'm ; qui parle, corps de foule', loin.map(r => r.env.toFixed(2)).join(' '), '; complet', pres.map(r => r.env.toFixed(2)).join(' '), '; course verticale : maintiens fixes', (100 * fixes).toFixed(1), 'cm, qui parle', [...loin, ...pres].map(r => (100 * r.monte).toFixed(0)).join(' '));
    dire('T350 main par image (bassin) : corps de foule', (100 * Math.max(...loin.map(r => r.pas))).toFixed(1), 'cm ; complet 60 Hz', (100 * Math.max(...pres.map(r => r.pas))).toFixed(1), 'cm ; 120 Hz', (100 * Math.max(...pres120.map(r => r.pas))).toFixed(1), 'cm');
    // qui a un voisin tout proche remplace un geste (T353) : sa main peut rester quelques millimètres en deçà
    const gene = (i: number) => cercles.some(q => q.orateurs.some((o, e) => o === i && q.genes![e] > 0));
    for (const l of [loin, pres]) for (const [k, r] of l.entries()) { expect(r.complet).toBe(l === pres); expect(r.env).toBeGreaterThan(gene(qui()[k]) ? 0.98 * temoin : temoin); expect(r.monte).toBeGreaterThan(Math.max(0.12, 10 * fixes)); }
    // personnage complet : geste continu, bien en deçà du plus grand pas entre deux images cuites du corps de foule
    const cuit = Math.max(...loin.map(r => r.pas)); expect(cuit).toBeGreaterThan(0.03); expect(Math.max(...pres.map(r => r.pas))).toBeLessThan(0.6 * cuit); expect(Math.max(...pres120.map(r => r.pas))).toBeLessThan(0.35 * cuit);
  });
  it('à la bascule de 14 et 16 m, à huit endroits du tour : la main ne saute pas plus qu\'entre deux images cuites', () => {
    let pire = 0, avec = 0, n = 0, cuit = 0;
    for (const i of qui().slice(0, 5)) for (let e = 0; e < 8; e++) { t = pendant(i, 300 + 40 * e) - 0.8 + e * 0.1; let av: Corps | null = null, f0 = -1;
      for (let k = 0; k <= 150; k++) { const d = k < 50 ? 14.6 - 1.2 * Math.min(1, k / 12) : 13.4 + 3.2 * Math.min(1, (k - 50) / 30), q = image(i, d), a = paroles.axe(i, t), x = paroles.place(i, t), f = 10 * a + imageParole(a, x);
        if (av && av.complet !== q.complet) { n++; if (f === f0) pire = Math.max(pire, bouge(q, av, MAINS)); else avec = Math.max(avec, bouge(q, av, MAINS)); } else if (av && !q.complet) cuit = Math.max(cuit, bouge(q, av, MAINS)); av = q; f0 = f; } }
    dire('T350 bascules de qui parle', n, ': main', (100 * pire).toFixed(1), 'cm dans la même image cuite,', (100 * avec).toFixed(1), 'avec changement d\'image ; pas entre images cuites', (100 * cuit).toFixed(1), 'cm');
    expect(n).toBeGreaterThanOrEqual(60); expect(pire).toBeLessThan(0.03); expect(avec).toBeLessThan(cuit + 0.03); expect(cuit).toBeGreaterThan(0.05);
  });
  it('interrompu au milieu d\'un geste (il se tourne vers une bagarre) : les bras retombent sans saut, puis le geste reprend', () => {
    let pire = 0, pas = 0, tombe = 9; const h = humeur(c);
    for (const i of qui().slice(0, 4)) for (const e of [0, 1, 2]) { t = pendant(i, 300 + 60 * e) - 1; let av = image(i, 9); for (let k = 0; k < 60; k++) { const r = image(i, 9); pas = Math.max(pas, bouge(r, av, MAINS)); av = r; }
      const avant = av; for (let k = 0; k < 40; k++) { h.vu[i] = 1; const r = image(i, 9); pire = Math.max(pire, bouge(r, av, MAINS)); av = r; } h.vu[i] = 0; tombe = Math.min(tombe, bouge(avant, av, MAINS));
      for (let k = 0; k < 90; k++) { const r = image(i, 9); expect(r.complet).toBe(true); pire = Math.max(pire, bouge(r, av, MAINS)); av = r; } }
    dire('T350 geste interrompu : main', (100 * pire).toFixed(1), 'cm par image au plus ; geste seul', (100 * pas).toFixed(1), '; bras retombés de', (100 * tombe).toFixed(0), 'cm au moins');
    expect(pire).toBeLessThan(Math.max(2.5 * pas, 0.05)); expect(tombe).toBeGreaterThan(0.1);
  });
  it('aucune aile sur les images de parole du corps de foule', () => {
    // niveau fin (T371) : même seuil pour tout triangle né de l'allègement ; ceux du modèle du paquet repris tels quels (un au coude de h5, 1,54) sont
    // déjà ceux du personnage complet et ne sont pas jugés ici
    const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] }, cle = (p: ArrayLike<number>, k3: number[]) => k3.map(k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]].map(x => Math.round(x * 1e4)).join()).sort().join(' ');
    const paquet = FOULE.map(mo => { const mod = lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${mo.nom}-geo`)), x => x.charCodeAt(0)), man.modeles.find(q => q.nom === mo.nom)!.fichiers.geo.taille).buffer as ArrayBuffer), ix = mod.listes.find(l => !l.coupe)!.idx[2], e = new Set<string>();
      for (let q = 0; q < ix.length; q += 3) e.add(cle(mod.pos, [ix[q], ix[q + 1], ix[q + 2]])); return e; });
    let neufs = 0;
    const ZONE = new Set([B.spine_01, B.spine_02, B.spine_03, B.clavicle_l, B.clavicle_r, B.upperarm_l, B.upperarm_r]), par = lignes / FOULE.length, v = (Q: Float32Array, k: number) => new THREE.Vector3(Q[k * 3], Q[k * 3 + 1], Q[k * 3 + 2]);
    let base = boucleBase(); for (let q = 0; q < ATT_PARLE - ATT_BOUCLES; q++) base += ATT_F[q]; let pire = 0, vus = 0;
    for (const m of foules) { const s = +m.name[6], g = m.geometry, ix = g.getIndex()!.array, bo = g.getAttribute('aOs'), po = g.getAttribute('aPoids'), dom = (k: number) => Math.round(bo.getComponent(k, po.getX(k) >= 0.5 ? 0 : 1));
      const fin = +m.name[8] === FIN, repris = Array.from({ length: ix.length / 3 }, (_, q) => fin && paquet[s].has(cle(g.getAttribute('position').array, [ix[q * 3], ix[q * 3 + 1], ix[q * 3 + 2]]))); if (fin) neufs += repris.filter(r => !r).length;
      const A = [0, ATT_F[0]].map(o => poserFoule(g, os, (s * par + boucleBase() + o) * L)), n = ATT_F.slice(ATT_PARLE - ATT_BOUCLES).reduce((a, f) => a + f, 0); expect(base + n + ASSIS_F).toBe(par);
      for (let f = 0; f < n; f++) { const P = poserFoule(g, os, (s * par + base + f) * L);
        for (let q = 0; q < ix.length; q += 3) { if (repris[q / 3]) continue; const k3 = [ix[q], ix[q + 1], ix[q + 2]]; if (!k3.some(k => ZONE.has(dom(k)))) continue;
          const bord = (Q: Float32Array) => Math.max(v(Q, k3[0]).distanceTo(v(Q, k3[1])), v(Q, k3[1]).distanceTo(v(Q, k3[2])), v(Q, k3[2]).distanceTo(v(Q, k3[0])));
          if (bord(P) > 0.15) { vus++; pire = Math.max(pire, bord(P) / bord(A[f < n / 2 ? 0 : 1])); } } } }
    dire('T350 plus long bord, parole / appui :', pire.toFixed(2), ';', vus, 'triangles jugés ; niveau fin,', neufs, 'triangles neufs');
    expect(neufs).toBeGreaterThan(1000);
    expect(vus).toBeGreaterThan(5000); expect(pire).toBeLessThan(1.5); expect(pire).toBeGreaterThan(1.1);
    // personne ne joue la boucle 4 nue sur un corps de foule (elle n'a gardé qu'une image) : tous ceux qui discutent ont leur horaire
    for (let i = 0; i < c.n; i++) if (l0[i] === 4) expect(atts.qui[i], 'personne ' + i).toBe(1);
  });
  it('mains sur les hanches : jamais deux voisins à moins de RAYON_H m, maintien fixe ou attitude ; le tirage d\'origine en compte', () => {
    const frais = tenuesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] === 1).t, fixe0 = (i: number) => debout(i) && (frais[i * TENUE + 12] === 8 || frais[i * TENUE + 12] === 11);
    const paires = (f: (i: number) => boolean) => { let n = 0; for (let i = c.n0; i < c.n; i++) if (f(i)) for (let j = c.n0; j < i; j++) if (f(j) && Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) < RAYON_H) n++; return n; };
    const avant = paires(fixe0), apres = paires(hancheFixe), trop = hanchesEnTrop(c.n, fixe0, c.hx, c.hy);
    // fixe à côté d'une attitude « hanches » tenue : compté sur 1 200 s, avec l'horaire du jeu et avec celui de T310 (sans le masque)
    const T310 = attitudesFoule(c.n, i => parleur(i) || debout(i) && (maintien(i) === 6 || maintien(i) === 7) ? maintien(i) - 6 : -1, sac, c.hx, c.hy);
    const mixtes = (A: AttFoule) => { let n = 0; for (let s = 200; s < 1400; s += 1.3) for (const i of gens) if (A.poids(i, s) > 0 && ATTITUDES[A.att(i, s)].nom === 'hanches') for (let j = c.n0; j < c.n; j++) if (hancheFixe(j) && Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) < RAYON_H) n++; return n; };
    dire('T340 hanches : paires de maintiens fixes à moins de', RAYON_H, 'm :', avant, '→', apres, '(', trop.length, 'passés à l\'appui ) ; fixe à côté d\'une attitude hanches, instants :', mixtes(T310), '→', mixtes(atts), '; maintiens fixes hanches', Array.from({ length: c.n }, (_, i) => i).filter(hancheFixe).length);
    expect(avant).toBeGreaterThan(0); expect(apres).toBe(0); expect(trop.length).toBeGreaterThan(0); for (const i of trop) expect([6, 7]).toContain(maintien(i));
    expect(mixtes(T310)).toBeGreaterThan(0); expect(mixtes(atts)).toBe(0);
  });
  it('la tête de qui écoute va vers celui qui parle, et suit le tour de parole', () => {
    // auditeurs dont le corps n'est pas tourné droit vers l'orateur : part du lacet utile faite par la tête (3 s, l'orateur parle depuis 1 s)
    const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), cap = (i: number, o: number) => tour(Math.atan2(c.hy[o] - c.hy[i], c.hx[o] - c.hx[i]) - c.h[i]), gains: number[] = [];
    for (const q of cercles) for (const o of q.orateurs.slice(0, 2)) { const i = q.gens.find(j => j !== o && !tels.role[j] && Math.abs(cap(j, o)) > 0.25 && Math.abs(cap(j, o)) < 2); if (i === undefined || gains.length >= 12) continue;
      const e0 = cap(i, o); t = pendant(o, 300); for (let k = 0; k < 20; k++) image(i, 9); let s = 0, n = 0;
      for (let k = 0; k < 180; k++) { const r = image(i, 9); expect(r.complet).toBe(true); const nez = r.p[NEZ].clone().sub(r.p[1]); s += tour(Math.atan2(-(specY(c, o) - specY(c, i)), specX(c, o) - specX(c, i)) - Math.atan2(nez.z, nez.x)); n++; }
      gains.push((Math.abs(e0) - Math.abs(s / n)) / Math.min(0.7, Math.abs(e0))); }
    dire('T350 tête vers l\'orateur : part du lacet utile faite par la tête', gains.map(g => g.toFixed(2)).join(' '));
    expect(gains.length).toBeGreaterThanOrEqual(8); for (const g of gains) expect(g).toBeGreaterThan(0.6);
  });
});
