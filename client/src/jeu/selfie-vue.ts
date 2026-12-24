// Caméra de mon selfie (B322), sans rendu : elle tourne autour de moi jusque devant mon visage, du côté du téléphone et
// l'obélisque derrière quand mon cap le permet, puis revient. Elle part de la vue de jeu de l'image et ne touche ni au corps ni
// aux commandes. Elle n'entre dans rien : quand le début du chemin est pris (dos à un monument, où la vue de jeu elle-même est
// dedans), elle saute d'un coup au premier point libre, tourne de là, et saute pareil au retour ; sans point libre devant moi
// elle ne bouge pas, et ce qui vient se mettre à sa place la renvoie aussitôt.

/** Durées (s) : aller, retour quand le bras redescend, retour quand le geste est interrompu. */
import { hypot } from '@shared/maths';
export const ALLER = 0.7, RETOUR = 0.6, COUPE = 0.3;
/** Recul (m) et hauteur sous le sommet du crâne (m) de la vue devant le visage ; début du retour dans le geste (s). */
export const RECUL = 2, SOUS = 0.3, FIN_VUE = 2.15;
// Angles (rad) depuis mon cap : le téléphone est à ma droite (angle négatif) ; au-delà on ne verrait plus le visage.
const COTE = -0.45, DROITE = -1, GAUCHE = 0.55, AUTRES = [0, 0.5, -0.9];

export interface Point { x: number; y: number; z: number }
export interface Moi {
  /** geste : identité de mon selfie en cours, -1 sans selfie ; t : son âge (s) ; coupe : interrompu */
  geste: number; t: number; coupe: boolean;
  /** place et cap (simulation), sol sous mes pieds et taille (m) */
  x: number; y: number; h: number; sol: number; taille: number;
}
export interface Lieu {
  /** La caméra peut-elle être en (x, y) à la hauteur z ? (simulation) */
  libre(x: number, y: number, z: number): boolean;
  /** Voit-on de (x, y) le visage en (fx, fy) sans rien devant ? */
  voit(x: number, y: number, fx: number, fy: number): boolean;
}

const tour = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const doux = (u: number): number => u * u * (3 - 2 * u);
/** L'avancée u pour laquelle doux(u) = k. */
const durci = (k: number): number => 0.5 - Math.sin(Math.asin(1 - 2 * k) / 3);
/** Pas (en part du chemin) auquel le chemin est essayé ; en deçà de VUE_DE_JEU c'est encore la vue de jeu, qu'on ne juge pas. */
const PAS = 0.01, VUE_DE_JEU = 0.15;
/** Part du chemin au-delà de laquelle le visage doit être en vue. */
const VISAGE = 0.95;

