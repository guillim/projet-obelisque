// B1140 : en course, les autres joueurs ne se voient que dans leur monoplace, jamais debout devant la cabine avec leur nom. Le jeu entier
// est chargé sans navigateur (faux-page.ts) ; les autres joueurs sont donnés à la place du réseau.
import './faux-page';
import { expect, it, vi } from 'vitest';

const R = vi.hoisted(() => ({ liste: [] as unknown[] }));
vi.mock('../src/net', async original => ({ ...await original<object>(), sampleRemotes: () => R.liste }));

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step } = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu');
const reseau = await import('../src/jeu/reseau'), { syncNet } = reseau, { remoteVisuals } = await import('../src/jeu/calins');
const { net } = await import('../src/net'), etat = await import('../src/jeu/etat'), { fixerGp, enGp } = await import('../src/jeu/gp-etat');
M.renderer.render = () => {};

// en course, seule l'image est préparée : le pas de la course demande ses lieux et sa salle d'attente
let now = 10_000;
const image = () => { now += 1000 / 60; etat.setNowMs(now); syncNet(now); if (!enGp()) step(); render(0.5, 1 / 60); };
/** Les noms affichés au-dessus des autres joueurs, encore dans la scène. */
const noms = () => [...remoteVisuals.values()].filter(rv => rv.label?.parent).length;

it('B1140 : un concurrent ne voit personne debout ni de nom ; revenu à Paris il les revoit ; coupé, plus personne', () => {
  net.online = true; net.id = 1; net.roster.clear(); R.liste.length = 0;
  for (let i = 0; i < 3; i++) {
    const id = 100 + i, x = M.walker.x + 2 + i, y = M.walker.y + 2;
    net.roster.set(id, { name: 'J' + i, color: 0x336699, pf: i });
    // ce que leur téléphone envoie pendant la course (etatAbsent, jeu/gp.ts) : debout devant la cabine
    R.liste.push({ id, x, y, h: 0.3, m: 0, car: -1, steer: 0, tilt: 0, z: 0, fy: 0, bh: 0, v: 0, s: 0 });
  }
  for (let i = 0; i < 30; i++) image();
  expect(remoteVisuals.size).toBe(3); expect(noms()).toBeGreaterThan(0);
  const places = [...remoteVisuals.values()].map(rv => rv.label).filter(Boolean);

  fixerGp(true); image();
  expect(reseau.remotes).toEqual([]); expect(remoteVisuals.size).toBe(0); expect(places.filter(l => l!.parent)).toEqual([]);

  // retour à Paris : ceux qui sont encore en course y restent vus, comme avant
  fixerGp(false); for (let i = 0; i < 3; i++) image();
  expect(remoteVisuals.size).toBe(3);

  // liaison perdue, en course puis rentré
  fixerGp(true); net.online = false; image(); fixerGp(false); image();
  expect(remoteVisuals.size).toBe(0);
});
