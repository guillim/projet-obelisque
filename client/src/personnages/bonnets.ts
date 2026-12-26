// T437 (B747) : les bonnets de laine du monde de Noël, en volume, pour tous les corps du paquet. Un revers épais, une calotte, parfois un
// pompon ; les côtes et les torsades sont un relief par pixel, éclairé, qui s'efface quand un pixel les dépasse. Deux finesses de la même
// forme ; plus loin, la laine peinte sur le crâne tassé (hiver.ts, `tasser`) a le même volume. Dessinés dans le lot des objets portés
// (accessoires.ts) : ni appel, ni programme de plus. Repère : milieu de la tête au bord du bonnet, +x devant, mètres.
import * as THREE from 'three';
import { BONNET, HIVER, formeTete } from './hiver';

/** Relief d'un sommet, dans la part de poli (négative) de sa couleur : côtes, torsades, pompon. */
const COTES = -1, TORSADES = -2, POMPON = -3;
/** Coupe du revers : [écart au crâne, hauteur, ombre peinte], de l'intérieur du bord jusqu'au pli où la calotte en sort. */
const REVERS: [number, number, number][] = [[-0.004, 0.01, 0.35], [0.004, -0.005, 0.6], [0.0125, 0, 0.9], [0.0145, 0.022, 1], [0.0125, 0.043, 0.95], [0.005, HIVER.revers, 0.6]];
const REVERS_LOIN: [number, number, number][] = [[-0.004, 0.01, 0.35], [0.012, -0.004, 0.95], [0.013, 0.042, 1], [0.005, HIVER.revers, 0.6]];
/** Écart de la calotte au crâne (m), et ses étages, de 0 (le bord) à 1 (le sommet). */
const LAINE = 0.007, ETAGES = [0.34, 0.55, 0.74, 0.88, 0.97, 1], ETAGES_LOIN = [0.34, 0.7, 0.93, 1];

/** Un bonnet : `fin`, de près ; `pompon` : torsades et pompon, sinon des côtes. */
export function formeBonnet(fin: boolean, pompon: boolean): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], [rx, ry, rz] = BONNET.r, n = fin ? 18 : 10;
  // la pente s'arrête au crâne : plus en dehors, le revers remonterait devant et laisserait voir la laine peinte dessous
  const rang = (r: (c: number, s: number) => [number, number, number], ombre: number, relief: number, suite: boolean) => {
    const o = pos.length / 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, [x, h, z] = r(Math.cos(a), Math.sin(a)); pos.push(x, h + BONNET.pente * Math.max(-rx, Math.min(rx, x)), z); col.push(ombre, ombre, ombre, relief);
      if (suite) { const j = (i + 1) % n; idx.push(o - n + i, o + i, o + j, o - n + i, o + j, o - n + j); } }
  };
  (fin ? REVERS : REVERS_LOIN).forEach(([e, h, k], j) => rang((c, s) => [(rx + e) * c, h, (rz + e) * s], k, COTES, j > 0));
  const dans = pompon ? TORSADES : COTES;
  (fin ? ETAGES : ETAGES_LOIN).forEach((t, j) => { const q = (1 - t ** BONNET.pot) ** (1 / BONNET.pot) + (t === 1 ? 0.001 : 0); rang((c, s) => [(rx + LAINE) * q * c, (ry + LAINE) * t, (rz + LAINE) * q * s], j ? 0.9 : 0.5, dans, j > 0); });
  if (pompon) {
    const g = new THREE.IcosahedronGeometry(fin ? 0.036 : 0.037, fin ? 1 : 0), p = g.getAttribute('position'), o = pos.length / 3, cle = new Map<string, number>();
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), nom = v.toArray().map(x => Math.round(x * 1e4)).join(); let k = cle.get(nom);
      if (k === undefined) { cle.set(nom, k = pos.length / 3); const b = 1 + (fin ? 0.09 * Math.sin(k * 12.9898) : 0); pos.push(v.x * b, ry + LAINE + 0.022 + v.y * b, v.z * b); const c = v.y < -0.01 ? 0.65 : 1.05; col.push(c, c, c, POMPON); }
      idx.push(k); }
    if (cle.size + o !== pos.length / 3) throw new Error('bonnets : pompon');
  }
  const g = new THREE.BufferGeometry(), f = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k);
  g.setAttribute('position', f(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('aCol', f(col, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1)); return g;
}

/** Où les bonnets se posent sur un modèle du paquet : le court, celui à pompon, et le haut (la calotte dépasse le crâne). */
export function posesBonnet(rang: number): THREE.Matrix4[] {
  const t = formeTete(rang), [rx, ry, rz] = BONNET.r;
  return [1, 1.04, 1.2].map(h => new THREE.Matrix4().makeTranslation(t.cx, t.y, 0).scale(new THREE.Vector3(t.rx / rx, t.ry / ry * h, t.rz / rz)));
}
/** Coupe d'une personne d'après son code : 0 court à côtes, 1 torsadé à pompon, 2 haut à côtes. */
export function coupeBonnet(code: number): number { const u = code * 61 % 1; return u < 0.4 ? 0 : u < 0.75 ? 1 : 2; }

/** Nuanceur de fragments : relief `mailleH` (m) de la laine au point t du bonnet, et sa part de lumière `mailleK` (creux plus sombres). */
export const MAILLE_GLSL = `float mailleH = 0.0;
float maille( vec3 t, float relief ) {
	float az = atan( t.z / ${BONNET.r[2].toFixed(3)}, t.x / ${BONNET.r[0].toFixed(3)} ), v = t.y - ${BONNET.pente.toFixed(2)} * t.x, px = length( fwidth( t ) ) * 0.6, rd = max( length( t.xz ), 0.01 ), h, pas;
	if ( relief < -2.5 ) { h = 0.5 + 0.5 * cos( t.x * 610.0 + 2.0 * cos( t.y * 420.0 ) ) * cos( t.z * 570.0 + 2.0 * cos( t.x * 380.0 ) ); pas = 0.011; }
	else if ( relief < -1.5 ) { float x = fract( az * ${(9 / (2 * Math.PI)).toFixed(5)} ) * 2.0 - 1.0, a = 0.4 * sin( v * 150.0 ), u = ( x - a ) / 0.46, w = ( x + a ) / 0.46; h = max( max( 1.0 - u * u, 1.0 - w * w ), 0.0 ); pas = rd * 0.35; }
	else { h = 0.5 + 0.5 * cos( az * 42.0 ); pas = rd * 0.15; }
	float net = 1.0 - smoothstep( 0.22, 0.55, px / pas ), rang = ( 1.0 - smoothstep( 0.2, 0.5, px / 0.006 ) ) * step( -2.5, relief );
	h += 0.18 * rang * cos( v * 1047.0 + 2.0 * h ); mailleH = 0.0026 * h * net;
	return mix( 0.86, 0.6 + 0.48 * h, net );
}
`;
/** Après les normales : la pente du relief, par les dérivées à l'écran (même calcul que les mèches, proches.ts). */
export const MAILLE_NORMALE = `
	if ( vAccF.y < -0.5 ) { vec3 sx = - dFdx( vViewPosition ), sy = - dFdy( vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dM = dot( sx, r1 );
		normal = normalize( abs( dM ) * normal - sign( dM ) * ( dFdx( mailleH ) * r1 + dFdy( mailleH ) * r2 ) ); }`;
