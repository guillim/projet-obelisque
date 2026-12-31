// T702 : l'anneau de la place de l'Étoile à sa bordure mesurée (relevé des trottoirs de la Ville), ses arbres du bord, la voiture qui en fait
// le tour, le circuit du Grand Prix gardé sur la chaussée, et ses réverbères et voitures garées vus d'avance depuis l'avenue George-V.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { garer } from '@shared/comportements/vie-zones';
import { bordure, LONGUEUR, PISTE } from '@shared/gp';
import { fermerZone, ouvrirZone } from '@shared/world';
import { makeCar, stepCar } from '@shared/car';
import { car as REGLAGE } from '../src/tuning';
import { AUTO_M, FONDU_M } from '../src/jeu/vie-zones';
import { REGLES } from '../src/zones/cycle';
import { charger } from './lieu/index.mjs';

// de vie-zones.ts on ne lit que deux portées : rien du jeu à monter
vi.mock('../src/zones/zones', () => ({ rangsGarees: () => [], viesOuvertes: () => [] }));
vi.mock('../src/jeu/foule', () => ({ rendrePassants: () => {} }));
vi.mock('../src/jeu/monde', () => ({ AI_N: 0, cars: [], parked: [], DT: 1 / 60, concertView: {}, crowd: {}, fleetColors: [], fleet: {} }));

// le centre de l'Arc ; les douze îlots entre ses douze avenues (degrés du jeu vus de l'Arc)
const CX = -2124.7, CY = -3.5, ILOTS = [15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345], DT = 1 / 60, POSE = 5;
const dansPoly = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
let E, G, sim, garees;
beforeAll(async () => { [E, G] = await Promise.all(['etoile', 'georgev'].map(charger)); sim = { ...E.paquet.sim, solides: [...E.paquet.sim.solides] }; garees = garer(sim, E.paquet.vie, E.cat); }, 90_000);
/** Rayon (m) où commence le trottoir de l'anneau, au cap a. */
const bord = a => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); for (let r = 60; r < 110; r += 0.1) if (E.paquet.sim.trottoirs.some(p => dansPoly(p, CX + r * c, CY + r * s))) return r; return Infinity; };

describe("T702 : l'anneau", () => {
  it('le trottoir commence à 83 m de l’Arc devant chaque îlot (il commençait à 89 à 92 m)', () => {
    const r = ILOTS.map(bord); expect(Math.min(...r), r.map(v => v.toFixed(1)).join(' ')).toBeGreaterThan(82); expect(Math.max(...r), r.map(v => v.toFixed(1)).join(' ')).toBeLessThan(84.5);
  });
  it('un rang d’arbres borde l’anneau, chacun solide, aucun sur la chaussée', () => {
    const P = E.paquet.inst.find(i => i.nom === 'platanes').poses, a = []; for (let i = 0; i < P.length; i += POSE) a.push([P[i], -P[i + 2]]);
    const r = a.map(q => Math.hypot(q[0] - CX, q[1] - CY)), rang = a.filter((_, i) => r[i] < 88);
    expect(Math.min(...r)).toBeGreaterThan(83); expect(rang.length).toBeGreaterThanOrEqual(45);
    for (const [x, y] of rang) expect(E.paquet.sim.solides.some(s => s.tag === 'zone-arbre' && Math.hypot(s.x - x, s.y - y) < 0.2), `${x} ${y}`).toBe(true);
  });
  /** Une voiture tourne à r m de l'Arc, dans le sens `s` ; rend le plus grand choc, ou -1 si elle n'a pas fini le tour. */
  const tourner = (r, s) => {
    const c = makeCar(CX + r, CY, s * Math.PI / 2); let fait = 0, avant = 0, choc = 0;
    for (let i = 0; i < 60 * 90 && fait < 2 * Math.PI; i++) {
      const a = Math.atan2(c.y - CY, c.x - CX), but = a + s * 8 / r, x = CX + r * Math.cos(but), y = CY + r * Math.sin(but), d = Math.atan2(y - c.y, x - c.x) - c.h, e = Math.atan2(Math.sin(d), Math.cos(d));
      stepCar(c, { steer: Math.max(-1, Math.min(1, e * 2)), throttle: Math.hypot(c.vx, c.vy) < 11 ? 1 : 0, brake: 0, handbrake: false }, REGLAGE, DT);
      choc = Math.max(choc, c.hit); const q = Math.atan2(c.y - CY, c.x - CX); fait += s * Math.atan2(Math.sin(q - avant), Math.cos(q - avant)); avant = q;
    }
    return fait >= 2 * Math.PI ? choc : -1;
  };
  it('le tour en voiture passe des deux côtés, à 45 et à 76 m, sans un choc ; sur le trottoir (témoin), non', () => {
    ouvrirZone(sim, -1);
    try { for (const s of [1, -1]) for (const r of [45, 76]) expect(tourner(r, s), `${r} ${s}`).toBe(0); expect(tourner(85.5, 1)).not.toBe(0); } finally { fermerZone(sim.nom, -1); }
  }, 60_000);
  it('le Grand Prix fait le tour sur la chaussée : ses murets ne montent sur aucun îlot', () => {
    let n = 0;
    for (let i = 0; i < LONGUEUR; i++) {
      const r = Math.hypot(PISTE[i].x - CX, PISTE[i].y - CY), a = Math.atan2(PISTE[i].y - CY, PISTE[i].x - CX) * 180 / Math.PI;
      if (r > 90 || Math.abs(a) < 40) continue; n++; expect(r + bordure(i), `${PISTE[i].x.toFixed(0)} ${PISTE[i].y.toFixed(0)}`).toBeLessThan(83);
    }
    expect(n).toBeGreaterThan(250);
  });
});

