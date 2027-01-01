// T1399 : les plans de visage du match, calcul pur (essais : match-visages.test.ts). La règle joue l'entrée et la joie dos à nous : on les met en scène dans
// un match factice, celui du ralenti, que seul le dessin lit. Une coupe de caméra encadre chaque mise en scène. Rien n'est alloué par image.
import { ARSENAL, GESTE, N_CORPS, N_J, PHASE, PSG, campDe, type Match } from '@shared/match-types';
import { viser } from './match-camera';

/** Ce que les visages détaillés (T1402) lisent, tenu à chaque image. `rangs` : les `n` corps visés (rang dans le match), dans l'ordre ; `vu` : celui qui
 *  remplit l'écran, -1 sinon ; `dans` : secondes avant le prochain plan de visage, 0 pendant, Infinity quand aucun ne vient. */
export const VISAGES = { rangs: new Int8Array(3), n: 0, vu: -1, dans: Infinity };
/** Instants (s depuis le début de la phase). Entrée, qui dure 8 s : plan large, puis un visage tous les `chacun`. But : le buste, puis le visage entre
 *  `serre` et `serre + 0.6`, puis le ralenti à `ralenti`. Fin : le visage, puis la carte à `carte`. */
export const MOMENTS = { chacun: 1.6, large: 3.2, but: 1.1, serre: 1.9, ralenti: 3.9, fin: 1, carte: 2.9 } as const;
/** Ceux de l'entrée : Marquinhos, Ødegaard, Dembélé. */
const ENTREE = [2, 18, 9] as const;
/** Distance de la caméra au visage (m), hauteur de scène visible à cette distance (m), buste puis visage ; écart au plein face (rad), du côté du soleil. */
const CADRE = { loin: 1.9, pres: 1.45, buste: 1, visage: 0.46, ecart: 0.32 } as const;
/** Demi-largeur (m) laissée libre entre la caméra et le visage. */
const COULOIR = 1.1;

/** Qui se dit buteur du but `k` ; -1 : contre son camp, ou personne. Un joueur réel n'est jamais montré ni nommé contre son équipe. */
export function auteurDuBut(m: Match, k: number): number { const i = m.buts[k]; return i >= 0 && campDe(i) === m.butsCamp[k] ? i : -1; }
/** Le dernier buteur du PSG, sinon le joueur dirigé. */
function celuiDeLaFin(m: Match): number { for (let k = m.nButs - 1; k >= 0; k--) if (m.butsCamp[k] === PSG && auteurDuBut(m, k) >= 0) return m.buts[k]; return m.actif; }

/** Tient `VISAGES` à l'instant `t` de la phase. `passe` : la carte de fin est là, plus de visage. */
export function annoncer(m: Match, t: number, passe: boolean): void {
  const V = VISAGES, M = MOMENTS; let debut = Infinity, fin = 0, k = 0; V.n = 0;
  if (m.phase === PHASE.entree) { debut = M.large; fin = Infinity; V.n = 3; for (let i = 0; i < 3; i++) V.rangs[i] = ENTREE[i]; k = Math.max(0, Math.min(2, Math.floor((t - M.large) / M.chacun))); }
  else if (m.phase === PHASE.but) { const i = auteurDuBut(m, m.nButs - 1); if (t < M.ralenti && i >= 0) { debut = M.but; fin = M.ralenti; V.n = 1; V.rangs[0] = i; } }
  else if (m.phase === PHASE.fin && !passe) { debut = M.fin; fin = Infinity; V.n = 1; V.rangs[0] = celuiDeLaFin(m); }
  V.vu = t >= debut && t < fin ? V.rangs[k] : -1; V.dans = V.vu >= 0 ? 0 : debut - t;
}

/** Cap (rad) de qui l'on montre de près : à 30° du soleil, tourné vers notre tribune. */
const FACE = -2.25;
/** Où finit la course du buteur, côté but ; où se tient celui du dernier sifflet : au soleil, loin de l'ombre des tribunes. Ce que dure la course (s), et son allure (m/s). */
const PLACE = { but: [20, -10], fin: [5, -8] } as const, COURSE = { duree: 1.6, v: 4 } as const;

