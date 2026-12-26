// T434 : des visages propres et une seule couleur de cheveux, à tous les niveaux de détail. Le défaut : un niveau allégé gardait les normales
// du modèle entier, et celle du pli des lèvres assombrissait un triangle du nez au menton (une barbe sur deux femmes). Mesuré sur ce
// que la scène dessine (lots du paquet, niveau fin de la foule), avec les anciennes normales comme témoin.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { FOULE } from '../src/personnages/foule';
import { MECHES, MECHES_GLSL, RELIEF_TEINTE, TEINTE_CHEVEUX } from '../src/personnages/meches';

const NOMS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3'];
/** Le visage vu de face, un pixel tous les 3 mm : l'éclairement (un soleil de quatre côtés) moyenné sur 2 cm, comme l'œil le voit à quelques mètres. */
const PX = 0.003, COTE = 70, SOLEILS = [[0.6, 0.6, 0.5], [0.6, 0.6, -0.5], [0.95, 0.3, 0], [0.45, 0.89, 0]];
function clarte(g: THREE.BufferGeometry, N: THREE.BufferAttribute, d0: number, nb: number, y0: number): Float32Array[] {
  const ix = g.index!.array, P = g.getAttribute('position'), Z = new Float32Array(COTE * COTE).fill(-9), L = SOLEILS.map(() => new Float32Array(COTE * COTE).fill(NaN));
  for (let j = d0; j < d0 + nb; j += 3) {
    const [a, b, c] = [ix[j], ix[j + 1], ix[j + 2]], X = [a, b, c].map(i => P.getZ(i) / PX + COTE / 2), Y = [a, b, c].map(i => (P.getY(i) - y0) / PX), D = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(D) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(...Y))); y <= Math.min(COTE - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.ceil(Math.min(...X))); x <= Math.min(COTE - 1, Math.max(...X)); x++) {
      const u = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / D, v = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / D, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
      const z = w * P.getX(a) + u * P.getX(b) + v * P.getX(c), q = y * COTE + x; if (z <= Z[q]) continue; Z[q] = z;
      const n = new THREE.Vector3(w * N.getX(a) + u * N.getX(b) + v * N.getX(c), w * N.getY(a) + u * N.getY(b) + v * N.getY(c), w * N.getZ(a) + u * N.getZ(b) + v * N.getZ(c)).normalize();
      SOLEILS.forEach((s, k) => { L[k][q] = Math.max(0, n.x * s[0] + n.y * s[1] + n.z * s[2]); });
    }
  }
  return L.map(l => { const o = new Float32Array(l.length).fill(NaN); for (let y = 3; y < COTE - 3; y++) for (let x = 3; x < COTE - 3; x++) { let t = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) t += l[(y + j) * COTE + x + i]; o[y * COTE + x] = t / 49; } return o; });
}
/** Aire (cm²) du bas du visage où l'éclairement d'un niveau est plus sombre de 0,3 que celui du modèle entier, pour le pire soleil. */
function tache(a: Float32Array[], b: Float32Array[]): number { return Math.max(...a.map((l, k) => { let n = 0; for (let y = 0; y < COTE; y++) for (let x = COTE / 2 - 17; x <= COTE / 2 + 17; x++) if (b[k][y * COTE + x] - l[y * COTE + x] > 0.3) n++; return n * PX * PX * 1e4; })); }

