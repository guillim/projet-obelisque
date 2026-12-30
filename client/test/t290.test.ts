// T290 : quand un objet tient la caméra, ou la remplit plus que le cadre, tout ce qui est devant le joueur s'ouvre.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DEVANT, OCCULTE, envahit, etatDevant, obstrue, partDevant, regarderDevant, type Vue } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { SOLIDS, type SolidShape } from '@shared/world';
import { STAGE } from '@shared/concert';
import { WALKER_R } from '@shared/walker';
import { poserFestival } from '@shared/festival';
import { CAM_LARGE } from '../src/tuning';

// T1120 : ces règles ne dépendent pas du recul ; leurs cas sont mesurés dans la vue large (trottinette, neige, cube), celle de tous avant T1120
const foot = { camDist: CAM_LARGE.dist, camHeight: CAM_LARGE.height };

const L = 1334, H = 594;
const camera = new THREE.PerspectiveCamera(60, L / H, 0.5, 1600), p = new THREE.Vector3();
/** La caméra du jeu à pied : celle de src/tuning.ts. Rend la vue et la profondeur du dos du joueur. */
function poser(x: number, y: number, h: number) {
  const c = { x: x - foot.camDist * Math.cos(h), y: y - foot.camDist * Math.sin(h), z: foot.camHeight };
  camera.position.set(c.x, c.z, -c.y); camera.lookAt(x + 2 * Math.cos(h), 1.5, -(y + 2 * Math.sin(h))); camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements, axe = (i: number, s: number) => ({ x: s * e[i], y: -s * e[i + 2], z: s * e[i + 1] });
  const vue: Vue = { f: axe(8, -1), r: axe(0, 1), u: axe(4, 1), tx: 1 / camera.projectionMatrix.elements[0], ty: 1 / camera.projectionMatrix.elements[5] };
  return { c, vue, loin: -p.set(x, 0.9, -y).applyMatrix4(camera.matrixWorldInverse).z - 0.21 };
}
const vu = (x: number, y: number, h: number, listes: readonly (readonly SolidShape[])[] = [SOLIDS], tenu = false) => { const v = poser(x, y, h); return envahit(v.c, v.vue, v.loin, listes, tenu) || obstrue(v.c, { x, y, z: 0 }, [0.3, 0.3], listes, tenu, true); };
/** Le joueur adossé au bord avant de la scène : il ne peut pas être plus près. */
const BORD = STAGE.y + STAGE.hh + WALKER_R;
const mur = (x: number, y: number, hw: number, hh: number, z: number): SolidShape => ({ kind: 'box', x, y, hw, hh, z, tag: 'essai' });

const MORRIS = SOLIDS.find(s => s.tag === 'morris')!;

