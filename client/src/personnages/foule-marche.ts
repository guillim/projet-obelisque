// Marcheurs de la foule d'ambiance dessinés en corps de foule (T220, B329, B300) : ce que leur corps joue, image par image. La
// simulation (shared/ambiance.ts) arrête un marcheur d'un coup, en plein pas (bout de son trajet, quelqu'un devant lui) : le corps de
// foule, qui ne sait que lire une image de boucle, passait en une image de la grande enjambée à une personne debout qui se tourne
// (vers la caméra une fois sur deux). Comme le personnage complet (locomotion.ts), il finit maintenant son pas jusqu'aux pieds côte à
// côte, se pose, et repart de là. Rien de plus à dessiner : seule change la ligne lue dans la texture des os.
import { STRIDE } from '@shared/ambiance';
import { boucleAttitude } from './attitudes';

/** Boucles « se poser » de la foule (rendu.ts) : depuis les pieds côte à côte de la phase 0,25, puis de la phase 0,75. */
export const POSE_PAS = 12;
export const DEBOUT = 0, MARCHE = 1, FINIT = 2, POSE = 3, PART = 4;
/** Fin du pas en cours (cycles par seconde), puis durées (s) pour se poser et pour partir. */
const FIN_PAS = 1.1, FREIN_PAS = 15, RECUL = 0.2, T_POSE = 0.3, T_PART = 0.12, T_ATTENTE = 6.5;
const frac = (v: number) => v - Math.floor(v);

export interface MarcheFoule {
  etat: Uint8Array; /** cycle de marche dessiné, de 0 à 1 */ cycle: Float32Array;
  /** Un marcheur à cette image : il marche (simulation), son cycle simulé, l'horloge de l'image ; vif : l'horloge avance normalement. */
  avance(i: number, marche: boolean, ph: number, dt: number, vif: boolean): void;
  /** Le personnage complet rend sa place : le corps de foule reprend sa foulée. */
  reprend(i: number, cycle: number): void;
  /** Boucle de la foule à lire et avancement dans cette boucle. */
  boucle(i: number): number; phase(i: number): number;
  /** Côté de l'appui dans lequel il se pose (0 : boucle 6, 1 : boucle 7). */
  cote(i: number): number;
  /** Depuis combien de temps (s) il a commencé à marcher ou à s'arrêter. */
  depuis(i: number): number;
}
/** kf : par personne, longueur commune de la simulation sur celle de son corps (B196) ; dec : son décalage de foulée (T304), sans lui
 *  une équipe repartait d'un demi-tour du même pied au même instant. */
export function marcheFoule(n: number, kf: Float32Array, dec: Float32Array): MarcheFoule {
  const etat = new Uint8Array(n), cycle = new Float32Array(n), ph0 = new Float32Array(n), u = new Float32Array(n), att = new Float32Array(n), age = new Float32Array(n).fill(99), vu = new Uint8Array(n), vit = new Float32Array(n), recule = new Uint8Array(n), pied = new Uint8Array(n);
  return {
    etat, cycle,
    avance(i, marche, ph, dt, vif) {
      const e = etat[i];
      // image refaite au même instant : rien n'avance
      if (vu[i] && dt === 0) return;
      // première image, ou saut de l'horloge : l'état de la simulation, sans passage
      if (!vu[i] || !vif) { const but = marche ? MARCHE : DEBOUT; if (!vu[i]) pied[i] = dec[i] < 0.5 ? 0 : 1; vu[i] = 1; if (e !== but) { etat[i] = but; age[i] = 99; if (marche) cycle[i] = frac(ph + dec[i]); } ph0[i] = ph; return; }
      const d = ph - ph0[i]; ph0[i] = ph; age[i] += dt; att[i] = frac(att[i] + dt / T_ATTENTE);
      if (marche) {
        if (e === MARCHE) { const a = (d - Math.round(d)) * kf[i]; cycle[i] = frac(cycle[i] + a); vit[i] = a / dt; }
        else if (e === FINIT) { etat[i] = MARCHE; age[i] = 0; }
        else if (e === PART) { u[i] -= dt / T_PART; if (u[i] <= 0) etat[i] = MARCHE; }
        // de l'attente, ou à mi-pose : les pieds côte à côte puis le pas
        else { if (e === DEBOUT) u[i] = 1; etat[i] = PART; age[i] = 0; cycle[i] = pied[i] ? 0.75 : 0.25; }
        return;
      }
      if (e === MARCHE) { etat[i] = FINIT; age[i] = 0; const e = frac(cycle[i] - 0.25) % 0.5; recule[i] = e < RECUL ? 1 : 0; pied[i] = frac(cycle[i] - e + (recule[i] ? 0 : 0.5)) > 0.5 ? 1 : 0; }
      if (e === PART) { etat[i] = POSE; age[i] = 0; u[i] = Math.max(0, u[i]); }
      if (etat[i] === FINIT) {
        // e : avance depuis les derniers pieds côte à côte ; il y revient si le pas est à peine commencé, sinon il le finit
        const e = frac(cycle[i] - 0.25) % 0.5, r0 = frac(cycle[i] - e);
        vit[i] += Math.max(-dt * FREIN_PAS, Math.min(dt * FREIN_PAS, (recule[i] ? -FIN_PAS : FIN_PAS) - vit[i]));
        const z = e + vit[i] * dt;
        if (z > 0 && z < 0.5) cycle[i] = frac(r0 + z); else { cycle[i] = frac(z > 0 ? r0 + 0.5 : r0); etat[i] = POSE; u[i] = 0; }
      } else if (etat[i] === POSE) { u[i] += dt / T_POSE; if (u[i] >= 1) { etat[i] = DEBOUT; att[i] = 0; } }
    },
    reprend(i, c) { cycle[i] = c; if (etat[i] === POSE || etat[i] === PART) etat[i] = etat[i] === POSE ? DEBOUT : MARCHE; },
    boucle: i => { const e = etat[i]; return e === MARCHE || e === FINIT ? 5 : e === DEBOUT ? boucleAttitude(-1, pied[i]) : POSE_PAS + pied[i]; },
    phase: i => { const e = etat[i]; return e === MARCHE || e === FINIT ? cycle[i] : e === DEBOUT ? att[i] : Math.min(0.999, Math.max(0, u[i])); },
    cote: i => pied[i], depuis: i => age[i],
  };
}
/** Longueur de pas commune de la simulation sur celle du corps (fouleeFoule). */
export const rapportPas = (foulee: number) => STRIDE / foulee;
