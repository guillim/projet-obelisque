// T1249 : en descendant une pente, le sol entre la caméra et le joueur est plus haut que lui ; l'ouverture du décor ne doit pas
// l'effacer (la rue Foyatier montrait le ciel sous les pieds du joueur). Une barrière au-dessus du sol s'ouvre toujours.
import { afterEach, expect, it } from 'vitest';
import * as THREE from 'three';
import { fermerZone, groundAt, ouvrirZone, type SolidShape } from '@shared/world';
import { boiteAire, zoneOuverte } from '@shared/zones';
import { partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { creerRegard, poserRegard, REGARD, solRegard, solSousCamera } from '../src/jeu/regard';

const NOM = 'pente-essai', N = 61, L = 400, H = 800;
afterEach(() => { if (zoneOuverte(NOM)) fermerZone(NOM, -2); });

it('dos à la montée : une barrière s’ouvre, le sol reste plein', () => {
  const mur: SolidShape = { kind: 'box', x: 333, y: 0, hw: 0.1, hh: 6, z: 20, tag: 'essai' };
  ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], solides: [mur], trottoirs: [],
    relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => 50 * (k % N)) } }, -2);
  // le joueur descend vers -x, la caméra derrière lui, 5 m plus haut sur la pente
  const jx = 330, cx = 335, sol = groundAt(jx, 0), camera = new THREE.PerspectiveCamera(60, L / H, 0.1, 500);
  camera.position.set(cx, groundAt(cx, 0) + 1.6, 0); camera.lookAt(jx, sol + 1, 0);
  viserSujet(jx, sol, 0, 0.3, 0.3);
  for (let i = 0; i < 90; i++) regarderDevant(camera, 1 / 60, L, H);
  const part = (x: number, haut: number) => {
    const p = new THREE.Vector3(x, groundAt(x, 0) + haut, 0), prof = -p.clone().applyMatrix4(camera.matrixWorldInverse).z; p.project(camera);
    return partDevant((p.x + 1) / 2 * L, (p.y + 1) / 2 * H, prof);
  };
  for (let x = 331; x < 334.5; x += 0.1) for (const h of [0, 0.15]) expect(part(x, h), `sol en ${x.toFixed(1)}`).toBe(0);
  expect(part(333, 3)).toBeGreaterThan(0.9);
});

/** Une terrasse à `haut` m pour x > 330, son mur de soutènement au bord, sol à 5 m devant. */
const terrasse = (haut: number) => ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], trottoirs: [],
  solides: [{ kind: 'box', x: 330.5, y: 0, hw: 0.5, hh: 30, z: 5 + haut, tag: 'zone-muret' }],
  relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => k % N > 30 ? 100 * (5 + haut) : 500) } }, -2);

it('adossé à un mur de soutènement de 9 m : la caméra reste à sa hauteur, mur et terrasse s’ouvrent devant le joueur', () => {
  terrasse(9); const jx = 329.5, cx = 334, dt = 1 / 60;
  expect(solSousCamera(jx, 0, cx, 0)).toBeLessThan(6.3);
  // et l'ouverture, d'où que regarde la caméra : à sa hauteur ordinaire, ou au-dessus de la terrasse
  for (const z of [6.9, 15.1]) {
    const camera = new THREE.PerspectiveCamera(60, L / H, 0.1, 500); camera.position.set(cx, z, 0); camera.lookAt(jx, 6, 0);
    viserSujet(jx, 5, 0, 0.3, 0.3);
    for (let i = 0; i < 90; i++) regarderDevant(camera, dt, L, H);
    // sur la ligne du regard, dans l'épaisseur du mur
    const t = (cx - 330.5) / (cx - jx), p = new THREE.Vector3(330.5, z + (5.9 - z) * t, 0), prof = -p.clone().applyMatrix4(camera.matrixWorldInverse).z; p.project(camera);
    expect(partDevant((p.x + 1) / 2 * L, (p.y + 1) / 2 * H, prof), `caméra à ${z} m`).toBeGreaterThan(0.9);
  }
});

it('la caméra suit toujours une pente en entier ; quand le joueur s’écarte du mur, elle ne monte ni ne saute', () => {
  ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], solides: [], trottoirs: [],
    relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => 80 * (k % N)) } }, -2);
  for (let x = 302; x < 350; x += 0.7) expect(solSousCamera(x, 0, x + 4.7, 0)).toBeCloseTo(groundAt(x + 4.7, 0), 6);
  fermerZone(NOM, -2); terrasse(9); let avant = solSousCamera(329.5, 0, 334, 0);
  for (let d = 0; d < 8; d += 0.05) { const h = solSousCamera(329.5 - d, 0, 334 - d, 0); expect(h).toBeLessThan(6.6); expect(Math.abs(h - avant), `à ${d.toFixed(2)} m`).toBeLessThan(0.06); avant = h; }
});