describe('T702 : vus de l’avenue avant que la place ouvre', () => {
  const tris = () => { const m = G.paquet.mailles.find(q => q.nom === 'loin-etoile-volumes'), p = m.att.position.a, r = []; for (const i of m.idx) r.push([p[3 * i], -p[3 * i + 2], p[3 * i + 1]]); return r; };
  // du plus près où la place peut encore être fermée ; la caméra suit le joueur de 6 m au plus
  const X = -1890 + REGLES.PRES + 6;
  it('chaque voiture garée de l’avenue a sa silhouette à sa place, sous le volume de la vraie', () => {
    const S = tris().filter(q => q[2] < 1.75); let n = 0;
    for (const g of garees) {
      const d = Math.hypot(g.x - X, g.y + 3); if (g.x < -2000) continue; n++;
      const l = S.map(q => [(q[0] - g.x) * Math.cos(g.h) + (q[1] - g.y) * Math.sin(g.h), -(q[0] - g.x) * Math.sin(g.h) + (q[1] - g.y) * Math.cos(g.h), q[2]]).filter(q => Math.abs(q[0]) < 2.4 && Math.abs(q[1]) < 1);
      expect(Math.max(...l.map(q => q[2])), `${g.x}`).toBeGreaterThan(1.4); expect(Math.max(...l.map(q => q[0])) - Math.min(...l.map(q => q[0]))).toBeGreaterThan(3.8);
      // après l'échange la vraie est encore entière : aucune ne disparaît à l'ouverture
      expect(d, `${g.x}`).toBeLessThan(AUTO_M - FONDU_M);
    }
    expect(n).toBe(24);
  });
  // ce que ce drapeau fait au dessin : t286-entree.test.mjs
  it('les vraies n’ont pas de fondu d’entrée', () => { expect(E.cat.gareesVues).toBe(1); });
  it('les réverbères de l’avenue et du bord est de l’anneau y sont, dans la portée des vrais', () => {
    const i = E.paquet.inst.find(q => q.nom === 'i-reverbere'), portee = i.niveaux.at(-1)[1], S = tris().filter(q => q[2] > 5); let n = 0;
    for (let k = 0; k < i.poses.length; k += POSE) {
      const x = i.poses[k], y = -i.poses[k + 2]; if (x < -2040 || y < -60 || y >= 55) continue; n++;
      expect(S.some(q => Math.hypot(q[0] - x, q[1] - y) < 0.6), `${x} ${y}`).toBe(true); expect(Math.hypot(x - X, y + 3)).toBeLessThan(portee);
    }
    expect(n).toBe(14);
  });
});
