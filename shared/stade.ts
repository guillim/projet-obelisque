// Stade de biathlon des Tuileries enneigées (Paul, 25 déc.) : dans le monde de Noël, le portail du jardin s'ouvre sur des buttes de neige, trois
// tracés et un stand de huit tapis. Ici, le relief, les tracés, les épreuves et les coureurs ; aucun rendu, aucun hasard (les tirages arrivent
// en argument). La simulation reste plane : la hauteur ne sert qu'à la pente, aux bosses et au dessin.
import * as det from './maths';
import { cap } from './glisse';
import { STAND } from './noel';

type P2 = [number, number];
export interface Pt { x: number; y: number; h: number }

/** Pas de tir : mon tapis (x), la ligne des tireurs (y0), huit tapis ; mêmes distances que le stand de la place (la visée est la même). */
export const TIR = { x: 191.4, y0: -16, y1: -16 + STAND.y1 - STAND.y0, n: 8, moi: 4 };
export const tapis = (i: number) => TIR.x + (i - TIR.moi) * STAND.pas;
/** Aire de jeu du stade : boîtes [x, y, demi-largeur, demi-hauteur] (le jardin est clos par ses terrasses et ses bosquets). */
export const AIRE_STADE: [number, number, number, number][] = [[115, 0, 12, 11], [193, -3, 68, 127], [289, 0, 38, 13]];

// --- Relief : des buttes rondes, et des trains de bosses en travers de la piste ---
/** Buttes : centre, rayon, hauteur (m). */
export const BUTTES: [number, number, number, number][] = [
  [198, 82, 44, 6.4], [204, -92, 40, 6.8], [141, 42, 17, 1.9], [231, 42, 17, 2.1], [143, -66, 17, 1.8], [241, -46, 15, 1.6], [152, 108, 16, 1.6]];
/** Bosses : centre, cap de la piste, nombre, pas et hauteur. */
export const BOSSES: { x: number; y: number; h: number; n: number; pas: number; z: number }[] = [
  { x: 139.5, y: 12, h: -Math.PI / 2, n: 3, pas: 8, z: 0.5 }, { x: 137.5, y: -46, h: Math.PI / 2, n: 2, pas: 8, z: 0.45 }, { x: 282, y: -7.4, h: 0, n: 4, pas: 8, z: 0.55 }, { x: 278, y: 7.4, h: Math.PI, n: 3, pas: 8, z: 0.5 }];
/** Hauteur de la neige au-dessus du sol du jardin (m) : les pelouses lointaines montent à 0,1. */
export const SOL = 0.16;
export function hauteur(x: number, y: number): number {
  let z = SOL;
  for (let i = 0; i < BUTTES.length; i++) { const b = BUTTES[i], dx = x - b[0], dy = y - b[1], q = 1 - (dx * dx + dy * dy) / (b[2] * b[2]); if (q > 0) z += b[3] * q * q; }
  for (let i = 0; i < BOSSES.length; i++) {
    const b = BOSSES[i], dx = x - b.x, dy = y - b.y, L = b.n * b.pas / 2; if (dx * dx + dy * dy > (L + 6) * (L + 6)) continue;
    const c = det.cos(b.h), s = det.sin(b.h), u = dx * c + dy * s + L, v = dy * c - dx * s, w = 1 - v * v / 30; if (u <= 0 || u >= 2 * L || w <= 0) continue;
    z += b.z * 0.5 * (1 - det.cos(u / b.pas * 6.283185307)) * w * w;
  }
  return z;
}
/** Arbre du jardin planté sur une piste, ou dont la couronne tient la caméra là où une butte y porte la piste : il s'en va le temps du monde de Noël. */
export function arbreGene(x: number, y: number): boolean { if (x < 120) return false; for (let i = 0; i < TRACES.length; i++) for (let k = 0; k < TRACES[i].pts.length; k += 2) { const p = TRACES[i].pts[k], d = det.hypot(p.x - x, p.y - y); if (d < 3.2 || (d < 7 && hauteur(p.x, p.y) > 1.5)) return true; } return false; }
/** Pente (dérivée de la hauteur) dans la direction h. */
export const pente = (x: number, y: number, h: number): number => { const c = det.cos(h) * 0.5, s = det.sin(h) * 0.5; return hauteur(x + c, y + s) - hauteur(x - c, y - s); };

