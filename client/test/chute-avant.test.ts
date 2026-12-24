// Chute en avant (T130, B72), sans navigateur. Règle (shared/chute.ts) : le côté se décide une fois, du sens du choc contre le cap ;
// le cap de la simulation le porte (dos au choc en avant, face au choc en arrière) ; durées, hauteur, `tilt` et trajectoire ne
// dépendent pas du côté ; même emprise au sol dans le monde ; un autre téléphone le retrouve de ce qui est relayé, rejoué comme
// net.ts l'échantillonne. Pose (test/banc-pose.ts) : les dix profils et les cinq corps du paquet, à 120 et 60 Hz (deux poses par pas
// de simulation à 120 Hz), horloge décalée de ±2 ms, chute, sol, relevé, projections obliques jusqu'à 57°, second choc pendant la
// chute, au sol et pendant le relevé, geste et pas repris à tilt 0,3 ; le cap est mesuré dans le monde. `T130_MESURE=1` écrit les
// pires mesures sans les juger.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { ACT_FALL, ACT_HIT_SOL, ACT_JAB, type Pose } from '../src/people';
import { knockPed, makeBody, stepKnocked, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { floorPed, pointAuSol, PUNCH_IMPACT } from '@shared/punch';
import { RISE_RATE } from '@shared/takedown';
import { coteChute, coteVu, DOS_COS, VUE_TILT, vueChute } from '@shared/chute';
import { CORPS_R, voituresSurCorps } from '@shared/contacts';
import { makeCar } from '@shared/car';
import { miroirVentre } from '../src/personnages/ventre';

const DT = 1 / 60, MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T130_MESURE;
const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const corps = (h: number, x = 0, y = 0): Ped => makeBody(makeWalker(x, y, h));
/** Un pas du corps renversé, comme stepPeds : au sol tant que `down` court, puis redressement à RISE_RATE. */
const pas = (p: Ped) => { if (p.down > 0) stepKnocked(p, DT); else if (p.tilt > 0) p.tilt = Math.max(0, p.tilt - RISE_RATE * DT); };
const pire: Record<string, number> = {};
const note = (nom: string, v: number, sens = 1) => { if (pire[nom] === undefined || v * sens > pire[nom] * sens) pire[nom] = Math.round(v * 1000) / 1000; };

describe('règle : le côté de la chute', () => {
  it('choc dans le dos : en avant, cap dans le sens de la projection ; de face ou de côté : en arrière, face au choc, comme avant', () => {
    const a = corps(0.4); knockPed(a, 5 * Math.cos(0.9), 5 * Math.sin(0.9));
    expect(a.av).toBe(1); expect(a.spin).toBeCloseTo(0.9, 12);
    for (const d of [Math.PI, Math.PI / 2, -Math.PI / 2, 2]) {
      const b = corps(0.4), vx = 5 * Math.cos(0.4 + d), vy = 5 * Math.sin(0.4 + d); knockPed(b, vx, vy);
      expect(b.av, `choc à ${d} rad du cap`).toBe(0); expect(b.spin).toBe(Math.atan2(-vy, -vx));
    }
    const c = corps(1); knockPed(c, 0, 0); expect(c.av).toBe(0); expect(c.spin).toBe(1);
  });
  it('seuil à 60° du cap, pas à ±0,2° : un seul changement, au seuil', () => {
    expect(Math.acos(DOS_COS)).toBeCloseTo(Math.PI / 3, 12);
    let prec = 1, changements = 0;
    for (let deg = 55; deg <= 65.01; deg += 0.2) {
      const b = corps(0), r = deg * Math.PI / 180; coteChute(b, 3 * Math.cos(r), 3 * Math.sin(r)); const av = b.av;
      if (av !== prec) { changements++; expect(Math.abs(deg - 60)).toBeLessThan(0.21); } prec = av;
    }
    expect(changements).toBe(1); expect(prec).toBe(0);
  });
  it('même trajectoire, même hauteur, même tilt, même durée des deux côtés ; caps opposés, têtes du même côté du monde', () => {
    for (const [vx, vy, poing] of [[7, 2, 0], [2.4, -0.3, 0], [1, 0, 1]] as const) {
      const dir = Math.atan2(vy, vx), av = corps(dir + 0.3), ar = corps(dir + Math.PI - 0.3);
      for (const b of [av, ar]) if (poing) floorPed(b, vx, vy); else knockPed(b, vx, vy);
      expect(av.av).toBe(1); expect(ar.av).toBe(0);
      let n = 0;
      for (; n < 900 && (av.down > 0 || av.tilt > 0 || ar.down > 0 || ar.tilt > 0); n++) {
        pas(av); pas(ar);
        expect([av.st.x, av.st.y, av.z, av.tilt, av.down]).toEqual([ar.st.x, ar.st.y, ar.z, ar.tilt, ar.down]);
        expect(Math.cos(av.st.h - ar.st.h)).toBeCloseTo(-1, 9); expect(Math.cos(av.st.h - dir)).toBeCloseTo(1, 9);
      }
      expect(n).toBeGreaterThan(190); expect(n).toBeLessThan(900);
    }
  });
  it('le côté est gardé tant que la personne est à terre, puis décidé de nouveau', () => {
    const b = corps(0); knockPed(b, 6, 0); for (let k = 0; k < 30; k++) pas(b);
    knockPed(b, -6, 0); expect(b.av).toBe(1); expect(b.spin).toBeCloseTo(Math.PI, 12);   // toujours à plat ventre, la tête dans le sens de la projection
    for (let k = 0; k < 900 && (b.down > 0 || b.tilt > 0); k++) pas(b);
    expect(b.tilt).toBe(0); knockPed(b, -6 * Math.cos(b.st.h), -6 * Math.sin(b.st.h)); expect(b.av).toBe(0);
    const c = corps(0); knockPed(c, -6, 0); for (let k = 0; k < 30; k++) pas(c); knockPed(c, 6 * Math.cos(c.st.h), 6 * Math.sin(c.st.h)); expect(c.av).toBe(0);
  });
  it('même emprise au sol : une voiture et un coup au sol trouvent le corps au même endroit que son jumeau tombé en arrière', () => {
    let differe = 0;
    for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12, cx = 1.9 * Math.cos(a), cy = 1.9 * Math.sin(a), res: number[][] = [];
      for (const [h, av] of [[0, 1], [Math.PI, 0], [0, 0]] as const) {
        const b = corps(h); b.tilt = Math.PI / 2; b.down = 2; b.av = av;
        const s = makeCar(cx, cy, a + Math.PI); s.vf = 1.2; const vus: number[] = [];
        for (let n = 0; n < 50; n++) { s.x += Math.cos(s.h) * s.vf * DT; s.y += Math.sin(s.h) * s.vf * DT; voituresSurCorps(b, [s], undefined, DT, (i, v) => vus.push(i, Math.round(v * 1e6))); }
        const p = pointAuSol({ x: 0, y: 0, h, av }, cx, cy);
        res.push([b.st.x, b.st.y, p.x, p.y, ...vus]);
      }
      expect(res[0].length).toBe(res[1].length);
      res[0].forEach((v, q) => expect(v, `voiture venue de ${a.toFixed(2)} rad, valeur ${q}`).toBeCloseTo(res[1][q], 9));
      if (res[2].some((v, q) => Math.abs(v - res[1][q]) > 0.01)) differe++;
    }
    expect(differe, 'sans le signe du côté, l\'emprise n\'est plus la même').toBeGreaterThan(6);
  });
});

