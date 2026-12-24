// Guet des sons de corps (T116), sans son ni rendu : à chaque image, chaque personne dessinée est montrée à `voir` ; il en
// tire les poses de pied (d'après l'endroit de la foulée DESSINÉE, people.foulee) et les chutes (d'après le corps qui se
// couche). Une seule règle pour tous. Rien n'est alloué par image.

/** Personnes dont on entend les pas en plus de moi : les plus proches qui marchent, à moins de PAS_PORTEE m. */
export const PAS_AUTRES = 2, PAS_PORTEE = 12, CHUTE_PORTEE = 25;
// Au-delà de ces bornes, ce n'est pas un déplacement : téléportation (m par image) ou pause (s entre deux images)
const SAUT = 1.5, PAUSE = 0.3;
// Arrêt : sans déplacement depuis IMMOBILE s, on s'arrête ; le pied en l'air peut encore se poser (un seul pas, dans les FINIR s).
// La foulée dessinée peut ensuite continuer de tourner sans que rien ne se voie (les jambes sont à l'attente) : elle ne sonne pas
const BOUGE = 0.002, IMMOBILE = 0.05, FINIR = 0.3;
/** Endroit de la foulée où un pied touche le sol (l'autre : une demi-foulée plus loin). Mesuré sur le corps posé
 *  (test/sons.test.ts) : 0,05 en marchant, 0,11 en trottant et en courant. */
export const pose = (v: number): number => 0.05 + 0.06 * Math.max(0, Math.min(1, (v - 1.6) / 0.6));

export interface Sorties {
  /** x, y : où le pied se pose ; vol : 0 à 1 ; course : 0 marche → 1 course */
  pas(x: number, y: number, vol: number, course: number): void;
  chute(vol: number): void;
}

/** Coups et prises entre d'autres que moi (B292) : pleins jusqu'à COUP_PRES m, puis de plus en plus faibles, muets à COUP_PORTEE m. */
export const COUP_PRES = 2, COUP_PORTEE = 25;
export const porteeCoup = (d: number): number => Math.max(0, Math.min(1, (COUP_PORTEE - d) / (COUP_PORTEE - COUP_PRES)));

export function creerGuet(n: number, sorties: Sorties) {
  const lx = new Float32Array(n), ly = new Float32Array(n), ph = new Float32Array(n), v = new Float32Array(n);
  // u : foulée déroulée ; dit : dernière pose de pied comptée (chaque demi-foulée n'est comptée qu'une fois, même quand
  // l'instant de pose se déplace avec la vitesse) ; arret : temps depuis le dernier déplacement ; fini : le dernier pas est posé
  const u = new Float64Array(n), dit = new Int32Array(n), arret = new Float32Array(n), fini = new Uint8Array(n);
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
      // Chute : on entend le corps arriver au sol (couché ET retombé), une fois, puis de nouveau seulement après un relevé
      if (saut) couche[i] = tilt > 0.6 || muet ? 1 : 0;
      else if (muet) couche[i] = 1;
      else if (!couche[i] && tilt > 1.2 && auSol) { couche[i] = 1; sorties.chute(moi ? 1 : 1 - loin / CHUTE_PORTEE); }
      else if (tilt < 0.6) couche[i] = 0;
      if (saut || dt <= 0) { v[i] = 0; arret[i] = FINIR; fini[i] = 1; u[i] = foulee; dit[i] = Math.floor((foulee - pose(0)) * 2); return; }
      // vitesse lissée : la simulation n'avance pas à chaque image d'un écran à 120 Hz
      v[i] += (d / dt - v[i]) * Math.min(1, dt * 8);
      u[i] += (foulee - p0 + 1.5) % 1 - 0.5;
      const k = Math.floor((u[i] - pose(v[i])) * 2), nouveau = k > dit[i];
      // en reculant longtemps, le compte suit ; un petit retour de l'instant de pose ne le ramène pas
      if (nouveau || k < dit[i] - 1) dit[i] = k;
      if (d > BOUGE) { arret[i] = 0; fini[i] = 0; } else arret[i] += dt;
      // à l'arrêt depuis FINIR s, on ne marche plus : ni pas, ni place parmi les plus proches
      if (!auSol || tilt > 0.1 || arret[i] > FINIR) return;
      const touche = nouveau && (arret[i] <= IMMOBILE || !fini[i]);
      if (touche && arret[i] > IMMOBILE) fini[i] = 1;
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
        if (pres[k] < Infinity && pied[k]) sorties.pas(lx[i], ly[i], 0.9 * (1 - pres[k] / PAS_PORTEE), course(v[i]));
      }
    },
  };
}
/** La foule telle que le guet la lit : places, boucle jouée (5 : marche) et personnes retirées (devenues promeneurs). */
export interface FouleVue { hx: ArrayLike<number>; hy: ArrayLike<number>; ox: ArrayLike<number>; oy: ArrayLike<number>; loop: ArrayLike<number>; out: ArrayLike<number> }
/** Montre au guet les marcheurs de la foule d'indices `de` à `a` proches de (x, y) (B293) : mêmes places parmi les PAS_AUTRES que
 *  les autres gens, donc pas une voix de plus. `base` : première place du guet réservée à la foule ; `foulee` : celle qui est DESSINÉE. */
export function voirFoule(g: ReturnType<typeof creerGuet>, c: FouleVue, de: number, a: number, base: number, foulee: (i: number) => number, x: number, y: number): void {
  for (let i = de; i < a; i++) {
    if (c.loop[i] !== 5 || c.out[i]) continue;
    const px = c.hx[i] + c.ox[i], py = c.hy[i] + c.oy[i], dx = px - x, dy = py - y;
    if (dx * dx + dy * dy < PAS_PORTEE * PAS_PORTEE) g.voir(base + i, px, py, foulee(i), 0, true, true, false);
  }
}

const course = (v: number): number => Math.max(0, Math.min(1, (v - 2) / 3));
