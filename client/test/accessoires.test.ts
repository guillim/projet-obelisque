// T158 : objets portés (sac à dos, sacoche, casquette, chapeau de paille, lunettes). Formes et budget, pose par modèle du paquet
// (rien ne traverse cheveux, chignon ni dos), présence selon la distance sans saut, effacement pendant un câlin, suivi des chutes.
// Le rendu entier est construit sans page (banc-pose.ts) avec les cinq modèles du paquet commité. `T158_MESURE=1` affiche les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { inflateRaw } from '../src/blob';
import { fichierPaquet } from './paquet-commite';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { GENRE_FOULE, GENRE_JOUEUR } from '../src/people';
import { B } from '../src/personnages/squelette';
import { grainePromeneur, graineTenue } from '../src/personnages/motifs';
import { CASQUETTE, LUNETTES, PAILLE, PORTEE, PORTEE_FOULE, PORTEE_LUNETTES, PRISE_S, SAC, SACOCHE, ajuster, formeChapeau, formeLunettes, formeSac, formeSacoche, porte } from '../src/personnages/accessoires';
import type { Proche } from '../src/personnages/proches';

const mesure = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T158_MESURE, N = 40;
let b: Banc, mods: { nom: string; g: Proche }[], mailles: THREE.InstancedMesh[];
const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
const presence = (j: number, k = 0) => (mailles[j].geometry.attributes.aAcc.array[k * 4 + 3] as number) % 2;
const debout = (i: number, t: number, o: object = {}) => b.P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0, ...o }, t);
const chapeauOK = () => mods.map(m => !!ajuster(m.g).chapeau);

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
    expect(new Set(mailles.map(m => m.material)).size).toBe(1);
    expect(mailles.every(m => !m.castShadow)).toBe(true);
    const t = [formeSac(), formeSacoche(), formeChapeau(), formeLunettes()].map(tris);
    if (mesure) console.log('triangles sac, sacoche, couvre-chef, lunettes', t);
    // environ le tiers de la maquette (750, 350, 430 pour ses deux couvre-chefs, 180)
    expect(t[0]).toBeLessThanOrEqual(250); expect(t[1]).toBeLessThanOrEqual(117); expect(t[2]).toBeLessThanOrEqual(145); expect(t[3]).toBeLessThanOrEqual(60);
    for (let i = 0; i < N; i++) { b.P.look(i, i % 10, 0x808080); debout(i, 100); }
    b.P.commit(3, 0);
    // sans le paquet (corps d'aujourd'hui) : rien
    expect(mailles.every(m => m.count === 0)).toBe(true);
  });
  it('un couvre-chef seulement là où il recouvre la tête : ni le chignon de f1 ni la coiffure de h3', () => {
    expect(mods.map(m => m.nom)).toEqual(['h1', 'f1', 'h2', 'h3', 'f2']);
    expect(chapeauOK()).toEqual([true, false, true, false, true]);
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
    const ok = chapeauOK(), q = Array.from({ length: N }, (_, i) => porte(grainePromeneur(i), ok[i % 5]));
    const attendu = (bit: number) => q.filter(x => x & bit).length;
    let t = 200; const image = (d: number) => { t += 1 / 60; for (let i = 0; i < N; i++) debout(i, t); b.P.commit(d, 0); };
    image(5); image(5);
    expect(mailles.map(m => m.count)).toEqual([attendu(SAC), attendu(SACOCHE), attendu(CASQUETTE | PAILLE), attendu(LUNETTES)]);
    expect(attendu(SAC)).toBeGreaterThan(1); expect(attendu(CASQUETTE | PAILLE)).toBeGreaterThan(1);
    const total = mailles.reduce((a, m) => a + m.count * tris(m.geometry), 0);
    if (mesure) console.log('objets pour', N, 'promeneurs à portée', mailles.map(m => m.count), 'triangles', total);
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
    const ok = chapeauOK(), sac = Array.from({ length: N }, (_, i) => i).find(i => porte(grainePromeneur(i), ok[i % 5]) & SAC)!;
    const chap = Array.from({ length: N }, (_, i) => i).find(i => porte(grainePromeneur(i), ok[i % 5]) & (CASQUETTE | PAILLE))!;
    for (let i = 0; i < N; i++) b.P.hide(i);
    let t = 400; const image = (i: number, o: object) => { t += 1 / 120; debout(i, t, o); b.P.commit(4, 0); };
    for (let k = 0; k < 30; k++) image(sac, {});
    expect(mailles[0].count).toBe(1); expect(presence(0)).toBeCloseTo(1, 5);
    let avant = 1, nul = -1;
    for (let k = 0; k < 60; k++) { image(sac, { hug: true }); const f = mailles[0].count ? presence(0) : 0; expect(avant - f).toBeLessThanOrEqual(PRISE_S / 120 + 1e-4); expect(f).toBeLessThanOrEqual(avant + 1e-6); if (f === 0 && nul < 0) nul = k; avant = f; }
    // parti avant que les mains de l'autre ne se posent sur le dos (l'arrivée du câlin dure 0,6 s)
    expect(nul).toBeGreaterThan(0); expect(nul / 120).toBeLessThan(0.3);
    for (let k = 0; k < 60; k++) { image(sac, {}); const f = mailles[0].count ? presence(0) : 0; expect(f - avant).toBeLessThanOrEqual(PRISE_S / 120 + 1e-4); avant = f; }
    expect(avant).toBeCloseTo(1, 5);
    b.P.hide(sac);
    const M = new THREE.Matrix4(), p = new THREE.Vector3(), haut = (j: number) => { mailles[j].getMatrixAt(0, M); return p.setFromMatrixPosition(M).y; };
    for (let k = 0; k < 30; k++) image(chap, {});
    expect(mailles[2].count).toBe(1); const yDebout = haut(2);
    for (let k = 0; k < 240; k++) image(chap, { tilt: Math.min(1, k / 60) });
    expect(mailles[2].count).toBe(1); const yCouche = haut(2);
    if (mesure) console.log('couvre-chef : hauteur debout', yDebout.toFixed(2), 'couché', yCouche.toFixed(2));
    expect(yDebout).toBeGreaterThan(1.5); expect(yCouche).toBeLessThan(0.5);
  });
  it('monde de Noël : ni couvre-chef d\'été ni lunettes sous les bonnets, les sacs restent, et tout revient à Paris', () => {
    for (let i = 0; i < N; i++) { b.P.look(i, 0, 0x808080); debout(i, 20); }
    const compte = () => { for (let i = 0; i < N; i++) debout(i, 20); b.P.commit(3, 0); return mailles.map(m => m.count); };
    const paris = compte(); b.P.hiver(true); const noel = compte(); b.P.hiver(false);
    expect(paris[2]).toBeGreaterThan(0); expect(paris[3]).toBeGreaterThan(0);
    expect(noel).toEqual([paris[0], paris[1], 0, 0]); expect(compte()).toEqual(paris);
    expect((mailles[0].material as THREE.Material).userData.nue).toBe(true);
  });
});
