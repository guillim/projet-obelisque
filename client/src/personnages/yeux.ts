// T437 (B794) : des yeux à toutes les distances. Un niveau allégé a perdu ses globes et ses paupières : l'orbite lit l'intérieur sombre de
// l'atlas, et le visage a deux trous. Au-delà du corps le plus proche, le nuanceur lit donc les yeux dans une vignette, ceux du
// modèle entier vus de face (tools/humans/yeux.py), posés au même point du visage dans la pose de repos : aucun triangle, aucun appel,
// une lecture de texture pour les seuls pixels des yeux. Le même texte sert aux corps proches (proches.ts) et de foule (materiaux.ts).
import * as THREE from 'three';
import { YEUX_IMG, YEUX_META } from '../yeux-data';

/** Interrupteur : 0 tant que l'image n'est pas décodée (les yeux de l'atlas restent). */
const PRETS = { value: 0 };
let image: THREE.Texture | null = null;
function vignettes(): THREE.Texture {
  if (image) return image;
  const t = image = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; PRETS.value = 1; }; im.src = YEUX_IMG; }
  return t;
}
/** Uniformes d'un matériau : la rangée du modèle, le milieu de ses yeux (y, x au repos) ; un gabarit (rang absent) n'en a pas. */
export function uniformesYeux(rang: number): Record<string, THREE.IUniform> {
  const m = YEUX_META.modeles[rang];
  return { uYeux: { value: vignettes() }, uYeuxPrets: PRETS, uYeuxV: { value: new THREE.Vector3(Math.max(0, rang), m?.y ?? -9, m?.x ?? 0) } };
}

const { dz, dy, large } = YEUX_META, f = (x: number) => x.toFixed(4);
/** Les yeux au point de repos p (px : un pixel, en m) : couleur, et poids dans a ; blanc : part de globe (0 sur la peau et les paupières).
 *  textureLod : la lecture est sous une condition par pixel, où la dérivée n'est pas définie. */
export const YEUX_GLSL = `uniform sampler2D uYeux; uniform float uYeuxPrets; uniform vec3 uYeuxV;
vec4 yeuxDe( vec3 p, float px, out float blanc ) {
	vec2 q = vec2( p.z / ${f(dz)}, ( uYeuxV.y - p.y ) / ${f(dy)} ), b = 1.0 - smoothstep( vec2( 0.88, 0.7 ), vec2( 1.0, 0.98 ), abs( q ) );
	float w = b.x * b.y * smoothstep( -0.09, -0.07, p.x - uYeuxV.z ) * uYeuxPrets; blanc = 0.0;
	if ( w <= 0.0 ) return vec4( 0.0 );
	float n = clamp( log2( px / ${f(2 * dz / large)} ) - 0.4, 0.0, 3.0 ); vec2 v = vec2( q.x * 0.25 + 0.25, ( uYeuxV.x + 0.5 + 0.5 * q.y ) / ${f(YEUX_META.modeles.length)} );
	blanc = 1.0 - textureLod( uYeux, v + vec2( 0.5, 0.0 ), n ).r;
	return vec4( textureLod( uYeux, v, n ).rgb, w );
}
`;
