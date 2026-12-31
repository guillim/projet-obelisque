// Neige et glace du monde de Noël (Paul, 23 déc.) : quelques lignes ajoutées au bloc des normales de Three.js, donc à chaque matériau éclairé, mais
// seulement sous `#ifdef NEIGE`. De jour et de nuit, les programmes ne contiennent rien de la neige : la place ne paie rien. En entrant dans
// Noël, chaque matériau passe à sa variante enneigée, compilée un peu à la fois pendant le noir du passage (`preparerNeige`) ; en
// sortant, il reprend son programme de jour, gardé en mémoire. La neige se pose sur ce qui regarde le ciel
// (corniches, toits de voitures, bancs, statues) ; le sol, lui, devient de la glace rayée par les lames (`GLACE_SOL`, decor/sol.ts).
// À importer avant la compilation du premier matériau (jeu/monde.ts), comme la courbe de tons.
import './elague';
import * as THREE from 'three';
import { PATINOIRE } from '@shared/noel';
import { START_LINE } from '@shared/world';
import { inscrire } from './decor/devant';
import { sansTrame } from './decor/trame';

/** x : quantité de neige ; y : part gardée des reflets du ciel (la carte reste celle du jour). */
export const NEIGE = { value: new Float32Array([0, 1, 0, 0]) };
const NUE = { value: new Float32Array([0, 1, 0, 0]) };
const NORMALES = 'normal_fragment_maps';

export const BRUIT_GLSL = `
float nAl( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float nBr( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( nAl( i ), nAl( i + vec2( 1.0, 0.0 ) ), f.x ), mix( nAl( i + vec2( 0.0, 1.0 ) ), nAl( i + 1.0 ), f.x ), f.y ); }`;

for (const lib of ['lambert', 'standard', 'physical'] as const) (THREE.ShaderLib[lib].uniforms as Record<string, unknown>).neige = NEIGE;   // un Float32Array n'est pas recopié par UniformsUtils.clone : partagé
{
  const c = THREE.ShaderChunk as unknown as Record<string, string>, PARS = `#ifdef NEIGE
uniform vec4 neige;${BRUIT_GLSL}
#endif
`;
  // les seuls matériaux qui lisent ce bloc sans être dans la liste (phong, toon, normal, matcap) ne servent pas dans le jeu
  c.lights_lambert_pars_fragment = `${PARS}` + c.lights_lambert_pars_fragment;
  c.lights_physical_pars_fragment = `${PARS}` + c.lights_physical_pars_fragment;
  c[NORMALES] += `
#if defined( NEIGE ) && ( defined( LAMBERT ) || defined( STANDARD ) )
if ( neige.x > 0.0 ) {
	vec3 nM = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition;
	float nH = dot( normal, viewMatrix[ 1 ].xyz ), nK = smoothstep( 0.34, 0.62, nH + ( nBr( nM.xz * 3.1 + nM.y * 2.0 ) - 0.5 ) * 0.42 * neige.x ) * neige.x;
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.86, 0.95 ) * ( 0.9 + 0.1 * nBr( nM.xz * 17.0 ) ), nK );
	#ifdef STANDARD
		roughnessFactor = mix( roughnessFactor, 0.85, nK ); metalnessFactor *= 1.0 - nK;
	#endif
}
#endif
`;
}
/** Un corps (peau, vêtements) ou une machine qui roule : la neige n'y tient pas. À appeler dans son `onBeforeCompile`. */
export function sansNeige(sh: { uniforms: Record<string, unknown> }): void { sh.uniforms.neige = NUE; }

