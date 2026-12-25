// Les engins du parc (shared/montures.ts, règle dans shared/trottinette.ts) : places libres dans le vrai paquet du jardin, présents
// seulement s'il est ouvert, conduite de chaque genre, caisse contre un mur, descente à côté, et la pose de qui conduit.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { banc, joueur, type Banc } from './banc-pose';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { nomPaquet, ZONES, type ZoneSim } from '@shared/zones';
import { fermerZone, ouvrirZone, STATICS, type StaticShape } from '@shared/world';
import { solidesFoire } from '@shared/foire';
import { GENRES, genreDe, G_CROSS, G_QUAD, G_ROSALIE, PARC } from '@shared/montures';
import { chezElle, descendre, lacher, M_RIEN, M_ROULE, makeMonture, makeParc, monter, pasTrott, prendre, rendre, trottProche, veillerZone, type Autour } from '@shared/trottinette';
import { makeWalker, WALKER_R } from '@shared/walker';
import { B } from '../src/personnages/squelette';
import { SELLES } from '../src/personnages/selle';

const DT = 1 / 60, seul: Autour = { cars: [], props: [], gens: [], n: 0 }, O = { x: 30, y: -30 };
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
let zone: ZoneSim;
beforeAll(async () => { const cat = ZONES.find(z => z.nom === 'tuileries')!; zone = lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat).sim; });
const parc = makeParc(), murs: StaticShape[] = [];
afterEach(() => { for (const s of murs.splice(0)) STATICS.splice(STATICS.indexOf(s), 1); fermerZone('tuileries', -1); for (const t of parc) { rendre(t, chezElle(t)); t.absente = false; veillerZone(t); } });

describe('au parc', () => {
  it('chaque engin a sa place : aucun arbre, banc ni manège à moins d’un mètre, et l’on tient entre deux', () => {
    const S = [...zone.solides, ...solidesFoire()];
    for (const [g, x, y] of PARC) for (const s of S) {
      const d = s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) - s.r : s.ca !== undefined ? Math.hypot(x - s.x, y - s.y) - Math.hypot(s.hw, s.hh) : Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hw), Math.max(0, Math.abs(y - s.y) - s.hh));
      expect(d, `${GENRES[g].nom} ${x} ${s.tag}`).toBeGreaterThan(GENRES[g].r + 0.6);
    }
    for (let i = 1; i < PARC.length; i++) { const [g, x, y] = PARC[i - 1], [h, u, v] = PARC[i]; expect(Math.hypot(x - u, y - v)).toBeGreaterThan(GENRES[g].r + GENRES[h].r + 0.1); }
    for (const g of [1, 2, 3, 4]) expect(PARC.some(p => p[0] === g)).toBe(true);
  });
  it('jardin fermé : ni solides ni à prendre ; ouvert : les deux ; refermé : partis', () => {
    const t = parc[0]; for (const e of parc) veillerZone(e);
    expect(STATICS).not.toContain(t.rond); expect(trottProche(parc, t.x, t.y - 1.3)).toBe(-1);
    ouvrirZone(zone, -1); for (const e of parc) veillerZone(e);
    expect(STATICS).toContain(t.rond); expect(trottProche(parc, t.x, t.y - 1.3)).toBe(0);
    fermerZone('tuileries', -1); for (const e of parc) veillerZone(e); expect(STATICS).not.toContain(t.rond);
  });
  it('laissé sur la place, il y reste quand le jardin se ferme', () => {
    ouvrirZone(zone, -1); for (const e of parc) veillerZone(e); const t = parc[1]; prendre(t); rendre(t, { ...O, h: 0 });
    fermerZone('tuileries', -1); veillerZone(t); expect(t.absente).toBe(false); expect(STATICS).toContain(t.rond);
    rendre(t, chezElle(t)); veillerZone(t); expect(t.absente).toBe(true);
  });
  it('les hauteurs envoyées se distinguent, assis et debout ne sont pas des engins', () => {
    GENRES.forEach((g, i) => expect(genreDe(+g.fy.toFixed(2))).toBe(i)); for (const f of [0, 0.01, 0.46, 1.2]) expect(genreDe(f)).toBe(-1);
  });
});

