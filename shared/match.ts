// T1400 : bouchon de la partie A (T1396), qui remplace ce fichier entier : mêmes cinq exports, mêmes signatures (contrat : match-types.ts).
// Ici vingt-deux joueurs immobiles à leur place et un ballon qui va et vient, pour que la mise en scène ait de quoi s'essayer.
import { EV_MAX, EV_N, N_CORPS, N_J, ORDRE, PAS, PHASE, campDe, type Manche, type Match, type Trait } from './match-types';

/** Places de base d'un camp qui attaque vers +x, gardien d'abord. */
const PLACES: readonly (readonly [number, number])[] = [[-50, 0], [-32, -22], [-36, -8], [-36, 8], [-32, 22], [-18, -12], [-22, 0], [-18, 12], [-4, -20], [-2, 0], [-4, 20]];
const ALLER = 30, ROULE = 6;

export function creerMatch(graine: number, _niveau = 0.5): Match {
  const f = () => new Float32Array(N_CORPS), m: Match = {
    x: f(), y: f(), h: f(), v: f(), px: f(), py: f(), ph: f(), geste: new Uint8Array(N_CORPS), gesteT: f(), gesteD: f(), gesteK: f(),
    balle: { x: 0, y: 0, z: 0, vx: graine % 2 ? -ROULE : ROULE, vy: 0, vz: 0, px: 0, py: 0, pz: 0, effet: 0, porteur: -1 },
    actif: 9, vise: -1, phase: PHASE.jeu, phaseT: 0, periode: 1, t: 0, minute: 0, score: [0, 0], remise: { x: 0, y: 0, camp: 0 },
    tirs: [0, 0], cadres: [0, 0], passes: [0, 0], reussies: [0, 0], possession: [0, 0],
    buts: new Int8Array(32), butsMin: new Uint8Array(32), butsCamp: new Uint8Array(32), nButs: 0, ev: new Float32Array(EV_MAX * EV_N), nEv: 0,
  };
  for (let i = 0; i < N_J; i++) { const c = campDe(i), s = c ? -1 : 1, [x, y] = PLACES[i - 11 * c]; m.x[i] = m.px[i] = s * x; m.y[i] = m.py[i] = s * y; m.h[i] = m.ph[i] = c ? Math.PI : 0; }
  m.y[N_J] = m.py[N_J] = 12;
  return m;
}
export function pasMatch(m: Match, _j: Manche): void {
  const b = m.balle; m.nEv = 0; m.phaseT += PAS; m.t += PAS;
  b.px = b.x; b.py = b.y; b.pz = b.z; b.x += b.vx * PAS;
  if (Math.abs(b.x) > ALLER) b.vx = b.x > 0 ? -ROULE : ROULE;
}
export function jouerTrait(_m: Match, _t: Trait): number { return ORDRE.rien; }
export function passerEntree(m: Match): void { m.phase = PHASE.jeu; m.phaseT = 0; }
export function empreinte(m: Match): number {
  let h = 2166136261; const mele = (v: number) => { h = Math.imul(h ^ Math.round(v * 1000), 16777619) >>> 0; };
  for (let i = 0; i < N_CORPS; i++) { mele(m.x[i]); mele(m.y[i]); mele(m.h[i]); }
  mele(m.balle.x); mele(m.balle.y); mele(m.balle.z); mele(m.t); return h;
}
