// T246, seconde passe : ce que la revue a trouvé. (1) Les abords : un obstacle bas devant une clôture, une rangée large, le manche relâché.
// (2) Le corps dessiné n'entre pas dans la pierre : avant-pied, mollet, poignet, sur le rendu entier (clip de course dessous), corps intégrés.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { META } from '../src/humans-data';
import { B, NB } from '../src/personnages/squelette';
import { APPUI, AUCUN, elanGrimpe, GRIMPER, libreAuSol, makeGrimpe, stepEscalade, stepPied, vueGrimpe, type Entour, type Grimpe } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { tickActor } from '../../shared/actor';
import { DEFAULT_WALKER, makeWalker, WALKER_R } from '../../shared/walker';
import { BALUSTRADES, makeProps, STATICS, STONE_BLOCKS, type Prop } from '../../shared/world';
import { STAGE } from '../../shared/concert';

const DT = 1 / 60, CAP = NB * 3, props = makeProps();
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const jeu = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
/** Court de `d` m devant (x, y) au cap h ; `manche` : sa force à chaque pas ; `voir` rend true pour arrêter. */
function court(x: number, y: number, h: number, d: number, manche: (g: Grimpe, p: Ped) => number, e: Entour, pas: number, voir: (g: Grimpe, p: Ped) => boolean | void): void {
  const c = Math.cos(h), s = Math.sin(h), p = makeBody(makeWalker(x - d * c, y - d * s, h)), g = makeGrimpe();
  for (let k = 0; k < pas; k++) {
    tickActor(p, DT);
    const m = manche(g, p), conduit = stepEscalade(g, p, m * c, m * s, DEFAULT_WALKER, e, false, DT);
    stepPied(p, conduit, m * c, m * s, DEFAULT_WALKER, e.cars, e.props as Prop[], jeu, DT);
    if (voir(g, p)) return;
  }
}
const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 5, b.y, vide()) && libreAuSol(b.x + 5, b.y, vide()))!;

