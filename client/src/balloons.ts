// Ballons cœur à l'hélium (T25), procéduraux : un cœur en feuille métallisée rouge, bombé, et sa ficelle, dans un seul maillage
// instancié (un appel de dessin pour tous les ballons : aux poteaux, tenus en vol, et ceux qui s'envolent une fois lâchés) ;
// les poteaux font un second petit maillage instancié. Légère oscillation, propre à chaque ballon.
// Un cœur plat vu par la tranche ne se lit plus (fine ellipse rouge) : comme un ballon retenu par sa ficelle qui se met au
// vent, chacun présente sa face à la caméra (rotation faite dans le nuanceur, aucun calcul ni appel de dessin de plus), et
// ne garde qu'un léger balancement.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundSmooth } from '@shared/world';
import { hypot } from '@shared/maths';
import { listeDeLoin } from './decor/fenetre';

const STRING = 1.6;           // m de ficelle sous le cœur
const POST_H = 1.2;          // m : hauteur du poteau (la ficelle est nouée en haut)
const HAND = 2.05;            // m au-dessus des pieds : mains tendues au-dessus de la tête (pose « pendu », people.ts)
// Ficelle penchée contre la dérive (T224, B295) : rad par m/s, au plus PENCHE_MAX (11°) ; suivie en PENCHE_S s environ, donc sans
// à-coup quand le ballon part, vire ou bute ; une fois lâché, il se redresse dans le même temps
const PENCHE_V = 0.075, PENCHE_MAX = 0.19, PENCHE_S = 0.45, PENCHE_N = 24;
/** Au-delà (m de la caméra), un cœur de 256 triangles au lieu de 840 : il fait moins de 14 pixels de large. */
export const BALLON_LOIN = 30;
const FLOAT_S = 9;            // s : durée de vie d'un ballon qui s'envole

// Cœur bombé (ballon en aluminium) : une sphère dont l'équateur est amené sur la courbe de cœur classique
// (x = 16 sin³t, y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t) et l'épaisseur aplatie (14 cm, gonflé) ; pointe en bas, 55 cm de large.
// (Sans ExtrudeGeometry : la page n'embarque pas le code des formes et de la triangulation de Three.js.)
function heartGeometry(tour = 30, haut = 16): THREE.BufferGeometry {
  const sp = new THREE.SphereGeometry(1, tour, haut).rotateX(Math.PI / 2); sp.deleteAttribute('uv'); sp.deleteAttribute('normal');
  const g = mergeVertices(sp), pos = g.attributes.position, k = 0.55 / 32;   // couture de la sphère soudée : normales lisses
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, y), t = Math.atan2(x, y), st = Math.sin(t);
    const hx = 16 * st * st * st, hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pos.setXYZ(i, hx * r * k, (hy * r + 17) * k, z * 0.26);
  }
  g.computeVertexNormals(); return g;
}

function colored(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g; if (n.attributes.uv) n.deleteAttribute('uv');
  const c = new THREE.Color(hex), a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n;
}

export interface BalloonFx {
  begin(): void;
  /** Ballon attaché au poteau i en (x, y). */
  tied(i: number, x: number, y: number, t: number): void;
  /** Ballon tenu par une personne en (x, y), pieds à la hauteur alt. */
  hold(x: number, y: number, alt: number, t: number): void;
  /** Le ballon tenu en (x, y, alt) est lâché : il s'envole seul. */
  release(x: number, y: number, alt: number, t: number): void;
  end(t: number): void;
  /** Remise à zéro (banc de test chaud, T63) : plus aucun ballon lâché en vol. */
  vider(): void;
  /** Tests : nombre de ballons dessinés. */
  count(): number;
}

