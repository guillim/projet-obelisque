// Lumière chaude des réverbères sur les personnes, la nuit (T258) : à deux mètres d'une lampe, joueur et passants restaient bleus
// à côté d'une pierre dorée. Ni lumière de Three.js (en changer le nombre recompile tous les programmes) ni boucle par pixel : une
// petite carte de la place, calculée une fois au chargement (éclat des lampes au sol et direction de la lampe dominante), lue une
// fois par sommet dans les nuanceurs des corps, à côté des feux d'épaves (feux.ts), et seulement la nuit (uniforme à zéro le jour).
import * as THREE from 'three';
import { FETE_GLSL } from './gens-nuit';
import { ECLAIRS, ECLAIRS_GLSL, ECLAIRS_U, eclairTeinte } from '../decor/eclairs';
import { EDGE_LAMPS, SCENERY_LAMPS, STATICS, WORLD } from '@shared/world';

/** Carte (texels), portée (× le rayon de la flaque au sol), force (unités des lumières de la scène, sous la lampe, de face),
 *  teinte (linéaire), part reçue dos à la lampe (le sol éclairé autour). */
export const LAMPES = { l: 192, h: 256, portee: 1.3, force: 14, noel: 5, teinte: [1, 0.66, 0.36], dos: 0.12, haut: 0.45 } as const;
export interface LampeSol { x: number; y: number; r: number }
/** Les lampes de la place (repère du jeu) et le rayon de leur flaque : mêmes listes que `lanternes()` de decor/reverberes.ts,
 *  lues dans shared/ (les globes jumeaux des lanternes doubles, sans flaque, n'y sont pas). */
export function lampesSol(): LampeSol[] {
  const out: LampeSol[] = [];
  for (const s of STATICS) if (s.tag === 'lamp') out.push({ x: s.x, y: s.y, r: 11 });
  for (const [x, y] of EDGE_LAMPS) out.push({ x, y, r: 7.5 });
  for (const [x, y] of SCENERY_LAMPS) out.push({ x, y, r: 7.5 });
  return out;
}
/** Éclat reçu en (x, y), de 0 à 1 (1 sous une lampe), et direction horizontale vers la lampe qui domine (longueur 0 à 1 : nulle
 *  sous la lampe et entre deux lampes égales). Chaque lampe : (1 − d² / R²)², R = portée × rayon de sa flaque. */
export function eclatLampes(x: number, y: number, ls: readonly LampeSol[], o = { e: 0, dx: 0, dy: 0 }): { e: number; dx: number; dy: number } {
  let e = 0, dx = 0, dy = 0;
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i], ax = l.x - x, ay = l.y - y, R = l.r * LAMPES.portee, d2 = ax * ax + ay * ay; if (d2 >= R * R) continue;
    const k = 1 - d2 / (R * R), w = k * k, d = Math.sqrt(d2) + 1e-3, c = w * Math.min(1, d / 1.5) / d;
    e += w; dx += c * ax; dy += c * ay;
  }
  const s = Math.max(e, 1e-6); o.e = Math.min(1, e); o.dx = dx / s; o.dy = dy / s; return o;
}
/** La carte : R éclat, V et B direction (x, y du jeu) ramenée de −1…1 à 0…255. Chaque lampe n'écrit que les texels à sa portée. */
export function carteLampes(ls: readonly LampeSol[] = lampesSol()): THREE.DataTexture {
  const { l, h } = LAMPES, e = new Float32Array(l * h), vx = new Float32Array(l * h), vy = new Float32Array(l * h), px = 2 * WORLD.halfW / l, py = 2 * WORLD.halfH / h, un = [ls[0]], o = { e: 0, dx: 0, dy: 0 };
  for (const p of ls) {
    const R = p.r * LAMPES.portee; un[0] = p;
    const i0 = Math.max(0, Math.floor((p.x - R + WORLD.halfW) / px - 0.5)), i1 = Math.min(l - 1, Math.ceil((p.x + R + WORLD.halfW) / px - 0.5)), j0 = Math.max(0, Math.floor((p.y - R + WORLD.halfH) / py - 0.5)), j1 = Math.min(h - 1, Math.ceil((p.y + R + WORLD.halfH) / py - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { eclatLampes((i + 0.5) * px - WORLD.halfW, (j + 0.5) * py - WORLD.halfH, un, o); const k = j * l + i; e[k] += o.e; vx[k] += o.dx * o.e; vy[k] += o.dy * o.e; }
  }
  const d = new Uint8Array(l * h * 4);
  for (let k = 0; k < l * h; k++) { const s = Math.max(e[k], 1e-6); d[k * 4] = Math.round(255 * Math.min(1, e[k])); d[k * 4 + 1] = Math.round(127.5 + 127.5 * vx[k] / s); d[k * 4 + 2] = Math.round(127.5 + 127.5 * vy[k] / s); d[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, l, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// (1 / largeur, 1 / hauteur de la place, force) : force nulle hors de la nuit du passage, la lecture est alors sautée
export const LAMPES_U = { uLampes: { value: carteLampes() as THREE.Texture }, uLampesK: { value: new THREE.Vector3(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, 0) }, ...ECLAIRS_U };
/** Allume (nuit du passage) ou éteint (le jour) la lumière des lampes sur les personnes ; appelé au changement de monde, écran noir. */
export function lampesNuit(on: boolean): void { LAMPES_U.uLampesK.value.z = on ? LAMPES.force : 0; }
/** T398 : les mêmes réverbères brûlent sur la glace. Ils y étaient coupés parce que la même condition allumait l'écran du concert, le cube et
 *  l'ambiance froide du festival (gens-nuit.ts), qui n'existent pas à Noël : une force sous `FETE_DES` allume les lampes et les phares seuls. */
export const FETE_DES = 10;
export function lampesNoel(on: boolean): void { LAMPES_U.uLampesK.value.z = on ? LAMPES.noel : 0; }
// p, n : point et normale du sommet dans le monde du rendu (x, hauteur, −y). La lumière vient d'en haut et du côté de la lampe.
// T395 : les phares d'une voiture éclairent qui se tient devant (decor/eclairs.ts), sous la même condition.
// T393 : le dos ne garde presque rien (un côté éclairé, l'autre dans la nuit) ; les sources du festival s'ajoutent sous la même condition.
export const LAMPES_GLSL = `${FETE_GLSL}${ECLAIRS_GLSL}uniform sampler2D uLampes; uniform vec3 uLampesK;
vec3 lampeRecue( vec3 p, vec3 n ) { if ( uLampesK.z <= 0.0 ) return vec3( 0.0 );
	vec4 c = texture2D( uLampes, vec2( 0.5 + p.x * uLampesK.x, 0.5 - p.z * uLampesK.y ) ); vec2 d = c.gb * 2.0 - 1.0;
	float face = ${LAMPES.dos.toFixed(2)} + ${(1 - LAMPES.dos).toFixed(2)} * max( dot( n, normalize( vec3( d.x, ${LAMPES.haut.toFixed(2)}, - d.y ) ) ), 0.0 );
	return vec3( ${LAMPES.teinte.map(v => v.toFixed(2)).join(', ')} ) * ( c.r * uLampesK.z * face ) + ( uLampesK.z > ${FETE_DES.toFixed(1)} ? feteRecue( p, n ) : vec3( 0.0 ) ) + ${eclairTeinte(ECLAIRS.corps)} * phareRecu( p, n ); }
`;
