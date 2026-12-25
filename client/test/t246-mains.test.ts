// T246 (B365) : les mains posées sont le long du bord, à plat dessus, même abordé en biais ; les pieds suivent la tôle bombée d'une
// voiture jusqu'au bord de la place. Mesuré sur les os du rendu entier, corps intégrés.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { META } from '../src/humans-data';
import { hauteurTole } from './tole-voiture';
import { B, NB } from '../src/personnages/squelette';
import { APPUI, AUCUN, libreAuSol, makeGrimpe, PROFILS, stepEscalade, TOLES, tole, vueGrimpe, type Entour, type Grimpe, type Tole } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '../../shared/walker';
import { makeCar } from '../../shared/car';
import { BALUSTRADES } from '../../shared/world';
import { STAGE } from '../../shared/concert';

const DT = 1 / 60, CAP = NB * 3, REPOS = META.profiles.map(p => p.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])));
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 4, b.y, vide()) && libreAuSol(b.x + 4, b.y, vide()))!;
let b: Banc;
beforeAll(async () => { b = await banc(1); });

/** Paume au repos, lue sur le maillage et non sur les os : la direction où la main est la plus mince, du côté du corps (bras le long
 *  du corps, les paumes regardent les cuisses). */
function paumeDuMaillage(pf: number, ha: number, la: number): THREE.Vector3 {
  const { pos, bi, bw } = b.P.maillage(0), f = REPOS[pf][ha].clone().sub(REPOS[pf][la]).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(f, -f.x).normalize(), w = f.clone().cross(u), pts: THREE.Vector3[] = [];
  for (let v = 0; v < pos.length / 3; v++) for (let j = 0; j < 4; j++) if (bi[v * 4 + j] === ha && bw[v * 4 + j] > 0.5) pts.push(new THREE.Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]));
  let mince = Infinity; const n = new THREE.Vector3(), essai = new THREE.Vector3();
  for (let k = 0; k < 180; k++) {
    essai.copy(u).multiplyScalar(Math.cos(k * Math.PI / 180)).addScaledVector(w, Math.sin(k * Math.PI / 180));
    const d = pts.map(q => q.dot(essai)), m = d.reduce((x, y) => x + y, 0) / d.length, e = d.reduce((x, y) => x + (y - m) ** 2, 0) / d.length;
    if (e < mince) { mince = e; n.copy(essai); }
  }
  expect(pts.length, 'sommets de la main').toBeGreaterThan(20);
  return n.z * REPOS[pf][ha].z > 0 ? n.negate() : n;
}
/** Le corps de profil pf joue la règle ; `voir` lit les os de chaque image pendant et après le geste. */
function jouer(pf: number, x: number, y: number, dx: number, dy: number, e: Entour, pas: number, voir: (g: Grimpe, p: Ped, os: (o: number) => number[]) => void, pousse: (k: number) => boolean = () => true): void {
  const { P, J } = b, p = makeBody(makeWalker(x, y, Math.atan2(dy, dx))), g = makeGrimpe(), vue = makeGrimpe(), pt: Tole = { dz: 0, gx: 0, gy: 0 };
  P.hide(0); P.look(0, pf, 0x808080);
  for (let k = 0; k < pas; k++) {
    const m = pousse(k) ? 1 : 0;
    if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
    if (!stepEscalade(g, p, dx * m, dy * m, DEFAULT_WALKER, e, false, DT)) stepWalker(p.st, dx * m, dy * m, DEFAULT_WALKER, e.cars, DT);
    const haut = g.mv === AUCUN ? p.fly.alt : 0;
    P.pose(0, { x: p.st.x, y: p.st.y, h: p.st.h, phase: 0, speed: Math.hypot(p.st.vx, p.st.vy), sobre: true, lift: p.z + p.fly.alt - haut, floor: haut, grimpe: g.mv !== AUCUN ? vueGrimpe(vue, g, 0) : undefined, pente: haut > 0 && tole(p.st.x, p.st.y, haut, e, pt) ? pt : undefined }, 900 + k * DT);
    const [ex, ey] = P.gabarit(0)!.ech, ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]);
    voir(g, p, o => [p.st.x + (J[o * 3] * ch + J[o * 3 + 2] * sh) * ex, p.st.y + (J[o * 3] * sh - J[o * 3 + 2] * ch) * ex, J[o * 3 + 1] * ey + p.fly.alt + p.z]);
  }
  P.hide(0);
}

