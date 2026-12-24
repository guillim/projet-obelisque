// Batte de baseball en main (calculé, le pack n'a pas de clip) : tenue sur l'épaule droite, puis le coup, à deux mains, à plat (vitres,
// flancs) ou de haut en bas (capot, malle) : armé, frappe, accompagnement, retour. Le corps tourne avec le coup, la tête regarde la cible.
import * as THREE from 'three';
import { BATTE_IMPACT } from '@shared/dommages';
import { B, eul, SUB, sstep } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

// Une clé : [instant, rotation du buste, bras droit, avant-bras droit, bras gauche, avant-bras gauche, batte] ; directions dans le repère
// du buste (avant, haut, droite)
type D = [number, number, number];
type Cle = [number, number, D, D, D, D, D];
const TI = BATTE_IMPACT, FIN = 0.68, LACHE = 0.3, LACHE_COUP = 0.18;
// La main gauche rejoint le manche en MAIN_G s (T124, B316), avant la fin de l'armé (TI × 0,52) : son poids passait de 0 à 1 à la première
// image du coup, et la main sautait de là où le bras se trouvait (11 cm debout, 25 en marchant, en une image à 120 Hz)
// Coup de haut en bas (T241, B309) : 0,06 s, et l'armé à vitesse presque constante (RAMPE : part de l'intervalle prise par chaque rampe)
// au lieu d'un départ et d'une fin lents : la main gauche restait en bas six images puis montait de 150° en huit (17,8 cm en une image
// à 120 Hz, 11,5 maintenant). La clé de l'armé, la frappe et le contact ne bougent pas ; le coup à plat non plus.
const MAIN_G = [0.1, 0.06], RAMPE = 0.25;
/** Durée du coup de batte (s) : au-delà, batteT est le temps passé batte sur l'épaule. */
export const FIN_COUP = FIN;
const REPOS_: Cle = [0, -0.1, [0.3, -0.92, 0.25], [0.42, 0.88, 0.12], [0.1, -0.98, -0.18], [0.35, -0.92, -0.1], [-0.62, 0.72, 0.2]];
const cles = (...l: Cle[]): Cle[] => [REPOS_, ...l, [FIN, REPOS_[1], REPOS_[2], REPOS_[3], REPOS_[4], REPOS_[5], REPOS_[6]]];
const COUPS: Cle[][] = [
  cles([TI * 0.52, -0.95, [-0.15, -0.3, 0.92], [0.3, 0.78, 0.5], [0.72, -0.45, 0.5], [0.05, 0.42, 0.9], [-0.55, 0.78, 0.25]],
    [TI, 0.3, [0.86, -0.46, 0.2], [0.98, -0.02, -0.1], [0.82, -0.5, 0.28], [0.86, 0.02, 0.5], [0.95, 0.02, -0.3]],
    [TI + 0.12, 0.95, [0.72, -0.42, -0.5], [0.25, 0.2, -0.95], [0.25, -0.55, -0.78], [-0.1, 0.55, -0.3], [-0.45, 0.3, -0.84]]),
  cles([TI * 0.55, -0.2, [0.25, 0.72, 0.5], [-0.62, 0.72, -0.2], [0.35, 0.78, -0.4], [-0.5, 0.72, 0.4], [-0.93, -0.05, 0]],
    [TI, 0.12, [0.88, -0.38, 0.1], [0.92, -0.32, -0.15], [0.84, -0.42, -0.02], [0.88, -0.3, 0.35], [0.93, -0.32, -0.08]],
    [TI + 0.12, 0.2, [0.7, -0.68, 0.05], [0.84, -0.48, -0.2], [0.66, -0.72, 0], [0.8, -0.45, 0.35], [0.86, -0.48, -0.1]]),
];
const lu = Array.from({ length: 5 }, () => new THREE.Vector3()), Y = new THREE.Vector3(0, 1, 0);
const regulier = (u: number) => { const s = 1 / (1 - RAMPE); return u < RAMPE ? s * u * u / (2 * RAMPE) : u > 1 - RAMPE ? 1 - s * (1 - u) * (1 - u) / (2 * RAMPE) : s * (u - RAMPE / 2); };
/** Pose du coup v à l'instant t : écrit les cinq directions dans `lu` ; rend la rotation du buste. */
function lire(t: number, v: number): number {
  const K = COUPS[v ? 1 : 0]; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), k = i === 1 ? u * u : i === 0 && v ? regulier(u) : sstep(0, 1, u);   // la frappe accélère jusqu'au contact
  // d'une direction à l'autre à vitesse angulaire régulière (T124, B316) : le mélange droit puis normalisé de deux directions presque
  // opposées (bras le long du corps, puis levé : 150°) faisait presque tout l'angle au milieu de l'intervalle, la main filait deux fois trop vite
  for (let d = 0; d < 5; d++) {
    const p = a[d + 2] as D, q = b[d + 2] as D, np = Math.hypot(p[0], p[1], p[2]), nq = Math.hypot(q[0], q[1], q[2]);
    const an = Math.acos(Math.max(-1, Math.min(1, (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (np * nq)))), sn = Math.sin(an);
    const wp = (sn > 1e-4 ? Math.sin((1 - k) * an) / sn : 1 - k) / np, wq = (sn > 1e-4 ? Math.sin(k * an) / sn : k) / nq;
    lu[d].set(p[0] * wp + q[0] * wq, p[1] * wp + q[1] * wq, p[2] * wp + q[2] * wq).normalize();
  }
  return a[1] + (b[1] - a[1]) * k;
}
/** Direction de la batte (du manche vers le bout), dans le repère du corps : (avant, haut, droite). t absent : tenue sur l'épaule. */
export function axeBatte(t: number | undefined, v: number, out: THREE.Vector3): THREE.Vector3 { const r = lire(t ?? 0, v); return out.copy(lu[4]).applyAxisAngle(Y, r); }

