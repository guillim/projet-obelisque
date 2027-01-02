// Mouvements capturés avec leur trace (T1471 ; T1494 : la banque, homme et femme) : départs, arrêts, marches, virages et attentes de Microsoft
// Rocketbox (MIT), portés sur nos 22 os par tools/anim/mouvements.mjs et lus dans le paquet facultatif (tex/m2-mouvements.txt). Contrairement aux clips de la page, un
// mouvement dit aussi où va la racine (place et cap) : à qui le joue d'avancer de ce que la capture avance, sinon les pieds glissent.
// La couche ne fait rien sans `Pose.mvt`. Avec, le clip remplace l'allure, les bras et la démarche ; le raccord (raccord.ts) fond chaque
// changement de mouvement, l'appui (pieds.ts) tient les pieds posés, et l'aplomb et l'inclinaison en virage se taisent : la capture les a.
import { unpackBlob, type Seg } from '../blob';
import { FS, NB } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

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

/** Texte du fichier → mouvements : une ligne JSON, puis le bloc compact. Une étape par clip : le jeu en fait quelques-unes par image. */
export function* lireParClip(texte: string): Generator<void, Banque> {
  const j = texte.indexOf('\n'), { clips, miroirs, segs, taille } = JSON.parse(texte.slice(0, j)) as { clips: Fiche[]; miroirs: { nom: string; de: string }[]; segs: Seg[]; taille: number };
  const brut = new Int16Array(unpackBlob(texte.slice(j + 1), segs, taille)), out: Banque = {}; let a = 0;
  for (let rang = 0; rang < clips.length; rang++) {
    const c = clips[rang]; yield;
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
  }
  miroirs.forEach(({ nom, de }, k) => { out[nom] = miroir(out[de], nom, clips.length + k); });
  return out;
}
export function lireBanque(texte: string): Banque { const e = lireParClip(texte); for (;;) { const r = e.next(); if (r.done) return r.value; } }

/** Le même mouvement, gauche et droite échangées (il part, ou s'arrête, sur l'autre pied) : rien de plus dans le fichier. */
export function miroir(m: Mouvement, nom: string, rang: number): Mouvement {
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

// de la cheville à la ligne médiane du corps, au moins, en attente (m)
const ECART = 0.065;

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
      // en attente, ils en font (un virage les laissait croisés ou serrés) ; après APLOMB, qui repencherait un corps déjà d'aplomb dans la capture
      { ordre: ORDRE.APLOMB + 0.5, run(c) { if (c.q.mvt?.famille === 'attente') { c.move = 0; c.ecart = ECART * c.ex; c.pas = 0.015 * c.ex; } } },
    ],
  };
};
