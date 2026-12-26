// Traîneau du Père Noël (trajectoire, halte : shared/noel.ts) : caisse à volutes, patins dorés, hotte pleine, Père Noël aux rênes et six rennes au
// galop. Trois appels de dessin : le traîneau, les corps des rennes, leurs pattes (deux os chacune : cuisse et canon, en instances).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ATTELAGE, RENNES, traineau } from '@shared/noel';
import { box, colored, vcSmooth, type Part } from './outils';

const ROUGE = 0xa81420, OR = 0xe3ad3e, BLANC = 0xeef2f8, CUIR = 0x4a2a16, PELAGE = 0x7a5232, CLAIR = 0xc9b08c, BOIS = 0xd2b98f, PEAU = 0xd99c7c;
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 6, 4).scale(sx, sy, sz).translate(x, y, z);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tube = (pts: THREE.Vector3[], r: number, s = 6, n = 0) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || pts.length * 4, r, s);
/** Membre conique de a à b. */
function os(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, s = 6): THREE.BufferGeometry { const l = a.distanceTo(b); return new THREE.CylinderGeometry(rb, ra, l, s).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
/** Écart du Père Noël à l'axe du traîneau (m) : il est assis à droite. */
const PERE = 0.25;
const poser = (g: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0, ry = 0) => g.rotateZ(rz).rotateY(ry).translate(x, y, z);

function caisse(): THREE.BufferGeometry {
  const p: Part[] = [];
  // flancs : silhouette en S, extrudée, liseré doré
  const s = new THREE.Shape(); s.moveTo(-1.05, 0.35); s.bezierCurveTo(-1.35, 0.8, -1.35, 1.3, -1.5, 1.72); s.bezierCurveTo(-1.2, 1.82, -0.85, 1.5, -0.6, 1.12); s.bezierCurveTo(-0.3, 0.86, 0.3, 0.84, 0.55, 0.95); s.bezierCurveTo(0.95, 1.1, 1.1, 1.42, 1.42, 1.5); s.bezierCurveTo(1.72, 1.5, 1.72, 1.16, 1.48, 1.16); s.bezierCurveTo(1.35, 0.8, 1.2, 0.42, 0.85, 0.35); s.closePath();
  const pts = s.getSpacedPoints(30).map(q => V(q.x, q.y, 0));
  for (const z of [-0.6, 0.6]) { p.push([new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, z - 0.035), ROUGE], [tube(pts.map(q => V(q.x, q.y, z * 1.075)), 0.026, 3, 30), OR]);
    for (const [x, y, r] of [[-1.02, 1.05, 0.15], [1.05, 0.95, 0.13], [0, 0.6, 0.12]]) p.push([new THREE.TorusGeometry(r, 0.02, 4, 12).translate(x, y, z * 1.1), OR]);
    p.push([tube([V(-1.75, 0.16, z), V(-1.2, 0.04, z), V(0, 0.03, z), V(1.3, 0.04, z), V(1.95, 0.2, z), V(2.2, 0.55, z), V(2.02, 0.82, z), V(1.82, 0.66, z)], 0.045, 5, 24), OR]);
    for (const x of [-0.85, 0.05, 0.95]) p.push([os(V(x, 0.04, z), V(x * 0.9, 0.42, z * 0.92), 0.03, 0.036, 7), OR]); }
  p.push([box(2.1, 0.09, 1.2, -0.05, 0.42, 0), CUIR], [box(0.1, 1.15, 1.18, -1.28, 1.05, 0).rotateZ(0), ROUGE], [box(0.09, 0.75, 1.18, 1.28, 0.9, 0), ROUGE]);
  p.push([box(0.6, 0.14, 1.06, -0.2, 0.82, 0), 0x5c1016], [poser(box(0.13, 0.62, 1.06), -0.53, 1.12, 0, 0.16), 0x5c1016]);
  // hotte et cadeaux
  p.push([new THREE.SphereGeometry(0.56, 9, 6).scale(0.8, 1.05, 0.98).translate(-0.98, 1.42, 0), 0x6e4322], [new THREE.TorusGeometry(0.3, 0.05, 6, 16).rotateX(Math.PI / 2).translate(-0.98, 1.93, 0), 0x8a5a30]);
  for (const [x, y, z, w, c, d, a] of [[-0.98, 2.1, 0.12, 0.34, 0x1d5a8c, BLANC, 0.3], [-1.12, 2.06, -0.22, 0.27, 0x1d6b43, OR, -0.5], [-0.78, 2.05, -0.12, 0.24, ROUGE, OR, 0.8], [-0.98, 2.32, -0.04, 0.2, 0x6a2c86, OR, 0.2]]) { p.push([poser(box(w, w, w), x, y, z, 0.12, a), c], [poser(box(w * 1.03, w * 1.03, 0.05), x, y, z, 0.12, a), d], [poser(box(0.05, w * 1.03, w * 1.03), x, y, z, 0.12, a), d]); }
  // Père Noël assis à droite, bras aux rênes ; la place de gauche est pour un passager
  const n0 = p.length;
  p.push([new THREE.SphereGeometry(0.34, 9, 6).scale(0.95, 1.12, 1.05).translate(-0.12, 1.28, 0), ROUGE], [new THREE.TorusGeometry(0.335, 0.045, 5, 14).rotateX(Math.PI / 2).scale(0.98, 1, 1.06).translate(-0.11, 1.14, 0), 0x14100e], [box(0.03, 0.1, 0.12, 0.235, 1.14, 0), OR], [os(V(0.2, 1.2, 0), V(0.14, 1.55, 0), 0.05, 0.04), BLANC]);
  for (const z of [-0.16, 0.16]) p.push([os(V(-0.05, 1.0, z), V(0.42, 0.98, z * 1.2), 0.15, 0.12), ROUGE], [os(V(0.42, 0.98, z * 1.2), V(0.52, 0.6, z * 1.2), 0.11, 0.1), ROUGE], [ball(0.12, 0.6, 0.53, z * 1.2, 1.5, 0.75, 0.9), 0x14100e], [new THREE.TorusGeometry(0.1, 0.035, 6, 12).rotateX(Math.PI / 2).translate(0.52, 0.66, z * 1.2), BLANC]);
  for (const z of [-1, 1]) p.push([os(V(-0.1, 1.52, z * 0.28), V(0.2, 1.3, z * 0.36), 0.12, 0.09), ROUGE], [os(V(0.2, 1.3, z * 0.36), V(0.52, 1.4, z * 0.2), 0.09, 0.075), ROUGE], [new THREE.TorusGeometry(0.07, 0.03, 6, 12).rotateY(1.2).translate(0.5, 1.39, z * 0.2), BLANC], [ball(0.075, 0.59, 1.42, z * 0.18), 0x1a1614]);
  p.push([ball(0.175, -0.06, 1.8, 0), PEAU], [ball(0.17, 0.03, 1.69, 0, 0.9, 1.15, 1), BLANC], [ball(0.1, 0.08, 1.56, 0, 0.9, 1.3, 1), BLANC], [ball(0.034, 0.125, 1.8, 0), 0xc96f58], [ball(0.05, 0.11, 1.755, 0.05, 1, 0.55, 1.3), BLANC], [ball(0.05, 0.11, 1.755, -0.05, 1, 0.55, 1.3), BLANC]);
  for (const z of [-1, 1]) p.push([ball(0.016, 0.105, 1.85, z * 0.06), 0x101010]);
  p.push([new THREE.TorusGeometry(0.17, 0.045, 5, 12).rotateX(Math.PI / 2).translate(-0.07, 1.9, 0), BLANC], [new THREE.ConeGeometry(0.17, 0.32, 14).rotateZ(0.3).translate(-0.12, 2.04, 0), ROUGE], [os(V(-0.17, 2.16, 0), V(-0.36, 2.06, 0), 0.055, 0.035), ROUGE], [ball(0.055, -0.4, 2.0, 0), BLANC]);
  for (let k = n0; k < p.length; k++) p[k][0].translate(0, 0, PERE);
  // rênes et timon jusqu'aux rennes
  const L = RENNES / 2 * ATTELAGE + 1.2; for (const z of [-1, 1]) p.push([tube([V(0.6, 1.42, PERE + z * 0.17), V(1.6, 1.5, z * 0.5), V(L * 0.45, 1.2, z * 0.62), V(L, 1.35, z * 0.62)], 0.012, 3, 14), CUIR]);
  p.push([tube([V(1.4, 0.55, 0), V(2.4, 0.75, 0), V(L * 0.6, 0.85, 0), V(L, 0.9, 0)], 0.03, 5, 12), CUIR]);
  return colored(p);
}
const rond = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, r > 0.1 ? 7 : 4, r > 0.1 ? 5 : 3).scale(sx, sy, sz).translate(x, y, z);
// Renne tourné vers +x, garrot vers 1,15 m ; les pattes sont à part
const HANCHES = [[0.42, 0.98, 0.15], [0.42, 0.98, -0.15], [-0.48, 0.98, 0.15], [-0.48, 0.98, -0.15]];
function renne(): THREE.BufferGeometry {
  const p: Part[] = [];
  p.push([rond(0.3, 0.32, 1.13, 0, 1.25, 1.02, 0.82), PELAGE], [rond(0.27, -0.1, 1.12, 0, 1.6, 0.94, 0.86), PELAGE], [rond(0.28, -0.48, 1.13, 0, 1.05, 1.02, 0.86), PELAGE], [rond(0.24, 0.08, 1.0, 0, 1.7, 0.7, 0.8), CLAIR]);
  p.push([os(V(0.5, 1.2, 0), V(0.86, 1.62, 0), 0.19, 0.115, 8), PELAGE], [os(V(0.58, 1.08, 0), V(0.86, 1.5, 0), 0.15, 0.09, 7), CLAIR]);
  p.push([rond(0.135, 0.93, 1.7, 0, 1.15, 0.95, 0.85), PELAGE], [os(V(0.96, 1.69, 0), V(1.24, 1.57, 0), 0.105, 0.068, 7), PELAGE], [rond(0.074, 1.24, 1.57, 0), CLAIR]);
  for (const z of [-1, 1]) { p.push([rond(0.024, 1.03, 1.75, z * 0.1), 0x0c0a09], [rond(0.075, 0.84, 1.8, z * 0.17, 0.5, 0.45, 1.3), PELAGE]);
    // bois : merrain qui part en arrière puis se redresse, andouillers
    const M = [V(0.88, 1.8, z * 0.06), V(0.72, 2.02, z * 0.2), V(0.66, 2.28, z * 0.31), V(0.8, 2.52, z * 0.29)]; p.push([tube(M, 0.022, 3, 5), BOIS]);
    for (const [a, b] of [[V(0.8, 1.92, z * 0.13), V(1.02, 2.06, z * 0.17)], [V(0.7, 2.12, z * 0.25), V(0.9, 2.26, z * 0.3)], [V(0.66, 2.3, z * 0.31), V(0.52, 2.5, z * 0.38)], [V(0.72, 2.42, z * 0.3), V(0.94, 2.46, z * 0.3)]]) p.push([os(a, b, 0.018, 0.008, 3), BOIS]); }
  p.push([rond(0.075, -0.8, 1.24, 0, 1.2, 1.4, 0.7), BLANC]);
  for (const x of [0.34, -0.12]) p.push([new THREE.TorusGeometry(0.285, 0.026, 3, 10).rotateY(Math.PI / 2).scale(1, 1.04, 0.86).translate(x, 1.12, 0), ROUGE]);
  p.push([new THREE.TorusGeometry(0.175, 0.03, 4, 10).rotateY(Math.PI / 2).rotateZ(0.75).translate(0.63, 1.34, 0), ROUGE]);
  for (let k = 0; k < 5; k++) { const a = k / 4 * Math.PI + Math.PI; p.push([rond(0.034, 0.68 + 0.05 * Math.sin(a), 1.31 + 0.17 * Math.sin(a) * 0.9, 0.17 * Math.cos(a)), OR]); }
  return colored(p);
}
// Segment de patte unitaire (0 → −1 en y), dessiné deux fois : cuisse large et canon fin (échelle)
const segment = () => colored([[new THREE.CylinderGeometry(1, 0.62, 1, 5, 1, true).translate(0, -0.5, 0), PELAGE], [new THREE.CylinderGeometry(0.66, 0.7, 0.1, 5).translate(0, -1, 0), 0x1c1512]]);