const selle = (genre: number) => {
  const k = parc.findIndex(t => t.genre === genre), t = parc[k]; prendre(t); t.absente = false; rendre(t, { ...O, h: 0 });
  const s = makeWalker(O.x, O.y - GENRES[genre].r - WALKER_R - 0.1, 1.57), m = makeMonture(); monter(m, parc, k, s.x, s.y);
  let d = 0, x = s.x, y = s.y; for (let i = 0; i < 40; i++) { pasTrott(m, parc, s, 0, 0, seul, DT); d = Math.max(d, Math.hypot(s.x - x, s.y - y)); x = s.x; y = s.y; }
  expect(m.e).toBe(M_ROULE); expect(d).toBeLessThan(0.12);   // le corps y va sans saut
  return { s, m, t };
};
const roule = (k: ReturnType<typeof selle>, sec: number, mx: number, my: number) => { let c = 0; for (let i = 0; i < sec * 60 && !c; i++) c = pasTrott(k.m, parc, k.s, mx, my, seul, DT); return c; };
describe.each([1, 2, 3, 4])('genre %i', genre => {
  const g = GENRES[genre];
  it('atteint sa pointe, freine, et l’on descend à côté sans saut', () => {
    const k = selle(genre); expect([k.s.x, k.s.y]).toEqual([O.x, O.y]);
    for (let i = 0; i < 6 * 60; i++) { pasTrott(k.m, parc, k.s, 1, 0, seul, DT); if (k.s.x > O.x + 10) { k.s.x = O.x; } } expect(k.m.v).toBeCloseTo(g.v, 5);
    k.s.x = O.x - 8; roule(k, 2, -1, 0); expect(k.m.v).toBeLessThan(0.7 * g.v); k.m.v = 0; k.s.x = O.x; k.s.y = O.y;
    descendre(k.m); let d = 0, x = k.s.x, y = k.s.y; for (let i = 0; i < 40; i++) { pasTrott(k.m, parc, k.s, 0, 0, seul, DT); d = Math.max(d, Math.hypot(k.s.x - x, k.s.y - y)); x = k.s.x; y = k.s.y; }
    expect(k.m.e).toBe(M_RIEN); expect(k.t.prise).toBe(false); expect([k.t.x, k.t.y]).toEqual([O.x, O.y]); expect(d).toBeLessThan(0.15);
    expect(Math.hypot(k.s.x - k.t.x, k.s.y - k.t.y)).toBeGreaterThan(g.r + WALKER_R);
  });
  it('sa caisse n’entre pas dans un mur, même un avant qui dépasse', () => {
    const k = selle(genre), mur: StaticShape = { kind: 'box', x: O.x + 6, y: O.y, hw: 0.5, hh: 8, tag: 'essai' }; STATICS.push(mur); murs.push(mur);
    roule(k, 3, 1, 0); const nez = g.caisse[0][0]; if (k.m.e === M_ROULE) expect(k.s.x + nez + WALKER_R).toBeLessThan(O.x + 5.5 + 0.02);
  });
  it('lâché d’un coup, il reste là, hors du corps', () => {
    const k = selle(genre); roule(k, 0.5, 1, 0); lacher(k.m, parc, k.s, seul); expect(k.m.e).toBe(M_RIEN); expect(Math.hypot(k.s.x - k.t.x, k.s.y - k.t.y)).toBeGreaterThan(g.r + WALKER_R);
  });
});
it.each([G_QUAD, G_ROSALIE])('genre %i lancé dans un arbre, même mal centré : arrêté net, et l’on en repart', genre => {
  for (const cote of [0, 0.2, -0.35]) {
    const arbre: StaticShape = { kind: 'circle', x: O.x + 14, y: O.y + cote, r: 0.25, tag: 'essai' }; STATICS.push(arbre); murs.push(arbre);
    const k = selle(genre); let v = 0, coup = 0;
    for (let i = 0; i < 240 && !coup; i++) { v = k.m.v; expect(pasTrott(k.m, parc, k.s, 1, 0, seul, DT)).toBe(0); coup = k.m.coup; }
    expect(coup).toBeGreaterThan(0.8 * GENRES[genre].v); expect(coup).toBeCloseTo(v, 0); expect(k.m.v).toBe(0);
    const x = k.s.x; roule(k, 0.6, 1, 0); expect(k.s.x - x).toBeLessThan(0.05); expect(k.m.e).toBe(M_ROULE);   // le manche tenu : il reste devant
    roule(k, 2.5, -0.7, 0.7); expect(k.s.x).toBeLessThan(x - 2); lacher(k.m, parc, k.s, seul);
    STATICS.splice(STATICS.indexOf(arbre), 1); murs.length = 0;
  }
});
it('le quad qui frôle un mur de biais glisse le long, sans s’arrêter', () => {
  const mur: StaticShape = { kind: 'box', x: O.x + 20, y: O.y + 4, hw: 30, hh: 0.5, tag: 'essai' }; STATICS.push(mur); murs.push(mur);
  const k = selle(G_QUAD); let bas = 99; for (let i = 0; i < 120; i++) { roule(k, DT, 0.94, 0.34); if (i > 60) bas = Math.min(bas, k.m.v); if (k.s.x > O.x + 8) k.s.x -= 5; } expect(bas).toBeGreaterThan(5); expect(k.s.y).toBeLessThan(O.y + 3.5);
});
it('la moto-cross jette à terre contre un mur pris vite, pas au pas', () => {
  const mur: StaticShape = { kind: 'box', x: O.x + 12, y: O.y, hw: 0.5, hh: 8, tag: 'essai' }; STATICS.push(mur); murs.push(mur);
  let k = selle(G_CROSS); expect(roule(k, 3, 1, 0)).toBeGreaterThan(GENRES[G_CROSS].choc); lacher(k.m, parc, k.s, seul); k = selle(G_CROSS); expect(roule(k, 6, 0.3, 0)).toBe(0);
});

