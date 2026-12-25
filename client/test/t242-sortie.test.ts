// T242 (B514) : quelqu'un d'une des foules (ambiance ou public du concert, sans téléphone) est pris dans les bras, frappé, plaqué ou renversé : la place
// de promeneur qu'il prend part de la pose que la foule montrait (concertView.sortir), dans chaque maintien, au lieu des bras le long du corps.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { TENUE } from '../src/personnages/foule';
import { telephonesFoule } from '../src/personnages/foule-telephone';
import type { Pose } from '../src/people';

const NEAR = 24, S = 1 + NEAR, MAINS = [9, 13], DT = 1 / 60;
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
const role = telephonesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] !== 1 && c.loop[i] === 3).role;
let b: Banc, vue: ConcertView, t = 100;
beforeAll(async () => { b = await banc(S + 2); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); });
const M = new THREE.Matrix4(), R = new THREE.Vector3(), os = (slot: number, o: number) => { b.P.os(slot, o, M, R); return R.clone().applyMatrix4(M); };
const image = () => { stepAmbient(c, DT); t += DT; vue.update(t, cam, 150, t); };
const cadre = (i: number) => { const x = specX(c, i), y = specY(c, i), a = c.h[i] + 0.5; cam.position.set(x + 5 * Math.cos(a), 2.9, -(y + 5 * Math.sin(a))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); };
const poser = (i: number, o: Partial<Pose>) => {
  const x = specX(c, i), y = specY(c, i), h = c.h[i];
  if (o.hug) { b.P.pose(S + 1, { x: x + 0.33 * Math.cos(h), y: y + 0.33 * Math.sin(h), h: h + Math.PI, phase: 0, speed: 0, hug: true, avec: S }, t); o.avec = S + 1; }
  if (o.act === 9) Object.assign(o, { ax: x, ay: y, ah: h });
  b.P.pose(S, { x, y, h, phase: 0, speed: 0, ...o }, t);
};
/** Pas (cm) de la main la plus rapide à la première image du geste, et au plus ; repos : la même personne, déjà promeneur, bras le long du corps. */
function joue(i: number, geste: (s: number) => Partial<Pose>, o: { sortir?: boolean; repos?: boolean } = {}): { un: number; max: number } {
  cadre(i); for (let k = 0; k < 90; k++) { image(); if (c.amb.kind[i] === 1) cadre(i); }
  const k = vue.near.indexOf(i); expect(k, `${i} en personnage complet`).toBeGreaterThanOrEqual(0); let av = MAINS.map(m => os(1 + k, m));
  b.P.hide(S); vue.look(S, i); b.P.entree(S, vue.pas(i)); c.out[i] = 1; if (o.sortir !== false) vue.sortir(S, i);
  if (o.repos) { for (let q = 0; q < 180; q++) { t += DT; poser(i, {}); } av = MAINS.map(m => os(S, m)); }
  let un = 0, max = 0;
  for (let n = 0; n < 60; n++) { t += DT; poser(i, geste(n * DT)); const p = MAINS.map(m => os(S, m)), d = Math.max(...p.map((q, j) => 100 * q.distanceTo(av[j]))); if (!n) un = d; max = Math.max(max, d); av = p; }
  for (let q = 0; q < 120; q++) { t += DT; for (const z of [S, S + 1]) b.P.pose(z, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, t); }
  b.P.hide(S); b.P.hide(S + 1); c.out[i] = 0; return { un, max };
}
const GESTES: Record<string, (s: number) => Partial<Pose>> = {
  'câlin': () => ({ hug: true }), 'coup de poing': s => ({ act: 2, actT: s }), 'coup de pied': s => ({ act: 19, actT: s }), 'plaquage': s => ({ act: 9, actT: s }), 'voiture': s => ({ act: s < 0.8 ? 4 : undefined, actT: s, tilt: Math.min(1, s * 4) }),
};
/** Une personne par boucle et par maintien ; un marcheur ; trois spectateurs, un par danse. */
function choix(): [string, number][] {
  const v = new Map<string, number>();
  for (let i = 0; i < c.n; i++) { if (role[i]) continue; const T = vue.tenues.t[i * TENUE + 12], cle = i < c.n0 ? `danse ${c.loop[i]}` : c.amb.kind[i] === 1 ? 'marcheur' : c.loop[i] === 4 ? 'parle' : `maintien ${T}`; if (!v.has(cle)) v.set(cle, i); }
  return [...v];
}

describe('sortir de la foule sans téléphone (B514)', () => {
  it('chaque maintien, chaque geste : aucune main ne saute', () => {
    const qui = choix(); expect(qui.length).toBeGreaterThanOrEqual(11);
    // un marcheur : 15 cm, la borne de T241 (son balancement propre repart du clip ; 45 à 68 avant)
    for (const [g, f] of Object.entries(GESTES)) {
      // la même main, partie du corps au repos : 4,5 à 24 cm par image selon le geste ; 17 cm, la borne de T241
      // (T304 : la référence est la personne jugée ; c'était la quatrième de la liste, un marcheur, dont le repos suit l'allure et la carrure)
      // T303 : un danseur (bras levés) qui reçoit un geste baisse les mains de 15 à 21 cm par image selon la personne et son corps, mesuré
      // sur `main` avant T303 sur sept danseurs de la boucle 2 (coup de pied : 15,1 à 21,1) ; 17 ne tenait qu'au seul danseur de l'essai,
      // qui a changé de corps. 22 pour les danseurs, 17 pour les autres comme avant.
      for (const [cle, i] of qui) { const borne = Math.max(cle.startsWith('danse') ? 22 : 17, 1.4 * joue(i, f, { repos: true }).max), z = joue(i, f); expect.soft(z.un, `${cle}, ${g}`).toBeLessThan(cle === 'marcheur' ? 15 : 6); expect.soft(z.max, `${cle}, ${g}`).toBeLessThan(borne); }
    }
  });
  it('témoin : sans reprendre la pose de la foule, une main saute de plus de 8 cm dans chaque maintien', () => {
    // deux instants de l'horloge : le maintien propre du promeneur en dépend, et peut un moment ressembler à celui de la foule
    for (const [cle, i] of choix()) expect.soft(Math.max(...[0, 3].flatMap(d => { t += d; return Object.values(GESTES).map(f => joue(i, f, { sortir: false }).un); })), cle).toBeGreaterThan(8);
  });
});
