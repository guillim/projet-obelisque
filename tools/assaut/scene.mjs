// Décor de l'Assaut (T1433) : assemblage. La carte (shared/assaut/carte.ts) dit où ; les modules disent comment.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { BOITES } from '../../shared/assaut/carte.ts';
import { Scene } from './fabrique.mjs';
import * as C from './cour.mjs';
import { murs, sols } from './dehors.mjs';
import { dome } from './dome.mjs';
import { chantier } from './chantier.mjs';
import { habillage } from './habillage.mjs';

const { PAS, EGOUT, FAITE } = C;
/** Une œuvre réduite du dépôt (tools/lieux/commun/figures) : rend une fonction qui la pose, tournée vers `cap`, à la hauteur `H`. */
export function oeuvre(nom, niveau = 0) {
  const d = JSON.parse(readFileSync(new URL(`../lieux/commun/figures/invalides-${nom}.json`, import.meta.url))).niveaux[niveau], lu = (k, T) => { const q = inflateSync(Buffer.from(d[k], 'base64')); return new T(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); };
  const p = Float64Array.from(lu('p', Int16Array), v => v * d.pas), i = lu('i', Uint16Array); let haut = 0, bas = 1e9; for (let k = 2; k < p.length; k += 3) { haut = Math.max(haut, p[k]); bas = Math.min(bas, p[k]); }
  return (m, x, y, z, cap, H) => { const e = H / (haut - bas), c = Math.cos(cap) * e, s = Math.sin(cap) * e, q = new Float64Array(p.length); for (let k = 0; k < p.length; k += 3) { q[k] = x + p[k] * c - p[k + 1] * s; q[k + 1] = y + p[k] * s + p[k + 1] * c; q[k + 2] = z + (p[k + 2] - bas) * e; } m.maillage(q, i); };
}
export function construire() {
  const S = new Scene(); sols(S); cour(S); murs(S); dome(S); chantier(S, BOITES, oeuvre('minerve')); habillage(S); return S;
}
function cour(S) {
  const T = C.travee(S, 'travee'), P = C.pilier(S), L = C.lucarne(S), pot = C.potafeu(S), ch = C.cheminee(S), la = C.lanterne(S), V = C.voute(S, 'voute', 4.2, PAS), Vc = C.voute(S, 'voute-coin', 4.2, 4.2, 7), S0 = C.grandeBaie(S, 'baie-porche', 3), S1 = C.grandeBaie(S, 'baie-eglise');
  const lampe = (x, y) => { S.poser(la, x, y); S.lampes.push({ p: [x, y, 3.2], e: 3, c: [1, 0.72, 0.42] }); };
  for (const s of [-1, 1]) {
    const cap = -s * Math.PI / 2; for (let k = -9; k < 9; k++) { const y = (k + 0.5) * PAS; S.poser(T, s * 26, y, 0, cap); S.poser(V, s * 28.9, y); if (k % 3 === 0) lampe(s * 28.9, y); }
    for (let k = -9; k <= 9; k++) { S.poser(P, s * 26.4, k * PAS); if (Math.abs(k) < 9) S.poser(k % 2 ? pot : L, s * (k % 2 ? 26.15 : 26.1), k * PAS, EGOUT + 0.1, cap); }
    for (const k of [-6, -1, 5]) S.poser(ch, s * (26 + C.RECUL), (k + 0.3) * PAS, FAITE - 0.6, Math.PI / 2);
    for (let k = -6; k <= 6; k++) if (k !== -1 && !(s < 0 && k === 0)) S.poser(P, k * PAS, s * 36.4);
    for (let k = -6; k < 6; k++) { const x = (k + 0.5) * PAS; if (k !== -2 && k !== -1 && !(s < 0 && k === 0)) S.poser(V, x, s * 38.9, 0, Math.PI / 2); if (k !== -2 && k !== -1 && !(s < 0 && k === 0)) S.poser(T, x, s * 36, 0, s > 0 ? 0 : Math.PI); if ((k + 6) % 3 === 1) lampe(x, s * 38.9); }
    for (const q of [s < 0 ? S0 : S1, (s < 0 ? S0 : S1).voute]) S.poser(q, s < 0 ? -PAS / 2 : -PAS, s * 36, 0, s > 0 ? 0 : Math.PI);
    for (let k = -5; k <= 5; k++) if (s < 0 || Math.abs(k) > 1) S.poser(k % 2 ? pot : L, k * PAS, s * (k % 2 ? 36.15 : 36.1), EGOUT + 0.1, s > 0 ? 0 : Math.PI);
    for (const t of [-1, 1]) { S.poser(Vc, t * 28.9, s * 38.9); S.poser(V, t * 28.9, s * 35.725, 0, 0, { e: [1, 2.15 / PAS, 1] }); S.poser(V, t * 24.95, s * 38.9, 0, Math.PI / 2, { e: [1, 3.7 / PAS, 1] }); lampe(t * 28.9, s * 38.9); }
  }
  const a = C.angle(S, 'angle-a', 2.9, 1.35), b = C.angle(S, 'angle-b', 1.35, 2.9);
  S.poser(a, 26, 36, 0, 0); S.poser(a, -26, -36, 0, Math.PI); S.poser(b, -26, 36, 0, Math.PI / 2); S.poser(b, 26, -36, 0, -Math.PI / 2);
  C.portail(S, oeuvre('roi')); S.poser(S.modeles.at(-1), 0, 36);
}
