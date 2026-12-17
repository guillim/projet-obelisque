// Comportements des promeneurs côté rendu (T21) : ce que l'animation doit savoir d'un promeneur (assis, en train de s'asseoir ou de se
// relever, en train de discuter, téléphone à l'oreille) et le téléphone lui-même, une petite plaque sombre instanciée, attachée à la
// main droite (celle que le clip « téléphone » porte à l'oreille). Un seul appel de dessin pour tous les téléphones.
// La simulation (shared/peds.ts) ne connaît rien de tout cela : on dérive ici l'état de rendu de l'état simulé.
import * as THREE from 'three';
import { META } from './humans-data';
import { SIT_IN_S, SIT_OUT_S } from '@shared/proto';
import type { Ped } from '@shared/peds';
import type { People, Pose } from './people';

// Variantes d'attente de people.ts : 0 simple, 1 bras croisés, 2 parle, 3 téléphone à l'oreille
export const IDLE_TALK = 2, IDLE_PHONE = 3;
/** Champs de pose propres aux comportements : `sit` (> 0 : secondes depuis le début du geste de s'asseoir, saturé une fois assis ;
 *  < 0 : moins les secondes depuis le début du relevé ; 0 : debout), `talk` (assis, variante qui discute) et `idle` (variante d'attente imposée). */
export function pedExtras(p: Ped): Pick<Pose, 'sit' | 'talk' | 'idle'> {
  const sit = p.sit === 2 ? Math.max(1e-3, p.sitT) : p.sit === 3 ? 1e3 : p.sit === 4 ? -Math.max(1e-3, p.sitT) : 0;
  return { sit, talk: p.talk > 0, idle: p.sit === 0 ? (p.talk > 0 ? IDLE_TALK : p.phone ? IDLE_PHONE : undefined) : undefined };
}
/** Mélange de la position assise pour people.ts : poids `w` à donner aux clips assis (le reste va à l'attente et à la marche),
 *  clip à jouer (`assis_entree`, `assis`, `assis_parle`, `assis_sortie`) et son image `f` (fractionnaire, pour `add`).
 *  Les clips d'entrée et de sortie portent le bassin de debout à assis et retour : ils jouent à plein poids, sans fondu de position
 *  (la simulation déplace la racine de SIT_STEP au même instant) ; seule la fin du relevé s'efface vers l'attente. */
export function sitMix(sit: number, talk: boolean, t: number, i: number, n: Record<string, number>): { w: number; clip: string; f: number } {
  if (sit > 0) {
    if (sit < SIT_IN_S) return { w: 1, clip: 'assis_entree', f: sit / SIT_IN_S * (n.assis_entree - 1) };
    const clip = talk ? 'assis_parle' : 'assis'; return { w: 1, clip, f: ((t * (0.9 + (i % 4) * 0.05) + i * 1.7) % 1e4) / (clip === 'assis' ? 1.6667 : 2.9333) * n[clip] };
  }
  if (sit < 0) { const u = -sit; return { w: u < SIT_OUT_S ? 1 : 0, clip: 'assis_sortie', f: Math.min(1, u / SIT_OUT_S) * (n.assis_sortie - 1) }; }
  return { w: 0, clip: 'assis', f: 0 };
}

export interface Phones { update(people: People, slots: readonly number[]): void }
const NB = META.bones.length, HAND = META.bones.indexOf('hand_r'), FORE = META.bones.indexOf('lowerarm_r');
// Plaque dans le repère de repos de la main droite : centrée un peu au-delà de la paume, grand axe le long des doigts,
// face vers la paume (le pouce tient le bord). Réglé à l'œil sur la capture qa/t21-telephone.jpg.
const PHONE_ALONG = 0.07, PHONE_PALM = 0.02;
export function buildPhones(scene: THREE.Scene, max: number): Phones {
  const geo = new THREE.BoxGeometry(0.072, 0.148, 0.008);
  const mat = new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.6, metalness: 0 });
  const im = new THREE.InstancedMesh(geo, mat, max); im.count = 0; im.frustumCulled = false; im.castShadow = false; scene.add(im);
  const M = new THREE.Matrix4(), L = new THREE.Matrix4(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const local = META.profiles.map(pm => {
    // Repère local : y = direction des doigts (prolongement de l'avant-bras au repos), z = normale de la paume, x = travers de la main
    const H = new THREE.Vector3().fromArray(pm.joints[HAND]), F = new THREE.Vector3().fromArray(pm.joints[FORE]);
    // Au repos (pose en A, main détendue), la paume de la main droite regarde la cuisse, soit −z : normale de la paume = −z orthogonalisé aux doigts
    a.copy(H).sub(F).normalize(); c.set(0, 0, -1).addScaledVector(a, a.z).normalize(); b.crossVectors(c, a).normalize();
    v.copy(H).addScaledVector(a, PHONE_ALONG).addScaledVector(c, PHONE_PALM);
    return new THREE.Matrix4().makeBasis(b, a, c).setPosition(v);
  });
  return {
    update(people, slots) {
      const mats = people.bones(); let k = 0;
      for (const s of slots) {
        if (k >= max) break;
        const o = (s * NB + HAND) * 12, m = mats;
        M.set(m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5], m[o + 6], m[o + 7], m[o + 8], m[o + 9], m[o + 10], m[o + 11], 0, 0, 0, 1);
        L.copy(local[people.profileOf(s)]); im.setMatrixAt(k++, M.multiply(L));
      }
      im.count = k; if (k) im.instanceMatrix.needsUpdate = true;
    },
  };
}
