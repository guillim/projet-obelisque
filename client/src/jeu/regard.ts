// T1120 : le regard à pied. L'appareil se tient à l'épaule du héros et change d'épaule contre un mur ; le pouce droit lève et baisse les
// yeux, l'appareil tournant alors autour de l'épaule. Règles seules, sans rendu. Repère : (x, y) de la simulation ; l'appareil et son point visé sont dans celui du rendu (x, haut, −y).
import { hypot } from '@shared/maths';
import { fixesPres, groundAt, reliefEn, STATICS, staticGap, staticZ } from '@shared/world';
import { margeAire } from '@shared/zones';
import { foot } from '../tuning';
import { RELIEFS } from '@shared/relief';

/** `a` : ce que le regard ajoute à l'inclinaison ordinaire (rad, vers le haut) ; `doux` : élan du retour à l'horizon (0 à 1) ; `orbite` : part de la
 *  descente autour de l'épaule (0 : l'appareil reste en place et tourne sur lui-même) ; `cote`, `ou` : place à l'épaule et celle qu'il rejoint
 *  (1 à droite, 0 derrière lui, −1 à gauche) ; `perdu` : ce que le pouce a accumulé ailleurs (voiture, manège) est à jeter. */
export interface Regard { a: number; doux: number; orbite: number; cote: number; ou: number; perdu: boolean }
export const creerRegard = (): Regard => ({ a: 0, doux: 0, orbite: 1, cote: 1, ou: 1, perdu: false });
/** `sol` : garde (m) entre l'appareil et le sol ; `pres` : distance (m) au plus court à l'axe du héros ; `elan` : durée (s) de la mise en route du retour ; `retour` : sa vitesse, en part de `autoTurn` ;
 *  `garde`, `prend` : place libre (m) autour de l'appareil pour garder une épaule, pour en prendre une autre ; `change`, `libere` : vitesses (1/s). */
export const REGARD = { sol: 0.35, pres: 1, elan: 0.8, retour: 1.4, garde: 0.45, prend: 0.7, change: 3.5, libere: 6 } as const;

/** Une image du pouce : `dy` px glissés (vers le bas : les yeux baissent, comme dans les manèges). `permis` : la vue à pied ordinaire ; sinon le regard
 *  revient à l'horizon et le glissement est laissé à la vue qui le lit. En marche, pouce levé, il revient en douceur. Rend vrai si `dy` est consommé. */
export function tournerRegard(r: Regard, dy: number, doigt: boolean, marche: boolean, permis: boolean, dt: number): boolean {
  if (!permis) { r.perdu = true; r.doux = 0; r.a -= r.a * Math.min(1, dt * 4); return false; }
  if (r.perdu) r.perdu = false; else r.a = Math.max(-foot.lookBas, Math.min(foot.lookHaut, r.a - dy * foot.lookSensV));
  r.doux = marche && !doigt ? Math.min(1, r.doux + dt / REGARD.elan) : 0;
  r.a -= r.a * Math.min(1, dt * foot.autoTurn * REGARD.retour * r.doux);
  return true;
}
/** Au volant : le regard est remis droit, d'un coup (une autre caméra a la main). */
export function oublierRegard(r: Regard): void { r.a = r.doux = 0; r.orbite = r.cote = r.ou = 1; r.perdu = true; }

/** Le décalage (m, vers la droite) de l'appareil placé `recul` m derrière (x, y) qui regarde vers (cx, cy). `gene(x, y, m)` : un mur est-il à moins de `m` m ? */
export function epaule(r: Regard, x: number, y: number, cx: number, cy: number, recul: number, cote: number, gene: (x: number, y: number, m: number) => boolean, dt: number): number {
  if (cote > 0.01) {
    const libre = (s: number, m: number) => !gene(x - cx * recul + cy * cote * s, y - cy * recul - cx * cote * s, m);
    if (r.ou !== 1 && libre(1, REGARD.prend)) r.ou = 1;
    else if (!libre(r.ou, REGARD.garde)) {
      // aucune place libre : au centre, d'où `glisseMur` a le plus de jeu
      let ou = 0; for (const s of [0, -1]) if (libre(s, REGARD.prend)) { ou = s; break; }
      r.ou = ou;
    }
  }
  r.cote += (r.ou - r.cote) * Math.min(1, dt * REGARD.change);
  return cote * r.cote;
}

