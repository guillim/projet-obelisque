// Décor de l'Assaut (T1433) : le paquet se lit, tient ses budgets depuis toute la carte, suit les boîtes de shared/assaut/carte.ts, et ses niveaux de détail n'hésitent pas.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOITES } from '../../shared/assaut/carte';
import { LOIN, MARGE, TRAVERS, monter, porteeVoutes, rangDe } from '../src/assaut/decor/blocs';
import { ETALON, GLSL_IMAGE, versEcran } from '../src/assaut/image';
import { PAQUET, ouvrir } from '../src/assaut/decor/lecture';
import { deBase64, decompresser } from '../src/zones/paquet';

const fichier = readFileSync(resolve(import.meta.dirname, '../public', PAQUET), 'utf8'); let P, blocs;
beforeAll(async () => { P = ouvrir(await decompresser(deBase64(fichier))); blocs = await monter(P, new THREE.Material(), new THREE.Material()); });

describe('décor de l’Assaut', () => {
  it('tient dans 2 Mio et se lit en entier', () => {
    expect(fichier.length).toBeLessThan(2 * 1048576); expect(PAQUET).toContain(`-v${P.t.v}.txt`); expect(P.de.length).toBe(2 * P.t.poses);
    for (const b of blocs) { const g = b.mesh.geometry, n = g.getAttribute('position').count, I = g.index.array; let haut = 0; for (let i = 0; i < I.length; i++) haut = Math.max(haut, I[i]); expect(haut, b.nom).toBeLessThan(n); expect(b.fins[2], b.nom).toBe(I.length); }
  });
  it('reste sous 40 appels et 80 000 triangles depuis toute case de la carte', () => {
    const [CASE, NX, NY, X0, Y0] = P.t.cases, cam = new THREE.PerspectiveCamera(50, 19.5 / 9, 0.1, 400), cone = new THREE.Frustum(), M = new THREE.Matrix4(); let pire = 0, appels = 0, vues = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + (i + 0.5) * CASE, y = Y0 + (j + 0.5) * CASE; if (Math.abs(x) > 31 || y > 83 || BOITES.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && b.z0 < 1.6 && b.z1 > 1.6)) continue;
      const portee = porteeVoutes(x, y, Infinity); cam.position.set(x, 1.65, -y);
      for (let q = 0; q < 16; q++) {
        cam.rotation.set(0, q * Math.PI / 8, 0); cam.updateMatrixWorld(true); cone.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let t = 0, n = 2; vues++;
        for (const b of blocs) if (P.vis[j * NX + i] >>> b.bit & 1 && cone.intersectsBox(b.boite)) { n++; t += b.fins[rangDe(b.boite.distanceToPoint(cam.position), portee, 2)] / 3; }
        pire = Math.max(pire, t); appels = Math.max(appels, n);
      }
    }
    expect(vues).toBeGreaterThan(3000); expect(pire).toBeGreaterThan(40000); expect(pire).toBeLessThanOrEqual(80000); expect(appels).toBeLessThanOrEqual(40);
  });
  it('dessine chaque boîte à hauteur de soldat jusqu’à ses quatre bords, sauf ceux que masque le mur d’enceinte', () => {
    const S = []; for (const b of blocs) { const p = b.mesh.geometry.getAttribute('position').array; for (let i = 0; i < p.length; i += 3) S.push([p[i], -p[i + 2], p[i + 1]]); }
    const e = 0.2, rates = BOITES.filter(b => b.z0 < 1 && b.x0 > -31.5 && b.x1 < 31.5 && b.x1 - b.x0 < 12 && b.y1 - b.y0 < 12).filter(b => {
      const V = S.filter(([x, y, z]) => x > b.x0 - e && x < b.x1 + e && y > b.y0 - e && y < b.y1 + e && z > b.z0 - e && z < b.z1 + e);
      return ![[0, b.x0], [0, b.x1], [1, b.y0], [1, b.y1]].every(([k, v]) => V.some(p => Math.abs(p[k] - v) < e));
    });
    expect(rates.map(b => `${b.genre} ${b.nom ?? ''} ${b.x0},${b.y0},${b.z0} → ${b.x1},${b.y1},${b.z1}`)).toEqual([]);
  });
  it('donne la même courbe au calcul et au nuanceur, et un seul étalonnage au décor et au ciel', () => {
    const gris = [0.02, 0.1, 0.3, 0.7, 1.5, 4].map(v => versEcran([v, v, v])[1]); for (let i = 1; i < gris.length; i++) expect(gris[i]).toBeGreaterThan(gris[i - 1]);
    expect(versEcran([0, 0, 0])).toEqual([0, 0, 0]); expect(gris[5]).toBeLessThan(1);
    for (const v of [ETALON.expo, ETALON.contraste]) expect(GLSL_IMAGE).toContain(v.toFixed(4)); expect(GLSL_IMAGE).toContain(`mix(vec3(l), c, ${ETALON.saturation.toFixed(4)})`);
    for (const f of ['matiere', 'ciel']) { const s = readFileSync(resolve(import.meta.dirname, `../src/assaut/decor/${f}.ts`), 'utf8'); expect(s, f).toContain('GLSL_IMAGE}'); expect(s, f).not.toMatch(/#include <(tonemapping|colorspace)_fragment>/); }
  });
  it('ne change pas de détail sur un pas de 20 cm autour de chaque seuil', () => {
    for (const portee of [0, TRAVERS, Infinity]) for (const seuil of [LOIN, LOIN - MARGE, TRAVERS, TRAVERS - MARGE]) for (const depart of [0, 1, 2]) {
      let r = rangDe(seuil, portee, depart); const vus = new Set(); for (let k = 0; k < 8; k++) { r = rangDe(seuil + (k % 2 ? 0.2 : -0.2), portee, r); if (k > 1) vus.add(r); }
      expect(vus.size, `${seuil} m, portée ${portee}, rang ${depart}`).toBe(1);
    }
    for (const [x, y] of [[26.4, 0], [-26.4, 10], [0, 36.4], [0, -36.4], [26.4, 38]]) for (const depart of [0, TRAVERS, Infinity]) {
      let r = depart; const vus = new Set(); for (let k = 0; k < 8; k++) { const d = k % 2 ? 0.2 : -0.2; r = Math.abs(x) > 26 ? porteeVoutes(x + d, y, r) : porteeVoutes(x, y + d, r); if (k > 1) vus.add(r); }
      expect(vus.size, `${x},${y} depuis ${depart}`).toBe(1);
    }
  });
});
