// T1400 : le match dans le jeu entier, chargé sans navigateur (faux-page.ts) : rien au chargement, on entre, une panne laisse à Paris, la croix rend
// Paris exactement comme il était.
import './faux-page';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Lot } from '../src/personnages/lots';
import * as THREE from 'three';
import { passerEntree } from '@shared/match';
import { N_J, PHASE, SITE, TERRAIN } from '@shared/match-types';
import { versNord } from '../src/jeu/carte-plan';
import type { Hote } from '../src/jeu/teleport-plan';
import { chargerPaquet } from './banc-tenue';

const faux = vi.hoisted(() => ({ charger: null as null | ((s: AbortSignal, a: (n: number) => void) => Promise<{ octets: number }>), attendre: 0, envoyes: [] as Record<string, unknown>[], relances: 0 }));
vi.mock('../src/decor/parc', async vrai => {
  const P = await vrai<typeof import('../src/decor/parc')>();
  // sans réseau : le vrai paquet, lu sur le disque par la même lecture
  const duDisque = async (_s: AbortSignal, avance: (n: number) => void) => { const t = readFileSync(new URL(`../public/match/${P.PARC.FICHIER}`, import.meta.url), 'latin1'); avance(t.length); return P.lireParc(t); };
  return { chargerParc: (...a: Parameters<typeof P.chargerParc>) => (faux.charger ?? duDisque)(...a), monterParc: (...a: Parameters<typeof P.monterParc>) => faux.attendre-- > 0 ? null : P.monterParc(...a) };
});
// Paris vit encore pendant le montage du stade, tranche par tranche (les cœurs d’un couple, par exemple) : ce qu'il était se lit juste avant qu'on le cache, pas avant le chargement
const lu = vi.hoisted(() => ({ avant: () => {}, pendant: () => {} }));
vi.mock('../src/jeu/match-paris', async vrai => { const P = await vrai<typeof import('../src/jeu/match-paris')>(); return { ...P, cacherParis: (...a: Parameters<typeof P.cacherParis>) => { lu.avant(); P.cacherParis(...a); }, balayer: () => { lu.pendant(); P.balayer(); } }; });
vi.mock('../src/net', async vrai => ({ ...await vrai<typeof import('../src/net')>(), sendState: (o: Record<string, unknown>) => { faux.envoyes.push(o); } }));
vi.mock('../src/jeu/records', async vrai => { const R = await vrai<typeof import('../src/jeu/records')>(); return { ...R, envois: { ...R.envois, relancer: () => { faux.relances++; } } }; });

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step, netSend } = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu'), etat = await import('../src/jeu/etat');
const { sauter, butSous } = await import('../src/jeu/teleport-plan'), { hoteMatch, quitterMatch, fermerMatch } = await import('../src/jeu/match-entree');
const { PARC, lieux } = await import('../src/jeu/carte-plan'), { enMatch, leMatch } = await import('../src/jeu/match-etat'), { net } = await import('../src/net');
const { messagePanne } = await import('../src/jeu/teleport-panne');

let now = 10_000, tracees = 0;
const boucle = () => { etat.setNowMs(now += 1000 / 60); step(); render(1, 1 / 60); };
M.renderer.render = () => { tracees++; };
// la boucle du jeu tourne à chaque image demandée, comme dans la page
globalThis.requestAnimationFrame = ((f: () => void) => setTimeout(() => { boucle(); f(); }, 0)) as never;

const journal: string[] = [], poses: unknown[] = [];
const HOTE: Hote = {
  refuse: () => false, noir: async on => { journal.push(`noir ${on ? 1 : 0}${enMatch() ? ' match' : ''}`); },
  geler: on => { etat.setVerrou(on); etat.setAbri(on); }, ici: () => ({ x: M.walker.x, y: M.walker.y, h: M.walker.h }), depart: () => ({ x: 0, y: 0, h: 0 }),
  descendre() {}, charger: async () => { throw new Error('Paris ne se recharge pas'); }, arrivee: () => null, poser: p => { poses.push(p); }, annuler() {},
};
const but = () => butSous({ e: PARC.p[0], n: PARC.p[1], x: 0, y: 0, k: 1, L: lieux([]), poses: [{ nom: PARC, x: 0, y: 0, w: 0, c: 1, r: [0, 0] }] }, [], 0)!;
const entrer = (octets: number[] = []) => sauter(hoteMatch(HOTE, n => octets.push(n)), but());
const duMatch = () => { const l: string[] = []; M.scene.traverse(o => { if (/^(parc|match)/.test(o.name)) l.push(o.name); }); return l; };
const vus = () => new Map(M.scene.children.map(o => [o, o.visible]));
const camera = () => [M.camera.fov, ...M.camera.projectionMatrix.elements];
const marcheur = () => JSON.stringify([M.walker, M.cars.map(c => c.s)]);

