// Effets des chocs entre voitures (T69) : éclair et étincelles du contact, poussière au ras du sol, fumée du moteur, boule de feu
// d'une épave, épave qui brûle (foyers du moteur, de l'habitacle et sous la caisse, braises, fumée éclairée par le soleil).
// Un seul maillage, un seul appel de dessin tant qu'une particule vit, aucun au repos ; pas de lumière ajoutée, pas de passe.
// Les particules vivent dans le vertex shader : le processeur n'écrit qu'à la naissance (quatre sommets par particule, sans
// instances : le rendu logiciel des tests facture chaque instance). Les fumées occupent le début du tampon et sont donc dessinées
// avant le feu. Toutes les formes viennent d'un atlas calculé au chargement (4 × 4 tuiles de 128 px) : bouffées avec leur relief
// (normale en rouge et vert, densité en bleu), langues de feu (chaleur en bleu), point doux. La densité est rongée par un seuil
// qui monte avec l'âge : bords déchirés et trous au lieu d'un fondu, et des bords nets même très agrandis.
import * as THREE from 'three';
import { groundSmooth } from '@shared/world';
import { VENT_XZ } from './effects';
import { SH } from './soleil';

// flottants par sommet : départ (3), vitesse (3), naissance / durée / taille / graine (4), genre / force / sol (3),
// montée / taille de départ ou allongement / tuile / chaleur ou gain (4), couleur (3)
const N_FUMEE = 192, N_FEU = 448, N = N_FUMEE + N_FEU, PAS = 20;
const FUMEE = 0, POUSSIERE = 1, LANGUE = 2, BOULE = 3, ETINCELLE = 4, BRAISE = 5, LUEUR = 6, ECLAIR = 7;
const T_POINT = 7, T_LANGUE = 8;                   // tuiles : 0 à 6 bouffées, 7 point doux, 8 à 15 langues de feu
const PRES = 1.2, TAILLE_VUE = 0.7;                // m : en deçà, une fumée n'est plus dessinée ; taille au plus = 0,7 × distance
const BOULE_S = 0.2;                                // s : durée pendant laquelle la boule de feu sort d'une épave neuve
const LOIN_0 = 35, LOIN_1 = 50;                    // m : de 35 à 50 m du joueur, une épave passe peu à peu à moitié moins de particules, sans braises

// Foyers d'une épave, dans le repère de la voiture (x vers l'avant) : moteur [x, z], habitacle [x, demi-largeur, z], bas de caisse [demi-longueur, demi-largeur]
const FOYERS = [
  { moteur: [1.35, 0.8], cabine: [-0.25, 0.78, 1.05], bas: [1.5, 0.85], l: 1 },
  { moteur: [1.3, 0.8], cabine: [-0.2, 0.74, 1.0], bas: [1.4, 0.8], l: 1 },
  { moteur: [-1.1, 0.55], cabine: [0.15, 0.3, 0.6], bas: [1.6, 0.6], l: 0.7 },   // monoplace : moteur derrière le pilote, baquet ouvert
];

// Les émissions (contact selon la gravité, fumée du moteur, explosion, épave qui brûle) sont séparées du rendu : le jeu n'appelle
// que cette interface.
export interface Explosions {
  /** Contact de deux voitures en (x, y), de normale (nx, ny) : éclair, étincelles et poussière au ras du sol, plus larges que
   *  les voitures ; niveau 2 (choc moyen ou plus) : davantage. Ni flamme ni fumée noire. */
  contact(x: number, y: number, now: number, niveau: number, nx: number, ny: number): void;
  /** Fumée d'un moteur après un choc moyen, à appeler tant qu'il fume : bouffée sombre au capot et vapeur claire au ras du sol,
   *  laissées sur place (la voiture qui glisse les sème derrière elle). */
  moteur(x: number, y: number, now: number): void;
  /** Explosion d'une épave en (x, y) du jeu : boule de feu brève qui devient de la fumée. */
  boom(x: number, y: number, now: number): void;
  /** Bouffée grise isolée (épave qu'on remplace). */
  smoke(x: number, y: number, now: number): void;
  /** À chaque image, pour une voiture abîmée, à la pose (x, y, h) : `hs` vrai, elle brûle (foyers, braises, fumée, lueur au sol) ;
   *  sinon un filet de fumée au capot. cle : indice de la voiture ; modele : 0, 1 ou 2 (monoplace) ; d : distance au joueur (m). */
  epave(cle: number, x: number, y: number, h: number, modele: number, hs: boolean, d: number, now: number): void;
  /** La voiture cle ne fume plus (remplacée). */
  oublie(cle: number): void;
  /** Garde de fluidité : moitié moins de particules pour les épaves. */
  sobre(oui: boolean): void;
  update(now: number): void;
  /** Pour les tests : particules en vie, dont flammes (langues et boule de feu), boule de feu seule, fumées et étincelles ;
   *  maillage dessiné ou non, sommets dessinés, temps de calcul de l'atlas au chargement (ms). */
  stats(now: number): { vivantes: number; feu: number; boule: number; fumee: number; etincelles: number; dessine: boolean; sommets: number; atlasMs: number };
}

