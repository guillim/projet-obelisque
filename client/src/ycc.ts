// Textures en luminance + chrominance (T11) : comme le JPEG, la couleur est rangée en Y pleine résolution et Cb, Cr à
// demi-résolution (YCbCr pleine échelle, BT.601, valeurs sRGB). Sur le GPU : Y en R8, la chrominance en RG8 ou RGBA8 ;
// 1,25 à 2 octets par texel au lieu de 4, sans perte visible (l'œil lit le détail dans la luminance).
import * as THREE from 'three';

// sRGB → linéaire par un polynôme (écart < 0,3 % du blanc) : trois multiplications-additions au lieu de pow (le décodage sRGB
// des anciennes textures couleur était gratuit, celui-ci doit coûter le moins possible)
const LIN = 'vec3 srgbLin( vec3 s ) { return s * ( s * ( s * 0.305306011 + 0.682171111 ) + 0.012522878 ); }';
/** GLSL : (Y, Cb, Cr) dans [0, 1] → couleur linéaire. */
export const YCC_GLSL = `
${LIN}
vec3 yccLin( vec3 c ) { c.yz -= 0.50196;
	return srgbLin( clamp( c.x + c.y * vec3( 0.0, -0.344136, 1.772 ) + c.z * vec3( 1.402, -0.714136, 0.0 ), 0.0, 1.0 ) ); }`;

/** Texture de données mipmappée, filtrée ; sa copie en mémoire vive est libérée dès l'envoi au GPU. */
export function planeTexture(data: Uint8Array, w: number, h: number, f: THREE.PixelFormat, aniso = 4): THREE.DataTexture {
  const t = new THREE.DataTexture(data, w, h, f);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  t.onUpdate = () => { (t.image as { data: Uint8Array | null }).data = null; };
  return t;
}

// Sol (T11, T81) : la chrominance du sol tient presque toute sur un axe jaune–bleu (peinture jaune, pierre beige, feuilles).
// Jusqu'à T81 la composante sur cet axe restait en pleine résolution avec Y, parce qu'une chrominance moyennée à demi-résolution
// délave les lignes jaunes fines. T81 : ce canal de pleine résolution porte désormais la couverture d'ombre cuite (lue par le
// shader du sol, qui ne retire que le soleil), et les deux chrominances passent à demi-résolution (RG8) ; chaque texel y prend la
// chrominance la plus saturée de ses quatre pixels quand l'un d'eux est de la peinture (sinon leur moyenne) : la ligne jaune
// garde sa couleur entière. 2,5 octets par texel.
// Saturation (niveaux de chrominance, sur 255) à partir de laquelle un pixel du sol est de la peinture : pierre 10, gravier 27, jaune 79
const SAT_PEINTURE = 40;
const AX = [-0.912, 0.411];   // direction (Cb, Cr) de la peinture jaune des chaussées (marks.ts)
// (Y, C1, C2) → linéaire en une seule matrice : Cb, Cr = C1 · axe + C2 · perpendiculaire, puis YCbCr → RGB
const K = (cb: number, cr: number) => [1.402 * cr, -0.344136 * cb - 0.714136 * cr, 1.772 * cb].map(v => v.toFixed(6)).join(', ');
export const GROUND_GLSL = `
vec3 groundLin( float y, float c1, float c2 ) {
	return srgbLin( clamp( y + ( c1 - 0.50196 ) * vec3( ${K(AX[0], AX[1])} ) + ( c2 - 0.50196 ) * vec3( ${K(AX[1], -AX[0])} ), 0.0, 1.0 ) ); }`;

/** Pixels RGBA du sol (non prémultipliés, ligne 0 en haut) et couverture d'ombre (0 soleil, 255 ombre, mêmes lignes) →
 *  (Y, ombre) en w × h et (C1, C2) en w/2 × h/2 ; ligne 0 = bas (comme flipY). */
export function groundPlanes(px: Uint8ClampedArray, ombre: Uint8Array, w: number, h: number): { full: Uint8Array; half: Uint8Array } {
  const F = new Uint8ClampedArray(w * h * 2), hw = w >> 1, hh = h >> 1, Hf = new Uint8ClampedArray(hw * hh * 2);   // bornées, arrondies
  // C1 = axe · (Cb, Cr) et C2 = perpendiculaire · (Cb, Cr), développés en coefficients de R, G, B ; une passe par paire de lignes
  const P0 = AX[0], P1 = AX[1];
  const c1r = P0 * -0.168736 + P1 * 0.5, c1g = P0 * -0.331264 + P1 * -0.418688, c1b = P0 * 0.5 + P1 * -0.081312;
  const c2r = P1 * -0.168736 - P0 * 0.5, c2g = P1 * -0.331264 - P0 * -0.418688, c2b = P1 * 0.5 - P0 * -0.081312;
  for (let r = 0; r < hh; r++) {
    const sa = (h - 2 - 2 * r) * w * 4, sb = sa + w * 4;          // lignes source (haut en premier) : sb devient la ligne 2r, sa la ligne 2r + 1
    const da = (2 * r + 1) * w * 2, db = 2 * r * w * 2, dh = (r * hw) * 2;
    for (let i = 0; i < hw; i++) {
      let c1 = 0, c2 = 0, fort = 0, f1 = 0, f2 = 0;
      for (let q = 0; q < 4; q++) {
        const k = (q & 2 ? sb : sa) + (i * 2 + (q & 1)) * 4, d = (q & 2 ? db : da) + (i * 2 + (q & 1)) * 2, R = px[k], G = px[k + 1], B = px[k + 2];
        const a = c1r * R + c1g * G + c1b * B, b = c2r * R + c2g * G + c2b * B, sat = a * a + b * b;
        F[d] = 0.299 * R + 0.587 * G + 0.114 * B; F[d + 1] = ombre[k >> 2];
        c1 += a; c2 += b; if (sat > fort) { fort = sat; f1 = a; f2 = b; }
      }
      // peinture (jaune des chaussées, vert des pistes) : saturation au-delà de ce que portent la pierre et la poussière
      const peint = fort > SAT_PEINTURE * SAT_PEINTURE;
      Hf[dh + i * 2] = 128 + (peint ? f1 : c1 / 4); Hf[dh + i * 2 + 1] = 128 + (peint ? f2 : c2 / 4);
    }
  }
  return { full: new Uint8Array(F.buffer), half: new Uint8Array(Hf.buffer) };
}
