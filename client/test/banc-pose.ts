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

const HAND = [9, 13], FOOT = [16, 20], FB = [16, 17, 20, 21], CAP = 66;
export type Banc = { P: People; J: Float32Array };
export async function banc(n: number): Promise<Banc> {
  const { buildPeople } = await import('../src/people');
  const P = buildPeople(new THREE.Scene(), n);
  return { P, J: P.probe(0) };
}

/** Passages image par image, comme test/marche.mjs (§ 4) : la personne i suit shared/walker.ts (vitesse à accélération bornée, cap qui
 *  rejoint sa cible à 14/s), posée `hz / 60` fois par pas de simulation, horloge décalée de ±2 ms. `pas(nom, images, vitesse, accel, pose)`
 *  note sous `nom mains` et `nom pieds` le plus grand déplacement par image d'une main, d'un pied, par rapport au bassin, dans le repère du
 *  monde (cap rendu : un pied tenu au sol pendant que le corps tourne n'est pas un saut). */
export function marcheur({ P, J }: Banc, i: number, pf: number, hz = 120) {
  P.hide(i); P.look(i, pf, 0x808080);
  const s = { x: i * 3, y: 0, h: 0, v: 0, th: 0 }, sauts: Record<string, number> = {}, ou: Record<string, number> = {}, par = hz / 60;
  let t = 5000 + i * 7.3, prev: number[][] | null = null, f = 0;
  const pas = (nom: string, n: number, cible = 0, acc = 4, o: Partial<Pose> | ((k: number) => Partial<Pose>) = {}) => {
    for (let k = 0; k < n; k++, f++) {
      if (f % par === 0) { s.v += Math.max(-acc / 60, Math.min(acc / 60, cible - s.v)); s.h += (s.th - s.h) * 14 / 60; }
      s.x += s.v * Math.cos(s.h) / hz; s.y += s.v * Math.sin(s.h) / hz;
      t += 1 / hz + (f % 3 - 1) * 0.002;
      P.probe(i); P.pose(i, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v, ...(typeof o === 'function' ? o(k) : o) }, t);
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
