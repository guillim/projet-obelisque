// La patinoire de Noël, côté jeu (places : shared/noel.ts ; géométries : decor/betes.ts) : pingouins à la file qui se jettent sur le ventre,
// bonshommes de neige qui patinent, ours et son petit, renards, lapins, et la boîte à musique. Mené à chaque image par l'horloge du monde ; seul ce
// qu'on bouscule a une vitesse à lui. Propre à chaque téléphone : rien ne passe par le réseau.
import { MOTO_SLOT } from '@shared/proto';
import { SAPINEAUX, surGlace, TRAINEAU_T, traineau } from '@shared/noel';
import { hypot } from '@shared/maths';
import { groundAt } from '@shared/world';
import { betesNoel, enNoel, heureTraineau } from '../decor/noel';
import { EFFECTIF } from '../decor/betes';
import { boiteMusique, couic } from '../audio-noel';
import { crisse, thud } from '../audio';
import { camera, cars, fx, PED_N, pedSt, shown, walker } from './monde';
import { driving, mode } from './voiture';
import { nowMs } from './etat';

/** Boucle des pingouins : entre la ronde des patineurs et les réverbères. */
const RX = 17, RY = 22, ECART = 1.15, T_FILE = 24, T_VENTRE = 8, V_MARCHE = 0.95, V_VENTRE = 3.1;
const N = 180, ABS = new Float32Array(N + 1); for (let i = 1; i <= N; i++) { const a = (i - 1) / N * 6.283185307, b = i / N * 6.283185307; ABS[i] = ABS[i - 1] + hypot(RX * (Math.cos(b) - Math.cos(a)), RY * (Math.sin(b) - Math.sin(a))); }
const TOUR = ABS[N], O = { x: 0, y: 0, h: 0 };
/** Point de la boucle à l'abscisse s (m). */
function surBoucle(s: number): typeof O { s = ((s % TOUR) + TOUR) % TOUR; let i = Math.min(N - 1, Math.floor(s / TOUR * N)); while (i > 0 && ABS[i] > s) i--; while (i < N - 1 && ABS[i + 1] < s) i++; const a = (i + (s - ABS[i]) / (ABS[i + 1] - ABS[i])) / N * 6.283185307; O.x = RX * Math.cos(a); O.y = RY * Math.sin(a); O.h = Math.atan2(RY * Math.cos(a), -RX * Math.sin(a)); return O; }
/** Part de glissade sur le ventre (0 debout, 1 à plat) et chemin de la file à l'instant t. */
const plonge = (t: number): number => { const u = t % (T_FILE + T_VENTRE); return Math.max(0, Math.min(1, (u - T_FILE) / 0.6, (T_FILE + T_VENTRE - u) / 0.9)); };
const avancee = (t: number): number => { const c = T_FILE + T_VENTRE, n = Math.floor(t / c), u = t - n * c; return n * (T_FILE * V_MARCHE + T_VENTRE * V_VENTRE) + Math.min(u, T_FILE) * V_MARCHE + Math.max(0, u - T_FILE) * V_VENTRE; };

