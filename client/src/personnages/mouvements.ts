// Mouvements capturés avec leur trace (T1471 ; T1494 : la banque, homme et femme) : départs, arrêts, marches, virages et attentes de Microsoft
// Rocketbox (MIT), portés sur nos 22 os par tools/anim/mouvements.mjs et lus dans le paquet facultatif (tex/m2-mouvements.txt). Contrairement aux clips de la page, un
// mouvement dit aussi où va la racine (place et cap) : à qui le joue d'avancer de ce que la capture avance, sinon les pieds glissent.
// La couche ne fait rien sans `Pose.mvt`. Avec, le clip remplace l'allure, les bras et la démarche ; le raccord (raccord.ts) fond chaque
// changement de mouvement, l'appui (pieds.ts) tient les pieds posés, et l'aplomb et l'inclinaison en virage se taisent : la capture les a.
import { hypot } from '@shared/maths';
import { unpackBlob, type Seg } from '../blob';
import { FS, NB } from './squelette';
import { ORDRE, type FabriqueCouche, type Pose } from './couche';

/** Un mouvement : n images sur `dur` s (la dernière d'une boucle est la première) ; `data` : par image, un clip (FS), puis place (x, z) et cap de la racine. */
export interface Mouvement extends Fiche { rang: number; data: Float32Array }
/** Par nom (« h_marche_vive ») : sexe, puis ce que fait le clip ; « _g », « _d » : vers la gauche, la droite ; « _m » : le même sur l'autre pied. */
export type Banque = Record<string, Mouvement>;
/** L'index, écrit avec le clip et mesuré sur lui. Repère du jeu au départ du clip : x devant, y à gauche ; longueurs en hauteurs de hanche.
 *  Phase du pas, la même pour tous : 0 à l'image 0 de la marche neutre (pied droit posé, pied gauche qui part), 1 par foulée. Une marche
 *  commence à la phase 0 : à l'instant t elle est à la phase t / dur. */
export interface Fiche {
  nom: string; famille: 'depart' | 'arret' | 'marche' | 'virage' | 'attente'; sexe: 'h' | 'f'; n: number; dur: number; boucle: boolean;
  /** déplacement de la racine */ avance: [number, number]; /** cap gagné, degrés, à gauche positif */ tourne: number;
  /** vitesse de la racine au début, en moyenne (en ligne droite), à la fin, hauteurs de hanche par seconde */ vit: [number, number, number];
  /** secondes où chaque pied est posé, gauche puis droit */ appuis: [Appuis, Appuis]; debut: Extremite; fin: Extremite;
}
type Appuis = [number, number][];
/** Un bout de clip : debout ou en marche (à quelle phase), et les chevilles autour de la racine, gauche puis droite. */
interface Extremite { pose: 'debout' | 'marche'; phase?: number; pieds: [[number, number], [number, number]] }
export const PAS = FS + 3, LU = 73;

/** Texte du fichier → mouvements : une ligne JSON, puis le bloc compact. */
export function lireBanque(texte: string): Banque {
  const j = texte.indexOf('\n'), { clips, miroirs, segs, taille } = JSON.parse(texte.slice(0, j)) as { clips: Fiche[]; miroirs: { nom: string; de: string }[]; segs: Seg[]; taille: number };
  const brut = new Int16Array(unpackBlob(texte.slice(j + 1), segs, taille)), out: Banque = {}; let a = 0;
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
    out[c.nom] = { ...c, rang, data };
  });
  miroirs.forEach(({ nom, de }, k) => { out[nom] = miroir(out[de], nom, clips.length + k); });
  return out;
}

/** Le même mouvement, gauche et droite échangées (il part, ou s'arrête, sur l'autre pied) : rien de plus dans le fichier. */
function miroir(m: Mouvement, nom: string, rang: number): Mouvement {
  const data = new Float32Array(m.data.length), autre = (b: number) => (b < 6 ? b : b < 14 ? (b < 10 ? b + 4 : b - 4) : b < 18 ? b + 4 : b - 4);
  for (let o = 0; o < data.length; o += PAS) {
    for (let b = 0; b < NB; b++) for (let j = 0; j < 4; j++) data[o + b * 4 + j] = (j < 2 ? -1 : 1) * m.data[o + autre(b) * 4 + j];
    // bassin (x, y, z), garde, racine (x, z), cap : le côté et le cap changent de signe
    for (let j = 0; j < 7; j++) data[o + NB * 4 + j] = (j === 2 || j > 4 ? -1 : 1) * m.data[o + NB * 4 + j];
  }
  const bout = (b: Extremite): Extremite => ({ ...b, ...(b.phase === undefined ? {} : { phase: (b.phase + 0.5) % 1 }), pieds: [[b.pieds[1][0], -b.pieds[1][1]], [b.pieds[0][0], -b.pieds[0][1]]] });
  return { ...m, nom, rang, data, avance: [m.avance[0], -m.avance[1]], tourne: -m.tourne, appuis: [m.appuis[1], m.appuis[0]], debut: bout(m.debut), fin: bout(m.fin) };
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

// --- la séquence d'essai (drapeau : jeu/mouvements.ts), ici pour que l'essai la pose comme le jeu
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