// ---------- autre téléphone : ce que net.ts rend d'un joueur relayé ----------
type Vu = { x: number; y: number; h: number; tilt: number; av: number; dir: number; t: number };
/** Un joueur marche à `w` m/s dans son cap, est projeté à `v` m/s à `d` rad de ce cap, se relève ; ses instantanés partent tous les
 *  quatre pas (15 Hz, décalage `ph`) et sont rendus à `hz` (horloge décalée de ±2 ms) avec 100 ms de retard, interpolés comme sampleRemotes. */
function relaye(d: number, v: number, w: number, ph: number, hz: number, second = false): Vu[] {
  const p = corps(0.7, 14, 8), snaps: { at: number; x: number; y: number; h: number; tilt: number }[] = [], out: Vu[] = [], N = second ? 960 : 600;
  let av = 0;
  for (let k = 0; k < N; k++) {
    if (k === 60) { knockPed(p, v * Math.cos(0.7 + d), v * Math.sin(0.7 + d)); av = p.av; }
    else if (second && k === 110) knockPed(p, 4 * Math.cos(0.7 + d + 2), 4 * Math.sin(0.7 + d + 2));
    if (p.down > 0 || p.tilt > 0) pas(p); else { p.st.x += w * Math.cos(p.st.h) * DT; p.st.y += w * Math.sin(p.st.h) * DT; }
    if (k % 4 === ph) snaps.push({ at: (k + 1) * DT, x: p.st.x, y: p.st.y, h: p.st.h, tilt: p.tilt });
  }
  for (let f = 0; f < (N * DT - 0.3) * hz; f++) {
    const t = 0.2 + f / hz - 0.1 + (f % 3 - 1) * 0.002; let i = snaps.length - 1; while (i > 0 && snaps[i].at > t) i--;
    const a = snaps[i], c = snaps[Math.min(i + 1, snaps.length - 1)], k = c.at > a.at ? Math.max(0, Math.min(1, (t - a.at) / (c.at - a.at))) : 0;
    out.push({ x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, h: a.h + tour(c.h - a.h) * k, tilt: a.tilt + (c.tilt - a.tilt) * k, av, dir: 0.7 + d, t });
  }
  return out;
}
const CAS_RELAYES = (f: (d: number, v: number, w: number, ph: number, hz: number) => void) => {
  for (const d of [0, 0.5, -0.9, 1, Math.PI, 2.6, -1.4, 1.2]) for (const v of [2, 5, 9]) for (const w of [0, 1.5, 6]) for (const ph of [0, 1, 2, 3]) for (const hz of [60, 120]) f(d, v, w, ph, hz);
};

