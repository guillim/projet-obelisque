// Cap rendu (T99, B159) : la simulation fait rejoindre au cap sa cible à 14/s, soit 42° au premier pas d'un demi-tour ; dessiné tel
// quel, tout le corps pivotait d'un bloc en une image. Le corps affiché suit donc le cap de la simulation à vitesse de rotation bornée :
// il tourne de ce dont elle vient de tourner (aucun retard dans un virage ordinaire) et rattrape son retard à SUIT/s, jamais plus vite
// que VMAX, vitesse qu'il n'atteint qu'en MONTE s (il peut ralentir d'un coup). Rien ne change dans la simulation : la personne part aussitôt dans la nouvelle direction, le corps finit
// de se tourner pendant ses premiers pas. Pendant un geste à deux, un coup, une chute ou un selfie, le cap reste celui de la simulation,
// comme avant : les mains et les pieds y visent des points du monde.
// Publie c.rh dès LISSAGE : l'appui des pieds (pieds.ts) et la chute (chute.ts) partent de ce cap, pas de q.h.
import { ORDRE, type FabriqueCouche } from './couche';

const SUIT = 30, VMAX = 10, MONTE = 0.06;

export const cap: FabriqueCouche = k => {
  const rh = new Float64Array(k.n), sim = new Float64Array(k.n), vit = new Float32Array(k.n);
  return {
    etapes: [{ ordre: ORDRE.LISSAGE, run(c) {
      const { i, q, dt } = c;
      const libre = !c.fresh && q.act === undefined && !q.hug && !q.selfie && !q.huddle && q.ax === undefined && !((q.tilt ?? 0) > 0) && !((q.hang ?? 0) > 0);
      if (!libre) { rh[i] = q.h; vit[i] = 0; }
      else if (dt > 0) {
        // e : retard d'avant cette image ; d : ce dont la simulation vient de tourner
        const d = Math.atan2(Math.sin(q.h - sim[i]), Math.cos(q.h - sim[i])), e = Math.atan2(Math.sin(sim[i] - rh[i]), Math.cos(sim[i] - rh[i])), a = VMAX / MONTE * dt;
        let v = Math.max(-VMAX, Math.min(VMAX, (d + e * (1 - Math.exp(-dt * SUIT))) / dt));
        v = Math.max(Math.min(vit[i], 0) - a, Math.min(Math.max(vit[i], 0) + a, v));
        vit[i] = v; rh[i] += v * dt;
      }
      sim[i] = q.h; c.rh = rh[i];
    } }],
  };
};
