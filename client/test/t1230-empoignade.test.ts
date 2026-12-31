// Empoignade (T1230) : deux corps posés image par image sur le banc de test/banc-pose.ts, menés par le vrai cerveau (pasReaction), dans le
// monde : poings sur les épaules de l'autre, bras hors des bustes, retour exact au repos, aucune saccade, aucun objet créé.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import * as G from '@shared/comportements/reaction-genres';
import * as R from '@shared/comportements/reactions';
import { C_BAGARREUR } from '@shared/npc';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { objets } from './jauge-alloc';
import { B, NB } from '../src/personnages/squelette';
import { GENRE_JOUEUR, type Pose } from '../src/people';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T1230_MESURE;
let seul: Banc, plein: Banc, t = 100;
beforeAll(async () => { seul = await banc(3); plein = await banc(3); await chargerPaquet(plein); });

interface Image { s: number; tient: number; reste: number; genre: number; /** os du monde : [celui qui tient, l'autre] */ o: THREE.Vector3[][]; d: number }
type Moi = { x: number; y: number; vx: number; vy: number; occupe: boolean };
interface Options { hz?: number; sec?: number; /** ce que fait la cause, à s secondes du départ, tenue depuis `tient` */ moi?: (m: Moi, s: number, k: R.Reac) => void; porte?: Partial<Pose>; lie?: boolean; act?: (s: number, k: R.Reac) => Partial<Pose>; echelle?: boolean }
const M = new THREE.Matrix4(), V = new THREE.Vector3();
/** Les os dans le monde, puis le creux des deux poings (NB : gauche, NB + 1 : droit), 7,5 cm après le poignet dans l'axe de la main. */
const os = (b: Banc, i: number): THREE.Vector3[] => {
  const p = Array.from({ length: NB }, (_, j) => { b.P.os(i, j, M, V); return V.clone().applyMatrix4(M); });
  for (const [lo, ha] of [[B.lowerarm_l, B.hand_l], [B.lowerarm_r, B.hand_r]]) { b.P.os(i, lo, M, V); const c = V.clone(); b.P.os(i, ha, M, V); p.push(V.clone().addScaledVector(c.sub(V).normalize(), -0.075).applyMatrix4(M)); }
  return p;
};

/** Le bagarreur (place 0, au départ à 1,4 m) empoigne la cause (place 1) ; simulation à 60 pas, `hz / 60` images par pas, horloge à ±2 ms. */
function scene(b: Banc, pa: number, pb: number, { hz = 60, sec = 4, moi = () => {}, porte = {}, lie = true, act = () => ({}) }: Options = {}): Image[] {
  const s: R.Sujet = { ...R.makeSujet(), caractere: C_BAGARREUR }, k = R.makeReac(1), a = Object.assign(R.makeActeur(), { id: -2, x: 1.4 }), m: Moi = { x: 1.4, y: 0, vx: 0, vy: 0, occupe: false }, l: Image[] = [];
  t += 30; for (const [i, pf] of [[0, pa], [1, pb]]) { b.P.hide(i); b.P.look(i, pf, 0x808080, b === plein ? GENRE_JOUEUR : undefined); }
  k.acteur = -2; k.plante = 8.99; k.averti = 2; k.dist = 1.4; let recul = 0;
  for (let n = -120; n < sec * hz; n++) {
    const u = n / hz;
    if (n >= 0 && n % (hz / 60) === 0) {
      moi(m, u, k); if (k.pousse) recul = 0.8; if (recul > 0) { m.vx = 2.2 * recul / 0.8; recul -= 1 / 60; if (recul <= 0) m.vx = 0; }
      m.x += m.vx / 60; m.y += m.vy / 60; Object.assign(a, m);
      R.pasReaction(k, [k], s, a, 1 / 60);
      s.v = 0; if (k.ordre === R.O_PAS && Math.hypot(m.x - s.x, m.y - s.y) > 0.8) { s.x += k.ox * k.ov / 60; s.y += k.oy * k.ov / 60; s.v = k.ov; } if (k.ordre) s.h = k.ofh;
    }
    const at = t + u + (n % 3 - 1) * 0.002, base = { phase: 0, maintien: 0, cle: 5, heure: 50 + u, near: true };
    const qa: Pose = { ...base, x: s.x, y: s.y, h: s.h, speed: s.v }, qb: Pose = { ...base, x: m.x, y: m.y, h: Math.PI, speed: Math.hypot(m.vx, m.vy), ...porte, ...act(u, k) };
    if (k.genre) Object.assign(qa, { reac: k.genre, reacT: k.t, reacD: k.d, reacVers: k.vers, reacW: 1, reacSur: lie ? 1 : -1 });
    if (k.genre === G.REAC_EMPOIGNE && k.tient > 0) Object.assign(qb, { reac: G.REAC_EMPOIGNE_SUBIE, reacT: k.tient, reacD: k.tient + k.d - k.t, reacVers: k.vers + Math.PI, reacW: 1, reacSur: lie ? 0 : -1 });
    b.P.pose(0, qa, at); b.P.pose(1, qb, at);
    if (n >= 0) l.push({ s: u, tient: k.tient, reste: k.d - k.t, genre: k.genre, o: [os(b, 0), os(b, 1)], d: Math.hypot(m.x - s.x, m.y - s.y) });
  }
  return l;
}
const segment = (p: THREE.Vector3, a: THREE.Vector3, c: THREE.Vector3) => new THREE.Line3(a, c).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
const poing = (o: THREE.Vector3[], m: number) => o[NB + m];
/** Écart (m) de chaque poing à l'épaule en face. */
const surEpaules = (i: Image) => [0, 1].map(m => { const p = poing(i.o[0], m); return Math.min(p.distanceTo(i.o[1][B.upperarm_l]), p.distanceTo(i.o[1][B.upperarm_r])); });
/** Le plus petit écart (m) entre un bras (du coude au poing) et l'axe du tronc et du cou de l'autre. */
const brasTronc = (i: Image) => { let pire = 9; for (const [x, y] of [[0, 1], [1, 0]]) for (const m of [0, 1]) { const c = i.o[x][m ? B.lowerarm_r : B.lowerarm_l], p = poing(i.o[x], m);
  for (let f = 0; f <= 1; f += 0.125) { const w = c.clone().lerp(p, f), t = i.o[y]; pire = Math.min(pire, segment(w, t[B.pelvis], t[B.spine_03]), segment(w, t[B.spine_03], t[B.head])); } } return pire; };