describe('autre téléphone : le côté retrouvé de la position, du cap et de tilt relayés', () => {
  it('bon côté dès la première image inclinée (une image de retard au plus), gardé jusqu\'à debout, second choc compris', () => {
    let cas = 0, premiere = 0, pireRetard = 0;
    CAS_RELAYES((d, v, w, ph, hz) => {
      for (const second of [false, true]) {
        const m = vueChute(), im = relaye(d, v, w, ph, hz, second); let n0 = -1, bon = -1;
        im.forEach((r, n) => {
          const vu = coteVu(m, r.x, r.y, r.h, r.tilt, r.t);
          if (r.tilt > 0) { if (n0 < 0) n0 = n; if (vu !== r.av) bon = -1; else if (bon < 0) bon = n; } else if (vu !== 0) expect(vu).toBe(0);
        });
        const c = `choc à ${d.toFixed(2)} rad, ${v} m/s, marche ${w} m/s, phase ${ph}, ${hz} Hz${second ? ', second choc' : ''}`;
        expect(n0, c).toBeGreaterThan(0); expect(bon, c + ' : jamais bon').toBeGreaterThanOrEqual(n0);
        // (avant la revue : jusqu'à tout l'intervalle entre le dernier instantané debout et le premier incliné, 0,083 s)
        const retard = (bon - n0) / hz; expect(retard, c).toBeLessThan(1.5 / hz);
        cas++; if (bon === n0) premiere++; pireRetard = Math.max(pireRetard, retard);
        expect(im[im.length - 1].tilt, c + ' : debout à la fin').toBe(0);
      }
    });
    note('relayé : cas', cas); note('relayé : bons dès la première image', premiere); note('relayé : pire retard (s)', pireRetard);
    expect(premiere / cas).toBeGreaterThan(0.98);
  });
  it('chute sur place et joueur découvert à terre : en arrière ; la mémoire part de la première position vue', () => {
    const sur = vueChute(); coteVu(sur, 3, 4, 0, 0, 0); for (let k = 0; k < 60; k++) expect(coteVu(sur, 3, 4, 0, 1.5, (k + 1) / 60), 'chute sur place').toBe(0);
    const tard = vueChute(); expect(coteVu(tard, 30, 40, 0, 1.2, 0)).toBe(0); expect(coteVu(tard, 30.1, 40, 0, 1.3, 1 / 60), 'découvert à terre : gardé').toBe(0);
    const a = vueChute(); coteVu(a, 30, 40, 0, 0, 0); expect(coteVu(a, 30.05, 40, 0, 0.2, 1 / 60), 'pas de saut depuis (0, 0)').toBe(1); expect(coteVu(a, 30, 40, 0, VUE_TILT - 0.1, 2 / 60)).toBe(0);
    expect(coteVu(a, 30.05, 40, 0, VUE_TILT, 3 / 60)).toBe(1); expect(coteVu(a, 30, 40, 0, 1.5, 4 / 60), 'gardé à partir de VUE_TILT').toBe(1);
  });
});

// ---------- pose ----------
/** Vitesse du cap dessiné (rad/s, comptée à l'image nominale) : TOUR de chute.ts, 10 rad/s, sur l'image la plus longue (horloge décalée de 2 ms). */
const CAP_MAX = (hz: number) => 10 * (1 + 0.002 * hz) * 1.01;
const HAND = [9, 13], KNEE = [15, 19], FOOT = [16, 20], HEAD = 5, CAP = 66, COTE_MAX = 0.08;
type Mes = {
  face: number; mains: number; pieds: number; bas: Record<string, number>; tete: number[]; bassin: number[]; pied: number[]; genouG: number; piedD: number; mainsSol: number;
  debout: number; hTete: number; cap: number; monde: number; capPas: number; axe: number[]; trace: { ts: number; ecart: number; mains: number[]; relief: number; tilt: number }[];
};
/** Clé d'une personne qui tombe à l'endroit, et d'une qui tombe en miroir (T171 : une sur deux, tirée de Pose.cle). */
const CLE = [0, 1].map(m => Array.from({ length: 64 }, (_, k) => k).find(k => miroirVentre(k) === !!m)!);
type Opt = { /** en miroir : genou droit et pied gauche portent le relevé */ mir?: boolean; re?: number; sansCote?: boolean; sec?: number; pose?: (ts: number, p: Ped, tChute: number) => Partial<Pose>; sim?: (ts: number, p: Ped) => boolean };
let b: Banc;
/** Joue un renversement (projection de cap 0,3 rad, à `d` rad du cap du corps, à l'instant 0,2 s, second choc éventuel à `re` s) et
 *  mesure la pose image par image. `sim` remplace le pas du corps renversé quand il renvoie true (geste ou pas repris pendant le relevé). */
