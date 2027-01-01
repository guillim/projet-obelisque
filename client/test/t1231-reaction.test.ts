// Réactions visibles du corps (T1231), sans navigateur : chaque genre posé image par image sur le banc de test/banc-pose.ts, sur les corps
// de repli et sur ceux du paquet, comparé à un témoin sans réaction posé aux mêmes instants. `T1231_MESURE=1` écrit les mesures.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import * as G from '@shared/comportements/reaction-genres';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { objets } from './jauge-alloc';
import { B, NB } from '../src/personnages/squelette';
import { ACT_JAB } from '../src/personnages/gestes';
import { GENRE_JOUEUR, type Pose } from '../src/people';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T1231_MESURE;
const GENRES = { sursaut: [G.REAC_SURSAUT, 0.6], recul: [G.REAC_RECUL, 0.8], paumes: [G.REAC_PAUMES, 1.5], fige: [G.REAC_FIGE, 1.2], protege: [G.REAC_PROTEGE, 1.2], proteste: [G.REAC_PROTESTE, 1.4], coupOeil: [G.REAC_COUP_OEIL, 0.7],
  salutTete: [G.REAC_SALUT_TETE, 0.6], epaule: [G.REAC_EPAULE, 0.7], brasCroises: [G.REAC_BRAS_CROISES, 3], chasse: [G.REAC_CHASSE, 0.9], montre: [G.REAC_MONTRE, 1.5], empoigne: [G.REAC_EMPOIGNE, 1.2],
  heurt: [G.REAC_HEURT, 0.55], trebuche: [G.REAC_TREBUCHE, 0.95] } as const;
type Nom = keyof typeof GENRES;
// T1314 à part, après les autres : l'instant où chaque genre est joué (l'attente du corps en dépend) ne change pas pour eux
const MIENS: Nom[] = ['heurt', 'trebuche'], NOMS = (Object.keys(GENRES) as Nom[]).filter(n => !MIENS.includes(n));
/** Une image : positions (repère du corps) et rotations de chaque os. */
interface Vue { p: THREE.Vector3[]; q: THREE.Quaternion[] }
let b: Banc, t = 100, corps: [string, () => void][];

beforeAll(async () => {
  // les corps de repli gardent leur propre banc : une fois le paquet chargé, il habille tout le monde
  const seul = await banc(1), plein = await banc(1); await chargerPaquet(plein);
  const repli = (pf: number): [string, () => void] => [`repli ${pf}`, () => { b = seul; b.P.hide(0); b.P.look(0, pf, 0x808080); }];
  const paquet = (pf: number): [string, () => void] => [`paquet ${pf}`, () => { b = plein; b.P.hide(0); b.P.look(0, pf, 0x808080, GENRE_JOUEUR); }];
  corps = [repli(0), repli(3), repli(7), paquet(0), paquet(2)];
});
const lis = (): Vue => { const J = b.J, p = [], q = []; for (let k = 0; k < NB; k++) { p.push(new THREE.Vector3(J[k * 3], J[k * 3 + 1], J[k * 3 + 2])); const o = NB * 3 + 1 + k * 4; q.push(new THREE.Quaternion(J[o], J[o + 1], J[o + 2], J[o + 3])); } return { p, q }; };
const angle = (a: THREE.Quaternion, c: THREE.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(c))));
const reac = (nom: Nom, u: number, vers = 0.5, W = 1): Partial<Pose> => ({ reac: GENRES[nom][0], reacT: u, reacD: GENRES[nom][1], reacVers: vers, reacW: W });

