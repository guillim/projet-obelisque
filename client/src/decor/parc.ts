// T1400 : bouchon de la partie B (T1397), qui remplace ce fichier : `chargerParc` ne télécharge encore rien, `monterParc` pose une pelouse nue.
// Contrat : match/types.ts. Une panne de téléchargement se dit avec les mots de zones/zones.ts (« paquet absent (404) »), que lit
// jeu/teleport-panne.ts.
import * as THREE from 'three';
import { SITE, TERRAIN } from '@shared/match-types';
import type { ChargerParc, MonterParc } from '../match/types';
import { vcSmooth } from './outils';

export const chargerParc: ChargerParc = signal => signal.aborted ? Promise.reject(new Error('abandonné')) : Promise.resolve({ octets: 0 });

export const monterParc: MonterParc = () => {
  const groupe = new THREE.Group(), n = 14, L = TERRAIN.demiL + TERRAIN.herbe, l = TERRAIN.demil + TERRAIN.herbe;
  const g = new THREE.PlaneGeometry(2 * L, 2 * l, n, 1).rotateX(-Math.PI / 2).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color();
  // bandes de tonte : une teinte par bande, donc par groupe de six sommets
  for (let i = 0; i < p.count; i++) { t.set(Math.floor(i / 6) % 2 ? 0x4c8a3a : 0x589943).toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const sol = new THREE.Mesh(g, vcSmooth); sol.name = 'parc-pelouse'; sol.receiveShadow = true; sol.userData.devant = false;
  groupe.name = 'parc'; groupe.position.set(SITE.x, 0, -SITE.y); groupe.add(sol);
  return { groupe, ambiance() {}, filet() {}, image() {}, liberer() { g.dispose(); } };
};
