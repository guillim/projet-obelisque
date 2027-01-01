// T1316 : ce que coûte à celui qui marche ou court de heurter quelqu'un : de l'allure, un peu d'équilibre, jamais la main ni le sol.
// Le choc compte par la vitesse de rapprochement et par l'axe du contact (de face, tout ; en frôlant, presque rien). Déterministe, sans rendu.
import * as det from './maths';

/** seuil : sous cette vitesse (m/s) on ne bouscule personne, c'est l'autre qui vient ; perte : part d'allure perdue par m/s de choc, perteMax
 *  au plus ; biais : part du choc gardée en frôlant ; plancher : allure (m/s) qu'aucune foule ne fait perdre ; monte : reprise (m/s²) ; tenu : temps (s) sans contact avant elle ;
 *  repos : un corps de plus ne coûte qu'après ce temps (s), sauf s'il est plus rude ; geste, trebuche : choc (m/s) qui se voit, qui fait
 *  trébucher ; devie, devieT : écart de la marche (rad) et sa durée (s). */
export const BOUSCULE = { seuil: 0.6, perte: 0.1, biais: 0.4, perteMax: 0.72, plancher: 1.3, monte: 3.5, tenu: 0.12, repos: 0.3, geste: 1.1, trebuche: 7.6, devie: 0.26, devieT: 0.42 };
/** Durée (s) du corps déséquilibré, puis temps sans nouveau geste compté depuis son début : une foule n'enchaîne pas les faux pas. */
export const TREBUCHE_S = 0.95;
const HEURT_S = 0.55, HEURT_REPOS = 0.9, TREBUCHE_REPOS = 2.2;
/** Un geste léger ne devient faux pas que dans ce délai (s) : le choc se précise en avançant. */
const PRECISE = 0.25;
const LIBRE = 1e3;
/** T1319 : se frayer un passage. devant : m au-delà du contact où l'on compte encore qui est sur mon chemin ; cone, flanc : cosinus de ce
 *  chemin, et du contact le plus en arrière ; ensemble : sous cet écart d'allure (m/s), nous allons ensemble ; tenu, tenuPeu : temps (s) sans
 *  contact avant de baisser les bras, dans la foule et pour un passant seul ; frais : un côté touché compte encore (s) ; brasse, varie :
 *  durée (s) d'une brasse et ce que le tirage y ajoute ; biaisMin, biaisMax : angle (rad) de la main à mon chemin. */
export const FRAYE = { devant: 0.45, cone: 0.72, flanc: -0.25, ensemble: 0.5, tenu: 0.65, tenuPeu: 0.35, frais: 0.35, brasse: 0.7, varie: 0.25, biaisMin: 0.4, biaisMax: 1.5 };
/** fw : intensité du geste (0 : bras normaux) ; ft, fd : âge et durée de la brasse ; fc : sa main (1 gauche, -1 droite) ; fv : cap qu'elle
 *  écarte ; fn : brasses faites ; fs : temps sans personne ; ng, nd, nf : gens touchés à gauche, à droite, et devant, depuis le dernier pas ;
 *  tg, td : temps depuis le dernier de chaque côté ; (gx, gy), (rx, ry) : où il était ; (hx, hy) : ma vitesse à ce moment. */
export interface Fraye { fw: number; ft: number; fd: number; fc: number; fv: number; fn: number; fs: number; ng: number; nd: number; nf: number; tg: number; td: number; gx: number; gy: number; rx: number; ry: number; hx: number; hy: number }
/** plaf : allure permise (m/s) ; rep, va, v0 : temps avant qu'un autre choc compte, rudesse et allure du dernier ; sep : temps depuis le
 *  dernier contact ; genre : 0 rien, 1 épaule, 2 faux pas ; t, d : âge et durée du geste ; w : sa force (0 à 1) ; cote : 1 l'autre est à
 *  gauche, -1 à droite ; vers : cap vers lui ; calme : temps avant un autre geste. */
