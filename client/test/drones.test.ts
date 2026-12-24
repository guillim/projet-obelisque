// T64c : spectacle de drones de la nuit (shared/drones.ts). De temps en temps seulement, toujours haut au-dessus des toits, un
// dragon d'environ la longueur annoncée, qui bouge, qui se rassemble et se disperse en douceur.
import { describe, expect, it } from 'vitest';
import { drones, DRONES, SPECTACLE, spectacle } from '@shared/drones';

const pos = new Float32Array(DRONES * 3), col = new Float32Array(DRONES * 3);

describe('spectacle de drones (dragon)', () => {
  it('de temps en temps : un spectacle par cycle, environ un tiers du temps, éteint entre deux', () => {
    let actif = 0; for (let t = 0; t < 900; t += 0.25) if (spectacle(t).actif) actif++;
    const part = actif / 3600; expect(part).toBeGreaterThan(0.25); expect(part).toBeLessThan(0.45);
    expect(drones(SPECTACLE.debut - 1, pos, col)).toBe(false);
  });
  it('toujours haut au-dessus des toits et de la place, pendant tout le spectacle', () => {
    // les pires valeurs d'abord, un jugement ensuite : un `expect` par drone et par instant coûtait 11 s (T161). Un NaN reste dans le
    // pire (Math.min et Math.max le gardent) et fait échouer.
    let bas = Infinity, loin = 0, terne = Infinity, finie = true;
    for (let q = 0; q < 38; q += 0.5) {
      expect(drones(SPECTACLE.debut + q, pos, col)).toBe(true);
      for (let i = 0; i < DRONES; i++) {
        bas = Math.min(bas, pos[i * 3 + 2]);
        loin = Math.max(loin, Math.hypot(pos[i * 3] - SPECTACLE.cx, pos[i * 3 + 1] - SPECTACLE.cy));
        for (let k = 0; k < 3; k++) { finie &&= Number.isFinite(col[i * 3 + k]); terne = Math.min(terne, col[i * 3 + k]); }
      }
    }
    // les toits culminent vers 35 m, l'obélisque et le manège vers 24 m
    expect(bas).toBeGreaterThan(55);
    expect(loin).toBeLessThan(260);
    expect(finie).toBe(true);
    expect(terne).toBeGreaterThanOrEqual(0);
  });
  it('en vol : un dragon de la bonne taille, qui avance et dont les ailes battent', () => {
    const t = SPECTACLE.debut + 15; drones(t, pos, col); const a = Float32Array.from(pos);
    let ext = 0; for (let i = 0; i < 1400; i += 50) ext = Math.max(ext, Math.hypot(a[i * 3] - a[0], a[i * 3 + 1] - a[1], a[i * 3 + 2] - a[2]));
    expect(ext).toBeGreaterThan(SPECTACLE.L * 0.6); expect(ext).toBeLessThan(SPECTACLE.L * 1.4);
    drones(t + 1, pos, col);
    expect(Math.hypot(pos[0] - a[0], pos[1] - a[1])).toBeGreaterThan(SPECTACLE.v * 0.6);   // il avance
    let bat = 0; for (let i = 1720; i < DRONES; i++) bat = Math.max(bat, Math.abs(pos[i * 3 + 2] - a[i * 3 + 2]));   // les 680 derniers : les ailes
    expect(bat).toBeGreaterThan(3);   // les ailes battent
  });
  it('rassemblement et dispersion sans saut', () => {
    let prev = Float32Array.from((drones(SPECTACLE.debut, pos, col), pos));
    for (let q = 1 / 30; q < 38; q += 1 / 30) {
      drones(SPECTACLE.debut + q, pos, col); let m = 0;
      for (let i = 0; i < DRONES * 3; i++) m = Math.max(m, Math.abs(pos[i] - prev[i]));
      expect(m).toBeLessThan(4);   // moins de 4 m par trentième de seconde
      prev = Float32Array.from(pos);
    }
  });
});
