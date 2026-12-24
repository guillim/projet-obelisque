// T246 (B364) : un geste d'escalade garde l'élan de la course. Le corps ne s'arrête plus un pas au départ ni à l'arrivée, monte selon sa
// place et non en 0,08 s, passe en près d'une demi-seconde en courant et n'arrive pas plus tard qu'avant de l'autre côté. Même règle pour
// le joueur (stepEscalade, stepPied) et les promeneurs (stepPeds). Chiffres « avant » : la règle de `main` b5ef6518 dans ces mêmes scènes.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { B, NB } from '../src/personnages/squelette';
import { APPUI, AUCUN, elanGrimpe, libreAuSol, makeGrimpe, stepEscalade, stepPied, vueGrimpe, type Entour, type Grimpe } from '../../shared/escalade';
import { makeGrimpeurs } from '../../shared/comportements/grimpe';
import { makeBody, makePeds, stepPeds, type Ped } from '../../shared/peds';
import { tickActor } from '../../shared/actor';
import { DEFAULT_WALKER, makeWalker } from '../../shared/walker';
import { BALUSTRADES, makeProps, PK, propNearest, type Prop } from '../../shared/world';

const DT = 1 / 60, props = makeProps(), CAP = NB * 3;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const jeu = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
interface Lieu { nom: string; x: number; y: number; c: number; s: number; e: Entour; haut: number; avant: number; dans(x: number, y: number): boolean }
const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 4, b.y, vide()) && libreAuSol(b.x + 4, b.y, vide()))!;
const q = { x: 0, y: 0 };
function mobilier(nom: string, genre: number, haut: number, avant: number): Lieu {
  const e = vide({ props });
  for (const p of props) {
    const c = p.l ? -Math.sin(p.h) : 1, s = p.l ? Math.cos(p.h) : 0;
    if (p.kind === genre && [-4, -3, -2, 1, 1.5, 2, 2.5, 3, 3.5, 4].every(u => libreAuSol(p.x + c * u, p.y + s * u, e)))
      return { nom, x: p.x, y: p.y, c, s, e, haut, avant, dans(x, y) { propNearest(p, x, y, q); return (x - q.x) ** 2 + (y - q.y) ** 2 < p.r * p.r; } };
  }
  throw new Error(nom);
}
// avant : secondes pour aller de 3 m devant à 3 m derrière en courant, avec la règle d'avant
const LIEUX: Lieu[] = [
  { nom: 'balustrade', x: bal.x, y: bal.y, c: 1, s: 0, e: vide(), haut: 1.08, avant: 1.18, dans: (x, y) => Math.abs(x - bal.x) < bal.hw && Math.abs(y - bal.y) < bal.hh },
  mobilier('borne', PK.BORNE, 0.9, 1.15), mobilier('potelet', PK.POST, 0.67, 1.15), mobilier('barrière Vauban', PK.VAUBAN, 1.1, 1.17),
];
interface Pas { u: number; v: number; z: number; mv: number; dur: number; x: number; y: number }
/** Court droit sur le lieu, décalé de `lat` et tourné de `biais` ; `manche` : force du manche. */
function court(l: Lieu, manche = 1, lat = 0, biais = 0, e = l.e, chaque?: (g: Grimpe, p: Ped) => void): Pas[] {
  const cb = Math.cos(biais), sb = Math.sin(biais), c = l.c * cb - l.s * sb, s = l.s * cb + l.c * sb;
  const p = makeBody(makeWalker(l.x - 4 * c - lat * l.s, l.y - 4 * s + lat * l.c, Math.atan2(s, c))), g = makeGrimpe(), out: Pas[] = [];
  for (let k = 0; k < 150; k++) {
    const x = p.st.x, y = p.st.y; tickActor(p, DT);
    const conduit = stepEscalade(g, p, manche * c, manche * s, DEFAULT_WALKER, e, false, DT);
    stepPied(p, conduit, manche * c, manche * s, DEFAULT_WALKER, e.cars, e.props as Prop[], jeu, DT);
    out.push({ u: (p.st.x - l.x) * l.c + (p.st.y - l.y) * l.s, v: Math.hypot(p.st.x - x, p.st.y - y) / DT, z: p.fly.alt, mv: g.mv, dur: g.dur, x: p.st.x, y: p.st.y });
    chaque?.(g, p);
  }
  return out;
}
/** Les pas du premier geste, un avant et deux après. */
const geste = (im: Pas[]) => { const a = im.findIndex(m => m.mv !== AUCUN); let b = a; while (im[b].mv !== AUCUN) b++; return im.slice(a - 1, b + 2); };
const acoup = (im: Pas[]) => Math.max(...im.slice(1).map((m, k) => Math.abs(m.v - im[k].v)));
const montee = (im: Pas[]) => Math.max(...im.slice(1).map((m, k) => (m.z - im[k].z) / DT));
// ce que la marche change au plus à la vitesse en un pas : la mesure d'un mouvement sans à-coup
const PAS_V = DEFAULT_WALKER.accel * DT;

