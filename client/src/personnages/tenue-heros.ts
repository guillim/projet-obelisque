// Tenue ample des joueurs vus de près (T1161) : un haut clair à manches remontées et un pantalon droit, dans un maillage à part posé
// sur le corps du paquet (h1, f1). Les plis ne sont pas dessinés : ils viennent de vraies simulations de tissu faites hors ligne, une
// par pose (tools/humans/tenue/), ramenées dans la pose de repos. Le nuanceur de sommets mélange ces six jeux selon la pose du moment,
// côté gauche et côté droit à part : les plis changent avec le bras, la torsion et le pas, sans calcul de tissu en jeu.
// Un appel de dessin par corps de joueur présent au niveau proche ; rien pour les promeneurs, la foule et les niveaux éloignés.
// Fichier absent ou illisible : la tenue peinte de `tenueJoueur` (motifs.ts), aux mêmes couleurs, reste seule.
import * as THREE from 'three';
import { B, NB } from './squelette';
import { JEUX, type Tenue3D } from './tenue-fichier';
import { EMBLEME, EMBLEME_GLSL } from './embleme';
import { GENS_DORES } from './gens-dores';
import { LUM, ombreRecue, patch, suivreLumiere } from './materiaux';
import { CORPS, brancherCorps } from './corps-ombre';
import { TENUE } from './motifs';
import { JEAN } from './tenues';

const PAR_LIGNE = 128;
/** Os lus par les poids, dans l'ordre des exemples du fichier. */
const OS = ['pelvis', 'spine_03', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r'].map(n => B[n]);
/** Poses simulées ; le sixième jeu est « bras levés » pour le haut (U) et « assis » pour le bas (S). */
const EXEMPLES = { haut: [0, 1, 2, 3, 4, 5], bas: [0, 1, 2, 3, 4, 6] } as const;

/** Distance (m, 12 cm au plus) de chaque sommet au col, aux poignets, à l'ourlet du haut et au bas du pantalon, d'après les bords du tissu. */
export function bordsTenue(t: Tenue3D): Float32Array {
  const vus = new Map<number, number>(), cle = (a: number, b: number) => Math.min(a, b) * 65536 + Math.max(a, b);
  for (let j = 0; j < t.idx.length; j += 3) for (let k = 0; k < 3; k++) { const c = cle(t.idx[j + k], t.idx[j + (k + 1) % 3]); vus.set(c, (vus.get(c) ?? 0) + 1); }
  let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < t.n; i++) if (!t.bas[i]) { y0 = Math.min(y0, t.base[i * 3 + 1]); y1 = Math.max(y1, t.base[i * 3 + 1]); }
  const bords: number[][][] = [[], [], [], []], P = (i: number) => [t.base[i * 3], t.base[i * 3 + 1], t.base[i * 3 + 2]];
  for (const [c, k] of vus) { if (k !== 1) continue; const a = Math.floor(c / 65536), b = c % 65536, p = P(a), q = P(b), y = (p[1] + q[1]) / 2, z = Math.abs(p[2] + q[2]) / 2;
    const quoi = t.bas[a] ? (y < 0.4 ? 3 : -1) : z > 0.3 ? 1 : y > (y0 + y1) / 2 ? 0 : 2; if (quoi >= 0) bords[quoi].push([...p, q[0] - p[0], q[1] - p[1], q[2] - p[2]]); }
  const out = new Float32Array(t.n * 4).fill(0.12);
  for (let i = 0; i < t.n; i++) { const x = t.base[i * 3], y = t.base[i * 3 + 1], z = t.base[i * 3 + 2];
    for (let b = 0; b < 4; b++) { if (t.bas[i] !== (b === 3 ? 1 : 0)) continue; let m = 0.12 * 0.12;
      for (const s of bords[b]) { const ax = x - s[0], ay = y - s[1], az = z - s[2]; if (ax * ax + ay * ay + az * az > 0.03) continue;
        const l = s[3] * s[3] + s[4] * s[4] + s[5] * s[5], u = l > 0 ? Math.min(1, Math.max(0, (ax * s[3] + ay * s[4] + az * s[5]) / l)) : 0, ex = ax - u * s[3], ey = ay - u * s[4], ez = az - u * s[5]; m = Math.min(m, ex * ex + ey * ey + ez * ez); }
      out[i * 4 + b] = Math.sqrt(m); } }
  return out;
}

