// T160 : la caméra plus proche et plus basse, à pied et au volant. Le cadrage est mesuré à l'écran, avec les fonctions que lit le jeu
// (`cadrePied`, `cadreAuto` de src/tuning.ts) : chaque borne échoue avec les distances d'avant (6 / 2,9 et 8,6 / 3,7 m).
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cadreAuto, cadrePied, cam, foot, type Cadre } from '../src/tuning';
import { BAL_TOP } from '@shared/balloon';

const RENDU = Object.values((import.meta as unknown as { glob: (f: string, o: object) => Record<string, string> }).glob('../src/jeu/rendu.ts', { query: '?raw', import: 'default', eager: true }))[0];
const PAGE = Object.values((import.meta as unknown as { glob: (f: string, o: object) => Record<string, string> }).glob('../index.html', { query: '?raw', import: 'default', eager: true }))[0];
const camera = new THREE.PerspectiveCamera(cam.fov, 844 / 390, 0.5, 1600), p = new THREE.Vector3();
/** Hauteur à l'écran (0 en bas, 1 en haut) d'un point à `x` m devant le sujet et `z` m du sol ; regard posé comme dans jeu/rendu.ts. */
const ecran = (c: Cadre, regard: [number, number], x: number, z: number) => { camera.position.set(-c.recul, c.haut, 0); camera.lookAt(regard[0], regard[1], 0); camera.updateMatrixWorld(); return p.set(x, z, 0).project(camera).y / 2 + 0.5; };
const copie = (c: Cadre) => ({ ...c }), PIED: [number, number] = [2, 1.5], AUTO: [number, number] = [cam.lookAhead, 1.1];
const taille = () => { const c = copie(cadrePied(0, 0, 0)); return ecran(c, PIED, 0, 1.75) - ecran(c, PIED, 0, 0); };

describe('T160 : cadrage', () => {
  const avant = { ...foot }, avantAuto = { ...cam };
  afterEach(() => { Object.assign(foot, avant); Object.assign(cam, avantAuto); });

  it('à pied, le héros (1,75 m) fait 31 % de la hauteur de l\'écran ; 24 % avec la caméra d\'avant (témoin)', () => {
    expect(taille()).toBeGreaterThan(0.295); expect(taille()).toBeLessThan(0.325);
    Object.assign(foot, { camDist: 6, camHeight: 2.9 }); expect(taille()).toBeLessThan(0.255);
  });
  it('à pied, il est entier à l\'écran, et on voit au-dessus de lui le buste de qui est à portée de poing', () => {
    const c = copie(cadrePied(0, 0, 0)); expect(ecran(c, PIED, 0, 0)).toBeGreaterThan(0.12); expect(ecran(c, PIED, 0, 1.75)).toBeLessThan(0.6);
    // à 1,4 m devant (la portée du poing), la ligne qui rase sa tête passe sous 1,6 m : la tête de l'autre dépasse
    expect(c.haut - (c.haut - 1.75) * (c.recul + 1.4) / c.recul).toBeLessThan(1.6);
  });
  it('au volant, l\'arrière de la voiture (1,6 m de haut, 2,3 m derrière son centre) grandit d\'au moins un cinquième à l\'écran ; témoin : les distances d\'avant', () => {
    const dos = () => { const c = copie(cadreAuto(0, false)); return ecran(c, AUTO, -2.3, 1.6) - ecran(c, AUTO, -2.3, 0.2); };
    const n = dos(); Object.assign(cam, { dist: 8.6, height: 3.7 }); const v = dos();
    expect(n / v).toBeGreaterThan(1.2); expect(n).toBeGreaterThan(0.21); expect(n).toBeLessThan(0.3); expect(v).toBeLessThan(0.21);
  });
  it('au volant, roues droites, la voiture reste à plus de 5 px au-dessus du compteur de vitesse, sur les deux tailles d\'iPhone', () => {
    // haut du compteur : `base` px du bas, plus sa hauteur mesurée sur la page (38 px ; 28 px sur le petit écran, T421) ; marge basse de l'écran (barre d'accueil) : 0 ou 21 px
    const [, base, part] = PAGE.match(/#speed\{bottom:calc\((\d+)px \+ var\(--sb\) \* (\.\d+)\)/)!.map(Number);
    const seuil = +PAGE.match(/@media \(max-height:(\d+)px\)\{#speed\{font-size:17px;padding:2px 11px\}\}/)![1], haut = (h: number, sb: number) => base + part * sb + (h <= seuil ? 28.1 : 38);
    for (const h of [390, 297]) for (const v of [0, 0.5, 1]) { const c = copie(cadreAuto(v, false));
      expect(ecran(c, AUTO, -1.9, 0) * h, `pneus, ${h} px, vitesse ${v}`).toBeGreaterThan(haut(h, 21) + 5); expect(ecran(c, AUTO, -2.3, 0.3) * h, `pare-chocs, ${h} px, vitesse ${v}`).toBeGreaterThan(haut(h, 21) + 8); }
  });
  it('la moto, le scooter des neiges et le ballon tenu gardent leur cadre d\'avant', () => {
    for (const v of [0, 0.4, 1]) { const c = cadreAuto(v, true); expect(c.recul).toBeCloseTo((8.6 + v * 1.6) * 0.6, 5); expect(c.haut).toBeCloseTo(3.7 * 0.66, 2); }
    for (const z of [0, 3, BAL_TOP]) { const c = cadrePied(z, 1, 0); expect(c.recul).toBeCloseTo(6 + z * 0.5 + 1.2, 5); expect(c.haut).toBeCloseTo(2.9 + z * 1.05 + 0.5, 5); }
  });
  it('la trottinette lancée recule la caméra de 1,3 m, en continu ; le ballon pris ou lâché aussi', () => {
    expect(copie(cadrePied(0, 0, 1)).recul - copie(cadrePied(0, 0, 0)).recul).toBeCloseTo(1.3, 5);
    // `camBal` va de 0 à 1 à 2 par seconde : au plus 1/30 par pas, jamais 0,1 m de recul par pas
    expect((copie(cadrePied(0, 1, 0)).recul - copie(cadrePied(0, 0, 0)).recul) / 30).toBeLessThan(0.1);
  });
  it('le rendu lit ces deux fonctions et aucune distance de son côté', () => {
    expect(RENDU).toMatch(/recul: dist, haut \} = cadreAuto\(sp, moto\)/); expect(RENDU).toMatch(/recul: back, haut \} = cadrePied\(camLift, camBal, camTrott, GENRES\[maTrott\.genre\]\.recul\)/);
    expect(RENDU).not.toMatch(/cam\.dist|cam\.height|camDist|camHeight/);
  });
});
