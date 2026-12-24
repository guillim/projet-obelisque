// T245 (B521) : quelqu'un d'une foule est pris (coup, câlin, voiture) alors qu'il fait un pas, poussé ou regagnant sa place. La place de
// promeneur qu'il prend continue l'état lissé de sa place de détail (people.reprend, appelé par concertView.sortir) au lieu de repartir
// d'une pose toute faite. T245_MESURE=1 affiche les chiffres sans juger.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd, type Pusher } from '@shared/concert';
import { stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { GENRE_JOUEUR, type Pose } from '../src/people';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T245_MESURE;
const NEAR = 6, S = 1 + NEAR, DT = 1 / 60, OS = [0, 5, 9, 13, 16, 20];
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
let b: Banc, vue: ConcertView, t = 100;
beforeAll(async () => { b = await banc(S + 2); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); });
const M = new THREE.Matrix4(), R = new THREE.Vector3(), corps = (slot: number) => OS.map(o => { b.P.os(slot, o, M, R); return R.clone().applyMatrix4(M); });
const loin = (a: THREE.Vector3[], z: THREE.Vector3[]) => a.map((p, k) => 100 * p.distanceTo(z[k]));
const image = (p: Pusher[]) => { stepCrowd(c, p, DT); stepHumeur(c, p, [], DT); stepAmbient(c, DT); t += DT; vue.update(t, cam, 150, t); };
const cadre = (i: number) => { const x = c.hx[i], y = c.hy[i], a = c.h[i] + 0.5; cam.position.set(x + 5 * Math.cos(a), 2.9, -(y + 5 * Math.sin(a))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); };

/** La personne i est poussée de 0,4 m en 0,4 s par un corps, puis laissée ; elle sort de la foule `apres` images après le début. Rend, à la première image de sa
 *  nouvelle place, le déplacement (cm) du bassin et de la main la plus rapide, et celui de la dernière image de l'ancienne. */
function poussee(i: number, cote: number, apres: number, geste: (s: number) => Partial<Pose>): { bassin: number; main: number; avant: number } {
  cadre(i); for (let k = 0; k < 240; k++) image([]);
  const a = c.h[i] + cote, x0 = c.hx[i], y0 = c.hy[i]; let av: THREE.Vector3[] = [], bouge = 0;
  for (let k = 0; k < apres; k++) {
    const u = 0.4 * Math.min(1, k / 24) - 0.62, r = k < 40 ? [{ x: x0 + u * Math.cos(a), y: y0 + u * Math.sin(a), r: 0.35 }] : [];
    image(r); const q = vue.near.indexOf(i); expect(q, `${i} en personnage complet`).toBeGreaterThanOrEqual(0);
    const p = corps(1 + q); if (av.length) bouge = Math.max(...loin(av, p)); av = p;
  }
  b.P.hide(S); vue.look(S, i); b.P.entree(S, vue.pas(i)); c.out[i] = 1; vue.sortir(S, i);
  const x = specX(c, i), y = specY(c, i); t += DT; b.P.pose(S, { x, y, h: c.h[i], phase: 0, speed: 0, ...geste(DT) }, t);
  const d = loin(av, corps(S)); b.P.hide(S); c.out[i] = 0; c.ox[i] = c.oy[i] = 0;
  return { bassin: d[0], main: Math.max(d[2], d[3]), avant: bouge };
}

type Scene = (s: number) => Partial<Pose> & { v?: number };
/** Ce qu'une place peut être en train de faire quand on la reprend : chaque couche de pose y laisse un état. */
const SCENES: Record<string, Scene> = {
  'marche': () => ({ v: 1.4 }), 'arrêt net d\'un sprint': s => ({ v: s < 2 ? 6 : 0 }), 'demi-tour': s => ({ v: 1.4, h: s < 2 ? 0 : 3 }), 'maintien quitté': s => ({ maintien: s < 1.9 ? 2 : 4, maintienT: 0.3 }),
  'téléphone sorti': s => ({ tel: s > 1.9 }), 'selfie qui monte': s => ({ selfie: s > 1.8 ? 2 : undefined }), 'signe de la main': s => ({ emo: 0, emoT: s - 1.6 }), 'danse': s => ({ loop: 0, loopT: s / 2 % 1 }),
  'frappé': s => ({ act: s > 1.8 ? 3 : undefined, actT: s - 1.8 }), 'renversé': s => ({ act: s > 1.8 ? 4 : undefined, actT: s - 1.8, tilt: Math.max(0, Math.min(1, (s - 1.8) * 6)) }), 'au sol, face contre terre': s => ({ avant: true, tilt: Math.min(Math.PI / 2, s * 4) }),
  'coup de pied en pleine course': s => ({ v: s < 2 ? 6 : 0, act: s > 2 ? 19 : undefined, actT: s - 2 }), 'batte armée': s => ({ batte: true, batteT: s > 1.9 ? s - 1.9 : undefined }), 'crêpe tendue': s => ({ sert: s > 1.9 }), 'câlin': s => ({ hug: s > 1.6 }), 'ballon': s => ({ hang: Math.min(1, s), lift: 2 }), 'patins': s => ({ glisse: 1, gPhase: s % 1, gPousse: 1, v: 3 }),
};

