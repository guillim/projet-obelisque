// T300 : l'ombre cuite d'une voiture garée (B363) s'efface quand on prend la voiture, et revient avec elle. Au chargement, le morceau
// du calque d'ombre autour de chaque place est relevé avec et sans les voitures ; à la demande il est recomposé (sans rendu : `composer`)
// puis recopié dans la texture du sol et dans la carte d'ombre des personnes. Aucune texture, passe ni appel de dessin de plus.
import * as THREE from 'three';

/** Un morceau du calque, en pixels de la demi-résolution (ligne 0 en haut). base : couverture sans aucune voiture garée ; fut : ombre
 *  fine des candélabres (pleine résolution) ; lum : la luminance du sol, l'autre canal de la même texture. */
export interface Morceau { x0: number; y0: number; w: number; h: number; base: Uint8Array; fut: Uint8Array; lum: Uint8Array }
type Poly = readonly (readonly [number, number])[];
const MARGE = 4;

/** Le rectangle (demi-résolution) qui contient ces polygones et une marge que le flou ne traverse pas. */
export function cadre(polys: readonly Poly[], w: number, h: number): { x0: number; y0: number; w: number; h: number } {
  const xs = polys.flatMap(p => p.map(q => q[0])), ys = polys.flatMap(p => p.map(q => q[1]));
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - MARGE), y0 = Math.max(0, Math.floor(Math.min(...ys)) - MARGE);
  return { x0, y0, w: Math.min(w, Math.ceil(Math.max(...xs)) + MARGE) - x0, h: Math.min(h, Math.ceil(Math.max(...ys)) + MARGE) - y0 };
}
function dedans(p: Poly, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
/** Ombre pleine résolution (2w × 2h) d'une couverture à demi-résolution : le même adoucissement et le même agrandissement que
 *  `groundTextures` (T81). */
export function agrandir(a: Uint8Array, w: number, h: number): Uint8Array {
  const A = new Float32Array(w * h), B = new Float32Array(w * h), out = new Uint8Array(4 * w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; A[o] = (a[o - (i > 0 ? 1 : 0)] + 2 * a[o] + a[o + (i < w - 1 ? 1 : 0)]) / 4; }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; B[o] = (A[o - (j > 0 ? w : 0)] + 2 * A[o] + A[o + (j < h - 1 ? w : 0)]) / 4; }
  for (let j = 0; j < 2 * h; j++) { const fy = Math.min(h - 1, Math.max(0, (j + 0.5) / 2 - 0.5)), j0 = Math.floor(fy), j1 = Math.min(h - 1, j0 + 1), ty = fy - j0;
    for (let i = 0; i < 2 * w; i++) { const fx = Math.min(w - 1, Math.max(0, (i + 0.5) / 2 - 0.5)), i0 = Math.floor(fx), i1 = Math.min(w - 1, i0 + 1), tx = fx - i0;
      out[j * 2 * w + i] = (B[j0 * w + i0] * (1 - tx) + B[j0 * w + i1] * tx) * (1 - ty) + (B[j1 * w + i0] * (1 - tx) + B[j1 * w + i1] * tx) * ty; } }
  return out;
}
/** Le morceau avec les ombres des voitures encore là (`polys`, pixels de la demi-résolution) : couverture à demi-résolution, et les
 *  deux canaux (luminance, ombre) à pleine résolution, lignes de bas en haut comme la texture du sol. */
export function composer(m: Morceau, polys: readonly Poly[]): { demi: Uint8Array; rg: Uint8Array } {
  const demi = m.base.slice();
  for (const p of polys) {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    const i0 = Math.max(0, Math.floor(Math.min(...xs)) - m.x0), i1 = Math.min(m.w - 1, Math.ceil(Math.max(...xs)) - m.x0);
    const j0 = Math.max(0, Math.floor(Math.min(...ys)) - m.y0), j1 = Math.min(m.h - 1, Math.ceil(Math.max(...ys)) - m.y0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let n = 0;
      for (let k = 0; k < 16; k++) if (dedans(p, m.x0 + i + ((k & 3) + 0.5) / 4, m.y0 + j + ((k >> 2) + 0.5) / 4)) n++;
      const v = Math.round(n * 255 / 16), o = j * m.w + i; if (v > demi[o]) demi[o] = v;
    }
  }
  const plein = agrandir(demi, m.w, m.h), W = 2 * m.w, H = 2 * m.h, rg = new Uint8Array(W * H * 2);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i, d = ((H - 1 - j) * W + i) * 2; rg[d] = m.lum[o]; rg[d + 1] = Math.max(plein[o], m.fut[o]); }
  return { demi, rg };
}

// --- Relevé au chargement, puis recopie ---
export interface Releve { morceaux: Morceau[]; polys: Poly[][] }
let poser: ((i: number, la: readonly boolean[]) => void) | null = null;
/** Branché par le sol : `cible` est la texture du sol, `gens` la carte d'ombre des personnes (quart de résolution), H la hauteur de la
 *  texture du sol. */
export function brancher(renderer: THREE.WebGLRenderer, cible: THREE.Texture, gens: THREE.DataTexture, H: number, r: Releve): void {
  const g = gens.image as { data: Uint8Array; width: number; height: number };
  poser = (i, la) => {
    const m = r.morceaux[i], { demi, rg } = composer(m, r.polys.flatMap((p, k) => (la[k] ? p : [])));
    const src = new THREE.DataTexture(rg, 2 * m.w, 2 * m.h, THREE.RGFormat); src.unpackAlignment = 1; src.needsUpdate = true;
    renderer.copyTextureToTexture(src, cible, null, new THREE.Vector2(2 * m.x0, H - 2 * (m.y0 + m.h)));
    src.dispose();
    for (let y = Math.ceil((m.y0 + 2) / 2); y < Math.min(g.height, (m.y0 + m.h - 2) >> 1); y++) for (let x = Math.ceil((m.x0 + 2) / 2); x < Math.min(g.width, (m.x0 + m.w - 2) >> 1); x++) {
      const o = (2 * y - m.y0) * m.w + 2 * x - m.x0; g.data[y * g.width + x] = (demi[o] + demi[o + 1] + demi[o + m.w] + demi[o + m.w + 1]) >> 2;
    }
    gens.needsUpdate = true;
  };
}
/** La voiture garée i de la place vient de partir ou de revenir ; `la[k]` : la voiture k y est. */
export function ombreGaree(i: number, la: readonly boolean[]): void { poser?.(i, la); }
