// L'Assaut des Invalides (T1434) : lumière et matière des soldats, des armes et des mains.
// Un seul jeu de fonctions GLSL, sans lumière de Three.js : soleil de fin d'après-midi, ciel, pierre chaude qui renvoie, reflet calculé.
// Une seule texture (`detail`) sert à tout : tissu, camouflage, bois, rayures du métal. Contrat : docs/domaines/jeu/assaut.md.
import * as THREE from 'three';
import { GLSL_IMAGE, IMAGE, SORTIE_IMAGE } from '../image';

/** Vers le soleil, repère du jeu (x à droite, y vers le Dôme, z en haut), unitaire : le décor prend le même. */
export const SOLEIL = { x: -0.64, y: -0.44, z: 0.63 };
/** Lumières linéaires, communes à tous les acteurs ; le décor peut les régler avant le premier dessin. */
export const LUMIERE = {
  uSoleil: { value: new THREE.Vector3(SOLEIL.x, SOLEIL.z, -SOLEIL.y).normalize() },
  uCouleurSoleil: { value: new THREE.Color(1.98, 1.58, 1.08) },
  uCiel: { value: new THREE.Color(0.42, 0.52, 0.7) },
  uRenvoi: { value: new THREE.Color(0.46, 0.36, 0.25) },
};

