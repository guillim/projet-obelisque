// Empoignade (T1230) : les mains de celui qui empoigne se ferment sur les vraies épaules de l'autre, et l'autre porte une main sur
// l'avant-bras qui le tient. Buste, genoux et geste de base viennent de reaction.ts ; ici, seulement les bras qui visent un autre corps.
// Chacun des deux laisse à chaque image un témoin dans le monde (haut des épaules, milieu des avant-bras) ; l'autre le lit, de cette
// image ou de la précédente selon qui est posé d'abord. Sans témoin, ou hors de portée, les bras reviennent à la pose de base.
import * as THREE from 'three';
import { EMPOIGNE_PART, REAC_EMPOIGNE, REAC_EMPOIGNE_SUBIE } from '@shared/comportements/reaction-genres';
import { groundSmooth } from '@shared/world';
import { B, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { deuxOs } from './deux-os';
import { enReaction } from './reaction';

/** Montée et descente du poids d'une main (par s) ; âge au-delà duquel un témoin ne vaut plus rien (s) ; portée, en longueurs de bras : prise, lâchée (au-delà de 1, le bras tendu arrive un peu court, sur le devant de l’épaule). */
const PREND = 6, REND = 7, VIEUX = 0.12, PORTEE = 1.12, LACHE = 1.24;
/** Le poing par rapport à l'articulation de l'épaule tenue (m) : au-dessus, vers celui qui tient, vers le cou ; et du poignet au creux du poing. */
const DESSUS = 0.062, DEVERS = 0.045, DEDANS = 0.01, PAUME = 0.075;
const BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]] as const, NT = 12;

/** Écart des épaules des deux (m) où les bras tiennent pliés ; gain (par s) et borne (m) de ce que les bustes avancent pour y arriver. */
const ECART = 0.46, SUIT = 7, SERRE = 0.2;

export const empoignade: FabriqueCouche = k => {
  const { n, P, Q } = k;
  // temoin : épaule gauche, droite, avant-bras gauche, droit (x, y, z du monde) ; vise : cible de chaque main, dans le repère du corps ;
  // serre : ce que le buste avance de plus, corrigé d'après l'écart de l'image précédente ;
  // croise : 1 si la main gauche tient l'épaule gauche (l'autre est de dos), 2 sinon, 0 pas encore choisi
  const temoin = new Float32Array(n * NT), quand = new Float64Array(n).fill(-1e9), poids = new Float32Array(n * 2), vise = new Float32Array(n * 6), croise = new Uint8Array(n), serre = new Float32Array(n);
  const v = new THREE.Vector3(), cible = new THREE.Vector3(), pole = new THREE.Vector3(), epaules = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    etat: [temoin, quand, poids, vise, croise, serre],
    etapes: [{ ordre: ORDRE.REACTION - 0.1, run(c) { if (c.fresh) serre[c.i] = 0; c.serre = serre[c.i]; } }, { ordre: ORDRE.ETREINTE, run(c) {
      const { i, q, R, dt } = c, reac = enReaction(q) ? q.reac! : 0, tient = reac === REAC_EMPOIGNE, tenu = reac === REAC_EMPOIGNE_SUBIE, w0 = i * 2;
      if (c.fresh) { poids[w0] = poids[w0 + 1] = 0; croise[i] = 0; quand[i] = -1e9; }
      if (!tient && !tenu && poids[w0] === 0 && poids[w0 + 1] === 0) { croise[i] = serre[i] = 0; return; }
      const co = Math.cos(c.rh), si = Math.sin(c.rh), sol = groundSmooth(q.x, q.y) + (q.floor ?? 0) + (q.lift ?? 0), j = q.reacSur ?? -1;
      const libre = q.act === undefined && !q.hug && !c.duo && !c.tombe && c.tilt <= 0, vu = (tient || tenu) && libre && j >= 0 && j !== i && Math.abs(c.t - quand[j]) < VIEUX;
      const cote = Math.sign(R[B.upperarm_r].z) || -1;
      if (vu) for (let e = 0; e < 2; e++) {
        const o = j * NT + (tenu ? 6 : 0) + e * 3, dx = temoin[o] - q.x, dz = temoin[o + 2] + q.y;
        epaules[e].set((dx * co - dz * si) / c.ex, (temoin[o + 1] - sol) / c.ey, (dx * si + dz * co) / c.ex);
      }
      let manque = 0;
      if (vu) {
        const ex = (epaules[0].x + epaules[1].x - P[BRAS[0][0]].x - P[BRAS[1][0]].x) / 2, ez = (epaules[0].z + epaules[1].z - P[BRAS[0][0]].z - P[BRAS[1][0]].z) / 2;
        manque = Math.sqrt(ex * ex + ez * ez) - ECART;
      }
      // la main droite reste à ce qu'elle porte
      const garde = !!(q.hold || q.tel || q.selfie || q.sert || q.batte);
      if (vu && croise[i] === 0) croise[i] = (epaules[0].z - epaules[1].z) * cote > 0 ? 2 : 1;
      for (let m = 0; m < 2; m++) {
        const [up, lo, ha] = BRAS[m], sm = m ? cote : -cote, w = w0 + m, g = w * 3, L = R[lo].distanceTo(R[up]) + R[ha].distanceTo(R[lo]);
        let but = 0;
        if (vu && !(garde && m === 1) && (tient ? q.reacD! - q.reacT! > EMPOIGNE_PART : m === (garde ? 0 : 1))) {
          const s = epaules[croise[i] === 2 ? 1 - m : m];
          if (tient) {
            // du bras vers l'épaule : le poignet s'arrête devant, le poing se ferme dessus
            v.copy(s).sub(P[up]); v.y = 0; v.normalize();
            cible.copy(s).addScaledVector(v, -DEVERS - PAUME * 0.97); cible.y += DESSUS + PAUME * 0.2; cible.z -= Math.sign(s.z) * DEDANS;
          } else cible.set(s.x - 0.05, s.y - 0.055, s.z + sm * 0.05);
          // le bras le plus loin commande : personne ne tient d'une seule main
          const d = cible.distanceTo(P[up]); if (tient) manque = Math.max(manque, d - 0.95 * L);
          if (d < L * (poids[w] > 0 ? LACHE : PORTEE)) { but = 1; cible.toArray(vise, g); }
        }
        poids[w] = c.fresh ? 0 : Math.max(0, Math.min(1, poids[w] + (but ? PREND : -REND) * dt));
        const a = sstep(0, 1, poids[w]); if (a <= 0) continue;
        cible.set(vise[g], vise[g + 1], vise[g + 2]); v.copy(P[ha]).lerp(cible, a);
        // la main qui tient garde l'assiette du geste (paume vers le bas, doigts devant) : c'est le poignet qui plie
        deuxOs(P, Q, R, up, lo, ha, v, pole.set(-0.25, -0.85, 0.5 * sm), !tient);
      }
      if (vu) serre[i] = Math.max(-0.08, Math.min(SERRE, serre[i] + manque * SUIT * dt));
      if (tient || tenu) {
        for (let e = 0; e < 4; e++) {
          const [up, lo, ha] = BRAS[e & 1];
          if (e < 2) v.copy(P[up]); else v.copy(P[lo]).lerp(P[ha], 0.55);
          const X = v.x * c.ex, Z = v.z * c.ex, o = i * NT + e * 3;
          temoin[o] = q.x + X * co + Z * si; temoin[o + 1] = sol + v.y * c.ey; temoin[o + 2] = -q.y - X * si + Z * co;
        }
        quand[i] = c.t;
      }
    } }],
  };
};