describe('T434 : visages des niveaux allégés', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(4); b.P.crowd(makeCrowd().n); await chargerPaquet(b); }, 60000);

  it('un niveau allégé n’assombrit ni la bouche ni les joues : même clarté que le modèle entier, sur les huit modèles', () => {
    const neuf: number[][] = [[], []], vieux: number[][] = [[], []];
    for (let r = 0; r < 8; r++) {
      const g0 = (b.S.getObjectByName(`proche-${r}-0`) as THREE.InstancedMesh).geometry, N0 = g0.getAttribute('normal') as THREE.BufferAttribute, U = g0.getAttribute('uv'), P = g0.getAttribute('position'); let y0 = 0, d = 9;
      // le menton : le point de l'atlas au bas du visage
      for (let i = 0; i < U.count; i++) { const e = Math.hypot(U.getX(i) - 0.25, U.getY(i) - 0.81); if (e < d) { d = e; y0 = P.getY(i) - 0.03; } }
      const temoin = clarte(g0, N0, 0, g0.drawRange.count, y0), g = (b.S.getObjectByName(`lot-proche-${r}`) as THREE.Mesh).geometry, un = (b.S.getObjectByName(`proche-${r}-1`) as THREE.InstancedMesh).geometry.index!.count;
      [[0, un], [un, g.index!.count - un]].forEach(([d0, nb], n) => { neuf[n].push(tache(clarte(g, g.getAttribute('normal') as THREE.BufferAttribute, d0, nb, y0), temoin)); vieux[n].push(tache(clarte(g, N0, d0, nb, y0), temoin)); });
      // le niveau fin de la foule porte la même liste et la même lumière
      const s = FOULE.findIndex(f => f.rang === r); if (s >= 0) { const f = (b.S.getObjectByName(`foule-${s}-3`) as THREE.InstancedMesh).geometry; expect(tache(clarte(f, f.getAttribute('normal') as THREE.BufferAttribute, 0, f.index!.count, y0), temoin), `foule ${NOMS[r]}`).toBeLessThan(neuf[1][r] + 3); }
    }
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T434_MESURE) console.log(NOMS.map((n, r) => `${n} : ${[0, 1].map(k => `${vieux[k][r].toFixed(1)} → ${neuf[k][r].toFixed(1)}`).join(' ; ')} cm²`).join('\n'));
    const somme = (t: number[]) => t.reduce((x, y) => x + y, 0);
    // témoin : avec les normales du modèle entier, les barbes de f1 et de f3 (3,2 et 13,1 cm² relevés) et des visages coupés au loin
    expect(vieux[0][1]).toBeGreaterThan(2.5); expect(vieux[0][7]).toBeGreaterThan(8);
    neuf[0].forEach((x, r) => expect(x, `${NOMS[r]} niveau 1`).toBeLessThan(2));
    neuf[1].forEach((x, r) => expect(x, `${NOMS[r]} niveau 2`).toBeLessThan(26));
    expect(somme(neuf[1])).toBeLessThan(0.35 * somme(vieux[1]));
  }, 60000);

  it('le modèle entier et les mèches gardent leurs normales ; le lot n’a pas d’attribut de plus', () => {
    for (let r = 0; r < 8; r++) {
      const g0 = (b.S.getObjectByName(`proche-${r}-0`) as THREE.InstancedMesh).geometry, N0 = g0.getAttribute('normal'), lot = b.S.getObjectByName(`lot-proche-${r}`) as THREE.Mesh, me = b.S.getObjectByName(`lot-proche-${r}-coupe`) as THREE.Mesh | undefined;
      expect(Object.keys(lot.geometry.attributes).sort()).toEqual(['aBi', 'aBw', 'normal', 'position', 'uv']);
      if (me) { const N = me.geometry.getAttribute('normal'), ix = me.geometry.index!.array; for (let j = 0; j < ix.length; j += 7) for (const c of ['getX', 'getY', 'getZ'] as const) expect(Math.abs(N[c](ix[j]) - N0[c](ix[j]))).toBeLessThan(0.006); }
    }
  });
});

describe('T434 : une seule couleur de cheveux', () => {
  // le relief relevé dans les atlas des modèles teintés (part de la luminance moyenne, exposant compris) : de 0,10 à 2,45
  const gain = (r: number) => Math.min(RELIEF_TEINTE.haut, Math.max(RELIEF_TEINTE.bas, 1 - RELIEF_TEINTE.pente + RELIEF_TEINTE.pente * r));
  it('sous une teinte, la mèche la plus claire n’a pas deux fois la luminance de la plus sombre', () => {
    const t = [0.1, 0.35, 0.58, 0.74, 1, 1.3, 2.45].map(gain); expect(Math.max(...t) / Math.min(...t)).toBeLessThan(2); expect(gain(1)).toBeCloseTo(1, 6);
    for (let k = 1; k < t.length; k++) expect(t[k]).toBeGreaterThanOrEqual(t[k - 1]);
    for (const x of [1 - RELIEF_TEINTE.pente, RELIEF_TEINTE.pente, RELIEF_TEINTE.bas, RELIEF_TEINTE.haut]) expect(TEINTE_CHEVEUX).toContain(x.toFixed(4));
  });
  it('le reflet du soleil ne change pas la couleur de cheveux clairs, et garde l’anneau des cheveux sombres', () => {
    // au plus fort, le lobe teint rapporté à la lumière diffuse d'un soleil de face (teinte / π)
    const part = (t: number, borne: number) => (t + 0.012) * MECHES.lobe / (1 + borne * t * t) / (t / Math.PI);
    for (const t of [0.3, 0.4, 0.55]) { expect(part(t, MECHES.borne), `gris ${t}`).toBeLessThan(0.35); expect(part(t, 0), `témoin ${t}`).toBeGreaterThan(1.6); }
    for (const t of [0.01, 0.03]) expect(part(t, MECHES.borne) / part(t, 0)).toBeGreaterThan(0.94);
    expect(MECHES_GLSL).toMatch(/borne = 1\.0 \/ \( 1\.0 \+ 60\.0+ \* clair \* clair \)/); expect(MECHES_GLSL).toMatch(/pow\( s, 12\.0 \) \) \* borne \* jour/); expect(MECHES_GLSL).toMatch(/\* 1\.6 \* borne \*/);
  });
});