/** Suite de nombres de 0 à 1, toujours la même : les textures et les corps sont identiques d'un téléphone à l'autre. */
export function suite(graine: number): () => number {
  let s = graine >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Bruit de valeurs qui se raccorde : `n` mailles par côté, lissé. */
function bruit(cote: number, nx: number, ny: number, alea: () => number): Float32Array {
  const g = new Float32Array(nx * ny).map(() => alea()), out = new Float32Array(cote * cote);
  for (let j = 0; j < cote; j++) {
    const v = j / cote * ny, j0 = Math.floor(v), fv = v - j0, sv = fv * fv * (3 - 2 * fv), a = j0 * nx, b = (j0 + 1) % ny * nx;
    for (let i = 0; i < cote; i++) {
      const u = i / cote * nx, i0 = Math.floor(u), fu = u - i0, su = fu * fu * (3 - 2 * fu), i1 = (i0 + 1) % nx;
      out[j * cote + i] = (g[a + i0] * (1 - su) + g[a + i1] * su) * (1 - sv) + (g[b + i0] * (1 - su) + g[b + i1] * su) * sv;
    }
  }
  return out;
}

function texture(data: Uint8Array<ArrayBuffer>, c: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data, c, c, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** 512 × 512, quatre canaux : grain fin (trame, piqûres), grandes taches, pente des plis en x et en y. 1,4 Mio avec ses réductions. */
function textureDetail(): THREE.DataTexture {
  const c = 512, alea = suite(1434), data = new Uint8Array(c * c * 4);
  const gros = bruit(c, 5, 5, alea), moyen = bruit(c, 13, 13, alea), petit = bruit(c, 41, 41, alea), fin = bruit(c, 190, 190, alea);
  const pliA = bruit(c, 4, 15, alea), pliB = bruit(c, 11, 5, alea), pliC = bruit(c, 24, 24, alea), rayure = bruit(c, 5, 250, alea);
  const h = new Float32Array(c * c);
  for (let k = 0; k < h.length; k++) {
    // plis : crêtes d'un bruit étiré, adoucies
    const a = 1 - Math.abs(pliA[k] * 2 - 1), b = 1 - Math.abs(pliB[k] * 2 - 1);
    h[k] = a * a * 0.62 + b * b * 0.4 + pliC[k] * 0.16;
  }
  for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
    const k = j * c + i, o = k * 4, trame = ((i + j) % 4 < 2 ? 0.5 : 0) + ((i - j + c) % 4 < 2 ? 0.5 : 0);
    data[o] = 255 * Math.min(1, Math.max(0, 0.5 + (fin[k] - 0.5) * 0.5 + (petit[k] - 0.5) * 0.4 + (rayure[k] - 0.5) * 0.25 + (trame - 0.5) * 0.13));
    data[o + 1] = 255 * Math.min(1, Math.max(0, 0.5 + (gros[k] - 0.5) * 1.05 + (moyen[k] - 0.5) * 0.6 + (petit[k] - 0.5) * 0.16));
    const dx = h[j * c + (i + 2) % c] - h[j * c + (i + c - 2) % c], dy = h[(j + 2) % c * c + i] - h[(j + c - 2) % c * c + i];
    data[o + 2] = Math.min(255, Math.max(0, 127.5 - dx * 900)); data[o + 3] = Math.min(255, Math.max(0, 127.5 - dy * 900));
  }
  return texture(data, c);
}
/** 512 × 512 des matières dures (armes, T1462) : piqué fin, carte d'usure (coups et rayures), pente du grain en x et en y. 1,4 Mio avec ses réductions. */
function textureDure(): THREE.DataTexture {
  const c = 512, alea = suite(1462), data = new Uint8Array(c * c * 4), h = new Float32Array(c * c), raie = new Float32Array(c * c);
  const gros = bruit(c, 9, 9, alea), moyen = bruit(c, 47, 47, alea), fin = bruit(c, 150, 150, alea), tres = bruit(c, 250, 250, alea), fibre = bruit(c, 120, 9, alea);
  // rayures : traits fins, presque droits, d'intensité inégale
  for (let n = 0; n < 150; n++) {
    let x = alea() * c, y = alea() * c; const a = alea() < 0.6 ? alea() * 0.5 - 0.25 : alea() * 6.3, L = 14 + alea() * alea() * 190, f = 0.25 + alea() * 0.75; let dx = Math.cos(a), dy = Math.sin(a);
    for (let k = 0; k < L; k++) { const o = (Math.floor(y + c) % c) * c + Math.floor(x + c) % c; raie[o] = Math.max(raie[o], f * Math.sin(Math.PI * k / L)); x = (x + dx + c) % c; y = (y + dy + c) % c; dx += (alea() - 0.5) * 0.012; dy += (alea() - 0.5) * 0.012; }
  }
  for (let k = 0; k < h.length; k++) h[k] = fin[k] * 0.62 + tres[k] * 0.38 + moyen[k] * 0.25 - raie[k] * 0.5;
  for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
    const k = j * c + i, o = k * 4, dx = h[j * c + (i + 1) % c] - h[j * c + (i + c - 1) % c], dy = h[(j + 1) % c * c + i] - h[(j + c - 1) % c * c + i];
    data[o] = 255 * Math.min(1, Math.max(0, 0.5 + (fin[k] - 0.5) * 0.45 + (fibre[k] - 0.5) * 0.5 + (moyen[k] - 0.5) * 0.35));
    data[o + 1] = 255 * Math.min(1, Math.max(0, 0.42 + (gros[k] - 0.5) * 0.8 + (moyen[k] - 0.5) * 0.7 + (fin[k] - 0.5) * 0.3 + raie[k] * 0.55));
    data[o + 2] = Math.min(255, Math.max(0, 127.5 - dx * 210)); data[o + 3] = Math.min(255, Math.max(0, 127.5 - dy * 210));
  }
  return texture(data, c);
}
let detail: { value: THREE.DataTexture } | null = null, dure: { value: THREE.DataTexture } | null = null;
export const uDetail = (): { value: THREE.DataTexture } => detail ??= { value: textureDetail() };
export const uDure = (): { value: THREE.DataTexture } => dure ??= { value: textureDure() };
export function libererDetail(): void { detail?.value.dispose(); dure?.value.dispose(); detail = dure = null; }

/** Sommet : ce que lit `matiere()`. `aTeinte` : sRVB et part du ciel vue ; `aMat` : rugosité, métal, plis, taches. */
export const SOMMET = /* glsl */`
attribute vec4 aTeinte; attribute vec4 aMat;
varying vec3 vMonde; varying vec3 vNorm; varying vec2 vGrain; varying vec4 vTeinte; varying vec4 vMat; varying float vSoleil;
void habiller( vec3 monde, vec3 norm, float soleil ) {
	vMonde = monde; vNorm = norm; vGrain = uv; vTeinte = vec4( aTeinte.rgb * aTeinte.rgb * ( aTeinte.rgb * 0.3 + 0.7 ), aTeinte.a ); vMat = aMat; vSoleil = soleil;
}`;

