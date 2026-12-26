// T158 : objets portés (sac à dos, sacoche, casquette, chapeau de paille, lunettes). Formes et budget, pose par modèle du paquet
// (rien ne traverse cheveux, chignon ni dos), présence selon la distance sans saut, effacement pendant un câlin, suivi des chutes.
// Le rendu entier est construit sans page (banc-pose.ts) avec les cinq modèles du paquet commité. `T158_MESURE=1` affiche les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { inflateRaw } from '../src/blob';
import { fichierPaquet } from './paquet-commite';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { GENRE_FOULE, GENRE_JOUEUR, PROFILE_COUNT } from '../src/people';
import { B, NB } from '../src/personnages/squelette';
import { grainePromeneur, graineTenue } from '../src/personnages/motifs';
import { CASQUETTE, DEGAGE_S, LUNETTES, PAILLE, PORTEE, PORTEE_FOULE, PORTEE_LUNETTES, PRISE_S, SAC, SACOCHE, TOILES, accessoires, ajuster, formeChapeau, formeLunettes, formeSac, formeSacoche, porte } from '../src/personnages/accessoires';
import { habitsFestival } from '../src/personnages/tenues';
import type { Proche } from '../src/personnages/proches';
import { modelePlace, TOUR } from '../src/personnages/sosies';

const NOTE: Record<string, unknown> = {}, FICHIER = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T299_MESURE;
const mesure = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T158_MESURE, N = 40;
let b: Banc, mods: { nom: string; g: Proche }[], mailles: THREE.InstancedMesh[];
const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
const presence = (j: number, k = 0) => (mailles[j].geometry.attributes.aAcc.array[k * 4 + 3] as number) % 2;
const debout = (i: number, t: number, o: object = {}) => b.P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0, ...o }, t);
const chapeauOK = () => mods.map(m => !!ajuster(m.g).chapeau);
/** Modèle du paquet que porte la personne i du banc (sa place de garde-robe est son rang : sosies.ts, un tour de onze places depuis T303). */
const modeleDe = (i: number) => modelePlace(i, mods.length);
/** Couvre-chef permis, dans l'ordre du manifeste. */
const CHAPEAUX = [true, false, true, false, true, false, true, false];

beforeAll(async () => {
  const { lireGeo } = await import('../src/personnages/proches');
  const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
  mods = man.modeles.map(m => ({ nom: m.nom, g: lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${m.nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer) }));
  b = await banc(N);
  mailles = ['sac', 'sacoche', 'chapeau', 'lunettes'].map(n => b.S.getObjectByName(`accessoires-${n}`) as THREE.InstancedMesh);
});

