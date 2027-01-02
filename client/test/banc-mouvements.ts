// Mesures communes aux essais des mouvements capturés (T1471, T1494), sur des os et une peau posés par le vrai code de pose. Aucun navigateur.
import type * as THREE from 'three';
import type { Banc } from './banc-pose';
import { hypot } from '@shared/maths';
import { FS } from '../src/personnages/squelette';
import { lireMouvement, PAS, type Banque, type Mouvement } from '../src/personnages/mouvements';
import type { Pose } from '../src/personnages/couche';
import { peau, profondeur, type Corps } from './peau-calin';

const BRAS = new Set([7, 8, 9, 11, 12, 13]);
/** Une image posée : instant, nom du mouvement, os dans le monde (x, hauteur, z). */
export interface Posee { t: number; m: string; os: number[][] }
/** Chemin parcouru au sol (cm) par le point d'appui de chaque pied posé : tant que sa cheville ou l'avant du pied reste à moins de 1 cm de sa
 *  hauteur posée pendant 0,12 s au moins (un pied lancé qui frôle le sol n'est pas un appui) ; les 2 images du bord ne comptent pas.
 *  `vite` (m/s) : au-delà, le pied n'est pas posé, il passe en rasant le sol. */
export function glisse(E: Posee[], hz: number, vite = Infinity): { nb: number; moyen: number; max: number; ou: string; /** chaque appui : chemin, où */ tous: [number, string][] } {
  const os = [16, 17, 20, 21], bas = os.map(q => Math.min(...E.map(e => e.os[q][1]))), v: number[] = [], tous: [number, string][] = []; let ou = '', max = 0;
  for (const p of [0, 2]) { const pose = E.map((e, k) => [p, p + 1].some(a => e.os[os[a]][1] < bas[a] + 0.01 && (!k || Math.hypot(e.os[os[a]][0] - E[k - 1].os[os[a]][0], e.os[os[a]][2] - E[k - 1].os[os[a]][2]) * hz < vite)));
    for (let k = 0; k < E.length; k++) { if (!pose[k]) continue; let z = k; while (z + 1 < E.length && pose[z + 1]) z++;
      if (z - k >= 0.12 * hz) { let m = 0; for (let j = k + 3; j < z - 1; j++) m += 100 * Math.min(...[p, p + 1].map(a => Math.hypot(E[j].os[os[a]][0] - E[j - 1].os[os[a]][0], E[j].os[os[a]][2] - E[j - 1].os[os[a]][2]))); const la = `${E[k].m} ${E[k].t.toFixed(2)} a ${E[z].t.toFixed(2)}`; v.push(m); tous.push([m, la]); if (m > max) { max = m; ou = la; } }
      k = z; } }
  return { nb: v.length, moyen: v.reduce((a, x) => a + x, 0) / v.length, max, ou, tous };
}
/** Pour la personne i : combien (cm) sa main et son avant-bras gauches, puis les droits, entrent dans son corps, à la pose qu'on vient de poser (sonde b.J). */
export function brasDans(b: Banc, i: number): () => number[] {
  const { pos, bi, bw } = b.P.maillage(i), nv = pos.length / 3, dom = new Uint8Array(nv), ma: number[] = [], tri: number[] = [], vus = new Set<string>();
  for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
  b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return; const x = me.geometry.index!.array, D = me.geometry.drawRange, fin = Math.min(x.length, D.start + D.count); for (let k = D.start; k < fin; k += 3) if (![x[k], x[k + 1], x[k + 2]].some(v => BRAS.has(dom[v]))) tri.push(x[k], x[k + 1], x[k + 2]); });
  for (let s = 0; s < nv; s++) if ([8, 9, 12, 13].includes(dom[s])) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 40)).join(); if (!vus.has(k)) { vus.add(k); ma.push(s); } }
  const C = { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), i, m: new Float32Array(pos.length) } as unknown as Corps;
  return () => { peau(C, b.J, 0, 0, 0); const f = [0, 0]; for (const v of ma) { const c = dom[v] < 10 ? 0 : 1; f[c] = Math.max(f[c], 100 * profondeur(C.m[v * 3], C.m[v * 3 + 1], C.m[v * 3 + 2], C)[0]); } return f; };
}