export interface Bouscule extends Fraye { plaf: number; rep: number; va: number; v0: number; sep: number; genre: 0 | 1 | 2; t: number; d: number; w: number; cote: number; vers: number; calme: number }
export const bousculeNeuf = (): Bouscule => ({ plaf: LIBRE, rep: 0, va: 0, v0: 0, sep: 1, genre: 0, t: 0, d: 0, w: 0, cote: 1, vers: 0, calme: 0,
  fw: 0, ft: 0, fd: 0, fc: 1, fv: 0, fn: 0, fs: 9, ng: 0, nd: 0, nf: 0, tg: 9, td: 9, gx: 0, gy: 0, rx: 0, ry: 0, hx: 0, hy: 0 });
/** Autre chose me conduit, ou je titube : plus rien ne freine. Le temps de calme, lui, court toujours. */
export function razBouscule(b: Bouscule, dt: number): void {
  b.plaf = LIBRE; b.rep = b.va = b.v0 = b.t = b.d = b.w = 0; b.sep = 1; b.genre = 0; b.calme = Math.max(0, b.calme - dt); rendreBras(b);
}
function rendreBras(b: Bouscule): void { b.fw = b.ng = b.nd = b.nf = 0; b.fs = b.tg = b.td = 9; }

/** Quelqu'un près de moi, lu une fois par pas dans les boucles de contact : il compte pour mes bras et, s'il me touche, pour `heurter`. */
export function croiser(b: Bouscule, vx: number, vy: number, dx: number, dy: number, ox: number, oy: number, touche: boolean): 0 | 1 | 2 {
  const F = FRAYE, v = det.hypot(vx, vy), d = det.hypot(dx, dy); if (v < BOUSCULE.seuil || d < 1e-3) return 0;
  const c = (vx * dx + vy * dy) / (v * d);
  if (c >= (touche ? F.flanc : F.cone) && v - (ox * vx + oy * vy) / v >= F.ensemble) {
    b.hx = vx; b.hy = vy;
    if (!touche) b.nf++; else if (vx * dy - vy * dx >= 0) { b.ng++; b.gx = dx; b.gy = dy; } else { b.nd++; b.rx = dx; b.ry = dy; }
  }
  return touche ? heurter(b, vx, vy, dx, dy, ox, oy) : 0;
}
/** Un pas du geste : son intensité suit le nombre de gens, sa main le côté touché ; touché des deux côtés, les mains alternent. */
function pasFraye(b: Bouscule, avance: boolean, dt: number): void {
  const F = FRAYE, n = b.ng + b.nd, f = b.nf;
  if (b.fw === 0 && n === 0) { b.nf = 0; return; }
  b.tg = b.ng > 0 ? 0 : b.tg + dt; b.td = b.nd > 0 ? 0 : b.td + dt; b.ng = b.nd = b.nf = 0;
  // qui est devant sans me toucher entretient le geste, il ne le commence pas
  const neuf = b.fw === 0; b.fs = n + f > 0 ? 0 : b.fs + dt;
  if (!avance || b.fs > (b.fw < 0.6 ? F.tenuPeu : F.tenu)) { rendreBras(b); return; }
  const but = Math.min(1, 0.25 + 0.22 * n + 0.14 * f);
  if (neuf) b.fw = but; else if (n + f > 0) b.fw += (but - b.fw) * Math.min(1, dt / (but > b.fw ? 0.12 : 0.6));
  b.ft += dt; if (!neuf && b.ft < b.fd) return;
  const g = b.tg < F.frais, r = b.td < F.frais;
  // personne au contact : les mains attendent devant le buste, sauf dans la foule s'il y a du monde devant
  if (!g && !r && (f === 0 || b.fw < 0.6)) return;
  // ni deux brasses de la même durée de suite, ni tirage : la suite ne dépend que de leur rang ; parfois la même main y retourne
  const s = det.sin(++b.fn * 12.9898) * 43758.5453, u = s - Math.floor(s);
  b.fc = g && !r ? 1 : r && !g ? -1 : u > 0.8 && !neuf ? b.fc : -b.fc;
  const cap = det.atan2(b.hy, b.hx), qui = b.fc > 0 ? g : r, x = b.fc > 0 ? b.gx : b.rx, y = b.fc > 0 ? b.gy : b.ry;
  const a = qui ? det.atan2(b.hx * y - b.hy * x, b.hx * x + b.hy * y) * b.fc : 0.9;
  b.fv = cap + b.fc * Math.max(F.biaisMin, Math.min(F.biaisMax, a));
  b.ft = 0; b.fd = F.brasse + F.varie * u;
}

