// T241 : quelqu'un de la foule d'ambiance, téléphone en main ou bras levé pour un selfie, est touché, plaqué, renversé ou pris dans les bras :
// il sort de la foule pour une place de promeneur (jeu/foule.ts, promote) sans que son bras saute, et son téléphone se range dans sa main.
// @ts-expect-error pas de @types/node dans le client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { boitiers, RANGE, telephonesFoule } from '../src/personnages/foule-telephone';
import type { Pose } from '../src/people';

const NEAR = 24, S = 1 + NEAR, DROITE = 13, DT = 1 / 60;
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
const T = telephonesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] !== 1 && c.loop[i] === 3), role = Array.from(T.role), de = (r: number) => role.indexOf(r);
let b: Banc, vue: ConcertView, t = 100;
beforeAll(async () => { b = await banc(S + 2); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); });
const M = new THREE.Matrix4(), R = new THREE.Vector3(), os = (slot: number, o: number) => { b.P.os(slot, o, M, R); return R.clone().applyMatrix4(M); };
const image = () => { stepAmbient(c, DT); t += DT; vue.update(t, cam, 0, t); };
const cadre = (i: number, vu = true) => { const x = specX(c, i), y = specY(c, i), a = c.h[i] + 0.5 + (vu ? 0 : Math.PI); cam.position.set(x + 7 * Math.cos(c.h[i] + 0.5), 2.9, -(y + 7 * Math.sin(c.h[i] + 0.5))); cam.lookAt(vu ? x : cam.position.x - 7 * Math.cos(a), 1.2, vu ? -y : cam.position.z + 7 * Math.sin(a)); cam.updateMatrixWorld(); };
const siens = (i: number) => { let k = -1, n = 0; for (let j = 0; j < boitiers.n; j++) if (boitiers.k[j] === i) { k = j; n++; } return { k, n, taille: k < 0 ? 0 : boitiers.v[k * 7 + 6] }; };
/** Après un geste : le corps se calme, la personne rejoint la foule hors de l'image et reprend son téléphone. */
const rend = (i: number) => { for (let k = 0; k < 120; k++) { t += DT; for (const q of [S, S + 1]) b.P.pose(q, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, t); } b.P.hide(S); b.P.hide(S + 1); c.out[i] = 0; cadre(i, false); for (let k = 0; k < 5; k++) image(); cadre(i); };
const poser = (i: number, o: Partial<Pose>) => {
  const x = specX(c, i), y = specY(c, i), h = c.h[i];
  if (o.hug) { b.P.pose(S + 1, { x: x + 0.33 * Math.cos(h), y: y + 0.33 * Math.sin(h), h: h + Math.PI, phase: 0, speed: 0, hug: true, avec: S }, t); o.avec = S + 1; }
  if (o.act === 9) Object.assign(o, { ax: x, ay: y, ah: h });
  b.P.pose(S, { x, y, h, phase: 0, speed: 0, ...o }, t);
};
/** Joue le geste sur la personne i dès que `quand` est vrai ; pas de la main droite (cm) à la première image et au plus. `temoin` : la même personne, déjà promeneur et bras le long du corps. */
function joue(i: number, quand: () => boolean, geste: (s: number) => Partial<Pose>, o: { sortir?: boolean; temoin?: boolean } = {}, note?: (s: number) => void): { un: number; max: number } {
  cadre(i); for (let k = 0; k < 120; k++) image(); for (let k = 0; k < 40 * 60 && !quand(); k++) image();
  const k = vue.near.indexOf(i); expect(k, `${i} en personnage complet`).toBeGreaterThanOrEqual(0); let av = os(1 + k, DROITE);
  b.P.hide(S); vue.look(S, i); b.P.entree(S, vue.pas(i)); if (o.sortir !== false) vue.sortir(S, i); c.out[i] = 1;
  if (o.temoin) { for (let q = 0; q < 180; q++) { t += DT; poser(i, {}); } av = os(S, DROITE); }
  let un = 0, max = 0;
  for (let n = 0; n < 72; n++) { stepAmbient(c, DT); t += DT; poser(i, geste(n * DT)); vue.update(t, cam, 0, t); const p = os(S, DROITE), d = 100 * p.distanceTo(av); if (!n) un = d; max = Math.max(max, d); av = p; note?.((n + 1) * DT); }
  rend(i); return { un, max };
}
const GESTES: Record<string, (s: number) => Partial<Pose>> = {
  'câlin': () => ({ hug: true }), 'coup à la tête': s => ({ act: 2, actT: s }), 'coup de pied reçu à la jambe': s => ({ act: 19, actT: s }), 'plaquage': s => ({ act: 9, actT: s }), 'voiture': s => ({ act: s < 0.8 ? 4 : undefined, actT: s, tilt: Math.min(1, s * 4) }),
};
const lit = de(2), selfie = de(3), leve = () => T.leve(selfie, t) && T.depuis(selfie, t) === 0, monte = () => T.leve(selfie, t) && T.depuis(selfie, t) > 0.25, baisse = () => !T.leve(selfie, t) && T.depuis(selfie, t) > 0.25;

