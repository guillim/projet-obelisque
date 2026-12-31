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
beforeAll(async () => { for (const n of ['esplanade', 'invalides']) { const q = await charger(n, true, n === 'invalides' && process.env.T789_PAQUET && { fichier: process.env.T789_PAQUET, version: Number(process.env.T789_VERSION) }); sims[n] = monter(q.cat, q.paquet).sim; } }, 60_000);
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

// B1262 : le mur du fond avance de 1,2 m au milieu des longues galeries ; T789_PAQUET=<invalides-v8.txt> T789_VERSION=8 : on y bute, l'essai rougit
it('galeries de la cour : en longeant le mur du fond de tout près, on glisse le long de l\'avancée sans s\'arrêter', () => {
  ouvrir('esplanade'); ouvrir('invalides');
  const jeu = (x, y) => [-200 + 0.36488 * y - 0.93106 * x, -965 - 0.93106 * y - 0.36488 * x], arrets = [];
  for (const cote of [-1, 1]) for (const sens of [1, -1]) for (const x of [35.5, 35.2, 34.9, 34.6, 34.3]) {
    const [x0, y0] = jeu(cote * x, 219.8 - sens * 16), [x1, y1] = jeu(cote * x, 219.8 + sens * 16), l = Math.hypot(x1 - x0, y1 - y0), nx = (x1 - x0) / l, ny = (y1 - y0) / l;
    const w = makeWalker(x0, y0, Math.atan2(ny, nx)); let lent = 0, pire = 0;
    for (let i = 0; i < 60 + 28 * 60 / DEFAULT_WALKER.speed; i++) {
      const avant = [w.x, w.y]; stepWalker(w, nx, ny, DEFAULT_WALKER, [], DT); pushFromProps(PROPS, w, WALKER_R);
      lent = i > 30 && Math.hypot(w.x - avant[0], w.y - avant[1]) < 0.3 * DEFAULT_WALKER.speed * DT ? lent + DT : 0; pire = Math.max(pire, lent);
    }
    if (pire > 0.1 || (w.x - x0) * nx + (w.y - y0) * ny < 24) arrets.push([cote, sens, x, pire.toFixed(2)]);
  }
  expect(arrets).toEqual([]);
});