/** B798 : bande givrée sur la ligne de départ : demi-largeur (m, plus que le damier), fondu du bord, clarté du dallage qu'elle montre à sa place. */
export const GIVRE_DEPART = { demi: 1.1, bord: 0.6, lum: 0.2 } as const;
/** Sol : x, y du jeu dans `gM.xz`, hauteur `gM.y`. Glace sombre et bleue, fentes, traits de lames ; neige tassée sur les trottoirs et en plaques. */
export const GLACE_SOL_PARS = `
#ifdef NEIGE
uniform vec4 solNeige;
float nLames( vec2 p, float s, float g ) {
	vec2 q = p / s + g * 7.13, c = floor( q ); float h = nAl( c + g ), k = nAl( c * 1.7 + 11.0 + g ), a = h * 6.283;
	vec2 o = ( fract( q ) - 0.5 ) * s - vec2( cos( a ), sin( a ) ) * s * ( 0.5 + 1.6 * k );
	float d = abs( length( o ) - s * ( 0.55 + 1.6 * k ) ), w = fwidth( d ) + 0.004, fin = 1.0 - smoothstep( 0.35, 0.5, max( abs( fract( q.x ) - 0.5 ), abs( fract( q.y ) - 0.5 ) ) );
	return ( 1.0 - smoothstep( 0.0, w * 1.6, d ) ) * min( 1.0, 0.012 / w ) * fin * step( 0.3, k );
}
#endif
`;
export const GLACE_SOL = `
#ifdef NEIGE
	float gNe = 0.0;
	if ( solNeige.x > 0.0 ) {
		vec3 gM = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition; vec2 gp = gM.xz; float gl = length( vViewPosition );
		float b1 = nBr( gp * 0.11 ) * 0.6 + nBr( gp * 0.37 + 5.0 ) * 0.28 + nBr( gp * 1.9 ) * 0.12;
		float haut = smoothstep( 0.05, 0.12, gM.y ), loin = smoothstep( 95.0, 125.0, max( abs( gp.x ), abs( gp.y ) * 0.72 ) );
		gNe = smoothstep( 0.56, 0.70, b1 + 0.13 * haut + 0.5 * loin + ( nBr( gp * 7.0 ) - 0.5 ) * 0.07 );
		// la patinoire (shared/noel.ts) : glace propre et claire ; autour, la neige gagne
		float pat = 1.0 - smoothstep( 0.985, 1.0, dot( gp * gp, vec2( ${(1 / PATINOIRE.rx ** 2).toFixed(7)}, ${(1 / PATINOIRE.ry ** 2).toFixed(7)} ) ) );
		gNe = mix( clamp( gNe + 0.55 * smoothstep( 0.30, 0.52, b1 ), 0.0, 1.0 ), 0.0, pat );
		float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
		// B798 : le damier du départ s'y voyait comme des dalles manquantes : la glace a blanchi dessus, il ne se devine plus
		{ vec2 dD = abs( gp - vec2( ${((START_LINE.x0 + START_LINE.x1) / 2).toFixed(2)}, ${(-START_LINE.y).toFixed(2)} ) ) - vec2( ${((START_LINE.x1 - START_LINE.x0) / 2).toFixed(2)}, ${GIVRE_DEPART.demi.toFixed(2)} );
		  lum = mix( ${GIVRE_DEPART.lum.toFixed(2)}, lum, smoothstep( 0.0, ${GIVRE_DEPART.bord.toFixed(2)}, max( dD.x, dD.y ) ) ); }
		// sous la glace, le dallage se devine ; des nappes plus claires où elle a blanchi, des fentes fines
		float voile = nBr( gp * 0.55 + 9.0 ) * 0.6 + nBr( gp * 2.3 ) * 0.4, f1 = abs( nBr( gp * 0.42 + 2.0 * nBr( gp * 0.9 ) ) - 0.5 );
		float fente = ( 1.0 - smoothstep( 0.0, 0.006 + fwidth( f1 ), f1 ) ) * clamp( 1.3 - gl / 45.0, 0.0, 1.0 );
		vec3 glace = mix( vec3( 0.075, 0.16, 0.235 ), vec3( 0.25, 0.42, 0.54 ), voile * voile * 1.3 ) + lum * vec3( 0.16, 0.22, 0.26 );
		glace = mix( glace, vec3( 0.20, 0.40, 0.55 ) + voile * vec3( 0.12, 0.17, 0.17 ), 0.72 * pat );
		float lames = gl < 60.0 ? ( nLames( gp, 5.0, 0.0 ) + nLames( gp, 7.3, 1.0 ) + nLames( gp, 3.4, 2.0 ) * 0.7 ) * clamp( 1.5 - gl / 40.0, 0.0, 1.0 ) : 0.0;
		glace += vec3( 0.42, 0.5, 0.56 ) * ( min( lames, 1.4 ) * 0.62 + fente * 0.4 );
		vec3 nei = vec3( 0.74, 0.82, 0.93 ) * ( 0.86 + 0.2 * nBr( gp * 2.7 ) - 0.1 * nBr( gp * 19.0 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb, mix( glace, nei, gNe ), solNeige.x );
		roughnessFactor = mix( roughnessFactor, mix( 0.13 + 0.16 * voile + 0.3 * min( lames, 1.0 ), 0.92, gNe ), solNeige.x );
		dt = mix( 0.5, dt, 0.12 ) + gNe * ( 0.06 * nBr( gp * 5.0 ) + 0.03 ); solCuit = mix( solCuit, solCuit * 0.5 + 0.5, solNeige.x );
	}
#endif
`;
/** Copie d'un matériau où la neige ne prend pas, avec le même programme. Née pendant que son modèle portait la variante tramée (decor/devant.ts), elle
 *  la gardait pour toujours : elle part de l'ordinaire et suit la règle pour son compte. */
