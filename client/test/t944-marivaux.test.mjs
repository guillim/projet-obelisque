// T944 : au bout sud de la rue de Marivaux (`montmartre`), la caméra recule derrière les bornes sans sortir de l'aire : les façades des deux côtés restent
// entières (elles s'ouvraient, et l'on voyait les îlots vides derrière) ; les bornes liées ferment la rue au joueur.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { desinscrire, inscrire } from '@shared/zones';
import { charger } from './lieu/index.mjs';
import { lirePaquet } from '../src/zones/paquet';
import { dehors, partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { dansBoite, glisseMur } from '../src/zones/camera-mur';
import { foot } from '../src/tuning';

const L = 844, H = 390, R = 0.35, camera = new THREE.PerspectiveCamera(62, L / H, 0.5, 900);
// la rue : son axe vers le boulevard, le milieu de sa rangée de bornes, ses deux façades
const CAP = 99 * Math.PI / 180, BOUT = [813.27, 1089.72];
let cat, sim;
// `T944_PAQUET=<…-v8.txt>` : le même essai sur un autre paquet (la v8 doit échouer au second)
beforeAll(async () => { const l = await charger('montmartre'); cat = l.cat; sim = process.env.T944_PAQUET ? lirePaquet(inflateSync(Buffer.from(readFileSync(process.env.T944_PAQUET, 'utf8'), 'base64').subarray(4)), { ...cat, version: +process.env.T944_PAQUET.match(/-v(\d+)\.txt$/)[1] }).sim : l.paquet.sim; inscrire(sim); });
afterAll(() => desinscrire(sim.nom));

/** Le joueur (rayon R) tient-il en (x, y) ? */
const libre = (x, y) => sim.aire.some(b => dansBoite(b, x, y)) && !sim.solides.some(b => { const ca = b.ca ?? 1, sa = b.sa ?? 0, dx = x - b.x, dy = y - b.y; return Math.hypot(Math.max(0, Math.abs(dx * ca + dy * sa) - b.hw), Math.max(0, Math.abs(dy * ca - dx * sa) - b.hh)) < R; });
/** Les places atteintes à pied depuis le milieu de la rue, par pas de 10 cm. */
function marche() {
  const vus = new Set(), file = [[8100, 11050]], places = [];
  while (file.length) { const [i, j] = file.pop(), k = `${i},${j}`; if (vus.has(k) || j > 11100 || !libre(i / 10, j / 10)) continue; vus.add(k); places.push([i / 10, j / 10]); file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return places;
}
const long = (x, y) => (x - BOUT[0]) * Math.cos(CAP) + (y - BOUT[1]) * Math.sin(CAP), travers = (x, y) => (x - BOUT[0]) * Math.sin(CAP) - (y - BOUT[1]) * Math.cos(CAP);

describe('T944 : bout de la rue de Marivaux', () => {
  it('les bornes arrêtent le joueur', () => {
    const p = marche(); expect(p.length).toBeGreaterThan(5000);
    // la rangée revient de 3 m vers le boulevard contre la façade ouest : aucune place au-delà de la ligne droite des autres
    expect(Math.min(...p.map(q => long(...q)))).toBeGreaterThan(-0.2);
  });
  it('dos aux bornes, la caméra reste dans l\'aire et les deux façades restent entières', () => {
    const sorties = []; let poses = 0, points = 0;
    // à moins d'un mètre d'une façade, la caméra lui rentre dedans et elle s'ouvre, comme partout
    for (const [x, y] of marche().filter(([x, y]) => long(x, y) < 6 && travers(x, y) > -4 && travers(x, y) < 3.2 && Math.round(x * 10) % 4 === 0 && Math.round(y * 10) % 4 === 0)) for (const d of [-12, 0, 12]) {
      const h = CAP + d * Math.PI / 180, cx = Math.cos(h), cy = Math.sin(h), out = [0, 0]; glisseMur({ aire: sim.aire, cat }, x - cx * foot.camDist, y - cy * foot.camDist, cx, cy, out);
      camera.position.set(x - cx * foot.camDist + out[0], foot.camHeight, -(y - cy * foot.camDist + out[1])); camera.lookAt(x + cx * 2.4 + out[0], 1.25, -(y + cy * 2.4 + out[1])); camera.updateMatrixWorld();
      viserSujet(x, 0, -y, 0.3, 0.3); regarderDevant(camera, 1, L, H); poses++;
      if (dehors({ x: camera.position.x, y: -camera.position.z, z: foot.camHeight }, { x, y, z: 0 }, false)) sorties.push(`${x}, ${y}, ${d} : caméra dehors`);
      // les deux façades, à 5 m de l'axe, du bout de la rue à 12 m
      for (const cote of [-5, 5]) for (let s = -3; s <= 12; s += 1) for (const z of [1, 3, 6]) {
        const v = new THREE.Vector3(BOUT[0] + s * Math.cos(CAP) + cote * Math.sin(CAP), z, -(BOUT[1] + s * Math.sin(CAP) - cote * Math.cos(CAP))).applyMatrix4(camera.matrixWorldInverse), p = -v.z; v.applyMatrix4(camera.projectionMatrix);
        if (p < 0.5 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue; points++;
        if (partDevant((v.x + 1) * L / 2, (v.y + 1) * H / 2, p) > 0) sorties.push(`${x}, ${y}, ${d} : façade ${cote} ouverte à ${s} m`);
      }
    }
    expect(poses).toBeGreaterThan(300); expect(points).toBeGreaterThan(5000); expect(sorties.slice(0, 8), `${sorties.length} sur ${poses} poses`).toEqual([]);
  }, 60000);
});
