// Squelette et clips des personnages (T59b, tiré de people.ts) : 22 os de MakeHuman, clips CC0 recalés hors ligne (tools/anim)
// et décodés ici, mélange pondéré de clips, petites fonctions partagées par les couches de pose.
import * as THREE from 'three';
import { META } from '../humans-data';
import { ANIM, ANIM_BIN } from '../anim-data';
import { MARCHE, MARCHE_BIN } from './marche-data';
import { unpackBlob, type Seg } from '../blob';

export const NB = META.bones.length, B = Object.fromEntries(META.bones.map((n, i) => [n, i])) as Record<string, number>;
// Clips : par image, 22 quaternions puis bassin (x, y, z, en hauteurs de hanche) et garde au sol du pied le plus bas
export interface Clip { n: number; dur: number; loop: boolean; speed: number; data: Float32Array }
export const FS = NB * 4 + 4;
export const CLIPS: Record<string, Clip> = (() => {
  const out: Record<string, Clip> = {};
  const lire = (i16: Int16Array, m: { name: string; n: number; dur: number; loop: boolean; speed: number; off: number }) => {
    const data = new Float32Array(m.n * FS);
    for (let f = 0; f < m.n; f++) {
      const a = m.off + f * ANIM.stride, o = f * FS;
      for (let b = 0; b < NB; b++) { const x = i16[a + b * 3] / 32767, y = i16[a + b * 3 + 1] / 32767, z = i16[a + b * 3 + 2] / 32767; data[o + b * 4] = x; data[o + b * 4 + 1] = y; data[o + b * 4 + 2] = z; data[o + b * 4 + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); }
      for (let k = 0; k < 4; k++) data[o + NB * 4 + k] = i16[a + NB * 3 + k] / 20000;
    }
    out[m.name] = { n: m.n, dur: m.dur, loop: m.loop, speed: m.speed, data };
  };
  const base = new Int16Array(unpackBlob(ANIM_BIN, ANIM.blob.segs, ANIM.blob.size)), marche = new Int16Array(unpackBlob(MARCHE_BIN, MARCHE.segs as Seg[], MARCHE.taille));
  for (const m of ANIM.clips) lire(base, m);
  for (const m of MARCHE.clips) lire(marche, { ...m, name: 'marche_' + m.name, loop: true });
  return out;
})();
/** Clip vu dans un miroir (gauche ↔ droite, T73) : un maintien de plus sans un octet de page. Plan sagittal : (x, y, z, w) → (−x, −y, z, w), os gauches et droits échangés. */
export function miroir(cl: Clip): Clip {
  const data = new Float32Array(cl.data.length), opp = META.bones.map(nm => B[nm.replace(/_([lr])$/, (_, s) => (s === 'l' ? '_r' : '_l'))]), o4 = NB * 4;
  for (let f = 0; f < cl.n; f++) {
    const o = f * FS;
    for (let b = 0; b < NB; b++) { const s = o + opp[b] * 4, d = o + b * 4; data[d] = -cl.data[s]; data[d + 1] = -cl.data[s + 1]; data[d + 2] = cl.data[s + 2]; data[d + 3] = cl.data[s + 3]; }
    data[o + o4] = cl.data[o + o4]; data[o + o4 + 1] = cl.data[o + o4 + 1]; data[o + o4 + 2] = -cl.data[o + o4 + 2]; data[o + o4 + 3] = cl.data[o + o4 + 3];
  }
  return { ...cl, data };
}
/** T1220 : le bras droit des clips d'origine est vrillé (avant-bras de 20°, main de 40° de plus que le gauche, d'un bout à l'autre de la foulée).
 *  À la course, deux bras qui font la même chose à une demi-foulée d'écart : le droit reprend le gauche, dans le miroir. */
function brasDroit(cl: Clip): void {
  const mi = miroir(cl).data, d = cl.data, demi = cl.n / 2;
  for (let f = 0; f < cl.n; f++) for (const os of ['clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r']) { const s = ((f + demi) % cl.n) * FS + B[os] * 4, o = f * FS + B[os] * 4; for (let k = 0; k < 4; k++) d[o + k] = mi[s + k]; }
}
brasDroit(CLIPS.trot); brasDroit(CLIPS.course);
/** Marches capturées (T1121), homme puis femme : une boucle de FOULEES foulées différentes ; `dur` et `speed` sont ceux d'une foulée. */
export const MARCHES = [CLIPS.marche_h, CLIPS.marche_f], FOULEES = MARCHE.clips[0].foulees;
// Boucles du concert (T24) : balancement, mains qui frappent, bras levés, chanteuse au micro (une mesure, deux pour la chanteuse)
export const LOOP_SWAY = 0, LOOP_CLAP = 1, LOOP_ARMS = 2, LOOP_SING = 3;
export const LOOPC = [CLIPS.foule_balance, CLIPS.foule_tape, CLIPS.foule_bras, CLIPS.chanteur];

