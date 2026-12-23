// T146 (B302, B280) : le sol dessiné contre la hauteur où le rendu pose les semelles et les roues (`groundAt`, lissée par
// `groundSmooth`). Dans l'aire de jeu, le dessus des dallages doit suivre `groundAt` partout ; au-delà, sur les trois rues que le
// trafic emprunte depuis T121 (rue Royale, pont, avenue), il doit y avoir une chaussée dessinée sous chaque roue, à sa hauteur.
// Les pièces du décor sont construites sans navigateur, sur une fausse toile, et visées par de vrais rayons verticaux.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EDGE, groundAt, groundSmooth, inWorld, LANE_END, LANES, SLAB_H, WORLD } from '@shared/world';
import { Decor } from '../src/decor/contexte';
import { bords } from '../src/decor/bords';
import { materiauxPalais, palais } from '../src/decor/palais';
import { sud } from '../src/decor/sud';
import { raisedTops } from '../src/marks';
import { trenchHole } from '../src/temporaire';

type Toile = { width: number; height: number; getContext: () => unknown };
function fausseToile(): Toile {
  const image = (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const toile: Toile = { width: 0, height: 0, getContext: () => g };
  const base: Record<string | symbol, unknown> = { canvas: toile, createLinearGradient: degrade, createRadialGradient: degrade, measureText: () => ({ width: 0 }),
    getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h), createImageData: image };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { t[k] = v; return true; } });
  return toile;
}
(globalThis as { document?: unknown }).document ??= { createElement: fausseToile };

const HAUT = 0.6, MM = 0.001;
/** Surface dessinée la plus haute sous `HAUT` à la verticale du point de simulation (x, y), ou null s'il n'y a rien. */
function dessus(scene: THREE.Scene, x: number, y: number): number | null {
  const rc = new THREE.Raycaster(new THREE.Vector3(x, HAUT, -y), new THREE.Vector3(0, -1, 0), 0, HAUT + 0.5);
  const h = rc.intersectObjects(scene.children, true);
  return h.length ? h[0].point.y : null;
}