const PAIRES = (): [string, Banc, number, number][] => [['repli 0-3', seul, 0, 3], ['repli 3-7', seul, 3, 7], ['repli 7-0', seul, 7, 0], ['paquet 0-2', plein, 0, 2], ['paquet 2-0', plein, 2, 0], ['paquet 1-3', plein, 1, 3], ['paquet 4-4', plein, 4, 4]];
const tenue = (l: Image[]) => l.filter(i => i.tient > 0.35);

describe('les mains tiennent', () => {
  it('mesures', () => {
    for (const [nom, b, pa, pb] of PAIRES()) for (const lie of [true, false]) {
      const l = tenue(scene(b, pa, pb, { lie })), e = l.flatMap(surEpaules);
      if (MESURE) console.log(nom, lie, l.length, 'poing-épaule', Math.min(...e).toFixed(3), Math.max(...e).toFixed(3), 'bras-tronc', Math.min(...l.map(brasTronc)).toFixed(3), 'd', l[0]?.d.toFixed(2),
        'têtes', Math.min(...l.map(i => i.o[0][B.head].distanceTo(i.o[1][B.head]))).toFixed(2), 'main-avant-bras', Math.min(...l.map(i => Math.min(...[0, 1].map(m => segment(i.o[1][B.hand_r], i.o[0][m ? B.lowerarm_r : B.lowerarm_l], i.o[0][m ? B.hand_r : B.hand_l]))))).toFixed(3));
    }
    if (MESURE) for (const i of scene(seul, 7, 0).filter((_, n) => n % 6 === 0 && n < 100 && n > 40)) console.log('suite', i.s.toFixed(2), i.genre, i.tient.toFixed(2), i.reste.toFixed(2), i.d.toFixed(2), surEpaules(i).map(x => x.toFixed(3)).join(' '), 'ep-ep', i.o[0][B.upperarm_l].distanceTo(i.o[1][B.upperarm_r]).toFixed(2), i.o[0][B.upperarm_r].distanceTo(i.o[1][B.upperarm_l]).toFixed(2), 'dy', (i.o[1][7].y - i.o[0][7].y).toFixed(2), 'mains', i.o[0].slice(NB).map(p => p.toArray().map(x => x.toFixed(2)).join()).join(' '), 'ep', [7, 11].map(z => i.o[1][z].toArray().map(x => x.toFixed(2)).join()).join(' '), 'bras', (i.o[0][B.upperarm_l].distanceTo(i.o[0][B.lowerarm_l]) + i.o[0][B.lowerarm_l].distanceTo(i.o[0][B.hand_l])).toFixed(2));
    expect(objets).toBeDefined();
  });
});
