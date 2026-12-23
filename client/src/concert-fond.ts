// Toile de fond de la scène du concert (T92) : une affiche originale dessinée en triangles à couleurs de sommets, fusionnée
// avec la scène dans le matériau partagé vcMetal (classe MAT.ecran : mate, éclairée par la place et un peu par elle-même,
// davantage la nuit). Aucune texture, aucun appel de dessin, aucun texte, aucune marque : un soleil d'été dans les anneaux
// de sa lueur (pas de rayons : des bandes concentriques, de l'ambre au prune), l'obélisque en silhouette devant les toits,
// trois vagues. Composition décentrée : la chanteuse, au milieu, ne cache ni le soleil ni l'obélisque.
// Les aplats sont posés en couches écartées de `TOILE.pas` (14 mm). Calcul, non mesuré sur téléphone : avec un tampon de
// profondeur de 24 bits et un plan proche à 0,5 m, deux surfaces se confondent sous d² / (0,5 × 2²⁴) m d'écart, soit 11 mm
// à 305 m, le point de la place le plus éloigné de la scène (revue : un écart de 4 mm scintillait à 190 m, la formule donne 4,3).
import * as THREE from 'three';
import { MAT } from './ornements';
import { PORTIQUE } from '@shared/concert';

/** Dimensions de la toile (m) : largeur entre les tours du portique, hauteur au-dessus du plateau ; `pas` : écart entre deux couches. */
export const TOILE = { l: PORTIQUE.toile[0], h: PORTIQUE.toile[1], pas: 0.014 };
type Pt = [u: number, v: number];
type Teinte = [number, number, number];

const lin = (hex: number): Teinte => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const entre = (a: Teinte, b: Teinte, t: number): Teinte => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/**
 * Géométrie de la toile, face vers +y de la simulation (le public) : (u, v) de la toile va en (x0 + u, z0 + v), la couche k
 * à y + k × `TOILE.pas`. Couleurs RGBA de vcMetal (A = MAT.ecran), prête pour `mparts` (couleur < 0).
 */