// Traits de la pose (13 nombres ; PAS : nombres par ligne des matrices) : pour un côté, direction des deux segments du membre dans le repère du tronc qui le porte, part de
// celle du membre opposé, torsion. Les poids sont l'inverse des distances aux poses simulées : 1 sur une pose simulée, continus partout.
const T = 13, OPPOSE = 0.35, COUPE_POIDS = 0.08;
function traits(M: ArrayLike<number>, o: (k: number) => number, dirs: ArrayLike<number>, haut: boolean, droite: boolean, out: Float32Array, w: number, PAS: number): void {
  // colonnes de l'os porteur : son repère
  const tr = o(haut ? 1 : 0), axe = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let c = 0; c < 3; c++) { const x = M[tr + c], y = M[tr + PAS + c], z = M[tr + 2 * PAS + c], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); axe[c * 3] = x * l; axe[c * 3 + 1] = y * l; axe[c * 3 + 2] = z * l; }
  const seg = (k: number, q: number, f: number) => { const m = o(k), dx = dirs[k * 3], dy = dirs[k * 3 + 1], dz = dirs[k * 3 + 2];
    const x = M[m] * dx + M[m + 1] * dy + M[m + 2] * dz, y = M[m + PAS] * dx + M[m + PAS + 1] * dy + M[m + PAS + 2] * dz, z = M[m + 2 * PAS] * dx + M[m + 2 * PAS + 1] * dy + M[m + 2 * PAS + 2] * dz, l = f / (Math.sqrt(x * x + y * y + z * z) || 1);
    for (let c = 0; c < 3; c++) out[w + q + c] = (x * axe[c * 3] + y * axe[c * 3 + 1] + z * axe[c * 3 + 2]) * l; };
  const d = haut ? 2 : 6, moi = d + (droite ? 2 : 0), lui = d + (droite ? 0 : 2);
  seg(moi, 0, 1); seg(moi + 1, 3, 1); seg(lui, 6, OPPOSE); seg(lui + 1, 9, OPPOSE);
  // torsion : l'avant du bassin vu de la poitrine
  const p = o(0); let x = M[p], y = M[p + PAS], z = M[p + 2 * PAS]; const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l; out[w + 12] = haut ? x * axe[6] + y * axe[7] + z * axe[8] : 0;
}
export interface Poids { (mats: ArrayLike<number>, off: number, out: Float32Array, w: number): void }
/** Fonction qui écrit les 24 poids d'une pose (haut gauche, haut droit, bas gauche, bas droit : six jeux chacun, de somme 1). */
export function poidsTenue(t: Tenue3D, joints: readonly THREE.Vector3[]): Poids {
  const dirs: number[] = [];
  for (const [k, a, b] of [[2, 'upperarm_l', 'lowerarm_l'], [3, 'lowerarm_l', 'hand_l'], [4, 'upperarm_r', 'lowerarm_r'], [5, 'lowerarm_r', 'hand_r'], [6, 'thigh_l', 'calf_l'], [7, 'calf_l', 'foot_l'], [8, 'thigh_r', 'calf_r'], [9, 'calf_r', 'foot_r']] as [number, string, string][]) joints[B[b]].clone().sub(joints[B[a]]).normalize().toArray(dirs, k * 3);
  const ex = new Float32Array(4 * JEUX * T), v = new Float32Array(T);
  for (let q = 0; q < 4; q++) for (let k = 0; k < JEUX; k++) traits(t.exemples[(q < 2 ? EXEMPLES.haut : EXEMPLES.bas)[k]], j => j * 9, dirs, q < 2, q % 2 === 1, ex, (q * JEUX + k) * T, 3);
  return (mats, off, out, w) => {
    for (let q = 0; q < 4; q++) { traits(mats, k => off + OS[k] * 12, dirs, q < 2, q % 2 === 1, v, 0, 4); let s = 0;
      for (let k = 0; k < JEUX; k++) { let d = 0.01; for (let c = 0; c < T; c++) { const e = v[c] - ex[(q * JEUX + k) * T + c]; d += e * e; } s += out[w + q * JEUX + k] = 1 / (d * d); }
      // un poids sous COUPE_POIDS s'éteint, sans saut : l'image courante ne lit que deux ou trois jeux
      let r = 0; for (let k = 0; k < JEUX; k++) r += out[w + q * JEUX + k] = Math.max(0, out[w + q * JEUX + k] / s - COUPE_POIDS);
      for (let k = 0; k < JEUX; k++) out[w + q * JEUX + k] /= r; } };
}

