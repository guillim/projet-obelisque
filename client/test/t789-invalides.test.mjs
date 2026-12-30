// T789 : à pied d'`esplanade` à `invalides`, les deux paquets montés, avec les solides et le marcheur du jeu.
import { afterEach, beforeAll, expect, it } from 'vitest';
import { fermerZone, makeProps, ouvrirZone, pushFromProps, stepClosures } from '@shared/world';
import { ZONES } from '@shared/zones';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { charger, monter } from './lieu/monde.mjs';
import { depuisPorte, versPorte } from './lieu/passage.mjs';

const lieu = n => ZONES.find(z => z.nom === n), PORTE = lieu('invalides'), DT = 1 / 60, PROPS = makeProps(), sims = {};
const barrieres = () => { for (let i = 0; i < 300; i++) stepClosures([], DT); };
const ouvrir = n => { ouvrirZone(sims[n], lieu(n).porte); barrieres(); };
beforeAll(async () => { for (const n of ['esplanade', 'invalides']) { const q = await charger(n); sims[n] = monter(q.cat, q.paquet).sim; } }, 60_000);
afterEach(() => { for (const n of ['invalides', 'esplanade']) fermerZone(n, lieu(n).porte); barrieres(); });

/** Marche tout droit `s` secondes ; rend le marcheur et les mètres perdus sur ceux qu'il aurait faits sans rien toucher. */
function marcher(x, y, nx, ny, s) {
  const w = makeWalker(x, y, Math.atan2(ny, nx)); let long = 0;
  for (let i = 0; i < 30 + s * 60; i++) { stepWalker(w, nx, ny, DEFAULT_WALKER, [], DT); pushFromProps(PROPS, w, WALKER_R); if (i === 29) { w.x0 = w.x; w.y0 = w.y; } }
  long = (w.x - w.x0) * nx + (w.y - w.y0) * ny;
  return { w, perdu: s * DEFAULT_WALKER.speed - long };
}

it('la porte se passe tout droit sur 11 m de large, dans les deux sens, sans rien toucher', () => {
  ouvrir('esplanade'); ouvrir('invalides');
  const { nx, ny } = PORTE, pris = [];
  for (let d = -5.5; d <= 5.5; d += 0.5) for (const sens of [1, -1]) {
    const { w, perdu } = marcher(...depuisPorte(PORTE, -9 * sens, d), sens * nx, sens * ny, 20 / DEFAULT_WALKER.speed);
    if (perdu > 0.1 || versPorte(PORTE, w.x, w.y)[0] * sens < 10) pris.push([d, sens, perdu.toFixed(2)]);
  }
  expect(pris).toEqual([]);
});

it('porte fermée, on bute dessus', () => {
  ouvrir('esplanade');
  const { nx, ny } = PORTE;
  for (const d of [-5, 0, 5]) expect(versPorte(PORTE, ...(({ w }) => [w.x, w.y])(marcher(...depuisPorte(PORTE, -9, d), nx, ny, 6)))[0], `à ${d} m du milieu`).toBeLessThan(0.5);
});

it('rien n\'arrête autour de (-152,4 ; -929,9), où un arrêt avait été signalé', () => {
  ouvrir('esplanade'); ouvrir('invalides');
  const pris = [];
  for (let k = 0; k < 24; k++) for (const e of [-2, 0, 2]) {
    const a = k * Math.PI / 12, c = Math.cos(a), q = Math.sin(a), { perdu } = marcher(-152.4 - 7 * c - e * q, -929.9 - 7 * q + e * c, c, q, 12 / DEFAULT_WALKER.speed);
    if (perdu > 0.1) pris.push([k * 15, e, perdu.toFixed(2)]);
  }
  expect(pris).toEqual([]);
});
