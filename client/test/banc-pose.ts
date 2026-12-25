// Banc de pose sans navigateur (T99) : le rendu des personnages construit hors de toute page, pour mesurer en vitest les os posés
// image par image (people.probe), avec le même code de pose que le jeu. Rien n'est dessiné : les images des textures ne chargent jamais.
import * as THREE from 'three';

const g = globalThis as unknown as Record<string, unknown>;
// contexte 2D factice : toute méthode inconnue ne fait rien, createImageData rend un tampon de la bonne taille
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
const faux = () => ({ addEventListener() {}, removeEventListener() {}, set src(_: string) {}, style: {}, width: 0, height: 0, getContext: ctx2d });
g.Image ??= class { onload: unknown; onerror: unknown; set src(_: string) {} };
g.document ??= { createElementNS: faux, createElement: faux };

import type { People, Pose } from '../src/people';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';

const HAND = [9, 13], FOOT = [16, 20], FB = [16, 17, 20, 21], CAP = 66;
export type Banc = { P: People; J: Float32Array; /** la scène où le rendu pose ses maillages (T155 : lire ce qui est dessiné) */ S: THREE.Scene };
export async function banc(n: number, foule = 0): Promise<Banc> {
  const { buildPeople } = await import('../src/people');
  const S = new THREE.Scene(), P = buildPeople(S, n, foule);
  return { P, J: P.probe(0), S };
}

/** Passages image par image, comme test/marche.mjs (§ 4) : la personne i suit shared/walker.ts (vitesse à accélération bornée, cap qui
 *  rejoint sa cible à 14/s), posée `hz / 60` fois par pas de simulation, horloge décalée de ±2 ms. Entre deux pas le cap est interpolé,
 *  comme le fait jeu/rendu.ts pour le joueur (`brut` : cap du pas tel quel, comme test/marche.mjs, qui double le saut d'un demi-tour à 120 Hz). `pas(nom, images, vitesse, accel, pose)`
 *  note sous `nom mains` et `nom pieds` le plus grand déplacement par image d'une main, d'un pied, par rapport au bassin, dans le repère du
 *  monde (cap rendu : un pied tenu au sol pendant que le corps tourne n'est pas un saut). */
export function marcheur({ P, J }: Banc, i: number, pf: number, hz = 120, brut = false) {
  P.hide(i); P.look(i, pf, 0x808080);
  const s = { x: i * 3, y: 0, h: 0, v: 0, th: 0 }, sauts: Record<string, number> = {}, ou: Record<string, number> = {}, par = hz / 60;
  let t = 5000 + i * 7.3, prev: number[][] | null = null, f = 0, h0 = 0;
  const pas = (nom: string, n: number, cible = 0, acc = 4, o: Partial<Pose> | ((k: number) => Partial<Pose>) = {}) => {
    for (let k = 0; k < n; k++, f++) {
      if (f % par === 0) { h0 = s.h; s.v += Math.max(-acc / 60, Math.min(acc / 60, cible - s.v)); s.h += (s.th - s.h) * 14 / 60; }
      const h = brut ? s.h : h0 + (s.h - h0) * (f % par + 1) / par;
      s.x += s.v * Math.cos(h) / hz; s.y += s.v * Math.sin(h) / hz;
      t += 1 / hz + (f % 3 - 1) * 0.002;
      P.probe(i); P.pose(i, { x: s.x, y: s.y, h, phase: 0, speed: s.v, ...(typeof o === 'function' ? o(k) : o) }, t);
      const ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]), cur = [...HAND, ...FOOT].map(q => { const x = J[q * 3] - J[0], z = J[q * 3 + 2] - J[2]; return [x * ch + z * sh, J[q * 3 + 1] - J[1], z * ch - x * sh]; });
      if (prev && nom) cur.forEach((c, q) => { const cle = nom + (q < 2 ? ' mains' : ' pieds'), d = Math.hypot(c[0] - prev![q][0], c[1] - prev![q][1], c[2] - prev![q][2]); if (d > (sauts[cle] ?? 0)) { sauts[cle] = d; ou[cle] = k; } });
      prev = cur;
    }
  };
  return { s, pas, sauts, ou, coupe() { prev = null; } };
}

/** Glissement des pieds, comme test/anim.mjs : vitesse horizontale (m/s) du point d'appui de chaque pied (cheville ou avant du pied à
 *  moins de 1,2 cm de sa hauteur d'appui aux deux images, celui qui bouge le moins), dans le monde, au cap rendu. Rend une vitesse par pied et par image d'appui. */
