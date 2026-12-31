// Caméra à pied contre une façade, dans une zone (T281, docs/domaines/zones.md) : le joueur s'arrête à une quarantaine de centimètres
// du mur, le plan proche (0,5 m) en déborde de 0,6 m de côté et coupait la façade. La caméra et son point visé glissent ensemble, de
// côté : même angle, même distance (elle n'avance qu'à un décrochement de façade). Sans rendu ; jamais sur la place (aucune zone n'y est « ici »).
import { hypot } from '@shared/maths';
import { dansZone, versAire } from '@shared/zones';
import type { BoxShape } from '@shared/world';
import { foot } from '../tuning';

export interface Boite { x: number; y: number; hw: number; hh: number; ca?: number; sa?: number }
/** Une zone vue par la caméra : son aire, sa porte et les murs que l'aire dépasse (shared/zones.ts). */
export interface Lieu { aire: readonly Boite[]; cat: { x: number; y: number; nx: number; ny: number; murs?: readonly Boite[] } }
/** Écart (m) voulu entre la caméra et le bord de l'aire ; recherche jusqu'à GLISSE_MAX m par pas de PAS. PRES_MIN (T421, T1120) : en avançant,
 *  la caméra à pied reste à cette distance du joueur ; un mur ne
 *  l'amène pas plus près. À l'arrêt elle est déjà en deçà (T1280, `CAM_PRES`) : là elle glisse seulement de côté. */
export const ECART_MUR = 0.85, GLISSE_MAX = 1.5, PRES_MIN = 1.6;
const PAS = 0.05;

export function dansBoite(b: Boite, x: number, y: number): boolean {
  const dx = x - b.x, dy = y - b.y, ca = b.ca ?? 1, sa = b.sa ?? 0;
  return Math.abs(dx * ca + dy * sa) <= b.hw && Math.abs(dy * ca - dx * sa) <= b.hh;
}
/** Déplacement (m, repère de la simulation) de la caméra (x, y) regardant vers (cx, cy) : d'abord de côté, pour qu'elle soit dans l'aire et ses deux côtés
 *  à ECART_MUR du bord (T160 : à une encoche entre deux boîtes, ses côtés y étaient et pas elle) ; si aucun glissement n'y suffit (un décrochement de façade derrière le joueur), elle avance aussi,
 *  jusqu'à PRES_MIN m du joueur, dont elle est à `recul` m (T1260 ; déjà plus près : elle n'avance pas). Nul au large, et nul si même ainsi elle reste dans le bâtiment (dos au mur : rien à corriger). */
export function glisseMur(z: Lieu, x: number, y: number, cx: number, cy: number, out: [number, number], recul = foot.camDist): [number, number] {
  const c = z.cat, libre = (a: number, t: number) => { const px = x + cx * a - cy * t, py = y + cy * a + cx * t;
    // en deçà de la porte, c'est la place : rien à corriger
    return (px - c.x) * c.nx + (py - c.y) * c.ny <= 0 || z.aire.some(b => dansBoite(b, px, py)) && !(c.murs?.some(b => dansBoite(b, px, py))); };
  out[0] = out[1] = 0;
  const avance = Math.max(0, recul - PRES_MIN) + 1e-9;
  for (let a = 0; a <= avance; a += 4 * PAS) for (let k = 0; k * PAS <= GLISSE_MAX; k++) for (const s of k ? [1, -1] : [1]) {
    const t = k * PAS * s;
    if (libre(a, t) && libre(a, t - ECART_MUR) && libre(a, t + ECART_MUR)) { out[0] = cx * a - cy * t; out[1] = cy * a + cx * t; return out; }
  }
  return out;
}

