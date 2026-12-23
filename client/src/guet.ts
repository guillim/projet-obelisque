// Guet des sons de corps (T116), sans son ni rendu : à chaque image, chaque personne dessinée est montrée à `voir` ; il en
// tire les poses de pied (d'après l'endroit de la foulée DESSINÉE, people.foulee) et les chutes (d'après le corps qui se
// couche). Une seule règle pour tous. Rien n'est alloué par image.

/** Personnes dont on entend les pas en plus de moi : les plus proches qui marchent, à moins de PAS_PORTEE m. */
export const PAS_AUTRES = 2, PAS_PORTEE = 12, CHUTE_PORTEE = 25;
// Au-delà de ces bornes, ce n'est pas un déplacement : téléportation (m par image) ou pause (s entre deux images)
const SAUT = 1.5, PAUSE = 0.3;
/** Endroit de la foulée où un pied touche le sol (l'autre : une demi-foulée plus loin). Mesuré sur le corps posé
 *  (test/sons.test.ts) : 0,05 en marchant, 0,11 en trottant et en courant. */
export const pose = (v: number): number => 0.05 + 0.06 * Math.max(0, Math.min(1, (v - 1.6) / 0.6));

export interface Sorties {
  /** x, y : où le pied se pose ; vol : 0 à 1 ; course : 0 marche → 1 course */
  pas(x: number, y: number, vol: number, course: number): void;
  chute(vol: number): void;
}

export function creerGuet(n: number, sorties: Sorties) {
  const lx = new Float32Array(n), ly = new Float32Array(n), ph = new Float32Array(n), v = new Float32Array(n);
  const couche = new Uint8Array(n), vu = new Int32Array(n).fill(-2);
  // les PAS_AUTRES personnes les plus proches de cette image, et si elles viennent de poser un pied
  const pres = new Float32Array(PAS_AUTRES), qui = new Int32Array(PAS_AUTRES), pied = new Uint8Array(PAS_AUTRES);
  let image = 0, dt = 0, ex = 0, ey = 0;
  return {
    /** ecoule : secondes depuis l'image d'avant ; (x, y) : la place de celui qui écoute. */
    debut(ecoule: number, x: number, y: number): void {
      image += ecoule > PAUSE ? 2 : 1; dt = ecoule; ex = x; ey = y; pres.fill(Infinity);
    },
    /** i : place de la personne ; foulee : 0..1 ; tilt : 0 debout → π/2 couché ; auSol : ses pieds portent (ni en l'air ni à
     *  terre) ; muet : sa chute a déjà son bruit (prise au sol) ; moi : ses pas s'entendent toujours. */
    voir(i: number, x: number, y: number, foulee: number, tilt: number, auSol: boolean, muet: boolean, moi: boolean): void {
      const neuf = vu[i] !== image - 1, d = neuf ? 0 : Math.hypot(x - lx[i], y - ly[i]), saut = neuf || d > SAUT;
      const p0 = ph[i];
      vu[i] = image; lx[i] = x; ly[i] = y; ph[i] = foulee;
      const loin = Math.hypot(x - ex, y - ey);
      // Chute : on entend le corps arriver au sol, une fois, et de nouveau seulement après qu'il s'est redressé
      if (saut) couche[i] = tilt > 0.6 || muet ? 1 : 0;
      else if (muet) couche[i] = 1;
      else if (!couche[i] && tilt > 1.2) { couche[i] = 1; sorties.chute(moi ? 1 : 1 - loin / CHUTE_PORTEE); }
      else if (tilt < 0.6) couche[i] = 0;
      if (saut || dt <= 0) { v[i] = 0; return; }
      // vitesse lissée : la simulation n'avance pas à chaque image d'un écran à 120 Hz
      v[i] += (d / dt - v[i]) * Math.min(1, dt * 8);
      if (!auSol || tilt > 0.1 || v[i] < 0.25) return;
      const avance = (foulee - p0 + 1) % 1, s = pose(v[i]);
      const touche = avance > 0 && avance < 0.5 && ((s - p0 + 1) % 0.5 || 0.5) <= avance;
      if (moi) { if (touche) sorties.pas(x, y, 1, course(v[i])); return; }
      if (loin >= PAS_PORTEE) return;
      // insertion dans les plus proches, de la plus proche à la plus lointaine
      for (let k = 0; k < PAS_AUTRES; k++) {
        if (loin >= pres[k]) continue;
        for (let j = PAS_AUTRES - 1; j > k; j--) { pres[j] = pres[j - 1]; qui[j] = qui[j - 1]; pied[j] = pied[j - 1]; }
        pres[k] = loin; qui[k] = i; pied[k] = touche ? 1 : 0; return;
      }
    },
    fin(): void {
      for (let k = 0; k < PAS_AUTRES; k++) {
        const i = qui[k];
        if (pres[k] < Infinity && pied[k]) sorties.pas(lx[i], ly[i], 0.6 * (1 - pres[k] / PAS_PORTEE), course(v[i]));
      }
    },
  };
}
const course = (v: number): number => Math.max(0, Math.min(1, (v - 2) / 3));