export function glissement({ P, J }: Banc, i: number, pf: number, nf: number, saute: number, f: (s: { x: number; y: number; h: number; v: number }, t: number) => void, T0 = 500): number[] {
  P.hide(i); P.look(i, pf, 0xffffff); P.probe(i);
  P.debug(i, 0); P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, T0 - 100); const lo = FB.map(b => J[b * 3 + 1]);
  P.hide(i); P.debug(i, 0);
  const s = { x: 0, y: 0, h: 0, v: 0 }, tr: number[][] = [];
  for (let k = 0; k < nf; k++) {
    f(s, k / 60); s.x += s.v * Math.cos(s.h) / 60; s.y += s.v * Math.sin(s.h) / 60;
    P.pose(i, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v }, T0 + k / 60); const c = Math.cos(J[CAP]), sn = Math.sin(J[CAP]);
    if (k >= saute) tr.push(FB.flatMap(b => [s.x + J[b * 3] * c + J[b * 3 + 2] * sn, -s.y - J[b * 3] * sn + J[b * 3 + 2] * c, J[b * 3 + 1]]));
  }
  const bas = FB.map((_, q) => tr.reduce((m, r) => Math.min(m, r[q * 3 + 2]), lo[q])), sp: number[] = [];
  for (const o of [0, 1]) for (let k = 1; k < tr.length; k++) { const a = tr[k - 1], b = tr[k]; let m = Infinity;
    for (const c of [o * 6, o * 6 + 3]) if (a[c + 2] - bas[c / 3] < 0.012 && b[c + 2] - bas[c / 3] < 0.012) m = Math.min(m, Math.hypot(b[c] - a[c], b[c + 1] - a[c + 1]) * 60);
    if (m < Infinity) sp.push(m); }
  P.hide(i); return sp;
}
/** Moyenne et 95e centile d'une liste de vitesses de glissement. */
export const resume = (sp: number[]): [number, number] => { sp.sort((a, b) => a - b); return [sp.reduce((a, b) => a + b, 0) / sp.length, sp[Math.floor(sp.length * 0.95)]]; };
export const vers = (s: { v: number }, tv: number, acc: number) => { s.v += Math.max(-acc / 60, Math.min(acc / 60, tv - s.v)); };
export const tourne = (s: { h: number }, th: number) => { s.h += (th - s.h) * 14 / 60; };

const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export interface Image { t: number; h: number; rh: number; cap: number; v: number; mains: number; pieds: number; main: number[][] }
/** Le joueur tel que le jeu le pose : shared/walker.ts mené par un manche (`cmd(t)` à chaque pas : direction, ou `gel` : immobile, cap
 *  posé d'un coup si `cap` est donné, comme au début d'un geste), position et cap interpolés entre deux pas (jeu/rendu.ts), appui simple.
 *  `pose(t)` ajoute les champs du geste. Par image : cap de la simulation et cap rendu (sonde, et people.cap), plus grand déplacement
 *  d'une main et d'un pied par rapport au bassin dans le monde, mains dans le repère du corps. */
export function joueur({ P, J }: Banc, i: number, pf: number, hz: number, sec: number, cmd: (t: number) => { mx: number; my?: number; gel?: boolean; cap?: number }, pose: (t: number) => Partial<Pose> = () => ({})): Image[] {
  P.hide(i); P.look(i, pf, 0x808080);
  const w = makeWalker(20 + i * 3, 40, 0), par = hz / 60, out: Image[] = []; let px = w.x, py = w.y, ph = w.h, tp = 6000 + i * 7.3, prev: number[][] | null = null;
  for (let f = 0; f < sec * hz; f++) {
    if (f % par === 0) { px = w.x; py = w.y; ph = w.h; const c = cmd(Math.floor(f / par) / 60);
      if (c.gel) { w.vx = w.vy = 0; if (c.cap !== undefined) w.h = c.cap; } else stepWalker(w, c.mx, c.my ?? 0, DEFAULT_WALKER, [], 1 / 60); }
    const al = (f % par + 1) / par, h = ph + tour(w.h - ph) * al, v = Math.hypot(w.vx, w.vy), t = (f + 1) / hz;
    tp += 1 / hz + (f % 3 - 1) * 0.002;
    P.probe(i); P.pose(i, { x: px + (w.x - px) * al, y: py + (w.y - py) * al, h, phase: 0, speed: v, sobre: true, ...pose(t) }, tp);
    const ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]), cur = [...HAND, ...FOOT].map(q => { const x = J[q * 3] - J[0], z = J[q * 3 + 2] - J[2]; return [x * ch + z * sh, J[q * 3 + 1] - J[1], z * ch - x * sh]; });
    const d = (q: number) => prev ? Math.hypot(cur[q][0] - prev[q][0], cur[q][1] - prev[q][1], cur[q][2] - prev[q][2]) : 0;
    out.push({ t, h, rh: J[CAP], cap: (P as { cap?: (i: number) => number }).cap?.(i) ?? NaN, v, mains: Math.max(d(0), d(1)), pieds: Math.max(d(2), d(3)), main: HAND.map(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]) });
    prev = cur;
  }
  P.hide(i); return out;
}
export const ecart = (a: Image, b: Image) => Math.max(...a.main.map((p, q) => Math.hypot(p[0] - b.main[q][0], p[1] - b.main[q][1], p[2] - b.main[q][2])));
export const retard = (im: Image) => Math.abs(tour(im.h - im.rh));