describe('T290 — la caméra est-elle dans un objet, ou un objet la remplit-il ?', () => {
  // joueur en (0, 0) regardant vers +x : caméra en (-foot.camDist, 0)
  const C = -foot.camDist, seul = (s: SolidShape, tenu = false) => vu(0, 0, 0, [[s]], tenu);
  it('caméra dans un objet : tout s\'ouvre', () => {
    expect(seul(mur(C, 0, 2, 2, 7))).toBe(true);
    expect(seul({ kind: 'circle', x: C, y: 0, r: 2, z: 7, tag: 'essai' })).toBe(true);
  });
  it('objet large contre la caméra, ou entre elle et le joueur : tout s\'ouvre ; étroit : l\'ellipse suffit ; loin derrière : rien', () => {
    expect(seul(mur(C + 1.5, 0, 0.2, 8, 5))).toBe(true);
    // le même mur, réduit à un panneau ou à un fût : il tient dans le cadre
    expect(seul(mur(C + 1.5, 0, 0.2, 1, 5))).toBe(false);
    expect(seul({ kind: 'circle', x: C + 1, y: 0, r: 0.3, z: 9, tag: 'essai' })).toBe(false);
    // derrière le joueur, ou derrière la caméra
    expect(seul(mur(3, 0, 0.2, 8, 5))).toBe(false);
    expect(seul(mur(C - 3, 0, 0.2, 8, 5))).toBe(false);
    // plus bas que le regard : un bandeau de sol
    expect(seul(mur(C + 1.5, 0, 0.2, 8, 0.3))).toBe(false);
    expect(vu(0, 0, 0, [[]])).toBe(false);
  });
  it('T421 — tant que la caméra surplombe la scène, elle est ouverte (chanteuse comprise) ; à côté, sur la scène ou du ballon : non', () => {
    const bord = STAGE.y + STAGE.hh, vers = (y: number, tenu = false) => vu(71, y, Math.PI / 2, [SOLIDS], tenu);
    // ouverte du contact jusqu'à ce que la caméra ait passé le bord avant ; une fois ouverte, `sortie` m de plus
    for (let y = BORD; y < bord + foot.camDist - 0.02; y += 0.05) expect(vers(y), `y ${y.toFixed(2)}`).toBe(true);
    expect(vers(bord + foot.camDist + 0.02)).toBe(false); expect(vers(bord + foot.camDist + DEVANT.sortie - 0.02, true)).toBe(true); expect(vers(bord + foot.camDist + DEVANT.sortie + 0.02, true)).toBe(false);
    // debout sur la scène, ou au ballon au-dessus d'elle : elle reste
    const c = { x: 71, y: STAGE.y, z: foot.camHeight };
    expect(obstrue(c, { x: 71, y: STAGE.y + foot.camDist, z: 0 }, [0.3, 0.3], [SOLIDS], false, true)).toBe(true);
    expect(obstrue({ ...c, z: foot.camHeight + STAGE.z }, { x: 71, y: STAGE.y + 2.3, z: STAGE.z }, [0.3, 0.3], [SOLIDS], false, true)).toBe(false);
    expect(obstrue({ ...c, z: 13.9 }, { x: 71, y: STAGE.y + foot.camDist, z: 5 }, [0.3, 0.3], [SOLIDS], false, true)).toBe(false);
  });
  it('T160 — caméra au-dessus d\'un plateau qui cache le joueur : tout s\'ouvre ; plateau bas, ou caméra à côté : rien', () => {
    // plateau de 3 m de profondeur dans le dos du joueur, sous l'objectif ; sans la règle (envahit seul) il reste devant
    const plateau = (z: number) => mur(-WALKER_R - 3, 0, 3, 5, z), v = poser(0, 0, 0);
    expect(seul(plateau(1.2))).toBe(true); expect(envahit(v.c, v.vue, v.loin, [[plateau(1.2)]], false)).toBe(false);
    expect(seul(plateau(0.6))).toBe(false); expect(seul(mur(-1.5, 0, 1, 5, 1.2))).toBe(false);
  });
  it('hystérésis : ce qui est ouvert le reste un peu plus loin', () => {
    // un muret qu'on élargit, puis qu'on rétrécit : il s'ouvre plus large qu'il ne se referme, de plus de 0,2 m
    const large = (hh: number, tenu: boolean) => seul(mur(C + 1.5, 0, 0.2, hh, 5), tenu);
    let entre = 0; while (!large(entre, false)) entre += 0.02;
    let sort = entre; while (large(sort, true)) sort -= 0.02;
    expect(entre - sort).toBeGreaterThan(0.2);
  });
  it('les deux cas de la revue : devant la scène (dos à elle) et derrière le char son de nuit ; à côté, rien', () => {
    for (let x = 66.5; x <= 75.5; x += 0.5) expect(vu(x, BORD, Math.PI / 2), `scène, x ${x}`).toBe(true);
    // T160 : la caméra plus proche est dans le camion, qui sort du cadre ; une colonne Morris y tient, l'ellipse suffit
    expect(vu(54.1, -42.1, 0)).toBe(true); expect(vu(51, -40, Math.PI)).toBe(true); expect(vu(65.2, -89.5, 3.93)).toBe(true);
    expect(vu(MORRIS.x + 1.4, MORRIS.y, 0)).toBe(false); expect(vu(20, -30, Math.PI / 2)).toBe(false);
    poserFestival(true);
    try { expect(vu(40, -36, -Math.PI / 2)).toBe(true); } finally { poserFestival(false); }
    expect(vu(40, -36, -Math.PI / 2)).toBe(false);
  });
  it('marcher devant la scène, à l\'aller et au retour : une seule bascule, sans clignoter', () => {
    for (const x of [68, 71, 75]) {
      let tenu = false, bascules = 0; const seuils: number[] = [];
      const ys = Array.from({ length: 102 }, (_, i) => -68 + (BORD + 68) * i / 101);
      for (const y of [...ys, ...ys.slice().reverse()]) { const t = vu(x, y, Math.PI / 2, [SOLIDS], tenu); if (t !== tenu) { bascules++; seuils.push(y); } tenu = t; }
      expect(bascules).toBe(2);
      // au retour, la bascule est au même endroit ou plus loin de la scène
      expect(seuils[1]).toBeGreaterThanOrEqual(seuils[0] - 1e-9);
    }
  });
});

