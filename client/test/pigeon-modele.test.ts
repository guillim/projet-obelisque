// T1323 : les modèles du jeu du pigeon montrent leurs faces du bon côté (le matériau commun ne dessine pas l'envers) et restent légers.
import { PerspectiveCamera, Vector3 } from 'three';
import type * as THREE from 'three';
import { rng } from '../src/decor/outils';
import VUE from '../src/jeu/pigeon-vue.ts?raw';
import { BUTEE } from '@shared/pigeon';
import { expect, it } from 'vitest';
import { brancheGeo, dessus, feuillageGeo, goutteGeo, parapluieGeo, pigeonGeo, tacheGeo } from '../src/pigeon-modele';

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
/** Volume signé de chaque morceau d'un seul tenant : négatif, on n'en voit que l'intérieur. */
function volumes(g: THREE.BufferGeometry): number[] {
  const p = g.getAttribute('position'), x = g.index!, n = p.count, chef = Array.from({ length: n }, (_, i) => i), de = (i: number): number => { while (chef[i] !== i) i = chef[i] = chef[chef[i]]; return i; };
  const places = new Map<string, number>(); for (let i = 0; i < n; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(6)).join(); const j = places.get(k); if (j === undefined) places.set(k, i); else chef[de(i)] = de(j); }
  for (let i = 0; i < x.count; i += 3) { chef[de(x.getX(i))] = de(x.getX(i + 1)); chef[de(x.getX(i + 1))] = de(x.getX(i + 2)); }
  const V = new Map<number, number[][]>();
  for (let i = 0; i < x.count; i++) { const q = x.getX(i), k = de(q); let l = V.get(k); if (!l) V.set(k, l = []); l.push([p.getX(q), p.getY(q), p.getZ(q)]); }
  // un tube ouvert se mesure depuis son milieu
  return [...V.values()].map(l => {
    const m = [0, 1, 2].map(k => l.reduce((t, q) => t + q[k], 0) / l.length); let v = 0;
    for (let i = 0; i < l.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => l[i + k].map((w, n) => w - m[n])); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
    return v;
  });
}
const oiseau = pigeonGeo();
it.each([['corps', oiseau.corps], ['tête', oiseau.tete], ['patte', oiseau.patte], ['branche', brancheGeo()], ['goutte', goutteGeo()]] as const)('%s : vu du dehors', (_n, g) => {
  // les ailes, des nappes ouvertes, n'ont pas de volume : elles se jugent à leur normale, vers le dehors
  for (const v of volumes(g)) expect(v).toBeGreaterThan(-1e-9);
});
it('le dos des ailes et la queue regardent vers le haut', () => {
  for (const g of [oiseau.queue, oiseau.corps]) { const n = g.getAttribute('normal'), p = g.getAttribute('position'); let haut = 0, y = -1; for (let i = 0; i < n.count; i++) if (p.getY(i) > y) { y = p.getY(i); haut = n.getY(i); } expect(haut).toBeGreaterThan(0.5); }
});
it('la patte se pose sur le dessus de l\'écorce', () => {
  const g = brancheGeo(), p = g.getAttribute('position');
  for (let s = 0.7; s <= 3.25; s += 0.05) { let y = -1; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - s) < 0.012 && Math.abs(p.getZ(i)) < 0.03) y = Math.max(y, p.getY(i)); expect(Math.abs(y - dessus(s)), `s ${s.toFixed(2)}`).toBeLessThan(0.02); }
});
it('le tout pèse moins de 60 000 triangles', () => {
  const total = tris(oiseau.corps) + tris(oiseau.tete) + tris(oiseau.queue) + 2 * tris(oiseau.patte) + tris(brancheGeo()) + tris(feuillageGeo(Math.random)) + 4 * tris(goutteGeo()) + 26 * tris(tacheGeo()) + 12 * tris(parapluieGeo(0.56, 0.92));
  expect(total).toBeLessThan(60000);
});
it('tenu debout, le feuillage ne passe jamais devant le trottoir visé', () => {
  // le cadre du jeu (pigeon-vue.ts) : au-dessus et en arrière du pigeon, tourné vers +z et vers le bas
  const oeil = /portrait: \{ recul: ([\d.]+), haut: ([\d.]+), plongee: ([\d.]+), champ: ([\d.]+) \}/.exec(VUE)!.slice(1).map(Number), [recul, haut, plongee, champ] = oeil;
  const cam = new PerspectiveCamera(champ, 390 / 844, 0.05, 50), p = feuillageGeo(rng(1315)).getAttribute('position'), v = new Vector3(); let pire = 0;
  for (let s = BUTEE[0]; s <= BUTEE[1] + 1e-6; s += 0.05) {
    cam.position.set(s, haut, -recul); cam.up.set(0, 0, 1); cam.lookAt(s, haut - Math.sin(plongee), -recul + Math.cos(plongee)); cam.updateMatrixWorld(); let n = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).project(cam); if (Math.abs(v.x) < 0.6 && v.y > -0.8 && v.y < 0.3 && v.z < 1) n++; }
    pire = Math.max(pire, n);
  }
  expect(pire).toBe(0);
});