/** Contact avec un corps en (dx, dy) de moi ; (vx, vy) ma vitesse, (ox, oy) la sienne. Rend le geste qui commence : 0 aucun, 1 épaule, 2 faux pas. */
export function heurter(b: Bouscule, vx: number, vy: number, dx: number, dy: number, ox: number, oy: number): 0 | 1 | 2 {
  const B = BOUSCULE, v = det.hypot(vx, vy), d = det.hypot(dx, dy); if (v < B.seuil || d < 1e-3) return 0;
  const ax = dx / d, ay = dy / d, moi = vx * ax + vy * ay, rel = moi - ox * ax - oy * ay;
  // c'est lui qui vient, ou nous allons ensemble
  if (moi < 0.3 || rel < 0.3) return 0;
  const va = rel * (B.biais + (1 - B.biais) * moi / v); b.sep = 0;
  if (b.rep > 0 && va <= b.va) return 0;
  if (b.rep <= 0) { b.v0 = v; b.rep = B.repos; }
  b.va = va; b.plaf = Math.min(b.plaf, Math.max(B.plancher, b.v0 * (1 - Math.min(B.perteMax, B.perte * va))));
  const genre = va >= B.trebuche ? 2 : va >= B.geste ? 1 : 0;
  if (genre === 0 || (b.calme > 0 && !(genre === 2 && b.genre === 1 && b.t < PRECISE))) return 0;
  b.cote = vx * ay - vy * ax >= 0 ? 1 : -1; b.vers = det.atan2(ay, ax); b.genre = genre; b.t = 0;
  b.d = genre === 2 ? TREBUCHE_S : HEURT_S; b.calme = genre === 2 ? TREBUCHE_REPOS : HEURT_REPOS; b.w = genre === 2 ? 1 : Math.min(1, 0.3 + 0.7 * va / 6);
  return genre;
}

/** Un pas de temps, avant la marche ; `devie` reçoit la direction voulue (mx, my), un peu écartée du corps heurté. */
export function pasBouscule(b: Bouscule, mx: number, my: number, devie: { x: number; y: number }, dt: number): void {
  const B = BOUSCULE; devie.x = mx; devie.y = my;
  b.rep = Math.max(0, b.rep - dt); b.calme = Math.max(0, b.calme - dt); b.sep = Math.min(1, b.sep + dt);
  if (b.sep > B.tenu && b.plaf < LIBRE) { b.plaf += B.monte * dt; if (b.plaf > 12) b.plaf = LIBRE; }
  pasFraye(b, mx !== 0 || my !== 0, dt);
  if (b.genre === 0) return;
  b.t += dt; if (b.t >= b.d) { b.genre = 0; return; }
  // l'écart s'éteint ; au faux pas il revient de l'autre côté avant de s'éteindre, le temps de reprendre ses appuis
  const fin = b.genre === 2 ? b.d : B.devieT, u = Math.min(1, b.t / fin), a = -b.cote * b.w * B.devie * (1 - u) * (b.genre === 2 ? 1.5 * det.cos(u * 4.7) : 1), c = det.cos(a), s = det.sin(a);
  devie.x = mx * c - my * s; devie.y = mx * s + my * c;
}
