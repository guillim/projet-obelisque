// T145 (B319) : chemin à pied d'un promeneur coincé vers chez lui. Il marche droit vers sa cible et glisse le long de ce qui
// l'arrête : derrière une longue balustrade, dans l'encoignure d'un pavillon ou contre la tranchée, il y restait. Recherche en
// largeur sur une grille de la place, seulement quand il est coincé. Déterministe : la grille du décor ne dépend que des objets
// fixes présents (les lisses mobiles de la rue Royale en sont exclues), le mobilier debout est ajouté à chaque demande.
import { propNearest, STATICS, staticGap, halfX, halfY, WORLD, type Prop, type StaticShape } from '../world';
import { WALKER_R } from '../walker';
import { inTruck, TRUCK } from '../camion';
import * as det from '../maths';

const C = 0.5, J = WALKER_R - 0.03;   // m : côté d'une case ; dégagement voulu autour de son centre
const W = Math.floor(2 * WORLD.halfW / C), H = Math.floor(2 * WORLD.halfH / C);
const cx = (i: number) => -WORLD.halfW + (i % W + 0.5) * C, cy = (i: number) => -WORLD.halfH + (Math.floor(i / W) + 0.5) * C;
const col = (x: number) => Math.max(0, Math.min(W - 1, Math.floor((x + WORLD.halfW) / C)));
const lig = (y: number) => Math.max(0, Math.min(H - 1, Math.floor((y + WORLD.halfH) / C)));

/** Ajoute n aux cases dont le centre est à moins de J d'un objet, dans le rectangle (x, y, demi-côtés). */
function marque(g: Uint8Array, x: number, y: number, hw: number, hh: number, ecart: (px: number, py: number) => number, n = 1): void {
  for (let l = lig(y - hh - J); l <= lig(y + hh + J); l++) for (let c = col(x - hw - J); c <= col(x + hw + J); c++) {
    const i = l * W + c; if (ecart(cx(i), cy(i)) < J) g[i] += n;
  }
}
const pose = (g: Uint8Array, s: StaticShape, n: number) =>
  marque(g, s.x, s.y, s.kind === 'circle' ? s.r : halfX(s), s.kind === 'circle' ? s.r : halfY(s), (x, y) => staticGap(s, x, y), n);
// par case, le nombre d'objets fixes qui la prennent ; vus : les objets comptés
let decor: Uint8Array | null = null, vus: StaticShape[] = [];
/** STATICS change en jeu (pièces du festival et cube, de nuit seulement) : seuls les objets ajoutés ou retirés sont recomptés. */
function suitDecor(d: Uint8Array): void {
  if (vus.length === STATICS.length && vus.every((s, k) => s === STATICS[k])) return;
  const avant = new Set(vus);
  for (const s of STATICS) if (!avant.delete(s) && s.tag !== 'ouv-lisse') pose(d, s, 1);
  for (const s of avant) if (s.tag !== 'ouv-lisse') pose(d, s, -1);
  vus = STATICS.slice();
}
const grille = new Uint8Array(W * H), vient = new Int32Array(W * H), file = new Int32Array(W * H), p = { x: 0, y: 0 };
function prepare(props: readonly Prop[]): void {
  if (!decor) {
    decor = new Uint8Array(W * H);
    // le bord de la place
    for (let i = 0; i < W * H; i++) if (Math.abs(cx(i)) > WORLD.halfW - J || Math.abs(cy(i)) > WORLD.halfH - J) decor[i] = 1;
  }
  suitDecor(decor);
  grille.set(decor);
  for (const q of props) if (!q.down) marque(grille, q.x, q.y, q.r + q.l, q.r + q.l, (x, y) => { propNearest(q, x, y, p); return det.hypot(x - p.x, y - p.y) - q.r; });
}
const droit = (x0: number, y0: number, x1: number, y1: number): boolean => {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / (C / 2));
  for (let k = 1; k <= n; k++) if (grille[lig(y0 + (y1 - y0) * k / n) * W + col(x0 + (x1 - x0) * k / n)]) return false;
  return true;
};

// La porte arrière du camion à crêpes ne laisse que 16 cm au corps : la grille ne la voit pas. Devant, puis dehors.
const PORTE_X = (TRUCK.door0 + TRUCK.door1) / 2, DEDANS: [number, number] = [PORTE_X, TRUCK.y1 - 0.9], DEHORS: [number, number] = [PORTE_X, TRUCK.y1 + 0.7];

/** Points à rejoindre, l'un après l'autre en ligne droite, de (x, y) jusque dans le rectangle [xmin, xmax, ymin, ymax] ; vide : pas de chemin. */
export function chemin(x: number, y: number, z: readonly number[], props: readonly Prop[]): [number, number][] {
  // dans le camion (un promeneur y est entré par la porte) : il en ressort par là, puis cherche depuis dehors
  if (inTruck(x, y)) { const suite = chemin(DEHORS[0], DEHORS[1], z, props); return suite.length ? [DEDANS, DEHORS, ...suite] : []; }
  prepare(props);
  // départ : la case libre la plus proche (il peut être collé à un objet)
  let depart = -1, pres = Infinity;
  for (let l = lig(y - 1); l <= lig(y + 1); l++) for (let c = col(x - 1); c <= col(x + 1); c++) {
    const i = l * W + c, d = (cx(i) - x) ** 2 + (cy(i) - y) ** 2; if (!grille[i] && d < pres) { pres = d; depart = i; }
  }
  if (depart < 0) return [];
  vient.fill(-1); vient[depart] = depart; file[0] = depart;
  let fin = -1;
  for (let a = 0, b = 1; a < b && fin < 0; a++) {
    const i = file[a], c = i % W, l = (i - c) / W;
    if (cx(i) >= z[0] && cx(i) <= z[1] && cy(i) >= z[2] && cy(i) <= z[3]) { fin = i; break; }
    for (let dl = -1; dl <= 1; dl++) for (let dc = -1; dc <= 1; dc++) {
      const j = i + dl * W + dc;
      // en biais : seulement si les deux cases à côté sont libres (on ne coupe pas un coin)
      if ((!dl && !dc) || c + dc < 0 || c + dc >= W || l + dl < 0 || l + dl >= H || vient[j] >= 0 || grille[j] || grille[i + dc] || grille[i + dl * W]) continue;
      vient[j] = i; file[b++] = j;
    }
  }
  if (fin < 0) return [];
  const cases: number[] = [];
  for (let i = fin; i !== depart; i = vient[i]) cases.push(i);
  cases.push(depart); cases.reverse();
  // ne garde que les coins : chaque point est le plus lointain qu'on voit tout droit depuis le précédent
  const points: [number, number][] = [[cx(depart), cy(depart)]];
  for (let a = 0; a < cases.length - 1;) {
    let b = a + 1;
    while (b + 1 < cases.length && droit(cx(cases[a]), cy(cases[a]), cx(cases[b + 1]), cy(cases[b + 1]))) b++;
    points.push([cx(cases[b]), cy(cases[b])]); a = b;
  }
  return points;
}