// ---- Murs pleins au milieu d'un lieu : terrasses du jardin (Paul, 25 déc.), palais des Champs-Élysées (T572). La caméra n'y entre jamais : elle se
// tient au point le plus proche de sa place ordinaire d'où l'on voit le joueur (T573 : raccourcir le bras le sortait de l'image). Contre un mur, elle
// glisse donc le long de lui, puis, quand le recul manque, monte et regarde vers le bas. Tout varie sans saut avec la place et le regard.
export interface Mur extends Boite { tag: string; z: number; kind?: string }
/** Solides hauts contre lesquels la caméra se tient (`zone-pile` : piles et colonnes d'un passage voûté, T823). */
export const TAGS_MUR = new Set(['zone-terrasse', 'zone-kiosque', 'zone-pile', 'foire-mur']);
/** T572 : les grands bâtiments posés au milieu d'un lieu ouvert aux voitures (palais des Champs-Élysées) : leurs murs sont pleins eux aussi, et eux seuls. */
export const TAGS_PALAIS = new Set(['zone-palais']);
/** `marge` : jeu (m) entre un mur et la ligne de vue ; `relief` : ce que les moulures dessinées dépassent du mur ; `loin` : distance (m) à la poitrine (`buste`) gardée en montant ; `plan` : demi-largeur, demi-hauteur et
 *  recul du plan proche (0,5 m, champ de 62°, écran le plus large) ; `vite` : m/s par lesquels la caméra rattrape un saut, au moins, au plus, et part par seconde ; `coin` : m/s quand un coin vient de le cacher. */
export const TENUE = { marge: 0.25, relief: 0.3, loin: 2.7, buste: 1.1, plan: [0.72, 0.31, 0.5], vite: [3, 10, 8], coin: 24 } as const;
/** Le point (x, y) est-il dans un de ces murs ? */
export function dansUnMur(murs: readonly Mur[], x: number, y: number): boolean {
  for (let i = 0; i < murs.length; i++) if (TAGS_MUR.has(murs[i].tag) && dansBoite(murs[i], x, y)) return true;
  return false;
}
const pres: Boite[] = [];
let nPres = 0;
const dansPres = (x: number, y: number): boolean => { for (let i = 0; i < nPres; i++) if (dansBoite(pres[i], x, y)) return true; return false; };
/** Longueur libre depuis (x, y) dans la direction unitaire (dx, dy), au plus `d` : jusqu'au premier mur, ou à la sortie de l'aire. */
function libre(aires: readonly Boite[] | null, x: number, y: number, dx: number, dy: number, d: number): number {
  let l = d;
  // un mur est grossi de la marge, ou du jeu qu'a le joueur s'il le touche ; entrée et sortie du rayon dans une boîte
  const coupe = (b: Boite, m: number, sort: boolean): number => {
    const ca = b.ca ?? 1, sa = b.sa ?? 0, u = (x - b.x) * ca + (y - b.y) * sa, v = (y - b.y) * ca - (x - b.x) * sa, du = dx * ca + dy * sa || 1e-9, dv = dy * ca - dx * sa || 1e-9;
    if (!sort) m = Math.min(m, Math.max(Math.abs(u) - b.hw, Math.abs(v) - b.hh) - 0.02);
    const hu = b.hw + m, hv = b.hh + m, e = Math.max(((du > 0 ? -hu : hu) - u) / du, ((dv > 0 ? -hv : hv) - v) / dv, 0), s = Math.min(((du > 0 ? hu : -hu) - u) / du, ((dv > 0 ? hv : -hv) - v) / dv);
    return sort ? (e <= bout + 0.01 && s > bout ? s : bout) : e < s ? e : Infinity;
  };
  let bout = 0;
  for (let i = 0; i < nPres; i++) l = Math.min(l, coupe(pres[i], TENUE.marge, false));
  if (aires) { for (let i = 0; i < aires.length && bout < l; i++) { const s = coupe(aires[i], 0, true); if (s > bout) { bout = s; i = -1; } } l = Math.min(l, Math.max(0, bout - 0.05)); }
  return l;
}
/** Place de la caméra, en écart au joueur (x, y), la plus proche de (ox, oy) parmi celles d'où l'on voit le joueur. Rend vrai si ce n'est pas (ox, oy). */
function placeVue(aires: readonly Boite[] | null, x: number, y: number, ox: number, oy: number, out: [number, number]): boolean {
  out[0] = ox; out[1] = oy; const d = hypot(ox, oy); if (d < 1e-6) return false;
  const ux = ox / d, uy = oy / d; if (libre(aires, x, y, ux, uy, d) >= d) return false;
  // le long du rayon tourné de `t` : le point le plus proche du but, et sa distance
  let r = 0; const essai = (t: number): number => { const c = Math.cos(t), s = Math.sin(t), p = d * c; r = Math.min(p, libre(aires, x, y, ux * c - uy * s, uy * c + ux * s, p)); return r * r - 2 * r * p; };
  const N = 30, pas = Math.PI / 2 / N; let k = 0, mieux = Infinity;
  for (let i = -N; i <= N; i++) { const e = essai(i * pas); if (e < mieux) { mieux = e; k = i; } }
  let a = (k - 1) * pas, b = (k + 1) * pas; for (let i = 0; i < 16; i++) { const g = a + (b - a) * 0.382, h = b - (b - a) * 0.382; if (essai(g) < essai(h)) b = h; else a = g; }
  let t = (a + b) / 2; if (essai(t) > mieux) { t = k * pas; essai(t); }
  const c = Math.cos(t), s = Math.sin(t); out[0] = (ux * c - uy * s) * r; out[1] = (uy * c + ux * s) * r; return true;
}
/** `ou` : (ax, ay), ramené là d'où l'on voit le joueur. Il vient de tourner un coin de tout près : le mur passe d'un coup entre eux, la caméra le contourne en
 *  quelques images, sans y entrer. Rend vrai s'il lui reste du chemin. */