describe('T246 : les abords', () => {
  it('tout obstacle fin de la carte, de tous les côtés : une clôture derrière se grimpe de près, une rangée large jamais plus vite que la course', () => {
    const e = vide({ props }), MINCES = ['balustrade', 'bin', 'rack', 'scooter', 'mobilier', 'pile'], grimpes = new Map<string, number>(), larges: number[] = [];
    let abords = 0;
    for (const o of STATICS) {
      if (!MINCES.includes(o.tag ?? '')) continue;
      const b = o.kind === 'box', hw = b ? o.hw : o.r, hh = b ? o.hh : o.r, h0 = b && o.ca !== undefined ? Math.atan2(o.sa!, o.ca) : 0;
      const petit = Math.max(hw, hh) < 0.6;
      const caps: [number, number, number][] = petit ? Array.from({ length: 24 }, (_, i) => [hw, 0, i * Math.PI / 12]) : [[hw, hh, 0], [hw, hh, Math.PI], [hh, hw, Math.PI / 2], [hh, hw, -Math.PI / 2]];
      for (const [prof, large, a] of caps) for (let l = petit ? 0 : 0.5 - large; l <= Math.max(0, large - 0.5); l += 1) for (const m of [1, 0.65]) {
        const h = h0 + a, x = o.x - Math.sin(h) * l, y = o.y + Math.cos(h) * l, d = prof + 2.5;
        if (!libreAuSol(x - d * Math.cos(h), y - d * Math.sin(h), e)) continue;
        abords++;
        let parti = false;
        court(x, y, h, d, () => m, e, 90, (g, p) => {
          if (g.mv === AUCUN) return parti;
          const nom = `${o.tag} (${o.x.toFixed(1)}, ${o.y.toFixed(1)}), cap ${h.toFixed(2)}, manche ${m}`;
          if (!parti) {
            parti = true;
            // DEPART, 0,35 m : le seul élan d'un geste à deux mains ; partir de plus loin arrêtait le corps loin de la clôture
            if (g.mv === GRIMPER) { grimpes.set(o.tag!, (grimpes.get(o.tag!) ?? 0) + 1); expect(Math.hypot(g.ex - g.x0, g.ey - g.y0) - WALKER_R, nom).toBeLessThan(0.351); }
            if (g.mv === APPUI && g.l > 2.65) larges.push(g.dur);
          }
          if (g.mv === APPUI) expect(Math.hypot(p.st.vx, p.st.vy), nom).toBeLessThan(DEFAULT_WALKER.speed + 0.01);
        });
      }
    }
    expect(abords).toBeGreaterThan(1500);
    // les deux paquets de barrières rangées contre la clôture des Tuileries, et des rangées de trottinettes ou de corbeilles
    expect(grimpes.get('pile')).toBeGreaterThan(4);
    expect(larges.length).toBeGreaterThan(4);
  });
  it('relâcher le manche : à 1,35 m du milieu de la balustrade on ne grimpe pas ; en plein geste on retombe court, sans à-coup', () => {
    let vus = 0;
    for (let f = 0; f < 10; f++) {
      court(bal.x, bal.y, 0, 4.5 + f * 0.01, (_g, p) => (p.st.x > bal.x - 1.35 ? 0 : 1), vide(), 150, g => { expect(g.mv, `départ ${f}`).toBe(AUCUN); });
      for (const [quand, bout] of [[0, 1.05], [0.3, 1.05], [0.6, 1.12]]) {
        let lache = false, v = NaN, x = 0;
        court(bal.x, bal.y, 0, 4.5 + f * 0.01, g => { if (g.mv !== AUCUN && g.t >= quand) lache = true; return lache ? 0 : 1; }, vide(), 200, (g, p) => {
          const w = Math.hypot(p.st.vx, p.st.vy); x = p.st.x - bal.x;
          if (g.mv !== AUCUN) { vus++; if (Math.abs(x) < bal.hw) expect(p.fly.alt).toBeGreaterThan(1.08); }
          // deux fois ce que la marche change en un pas : 6,2 m/s d'écart avant T246
          if (lache && !Number.isNaN(v)) expect(Math.abs(w - v), `départ ${f}, relâché à ${quand}`).toBeLessThan(2 * DEFAULT_WALKER.accel * DT);
          v = w;
        });
        // 1,47 m sans retomber plus court ; 0,89 avec la règle d'avant T246, qui freinait net
        expect(x, `départ ${f}, relâché à ${quand}`).toBeLessThan(bout); expect(x).toBeGreaterThan(bal.hw + WALKER_R);
        expect(v).toBe(0);
      }
    }
    expect(vus).toBeGreaterThan(500);
  });
});

interface Lieu { nom: string; x: number; y: number; h: number; demi: number; haut: number }
const DEMI = STATICS.flatMap(o => (o.tag === 'bloc' && o.kind === 'box' ? [o.hw] : []))[0];
const bloc = STONE_BLOCKS.flatMap(([x, y]) => [0, Math.PI, Math.PI / 2, -Math.PI / 2].map((h): Lieu => ({ nom: 'bloc', x, y, h, demi: DEMI, haut: 0.6 })))
  .find(l => [-4.4, -3.5, -2.5, -1.5].every(u => [-0.9, 0, 0.9].every(v => libreAuSol(l.x + u * Math.cos(l.h) - v * Math.sin(l.h), l.y + u * Math.sin(l.h) + v * Math.cos(l.h), vide()))))!;
const LIEUX: Lieu[] = [bloc, { nom: 'scène', x: STAGE.x - STAGE.hw + 1, y: STAGE.y, h: 0, demi: 1, haut: STAGE.z }, { nom: 'balustrade', x: bal.x, y: bal.y, h: 0, demi: bal.hw, haut: 1.08 }];