function poser(r: Match, i: number, x: number, y: number, h: number, v: number): void { r.x[i] = r.px[i] = x; r.y[i] = r.py[i] = y; r.h[i] = r.ph[i] = h; r.v[i] = v; }
function bouger(r: Match, i: number, geste: number, t: number, d: number): void { r.geste[i] = geste; r.gesteT[i] = t; r.gesteD[i] = d; r.gesteK[i] = 0; }
/** L'entrée mise en scène : deux rangs qui marchent vers nous, puis s'arrêtent à l'heure du premier visage. */
export function presenter(r: Match, t: number): void {
  const marche = MOMENTS.large - 0.3, y = -5.2 + 1.35 * Math.max(0, marche - t), h = t < MOMENTS.large ? -Math.PI / 2 : FACE;
  for (let i = 0; i < N_CORPS; i++) { poser(r, i, i >= N_J ? 0 : (campDe(i) === ARSENAL ? 1 : -1) * (0.9 + 0.75 * (i % 11)), y, h, t < marche ? 1.35 : 0); bouger(r, i, GESTE.aucun, 0, 0); }
  const b = r.balle; b.x = b.px = b.y = b.py = b.vx = b.vy = b.vz = 0; b.z = b.pz = 0.11; b.porteur = -1;
}
function recopier(r: Match, m: Match): void {
  for (let i = 0; i < N_CORPS; i++) {
    r.px[i] = m.px[i]; r.x[i] = m.x[i]; r.py[i] = m.py[i]; r.y[i] = m.y[i]; r.ph[i] = m.ph[i]; r.h[i] = m.h[i]; r.v[i] = m.v[i];
    r.geste[i] = m.geste[i]; r.gesteT[i] = m.gesteT[i]; r.gesteD[i] = m.gesteD[i]; r.gesteK[i] = m.gesteK[i];
  }
  const a = r.balle, b = m.balle; a.px = b.px; a.x = b.x; a.py = b.py; a.y = b.y; a.pz = b.pz; a.z = b.z; a.vx = b.vx; a.vy = b.vy; a.vz = b.vz; a.porteur = -1;
}
/** La joie mise en scène : le buteur accourt vers nous et s'arrête, quatre coéquipiers derrière lui ; les autres restent du côté du but. */
export function feter(r: Match, m: Match, i: number, t: number): void {
  recopier(r, m); const u = Math.max(0, 1 - (t - MOMENTS.but) / COURSE.duree), v = COURSE.v * u, l = COURSE.v * COURSE.duree / 2 * u * u, c = Math.cos(FACE), s = Math.sin(FACE), x = PLACE.but[0] - l * c, y = PLACE.but[1] - l * s, d = i - i % 11;
  for (let k = 0; k < N_CORPS; k++) { const e = Math.max(0, 30 - r.x[k]); r.x[k] += e; r.px[k] += e; }
  poser(r, i, x, y, FACE, v); bouger(r, i, u > 0 ? GESTE.joie : GESTE.aucun, t - MOMENTS.but, COURSE.duree);
  for (let n = 0, k = d + 10; n < 4; k--) { if (k === i) continue; const a = 3 + 0.9 * n, b = (n % 2 ? 1 : -1) * (1.3 + 0.5 * n); poser(r, k, x - a * c - b * s, y - a * s + b * c, FACE, v); bouger(r, k, GESTE.joie, t - MOMENTS.but + 0.2 * n, 3.5); n++; }
}
/** Le dernier sifflet mis en scène : il est arrêté, face à nous. */
export function saluer(r: Match, m: Match, i: number): void { recopier(r, m); poser(r, i, PLACE.fin[0], PLACE.fin[1], FACE, 0); bouger(r, i, GESTE.aucun, 0, 0); }
/** Écarte du couloir, entre le visage (x, y) et la caméra à `d` mètres vers (c, s), tout autre corps que `i`. Sans saut : la poussée croît dès 0,1 m
 *  devant. Celui qui est contre son dos recule. */
export function ecarter(r: Match, i: number, x: number, y: number, c: number, s: number, d: number): void {
  for (let k = 0; k < N_CORPS; k++) {
    if (k === i) continue;
    const u = r.x[k] - x, v = r.y[k] - y, a = u * c + v * s, l = v * c - u * s;
    if (a < 0.1) { if (a > -1 && Math.abs(l) < 0.8) { r.x[k] -= 1.2 * c; r.px[k] -= 1.2 * c; r.y[k] -= 1.2 * s; r.py[k] -= 1.2 * s; } continue; }
    if (a > d + 1.5) continue;
    const libre = COULOIR * Math.min(1, (a - 0.1) / 0.3), p = Math.abs(l) < libre ? (l < 0 ? -libre : libre) - l : 0;
    r.x[k] -= p * s; r.px[k] -= p * s; r.y[k] += p * c; r.py[k] += p * c;
  }
}

/** Le cap du joueur, adouci ; la hauteur et le décalage de sa tête, lus sur le corps dessiné (`tete`), adoucis de même. */
const S = { cap: 0, z: 1.68, dx: 0, dy: 0 };
/** Après le dessin : où est la tête (ox, oy au-delà du pied, z), pour l'image suivante. */
export function lireTete(ox: number, oy: number, z: number, dt: number, coupe: boolean): void {
  const k = coupe ? 1 : 1 - Math.exp(-9 * dt); S.dx += (ox - S.dx) * k; S.dy += (oy - S.dy) * k; S.z += (z - S.z) * k;
}
/** Cadre le visage du corps `i`, depuis `t` s ; `serre` : 0 le buste, 1 le visage ; `cote` : vers où s'écarte la caméra. */
export function cadrerVisage(r: Match, i: number, t: number, dt: number, coupe: boolean, serre: number, cote: number): void {
  const x = r.x[i], y = r.y[i]; let e = (r.h[i] - S.cap) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; else if (e < -Math.PI) e += 2 * Math.PI; S.cap += e * (coupe ? 1 : 1 - Math.exp(-5 * dt));
  const C = CADRE, d = C.loin + (C.pres - C.loin) * serre, q = S.cap + cote * (C.ecart - 0.05 * t), c = Math.cos(q), s = Math.sin(q), v = C.buste + (C.visage - C.buste) * serre, tx = x + S.dx, ty = y + S.dy;
  ecarter(r, i, x, y, c, s, d);
  // au buste, le regard descend pour laisser voir le maillot
  const z = S.z - 0.2 * (1 - serre); viser(tx + d * c, ty + d * s, S.z, tx, ty, z, Math.atan(v / (2 * d)) * 360 / Math.PI);
}
