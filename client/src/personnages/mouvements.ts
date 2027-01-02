// Mouvements capturés avec leur trace (T1471, essai) : départ, marche, virage à 90° et arrêt de Microsoft Rocketbox (MIT), portés sur nos
// 22 os par tools/anim/mouvements.mjs et lus dans le paquet facultatif (tex/m1-h1-mouvements.txt). Contrairement aux clips de la page, un
// mouvement dit aussi où va la racine (place et cap) : à qui le joue d'avancer de ce que la capture avance, sinon les pieds glissent.
// La couche ne fait rien sans `Pose.mvt`. Avec, le clip remplace l'allure, les bras et la démarche ; le raccord (raccord.ts) fond chaque
// changement de mouvement, l'appui (pieds.ts) tient les pieds posés, et l'aplomb et l'inclinaison en virage se taisent : la capture les a.
import { unpackBlob, type Seg } from '../blob';
import { FS, NB } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

/** Un mouvement : n images sur `dur` s (la dernière d'une boucle est la première) ; `data` : par image, un clip (FS), puis place (x, z) et cap de la racine. */
export interface Mouvement { nom: string; rang: number; n: number; dur: number; boucle: boolean; data: Float32Array }
export interface Banque { depart: Mouvement; marche: Mouvement; virage: Mouvement; arret: Mouvement }
export const PAS = FS + 3, LU = 73;

/** Texte du fichier → mouvements : une ligne JSON, puis le bloc compact. */
export function lireBanque(texte: string): Banque {
  const j = texte.indexOf('\n'), { clips, segs, taille } = JSON.parse(texte.slice(0, j)) as { clips: { nom: keyof Banque; n: number; dur: number; boucle: boolean }[]; segs: Seg[]; taille: number };
  const brut = new Int16Array(unpackBlob(texte.slice(j + 1), segs, taille)), out = {} as Banque; let a = 0;
  clips.forEach((c, rang) => {
    const data = new Float32Array(c.n * PAS);
    for (let f = 0; f < c.n; f++, a += LU) {
      const o = f * PAS;
      for (let b = 0; b < NB; b++) {
        const k = o + b * 4, x = brut[a + b * 3] / 32767, y = brut[a + b * 3 + 1] / 32767, z = brut[a + b * 3 + 2] / 32767; let w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)), s = 1;
        // du même côté que l'image d'avant : l'interpolation passe d'une image à l'autre sans retourner l'os
        if (f > 0 && x * data[k - PAS] + y * data[k - PAS + 1] + z * data[k - PAS + 2] + w * data[k - PAS + 3] < 0) { s = -1; w = -w; }
        data[k] = x * s; data[k + 1] = y * s; data[k + 2] = z * s; data[k + 3] = w;
      }
      for (let k = 0; k < 7; k++) data[o + NB * 4 + k] = brut[a + NB * 3 + k] / (k < 4 ? 20000 : 10000);
    }
    out[c.nom] = { nom: c.nom, rang, n: c.n, dur: c.dur, boucle: c.boucle, data };
  });
  return out;
}

/** Valeurs de..a du mouvement à `t` s (arrêté à ses bouts) dans `out`, par une courbe qui passe par chaque image : à 15 images par seconde, une
 *  interpolation droite couperait la trajectoire du pied lancé (écarts mesurés : tools/anim/mouvements.mjs). */
export function lireMouvement(m: Mouvement, t: number, de: number, a: number, out: Float32Array): void {
  const f = Math.max(0, Math.min(1, t / m.dur)) * (m.n - 1), i = Math.min(m.n - 2, Math.floor(f)), u = f - i, d = m.data, N = m.n - 1;
  // voisines : au bord d'une boucle, l'image d'avant ou d'après ; ailleurs, la tangente du bord est celle du premier pas
  const o1 = i * PAS, o2 = o1 + PAS, av = i > 0 || m.boucle, ap = i < N - 1 || m.boucle, o0 = (i > 0 ? i - 1 : N - 1) * PAS, o3 = (i < N - 1 ? i + 2 : 1) * PAS;
  const u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = u3 - u2, k2 = 3 * u2 - 2 * u3;
  for (let k = de; k < a; k++) {
    const p1 = d[o1 + k], p2 = d[o2 + k]; let p0 = av ? d[o0 + k] : 2 * p1 - p2, p3 = ap ? d[o3 + k] : 2 * p2 - p1;
    if (k < NB * 4) {
      // au raccord d'une boucle l'os peut être écrit de l'autre côté
      if (i === 0 && av && p0 * p1 < 0 && Math.abs(p0 - p1) > Math.abs(p0 + p1)) p0 = -p0;
      if (i === N - 1 && ap && p3 * p2 < 0 && Math.abs(p3 - p2) > Math.abs(p3 + p2)) p3 = -p3;
    } else if (k >= FS && m.boucle) {
      // la racine avance : d'un tour à l'autre, elle repart de là où elle est
      const tour = d[N * PAS + k] - d[k]; if (i === 0) p0 -= tour; if (i === N - 1) p3 += tour;
    }
    out[k] = p1 + (p2 - p1) * k2 + 0.5 * ((p2 - p0) * h1 + (p3 - p1) * h2);
  }
}

export const mouvements: FabriqueCouche = k => {
  const { mix, Q } = k, lu = new Float32Array(PAS);
  return {
    etat: [],
    etapes: [
      { ordre: ORDRE.DEMARCHE + 0.8, run(c) {
        const { mvt, mvtT = 0 } = c.q; if (!mvt) return;
        lireMouvement(mvt, mvtT, 0, FS, lu);
        // à cet endroit la pose de l'allure est déjà dans Q (NORMALISE) ; le bassin et la garde des pieds se lisent plus tard, dans mix
        for (let b = 0; b < NB; b++) Q[b].set(lu[b * 4], lu[b * 4 + 1], lu[b * 4 + 2], lu[b * 4 + 3]).normalize();
        for (let j = NB * 4; j < FS; j++) mix.acc[j] = lu[j];
        c.move = 0;
      } },
      // l'inclinaison du virage ne vient pas s'ajouter à celle de la capture ; en mouvement, les pieds vont au clip sans petits pas de rattrapage
      { ordre: ORDRE.VIRAGE + 0.5, run(c) { if (c.q.mvt) { c.lean = c.pitch = c.rk = 0; c.move = 1; } } },
    ],
  };
};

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