describe('T246 : le corps dessiné hors de la pierre, en courant, droit et de biais', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(1); });
  // cm de profondeur au plus (sous le dessus et derrière la face) : avant T246, puis première passe, puis ici
  const BORNES: Record<string, { pied: number; mollet: number; poignet: number }> = {
    // mollet 4,8, puis 16,4, puis 4,0 ; avant-pied 0, puis 5,8, puis 2,6
    bloc: { pied: 3.5, mollet: 5, poignet: 1 },
    // mollet 19,2, 24,9, 9,2 ; poignet 6,4, 8,8, 2,0
    'scène': { pied: 1, mollet: 11, poignet: 3 },
    // avant-pied 8,3, 10,8, 0 ; poignet 7,1, 9,3, 2,0
    balustrade: { pied: 1, mollet: 1, poignet: 3 },
  };
  for (const l of LIEUX) it(l.nom, () => {
    const { P, J } = b, vue = makeGrimpe(), R = META.profiles.map(p => p.joints), ch0 = Math.cos(l.h), sh0 = Math.sin(l.h);
    let images = 0, t = 900, bord = 0;
    for (const pf of [0, 2, 4, 5, 7, 9]) for (const biais of [0, 0.15, 0.3, 0.45, -0.15, -0.3, -0.45]) for (const d of [2.6, 2.9, 3.2]) {
      P.hide(0); P.look(0, pf, 0x808080); t += 10;
      let vu = false, passe = false, x0 = NaN, y0 = NaN;
      const pire = { pied: 0, mollet: 0, poignet: 0 };
      court(l.x, l.y, l.h + biais, d + l.demi, () => 1, vide(), 110, (g, p) => {
        for (const al of [0.5, 1]) {
          t += DT / 2;
          const perche = g.mv === AUCUN ? p.fly.alt : 0, x = Number.isNaN(x0) ? p.st.x : x0 + (p.st.x - x0) * al, y = Number.isNaN(y0) ? p.st.y : y0 + (p.st.y - y0) * al;
          P.pose(0, { x, y, h: p.st.h, phase: 0, speed: Math.hypot(p.st.vx, p.st.vy), sobre: true, lift: p.z + p.fly.alt - perche, floor: perche, grimpe: g.mv !== AUCUN ? vueGrimpe(vue, g, (1 - al) * DT) : undefined, elan: elanGrimpe(g) }, t);
          if (g.mv === AUCUN) continue;
          vu = true; images++;
          const [ex, ey] = P.gabarit(0)!.ech, ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]);
          const os = (o: number) => [x + (J[o * 3] * ch + J[o * 3 + 2] * sh) * ex, y + (J[o * 3] * sh - J[o * 3 + 2] * ch) * ex, J[o * 3 + 1] * ey + p.fly.alt + p.z];
          const fond = (q: number[], garde: number) => 100 * Math.min(l.demi - Math.abs((q[0] - l.x) * ch0 + (q[1] - l.y) * sh0), l.haut - (q[2] - garde));
          for (const [f, bl, c, m] of [[B.foot_l, B.ball_l, B.calf_l, B.hand_l], [B.foot_r, B.ball_r, B.calf_r, B.hand_r]]) {
            const F = os(f), C = os(c);
            pire.pied = Math.max(pire.pied, fond(F, R[pf][f][1]), fond(os(bl), R[pf][bl][1]));
            for (const a of [0.25, 0.5, 0.75, 1]) pire.mollet = Math.max(pire.mollet, fond([0, 1, 2].map(i => C[i] * a + F[i] * (1 - a)), 0.05));
            pire.poignet = Math.max(pire.poignet, fond(os(m), 0.02));
          }
          // le centre passe l'arête : les pieds de la règle sont déjà en haut
          if (!passe && (x - l.x) * ch0 + (y - l.y) * sh0 >= -l.demi) { passe = true; bord = Math.max(bord, l.haut - p.fly.alt); }
        }
        x0 = p.st.x; y0 = p.st.y;
        return vu && g.mv === AUCUN;
      });
      expect(vu, `${l.nom}, biais ${biais} : geste joué`).toBe(true);
      for (const q of ['pied', 'mollet', 'poignet'] as const) expect(pire[q], `${l.nom}, profil ${pf}, biais ${biais}, élan ${d} : ${q}`).toBeLessThan(BORNES[l.nom][q]);
    }
    P.hide(0);
    expect(images).toBeGreaterThan(5000);
    expect(bord, `${l.nom} : pieds sous le dessus quand le centre passe l'arête`).toBeLessThan(0.02);
  });
});