describe('reprendre l\'état d\'une place (people.reprend)', () => {
  it('chaque couche suit : la place qui reprend montre les mêmes os que celle qui continue', () => {
    const Z = S + 1, lignes: string[] = [];
    for (const [k, [nom, f]] of Object.entries(SCENES).entries()) {
      let x = 0, xb = 0; const y = 40 + 2 * k, pose = (s: number): Pose => { const { v = 0, ...o } = f(s); return { h: 0, phase: 0, cle: 77, heure: 50 + s, maintien: 0, maintienT: 0.2, ...o, x, y, speed: v }; };
      // la place d'arrivée sort d'une chute, bras levés : rien ne doit en rester
      for (const q of [S, Z]) { b.P.hide(q); b.P.look(q, 3, 0x808080, GENRE_JOUEUR); }
      const t0 = t + 5; b.P.entree(S, 0.1); b.P.entree(Z, 0.6);
      for (let n = 0; n <= 126; n++) { const s = n / 60, q = pose(s); x += q.speed / 60 * Math.cos(q.h); q.x = x; b.P.pose(S, q, t0 + s); xb += 0.02; b.P.pose(Z, { x: xb, y: 0, h: 2, phase: 0, speed: 1.2, tilt: 1, hold: true, batte: true, hug: true }, t0 + s); }
      b.P.reprend(S, Z); const d: number[] = [];
      for (let n = 127; n < 137; n++) { const s = n / 60, q = pose(s); x += q.speed / 60 * Math.cos(q.h); q.x = x; b.P.pose(S, q, t0 + s); b.P.pose(Z, { ...q }, t0 + s); d.push(Math.max(...loin(corps(S), corps(Z)))); }
      lignes.push(`${nom} : ${d[0].toFixed(2)} cm, au plus ${Math.max(...d).toFixed(2)}`); t = t0 + 5;
      if (!MESURE) { expect.soft(Math.max(...d), nom).toBeLessThan(0.05); }
    }
    if (MESURE) console.log(lignes.join('\n'));
    for (const q of [S, Z]) b.P.hide(q);
  });
});

describe('sortir de la foule en plein pas (B521)', () => {
  it('poussé, ou regagnant sa place : ni le bassin ni une main ne saute', () => {
    const qui: number[] = []; for (let i = c.n0; i < c.n && qui.length < 11; i++) if (c.amb.kind[i] !== 1 && c.loop[i] === 3) qui.push(i);
    const g: Record<string, (s: number) => Partial<Pose>> = { 'rien': () => ({}), 'coup de poing': s => ({ act: 2, actT: s }), 'câlin': () => ({ hug: true }) }, pires: Record<string, number[]> = {};
    for (const [nom, f] of Object.entries(g)) for (const apres of [8, 16, 24, 34, 50, 70]) for (const [k, i] of qui.entries()) {
      const z = poussee(i, (k % 4) * Math.PI / 2, apres, f), p = pires[`${nom} ${apres}`] ??= [0, 0, 0];
      p[0] = Math.max(p[0], z.bassin); p[1] = Math.max(p[1], z.main); p[2] = Math.max(p[2], z.avant);
      if (!MESURE) { expect.soft(z.bassin, `${i}, ${nom}, ${apres} : bassin`).toBeLessThan(2); expect.soft(z.main, `${i}, ${nom}, ${apres} : main`).toBeLessThan(nom === 'câlin' ? 6 : 4); }
    }
    if (MESURE) console.log(Object.entries(pires).map(([n, p]) => `${n} : bassin ${p[0].toFixed(1)}, main ${p[1].toFixed(1)} cm ; image d'avant ${p[2].toFixed(1)}`).join('\n'));
  });
});