function revoir(aires: readonly Boite[] | null, x: number, y: number, ax: number, ay: number, v: number): boolean {
  placeVue(aires, x, y, ax, ay, ou); const ex = ou[0] - ax, ey = ou[1] - ay, e = hypot(ex, ey); if (e <= v) return false;
  const r = hypot(ax, ay), va = (bx: number, by: number): boolean => { if (dansPres(x + bx, y + by) || aires && !dansZone(x + bx, y + by, 0, aires as BoxShape[])) return false; ou[0] = bx; ou[1] = by; return true; };
  if (va(ax + ex * v / e, ay + ey * v / e)) return true;
  // sinon vers le joueur, du plus petit pas qui la laisse hors du mur
  for (let p = v; p < Math.min(e, r); p += v / 2) if (va(ax * (1 - p / r), ay * (1 - p / r))) return true;
  return false;
}
/** Avance `ou` de `v` m vers `but` sans perdre le joueur de vue : tout droit si rien n'est en travers, sinon en se rapprochant de lui puis en tournant autour. */
function rejoindre(aires: readonly Boite[] | null, x: number, y: number, v: number): void {
  const ax = ou[0], ay = ou[1], ex = but[0] - ax, ey = but[1] - ay, e = hypot(ex, ey), r = hypot(ax, ay); if (e <= v) { ou[0] = but[0]; ou[1] = but[1]; return; }
  let droit = true; for (let i = 1; i < 12 && droit; i++) { const px = ax + ex * i / 12, py = ay + ey * i / 12, d = hypot(px, py) || 1e-6; droit = libre(aires, x, y, px / d, py / d, d) >= d - 0.02; }
  if (droit || r < 1e-3) { ou[0] += ex * v / e; ou[1] += ey * v / e; return; }
  // le plus court recul libre entre les deux directions
  const a = Math.atan2(ay, ax), tour = Math.atan2(ax * but[1] - ay * but[0], ax * but[0] + ay * but[1]); let l = r;
  for (let i = 1; i < 24; i++) { const t = a + tour * i / 24; l = Math.min(l, libre(aires, x, y, Math.cos(t), Math.sin(t), r)); }
  if (r > l + 0.01) { const k = Math.max(l, r - v) / r; ou[0] *= k; ou[1] *= k; return; }
  const t = a + Math.sign(tour) * Math.min(Math.abs(tour), v / Math.max(r, 0.3)); ou[0] = Math.cos(t) * r; ou[1] = Math.sin(t) * r;
}
/** Ce que la caméra garde d'une image à l'autre : son écart au joueur, celui qu'elle voulait, celui qu'elle prend aux moulures, la place du joueur ; `pris` : un mur la tient. */
export interface Suivi { sx: number; sy: number; ox: number; oy: number; ex: number; ey: number; x: number; y: number; pris: boolean }
export const suivi = (): Suivi => ({ sx: 0, sy: 0, ox: 0, oy: 0, ex: 0, ey: 0, x: 1e9, y: 1e9, pris: false });
interface P3 { x: number; y: number; z: number }
const Q = { x: 0, y: 0 }, but: [number, number] = [0, 0], ou: [number, number] = [0, 0], N2: [number, number] = [0, 0];
/** Écarte le point (N2) des murs assez pour que le plan proche n'en morde aucun, la caméra regardant vers (fx, fy) penchée vers le sol (sinus, cosinus). */
function ecarterPlan(fx: number, fy: number, sin: number, cos: number): void {
  const [larg, haut, recul] = TENUE.plan, x0 = N2[0], y0 = N2[1];
  for (let tour = 0; tour < 2; tour++) for (let i = 0; i < nPres; i++) {
    const b = pres[i], ca = b.ca ?? 1, sa = b.sa ?? 0, dx = N2[0] - b.x, dy = N2[1] - b.y, u = dx * ca + dy * sa, v = dy * ca - dx * sa, qu = u - Math.max(-b.hw, Math.min(b.hw, u)), qv = v - Math.max(-b.hh, Math.min(b.hh, v)), e = hypot(qu, qv);
    if (e < 1e-6 || e > 1.2) continue;
    const nx = (qu * ca - qv * sa) / e, ny = (qu * sa + qv * ca) / e, f = fx * nx + fy * ny, faut = TENUE.relief + Math.max(0, larg * Math.abs(fx * ny - fy * nx) + haut * sin * Math.abs(f) - recul * cos * f);
    if (e < faut) { N2[0] += nx * (faut - e); N2[1] += ny * (faut - e); }
  }
  // dans un recoin les murs la renverraient de l'un à l'autre : jamais plus de 0,9 m en tout
  const l = hypot(N2[0] - x0, N2[1] - y0); if (l > 0.9) { N2[0] = x0 + (N2[0] - x0) * 0.9 / l; N2[1] = y0 + (N2[1] - y0) * 0.9 / l; }
}
/** Pose la caméra `cam` et son point visé `vise` (repère du rendu : x, haut, −y), déjà à leur place ordinaire derrière le joueur (x, y) qui regarde vers
 *  (cx, cy). `hv` : hauteur de `vise` au-dessus de ses pieds ; `tags` : les murs qui comptent ; `aires` : les boîtes de l'aire ; `clos` : en sortir, c'est entrer dans un mur aussi. Rend vrai si un mur la tient ; sinon rien n'a bougé. */
