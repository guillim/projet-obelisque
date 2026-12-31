// T594 : les pyramides du Louvre se montent à pied, en voiture et à vélo, et servent de tremplin (shared/pentes.ts), sur le vrai
// paquet du lieu : ses solides, ses bassins et ses murs.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { gradientPente, hauteurPente, pasRelief, PENTES, relief } from '@shared/pentes';
import { DEFAULT_CAR, makeCar, planer, reliefAuto, stepCar } from '@shared/car';
import { DEFAULT_WALKER, makeWalker, sightBlocked, stepWalker } from '@shared/walker';
import { G_MOTO, G_TROTT, G_VELO, GENRES } from '@shared/montures';
import { M_ROULE, makeMonture, pasTrott } from '@shared/trottinette';
import { fermerZone, ouvrirZone, STATICS } from '@shared/world';
import { dansAire, nomPaquet, ZONES } from '@shared/zones';

const DT = 1 / 60, Z = ZONES.find(z => z.nom === 'louvre');
const texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(Z)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), Z, texte.length);
beforeAll(() => ouvrirZone(paquet.sim, Z.porte));
afterAll(() => fermerZone(Z.nom, Z.porte));

const P = PENTES[0], cos = Math.cos(0.0872), sin = Math.sin(0.0872);
/** Point du repère de la grande pyramide (u vers l'est, v vers le nord). */
const lieu = (u, v) => [P.x + u * P.ca - v * P.sa, P.y + u * P.sa + v * P.ca];
const EST = Math.atan2(P.sa, P.ca);
const gaz = throttle => ({ steer: 0, throttle, brake: 0, handbrake: false });
/** Le pas d'une voiture comme le jeu le fait (jeu/pas.ts, jeu/relief.ts). */
function rouler(s, r = relief(), n = 600, throttle = 1, vu) {
  let air = 0, haut = 0, loin = 0, choc = 0;
  for (let i = 0; i < n; i++) {
    const x0 = s.x, y0 = s.y;
    if (r.air) planer(s, DEFAULT_CAR, DT); else stepCar(s, gaz(throttle), DEFAULT_CAR, DT);
    if (reliefAuto(s, r, x0, y0, true, DT)) choc = Math.max(choc, r.choc);
    if (r.air) { air++; loin = Math.max(loin, Math.hypot(s.x - P.x, s.y - P.y)); }
    haut = Math.max(haut, r.z); vu?.(i);
  }
  return { r, air: air * DT, haut, loin, choc };
}
const AUTOUR = { cars: [], props: [], gens: [], n: 0 };
/** Elle n'entre dans rien : au repos, au sol, un pas ne la pousse pas. */
const libre = s => { const c = { ...s, vx: 0, vy: 0, vf: 0, vol: false }; stepCar(c, { steer: 0, throttle: 0, brake: 0, handbrake: true }, DEFAULT_CAR, DT); return Math.hypot(c.x - s.x, c.y - s.y) < 0.06; };
const voiture = (u, v, cap, vitesse = 0) => { const s = makeCar(...lieu(u, v), cap); s.vx = Math.cos(cap) * vitesse; s.vy = Math.sin(cap) * vitesse; return s; };