export function buildBalloons(scene: THREE.Scene, spots: readonly [number, number][], max: number): BalloonFx {
  // Origine du maillage : le bas de la ficelle ; le cœur au-dessus, pointe vers le bas
  const [heart, loin] = [heartGeometry(), heartGeometry(16, 9)].map(g => colored(g.translate(0, STRING - 0.02, 0), 0xd3172f));
  const string = colored(new THREE.CylinderGeometry(0.005, 0.005, STRING, 3, 1, true).translate(0, STRING / 2, 0), 0xf2efe8);
  const knot = colored(new THREE.SphereGeometry(0.03, 5, 3).translate(0, STRING + 0.02, 0), 0xa80f22);
  const geo = mergeGeometries([heart, string, knot, loin, string, knot])!;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.5, envMapIntensity: 1.3 });
  // Face (+z local) tournée vers la caméra autour de la verticale, avant le balancement de l'instance ; normales comprises
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 bOff = cameraPosition - instanceMatrix[3].xyz; float bYaw = atan( bOff.x, bOff.z ), bc = cos( bYaw ), bs = sin( bYaw );
      mat3 bRot = mat3( bc, 0.0, -bs, 0.0, 1.0, 0.0, bs, 0.0, bc ); objectNormal = bRot * objectNormal;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n      transformed = bRot * transformed;');
  };
  const im = new THREE.InstancedMesh(geo, mat, max); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.name = 'ballons'; scene.add(im);
  listeDeLoin(im, [heart, string, knot].reduce((s, g) => s + g.attributes.position.count, 0), BALLON_LOIN);   // T432
  // Poteaux : fût vert sombre à boule, comme le mobilier parisien (un par emplacement)
  const postGeo = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.035, 0.045, POST_H, 8, 1).translate(0, POST_H / 2, 0), 0x26332c),
    colored(new THREE.SphereGeometry(0.06, 8, 5).translate(0, POST_H, 0), 0x26332c),
    colored(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 10, 1).translate(0, 0.025, 0), 0x1d2621),
  ])!;
  const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 }), spots.length);
  posts.name = 'poteaux-ballons'; scene.add(posts);
  const floaters: { x: number; y: number; z: number; t0: number; ph: number; px: number; py: number }[] = [];
  // ballons tenus, retrouvés d'une image à l'autre par leur place (une main ne fait pas 60 cm en une image) : la main, l'inclinaison
  // (rad, vers où la ficelle penche dans le repère du jeu), le rythme du balancement, la dernière image où il a servi
  const tenus = Array.from({ length: PENCHE_N }, () => ({ x: 0, y: 0, px: 0, py: 0, ph: 0, t: -1e9, image: -1 })); let image = 0;
  const tenu = (x: number, y: number, t: number, libre: boolean) => {
    let q = null, d = 0.6; for (let i = 0; i < PENCHE_N; i++) { const p = tenus[i], e = hypot(p.x - x, p.y - y); if (e < d && Math.abs(t - p.t) < 300 && (!libre || p.image !== image)) { d = e; q = p; } }
    return q;
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  spots.forEach(([x, y], i) => posts.setMatrixAt(i, M.makeTranslation(x, groundSmooth(x, y), -y)));
  let n = 0;
  const put = (x: number, y: number, z: number, t: number, ph: number, amp: number, sc = 1, px = 0, py = 0) => {
    if (n >= max) return;
    E.set(Math.sin(t * 1.1 + ph) * amp, Math.sin(t * 0.4 + ph) * 0.35, Math.cos(t * 0.83 + ph * 1.7) * amp, 'YXZ');   // balancement seul (la face suit la caméra)
    Q.setFromEuler(E); const a = hypot(px, py); if (a > 1e-5) Q.premultiply(QP.setFromAxisAngle(P.set(-py / a, 0, -px / a), a));   // axe horizontal, en travers de la pente
    M.compose(P.set(x, z, -y), Q, S.setScalar(sc)); im.setMatrixAt(n++, M);
  };
  return {
    begin() { n = 0; image++; },
    tied(i, x, y, t) {
      put(x, y, groundSmooth(x, y) + POST_H, t / 1000, i * 2.1, 0.09);
    },
    hold(x, y, alt, t) {
      let q = tenu(x, y, t, true);
      if (!q) { q = tenus[0]; for (let i = 1; i < PENCHE_N; i++) if (tenus[i].t < q.t) q = tenus[i]; q.x = x; q.y = y; q.px = q.py = 0; q.ph = x * 0.7; q.t = t; }
      const dt = (t - q.t) / 1000;
      if (dt > 0) {
        const vx = (x - q.x) / dt, vy = (y - q.y) / dt, v = hypot(vx, vy), g = v > 1e-6 ? -Math.min(PENCHE_MAX, v * PENCHE_V) / v : 0, k = 1 - Math.exp(-dt / PENCHE_S);
        q.px += (vx * g - q.px) * k; q.py += (vy * g - q.py) * k;
      }
      q.x = x; q.y = y; q.t = t; q.image = image;
      put(x, y, groundSmooth(x, y) + alt + HAND, t / 1000, q.ph, 0.05, 1, q.px, q.py);
    },
    release(x, y, alt, t) { const q = tenu(x, y, t, false); floaters.push({ x, y, z: groundSmooth(x, y) + alt + HAND, t0: t, ph: q?.ph ?? x * 0.7, px: q?.px ?? 0, py: q?.py ?? 0 }); },
    vider() { floaters.length = 0; for (let i = 0; i < PENCHE_N; i++) tenus[i].t = -1e9; },
    end(t) {
      for (let k = floaters.length - 1; k >= 0; k--) {
        const f = floaters[k], a = (t - f.t0) / 1000;
        if (a > FLOAT_S) { floaters.splice(k, 1); continue; }
        // Monte de plus en plus vite et dérive, rapetisse dans le ciel
        put(f.x + Math.sin(a * 0.6 + f.ph) * a * 0.5, f.y + a * 0.6, f.z + a * 1.2 + a * a * 0.25, t / 1000, f.ph, 0.05 + 0.11 * Math.min(1, a), 1 - a / FLOAT_S * 0.4, f.px * Math.exp(-a / PENCHE_S), f.py * Math.exp(-a / PENCHE_S));
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    },
    count: () => n,
  };
}