export function nu<M extends THREE.Material>(m: M): M {
  // T456 : la trame du décor (devant.ts) est lue sur la copie, clé et texte ensemble ; avec `m`, une copie faite ou compilée pendant que
  // l'original était tramé gardait la clé d'une variante et le texte de l'autre
  const c = m.clone() as M, avant = m.onBeforeCompile, cle = sansTrame(m); c.onBeforeCompile = (sh, r) => { avant.call(c, sh, r); sansNeige(sh); }; c.customProgramCacheKey = () => cle; c.userData.nue = true; c.userData.trame = false; return c;
}

// --- Passer d'une variante à l'autre ---
let active = false;
/** Matériau qui a une variante enneigée. `userData.nue` : la neige n'y prend jamais, il garde son programme ; `userData.givre` : il lit `NEIGE` à sa façon. */
const concerne = (m: THREE.Material) => !m.userData.nue && ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial || !!m.userData.givre);
type AvecDefines = THREE.Material & { defines?: Record<string, unknown> };
function marquer(m: AvecDefines, on: boolean): void { if (on) (m.defines ??= {}).NEIGE = 1; else if (m.defines) delete m.defines.NEIGE; }
/** Met le matériau dans la variante du monde en cours. À appeler aussi sur un matériau posé en cours de route (hd.ts). */
export function accorder(m: THREE.Material): void { if (!concerne(m) || !!(m as AvecDefines).defines?.NEIGE === active) return; marquer(m, active); m.needsUpdate = true; }
const materiaux = (o: THREE.Object3D): THREE.Material[] => { const m = (o as THREE.Mesh).material; return !m ? [] : Array.isArray(m) ? m : [m]; };
export function basculerNeige(scene: THREE.Scene, on: boolean): void { active = on; NEIGE.value[0] = on ? 1 : 0; scene.traverse(o => materiaux(o).forEach(accorder)); }
/** Compile d'avance les variantes enneigées, un objet par morceau, sans attendre la carte graphique et sans changer ce qui est à l'écran :
 *  le matériau demande sa variante, puis reprend tout de suite son programme, que Three.js retrouve dans sa réserve. */
export function* preparerNeige(scene: THREE.Scene, renderer: THREE.WebGLRenderer, camera: THREE.Camera): Generator<void, void> {
  // T263 : les matériaux du monde de Noël suivent la règle du décor tramé dès avant leur première compilation ; le jumeau tramé de
  // chaque variante enneigée demandée ici l'est dans les images qui suivent (decor/devant.ts, `jumeler`), dans le noir
  inscrire(scene);
  const vus = new Set<string>(), l: THREE.Mesh[] = [];
  scene.traverse(o => { const m = o as THREE.InstancedMesh; if (!m.isMesh || Array.isArray(m.material) || !concerne(m.material)) return;
    const g = m.geometry, k = [m.material.uuid, !!m.isInstancedMesh, !!m.instanceColor, g.attributes.color?.itemSize, !!g.attributes.tangent, Object.keys(g.morphAttributes).length].join(); if (!vus.has(k)) { vus.add(k); l.push(m); } });
  for (const o of l) { const m = o.material as THREE.Material; if (active) return; marquer(m, true); renderer.compile(o, camera, scene); marquer(m, false); renderer.compile(o, camera, scene); yield; }
}