describe('T158 : objets portés', () => {
  it('quatre maillages vides au départ, un seul matériau, des formes légères', () => {
    expect(mailles.every(m => m && m.count === 0)).toBe(true);
    expect((b.S.getObjectByName('lot-accessoires') as THREE.Mesh).material).toBeInstanceOf(THREE.Material);
    expect(mailles.every(m => !m.castShadow)).toBe(true);
    const t = [formeSac(), formeSacoche(), formeChapeau(), formeLunettes()].map(tris);
    if (mesure) console.log('triangles sac, sacoche, couvre-chef, lunettes', t);
    // T299 : plafonds du brief pour des objets lisibles à 2 m (sac 450, sacoche 250, lunettes 90) ; couvre-chefs : 267 depuis T398 (calotte à bandeau, coutures, visière), pour moins d'une personne sur dix
    expect(t[0]).toBeLessThanOrEqual(450); expect(t[1]).toBeLessThanOrEqual(250); expect(t[2]).toBeLessThanOrEqual(270); expect(t[3]).toBeLessThanOrEqual(90);
    for (let i = 0; i < N; i++) { b.P.look(i, i % 10, 0x808080); debout(i, 100); }
    b.P.commit(3, 0);
    // sans le paquet (corps d'aujourd'hui) : rien
    expect(mailles.every(m => m.count === 0)).toBe(true);
  });
  it('un couvre-chef seulement là où il recouvre la tête : ni le chignon de f1 ni la coiffure de h3', () => {
    expect(mods.map(m => m.nom)).toEqual(['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3']);
    // T303 : h5 (cheveux courts) en porte ; ni h4, dont la tête dépasse la calotte, ni f3 et sa masse de cheveux frisés
    expect(chapeauOK()).toEqual(CHAPEAUX);
    for (const m of mods) {
      const a = ajuster(m.g); if (!a.chapeau) continue;
      const inv = a.chapeau.clone().invert(), v = new THREE.Vector3(), P = m.g.pos; let pire = 0, n = 0;
      for (let i = 0; i < P.length / 3; i++) {
        let k = 0; for (let j = 1; j < 4; j++) if (m.g.bw[i * 4 + j] > m.g.bw[i * 4 + k]) k = j; if (m.g.bi[i * 4 + k] !== B.head) continue;
        v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(inv); if (v.y < 0) continue;
        // dans la calotte de la casquette (demi-ellipsoïde de rayon 1) ; le chapeau de paille (tronc de rayon 0,88 à 1) la contient
        pire = Math.max(pire, v.length()); n++;
        if (v.y > 0.02) expect(Math.hypot(v.x, v.z)).toBeLessThan(1 - 0.12 * v.y);
      }
      if (mesure) console.log(m.nom, 'sommets de tête sous le couvre-chef', n, 'le plus loin', pire.toFixed(3));
      expect(n).toBeGreaterThan(40); expect(pire).toBeLessThan(1);
    }
  });
  it('le sac est derrière le dos, les lunettes devant les yeux', () => {
    const sac = formeSac(), ps = sac.attributes.position, fixe = sac.attributes.aPart;
    let devant = -9; for (let i = 0; i < ps.count; i++) if (fixe.getX(i) % 2 === 0) devant = Math.max(devant, ps.getX(i));
    // le corps du sac (hors bretelles) reste derrière le plan du dos (x = 0 du repère du sac)
    expect(devant).toBeLessThan(-0.004);
    for (const m of mods) {
      const a = ajuster(m.g), inv = a.sac.clone().invert(), v = new THREE.Vector3(), P = m.g.pos, ep = m.g.joints[B.upperarm_l]; let dos = 9;
      const tronc = new Set([B.spine_01, B.spine_02, B.spine_03]);
      for (let i = 0; i < P.length / 3; i++) {
        let k = 0; for (let j = 1; j < 4; j++) if (m.g.bw[i * 4 + j] > m.g.bw[i * 4 + k]) k = j; if (!tronc.has(m.g.bi[i * 4 + k])) continue;
        if (Math.abs(P[i * 3 + 2]) > 0.1 || P[i * 3 + 1] > ep.y - 0.02 || P[i * 3 + 1] < ep.y - 0.34) continue;
        dos = Math.min(dos, v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(inv).x);
      }
      expect(dos).toBeGreaterThan(-1e-6);
      const e = new THREE.Vector3().setFromMatrixPosition(a.lunettes), tete = m.g.joints[B.head];
      expect(e.y - tete.y).toBeGreaterThan(0.06); expect(e.y - tete.y).toBeLessThan(0.13); expect(e.x - tete.x).toBeGreaterThan(0.09);
    }
  });
  it('qui porte quoi : la plupart rien ou un objet, tous les objets dans la rue', () => {
    const n = [0, 0, 0], vus = new Set<number>();
    for (let i = 0; i < 5000; i++) { const q = porte(grainePromeneur(i), true); let k = 0; for (const o of [SAC, SACOCHE, CASQUETTE, PAILLE, LUNETTES]) if (q & o) { k++; vus.add(o); } n[k]++; expect(k).toBeLessThanOrEqual(2); expect(q & CASQUETTE && q & PAILLE).toBeFalsy(); expect(q & SAC && q & SACOCHE).toBeFalsy(); }
    expect(vus.size).toBe(5); expect(n[0] / 5000).toBeGreaterThan(0.35); expect(n[2] / 5000).toBeLessThan(0.12);
    expect(porte(grainePromeneur(3), false) & (CASQUETTE | PAILLE)).toBe(0);
  });
  it('avec le paquet : chacun ses objets, à portée ; présence sans saut autour des seuils ; joueur et corps de foule', async () => {
    await chargerPaquet(b);
    const ok = chapeauOK(), q = Array.from({ length: N }, (_, i) => porte(grainePromeneur(i), ok[modeleDe(i)]));
    const attendu = (bit: number) => q.filter(x => x & bit).length;
    let t = 200; const image = (d: number) => { t += 1 / 60; for (let i = 0; i < N; i++) debout(i, t); b.P.commit(d, 0); };
    image(5); image(5);
    expect(mailles.map(m => m.count)).toEqual([attendu(SAC), attendu(SACOCHE), attendu(CASQUETTE | PAILLE), attendu(LUNETTES)]);
    expect(attendu(SAC)).toBeGreaterThan(1); expect(attendu(CASQUETTE | PAILLE)).toBeGreaterThan(1);
    const total = mailles.reduce((a, m) => a + m.count * tris(m.geometry), 0);
    if (mesure) console.log('objets pour', N, 'promeneurs à portée', mailles.map(m => m.count), 'triangles', total);
    NOTE.total = [mailles.map(m => m.count), total];
    expect(total).toBeLessThan(6000);
    // pas de 0,2 m, aller et retour : la présence ne bouge jamais de plus que la pente du fondu, entière avant, nulle après
    for (const [j, p] of [[0, PORTEE], [3, PORTEE_LUNETTES]] as const) {
      let avant = -1; const pas = 0.2 / (p[1] - p[0]) + 1e-5;
      for (const sens of [1, -1]) for (let k = 0; k <= 30; k++) {
        const d = sens > 0 ? p[0] - 1 + k * 0.2 : p[1] + 2 - k * 0.2; image(d);
        const f = mailles[j].count ? presence(j) : 0;
        if (d <= p[0]) expect(f).toBeCloseTo(1, 5); if (d >= p[1]) expect(mailles[j].count).toBe(0);
        if (avant >= 0) expect(Math.abs(f - avant)).toBeLessThanOrEqual(pas); avant = f;
      }
    }
    // un joueur ne porte rien ; une personne des foules en corps complet n'a rien à la distance où elle prend ce corps
    for (let i = 0; i < N; i++) b.P.hide(i);
    for (let i = 0; i < N; i++) b.P.look(i, i % 10, 0x7040c0, GENRE_JOUEUR);
    image(4); expect(mailles.every(m => m.count === 0)).toBe(true);
    for (let i = 0; i < N; i++) b.P.hide(i);
    let porteurs = 0;
    for (let i = 0; i < N; i++) { const ten = Float32Array.from([0.5, 0.3 + i * 0.01, 0.2, 0.1, 0.1, 0.2, -1, 0, 0, 1, 1, 1]); b.P.look(i, 0, 0x808080, GENRE_FOULE, { rang: [0, 1, 3, 4][i % 4], t: ten, o: 0 }); if (porte(graineTenue(ten, 0), ok[[0, 1, 3, 4][i % 4]]) & ~LUNETTES) porteurs++; }
    image(PORTEE_FOULE[1] + 0.05); expect(mailles.every(m => m.count === 0)).toBe(true);
    image(PORTEE_FOULE[0] - 1); expect(mailles[0].count + mailles[1].count + mailles[2].count).toBeGreaterThanOrEqual(porteurs); expect(porteurs).toBeGreaterThan(5);
    const src: string = readFileSync(new URL('../src/concert.ts', import.meta.url), 'utf8'), nb = (nom: string) => Number(new RegExp(`\\b${nom} = ([0-9.]+)`).exec(src)![1]);
    // effacés avant que la personne ne prenne (14 m) ou ne rende (16 m) son corps complet, donc bien avant la silhouette lointaine
    expect(PORTEE_FOULE[1]).toBeLessThan(nb('PRES_D')); expect(nb('PRES_D')).toBeLessThan(nb('AMB_LOIN') - nb('AMB_MARGE'));
    for (let i = 0; i < N; i++) { b.P.hide(i); b.P.look(i, i % 10, 0x808080); }
  });
  it('câlin : les objets s’effacent à vitesse bornée et reviennent ; chute : ils suivent la tête et le dos', () => {
    const ok = chapeauOK(), sac = Array.from({ length: N }, (_, i) => i).find(i => porte(grainePromeneur(i), ok[modeleDe(i)]) & SAC)!;
    const chap = Array.from({ length: N }, (_, i) => i).find(i => porte(grainePromeneur(i), ok[modeleDe(i)]) & (CASQUETTE | PAILLE))!;
    for (let i = 0; i < N; i++) b.P.hide(i);
    let t = 400; const image = (i: number, o: object) => { t += 1 / 120; debout(i, t, o); b.P.commit(4, 0); };
    for (let k = 0; k < 30; k++) image(sac, {});
    expect(mailles[0].count).toBe(1); expect(presence(0)).toBeCloseTo(1, 5);
    let avant = 1, nul = -1;
    for (let k = 0; k < 60; k++) { image(sac, { hug: true }); const f = mailles[0].count ? presence(0) : 0; expect(avant - f).toBeLessThanOrEqual(PRISE_S / 120 + 1e-4); expect(f).toBeLessThanOrEqual(avant + 1e-6); if (f === 0 && nul < 0) nul = k; avant = f; }
    // parti avant que les mains de l'autre ne se posent sur le dos (l'arrivée du câlin dure 0,6 s)
    expect(nul).toBeGreaterThan(0); expect(nul / 120).toBeLessThan(0.3);
    // T164 : rien ne revient avant DEGAGE_S (les bras de l'autre quittent le dos), puis retour à vitesse bornée, en temps borné
    let retour = -1;
    for (let k = 1; k <= 120; k++) { image(sac, {}); const f = mailles[0].count ? presence(0) : 0; expect(f - avant).toBeLessThanOrEqual(PRISE_S / 120 + 1e-4);
      if (k / 120 < DEGAGE_S - 0.01) expect(f).toBe(0); if (f > 0.999 && retour < 0) retour = k / 120; avant = f; }
    expect(avant).toBeCloseTo(1, 5); expect(retour).toBeGreaterThan(DEGAGE_S + 1 / PRISE_S - 0.02); expect(retour).toBeLessThan(DEGAGE_S + 1 / PRISE_S + 0.03);
    b.P.hide(sac);
    // T164 : les lunettes s'effacent aussi (elles restaient pendant tout le câlin : leur présence ne lisait que la distance)
    const lun = Array.from({ length: N }, (_, i) => i).find(i => porte(grainePromeneur(i), ok[modeleDe(i)]) === LUNETTES)!;
    for (let k = 0; k < 30; k++) image(lun, {});
    expect(mailles[3].count).toBe(1); expect(presence(3)).toBeCloseTo(1, 5);
    for (let k = 0; k < 36; k++) image(lun, { hug: true });
    expect(mailles[3].count ? presence(3) : 0).toBe(0);
    for (let k = 0; k < 120; k++) image(lun, {});
    expect(presence(3)).toBeCloseTo(1, 5);
    b.P.hide(lun);
    const M = new THREE.Matrix4(), p = new THREE.Vector3(), haut = (j: number) => { mailles[j].getMatrixAt(0, M); return p.setFromMatrixPosition(M).y; };
    for (let k = 0; k < 30; k++) image(chap, {});
    expect(mailles[2].count).toBe(1); const yDebout = haut(2);
    for (let k = 0; k < 240; k++) image(chap, { tilt: Math.min(1, k / 60) });
    expect(mailles[2].count).toBe(1); const yCouche = haut(2);
    if (mesure) console.log('couvre-chef : hauteur debout', yDebout.toFixed(2), 'couché', yCouche.toFixed(2));
    expect(yDebout).toBeGreaterThan(1.5); expect(yCouche).toBeLessThan(0.5);
    b.P.hide(chap);
  });
  it('T164, câlin à deux : le sac ne revient qu’une fois les mains de l’autre reparties du dos', () => {
    // Deux corps du paquet à la place de l'étreinte, qui ne s'écartent pas ensuite (le pire cas : dans le jeu ils se séparent).
    // Distance du poignet le plus proche de l'autre au sac : au repos avant le câlin, pendant l'étreinte, puis image par image
    // après la fin. Tant que le sac est dessiné, ce poignet a refait plus de la moitié du chemin vers le repos.
    const ok = chapeauOK(), ids = Array.from({ length: N }, (_, i) => i), sac = ids.find(i => porte(grainePromeneur(i), ok[modeleDe(i)]) === SAC)!;
    const autre = ids.find(i => modeleDe(i) !== modeleDe(sac) && !porte(grainePromeneur(i), ok[modeleDe(i)]))!;
    for (let i = 0; i < N; i++) b.P.hide(i);
    const M = new THREE.Matrix4(), centre = new THREE.Vector3(), { P, J } = b; let t = 700;
    // centre du sac : le pavé principal de formeSac est centré en (−0,078 ; −0,3 ; 0) du repère de pose
    const image = (c: boolean): [number, number] => { t += 1 / 120;
      P.probe(autre); P.pose(autre, { x: 0.33, y: 0.1, h: Math.PI, phase: 0, speed: 0, hug: c, avec: c ? sac : undefined }, t);
      // la sonde rend les os dans le repère du corps (+x devant) et le cap rendu : ramenés au monde du rendu (x, hauteur, −y)
      const h = J[NB * 3], ch = Math.cos(h), sh = Math.sin(h);
      const mains = [B.hand_l, B.hand_r].map(q => new THREE.Vector3(0.33 + J[q * 3] * ch + J[q * 3 + 2] * sh, J[q * 3 + 1], -0.1 - J[q * 3] * sh + J[q * 3 + 2] * ch));
      P.probe(-1); P.pose(sac, { x: 0, y: 0, h: 0, phase: 0, speed: 0, hug: c, avec: c ? autre : undefined }, t); P.commit(4, 0);
      const f = mailles[0].count ? presence(0) : 0;
      if (mailles[0].count) { mailles[0].getMatrixAt(0, M); centre.set(-0.078, -0.3, 0).applyMatrix4(M); }
      return [f, Math.min(...mains.map(m => m.distanceTo(centre)))]; };
    let repos = 9, tenu = 9;
    for (let k = 0; k < 90; k++) { const [f, d] = image(false); if (k >= 60) { expect(f).toBeCloseTo(1, 5); repos = Math.min(repos, d); } }
    for (let k = 0; k < 180; k++) { const [f, d] = image(true); if (k >= 120) { expect(f).toBe(0); tenu = Math.min(tenu, d); } }
    const mi = (repos + tenu) / 2; let degage = -1, vu = -1, pire = 9;
    for (let k = 1; k <= 150; k++) { const [f, d] = image(false);
      if (d > mi && degage < 0) degage = k / 120; if (d <= mi) degage = -1;
      if (f > 0) { if (vu < 0) vu = k / 120; pire = Math.min(pire, d); } }
    if (mesure) console.log('sac et mains de l’autre : repos', repos.toFixed(3), 'étreinte', tenu.toFixed(3), 'mi-chemin passé à', degage.toFixed(3), 's ; sac revu à', vu.toFixed(3), 's, poignet alors à', pire.toFixed(3));
    // la scène est bien une étreinte : les mains sont nettement plus près du sac qu'au repos
    expect(tenu).toBeLessThan(repos - 0.15);
    expect(degage).toBeGreaterThan(0); expect(vu).toBeGreaterThanOrEqual(degage); expect(pire).toBeGreaterThan(mi);
    expect(vu).toBeLessThan(DEGAGE_S + 0.03);
    for (const i of [sac, autre]) P.hide(i);
  });
  it('monde de Noël : ni couvre-chef d\'été ni lunettes sous les bonnets, les sacs restent, et tout revient à Paris', () => {
    for (let i = 0; i < N; i++) { b.P.look(i, 0, 0x808080); debout(i, 20); }
    const compte = () => { for (let i = 0; i < N; i++) debout(i, 20); b.P.commit(3, 0); return mailles.slice(0, 4).map(m => m.count); };
    const paris = compte(); b.P.hiver(true); const noel = compte(); b.P.hiver(false);
    expect(paris[2]).toBeGreaterThan(0); expect(paris[3]).toBeGreaterThan(0);
    expect(noel).toEqual([paris[0], paris[1], 0, 0]); expect(compte()).toEqual(paris);
    expect(((b.S.getObjectByName('lot-accessoires') as THREE.Mesh).material as THREE.Material).userData.nue).toBe(true);
  });
  it('nuit du festival : ni lunettes de soleil ni chapeau de paille, les casquettes et les sacs restent, et tout revient à Paris (T393)', () => {
    const A = accessoires(600, new THREE.Scene()), os = new Float32Array(NB * 12), gr = Array.from({ length: 600 }, (_, k) => grainePromeneur(k)); A.modele(0, mods[0].g, 0);
    const compte = () => { A.debut(); for (const g of gr) A.poser(0, g, os, 0, 3, 1, false); A.fin(); return A.mailles.slice(0, 4).map(m => m.count); };
    const nb = (o: number) => gr.filter(g => porte(g, true) & o).length, jour = [nb(SAC), nb(SACOCHE), nb(CASQUETTE | PAILLE), nb(LUNETTES)];
    expect(nb(PAILLE)).toBeGreaterThan(20); expect(nb(LUNETTES)).toBeGreaterThan(20); expect(compte()).toEqual(jour);
    habitsFestival(true); expect(compte()).toEqual([jour[0], jour[1], nb(CASQUETTE), 0]); habitsFestival(false); expect(compte()).toEqual(jour);
  });
});

