// Rendu des explosions de voitures : boule de feu, fumée noire, étincelles et lueur au sol dans un seul maillage instancié (un draw
// call pendant l'explosion, aucun au repos). Comme effects.ts, les particules vivent dans le vertex shader : le processeur n'écrit
// qu'à la naissance. Pas de lumière ajoutée : en changer le nombre ferait recompiler tous les programmes.
import * as THREE from 'three';
import { VENT_XZ } from './effects';
import { SH } from './soleil';

const MAX = 512, PAS = 12;              // flottants par particule : départ (3), vitesse (3), naissance / durée / taille / graine (4), genre, force (2)
// FLAMME : langue de feu dressée ; FEU : volute de la boule, qui refroidit en fumée ; de 1 à 1,4, la fumée s'éclaircit (noire, grise, poussière)
const FLAMME = -1, FEU = 0, FUMEE = 1, POUSSIERE = 1.4, ETINCELLE = 2, LUEUR = 3;

export interface Explosions {
  /** Explosion en (x, y) du jeu. */
  boom(x: number, y: number, now: number): void;
  /** Bouffée noire d'une voiture qui fume encore. */
  smoke(x: number, y: number, now: number, epaisse?: boolean): void;
  /** Une langue de feu d'une voiture qui brûle ; lueur : avec un reflet au sol. */
  flamme(x: number, y: number, now: number, lueur: boolean): void;
  update(now: number): void;
  /** Pour les tests : particules en vie, maillage dessiné ou non. */
  stats(now: number): { vivantes: number; dessine: boolean };
}

// Textures calculées au chargement (quelques ms), graine fixe. BRUIT : 64 × 64, se répète sans couture. volutes() : quatre bouffées
// de 128 px en relief, amas de bosses comme un chou-fleur : normale (r, v), saillie de la bosse (b, 0 au creux), densité (a).
const BN = 64;
let graine = 23; const rnd = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const BRUIT = (() => {
  const o = new Float32Array(BN * BN), l = (t: number) => t * t * (3 - 2 * t);
  for (let n = 4, amp = 0.5; n <= 32; n *= 2, amp /= 1.8) {
    const g = Array.from({ length: n * n }, rnd);
    for (let y = 0; y < BN; y++) for (let x = 0; x < BN; x++) {
      const u = x * n / BN, v = y * n / BN, a = u | 0, b = v | 0, fu = l(u - a), fv = l(v - b), a1 = (a + 1) % n, b1 = (b + 1) % n;
      o[y * BN + x] += amp * ((g[b * n + a] * (1 - fu) + g[b * n + a1] * fu) * (1 - fv) + (g[b1 * n + a] * (1 - fu) + g[b1 * n + a1] * fu) * fv);
    }
  }
  let lo = 9, hi = -9; for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return Uint8Array.from(o, v => (v - lo) / (hi - lo) * 255);
})();
function volutes(): Uint8Array {
  const N = 128, W = 256, out = new Uint8Array(W * W * 4), h = new Float32Array(N * N), bos = new Float32Array(N * N), den = new Float32Array(N * N);
  for (let k = 0; k < 4; k++) {
    h.fill(-0.4); bos.fill(0); den.fill(0);
    for (let i = 0; i < 74; i++) {                                               // d'abord le corps, puis des bosses de plus en plus petites à sa surface
      const gros = i < 9, a = rnd() * 6.283, d = Math.sqrt(rnd()) * (gros ? 0.36 : 0.66), r = gros ? 0.27 + rnd() * 0.13 : 0.1 + rnd() * 0.16;
      const cx = Math.cos(a) * d, cy = Math.sin(a) * d, cz = gros ? 0 : Math.sqrt(Math.max(0, 0.42 - d * d)) * 0.62;
      const px = (v: number) => (v + 1) * N / 2;
      for (let y = Math.max(0, px(cy - r) | 0); y < Math.min(N, px(cy + r) + 1); y++) for (let x = Math.max(0, px(cx - r) | 0); x < Math.min(N, px(cx + r) + 1); x++) {
        const b = BRUIT[(y * 2 % BN) * BN + (x * 2 + k * 17) % BN] / 255 - 0.5, dx = (x + 0.5) * 2 / N - 1 - cx, dy = (y + 0.5) * 2 / N - 1 - cy, q = Math.hypot(dx, dy) / r + b * 0.35;
        if (q >= 1) continue;
        const o = y * N + x, s = Math.sqrt(1 - Math.max(0, q) ** 2), z = cz + r * s;
        if (z > h[o]) { h[o] = z; bos[o] = s; } den[o] = Math.max(den[o], (1 - q) * (gros ? 1.5 : 1.1));
      }
    }
    const H = (x: number, y: number) => h[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = y * N + x, t = ((y + (k >> 1) * N) * W + x + (k & 1) * N) * 4, gx = (H(x - 2, y) - H(x + 2, y)) * 14, gy = (H(x, y - 2) - H(x, y + 2)) * 14, n = 1 / Math.hypot(gx, gy, 1);
      out[t] = 127.5 + 127 * gx * n; out[t + 1] = 127.5 + 127 * gy * n; out[t + 2] = bos[o] * 255; out[t + 3] = Math.min(1, den[o]) * 255;
    }
  }
  return out;
}
/** Vers le soleil (repère du rendu), d'après les ombres au sol (soleil.ts). */
const SOLEIL = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();

