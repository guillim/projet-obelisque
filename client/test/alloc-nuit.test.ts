// B234 (T118) : le festival de nuit et le dragon de drones n'allouent rien à chaque image. Mesure du tas de V8 autour d'une
// série d'appels ; la jauge est d'abord vérifiée sur une fonction qui alloue (le test peut échouer).
import { describe, expect, it } from 'vitest';
import { drones, DRONES, SPECTACLE } from '@shared/drones';
import { ondule, posVelo, surBoucle, VELOS, BOUCLES, longueurBoucle } from '@shared/festival';
import { objets } from './jauge-alloc';

// Seuil : moins d'un objet par image en moyenne (le profileur et le banc en créent quelques-uns par série, pas par appel).
const SEUIL = 1;
const puits: unknown[] = [];

describe('aucune allocation par image (B234)', () => {
  it('la jauge voit une fonction qui alloue', () => {
    const o = objets(() => { for (let i = 0; i < 100; i++) puits[i] = [i, i + 1.5, i + 2]; });
    console.log(`témoin : ${o.parAppel.toFixed(1)} objets par appel pour 100 tableaux de trois nombres (${o.ou})`);
    expect(o.parAppel).toBeGreaterThan(95); expect(o.parAppel).toBeLessThan(210);
  });
  it('le dragon de drones pendant le spectacle', () => {
    const pos = new Float32Array(DRONES * 3), col = new Float32Array(DRONES * 3); let t = SPECTACLE.debut + SPECTACLE.assemble + 3;
    expect(drones(t, pos, col)).toBe(true);
    const o = objets(() => { t += 1 / 60; drones(t, pos, col); });
    console.log(`drones : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
  });
  it('les résultats réutilisés valent les résultats neufs', () => {
    const p = { x: 0, y: 0, h: 0 }, q = { cap: 0, el: 0 };
    for (let b = 0; b < BOUCLES.length; b++) for (let s = -30; s < longueurBoucle(b) + 30; s += 0.73) expect(surBoucle(b, s, p)).toEqual(surBoucle(b, s));
    for (const v of VELOS) for (const t of [0, 7.3, 191]) { expect(posVelo(v, t, p)).toEqual(posVelo(v, t)); expect(posVelo(v, t, p)).toBe(p); }
    expect(ondule(3, 0.6, 12.5, q)).toEqual(ondule(3, 0.6, 12.5)); expect(q.cap).not.toBe(0);
  });
});