describe('T246 : le joueur garde son élan', () => {
  for (const l of LIEUX) it(l.nom, () => {
    for (const manche of [1, 0.65]) {
      const im = court(l, manche), g = geste(im), nom = `${l.nom}, manche ${manche}`;
      expect(im.find(m => m.mv !== AUCUN)!.mv, nom).toBe(APPUI);
      // 6,2 m/s d'écart en un pas avant (il s'arrêtait net)
      expect(acoup(g), `${nom} : à-coup`).toBeLessThan(1.15 * PAS_V);
      // 13,6 à 15,6 m/s avant pour les obstacles de 0,9 m et plus, en courant ; 9,4 au moins manche à 0,65
      expect(montee(g), `${nom} : montée`).toBeLessThan(manche === 1 ? 10.5 : 9);
    }
    const im = court(l), t = (d: number) => im.findIndex(m => m.u > d) * DT;
    // 0,33 à 0,43 s avant ; jamais plus de 0,55 s de verrou
    expect(geste(im)[1].dur).toBeGreaterThan(0.43); expect(geste(im)[1].dur).toBeLessThan(0.56);
    expect(t(3) - t(-3), `${l.nom} : pas plus lent qu'avant`).toBeLessThanOrEqual(l.avant + 1e-9);
  });
  it('personne ne traverse : au-dessus de l’obstacle, les pieds sont toujours plus hauts que lui, de biais, de côté, à toute allure', () => {
    let franchis = 0;
    for (const l of LIEUX) for (const manche of [0.65, 0.8, 1]) for (const lat of [-0.12, 0, 0.12]) for (const biais of [-0.3, -0.15, 0, 0.15, 0.3]) {
      const im = court(l, manche, lat, biais), nom = `${l.nom} ${manche} ${lat} ${biais}`;
      const dedans = im.filter(m => l.dans(m.x, m.y));
      for (const m of dedans) expect(m.z, nom).toBeGreaterThan(l.haut);
      if (dedans.length) franchis++;
      for (const m of im) if (m.mv === AUCUN) expect(m.z, nom).toBe(0);
    }
    expect(franchis).toBeGreaterThan(120);
  });
  it('quelqu’un sur l’élan ou à l’arrivée longue : on part de près, on retombe avant lui', () => {
    const l = LIEUX[0], a = geste(court(l)), loinA = a[1].u, loinB = a[a.length - 3].u;
    const devant = { x: l.x - 1.5, y: l.y + 0.5 }, derriere = { x: l.x + 1.75, y: l.y };
    const g1 = geste(court(l, 1, 0, 0, vide({ gens: [devant] }))), g2 = geste(court(l, 1, 0, 0, vide({ gens: [derriere] })));
    expect(g1[1].u).toBeGreaterThan(loinA + 0.15);
    expect(g2[g2.length - 3].u).toBeLessThan(loinB - 0.1);
    for (const m of g2) expect(Math.hypot(m.x - derriere.x, m.y - derriere.y)).toBeGreaterThan(0.6);
  });
  it('coup reçu à chaque instant du geste : au sol, libre, 0,2 m par pas au plus', () => {
    for (const l of LIEUX) for (let n = 1; n < 28; n += 3) {
      let vus = 0, x = NaN, y = NaN, saut = 0, fin: Ped | null = null;
      court(l, 1, 0, 0, l.e, (g, p) => {
        if (g.mv !== AUCUN) vus++;
        if (vus === n && g.mv !== AUCUN) { p.stag = 0.6; vus = 99; }
        if (vus >= 99) { if (!Number.isNaN(x)) saut = Math.max(saut, Math.hypot(p.st.x - x, p.st.y - y)); x = p.st.x; y = p.st.y; }
        fin = p;
      });
      expect(saut, `${l.nom}, pas ${n}`).toBeLessThanOrEqual(0.2);
      expect(fin!.fly.alt + fin!.z).toBe(0);
    }
  });
});