export function creerVueSelfie(lieu: Lieu) {
  // u : avancée linéaire 0..1 ; d : tour à faire depuis la vue de jeu, gardé continu quand elle tourne
  // u0 : avancée où commence le chemin libre (0 : depuis la vue de jeu, sans saut)
  let geste = -1, u = 0, u0 = 0, d = 0, b = 0, phase: 0 | 1 | 2 | 3 = 0, x = 0, y = 0, sol = 0, taille = 0, cible = 0;
  const p = { x: 0, y: 0, z: 0 };
  function place(k: number, cam: Point, tourne: number): void {
    const rb = hypot(cam.x - x, -cam.z - y), a = b + tourne * k, r = rb + (RECUL - rb) * k;
    p.x = x + Math.cos(a) * r; p.y = y + Math.sin(a) * r; p.z = cam.y + (sol + taille - SOUS - cam.y) * k;
  }
  /** La caméra peut-elle être en p, à la part k du chemin ? Sur la fin, le visage doit aussi être en vue. Une seule règle pour
   *  choisir le chemin et pour le suivre : sinon un chemin accepté est abandonné en route (B407, au droit d'un lampadaire). */
  const passe = (k: number): boolean => lieu.libre(p.x, p.y, p.z) && (k <= VISAGE || lieu.voit(p.x, p.y, x, y));
  /** Part du chemin à partir de laquelle tout est libre jusqu'au bout, visage en vue (au-delà de 1 : le bout lui-même est pris). */
  function depuis(h: Point, sens: number): number {
    let k0 = 2;
    for (let k = 1; k >= VUE_DE_JEU; k -= PAS) {
      place(k, h, sens);
      if (!lieu.libre(p.x, p.y, p.z) || !lieu.voit(p.x, p.y, x, y)) break;
      k0 = k;
    }
    return k0;
  }
  /** Choisit une arrivée et un sens de rotation : d'abord un chemin libre depuis la vue de jeu, sinon celui qui saute le moins. */
  function choisir(h: number, cam: Point): boolean {
    // vers où regarder de devant pour avoir l'obélisque (l'origine) derrière moi
    const vers = Math.atan2(y, x), ideal = h + Math.max(DROITE, Math.min(GAUCHE, tour(vers - h)));
    let k0 = 2;
    for (const a of [Math.abs(tour(vers - h)) < 1.6 ? ideal : h + COTE, h + COTE, ...AUTRES.map(o => h + o)]) {
      const court = tour(a - b);
      for (const sens of [court, court - Math.sign(court || 1) * 2 * Math.PI]) {
        let bon = true;
        for (let k = VUE_DE_JEU; bon && k < 1; k += PAS) { place(k, cam, sens); bon = passe(k); }
        place(1, cam, sens);
        if (bon && lieu.libre(p.x, p.y, p.z) && lieu.voit(p.x, p.y, x, y)) { d = sens; cible = a; u0 = 0; return true; }
        // après un saut, le court chemin seulement : par le long, la caméra filerait deux fois plus vite
        if (sens !== court) continue;
        const k = depuis(cam, sens);
        if (k < k0) { k0 = k; d = sens; cible = a; u0 = durci(Math.min(1, k)); }
      }
    }
    return k0 <= 1;
  }
  return {
    /** Déplace `cam` et `vise` (repère du rendu : x, hauteur, -y) ; rend la part de la vue du selfie (0 : vue de jeu). */
    image(moi: Moi, cam: Point, vise: Point, dt: number): number {
      const neuf = moi.geste >= 0 && moi.geste !== geste;
      if (neuf) {
        geste = moi.geste;
        if (u <= 0 && !moi.coupe && moi.t < 0.5) {
          x = moi.x; y = moi.y; sol = moi.sol; taille = moi.taille; b = Math.atan2(-cam.z - y, cam.x - x);
          phase = choisir(moi.h, cam) ? 1 : 0;
          u = phase ? u0 : 0;
        // relancé avant que la vue soit revenue : elle repart devant d'où elle en est, par le même chemin
        } else phase = u > 0 ? (moi.coupe ? 3 : 1) : 0;
      }
      if (phase === 0) return 0;
      if (moi.coupe || moi.geste < 0 || moi.geste !== geste) phase = 3;
      else if (moi.t >= FIN_VUE && phase === 1) phase = 2;
      u = Math.max(0, Math.min(1, u + (phase === 1 ? dt / ALLER : phase === 2 ? -dt / RETOUR : -dt / COUPE)));
      if (phase !== 1 && u <= u0) { u = 0; phase = 0; return 0; }
      x = moi.x; y = moi.y; sol = moi.sol;
      const nb = Math.atan2(-cam.z - y, cam.x - x), dev = tour(nb - b); b = nb; d -= dev;
      const k = doux(u); place(k, cam, d);
      // quelque chose est venu à la place de la caméra, ou devant le visage : vue de jeu, tout de suite
      if (k > VUE_DE_JEU && !passe(k)) { u = 0; phase = 0; return 0; }
      cam.x = p.x; cam.y = p.z; cam.z = -p.y;
      vise.x += (x - vise.x) * k; vise.y += (sol + taille - 0.18 - vise.y) * k; vise.z += (-y - vise.z) * k;
      return k;
    },
    /** Une autre caméra a la main (voiture) : la vue est abandonnée et le geste `g` ne la reprendra pas. */
    oublie(g: number): void { geste = g; u = 0; phase = 0; },
    /** Angle d'arrivée choisi (tests). */
    angle: (): number => cible,
  };
}
