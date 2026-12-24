// Crêpe (T125, B38) : la bouchée de qui tient une crêpe, et le geste du vendeur qui la tend par-dessus le comptoir. Calculés (les
// clips `Consume` et `Interact` du pack sont joués debout, les deux mains devant soi : ils ne tiennent ni le cornet ni le comptoir) :
// le bras droit va par deux os vers un point du corps, mesuré une fois par modèle sur sa pose de repos. Même couche pour tout
// corps : le joueur mord comme les promeneurs. Les poids suivent leur consigne à vitesse bornée, donc un coup, une chute ou un
// câlin qui coupe le geste le fait redescendre en 1 / COUPE s au lieu de sauter. La crêpe est dessinée par crepes.ts dans la main.
import * as THREE from 'three';
import { B, SUB, eul, sstep } from './squelette';
import { ACT_BODY, ACT_CROSS, ACT_HOOK, ACT_JAB, ACT_PUNCH_SOL, ACT_UPPER } from './gestes';
import { parProfil, ORDRE, type FabriqueCouche } from './couche';
import { brasDroit } from './deux-os';

/** Vitesse maximale des poids (1/s) : la main monte et redescend en 1 / MONTE s, un geste qui coupe l'efface plus vite (COUPE) ;
 *  vitesses (m/s) entre lesquelles la bouchée s'efface : on ne mange pas en courant. */
const MONTE = 2.6, COUPE = 4, FRAPPE = 6.5, V_MANGE = 2.4, V_COURT = 3.6;
/** Une bouchée toutes les PERIODE s (décalées par personne), la main demandée à la bouche pendant BOUCHE s. */
export const PERIODE = 7.5, BOUCHE = 0.95;
/** Bouchée : poignet par rapport à l'os de la tête (avant, haut, côté du bras ; m), le cornet tenu droit monte du poing à la bouche ;
 *  côté vers lequel pointe le coude ; nuque et tête penchées vers la crêpe (rad). */
const MORD = [0.16, -0.3, 0.03], COUDE_M = [0.15, -1, 0.5], NUQUE = 0.1, TETE = 0.17;
/** Service : poignet par rapport à l'épaule, bras presque tendu au-dessus du comptoir ; coude ; buste penché vers le client (rad). */
const TEND = [0.47, -0.13, -0.07], COUDE_S = [0, -1, 0.35], BUSTE = 0.1;

// Coups de poing : la crêpe n'est pas dans le poing qui frappe (B313)
const POINGS = new Set([ACT_JAB, ACT_CROSS, ACT_HOOK, ACT_UPPER, ACT_BODY, ACT_PUNCH_SOL]);
/** Ce qu'une bouchée enlève de la garniture, et ce qui en reste au moins. */
export const CROQUE = 0.07, RESTE_MIN = 0.2;
/** Numéro de la dernière bouchée portée à la bouche par la personne à la place `i` : il monte au milieu du geste. */
export const bouchee = (i: number, t: number): number => Math.floor((t + i * 2.13) / PERIODE - BOUCHE / (2 * PERIODE));
/** Ce qui reste de la crêpe de chacun (1 entière) : une bouchée de moins à chaque fois qu'il la porte à la bouche. `k` : la
 *  personne ; `slot` : sa place de rendu ; `tient` faux : la suivante sera entière. */
export function makeMorsures(n: number): (k: number, slot: number, t: number, tient: boolean) => number {
  const vu = new Float64Array(n).fill(NaN), pris = new Uint8Array(n);
  return (k, slot, t, tient) => {
    if (!tient) { vu[k] = NaN; pris[k] = 0; return 1; }
    const b = bouchee(slot, t); if (b > vu[k]) pris[k]++; vu[k] = b;
    return Math.max(RESTE_MIN, 1 - pris[k] * CROQUE);
  };
}

export const crepe: FabriqueCouche = k => {
  const { n, rest, Q } = k, wm = new Float32Array(n), ws = new Float32Array(n), wp = new Float32Array(n), qa = new THREE.Quaternion();
  const poses = parProfil(rest, R => {
    const S = R[B.upperarm_r], sr = Math.sign(S.z) || -1;
    const bras = (o: THREE.Vector3, d: number[], c: number[]) => brasDroit(R, new THREE.Vector3(o.x + d[0], o.y + d[1], o.z + sr * d[2]), new THREE.Vector3(c[0], c[1], sr * c[2]));
    return { m: bras(R[B.head], MORD, COUDE_M), s: bras(S, TEND, COUDE_S), sr };
  });
  const vers = (w: number, cible: number, bas: number, dt: number) => w + Math.max(-bas * dt, Math.min(MONTE * dt, cible - w));
  return {
    crepeCachee: i => wp[i],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q } = c;
        const pris = !!(c.duo || q.grimpe || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.batte || q.hug || q.lull || q.loop !== undefined);
        const u = (c.t + i * 2.13) / PERIODE, m = q.hold && !pris && !q.tel && u - Math.floor(u) < BOUCHE / PERIODE ? 1 - sstep(V_MANGE, V_COURT, q.speed) : 0;
        const s = q.sert && !pris ? 1 : 0;
        // un coup : le bras est à sa place au contact (0,2 s), le poids tombe en 1 / FRAPPE s
        const bas = q.act !== undefined ? FRAPPE : pris ? COUPE : MONTE;
        wm[i] = c.fresh ? m : vers(wm[i], m, bas, c.dt); ws[i] = c.fresh ? s : vers(ws[i], s, bas, c.dt);
        // la crêpe s'efface avant le contact du coup, puis revient quand la main est libre
        const p = q.act !== undefined && POINGS.has(q.act) ? 1 : 0;
        wp[i] = c.fresh ? p : wp[i] + Math.max(-MONTE * c.dt, Math.min(FRAPPE * c.dt, p - wp[i]));
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c, g = 1 - c.calin, m = wm[i] * g, s = ws[i] * g; if (m < 0.002 && s < 0.002) return;
        const z = poses(pf);
        if (m >= 0.002) {
          const e = m * m * (3 - 2 * m);
          Q[B.upperarm_r].slerp(z.m.u, e); Q[B.lowerarm_r].slerp(z.m.f, e); Q[B.hand_r].slerp(z.m.f, e);
          eul(qa, 0, 0, -NUQUE * e); for (const b of SUB[B.neck_01]) Q[b].premultiply(qa);
          eul(qa, 0, -z.sr * 0.08 * e, -TETE * e); Q[B.head].premultiply(qa);
        }
        if (s >= 0.002) {
          const e = s * s * (3 - 2 * s);
          Q[B.upperarm_r].slerp(z.s.u, e); Q[B.lowerarm_r].slerp(z.s.f, e); Q[B.hand_r].slerp(z.s.f, e);
          eul(qa, 0, 0, -BUSTE * e); for (const b of SUB[B.spine_02]) Q[b].premultiply(qa);
        }
      } },
    ],
  };
};
