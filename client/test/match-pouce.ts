// T1490 : le pouce moyen. Il voit l'écran (844 x 390) par la vraie caméra du jeu, vise une silhouette avec une erreur d'angle d'écart-type 12°, trace
// trop court ou trop long de 40 %, réagit en 0,4 s et tente ses tacles de 2 à 7 m. Son trait passe par `ramenerTrait`, comme celui d'un vrai doigt.
// Banc : `bilan` compte ce qui a été compris, les passes, les tirs, les tacles et les résultats.
import { PerspectiveCamera } from 'three';
import { creerMatch, jouerTrait, pasMatch } from '@shared/match';
import { LU } from '@shared/match-trait';
import { ORDRE, PAS, PHASE, PSG, TRAIT_MAX, campDe, type Match, type Trait } from '@shared/match-types';
import { P, poserCamera, ramenerTrait, suivre, versEcran } from '../src/jeu/match-camera';
import { joueurMoyen, suite } from './match-banc';

export const W = 844, H = 390;
const REACTION = Math.round(0.4 / PAS), SIGMA = 12 * Math.PI / 180, N = 12;
/** La caméra du jeu, menée comme en partie : un pas, puis `suivre`. */
export function camera() {
  const c = new PerspectiveCamera(30, W / H, 1, 2000);
  return { c, suivre(m: Match, coupe = false) { const b = m.balle; suivre(m, b.x, b.y, PAS, coupe || (m.phase === PHASE.engagement && m.phaseT < 2 * PAS)); poserCamera(c); } };
}
/** Un trait droit de (dx, dy) px, du ballon, comme le doigt le donne au jeu. */
export function traitEcran(c: PerspectiveCamera, m: Match, dx: number, dy: number, force = 0.5, courbe = 0): Trait {
  const t: Trait = { p: new Float32Array(2 * TRAIT_MAX), n: 0, duree: 0.2, force, ecran: { p: new Float32Array(2 * TRAIT_MAX), h: new Float64Array(9) } }, pts = new Float32Array(2 * N);
  for (let k = 0; k < N; k++) { const a = k / (N - 1), q = 4 * a * (1 - a) * courbe; pts[2 * k] = 600 + dx * a + dy * q; pts[2 * k + 1] = 200 + dy * a - dx * q; }
  ramenerTrait(c, m.balle.x, m.balle.y, pts, N, W, H, t); return t;
}
/** Où paraît le point (x, y, z) du match, en px depuis le ballon. */
export function vu(c: PerspectiveCamera, m: Match, x: number, y: number, z: number): [number, number] {
  versEcran(c, m.balle.x, m.balle.y, 0); const a = P.x, b = P.y; versEcran(c, x, y, z); return [(P.x - a) * W / 2, (b - P.y) * H / 2];
}

export const zero = () => ({ matchs: 0, v: 0, n: 0, d: 0, pour: 0, contre: 0, passes: 0, reussies: 0, tirs: 0, cadres: 0, tirsA: 0, geste: 0, voulu: [0, 0, 0, 0], compris: [0, 0, 0, 0], tacles: 0, gagnes: 0 });
export function bilan(de: number, a: number, niveau = 0.5) {
  const s = zero();
  for (let g = de; g < a; g++) {
    const m = creerMatch(g, niveau), cam = camera(), r = suite(g * 31 + 7);
    const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
    let portee = 2 + 5 * r(), pas = 0, attend = 0, quoi = 0, qui = -1, dx = 0, dy = 0, force = 0, tacle = 0;
    const q = joueurMoyen(g * 7919 + 13, {
      portee: () => portee,
      intention(mm, ordre, k, x, y, f) {
        if (attend > 0 || (ordre === ORDRE.tacle && tacle > 0)) return;
        // le corps du coéquipier, le coin voulu dans la cage, le ballon de l'adversaire
        const p = vu(cam.c, mm, x, y, ordre === ORDRE.passe ? 0.9 : ordre === ORDRE.tir ? 1 : 0.5);
        const angle = Math.atan2(p[1], p[0]) + SIGMA * gauss(), long = Math.max(40, Math.min(300, Math.hypot(p[0], p[1]))) * (0.6 + 0.8 * r());
        dx = Math.cos(angle) * long; dy = Math.sin(angle) * long; force = Math.min(1, Math.max(0.1, f + 0.13 * gauss())); quoi = ordre; qui = k; attend = REACTION;
      },
    });
    cam.suivre(m, true);
    while (m.phase !== PHASE.fin && pas < 60 * 900) {
      q.jouer(m);
      if (attend > 0 && !--attend) {
        const b = m.balle, i = m.actif, defense = m.phase === PHASE.jeu && (b.porteur >= 0 ? campDe(b.porteur) !== PSG : false);
        const encore = quoi === ORDRE.tacle ? defense && m.geste[i] === 0 && !(m as Match & { mains: number }).mains : b.porteur === i && (m.phase === PHASE.jeu || m.remise.camp === PSG);
        if (encore) {
          const ordre = jouerTrait(m, traitEcran(cam.c, m, dx, dy, force, 0.05 * gauss()));
          // une remise ne se compte comme passe que lue telle
          const genre = ordre === ORDRE.remise ? LU.ordre : ordre;
          s.voulu[quoi]++; if (genre === quoi) s.geste++; if (genre === quoi && (quoi !== ORDRE.passe || LU.vers === qui)) s.compris[quoi]++;
          if (quoi === ORDRE.tacle) { tacle = 3; s.tacles++; portee = 2 + 5 * r(); }
        }
      }
      pasMatch(m, q.manche); pas++; cam.suivre(m);
      if (tacle > 0) { tacle -= PAS; const p = m.balle.porteur; if (p >= 0 && campDe(p) === PSG) { s.gagnes++; tacle = 0; } }
    }
    s.matchs++; s.pour += m.score[0]; s.contre += m.score[1]; s.passes += m.passes[0]; s.reussies += m.reussies[0]; s.tirs += m.tirs[0]; s.cadres += m.cadres[0]; s.tirsA += m.tirs[1];
    if (m.score[0] > m.score[1]) s.v++; else if (m.score[0] === m.score[1]) s.n++; else s.d++;
  }
  return s;
}
export function resume(s: ReturnType<typeof zero>): string {
  const p = (a: number, b: number) => (100 * a / Math.max(1, b)).toFixed(1), tot = s.voulu[1] + s.voulu[2] + s.voulu[3], ok = s.compris[1] + s.compris[2] + s.compris[3];
  return `${s.matchs} matchs : compris ${p(ok, tot)} % (passe ${p(s.compris[1], s.voulu[1])}, tir ${p(s.compris[2], s.voulu[2])}, tacle ${p(s.compris[3], s.voulu[3])}) ; bon geste ${p(s.geste, tot)} % ; passes réussies ${p(s.reussies, s.passes)} % ; tirs cadrés ${p(s.cadres, s.tirs)} % ; tacles gagnants ${p(s.gagnes, s.tacles)} % ; PSG ${p(s.v, s.matchs)} V ${p(s.n, s.matchs)} N ${p(s.d, s.matchs)} D ; buts ${(s.pour / s.matchs).toFixed(2)} / ${(s.contre / s.matchs).toFixed(2)} ; tirs par match ${(s.tirs / s.matchs).toFixed(1)} / ${(s.tirsA / s.matchs).toFixed(1)}`;
}
