// T1401 : le ballon du match. Blanc à pentagones sombres, sans marque ; il roule de ce qu'il a avancé, grossit avec la distance pour rester lu
// sur un téléphone, et son ombre s'écarte de lui quand il monte. Trois matières déjà liées : `vcSmooth`, la tache d'ombre des personnes et la
// même lueur que celles du décor. Rien n'est alloué par image. Contrat : types.ts.
import * as THREE from 'three';
import { BALLE_R, SITE } from '@shared/match-types';
import { TACHE, taches } from '../contact';
import { vcSmooth } from '../decor/outils';
import { SH } from '../soleil';
import { sstep } from '../personnages/squelette';
import type { BallonVue } from './types';

/** Grossissement : 1 jusqu'à PRES m de la caméra, GROS à partir de LOIN. */
const GROS = 1.6, PRES = 7, LOIN = 24;
/** Au plus tant de radians par image : au-delà les pentagones sautent d'une place à l'autre et semblent tourner à l'envers. */
const TOUR_MAX = 0.5;
/** Un pas d'avant à plus de tant de mètres : le ballon a été posé ailleurs (remise en jeu), il n'y a pas roulé. */
const AILLEURS = 2.5;
// traînée : points gardés, longueur (m), vitesses (m/s) où elle naît et où elle est pleine, éclat
const N = 20, LONG = 2.6, V0 = 15, V1 = 23, ECLAT = 0.12, N_NAIT = 8;
/** Écart de l'ombre au sol, en mètres par mètre de hauteur ; celui du soleil l'enverrait hors de l'image sur une balle haute. */
const ECART = 0.6;