// T299 : sacs et lunettes refaits. `T299_MESURE=<fichier>` écrit les mesures.
describe('T299 : des sacs et des lunettes qui se lisent comme des objets', () => {
  const lum = (r: number, g: number, bl: number) => 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  const dominant = (g: Proche, i: number) => { let k = 0; for (let j = 1; j < 4; j++) if (g.bw[i * 4 + j] > g.bw[i * 4 + k]) k = j; return g.bi[i * 4 + k]; };
  it('toiles sans clair, deux tons et pièces sombres, parties polies', () => {
    // la toile crème d'avant (un bloc blanc au soleil) sert de témoin : aucune toile n'atteint la moitié de sa luminance
    const creme = new THREE.Color(0xe9e2d0), plafond = lum(creme.r, creme.g, creme.b) / 2;
    expect(TOILES.length).toBeGreaterThanOrEqual(8);
    for (const c of TOILES) { expect(lum(c.r, c.g, c.b)).toBeLessThan(plafond); expect(lum(c.r, c.g, c.b)).toBeGreaterThan(0.015); }
    for (const g of [formeSac(), formeSacoche()]) {
      const c = g.attributes.aCol, pa = g.attributes.aPart, tons = new Set<number>(); let sombres = 0, polis = 0;
      for (let i = 0; i < c.count; i++) { if (c.getW(i) > 0) polis++; if (pa.getX(i) % 2) { if (lum(c.getX(i), c.getY(i), c.getZ(i)) < 0.03) sombres++; } else tons.add(Math.round(c.getX(i) * 20)); }
      // toile ombrée du fond au haut (les formes d'avant : deux valeurs), passepoil, sangles et fermeture sombres, une boucle polie
      expect(tons.size).toBeGreaterThan(4); expect(sombres).toBeGreaterThan(10); expect(polis).toBeGreaterThanOrEqual(4);
    }
  });
  it('sac à dos plus large et plus profond en bas ; lunettes : deux verres ovales séparés, cambrés, sombres en haut', () => {
    const g = formeSac(), p = g.attributes.position, pa = g.attributes.aPart;
    const bande = (y0: number, y1: number) => { let l = 0, d = 0; for (let i = 0; i < p.count; i++) if (pa.getX(i) === 0 && p.getY(i) >= y0 && p.getY(i) < y1) { l = Math.max(l, Math.abs(p.getZ(i))); d = Math.max(d, -p.getX(i)); } return [l, d]; };
    const bas = bande(-0.42, -0.3), haut = bande(-0.14, -0.06); NOTE.sacBasHaut = [bas, haut];
    expect(bas[0]).toBeGreaterThan(haut[0] * 1.1); expect(bas[1]).toBeGreaterThan(haut[1] * 1.25);
    const L = formeLunettes(), q = L.attributes.position, c = L.attributes.aCol;
    for (const s of [-1, 1]) {
      const v: number[][] = []; for (let i = 0; i < q.count; i++) if (c.getW(i) === 1 && q.getZ(i) * s > 0) v.push([q.getX(i), q.getY(i), q.getZ(i) * s, lum(c.getX(i), c.getY(i), c.getZ(i))]);
      const zs = v.map(a => a[2]), ys = v.map(a => a[1]), larg = Math.max(...zs) - Math.min(...zs), ht = Math.max(...ys) - Math.min(...ys);
      // un verre : 4 à 5 cm de large, moins haut que large, au moins dix points distincts au bord, à plus de 8 mm de l'axe du nez
      expect(larg).toBeGreaterThan(0.04); expect(larg).toBeLessThan(0.05); expect(ht / larg).toBeGreaterThan(0.6); expect(ht / larg).toBeLessThan(0.9); expect(Math.min(...zs)).toBeGreaterThan(0.008);
      expect(new Set(v.filter(a => Math.hypot(a[2] - 0.034, a[1]) > 0.012).map(a => `${a[1].toFixed(4)} ${a[2].toFixed(4)}`)).size).toBeGreaterThanOrEqual(10);
      // cambré le long du visage : le bord extérieur recule ; dégradé : le haut du verre plus sombre que le bas
      const ext = v.reduce((a, o) => (o[2] > a[2] ? o : a)), int = v.reduce((a, o) => (o[2] < a[2] ? o : a)), hautV = v.reduce((a, o) => (o[1] > a[1] ? o : a)), basV = v.reduce((a, o) => (o[1] < a[1] ? o : a));
      expect(ext[0]).toBeLessThan(int[0] - 0.003); expect(hautV[3]).toBeLessThan(basV[3] * 0.5);
    }
  });
  it('sur les huit corps : bretelles et bandoulière posées sur le corps, sans flotter ni couper le cou', () => {
    const tri = new THREE.Triangle(), v = new THREE.Vector3(), w = new THREE.Vector3(), sac = formeSac(), sacoche = formeSacoche(), res: Record<string, number[]> = {};
    for (const m of mods) {
      const a = ajuster(m.g), P = m.g.pos, hors = new Set([B.upperarm_l, B.upperarm_r, B.lowerarm_l, B.lowerarm_r, B.hand_l, B.hand_r, B.head]), T: number[] = [];
      for (const l of m.g.listes) if (!l.coupe) { const ix = l.idx[0]; for (let k = 0; k < ix.length; k += 3) if (!hors.has(dominant(m.g, ix[k]))) T.push(ix[k], ix[k + 1], ix[k + 2]); }
      // écart au corps (triangles du niveau proche, bras et tête exclus) du sommet de sangle le plus éloigné, et son plus petit |z|
      const ecart = (g: THREE.BufferGeometry, M: THREE.Matrix4, garde: (x: number, y: number, fixe: boolean) => boolean) => {
        const p = g.attributes.position; let pire = 0, n = 0, cou = 9, ou = [0, 0, 0];
        for (let i = 0; i < p.count; i++) { if (!garde(p.getX(i), p.getY(i), g.attributes.aPart.getX(i) % 2 === 1)) continue; v.fromBufferAttribute(p, i).applyMatrix4(M); let d = 9;
          for (let k = 0; k < T.length; k += 3) { tri.a.fromArray(P, T[k] * 3); tri.b.fromArray(P, T[k + 1] * 3); tri.c.fromArray(P, T[k + 2] * 3); d = Math.min(d, tri.closestPointToPoint(v, w).distanceTo(v)); }
          if (d > pire) { pire = d; ou = [p.getX(i), p.getY(i), p.getZ(i)]; } n++; if (p.getY(i) > -0.03) cou = Math.min(cou, Math.abs(v.z)); }
        return [pire, cou, n, ...ou]; };
      // bretelles du sac : par-dessus l'épaule et sur la poitrine (la sangle du dessous traverse l'air sous le bras, exprès)
      const br = ecart(sac, a.sac, (x, y, fixe) => fixe && x > 0.03 && y > -0.26);
      // bandoulière : au-dessus du creux des reins, qu'elle enjambe tendue ; témoin : la même sur la profondeur du buste d'avant T299
      const garde = (x: number, y: number, fixe: boolean) => !fixe && (y > -0.18 || (x > 0.2 && y > -0.36));
      const bd = ecart(sacoche, a.sacoche, garde), avant = a.sacoche.clone(); avant.elements[0] = a.sac.elements[0]; avant.elements[12] = a.sac.elements[12];
      // le témoin garde aussi les côtés d'avant T303 (en mètres, sans resserrement sur des épaules étroites)
      avant.elements[10] = 1; avant.elements[14] = 0;
      const tm = ecart(sacoche, avant, garde);
      res[m.nom] = [...br, ...bd, tm[0]];
      expect(br[2]).toBeGreaterThan(40); expect(bd[2]).toBeGreaterThan(25);
      // bords rentrés de 6 à 8 mm et milieu bombé d'autant : au pire sommet, moins de 4 cm du corps sur les cinq modèles ; au-dessus
      // des épaules, aucune sangle à moins de 5,5 cm de l'axe du cou
      expect(br[0]).toBeLessThan(0.04); expect(bd[0]).toBeLessThan(0.042); expect(br[1]).toBeGreaterThan(0.055); expect(bd[1]).toBeGreaterThan(0.055);
    }
    // la bandoulière réglée sur la profondeur du buste d'avant flotte plus, sur le pire corps
    NOTE.sangles = res;
    const pire = (k: number) => Math.max(...Object.values(res).map(r => r[k])); expect(pire(6)).toBeLessThan(pire(12) * 0.9);
  });
  it('en marchant, ni coude ni poignet dans le sac ou la sacoche', async () => {
    // T303 : chaque porteur du banc essaie chacun des huit corps (l'objet vient du rang de la personne, le corps de sa place de
    // garde-robe) : avec le seul corps de son rang, aucune femme ne portait la sacoche et l'homme fort n'avait ni sac ni sacoche
    const ok = chapeauOK(), res: Record<string, number[]> = {}, M = new THREE.Matrix4(), v = new THREE.Vector3();
    const boite = (g: THREE.BufferGeometry, garde: (x: number, y: number) => boolean) => { const bx = new THREE.Box3(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (garde(p.getX(i), p.getY(i))) bx.expandByPoint(v.fromBufferAttribute(p, i)); return bx; };
    const boites = [boite(formeSac(), x => x < 0), boite(formeSacoche(), (_, y) => y < -0.365)], vus = new Set<string>(), rangs = Array.from({ length: N }, (_, k) => k);
    for (let i = 0; i < N; i++) b.P.hide(i);
    for (const [j, bit] of [[0, SAC], [1, SACOCHE]] as const) for (let mo = 0; mo < mods.length; mo++) for (let i = 0; i < N; i++) {
      if (!(porte(grainePromeneur(i), ok[mo]) & bit)) continue; const pl = rangs.slice(); pl[i] = TOUR.indexOf(mo); b.P.places(pl);
      let t = 400 + i, x = 0, pres = 9; b.P.look(i, i % 10, 0x808080); expect(b.P.gabarit(i)!.pf).toBe(PROFILE_COUNT + mo);
      for (let k = 0; k < 200; k++) { const J = b.P.probe(i); t += 1 / 60; x += 1.4 / 60; b.P.pose(i, { x, y: 0, h: 0, phase: 0, speed: 1.4 }, t); b.P.commit(x + 3, 0); if (k < 60) continue;
        expect(mailles[j].count).toBe(1); mailles[j].getMatrixAt(0, M); const e = M.elements, ech = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])]; M.invert();
        // coude, poignet, milieu du bras et de l'avant-bras, dans le repère du sac ; écart à sa boîte, en mètres
        for (const [o1, o2] of [[B.lowerarm_l, B.lowerarm_l], [B.lowerarm_r, B.lowerarm_r], [B.hand_l, B.hand_l], [B.hand_r, B.hand_r], [B.lowerarm_l, B.hand_l], [B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l], [B.upperarm_r, B.lowerarm_r]]) {
          v.set((J[o1 * 3] + J[o2 * 3]) / 2 + x, (J[o1 * 3 + 1] + J[o2 * 3 + 1]) / 2, (J[o1 * 3 + 2] + J[o2 * 3 + 2]) / 2).applyMatrix4(M); const bx = boites[j];
          pres = Math.min(pres, Math.hypot(Math.max(bx.min.x - v.x, v.x - bx.max.x, 0) * ech[0], Math.max(bx.min.y - v.y, v.y - bx.max.y, 0) * ech[1], Math.max(bx.min.z - v.z, v.z - bx.max.z, 0) * ech[2])); } }
      // un avant-bras fait 3,5 cm de rayon : ses os restent à plus de cela de la boîte de la sacoche, à plus du double de celle du sac
      expect(pres, `${j ? 'sacoche' : 'sac'}, personne ${i}, ${mods[mo].nom}`).toBeGreaterThan(j ? 0.035 : 0.07);
      const cle = `${j ? 'sacoche' : 'sac'} ${mods[mo].nom}`; (res[cle] ??= [9])[0] = Math.min(res[cle][0], pres); vus.add(cle); b.P.hide(i);
    }
    b.P.places(rangs);
    // les huit corps avec le sac et avec la sacoche (celle des trois femmes est resserrée par ajuster : sans cela 0,5 à 1,3 cm)
    NOTE.bras = res; expect(vus.size).toBe(2 * mods.length);
    if (FICHIER) writeFileSync(FICHIER, JSON.stringify(NOTE, (_, x) => typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : x, 1));
  });
});
