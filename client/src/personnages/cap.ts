// Cap rendu (T99, B159) : la simulation fait rejoindre au cap sa cible à 14/s, soit 42° au premier pas d'un demi-tour, et le pose
// d'un coup au début d'un geste (face à la cible, face à qui frappe) ; dessiné tel quel, tout le corps pivotait d'un bloc en une
// image. Le corps affiché suit donc le cap de la simulation à vitesse de rotation bornée : il tourne de ce dont elle vient de
// tourner (aucun retard dans un virage ordinaire) et rattrape son retard à `suit`/s, jamais plus vite que `vmax`, vitesse qu'il
// n'atteint qu'en `monte` s (il peut ralentir d'un coup). Rien ne change dans la simulation : la personne part aussitôt dans la
// nouvelle direction, le corps finit de se tourner pendant ses premiers pas.
// Deux régimes. LIBRE : debout, en marche, en course. GESTE (coup, réaction, câlin, selfie, coup de batte) : deux fois plus vite,
// pour que le retard soit résorbé avant le contact (poing 0,2 s, batte 0,24 s, pied 0,3 s) sans que le corps saute en une image.
// Sans cap propre (chute, ballon), nouvelle personne ou personne téléportée (plus de SAUT m en une image) : le cap de la simulation, tel quel.
// Prise au sol à deux (T124, B263) : régime GESTE aussi. La racine imposée (Pose.ah) remplace ce cap au poids du clip, entier en 0,12 s ;
// d'ici là le corps part du cap qu'il avait à l'écran : posé d'un coup, il sautait de tout son retard quand la prise commençait en plein demi-tour.
// Un nouveau geste, qu'il vise un point du monde ou que sa racine soit imposée, s'ajoute à `geste` ci-dessous.
// Inscrite après locomotion.ts dans registre.ts : elle lit la vitesse lissée c.sp de cette image.
// Publie c.rh dès LISSAGE : l'appui des pieds (pieds.ts), la chute (chute.ts) et l'étreinte (calin.ts) partent de ce cap, pas de q.h ;
// people.cap(i) le donne au jeu (batte en main).
import { ORDRE, type FabriqueCouche } from './couche';
import { FIN_COUP } from './batte';
import { vise } from './reaction';
import { sstep } from './squelette';
import { hypot } from '@shared/maths';

// LIBRE : 14 rad/s au pas, 18 en course (entre V_PAS et V_COURSE m/s, la plus grande de la vitesse lissée et de celle de la simulation) :
// le demi-tour dessiné d'un sprint finit avec celui de la simulation, 0,40 s après le manche (0,53 s à 10 rad/s)
const SUIT = 30, VMAX = 14, VMAX_COURSE = 18, V_PAS = 1.5, V_COURSE = 2.5, MONTE = 0.04, GESTE = { suit: 60, vmax: 20, monte: 0.03 };
// SAUT : le même seuil que la foulée de locomotion.ts, qui ne compte pas non plus cette distance (90 m/s à 60 images par seconde)
const SAUT = 1.5;

export const cap: FabriqueCouche = k => {
  const rh = new Float64Array(k.n), sim = new Float64Array(k.n), vit = new Float32Array(k.n), lx = new Float64Array(k.n), ly = new Float64Array(k.n);
  return {
    etat: [rh, sim, vit, lx, ly],
    etapes: [{ ordre: ORDRE.LISSAGE, run(c) {
      const { i, q, dt } = c;
      const saut = hypot(q.x - lx[i], q.y - ly[i]) > SAUT; lx[i] = q.x; ly[i] = q.y;
      const exact = c.fresh || saut || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || !!q.arc;
      const geste = q.act !== undefined || q.ax !== undefined || !!q.hug || !!q.selfie || !!q.huddle || !!q.grimpe || (q.batteT ?? FIN_COUP) < FIN_COUP || vise(q);
      if (!exact && c.capMvt === c.capMvt && dt > 0) { vit[i] = (c.capMvt - rh[i]) / dt; rh[i] = c.capMvt; }
      else if (exact) { rh[i] = q.h; vit[i] = 0; }
      else if (dt > 0) {
        // e : retard d'avant cette image ; d : ce dont la simulation vient de tourner
        const suit = geste ? GESTE.suit : SUIT, monte = geste ? GESTE.monte : MONTE, vmax = geste ? GESTE.vmax : VMAX + (VMAX_COURSE - VMAX) * sstep(V_PAS, V_COURSE, Math.max(c.sp, q.speed));
        const d = Math.atan2(Math.sin(q.h - sim[i]), Math.cos(q.h - sim[i])), e = Math.atan2(Math.sin(sim[i] - rh[i]), Math.cos(sim[i] - rh[i])), a = vmax / monte * dt;
        let v = Math.max(-vmax, Math.min(vmax, (d + e * (1 - Math.exp(-dt * suit))) / dt));
        v = Math.max(Math.min(vit[i], 0) - a, Math.min(Math.max(vit[i], 0) + a, v));
        vit[i] = v; rh[i] += v * dt;
      }
      sim[i] = q.h; c.rh = rh[i];
    } }],
  };
};
