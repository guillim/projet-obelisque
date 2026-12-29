// T782 (B716) : le lointain du sud, coupé en pièces que les lieux chaînés `bourbon`, `esplanade` et `invalides` nomment dans `remplace`. Aucune ne
// dessine : ce sont des interrupteurs que zones.ts cache et montre. Lieu fermé, la ville est celle d'avant, sans appel de dessin de plus.
//  - `bourbon-loin` et `esplanade-loin` replient leur part de `lointain-ville` (comme `rive-loin`, T503) ;
//  - `bourbon-massifs` et `esplanade-massifs` replient leurs images d'arbres de `t210-massifs` ;
//  - `pont-loin` (sud.ts) replie le pont de la Concorde ; `dome-loin` (lointain.ts, `poserVrais`) la carte du dôme doré.
import * as THREE from 'three';
import type { Maille } from '../lointain';
import { PLIS, plierVille, trianglesDans } from './rive-loin';

type Rect = { readonly x: readonly [number, number]; readonly y: readonly [number, number] };
/** Cadre du lieu `bourbon` sur la rive gauche (repère du jeu) : le palais, les îlots, le quai et son parapet. */
export const BOURBON = { x: [-300, 110], y: [-520, -338] } as const;
/** L'esplanade telle que la ville lointaine la peint (à l'ouest de sa vraie place) : la pelouse, et les îlots posés sur le vrai axe, derrière `BOURBON`. */
export const ESPLANADE: readonly Rect[] = [{ x: [-496, -296], y: [-693, -363] }, { x: [-251, -69], y: [-699, -527] }];
/** Images d'arbres de l'esplanade, derrière `BOURBON`. */
const ESPLANADE_ARBRES: Rect = { x: [-300, 110], y: [-700, BOURBON.y[0]] };

/** Avant `V.geo` : des sommets doubles, que seul `bourbon-loin` dessine, pour ce qui est à cheval sur le bord du cadre. Rend : sommet, son double.
 *  - la chaussée du quai, deux immeubles et un îlot, à l'est, sont resserrés hors du cadre : le voisin commence alors à x = 110, pignon compris ;
 *  - le parapet, d'un seul tenant sur 1 120 m, devient ses deux bouts. Coupé d'avance, son arête bougeait d'une fraction de pixel lieu fermé. Il faut six
 *    faces : ses trois longues, ses deux extrémités (cachées), et la dalle de chaussée devant le palais, que le lieu replie, prête la sienne. */
