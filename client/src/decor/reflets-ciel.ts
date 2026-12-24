// Reflets nets et ciel photo (T244, B186) : quand la photo remplace le ciel peint, ce que renvoient les vitres, la laque et l'or
// doit montrer les mêmes nuages. Refaire la carte d'environnement en jeu coûterait des programmes à compiler et un à-coup : on
// réécrit seulement, sur place, la moitié ciel de ses deux niveaux les plus nets (rugosité 0 et 0,11), par petits morceaux, en
// suivant le fondu de la voûte. Tout le reste de la carte ne bouge pas : l'appoint de lumière (niveaux les plus flous), la peinture
// des voitures (rugosité 0,32 : niveaux 2 et 3) et l'horizon ; aucune texture, aucun programme, aucun appel de dessin de plus.
// La nuit et le monde de Noël gardent les reflets du ciel peint : ils sont remis en une fois, écran noir, au changement de monde.
import * as THREE from 'three';

/** Côté d'une face du premier niveau (Three.js fait la carte à cette taille) et nombre de niveaux réécrits. */
export const FACE = 256, NIVEAUX = 2;
/** Texels par morceau envoyé (32 Ko) et morceaux par image de jeu : la moitié ciel est refaite en une demi-seconde. */
const MORCEAU = 4096, PAR_IMAGE = 2;
/** Un en demi-flottant : l'alpha de la carte. */
const UN = 0x3c00;

/** Un morceau : `h` lignes de la face `f` (ordre de WebGL : +x, −x, +y, −y, +z, −z) du niveau `n` à partir de `y`, rangées en `o`. */
export interface Morceau { f: number; n: number; y: number; h: number; o: number }
/** La moitié ciel : la face du haut entière, et la moitié haute des quatre côtés (leurs premières lignes, y descend). */
export const MORCEAUX: Morceau[] = [];
let total = 0;
for (let n = 0; n < NIVEAUX; n++) for (const f of [2, 0, 1, 4, 5]) { const c = FACE >> n, haut = f === 2 ? c : c / 2, h = MORCEAU / c;
  for (let y = 0; y < haut; y += h) { const l = Math.min(h, haut - y); MORCEAUX.push({ f, n, y, h: l, o: total }); total += l * c; } }
export const TEXELS = total;

/** Direction (non normée) du texel (s, t), de −1 à 1, de la face `f` d'une texture cubique : la règle de WebGL. */
export function direction(f: number, s: number, t: number, d: number[]): number[] {
  if (f === 0) { d[0] = 1; d[1] = -t; d[2] = -s; } else if (f === 1) { d[0] = -1; d[1] = -t; d[2] = s; }
  else if (f === 2) { d[0] = s; d[1] = 1; d[2] = t; } else if (f === 3) { d[0] = s; d[1] = -1; d[2] = -t; }
  else if (f === 4) { d[0] = s; d[1] = -t; d[2] = 1; } else { d[0] = -s; d[1] = -t; d[2] = -1; }
  return d;
}

/** Le second niveau est légèrement flou (lobe d'une rugosité de 0,11) : neuf lectures en spirale, en texels de sa face ; rayon ajusté
 *  sur la carte du chargement relue sur la puce. */
const LOBE = Array.from({ length: 9 }, (_, i) => { const r = 2.6 * Math.sqrt((i + 0.5) / 9), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a)]; }).flat();
/** Les texels de la moitié ciel (rouge, vert, bleu en demi-flottants) lus dans une image d'équirectangle en sRGB (`px`, w × h, première
 *  ligne au zénith) : en bilinéaire et en linéaire, comme la carte du chargement. Rend la main toutes les 4 000 lectures. */
