// Rendu des explosions de voitures : boule de feu, fumée noire, étincelles et lueur au sol dans un seul maillage instancié (un draw
// call pendant l'explosion, aucun au repos). Comme effects.ts, les particules vivent dans le vertex shader : le processeur n'écrit
// qu'à la naissance. Pas de lumière ajoutée : en changer le nombre ferait recompiler tous les programmes.
import * as THREE from 'three';
import { VENT_XZ } from './effects';

const MAX = 512, PAS = 12;              // flottants par particule : départ (3), vitesse (3), naissance / durée / taille / graine (4), genre, force (2)
const FEU = 0, FUMEE = 1, ETINCELLE = 2, LUEUR = 3;
// Entre FUMEE et ETINCELLE, le genre porte la teinte de la fumée : 1 noire, GRISE fumée grise, POUSSIERE claire et basse
const GRISE = 1.25, POUSSIERE = 1.4;

// Les émissions (contact selon la gravité, explosion de l'épave, épave qui fume et brûle) sont séparées du rendu des particules :
// le jeu n'appelle que cette interface.
export interface Explosions {
  /** Contact de deux voitures en (x, y), de normale (nx, ny) : étincelles et poussière grise au ras du sol ; niveau 2 (choc moyen
   *  ou plus) : davantage, et de la fumée grise. Ni boule de feu ni lueur. */
  contact(x: number, y: number, now: number, niveau: number, nx: number, ny: number): void;
  /** Explosion d'une épave en (x, y) du jeu. */
  boom(x: number, y: number, now: number): void;
  /** Bouffée noire d'une voiture qui fume encore. */
  smoke(x: number, y: number, now: number, epaisse?: boolean): void;
  /** Une langue de feu d'une voiture qui brûle ; lueur : avec un reflet au sol. */
  flamme(x: number, y: number, now: number, lueur: boolean): void;
  update(now: number): void;
  /** Pour les tests : particules en vie, dont flammes et lueurs, maillage dessiné ou non. */
  stats(now: number): { vivantes: number; feu: number; dessine: boolean };
}

