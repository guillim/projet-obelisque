// Éléphants cracheurs de feu et feu d'artifice de la place de nuit (shared/playa.ts) : règles, sans rendu.
import { describe, expect, it } from 'vitest';
import { ageFusee, ELEPHANT_E, ELEPHANT_R, ELEPHANT_V, ELEPHANTS, CYCLE, feuElephant, FUSEES, FUSEES_MAX, MONTEE, pied, PISTE, PISTE_L, posElephant, SALVE, trompe, VIE } from '@shared/playa';
import { cerclesFestival, posVelo, surTrace, tracer, VELOS } from '@shared/festival';
import { BALLOON_SPOTS, LANES, laneDist, STATICS, surfaceAt } from '@shared/world';

const C = cerclesFestival(), GROS = Math.max(...ELEPHANTS.map(b => b.taille));
const ecart = (x: number, y: number, s: typeof STATICS[number]) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) - s.r : Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hw), Math.max(0, Math.abs(y - s.y) - s.hh));

const TOUR = tracer(PISTE);
describe('éléphants cracheurs de feu', () => {
  it('la piste est libre pour le plus gros : place pavée, ni mobilier, ni pièce du festival, ni voie, ni ballon', () => {
    for (let s = 0; s < PISTE_L; s += 0.5) { const p = surTrace(TOUR, s);
      for (const u of [-ELEPHANT_E, ELEPHANT_E]) { const x = p.x + Math.cos(p.h) * u * GROS, y = p.y + Math.sin(p.h) * u * GROS, r = ELEPHANT_R * GROS;
        expect(surfaceAt(x, y)).toBe('plaza'); for (const q of STATICS) expect(ecart(x, y, q) - r, q.tag).toBeGreaterThan(0.3);
        for (const c of C) expect(Math.hypot(x - c.x, y - c.y) - c.r - r).toBeGreaterThan(0.3);
        for (const l of LANES) expect(laneDist(l, x, y) - r).toBeGreaterThan(1.5); for (const [bx, by] of BALLOON_SPOTS) expect(Math.hypot(x - bx, y - by) - r).toBeGreaterThan(1); } }
  });
  it('ils ne rentrent ni dans les vélos lumineux, ni les uns dans les autres', () => {
    for (let t = 0; t < 90; t += 0.25) { const P = ELEPHANTS.map(b => ({ b, ...posElephant(b, t) }));
      for (const p of P) for (const v of VELOS) { const q = posVelo(v, t); for (const u of [-ELEPHANT_E, ELEPHANT_E]) expect(Math.hypot(p.x + Math.cos(p.h) * u * p.b.taille - q.x, p.y + Math.sin(p.h) * u * p.b.taille - q.y)).toBeGreaterThan(ELEPHANT_R * p.b.taille + 0.4); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) expect(Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y)).toBeGreaterThan(7); }
  });
  it('ils courent, et un pied posé ne glisse pas', () => {
    for (const b of ELEPHANTS) for (let k = 0; k < 4; k++) { let poses = 0; for (let t = 0; t < 3; t += 0.01) { const a = pied(b, k, t), c = pied(b, k, t + 0.01);
      expect(a.z).toBeGreaterThanOrEqual(0); expect(Math.abs(c.u - a.u) * b.taille).toBeLessThan(0.2);   // jamais de saut
      if (a.z === 0 && c.z === 0) { poses++; expect((a.u - c.u) * b.taille).toBeCloseTo(ELEPHANT_V * 0.01, 6); } } expect(poses).toBeGreaterThan(100); }
    expect(ELEPHANT_V).toBeGreaterThan(5);
  });
  it('la trompe se lève avant chaque salve ; jamais de feu trompe pendante ; entre deux salves, plus rien', () => {
    for (const b of ELEPHANTS) { let on = 0, n = 0; for (let t = 0; t < 46; t += 0.02, n++) { const f = feuElephant(b, t), k = trompe(b, t); expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThanOrEqual(1); if (f > 0) { on++; expect(k).toBe(1); } }
      expect(on / n).toBeCloseTo((SALVE.tenue + SALVE.fin) / SALVE.periode, 1); }
  });
});

describe('feu d\'artifice', () => {
  it('toujours quelque chose en l\'air, jamais plus que les places du maillage, et le bouquet est le moment le plus fourni', () => {
    let haut = 0, bouquet = 0; for (let t = 4; t < CYCLE * 2; t += 0.1) { const n = FUSEES.filter(f => ageFusee(f, t) >= 0).length; if (t % CYCLE < 36.5) expect(n, String(t)).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(FUSEES_MAX); if (t % CYCLE > 33 && t % CYCLE < 40) bouquet = Math.max(bouquet, n); else haut = Math.max(haut, n); }
    expect(bouquet).toBeGreaterThan(haut);
  });
  it('tiré loin de la place, au-dessus des toits, de tous les côtés, dans toutes les formes', () => {
    for (const f of FUSEES) { expect(Math.hypot(f.x - 12, f.y)).toBeGreaterThan(140); expect(f.z - f.r).toBeGreaterThan(20); expect(f.t + MONTEE).toBeLessThan(CYCLE); }
    expect(new Set(FUSEES.map(f => Math.floor((Math.atan2(f.y, f.x - 12) + Math.PI) / (Math.PI / 2)))).size).toBe(4); expect(new Set(FUSEES.map(f => f.forme)).size).toBe(VIE.length);
  });
});