/** Un renne au repos, debout sur ses quatre pattes : une géométrie, sans rien qui bouge. */
export function renneDebout(): THREE.BufferGeometry {
  const l: Part[] = []; for (const [x, y, z] of HANCHES) l.push([os(V(x, y, z), V(x - 0.03, 0.5, z), 0.09, 0.055, 5), PELAGE], [os(V(x - 0.03, 0.5, z), V(x, 0, z), 0.05, 0.045, 5), PELAGE], [os(V(x, 0.09, z), V(x, 0, z), 0.055, 0.06, 5), 0x1c1512]);
  return mergeGeometries([renne(), colored(l)])!;
}
export interface VueTraineau { objets: THREE.Object3D[]; maj(t: number): void; nez: THREE.Vector3; arriere: THREE.Vector3 }
export function construireTraineau(): VueTraineau {
  const tr = new THREE.Mesh(caisse(), vcSmooth), corps = new THREE.InstancedMesh(renne(), vcSmooth, RENNES), pattes = new THREE.InstancedMesh(segment(), vcSmooth, RENNES * 8);
  tr.name = 'noel-traineau'; corps.name = 'noel-rennes'; pattes.name = 'noel-pattes'; for (const o of [tr, corps, pattes]) { o.frustumCulled = false; o.castShadow = false; }
  const E = new THREE.Euler(0, 0, 0, 'YZX'), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), p = V(0, 0, 0), un = V(1, 1, 1), a = V(0, 0, 0), e = V(0, 0, 0), Z = V(0, 0, 1), nez = V(0, 0, 0), arriere = V(0, 0, 0), ici = traineau(0);
  const cadre = (t: number, av: number, lat: number, saut = 0) => { const s = traineau(t, av, ici); E.set(s.roulis, s.h, s.pente); q.setFromEuler(E); p.set(0, saut, lat).applyQuaternion(q); p.x += s.x; p.y += s.z; p.z -= s.y; };
  return { objets: [tr, corps, pattes], nez, arriere, maj(t) {
    cadre(t, 0, 0); const va = ici.allure, gal = ici.tour * 57.45; p.y += 0.05 * Math.sin(t * 3) * va; tr.position.copy(p); tr.quaternion.copy(q); arriere.set(-1.6, 0.4, 0).applyQuaternion(q).add(p);
    for (let i = 0; i < RENNES; i++) {
      const ph = gal + i * 1.9, tete = (1 - va) * 0.03 * Math.sin(t * 1.3 + i * 2); cadre(t, 1.9 + (Math.floor(i / 2) + 0.5) * ATTELAGE, i % 2 ? 0.62 : -0.62, 0.13 * Math.sin(ph) * va); q.multiply(q2.setFromAxisAngle(Z, 0.1 * Math.cos(ph + 0.5) * va + tete));
      corps.setMatrixAt(i, M.compose(p, q, un)); if (i === RENNES - 1) nez.set(1.32, 1.58, 0).applyQuaternion(q).add(p);
      for (let k = 0; k < 4; k++) {   // galop : les avants ensemble, les arrières en opposition
        const av = k < 2, u = ph + (av ? 0 : 2.6) + (k % 2) * 0.5, b1 = va * ((av ? 0.25 : -0.15) + 0.85 * Math.sin(u)), b2 = b1 + va * (av ? -1 : 0.75) * (0.55 + 0.55 * Math.cos(u));
        a.fromArray(HANCHES[k]).applyQuaternion(q).add(p); q2.setFromAxisAngle(Z, b1).premultiply(q); pattes.setMatrixAt(i * 8 + k * 2, M.compose(a, q2, e.set(0.095, 0.5, 0.075)));
        e.set(0, -0.48, 0).applyQuaternion(q2); a.add(e); q2.setFromAxisAngle(Z, b2).premultiply(q); pattes.setMatrixAt(i * 8 + k * 2 + 1, M.compose(a, q2, e.set(0.05, 0.52, 0.045)));
      }
    }
    corps.instanceMatrix.needsUpdate = pattes.instanceMatrix.needsUpdate = true;
  } };
}