export function buildExplosions(scene: THREE.Scene): Explosions {
  const vol = new THREE.DataTexture(volutes(), 256, 256); vol.magFilter = THREE.LinearFilter; vol.minFilter = THREE.LinearMipmapLinearFilter; vol.generateMipmaps = true; vol.needsUpdate = true;
  const bru = new THREE.DataTexture(BRUIT, BN, BN, THREE.RedFormat); bru.wrapS = bru.wrapT = THREE.RepeatWrapping; bru.magFilter = bru.minFilter = THREE.LinearFilter; bru.unpackAlignment = 1; bru.needsUpdate = true;
  const data = new Float32Array(MAX * PAS).fill(-1e6), buf = new THREE.InstancedInterleavedBuffer(data, PAS);
  buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aPos', new THREE.InterleavedBufferAttribute(buf, 3, 0)); geo.setAttribute('aVel', new THREE.InterleavedBufferAttribute(buf, 3, 3));
  geo.setAttribute('aVie', new THREE.InterleavedBufferAttribute(buf, 4, 6)); geo.setAttribute('aGenre', new THREE.InterleavedBufferAttribute(buf, 2, 10));
  geo.instanceCount = MAX;
  const uT = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT, uVent: { value: new THREE.Vector2(VENT_XZ[0], VENT_XZ[1]) }, uSoleil: { value: SOLEIL }, vol: { value: vol }, bruit: { value: bru } },
    // couleur prémultipliée : feu, étincelles et lueur s'ajoutent à l'image, la fumée la couvre, dans le même appel de dessin
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float uT; uniform vec2 uVent; uniform vec3 uSoleil;
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec2 aGenre;
varying vec2 vUv; varying vec4 vEtat; varying vec3 vSol; varying vec2 vHaut; varying vec2 vFond;   // âge (0 à 1), genre, force, graine ; soleil et haut dans le repère du carré ; hauteur au sol, recul
void main() {
	float age = ( uT - aVie.x ) / aVie.y;
	vUv = position.xy + 0.5; vEtat = vec4( age, aGenre, aVie.w ); vSol = vec3( 0.0 ); vHaut = vec2( 0.0 ); vFond = vec2( 1.0, 9.0 );
	if ( age < 0.0 || age >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
	float t = age * aVie.y;
	if ( aGenre.x > 2.5 ) {                                                       // lueur : à plat sur le sol
		gl_Position = projectionMatrix * viewMatrix * vec4( aPos + vec3( position.x, 0.0, position.y ) * aVie.z, 1.0 ); return;
	}
	if ( aGenre.x > 1.5 ) {                                                       // étincelle (force 1 : retombe ; négative : braise qui monte avec le vent) : trait dans le sens de sa course
		vec3 v = aVel - vec3( 0.0, 9.8 * t * aGenre.y, 0.0 ), c = aPos + aVel * t - vec3( 0.0, 4.9 * t * t * aGenre.y, 0.0 );
		if ( aGenre.y < 0.0 ) c.xz += uVent * t + 0.25 * vec2( sin( t * 5.0 + aVie.w * 40.0 ), cos( t * 4.0 + aVie.w * 60.0 ) );
		c.y = max( c.y, 0.05 );
		vec4 mv = viewMatrix * vec4( c, 1.0 ); vec2 d = ( viewMatrix * vec4( v, 0.0 ) ).xy; float vit = length( d ); d = normalize( d + vec2( 1e-4 ) );
		float l = max( aVie.z, - mv.z * 0.0028 );                                   // jamais plus fine qu'un pixel : pas de pointillés
		mv.xy += d * position.y * ( l + ( aGenre.y < 0.0 ? 0.0 : min( 1.1, vit * 0.045 ) ) ) + vec2( - d.y, d.x ) * position.x * l;
		gl_Position = projectionMatrix * mv; return;
	}
	if ( aGenre.x < - 0.5 ) {                                                     // langue de feu : dressée, ancrée par le bas
		vec4 mv = viewMatrix * vec4( aPos + aVel * t + vec3( 0.0, ( position.y + 0.42 ) * aVie.z * 1.5, 0.0 ), 1.0 );
		mv.x += position.x * aVie.z; vFond.y = - mv.z; gl_Position = projectionMatrix * mv; return;
	}
	float k = ( 1.0 - exp( - t * 3.6 ) ) / 3.6;                                   // l'élan s'amortit, puis le vent emporte et la chaleur fait monter
	vec3 c = aPos + aVel * k + vec3( uVent.x, aGenre.x < 0.5 ? 1.6 : 1.7 - 3.6 * ( aGenre.x - 1.0 ), uVent.y ) * ( t - k );
	float taille = aVie.z * ( aGenre.x < 0.5 ? 0.35 + 0.85 * pow( age, 0.35 ) : 0.5 + 1.5 * sqrt( age ) ), an = aVie.w * 6.283 + ( aVie.w - 0.5 ) * 1.2 * t, co = cos( an ), si = sin( an );
	vec2 q = mat2( co, si, - si, co ) * position.xy * taille; mat2 inv = mat2( co, - si, si, co );
	vec3 s = ( viewMatrix * vec4( uSoleil, 0.0 ) ).xyz; vSol = vec3( inv * s.xy, s.z ); vHaut = inv * vec2( 0.0, 1.0 );
	vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xy += q;
	vFond = vec2( c.y + viewMatrix[ 1 ][ 0 ] * q.x + viewMatrix[ 1 ][ 1 ] * q.y, - mv.z );
	float g = floor( fract( aVie.w * 7.0 ) * 4.0 ); vUv = ( vUv + vec2( mod( g, 2.0 ), floor( g / 2.0 ) ) ) * 0.5;
	gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D vol; uniform sampler2D bruit; varying vec2 vUv; varying vec4 vEtat; varying vec3 vSol; varying vec2 vHaut; varying vec2 vFond;
vec3 feu( float h ) {                                                           // couleur du feu : rouge sombre, orangé, jaune, presque blanc
	vec3 c = mix( vec3( 0.0 ), vec3( 0.6, 0.05, 0.004 ), smoothstep( 0.0, 0.3, h ) ); c = mix( c, vec3( 0.98, 0.3, 0.012 ), smoothstep( 0.2, 0.6, h ) );
	return mix( c, vec3( 1.12, 0.78, 0.2 ), smoothstep( 0.62, 1.2, h ) );
}
void main() {
	float age = vEtat.x, a, couvre = 0.0; vec3 c;
	if ( vEtat.y > 2.5 ) { float d = length( vUv - 0.5 ) * 2.0; a = pow( max( 0.0, 1.0 - d ), 2.0 ) * pow( 1.0 - age, 2.0 ) * smoothstep( 0.0, 0.06, age ) * 0.7; c = vec3( 1.0, 0.36, 0.07 ); }
	else if ( vEtat.y > 1.5 ) { vec2 d = abs( vUv - 0.5 ) * 2.0; a = ( 1.0 - d.x * d.x ) * ( 1.0 - d.y ) * ( 1.0 - age * age ) * 1.4; a = min( a, 1.0 ); c = mix( vec3( 1.3, 0.95, 0.4 ), vec3( 1.0, 0.27, 0.02 ), smoothstep( 0.0, 0.7, age ) ); couvre = 0.7; }
	else if ( vEtat.y < - 0.5 ) {
		vec2 p = vUv; float g = vEtat.w * 9.0;
		float n = texture2D( bruit, vec2( p.x * 0.55 + g, p.y * 0.5 - age * 0.75 ) ).r, m = texture2D( bruit, vec2( p.x * 1.5 + g * 1.7, p.y * 1.0 - age * 1.5 ) ).r;
		float x = abs( ( p.x - 0.5 ) * 2.0 + ( n - 0.5 ) * 1.5 * p.y ), l = 0.8 * pow( 1.0 - p.y, 0.7 ) * smoothstep( - 0.05, 0.16, p.y );
		float h = 1.0 - x / max( l, 0.03 ) + ( n * 0.6 + m * 0.4 - 0.5 ) * ( 0.9 + 2.6 * p.y ) - p.y * 0.35;
		h *= smoothstep( 0.0, 0.18, age ) * ( 1.0 - smoothstep( 0.6, 1.0, age ) );
		a = smoothstep( 0.02, 0.3, h ) * vEtat.z; c = feu( 0.24 + h * 0.8 ); couvre = 0.75;
	}
	else {
		vec4 s = texture2D( vol, vUv ); vec2 e = s.rg * 2.0 - 1.0; e *= 0.8; vec3 nv = vec3( e, sqrt( max( 0.04, 1.0 - dot( e, e ) ) ) );
		float n = texture2D( bruit, vUv * 1.7 + vEtat.w * 5.0 ).r, clair = clamp( ( vEtat.y - 1.0 ) * 2.5, 0.0, 1.0 );
		float soleil = clamp( dot( nv, vSol ) * 0.65 + 0.35, 0.0, 1.0 ), ciel = 0.5 + 0.5 * dot( nv.xy, vHaut );
		vec3 alb = mix( vec3( 0.03, 0.028, 0.027 ), vec3( 0.42, 0.37, 0.3 ), clair );
		c = alb * ( vec3( 2.5, 2.1, 1.65 ) * soleil + vec3( 0.42, 0.52, 0.68 ) * ciel ) * ( 0.68 + 0.32 * s.b );   // face au soleil, face au ciel, creux sombres
		couvre = 1.0;
		// la bouffée se déchire et se troue en vieillissant, au lieu de pâlir d'un bloc
		float use = vEtat.y < 0.5 ? smoothstep( 0.35, 1.0, age ) : age * age * 0.9 + 0.08;
		a = smoothstep( use, use + 0.32 + 0.4 * age, s.a * ( 0.62 + 0.6 * n ) );
		if ( vEtat.y < 0.5 ) { float h = 1.22 - age * 2.5 + ( n - 0.5 ) * 0.9 + ( 0.55 - s.b ) * 0.55; c = c * ( 1.0 - clamp( h, 0.0, 0.8 ) ) + feu( h ) * ( 0.6 + 0.4 * s.b ); }
		else { a *= vEtat.z * smoothstep( 0.0, 0.12, age ) * ( 1.0 - smoothstep( 0.55, 1.0, age ) ); if ( vEtat.y < 1.1 ) c += vec3( 0.26, 0.06, 0.006 ) * max( 0.0, 1.0 - age * 6.0 ) * ( 1.0 - ciel ); }   // dessous rougi par le feu
		a *= smoothstep( 0.0, 0.5, vFond.x ) * smoothstep( 0.8, 3.2, vFond.y );        // fond au ras du sol et contre la caméra
	}
	gl_FragColor = vec4( c, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	gl_FragColor = vec4( gl_FragColor.rgb * a, a * couvre );
}`,
  });
  const parts = new THREE.Mesh(geo, mat); parts.frustumCulled = false; parts.visible = false; parts.name = 'explosions'; parts.renderOrder = 4; scene.add(parts);

  let pn = 0, epoch = NaN, fin = -1, sale = false;
  const sec = (now: number) => { if (epoch !== epoch) epoch = now; return (now - epoch) / 1000; };
  const emit = (now: number, genre: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number, taille: number, force = 1, delai = 0) => {
    const t = sec(now) + delai, o = (pn++ % MAX) * PAS;
    data[o] = x; data[o + 1] = z; data[o + 2] = -y; data[o + 3] = vx; data[o + 4] = vz; data[o + 5] = -vy;
    data[o + 6] = t; data[o + 7] = vie; data[o + 8] = taille; data[o + 9] = Math.random(); data[o + 10] = genre; data[o + 11] = force;
    if (t + vie > fin) fin = t + vie; sale = true;
  };
  const R = Math.random;
  return {
    boom(x, y, now) {
      emit(now, LUEUR, x, y, 0.06, 0, 0, 0, 1, 20);
      // poussière chassée au ras du sol, en anneau ; fumée qui prend le relais de la boule ; puis la boule et ses étincelles
      for (let i = 0; i < 14; i++) { const a = (i + R()) / 14 * 6.283, v = 7 + R() * 5; emit(now, POUSSIERE, x + Math.cos(a), y + Math.sin(a), 0.4, Math.cos(a) * v, Math.sin(a) * v, 0.5, 1.2 + R() * 0.7, 1.3 + R() * 0.6, 0.5); }
      for (let i = 0; i < 9; i++) emit(now, FUMEE, x + (R() - 0.5) * 2, y + (R() - 0.5) * 2, 1.6 + R() * 1.6, (R() - 0.5) * 2, (R() - 0.5) * 2, 3 + R() * 4, 3 + R() * 1.6, 2 + R() * 1.1, 0.9, 0.45 + i * 0.09);
      for (let i = 0; i < 22; i++) { const a = R() * 6.283, u = Math.sqrt(R()), v = u * 7, haut = i % 3 === 0; emit(now, FEU, x + Math.cos(a) * u * 0.7, y + Math.sin(a) * u * 0.7, 0.8 + R() * 0.6, Math.cos(a) * v, Math.sin(a) * v, haut ? 6 + R() * 6 : 1 + R() * 5, 0.95 + R() * 0.75, 2.5 + R() * 1.7, 1, R() * 0.1); }
      for (let i = 0; i < 46; i++) { const a = R() * 6.283, v = 5 + R() * 13; emit(now, ETINCELLE, x, y, 0.7, Math.cos(a) * v, Math.sin(a) * v, 1.5 + R() * 9, 0.5 + R() * 0.8, 0.028 + R() * 0.025); }
    },
    smoke(x, y, now, epaisse = false) {
      if (epaisse) { emit(now, FUMEE, x + (R() - 0.5) * 0.7, y + (R() - 0.5) * 0.7, 1.7, 0, 0, 2.2 + R() * 1.2, 3 + R() * 1.2, 1.5 + R() * 0.8, 0.92); return; }
      emit(now, FUMEE + 0.12, x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.6, 1.1, 0, 0, 1.4 + R(), 1.8 + R() * 0.8, 1 + R() * 0.5, 0.6);
    },
    flamme(x, y, now, lueur) {
      emit(now, FLAMME, x + (R() - 0.5) * 0.9, y + (R() - 0.5) * 0.9, 0.72 + R() * 0.12, 0, 0, 0.15, 0.5 + R() * 0.35, 1 + R() * 0.75);
      if (R() < 0.45) emit(now, ETINCELLE, x + (R() - 0.5), y + (R() - 0.5), 1.2 + R() * 0.5, 0, 0, 1.4 + R() * 1.6, 1.1 + R(), 0.022, -0.06);
      if (lueur) emit(now, LUEUR, x, y, 0.06, 0, 0, 0, 0.7, 6 + R() * 2);
    },
    update(now) {
      const t = sec(now);
      if (t < uT.value - 0.5) { for (let o = 7; o < data.length; o += PAS) data[o] = 0; fin = -1; sale = true; }   // horloge revenue en arrière (tests) : tout s'éteint
      uT.value = t; parts.visible = t < fin;
      if (sale) { sale = false; buf.needsUpdate = true; }
    },
    stats(now) {
      const t = sec(now); let n = 0;
      for (let o = 0; o < data.length; o += PAS) if (t >= data[o + 6] && t < data[o + 6] + data[o + 7]) n++;
      return { vivantes: n, dessine: parts.visible };
    },
  };
}