export function toileDeFond(x0: number, y: number, z0: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], { l: L, h: H, pas: PAS } = TOILE;
  let couche = 0;
  // Triangle de la couche courante ; l'ordre des sommets est remis pour que la face regarde le public (normale -z du rendu).
  const tri = (a: Pt, b: Pt, c: Pt, ca: Teinte, cb: Teinte, cc: Teinte) => {
    const aire = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(aire) < 1e-7) return;
    const z = -(y + couche * PAS), o: [Pt, Teinte][] = aire > 0 ? [[a, ca], [c, cc], [b, cb]] : [[a, ca], [b, cb], [c, cc]];
    for (const [p, t] of o) { pos.push(x0 + p[0], z0 + p[1], z); col.push(t[0], t[1], t[2], MAT.ecran); }
  };
  const quad = (a: Pt, b: Pt, c: Pt, d: Pt, ca: Teinte, cb: Teinte, cc: Teinte, cd: Teinte) => { tri(a, b, c, ca, cb, cc); tri(a, c, d, ca, cc, cd); };
  const poly = (pts: Pt[], t: Teinte) => { for (let i = 1; i < pts.length - 1; i++) tri(pts[0], pts[i], pts[i + 1], t, t, t); };
  const rect = (u0: number, v0: number, u1: number, v1: number, t: Teinte) => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], t);

  // --- Couche 0 : la lueur du soleil en bandes concentriques, de l'ambre près du disque au prune dans les coins ; chaque bande
  // s'assombrit un peu vers son bord extérieur. Pas de rayons (revue : seize rayons autour d'un disque rappelaient un pavillon de guerre). ---
  const C: Pt = [5.75, 3.0], TRANCHES = 64;
  const BANDES: [r: number, t: Teinte][] = [[0, lin(0xf0b260)], [2.15, lin(0xe58a58)], [3.05, lin(0xcc5f6a)], [4.0, lin(0xa24a78)], [5.0, lin(0x7a4182)], [99, lin(0x5f3676)]];
  // distance du centre au bord de la toile dans la direction a
  const bord = (a: number) => { const dx = Math.cos(a), dy = Math.sin(a);
    return Math.min(dx > 1e-9 ? (L - C[0]) / dx : dx < -1e-9 ? -C[0] / dx : Infinity, dy > 1e-9 ? (H - C[1]) / dy : dy < -1e-9 ? -C[1] / dy : Infinity); };
  const coins = [[0, 0], [L, 0], [L, H], [0, H]].map(([u, v]) => (Math.atan2(v - C[1], u - C[0]) + 2 * Math.PI) % (2 * Math.PI));
  const pasA = 2 * Math.PI / TRANCHES, pt = (a: number, r: number): Pt => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r];
  for (let k = 0; k < TRANCHES; k++) {
    const a0 = k * pasA, a1 = a0 + pasA;
    // les coins de la toile coupent la tranche qui les contient : le bord reste droit
    const coupes = [a0, ...coins.filter(c => c > a0 + 1e-6 && c < a1 - 1e-6).sort((p, q) => p - q), a1];
    for (let j = 0; j + 1 < coupes.length; j++) {
      const b0 = coupes[j], b1 = coupes[j + 1], d0 = bord(b0), d1 = bord(b1);
      for (let n = 0; n + 1 < BANDES.length; n++) {
        const [ri, t] = BANDES[n], re = BANDES[n + 1][0], te = entre(t, BANDES[n + 1][1], 0.3);
        quad(pt(b0, Math.min(ri, d0)), pt(b0, Math.min(re, d0)), pt(b1, Math.min(re, d1)), pt(b1, Math.min(ri, d1)), t, te, te, t);
      }
    }
  }
  // --- Couches 1 et 2 : halo en anneau puis disque du soleil (or pâle au cœur) ---
  const SEG = 40, cercle = (r: number, i: number): Pt => [C[0] + Math.cos(i / SEG * 2 * Math.PI) * r, C[1] + Math.sin(i / SEG * 2 * Math.PI) * r];
  couche = 1;
  { const t = lin(0xf3c27a); for (let i = 0; i < SEG; i++) quad(cercle(1.62, i), cercle(1.84, i), cercle(1.84, i + 1), cercle(1.62, i + 1), t, t, t, t); }
  couche = 2;
  { const coeur = lin(0xf6dc9c), rive = lin(0xf0b858); for (let i = 0; i < SEG; i++) tri(C, cercle(1.3, i), cercle(1.3, i + 1), coeur, rive, rive); }
  // --- Couche 3 : toits de Paris en silhouette (combles, cheminées), d'un bord à l'autre ---
  couche = 3;
  { const toit = lin(0x4a2c62), HZ = 1.2; let u = 0, g = 7;
    const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    while (u < L) {
      const w = Math.min(0.55 + alea() * 0.75, L - u), h = HZ + 0.22 + alea() * 0.5, pan = Math.min(0.12, w / 4);
      poly([[u, 0], [u + w, 0], [u + w, h - 0.16], [u + w - pan, h], [u + pan, h], [u, h - 0.16]], toit);
      if (w > 0.7) { const cu = u + pan + alea() * (w - 2 * pan - 0.14); rect(cu, h, cu + 0.12, h + 0.2, toit); }
      u += w;
    } }
  // --- Couche 4 : l'obélisque sur son piédestal, face au soleil plus claire, pyramidion doré ---
  couche = 4;
  { const ux = 2.35, bas = 1.05, haut = 4.55, nuitF = lin(0x1b2148), jourF = lin(0x2e3a6e), or = lin(0xe9bd5a), orS = lin(0xb98a3a);
    rect(ux - 0.48, 0, ux + 0.48, 0.45, nuitF); rect(ux - 0.4, 0.45, ux, bas - 0.08, nuitF); rect(ux - 0.44, bas - 0.08, ux + 0.44, bas, nuitF);
    rect(ux, 0.45, ux + 0.4, bas - 0.08, jourF);
    poly([[ux - 0.27, bas], [ux, bas], [ux, haut], [ux - 0.19, haut]], nuitF);
    poly([[ux, bas], [ux + 0.27, bas], [ux + 0.19, haut], [ux, haut]], jourF);
    poly([[ux - 0.19, haut], [ux, haut], [ux, haut + 0.34]], orS);
    poly([[ux, haut], [ux + 0.19, haut], [ux, haut + 0.34]], or); }
  // --- Couches 5 à 7 : trois vagues (la Seine, ou le son), de la plus lointaine à la plus proche ---
  const vague = (niveau: number, ampl: number, onde: number, phase: number, haut: Teinte, bas: Teinte) => {
    const N = 54, cr = (u: number) => niveau + ampl * Math.sin(u / onde * 2 * Math.PI + phase) + ampl * 0.35 * Math.sin(u / onde * 5.1 + phase * 2.3);
    for (let i = 0; i < N; i++) { const u0 = i / N * L, u1 = (i + 1) / N * L; quad([u0, 0], [u1, 0], [u1, cr(u1)], [u0, cr(u0)], bas, bas, haut, haut); }
  };
  couche = 5; vague(1.02, 0.13, 3.4, 0.6, lin(0x2a9a98), lin(0x1f7c84));
  couche = 6; vague(0.68, 0.11, 2.7, 2.4, lin(0xecdcb6), lin(0xd9c394));
  couche = 7; vague(0.5, 0.12, 2.9, 2.9, lin(0x23346c), lin(0x18224c));
  // --- Couche 8 : ourlet sombre de la bâche ---
  couche = 8;
  { const o = lin(0x15182c), e = 0.07; rect(0, 0, L, e, o); rect(0, H - e, L, H, o); rect(0, e, e, H - e, o); rect(L - e, e, L, H - e, o); }

  const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) nor[i * 3 + 2] = -1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 4));
  return g;
}