export function serrerSud(m: Maille): Map<number, number> {
  const [ouest, est] = BOURBON.x, [y0, y1] = BOURBON.y, serre = new Map<number, number>(), T = [m.p, m.u, m.c, m.m], pas = [3, 2, 3, 3];
  const doubler = (v: number, rang: number, x: number) => { const n = m.p.length / 3; serre.set(rang, n); T.forEach((t, k) => { for (let c = 0; c < pas[k]; c++) t.push(t[v * pas[k] + c]); }); m.p[3 * n] = x; };
  const objets = m.parts.map((q, k) => { const a = q[2], b = m.parts[k + 1]?.[2] ?? m.p.length / 3, o = { a, b, x0: 1e9, x1: -1e9, bas: 1e9, haut: -1e9 };
    for (let v = a; v < b; v++) { const x = m.p[3 * v], y = -m.p[3 * v + 2]; o.x0 = Math.min(o.x0, x); o.x1 = Math.max(o.x1, x); o.bas = Math.min(o.bas, y); o.haut = Math.max(o.haut, y); }
    return o; }).filter(o => o.bas > y0 && o.haut < y1);
  // un objet sans triangle : `geo` l'écarte, et les doubles n'agrandissent la sphère d'aucun autre
  m.objet(0, 0);
  for (const { a, b, x0, x1 } of objets) if (x0 < est && x1 > est) {
    if (x0 >= ouest) { for (let v = a; v < b; v++) doubler(v, v, est + (m.p[3 * v] - x0) * (x1 - est) / (x1 - x0)); continue; }
    // le parapet ; la dalle, au même azimut, est dans son secteur : elle est dessinée quand il l'est
    const faces = Array.from({ length: (b - a) / 4 }, (_, k) => a + 4 * k), bout = (v: number) => m.p[3 * v] === m.p[3 * v + 3] && m.p[3 * v] === m.p[3 * v + 6];
    const libres = [...faces.filter(bout), ...objets.filter(o => o.b - o.a === 4 && o.x0 === -o.x1).map(o => o.a)];
    faces.filter(v => !bout(v)).forEach((f, k) => { for (let c = 0; c < 4; c++) { const x = m.p[3 * (f + c)]; doubler(f + c, f + c, Math.min(x, ouest)); doubler(f + c, libres[k] + c, Math.max(x, est)); } });
  }
  return serre;
}
const large = (q: Rect): Rect => ({ x: [q.x[0] - 0.01, q.x[1] + 0.01], y: q.y });
/** Rangs des triangles que `bourbon-loin` replie, et de ceux qu'il resserre. */
export function trianglesBourbon(g: THREE.BufferGeometry): number[] {
  const ix = g.index!.array, serre = g.userData.serre as ReadonlyMap<number, number>, out = trianglesDans(g, large(BOURBON)).filter(i => !serre.has(ix[i]));
  for (let i = 0; i < ix.length; i += 3) if (serre.has(ix[i])) out.push(i);
  return out;
}
export const trianglesEsplanade = (g: THREE.BufferGeometry): number[] => ESPLANADE.flatMap(q => trianglesDans(g, q));
PLIS['bourbon-loin'] = trianglesBourbon; PLIS['esplanade-loin'] = trianglesEsplanade;

/** Pose les interrupteurs de `lointain-ville`. */
export function sudLoin(scene: THREE.Scene): void {
  const serre = (scene.getObjectByName('lointain-ville') as THREE.Mesh | undefined)?.geometry.userData.serre as Map<number, number> | undefined;
  const b = plierVille(scene, trianglesBourbon, serre), e = plierVille(scene, trianglesEsplanade);
  if (b) b.name = 'bourbon-loin';
  if (e) e.name = 'esplanade-loin';
}
/** Pose les témoins des images d'arbres : celles d'un témoin caché sont réduites à un point, à leur rang (le `garde` de la rue Royale compte sur l'ordre). */
export function massifsSud(scene: THREE.Scene): void {
  const w = scene.getObjectByName('t210-massifs') as THREE.InstancedMesh | undefined; if (!w) return;
  const M = w.instanceMatrix, m0 = M.array.slice(), prev = scene.onBeforeRender;
  const piece = (q: Rect) => { const t = new THREE.Object3D(), rangs: number[] = []; scene.add(t);
    for (let k = 0; k < M.count; k++) { const x = m0[16 * k + 12], y = -m0[16 * k + 14]; if (x > q.x[0] && x < q.x[1] && y > q.y[0] && y <= q.y[1]) rangs.push(k); }
    return { t, rangs, vu: true }; };
  const pieces = [piece(BOURBON), piece(ESPLANADE_ARBRES)], [b, e] = pieces.map(p => p.t);
  // les noms en toutes lettres : le contrôle des lieux les lit dans la source (`nomsPlace`, test/lieu/monde.mjs)
  b.name = 'bourbon-massifs'; e.name = 'esplanade-massifs';
  scene.onBeforeRender = (...a) => { prev.apply(scene, a);
    for (const p of pieces) if (p.t.visible !== p.vu) { p.vu = p.t.visible; M.needsUpdate = true;
      // les échelles seules : la place et le drapeau de la matrice restent
      for (const k of p.rangs) for (const c of [0, 1, 2, 4, 5, 6, 8, 9, 10]) M.array[16 * k + c] = p.vu ? m0[16 * k + c] : 0; } };
}