describe('T246 : les mains sur le bord', () => {
  it('abord en biais : les deux mains à la même distance du bord du capot, la main d’appui au milieu de la balustrade', () => {
    // capot du crossover pris par le côté, le long de v : la règle garde là jusqu'à 0,25 rad d'écart avec la perpendiculaire
    for (const pf of [0, 2, 7]) {
      const st = makeCar(60, 40, 0), e = vide({ voitures: [{ st, model: 0 }], cars: [st] }), h = Math.PI / 2 + 0.3, c = Math.cos(h), s = Math.sin(h), d: number[] = []; let ecart = 0;
      jouer(pf, 61.7 - 2.6 * c, 39.1 - 2.6 * s, c, s, e, 120, (g, _p, os) => { if (g.mv === AUCUN || g.t < 0.32 || g.t > 0.5) return; ecart = Math.abs(Math.asin(g.dx * g.ny - g.dy * g.nx)); d.push(Math.abs(os(B.hand_l)[1] - os(B.hand_r)[1])); });
      expect(d.length, `capot, profil ${pf}`).toBeGreaterThan(8); expect(ecart, 'abord en biais').toBeGreaterThan(0.15);
      expect(Math.max(...d), `capot, profil ${pf}`).toBeLessThan(0.02);
    }
    for (const pf of [0, 2, 7]) for (const biais of [-0.3, 0.3]) {
      const c = Math.cos(biais), s = Math.sin(biais); let pres = 9;
      jouer(pf, bal.x - 3.5 * c, bal.y - 3.5 * s, c, s, vide(), 90, (g, _p, os) => { if (g.mv === APPUI && g.t > 0.25 && g.t < 0.6) pres = Math.min(pres, ...[B.hand_l, B.hand_r].map(o => { const m = os(o); return Math.abs(m[2] - 1.08 - 0.045) < 0.03 ? Math.abs(m[0] - bal.x) : 9; })); });
      expect(pres, `balustrade, profil ${pf}, biais ${biais}`).toBeLessThan(0.05);
    }
  });
  it('la main posée est à plat : son axe est presque horizontal, la paume regarde le dessus, l’avant-bras prend sa part de la torsion', () => {
    const q = new THREE.Quaternion(), r = new THREE.Quaternion(), t = new THREE.Vector3();
    for (const pf of [0, 2, 7]) {
      const incl: number[] = [], paume: number[] = [], torsion: number[] = [], os = [[B.hand_l, B.lowerarm_l], [B.hand_r, B.lowerarm_r]];
      b.P.hide(0); b.P.look(0, pf, 0x808080);
      const P = os.map(([ha, la]) => paumeDuMaillage(pf, ha, la));
      jouer(pf, STAGE.x - STAGE.hw - 2, STAGE.y, 1, 0, vide(), 90, g => {
        if (!(g.mv !== AUCUN && g.t > 0.32 && g.t < 0.5)) return;
        os.forEach(([ha, la], a) => {
          q.fromArray(b.J, CAP + 1 + ha * 4); r.fromArray(b.J, CAP + 1 + la * 4);
          t.copy(REPOS[pf][ha]).sub(REPOS[pf][la]).normalize();
          const axe = t.clone();
          incl.push(Math.asin(Math.abs(t.applyQuaternion(q).y)));
          paume.push(t.copy(P[a]).applyQuaternion(q).y);
          // torsion de la main par rapport à l'avant-bras, autour de l'axe de l'avant-bras
          const d = r.invert().multiply(q); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
          torsion.push(Math.abs(2 * Math.atan2(d.x * axe.x + d.y * axe.y + d.z * axe.z, d.w)));
        });
      });
      expect(incl.length).toBeGreaterThan(8);
      expect(Math.max(...incl), `profil ${pf}`).toBeLessThan(0.45);
      // -1 : droit vers le bas ; -0,88 à -0,93 mesuré, +0,88 à +0,93 paume vers le ciel
      expect(Math.max(...paume), `profil ${pf} : paume vers le dessus`).toBeLessThan(-0.8);
      // 0,91 à 0,95 ; 2,02 à 2,05 si le poignet prenait tout
      expect(Math.max(...torsion), `profil ${pf} : poignet tordu`).toBeLessThan(1.2);
    }
  });
});

/** Tôle plate : le témoin se tient comme sur une voiture, sans la pente. */
const PLAT: Tole = { dz: 0, gx: 0, gy: 0 };