/** Un bout du trajet : un mouvement joué `fois` fois à partir de `t0` s, d'une racine posée en (x, y) au cap h (mètres et radians du jeu, x et y pour une hanche de 1 m). */
export interface Bout { m: Mouvement; fois: number; t0: number; t1: number; x: number; y: number; h: number }
/** Mouvements mis bout à bout : chacun part de là où finit le précédent. */
export function enchainer(suite: [Mouvement, number][]): Bout[] {
  const r = new Float32Array(PAS), out: Bout[] = []; let t0 = 0, x = 0, y = 0, h = 0;
  for (const [m, fois] of suite) {
    const t1 = t0 + m.dur * fois; out.push({ m, fois, t0, t1, x, y, h });
    lireMouvement(m, m.dur, FS, PAS, r); const c = Math.cos(h), s = Math.sin(h), ax = r[FS] * fois, ay = -r[FS + 1] * fois;
    x += ax * c - ay * s; y += ax * s + ay * c; h += r[FS + 2]; t0 = t1;
  }
  return out;
}
export interface Trace { m: Mouvement; t: number; x: number; y: number; h: number }
const lu = new Float32Array(PAS);
/** Où en est la suite à `t` s, pour une hanche à `hanche` m : mouvement, instant dans ce mouvement, racine. */
export function suivre(suite: Bout[], t: number, hanche: number, out: Trace): Trace {
  let b = suite[0]; for (const q of suite) if (t >= q.t0) b = q;
  const dt = Math.max(0, Math.min(b.t1 - b.t0, t - b.t0)), tour = Math.min(b.fois - 1, Math.floor(dt / b.m.dur)), l = dt - tour * b.m.dur, d = b.m.data, N = (b.m.n - 1) * PAS + FS;
  lireMouvement(b.m, l, FS, PAS, lu);
  const ax = lu[FS] + tour * (d[N] - d[FS]), ay = -(lu[FS + 1] + tour * (d[N + 1] - d[FS + 1])), c = Math.cos(b.h), s = Math.sin(b.h);
  out.m = b.m; out.t = l; out.x = (b.x + ax * c - ay * s) * hanche; out.y = (b.y + ax * s + ay * c) * hanche; out.h = b.h + lu[FS + 2];
  return out;
}

// --- la séquence de l'essai T1471 (retirée du jeu par T1495) : elle mesure les clips mis bout à bout, sans le choix
const MARCHES = 3, COTES = 3;
// allure d'aujourd'hui : accélération du joueur et cap qui rejoint sa cible (shared/walker.ts)
const ACC = 4, CAP = 14;
/** La séquence de 20 s ; `fin` : où elle s'arrête (hanche de 1 m). */
export interface Sequence { suite: Bout[]; T: number; fin: Trace; tr: Trace; /** où il en était DV s plus tôt : sa vitesse */ av: Trace }
const DV = 1 / 30;
export function sequence(b: Banque): Sequence {
  const l: [Mouvement, number][] = [];
  for (let k = 0; k < COTES; k++) { l.push([b.h_depart, 1], [b.h_marche, MARCHES], [b.h_arret, 1]); if (k < COTES - 1) l.push([b.h_virage90_g, 1]); }
  const suite = enchainer(l), T = suite[suite.length - 1].t1, vide = (): Trace => ({ m: b.h_depart, t: 0, x: 0, y: 0, h: 0 });
  return { suite, T, fin: suivre(suite, T, 1, vide()), tr: vide(), av: vide() };
}

/** Témoin : l'allure d'aujourd'hui entre les mêmes départs, aux mêmes instants de départ et de virage. Il va tout droit d'un départ au suivant
 *  (le virage capturé déplace la racine de quelques centimètres), arrive un peu avant, puis attend. Rend la vitesse. */
function allureActuelle({ suite, T, fin, tr }: Sequence, t: number, hanche: number): number {
  let d = 0; for (let k = 4; k < suite.length; k += 4) if (t >= suite[k].t0) d = k;
  const dep = suite[d], m = suite[d + 1].m, suivant = suite[d + 4], but = suivant ?? fin, apres = suite[d + 8] ?? fin, tourne = suite[d + 3]?.t0 ?? T;
  const vit = (m.data[(m.n - 1) * PAS + FS] - m.data[FS]) / m.dur * hanche, h = Math.atan2(but.y - dep.y, but.x - dep.x);
  const h1 = suivant ? Math.atan2(apres.y - but.y, apres.x - but.x) : fin.h + Math.atan2(suite[4].y, suite[4].x), e = Math.atan2(Math.sin(h1 - h), Math.cos(h1 - h));
  const D = hypot(but.x - dep.x, but.y - dep.y) * hanche, ta = vit / ACC, tv = (D - vit * ta) / vit, u = Math.max(0, t - dep.t0);
  const s = u < ta ? ACC * u * u / 2 : u < ta + tv ? vit * ta / 2 + vit * (u - ta) : D - ACC * Math.max(0, 2 * ta + tv - u) ** 2 / 2;
  tr.x = dep.x * hanche + s * Math.cos(h); tr.y = dep.y * hanche + s * Math.sin(h); tr.h = h + (t > tourne ? e * (1 - Math.exp(-CAP * (t - tourne))) : 0);
  return u < ta ? ACC * u : u < ta + tv ? vit : Math.max(0, ACC * (2 * ta + tv - u));
}

/** La pose à `t` s (avant 0 et après T : debout), autour du point de départ, pour une hanche à `hanche` m ; `actuel` : le témoin. */
export function poserSequence(S: Sequence, t: number, hanche: number, actuel: boolean, q: Pose): void {
  const { tr, av } = S;
  q.phase = 0; q.near = true; q.sobre = true;
  if (actuel) q.speed = allureActuelle(S, t, hanche);
  else {
    // la vitesse donnée est celle de la racine, comme partout dans le jeu : une vitesse écrite par mouvement gardait 0,7 m/s à la fin de
    // l'arrêt, et l'allure revenait un tiers de seconde dans des jambes déjà debout (pied qui glissait de 8 cm)
    suivre(S.suite, t - DV, hanche, av); suivre(S.suite, t, hanche, tr); q.speed = hypot(tr.x - av.x, tr.y - av.y) / DV;
    if (t >= 0 && t < S.T) { q.mvt = tr.m; q.mvtT = tr.t; }
  }
  q.x = tr.x; q.y = tr.y; q.h = tr.h;
}