describe('sortir de la foule, téléphone en main (T241)', () => {
  it('le bras part de là où il est : jamais plus vite que dans le même geste reçu bras le long du corps, ou que 17 cm par image', () => {
    const l: string[] = [];
    for (const [nom, g] of Object.entries(GESTES)) {
      const z = joue(lit, () => true, g, { temoin: true }).max, borne = Math.max(17, 1.25 * z), r = ([[lit, () => true], [selfie, leve], [selfie, monte], [selfie, baisse]] as [number, () => boolean][]).map(([i, q]) => joue(i, q, g));
      l.push(`${nom} ${r.map(x => `${x.un.toFixed(1)}/${x.max.toFixed(1)}`).join(', ')} (témoin ${z.toFixed(1)})`);
      for (const x of r) { expect.soft(x.un, nom).toBeLessThan(15); expect.soft(x.max, nom).toBeLessThan(borne); }
    }
    console.log('T241 sortie, main droite en cm, première image et au plus (lit, bras levé, monte, baisse) :\n' + l.join('\n'));
  });
  it('témoin : sans reprendre la pose de la foule, la main saute d\'un demi-mètre', () => {
    expect(joue(selfie, leve, GESTES['câlin'], { sortir: false }).un).toBeGreaterThan(40); expect(joue(lit, () => true, GESTES['coup à la tête'], { sortir: false }).un).toBeGreaterThan(20);
  });
  it('le téléphone rapetisse dans la main en trois dixièmes de seconde, une seule fois, et ne revient qu\'hors de l\'image', () => {
    for (const [i, q] of [[lit, () => true], [selfie, leve]] as [number, () => boolean][]) {
      const v: number[] = []; joue(i, q, GESTES['câlin'], {}, s => { const z = siens(i); v.push(z.taille); if (Math.abs(s - RANGE) > 0.01) expect(z.n).toBe(s < RANGE ? 1 : 0); if (z.n) expect(boitiers.place[z.k]).toBe(S); });
      expect(v[0]).toBeGreaterThan(0.95); for (let k = 1; k < v.length; k++) { expect(v[k]).toBeLessThanOrEqual(v[k - 1]); expect(v[k - 1] - v[k]).toBeLessThan(0.1); }
      // rendu à la foule sous les yeux du joueur : sans téléphone ; hors de l'image il le reprend
      cadre(i); for (let k = 0; k < 120; k++) image(); expect(siens(i).n).toBe(1);
      b.P.hide(S); vue.look(S, i); b.P.entree(S, vue.pas(i)); vue.sortir(S, i); c.out[i] = 1; for (let k = 0; k < 30; k++) { t += DT; poser(i, {}); vue.update(t, cam, 0, t); }
      b.P.hide(S); c.out[i] = 0; for (let k = 0; k < 120; k++) { image(); expect(siens(i).n).toBe(0); }
      cadre(i, false); image(); image(); cadre(i); for (let k = 0; k < 120; k++) image(); expect(siens(i).n).toBe(1);
    }
  });
  it('le jeu l\'appelle en sortant quelqu\'un de la foule, et crepes.ts dessine le boîtier dans la main de cette place', () => {
    const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
    expect(src('../src/jeu/foule.ts')).toMatch(/people\.entree\(SLOT_PED \+ p, concertView\.pas\(i\)\); concertView\.sortir\(SLOT_PED \+ p, i\);/);
    expect(src('../src/crepes.ts')).toContain('people.hand(boitiers.place[i], H, EYE)');
  });
});