// --- Tracés : courbes fermées, un point par mètre ; l'abscisse 0 est la ligne d'arrivée, dans la ligne droite du stand ---
export interface Trace { nom: string; pts: Pt[]; L: number }
function tracer(nom: string, P: P2[]): Trace {
  const fin: P2[] = [], n = P.length, cum: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 16; k++) {
    const t = k / 16, w = [((2 - t) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((4 - 3 * t) * t + 1) * t / 2, (t - 1) * t * t / 2]; let x = 0, y = 0;
    for (let j = 0; j < 4; j++) { const p = P[(i + j - 1 + n) % n]; x += p[0] * w[j]; y += p[1] * w[j]; } fin.push([x, y]);
  }
  let L = 0; for (let i = 0; i < fin.length; i++) { cum.push(L); const a = fin[i], b = fin[(i + 1) % fin.length]; L += det.hypot(b[0] - a[0], b[1] - a[1]); }
  const N = Math.round(L), pts: Pt[] = []; let j = 0;
  for (let i = 0; i < N; i++) { const s = i * L / N; while (j < fin.length - 1 && cum[j + 1] <= s) j++; const a = fin[j], b = fin[(j + 1) % fin.length], d = (j + 1 < fin.length ? cum[j + 1] : L) - cum[j], k = d > 0 ? (s - cum[j]) / d : 0; pts.push({ x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: 0 }); }
  for (let i = 0; i < N; i++) { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]; pts[i].h = det.atan2(b.y - a.y, b.x - a.x); }
  return { nom, pts, L };
}
const DROITE: P2[] = [[160, -25], [176, -25], [192, -25], [208, -25]];
/** Le Bassin : la butte du nord, descente en virage, bosses ; La Grande Allée : jusqu'entre les bosquets, puis la butte ; Le Mur : la raide du sud. */
export const TRACES: Trace[] = [
  tracer('LE BASSIN', [...DROITE, [221, -18], [226, 0], [225, 24], [231, 44], [226, 66], [209, 82], [190, 92], [172, 104], [153, 104], [143, 88], [150, 70], [150, 54], [141, 40], [139.5, 20], [139.5, 0], [144, -18]]),
  tracer('LA GRANDE ALLÉE', [...DROITE, [224, -23], [242, -14], [264, -7.5], [283, -7.3], [292, -7.3], [298.5, -7.3], [304, -7.3], [309.2, -5.2], [311.3, 0], [309.2, 5.2], [304, 7.3], [298.5, 7.3], [292, 7.3], [283, 7.3], [264, 7.5], [246, 16], [234, 34], [228, 54], [210, 74], [190, 78], [170, 68], [156, 52], [141, 42], [139.5, 20], [139.5, 0], [144, -18]]),
  tracer('LE MUR', [...DROITE, [224, -29], [238, -44], [240, -62], [228, -80], [208, -92], [188, -104], [170, -108], [152, -98], [144, -80], [138, -62], [137.5, -46], [142, -31]])];
/** Demi-largeur damée : au-delà, la poudreuse freine. */
export const DEMI = 3.4;
export const sur = (t: Trace, s: number, dans: Pt = { x: 0, y: 0, h: 0 }): Pt => {
  const N = t.pts.length, u = (((s / t.L) % 1) + 1) % 1 * N, i = Math.floor(u) % N, k = u - Math.floor(u), a = t.pts[i], b = t.pts[(i + 1) % N];
  dans.x = a.x + (b.x - a.x) * k; dans.y = a.y + (b.y - a.y) * k; dans.h = a.h + cap(b.h - a.h) * k; return dans;
};
/** Abscisse la plus proche de (x, y) entre s − av et s + ap ; écart latéral dans `ecart.d` (positif : à gauche). */
export const ecart = { d: 0 };
export function projeter(t: Trace, x: number, y: number, s: number, av = 6, ap = 14): number {
  const N = t.pts.length, pas = t.L / N, i0 = Math.floor((s - av) / pas), i1 = Math.ceil((s + ap) / pas); let m = 1e9, r = s;
  for (let i = i0; i <= i1; i++) { const p = t.pts[((i % N) + N) % N], q = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (q < m) { m = q; r = i * pas + (x - p.x) * det.cos(p.h) + (y - p.y) * det.sin(p.h); ecart.d = (y - p.y) * det.cos(p.h) - (x - p.x) * det.sin(p.h); } }
  return Math.max(s - av, Math.min(s + ap, r));
}