describe('la pose en selle, sur les dix corps', () => {
  let b: Banc; beforeAll(async () => { b = await banc(2); }, 60_000);
  it.each([1, 2, 3, 4])('genre %i : bassin sur la selle, mains aux poignées, pieds sur les pédales ou les repose-pieds', genre => {
    const s = SELLES[genre]!, os = (k: number) => [b.J[k * 3], b.J[k * 3 + 1], b.J[k * 3 + 2]], pire = { main: 0, pied: 0, bassin: 0 };
    for (let pf = 0; pf < 10; pf++) for (const ph of [0, 1.3, 2.9, 4.4]) {
      b.P.hide(0); b.P.look(0, pf, 0x808080); b.P.probe(0);
      for (let i = 0; i < 40; i++) { b.P.probe(0); b.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0, sobre: true, trott: 1, trottGenre: genre, trottPhase: ph }, 100 + i / 60); }
      for (const k of [B.hand_l, B.hand_r]) { const [x, y, z] = os(k); pire.main = Math.max(pire.main, Math.hypot(x - s.mains[0] + 0.07, y - s.mains[1] - 0.02, Math.abs(z - s.cote) - s.mains[2])); }
      for (const [k, a] of [[B.foot_l, ph], [B.foot_r, ph + Math.PI]]) { const [x, y, z] = os(k); pire.pied = Math.max(pire.pied, Math.hypot(x - (s.pieds[0] - 0.1 + s.rayon * Math.sin(a)), y - (s.pieds[1] + 0.085 + s.rayon * Math.cos(a)), Math.abs(z - s.cote) - s.pieds[2])); }
      pire.bassin = Math.max(pire.bassin, Math.hypot(os(0)[0] - s.bassin[0], os(0)[1] - s.bassin[1]));
    }
    expect(pire.main).toBeLessThan(0.07); expect(pire.pied).toBeLessThan(0.07); expect(pire.bassin).toBeLessThan(0.01);
  });
  it('monte et descente à 120 images par seconde : aucun saut', () => {
    const poids = (t: number) => { const u = Math.max(0, Math.min(1, t < 1.5 ? (t - 0.5) / 0.4 : (1.9 - t) / 0.4)); return u * u * (3 - 2 * u); };
    for (const trottGenre of [1, 2, 3, 4]) { const im = joueur(b, 1, 0, 120, 2.5, () => ({ mx: 0, gel: true }), t => ({ trott: poids(t), trottGenre, trottPhase: 0 })).slice(20); expect(Math.max(...im.map(i => i.mains)), `mains ${trottGenre}`).toBeLessThan(0.07); expect(Math.max(...im.map(i => i.pieds)), `pieds ${trottGenre}`).toBeLessThan(0.07); }
  });
});
