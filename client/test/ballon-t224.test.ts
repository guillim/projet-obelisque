// T224 (B295) — la ficelle d'un ballon tenu penche un peu contre la dérive, sans à-coup, et la main ne bouge pas.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildBalloons } from '../src/balloons';

const banc = () => { const S = new THREE.Scene(), fx = buildBalloons(S, [[0, 0]], 6), im = S.children[0] as THREE.InstancedMesh, M = new THREE.Matrix4();
  /** Axe de la ficelle du ballon k, dans le repère du jeu (x, y, haut), et son bas. */
  const axe = (k: number) => { im.getMatrixAt(k, M); const e = M.elements, l = Math.hypot(e[4], e[5], e[6]); return { x: e[4] / l, y: -e[6] / l, z: e[5] / l, bx: e[12], by: -e[14], bz: e[13] }; };
  return { fx, im, axe }; };
const lisse = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

describe('ficelle penchée contre la dérive (B295)', () => {
  it('dérive vers +x : 5 à 12° vers −x une fois lancée ; à l\'arrêt elle se redresse ; la main reste au bout ; jamais plus de 0,7° par image', () => {
    for (const [dx, dy] of [[1, 0], [0, 1], [-0.6, -0.8]]) { const { fx, axe } = banc(); let x = 0, y = 0, t = 1000, av: ReturnType<typeof axe> | null = null, saut = 0; const lance: number[] = [], arret: number[] = [], travers: number[] = [];
      for (let k = 0; k < 1500; k++) { const v = k < 60 || k >= 780 ? 0 : 1.7; x += dx * v / 120; y += dy * v / 120; t += 1000 / 120;
        fx.begin(); fx.hold(x, y, 3, t); fx.end(t); const a = axe(0); expect(a.bx).toBeCloseTo(x, 4); expect(a.by).toBeCloseTo(y, 4);
        if (av) saut = Math.max(saut, Math.hypot(a.x - av.x, a.y - av.y)); av = a; const contre = -(a.x * dx + a.y * dy);
        if (k > 240 && k < 780) { lance.push(contre); travers.push(a.x * dy - a.y * dx); } if (k > 1100) arret.push(contre); }
      expect(lisse(lance)).toBeGreaterThan(Math.sin(5 * Math.PI / 180)); expect(lisse(lance)).toBeLessThan(Math.sin(12 * Math.PI / 180)); expect(Math.abs(lisse(travers))).toBeLessThan(0.03); expect(Math.abs(lisse(arret))).toBeLessThan(0.03); expect(saut).toBeLessThan(0.012); }
  });
  it('deux ballons qui se croisent gardent chacun leur pente ; même image redessinée : rien ne change ; un saut de place repart droit', () => {
    const { fx, im, axe } = banc(); let t = 1000, a = 0;
    for (let k = 0; k < 240; k++) { t += 1000 / 60; a += 1.5 / 60; fx.begin(); fx.hold(a, 0, 2, t); fx.hold(6 - a, 0.5, 2, t); fx.end(t); }
    expect(axe(0).x).toBeLessThan(-0.05); expect(axe(1).x).toBeGreaterThan(0.05);
    const avant = Array.from(im.instanceMatrix.array); fx.begin(); fx.hold(a, 0, 2, t); fx.hold(6 - a, 0.5, 2, t); fx.end(t); expect(Array.from(im.instanceMatrix.array)).toEqual(avant);
    fx.begin(); fx.hold(40, 40, 2, t); fx.end(t); expect(Math.abs(axe(0).x)).toBeLessThan(0.06);
  });
  it('deux mains à 30 cm l\'une de l\'autre : chaque ballon garde le sien, aucun ne penche ni ne tremble', () => {
    const { fx, axe } = banc(); let t = 1000, av = [axe(0), axe(1)], saut = 0; const pente: number[][] = [[], []];
    for (let k = 0; k < 600; k++) { t += 1000 / 60; fx.begin(); fx.hold(0, 0, 2, t); fx.hold(0.3, 0, 2, t); fx.end(t); const a = [axe(0), axe(1)]; if (k) for (const i of [0, 1]) saut = Math.max(saut, Math.hypot(a[i].x - av[i].x, a[i].y - av[i].y)); a.forEach((q, i) => pente[i].push(q.x)); av = a; }
    expect(saut).toBeLessThan(0.003); for (const p of pente) expect(Math.abs(lisse(p))).toBeLessThan(0.02);
  });
  it('lâché, il part de la même pente et se redresse ; pas de saut au moment du lâcher', () => {
    const { fx, axe } = banc(); let t = 1000, x = 0; for (let k = 0; k < 240; k++) { t += 1000 / 60; x += 1.7 / 60; fx.begin(); fx.hold(x, 0, 3, t); fx.end(t); }
    let av = axe(0), saut = 0; fx.release(x, 0, 3, t); const fin: number[] = [];
    for (let k = 0; k < 300; k++) { t += 1000 / 60; fx.begin(); fx.end(t); const a = axe(0); saut = Math.max(saut, Math.hypot(a.x - av.x, a.y - av.y)); av = a; if (k > 180) fin.push(a.x); }
    expect(saut).toBeLessThan(0.02); expect(Math.abs(lisse(fin))).toBeLessThan(0.14);
  });
});
