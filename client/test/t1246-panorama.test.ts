// T1246 : l'horizon peint vu de la vraie butte (témoin `butte-loin`, que le lieu `butte` nomme dans `remplace`). Le jeu entier est chargé sans
// navigateur (faux-page.ts) : chaque contrôle lit la géométrie du panorama telle qu'elle part au GPU.
import './faux-page';
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';

let S: THREE.Scene, pano: THREE.Mesh, g: THREE.BufferGeometry, pos: THREE.BufferAttribute;
const cam = new THREE.PerspectiveCamera(), rendre = (x: number, h: number, y: number) => { cam.position.set(x, h, -y); (pano.onBeforeRender as unknown as (r: null, s: null, c: THREE.Camera) => void)(null, null, cam); };
/** Caméras du jeu loin de la butte : place, avenue, Rivoli, Louvre, rive gauche, boulevards, gare. */
const AILLEURS = [[3, 2.4, 150], [-900, 2.4, 0], [-1500, 3, 10], [700, 2.4, 120], [1100, 2.4, -60], [-60, 2.4, -700], [380, 2.4, 900], [60, 2.4, 1500], [900, 2.4, 1500]];
/** FNV-1a sur les bits des flottants, puis des indices et du décalage. */
const empreinte = () => { let h = 0x811c9dc5; const mange = (a: ArrayLike<number>) => { const o = new Uint8Array(new Float32Array(a).buffer); for (let k = 0; k < o.length; k++) h = Math.imul(h ^ o[k], 0x01000193) >>> 0; };
  for (const [x, c, y] of AILLEURS) { rendre(x, c, y); for (const n of ['position', 'uv', 'color']) mange(g.attributes[n].array); mange(g.index!.array); mange([pano.position.x, pano.position.z, g.drawRange.count]); } return h.toString(16); };

beforeAll(async () => {
  await import('../src/jeu/crochets'); S = (await import('../src/jeu/monde')).scene; await import('../src/jeu/rendu');
  pano = S.getObjectByName('lointain-panorama') as THREE.Mesh; g = pano.geometry; pos = g.attributes.position as THREE.BufferAttribute;
});

it('ailleurs dans le jeu, l\'horizon est à l\'octet près celui d\'avant T1246', () => { expect(empreinte()).toBe('f496247c'); });

const VUE = [447, 53.6, 2772] as const;
/** Azimut (degrés, 0 = est du jeu) et écart angulaire des deux bords d'une carte, vus de la caméra. */
const voir = (s: number, x: number, y: number) => { const a = [0, 1].map(k => Math.atan2(-(pos.getZ(s + k) + pano.position.z) - y, pos.getX(s + k) + pano.position.x - x) * 180 / Math.PI); return { cap: (a[0] + a[1]) / 2, l: Math.abs(a[0] - a[1]) }; };
const carte = (nom: string) => (g.userData.loin as [string, number, number[]][]).find(q => q[0] === nom)![1];
const large = (s: number) => Math.hypot(pos.getX(s + 1) - pos.getX(s), pos.getZ(s + 1) - pos.getZ(s)) + Math.abs(pos.getY(s + 2) - pos.getY(s));

it('sur la vraie butte : la butte peinte et l\'Arc se replient, les quatre repères sont dans leur vraie direction, à leur vraie taille', () => {
  const t = S.getObjectByName('butte-loin')!, arc = (g.userData.arc as { s: number }).s; rendre(...VUE); expect(large(carte('butte'))).toBeGreaterThan(100); expect(large(arc)).toBeGreaterThan(10);
  t.visible = false; rendre(...VUE); expect(large(carte('butte'))).toBe(0); expect(large(arc)).toBe(0);
  // latitude, longitude (OSM), largeur de la carte ; le jeu tourne de 25,8° autour de l'obélisque
  for (const [nom, lat, lon, l] of [['barre', 48.84212, 2.32197, 49], ['opera', 48.87196, 2.33163, 57], ['coupole', 48.87602, 2.319, 58], ['fleches', 48.85843, 2.31935, 26]] as const) {
    const e = (lon - 2.32113) * Math.cos(48.86547 * Math.PI / 180) * 111320, n = (lat - 48.86547) * 111200, a = 25.8 * Math.PI / 180, x = e * Math.cos(a) - n * Math.sin(a), y = n * Math.cos(a) + e * Math.sin(a), d = Math.hypot(x - VUE[0], y - VUE[2]), v = voir(carte(nom), VUE[0], VUE[2]);
    expect(Math.abs(v.cap - Math.atan2(y - VUE[2], x - VUE[0]) * 180 / Math.PI), nom).toBeLessThan(0.6); expect(v.l, nom).toBeCloseTo(2 * Math.atan(l / 2 / d) * 180 / Math.PI, 1); }
  t.visible = true; rendre(...VUE); expect(large(carte('butte'))).toBeGreaterThan(100);
});

it('le témoin bascule sans que la caméra bouge ; rien n\'est envoyé à l\'arrêt, et tout revient à l\'octet près', () => {
  const t = S.getObjectByName('butte-loin')!; rendre(...VUE); const avant = Array.from(pos.array), v0 = pos.version;
  rendre(...VUE); expect(pos.version).toBe(v0);
  t.visible = false; rendre(...VUE); const v1 = pos.version; expect(v1).toBeGreaterThan(v0); expect(Array.from(pos.array)).not.toEqual(avant);
  for (let k = 0; k < 5; k++) rendre(VUE[0] + 0.02 * k, VUE[1], VUE[2]);
  expect(pos.version).toBe(v1); rendre(VUE[0] + 1, VUE[1], VUE[2]); expect(pos.version).toBeGreaterThan(v1);
  t.visible = true; rendre(...VUE); expect(Array.from(pos.array)).toEqual(avant);
});