interface Bouscule { x: number; y: number; vx: number; vy: number; h: number; libre: number; vrille: number; k: number; pas: number }
const neuf = (): Bouscule => ({ x: 0, y: 0, vx: 0, vy: 0, h: 0, libre: 0, vrille: 0, k: 1, pas: 0 });
const P = Array.from({ length: EFFECTIF.pingouin }, neuf), B = Array.from({ length: EFFECTIF.bonhomme }, neuf), L = Array.from({ length: EFFECTIF.lapin }, neuf); let avant = 0, bouscules = 0, eclats = 0;
const moi = { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
const pres = (x: number, y: number): number => 1 / (1 + (hypot(x - walker.x, y - walker.y) / 9) ** 2);
const tour = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** À chaque image (jeu/rendu.ts), le décor de Noël posé. `t` : horloge du jeu (s). */
export function imagePatinoire(t: number): void {
  const v = betesNoel(); if (!v || !enNoel()) { boiteMusique(0); return; }
  const dt = Math.max(0, Math.min(0.05, t - avant)); avant = t; const s = mode === 'car' ? cars[driving].s : walker; moi.x = s.x; moi.y = s.y; moi.vx = s.vx; moi.vy = s.vy; moi.r = mode === 'car' ? (driving === MOTO_SLOT ? 1.3 : 0) : 0.55;
  const vm = hypot(moi.vx, moi.vy);
  // la musique vient de la patinoire ; elle baisse à quelques pas du bord
  const dx = Math.max(0, Math.abs(camera.position.x) - 20), dy = Math.max(0, Math.abs(camera.position.z) - 30); boiteMusique(Math.max(0, 1 - hypot(dx, dy) / 55));
  pingouins(v, t, dt, vm); bonshommes(v, t, dt, vm); lapins(v, t, dt);
  // l'ours tourne sur lui-même en faisant le tour de sa place, le petit à l'opposé, plus vite
  for (let i = 0; i < 2; i++) { const a = t * (i ? -0.75 : 0.5) + i * 2, r = i ? 2.9 : 1.7, u = Math.max(0, Math.sin(t * 0.23 + i * 2.2) - 0.55) * 14, x = 0.5 + Math.cos(a) * r, y = 11.4 + Math.sin(a) * r * 0.8; v.poser('ours', i, x, y, groundAt(x, y) + 0.02 * Math.sin(t * 3), a + (i ? -1.57 : 1.57) + 2.2 * Math.sin(t * 0.4 + i) + u * (t % 6.283), 0.05 * Math.sin(t * 1.4), 0.1 * Math.sin(t * 1.1 + i), i ? 0.52 : 1); }
  // deux renards trottent autour du bois, en contournant le traîneau
  for (let i = 0; i < 2; i++) { const a = -t * 0.17 - i * 0.22, x = -40.2 + 5.6 * Math.cos(a), y = 21.5 * Math.sin(a), h = Math.atan2(-21.5 * Math.cos(a), 5.6 * Math.sin(a)), q = t * 11 + i; v.poser('renard', i, x, y, groundAt(x, y) + 0.045 * Math.abs(Math.sin(q)), h, 0.07 * Math.sin(q), 0, 1.05 - 0.15 * i); }
  v.fin(camera.position.x, camera.position.z);
}
type Vue = NonNullable<ReturnType<typeof betesNoel>>;
function pingouins(v: Vue, t: number, dt: number, vm: number): void {
  const p = plonge(t), s = avancee(t);
  for (let i = 0; i < P.length; i++) {
    const q = P[i], o = surBoucle(s - i * ECART - (i > 5 ? 0.6 : 0)), bx = o.x, by = o.y, bh = o.h; let ventre = p;
    if (q.libre === 0) { q.x = bx; q.y = by; q.h = bh; }
    // qui arrive vite l'envoie glisser ; qui marche le pousse à peine
    let px = 0, py = 0, pv = 0, qui = -1; if (moi.r && hypot(moi.x - q.x, moi.y - q.y) < moi.r + 0.18) { px = moi.vx; py = moi.vy; pv = vm; qui = 0; } else if (q.libre === 0) for (let k = 0; k < PED_N; k++) { const g = pedSt[k]; if (!shown(k) || Math.abs(g.x - q.x) > 0.5 || Math.abs(g.y - q.y) > 0.5) continue; px = g.vx; py = g.vy; pv = hypot(px, py); qui = 1; break; }
    if (qui >= 0 && pv > 1.6 && hypot(q.vx, q.vy) < pv * 0.8) { const c = Math.sin(t * 40 + i) * 0.35; q.vx = (px - py * c) * 1.12; q.vy = (py + px * c) * 1.12; q.libre = 1; q.vrille = 5 + pv; const w = qui ? pres(q.x, q.y) : 1; if (w > 0.1) couic(w); if (!qui) bouscules++; }
    if (q.libre === 1) { const w = hypot(q.vx, q.vy), f = Math.max(0, w - 1.7 * dt) / (w || 1); q.vx *= f; q.vy *= f; const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt; if (hypot(nx, ny) < 6.8) { const l = hypot(nx, ny) || 1, a = q.vx * nx / l + q.vy * ny / l; if (a < 0) { q.vx -= 1.8 * a * nx / l; q.vy -= 1.8 * a * ny / l; } } else if (!surGlace(nx, ny, -0.6)) { const ax = nx / 462.25, ay = ny / 1024, l = hypot(ax, ay), a = (q.vx * ax + q.vy * ay) / l; if (a > 0) { q.vx -= 1.7 * a * ax / l; q.vy -= 1.7 * a * ay / l; } }
      q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.vrille * dt; q.vrille *= 1 - dt * 0.9; ventre = 1; if (w < 0.35) q.libre = 2; }
    else if (q.libre === 2) { const dx = bx - q.x, dy = by - q.y, d = hypot(dx, dy); if (d < 0.12) q.libre = 0; else { const w = Math.min(d / dt || 0, 1.3 + d * 0.5); q.x += dx / d * w * dt; q.y += dy / d * w * dt; q.h += tour(q.h, Math.atan2(dy, dx)) * Math.min(1, dt * 7); ventre = d > 6 ? 1 : 0; } }
    q.k += (ventre - q.k) * Math.min(1, dt * 9); const m = (1 - q.k) * (0.16 * Math.sin(t * 8.5 + i * 1.3));   // debout, il se dandine
    v.poser('pingouin', i, q.x - Math.cos(q.h) * 0.3 * q.k, q.y - Math.sin(q.h) * 0.3 * q.k, groundAt(q.x, q.y) + 0.17 * q.k + 0.02 * Math.abs(Math.sin(t * 8.5 + i * 1.3)) * (1 - q.k), q.h, -1.45 * q.k, m, i === 0 ? 1.25 : i > 5 ? 0.72 : 1);   // le premier est le plus grand, trois petits ferment la marche
  }
}
function bonshommes(v: Vue, t: number, dt: number, vm: number): void {
  for (let i = 0; i < B.length; i++) {
    const q = B[i]; let x: number, y: number, h: number, u = 0;
    if (i < 2) { const a = t * 0.17 + i * 3.1; x = 12.7 * Math.cos(a); y = 24.6 * Math.sin(a); h = Math.atan2(24.6 * Math.cos(a), -12.7 * Math.sin(a)) + 0.22 * Math.sin(t * 2.6 + i); }   // en ronde, d'une jambe sur l'autre
    else { const a = t * 0.62 + i * Math.PI; x = 0.5 + 2.1 * Math.cos(a); y = -11.4 + 2.1 * Math.sin(a); u = Math.max(0, Math.min(1, Math.sin(t * 0.35) * 3 - 1)); h = a + Math.PI + u * t * 6; }   // à deux, face à face, puis la toupie
    if (q.libre > 0) { q.libre = Math.max(0, q.libre - dt); q.k = q.libre > 1.2 ? 0 : 1 - q.libre / 1.2; }
    else { q.k = 1; if (moi.r && vm > 3.2 && hypot(moi.x - x, moi.y - y) < moi.r + 0.45) { q.libre = 5; q.k = 0; eclats++; thud(8); crisse(1); for (let k = 0; k < 7; k++) fx.puff(x + Math.cos(k * 0.9) * 0.5, y + Math.sin(k * 0.9) * 0.5, nowMs); } }   // percuté, il éclate en neige, puis se reforme
    v.poser('bonhomme', i, x, y, groundAt(x, y) + 0.03, h, 0.04 * Math.sin(t * 5 + i), 0.13 * Math.sin(t * 2.6 + i), Math.max(0.001, q.k) * (i === 1 ? 0.8 : 1));
  }
}
const TERRIERS = SAPINEAUX.slice(0, 9);
function lapins(v: Vue, t: number, dt: number): void {
  for (let i = 0; i < L.length; i++) {
    const q = L[i], T = TERRIERS[(i * 4) % TERRIERS.length]; if (!q.pas) { q.pas = 1; q.x = T[0] + 1.6; q.y = T[1] - 1.4; }
    // il saute d'un sapin à l'autre, s'assied, et détale quand on approche
    const d = hypot(moi.x - q.x, moi.y - q.y), peur = d < 4.5, k = Math.floor(t / 5 + i * 0.37), a = Math.sin(k * 78.2 + i * 12.9) * 43758.5, u = (a - Math.floor(a)) * 6.283, bx = T[0] + Math.cos(u) * 2.6, by = T[1] + Math.sin(u) * 2.2;
    let hx = bx - q.x, hy = by - q.y; const l = hypot(hx, hy); if (peur) { hx = q.x - moi.x; hy = q.y - moi.y; } const va = peur ? 5 : l > 0.4 ? 1.5 : 0, n = hypot(hx, hy) || 1;
    if (va) { const nx = q.x + hx / n * va * dt, ny = q.y + hy / n * va * dt; if (Math.abs(nx) < 52 && !surGlace(nx, ny, 1.4)) { q.x = nx; q.y = ny; } q.h += tour(q.h, Math.atan2(hy, hx)) * Math.min(1, dt * 9); q.vrille += dt * (peur ? 4.5 : 2.6); }
    const saut = va ? Math.abs(Math.sin(q.vrille * Math.PI)) : 0; v.poser('lapin', i, q.x, q.y, groundAt(q.x, q.y) + saut * (peur ? 0.34 : 0.2), q.h, va ? 0.35 * Math.cos(q.vrille * Math.PI) : 0.03 * Math.sin(t * 9 + i), 0, i % 3 === 2 ? 0.8 : 1.1);
  }
}
/** Pour les tests. */
export const etatPatinoire = () => ({ pingouins: P.map(q => ({ x: q.x, y: q.y, libre: q.libre, v: hypot(q.vx, q.vy) })), bonshommes: B.map(q => q.k), lapins: L.map(q => ({ x: q.x, y: q.y })), bouscules, eclats, traineau: { ...traineau(heureTraineau(nowMs / 1000)), cycle: TRAINEAU_T } });