function joue(i: number, pf: number, hz: number, d: number, o: Opt = {}): Mes {
  const { P, J } = b, par = hz / 60, re = o.re ?? 0; P.hide(i); P.look(i, pf, 0x808080);
  const p = corps(0.3 - d, 10 + i * 3, 5), dir = 0.3;
  const m: Mes = { face: 0, mains: 0, pieds: 0, bas: { main: 9, tete: 9, genou: 9, pied: 9 }, tete: [], bassin: [], pied: [], genouG: 0, piedD: 0, mainsSol: 0, debout: 0, hTete: 0, cap: 9, monde: 0, capPas: 0, axe: [], trace: [] };
  let t = 7000 + i * 3.1, px = p.st.x, py = p.st.y, ph = p.st.h, prev: number[][] | null = null, tChute = -1, nf = 0, pm: number[][] | null = null, capP = NaN;
  const g: number[][] = [], pd: number[][] = [], ms: number[][] = [];
  const os = (k: number, x: number, y: number, c: number, s: number) => [x + J[k * 3] * c + J[k * 3 + 2] * s, y + J[k * 3] * s - J[k * 3 + 2] * c, J[k * 3 + 1]];
  for (let f = 0; f < (o.sec ?? (re > 0 ? 6.6 : 4)) * hz; f++) {
    const ts = Math.floor(f / par) / 60;
    if (f % par === 0) {
      px = p.st.x; py = p.st.y; ph = p.st.h;
      if (Math.abs(ts - 0.2) < 1e-6) { floorPed(p, Math.cos(dir), Math.sin(dir)); p.down = 1.5; tChute = ts; }
      else if (re > 0 && Math.abs(ts - re) < 1e-6) { knockPed(p, 3 * Math.cos(dir + 1), 3 * Math.sin(dir + 1)); p.vz = 0; p.z = 0; p.down = 1.5; }
      if (!o.sim?.(ts, p)) pas(p);
    }
    const al = (f % par + 1) / par, x = px + (p.st.x - px) * al, y = py + (p.st.y - py) * al, h = ph + tour(p.st.h - ph) * al;
    t += 1 / hz + (f % 3 - 1) * 0.002;
    P.probe(i); P.pose(i, { x, y, h, phase: 0, speed: 0, lift: p.z, tilt: p.tilt, avant: !o.sansCote && p.av === 1, cle: CLE[o.mir ? 1 : 0], ...o.pose?.(ts, p, tChute) }, t);
    const c = Math.cos(J[CAP]), s = Math.sin(J[CAP]);
    const cur = [...HAND, ...FOOT].map(q => os(q, 0, 0, c, s).map((w, a) => w - os(0, 0, 0, c, s)[a]));
    if (prev && tChute >= 0) cur.forEach((w, q) => { const dd = Math.hypot(w[0] - prev![q][0], w[1] - prev![q][1], w[2] - prev![q][2]); if (q < 2) m.mains = Math.max(m.mains, dd); else m.pieds = Math.max(m.pieds, dd); });
    prev = cur;
    // cap dessiné, dans le monde : plus grand changement d'une image à la suivante (rad/s), de la chute au relevé
    if (tChute >= 0 && (p.down > 0 || p.tilt > 0.3) && !Number.isNaN(capP)) m.capPas = Math.max(m.capPas, Math.abs(tour(J[CAP] - capP)) * hz);
    capP = J[CAP];
    if (tChute < 0) { m.hTete = J[HEAD * 3 + 1]; continue; }
    m.trace.push({ ts, ecart: Math.abs(tour(J[CAP] - h)), mains: [...cur[0], ...cur[1]], relief: J[HEAD * 3 + 1] - J[1], tilt: p.tilt });
    const bas = (nom: string, ks: number[]) => { for (const k of ks) m.bas[nom] = Math.min(m.bas[nom], J[k * 3 + 1]); };
    bas('main', HAND); bas('tete', [HEAD]); bas('genou', KNEE); bas('pied', [16, 17, 20, 21]);
    const couche = p.down > 0 && ts - tChute > 1.2 && (re <= 0 || ts - re > 1.2), rise = p.down > 0 ? -1 : 1 - p.tilt / (Math.PI / 2);
    if (couche) {   // au repos, allongé : orientation du buste (−1 face contre terre, +1 sur le dos), place de la tête, du bassin et des pieds dans le monde
      const up = [J[12] - J[3], J[13] - J[4], J[14] - J[5]], dr = [J[33] - J[21], J[34] - J[22], J[35] - J[23]], ny = up[2] * dr[0] - up[0] * dr[2], n = Math.hypot(up[1] * dr[2] - up[2] * dr[1], ny, up[0] * dr[1] - up[1] * dr[0]);
      m.face = ny / n; m.tete = os(HEAD, x, y, c, s); m.bassin = os(0, x, y, c, s); const a = os(16, x, y, c, s), bb = os(20, x, y, c, s); m.pied = [(a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2]; nf++;
      // contre la capsule de la simulation (shared/contacts.ts : trois cercles de rayon CORPS_R le long du cap, tête vers +cap tombé en avant) :
      // le long de l'axe et à côté, pour la tête, le bassin et les pieds
      const ux = Math.cos(p.st.h) * (p.av ? 1 : -1), uy = Math.sin(p.st.h) * (p.av ? 1 : -1), le = (w: number[]) => [(w[0] - x) * ux + (w[1] - y) * uy, Math.abs((w[0] - x) * uy - (w[1] - y) * ux)];
      m.axe = [...le(m.tete), ...le(m.bassin), ...le(m.pied)];
    }
    if (re <= 0 && !o.sim) {
      // T171 : à terre le corps se relâche et les mains s'étalent ; elles reviennent pendant le premier cinquième du relevé, puis portent
      // (jusqu'à l'image 5 du clip, comme avant ; le genou dès la fin de la chute, le pied droit une fois posé, image 10 du clip)
      if (rise >= 0.21 && rise <= 0.26) ms.push(os(HAND[0], x, y, c, s), os(HAND[1], x, y, c, s).map(w => w + 50));
      if (rise >= 0.02 && rise <= 0.6) g.push(os(KNEE[o.mir ? 1 : 0], x, y, c, s));
      if (rise >= 0.52 && rise <= 0.8) pd.push(os(FOOT[o.mir ? 0 : 1], x, y, c, s));
    }
    if (p.down <= 0 && p.tilt <= 0) { m.debout = J[HEAD * 3 + 1]; m.cap = Math.abs(tour(J[CAP] - p.st.h)); }
    // pieds dans le monde, des 30 derniers centièmes du relevé à la fin : plus grand déplacement par image
    const pmc = rise > 0.7 || p.down <= 0 && p.tilt <= 0 ? FOOT.map(q => os(q, x, y, c, s)) : null;
    if (pmc && pm) pmc.forEach((w, q) => { m.monde = Math.max(m.monde, Math.hypot(w[0] - pm![q][0], w[1] - pm![q][1])); });
    pm = pmc;
  }
  const course = (pts: number[][], pas2 = 1) => { let e = 0; for (let q0 = 0; q0 < pas2; q0++) { const q = pts.filter((_, k) => k % pas2 === q0); for (const w of q) e = Math.max(e, Math.hypot(w[0] - q[0][0], w[1] - q[0][1])); } return e; };
  m.genouG = course(g); m.piedD = course(pd); m.mainsSol = course(ms, 2); P.hide(i);
  if (!nf && re <= 0 && !o.sim && !o.sec) throw new Error('jamais allongé');
  return m;
}

describe('pose : chute en avant, à plat ventre, relevé', () => {
  beforeAll(async () => { b = await banc(8); });
  // avec T130_MESURE=1 les mesures sont écrites sans être jugées
  const ex = (v: number, c?: string) => MESURE ? { toBeLessThan(_: number) {}, toBeGreaterThan(_: number) {} } : expect(v, c);
  const tous = (corpsVus: number[], nom: string) => {
    for (const pf of corpsVus) for (const hz of [120, 60]) {
      const av = joue(pf % 8, pf, hz, 0), ar = joue(pf % 8, pf, hz, Math.PI), sans = joue(pf % 8, pf, hz, 0, { sansCote: true }), c = `${nom} ${pf}, ${hz} Hz`;
      note(`${nom} ${hz} mains av`, av.mains); note(`${nom} ${hz} mains ar`, ar.mains); note(`${nom} ${hz} pieds av`, av.pieds); note(`${nom} ${hz} pieds ar`, ar.pieds);
      note(nom + ' genou tenu', av.genouG); note(nom + ' pied tenu', av.piedD); note(nom + ' mains tenues', av.mainsSol); note(nom + ' genou ar', ar.genouG, -1); note(nom + ' pied ar', ar.piedD, -1);
      note(nom + ' tête', Math.hypot(av.tete[0] - ar.tete[0], av.tete[1] - ar.tete[1])); note(nom + ' bassin', Math.hypot(av.bassin[0] - ar.bassin[0], av.bassin[1] - ar.bassin[1])); note(nom + ' pieds', Math.hypot(av.pied[0] - ar.pied[0], av.pied[1] - ar.pied[1]));
      note(nom + ' bas main', av.bas.main, -1); note(nom + ' bas tête', av.bas.tete, -1); note(nom + ' bas genou', av.bas.genou, -1); note(nom + ' face', av.face);
      note(`${nom} ${hz} pieds monde av`, av.monde); note(`${nom} ${hz} pieds monde ar`, ar.monde);
      // face contre terre, et l'inverse sans le côté (le test tombe si la couche ignore Pose.avant)
      ex(av.face, c).toBeLessThan(-0.9); ex(ar.face, c).toBeGreaterThan(0.9); ex(sans.face, c).toBeGreaterThan(0.9);
      // même emprise : tête, bassin et pieds là où ils sont pour le jumeau tombé en arrière (même projection)
      ex(Math.hypot(av.tete[0] - ar.tete[0], av.tete[1] - ar.tete[1]), c + ' tête').toBeLessThan(0.08);
      ex(Math.hypot(av.bassin[0] - ar.bassin[0], av.bassin[1] - ar.bassin[1]), c + ' bassin').toBeLessThan(0.06);
      ex(Math.hypot(av.pied[0] - ar.pied[0], av.pied[1] - ar.pied[1]), c + ' pieds').toBeLessThan(0.08);
      // rien sous le sol : os des mains, de la tête, des genoux et des pieds (T171 : relâchée, la main repose sur son dos et la tête sur la joue,
      // leurs os descendent à 1,3 et 8,7 cm ; la peau elle-même est mesurée par ventre.test.ts)
      ex(av.bas.main, c).toBeGreaterThan(0.01); ex(av.bas.tete, c).toBeGreaterThan(0.07); ex(av.bas.genou, c).toBeGreaterThan(0.03); ex(av.bas.pied, c).toBeGreaterThan(0);
      // en miroir (T171) : mêmes tenues, par le genou droit et le pied gauche ; visage contre terre, même emprise
      const mi = joue(pf % 8, pf, hz, 0, { mir: true });
      note(nom + ' miroir genou tenu', mi.genouG); note(nom + ' miroir pied tenu', mi.piedD); note(nom + ' miroir mains tenues', mi.mainsSol);
      ex(mi.face, c + ' miroir').toBeLessThan(-0.9); ex(mi.mainsSol, c + ' miroir, mains').toBeLessThan(0.045); ex(mi.genouG, c + ' miroir, genou').toBeLessThan(0.06); ex(mi.piedD, c + ' miroir, pied').toBeLessThan(0.04);
      ex(Math.hypot(mi.tete[0] - ar.tete[0], mi.tete[1] - ar.tete[1]), c + ' miroir, tête').toBeLessThan(0.08); ex(mi.mains, c + ' miroir').toBeLessThan(ar.mains); ex(mi.pieds, c + ' miroir').toBeLessThan(ar.pieds);
      // rien ne glisse : mains du sol au début du relevé, genou gauche puis pied droit pendant le relevé
      ex(av.mainsSol, c + ' mains').toBeLessThan(0.045); ex(av.genouG, c + ' genou').toBeLessThan(0.06); ex(av.piedD, c + ' pied').toBeLessThan(0.04);
      // (le relevé depuis le dos ramène ses pieds sous lui : la même mesure y est au moins quatre fois plus grande)
      ex(av.genouG, c + ' genou, contre le dos').toBeLessThan(ar.genouG / 4); ex(av.piedD, c + ' pied, contre le dos').toBeLessThan(ar.piedD / 4);
      // pas plus de saut par image que la chute en arrière ; debout à la fin, au cap de la simulation, sans pivot
      ex(av.mains, c).toBeLessThan(ar.mains); ex(av.pieds, c).toBeLessThan(ar.pieds);
      ex(av.debout, c).toBeGreaterThan(av.hTete - 0.03); ex(av.cap, c + ' cap').toBeLessThan(0.02); ex(av.monde, c + ' pieds dans le monde').toBeLessThan(ar.monde * 1.15);
      // projections obliques, jusqu'à 57° du cap : le corps dessiné rejoint le cap de la simulation sans saut (10 rad/s au plus), et
      // repose dans la capsule : tête, bassin et pieds le long de l'axe, à côté de moins de 8 cm
      for (const d of [0, 0.5, -0.5, 1, -1]) {
        const ob = d ? joue(pf % 8, pf, hz, d) : av, co = `${c}, projection à ${d} rad`;
        note(`${nom} oblique cap (rad/s)`, ob.capPas); note(`${nom} oblique tête axe`, ob.axe[0]); note(`${nom} oblique tête axe min`, ob.axe[0], -1); note(`${nom} oblique tête côté`, ob.axe[1]);
        note(`${nom} oblique bassin axe`, ob.axe[2]); note(`${nom} oblique bassin côté`, ob.axe[3]); note(`${nom} oblique pieds axe`, ob.axe[4], -1); note(`${nom} oblique pieds côté`, ob.axe[5]);
        ex(ob.face, co).toBeLessThan(-0.9); ex(ob.capPas, co + ' cap par image').toBeLessThan(CAP_MAX(hz)); ex(ob.cap, co + ' cap').toBeLessThan(0.02);
        ex(ob.axe[1], co + ' tête à côté').toBeLessThan(0.08); ex(ob.axe[3], co + ' bassin à côté').toBeLessThan(0.08); ex(ob.axe[5], co + ' pieds à côté').toBeLessThan(0.08);
        // le long de l'axe : dernier cercle à 0,55 m (tête) et 0,65 m (pieds) de la racine, rayon CORPS_R
        ex(ob.axe[0], co + ' tête').toBeLessThan(0.55 + CORPS_R + 0.08); ex(ob.axe[0], co + ' tête').toBeGreaterThan(0.55); ex(-ob.axe[4], co + ' pieds').toBeLessThan(0.65 + CORPS_R); ex(-ob.axe[4], co + ' pieds').toBeGreaterThan(0.5);
      }
      for (const re of [0.35, 1.0, 2.2, 2.6]) {   // second choc : en tombant, au sol, au début et au milieu du relevé
        const a2 = joue(pf % 8, pf, hz, 0, { re }), r2 = joue(pf % 8, pf, hz, Math.PI, { re }), c2 = `${c}, second choc à ${re} s`;
        note(`${nom} ${hz} second ${re} mains av/ar`, a2.mains / r2.mains); note(`${nom} ${hz} second ${re} pieds av/ar`, a2.pieds / r2.pieds); note(`${nom} ${hz} second ${re} pieds av`, a2.pieds); note(`${nom} second cap (rad/s)`, a2.capPas);
        ex(a2.mains, c2).toBeLessThan(r2.mains); ex(a2.pieds, c2).toBeLessThan(r2.pieds);
        ex(a2.pieds, c2 + ' : plus de retour à la pose debout en une image').toBeLessThan(0.3);
        ex(a2.bas.main, c2).toBeGreaterThan(0.01); ex(a2.bas.tete, c2).toBeGreaterThan(0.07); ex(a2.bas.genou, c2).toBeGreaterThan(0.03);
        ex(a2.debout, c2).toBeGreaterThan(a2.hTete - 0.03); ex(a2.cap, c2 + ' cap').toBeLessThan(0.02);
        // le second choc projette le corps à 1 rad de là : le corps dessiné tourne à 10 rad/s au plus, jamais d'un coup
        ex(a2.capPas, c2 + ' cap par image').toBeLessThan(CAP_MAX(hz)); ex(a2.face, c2).toBeLessThan(re < 2 ? -0.9 : 0.01);
      }
    }
  };
  it('choc de côté, chute sur le dos (T171, B332) : le corps dessiné rejoint le cap de la simulation à 10 rad/s au plus et repose dans la capsule', () => {
    for (const pf of [0, 3, 7]) for (const hz of [120, 60]) for (const d of [1.2, 1.6, -1.6, 2.2, -2.7]) {
      const m = joue(pf % 8, pf, hz, d), c = `profil ${pf}, ${hz} Hz, choc à ${d} rad du cap`;
      note('côté cap (rad/s)', m.capPas); note('côté tête à côté', m.axe[1]); note('côté tête à côté min', m.axe[1], -1); note('côté bassin à côté', m.axe[3]); note('côté pieds à côté', m.axe[5]); note('côté tête axe', m.axe[0], -1); note('côté pieds axe', m.axe[4]); note('côté cap fin', m.cap);
      ex(m.face, c).toBeGreaterThan(0.9); ex(m.capPas, c + ' cap par image').toBeLessThan(CAP_MAX(hz)); ex(m.cap, c + ' cap').toBeLessThan(0.02);
      ex(m.axe[1], c + ' tête à côté').toBeLessThan(COTE_MAX); ex(m.axe[3], c + ' bassin à côté').toBeLessThan(COTE_MAX); ex(m.axe[5], c + ' pieds à côté').toBeLessThan(COTE_MAX);
      ex(m.axe[0], c + ' tête').toBeGreaterThan(0.55); ex(-m.axe[4], c + ' pieds').toBeGreaterThan(0.5);
    }
    if (MESURE) console.log('B332 ' + JSON.stringify(pire));
  });
  it('second choc, corps posé ou pendant le relevé : pas de pivot à plat (1 rad/s au plus), et le corps posé finit dans sa capsule (T171)', () => {
    for (const pf of [0, 7]) for (const hz of [120, 60]) for (const d of [0, Math.PI]) for (const re of [1.0, 2.2, 2.6]) {
      const m = joue(pf % 8, pf, hz, d, { re }), c = `profil ${pf}, ${hz} Hz, chute à ${d.toFixed(2)} rad du cap, second choc à ${re} s`;
      note('second choc : cap (rad/s)', m.capPas); note('second choc : tête à côté', m.axe[1]);
      ex(m.capPas, c + ' : cap par image').toBeLessThan(CAP_MAX(hz) / 10);
      if (re < 2) { ex(m.axe[1], c + ' : tête à côté').toBeLessThan(COTE_MAX); ex(m.axe[5], c + ' : pieds à côté').toBeLessThan(COTE_MAX); }
    }
    if (MESURE) console.log('second choc ' + JSON.stringify(pire));
  }, 120000);
  it('sur les dix profils', () => tous([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 'profil'), 120000);
  it('geste et pas repris à tilt 0,3 après une chute en avant : alignés sur la simulation', () => {
    for (const pf of [0, 4, 7]) for (const hz of [120, 60]) for (const d of [0, 0.9]) {
      // un direct vers une cible à 2,85 rad du cap, cap posé d'un coup comme au début d'un geste, dès que tilt ≤ 0,3
      let t0 = -1; const jab = joue(pf, pf, hz, d, { sim: (ts, p) => { if (ts > 1 && p.down <= 0 && p.tilt <= 0.3 && t0 < 0) { t0 = ts; p.st.h += 2.85; } return false; }, pose: ts => t0 >= 0 && ts >= t0 ? { act: ACT_JAB, actT: ts - t0 } : {} });
      const auContact = jab.trace.filter(r => r.ts >= t0 + PUNCH_IMPACT - 1e-6)[0], c = `profil ${pf}, ${hz} Hz, projection à ${d} rad`;
      note('direct à tilt 0,3 : écart au contact (rad)', auContact.ecart); expect(auContact.ecart, c + ' : direct').toBeLessThan(0.1);
      // un demi-tour à la marche dès tilt ≤ 0,28 (jeu/pas.ts) : le cap rejoint sa cible à 14/s
      let t1 = -1, cible = 0; const marche = joue(pf, pf, hz, d, { sim: (ts, p) => { if (ts < 1 || p.down > 0 || p.tilt > 0.28) return false; if (t1 < 0) { t1 = ts; cible = p.st.h + 3; } p.tilt = Math.max(0, p.tilt - RISE_RATE * DT); p.st.h += (cible - p.st.h) * 14 * DT; p.st.x += 1.4 * Math.cos(p.st.h) * DT; p.st.y += 1.4 * Math.sin(p.st.h) * DT; return true; }, pose: ts => t1 >= 0 && ts >= t1 ? { speed: 1.4 } : {} });
      const pireEcart = Math.max(...marche.trace.filter(r => r.ts >= t1 + 0.25).map(r => r.ecart));
      note('pas à tilt 0,28 : écart après 0,25 s (rad)', pireEcart); expect(pireEcart, c + ' : marche').toBeLessThan(0.35);
    }
  });
  it('ACT_FALL n\'est pas joué sur une chute en avant ; frappé au sol, le buste se soulève des deux côtés', () => {
    for (const pf of [0, 4, 7]) for (const hz of [120, 60]) {
      const geste = (ts: number, _p: Ped, t0: number): Partial<Pose> => t0 >= 0 ? { act: ACT_FALL, actT: ts - t0 } : {};
      const ecart = (a: Mes, z: Mes) => Math.max(...a.trace.map((r, k) => Math.max(...r.mains.map((w, q) => Math.abs(w - z.trace[k].mains[q])))));
      const av = ecart(joue(pf, pf, hz, 0, { sec: 1.2 }), joue(pf, pf, hz, 0, { sec: 1.2, pose: geste })), ar = ecart(joue(pf, pf, hz, Math.PI, { sec: 1.2 }), joue(pf, pf, hz, Math.PI, { sec: 1.2, pose: geste }));
      note('ACT_FALL : écart des mains en avant', av); note('ACT_FALL : écart des mains en arrière', ar, -1);
      expect(av, `profil ${pf}, ${hz} Hz : en avant`).toBeLessThan(0.01); expect(ar, `profil ${pf}, ${hz} Hz : en arrière, le geste joue`).toBeGreaterThan(0.05);
      for (const d of [0, Math.PI]) {
        const coup = (ts: number): Partial<Pose> => ts >= 1.6 && ts < 2 ? { act: ACT_HIT_SOL, actT: ts - 1.6 } : {};
        const sans = joue(pf, pf, hz, d, { sec: 1.9 }), avec = joue(pf, pf, hz, d, { sec: 1.9, pose: coup });
        const leve = Math.max(...avec.trace.map((r, k) => r.ts > 1.62 ? r.relief - sans.trace[k].relief : 0)), creux = Math.min(...avec.trace.map((r, k) => r.ts > 1.62 ? r.relief - sans.trace[k].relief : 0));
        note(d ? 'coup au sol, sur le dos : tête levée' : 'coup au sol, à plat ventre : tête levée', leve, -1);
        expect(leve, `profil ${pf}, ${hz} Hz, ${d ? 'sur le dos' : 'à plat ventre'}`).toBeGreaterThan(0.03); expect(creux).toBeGreaterThan(-0.005);
      }
    }
  });
  /** Pose un joueur relayé image par image ; le côté est lu par coteVu, ou donné (`cote` : 'vrai', ou 'ancien' pour la lecture d'avant
   *  la revue, déplacement de l'image contre cap relayé). Rend l'orientation du buste au repos, l'écart au sens de la projection, le plus
   *  grand changement du cap dessiné (rad/s), la durée du mauvais côté et le plus grand déplacement d'un pied par image, bassin déduit, tant que le corps est incliné. */
  const poseRelaye = (im: Vu[], hz: number, cote: 'lu' | 'vrai' | 'ancien') => {
    const { P, J } = b, i = 2, m = vueChute(); P.hide(i); P.look(i, 0, 0x808080);
    let t = 9000, capP = NaN, saut = 0, face = 0, ecart = 9, n0 = -1, faux = 0, pied = 0, px = im[0].x, py = im[0].y, prev: number[][] | null = null, anc = 0;
    im.forEach((r, n) => {
      const dx = r.x - px, dy = r.y - py, sp = Math.hypot(dx, dy) * hz; px = r.x; py = r.y;
      if (r.tilt <= 0) anc = 0; else if (r.tilt < VUE_TILT && dx * dx + dy * dy > 1e-8) anc = dx * Math.cos(r.h) + dy * Math.sin(r.h) > 0 ? 1 : 0;
      const lu = coteVu(m, r.x, r.y, r.h, r.tilt, r.t), avant = (cote === 'lu' ? lu : cote === 'vrai' ? (r.tilt > 0 ? r.av : 0) : anc) === 1;
      if (r.tilt > 0 && n0 < 0) n0 = n; if (r.tilt > 0 && avant !== (r.av === 1)) faux++;
      t += n ? r.t - im[n - 1].t : 0; P.probe(i); P.pose(i, { x: r.x, y: r.y, h: r.h, phase: 0, speed: r.tilt > 0 ? 0 : sp, tilt: r.tilt, avant }, t);
      const c = Math.cos(J[CAP]), s = Math.sin(J[CAP]), cur = FOOT.map(q => [(J[q * 3] - J[0]) * c + (J[q * 3 + 2] - J[2]) * s, (J[q * 3] - J[0]) * s - (J[q * 3 + 2] - J[2]) * c, J[q * 3 + 1] - J[1]]);
      if (prev && r.tilt > 0) cur.forEach((w, q) => { pied = Math.max(pied, Math.hypot(w[0] - prev![q][0], w[1] - prev![q][1], w[2] - prev![q][2])); });
      prev = cur;
      if (r.tilt > 0.3 && !Number.isNaN(capP)) saut = Math.max(saut, Math.abs(tour(J[CAP] - capP)) / (r.t - im[n - 1].t)); capP = J[CAP];
      if (r.tilt >= Math.PI / 2 - 1e-6 && n - n0 > 1.2 * hz) {
        const up = [J[12] - J[3], J[13] - J[4], J[14] - J[5]], dr = [J[33] - J[21], J[34] - J[22], J[35] - J[23]], ny = up[2] * dr[0] - up[0] * dr[2];
        face = ny / Math.hypot(up[1] * dr[2] - up[2] * dr[1], ny, up[0] * dr[1] - up[1] * dr[0]); ecart = Math.abs(tour(J[CAP] - r.dir));
      }
    });
    P.hide(i); return { face, ecart, saut, faux: faux / hz, pied };
  };
  it('joueur relayé (15 Hz, interpolé), projeté de tous côtés à l\'arrêt, en marche et en course : bon côté, cap et pieds sans saut', () => {
    let cas = 0, ancienPire = 0, ancienAuDela = 0;
    for (const d of [0, 0.5, -0.9, 1, Math.PI, 2.6, -1.4, 1.2]) for (const v of [2, 5, 9]) for (const w of [0, 1.5, 6]) for (const ph of [0, 1, 2, 3]) for (const hz of [60, 120]) {
      const im = relaye(d, v, w, ph, hz), enAvant = im[im.length - 1].av === 1, lu = poseRelaye(im, hz, 'lu'), vrai = poseRelaye(im, hz, 'vrai');
      const c = `projection à ${d.toFixed(2)} rad, ${v} m/s, marche ${w} m/s, phase ${ph}, ${hz} Hz`; cas++;
      note(`relayé, pose ${hz} : pied par image, côté lu (m)`, lu.pied); note(`relayé, pose ${hz} : pied par image, vrai côté (m)`, vrai.pied); note('relayé, pose : pied, lu moins vrai (m)', lu.pied - vrai.pied);
      note(enAvant ? 'relayé, pose : cap par image, en avant (rad/s)' : 'relayé, pose : cap par image, en arrière (rad/s)', lu.saut); note('relayé, pose : mauvais côté affiché (s)', lu.faux); if (enAvant) note('relayé, pose : écart au sens de la projection (rad)', lu.ecart);
      expect(Math.abs(d) < 1.05, c).toBe(enAvant);
      if (enAvant) { expect(lu.face, c).toBeLessThan(-0.9); expect(lu.ecart, c + ' : sens').toBeLessThan(0.03); } else expect(lu.face, c).toBeGreaterThan(0.9);
      // le cap dessiné ne dépasse pas TOUR (10 rad/s) ; le côté lu n'ajoute pas de saut des pieds à celui du même flux joué avec le vrai côté
      if (enAvant) expect(lu.saut, c + ' : cap par image').toBeLessThan(10.1);
      expect(lu.pied, c + ' : pied par image').toBeLessThan(vrai.pied + 0.02); expect(lu.faux, c + ' : mauvais côté').toBeLessThan(1.5 / hz);
      // témoin : la lecture d'avant la revue (déplacement de l'image contre cap relayé) fait sauter un pied quand le joueur avançait
      if (w > 0 && !enAvant) { const ancien = poseRelaye(im, hz, 'ancien'); ancienPire = Math.max(ancienPire, ancien.pied - vrai.pied); if (ancien.pied > vrai.pied + 0.02) ancienAuDela++; }
    }
    note('relayé, pose : cas', cas); note('relayé, pose : témoin, pire saut ajouté par l\'ancienne lecture (m)', ancienPire); note('relayé, pose : témoin, cas au-delà de la borne', ancienAuDela);
    expect(ancienAuDela, 'le témoin ne saute plus : la borne ne prouve rien').toBeGreaterThan(10); expect(ancienPire).toBeGreaterThan(0.15);
  }, 120000);
  it('sur les cinq corps du paquet', async () => {
    await chargerPaquet(b);
    for (let i = 0; i < 5; i++) { b.P.look(i, i, 0x808080); expect(b.P.gabarit(i)!.pf).toBeGreaterThanOrEqual(10); }
    tous([0, 1, 2, 3, 4], 'corps du paquet');
    if (MESURE) console.log(JSON.stringify(pire, null, 0).replace(/,"/g, '\n"'));
  }, 120000);
});