// --- Épreuves ---
export type Posture = 1 | 2;
export interface Epreuve { id: 'sprint' | 'individuelle' | 'groupe'; nom: string; trace: number; tours: number; tirs: Posture[]; /** secondes par plaque manquée ; 0 : un tour d'anneau */ faute: number; coureurs: number; regle: string }
export const EPREUVES: Epreuve[] = [
  { id: 'sprint', nom: 'SPRINT', trace: 0, tours: 3, tirs: [1, 2], faute: 0, coureurs: 1, regle: '3 tours, 2 tirs. Un tour d’anneau par plaque manquée.' },
  { id: 'individuelle', nom: 'INDIVIDUELLE', trace: 1, tours: 5, tirs: [1, 2, 1, 2], faute: 20, coureurs: 1, regle: '5 tours, 4 tirs. +20 s par plaque manquée.' },
  { id: 'groupe', nom: 'MASS START', trace: 2, tours: 5, tirs: [1, 1, 2, 2], faute: 0, coureurs: 8, regle: '8 au départ, 5 tours, 4 tirs. Un tour d’anneau par plaque manquée.' }];
/** Anneau de pénalité : un ovale derrière les tireurs. */
export const ANNEAU = (() => { const P: P2[] = []; for (let k = 0; k < 10; k++) { const a = Math.PI / 2 - k * Math.PI / 5; P.push([191 + 11 * det.cos(a), -39.5 + 6 * det.sin(a)]); } return tracer('ANNEAU', P); })();
/** Où l'on quitte la piste pour tirer (m après la ligne), et où l'on y revient. */
export const S_TIR = 20, S_SORTIE = 38;

export type Phase = 'non' | 'decompte' | 'ski' | 'tir' | 'anneau' | 'fini';
/** Un coureur en course : s, abscisse dans le tour en cours ; `tour`, tours finis ; `reste`, tours d'anneau à faire ; `a`, abscisse sur l'anneau. */
export interface Coureur { ph: Phase; t: number; s: number; tour: number; tirs: number; reste: number; a: number; fautes: number; plus: number; total: number; passages: number[]; hors: boolean }
export const coureur = (): Coureur => ({ ph: 'non', t: 0, s: 0, tour: 0, tirs: 0, reste: 0, a: 0, fautes: 0, plus: 0, total: 0, passages: [], hors: false });
/** Départ, sur la ligne ou derrière elle (`recul` m). */
export function mettreEnPiste(c: Coureur, recul: number): void { Object.assign(c, coureur()); c.passages = []; c.ph = 'ski'; c.s = -recul; }
export type Evt = '' | 'tour' | 'cloche' | 'tir' | 'anneau' | 'sorti' | 'fini';
/** Avance le coureur jusqu'à l'abscisse s1 de sa piste (tour ou anneau) et rend ce qui vient d'arriver. */
export function avancer(c: Coureur, e: Epreuve, s1: number): Evt {
  const t = TRACES[e.trace];
  if (c.ph === 'anneau') { c.a = s1; if (c.a < ANNEAU.L) return ''; c.a -= ANNEAU.L; if (--c.reste > 0) return 'anneau'; c.ph = 'ski'; c.s = S_SORTIE - 7; return 'sorti'; }
  if (c.ph !== 'ski') return '';
  const s0 = c.s; c.s = s1;
  if (c.s >= t.L) { c.s -= t.L; c.tour++; c.passages.push(c.t + c.plus); if (c.tour >= e.tours) { c.ph = 'fini'; c.total = c.t + c.plus; return 'fini'; } return c.tour === e.tours - 1 ? 'cloche' : 'tour'; }
  if (c.tirs < c.tour && c.tirs < e.tirs.length && s0 < S_TIR + 30 && c.s >= S_TIR) { c.ph = 'tir'; return 'tir'; }
  return '';
}
/** Le tir est fini, avec tant de plaques manquées. */
export function finirTir(c: Coureur, e: Epreuve, manque: number): void {
  c.tirs++; c.fautes += manque; if (e.faute) c.plus += manque * e.faute; c.reste = e.faute ? 0 : manque; c.a = 0; c.ph = c.reste ? 'anneau' : 'ski'; c.s = Math.max(c.s, S_TIR);
}
/** Mètres parcourus depuis le départ : le classement en course (l'anneau ne fait pas avancer). */
export const chemin = (c: Coureur, e: Epreuve) => c.tour * TRACES[e.trace].L + c.s - (c.ph === 'anneau' ? c.reste * 0.01 - c.a * 0.0001 : 0);

