// Bords ouest et est : chevaux de Marly, chaussée de l'avenue, grilles du jardin, mur des Tuileries.
import * as THREE from 'three';
import { EDGE, WORLD } from '@shared/world';
import { OSM_HORSES } from '@shared/map-data';
import { ball, box, canvasTex, colored, cyl, lam, T, vcSmoothP } from './outils';
import { grimeMaterial, setSoot } from '../saison';
import type { Decor } from './contexte';

/** Ouest et est : chevaux, avenue, grilles du jardin, mur des Tuileries. */
export function bords(d: Decor): void {
  const { add, inst } = d;
  // --- Ouest et est : chevaux cabrés sur piédestaux ; chaussée de l'avenue (son décor et l'arc au bout : lointain.ts) ---
  const horse = colored([[box(3.4, 5.4, 5.6, 0, 2.7, 0), 0xcccbc4], [box(3.8, 0.5, 6, 0, 5.6, 0), 0xc6c4ba],
    [ball(1, 0, 0, 0, 0.8, 0.9, 1.9).rotateX(-0.6).translate(0, 7.9, 0), 0xf0e6d2], [cyl(0.34, 0.5, 2, 7).rotateX(0.5).translate(0, 9.4, 1.7), 0xf0e6d2], [box(0.5, 0.6, 1.2).rotateX(0.5).translate(0, 10.4, 2.5), 0xf0e6d2],
    [cyl(0.16, 0.2, 2.2, 5, 0.4, 6.9, -1.2), 0xf0e6d2], [cyl(0.16, 0.2, 2.2, 5, -0.4, 6.9, -1.2), 0xf0e6d2], [cyl(0.16, 0.18, 1.8, 5).rotateX(1.1).translate(0.4, 8.4, 2.2), 0xf0e6d2], [cyl(0.38, 0.45, 2.1, 7, 1.3, 6.9, 0.6), 0xf0e6d2], [ball(0.33, 1.3, 8.2, 0.6), 0xf0e6d2]]);
  inst(horse, vcSmoothP, OSM_HORSES.flatMap(([x, y]) => [T(x - 1.2, 0, -y, Math.PI / 2), T(-x + 1.2, 0, -y, -Math.PI / 2)]));
  // T146 : dans le plan du sol (0), comme la chaussée de la place qu'elle prolonge (2 cm plus haut, les roues du trafic y entraient)
  add(new THREE.PlaneGeometry(600, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), -WORLD.halfW - 300, 0, 0);

  // --- Grilles du jardin, à l'est et à l'ouest ---
  const fence = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1f2a26'; for (let i = 0; i < 4; i++) g.fillRect(i * 16 + 6, 10, 3, h); g.fillRect(0, 22, w, 4); g.fillRect(0, h - 12, w, 5); g.fillStyle = '#d2a93f'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 16 + 3, 12); g.lineTo(i * 16 + 7.5, 0); g.lineTo(i * 16 + 12, 12); g.fill(); } });
  fence.wrapS = THREE.RepeatWrapping; fence.repeat.x = 70;
  const fenceMat = new THREE.MeshBasicMaterial({ map: fence, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const sideL = WORLD.halfH - EDGE.gateHalf, sideZ = (WORLD.halfH + EDGE.gateHalf) / 2;
  fence.repeat.x = Math.round(sideL / 1.06);
  for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(sideL, 3.4), fenceMat, -WORLD.halfW - 0.5, 1.7, sz * sideZ, Math.PI / 2);
  // mur de soutènement des Tuileries : coulures grises sous le chaperon, pied verdi (T16 D-5) ; T111 : appareil déréglé (B199)
  add(setSoot(colored([-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[box(1.6, 4.4, sideL, 0.8, 2.2, sz * sideZ), 0xc4c3bc], [box(1.9, 0.35, sideL, 0.8, 4.5, sz * sideZ), 0xb8b7b0], [box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ), 0xd0cfc8], [box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2)), 0xcccbc4]])), 0.3, 2), grimeMaterial({ vertexColors: true, flatShading: true }, [4.32], 0.5, 'mur', 0.4, '0.55', true), WORLD.halfW + 0.3, 0, 0).name = 'd5-mur';
}

