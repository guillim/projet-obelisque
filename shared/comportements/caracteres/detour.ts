// T856c : chemin d'un personnage dans une zone, vers son poste ou là où sa conduite l'envoie. chemin.ts ne connaît que la place ; ici la grille
// est une fenêtre autour du trajet, et une case n'est éprouvée que si la recherche l'atteint. Appelé au départ et quand il est arrêté, jamais à
// chaque pas. Déterministe.
import * as det from '../../maths';
import { WALKER_R } from '../../walker';
import { fixesPres, type Prop, propNearest, staticGap, STATICS } from '../../world';
import { dansAire } from '../../zones';

const C = 0.5, J = WALKER_R - 0.03;      // m : côté d'une case ; dégagement voulu autour de son centre (comme chemin.ts)
const AUTOUR = 12, COTE = 160;           // m : de quoi contourner un pâté d'obstacles ; cases : côté de la plus grande fenêtre (80 m)
const vu = new Uint8Array(COTE * COTE), vient = new Int32Array(COTE * COTE), file = new Int32Array(COTE * COTE), pt = { x: 0, y: 0 };
const VOISINS = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];
let x0 = 0, y0 = 0, props: readonly Prop[] = [];

/** Un corps tient-il là ? Dans l'aire (deux boîtes d'aire peuvent se toucher sous lui), à J de tout ce qui est fixe et du mobilier debout. */
function tient(x: number, y: number): boolean {
  if (!dansAire(x, y, J) && !(dansAire(x - J, y) && dansAire(x + J, y) && dansAire(x, y - J) && dansAire(x, y + J))) return false;
  const pres = fixesPres(x, y);
  for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) if (staticGap(STATICS[pres ? pres[k] : k], x, y) < J) return false;
  for (const q of props) if (!q.down && Math.abs(q.x - x) < 6 && Math.abs(q.y - y) < 6) { propNearest(q, x, y, pt); if (det.hypot(x - pt.x, y - pt.y) - q.r < J) return false; }
  return true;
}
const cx = (i: number): number => x0 + (i % COTE + 0.5) * C, cy = (i: number): number => y0 + (Math.floor(i / COTE) + 0.5) * C;
/** Case libre ? 0 : pas encore éprouvée. */
const libre = (i: number): boolean => (vu[i] ||= tient(cx(i), cy(i)) ? 1 : 2) === 1;
function droit(ax: number, ay: number, bx: number, by: number): boolean {
  const n = Math.ceil(det.hypot(bx - ax, by - ay) / (C / 2));
  for (let k = 1; k < n; k++) if (!tient(ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false;
  return true;
}
/** La case libre la plus proche de (x, y), à un mètre et demi au plus ; -1 : aucune. */
function caseLibre(x: number, y: number, w: number, h: number): number {
  const c = Math.floor((x - x0) / C), l = Math.floor((y - y0) / C); let m = -1, pres = Infinity;
  for (let dl = -3; dl <= 3; dl++) for (let dc = -3; dc <= 3; dc++) {
    if (c + dc < 0 || c + dc >= w || l + dl < 0 || l + dl >= h) continue;
    const i = (l + dl) * COTE + c + dc, d = det.hypot(cx(i) - x, cy(i) - y); if (d < pres && libre(i)) { pres = d; m = i; }
  }
  return m;
}

/** Remplit `out` (x, y, x, y…) des points à rejoindre l'un après l'autre avant (bx, by) ; vide : la ligne droite passe, ou rien ne passe. */
export function detour(ax: number, ay: number, bx: number, by: number, mobilier: readonly Prop[], out: number[]): void {
  out.length = 0; props = mobilier;
  if (droit(ax, ay, bx, by)) return;
  x0 = Math.min(ax, bx) - AUTOUR; y0 = Math.min(ay, by) - AUTOUR;
  const w = Math.ceil((Math.abs(bx - ax) + 2 * AUTOUR) / C), h = Math.ceil((Math.abs(by - ay) + 2 * AUTOUR) / C); if (w > COTE || h > COTE) return;
  vu.fill(0); vient.fill(-1);
  const de = caseLibre(ax, ay, w, h), a = caseLibre(bx, by, w, h); if (de < 0 || a < 0) return;
  vient[de] = de; file[0] = de;
  for (let k = 0, n = 1; k < n && vient[a] < 0; k++) {
    const i = file[k], c = i % COTE, l = (i - c) / COTE;
    for (let v = 0; v < 16; v += 2) {
      const dc = VOISINS[v], dl = VOISINS[v + 1], j = i + dl * COTE + dc;
      if (c + dc < 0 || c + dc >= w || l + dl < 0 || l + dl >= h || vient[j] >= 0 || !libre(j)) continue;
      // en biais : seulement si les deux cases à côté sont libres (on ne coupe pas un coin)
      if (dc && dl && !(libre(i + dc) && libre(i + dl * COTE))) continue;
      vient[j] = i; file[n++] = j;
    }
  }
  if (vient[a] < 0) return;
  // du but au départ, rangé dans la file qui ne sert plus ; ne garde que les coins : chacun est le plus lointain qu'on voit depuis le précédent
  let n = 0; for (let i = a; i !== de; i = vient[i]) file[n++] = i;
  file[n] = de;
  out.push(cx(de), cy(de));
  for (let k = n; k > 0;) { let b = k - 1; while (b > 0 && droit(cx(file[k]), cy(file[k]), cx(file[b - 1]), cy(file[b - 1]))) b--; out.push(cx(file[b]), cy(file[b])); k = b; }
}
