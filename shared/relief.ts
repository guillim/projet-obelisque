// Relief par lieu (T1240, repris du T630 d'OrqueStoique21) : un sol en hauteur propre à un lieu, sans changer la simulation, qui
// reste en deux dimensions (la hauteur ne sert qu'à l'image et ne passe pas par le serveur). Ouvert, un lieu pose la grille de son
// paquet (`ZoneSim.relief`) ; fermé, il la retire. Le ruban du Grand Prix et les buttes du stade de Noël gardent leurs propres
// lignes dans world.ts et passent avant. Liste vide : `groundAt` ne paie qu'un test de longueur. docs/lieux/moteur.md.
import * as det from './maths';

/** Grille de hauteurs d'un lieu, portée par son paquet : origine (`x0`, `y0`) en mètres du jeu, `pas` en mètres, `nx` × `ny`
 *  sommets, tournée de `cap` degrés (sens trigonométrique, comme `boiteAire`) ; `z` en centimètres, rangée par rangée (u d'abord),
 *  0 au point bas du lieu. Lecture bilinéaire ; hors de la grille, ce relief ne dit rien. */
export interface ReliefGrille { x0: number; y0: number; pas: number; nx: number; ny: number; cap: number; z: readonly number[] }

/** Un relief posé : `dedans` dit s'il vaut en (x, y), `f` donne la hauteur du sol (m). */
export interface Relief { nom: string; dedans: (x: number, y: number) => boolean; f: (x: number, y: number) => number }

/** Les reliefs posés, du plus ancien au plus récent ; le premier qui contient le point l'emporte. */
export const RELIEFS: Relief[] = [];

/** Pose un relief (remplace celui du même nom). */
export function poserReliefNomme(r: Relief): void { retirerRelief(r.nom); RELIEFS.push(r); }
/** Retire le relief de ce nom ; sans effet s'il n'y en a pas. */
export function retirerRelief(nom: string): void { for (let i = RELIEFS.length - 1; i >= 0; i--) if (RELIEFS[i].nom === nom) RELIEFS.splice(i, 1); }

/** Hauteur du sol (m) donnée par les reliefs posés en (x, y), ou NaN si aucun ne contient le point. Sans allocation. */
export function reliefIci(x: number, y: number): number {
  for (let i = 0; i < RELIEFS.length; i++) { const r = RELIEFS[i]; if (r.dedans(x, y)) return r.f(x, y); }
  return NaN;
}

/** Contrôle d'une grille lue d'un paquet : tailles cohérentes, valeurs finies. Renvoie un message, ou null si elle est bonne. */
export function grilleFautive(g: ReliefGrille): string | null {
  if (!(g.pas > 0) || !Number.isInteger(g.nx) || !Number.isInteger(g.ny) || g.nx < 2 || g.ny < 2) return 'relief : pas ou tailles invalides';
  if (g.z.length !== g.nx * g.ny) return `relief : ${g.z.length} hauteurs pour ${g.nx} × ${g.ny}`;
  for (let i = 0; i < g.z.length; i++) if (!Number.isFinite(g.z[i])) return 'relief : hauteur non finie';
  if (![g.x0, g.y0, g.cap].every(Number.isFinite)) return 'relief : origine ou cap invalide';
  return null;
}

/** Relief d'une grille (lecture bilinéaire en mètres). Les rangées du bord sont comprises ; dehors, `dedans` est faux.
 *  Grille abîmée : lève une erreur. */
export function reliefDeGrille(nom: string, g: ReliefGrille): Relief {
  const faute = grilleFautive(g); if (faute) throw new Error(faute);
  const a = g.cap * Math.PI / 180, ca = det.cos(a), sa = det.sin(a), L = (g.nx - 1) * g.pas, H = (g.ny - 1) * g.pas, k = 1 / g.pas, z = g.z, nx = g.nx;
  const u = (x: number, y: number) => (x - g.x0) * ca + (y - g.y0) * sa, v = (x: number, y: number) => -(x - g.x0) * sa + (y - g.y0) * ca;
  return {
    nom,
    dedans: (x, y) => { const uu = u(x, y), vv = v(x, y); return uu >= 0 && uu <= L && vv >= 0 && vv <= H; },
    f: (x, y) => {
      const fu = Math.min(Math.max(u(x, y) * k, 0), g.nx - 1), fv = Math.min(Math.max(v(x, y) * k, 0), g.ny - 1);
      const i = Math.min(Math.floor(fu), g.nx - 2), j = Math.min(Math.floor(fv), g.ny - 2), tu = fu - i, tv = fv - j, o = j * nx + i;
      const bas = z[o] + (z[o + 1] - z[o]) * tu, haut = z[o + nx] + (z[o + nx + 1] - z[o + nx]) * tu;
      return (bas + (haut - bas) * tv) * 0.01;
    },
  };
}