describe('pyramides : surfaces', () => {
  it('une surface par solide de pyramide du paquet, aux mêmes cotes', () => {
    const solides = STATICS.filter(s => s.tag === 'zone-pyramide');
    expect(solides.length).toBe(PENTES.length);
    for (const p of PENTES) {
      const s = solides.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 0.02);
      expect(s).toBeDefined();
      expect(s.hw).toBeCloseTo(p.demi + 0.3, 2); expect(s.ca).toBeCloseTo(p.ca, 3); expect(s.sa).toBeCloseTo(p.sa, 3);
    }
    expect(hauteurPente(P.x, P.y)).toBeCloseTo(21.6, 2);
    expect(hauteurPente(...lieu(-18, 8))).toBe(0);
    const g = gradientPente(...lieu(-8, 2), { gx: 0, gy: 0 });
    expect(Math.atan(Math.hypot(g.gx, g.gy)) * 180 / Math.PI).toBeCloseTo(50.3, 1);
  });
  it('à pied : je monte jusqu\'en haut et je redescends ; un promeneur est arrêté au pied', () => {
    for (const grimpeur of [true, false]) {
      const s = makeWalker(...lieu(-24, 8), EST), r = relief(); if (grimpeur) s.z = 0;
      let haut = 0;
      for (let i = 0; i < 1200; i++) {
        const x0 = s.x, y0 = s.y;
        stepWalker(s, i < 500 ? cos : -cos, i < 500 ? sin : -sin, DEFAULT_WALKER, [], DT);
        if (grimpeur) { pasRelief(r, s, x0, y0, false, DT); s.z = r.z; expect(r.air).toBe(false); }
        haut = Math.max(haut, r.z);
        if (!grimpeur) expect(hauteurPente(s.x, s.y)).toBe(0);
      }
      if (grimpeur) { expect(haut).toBeGreaterThan(9); expect(r.z).toBe(0); }
    }
  });
  it('en voiture, lancée : elle monte, s\'envole, retombe loin, et finit posée dans la cour', () => {
    const s = voiture(-55, 8, EST, 20), a = rouler(s);
    expect(a.haut).toBeGreaterThan(11);
    expect(a.air).toBeGreaterThan(1.2); expect(a.air).toBeLessThan(5);
    expect(a.loin).toBeGreaterThan(20);
    expect(a.choc).toBeGreaterThan(5);
    expect(a.r.air).toBe(false); expect(dansAire(s.x, s.y, 0.9)).toBe(true);
  });
  it('par la pointe d\'une petite pyramide, elle vole aussi ; à plat, jamais', () => {
    const q = PENTES[1], cap = Math.atan2(q.sa, q.ca), s = makeCar(q.x - 20 * q.ca, q.y - 20 * q.sa, cap); s.vx = 14 * q.ca; s.vy = 14 * q.sa;
    const a = rouler(s, relief(), 300);
    expect(a.haut).toBeGreaterThan(3.5); expect(a.air).toBeGreaterThan(0.5);
    const plat = voiture(-45, -30, Math.PI + EST, 10), b = rouler(plat, relief(), 40);
    expect(b.haut).toBe(0); expect(b.air).toBe(0);
  });
  it('lente, elle ne décolle pas, reste à mi-pente frein à main, et redescend en marche arrière', () => {
    const s = voiture(-24, 8, EST), r = relief();
    const a = rouler(s, r, 150, 0.25);
    expect(a.air).toBeLessThan(0.6);
    const s2 = voiture(-24, 9, EST), r2 = relief();
    let i = 0; for (; i < 600 && r2.z < 6; i++) rouler(s2, r2, 1, 0.5);
    expect(r2.z).toBeGreaterThanOrEqual(6);
    for (let k = 0; k < 300; k++) { const x0 = s2.x, y0 = s2.y; stepCar(s2, { steer: 0, throttle: 0, brake: 1, handbrake: false }, DEFAULT_CAR, DT); reliefAuto(s2, r2, x0, y0, true, DT); }
    expect(r2.z).toBe(0);
  });
  it('de tous les caps et à toutes les vitesses, jamais hors de la cour ni coincée', () => {
    let essais = 0;
    for (let k = 0; k < 24; k++) for (const v of [6, 16, 34]) {
      const cap = k * Math.PI / 12, q = PENTES[k % 4], s = makeCar(q.x - Math.cos(cap) * (q.demi + 2), q.y - Math.sin(cap) * (q.demi + 2), cap);
      if (!dansAire(s.x, s.y, 2)) continue;
      s.vx = Math.cos(cap) * v; s.vy = Math.sin(cap) * v; if (!libre(s)) continue;
      const r = relief(); const dedans = () => { expect(dansAire(s.x, s.y, 0.5)).toBe(true); };
      // lancée gaz tenus, puis lâchés : elle finit par se poser
      rouler(s, r, 420, 0.8, dedans); rouler(s, r, 900, 0, dedans);
      expect(r.air).toBe(false); expect(libre(s)).toBe(true); essais++;
    }
    expect(essais).toBeGreaterThan(50);
  });
  it('en l\'air elle passe les bassins ; au sol, même haute sur une face, ils l\'arrêtent', () => {
    const depart = lieu(-10, -45), loin = s => Math.hypot(s.x - depart[0], s.y - depart[1]);
    const s = voiture(-10, -45, EST + Math.PI / 2, 12); s.z = 3; for (let i = 0; i < 90; i++) planer(s, DEFAULT_CAR, DT);
    expect(loin(s)).toBeGreaterThan(15);
    const t = voiture(-10, -45, EST + Math.PI / 2, 12); t.z = 3; for (let i = 0; i < 90; i++) stepCar(t, gaz(0.5), DEFAULT_CAR, DT);
    expect(loin(t)).toBeLessThan(8);
  });
  it('retombée dans un bassin : elle rebondit jusqu\'à la place libre, sans saut d\'un endroit à l\'autre', () => {
    const s = voiture(25, 8, EST), r = relief(); r.air = true; r.z = s.z = 1.5; r.vz = -5;
    let pas = 0, poses = 0;
    for (let i = 0; i < 400; i++) {
      const x0 = s.x, y0 = s.y;
      if (r.air) planer(s, DEFAULT_CAR, DT); else stepCar(s, gaz(0), DEFAULT_CAR, DT);
      if (reliefAuto(s, r, x0, y0, true, DT)) poses++;
      pas = Math.max(pas, Math.hypot(s.x - x0, s.y - y0));
    }
    expect(pas).toBeLessThan(0.35); expect(poses).toBe(2); expect(r.air).toBe(false); expect(libre(s)).toBe(true);
  });
  // descente de chaque face, moteur coupé : ni jetée à travers un bassin, ni coincée
  it.each([['ouest', -8, 6, Math.PI], ['est', 8, 6, 0], ['nord', 3, 8, Math.PI / 2], ['sud', 3, -8, -Math.PI / 2]])('face %s descendue au pas : aucun saut, et la marche arrière ou avant l\'en sort', (nom, u, v, cap) => {
    for (const v0 of [0, 6]) {
      const s = voiture(u, v, EST + cap, v0), r = relief(); r.z = s.z = hauteurPente(s.x, s.y);
      let pas = 0;
      const mener = (n, g) => {
        for (let i = 0; i < n; i++) {
          const x0 = s.x, y0 = s.y;
          if (r.air) planer(s, DEFAULT_CAR, DT); else stepCar(s, g, DEFAULT_CAR, DT);
          reliefAuto(s, r, x0, y0, true, DT); pas = Math.max(pas, Math.hypot(s.x - x0, s.y - y0));
        }
      };
      mener(480, gaz(0));
      expect(libre(s)).toBe(true);
      const ici = [s.x, s.y], ecart = () => Math.hypot(s.x - ici[0], s.y - ici[1]);
      let loin = 0;
      for (const g of [{ steer: 0, throttle: 0, brake: 1, handbrake: false }, gaz(1)]) { mener(240, g); loin = Math.max(loin, ecart()); }
      expect(loin).toBeGreaterThan(5);
      // lancée par la descente elle dépasse 25 m/s : 0,45 m par pas
      expect(pas).toBeLessThan(0.6);
    }
  });
  it('lancée de la pointe dans 24 caps : jamais un pas de plus de 0,6 m', () => {
    let pire = 0;
    for (let k = 0; k < 24; k++) for (const v0 of [12, 18, 30]) {
      const cap = k * Math.PI / 12, s = makeCar(P.x - Math.cos(cap) * 3, P.y - Math.sin(cap) * 3, cap), r = relief();
      s.vx = Math.cos(cap) * v0; s.vy = Math.sin(cap) * v0; r.z = s.z = hauteurPente(s.x, s.y);
      for (let i = 0; i < 900; i++) {
        const x0 = s.x, y0 = s.y;
        if (r.air) planer(s, DEFAULT_CAR, DT); else stepCar(s, gaz(i < 60 ? 1 : 0), DEFAULT_CAR, DT);
        reliefAuto(s, r, x0, y0, true, DT); pire = Math.max(pire, Math.hypot(s.x - x0, s.y - y0));
      }
      expect(r.air).toBe(false); expect(libre(s)).toBe(true);
    }
    expect(pire).toBeLessThan(0.6);
  });
  it.each(GENRES.map((g, k) => [k, g.v]))('engin %i (%s m/s) : la face se monte d\'un trait, sans alterner sol et vol', (genre) => {
    const s = makeWalker(...lieu(-30, 8), EST), m = makeMonture(); s.z = 0; m.e = M_ROULE; m.genre = genre; m.v = GENRES[genre].v;
    let envols = 0, chocs = 0, air = false, u = -30;
    for (let i = 0; i < 900 && u < -9; i++) {
      pasTrott(m, [], s, cos, sin, AUTOUR, DT); u = (s.x - P.x) * P.ca + (s.y - P.y) * P.sa;
      if (m.rel.air && !air) envols++;
      air = m.rel.air; if (m.rel.choc > 0.5) chocs++;
    }
    expect(u).toBeGreaterThan(-9); expect([envols, chocs]).toEqual([0, 0]);
  });
  it('à moto, d\'ouest en est par la pointe : un envol, une retombée', () => {
    const s = makeWalker(...lieu(-45, 8), EST), m = makeMonture(); s.z = 0; m.e = M_ROULE; m.genre = G_MOTO; m.v = GENRES[G_MOTO].v;
    let envols = 0, poses = 0, air = false;
    for (let i = 0; i < 400; i++) {
      pasTrott(m, [], s, cos, sin, AUTOUR, DT);
      if (m.rel.air && !air) envols++; if (!m.rel.air && air) poses++;
      air = m.rel.air;
    }
    expect([envols, poses]).toEqual([1, 1]);
  });
  it('engins lancés de la pointe dans 24 caps : jamais un pas de plus de 0,6 m', () => {
    let pire = 0;
    for (const genre of [G_TROTT, G_VELO, G_MOTO]) for (let k = 0; k < 24; k++) {
      const cap = k * Math.PI / 12, s = makeWalker(P.x - Math.cos(cap) * 4, P.y - Math.sin(cap) * 4, cap), m = makeMonture();
      s.z = hauteurPente(s.x, s.y); m.e = M_ROULE; m.genre = genre; m.v = GENRES[genre].v;
      for (let i = 0; i < 700; i++) {
        const x0 = s.x, y0 = s.y; pasTrott(m, [], s, Math.cos(cap), Math.sin(cap), AUTOUR, DT);
        pire = Math.max(pire, Math.hypot(s.x - x0, s.y - y0));
      }
      expect(dansAire(s.x, s.y, 0.3)).toBe(true);
    }
    expect(pire).toBeLessThan(0.6);
  });
  it('à vélo : la pyramide se monte et fait tremplin ; sans hauteur (ancien corps), elle arrête', () => {
    for (const grimpeur of [true, false]) {
      const m = makeMonture(), s = makeWalker(...lieu(-40, 4), EST); if (grimpeur) s.z = 0;
      m.e = M_ROULE; m.genre = G_VELO; m.k = 0; m.v = 9.5;
      const a = { cars: [], props: [], gens: [], n: 0 };
      let haut = 0, air = 0, choc = 0;
      for (let i = 0; i < 900; i++) { pasTrott(m, [], s, cos, sin, a, DT); haut = Math.max(haut, m.rel.z); if (m.rel.air) air++; choc = Math.max(choc, m.rel.choc); }
      if (grimpeur) { expect(haut).toBeGreaterThan(14); expect(air * DT).toBeGreaterThan(1); expect(choc).toBeGreaterThan(5); expect(m.rel.air).toBe(false); expect(dansAire(s.x, s.y, 0.4)).toBe(true); }
      else expect(hauteurPente(s.x, s.y)).toBe(0);
    }
  });
  it('le flanc du porche d\'entrée est une paroi pour qui est au sol', () => {
    const s = voiture(-16.5, -7, EST + Math.PI / 2, 5), a = rouler(s, relief(), 60, 0.5);
    expect(a.haut).toBeLessThan(3);
    const v = (s.y - P.y) * P.ca - (s.x - P.x) * P.sa;
    expect(v).toBeLessThan(-3.3);
  });
  it('sur la pyramide on se voit (coups, câlins) ; de part et d\'autre d\'une petite, au sol, non', () => {
    expect(sightBlocked(...lieu(-8, 0), ...lieu(-8, 1.5))).toBe(false);
    const q = PENTES[1];
    expect(sightBlocked(q.x - 7, q.y, q.x + 7, q.y)).toBe(true);
  });
});