export function buildExplosions(scene: THREE.Scene): Explosions {
  // Nuage (64 px) : amas de lobes ; le shader le lit deux fois, à deux échelles, pour déchirer les flammes
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  let sd = 23; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.283, d = i ? 5 + rnd() * 13 : 0, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d, r = i ? 6 + rnd() * 6 : 17;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${i ? 0.4 : 0.7})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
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
    uniforms: { uT, uVent: { value: new THREE.Vector2(VENT_XZ[0], VENT_XZ[1]) }, map: { value: new THREE.CanvasTexture(cv) } },
    // couleur prémultipliée : feu, étincelles et lueur s'ajoutent à l'image, la fumée la couvre, dans le même appel de dessin
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float uT; uniform vec2 uVent;
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec2 aGenre;
varying vec2 vUv; varying vec4 vEtat;   // âge (0 à 1), genre, force, graine
void main() {
	float age = ( uT - aVie.x ) / aVie.y;
	vUv = position.xy + 0.5; vEtat = vec4( age, aGenre, aVie.w );
	if ( age < 0.0 || age >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
	float t = age * aVie.y;
	if ( aGenre.x > 2.5 ) {                                                       // lueur : à plat sur le sol
		gl_Position = projectionMatrix * viewMatrix * vec4( aPos + vec3( position.x, 0.0, position.y ) * aVie.z, 1.0 ); return;
	}
	if ( aGenre.x > 1.5 ) {                                                       // étincelle : trait étiré dans le sens de sa course, retombe
		vec3 c = aPos + aVel * t - vec3( 0.0, 4.9 * t * t, 0.0 ); c.y = max( c.y, 0.05 );
		vec4 mv = viewMatrix * vec4( c, 1.0 );
		vec2 d = ( viewMatrix * vec4( aVel - vec3( 0.0, 9.8 * t, 0.0 ), 0.0 ) ).xy; d = normalize( d + vec2( 1e-4 ) );
		mv.xy += d * position.y * aVie.z * 7.0 + vec2( - d.y, d.x ) * position.x * aVie.z;
		gl_Position = projectionMatrix * mv; return;
	}
	float k = ( 1.0 - exp( - t * 3.2 ) ) / 3.2;                                   // l'élan s'amortit, puis le vent emporte et la chaleur fait monter
	vec3 c = aPos + aVel * k + vec3( uVent.x, aGenre.x < 0.5 ? 0.8 : 1.5 - 3.0 * ( aGenre.x - 1.0 ), uVent.y ) * ( t - k );
	float taille = aVie.z * ( aGenre.x < 0.5 ? 0.45 + 0.75 * sqrt( age ) : 0.5 + 1.5 * sqrt( age ) ), an = aVie.w * 6.283 + ( aVie.w - 0.5 ) * 1.6 * t;
	vec4 mv = viewMatrix * vec4( c, 1.0 );
	mv.xy += mat2( cos( an ), sin( an ), - sin( an ), cos( an ) ) * position.xy * taille;
	gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vEtat;
void main() {
	float age = vEtat.x, a, couvre = 0.0; vec3 c;
	if ( vEtat.y > 2.5 ) { float d = length( vUv - 0.5 ) * 2.0; a = pow( max( 0.0, 1.0 - d ), 2.0 ) * pow( 1.0 - age, 2.0 ) * 0.9; c = vec3( 1.0, 0.42, 0.1 ); }
	else if ( vEtat.y > 1.5 ) { vec2 d = abs( vUv - 0.5 ) * 2.0; a = ( 1.0 - d.x ) * ( 1.0 - d.y ) * ( 1.0 - age * age ); c = mix( vec3( 3.0, 2.0, 0.8 ), vec3( 1.6, 0.35, 0.05 ), age ); }
	else {
		float n = texture2D( map, vUv ).a, m = texture2D( map, fract( vUv * 1.7 + vEtat.w * 7.0 ) ).a;
		if ( vEtat.y > 0.5 ) { a = n * ( 0.65 + 0.35 * m ) * smoothstep( 0.0, 0.1, age ) * pow( 1.0 - age, 1.2 ) * vEtat.z; c = mix( vec3( 0.035, 0.032, 0.03 ), vec3( 0.36, 0.34, 0.31 ), clamp( ( vEtat.y - 1.0 ) * 2.5, 0.0, 1.0 ) ) * ( 0.7 + 0.9 * vUv.y + 0.5 * m ); couvre = 1.0; }
		else {
			float chaud = clamp( n * ( 0.6 + 0.7 * m ) * 1.5 - age * 1.15, 0.0, 1.0 );   // le cœur blanc rougit, puis s'éteint par les bords
			c = mix( vec3( 0.09, 0.02, 0.01 ), vec3( 1.5, 0.3, 0.03 ), smoothstep( 0.0, 0.35, chaud ) ); c = mix( c, vec3( 2.6, 1.5, 0.45 ), smoothstep( 0.35, 0.95, chaud ) );
			a = smoothstep( 0.03, 0.4, n ) * ( 1.0 - smoothstep( 0.55, 1.0, age ) ); couvre = 0.8;
		}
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
    contact(x, y, now, niveau, nx, ny) {
      const fort = niveau >= 2, tx = -ny, ty = nx;
      // poussière soulevée au ras du sol, puis étincelles en éventail le long de la tôle qui frotte
      // (elle sort des deux côtés, le long de la tangente : vue du volant, le point de contact est caché par les voitures)
      for (let i = 0, n = fort ? 10 : 6; i < n; i++) { const c = (i % 2 ? -1 : 1) * (0.5 + R() * 0.7), a = R() * 6.283, v = 1 + R() * (fort ? 2.6 : 1.8); emit(now, POUSSIERE, x + tx * c + Math.cos(a) * 0.3, y + ty * c + Math.sin(a) * 0.3, 0.2 + R() * 0.25, tx * Math.sign(c) * v + Math.cos(a) * 0.5, ty * Math.sign(c) * v + Math.sin(a) * 0.5, 0.3, (fort ? 1 : 0.8) + R() * 0.5, (fort ? 1.1 : 0.9) + R() * 0.5, 0.5, R() * 0.08); }
      if (fort) for (let i = 0; i < 5; i++) emit(now, GRISE, x + (R() - 0.5) * 1.2, y + (R() - 0.5) * 1.2, 0.7 + R() * 0.4, (R() - 0.5) * 1.5, (R() - 0.5) * 1.5, 1 + R() * 1.5, 1.6 + R() * 0.8, 1.1 + R() * 0.7, 0.6, 0.05 + i * 0.07);
      for (let i = 0, n = fort ? 22 : 14; i < n; i++) { const c = (R() < 0.5 ? -1 : 1) * (0.4 + R() * 0.6), s = (R() - 0.5) * 1.2, v = (fort ? 5 : 4) + R() * (fort ? 8 : 5); emit(now, ETINCELLE, x, y, 0.35 + R() * 0.3, (tx * c + nx * s) * v, (ty * c + ny * s) * v, 0.8 + R() * (fort ? 4.5 : 3), (fort ? 0.4 : 0.3) + R() * 0.3, 0.05 + R() * 0.04); }
    },
    boom(x, y, now) {
      emit(now, LUEUR, x, y, 0.06, 0, 0, 0, 1, 22);
      // la fumée d'abord : dessinée dans l'ordre du tampon, elle reste derrière les flammes ; puis une colonne qui traîne
      for (let i = 0; i < 18; i++) { const a = R() * 6.283, v = 1.5 + R() * 5; emit(now, FUMEE, x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, 0.9 + R(), Math.cos(a) * v, Math.sin(a) * v, 2 + R() * 7, 2.4 + R() * 2, 2.8 + R() * 2, 0.95, 0.1 + R() * 0.3); }
      for (let i = 0; i < 10; i++) emit(now, FUMEE, x + (R() - 0.5) * 1.6, y + (R() - 0.5) * 1.6, 1, 0, 0, 3 + R() * 3, 3 + R() * 1.5, 2.6 + R() * 1.6, 0.9, 0.5 + i * 0.12);
      for (let i = 0; i < 28; i++) { const a = R() * 6.283, v = 2 + R() * 8; emit(now, FEU, x + Math.cos(a) * 0.6, y + Math.sin(a) * 0.6, 0.8 + R(), Math.cos(a) * v, Math.sin(a) * v, 2 + R() * 11, 0.7 + R() * 0.6, 3.4 + R() * 2.6, 1, i < 14 ? 0 : R() * 0.35); }
      for (let i = 0; i < 40; i++) { const a = R() * 6.283, v = 5 + R() * 12; emit(now, ETINCELLE, x, y, 0.8, Math.cos(a) * v, Math.sin(a) * v, 3 + R() * 11, 0.7 + R() * 0.9, 0.06 + R() * 0.06); }
    },
    smoke(x, y, now, epaisse = false) {
      if (epaisse) { emit(now, FUMEE, x + (R() - 0.5) * 0.9, y + (R() - 0.5) * 0.9, 1.3, 0, 0, 2 + R() * 1.5, 3 + R() * 1.4, 2 + R() * 1.2, 1); return; }
      emit(now, FUMEE, x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.6, 1, 0, 0, 1.4 + R(), 2 + R() * 0.8, 1.2 + R() * 0.6, 0.75);
    },
    flamme(x, y, now, lueur) {
      emit(now, FEU, x + (R() - 0.5) * 1.1, y + (R() - 0.5) * 1.1, 0.75 + R() * 0.3, (R() - 0.5) * 0.8, (R() - 0.5) * 0.8, 1.6 + R() * 2.2, 0.5 + R() * 0.4, 1.3 + R() * 1.1);
      if (lueur) emit(now, LUEUR, x, y, 0.06, 0, 0, 0, 0.7, 6 + R() * 2);
    },
    update(now) {
      const t = sec(now);
      if (t < uT.value - 0.5) { for (let o = 7; o < data.length; o += PAS) data[o] = 0; fin = -1; sale = true; }   // horloge revenue en arrière (tests) : tout s'éteint
      uT.value = t; parts.visible = t < fin;
      if (sale) { sale = false; buf.needsUpdate = true; }
    },
    stats(now) {
      const t = sec(now); let n = 0, feu = 0;
      for (let o = 0; o < data.length; o += PAS) if (t >= data[o + 6] - 1e-3 && t < data[o + 6] + data[o + 7]) { n++; if (data[o + 10] === FEU || data[o + 10] === LUEUR) feu++; }
      return { vivantes: n, feu, dessine: parts.visible };
    },
  };
}