/** Fragment : couleur éclairée, linéaire. `LOIN` : sans relief ni reflet du ciel (corps éloignés). `FIN` : trame du tissu et grain du cuir, pour les bras de la première personne. */
export const MATIERE = /* glsl */`${GLSL_IMAGE}
uniform sampler2D uDetail; uniform vec3 uSoleil; uniform vec3 uCouleurSoleil; uniform vec3 uCiel; uniform vec3 uRenvoi;
#ifdef FIN
uniform sampler2D uDure;
#endif
varying vec3 vMonde; varying vec3 vNorm; varying vec2 vGrain; varying vec4 vTeinte; varying vec4 vMat; varying float vSoleil;
// ce que l'on voit dans un reflet : pierre de la cour en bas, façades au soleil à l'horizon, ciel au-dessus
vec3 entour( vec3 r, float flou ) {
	float h = r.y; vec3 sol = uRenvoi * 0.75, mur = uRenvoi * 1.35 + uCouleurSoleil * 0.1, ciel = uCiel * 1.25;
	vec3 c = mix( sol, mur, smoothstep( -0.28 - flou, 0.04 + flou, h ) );
	return mix( c, ciel, smoothstep( 0.1 - flou * 0.5, 0.42 + flou, h ) );
}
vec3 matiere( vec3 eclair ) {
	vec4 d = texture2D( uDetail, vGrain ), g = texture2D( uDetail, vGrain * 0.27 + 0.13 );
	float rug = vMat.x, metal = vMat.y, plis = vMat.z;
	vec3 N = normalize( vNorm ), V = normalize( cameraPosition - vMonde );
	#ifndef LOIN
	vec3 px = dFdx( vMonde ), py = dFdy( vMonde ); vec2 ux = dFdx( vGrain ), uy = dFdy( vGrain );
	vec3 qx = cross( py, N ), qy = cross( N, px ), T = qx * ux.x + qy * uy.x, B = qx * ux.y + qy * uy.y;
	float e = inversesqrt( max( max( dot( T, T ), dot( B, B ) ), 1e-20 ) );
	vec2 pente = ( g.ba - 0.5 ) * plis * 2.1 + ( d.ba - 0.5 ) * ( plis * 0.75 + 0.05 );
	#ifdef FIN
	vec4 grain = texture2D( uDure, vGrain * 3.7 ), maille = texture2D( uDure, vGrain * 1.1 + 0.4 ); pente += ( grain.ba - 0.5 ) * 0.75;
	#endif
	N = normalize( N + ( T * pente.x + B * pente.y ) * e );
	#endif
	float taches = smoothstep( 0.46, 0.54, g.g ), deux = smoothstep( 0.6, 0.66, d.g );
	vec3 base = vTeinte.rgb * mix( 1.0, mix( 1.22, 0.58, taches ), vMat.w ) * mix( 1.0, 0.72, deux * vMat.w );
	base *= 1.0 + ( d.r - 0.5 ) * mix( 0.5, 0.26, metal );
	#ifdef FIN
	// carreaux de la toile renforcée, salissures
	vec2 fil = abs( fract( vGrain * 42.0 ) - 0.5 ); base *= ( 0.72 + 0.56 * grain.r ) * ( 1.0 - 0.2 * step( 0.5, plis ) * max( smoothstep( 0.36, 0.5, fil.x ), smoothstep( 0.36, 0.5, fil.y ) ) ) * mix( 0.8, 1.16, maille.g );
	#endif
	float ao = vTeinte.a, nl = dot( N, uSoleil ), sol = vSoleil * max( nl, 0.0 ) * min( 1.0, ao * 1.6 );
	vec3 ambiance = mix( uRenvoi, mix( uCiel, vec3( dot( uCiel, vec3( 0.34 ) ) ), 0.5 ), N.y * 0.5 + 0.5 ) + uRenvoi * 0.22 * vSoleil * max( 0.0, 1.0 - abs( N.y ) );
	float nv = clamp( dot( N, V ), 0.0, 1.0 );
	vec3 diffus = base * ( 1.0 - metal * 0.85 ) * ( uCouleurSoleil * sol + ambiance * ao * mix( 1.75, 0.98, vSoleil ) + eclair );
	// reflets : soleil (lobe resserré selon la rugosité) et entourage ; le tissu n'a qu'un velours rasant
	vec3 F0 = mix( vec3( 0.045 ), base * 1.5 + 0.05, metal );
	float f = pow( 1.0 - nv, 5.0 ); vec3 F = F0 + ( 1.0 - F0 ) * f * ( 1.0 - rug ) * 0.8;
	float r2 = clamp( rug + ( d.r - 0.5 ) * 0.3, 0.12, 1.0 ), a2 = r2 * r2, ex = 2.0 / ( a2 * a2 + 0.002 );
	vec3 H = normalize( V + uSoleil );
	float lobe = pow( max( dot( N, H ), 0.0 ), ex ) * ( ex + 2.0 ) * 0.085 * vSoleil * step( 0.0, nl );
	vec3 refl = F * uCouleurSoleil * min( lobe, 14.0 ) * max( nl, 0.15 );
	#ifndef LOIN
	refl += F * entour( reflect( - V, N ), r2 * 0.55 ) * ao * ( 1.0 - r2 * 0.55 );
	#endif
	diffus += base * uCiel * f * rug * 0.5 * ao;
	return diffus + refl + eclair * F * 0.6;
}`;
/** Matières dures (T1462) : même appel `matiere()`, pour l'acier, le polymère et le bois des armes. `vMat` : rugosité, métal, usure (1 sur un chant), fil du bois. */
export const MATIERE_DURE = /* glsl */`${GLSL_IMAGE}
uniform sampler2D uDure; uniform vec3 uSoleil; uniform vec3 uCouleurSoleil; uniform vec3 uCiel; uniform vec3 uRenvoi;
varying vec3 vMonde; varying vec3 vNorm; varying vec2 vGrain; varying vec4 vTeinte; varying vec4 vMat; varying float vSoleil;
// la cour vue dans un reflet : sol clair, pied des caisses dans l'ombre, façades dorées côté soleil, ciel laiteux à l'horizon
vec3 entour( vec3 r, float flou ) {
	float h = r.y, jour = 0.35 + 0.65 * vSoleil, face = smoothstep( -0.5, 0.8, -dot( r.xz, normalize( uSoleil.xz ) ) );
	float baies = mix( 0.5 + 0.5 * sin( atan( r.z, r.x ) * 14.0 ), 0.5, min( 1.0, flou * 2.2 ) );
	vec3 sol = ( uRenvoi * 0.9 + uCouleurSoleil * 0.1 ) * jour, pied = uRenvoi * 0.3, mur = mix( uRenvoi * 0.55, uCouleurSoleil * 0.42, face * ( 0.55 + 0.45 * baies ) ) * jour;
	vec3 c = mix( sol, pied, smoothstep( -0.22 - flou, -0.03 + flou * 0.5, h ) );
	c = mix( c, mur, smoothstep( 0.01 - flou * 0.5, 0.08 + flou, h ) );
	return mix( c, mix( vec3( 0.86, 0.84, 0.82 ), mix( uCiel, vec3( 0.52 ), 0.45 ), smoothstep( 0.2, 0.85, h ) ), smoothstep( 0.2 - flou * 0.4, 0.3 + flou, h ) );
}
vec3 matiere( vec3 eclair ) {
	vec4 d = texture2D( uDure, vGrain * 2.3 ), g = texture2D( uDure, vGrain * 0.71 + 0.21 );
	float rug = vMat.x, metal = vMat.y, fil = vMat.w;
	vec3 N = normalize( vNorm ), V = normalize( cameraPosition - vMonde );
	vec3 px = dFdx( vMonde ), py = dFdy( vMonde ); vec2 ux = dFdx( vGrain ), uy = dFdy( vGrain );
	vec3 qx = cross( py, N ), qy = cross( N, px ), T = qx * ux.x + qy * uy.x, B = qx * ux.y + qy * uy.y;
	float e = inversesqrt( max( max( dot( T, T ), dot( B, B ) ), 1e-20 ) );
	N = normalize( N + ( T * ( d.b - 0.5 ) + B * ( d.a - 0.5 ) ) * e * mix( 0.42, 0.2, metal ) * rug * 1.6 );
	// usure : chants polis par les mains et les sangles, coups et rayures ailleurs
	float us = smoothstep( 0.5, 0.72, mix( d.g * 0.55 + g.g * 0.3, g.g * 0.62 + d.g * 0.3 + 0.34, vMat.z ) ), mil = step( 0.3, metal );
	vec3 base = vTeinte.rgb * ( 0.8 + 0.4 * d.r ) * mix( 1.0, 0.55 + 0.9 * g.r, fil * 1.6 );
	base = mix( base, mix( base * 1.45 + 0.008, vec3( 0.34, 0.33, 0.31 ), mil ), us * ( 0.22 + 0.78 * vMat.z ) );
	metal = mix( metal, 1.0, us * mil * vMat.z ); rug = clamp( mix( rug, 0.3, us * vMat.z * mil ) + ( d.r - 0.5 ) * 0.22 - us * 0.06, 0.16, 1.0 );
	// poussière de la cour sur les dessus
	float poudre = smoothstep( 0.35, 0.95, N.y ) * ( 1.0 - vMat.z ) * ( 0.06 + 0.2 * g.r * g.r ); base = mix( base, vec3( 0.34, 0.27, 0.18 ), poudre * 0.55 ); rug = mix( rug, 0.9, poudre );
	float ao = vTeinte.a, nl = dot( N, uSoleil ), sol = vSoleil * max( nl, 0.0 ) * min( 1.0, ao * 1.5 ), nv = clamp( dot( N, V ), 0.0, 1.0 );
	vec3 ambiance = mix( uRenvoi * ( 0.5 + 0.5 * vSoleil ), mix( uCiel, vec3( dot( uCiel, vec3( 0.34 ) ) ), 0.35 ), N.y * 0.5 + 0.5 );
	vec3 diffus = base * ( 1.0 - metal * 0.8 ) * ( uCouleurSoleil * sol + ambiance * ao * 0.82 + eclair );
	vec3 F0 = mix( vec3( 0.04 ), base * 1.15 + 0.045, metal );
	// réflectance d'entourage selon la rugosité, puis lobe du soleil normalisé
	float a = rug * rug, a2 = a * a, f = pow( 1.0 - nv, 5.0 ); vec3 H = normalize( V + uSoleil ), F = F0 + ( max( vec3( 1.0 - rug ), F0 ) - F0 ) * f;
	float nh = max( dot( N, H ), 0.0 ), q = nh * nh * ( a2 - 1.0 ) + 1.0, lobe = a2 / ( 3.1416 * q * q ) * 0.25 / max( 0.12, mix( nv, 1.0, a * 0.5 ) );
	vec3 refl = F0 * uCouleurSoleil * min( lobe, 9.0 ) * sol * 2.2 + F * entour( reflect( - V, N ), rug * rug * 0.7 ) * ao * ( 0.55 + 0.45 * ao );
	return diffus + refl + eclair * ( F0 + 0.02 ) * 1.4;
}`;
/** Fin commune à tous les fragments : courbe de tons et espace de sortie du jeu. */
/** Fin d'un corps ou d'un objet : courbe de l'image (`../image`), puis brouillard, déjà en couleurs d'écran. */
export const SORTIE = SORTIE_IMAGE + '\n#include <fog_fragment>';
/** Uniformes partagés par référence : une valeur changée l'est partout. */
export const uniformes = (plus: Record<string, THREE.IUniform> = {}): Record<string, THREE.IUniform> => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...LUMIERE, ...IMAGE, uDetail: uDetail(), uDure: uDure(), ...plus });