/** Joue `sec` secondes à `hz` images par seconde : la personne avec `f(s)`, puis son témoin sans ; la réaction commence à s = 0, après 2 s d'attente. */
function joue(qui: () => void, hz: number, sec: number, v: number, f: (s: number) => Partial<Pose>, commun: (s: number) => Partial<Pose> = () => ({})): { s: number; r: Vue; w: Vue }[] {
  t += 30;
  // la même place joue deux fois les mêmes instants : l'allure et l'attente d'une personne dépendent de son rang
  const passe = (g: (s: number) => Partial<Pose>) => {
    qui(); const l: Vue[] = [];
    for (let k = -2 * hz; k < sec * hz; k++) {
      const s = k / hz;
      b.P.probe(0); b.P.pose(0, { x: v * (s + 2), y: 0, h: 0, phase: 0, speed: v, maintien: 0, cle: 5, heure: 50 + s, near: true, ...commun(s), ...(s >= 0 ? g(s) : {}) }, t + s); if (s >= 0) l.push(lis());
    }
    return l;
  };
  const w = passe(() => ({})), r = passe(f);
  return r.map((x, k) => ({ s: k / hz, r: x, w: w[k] }));
}
const ecart = (i: { r: Vue; w: Vue }) => Math.max(...i.r.p.map((p, k) => p.distanceTo(i.w.p[k])));
/** Écart du bassin et de tout ce qui est au-dessus : un pied tenu au sol garde, lui, son appui à une fraction de millimètre près (pieds.ts). */
const hautDuCorps = (i: { r: Vue; w: Vue }) => Math.max(...i.r.p.slice(0, B.thigh_l).map((p, k) => p.distanceTo(i.w.p[k])));
const tourne = (i: { r: Vue; w: Vue }, os: number) => angle(i.r.q[os], i.w.q[os]);
/** Tangage (positif vers l'arrière) et lacet (positif à gauche) d'un os, écart au témoin. */
const avant = new THREE.Vector3();
const lacet = (q: THREE.Quaternion) => { avant.set(1, 0, 0).applyQuaternion(q); return Math.atan2(-avant.z, avant.x); };
const tangage = (q: THREE.Quaternion) => { avant.set(1, 0, 0).applyQuaternion(q); return Math.asin(avant.y); };
const milieu = (im: { s: number; r: Vue; w: Vue }[], s: number) => im.find(i => i.s >= s)!;

