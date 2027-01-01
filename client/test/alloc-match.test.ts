// T1399 : une image du match ne crée aucun objet, de la régie aux marques au sol, avec un pas de jeu ; les corps, le ballon et le stade ont
// leurs propres essais. Jauge et témoin : jauge-alloc.ts.
import './faux-page';
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { creerMatch, passerEntree } from '@shared/match';
import { PHASE, type Match } from '@shared/match-types';
import { objets, reguliers } from './jauge-alloc';

// three dessine dans une page factice : seul ce que le match écrit lui-même se mesure
vi.mock('../src/jeu/match-paris', () => ({ balayer() {}, suivreCiel() {} }));
// le manche lit aussi le clavier (input.ts, commun à tout le jeu) : deux petits tableaux par pas, que le match n'ajoute pas
vi.mock('../src/input', async vrai => { const s = { x: 1, y: 0.2 }; return { ...await vrai<typeof import('../src/input')>(), readStick: () => s }; });
const M = await import('../src/jeu/monde'), V = await import('../src/jeu/match-vue'), { monterMarques } = await import('../src/jeu/match-marques'), { monterEcran } = await import('../src/jeu/match-hud'), { ouvrirLecon } = await import('../src/jeu/match-lecon'), { fixerMatch } = await import('../src/jeu/match-etat');
M.renderer.render = () => {}; M.world.update = () => {}; M.people.commit = () => {};
const rien = () => {};

it('une image et un pas : aucun objet, en jeu, devant les visages et au ralenti', () => {
  const marques = monterMarques(), groupe = new THREE.Group(), m: Match = creerMatch(5); let fini = 0;
  monterEcran(rien); ouvrirLecon(0); fixerMatch(m);
  V.ouvrirVue({ parc: { groupe, image: rien, ambiance: rien, filet: rien, liberer: rien }, corps: { poser: rien, rendre: rien, tete: (_i: number, v: THREE.Vector3) => !!v.set(0, 1.7, 2000) }, ballon: { groupe, image: rien, liberer: rien }, marques, appris: rien, fini: () => { fini++; } } as never);
  passerEntree(m); const image = () => { V.pasDuMatch(); V.imageMatch(0.5, 1 / 60); };
  for (const [nom, prepare] of [['en jeu', rien], ['à l\'entrée', () => { m.phase = PHASE.entree; m.phaseT = 1; }], ['devant un visage', () => { m.phase = PHASE.entree; m.phaseT = 4; }], ['chez le buteur', () => { m.phase = PHASE.but; m.phaseT = 2; }], ['à la fin', () => { m.phase = PHASE.fin; m.phaseT = 2; }], ['au ralenti', () => { m.phase = PHASE.but; m.phaseT = 4; }]] as const) {
    m.nButs = 1; m.buts[0] = 9; m.butsCamp[0] = 0; const o = reguliers(() => { prepare(); image(); }, 600, 5000, 3); console.log(`match, ${nom} : ${o.parAppel.toFixed(3)} objet par image`); expect(o.parAppel, nom).toBeLessThan(0.5);
  }
  const garde: number[][] = []; expect(objets(() => { image(); garde[0] = [1, 2]; }).parAppel, 'témoin').toBeGreaterThan(0.9); expect(fini).toBe(0);
}, 120_000);
