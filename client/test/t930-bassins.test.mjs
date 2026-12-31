// B930 : on ne traverse pas la margelle d'un bassin de la cour Napoléon, ni au coin ni le long d'un côté, sur le vrai paquet.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { collideStatics, DEFAULT_WALKER, makeWalker, pousserHors, stepWalker } from '@shared/walker';
import { G_VELO, GENRES } from '@shared/montures';
import { M_ROULE, makeMonture, pasTrott } from '@shared/trottinette';
import { hauteurPente, PENTES } from '@shared/pentes';
import { fermerZone, ouvrirZone } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';

const DT = 1 / 60, Z = ZONES.find(z => z.nom === 'louvre');
const texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(Z)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), Z, texte.length);
beforeAll(() => ouvrirZone(paquet.sim, Z.porte));
afterAll(() => fermerZone(Z.nom, Z.porte));

// les pieds des sept margelles, dans le monde (sens direct), relevés du dessin (bassin() de tools/lieux/commun/louvre.py)
const BASSINS = [
  [[1223.57, 64.35], [1187.49, 61.39], [1226.65, 29.08]],
  [[1230.15, -10.96], [1227.07, 24.3], [1194.09, -14.12]],
  [[1184.3, 61.12], [1148.03, 57.94], [1167.32, 41.76]],
  [[1190.89, -14.39], [1170.84, 1.51], [1154.64, -17.57]],
  [[1205.52, 43.3], [1185.86, 59.24], [1169.27, 40.12]],
  [[1208.73, 6.64], [1172.48, 3.46], [1192.14, -12.48]],
  [[1209.1, 7.08], [1225.26, 26.55], [1205.96, 42.93]],
];
const cotes = P => P.map((a, i) => [a, P[(i + 1) % 3]]);
/** De combien (x, y) est entré dans le bassin (m) ; négatif : la distance qui l'en sépare. */
function dedans(P, x, y) {
  let dans = Infinity, loin = Infinity;
  for (const [a, b] of cotes(P)) {
    const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey);
    dans = Math.min(dans, ((y - a[1]) * ex - (x - a[0]) * ey) / L);
    const k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (L * L)));
    loin = Math.min(loin, Math.hypot(x - a[0] - k * ex, y - a[1] - k * ey));
  }
  return dans > 0 ? dans : -loin;
}
const partout = (x, y) => Math.max(...BASSINS.map(P => dedans(P, x, y)));
/** Vers chaque pointe et chaque milieu de côté, sous plusieurs caps, depuis une place libre à `recul` m. */
function approches(recul, essai) {
  for (const P of BASSINS) for (const [a, b] of cotes(P)) for (const [px, py] of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]])
    for (let k = 0; k < 24; k++) for (const lat of [-0.4, 0, 0.4]) {
      const cap = k * Math.PI / 12, c = Math.cos(cap), s = Math.sin(cap), x = px - c * recul - s * lat, y = py - s * recul + c * lat;
      const w = makeWalker(x, y);
      collideStatics(w);
      if (partout(x, y) < -1.2 && Math.hypot(w.x - x, w.y - y) < 0.001) essai(x, y, cap, c, s);
    }
}

describe('bassins du Louvre (B930)', () => {
  it('pleins : on ne peut se poser nulle part dedans, pointes comprises', () => {
    let restes = 0, n = 0;
    for (const P of BASSINS) {
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.2) for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.2) {
        if (dedans(P, x, y) < 0.05) continue;
        const w = makeWalker(x, y);
        pousserHors(w);
        n++;
        // un engin qui retombe ne s'y croit posé que si les poussées le laissent à moins de 25 cm (trottinette.ts, RENTRE)
        if (Math.hypot(w.x - x, w.y - y) <= 0.25 && dedans(P, w.x, w.y) > -0.2) restes++;
      }
    }
    expect(n).toBeGreaterThan(20000);
    expect(restes).toBe(0);
  });
  it('à pied, en marche et au sprint : arrêté au bord, et on en repart', () => {
    for (const speed of [DEFAULT_WALKER.speed, 10]) {
      let pire = -Infinity, coince = 0, essais = 0;
      approches(3, (x, y, cap, c, s) => {
        const w = makeWalker(x, y, cap), cfg = { ...DEFAULT_WALKER, speed };
        for (let i = 0; i < 60; i++) { stepWalker(w, c, s, cfg, [], DT); pire = Math.max(pire, partout(w.x, w.y)); }
        const x1 = w.x, y1 = w.y;
        for (let i = 0; i < 60; i++) stepWalker(w, -c, -s, cfg, [], DT);
        if (Math.hypot(w.x - x1, w.y - y1) < 1) coince++;
        essais++;
      });
      expect(essais).toBeGreaterThan(600);
      expect(pire).toBeLessThan(-0.3);
      expect(coince).toBe(0);
    }
  });
  it('en voiture : la caisse ne passe pas la pointe', () => {
    let pire = -Infinity;
    approches(6, (x, y, cap) => {
      const v = makeCar(x, y, cap);
      // une voiture déjà dans un obstacle au départ ne compte pas
      const t = { ...v };
      stepCar(t, { steer: 0, throttle: 0, brake: 0, handbrake: true }, DEFAULT_CAR, DT);
      if (Math.hypot(t.x - x, t.y - y) > 0.001) return;
      for (let i = 0; i < 90; i++) { stepCar(v, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); pire = Math.max(pire, partout(v.x, v.y)); }
    });
    expect(pire).toBeLessThan(-0.9);
  });
  it('à vélo, à moto et sur les autres engins : arrêtés au bord', () => {
    const autour = { cars: [], props: [], gens: [], n: 0 };
    let pire = -Infinity;
    approches(3, (x, y, cap, c, s) => {
      GENRES.forEach((g, genre) => {
        const m = makeMonture(), w = makeWalker(x, y, cap);
        m.e = M_ROULE; m.genre = genre; m.v = g.v;
        for (let i = 0; i < 40; i++) { pasTrott(m, [], w, c, s, autour, DT); pire = Math.max(pire, partout(w.x, w.y)); }
      });
    });
    expect(pire).toBeLessThan(-0.3);
  });
  it('lancés de la pointe de la grande pyramide, retombées comprises : ni bassin traversé, ni saut', () => {
    const P = PENTES[0], autour = { cars: [], props: [], gens: [], n: 0 };
    let pas = 0, fond = -Infinity;
    for (let genre = 0; genre <= G_VELO; genre++) for (let k = 0; k < 24; k++) {
      const cap = k * Math.PI / 12, w = makeWalker(P.x - Math.cos(cap) * 4, P.y - Math.sin(cap) * 4, cap), m = makeMonture();
      w.z = hauteurPente(w.x, w.y); m.e = M_ROULE; m.genre = genre; m.v = GENRES[genre].v;
      for (let i = 0; i < 700; i++) {
        const x0 = w.x, y0 = w.y;
        pasTrott(m, [], w, Math.cos(cap), Math.sin(cap), autour, DT);
        pas = Math.max(pas, Math.hypot(w.x - x0, w.y - y0));
        if (!m.rel.air) fond = Math.max(fond, partout(w.x, w.y));
      }
    }
    expect(pas).toBeLessThan(0.6);
    // au pas de la retombée, jusqu'à 25 cm d'enfoncement sont rendus par les poussées ordinaires (RENTRE)
    expect(fond).toBeLessThan(-0.15);
  });
});
