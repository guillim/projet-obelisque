// Ce qui est autour de moi, relevé d'un seul parcours puis interrogé des milliers de fois (T201) : le choix du chemin de la caméra du
// selfie essaie jusqu'à 900 places et regards, et chacun parcourait tout le décor, le mobilier, les voitures et la foule.
import { hypot } from '@shared/maths';
import { ecartV, rayonV } from '@shared/car';
import { SPEC_N } from '@shared/concert';
import { STATICS, staticGap } from '@shared/world';
import { margeAire } from '@shared/zones';
import { allCarStates, concertView, specPos, world } from './monde';
import { gensAutour } from './foule';

let cx = 0, cy = 0, portee = 0, frais = false;
// tableaux réutilisés, jamais raccourcis : boîtes du décor ; ronds (x, y, rayon) du décor, du mobilier debout et des voitures ; gens (x, y)
const boites: (typeof STATICS)[number][] = [], ronds: number[] = [], gens: number[] = [];
let nB = 0, nR = 0, nG = 0;
function rond(x: number, y: number, r: number): void {
  if (hypot(x - cx, y - cy) - r >= portee) return;
  ronds[nR++] = x; ronds[nR++] = y; ronds[nR++] = r;
}
function relever(): void {
  frais = true; nB = nR = 0;
  for (let i = 0; i < STATICS.length; i++) { const s = STATICS[i]; if (s.kind === 'circle') rond(s.x, s.y, s.r); else if (staticGap(s, cx, cy) < portee) boites[nB++] = s; }
  for (let i = 0; i < world.props.length; i++) { const q = world.props[i]; if (!q.down) rond(q.x, q.y, q.r); }
  for (let i = 0; i < allCarStates.length; i++) {
    const c = allCarStates[i], e = ecartV(c), r = rayonV(c), dx = Math.cos(c.h) * e, dy = Math.sin(c.h) * e;
    rond(c.x + dx, c.y + dy, r); rond(c.x, c.y, r); rond(c.x - dx, c.y - dy, r);
  }
  nG = gensAutour(cx, cy, portee, gens);
  for (let i = 0; i < SPEC_N; i++) if (concertView.montre(i) && hypot(specPos[i].x - cx, specPos[i].y - cy) < portee) { gens[nG++] = specPos[i].x; gens[nG++] = specPos[i].y; }
}
/** À chaque image : les questions suivantes portent à `r` m au plus de (x, y). Le relevé ne se fait qu'à la première question. */
export function autourDe(x: number, y: number, r: number): void { cx = x; cy = y; portee = r + 0.5; frais = false; }
/** Un solide (décor, mobilier debout, voiture, bord de la carte) est-il à moins de `m` m (0,5 au plus) de (x, y) ? Même règle que `solidClear`. */
export function solidePres(x: number, y: number, m: number): boolean {
  if (!frais) relever();
  if (margeAire(x, y) < m) return true;
  for (let i = 0; i < nR; i += 3) if (hypot(x - ronds[i], y - ronds[i + 1]) - ronds[i + 2] < m) return true;
  for (let i = 0; i < nB; i++) if (staticGap(boites[i], x, y) < m) return true;
  return false;
}
/** Quelqu'un d'autre que moi est-il à moins de `r` m (0,5 au plus) de (x, y) ? */
export function quelquunPres(x: number, y: number, r: number): boolean {
  if (!frais) relever();
  for (let i = 0; i < nG; i += 2) if (hypot(gens[i] - x, gens[i + 1] - y) < r) return true;
  return false;
}
/** T1120, regard levé : quelque chose de solide, haut ou bas, se trouve-t-il entre le joueur (x, y) et la caméra (kx, ky), là où elle descendrait ? */
export function derriereGene(x: number, y: number, kx: number, ky: number): boolean {
  const L = hypot(kx - x, ky - y), ux = (kx - x) / (L || 1), uy = (ky - y) / (L || 1); autourDe(x, y, L);
  for (let d = Math.min(0.8, L); ; d = Math.min(L, d + 0.35)) { if (solidePres(x + ux * d, y + uy * d, 0.3)) return true; if (d >= L) return false; }
}