export function* lireCiel(px: Uint8ClampedArray, w: number, h: number): Generator<void, Uint16Array> {
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const out = new Uint16Array(TEXELS * 3), d = [0, 0, 0], som = [0, 0, 0];
  let depuis = 0;
  for (const m of MORCEAUX) { const c = FACE >> m.n, pr = m.n ? LOBE : [0, 0], P = pr.length / 2; let o = m.o * 3;
    for (let y = m.y; y < m.y + m.h; y++) {
      for (let x = 0; x < c; x++) {
        som[0] = som[1] = som[2] = 0;
        for (let q = 0; q < P; q++) {
          direction(m.f, (x + 0.5 + pr[q * 2]) / c * 2 - 1, (y + 0.5 + pr[q * 2 + 1]) / c * 2 - 1, d);
          const u = (Math.atan2(d[2], d[0]) / (2 * Math.PI) + 0.5) * w - 0.5, v = (0.5 - Math.atan2(d[1], Math.sqrt(d[0] * d[0] + d[2] * d[2])) / Math.PI) * h - 0.5;
          const x0 = Math.floor(u), y0 = Math.max(0, Math.floor(v)), fx = u - x0, fy = Math.max(0, v) - y0, y1 = Math.min(h - 1, y0 + 1);
          const a = ((x0 + w) % w) * 4, b = ((x0 + 1) % w) * 4, l0 = y0 * w * 4, l1 = y1 * w * 4;
          for (let k = 0; k < 3; k++) som[k] += (lin[px[l0 + a + k]] * (1 - fx) + lin[px[l0 + b + k]] * fx) * (1 - fy) + (lin[px[l1 + a + k]] * (1 - fx) + lin[px[l1 + b + k]] * fx) * fy;
        }
        for (let k = 0; k < 3; k++) out[o++] = THREE.DataUtils.toHalfFloat(som[k] / P);
      }
      if ((depuis += c * P) >= 4000) { depuis = 0; yield; }
    } }
  return out;
}

/** Mélange de deux ciels dans `out` (rouge, vert, bleu, alpha) pour un morceau, part `k` du second. Entre deux demi-flottants positifs,
 *  l'interpolation de leurs codes entiers est monotone et exacte aux deux bouts : ni conversion ni table à chaque image. */
export function melange(a: Uint16Array, b: Uint16Array, k: number, m: Morceau, out: Uint16Array): void {
  const n = m.h * (FACE >> m.n);
  for (let i = 0, p = m.o * 3, q = 0; i < n; i++, p += 3, q += 4) {
    out[q] = a[p] + (b[p] - a[p]) * k; out[q + 1] = a[p + 1] + (b[p + 1] - a[p + 1]) * k; out[q + 2] = a[p + 2] + (b[p + 2] - a[p + 2]) * k; out[q + 3] = UN;
  }
}

export interface Reflets {
  /** Les deux ciels sont lus, en petits morceaux ; rien n'est encore envoyé. `photo` : son image d'équirectangle, composée comme celle du chargement. */
  preparer(photo: Generator<void, HTMLCanvasElement>): Generator<void, void>;
  /** À chaque image : la part `k` de la photo dans les reflets (0 : ciel peint). `tout` : la carte entière d'un coup. */
  tick(k: number, tout?: boolean): void;
}

/** `peint` : l'image d'équirectangle du ciel peint, celle dont `env` est tirée. */
export function creerReflets(renderer: THREE.WebGLRenderer, env: THREE.Texture, peint: HTMLCanvasElement): Reflets {
  const tampon = new Uint16Array(MORCEAU * 4), parts = new Float32Array(MORCEAUX.length);
  let a: Uint16Array | null = null, b: Uint16Array | null = null, rang = 0, fini = 0;
  const lire = (cv: HTMLCanvasElement) => lireCiel(cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
  const envoyer = (i: number, k: number) => {
    const m = MORCEAUX[i], gl = renderer.getContext() as WebGL2RenderingContext, t = (renderer.properties.get(env) as { __webglTexture?: WebGLTexture }).__webglTexture; if (!t) return;
    const etat = renderer.state as unknown as { bindTexture(type: number, t: WebGLTexture): void; pixelStorei(nom: number, v: boolean): void };
    melange(a!, b!, k, m, tampon); parts[i] = k;
    etat.bindTexture(gl.TEXTURE_CUBE_MAP, t); etat.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); etat.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + m.f, m.n, 0, m.y, FACE >> m.n, m.h, gl.RGBA, gl.HALF_FLOAT, tampon);
  };
  return {
    *preparer(photo) { const pa = yield* lire(peint); yield; const cv = yield* photo; yield; const pb = yield* lire(cv); cv.width = cv.height = 0; a = pa; b = pb; },
    tick(k, tout = false) {
      k = Math.fround(k);
      if (!a || !b || k === fini) return;
      // les morceaux passent à tour de rôle ; `fini` : la part qu'ils ont tous
      for (let n = tout ? MORCEAUX.length : PAR_IMAGE, v = 0; n > 0 && v < MORCEAUX.length; v++) { const i = rang; rang = (rang + 1) % MORCEAUX.length; if (parts[i] !== k) { envoyer(i, k); n--; } }
      let v = 0; while (v < parts.length && parts[v] === k) v++;
      if (v === parts.length) fini = k;
    },
  };
}