it('un escalier vu de biais ne s’ouvre pas du côté où il monte, un mur à côté du joueur ne compte pas', () => {
  const vue = (jz: number) => {
    const dt = 1 / 60, camera = new THREE.PerspectiveCamera(60, L / H, 0.1, 500); camera.position.set(326, jz + 2, 4.5); camera.lookAt(326, jz + 1, 0);
    viserSujet(326, jz, 0, 0.3, 0.3); for (let i = 0; i < 90; i++) regarderDevant(camera, dt, L, H);
    // un point du monde, `x` et `z` du jeu, à 2 m devant la caméra
    return (x: number, z: number) => { const p = new THREE.Vector3(x, z, 2.5), prof = -p.clone().applyMatrix4(camera.matrixWorldInverse).z; p.project(camera); return partDevant((p.x + 1) / 2 * L, (p.y + 1) / 2 * H, prof); };
  };
  const mur: (typeof import('@shared/world').SOLIDS)[number] = { kind: 'box', x: 326, y: -2.5, hw: 3, hh: 0.2, z: 40, tag: 'zone-muret' };
  const poser = (z: (i: number) => number) => ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], solides: [mur], trottoirs: [],
    relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => z(k % N)) } }, -2);
  // la pente monte vers la droite de l'image (x) : le sol à 0,8 m à droite, au ras, reste ; le mur devant le joueur s'ouvre
  poser(i => 80 * i); let part = vue(groundAt(326, 0));
  expect(part(326.8, groundAt(326.8, 0) + 0.05)).toBe(0); expect(part(326, groundAt(326, 0) + 1.4)).toBeGreaterThan(0.9); fermerZone(NOM, -2);
  // terrain plat, terrasse de 9 m qui commence 1 m à droite : rien ne penche
  poser(i => i > 26 ? 1400 : 500); part = vue(5); expect(part(326.6, 5 + 0.6)).toBeGreaterThan(0.9);
});

it('sur la terrasse, le regard levé ne fait plus passer la caméra sous elle ; sur une pente, elle descend toujours avec le sol', () => {
  // iPhone, 1er janv. : au bord de la terrasse de la basilique, le pouce levait les yeux et la caméra tournait sous le joueur jusqu'au square, 9 m plus bas
  terrasse(9); const jx = 332, cx = 327.8, haut = groundAt(jx, 0);
  expect(haut).toBeCloseTo(14, 6); expect(groundAt(cx, 0)).toBeCloseTo(5, 6);
  expect(solRegard(jx, 0, cx, 0)).toBeGreaterThan(haut - 0.01);
  const lever = (sol: number) => {
    const r = creerRegard(), cam = { x: cx, y: haut + 1.6, z: 0 }, vise = { x: jx + 2, y: haut + 1, z: 0 };
    r.a = 0.6; for (let i = 0; i < 60; i++) poserRegard(r, cam, vise, jx, 0, sol, false, 1 / 60);
    return cam.y;
  };
  expect(lever(groundAt(cx, 0)), 'sol d’avant : celui sous la caméra').toBeLessThan(haut);   // l'essai voit le défaut
  expect(lever(solRegard(jx, 0, cx, 0))).toBeGreaterThan(haut + REGARD.sol - 0.01);
  // en marchant vers le bord, caméra 4,2 m derrière : le sol glisse, sans saut
  let avant = solRegard(345, 0, 340.8, 0);
  for (let j = 345; j > 330.2; j -= 0.05) { const h = solRegard(j, 0, j - 4.2, 0); expect(Math.abs(h - avant), `joueur en ${j.toFixed(2)}`).toBeLessThan(0.5); avant = h; }
  // joueur au pied du mur, caméra sur la terrasse : rien ne change (T1249)
  expect(solRegard(329.5, 0, 334, 0)).toBeCloseTo(groundAt(334, 0), 6);
  // une pente d'un seul tenant (39°), montée ou descendue : le sol sous la caméra, comme avant
  fermerZone(NOM, -2);
  ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], solides: [], trottoirs: [],
    relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => 80 * (k % N)) } }, -2);
  for (let x = 306; x < 350; x += 0.7) for (const d of [4.2, -4.2]) expect(solRegard(x, 0, x + d, 0)).toBeCloseTo(groundAt(x + d, 0), 6);
});
