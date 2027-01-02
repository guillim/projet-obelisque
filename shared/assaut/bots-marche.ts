// L'Assaut des Invalides (T1432) : marcher vers le but (chemin, ligne droite, blocage) et trouver un abri.
import { type Alea, tirer } from './alea';
import type { Cerveau } from './bots-cerveau';
import { type Chemin, type Navigation, creerChemin } from './chemins';
import { type Monde } from './collision';
import { dist2 } from './jeu';
import { voit } from './tir';
import { cos, sin } from '../maths';
import type { Fumee, Soldat, Vec3 } from './types';

const chemin: Chemin = creerChemin();
const de: Vec3 = { x: 0, y: 0, z: 0 }, a: Vec3 = { x: 0, y: 0, z: 0 };
/** Direction voulue dans le monde, écrite par `marcher`. */
export const cap = { x: 0, y: 0 };
/** Recherches de chemin encore permises pendant ce pas. */
export const budget = { chemins: 1 };

function chercher(nav: Navigation, s: Soldat, b: Cerveau, pas: number) {
  budget.chemins--;
  b.calcul = pas; b.cx = b.gx; b.cy = b.gy; b.cz = b.gz;
  de.x = s.x; de.y = s.y; de.z = s.z; a.x = b.gx; a.y = b.gy; a.z = b.gz;
  b.ip = 0; b.pts.length = 0;
  if (!nav.chemin(de, a, chemin)) return;
  for (let i = 0; i < chemin.n * 3; i++) b.pts.push(chemin.pts[i]);
}

/** Écrit dans `cap` la direction à suivre ; faux une fois arrivé (ou en attente d'un chemin). */
export function marcher(alea: Alea, nav: Navigation, s: Soldat, b: Cerveau, pas: number): boolean {
  cap.x = cap.y = 0;
  const reste = dist2(s.x, s.y, b.gx, b.gy);
  if (reste < 0.2 && Math.abs(s.z - b.gz) < 0.6) { b.veut = false; b.essais = 0; return false; }
  const change = dist2(b.cx, b.cy, b.gx, b.gy) > 2.5 || Math.abs(b.cz - b.gz) > 1;
  const fini = b.ip * 3 >= b.pts.length;
  if ((change || (fini && pas - b.calcul > 30)) && budget.chemins > 0 && s.auSol) chercher(nav, s, b, pas);
  let tx = b.gx, ty = b.gy, tz = b.gz, suit = false;
  while (b.ip * 3 < b.pts.length) {
    tx = b.pts[b.ip * 3]; ty = b.pts[b.ip * 3 + 1]; tz = b.pts[b.ip * 3 + 2];
    if (dist2(s.x, s.y, tx, ty) > 0.1 || Math.abs(s.z - tz) > 0.6) { suit = true; break; }
    b.ip++;
  }
  // Sans chemin : tout droit si c'est tout près et libre.
  if (!suit) {
    tx = b.gx; ty = b.gy;
    if (reste > 16 || !nav.droit(s.x, s.y, s.z, b.gx, b.gy, b.gz)) { b.veut = true; surveiller(alea, s, b, pas); return false; }
  }
  const dx = tx - s.x, dy = ty - s.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d > 0.01) { cap.x = dx / d; cap.y = dy / d; }
  b.veut = true;
  surveiller(alea, s, b, pas);
  if (b.ecartT > 0) { b.ecartT -= 1 / 60; cap.x = b.ex; cap.y = b.ey; }
  return true;
}

// Toutes les secondes : a-t-on avancé ? Sinon on s'écarte de côté et on refait le chemin.
function surveiller(alea: Alea, s: Soldat, b: Cerveau, pas: number) {
  if (pas - b.lp < 60) return;
  // Un trou dans les contrôles (combat, arrêt) ne compte pas comme un blocage.
  if (pas - b.lp < 90 && dist2(s.x, s.y, b.lx, b.ly) < 0.36) {
    b.essais++;
    const angle = tirer(alea) * 6.283185307179586;
    b.ex = cos(angle); b.ey = sin(angle); b.ecartT = 0.25 + 0.2 * Math.min(3, b.essais);
    b.cx = 1e9;
  } else b.essais = 0;
  b.lp = pas; b.lx = s.x; b.ly = s.y;
}

const moi: Vec3 = { x: 0, y: 0, z: 0 };
/** Cherche à quelques pas une place d'où `ennemi` (ses yeux) ne me voit pas. */
export function abri(m: Monde, nav: Navigation, fumees: readonly Fumee[], s: Soldat, b: Cerveau, ennemi: Vec3): boolean {
  for (let r = 2.5; r <= 5; r += 2.5) for (let k = 0; k < 8; k++) {
    const angle = k * 0.7853981633974483 + s.id;
    const x = s.x + cos(angle) * r, y = s.y + sin(angle) * r;
    moi.x = x; moi.y = y; moi.z = s.z + 1.3;
    if (voit(m, fumees, ennemi, moi) || !nav.droit(s.x, s.y, s.z, x, y, s.z)) continue;
    b.ax = x; b.ay = y; b.az = s.z;
    return true;
  }
  return false;
}
