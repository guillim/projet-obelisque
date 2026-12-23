// T64b : lasers du festival, sur l'horizon de la place de nuit. Sources hors de la place, faisceaux toujours vers le ciel (jamais à
// plat sur la place), balayage borné, intensité bornée ; disposition fixe (la même sur tous les téléphones).
import { describe, expect, it } from 'vitest';
import { EL_MAX, EL_MIN, eclat, LASER_L, LASERS, rayon } from '@shared/nuit';
import { WORLD } from '@shared/world';

const instants = Array.from({ length: 400 }, (_, i) => i * 0.37);

describe('nuit du passage : lasers', () => {
  it('une douzaine de faisceaux, nés au-delà des toits', () => {
    expect(LASERS.length).toBeGreaterThanOrEqual(8);
    expect(LASERS.length).toBeLessThanOrEqual(16);
    for (const l of LASERS) {
      expect(Math.abs(l.x) > WORLD.halfW + 100 || Math.abs(l.y) > WORLD.halfH + 100).toBe(true);
      expect(Math.hypot(l.x, l.y)).toBeLessThan(600);
    }
  });
  it('toujours vers le ciel, jamais à plat ni à la verticale pure', () => {
    for (const l of LASERS) for (const t of instants) {
      const r = rayon(l, t);
      expect(Math.hypot(r.dx, r.dy, r.dz)).toBeCloseTo(1, 6);
      expect(r.dz).toBeGreaterThanOrEqual(Math.sin(EL_MIN) - 1e-9);
      expect(r.dz).toBeLessThanOrEqual(Math.sin(EL_MAX) + 1e-9);
    }
  });
  it('le haut du faisceau reste dans le champ de la caméra (plan lointain à 1 200 m)', () => {
    for (const l of LASERS) for (const t of instants) {
      const r = rayon(l, t), x = l.x + r.dx * LASER_L, y = l.y + r.dy * LASER_L, z = r.dz * LASER_L;
      expect(Math.hypot(x, y, z)).toBeLessThan(1150);
    }
  });
  it('balayage lent et borné : il bouge, sans sauter d\'une image à l\'autre', () => {
    for (const l of LASERS) {
      let bouge = 0;
      for (const t of instants) {
        const a = rayon(l, t), b = rayon(l, t + 1 / 60), d = Math.hypot(a.dx - b.dx, a.dy - b.dy, a.dz - b.dz);
        expect(d).toBeLessThan(0.02);
        bouge = Math.max(bouge, Math.hypot(a.dx - rayon(l, 0).dx, a.dy - rayon(l, 0).dy));
      }
      expect(bouge).toBeGreaterThan(0.2);
    }
  });
  it('intensité entre 0 et 1, et quelques faisceaux battent la mesure', () => {
    let battent = 0;
    LASERS.forEach((_, i) => {
      let lo = 1, hi = 0;
      for (const t of instants) { const k = eclat(i, t); expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThanOrEqual(1); lo = Math.min(lo, k); hi = Math.max(hi, k); }
      if (hi - lo > 0.5) battent++;
    });
    expect(battent).toBeGreaterThanOrEqual(2);
  });
  it('plusieurs couleurs', () => {
    expect(new Set(LASERS.map(l => l.c)).size).toBeGreaterThanOrEqual(3);
  });
});