/** Ce que chaque silhouette doit montrer, à l'instant `u` : R la pose, W le témoin, ys la hauteur des épaules du témoin. Cause à 0,5 rad à gauche. */
const SILHOUETTE: Record<Nom, [number, (R: Vue, W: Vue) => Record<string, boolean>]> = {
  sursaut: [0.36, (R, W) => ({ epaules: R.p[B.upperarm_l].y - R.p[B.spine_03].y > W.p[B.upperarm_l].y - W.p[B.spine_03].y + 0.02, coudes: main(R, 0) > main(W, 0) + 0.2 && main(R, 1) > main(W, 1) + 0.2, genoux: R.p[B.pelvis].y < W.p[B.pelvis].y - 0.04, tete: tangage(R.q[B.head]) < tangage(W.q[B.head]) - 0.08 })],
  recul: [0.45, (R, W) => ({ buste: tangage(R.q[B.spine_03]) > tangage(W.q[B.spine_03]) + 0.18, tete: R.p[B.head].x < W.p[B.head].x - 0.1, bras: main(R, 0) > main(W, 0) + 0.3 && R.p[B.hand_l].x > R.p[B.spine_03].x + 0.12 })],
  paumes: [0.8, (R, W) => ({ hautes: main(R, 0) > -0.25 && main(R, 1) > -0.25, devant: R.p[B.hand_l].x > R.p[B.spine_03].x + 0.2 && R.p[B.hand_r].x > R.p[B.spine_03].x + 0.2, buste: tangage(R.q[B.spine_03]) > tangage(W.q[B.spine_03]) + 0.08 })],
  fige: [0.6, (R, W) => ({ epaules: R.p[B.upperarm_l].y > W.p[B.upperarm_l].y + 0.02, bras: main(R, 0) < -0.4 && main(R, 1) < -0.4, buste: Math.abs(tangage(R.q[B.spine_03])) < 0.12 })],
  protege: [0.6, (R, W) => ({ avantBras: R.p[B.hand_l].y > R.p[B.head].y - 0.16 && R.p[B.hand_r].y > R.p[B.head].y - 0.16, croises: R.p[B.hand_l].z > R.p[B.hand_r].z, devant: R.p[B.hand_l].x > R.p[B.head].x + 0.1, dos: tangage(R.q[B.spine_03]) < tangage(W.q[B.spine_03]) - 0.2 })],
  proteste: [0.75, (R, W) => ({ bras: R.p[B.hand_l].x > R.p[B.spine_03].x + 0.2, unSeul: Math.abs(main(R, 1) - main(W, 1)) < 0.12, paume: paume(R, 0).y > 0.6, buste: tangage(R.q[B.spine_03]) < tangage(W.q[B.spine_03]) - 0.08 })],
  coupOeil: [0.4, (R, W) => ({ tete: lacet(R.q[B.head]) - lacet(W.q[B.head]) > 0.4, buste: lacet(R.q[B.spine_03]) - lacet(W.q[B.spine_03]) > 0.08 })],
  salutTete: [0.22, (R, W) => ({ tete: tangage(R.q[B.head]) < tangage(W.q[B.head]) - 0.25, bras: Math.abs(main(R, 0) - main(W, 0)) < 0.05 })],
  epaule: [0.4, (R, W) => ({ buste: lacet(R.q[B.spine_03]) - lacet(W.q[B.spine_03]) > 25 * Math.PI / 180 && lacet(R.q[B.spine_03]) - lacet(W.q[B.spine_03]) < 35 * Math.PI / 180, tete: Math.abs(lacet(R.q[B.head]) - lacet(W.q[B.head])) < 0.25 })],
  brasCroises: [1.5, (R, W) => ({ croises: R.p[B.hand_l].z > R.p[B.hand_r].z, poitrine: main(R, 0) > -0.35 && main(R, 0) < -0.05, appui: Math.abs(R.p[B.pelvis].z - W.p[B.pelvis].z) > 0.04 })],
  chasse: [0.3, (R, W) => ({ main: main(R, 0) > main(W, 0) + 0.25, devant: R.p[B.hand_l].x > R.p[B.spine_03].x + 0.25 })],
  montre: [0.8, R => ({ tendu: R.p[B.hand_l].distanceTo(R.p[B.upperarm_l]) > 0.96 * (R.p[B.lowerarm_l].distanceTo(R.p[B.upperarm_l]) + R.p[B.hand_l].distanceTo(R.p[B.lowerarm_l])), cause: Math.abs(Math.atan2(-(R.p[B.hand_l].z - R.p[B.upperarm_l].z), R.p[B.hand_l].x - R.p[B.upperarm_l].x) - 0.5) < 0.16 })],
  empoigne: [0.6, (R, W) => ({ mains: R.p[B.hand_l].x > R.p[B.spine_03].x + 0.35 && R.p[B.hand_r].x > R.p[B.spine_03].x + 0.35, hautes: Math.abs(main(R, 0)) < 0.2 && Math.abs(main(R, 1)) < 0.2, genoux: R.p[B.pelvis].y < W.p[B.pelvis].y - 0.07, buste: tangage(R.q[B.spine_03]) < tangage(W.q[B.spine_03]) - 0.15 })],
  // T1314 : l'épaule heurtée (à gauche) recule ; au faux pas, le buste plonge et les deux mains s'écartent du corps
  heurt: [0.3, (R, W) => ({ buste: lacet(R.q[B.spine_03]) - lacet(W.q[B.spine_03]) > 0.35, penche: tangage(R.q[B.spine_03]) < tangage(W.q[B.spine_03]) - 0.08 })],
  trebuche: [0.45, (R, W) => ({ plonge: tangage(R.q[B.spine_03]) < tangage(W.q[B.spine_03]) - 0.35, mains: R.p[B.hand_l].distanceTo(R.p[B.hand_r]) > 0.62 })],
};
/** Hauteur du poignet (0 gauche, 1 droit) au-dessus de son épaule. */
const main = (v: Vue, m: number) => v.p[m ? B.hand_r : B.hand_l].y - v.p[m ? B.upperarm_r : B.upperarm_l].y;
/** Normale de la paume : au repos vers le corps, en bas et un peu en arrière (mesurée sur les deux familles de corps). */
const paume = (v: Vue, m: number) => new THREE.Vector3(-0.3, -0.35, m ? -0.88 : 0.88).normalize().applyQuaternion(v.q[m ? B.hand_r : B.hand_l]);

