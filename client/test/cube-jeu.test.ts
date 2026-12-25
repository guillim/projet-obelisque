// T64d — le cube branché dans le jeu (vitest, sans navigateur). Les règles seules (cube.test.ts, techno.test.ts) ne disent pas
// qu'elles sont appelées : ici le décor du cube est construit pour de bon (ses deux maillages, une seule face dessinée : la caméra
// compte dessus), ses solides arrivent et repartent par la fonction que la nuit appelle, et les fichiers du jeu sont relus pour
// chaque appel qui le branche (comme escalade-jeu.test.ts) : retirer l'un d'eux fait échouer.
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { construireCube, horlogeCube, poserCubeNuit, quandLeCubeArrive } from '../src/decor/cube';
import { STATICS } from '../../shared/world';
import { boitesCube, cubePose, ESCALIER, poserCube } from '../../shared/cube';
import { BAR } from '../../shared/concert';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';

const lire = (f: string): string => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
afterEach(() => poserCube(false));

describe('cube : branché dans le jeu', () => {
  it('la nuit pose et retire ses solides ; qui se trouvait là est écarté avant, une seule fois', () => {
    let appels = 0, poseAuMoment = true;
    quandLeCubeArrive(() => { appels++; poseAuMoment = cubePose(); });
    const n0 = STATICS.length;
    for (let tour = 1; tour <= 2; tour++) {
      poserCubeNuit(true); poserCubeNuit(true);
      expect(appels).toBe(tour); expect(poseAuMoment).toBe(false);
      expect(STATICS.length).toBe(n0 + boitesCube().length);
      poserCubeNuit(false);
      expect(STATICS.length).toBe(n0); expect(cubePose()).toBe(false);
    }
    quandLeCubeArrive(() => {});
    const nuit = lire('decor/nuit.ts');
    expect(nuit).toMatch(/export function basculerNuit[\s\S]*?\n  poserCubeNuit\(n\);/);
    expect(nuit).toMatch(/const cube = yield\* construireCube\(\);[\s\S]{0,200}\n  const festival = yield\* construireFestival\([^\n]*, cube\);/);
    // T390 : dessiné avec les sculptures et les feux du festival, animé avec lui (vérifié sur les maillages : t390.test.ts)
    expect(lire('decor/festival.ts')).toMatch(/if \(cube\) \{ cube\.maj\(t\);/);
    // dans le jeu : promeneurs, voitures partagées et joueur sont écartés
    const jeu = lire('jeu/cube.ts');
    expect(jeu).toMatch(/quandLeCubeArrive\(\(\) => \{[\s\S]*?of peds\)[\s\S]*?of cars\)[\s\S]*?horsCube\(walker\.x, walker\.y/);
  });
  it('le décor : deux maillages, des faces dessinées d\'un seul côté, une lumière qui change avec l\'horloge et monte l\'escalier', () => {
    const g = construireCube(); let r = g.next(), morceaux = 0;
    while (!r.done) { r = g.next(); morceaux++; }
    const { objets, maj } = r.value;
    // construit par petits morceaux, comme le reste de la nuit
    expect(morceaux).toBeGreaterThanOrEqual(8);
    expect(objets.map(o => o.name)).toEqual(['cube-corps', 'cube-lumiere']);
    const [corps, lum] = objets as THREE.Mesh[];
    // la caméra entre dans le cube et voit à travers : aucune matière à deux faces (ce serait aussi un programme de plus)
    for (const o of [corps, lum]) expect((o.material as THREE.Material).side).toBe(THREE.FrontSide);
    expect(corps.geometry.getAttribute('position').count / 3).toBeGreaterThan(1000);
    const c = lum.geometry.getAttribute('color') as THREE.BufferAttribute, a = c.array as Float32Array;
    expect(lum.geometry.index!.count / 3).toBeLessThan(4000);
    const somme = () => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2]; return s; };
    for (let i = 0; i < a.length; i++) expect(Number.isFinite(a[i])).toBe(true);
    // l'horloge du jeu passe avant celle de la nuit ; d'un temps à l'autre la lumière change (une marche s'allume, une autre retombe)
    horlogeCube(100 * BAR); maj(0); const s0 = somme(), v0 = c.version, p0 = Array.from(a.subarray(0, 4000));
    horlogeCube(100 * BAR + BAR / 4); maj(0);
    expect(c.version).toBeGreaterThan(v0);
    let change = 0; for (let i = 0; i < 4000; i++) if (Math.abs(a[i] - p0[i]) > 0.02) change++;
    expect(change).toBeGreaterThan(40); expect(somme()).not.toBeCloseTo(s0, 3);
    expect(ESCALIER.marches).toBe(4);
    horlogeCube(NaN);
  });
  it('la boucle du jeu donne l\'horloge et le niveau du son à chaque image, le concert baisse, la caméra passe par la règle du cube', () => {
    const boucle = lire('jeu/boucle.ts'), audio = lire('audio.ts'), rendu = lire('jeu/rendu.ts'), jeu = lire('jeu/cube.ts'), pasJeu = lire('jeu/pas.ts');
    expect(boucle).toMatch(/\n\s+imageCube\(fs\.x, fs\.y\);[^\n]*\n\s+updateConcert\(/);
    expect(jeu).toMatch(/export function imageCube[\s\S]*?horlogeCube\(t\);[\s\S]*?baisserConcert\(kt > 0 \? sousLAutre\(kc, kt\) : 1\);[\s\S]*?majTechno\(/);
    // le volume du concert est multiplié par la part que la techno lui laisse
    expect(audio).toMatch(/export function baisserConcert\(k: number\): void \{ partConcert = k; \}/);
    expect(audio).toMatch(/export function updateConcert[\s\S]*?vol = [^\n;]*\* partConcert;/);
    expect(audio).toMatch(/export function muteAudio[\s\S]*?for \(const f of coupures\) f\(\);/);
    expect(rendu).toMatch(/cameraCube\(camera\.position, x, y, meBody\.fly\.alt \+ meBody\.z, dt\);/);
    expect(jeu).toMatch(/export function cameraCube[\s\S]*?vueCube\(x, y, z, pos\.x, -pos\.z, pos\.y\)[\s\S]*?pos\.set\(/);
    // la caméra suit la hauteur du joueur sans seuil ni saut
    expect(pasJeu).toMatch(/camLift \+= Math\.max\(-0\.25, Math\.min\(0\.25,/);
  });
});
