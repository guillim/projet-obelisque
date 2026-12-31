// Tenue playa (playa-velo.ts) : la nuit du festival, à vélo, un joueur est nu (corps lisse, baskets gardées), en casquette argentée irisée,
// lunettes de soleil dorées et cordon jaune. La règle (le monde et l'engin de la pose), le code de motif qui porte le poids, et ce que le
// rendu entier en fait, construit sans page (banc-pose.ts) avec les modèles du paquet commité. Les nuanceurs se regardent dans le jeu.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { GENRE_JOUEUR } from '../src/people';
import { G_TROTT, G_VELO } from '@shared/montures';
import { PLAYA, codePlaya, poidsPlaya } from '../src/personnages/playa-velo';
import { habitsFestival } from '../src/personnages/tenues';
import { MOTIF_JOUEUR } from '../src/personnages/motifs';
import { formeCordon } from '../src/personnages/accessoires';
import type { Pose } from '../src/personnages/couche';

const N = 20;
let b: Banc, t = 100;
const maille = (n: string) => b.S.getObjectByName(`accessoires-${n}`) as THREE.InstancedMesh;
const velo = (o: Partial<Pose> = {}): Pose => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0, trott: 1, trottGenre: G_VELO, trottPhase: 0, ...o });
/** Une image : chacun dans la pose donnée, à 4 m de la caméra. */
const image = (q: (i: number) => Pose) => { t += 1 / 60; for (let i = 0; i < N; i++) b.P.pose(i, q(i), t); b.P.commit(4, 0); };
/** Codes de motif des joueurs dessinés sur les corps du paquet (attribut aShirt.w des maillages proches), lus comme le nuanceur : modulo 16,
 *  le reste portant le fondu du tissu du joueur (T1161). */
const codes = (): number[] => { const out: number[] = []; b.S.traverse(o => { const m = o as THREE.InstancedMesh; const a = m.isInstancedMesh ? m.geometry.attributes.aShirt as THREE.InstancedBufferAttribute | undefined : undefined;
  if (a && a.itemSize === 4) for (let k = 0; k < m.count; k++) out.push(+(a.getW(k) % 16).toFixed(4)); }); return out.sort(); };

beforeAll(async () => {
  b = await banc(N); await chargerPaquet(b);
  for (let i = 0; i < N; i++) b.P.look(i, i % 10, 0x7040c0, GENRE_JOUEUR);
});
afterAll(() => habitsFestival(false));

describe('tenue playa : la règle', () => {
  it('la nuit, sur un vélo : la tenue, au poids de l’engin ; à pied, sur un autre engin, le jour : rien', () => {
    expect(poidsPlaya(true, velo())).toBe(1);
    expect(poidsPlaya(true, velo({ trott: 0.4 }))).toBeCloseTo(0.4);
    expect(poidsPlaya(true, velo({ trott: 0 }))).toBe(0);
    expect(poidsPlaya(true, velo({ trottGenre: G_TROTT }))).toBe(0);
    expect(poidsPlaya(true, { x: 0, y: 0, h: 0, phase: 0, speed: 1 })).toBe(0);
    expect(poidsPlaya(false, velo())).toBe(0);
  });
  it('tombé, au sol, pendant un câlin ou une prise : plus sur le vélo, plus de tenue', () => {
    expect(poidsPlaya(true, velo({ tilt: 0.6 }))).toBe(0);
    expect(poidsPlaya(true, velo({ hug: true }))).toBe(0);
    expect(poidsPlaya(true, velo({ ax: 0, ay: 0, ah: 0, aw: 1 }))).toBe(0);
  });
  it('le code de motif : celui du jour sans la tenue, au-dessus de 8 avec elle (un lecteur de « ≥ 7 » y voit toujours un joueur)', () => {
    expect(codePlaya(MOTIF_JOUEUR + 0.3, 0)).toBe(MOTIF_JOUEUR + 0.3);
    expect(codePlaya(MOTIF_JOUEUR + 0.3, 1)).toBeCloseTo(PLAYA.code + PLAYA.part);
    expect(codePlaya(MOTIF_JOUEUR + 0.3, 0.5)).toBeGreaterThanOrEqual(PLAYA.code);
    expect(PLAYA.code + PLAYA.part).toBeLessThan(PLAYA.code + 1);
  });
});

describe('tenue playa : dans le rendu', () => {
  it('le cordon : léger, des deux côtés, sous le menton', () => {
    const g = formeCordon(), p = g.attributes.position; let bas = 0, g0 = 0, d0 = 0;
    for (let i = 0; i < p.count; i++) { bas = Math.min(bas, p.getY(i)); if (p.getZ(i) < -0.05) g0++; if (p.getZ(i) > 0.05) d0++; }
    expect(g.index!.count / 3).toBeLessThanOrEqual(64); expect(bas).toBeLessThan(-0.12); expect(g0).toBeGreaterThan(4); expect(d0).toBeGreaterThan(4);
  });
  it('à vélo la nuit, chaque joueur, sur chacun des deux corps de joueur : casquette irisée, lunettes et cordon ; codes playa', () => {
    habitsFestival(true);
    for (let k = 0; k < 3; k++) image(() => velo());
    expect(maille('chapeau').count).toBe(N); expect(maille('lunettes').count).toBe(N); expect(maille('cordon').count).toBe(N);
    const A = maille('chapeau').geometry.attributes.aAcc.array as Float32Array;
    for (let k = 0; k < N; k++) expect(Math.floor(A[k * 4 + 3] / 2 + 0.01)).toBe(3);   // sorte 3 : la casquette irisée
    const c = codes(); expect(c.length).toBeGreaterThan(0); expect(c.every(x => x >= PLAYA.code)).toBe(true);
  });
  it('à pied la nuit : rien de tout cela, le code du joueur', () => {
    for (let k = 0; k < 3; k++) image(() => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0 }));
    expect(maille('chapeau').count + maille('lunettes').count + maille('cordon').count).toBe(0);
    expect(codes().every(x => x >= MOTIF_JOUEUR && x < PLAYA.code)).toBe(true);
  });
  it('au sol, pendant un câlin : rien non plus', () => {
    for (let k = 0; k < 3; k++) image(() => velo({ tilt: Math.PI / 2 }));
    expect(maille('cordon').count).toBe(0);
    for (let k = 0; k < 3; k++) image(() => velo({ hug: true }));
    expect(maille('cordon').count).toBe(0);
  });
  it('jour, nuit, jour : à vélo le jour, mêmes codes qu’avant ; aucune tenue', () => {
    habitsFestival(false);
    for (let k = 0; k < 3; k++) image(() => velo());
    const avant = codes(); expect(maille('cordon').count).toBe(0);
    habitsFestival(true); for (let k = 0; k < 3; k++) image(() => velo()); expect(maille('cordon').count).toBe(N);
    habitsFestival(false); for (let k = 0; k < 3; k++) image(() => velo());
    expect(codes()).toEqual(avant); expect(maille('cordon').count + maille('chapeau').count + maille('lunettes').count).toBe(0);
  });
});
