// Pose assise des corps de foule (T280, B577) : l'attente, cuisses à l'horizontale (les tibias gardent leur aplomb), mains sur les
// cuisses. La cuisson pose les pieds au sol : le bassin arrive alors à hauteur d'une chaise. Une boucle de plus dans la texture des os.
import * as THREE from 'three';

export const ASSIS_F = 12;
const Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
/** Tourne les os (repère du corps, avant +x) : un angle positif porte vers l'avant un membre qui pend. */
export function poserAssis(Q: THREE.Quaternion[], B: Record<string, number>): void {
  const tourne = (os: string, a: number) => { q.setFromAxisAngle(Z, a); for (const c of ['_l', '_r']) Q[B[os + c]].premultiply(q); };
  tourne('thigh', 1.52);
  tourne('upperarm', 0.22);
  tourne('lowerarm', 1.0);
  tourne('hand', 1.0);
}
