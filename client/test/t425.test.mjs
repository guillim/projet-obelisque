// T425 : la caméra à pied, sur toutes les poses de chaque lieu (échantillon de la mesure complète, tableau dans PROGRESS.md, T425) : rien ne
// cache le joueur, aucun immeuble ne prend l'image quand la caméra y est, le sol est partout, aucun écran dressé dans la feuille de sol.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desinscrire, zonesOuvertes } from '@shared/zones';
import { etatDevant } from '../src/decor/devant';
import { chargerLieux, mesurer, ouvrir, points, poser, voisinDe } from './lieu/cadre.mjs';

const CAPS = 8;
beforeAll(chargerLieux, 60000);
afterAll(() => { for (const z of [...zonesOuvertes()]) desinscrire(z.nom); });
/** Nombre de poses fautives sur mille, et les pires. */
function bilan(z, serre) {
  const n = { couvert: 0, dehors: 0, cache: 0, vide: 0, ecran: 0 }, pires = []; let poses = 0, o = null, avant;
  for (const [x, y] of points(z, serre, 0)) {
    const v = voisinDe(z, x, y); if (!o || v !== avant) { o = ouvrir(z, v); avant = v; }
    for (let a = 0; a < CAPS; a++) {
      poser(o, x, y, (a + 0.25) * 2 * Math.PI / CAPS); const m = mesurer(o, x, y, 14, 8), f = { couvert: m.couvert > 0.45, dehors: m.hors && m.couvert > 0.15, cache: m.cache > 0.6, vide: m.vide > 0.03, ecran: m.ecran > 0.03 };
      poses++; for (const k in f) if (f[k]) { n[k]++; if (k !== 'couvert') pires.push(`${k} ${x.toFixed(1)}, ${y.toFixed(1)}, cap ${(a + 0.25) * 360 / CAPS}`); }
    }
  }
  for (const k in n) n[k] = Math.round(n[k] / poses * 10000) / 10;
  return { poses, n, pires: pires.slice(0, 5) };
}
/** Plafonds, en poses sur mille : plus de 45 % de l'image couverte (stores de terrasse au-dessus de la tête, mur longé), et plus de 15 % par
 *  un immeuble où est la caméra ; joueur caché, sol absent, écran dressé. Entre la mesure de ce code et celle d'avant T425. */
const PLAFONDS = { royale: { couvert: 6, dehors: 1, cache: 0.6 }, tronchet: { couvert: 24, dehors: 1, cache: 0.5 }, haussmann: { couvert: 11, dehors: 1, cache: 0.5 },
  havre: { couvert: 5.5, dehors: 1, cache: 0.5 }, tuileries: { couvert: 0.5, dehors: 0, cache: 0.5 }, place: { couvert: 0.6, dehors: 5, cache: 0.5 } };
describe('T425 : la caméra à pied sur toutes les poses', () => {
  for (const z in PLAFONDS) it(z, () => {
    const b = bilan(z, 3), p = PLAFONDS[z]; expect(b.poses).toBeGreaterThan(1000);
    for (const k in b.n) expect(b.n[k], `${k} : ${b.pires.join(' ; ')}`).toBeLessThanOrEqual(p[k] ?? 0);
  }, 60000);
  it('les cas de la relecture : [lieu, x, y, cap], couvert au plus 15 %, joueur visible, ni ciel ni écran', () => {
    const faux = [];
    for (const [z, x, y, cap] of [['havre', -199.6, 1213.3, -53], ['havre', -261, 1167.8, -13], ['havre', -314.9, 1127.5, 17], ['havre', -145.3, 1253.2, -73], ['havre', -84, 1202, -143], ['havre', -98.8, 1158.4, -174],
      ['royale', -22.5, 364.3, -20], ['royale', 64, 661.5, 180], ['haussmann', 387.9, 1107.3, 14], ['havre', -51, 1057.5, 35], ['havre', -33.1, 1067, 166], ['royale', 25.5, 364, -135], ['royale', -25.5, 364, -45], ['haussmann', 387.9, 1107.3, 64],
      ['place', 16, 170.8, -90], ['place', 28, 170.8, -90], ['royale', 2.32, 494, 135]]) {
      const o = ouvrir(z, voisinDe(z, x, y)); poser(o, x, y, cap * Math.PI / 180); const m = mesurer(o, x, y);
      if (m.couvert > (x === 2.32 ? 0.35 : 0.15) || m.cache > 0.4 || m.vide > 0.01 || m.ecran > 0.01) faux.push([z, x, y, cap, JSON.stringify(m)].join(' '));
    }
    // rue Tronchet pas chargée : le trottoir nord de la Madeleine a un sol
    const o = ouvrir('royale', null); for (const x of [-28.5, 0, 28.5]) { poser(o, x, 661, -160 * Math.PI / 180); const m = mesurer(o, x, 661); if (m.vide > 0.01) faux.push(`Madeleine, ${x} : sol absent ${m.vide}`); }
    expect(faux).toEqual([]);
  });
  it('dos au pont, une barrière entre la façade ouverte et le joueur (elle n\'est pas dans les obstacles) s\'ouvre autour de lui', () => {
    const o = ouvrir('place'); poser(o, 0, -168, Math.PI / 2); expect(etatDevant()).toMatchObject({ facade: 1, force: 1, bouche: true });
    // au milieu de la place, rien ne s'ouvre
    poser(o, 20, 40, Math.PI / 2); expect(etatDevant()).toMatchObject({ facade: 0, force: 0, bouche: false });
  });
  it('le porche de la rue du Havre, traversé dans quatre directions : la façade ne bat pas', () => {
    // de (-95 ; 1153) à (-105 ; 1167), tous les 5 cm : un état dure un demi-mètre au moins
    const courts = [];
    for (const cap of [-174, -84, 6, 125.5]) { let etat = -1, depuis = -100; const o = ouvrir('havre', 'haussmann');
      for (let k = 0; k <= 344; k++) { poser(o, -95 - 10 * k / 344, 1153 + 14 * k / 344, cap * Math.PI / 180); const f = Math.round(etatDevant().facade); if (f === etat) continue; if (k - depuis < 10) courts.push(`cap ${cap}, pas ${k}`); etat = f; depuis = k; } }
    expect(courts).toEqual([]);
  });
});