/** Atlas des formes : 4 × 4 tuiles. Bouffées : rouge et vert = normale du relief, bleu = densité ; feu et point : bleu = chaleur. */
function atlas(): THREE.DataTexture {
  const T = 128, W = T * 4, px = new Uint8Array(W * W * 4);
  let sd = 23; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const G = 32, gr = new Float32Array(G * G); for (let i = 0; i < G * G; i++) gr[i] = rnd();
  const bruit = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = gr[(yi & 31) * G + (xi & 31)], b = gr[(yi & 31) * G + ((xi + 1) & 31)], c = gr[((yi + 1) & 31) * G + (xi & 31)], d = gr[((yi + 1) & 31) * G + ((xi + 1) & 31)];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x: number, y: number) => bruit(x, y) * 0.5 + bruit(x * 2.03 + 7.1, y * 2.03 + 3.3) * 0.28 + bruit(x * 4.1 + 1.7, y * 4.1 + 9.2) * 0.15 + bruit(x * 8.2 + 4.4, y * 8.2 + 2.6) * 0.07;
  const H = new Float32Array(T * T), D = new Float32Array(T * T);
  for (let k = 0; k < 16; k++) {
    const ox = (k % 4) * T, oy = (k >> 2) * T, dec = k * 5.3;
    if (k < T_POINT) {
      // bouffée : union de calottes (relief) ; densité pleine au cœur des lobes, mitée par le bruit
      const lobes: number[][] = [[0.5, 0.5, 0.2]];
      for (let i = 0; i < 8; i++) { const a = rnd() * 6.283, d = 0.1 + rnd() * 0.14; lobes.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.09 + rnd() * 0.09]); }
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const u = (x + 0.5) / T, v = (y + 0.5) / T; let h = 0, vide = 1;
        for (const [cx, cy, r] of lobes) { const q = 1 - ((u - cx) ** 2 + (v - cy) ** 2) / (r * r); if (q > 0) { h = Math.max(h, Math.sqrt(q) * r); vide *= 1 - q * q; } }
        const n = fbm(u * 6 + dec, v * 6 + dec);
        H[y * T + x] = (h + 0.05 * n) * T; D[y * T + x] = Math.min(1, (1 - vide) * (0.25 + 1.0 * n));
      }
    } else if (k === T_POINT) {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.hypot((x + 0.5) / T - 0.5, (y + 0.5) / T - 0.5) * 2; H[y * T + x] = 0; D[y * T + x] = Math.max(0, 1 - d) ** 2; }
    } else {
      // langues de feu : un corps en goutte et deux langues plus courtes, qui ondulent ; bords et pointes déchirés par un bruit
      // étiré vers le haut. La chaleur baisse du pied vers la pointe : le seuil ronge donc la flamme par le haut.
      const lg: number[][] = [];
      for (let i = 0; i < 3; i++) lg.push([0.5 + (rnd() - 0.5) * (i ? 0.36 : 0.1), i ? 0.42 + rnd() * 0.3 : 0.82 + rnd() * 0.13, i ? 0.12 + rnd() * 0.06 : 0.2 + rnd() * 0.06, (rnd() - 0.5) * 0.16, 3 + rnd() * 4, rnd() * 6.283]);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const u0 = (x + 0.5) / T, v = (y + 0.5) / T, u = u0 + (fbm(u0 * 5 + dec, v * 3.2 + dec) - 0.5) * 0.5 * (0.2 + v);
        let c = 0;
        for (const [x0, ht, w0, sw, f, ph] of lg) if (v < ht) {
          const k = v / ht, w = w0 * Math.sqrt(1 - k) * (0.45 + 0.55 * Math.min(1, k * 5)) + 0.004, q = 1 - ((u - x0 - sw * Math.sin(v * f + ph) * v * 2) / w) ** 2;
          if (q > 0) c = Math.max(c, q * (1 - 0.6 * k));
        }
        H[y * T + x] = 0; D[y * T + x] = Math.min(1, c ** 1.1 * Math.max(0, 1.9 * fbm(u * 7.5 + dec, v * 3.2 - dec) - 0.12) * Math.min(1, v * 22) * Math.min(1, u0 * 12, (1 - u0) * 12));
      }
    }
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const o = ((oy + y) * W + ox + x) * 4, i = y * T + x;
      let nx = H[y * T + Math.max(0, x - 1)] - H[y * T + Math.min(T - 1, x + 1)], ny = H[Math.max(0, y - 1) * T + x] - H[Math.min(T - 1, y + 1) * T + x];
      const l = Math.hypot(nx, ny, 4.5); nx /= l; ny /= l;
      px[o] = 128 + nx * 127; px[o + 1] = 128 + ny * 127; px[o + 2] = D[i] * 255; px[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

export function buildExplosions(scene: THREE.Scene): Explosions {
  const data = new Float32Array(N * 4 * PAS).fill(-1e6), buf = new THREE.InterleavedBuffer(data, PAS);
  buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.BufferGeometry(), coin = new Float32Array(N * 8), idx = new Uint16Array(N * 6);
  for (let i = 0; i < N; i++) { coin.set([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], i * 8); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
  geo.setAttribute('coin', new THREE.BufferAttribute(coin, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setAttribute('aPos', new THREE.InterleavedBufferAttribute(buf, 3, 0)); geo.setAttribute('aVel', new THREE.InterleavedBufferAttribute(buf, 3, 3));
  geo.setAttribute('aVie', new THREE.InterleavedBufferAttribute(buf, 4, 6)); geo.setAttribute('aGenre', new THREE.InterleavedBufferAttribute(buf, 3, 10));
  geo.setAttribute('aPar', new THREE.InterleavedBufferAttribute(buf, 4, 13)); geo.setAttribute('aCol', new THREE.InterleavedBufferAttribute(buf, 3, 17));
  geo.setDrawRange(0, 0);
  const el = Math.hypot(SH.dx, SH.dy), soleil = [-SH.dx / el * 0.866, 0.5, SH.dy / el * 0.866];
  const uT = { value: 0 }, t0 = performance.now(), formes = atlas(), atlasMs = performance.now() - t0;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT, uVent: { value: new THREE.Vector2(VENT_XZ[0], VENT_XZ[1]) }, map: { value: formes } },
    // couleur prémultipliée : le feu s'ajoute en grande partie à l'image, la fumée la couvre, dans le même appel de dessin
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float uT; uniform vec2 uVent;
attribute vec2 coin; attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec3 aGenre; attribute vec4 aPar; attribute vec3 aCol;
varying vec2 vUv; varying vec4 vP; varying vec3 vL; varying vec3 vCol; varying vec3 vF;
const vec3 SOLEIL = vec3( ${soleil.map(v => v.toFixed(4)).join(', ')} );
void main() {
	float age = ( uT - aVie.x ) / aVie.y;
	gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); vUv = vec2( 0.0 ); vP = vec4( 0.0 ); vL = vec3( 0.0 ); vCol = vec3( 0.0 ); vF = vec3( 0.0 );
	if ( age < 0.0 || age >= 1.0 ) return;
	float t = age * aVie.y, g = aGenre.x, gr = aVie.w, miroir = fract( gr * 7.0 ) < 0.5 ? - 1.0 : 1.0;
	// seuil qui ronge la forme, opacité, douceur du bord, part de l'image couverte ; chaleur lue dans la tuile × gain
	float seuil = 0.0, alpha = aGenre.y, doux = 0.25, couvre = 1.0, chaud = 1.0, gain = 1.0, haut = 1.0, tuile = aPar.z;
	vec3 col = aCol, L = vec3( 0.0 ); vec4 mv; vec2 uv = vec2( coin.x * miroir, coin.y ) + 0.5;
	if ( g < 1.5 || ( g > 2.5 && g < 3.5 ) ) {
		// fumée, poussière, boule de feu : l'élan s'amortit, puis le vent emporte et la chaleur fait monter
		float frein = g > 2.5 ? 3.4 : 2.6, k = ( 1.0 - exp( - t * frein ) ) / frein, vf = 0.3 + 0.7 * clamp( aPar.x / 1.5, 0.0, 1.0 );
		vec3 c = aPos + aVel * k + vec3( uVent.x * vf, aPar.x, uVent.y * vf ) * ( t - k );
		c.y = max( c.y, aGenre.z + 0.05 );
		float taille = aVie.z * ( aPar.y + ( 1.0 - aPar.y ) * pow( age, g > 2.5 ? 0.4 : 0.6 ) );
		float an = abs( g - 1.0 ) < 0.5 ? ( gr - 0.5 ) * 0.6 : gr * 6.283 + ( gr - 0.5 ) * 0.9 * t, ca = cos( an ), sa = sin( an );
		mv = viewMatrix * vec4( c, 1.0 );
		float pres = - mv.z; taille = min( taille, pres * ${TAILLE_VUE} );
		vec2 o = mat2( ca, sa, - sa, ca ) * ( coin * vec2( taille, taille * ( abs( g - 1.0 ) < 0.5 ? 0.42 : 1.0 ) ) );
		if ( g > 2.5 ) o.y *= 1.0 + aPar.w;
		mv.xy += o;
		alpha *= clamp( ( pres - ${PRES} ) / 2.0, 0.0, 1.0 );
		if ( g > 2.5 ) { seuil = 0.08 + 0.8 * pow( age, 1.2 ); doux = 0.16; couvre = 0.9; gain = 1.15 + aPar.w - 0.5 * age; col *= 1.0 - 0.5 * age * age; }
		else {
			vec3 lv = ( viewMatrix * vec4( SOLEIL, 0.0 ) ).xyz;
			L = vec3( ( ca * lv.x + sa * lv.y ) * miroir, - sa * lv.x + ca * lv.y, lv.z );
			// poussière et vapeur : voile mince aux bords très doux, peu de relief ; fumée : dense, puis trouée
			if ( g > 0.5 ) { seuil = 0.04 + 0.7 * pow( age, 1.6 ); doux = 0.6; L *= 0.35; }
			else { seuil = 0.02 + 0.75 * pow( age, 1.8 ); doux = 0.55; }
			chaud = 0.0; haut = c.y + o.y - aGenre.z;
			alpha *= smoothstep( 0.0, 0.1, age ) * ( 1.0 - smoothstep( 0.72, 1.0, age ) );
			// née du feu : brun orangé un court instant, éclairée par-dessous, puis charbon ; en vieillissant elle se délave
			col = mix( col, vec3( 0.1, 0.055, 0.03 ), aPar.w * ( 1.0 - smoothstep( 0.0, 0.14, age ) ) );
			col += ( vec3( 0.16, 0.16, 0.17 ) - col ) * 0.45 * age * age;
		}
		if ( alpha <= 0.0 ) return;
	} else if ( g < 2.5 ) {
		// langue de feu : debout, ancrée par son pied, s'étire, penche avec le vent et ondule ; le seuil la ronge par la pointe
		vec3 c = aPos + aVel * t; mv = viewMatrix * vec4( c, 1.0 );
		float w = aVie.z * ( 0.85 + 0.25 * age ), h = aVie.z * aPar.y * ( 0.6 + 0.4 * sqrt( age ) ), y = coin.y + 0.5;
		vec2 vv = ( viewMatrix * vec4( uVent.x, 0.0, uVent.y, 0.0 ) ).xy;
		mv.xy += vec2( coin.x * w + ( vv.x * 0.25 + sin( t * 11.0 + gr * 40.0 ) * 0.07 ) * h * y * y, y * h );
		seuil = 0.03 + 0.8 * pow( age, 1.4 ); doux = 0.12; couvre = 0.85; gain = aPar.w;
		alpha *= min( 1.0, age * 12.0 ) * clamp( ( - mv.z - 0.8 ) / 1.2, 0.0, 1.0 );
	} else if ( g < 4.5 ) {
		// étincelle : trait étiré par sa vitesse, retombe et rebondit une fois
		vec3 c = aPos + aVel * t - vec3( 0.0, 4.9 * t * t, 0.0 ); float hs = c.y - aGenre.z; c.y = hs < 0.02 ? aGenre.z + 0.02 + abs( hs - 0.02 ) * 0.25 : c.y;
		mv = viewMatrix * vec4( c, 1.0 );
		vec2 d = ( viewMatrix * vec4( aVel - vec3( 0.0, 9.8 * t, 0.0 ), 0.0 ) ).xy; float v = length( d ); d /= max( v, 1e-4 );
		float larg = max( aVie.z, - mv.z * 0.0036 ), lng = max( larg, v * 0.045 );
		mv.xy += d * coin.y * lng + vec2( - d.y, d.x ) * coin.x * larg;
		uv = coin + 0.5; gain = 2.0 - 1.1 * age; seuil = 0.4 * age * age; doux = 0.2; couvre = 0.95; alpha *= clamp( aVie.z / larg, 0.5, 1.0 );
	} else if ( g < 5.5 ) {
		// braise : point qui monte, dérive avec le vent en zigzaguant, scintille
		float k = ( 1.0 - exp( - t * 1.4 ) ) / 1.4;
		vec3 c = aPos + aVel * k + vec3( uVent.x, aPar.x, uVent.y ) * ( t - k ) + vec3( sin( t * 5.0 + gr * 30.0 ), 0.0, cos( t * 4.1 + gr * 17.0 ) ) * 0.14 * t;
		mv = viewMatrix * vec4( c, 1.0 );
		float larg = max( aVie.z, - mv.z * 0.0032 ); mv.xy += coin * larg;
		gain = ( 1.9 - 1.1 * age ) * ( 0.75 + 0.25 * sin( t * 31.0 + gr * 50.0 ) ); seuil = 0.08 + 0.4 * age * age; doux = 0.2; couvre = 0.95;
	} else if ( g < 6.5 ) {
		// lueur : à plat sur le sol
		mv = viewMatrix * vec4( aPos + vec3( coin.x, 0.0, coin.y ) * aVie.z, 1.0 );
		gain = aPar.w; doux = 0.5; couvre = 0.0; alpha *= ( 1.0 - age ) * ( 1.0 - age );
	} else {
		// éclair du contact : cœur très clair, une ou deux images
		mv = viewMatrix * vec4( aPos, 1.0 ); mv.xy += coin * aVie.z * ( 0.6 + 0.4 * age );
		gain = 2.2 - 1.2 * age; doux = 0.3; couvre = 0.6;
	}
	vUv = ( vec2( mod( tuile, 4.0 ), floor( tuile / 4.0 ) ) + uv ) * 0.25;
	vP = vec4( seuil, alpha, 1.0 / doux, couvre ); vL = L; vCol = col; vF = vec3( chaud, haut, gain );
	gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vP; varying vec3 vL; varying vec3 vCol; varying vec3 vF;
void main() {
	vec4 s = texture2D( map, vUv );
	float x = s.b * vF.z - vP.x, a = clamp( x * vP.z, 0.0, 1.0 ) * vP.y * clamp( vF.y * 3.0, 0.0, 1.0 );
	// fumée : relief de la tuile éclairé par le soleil d'un côté, bleuté par le ciel de l'autre
	vec2 n = s.rg * 2.0 - 1.0;
	float w = clamp( ( dot( n, vL.xy ) + vL.z * ( 1.0 - 0.5 * dot( n, n ) ) ) * 0.6 + 0.4, 0.0, 1.0 );
	vec3 c = vCol * ( vec3( 0.4, 0.45, 0.55 ) + vec3( 2.3, 2.05, 1.7 ) * w * w );
	// feu : bord rouge orangé mince, corps orange, cœur jaune puis presque blanc
	vec3 f = mix( mix( vec3( 0.85, 0.1, 0.01 ), vec3( 1.35, 0.42, 0.03 ), clamp( x * 3.5, 0.0, 1.0 ) ), vec3( 1.8, 1.25, 0.35 ), clamp( x * 2.6 - 0.6, 0.0, 1.0 ) );
	f = mix( f, vec3( 2.9, 2.6, 1.7 ), clamp( x * 3.0 - 1.9, 0.0, 1.0 ) ) * vCol;
	gl_FragColor = vec4( mix( c, f, vF.x ), 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	gl_FragColor = vec4( gl_FragColor.rgb * a, a * vP.w );
}`,
  });
  const parts = new THREE.Mesh(geo, mat); parts.frustumCulled = false; parts.visible = false; parts.name = 'explosions'; parts.renderOrder = 4; scene.add(parts);

  // Deux réserves dans le même tampon : fumées [0, N_FUMEE), feu ensuite. Une naissance prend la première place libre, pour que
  // les places en vie restent groupées au début de chaque réserve : on ne dessine que jusqu'à la dernière en vie.
  const mort = new Float32Array(N).fill(-1), genres = new Uint8Array(N);
  const lots = [{ d: 0, n: N_FUMEE, libre: 0, haut: 0 }, { d: N_FUMEE, n: N_FEU, libre: 0, haut: 0 }];
  let epoch = NaN, sale0 = N, sale1 = -1, econome = false;
  const sec = (now: number) => { if (epoch !== epoch) epoch = now; return (now - epoch) / 1000; };
  const R = Math.random;
  /** Naissance d'une particule ; z : hauteur au-dessus du sol. Sans place libre, elle est abandonnée. */
  const emit = (now: number, genre: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number, taille: number, force: number,
    p0: number, p1: number, tuile: number, p3: number, r: number, g: number, b: number, delai = 0) => {
    const t = sec(now), l = lots[genre < LANGUE ? 0 : 1]; let i = l.libre;
    while (i < l.n && mort[l.d + i] > t) i++;
    if (i >= l.n) { l.libre = l.n; return; }
    l.libre = i + 1; if (i >= l.haut) l.haut = i + 1;
    const s = l.d + i, sol = groundSmooth(x, y), gr = R(); mort[s] = t + delai + vie; genres[s] = genre === BOULE && p3 > 0 ? LANGUE : genre;
    for (let k = 0, o = s * 4 * PAS; k < 4; k++, o += PAS) {
      data[o] = x; data[o + 1] = sol + z; data[o + 2] = -y; data[o + 3] = vx; data[o + 4] = vz; data[o + 5] = -vy;
      data[o + 6] = t + delai; data[o + 7] = vie; data[o + 8] = taille; data[o + 9] = gr; data[o + 10] = genre; data[o + 11] = force; data[o + 12] = sol;
      data[o + 13] = p0; data[o + 14] = p1; data[o + 15] = tuile; data[o + 16] = p3; data[o + 17] = r; data[o + 18] = g; data[o + 19] = b;
    }
    if (s < sale0) sale0 = s; if (s > sale1) sale1 = s;
  };
  const bouffee = () => Math.floor(R() * T_POINT), langue = () => T_LANGUE + Math.floor(R() * 8);
  // fumée : montée (m/s), taille de départ (part de la taille finale), chaleur (née du feu), gris
  const fumee = (now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number, taille: number, force: number, montee: number, depart: number, chaleur: number, gris: number, delai = 0) =>
    emit(now, FUMEE, x, y, z, vx, vy, vz, vie, taille, force, montee, depart, bouffee(), chaleur, gris, gris, gris * 1.06, delai);
  const flamme = (now: number, x: number, y: number, z: number, taille: number, allonge: number, vie: number, gain = 1) =>
    emit(now, LANGUE, x, y, z, 0, 0, 0.5 + R() * 0.6, vie, taille, 1, 0, allonge, langue(), gain, 1, 1, 1);
  const etincelle = (now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number, larg: number, delai = 0) =>
    emit(now, ETINCELLE, x, y, z, vx, vy, vz, vie, larg, 1, 0, 0, T_POINT, 0, 1, 1, 1, delai);
  const braise = (now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number) =>
    emit(now, BRAISE, x, y, z, vx, vy, vz, vie, 0.03 + R() * 0.025, 1, 0.9 + R() * 0.9, 0, T_POINT, 0, 1, 1, 1);
  // boule de feu : une bouffée de feu, et la fumée noire qui naît au même endroit et lui survit
  const boule = (now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, delai: number) => {
    emit(now, BOULE, x, y, z, vx, vy, vz, 0.5 + R() * 0.25, 3.8 + R() * 1.6, 1, 1.4, 0.5, bouffee(), 0, 1, 1, 1, delai);
    fumee(now, x, y, z + 0.3, vx * 0.8, vy * 0.8, vz * 0.9, 2.6 + R() * 1.6, 3.6 + R() * 1.4, 0.92, 1.4 + R() * 0.7, 0.45, 1, 0.04, delai + 0.1 + R() * 0.2);
  };
  // masse d'un foyer : bouffée de feu étirée vers le haut, qui grossit peu et monte lentement
  const masse = (now: number, x: number, y: number, z: number, ux: number, uy: number, taille: number) =>
    emit(now, BOULE, x, y, z, ux * 0.5 + (R() - 0.5) * 0.5, uy * 0.5 + (R() - 0.5) * 0.5, 1.2 + R() * 1.2, 0.3 + R() * 0.16, taille, 1, 1.0, 0.7, bouffee(), 0.35, 1, 1, 1);
  const lueur = (now: number, x: number, y: number, vie: number, rayon: number, force: number, gain: number) =>
    emit(now, LUEUR, x, y, 0.06, 0, 0, 0, vie, rayon * 2, force, 0, 0, T_POINT, gain, 1, 1, 1);

  // Épaves et voitures abîmées : instant de la dernière image vue et restes d'émission de chaque foyer
  const feux = new Map<number, { t: number; t0: number; x: number; y: number; r: number[] }>();
  /** Nombre de naissances d'un foyer pendant dt, à la cadence c (par seconde) : le reste est gardé pour l'image suivante. */
  const du = (r: number[], k: number, c: number, dt: number) => { r[k] += c * dt; const n = Math.floor(r[k]); r[k] -= n; return n; };

  return {
    contact(x, y, now, niveau, nx, ny) {
      const fort = niveau >= 2, tx = -ny, ty = nx;
      // éclair au point de contact et reflet bref au sol, plus large que les voitures
      emit(now, ECLAIR, x, y, 0.45, 0, 0, 0, fort ? 0.09 : 0.07, fort ? 2.2 : 1.4, 1, 0, 0, T_POINT, 0, 1, 1, 1);
      lueur(now, x, y, 0.16, fort ? 3.4 : 2.6, 0.5, 0.55);
      // poussière gris-beige, née au sol de part et d'autre des voitures, qui file le long de la tôle : large et basse
      for (let i = 0, n = fort ? 16 : 10; i < n; i++) {
        const c = (i % 2 ? -1 : 1) * (0.7 + R() * 1.1), a = R() * 6.283, v = 2.2 + R() * (fort ? 4.5 : 3), g = 0.4 + R() * 0.08;
        emit(now, POUSSIERE, x + tx * c + Math.cos(a) * 0.35, y + ty * c + Math.sin(a) * 0.35, 0.22 + R() * 0.2, tx * Math.sign(c) * v + Math.cos(a) * 0.7, ty * Math.sign(c) * v + Math.sin(a) * 0.7, 0.25,
          (fort ? 1.2 : 1.0) + R() * 0.45, (fort ? 3.4 : 2.7) + R() * 0.9, 0.5 + R() * 0.15, 0.1, 0.4, bouffee(), 0, g, g * 0.93, g * 0.82, R() * 0.05);
      }
      // étincelles fines, rasantes, en éventail le long de la tangente, de part et d'autre des voitures
      for (let i = 0, n = fort ? 70 : 42; i < n; i++) {
        const c = (i % 2 ? -1 : 1) * (0.45 + R() * 0.55), s = (R() - 0.5) * 0.9, v = (fort ? 8 : 7) + R() * R() * (fort ? 13 : 9);
        etincelle(now, x + tx * c * 0.5, y + ty * c * 0.5, 0.25 + R() * 0.35, (tx * c + nx * s) * v, (ty * c + ny * s) * v, 0.5 + R() * (fort ? 3.4 : 2.4), 0.2 + R() * R() * 0.4, 0.032 + R() * 0.024, R() * R() * 0.14);
      }
    },
    moteur(x, y, now) {
      // deux fumées distinctes : charbon dense au capot, vapeur claire qui rampe
      fumee(now, x + (R() - 0.5) * 0.4, y + (R() - 0.5) * 0.4, 0.85 + R() * 0.2, (R() - 0.5) * 0.8, (R() - 0.5) * 0.8, 0.9 + R() * 0.7, 1.3 + R() * 0.7, 1.7 + R() * 0.7, 0.9, 0.8, 0.4, 0, 0.045);
      emit(now, POUSSIERE, x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.6, 0.25 + R() * 0.15, (R() - 0.5) * 1.6, (R() - 0.5) * 1.6, 0.2, 1.2 + R() * 0.6, 2.6 + R() * 0.8, 0.36, 0.2, 0.35, bouffee(), 0, 0.6, 0.65, 0.72);
    },
    boom(x, y, now) {
      emit(now, ECLAIR, x, y, 0.9, 0, 0, 0, 0.1, 4.5, 1, 0, 0, T_POINT, 0, 1, 1, 1);
      lueur(now, x, y, 0.9, 9, 0.6, 0.7);
      // le feu jaillit du point de contact ; l'essentiel de la boule de feu sort de l'épave elle-même (epave), pour qu'elle la suive
      for (let i = 0; i < 6; i++) { const a = R() * 6.283, v = 1 + R() * 4; boule(now, x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, 0.7 + R() * 0.7, Math.cos(a) * v, Math.sin(a) * v, 1.5 + R() * 4, 0); }
      for (let i = 0; i < 46; i++) { const a = R() * 6.283, v = 4 + R() * 12; etincelle(now, x, y, 0.8, Math.cos(a) * v, Math.sin(a) * v, 2 + R() * 9, 0.35 + R() * 0.7, 0.04 + R() * 0.03); }
      for (let i = 0; i < 26; i++) { const a = R() * 6.283, v = 1 + R() * 5; braise(now, x, y, 1 + R(), Math.cos(a) * v, Math.sin(a) * v, 3 + R() * 6, 1.4 + R() * 1.4); }
    },
    smoke(x, y, now) { fumee(now, x + (R() - 0.5) * 1.2, y + (R() - 0.5) * 1.2, 0.9 + R() * 0.5, 0, 0, 1 + R(), 1.8 + R() * 0.8, 2 + R(), 0.6, 1.2, 0.35, 0, 0.14); },
    epave(cle, x, y, h, modele, hs, d, now) {
      let f = feux.get(cle); if (!f) feux.set(cle, f = { t: now, t0: -1, x, y, r: [0, 0, 0, 0, 0, 0, 0, 0, 0] });
      const dt = Math.min(0.1, Math.max(0, (now - f.t) / 1000)), loin = Math.max(0, Math.min(1, (d - LOIN_0) / (LOIN_1 - LOIN_0))), q = (1 - 0.5 * loin) * (econome ? 0.5 : 1), F = FOYERS[modele] ?? FOYERS[0], r = f.r;
      // vitesse de la voiture, lue entre deux images : ce qui naît d'une épave qui glisse part avec elle
      const ux = dt > 0 ? (x - f.x) / dt : 0, uy = dt > 0 ? (y - f.y) / dt : 0; f.t = now; f.x = x; f.y = y;
      const ch = Math.cos(h), sh = Math.sin(h), mx = x + ch * F.moteur[0], my = y + sh * F.moteur[0], zm = F.moteur[1];
      if (!hs) { for (let n = du(r, 0, 3.2 * q, dt); n > 0; n--) fumee(now, mx + (R() - 0.5) * 0.4, my + (R() - 0.5) * 0.4, zm + 0.1, 0, 0, 0.8 + R() * 0.5, 1.8 + R() * 0.8, 1.3 + R() * 0.5, 0.6, 1.1, 0.35, 0, 0.1); return; }
      if (f.t0 < 0) f.t0 = now;
      // les premiers instants : la boule de feu sort de la caisse, d'un bout à l'autre
      if (now - f.t0 < BOULE_S * 1000) for (let n = du(r, 7, 24 * q, dt); n > 0; n--) {
        const a = (R() * 2 - 1) * 1.6 * F.l, an = R() * 6.283, v = R() * 3.5;
        boule(now, x + ch * a + (R() - 0.5), y + sh * a + (R() - 0.5), 0.6 + R() * 0.8, ux * 0.7 + Math.cos(an) * v, uy * 0.7 + Math.sin(an) * v, 1.5 + R() * 5.5, 0);
      }
      // foyer principal : le moteur. Une masse dense et déchirée (bouffées de feu qui se relaient au même endroit, cœur presque
      // blanc), et de petites langues qui s'en détachent par le haut
      for (let n = du(r, 0, 15 * q, dt); n > 0; n--) masse(now, mx + (R() - 0.5) * 0.7 * F.l, my + (R() - 0.5) * 0.7 * F.l, zm + 0.15 + R() * 0.25, ux, uy, (1.15 + R() * 0.5) * F.l);
      for (let n = du(r, 8, 7 * q, dt); n > 0; n--) flamme(now, mx + (R() - 0.5) * 0.9 * F.l, my + (R() - 0.5) * 0.9 * F.l, zm + 0.4 + R() * 0.35, (0.4 + R() * 0.3) * F.l, 1.2 + R() * 0.4, 0.24 + R() * 0.16, 1.1);
      // habitacle : le feu sort par les vitres avant, d'un côté puis de l'autre, contre le foyer du moteur
      for (let n = du(r, 1, 8 * q, dt); n > 0; n--) {
        const c = R() < 0.5 ? -1 : 1, a = F.cabine[0] + (0.3 + (R() - 0.5) * 0.5) * F.l, px = x + ch * a - sh * c * F.cabine[1], py = y + sh * a + ch * c * F.cabine[1];
        if (R() < 0.7) masse(now, px, py, F.cabine[2] + 0.1 + R() * 0.15, ux, uy, (0.75 + R() * 0.3) * F.l); else flamme(now, px, py, F.cabine[2] + 0.3 + R() * 0.2, (0.35 + R() * 0.2) * F.l, 1.4 + R() * 0.5, 0.24 + R() * 0.14, 1);
      }
      // sous le moteur : une flamme basse et large qui lèche le sol, d'un côté puis de l'autre
      for (let n = du(r, 2, 5 * q, dt); n > 0; n--) {
        const a = F.moteur[0] + (R() - 0.5) * 0.9 * F.l, c = R() < 0.5 ? -1 : 1;
        flamme(now, x + ch * a - sh * c * F.bas[1], y + sh * a + ch * c * F.bas[1], 0.02, 1.0 + R() * 0.5, 0.35 + R() * 0.15, 0.3 + R() * 0.2, 0.95);
      }
      for (let n = du(r, 3, 16 * q * (1 - loin), dt); n > 0; n--) braise(now, mx + (R() - 0.5) * 0.8, my + (R() - 0.5) * 0.8, zm + 0.4 + R() * 1.0, (R() - 0.5) * 1.6, (R() - 0.5) * 1.6, 1.5 + R() * 2.5, 1.2 + R() * 1.3);
      // fumée : brune et mince à la pointe des flammes, puis charbon qui s'élargit en montant ; une seconde, plus claire, de l'habitacle
      for (let n = du(r, 4, 4.6 * q, dt); n > 0; n--) fumee(now, mx + (R() - 0.5) * 0.5, my + (R() - 0.5) * 0.5, zm + 0.7 + R() * 0.4, ux * 0.5 + (R() - 0.5) * 0.6, uy * 0.5 + (R() - 0.5) * 0.6, 2.2 + R() * 1.2, 3.8 + R() * 1.2, 3.6 + R() * 1.4, 0.95, 1.7 + R() * 0.5, 0.36, 1, 0.035);
      for (let n = du(r, 5, 1.8 * q, dt); n > 0; n--) fumee(now, x + ch * F.cabine[0] + (R() - 0.5) * 0.8, y + sh * F.cabine[0] + (R() - 0.5) * 0.8, F.cabine[2] + 0.7, ux * 0.5, uy * 0.5, 1.8 + R(), 2.6 + R(), 2.4 + R(), 0.75, 1.5, 0.35, 0.8, 0.06);
      // lumière chaude qui vacille au sol près du foyer
      for (let n = du(r, 6, 8 * q, dt); n > 0; n--) lueur(now, mx + (R() - 0.5) * 0.4, my + (R() - 0.5) * 0.4, 0.2 + R() * 0.1, 2.4 + R() * 1.2, 0.42, 0.35 + R() * 0.25);
    },
    oublie(cle) { feux.delete(cle); },
    sobre(oui) { econome = oui; },
    update(now) {
      const t = sec(now);
      if (t < uT.value - 0.5) { mort.fill(-1); for (let o = 7; o < data.length; o += PAS) data[o] = 0; sale0 = 0; sale1 = N - 1; }   // horloge revenue en arrière (tests) : tout s'éteint
      uT.value = t;
      for (const l of lots) { l.libre = 0; while (l.haut > 0 && mort[l.d + l.haut - 1] <= t) l.haut--; }
      const fin = lots[1].haut ? N_FUMEE + lots[1].haut : lots[0].haut;
      geo.setDrawRange(0, fin * 6); parts.visible = fin > 0;
      if (sale1 >= sale0) { buf.addUpdateRange(sale0 * 4 * PAS, (sale1 - sale0 + 1) * 4 * PAS); buf.needsUpdate = true; sale0 = N; sale1 = -1; }
    },
    stats(now) {
      const t = sec(now), o = { vivantes: 0, feu: 0, boule: 0, fumee: 0, etincelles: 0, dessine: parts.visible, sommets: geo.drawRange.count / 6 * 4, atlasMs };
      for (let s = 0; s < N; s++) if (mort[s] > t && t >= data[s * 4 * PAS + 6] - 1e-3) { o.vivantes++; const g = genres[s]; if (g === BOULE) o.boule++; if (g === LANGUE || g === BOULE) o.feu++; else if (g < LANGUE) o.fumee++; else if (g === ETINCELLE) o.etincelles++; }
      return o;
    },
  };
}