// --- Glisse en relief ---
/** Part de la pesanteur rendue par la pente, en montée et en descente (la pleine rendrait les montées injouables au pouce). */
export const PESE = 0.5 * 9.81, DEVALE = 0.95 * 9.81;
/** Schuss : pente à partir de laquelle il sert, part du frottement gardée, vitesse de rotation gardée. */
export const SCHUSS = { pente: -0.03, garde: 0.3, vire: 0.8 };
/** Aspiration : distances derrière quelqu'un (m), écart de côté, part de l'air encore reçue, poussée (m/s²). */
export const ASPI = { de: 0.8, a: 8, cote: 1.5, garde: 0.35, tire: 0.9 };
/** Force de l'aspiration (0 à 1) pour qui est à (ds derrière, dl de côté) de quelqu'un qui avance. */
export const aspiration = (ds: number, dl: number) => (ds < ASPI.de || ds > ASPI.a || Math.abs(dl) > ASPI.cote ? 0 : Math.min(1, (ASPI.a - ds) / 3) * (1 - 0.5 * Math.abs(dl) / ASPI.cote));
/** Frottement du ski à la vitesse v (celui de `avancerGlisse`). */
export const frotte = (v: number) => 0.4 + 0.006 * v * v;
/** Accélération que le stade ajoute à la glisse de tous les jours : pente p, schuss (0 à 1), aspiration (0 à 1), poudreuse (0 à 1). */
export function relief(v: number, p: number, schuss: number, aspi: number, poudre: number): number {
  const pese = -(p < 0 ? DEVALE : PESE) * p / Math.sqrt(1 + p * p), rend = Math.max(schuss * (1 - SCHUSS.garde) * frotte(v), aspi * (1 - ASPI.garde) * 0.006 * v * v);
  return pese + rend + aspi * ASPI.tire - poudre * (0.5 + 0.5 * v);
}
/** Coup de jambes en haut d'une bosse (m/s) : sans lui on ne décollerait que de dix centimètres. */
export const DETENTE = 0.9;
/** Au-dessus de la neige : un pas de vol. `z` hauteur absolue, `vz` vitesse ; `sol` et `dsol` : la neige dessous et sa variation par seconde. */
export interface Saut { z: number; vz: number; air: number }
export function voler(q: Saut, sol: number, dsol: number, dt: number): number {
  if (q.air > 0) { q.vz -= 9.81 * dt; q.z += q.vz * dt; if (q.z > sol) { q.air += dt; return 0; } const t = q.air; q.air = 0; q.z = sol; q.vz = dsol; return t; }
  q.z = sol; if (dsol < q.vz - 9.81 * dt - 0.02) { q.vz += DETENTE; q.air = dt; } else q.vz = dsol;   // la neige se dérobe plus vite qu'on ne tombe
  return 0;
}

// --- Adversaires ---
/** Force à skis (poussée moyenne, m/s²), adresse couché et debout (0 à 1), secondes par balle, côté préféré de la piste (m). */
export interface Profil { nom: string; force: number; couche: number; debout: number; balle: number; cote: number }
/** Solveig et Anouk sont les favorites : il faut bien skier et bien tirer pour les battre. */
export const ADVERSAIRES: Profil[] = [
  { nom: 'Solveig', force: 5.35, couche: 0.95, debout: 0.91, balle: 1.1, cote: -0.9 }, { nom: 'Matteo', force: 5.05, couche: 0.85, debout: 0.78, balle: 1.3, cote: 0.9 },
  { nom: 'Anouk', force: 5.2, couche: 0.98, debout: 0.95, balle: 1.4, cote: -0.3 }, { nom: 'Jonas', force: 4.97, couche: 0.87, debout: 0.84, balle: 1.5, cote: 0.4 },
  { nom: 'Mila', force: 4.70, couche: 0.95, debout: 0.92, balle: 1.4, cote: 1.2 }, { nom: 'Tarek', force: 4.83, couche: 0.90, debout: 0.88, balle: 1.6, cote: -1.3 }, { nom: 'Ilona', force: 4.60, couche: 0.97, debout: 0.94, balle: 1.9, cote: 0 }];
