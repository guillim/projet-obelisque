// Chute en avant (T130, B72), sans navigateur. Règle (shared/chute.ts) : le côté se décide une fois, du sens du choc contre le cap ;
// rien d'autre ne change dans la simulation (cap, durées, hauteur, `tilt`, déplacement : les empreintes de comportements.test.ts ne
// bougent pas) ; un autre téléphone retrouve le côté de ce qui est relayé. Pose (test/banc-pose.ts) : les dix profils et les cinq corps du paquet, à 120 et 60 Hz (deux poses par pas de simulation
// à 120 Hz), horloge décalée de ±2 ms, chute, sol, relevé, et un second choc pendant la chute, au sol et pendant le relevé ; chaque
// mesure est comparée à la chute en arrière de la même personne dans le même passage. `T130_MESURE=1` écrit les mesures.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { knockPed, makeBody, stepKnocked, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { floorPed } from '@shared/punch';
import { RISE_RATE } from '@shared/takedown';
import { coteChute, coteVu, DOS_COS, VUE_PAS, vueChute } from '@shared/chute';

const DT = 1 / 60, MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T130_MESURE;
const corps = (h: number, x = 0, y = 0): Ped => makeBody(makeWalker(x, y, h));
/** Un pas du corps renversé, comme stepPeds : au sol tant que `down` court, puis redressement à RISE_RATE. */
const pas = (p: Ped) => { if (p.down > 0) stepKnocked(p, DT); else if (p.tilt > 0) p.tilt = Math.max(0, p.tilt - RISE_RATE * DT); };