describe('réactions du corps (T1231)', () => {
  it('chaque genre atteint sa silhouette, puis le corps revient exactement au témoin', () => {
    for (const noms of [NOMS, MIENS]) for (const [c, qui] of corps) for (const nom of noms) {
      const D = GENRES[nom][1], im = joue(qui, 60, D + 0.7, 0, s => s < D ? reac(nom, s) : {}), [u, f] = SILHOUETTE[nom], { r, w } = milieu(im, u);
      for (const [quoi, ok] of Object.entries(f(r, w))) expect.soft(ok, `${c} ${nom} : ${quoi}`).toBe(true);
      const fin = hautDuCorps(im[im.length - 1]), pieds = ecart(im[im.length - 1]), auBout = ecart(milieu(im, D + 0.05));
      if (MESURE) console.log(c, nom, 'max', Math.max(...im.map(ecart)).toFixed(2), 'à la fin', auBout.toFixed(3), 'après', fin.toExponential(1));
      expect.soft(auBout, `${c} ${nom} : rendu à la fin de la durée`).toBeLessThan(0.03);
      expect.soft(fin, `${c} ${nom} : retour exact`).toBeLessThan(1e-6); expect.soft(pieds, `${c} ${nom} : pieds`).toBeLessThan(1e-3);
      expect.soft(im.every(i => i.r.p.every(p => Number.isFinite(p.x + p.y + p.z)) && i.r.q.every(q => Number.isFinite(q.x + q.y + q.z + q.w))), `${c} ${nom} : nombres`).toBe(true);
    }
  });

  it('sursaut : la tête part avant les épaules, les épaules avant les bras, les bras avant les jambes', () => {
    for (const [c, qui] of corps) {
      const im = joue(qui, 240, 0.4, 0, s => reac('sursaut', s));
      const demi = (f: (i: (typeof im)[0]) => number) => { const v = im.map(f), m = Math.max(...v); return im[v.findIndex(x => x > m / 2)].s; };
      const nuque = (v: Vue) => tangage(v.q[B.head]) - tangage(v.q[B.spine_03]);
      const T = [demi(i => nuque(i.w) - nuque(i.r)), demi(i => angle(i.r.q[B.clavicle_l], i.w.q[B.clavicle_l])), demi(i => tourne(i, B.lowerarm_l)), demi(i => i.w.p[B.pelvis].y - i.r.p[B.pelvis].y)];
      if (MESURE) console.log(c, 'sursaut, mi-course (ms)', T.map(x => Math.round(x * 1000)).join(' '));
      for (const [k, v] of [0.08, 0.11, 0.16, 0.25].entries()) expect.soft(Math.abs(T[k] - v), `${c} ${k} à ${T[k]}`).toBeLessThan(0.03);
      expect(T[0]).toBeLessThan(T[1]); expect(T[1]).toBeLessThan(T[2]); expect(T[2]).toBeLessThan(T[3]);
    }
  });

  it('un coup, une chute ou une étreinte reprennent le corps avant 0,2 s', () => {
    const prises: [string, (s: number) => Partial<Pose>][] = [['poing', s => ({ act: ACT_JAB, actT: s })], ['chute', s => ({ tilt: Math.min(1.5, s * 4 + 0.01) })], ['étreinte', () => ({ hug: true })]];
    for (const [c, qui] of [corps[1], corps[3]]) for (const nom of NOMS) for (const [p, f] of prises) {
      const u = 0.3, im = joue(qui, 120, u + 0.45, 0, s => reac(nom, s), s => s >= u ? f(s - u) : {}), a = ecart(milieu(im, u - 0.02)), e = tourneMax(milieu(im, u + 0.18));
      if (MESURE && p === 'poing') console.log(c, nom, 'avant', a.toFixed(2), 'au contact (rad)', e.toFixed(4));
      expect.soft(a, `${c} ${nom} : la réaction était là`).toBeGreaterThan(0.02);
      expect.soft(e, `${c} ${nom} ${p} : rien ne reste au contact`).toBeLessThan(4e-3);
    }
  });

  it('aucun saut : montée, retombée, coupure, enchaînement de genres, à 60 et 120 Hz', () => {
    let pire = 0;
    for (const noms of [NOMS, MIENS]) for (const [c, qui] of [corps[0], corps[3]]) for (const hz of [60, 120]) for (const [k, nom] of noms.entries()) for (const v of [0, 1.4]) {
      const autre = noms[noms.length - 1 - k], im = joue(qui, hz, 1.6, v, s => s < 0.35 ? reac(nom, s) : s < 0.75 ? reac(autre, s - 0.35, -0.8) : {});
      for (let j = 1; j < im.length; j++) for (const os of [B.hand_l, B.hand_r, B.foot_l, B.foot_r, B.head]) {
        const d = (x: 'r' | 'w') => im[j][x].p[os].clone().sub(im[j][x].p[0]).distanceTo(im[j - 1][x].p[os].clone().sub(im[j - 1][x].p[0])), vit = (d('r') - d('w')) * hz;
        pire = Math.max(pire, vit); expect.soft(vit, `${c} ${nom} puis ${autre}, ${hz} Hz, ${v} m/s, os ${os}, t ${im[j].s.toFixed(3)}`).toBeLessThan(os === B.head ? 4 : os === B.hand_l || os === B.hand_r ? 10 : 2.5);
      }
    }
    if (MESURE) console.log('vitesse ajoutée la plus grande (m/s)', pire.toFixed(2));
  });

  it('en marche et en course : les bras et la tête jouent, les pieds gardent leur foulée', () => {
    for (const [c, qui] of [corps[1], corps[3]]) for (const v of [1.4, 5]) for (const nom of ['coupOeil', 'protege', 'epaule', 'paumes', 'montre', 'heurt', 'trebuche'] as Nom[]) {
      const [u, f] = SILHOUETTE[nom], im = joue(qui, 60, u + 0.05, v, s => reac(nom, s)), { r, w } = milieu(im, u), pieds = Math.max(...im.map(i => Math.max(i.r.p[B.foot_l].distanceTo(i.w.p[B.foot_l]), i.r.p[B.foot_r].distanceTo(i.w.p[B.foot_r]))));
      if (MESURE) console.log(c, nom, v, 'm/s, pieds', pieds.toFixed(3));
      for (const [quoi, ok] of Object.entries(f(r, w))) expect.soft(ok, `${c} ${nom} à ${v} m/s : ${quoi}`).toBe(true);
      expect.soft(pieds, `${c} ${nom} à ${v} m/s : pieds`).toBeLessThan(0.05);
    }
  });

  it('ni coude ni poignet dans le buste, poignet jamais cassé', () => {
    const pire: Record<string, [number, number]> = {};
    for (const [c, qui] of corps) for (const nom of NOMS) for (const vers of [0.5, -0.5, 2.8]) {
      const im = joue(qui, 60, GENRES[nom][1], 0, s => reac(nom, s, vers));
      let creux = 9, casse = 0;
      for (const i of im) for (const m of [0, 1]) {
        // buste : ellipse autour de la colonne, 0,10 m de demi-profondeur, demi-largeur des épaules moins 5 cm
        const q = i.r.q[B.spine_03].clone().invert(), S = i.r.p[B.spine_03], large = i.r.p[B.upperarm_l].distanceTo(i.r.p[B.upperarm_r]) / 2 - 0.05;
        for (const os of [m ? B.hand_r : B.hand_l, m ? B.lowerarm_r : B.lowerarm_l]) { const p = i.r.p[os].clone().sub(S).applyQuaternion(q); if (p.y > -0.2 && p.y < 0.2) creux = Math.min(creux, Math.hypot(p.x / 0.1, p.z / large)); }
        casse = Math.max(casse, angle(i.r.q[m ? B.hand_r : B.hand_l], i.r.q[m ? B.lowerarm_r : B.lowerarm_l]));
      }
      const x = pire[nom] ??= [9, 0]; x[0] = Math.min(x[0], creux); x[1] = Math.max(x[1], casse);
      expect.soft(creux, `${c} ${nom} ${vers} : dans le buste`).toBeGreaterThan(1); expect.soft(casse, `${c} ${nom} ${vers} : poignet (rad)`).toBeLessThan(1.4);
    }
    if (MESURE) console.log('buste (1 = surface), poignet (rad)', JSON.stringify(pire, (_, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  });

  it('main droite prise : le bras gauche joue ; poids nul : rien ; valeurs folles : bornées', () => {
    const qui = corps[3][1], tient = milieu(joue(qui, 60, 0.9, 0, s => reac('montre', s, -0.5), () => ({ hold: true })), 0.8);
    expect(tourne(tient, B.lowerarm_l)).toBeGreaterThan(0.6); expect(tient.r.p[B.hand_r].distanceTo(tient.r.p[B.upperarm_r])).toBeCloseTo(tient.w.p[B.hand_r].distanceTo(tient.w.p[B.upperarm_r]), 2);
    expect(Math.max(...joue(qui, 60, 0.6, 0, s => reac('sursaut', s, 0.5, 0)).map(ecart))).toBeLessThan(1e-6);
    const un = milieu(joue(qui, 60, 0.7, 0, s => reac('paumes', s)), 0.6); t -= 30;
    const fou = milieu(joue(qui, 60, 0.7, 0, s => reac('paumes', s, 0.5 + 40 * Math.PI, 50)), 0.6);
    expect(Math.max(...un.r.p.map((p, k) => p.distanceTo(fou.r.p[k])))).toBeLessThan(1e-5);
    expect(Math.max(...joue(qui, 60, 0.6, 0, s => ({ ...reac('paumes', s), reacD: 0 })).map(ecart))).toBeLessThan(1e-6);
  });

  it('aucun objet créé par image, avec ou sans réaction', () => {
    const base: Pose = { x: 0, y: 0, h: 0, phase: 0, speed: 0, maintien: 0 }, R: Pose = { ...base, x: 3, reacD: 1.2, reacVers: 0.5, reacW: 1 }; let k = 0;
    corps[3][1](); b.P.probe(-1);
    const sans = objets(() => { t += 1 / 60; b.P.pose(0, base, t); }, 60, 900).par.get('run') ?? 0;
    const avec = objets(() => { t += 1 / 60; k++; R.reac = 1 + Math.floor(k / 72) % 13; R.reacT = (k % 72) / 60; b.P.pose(0, R, t); }, 60, 3000).par.get('run') ?? 0;
    if (MESURE) console.log('objets par image, couches : sans', sans, 'avec', avec);
    expect(avec - sans).toBeLessThan(0.5);
  });
});
const tourneMax = (i: { r: Vue; w: Vue }) => Math.max(...i.r.q.map((q, k) => angle(q, i.w.q[k])));
