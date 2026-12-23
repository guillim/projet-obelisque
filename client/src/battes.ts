// Battes de baseball (dessin original, sans marque) : un seul maillage instancié pour moi et les autres joueurs, dans la scène dès le
// chargement, dessiné seulement quand quelqu'un en tient une. Le manche est à l'origine, le bout vers +x.
import * as THREE from 'three';

const PROFIL: [number, number, number][] = [   // [x (m), rayon, teinte de la bande qui part d'ici]
  [-0.1, 0, 0x2a1c12], [-0.1, 0.026, 0x2a1c12], [-0.078, 0.026, 0x2a1c12], [-0.066, 0.015, 0x1b1b1e], [0.2, 0.0155, 0xb98448], [0.34, 0.02, 0xc08d50], [0.5, 0.029, 0xc49255], [0.62, 0.034, 0x7a2a22], [0.645, 0.0345, 0xc49255], [0.74, 0.0345, 0xc49255], [0.765, 0.028, 0xb98448], [0.772, 0, 0xb98448]];
export interface Battes { debut(): void; pose(p: THREE.Vector3, axe: THREE.Vector3): void; fin(): void }
export function buildBattes(scene: THREE.Scene, max = 13): Battes {
  const SEG = 9, pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  for (let i = 0; i < PROFIL.length - 1; i++) {
    const [x0, r0, h] = PROFIL[i], [x1, r1] = PROFIL[i + 1], l = Math.hypot(x1 - x0, r1 - r0), nx = (r0 - r1) / l, nr = (x1 - x0) / l; c.setHex(h);
    for (let k = 0; k < SEG; k++) {
      const P = (x: number, r: number, a: number) => { const s = Math.sin(a), t = Math.cos(a); pos.push(x, r * t, r * s); nor.push(nx, nr * t, nr * s); col.push(c.r, c.g, c.b); }, a0 = k / SEG * 6.28319, a1 = (k + 1) / SEG * 6.28319;
      if (r0 > 0) { P(x0, r0, a0); P(x0, r0, a1); P(x1, r1, a0); } if (r1 > 0) { P(x1, r1, a0); P(x0, r0, a1); P(x1, r1, a1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 }), max);
  im.name = 'battes'; im.count = 0; im.frustumCulled = false; im.castShadow = true; scene.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), un = new THREE.Vector3(1, 1, 1);
  return {
    debut() { im.count = 0; },
    pose(p, axe) { if (im.count < max) im.setMatrixAt(im.count++, m.compose(p, q.setFromUnitVectors(X, axe), un)); },
    fin() { if (im.count) im.instanceMatrix.needsUpdate = true; },
  };
}