describe('T290 — à chaque image', () => {
  const image = (x: number, y: number, h: number) => { poser(x, y, h); viserSujet(x, 0, -y, 0.3, 0.3); regarderDevant(camera, 1 / 60, L, H); return etatDevant(); };
  const coin = () => partDevant(5, 5, 3);
  it('l\'ouverture entière monte en fondu jusqu\'au bord de l\'écran, puis redescend ; ailleurs, seule l\'ellipse', () => {
    expect(image(20, -30, 1.57)).toMatchObject({ envahi: false, large: 0 });
    // dos à une colonne Morris : elle tient dans le cadre, le coin de l'écran reste
    let e = image(MORRIS.x + 1.4, MORRIS.y, 0); for (let k = 0; k < 30; k++) e = image(MORRIS.x + 1.4, MORRIS.y, 0);
    expect(e).toMatchObject({ bouche: true, envahi: false, large: 0, force: 1 }); expect(coin()).toBe(0);
    let avant = e.large, pire = 0;
    for (let k = 0; k < 30; k++) { e = image(71, BORD, Math.PI / 2); pire = Math.max(pire, e.large - avant); avant = e.large; }
    expect(e).toMatchObject({ envahi: true, large: 1, force: 1 }); expect(coin()).toBe(1); expect(pire).toBeLessThanOrEqual(1 / 60 / DEVANT.monte + 1e-9);
    // rien n'est rejeté au-delà du joueur
    expect(partDevant(5, 5, 30)).toBe(0);
    for (let k = 0; k < 40; k++) { e = image(20, -30, 1.57); expect(avant - e.large).toBeLessThanOrEqual(1 / 60 / DEVANT.descend + 1e-9); avant = e.large; }
    expect(e).toMatchObject({ envahi: false, large: 0, force: 0 }); expect(coin()).toBe(0);
  });
  it('un solide posé pour la vue seule (chalet de Noël) compte', () => {
    OCCULTE.push(mur(14, -30, 2, 2, 3.2));
    try { expect(image(20, -30, 0).bouche).toBe(true); } finally { OCCULTE.length = 0; }
    for (let k = 0; k < 40; k++) image(20, -30, 0);
    expect(etatDevant().bouche).toBe(false);
  });
});

const NOEL = (import.meta as unknown as { glob: (f: string, o: object) => Record<string, string> }).glob('../src/decor/noel.ts', { query: '?raw', import: 'default', eager: true });
describe('T290 — branchement', () => {
  it('le monde de Noël pose et retire les chalets de la vue', () => {
    expect(Object.values(NOEL)[0]).toMatch(/OCCULTE\.length = 0; if \(n\)[^\n]*OCCULTE\.push/);
  });
});