beforeAll(async () => { M.world.hater(); await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true); for (let i = 0; i < 3; i++) boucle(); }, 120_000);

describe('le match au Parc des Princes', () => {
  it('au chargement de la page : aucun objet du match, et la ville tourne', () => {
    expect(duMatch()).toEqual([]); expect([enMatch(), leMatch()]).toEqual([false, null]);
  });
  it('le point de la carte mène au terrain, pas à un lieu de Paris', () => {
    expect(but()).toEqual({ t: 'Parc des Princes', x: SITE.x, y: SITE.y, h: 0, porte: true, loin: 4, match: true });
    expect(versNord(SITE.x, SITE.y)).not.toEqual(PARC.p);
  });
  it.each([
    ['paquet absent (404)', 'absent'], ['Failed to fetch', 'reseau'], ['plan illisible', 'autre'],
  ])('téléchargement raté (%s) : on reste où l\'on est, et la raison se dit', async (raison, quoi) => {
    faux.charger = () => Promise.reject(new Error(raison));
    const avant = vus(), cam = camera(), moi = marcheur(), p = await entrer(); faux.charger = null;
    expect(p).toMatchObject({ quoi }); expect(messagePanne(p as never).length).toBeGreaterThan(10);
    expect([enMatch(), duMatch(), camera(), poses, etat.verrou, etat.abri, marcheur()]).toEqual([false, [], cam, [], false, false, moi]);
    for (const [o, v] of avant) expect([o.name, o.visible]).toEqual([o.name, v]);
  });
  it('plus un octet pendant vingt secondes : abandonné, dit comme un réseau lent', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let coupe = false; faux.charger = (s, avance) => { avance(5000); s.addEventListener('abort', () => { coupe = true; }); return new Promise(() => {}); };
    const p = entrer(); await vi.advanceTimersByTimeAsync(19_000); expect(coupe).toBe(false);
    await vi.advanceTimersByTimeAsync(2000); vi.useRealTimers(); faux.charger = null;
    expect([coupe, await p]).toMatchObject([true, { quoi: 'lent' }]); expect(enMatch()).toBe(false);
  });
  it('on entre : Paris caché, 22 joueurs en place, le ballon roule, le marcheur n\'a pas bougé', async () => {
    faux.attendre = 3; journal.length = 0; const moi = marcheur(), t0 = tracees;
    expect(await entrer()).toBe('ok');
    // l'écran ne s'éclaire qu'une fois le stade tracé
    expect(journal).toEqual(['noir 1', 'noir 0 match']); expect(tracees - t0).toBeGreaterThan(1);
    expect([enMatch(), etat.verrou, etat.abri]).toEqual([true, true, true]); for (const n of ['match-ballon', 'match-marques', 'parc', 'parc-pelouse']) expect(duMatch()).toContain(n);
    const m = leMatch()!, b = m.balle; expect(m.phase).toBe(PHASE.entree);
    // d'un toucher, on passe l'entrée : au coup d'envoi, chacun dans son camp, le ballon au rond central
    passerEntree(m); for (let i = 0; i < 20; i++) boucle();
    expect(m.phase).toBe(PHASE.engagement); expect([b.x, b.y].map(v => Math.abs(v) < 1)).toEqual([true, true]);
    for (let i = 0; i < N_J; i++) { const s = i < 11 ? -1 : 1; expect(m.x[i] * s, `joueur ${i}`).toBeGreaterThan(-1.5); expect(Math.abs(m.y[i])).toBeLessThan(TERRAIN.demil); for (let k = 0; k < i; k++) expect(Math.hypot(m.x[i] - m.x[k], m.y[i] - m.y[k])).toBeGreaterThan(0.5); }
    // tout Paris caché, mais pas les noms et numéros, que match/corps.ts ajoute après l'entrée
    const restent = M.scene.children.filter(o => o.visible && !(o as THREE.Light).isLight && o.userData.corps !== true).map(o => o.name).sort();
    expect(restent).toEqual(['ciel', 'match-ballon', 'match-dos', 'match-marques', 'match-ombres', 'parc']);
    // le ballon part quand on joue : au plus tard après l'attente de l'engagement
    for (let i = 0; i < 60 * 7; i++) boucle(); expect(m.phase).not.toBe(PHASE.engagement);
    expect(marcheur()).toBe(moi);
  });
  it('en ligne : debout et absent là où l\'on était, aucune voiture envoyée', () => {
    // un corps en l'air partirait tel quel de Paris (`myState`)
    M.meBody.z = 0.7; net.online = true; M.cars[1].touched = now + 1e6; faux.envoyes.length = 0; netSend(); net.online = false; M.cars[1].touched = 0; M.meBody.z = 0;
    expect(faux.envoyes).toEqual([{ m: 0, x: M.walker.x, y: M.walker.y, h: M.walker.h, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 }]);
  });
  it('la croix : chaque objet, la caméra et les commandes comme avant ; ce qui s\'est allumé entre-temps l\'est, et l\'on peut revenir', async () => {
    fermerMatch(); const corps = [...vus()].filter(([o]) => o.userData.corps === true), cam = camera(), ciel = M.scene.getObjectByName('ciel')!.position.clone();
    for (let tour = 0; tour < 2; tour++) {
      // les maillages des personnes appartiennent à la foule, pas à match-paris.ts : ils reviennent à leur état d'avant l'entrée
      let lectures = 0, avant = new Map<THREE.Object3D, boolean>(); lu.avant = () => { lectures++; avant = new Map([...vus()].filter(([o]) => o.userData.corps !== true)); };
      // le décor suit la caméra du match (world.update) : une version de loin de Paris peut s'y allumer, et le reste à la sortie jusqu'à l'image suivante
      const allumes = new Set<THREE.Object3D>(); lu.pendant = () => { for (const [o, v] of avant) if (!v && o.visible) allumes.add(o); };
      journal.length = faux.relances = 0; expect(await entrer()).toBe('ok'); lu.avant = () => {}; expect(lectures).toBe(1);
      expect([...avant.values()].filter(v => !v).length, 'des objets déjà cachés, pour qu\'un simple « tout rallumer » se voie').toBeGreaterThan(1); expect([...avant.values()].filter(v => v).length).toBeGreaterThan(10);
      const tard = new THREE.Group(), cache = [...avant].find(([, v]) => !v)![0];
      M.scene.add(tard); cache.visible = true; boucle(); expect([tard.visible, cache.visible]).toEqual([false, false]);
      // deux touchers de suite : une seule sortie ; rien ne trace la ville entre la sortie et la lecture
      const rAF = globalThis.requestAnimationFrame; globalThis.requestAnimationFrame = ((f: () => void) => setTimeout(f, 0)) as never;
      await Promise.all([quitterMatch(), quitterMatch()]); globalThis.requestAnimationFrame = rAF; lu.pendant = () => {}; allumes.delete(cache);
      expect([tard.visible, cache.visible]).toEqual([true, true]); M.scene.remove(tard); cache.visible = false;
      // un lot de la foule suit la dernière image tracée (`compter`) : depuis T1455 un seul joueur a le corps à cheveux longs, et il n'est pas toujours parmi les proches
      for (const [o, v] of [...avant, ...corps]) expect([o.type, o.name, o.visible]).toEqual([o.type, o.name, o instanceof Lot ? Array.from((o as unknown as { inst: ArrayLike<number> }).inst).some(n => n > 0) : v || allumes.has(o)]);
      expect([enMatch(), etat.verrou, etat.abri, duMatch(), camera(), faux.relances]).toEqual([false, false, false, [], cam, 1]);
      expect(M.scene.getObjectByName('ciel')!.position).toEqual(ciel); expect(journal).toEqual(['noir 1', 'noir 0 match', 'noir 1 match', 'noir 0']);
      boucle(); expect([...allumes].filter(o => o.visible).map(o => o.name), 'Paris les a éteints avant de tracer').toEqual([]);
    }
  });
  it('fermerMatch (remise.ts, entre deux captures) : ferme le match sans attendre', async () => {
    await entrer(); expect(enMatch()).toBe(true); fermerMatch(); expect([enMatch(), duMatch()]).toEqual([false, []]);
  });
});

// Le match arrête `step` et `render` : une garde de la course (`enGp`) lue ailleurs doit donc aussi penser au match, ou dire pourquoi non.
describe('les autres gardes `enGp()`', () => {
  const SRC = import.meta.glob('../src/jeu/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const REVUS: Record<string, string> = {
    gp: 'la course elle-même', rendu: 'render() s\'arrête à sa première ligne', 'vie-zones': 'appelé par step() et render()', garees: 'appelé par step() et render()',
    souvenir: 'le marcheur ne bouge pas : le carnet garde sa place', reseau: 'les autres joueurs avancent, cachés',
  };
  it('chaque fichier lit aussi `enMatch()`, ou figure ici avec sa raison', () => {
    const lus = Object.entries(SRC).filter(([, s]) => /\benGp\(\)/.test(s)).map(([p, s]) => [p.slice(11, -3), /\benMatch\(\)/.test(s)] as const);
    expect(lus.length).toBeGreaterThan(5); expect(lus.filter(([f, ok]) => !ok && !REVUS[f]).map(([f]) => f)).toEqual([]);
    for (const f of Object.keys(REVUS)) expect(lus.map(l => l[0]), f).toContain(f);
  });
});