describe('T246 : un promeneur en fuite, par la même règle', () => {
  it('ni arrêt, ni montée d’un coup', () => {
    let vus = 0;
    for (const l of LIEUX) for (const allure of [3.6, 6]) {
      const peds = makePeds(1), p = peds[0], G = makeGrimpeurs(1, l.e), im: Pas[] = [];
      p.st.x = l.x - 4 * l.c; p.st.y = l.y - 4 * l.s; p.st.h = Math.atan2(l.s, l.c); p.st.vx = allure * l.c; p.st.vy = allure * l.s; p.wait = 0; G.x[0] = p.st.x; G.y[0] = p.st.y;
      for (let k = 0; k < 180; k++) {
        const x = p.st.x, y = p.st.y;
        stepPeds(peds, [], DT, [{ dx: l.c, dy: l.s, speed: allure, grimpe: true }], l.e.props as Prop[], 1, [], G);
        im.push({ u: 0, v: Math.hypot(p.st.x - x, p.st.y - y) / DT, z: p.fly.alt, mv: G.g[0].mv, dur: G.g[0].dur, x: p.st.x, y: p.st.y });
      }
      if (!im.some(m => m.mv !== AUCUN)) continue;
      vus++;
      const g = geste(im).slice(0, -2);
      expect(acoup(g), `${l.nom} à ${allure} m/s : à-coup`).toBeLessThan(1.3 * PAS_V);
      expect(montee(g), `${l.nom} à ${allure} m/s : montée`).toBeLessThan(10.5);
      // il ne s'arrête plus contre l'obstacle avant de le franchir
      expect(Math.min(...g.map(m => m.v)), `${l.nom} à ${allure} m/s : vitesse`).toBeGreaterThan(0.55 * allure);
    }
    expect(vus).toBe(2 * LIEUX.length);
  });
});

describe('T246 : le corps dessiné', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(1); });
  it('le bassin ne bondit plus à la première image d’un geste, ni ne file vers la prise', () => {
    const { P, J } = b, vzs: number[] = [];
    for (const l of LIEUX.slice(0, 2)) for (const pf of [0, 2, 7]) for (const manche of [1, 0.65]) {
      P.hide(0); P.look(0, pf, 0x808080);
      let t = 500 + pf, n = 0, vz = 0, vx = 0, pb: number[] | null = null; const vue = makeGrimpe(), [ex, ey] = [0, 1].map(k => P.gabarit(0)?.ech[k] ?? 1);
      court(l, manche, 0, 0, l.e, (g, p) => {
        t += DT;
        P.pose(0, { x: p.st.x, y: p.st.y, h: p.st.h, phase: 0, speed: Math.hypot(p.st.vx, p.st.vy), sobre: true, lift: p.fly.alt, floor: 0, grimpe: g.mv !== AUCUN ? vueGrimpe(vue, g, 0) : undefined, elan: elanGrimpe(g) }, t);
        const h = J[CAP], k = B.pelvis * 3, w = [p.st.x + (J[k] * Math.cos(h) + J[k + 2] * Math.sin(h)) * ex, J[k + 1] * ey + p.fly.alt];
        if (g.mv !== AUCUN && pb) { n++; if (n <= 3) vz = Math.max(vz, Math.abs(w[1] - pb[1]) / DT); vx = Math.max(vx, Math.abs(w[0] - pb[0]) / DT); }
        pb = w;
      });
      // 8,8 m/s vers le haut à la première image avant T246 ; 3,31 au plus si la pose du dessous montait avec la racine
      expect(vz, `${l.nom}, profil ${pf}, manche ${manche}`).toBeLessThan(3.15); vzs.push(vz);
      expect(vx, `${l.nom}, profil ${pf}, manche ${manche}`).toBeLessThan(6.5);
    }
    // en moyenne des douze courses : 2,0 ; 2,8 si la pose du dessous montait avec la racine (`monte`)
    expect(vzs.reduce((x, y) => x + y, 0) / vzs.length).toBeLessThan(2.4);
  });
});
