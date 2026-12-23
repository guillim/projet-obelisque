// T145 (B319) : un promeneur calme hors de chez lui n'y reste pas coincé (encoignures des pavillons, balustrades, camion…).
import { describe, expect, it } from 'vitest';
import { libreAuSol, type Entour } from '../../shared/escalade';
import { makeGrimpeurs } from '../../shared/comportements/grimpe';
import { makePeds, stepPeds } from '../../shared/peds';
import { makeProps, PED_ZONES, STATICS, staticGap, type BoxShape } from '../../shared/world';

const DT = 1 / 60;
/** Temps (s) qu'un promeneur posé en (x, y) met à rentrer dans la zone k, personne ne le conduisant ; Infinity au-delà de max. */
function rentre(x: number, y: number, k: number, max: number, cible?: [number, number]): number {
  const p = makePeds(1)[0], z = PED_ZONES[k], props = makeProps();
  const e: Entour = { voitures: [], cars: [], props, gens: [p.st] }, G = makeGrimpeurs(1, e);
  Object.assign(p.st, { x, y, vx: 0, vy: 0 });
  p.zone = k; p.speed = 1; p.wait = 0; p.grp = p.lead = -1;
  p.tx = cible?.[0] ?? (z[0] + z[1]) / 2; p.ty = cible?.[1] ?? (z[2] + z[3]) / 2;
  for (let n = 0; n < max / DT; n++) {
    stepPeds([p], [], DT, [null], props, 1, [], G);
    if (p.st.x >= z[0] && p.st.x <= z[1] && p.st.y >= z[2] && p.st.y <= z[3]) return n * DT;
  }
  return Infinity;
}

/** Les deux encoignures de chaque pavillon : contre la balustrade qui y entre, de chaque côté. */
function encoignures(): [number, number][] {
  const out: [number, number][] = [], e: Entour = { voitures: [], cars: [], props: [], gens: [] };
  for (const p of STATICS.filter(s => s.tag === 'pavilion')) for (const b of STATICS.filter(s => s.tag === 'balustrade') as BoxShape[]) {
    const long = b.hw > b.hh, demi = long ? b.hw : b.hh, bout = (s: number) => [b.x + (long ? s * demi : 0), b.y + (long ? 0 : s * demi)];
    const s = [-1, 1].find(s => staticGap(p, bout(s)[0], bout(s)[1]) === 0); if (!s) continue;
    for (const cote of [-1, 1]) for (let t = demi; t > -demi; t -= 0.05) {
      const x = b.x + (long ? s * t : cote * 0.75), y = b.y + (long ? cote * 0.75 : s * t);
      if (libreAuSol(x, y, e)) { out.push([x, y]); break; }
    }
  }
  return out;
}

describe('promeneurs coincés (B319)', () => {
  it('le cas signalé : entre le pavillon nord-est et sa balustrade, cible de l\'autre côté', () => {
    expect(rentre(84.7, 82.5, 15, 120, [96.4, 88.3])).toBeLessThan(90);
  }, 60000);
  it('les encoignures des huit pavillons, vers chaque zone à moins de 40 m', () => {
    const coins = encoignures(), restes: string[] = [];
    let essais = 0;
    expect(coins.length).toBe(16);
    for (const [x, y] of coins) PED_ZONES.forEach((z, k) => {
      // la zone 23 est l'intérieur du camion à crêpes
      if (k === 23 || Math.hypot(Math.max(0, z[0] - x, x - z[1]), Math.max(0, z[2] - y, y - z[3])) > 40) return;
      essais++;
      if (rentre(x, y, k, 180) === Infinity) restes.push(`${x.toFixed(1)},${y.toFixed(1)} zone ${k}`);
    });
    expect(essais).toBeGreaterThan(30);
    expect(restes).toEqual([]);
  }, 120000);
});