// Os du haut du corps : ceux qui jouent le geste même quand les jambes marchent
export const UPPER = META.bones.map(nm => /spine|neck|head|clav|arm|hand/.test(nm) ? 1 : 0);
// Os et ses descendants (pour courber la colonne autour d'une vertèbre, pencher le buste ou la tête)
export const SUB = META.bones.map((_, b) => META.bones.map((_, k) => k).filter(k => { for (let a = k; a >= 0; a = a ? META.parent[a] : -1) if (a === b) return true; return false; }));
/** Tourne l'os b et tout ce qu'il porte ; boucle par rang (B452) : aucun itérateur créé, ces gestes passent plusieurs fois par personne et par image. */
export function tourner(Q: THREE.Quaternion[], b: number, q: THREE.Quaternion): void { const s = SUB[b]; for (let k = 0; k < s.length; k++) Q[s[k]].premultiply(q); }
export const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
const e = new THREE.Euler();
export const eul = (out: THREE.Quaternion, rx: number, ry: number, rz: number) => out.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
export const sstep = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Mélange de clips : somme pondérée des rotations (même hémisphère), du bassin et de la garde au sol, dans acc ; sample() : une image d'un clip non bouclé (geste), interpolée, dans ab. */
export interface Melange { acc: Float32Array; ab: Float32Array; wsum: number; add(cl: Clip, f: number, w: number): void; sample(cl: Clip, f: number): void }
export function creerMelange(): Melange {
  const acc = new Float32Array(FS), ab = new Float32Array(FS);
  const m: Melange = { acc, ab, wsum: 0,
    add(cl, f, w) {
      if (w < 0.002) return;
      let i0 = Math.floor(f), fr = f - i0, i1 = i0 + 1;
      if (cl.loop) { i0 = ((i0 % cl.n) + cl.n) % cl.n; i1 = (i0 + 1) % cl.n; } else if (i0 >= cl.n - 1) { i0 = i1 = cl.n - 1; fr = 0; } else if (i0 < 0) { i0 = i1 = 0; fr = 0; }
      const d = cl.data, o0 = i0 * FS, o1 = i1 * FS;
      for (let k = 0; k < NB * 4; k += 4) {
        const x0 = d[o0 + k], y0 = d[o0 + k + 1], z0 = d[o0 + k + 2], w0 = d[o0 + k + 3]; let x1 = d[o1 + k], y1 = d[o1 + k + 1], z1 = d[o1 + k + 2], w1 = d[o1 + k + 3];
        if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
        const x = x0 + (x1 - x0) * fr, y = y0 + (y1 - y0) * fr, z = z0 + (z1 - z0) * fr, ww = w0 + (w1 - w0) * fr;
        const s = m.wsum > 0 && x * acc[k] + y * acc[k + 1] + z * acc[k + 2] + ww * acc[k + 3] < 0 ? -w : w;
        acc[k] += x * s; acc[k + 1] += y * s; acc[k + 2] += z * s; acc[k + 3] += ww * s;
      }
      for (let k = NB * 4; k < FS; k++) acc[k] += (d[o0 + k] + (d[o1 + k] - d[o0 + k]) * fr) * w;
      m.wsum += w;
    },
    sample(cl, f) {
      const i0 = Math.max(0, Math.min(cl.n - 1, Math.floor(f))), i1 = Math.min(cl.n - 1, i0 + 1), fr = Math.max(0, Math.min(1, f - i0)), d = cl.data, o0 = i0 * FS, o1 = i1 * FS;
      for (let k = 0; k < NB * 4; k += 4) {
        const sg = d[o0 + k] * d[o1 + k] + d[o0 + k + 1] * d[o1 + k + 1] + d[o0 + k + 2] * d[o1 + k + 2] + d[o0 + k + 3] * d[o1 + k + 3] < 0 ? -1 : 1;
        for (let c = 0; c < 4; c++) ab[k + c] = d[o0 + k + c] + (d[o1 + k + c] * sg - d[o0 + k + c]) * fr;
      }
      for (let k = NB * 4; k < FS; k++) ab[k] = d[o0 + k] + (d[o1 + k] - d[o0 + k]) * fr;
    },
  };
  return m;
}