/** T1120, caméra à l'épaule : un mur (plus haut qu'elle et plus large qu'un poteau, ou le bord de l'aire) est-il à moins de `m` m (2 au plus) de (x, y) ? À chaque image : la grille seule. */
export function murPres(x: number, y: number, m: number): boolean {
  if (margeAire(x, y) < m) return true;
  const l = fixesPres(x, y), n = l ? l.length : STATICS.length;
  for (let i = 0; i < n; i++) { const s = STATICS[l ? l[i] : i]; if (staticZ(s) > 1.7 && (s.kind === 'circle' ? s.r : Math.max(s.hw, s.hh)) > 0.5 && staticGap(s, x, y) < m) return true; }
  return false;
}

interface P3 { x: number; y: number; z: number }
/** Lève ou baisse le regard de l'appareil `cam` qui vise `vise`, en tournant autour du point de sa visée qui est à la hauteur du héros (x, y) ;
 *  `sol` : hauteur sous laquelle il ne descend pas ; `bloque` : quelque chose le gênerait plus bas, il reste alors en place et lève seulement les yeux. */
export function poserRegard(r: Regard, cam: P3, vise: P3, x: number, y: number, sol: number, bloque: boolean, dt: number): void {
  const but = bloque ? 0 : 1; r.orbite = r.a < 0.01 ? but : r.orbite + (but - r.orbite) * Math.min(1, dt * REGARD.libere);
  if (Math.abs(r.a) < 1e-4) return;
  const vx = vise.x - cam.x, vy = vise.y - cam.y, vz = vise.z - cam.z, h = hypot(vx, vz); if (h < 0.05) return;
  const fx = vx / h, fz = vz / h, L = hypot(h, vy), e = Math.atan2(vy, h), t = Math.max(0, (x - cam.x) * fx + (-y - cam.z) * fz);
  const px = cam.x + fx * t, py = cam.y + vy / h * t, pz = cam.z + fz * t, eo = e + r.a * (r.a > 0 ? r.orbite : 1);
  let R = t / Math.cos(e), s = Math.sin(eo);
  // trop bas : il se rapproche le long de la même ligne, sans entrer dans le héros ni passer sous le sol
  const bas = Math.min(sol + REGARD.sol, cam.y); if (s > 0 && py - R * s < bas) { R = Math.min(R, Math.max(REGARD.pres, (py - bas) / s)); s = Math.min(s, Math.max(0, (py - bas) / R)); }
  const c = Math.sqrt(1 - s * s) * R; cam.x = px - fx * c; cam.y = py - s * R; cam.z = pz - fz * c;
  const ev = e + r.a, cv = Math.cos(ev) * L; vise.x = cam.x + fx * cv; vise.y = cam.y + Math.sin(ev) * L; vise.z = cam.z + fz * cv;
}

/** Sol (m) sous l'appareil en (cx, cy) quand le joueur est en (x, y) : il reste au-dessus (T1249). Un mur de soutènement n'y compte pas : monté sur la
 *  terrasse, 9 m plus haut, l'appareil ne verrait plus qu'elle. Il garde sa hauteur derrière le mur, qui s'ouvre (`decor/devant.ts`), et sous la nappe
 *  de la terrasse, qui ne se voit pas d'en dessous. Est retiré ce qui monte à plus de 45° (escaliers et pelouses : 39° au plus) : sans seuil, donc sans saut. */
export function solSousCamera(x: number, y: number, cx: number, cy: number): number {
  let sol = reliefEn(cx, cy);
  for (let i = 0; i < RELIEFS.length; i++) { const r = RELIEFS[i]; if (r.raide && r.dedans(x, y)) { sol -= r.raide(x, y, cx, cy); break; } }
  return sol;
}

/** Sol (m) sous lequel le regard levé (`poserRegard`) ne descend pas l'appareil en (cx, cy), le joueur étant en (x, y). Sur une pente ou un
 *  escalier, le sol sous l'appareil : on voit le joueur d'en bas. Un mur de soutènement monte-t-il de l'appareil au joueur : le sol du joueur, pour
 *  ne pas passer sous sa terrasse (le square vu sous celle de la basilique, iPhone, 1er janv.). `raide` ne compte que ce qui passe 45° ; le premier
 *  mètre de mur fond l'un dans l'autre, sans saut. */
export function solRegard(x: number, y: number, cx: number, cy: number): number {
  const sol = groundAt(cx, cy);
  for (let i = 0; i < RELIEFS.length; i++) {
    const r = RELIEFS[i]; if (!r.raide || !r.dedans(x, y)) continue;
    if (!r.dedans(cx, cy)) break;
    const mur = r.raide(cx, cy, x, y); return mur > 0 ? sol + Math.min(1, mur) * Math.max(0, groundAt(x, y) - sol) : sol;
  }
  return sol;
}