describe('règle : le côté de la chute', () => {
  it('choc dans le dos : en avant ; de face ou de côté : en arrière ; le cap de la simulation, face au choc, ne dépend pas du côté', () => {
    const a = corps(0.4); knockPed(a, 5 * Math.cos(0.4), 5 * Math.sin(0.4));
    expect(a.av).toBe(1); expect(a.spin).toBe(Math.atan2(-5 * Math.sin(0.4), -5 * Math.cos(0.4)));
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
  it('même trajectoire, même cap, même hauteur, même tilt, même durée des deux côtés', () => {
    for (const [vx, vy, poing] of [[7, 2, 0], [2.4, -0.3, 0], [1, 0, 1]] as const) {
      const dir = Math.atan2(vy, vx), av = corps(dir + 0.3), ar = corps(dir + Math.PI - 0.3);
      for (const b of [av, ar]) if (poing) floorPed(b, vx, vy); else knockPed(b, vx, vy);
      expect(av.av).toBe(1); expect(ar.av).toBe(0);
      let n = 0;
      for (; n < 900 && (av.down > 0 || av.tilt > 0 || ar.down > 0 || ar.tilt > 0); n++) {
        pas(av); pas(ar);
        expect([av.st.x, av.st.y, av.st.h, av.z, av.tilt, av.down]).toEqual([ar.st.x, ar.st.y, ar.st.h, ar.z, ar.tilt, ar.down]);
      }
      expect(n).toBeGreaterThan(190); expect(n).toBeLessThan(900);
    }
  });
  it('le côté est gardé tant que la personne est à terre, puis décidé de nouveau', () => {
    const b = corps(0); knockPed(b, 6, 0); for (let k = 0; k < 30; k++) pas(b);
    knockPed(b, -6, 0); expect(b.av).toBe(1);
    for (let k = 0; k < 900 && (b.down > 0 || b.tilt > 0); k++) pas(b);
    expect(b.tilt).toBe(0); knockPed(b, -6 * Math.cos(b.st.h), -6 * Math.sin(b.st.h)); expect(b.av).toBe(0);
    const c = corps(0); knockPed(c, -6, 0); for (let k = 0; k < 30; k++) pas(c); knockPed(c, 6 * Math.cos(c.st.h), 6 * Math.sin(c.st.h)); expect(c.av).toBe(0);
  });
  it('autre téléphone : le côté retrouvé de la position, du cap et de tilt relayés, gardé jusqu\'à ce que la personne soit debout', () => {
    for (const [d, voulu] of [[0, 1], [0.9, 1], [Math.PI, 0], [1.4, 0]] as const) for (const v of [2.6, 9]) {
      const b = corps(0.7, 14, 8), m = vueChute(); let vu = -1, quand = -1;
      let h0 = b.st.h;
      for (let k = 0; k < 800; k++) {
        if (b.tilt <= 0) h0 = b.st.h;
        if (k === 20) knockPed(b, v * Math.cos(0.7 + d), v * Math.sin(0.7 + d)); else if (k === 80) knockPed(b, -v * Math.cos(0.7 + d), -v * Math.sin(0.7 + d));
        pas(b); vu = coteVu(m, b.st.x, b.st.y, b.st.h, b.tilt);
        if (m.fixe && quand < 0) quand = k;
        if (m.fixe) expect(vu, `choc à ${d} rad, pas ${k}`).toBe(voulu); else expect(vu).toBe(0);
        if (k > 20 && b.tilt > 0) expect(b.av).toBe(voulu);
        if (k === 20) expect(Math.cos(b.st.h - h0), 'le cap relayé est tourné face au choc').toBeCloseTo(Math.cos(Math.PI - d), 9);
      }
      expect(quand - 20, `côté lu en quelques pas (${v} m/s)`).toBeLessThan(5); expect(quand).toBeGreaterThanOrEqual(20);
      expect(b.tilt).toBe(0); expect(coteVu(m, b.st.x, b.st.y, b.st.h, 0)).toBe(0); expect(m.fixe).toBe(false);
    }
    const m = vueChute(); coteVu(m, 0, 0, 0, 0);
    expect(coteVu(m, VUE_PAS - 0.01, 0, 0, 1)).toBe(0); expect(coteVu(m, VUE_PAS + 0.01, 0, 0, 1)).toBe(1);
    const sur = vueChute(); coteVu(sur, 0, 0, 0, 0); for (let k = 0; k < 60; k++) expect(coteVu(sur, 0, 0, 0, 1.5), 'chute sur place').toBe(0);
  });
});

// ---------- pose ----------
const HAND = [9, 13], KNEE = [15, 19], FOOT = [16, 20], HEAD = 5, CAP = 66;
type Mes = { face: number; mains: number; pieds: number; bas: Record<string, number>; tete: number[]; bassin: number[]; pied: number[]; genouG: number; piedD: number; mainsSol: number; debout: number; hTete: number; cap: number; monde: number };
let b: Banc;
/** Joue un renversement (projection de cap 0,3 rad, à `d` rad du cap du corps, à l'instant 0,2 s, second choc éventuel à `re` s) et mesure la pose image par image. */
function joue(i: number, pf: number, hz: number, d: number, re: number, sansCote = false): Mes {
  const { P, J } = b, par = hz / 60; P.hide(i); P.look(i, pf, 0x808080);
  const p = corps(0.3 - d, 10 + i * 3, 5), v = 2.6, dir = 0.3, m: Mes = { face: 0, mains: 0, pieds: 0, bas: { main: 9, tete: 9, genou: 9, pied: 9 }, tete: [], bassin: [], pied: [], genouG: 0, piedD: 0, mainsSol: 0, debout: 0, hTete: 0, cap: 9, monde: 0 };
  let t = 7000 + i * 3.1, px = p.st.x, py = p.st.y, ph = p.st.h, prev: number[][] | null = null, tChute = -1, nf = 0;
  const g: number[][] = [], pd: number[][] = [], ms: number[][] = [];
  const os = (k: number, x: number, y: number, c: number, s: number) => [x + J[k * 3] * c + J[k * 3 + 2] * s, y + J[k * 3] * s - J[k * 3 + 2] * c, J[k * 3 + 1]];
  let pm: number[][] | null = null;
  for (let f = 0; f < (re > 0 ? 6.6 : 4) * hz; f++) {
    const ts = Math.floor(f / par) / 60;
    if (f % par === 0) {
      px = p.st.x; py = p.st.y; ph = p.st.h;
      if (Math.abs(ts - 0.2) < 1e-6) { floorPed(p, Math.cos(dir), Math.sin(dir)); p.st.vx *= v / 2.6; p.st.vy *= v / 2.6; p.down = 1.5; tChute = ts; }
      else if (re > 0 && Math.abs(ts - re) < 1e-6) { knockPed(p, 3 * Math.cos(dir + 1), 3 * Math.sin(dir + 1)); p.vz = 0; p.z = 0; p.down = 1.5; }
      pas(p);
    }
    const al = (f % par + 1) / par, x = px + (p.st.x - px) * al, y = py + (p.st.y - py) * al;
    t += 1 / hz + (f % 3 - 1) * 0.002;
    P.probe(i); P.pose(i, { x, y, h: f % par === par - 1 ? p.st.h : ph + Math.atan2(Math.sin(p.st.h - ph), Math.cos(p.st.h - ph)) * al, phase: 0, speed: 0, lift: p.z, tilt: p.tilt, avant: !sansCote && p.av === 1 }, t);
    const c = Math.cos(J[CAP]), s = Math.sin(J[CAP]);
    const cur = [...HAND, ...FOOT].map(q => os(q, 0, 0, c, s).map((w, a) => w - os(0, 0, 0, c, s)[a]));
    if (prev && tChute >= 0) cur.forEach((w, q) => { const dd = Math.hypot(w[0] - prev![q][0], w[1] - prev![q][1], w[2] - prev![q][2]); if (q < 2) m.mains = Math.max(m.mains, dd); else m.pieds = Math.max(m.pieds, dd); });
    prev = cur;
    if (tChute < 0) { m.hTete = J[HEAD * 3 + 1]; continue; }
    const bas = (nom: string, ks: number[]) => { for (const k of ks) m.bas[nom] = Math.min(m.bas[nom], J[k * 3 + 1]); };
    bas('main', HAND); bas('tete', [HEAD]); bas('genou', KNEE); bas('pied', [16, 17, 20, 21]);
    const couche = p.down > 0 && ts - tChute > 1.2 && (re <= 0 || ts - re > 1.2), rise = p.down > 0 ? -1 : 1 - p.tilt / (Math.PI / 2);
    if (couche) {   // au repos, allongé : orientation du buste (−1 face contre terre, +1 sur le dos), place de la tête, du bassin et des pieds dans le monde
      const up = [J[12] - J[3], J[13] - J[4], J[14] - J[5]], dr = [J[33] - J[21], J[34] - J[22], J[35] - J[23]], ny = up[2] * dr[0] - up[0] * dr[2], n = Math.hypot(up[1] * dr[2] - up[2] * dr[1], ny, up[0] * dr[1] - up[1] * dr[0]);
      m.face = ny / n; m.tete = os(HEAD, x, y, c, s); m.bassin = os(0, x, y, c, s); const a = os(16, x, y, c, s), bb = os(20, x, y, c, s); m.pied = [(a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2]; nf++;
    }
    if (re <= 0) {
      if (p.down > 0 && ts - tChute > 0.75 || rise >= 0 && rise < 0.25) ms.push(os(HAND[0], x, y, c, s), os(HAND[1], x, y, c, s).map(w => w + 50));
      if (rise >= 0.02 && rise <= 0.55) g.push(os(KNEE[0], x, y, c, s));
      if (rise >= 0.52 && rise <= 0.8) pd.push(os(FOOT[1], x, y, c, s));
    }
    if (p.down <= 0 && p.tilt <= 0) { m.debout = J[HEAD * 3 + 1]; m.cap = Math.abs(Math.atan2(Math.sin(J[CAP] - p.st.h), Math.cos(J[CAP] - p.st.h))); }
    // pieds dans le monde, de la fin du relevé (les 30 derniers centièmes) au retour au cap de la simulation : plus grand déplacement par image
    const pmc = rise > 0.7 || p.down <= 0 && p.tilt <= 0 ? FOOT.map(q => os(q, x, y, c, s)) : null;
    if (pmc && pm) pmc.forEach((w, q) => { m.monde = Math.max(m.monde, Math.hypot(w[0] - pm![q][0], w[1] - pm![q][1])); });
    pm = pmc;
  }
  const course = (pts: number[][], pas2 = 1) => { let e = 0; for (let o = 0; o < pas2; o++) { const q = pts.filter((_, k) => k % pas2 === o); for (const w of q) e = Math.max(e, Math.hypot(w[0] - q[0][0], w[1] - q[0][1])); } return e; };
  m.genouG = course(g); m.piedD = course(pd); m.mainsSol = course(ms, 2); P.hide(i);
  if (!nf && re <= 0) throw new Error('jamais allongé');
  return m;
}
const pire: Record<string, number> = {};
const note = (nom: string, v: number, sens = 1) => { if (pire[nom] === undefined || v * sens > pire[nom] * sens) pire[nom] = Math.round(v * 1000) / 1000; };

describe('pose : chute en avant, à plat ventre, relevé', () => {
  beforeAll(async () => { b = await banc(8); });
  // avec T130_MESURE=1 les mesures sont écrites sans être jugées
  const ex = (v: number, c?: string) => MESURE ? { toBeLessThan(_: number) {}, toBeGreaterThan(_: number) {} } : expect(v, c);
  const tous = (corpsVus: number[], nom: string) => {
    for (const pf of corpsVus) for (const hz of [120, 60]) {
      const av = joue(pf % 8, pf, hz, 0, 0), ar = joue(pf % 8, pf, hz, Math.PI, 0), sans = joue(pf % 8, pf, hz, 0, 0, true), c = `${nom} ${pf}, ${hz} Hz`;
      note(`${nom} ${hz} mains av`, av.mains); note(`${nom} ${hz} mains ar`, ar.mains); note(`${nom} ${hz} pieds av`, av.pieds); note(`${nom} ${hz} pieds ar`, ar.pieds); note(`${nom} ${hz} mains av/ar`, av.mains / ar.mains); note(`${nom} ${hz} pieds av/ar`, av.pieds / ar.pieds);
      note(nom + ' genou tenu', av.genouG); note(nom + ' pied tenu', av.piedD); note(nom + ' mains tenues', av.mainsSol); note(nom + ' genou ar', ar.genouG, -1); note(nom + ' pied ar', ar.piedD, -1);
      note(nom + ' tête', Math.hypot(av.tete[0] - ar.tete[0], av.tete[1] - ar.tete[1])); note(nom + ' bassin', Math.hypot(av.bassin[0] - ar.bassin[0], av.bassin[1] - ar.bassin[1])); note(nom + ' pieds', Math.hypot(av.pied[0] - ar.pied[0], av.pied[1] - ar.pied[1]));
      note(nom + ' bas main', av.bas.main, -1); note(nom + ' bas tête', av.bas.tete, -1); note(nom + ' bas genou', av.bas.genou, -1); note(nom + ' bas pied', av.bas.pied, -1); note(nom + ' face', av.face);
      // face contre terre, et l'inverse sans le côté (le test tombe si la couche ignore Pose.avant)
      ex(av.face, c).toBeLessThan(-0.9); ex(ar.face, c).toBeGreaterThan(0.9); ex(sans.face, c).toBeGreaterThan(0.9);
      // même emprise : tête, bassin et pieds là où ils sont pour le jumeau tombé en arrière (même projection)
      ex(Math.hypot(av.tete[0] - ar.tete[0], av.tete[1] - ar.tete[1]), c + ' tête').toBeLessThan(0.08);
      ex(Math.hypot(av.bassin[0] - ar.bassin[0], av.bassin[1] - ar.bassin[1]), c + ' bassin').toBeLessThan(0.06);
      ex(Math.hypot(av.pied[0] - ar.pied[0], av.pied[1] - ar.pied[1]), c + ' pieds').toBeLessThan(0.08);
      // rien sous le sol : os des mains, de la tête, des genoux et des pieds
      ex(av.bas.main, c).toBeGreaterThan(0.03); ex(av.bas.tete, c).toBeGreaterThan(0.09); ex(av.bas.genou, c).toBeGreaterThan(0.03); ex(av.bas.pied, c).toBeGreaterThan(0);
      // rien ne glisse : mains du sol au début du relevé, genou gauche puis pied droit pendant le relevé
      ex(av.mainsSol, c + ' mains').toBeLessThan(0.045); ex(av.genouG, c + ' genou').toBeLessThan(0.06); ex(av.piedD, c + ' pied').toBeLessThan(0.04);
      // (le relevé depuis le dos ramène ses pieds sous lui : la même mesure y est au moins quatre fois plus grande)
      ex(av.genouG, c + ' genou, contre le dos').toBeLessThan(ar.genouG / 4); ex(av.piedD, c + ' pied, contre le dos').toBeLessThan(ar.piedD / 4);
      // pas plus de saut par image que la chute en arrière ; debout à la fin
      ex(av.mains, c).toBeLessThan(ar.mains); ex(av.pieds, c).toBeLessThan(ar.pieds);
      ex(av.debout, c).toBeGreaterThan(av.hTete - 0.03);
      // debout, elle se retourne vers le cap de la simulation : rejoint à la fin, et ses pieds bougent moins par image qu'avec le pivot d'avant
      // (sans le côté : cap ramené en 0,18 s à la fin du relevé)
      ex(av.cap, c + ' cap').toBeLessThan(0.02); ex(av.monde, c + ' pieds dans le monde').toBeLessThan(sans.monde * 0.75);
      note(`${nom} ${hz} pieds monde av`, av.monde); note(`${nom} ${hz} pieds monde sans`, sans.monde, -1); note(`${nom} ${hz} pieds monde ar`, ar.monde);
      for (const re of [0.35, 1.0, 2.2, 2.6]) {   // second choc : en tombant, au sol, au début et au milieu du relevé
        const a2 = joue(pf % 8, pf, hz, 0, re), r2 = joue(pf % 8, pf, hz, Math.PI, re), c2 = `${c}, second choc à ${re} s`;
        note(`${nom} ${hz} second ${re} mains av/ar`, a2.mains / r2.mains); note(`${nom} ${hz} second ${re} pieds av/ar`, a2.pieds / r2.pieds); note(`${nom} ${hz} second ${re} mains av`, a2.mains); note(`${nom} ${hz} second ${re} pieds av`, a2.pieds);
        ex(a2.mains, c2).toBeLessThan(r2.mains); ex(a2.pieds, c2).toBeLessThan(r2.pieds);
        ex(a2.pieds, c2 + ' : plus de retour à la pose debout en une image').toBeLessThan(0.3);
        ex(a2.bas.main, c2).toBeGreaterThan(0.03); ex(a2.bas.tete, c2).toBeGreaterThan(0.09); ex(a2.bas.genou, c2).toBeGreaterThan(0.03);
        ex(a2.debout, c2).toBeGreaterThan(a2.hTete - 0.03); ex(a2.cap, c2 + ' cap').toBeLessThan(0.02);
      }
    }
  };
  it('sur les dix profils', () => tous([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 'profil'), 60000);
  it('sur les cinq corps du paquet', async () => {
    await chargerPaquet(b);
    for (let i = 0; i < 5; i++) { b.P.look(i, i, 0x808080); expect(b.P.gabarit(i)!.pf).toBeGreaterThanOrEqual(10); }
    tous([0, 1, 2, 3, 4], 'corps du paquet');
    if (MESURE) console.log(JSON.stringify(pire, null, 0).replace(/,"/g, '\n"'));
  }, 60000);
});