describe('T146 : sol dessiné et hauteur des semelles et des roues', () => {
  it('dans l’aire de jeu, le dessus des dallages est à groundAt partout (grille de 1 m, hors tranchée)', () => {
    // dessus surélevés tels que `decor/sol.ts` les fusionne dans le sol (repère x, y de la simulation, z = hauteur) ; ailleurs le plan à 0
    const trous = trenchHole(), tris: number[][] = [];
    for (const g of raisedTops(trous)) { const p = g.attributes.position.array, ix = g.index!.array;
      for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; expect(p[a + 2]).toBe(Math.fround(SLAB_H)); tris.push([p[a], p[a + 1], p[b], p[b + 1], p[c], p[c + 1]]); } }
    const cote = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const sureleve = (x: number, y: number) => tris.some(([ax, ay, bx, by, cx, cy]) => {
      if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || y < Math.min(ay, by, cy) || y > Math.max(ay, by, cy)) return false;
      const d1 = cote(ax, ay, bx, by, x, y), d2 = cote(bx, by, cx, cy, x, y), d3 = cote(cx, cy, ax, ay, x, y);
      return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0); });
    const dansTrou = (x: number, y: number) => trous.some(t => x > t[0][0] - 0.01 && x < t[1][0] + 0.01 && y > t[0][1] - 0.01 && y < t[2][1] + 0.01);
    let n = 0, hauts = 0; const ecarts: string[] = [];
    for (let x = -WORLD.halfW + 0.37; x < WORLD.halfW; x++) for (let y = -WORLD.halfH + 0.41; y < WORLD.halfH; y++) {
      if (!inWorld(x, y) || dansTrou(x, y)) continue;
      const dessine = sureleve(x, y) ? SLAB_H : 0; n++; if (dessine) hauts++;
      if (Math.abs(dessine - groundAt(x, y)) > MM) ecarts.push(`${x.toFixed(2)},${y.toFixed(2)} dessiné ${dessine} corps ${groundAt(x, y)}`); }
    // la grille couvre l'aire, et les deux hauteurs y sont représentées (sinon le test ne compare rien)
    expect(n).toBeGreaterThan(70000); expect(hauts).toBeGreaterThan(n * 0.2); expect(n - hauts).toBeGreaterThan(n * 0.2);
    expect(ecarts.slice(0, 5)).toEqual([]);
  });

  it('sur les rues du trafic au-delà de l’aire de jeu, une chaussée est dessinée sous chaque roue, à sa hauteur (B302)', () => {
    const d = new Decor(new THREE.Scene(), null as never), ciel = fausseToile(); ciel.width = 64; ciel.height = 16;
    d.skyTex = new THREE.CanvasTexture(ciel as never); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize();
    materiauxPalais(d); palais(d); bords(d); sud(d); d.scene.updateMatrixWorld(true);
    // points des files hors de l'aire de jeu, un sur trois, avec une roue de chaque côté (voie de 1,6 m)
    const par: Record<string, { n: number; faux: string[] }> = { royale: { n: 0, faux: [] }, pont: { n: 0, faux: [] }, avenue: { n: 0, faux: [] } };
    for (const l of LANES) for (let i = 0; i < l.n; i += 3) {
      const x = l.x[i], y = l.y[i]; if (inWorld(x, y)) continue;
      const rue = y > WORLD.halfH ? 'royale' : y < -WORLD.halfH ? 'pont' : 'avenue', c = Math.cos(l.h[i]), s = Math.sin(l.h[i]);
      for (const w of [-0.8, 0, 0.8]) { const px = x - s * w, py = y + c * w, vu = dessus(d.scene, px, py), roue = groundSmooth(px, py); par[rue].n++;
        if (vu === null || Math.abs(vu - roue) > MM) par[rue].faux.push(`${px.toFixed(1)},${py.toFixed(1)} dessiné ${vu === null ? 'rien' : vu.toFixed(3)} roue ${roue.toFixed(3)}`); } }
    for (const rue of ['royale', 'pont', 'avenue']) {
      // chaque rue est bien parcourue sur toute sa longueur (LANE_END), dans les deux sens
      expect(par[rue].n, rue).toBeGreaterThan(LANE_END / 1.5 * 2);
      expect(par[rue].faux.slice(0, 4), rue).toEqual([]); }
  });

  it('le tablier du pont rejoint sans marche la chaussée de la place et le dessus des quais ; ses parapets restent au-dessus', () => {
    const d = new Decor(new THREE.Scene(), null as never), ciel = fausseToile(); ciel.width = 64; ciel.height = 16;
    d.skyTex = new THREE.CanvasTexture(ciel as never); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize(); sud(d); d.scene.updateMatrixWorld(true);
    const B = EDGE.bridgeHalf, bord = -WORLD.halfH;
    // juste après le bord de l'aire de jeu : à la hauteur de la chaussée de la place (groundAt juste avant le bord)
    for (const x of [-B + 1.5, 0, B - 1.5]) expect(dessus(d.scene, x, bord - 0.05)).toBeCloseTo(groundAt(x, bord + 0.05), 3);
    // de part et d'autre du bord du tablier (hors parapet, large de 0,8 m) : même plan que le dessus du quai
    for (const sx of [-1, 1]) expect(dessus(d.scene, sx * (B - 1.5), bord - 3)).toBeCloseTo(dessus(d.scene, sx * (B + 1.5), bord - 3)!, 3);
    // le parapet se dresse sur le tablier (1,1 m, plus haut que le rayon de mesure : vu d'au-dessus, il cache le tablier)
    const haut = new THREE.Raycaster(new THREE.Vector3(B - 0.4, 3, -(bord - 20)), new THREE.Vector3(0, -1, 0), 0, 5).intersectObjects(d.scene.children, true);
    expect(haut[0].point.y).toBeCloseTo(1.1, 3);
  });
});