export interface Rival extends Coureur { p: Profil; i: number; v: number; d: number; x: number; y: number; h: number; pose: 0 | Posture; attente: number; balles: number; manque: number; aspi: number; place: number }
export const rival = (i: number): Rival => ({ ...coureur(), p: ADVERSAIRES[i], i, v: 0, d: 0, x: 0, y: 0, h: 0, pose: 0, attente: 0, balles: 0, manque: 0, aspi: 0, place: i < TIR.moi ? i : i + 1 });
/** Quatre par rang sur la grille de départ, sur deux rangs ; moi (`k` = 1) au premier. */
export const grille = (k: number) => ({ recul: 2 + Math.floor(k / 4) * 3.2, d: (k % 4 - 1.5) * 1.5 });
const Q: Pt = { x: 0, y: 0, h: 0 };
export function poserRival(r: Rival, e: Epreuve): void {
  if (r.ph === 'anneau') sur(ANNEAU, r.a, Q); else sur(TRACES[e.trace], r.s, Q);
  r.x = Q.x - det.sin(Q.h) * r.d; r.y = Q.y + det.cos(Q.h) * r.d; r.h = Q.h;
}
/** Quelqu'un sur la piste, pour l'aspiration et les dépassements. */
/** Pression du tir (0 à 1), en course groupée seulement : au dernier tir, elle monte de balle en balle quand on se bat avec quelqu'un ; moitié moins à l'avant-dernier.
 *  `balles` : celles qui restent. La même pour moi et pour les adversaires. */
