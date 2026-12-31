// B234 (T118) : comme alloc-nuit.test.ts, où la jauge a son témoin ; le festival entier, le plus long, à part (T768).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DRONES, SPECTACLE } from '@shared/drones';
import { construireFestival } from '../src/decor/festival';
import { objets } from './jauge-alloc';

// Seuil : moins d'un objet par image en moyenne (le profileur et le banc en créent quelques-uns par série, pas par appel).
const SEUIL = 1;

// B480 : le plus long des essais. La jauge relève chaque nombre mis en boîte (54 000 par image du festival, 5,4 millions en tout) :
// 20 s de calcul seule, plus de 60 s quand d'autres essais prennent les cœurs. Le seuil, lui, ne dépend pas du temps,
// et le délai commun (vitest.config.ts) n'est qu'un garde-fou.
describe('aucune allocation par image (B234)', () => {
  it('bras, feu, vélos et drones du festival, près de la pieuvre', () => {
    const lanternes = new THREE.BufferGeometry();
    lanternes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DRONES * 3), 3)); lanternes.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DRONES * 3), 3));
    const gen = construireFestival(lanternes, 0); let r = gen.next(); while (!r.done) r = gen.next();
    const f = r.value, cam = new THREE.Vector3(30, 3, 78); let t = SPECTACLE.debut + SPECTACLE.assemble + 3;
    const o = objets(() => { t += 1 / 60; f.maj(t, cam); });
    console.log(`festival : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
  });
});
