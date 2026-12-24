// B234 (T118) : le festival de nuit et le dragon de drones n'allouent rien à chaque image. Mesure du tas de V8 autour d'une
// série d'appels ; la jauge est d'abord vérifiée sur une fonction qui alloue (le test peut échouer).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { drones, DRONES, SPECTACLE } from '@shared/drones';
import { ondule, posVelo, surBoucle, VELOS, BOUCLES, longueurBoucle } from '@shared/festival';
import { construireFestival } from '../src/decor/festival';
import { objets } from './jauge-alloc';

// Seuil : moins d'un objet par image en moyenne (le profileur et le banc en créent quelques-uns par série, pas par appel).
const SEUIL = 1;
const puits: unknown[] = [];

// B480 : le plus long des essais. La jauge relève chaque nombre mis en boîte (54 000 par image du festival, 5,4 millions en tout) :
// 20 s de calcul seule, plus de 60 s quand d'autres essais prennent les cœurs. Le seuil, lui, ne dépend pas du temps,
// et le délai commun (vitest.config.ts) n'est qu'un garde-fou.
describe('aucune allocation par image (B234)', () => {
  it('la jauge voit une fonction qui alloue', () => {
    const o = objets(() => { for (let i = 0; i < 100; i++) puits[i] = [i, i + 1.5, i + 2]; });
    console.log(`témoin : ${o.parAppel.toFixed(1)} objets par appel pour 100 tableaux de trois nombres (${o.ou})`);
    expect(o.parAppel).toBeGreaterThan(95); expect(o.parAppel).toBeLessThan(210);
  });
  it('le dragon de drones pendant le spectacle', () => {
    const pos = new Float32Array(DRONES * 3), col = new Float32Array(DRONES * 3); let t = SPECTACLE.debut + SPECTACLE.assemble + 3;
    expect(drones(t, pos, col)).toBe(true);
    const o = objets(() => { t += 1 / 60; drones(t, pos, col); });
    console.log(`drones : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
  });
  it('bras, feu, vélos et drones du festival, près de la pieuvre', () => {
    const lanternes = new THREE.BufferGeometry();
    lanternes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DRONES * 3), 3)); lanternes.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DRONES * 3), 3));
    const gen = construireFestival(lanternes, 0); let r = gen.next(); while (!r.done) r = gen.next();
    const f = r.value, cam = new THREE.Vector3(30, 3, 78); let t = SPECTACLE.debut + SPECTACLE.assemble + 3;
    const o = objets(() => { t += 1 / 60; f.maj(t, cam); });
    console.log(`festival : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
  });
  it('les résultats réutilisés valent les résultats neufs', () => {
    const p = { x: 0, y: 0, h: 0 }, q = { cap: 0, el: 0 };
    for (let b = 0; b < BOUCLES.length; b++) for (let s = -30; s < longueurBoucle(b) + 30; s += 0.73) expect(surBoucle(b, s, p)).toEqual(surBoucle(b, s));
    for (const v of VELOS) for (const t of [0, 7.3, 191]) { expect(posVelo(v, t, p)).toEqual(posVelo(v, t)); expect(posVelo(v, t, p)).toBe(p); }
    expect(ondule(3, 0.6, 12.5, q)).toEqual(ondule(3, 0.6, 12.5)); expect(q.cap).not.toBe(0);
  });
});