/** Ballon de cuir : les douze coins d'un icosaèdre, coupés au tiers de chaque arête, sont les pentagones. */
function boule(): THREE.BufferGeometry {
  const D = 5, g = new THREE.IcosahedronGeometry(BALLE_R, D), p = g.attributes.position, n = new Float32Array(p.count * 3), c = new Float32Array(p.count * 3), coins: THREE.Vector3[] = [];
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, a = new THREE.Vector3(), m = new THREE.Vector3(), noir = new THREE.Color(0x1b2130), blanc = new THREE.Color(0xf6f6f2);
  for (let i = 0; i < ico.count; i++) { a.fromBufferAttribute(ico, i); if (!coins.some(k => k.distanceTo(a) < 0.1)) coins.push(a.clone()); }
  // distance au coin, comptée en rangées de triangles : la bordure du pentagone suit leurs arêtes
  for (let t = 0; t < p.count; t += 3) {
    m.set(0, 0, 0); for (let k = 0; k < 3; k++) m.add(a.fromBufferAttribute(p, t + k)); m.normalize();
    let pres = 9; for (const k of coins) pres = Math.min(pres, k.angleTo(m));
    const teinte = pres < SEUIL ? noir : blanc;
    for (let k = 0; k < 3; k++) { a.fromBufferAttribute(p, t + k).normalize().toArray(n, (t + k) * 3); teinte.toArray(c, (t + k) * 3); }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
}
/** Angle sous lequel un triangle appartient au pentagone : entre la deuxième et la troisième rangée depuis le coin. */
const SEUIL = 0.345;

export function monterBallon(): BallonVue {
  const groupe = new THREE.Group(), g = boule(), balle = new THREE.InstancedMesh(g, vcSmooth, 1), { im: ombre, tuile } = taches(1);
  // un seul exemplaire, mais dit « instancié » : `vcSmooth` n'est liée qu'ainsi ; de même la traînée a la géométrie (quatre couleurs, normales) des lueurs déjà liées
  balle.setMatrixAt(0, new THREE.Matrix4());
  const tg = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(N * 9), 3), col = new THREE.BufferAttribute(new Float32Array(N * 12).fill(1), 4), idx: number[] = [];
  for (let i = 0; i < N - 1; i++) for (let b = 3 * i; b < 3 * i + 2; b++) idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
  tg.setAttribute('position', pos); tg.setAttribute('color', col); tg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 9).fill(1), 3)); tg.setIndex(idx);
  const tm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), trainee = new THREE.Mesh(tg, tm);
  groupe.name = 'match-ballon'; balle.name = 'ballon'; ombre.name = 'ballon-ombre'; trainee.name = 'ballon-trainee'; tm.name = 'ballon-trainee';
  for (const o of [balle, ombre, trainee]) { o.userData.devant = false; o.frustumCulled = false; }
  trainee.visible = false; tuile.array[0] = TACHE.PIEDS; ombre.renderOrder = 1; groupe.add(balle, ombre, trainee);
  const passe = new Float32Array(N * 3), ici = new THREE.Vector3(), avant = new THREE.Vector3(), d = new THREE.Vector3(), vue = new THREE.Vector3(), cote = new THREE.Vector3(), axe = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  let n = 0, force = 0, neuf = true;
  return {
    groupe,
    image(m, alpha, camera) {
      const b = m.balle, saut = Math.abs(b.x - b.px) + Math.abs(b.y - b.py) > AILLEURS, a = saut ? 1 : alpha;
      const h = Math.max(BALLE_R, b.pz + (b.z - b.pz) * a); ici.set(SITE.x + b.px + (b.x - b.px) * a, h, -(SITE.y + b.py + (b.y - b.py) * a));
      const s = 1 + (GROS - 1) * sstep(PRES, LOIN, ici.distanceTo(camera.position));
      d.copy(ici).sub(avant); const fait = Math.sqrt(d.x * d.x + d.z * d.z), pose = neuf || saut || d.length() > AILLEURS;
      // il tourne autour de l'axe couché en travers de sa course, de ce qu'il a avancé ; tenu en mains (porté, loin du sol) il ne tourne pas
      if (!pose && fait > 1e-5 && !(b.porteur >= 0 && h > 0.6)) { axe.set(d.z / fait, 0, -d.x / fait); balle.quaternion.premultiply(q.setFromAxisAngle(axe, Math.min(TOUR_MAX, fait / (BALLE_R * s)))).normalize(); }
      avant.copy(ici); neuf = false;
      // grossi, il reste posé sur l'herbe ; en l'air il est grossi autour de son centre
      balle.position.copy(ici); balle.position.y += BALLE_R * (s - 1) * (1 - sstep(0.3, 1.2, h)); balle.scale.setScalar(s);
      const t = 0.5 * s * (1 + 0.1 * Math.min(8, h)), e = Math.min(6, h - BALLE_R) * ECART;
      ombre.setMatrixAt(0, M.makeScale(t, 1, t).setPosition(ici.x + SH.dx * e, 0, ici.z - SH.dy * e)); ombre.instanceMatrix.needsUpdate = true;
      // traînée : les dernières places du ballon, jamais plus de LONG mètres
      if (pose) n = 0;
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz); force = b.porteur >= 0 ? 0 : sstep(V0, V1, v); if (force === 0) n = 0;
      passe.copyWithin(3, 0, (N - 1) * 3); balle.position.toArray(passe, 0); n = Math.min(N, n + 1);
      trainee.visible = force > 0.01 && n > 2; if (!trainee.visible) return;
      let l = 0, dernier = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 3, k = Math.max(0, i - 1) * 3, j = Math.min(n - 1, i + 1) * 3;
        if (i) { const dl = Math.sqrt((passe[o] - passe[o - 3]) ** 2 + (passe[o + 1] - passe[o - 2]) ** 2 + (passe[o + 2] - passe[o - 1]) ** 2); if (l + dl > LONG) break; l += dl; }
        dernier = i; const f = 1 - l / LONG;
        d.set(passe[k] - passe[j], passe[k + 1] - passe[j + 1], passe[k + 2] - passe[j + 2]); vue.set(passe[o], passe[o + 1], passe[o + 2]).sub(camera.position);
        cote.crossVectors(d, vue); const c = cote.length(); cote.multiplyScalar(c > 1e-6 ? BALLE_R * s * (0.25 + 0.65 * f) / c : 0);
        // trois points en travers : le milieu éclaire, les bords sont éteints
        const lu = ECLAT * force * f * f * Math.min(1, n / N_NAIT);
        for (let t = 0; t < 3; t++) { const k3 = 3 * i + t, w = 1 - t; pos.setXYZ(k3, passe[o] + cote.x * w, passe[o + 1] + cote.y * w, passe[o + 2] + cote.z * w); col.setXYZ(k3, w ? 0 : lu, w ? 0 : lu, w ? 0 : lu); }
      }
      tg.setDrawRange(0, dernier * 12); pos.needsUpdate = col.needsUpdate = true;
    },
    liberer() { g.dispose(); balle.dispose(); tg.dispose(); tm.dispose(); ombre.geometry.dispose(); ombre.dispose(); },
  };
}