export const batte: FabriqueCouche = k => {
  const { n, rest, Q } = k, tient = new Float32Array(n), de = new Float32Array(n), lache = new Float32Array(n), frappe = new Float32Array(n), instant = new Float32Array(n), sens = new Uint8Array(n);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), w3 = new THREE.Vector3();
  const os = [[B.upperarm_r, B.lowerarm_r], [B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l], [B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => os.map(([a, b]) => R[b].clone().sub(R[a]).normalize()));
  return {
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        // prise comme avant (à 12/s) ; lâcher en LACHE s, sans à-coup au départ ni à l'arrivée (T99, B207 : un lissage exponentiel part à sa
        // vitesse la plus forte, la main sautait à la première image d'un câlin reçu, où la batte est lâchée), en LACHE_COUP s quand un
        // coup la fait lâcher : le bras doit être libre au contact (0,2 s)
        const { i, q } = c;
        if (q.batte && !q.hug) { tient[i] += (1 - tient[i]) * c.ease(12); de[i] = tient[i]; lache[i] = 0; }
        else { lache[i] = c.fresh ? 1 : Math.min(1, lache[i] + c.dt / (q.act !== undefined ? LACHE_COUP : LACHE)); tient[i] = de[i] * (1 - sstep(0, 1, lache[i])); }
        // lâchée en plein élan : les bras repartent de la dernière pose tenue, sans saut
        if (!q.batte) return;
        const t = q.batteT ?? FIN; instant[i] = t < FIN ? t : 0; sens[i] = q.batteV ?? 0; frappe[i] = t < FIN ? sstep(0, MAIN_G[sens[i] ? 1 : 0], t) * (1 - sstep(FIN - 0.2, FIN, t)) : 0;
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c, w = tient[i]; if (w < 0.01) return;
        const f = frappe[i], r = lire(instant[i], sens[i]) * w;
        eul(qb, 0, r, 0); for (const o of SUB[B.spine_02]) Q[o].premultiply(qb);
        eul(qb, 0, -0.75 * r, 0); for (const o of SUB[B.neck_01]) Q[o].premultiply(qb);
        for (let j = 0; j < 4; j++) {
          const p = j < 2 ? w : w * f; if (p < 0.01) continue;                    // la main gauche ne rejoint le manche que pour frapper
          qa.setFromUnitVectors(repos(pf)[j], w3.copy(lu[j]).applyAxisAngle(Y, r)); Q[os[j][0]].slerp(qa, p);
          if (j % 2) Q[j < 2 ? B.hand_r : B.hand_l].slerp(qa, p);
        }
      } },
    ],
  };
};
