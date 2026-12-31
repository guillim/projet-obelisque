// T170 (relecture) : le monde de Noël ne crée aucun objet à chaque image (traîneau et sa traînée, matériel posé sur chacun, chevrons
// du stade, animaux, vol à bord du traîneau) ni à chaque pas (patineurs, voitures prises dans la glace). Même jauge que le festival (alloc-nuit.test.ts).
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SKIS } from '@shared/glisse';
import { traineau } from '@shared/noel';
import { objets } from './jauge-alloc';
import type { Factice } from './monde-factice';

const rien = vi.hoisted(() => () => {});
const H = vi.hoisted(() => ({ n: 0, couper: () => { H.n++; } }));
vi.hoisted(() => { (globalThis as { addEventListener?: unknown }).addEventListener ??= () => {}; });
vi.hoisted(() => {
  const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
    const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
    return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
  (globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
});
vi.mock('../src/jeu/monde', async () => (await import('./monde-factice')).mondeFactice());
vi.mock('../src/jeu/calins', () => ({ remoteVisuals: new Map([[9, { slot: 3 }]]), lulled: () => false, posing: new Map(), PEDK: (i: number) => -1000 - i }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, enEntree: () => false }));
vi.mock('../src/jeu/coups', () => ({ pedAct: [], K_ME: -2 }));
vi.mock('../src/jeu/emoticones', () => ({ mainsSelfie: [], couperSelfie: H.couper }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/foire', () => ({ setAilleurs: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : k === 'coupures' ? [] : rien) }));
vi.mock('../src/input', () => ({ look: { tapes: 0, dx: 0, dy: 0 }, touchesTenues: () => false, readStick: () => ({ x: 0, y: 0 }) }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 } }));

const M = await import('../src/jeu/monde') as unknown as Factice;
const decor = await import('../src/decor/noel');
const jeu = await import('../src/jeu/noel');
const biathlon = await import('../src/jeu/biathlon');
const patinoire = await import('../src/jeu/patinoire'), vol = await import('../src/jeu/traineau');
const { setNowMs } = await import('../src/jeu/etat');

const SEUIL = 1;   // moins d'un objet par image en moyenne, comme le festival
describe('aucune allocation par image dans le monde de Noël', () => {
  it('traineau() remplit l\'objet qu\'on lui donne, avec les mêmes valeurs', () => {
    const q = traineau(0); for (let t = 0; t < 40; t += 0.7) for (const a of [-1.4, 0, 5]) { expect(traineau(t, a, q)).toBe(q); expect(q).toEqual(traineau(t, a)); }
  });
  it('décor, matériel des patineurs, course et pas des promeneurs', () => {
    const rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer; M.scene.fog = new THREE.Fog(0xffffff, 1, 100); M.scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
    M.cars[0].s.x = 40; M.cars[0].s.y = -50;
    decor.basculerNoel(M.scene, rendu, true); jeu.entrerNoel(); jeu.chausser(SKIS);
    for (let i = 0; i < M.PED_AMB; i++) { const s = M.pedSt[i]; s.x = 53 + (i % 6); s.y = -62 + Math.floor(i / 6); }   // tous à portée : skieurs et patineurs habillés
    Object.assign(M.walker, { x: 53.5, y: -60, h: 0 }); M.camera.position.set(53.5, 3, 66); M.camera.lookAt(53.5, 1, 40); M.camera.updateMatrixWorld();
Object.assign((M as unknown as { body: object }).body, { classList: { add: rien, remove: rien }, dataset: {} });
    let t = 0; const pose = { x: 0, y: 0, h: 0, phase: 0, speed: 2 };
    const l: [string, () => void][] = [
      ['neige, guirlandes et traîneau', () => decor.majNoel(t, M.camera)],
      ['animaux et boîte à musique', () => patinoire.imagePatinoire(t)],
      ['matériel', () => { for (let i = -1; i < M.PED_AMB; i++) { pose.x = pose.y = pose.h = 0; jeu.poseGlisse(i, pose as never); } jeu.renderNoel(false); }],
      ['pas du jeu', () => { M.pedGo.fill(null); jeu.patiner(); jeu.retenir(); jeu.pasGlisse(); jeu.presGelee(); vol.pasTraineau(); }],
      ['à bord du traîneau', () => { vol.monterTraineau(); vol.pasTraineau(); vol.poseTraineau(pose as never); vol.vueTraineau(1 / 60); }],
    ];
    for (const [nom, f] of l) { const o = objets(() => { t += 1 / 60; setNowMs(t * 1000); f(); }, 200); console.log(`${nom} : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`); expect.soft(o.parAppel, nom).toBeLessThan(SEUIL); }
    const outils = jeu.etatGlisse().outils as Record<string, number>; for (const k of ['noel-ski', 'noel-baton', 'noel-patin', 'noel-bonnet', 'noel-gangue']) expect(outils[k], k).toBeGreaterThan(0);   // témoin : tout a bien été posé
  });
  it('course : l’affichage ne cherche plus ses nœuds et ne recompose le classement que quatre fois par seconde', async () => {
    const S = await import('../src/jeu/stade'), vu = { cherche: 0, ecrit: 0 };
    const noeud = (): Record<string, unknown> => { const n: Record<string, unknown> = { style: {}, dataset: {}, textContent: '', childElementCount: 0, classList: { add: rien, remove: rien, toggle: rien, contains: () => false }, append: rien, addEventListener: rien }; let h = ''; Object.defineProperty(n, 'innerHTML', { get: () => h, set: (v: string) => { h = v; vu.ecrit++; } }); n.getContext = () => null; n.querySelector = () => { vu.cherche++; return noeud(); }; return n; };
    const doc = (globalThis as { document: unknown }).document;
    Object.assign((M as unknown as { body: object }).body, { classList: { add: rien, remove: rien, toggle: rien } });
    (globalThis as { document: unknown }).document = { createElement: noeud, head: { append: rien }, body: { append: rien } };
    try {
      setNowMs(1000); Object.assign(M.walker, { x: 19.2, y: 0, h: 1.57 }); S.lancer(3); expect(S.enCourseStade()).toBe(true);
      let t = 1000; const image = () => { t += 1000 / 60; setNowMs(t); S.pasStade(); S.hudStade(); };
      for (let i = 0; i < 360; i++) image();
      const cherche = vu.cherche; vu.ecrit = 0; for (let i = 0; i < 240; i++) image();
      expect(vu.cherche).toBe(cherche); expect(vu.ecrit).toBeGreaterThan(8); expect(vu.ecrit).toBeLessThan(20);
    } finally { S.abandonnerStade(); (globalThis as { document: unknown }).document = doc; }
  });
  it('carabine épaulée, le selfie en cours est coupé à chaque pas ; baissée, non', () => {
    H.n = 0; biathlon.stepBiathlon(); expect(H.n).toBe(0); biathlon.T.on = true; biathlon.stepBiathlon(); expect(H.n).toBe(1); biathlon.T.on = false;
  });
});