export function tenirCamera(m: Suivi, murs: readonly Mur[], tags: ReadonlySet<string>, aires: readonly Boite[], clos: boolean, cam: P3, vise: P3, x: number, y: number, cx: number, cy: number, dt: number, hv = 1.5): boolean {
  const ox = cam.x - x, oy = -cam.z - y, R = hypot(ox, oy); nPres = 0;
  for (let i = 0; i < murs.length; i++) { const b = murs[i], r = b.hw + b.hh + R + 1; if (tags.has(b.tag) && b.z > cam.y - 0.6 && Math.abs(b.x - x) < r && Math.abs(b.y - y) < r) pres[nPres++] = b; }
  // aire non close : contournant un palais, elle ne sort pas de l'aire si sa place ordinaire y est
  let bord = clos ? aires : null, tenue = placeVue(bord, x, y, ox, oy, but);
  if (tenue && !clos && dansZone(x + ox, y + oy, 0, aires as BoxShape[])) { bord = aires; placeVue(bord, x, y, ox, oy, but); }
  if (hypot(x - m.x, y - m.y) > 3) { m.ex = m.ey = 0; m.sx = but[0]; m.sy = but[1]; }
  else if (tenue || m.pris) {
    // un coin qui passe, un autre côté devenu plus proche : le but saute, la caméra le rejoint ; ce que la marche et le regard déplacent est suivi tel quel
    const [lent, vif, part] = TENUE.vite, e = hypot(but[0] - m.sx, but[1] - m.sy), v = dt * Math.min(vif, Math.max(lent, e * part)) + hypot(ox - m.ox, oy - m.oy) * Math.min(1, 0.3 + hypot(m.sx, m.sy) / R) + 1.5 * hypot(x - m.x, y - m.y);
    if (e > v) { tenue = true; if (!revoir(bord, x, y, m.sx, m.sy, Math.max(v, dt * TENUE.coin))) rejoindre(bord, x, y, v); m.sx = ou[0]; m.sy = ou[1]; } else { m.sx = but[0]; m.sy = but[1]; }
  } else { m.sx = ox; m.sy = oy; }
  m.ox = ox; m.oy = oy; m.x = x; m.y = y; if (!tenue) { m.ex *= 1 - Math.min(1, dt * 15); m.ey *= 1 - Math.min(1, dt * 15); tenue = hypot(m.ex, m.ey) > 0.01; } m.pris = tenue; if (!tenue) return false;
  const pied = vise.y - hv, r = hypot(m.sx, m.sy), k = Math.max(0, Math.min(1, (TENUE.loin - r) / 1.5)), av = 0.8 * k;
  cam.y = Math.max(cam.y, pied + TENUE.buste + Math.sqrt(Math.max(0, TENUE.loin * TENUE.loin - r * r)));
  // de près, elle vise devant lui, sans le glissement contre une façade
  vise.x += (x + cx * 2 - vise.x) * k - cx * av; vise.z += (-y - cy * 2 - vise.z) * k + cy * av; vise.y -= 0.6 * k;
  let fx = vise.x - x - m.sx, fy = -vise.z - y - m.sy; const h = hypot(fx, fy) || 1, p = hypot(h, cam.y - vise.y); fx /= h; fy /= h;
  N2[0] = x + m.sx; N2[1] = y + m.sy; const dans = dansZone(N2[0], N2[1], 0, aires as BoxShape[]); ecarterPlan(fx, fy, (cam.y - vise.y) / p, h / p);
  // s'écarter d'un mur ne la fait ni sortir de l'aire, ni entrer dans un autre ou passer derrière
  Q.x = N2[0]; Q.y = N2[1]; if (dans) versAire(Q.x, Q.y, 0.02, Q, aires as BoxShape[]);
  const cache = () => { const dx = Q.x - x, dy = Q.y - y, d = hypot(dx, dy) || 1e-6; return dansPres(Q.x, Q.y) || libre(null, x, y, dx / d, dy / d, d) < d - 0.1; };
  const revenir = () => { for (let i = 6; i > 0 && cache(); i--) { Q.x += (x + m.sx - Q.x) / i; Q.y += (y + m.sy - Q.y) / i; } };
  revenir(); const l = Math.min(1, dt * 15); m.ex += (Q.x - x - m.sx - m.ex) * l; m.ey += (Q.y - y - m.sy - m.ey) * l;
  Q.x = x + m.sx + m.ex; Q.y = y + m.sy + m.ey; revenir();
  cam.x = Q.x; cam.z = -Q.y; return true;
}