export function pression(e: Epreuve, tirs: number, balles: number, autres: readonly Voisin[], moi: number): number {
  const reste = e.tirs.length - tirs; if (e.coureurs < 2 || reste < 1 || reste > 2) return 0;
  let pres = 0; for (let k = 0; k < autres.length; k++) if (k !== moi && autres[k].ph !== 'fini') pres = Math.max(pres, Math.min(1, (70 - Math.abs(autres[k].m - autres[moi].m)) / 40));
  return Math.max(0, pres) * (reste === 1 ? 1 : 0.5) * (0.6 + 0.1 * (5 - Math.max(1, balles)));
}
/** Ce que la pression ôte à l'adresse d'un adversaire (part). */
export const TREMBLE = 0.16;
export interface Voisin { ph: Phase; m: number; d: number; v: number }
/** Un pas d'un adversaire. `autres` : tous les coureurs (lui compris, à `moi`) ; `tirage` : 0 à 1. Rend ce qui lui arrive ('balle' : il vient de tirer). */
export function stepRival(r: Rival, e: Epreuve, autres: readonly Voisin[], moi: number, tirage: () => number, dt: number): Evt | 'touche' | 'loupe' {
  if (r.ph === 'non' || r.ph === 'fini') { if (r.ph === 'fini') { r.v = Math.max(0, r.v - 2.4 * dt); r.s += r.v * dt; poserRival(r, e); } return ''; }
  r.t += dt;
  if (r.ph === 'tir') {
    const tx = tapis(r.place), dx = tx - r.x, dy = TIR.y0 - r.y, l = det.hypot(dx, dy);
    if (r.balles > 0 && !r.pose) {                                              // il rejoint son tapis
      const v = Math.min(6.5, 1 + l * 1.8), k = Math.min(1, v * dt / (l || 1)); r.x += dx * k; r.y += dy * k; r.v = l > 0.15 ? v : 0; r.h += cap((l > 1.2 ? det.atan2(dy, dx) : Math.PI / 2) - r.h) * Math.min(1, 7 * dt);
      if (l < 0.15) { r.pose = e.tirs[r.tirs]; r.attente = r.pose === 1 ? 2 : 1.5; r.h = Math.PI / 2; r.v = 0; } return '';
    }
    if (r.pose) {
      if ((r.attente -= dt) > 0) return '';
      if (r.balles > 0) { const ok = tirage() < (r.pose === 1 ? r.p.couche : r.p.debout) * (1 - TREMBLE * pression(e, r.tirs, r.balles, autres, moi)); if (!ok) r.manque++; r.balles--; r.attente = r.balles ? r.p.balle * (0.75 + 0.5 * tirage()) : 0.9; return ok ? 'touche' : 'loupe'; }
      r.pose = 0; r.attente = 0; return '';
    }
    // il repart vers la piste ou l'anneau
    const an = !e.faute && r.manque > 0, b = an ? sur(ANNEAU, 0, Q) : sur(TRACES[e.trace], Math.max(r.s, r.x - 160 + 5), Q), ex = b.x - r.x, ey = b.y - r.y, m = det.hypot(ex, ey), v = 6, k = Math.min(1, v * dt / (m || 1));
    r.x += ex * k; r.y += ey * k; r.h += cap(det.atan2(ey, ex) - r.h) * Math.min(1, 7 * dt); r.v = v;
    if (m < 0.3) { const s = Math.max(r.s, r.x - 160 + 5); finirTir(r, e, r.manque); r.manque = 0; r.d = 0; const ph = r.ph as Phase; if (ph === 'ski') r.s = s; return ph === 'anneau' ? 'anneau' : ''; }
    return '';
  }
  // l'air, la pente, la fatigue : les mêmes forces que moi
  const an = r.ph === 'anneau', t = an ? ANNEAU : TRACES[e.trace], s = an ? r.a : r.s, m = chemin(r, e); sur(t, s, Q); const p = pente(Q.x, Q.y, Q.h);
  const h0 = Q.h; sur(t, s + 5, Q); const courbe = Math.abs(cap(Q.h - h0)) / 5, vmax = Math.sqrt(13 / Math.max(courbe, 0.02));   // il ralentit pour les virages serrés
  let aspi = 0, cible = an ? 0 : r.p.cote * 0.8, bloque = 1e9;
  if (!an) for (let k = 0; k < autres.length; k++) {
    const o = autres[k]; if (k === moi || o.ph !== 'ski') continue; const ds = o.m - m, dl = o.d - r.d; if (ds > -1.7 && ds <= 1.7 && Math.abs(dl) < 1) cible = r.d - (dl > 0 || (dl === 0 && k > moi) ? 1 : -1);   // coude à coude : il s'écarte
    if (ds <= 0 || ds > 9) continue; aspi = Math.max(aspi, aspiration(ds, dl)); if (ds > 1.7 && ds < 3.6 && Math.abs(dl) < 1.1) { cible = o.d + (o.d > 0 ? -1.5 : 1.5); } if (ds < 1.6 && Math.abs(dl) < 0.7) bloque = o.v;
  }
  r.aspi = aspi; const bas = p < SCHUSS.pente ? 1 : 0;
  const loin = Math.abs(r.d) > DEMI;   // il revient de l'anneau
  let a = (bas ? 0.4 : r.p.force * (0.96 + 0.08 * det.sin(r.t * 0.21 + r.i * 2))) * Math.max(0, 1 - r.v / 16.5) - frotte(r.v) + relief(r.v, p, bas, aspi, 0); if (r.v > bloque) a = Math.min(a, -2); if (r.v > vmax) a = Math.min(a, -3.5);
  r.v = Math.max(1.5, r.v + a * dt); r.d += Math.max(-(loin ? 4 : 1.6) * dt, Math.min((loin ? 4 : 1.6) * dt, cible - r.d)); if (!loin) r.d = Math.max(-DEMI + 0.5, Math.min(DEMI - 0.5, r.d));
  const ev = avancer(r, e, s + r.v * dt); if (ev === 'tir') { r.balles = 5; r.manque = 0; r.pose = 0; } if (ev === 'sorti') r.d = -8.5;
  if ((r.ph as Phase) !== 'tir') poserRival(r, e); return ev;
}
