// T1245 : les deux cabines du funiculaire et le manège de la butte, posés à chaque image sur l'heure commune. Les maillages sont ceux que
// `monterCopies` fait des lots `cabines` (deux copies) et `manege` (une) du paquet ; le trajet se lit dans leurs deux poses de départ. Rien
// n'est créé par image, et rien n'est envoyé à la carte pour des cabines à l'arrêt. Notice : docs/lieux/monuments-butte.md.
import * as THREE from 'three';
import { angleManege, placeCabine } from '@shared/butte-mobiles';
import { cos, sin } from '@shared/maths';

/** Rend la fonction à appeler à chaque image avec l'heure commune (s) ; ne plus l'appeler arrête tout où c'est (nuit, neige). */
export function animerButte(cabines: THREE.InstancedMesh, manege: THREE.InstancedMesh): (tSec: number) => void {
  if (cabines.count !== 2 || manege.count !== 1) throw new Error('butte : deux cabines et un manège attendus');
  const C = cabines.instanceMatrix.array, M = manege.instanceMatrix.array, a = C.slice(12, 15), b = C.slice(28, 31);
  // de bas en haut le long de la voie : l'écart des deux poses, moins l'écart entre les voies (l'axe x des cabines)
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], e = (x * C[0] + z * C[2]) / (C[0] * C[0] + C[2] * C[2]), vx = x - e * C[0], vz = z - e * C[2];
  // bornes de tout le trajet, posées une fois : celles d'une seule position feraient disparaître la cabine au milieu de la voie
  const g = cabines.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  const s = g.boundingSphere!, r = s.radius + s.center.length(), boite = cabines.boundingBox ??= new THREE.Box3(), p = new THREE.Vector3(); boite.makeEmpty();
  for (const [o, k] of [[a, 0], [a, 1], [b, 0], [b, -1]] as const) boite.expandByPoint(p.set(o[0] + vx * k, o[1] + y * k, o[2] + vz * k));
  boite.expandByScalar(r); boite.getBoundingSphere(cabines.boundingSphere ??= new THREE.Sphere());
  const cap0 = M[0], sap0 = M[2];
  // dans un tableau : une variable à virgule réécrite à chaque image y ferait un objet
  const avant = new Float64Array(1);
  return tSec => {
    const q = placeCabine(tSec);
    if (q !== avant[0]) {
      avant[0] = q; C[12] = a[0] + vx * q; C[13] = a[1] + y * q; C[14] = a[2] + vz * q; C[28] = b[0] - vx * q; C[29] = b[1] - y * q; C[30] = b[2] - vz * q;
      cabines.instanceMatrix.needsUpdate = true;
    }
    // rotation autour de la verticale, ajoutée au cap de la pose
    const t = angleManege(tSec), c = cos(t), n = sin(t); M[0] = M[10] = cap0 * c + sap0 * n; M[8] = cap0 * n - sap0 * c; M[2] = -M[8];
    manege.instanceMatrix.needsUpdate = true;
  };
}
