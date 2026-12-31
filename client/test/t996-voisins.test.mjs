// T996 : un passant n'a que les solides de son paquet ; ce qu'un lieu voisin dresse sur ses pas s'écrit dans sa fiche (`catalogue.solidesVoisins`).
import { beforeAll, describe, expect, it } from 'vitest';
import { charger, ZONES } from './lieu/index.mjs';
import { garer, passagesPeints, peuplerPas } from '@shared/comportements/vie-zones';

/** Jeu (m) entre un point et un solide (négatif : dedans). */
const jeu = (s, x, y) => {
  if (s.kind === 'circle') return Math.hypot(x - s.x, y - s.y) - s.r;
  const dx = x - s.x, dy = y - s.y, ca = s.ca ?? 1, sa = s.sa ?? 0, du = Math.abs(dx * ca + dy * sa) - s.hw, dv = Math.abs(dy * ca - dx * sa) - s.hh;
  return du > 0 && dv > 0 ? Math.hypot(du, dv) : Math.max(du, dv);
};
/** Le plus près qu'un passant approche un solide de son propre paquet : 0,55 m du centre d'une case de 0,5 m (`peuplerPas`). */
const PRES = 0.19;
const LIEUX = new Map();
let REPLI;
beforeAll(async () => {
  for (const c of ZONES) {
    const { paquet: p } = await charger(c.nom, false);
    // comme au chantier : les voitures garées, puis les passants
    const sim = { ...p.sim, solides: [...p.sim.solides] }; garer(sim, p.vie, c, passagesPeints(p.mailles));
    const g = peuplerPas(sim, p.vie, c); let r; while (!(r = g.next()).done);
    if (c.nom === 'fayette') REPLI = p.mailles.filter(m => m.nom.startsWith('repli-'));
    LIEUX.set(c.nom, { propres: p.sim.solides, gens: r.value.liste });
  }
}, 120000);

describe('T996 : rien ne traverse ce qu’un lieu voisin dresse', () => {
  it('aucun passant d’aucun lieu ne passe dans un solide d’un autre', () => {
    const fautes = [];
    for (const [a, A] of LIEUX) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const q of A.gens) for (const d of [0, q.len]) { x0 = Math.min(x0, q.x + q.ux * d); x1 = Math.max(x1, q.x + q.ux * d); y0 = Math.min(y0, q.y + q.uy * d); y1 = Math.max(y1, q.y + q.uy * d); }
      const ici = o => { const e = o.r ?? Math.hypot(o.hw, o.hh); return o.x + e > x0 - 1 && o.x - e < x1 + 1 && o.y + e > y0 - 1 && o.y - e < y1 + 1; };
      const siens = A.propres.filter(ici);
      for (const [b, B] of LIEUX) {
        if (a === b) continue;
        const autres = B.propres.filter(ici);
        for (const [i, q] of A.gens.entries()) for (let d = 0; d <= q.len; d += 0.25) {
          const x = q.x + q.ux * d, y = q.y + q.uy * d, o = autres.find(s => jeu(s, x, y) < PRES);
          // un solide que le lieu a déjà à cet endroit (le même meuble, dessiné des deux côtés) est jugé par ses propres règles
          if (o && !siens.some(s => jeu(s, x, y) < 0.3)) { fautes.push(`${a} ${i} dans ${o.tag} de ${b} en ${x.toFixed(1)};${y.toFixed(1)}`); break; }
        }
      }
    }
    expect(fautes).toEqual([]);
  });
  it('T1034 : aucun passant debout ni marchant dans un vélo ou un scooter garé, et chaque lieu garde les siens', () => {
    // la boîte d’un deux-roues garé, le long de son cap
    const roues = ZONES.flatMap(z => [...z.velos ?? [], ...z.scooters ?? []]).map(([x, y, h]) => ({ x, y, hw: 0.93, hh: 0.28, ca: Math.cos(h), sa: Math.sin(h) }));
    const fautes = [];
    for (const [a, A] of LIEUX) for (const [i, q] of A.gens.entries()) for (let d = 0; d <= q.len; d += 0.25) {
      const x = q.x + q.ux * d, y = q.y + q.uy * d;
      if (roues.some(s => Math.abs(s.x - x) < 3 && Math.abs(s.y - y) < 3 && jeu(s, x, y) < PRES)) { fautes.push(`${a} ${i} en ${x.toFixed(1)};${y.toFixed(1)}`); break; }
    }
    expect(fautes).toEqual([]);
    for (const [a, A] of LIEUX) if (ZONES.find(z => z.nom === a).velos || ZONES.find(z => z.nom === a).scooters) expect(A.gens.length, a).toBe(150);
  });
  it('le kiosque de l’Opéra est plein aussi pour `fayette`, qui le dessine quand `opera` manque', () => {
    expect(REPLI.some(m => { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > 2 && Math.hypot(P[i] - 448.6, -P[i + 2] - 1153.6) < 2) return true; return false; })).toBe(true);
    expect(LIEUX.get('fayette').propres.filter(s => jeu(s, 448.6, 1153.6) < -1).length).toBe(1);
  });
});
