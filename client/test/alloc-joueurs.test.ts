// B421 : une image ne crée ni objet de pose par autre joueur ou par promeneur, ni objet par autre joueur dans le pas
// (jeu/pas.ts). Le jeu entier est chargé sans navigateur (faux-page.ts) ; les autres joueurs sont donnés à la place du réseau.
import './faux-page';
import { describe, expect, it, vi } from 'vitest';
import { objets } from './jauge-alloc';

const R = vi.hoisted(() => ({ liste: [] as unknown[] }));
vi.mock('../src/net', async original => ({ ...await original<object>(), sampleRemotes: () => R.liste }));
// Math.hypot crée un tableau à chaque appel dans Node 22 (la version de GitHub), pas dans Node 24 : imité ici
Math.hypot = (...v: number[]) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; return Math.sqrt(s); };

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step } = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu');
const { syncNet } = await import('../src/jeu/reseau'), { remoteVisuals } = await import('../src/jeu/calins'), { net } = await import('../src/net'), etat = await import('../src/jeu/etat');
// rien n'est dessiné ici : seule la préparation de l'image est mesurée
M.renderer.render = () => {};

let now = 10_000;
const image = () => { now += 1000 / 60; etat.setNowMs(now); syncNet(now); step(); render(0.5, 1 / 60); };
function joueurs(n: number): void {
  net.online = true; net.id = 1; net.roster.clear();
  R.liste.length = 0;
  for (let i = 0; i < n; i++) {
    const id = 100 + i, x = M.walker.x + 3 + (i % 8), y = M.walker.y + 3 + Math.floor(i / 8);
    net.roster.set(id, { name: 'J' + i, color: 0x336699, pf: i % 5 });
    R.liste.push({ id, x, y, h: 0.3, m: 0, tilt: 0, z: 0, fy: 0, bh: 0, v: 0, s: 0 });
  }
  for (let i = 0; i < 30; i++) image();
  expect(remoteVisuals.size).toBe(n);
}
/** Pose demandée pour chaque place pendant une image. */
function poses(): Map<number, object> {
  const vu = new Map<number, object>(), pose = M.people.pose;
  M.people.pose = (i, q, t) => { vu.set(i, q); pose.call(M.people, i, q, t); };
  image(); M.people.pose = pose;
  return vu;
}
// B421_MESURE=1 : affiche les totaux par image, sur la mesure longue (100 images après 400 d'échauffement) des chiffres de PROGRESS ; les
// totaux dépendent de l'échauffement, les pentes jugées non : la courte suffit à l'essai
const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.B421_MESURE, [N, CHAUFFE] = MESURE ? [100, 400] : [30, 150];
const mesure = () => ({ pas: objets(() => { etat.setNowMs(now += 1000 / 60); step(); }, N, CHAUFFE), rendu: objets(() => { etat.setNowMs(now += 1000 / 60); render(0.5, 1 / 60); }, N, CHAUFFE) });

describe('B421 : aucun objet de pose par image', () => {
  it('chaque place reçoit le même objet de pose d’une image à l’autre, sans reste de l’image précédente', () => {
    joueurs(47);
    // les places des promeneurs, la mienne et celles des autres (au-delà : la chanteuse et les spectateurs, de concert.ts)
    const gens = () => new Map([...poses()].filter(([i]) => i < M.SLOT_SINGER)), a = gens(), b = gens();
    expect(a.size).toBeGreaterThan(47 + 20);

    expect([...b].filter(([i, q]) => a.get(i) !== q).map(([i]) => i)).toEqual([]);
    // deux places n'ont jamais le même objet
    expect(new Set(a.values()).size).toBe(a.size);
    // un champ posé à une image (un geste, un maintien) ne reste pas à la suivante
    for (const q of b.values()) Object.assign(q, { act: 7, actT: 1, emo: 2, batte: true, ax: 1, huddle: 1 });
    for (const q of gens().values()) { const p = q as Record<string, unknown>; expect([p.act, p.emo, p.batte, p.ax]).toEqual([undefined, undefined, undefined, undefined]); }
  });
  it('allocations par image avec 1 et 47 autres joueurs', () => {
    joueurs(1); const un = mesure();
    joueurs(47); const plein = mesure();
    // ce que créent les fonctions du jeu qui parcourent les autres joueurs, par autre joueur et par image ou par pas (le reste, les
    // couches de pose et la foule, bouge avec la scène) : un seul objet par joueur ferait 1
    const somme = (m: { par: Map<string, number> }, noms: string[]) => noms.reduce((t, k) => t + (m.par.get(k) ?? 0), 0);
    const PAS = ['step', 'eviter'], RENDU = ['renderRemotes', 'classer', 'retirerAbsent', 'render'];
    const pente = (p: 'pas' | 'rendu', noms: string[]) => (somme(plein[p], noms) - somme(un[p], noms)) / 46;
    if (MESURE) console.log('TOTAUX', un.pas.parAppel + un.rendu.parAppel, plein.pas.parAppel + plein.rendu.parAppel, 'par autre joueur', pente('pas', PAS), pente('rendu', RENDU));
    expect(pente('pas', PAS)).toBeLessThan(0.3);
    expect(pente('rendu', RENDU)).toBeLessThan(0.3);
  });
});
