// T244 (B315) — fumée et flammes dessinées de la plus lointaine à la plus proche, sans navigateur : on lit l'index que le jeu écrit.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildExplosions } from '../src/explosion';
import { VENT_XZ } from '../src/effects';
import { objets } from './jauge-alloc';

const LANGUES = 320, TRAITS = 416, PAS = 13;
function banc() {
  const scene = new THREE.Scene(), fx = buildExplosions(scene), m = scene.getObjectByName('explosions') as THREE.Mesh, g = m.geometry, index = g.index!, buf = (g.attributes.aPos as THREE.InterleavedBufferAttribute).data;
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500); let envois = 0, vue = index.version;
  // ce que fait le rendu : la caméra est vue, l'index modifié est envoyé
  const rendre = () => { m.onBeforeRender(null as never, scene, cam, g, m.material as THREE.Material, null as never); if (index.version !== vue) { envois++; vue = index.version; } buf.clearUpdateRanges(); };
  const regarder = (x: number, y: number, vx: number, vy: number) => { cam.position.set(x, 2.9, -y); cam.lookAt(vx, 1, -vy); cam.updateMatrixWorld(true); };
  /** Places dans l'ordre de dessin. */
  const ordre = () => { const o: number[] = []; for (let i = 0; i < g.drawRange.count; i += 6) { const a = index.array, v = a[i]; expect([a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]]).toEqual([v + 1, v + 2, v, v + 2, v + 3]); expect(v % 4).toBe(0); o.push(v / 4); } return o; };
  const genre = (s: number) => buf.array[s * 4 * PAS + 10];
  // la fumée se couche avec l'âge (T251) : la part est lue dans le vertex shader, pour que le tri ne puisse pas s'en écarter
  const couche = Number(/tv = \( t - k \) \* \( 1\.0 \+ ([\d.]+) \* t \)/.exec((m.material as THREE.ShaderMaterial).vertexShader)![1]); expect(couche).toBeGreaterThan(0);
  /** Recul du centre d'une particule, refait ici d'après le vertex shader. */
  const recul = (s: number, t: number) => { const d = buf.array, o = s * 4 * PAS, a = Math.max(0, t - d[o + 6]), g1 = genre(s), k = g1 < -0.5 ? a : (1 - Math.exp(-3.6 * a)) / 3.6, w = g1 < -0.5 ? 0 : a - k, wv = w * (1 + couche * a);
    return new THREE.Vector3(d[o] + d[o + 3] * k + VENT_XZ[0] * wv, d[o + 1] + d[o + 4] * k + (g1 < 0.5 ? 1.6 : 1.7 - 3.6 * (g1 - 1)) * w, d[o + 2] + d[o + 5] * k + VENT_XZ[1] * wv).sub(cam.position).dot(cam.getWorldDirection(new THREE.Vector3())); };
  return { fx, g, rendre, regarder, ordre, genre, recul, envois: () => envois, index };
}
/** Deux épaves qui brûlent, l'une derrière l'autre dans l'axe du regard. */
function brule(b: ReturnType<typeof banc>, t0: number, s: number, places: number[][]) { let t = t0; for (; t < t0 + s * 1000; t += 1000 / 60) { places.forEach(([x, y], i) => b.fx.epave(i, x, y, 0, 0, true, 12, t)); b.fx.update(t); b.rendre(); } return t - 1000 / 60; }

describe('T244, B315 : fumée et flammes triées', () => {
  it('deux épaves : du plus loin au plus proche, d\'où qu\'on regarde ; lueurs d\'abord, étincelles à la fin, rien que des vivantes', () => {
    const b = banc(); b.regarder(20, 0, 0, 0); let t = brule(b, 1000, 6, [[0, 0], [9, 0]]);
    for (const [x, y] of [[20, 0], [-14, 0], [4, 18]]) {
      b.regarder(x, y, 4, 0); b.rendre(); t = brule(b, t + 1000 / 60, 0.05, [[0, 0], [9, 0]]);
      const o = b.ordre(), st = b.fx.stats(t); expect(o.length).toBe(st.vivantes); expect(new Set(o).size).toBe(o.length);
      const rang = o.map(s => b.genre(s) > 2.5 ? 0 : s < TRAITS ? 1 : 2); expect([...rang].sort()).toEqual(rang); expect(rang.filter(r => r === 0).length).toBe(2);
      const corps = o.filter(s => s < TRAITS && b.genre(s) < 2.5), cle = corps.map(s => b.recul(s, (t - 1000) / 1000) - (b.genre(s) < -0.5 ? 2.5 : 0));
      expect(corps.length).toBeGreaterThan(30); for (let i = 1; i < cle.length; i++) expect(cle[i]).toBeLessThanOrEqual(cle[i - 1] + 1e-3);
      // ce qui se voyait : la fumée de l'épave proche passe après les flammes de l'autre
      if (y === 0) { const loin = corps.filter(s => s >= LANGUES).sort((p, q) => b.recul(q, 0) - b.recul(p, 0))[0], proche = corps.filter(s => s < LANGUES).sort((p, q) => b.recul(p, (t - 1000) / 1000) - b.recul(q, (t - 1000) / 1000))[0];
        expect(o.indexOf(proche)).toBeGreaterThan(o.indexOf(loin)); }
    }
  });
  it('une seule épave : ses flammes restent devant sa fumée fraîche, comme avant', () => {
    const b = banc(); b.regarder(-12, 0, 0, 0); const t = brule(b, 1000, 4, [[0, 0]]), o = b.ordre(), s = (t - 1000) / 1000;
    const langues = o.filter(p => p >= LANGUES && p < TRAITS), fraiche = o.filter(p => p < LANGUES && b.genre(p) < 2.5 && b.recul(p, s) > 12);
    expect(langues.length).toBeGreaterThan(3); expect(fraiche.length).toBeGreaterThan(3); expect(Math.min(...langues.map(p => o.indexOf(p)))).toBeGreaterThan(Math.max(...fraiche.map(p => o.indexOf(p))));
  });
  it('borné : rien d\'envoyé quand rien ne change, index vide au repos', () => {
    const b = banc(); b.regarder(-12, 0, 0, 0); b.rendre(); b.fx.boom(0, 0, 1000); for (let i = 0; i < 5; i++) b.fx.update(1000 + i); 
    b.rendre(); const e = b.envois(); expect(e).toBeGreaterThan(0); b.fx.update(1004); b.rendre(); expect(b.envois()).toBe(e);
    b.fx.update(60000); expect(b.g.drawRange.count).toBe(0);
  });
  it('le tri n\'alloue rien : lots pleins, caméra qui tourne autour', () => {
    const b = banc(); for (let i = 0; i < 6; i++) b.fx.boom(i * 3, 0, 1000); b.fx.update(1000); let a = 0;
    const r = objets(() => { a += 0.05; b.regarder(8 + 20 * Math.cos(a), 20 * Math.sin(a), 8, 0); b.fx.update(1000 + a % 0.2); b.rendre(); }, 100, 300);
    // témoin dans la même mesure : ce que l'essai crée lui-même (caméra, plages rendues), rien dans les fonctions du tri
    expect([...r.par].filter(([ou]) => /^(trier|reculDe|pose)$/.test(ou)).reduce((n, [, v]) => n + v, 0)).toBeLessThan(1);
  });
});
