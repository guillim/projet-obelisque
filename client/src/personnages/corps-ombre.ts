// T1471 (essai, éteint sans `?corps`) — ombre propre et réponse du tissu des personnes proches, sans appel, texture, programme ni attribut de plus.
//   - Ombre propre : bras, avant-bras, cuisses, jambes, tête et tronc sont onze capsules tirées des os, calculées une fois par personne et
//     par image sur le processeur, dans le repère du soleil (z vers lui), et rangées au bout de sa ligne dans la texture des os. L'ombre d'une
//     capsule devient une distance à un segment dans un plan. Chaque sommet note lesquelles passent entre lui et le soleil, chaque
//     pixel ne calcule que celles-là (le plus souvent aucune). Le creux entre les membres et le tronc se calcule au sommet.
//   - Tissu : reflet du soleil et du ciel au tiers, duvet qui s'éclaire en lumière rasante, lumière qui passe davantage le terminateur, creux des plis plus sombres.
// Le drapeau est lu une fois, au chargement : éteint, ni le texte des nuanceurs ni la largeur de la texture des os ne changent.
import * as THREE from 'three';
import { B, NB } from './squelette';
import type { Proche } from './proches';

export const CORPS = typeof location !== 'undefined' && /[?&]corps(?:=1)?(?:&|$)/.test(location.search);
/** Réglages : ombre propre (effacée entre `loin` en mètres de la caméra, avant le niveau sans relief) et tissu. */
export const REGLE = { loin: [11, 13.2], creux: 0.85, reflet: 0.3, duvet: 0.55, enveloppe: 0.22, pli: 0.7, relief: [10.5, 12.8] } as const;
// capsules : deux bouts, chacun sur un os (la tête et le tronc sur le leur)
const SEGMENTS: [string, string][] = [['upperarm_l', 'lowerarm_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_l', 'hand_l'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['thigh_r', 'calf_r'], ['calf_l', 'foot_l'], ['calf_r', 'foot_r']];
export const CAPSULES = SEGMENTS.length + 3;
/** Cases ajoutées à la ligne d'une personne, après ses os et son regard. */
export const CASES_CORPS = CORPS ? CAPSULES * 2 : 0;
/** Une capsule au repos : os et point de chaque bout, rayon (m). */
export interface Capsule { a: number; pa: THREE.Vector3; b: number; pb: THREE.Vector3; r: number }

const mediane = (v: number[], d: number) => v.length ? v.sort((x, y) => x - y)[v.length >> 1] : d;
/** Les capsules d'un modèle, aux mesures de son maillage : le rayon d'un membre est la distance médiane de ses sommets à son axe. */
export function capsulesDe(mod: Pick<Proche, 'joints' | 'pos' | 'bi' | 'bw'>): Capsule[] {
  const J = mod.joints, os = (n: string) => (B as Record<string, number>)[n], n = mod.pos.length / 3, v = new THREE.Vector3();
  const de = (b: number[], f: (p: THREE.Vector3) => void) => { for (let i = 0; i < n; i++) if (b.includes(mod.bi[i * 4]) && mod.bw[i * 4] > 0.5) f(v.fromArray(mod.pos, i * 3)); };
  const out: Capsule[] = SEGMENTS.map(([x, y]) => {
    const a = os(x), b = os(y), pa = J[a].clone(), pb = J[b].clone(), u = pb.clone().sub(pa), l = u.length(), d: number[] = [], q = new THREE.Vector3(); u.divideScalar(l);
    de([a], p => { const t = q.subVectors(p, pa).dot(u); if (t > 0.15 * l && t < 0.85 * l) d.push(q.addScaledVector(u, -t).length()); });
    // l'avant-bras va jusqu'au milieu de la main
    if (y.startsWith('hand')) pb.addScaledVector(u, 0.07);
    return { a, pa, b, pb, r: mediane(d, 0.05) };
  });
  // tronc : plus large que profond, deux capsules côte à côte, du bassin à la poitrine
  const ep = J[B.upperarm_l], ha = J[B.thigh_l], x: number[] = [], large: number[] = [];
  de([B.spine_01, B.spine_02, B.spine_03, B.pelvis].filter(k => k !== undefined), p => { if (p.y < ep.y - 0.1 && p.y > ha.y) { if (Math.abs(p.z) < 0.07) x.push(p.x); large.push(Math.abs(p.z)); } });
  x.sort((p, q) => p - q); large.sort((p, q) => p - q);
  const av = x[Math.floor(x.length * 0.85)] ?? 0.1, ar = x[Math.floor(x.length * 0.15)] ?? -0.1, r = (av - ar) / 2, c = (av + ar) / 2, z = Math.max(0.02, (large[Math.floor(large.length * 0.9)] ?? 0.15) - r);
  for (const s of [-1, 1]) out.push({ a: B.pelvis, pa: new THREE.Vector3(c, ha.y + 0.04, s * z), b: B.spine_03, pb: new THREE.Vector3(c, ep.y - 0.06, s * z), r });
  // tête : une capsule debout, du menton au sommet, cheveux compris
  const t: THREE.Vector3[] = []; de([B.head], p => t.push(p.clone()));
  const bord = (f: (p: THREE.Vector3) => number) => { const k = t.map(f).sort((p, q) => p - q); return [k[Math.floor(k.length * 0.03)] ?? 0, k[Math.floor(k.length * 0.97)] ?? 0]; };
  const [x0, x1] = bord(p => p.x), [y0, y1] = bord(p => p.y), [z0, z1] = bord(p => p.z), rt = (x1 - x0 + z1 - z0) / 4 || 0.09, cx = (x0 + x1) / 2;
  out.push({ a: B.head, pa: new THREE.Vector3(cx, y0 + rt, 0), b: B.head, pb: new THREE.Vector3(cx, Math.max(y0 + rt, y1 - rt), 0), r: rt });
  return out;
}

/** Repère du soleil (lignes : deux travers, puis la direction du soleil), partagé par tous les matériaux. */
const SOLEIL = { value: new THREE.Matrix3() };
const X = new THREE.Vector3(), Y = new THREE.Vector3();
export function orienter(soleil: THREE.Vector3): void {
  X.set(soleil.z, 0, -soleil.x); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(soleil, X);
  SOLEIL.value.set(X.x, X.y, X.z, Y.x, Y.y, Y.z, soleil.x, soleil.y, soleil.z);
}
/** Écrit les capsules d'une personne au bout de sa ligne (`o` : sa première case en nombres), de ses matrices d'os (`src` à partir de `off`). */
export function ecrireCapsules(c: readonly Capsule[], src: ArrayLike<number>, off: number, data: Float32Array, o: number): void {
  const S = SOLEIL.value.elements; let k = o + (NB * 3 + 1) * 4;
  const poser = (b: number, p: THREE.Vector3, v: THREE.Vector3) => { const m = off + b * 12, x = src[m] * p.x + src[m + 1] * p.y + src[m + 2] * p.z + src[m + 3], y = src[m + 4] * p.x + src[m + 5] * p.y + src[m + 6] * p.z + src[m + 7], z = src[m + 8] * p.x + src[m + 9] * p.y + src[m + 10] * p.z + src[m + 11];
    v.set(S[0] * x + S[3] * y + S[6] * z, S[1] * x + S[4] * y + S[7] * z, S[2] * x + S[5] * y + S[8] * z); };
  for (const q of c) {
    poser(q.a, q.pa, X); poser(q.b, q.pb, Y); Y.sub(X);
    data[k] = X.x; data[k + 1] = X.y; data[k + 2] = X.z; data[k + 3] = q.r;
    data[k + 4] = Y.x; data[k + 5] = Y.y; data[k + 6] = Y.z; data[k + 7] = 1 / Math.max(1e-6, Y.x * Y.x + Y.y * Y.y); k += 8;
  }
}

const f = (v: number) => v.toFixed(3), PREMIERE = NB * 3 + 1, BITS = 1 << CAPSULES;
/** Plus long bord de triangle couvert (m), pénombre comprise : en deçà, des triangles entiers perdaient leur ombre. */
const MARGE = 0.16;
/** Même marge le long du rayon : la face au soleil d'un membre ne note plus son propre membre, qui ne l'ombre jamais (T1471 : c'était l'essentiel du coût). */
const PROFOND = 0.1;
const SOMMET = `{
	// une capsule est notée quand elle passe à moins de MARGE du sommet, vu du soleil : la marge couvre le triangle, dont tous les pixels lisent la note d'un seul coin
	vCorps = 0; vCreux = 0.0; vSolP = vec4( 0.0 ); float pres = 1.0 - smoothstep( ${f(REGLE.loin[0])}, ${f(REGLE.loin[1])}, distance( cameraPosition, transformed ) );
	if ( pres > 0.0 ) {
		vec3 pS = uSoleilM * transformed, nS = normalize( uSoleilM * objectNormal ); int note = 0; float oc = 0.0;
		for ( int k = 0; k < ${CAPSULES}; k ++ ) {
			vec4 a = texelFetch( uBones, ivec2( ${PREMIERE} + 2 * k, LIGNE ), 0 ), b = texelFetch( uBones, ivec2( ${PREMIERE + 1} + 2 * k, LIGNE ), 0 ); vec3 d = pS - a.xyz;
			vec3 e = b.xyz * clamp( dot( d.xy, b.xy ) * b.w, 0.0, 1.0 ) - d;
			if ( e.z > 0.25 * a.w - ${f(PROFOND)} && dot( e.xy, e.xy ) < ( a.w + ${f(MARGE)} ) * ( a.w + ${f(MARGE)} ) ) note |= 1 << k;
			vec3 g = b.xyz * clamp( dot( d, b.xyz ) / max( dot( b.xyz, b.xyz ), 1e-5 ), 0.0, 1.0 ) - d; float l = max( length( g ), a.w );
			oc += max( 0.0, dot( nS, g ) / l ) * a.w * a.w / ( l * l );
		}
		vCorps = LIGNE * ${BITS} + note; vCreux = pres * min( 1.0, 1.5 * oc ); vSolP = vec4( pS, nS.z );
	}
}
#include <project_vertex>`;
const FRAGMENT = `uniform highp sampler2D uBones; flat varying int vCorps; varying float vCreux; varying vec4 vSolP; float gSol = 1.0; float gTissu = 0.0;
float ombreCorps( vec3 vue ) {
	int note = vCorps & ${BITS - 1}; if ( note == 0 ) return 1.0;
	int ligne = vCorps / ${BITS};
	// un pixel qui tourne le dos au soleil est derrière son propre membre : déjà à l'ombre, aucune capsule à lire (à contre-jour, presque tout le corps)
	float s = smoothstep( 0.25, 0.65, - vSolP.w );
	for ( int k = 0; note != 0 && s < 0.99; k ++, note >>= 1 ) {
		if ( ( note & 1 ) == 0 ) continue;
		vec4 a = texelFetch( uBones, ivec2( ${PREMIERE} + 2 * k, ligne ), 0 ), b = texelFetch( uBones, ivec2( ${PREMIERE + 1} + 2 * k, ligne ), 0 ); vec3 d = vSolP.xyz - a.xyz;
		vec3 e = b.xyz * clamp( dot( d.xy, b.xy ) * b.w, 0.0, 1.0 ) - d;
		// pénombre : plus large quand le membre est loin ; un membre ne se fait pas d'ombre à lui-même (il faut être derrière son axe)
		float flou = 0.008 + 0.08 * clamp( e.z, 0.0, 0.4 );
		s = max( s, ( 1.0 - smoothstep( a.w - flou, a.w + flou, length( e.xy ) ) ) * smoothstep( 0.25 * a.w, 0.65 * a.w, e.z ) );
	}
	return 1.0 - s * ( 1.0 - smoothstep( ${f(REGLE.loin[0])}, ${f(REGLE.loin[1])}, length( vue ) ) );
}
`;
/** Ajoute l'ombre propre et le tissu au nuanceur d'un corps proche, une fois son texte écrit. `tissu` : expression de la part de tissu (0 à 1) ; `creux` : expression de
 *  la profondeur du pli (0 à 1) ; `ligne` : rang de la personne dans la texture des os. Le texte doit déjà porter `vSoleil` : tout ce qui le lisait lit `gSol`, soleil et ombre propre ensemble. */
export function brancherCorps(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, tissu: string, creux: string, ligne = 'gl_InstanceID'): void {
  sh.uniforms.uSoleilM = SOLEIL;
  sh.vertexShader = 'uniform mat3 uSoleilM; flat varying int vCorps; varying float vCreux; varying vec4 vSolP;\n' + sh.vertexShader.replace('#include <project_vertex>', SOMMET.split('LIGNE').join(ligne));
  const DECL = 'varying float vSoleil;', fs = sh.fragmentShader.split(DECL); if (fs.length !== 2) throw new Error('corps : vSoleil');
  const lu = (t: string) => t.replace(/\bvSoleil\b/g, 'gSol');
  sh.fragmentShader = lu(fs[0]) + DECL + '\n' + FRAGMENT + lu(fs[1])
    .replace('#include <lights_physical_fragment>', `// comme l'ombre propre, le tissu s'efface avant l'échange avec le corps de foule, qui n'a pas ces termes
	gTissu = ( ${tissu} ) * ( 1.0 - smoothstep( ${f(REGLE.loin[0])}, ${f(REGLE.loin[1])}, vViewPosition.z ) ); gSol = vSoleil * ombreCorps( vViewPosition );
#include <lights_physical_fragment>
	{ float pli = gTissu * ( ${creux} ), rase = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); rase *= rase;
	material.specularColor *= 1.0 - ${f(1 - REGLE.reflet)} * gTissu; material.specularF90 *= 1.0 - ${f(1 - REGLE.reflet)} * gTissu;
	material.diffuseColor *= 1.0 - ${f(REGLE.pli)} * pli;
	material.diffuseColor += gTissu * rase * ( 0.012 + ${f(REGLE.duvet)} * material.diffuseColor ); }`);
  const aom = sh.fragmentShader.includes('#include <aomap_fragment>') ? '#include <aomap_fragment>' : 'reflectedLight.indirectDiffuse *= mix( 0.35';
  sh.fragmentShader = sh.fragmentShader.replace(aom, `{ float ciel = 1.0 - ${f(REGLE.creux)} * vCreux; reflectedLight.indirectDiffuse *= ciel; reflectedLight.indirectSpecular *= ciel * ciel; }\n${aom}`)
    .replace('mix( vec3( 0.1 ), vec3( 0.36', `mix( vec3( 0.1 + ${f(REGLE.enveloppe - 0.1)} * gTissu ), vec3( 0.36`).replace('( nlR + 0.08 ) / 1.08', `( nlR + ${f(REGLE.enveloppe)} ) / ${f(1 + REGLE.enveloppe)}`)
    .replace('smoothstep( 8.5, 12.5,', `smoothstep( ${f(REGLE.relief[0])}, ${f(REGLE.relief[1])},`);
  if (!sh.vertexShader.includes('vCorps = ' + ligne) || !sh.fragmentShader.includes('gSol = vSoleil * ombreCorps(') || !sh.fragmentShader.includes('float ciel = 1.0 -')) throw new Error('corps : nuanceur');
}