describe('T246 : les pieds sur la tôle', () => {
  it('au bord du capot et du toit, chaque pied penche de côté comme la tôle dessinée sous lui', () => {
    const q = new THREE.Quaternion(), haut3 = new THREE.Vector3();
    for (const m of [0, 1]) for (const i of [0, 1]) for (const pf of [0, 7]) for (const cote of [1, -1]) {
      const st = makeCar(60, 40, 0), e = vide({ voitures: [{ st, model: m }], cars: [st] }), [, , haut, a0, a1, av] = PROFILS[m][i], { P, J } = b;
      // face à l'avant de la voiture : la pente en travers est sur le côté du pied
      const u = (a0 + a1) / 2, v = cote * (av - 0.02), pt: Tole = { dz: 0, gx: 0, gy: 0 };
      const penche = (z: number, t0: number, sur: boolean) => { P.hide(0); P.look(0, pf, 0x808080); for (let k = 0; k < 90; k++) P.pose(0, { x: 60 + u, y: 40 + v, h: 0, phase: 0, speed: 0, sobre: true, lift: 0, floor: z, pente: sur ? tole(60 + u, 40 + v, z, e, pt) ? pt : undefined : PLAT }, t0 + k * DT); return [B.foot_l, B.foot_r].map(o => { haut3.set(0, 1, 0).applyQuaternion(q.fromArray(J, CAP + 1 + o * 4)); return Math.atan2(haut3.z, haut3.y); }); };
      // témoin : la même personne sur une tôle plate, donc dans la même tenue (T272 : au sol l'aplomb écarte et ouvre les pieds, pas sur une
      // voiture ; pied ouvert, la même cheville penche de 0,027 à 0,044 de côté au lieu de 0,0205, et le témoin au sol faussait la mesure de 0,007)
      const plat = penche(0, 3000, false), la = penche(haut, 3010, true), pente = Math.atan((hauteurTole(m, u, v + 0.05) - hauteurTole(m, u, v - 0.05)) / 0.1), nom = `modèle ${m}, ${i ? 'toit' : 'capot'}, profil ${pf}, côté ${cote}`;
      // le toit tombe vers ses bords de 0,088 et 0,094 ; le capot dessiné, à facettes, de 0,02 seulement à cet endroit
      if (i) expect(Math.abs(pente), nom).toBeGreaterThan(0.08);
      // la verticale du pied penche vers l'aval : de côté (z vers la droite), du signe de la pente en y
      for (const [j, x] of la.entries()) expect(Math.abs(x - plat[j] - pente), `${nom}, pied ${j}`).toBeLessThan(0.04);
    }
  });
  it('au saut-mouton pris en courant, l’avant-pied reste dans le prolongement du pied au lieu de pendre à l’angle de la course', () => {
    const q = new THREE.Quaternion(), r = new THREE.Quaternion(), e = vide({ props: [{ x: 60, y: 40, r: 0.12, kind: 2 }] as unknown as Entour['props'] });
    for (const pf of [0, 7]) {
      let pire = 0, n = 0;
      jouer(pf, 55, 40, 1, 0, e, 90, g => { if (!(g.mv !== AUCUN && g.t > 0.4 && g.t < 0.9)) return; n++; for (const [ft, bl] of [[B.foot_l, B.ball_l], [B.foot_r, B.ball_r]]) pire = Math.max(pire, q.fromArray(b.J, CAP + 1 + ft * 4).angleTo(r.fromArray(b.J, CAP + 1 + bl * 4))); });
      expect(n, `profil ${pf} : saut joué`).toBeGreaterThan(8);
      expect(pire, `profil ${pf}`).toBeLessThan(0.1);
    }
  });
  it('TOLES colle au maillage dessiné sur toute la place où l’on tient, et un pied plus loin', () => {
    for (const m of [0, 1]) for (const i of [0, 1]) {
      const [, , haut, a0, a1, av] = PROFILS[m][i], [d0, p, kl, kt] = TOLES[m][i]; let pire = 0;
      for (let u = a0; u <= a1 + 1e-9; u += 0.05) for (let v = 0; v <= av + 0.1; v += 0.05) {
        const w = u - (a0 + a1) / 2;
        pire = Math.max(pire, Math.abs(haut + d0 + p * w + kl * w * w + kt * v * v - hauteurTole(m, u, v)));
      }
      expect(pire, `modèle ${m}, ${i ? 'toit' : 'capot'}`).toBeLessThan(0.015);
    }
  });
  it('debout au milieu et au bord de la place, capot et toit : chaque pied à 2,5 cm au plus de la tôle', () => {
    for (const m of [0, 1]) for (const i of [0, 1]) for (const pf of [0, 7]) for (const bord of [0, 1]) {
      const st = makeCar(60, 40, 0), e = vide({ voitures: [{ st, model: m }], cars: [st] }), [, , haut, a0, a1, av] = PROFILS[m][i], { P, J } = b;
      const x = 60 + (a0 + a1) / 2, y = 40 + bord * (av - 0.02), pt: Tole = { dz: 0, gx: 0, gy: 0 }, ecarts: number[] = [];
      const pose = (z: number, t: number, sur: boolean) => { P.pose(0, { x, y, h: 0.6, phase: 0, speed: 0, sobre: true, lift: 0, floor: z, pente: sur && tole(x, y, z, e, pt) ? pt : undefined }, t); return [B.foot_l, B.foot_r, B.ball_l, B.ball_r].map(o => { const [ex, ey] = P.gabarit(0)!.ech, ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]); return [(x - 60) + (J[o * 3] * ch + J[o * 3 + 2] * sh) * ex, (y - 40) + (J[o * 3] * sh - J[o * 3 + 2] * ch) * ex, J[o * 3 + 1] * ey + z]; }); };
      P.hide(0); P.look(0, pf, 0x808080);
      let ref: number[][] = []; for (let k = 0; k < 90; k++) ref = pose(0, 2000 + k * DT, false);
      P.hide(0);
      for (let k = 0; k < 90; k++) { const f = pose(haut, 2010 + k * DT, true); if (k > 60) f.forEach((q, j) => ecarts.push(q[2] - ref[j][2] - hauteurTole(m, q[0], q[1]))); }
      const nom = `modèle ${m}, ${i ? 'toit' : 'capot'}, profil ${pf}, ${bord ? 'au bord' : 'au milieu'}`;
      expect(Math.min(...ecarts), nom).toBeGreaterThan(-0.025); expect(Math.max(...ecarts), nom).toBeLessThan(0.025);
    }
  });
});