/** Inertie du tissu (s) : ses plis rejoignent ceux de la pose avec ce retard, sinon ils sautaient de 1 à 3 cm en une image à la marche et à la course. */
export const INERTIE = 0.09;
/** Rapproche les 24 poids gardés (`memo` à partir de `o`) de ceux de la pose, `dt` s plus tard ; deux passes, pour partir et arriver sans à-coup (`memo` : 48 nombres). */
export function suivrePoids(memo: Float32Array, o: number, but: ArrayLike<number>, b: number, dt: number): void {
  const k = 1 - Math.exp(-Math.max(0, dt) * 2 / INERTIE);
  for (let j = 0; j < 24; j++) { memo[o + j] += (but[b + j] - memo[o + j]) * k; memo[o + 24 + j] += (memo[o + j] - memo[o + 24 + j]) * k; }
}

const v3 = (c: ArrayLike<number>) => `vec3( ${Array.from(c, x => x.toFixed(4)).join(', ')} )`;
/** Réglages du tissu : rugosité ; part du creux des plis dans la couleur ; largeurs du col, des poignets de la couleur du joueur et du bord-côte du bas (m). */
export const TISSU = { rugueux: 0.92, creux: 0.5, col: 0.018, poignet: 0.06, ourlet: 0.045 } as const;
const LUMIERE = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;')
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	float nlR = dot( geometryNormal, directLight.direction ), wNL = saturate( ( nlR + 0.08 ) / 1.08 );
	reflectedLight.directDiffuse += wNL * directLight.color * vSoleil * diffuseBRDF * ( 1.0 - F );`);
if (!LUMIERE.includes('wNL * directLight.color')) throw new Error('tenue : morceau de nuanceur introuvable');
const SOMMET = `
attribute vec4 aBord; attribute float aBasT; attribute float aRang; uniform highp sampler2D uPlis; uniform highp sampler2D uPoids; varying vec4 vBord; varying vec4 vTissu; varying vec3 vRepos;
void plisDe( out vec3 p, out vec3 q, out float ciel ) {
	int o = gl_VertexID * ${JEUX * 2}, l = o / ${PAR_LIGNE * JEUX * 2}, c = o - l * ${PAR_LIGNE * JEUX * 2}, r = RANG_POIDS, b = aBasT > 0.5 ? 3 : 0;
	// les six poids de ce côté du corps : trois lectures, les deux côtés mêlés à la couture ; les poids nuls (coupés sur le CPU) ne lisent rien
	vec4 A = texelFetch( uPoids, ivec2( b, r ), 0 ), M = texelFetch( uPoids, ivec2( b + 1, r ), 0 ), Z = texelFetch( uPoids, ivec2( b + 2, r ), 0 );
	float cote = smoothstep( -0.05, 0.05, position.z ), w[ ${JEUX} ]; p = position; q = vec3( 0.0 ); ciel = 0.0;
	w[ 0 ] = mix( A.x, M.z, cote ); w[ 1 ] = mix( A.y, M.w, cote ); w[ 2 ] = mix( A.z, Z.x, cote ); w[ 3 ] = mix( A.w, Z.y, cote ); w[ 4 ] = mix( M.x, Z.z, cote ); w[ 5 ] = mix( M.y, Z.w, cote );
	for ( int k = 0; k < ${JEUX}; k ++ ) {
		if ( w[ k ] <= 0.0 ) continue;
		vec4 a = texelFetch( uPlis, ivec2( c + k * 2, l ), 0 ); p += w[ k ] * a.xyz; ciel += w[ k ] * a.w; q += w[ k ] * texelFetch( uPlis, ivec2( c + k * 2 + 1, l ), 0 ).xyz;
	}
	q = normalize( q );
	// sous le haut, le pantalon rentre : sa taille et ses poches ne percent pas l'ourlet
	if ( b > 0 ) p -= q * 0.028 * smoothstep( uOurlet + 0.02, uOurlet + 0.08, position.y );
	// en s'habillant, le tissu sort du corps ; en se déshabillant, il y rentre
	p -= q * 0.055 * fract( aRang );
}
`;
const COULEUR = `float roughnessFactor = roughness;
	float pxM = length( fwidth( vRepos ) ) * 0.6, haut = 1.0 - vTissu.w, ciel = vTissu.x;
	vec3 toile = mix( ${v3(TENUE.toile)}, ${v3(JEAN)}, vTissu.w );
	// poignets tricotés de la couleur du joueur ; col et ourlet en bord-côte, du ton du tissu
	toile = mix( toile, vShirt, haut * ( 1.0 - smoothstep( ${TISSU.poignet} - pxM, ${TISSU.poignet} + pxM, vBord.y ) ) );
	toile *= 1.0 - 0.1 * haut * max( 1.0 - smoothstep( ${TISSU.col} - pxM, ${TISSU.col} + pxM, vBord.x ), 1.0 - smoothstep( ${TISSU.ourlet} - pxM, ${TISSU.ourlet} + pxM, vBord.z ) );
	// coutures : un trait d'ombre au-dessus de l'ourlet et au bas du pantalon ; jean : délavé là où il est tendu, face au ciel
	float pique = 1.0 - smoothstep( 0.0015, 0.0015 + pxM, abs( mix( vBord.w, vBord.z - ${TISSU.ourlet - 0.022}, haut ) - 0.022 ) ); toile *= 1.0 - 0.28 * pique * min( 1.0, 0.004 / pxM );
	toile = mix( toile, vec3( dot( toile, vec3( 0.3, 0.55, 0.15 ) ) ) * vec3( 1.25, 1.3, 1.35 ), vTissu.w * smoothstep( 0.55, 1.0, ciel ) * 0.6 );
	// écusson brodé, petit, entre les épaules
	vec2 qe = vec2( vRepos.z, vRepos.y - vTissu.y ) * ${TENUE.reduit.toFixed(2)};
	if ( haut > 0.5 && vRepos.x < vTissu.z && abs( qe.x ) < ${EMBLEME.large} && qe.y > ${EMBLEME.bas} && qe.y < ${EMBLEME.haut} ) { vec3 em = emblemeDos( qe, pxM * ${TENUE.reduit.toFixed(2)} ); toile = mix( toile, vShirt, em.x ); toile = mix( toile, ${v3(TENUE.brode)}, max( em.y, em.z ) ); }
	diffuseColor.rgb = toile * mix( 1.0, ciel, ${TISSU.creux.toFixed(2)} );`;

/** Sous le tissu, le corps se retire vers l'axe du tronc et des membres (nuanceur de sommets du corps proche, joueurs habillés seulement :
 *  part habillée 1) : il ne traverse pas les plis, et ses bords rentrent sous le tissu au lieu de s'ouvrir. Loin des bords il est réduit à un point par membre,
 *  coude, genou ou poitrine, tenu par un seul os (rendu : son numéro, −1 sinon) : ses triangles cachés n'ont plus de surface à éclairer. */
export const RENTRER_GLSL = `uniform vec3 uCorpsT[ 7 ];
int rentrer( inout vec3 p ) {
	vec3 q = vec3( p.xy, abs( p.z ) ), e = uCorpsT[ 0 ], c = uCorpsT[ 1 ], m = uCorpsT[ 2 ], co = uCorpsT[ 3 ], h = uCorpsT[ 4 ], g = uCorpsT[ 5 ], a = uCorpsT[ 6 ]; vec3 b = q; bool droite = p.z >= 0.0;
	if ( q.z > e.z + 0.015 && q.y > h.y - 0.05 ) {
		vec3 u = c - e, v = m - c; float s = clamp( dot( q - e, u ) / dot( u, u ), 0.0, 1.0 ), t = dot( q - c, v ) / dot( v, v );
		if ( q.z > e.z + 0.06 && t < 0.3 ) { p = vec3( c.xy, droite ? c.z : - c.z ); return droite ? ${B.lowerarm_r} : ${B.lowerarm_l}; }
		b = mix( q, t > 0.0 ? c + v * min( t, 1.0 ) : e + u * s, 0.5 * ( 1.0 - smoothstep( 0.36, 0.44, t ) ) );
	} else if ( q.y > h.y - 0.1 ) {
		if ( q.y < co.y - 0.17 && q.z < e.z ) { p = vec3( co.x * 0.5, co.y - 0.22, 0.0 ); return ${B.spine_03}; }
		float k = max( smoothstep( 0.09, 0.13, length( q.xz - vec2( co.x, 0.0 ) ) ), 1.0 - smoothstep( co.y - 0.16, co.y - 0.1, q.y ) ) * ( 1.0 - smoothstep( co.y - 0.01, co.y + 0.01, q.y ) );
		b.xz = mix( q.xz, vec2( co.x * 0.5, q.z * 0.5 ), 0.32 * k ); b.y -= 0.02 * k * smoothstep( co.y - 0.2, co.y - 0.08, q.y );
	} else {
		if ( q.y > a.y + 0.14 && q.y < h.y - 0.22 ) { p = vec3( g.xy, droite ? g.z : - g.z ); return droite ? ${B.calf_r} : ${B.calf_l}; }
		vec3 x = q.y > g.y ? mix( g, h, clamp( ( q.y - g.y ) / ( h.y - g.y ), 0.0, 1.0 ) ) : mix( a, g, clamp( ( q.y - a.y ) / ( g.y - a.y ), 0.0, 1.0 ) );
		b.xz = mix( q.xz, x.xz, 0.32 * smoothstep( a.y - 0.01, a.y + 0.05, q.y ) );
	}
	p = vec3( b.xy, droite ? b.z : - b.z ); return - 1;
}
`;
export const uniformesTenue = (J?: readonly THREE.Vector3[]) => ({ uCorpsT: { value: ['upperarm_r', 'lowerarm_r', 'hand_r', 'neck_01', 'thigh_r', 'calf_r', 'foot_r'].map(n => { const v = J ? J[B[n]].clone() : new THREE.Vector3(0, 1, 0); v.z = Math.abs(v.z); return v; }) } });

/** Le maillage de tenue d'un modèle porté par des joueurs, `places` au plus à la fois. */
export class TenueHeros {
  readonly im: THREE.InstancedMesh; private readonly rang: THREE.InstancedBufferAttribute; private readonly teinte: THREE.InstancedBufferAttribute;
  private readonly poids: THREE.DataTexture; private readonly w: Float32Array; private readonly calc: Poids; private readonly memo: Float32Array; private readonly vuA: Float64Array;
  constructor(readonly t: Tenue3D, joints: readonly THREE.Vector3[], bones: THREE.DataTexture, scene: THREE.Scene, nom: string, readonly places: number, gens: number) {
    if (t.bi.some(o => o >= NB)) throw new Error('tenue : os inconnu');
    const g = new THREE.BufferGeometry(), nu = (a: Float32Array, s: number) => new THREE.BufferAttribute(a, s);
    g.setAttribute('position', nu(t.base, 3)); g.setAttribute('normal', nu(new Float32Array(t.n * 3).fill(1), 3)); g.setAttribute('aBi', nu(t.bi, 4)); g.setAttribute('aBw', nu(t.bw, 4)); g.setAttribute('aBord', nu(bordsTenue(t), 4)); g.setAttribute('aBasT', nu(Float32Array.from(t.bas), 1));
    g.setIndex(new THREE.BufferAttribute(t.idx, 1));
    this.rang = new THREE.InstancedBufferAttribute(new Float32Array(places), 1); this.teinte = new THREE.InstancedBufferAttribute(new Float32Array(places * 3), 3);
    g.setAttribute('aRang', this.rang); g.setAttribute('aShirt', this.teinte);
    const large = PAR_LIGNE * JEUX * 2, lignes = Math.ceil(t.n / PAR_LIGNE), demi = new Uint16Array(large * lignes * 4); for (let i = 0; i < t.plis.length; i++) demi[i] = THREE.DataUtils.toHalfFloat(t.plis[i]);
    const plis = new THREE.DataTexture(demi, large, lignes, THREE.RGBAFormat, THREE.HalfFloatType); plis.needsUpdate = true;
    this.w = new Float32Array(places * 24); this.poids = new THREE.DataTexture(this.w, 6, places, THREE.RGBAFormat, THREE.FloatType); this.poids.needsUpdate = true;
    this.calc = poidsTenue(t, joints); this.memo = new Float32Array(gens * 48); this.vuA = new Float64Array(gens).fill(-1e9);
    let ourlet = 9; for (let i = 0; i < t.n; i++) if (!t.bas[i]) ourlet = Math.min(ourlet, t.base[i * 3 + 1]);
    const mat = new THREE.MeshStandardMaterial({ roughness: TISSU.rugueux, metalness: 0, side: THREE.FrontSide }), ep = joints[B.upperarm_l], dos = new THREE.Vector2(ep.y + TENUE.dos, ep.x);
    patch(mat, bones, sh => { suivreLumiere(scene); Object.assign(sh.uniforms, { uCielBord: LUM.uCielBord, uJour: LUM.uJour, uPlis: { value: plis }, uPoids: { value: this.poids }, uDos: { value: dos }, uOurlet: { value: ourlet } }); ombreRecue(sh);
      sh.vertexShader = 'uniform vec2 uDos; uniform float uOurlet;' + SOMMET.replace('RANG_POIDS', 'gl_InstanceID') + sh.vertexShader.split('gl_InstanceID').join('int( aRang )')
        .replace('vShirt = aShirt;', 'vShirt = aShirt; vec3 posT, norT; float cielT; plisDe( posT, norT, cielT ); vRepos = position; vBord = aBord; vTissu = vec4( cielT, uDos, aBasT );')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = norT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = posT;');
      sh.fragmentShader = 'uniform float uJour; uniform vec4 uCielBord; varying float vSoleil; varying vec3 vShirt; varying vec4 vBord; varying vec4 vTissu; varying vec3 vRepos;\nconst float gPeau = 0.0; const float gFace = 1.0;\n' + EMBLEME_GLSL + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', LUMIERE)
        .replace('#include <roughnessmap_fragment>', COULEUR).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix( 0.35, 1.0, vTissu.x ); reflectedLight.indirectSpecular *= vTissu.x;')
        .replace('#include <opaque_fragment>', `{ float bord = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); bord *= bord; bord *= bord; outgoingLight += uCielBord.rgb * uCielBord.a * mix( diffuseColor.rgb, vec3( 0.6 ), 0.3 ) * bord * vTissu.x * ( 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y ); }\n${GENS_DORES}#include <opaque_fragment>`);
      if (!sh.vertexShader.includes('transformed = posT') || !sh.vertexShader.includes('plisDe( posT') || !sh.fragmentShader.includes('vec3 toile') || !sh.fragmentShader.includes('indirectDiffuse *= mix( 0.35') || !sh.fragmentShader.includes('uCielBord.rgb')) throw new Error('tenue : nuanceur');
      if (CORPS) brancherCorps(sh, '1.0', '1.0 - vTissu.x', 'int( aRang )');
    });
    mat.customProgramCacheKey = () => 'tenue-heros';
    this.im = new THREE.InstancedMesh(g, mat, places); this.im.count = 0; this.im.frustumCulled = false; this.im.castShadow = false; this.im.receiveShadow = true;
    // avant les corps : ce qu'il cache d'eux n'est pas éclairé
    this.im.renderOrder = -5; this.im.name = nom; scene.add(this.im);
  }
  debut(): void { this.im.count = 0; }
  /** Habille la personne `qui`, à l'instant `t` (s), dont le corps est l'instance `rang` du maillage proche (`mats` : ses matrices à partir de `off`), sortie du corps de `part` (0 à 1). Faux : plus de place. */
  poser(qui: number, t: number, rang: number, part: number, mats: ArrayLike<number>, off: number, r: number, v: number, b: number): boolean {
    const k = this.im.count; if (k >= this.places) return false;
    this.im.count = k + 1; this.rang.array[k] = rang + 0.95 * (1 - part); this.teinte.setXYZ(k, r, v, b);
    // la même personne à l'image d'avant : le tissu suit avec son inertie ; sinon il prend sa pose tout de suite
    this.calc(mats, off, this.w, k * 24); const o = qui * 48, dt = t - this.vuA[qui]; this.vuA[qui] = t;
    if (dt < 0 || dt > 0.25) for (let j = 0; j < 48; j++) this.memo[o + j] = this.w[k * 24 + j % 24]; else suivrePoids(this.memo, o, this.w, k * 24, dt);
    for (let j = 0; j < 24; j++) this.w[k * 24 + j] = this.memo[o + 24 + j] < 0.002 ? 0 : this.memo[o + 24 + j];
    return true;
  }
  fin(): void { this.im.visible = this.im.count > 0; if (!this.im.visible) return; this.rang.needsUpdate = this.teinte.needsUpdate = this.poids.needsUpdate = true; }
}
