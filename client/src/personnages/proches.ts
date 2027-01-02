// Personnes proches du paquet facultatif (T74) : modèles Microsoft Rocketbox (licence MIT, tools/humans/proches/) ramenés hors
// ligne sur nos 22 os, pour que tous les clips et couches de pose les animent sans changement. Ici : lecture de la géométrie
// livrée (tools/humans/proches/geo.mjs) et matériau : couleur photo, carte de normales au niveau proche, rugosité, peau moins
// rouge et moins brillante, haut et bas du vêtement teintés par personne, clignement, liseré de ciel, ombre cuite de la place reçue.
import '../elague';
import { CENTRE_TETE, COIFFES, MECHES, MECHES_GLSL, TEINTE_CHEVEUX, carteMeches } from './meches';
import * as THREE from 'three';
import { B, NB } from './squelette';
import { HIVER_GLSL, HIVER_U, TASSER_GLSL, uniformesBonnet } from './hiver';
import { sansNotes } from './lots';
import { FOOT, FOOT_GLSL, FOOT_JAMBE_GLSL, MOTIF_GLSL, TENUE, TETE_FOOT_GLSL, TENUE_GLSL, coupeTenue, corpsMotif, moyMotif, serre } from './motifs';
import { RENTRER_GLSL, uniformesTenue } from './tenue-heros';
import { YEUX_GLSL, uniformesYeux } from './yeux';
import { POING_NUL, poingNuanceur } from './poing';
import { LUM, ombreRecue, patch, suivreLumiere } from './materiaux';
import { GENS_DORES } from './gens-dores';

/** Les trois cartes d'un modèle, en un seul atlas chacune : couleur (alpha : découpe des cheveux), normales, et R = haut du
 *  vêtement (tiers haut de l'atlas, le corps) ou cheveux (tiers bas : tête et mèches), G = rugosité, B = peau, A = bas du vêtement. */
export interface CartesProche { c: THREE.Texture; n: THREE.Texture; r: THREE.Texture }
export interface Proche {
  joints: THREE.Vector3[]; hauteur: number;
  /** Luminance moyenne (linéaire) du haut et du bas du vêtement : la teinte d'une personne est multipliée par la luminance du
   *  tissu rapportée à cette moyenne. `peau` : couleur de la peau au milieu du visage (sRGB, 0–1), pour la paupière. */
  lum: number; lumBas: number; lumChev: number; peau: number[];
  pos: Float32Array; nrm: Float32Array; uv: Float32Array; bi: Float32Array; bw: Float32Array;
  /** Par maillage (opaque : corps et tête ; découpé : cheveux), les listes de triangles des trois niveaux de détail. */
  listes: { coupe: boolean; idx: Uint16Array[] }[];
  /** Charnières des doigts mesurées à l'arrivée du modèle (T313, poing.ts) ; absent : la main cuite reste telle quelle. */
  poing?: Float32Array;
  /** T1161 (coiffe-heros.ts) : place dans l'atlas de la couleur des mèches ajoutées aux joueurs. */
  racine?: [number, number];
}

/** Lit la géométrie livrée, déjà décompressée : en-tête JSON, sommets quantifiés, listes d'indices (format dans geo.mjs). */
export function lireGeo(buf: ArrayBuffer): Proche {
  const d = new DataView(buf), nj = d.getUint32(0, true);
  const t = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))) as { sommets: number; joints: number[][]; hauteur: number; lum: number; lumBas: number; lumChev: number; peau: number[]; p0: number[]; ps: number[]; listes: { coupe: boolean; n: number[] }[] };
  if (t.joints.length !== NB || !(t.sommets > 0 && t.sommets <= 65535) || !(t.lum > 0 && t.lumBas > 0 && t.lumChev > 0) || t.peau?.length !== 3) throw new Error('proches : géométrie inattendue');
  let o = 4 + nj; const pad = () => { o += (4 - o % 4) % 4; }, nV = t.sommets;
  const prendre = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, n: number, taille: number): T => { pad(); const a = new C(buf, o, n); o += n * taille; return a; };
  const qp = prendre(Uint16Array, nV * 3, 2), qu = prendre(Uint16Array, nV * 2, 2), qn = prendre(Int8Array, nV * 4, 1), qb = prendre(Uint8Array, nV * 4, 1), qw = prendre(Uint8Array, nV * 4, 1);
  const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), bi = new Float32Array(nV * 4), bw = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) {
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = t.p0[c] + qp[i * 3 + c] * t.ps[c]; nrm[i * 3 + c] = qn[i * 4 + c] / 127; }
    uv[i * 2] = qu[i * 2] / 65535; uv[i * 2 + 1] = qu[i * 2 + 1] / 65535;
    for (let c = 0; c < 4; c++) { if (qb[i * 4 + c] >= NB) throw new Error('proches : os inconnu'); bi[i * 4 + c] = qb[i * 4 + c]; bw[i * 4 + c] = qw[i * 4 + c] / 255; }
  }
  const listes = t.listes.map(l => ({ coupe: l.coupe, idx: l.n.map(n => { const a = prendre(Uint16Array, n, 2); return l.coupe ? uneFois(a, qp) : a.slice(); }) }));
  if (o > buf.byteLength || listes.length < 1 || listes.some(l => l.idx.length !== 3)) throw new Error('proches : géométrie tronquée');
  return { joints: t.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])), hauteur: t.hauteur, lum: t.lum, lumBas: t.lumBas, lumChev: t.lumChev, peau: t.peau, pos, nrm, uv, bi, bw, listes };
}

/** T371 : le paquet livre chaque mèche deux fois (endroit puis envers, mêmes points, mêmes UV) alors que le matériau découpé est à deux
 *  faces : une copie suffit, l'image est la même pour moitié moins de triangles et de pixels, à tous les niveaux et dans l'ombre portée. */
export function uneFois(ix: Uint16Array, qp: Uint16Array): Uint16Array {
  const vus = new Set<string>(), out: number[] = [];
  for (let j = 0; j < ix.length; j += 3) {
    const c = [0, 1, 2].map(k => { const v = ix[j + k] * 3; return `${qp[v]},${qp[v + 1]},${qp[v + 2]}`; }).sort().join(' ');
    if (!vus.has(c)) { vus.add(c); out.push(ix[j], ix[j + 1], ix[j + 2]); }
  }
  return Uint16Array.from(out);
}

// Lumière : la lumière directe passe un peu le terminateur, davantage dans le rouge sur la peau (diffusion sous la surface, sans
// carte ni passe) ; le soleil est coupé là où la place est à l'ombre (vSoleil, materiaux.ts).
const LUMIERE = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;')
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	float nlR = dot( geometryNormal, directLight.direction );
	vec3 wr = mix( vec3( 0.1 ), vec3( 0.36, 0.27, 0.22 ), gPeau ), wNL = saturate( ( nlR + wr ) / ( 1.0 + wr ) );
	reflectedLight.directDiffuse += wNL * directLight.color * vSoleil * diffuseBRDF * ( 1.0 - F );
	if ( gChev > 0.0 ) reflectedLight.directDiffuse += refletMeche( directLight.direction, geometryNormal, geometryViewDir, nlR, material.diffuseColor ) * directLight.color * vSoleil * gChev;`);
if (!LUMIERE.includes('* vSoleil;') || !LUMIERE.includes('wNL * directLight.color')) throw new Error('proches : morceau de nuanceur introuvable');
/** T1230, T1231 : ajouté au code de motif (`aShirt.w`) d'une personne dont la tête sculptée est posée : ce que celle-ci remplace se range en un point, à l'intérieur ; l'ombre portée reste.
 *  Le héros perd toute sa tête d'origine (SANS_TETE), un passant la peau seulement (SANS_PEAU) : ce qui reste du corps, marqué par `garderCheveux`, ce sont ses cheveux ou, s'ils sont refaits (T1233), la peau sous son collier. */
export const SANS_TETE = 512, SANS_PEAU = 1024;
/** Marque les sommets des cheveux (`garde` : un bit par sommet du paquet, tête sculptée ; mèches découpées et sommets ajoutés : tous, sauf si ces cheveux sont `refaits`) dans la quatrième case des os, de poids nul sur la tête. */
export function garderCheveux(mod: Proche, garde: Uint8Array, refaits: boolean): Proche {
  const bi = mod.bi.slice(), oui = (i: number) => { if (mod.uv[i * 2 + 1] > 2 / 3 && mod.bw[i * 4 + 3] === 0) bi[i * 4 + 3] = 1; };
  for (let i = 0; i < bi.length / 4; i++) if (mod.uv[i * 2 + 1] > 2 / 3 && mod.bw[i * 4 + 3] === 0) bi[i * 4 + 3] = 0;
  for (let i = 0; i < garde.length * 8; i++) if (garde[i >> 3] >> (i & 7) & 1) oui(i);
  if (!refaits) for (const l of mod.listes) if (l.coupe) for (const ix of l.idx) for (const i of ix) oui(i);
  return { ...mod, bi };
}
/** Dédouble les sommets que les cheveux partagent avec la peau : retirée, un triangle de peau tenu par un coin de mèche s'étirait en écharde jusqu'au cou. Un triangle dont les trois coins sont à `garde` est du cheveu. */
export function detacherCheveux(mod: Proche, loin: (Uint16Array | Uint32Array)[], garde: Uint8Array): { mod: Proche; loin: (Uint16Array | Uint32Array)[] } {
  const oui = (i: number) => garde[i >> 3] >> (i & 7) & 1, n0 = mod.pos.length / 3, neuf = new Map<number, number>();
  const refaire = (ix: ArrayLike<number>) => { const o = new Uint16Array(ix.length);
    for (let j = 0; j < ix.length; j += 3) { const poil = oui(ix[j]) && oui(ix[j + 1]) && oui(ix[j + 2]);
      for (let q = 0; q < 3; q++) { let i = ix[j + q]; if (!poil && oui(i)) { let v = neuf.get(i); if (v === undefined) neuf.set(i, v = n0 + neuf.size); i = v; } o[j + q] = i; } }
    return o; };
  const listes = mod.listes.map(l => l.coupe ? l : { coupe: false, idx: l.idx.map(refaire) }), l2 = loin.map((l, j) => mod.listes[j]?.coupe ? l : refaire(l));
  const plus = (a: Float32Array, w: number) => { const o = new Float32Array((n0 + neuf.size) * w); o.set(a); for (const [de, vers] of neuf) for (let q = 0; q < w; q++) o[vers * w + q] = a[de * w + q]; return o; };
  return { mod: { ...mod, pos: plus(mod.pos, 3), nrm: plus(mod.nrm, 3), uv: plus(mod.uv, 2), bi: plus(mod.bi, 4), bw: plus(mod.bw, 4), listes }, loin: l2 };
}
// Liseré de ciel sur les bords tournés vers le haut : détache la silhouette du sol sans lumière supplémentaire
export const BORD = `{ float bord = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); bord *= bord; bord *= bord;
#ifdef DOUBLE_SIDED
	bord *= gFace;
#endif
	outgoingLight += uCielBord.rgb * uCielBord.a * mix( diffuseColor.rgb, vec3( 0.6 ), 0.3 ) * bord * ( 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y ); }
${GENS_DORES}#include <opaque_fragment>`;
/** T272 : volume peint (part de lumière ôtée) : intérieur des jambes, bas sous l'ourlet du haut, flanc sous le bras. */
export const VOLUME = { jambes: 0.32, ourlet: 0.3, flanc: 0.25 } as const;
/** T272, joueur : gain du délavé du jean le long de l'axe de chaque jambe ; tige de la basket au-dessus de la cheville (m). */
export const JOUEUR = { delave: 0.3, tige: 0.035 } as const;
const CARTE = `float roughnessFactor = roughness;
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
#ifdef DOUBLE_SIDED
	if ( vMapUv.x > 1.5 ) texelRoughness = vec4( 1.0, 0.72, 0.0, 0.0 );
#endif
	roughnessFactor *= texelRoughness.g; gPeau = texelRoughness.b;
	// vêtements, haut puis bas : la teinte de la personne multipliée par la luminance du tissu rapportée à sa moyenne (plis,
	// coutures et ombres gardés ; uTissu : 1 / moyenne et exposant, qui resserre le contraste d'un tissu sombre éclairci) ; teinte
	// négative : vêtement d'origine. Ni la peau, ni les cheveux, ni les chaussures ne sont dans ces masques (pack.py).
	float lumT = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) + 1e-4;
	float tete = step( 0.66668, vMapUv.y ), oeilV = 0.0, irisV = 0.0;
	// T437 : les yeux des niveaux allégés (yeux.ts) ; le corps le plus proche, seul à porter la carte de normales, a de vrais globes
#if ! defined( DOUBLE_SIDED ) && ! defined( USE_NORMALMAP )
	{ float blancV; vec4 yV = yeuxDe( vRepos, pxM, blancV ); yV.a *= tete; diffuseColor.rgb = mix( diffuseColor.rgb, yV.rgb, yV.a ); texelRoughness.r *= 1.0 - yV.a;
	gPeau = mix( gPeau, 1.0 - blancV, yV.a ); roughnessFactor = mix( roughnessFactor, mix( 0.6, 0.3, blancV ), yV.a ); oeilV = yV.a * blancV; irisV = yV.a * ( 1.0 - blancV ) * smoothstep( 0.7, 0.9, yV.b / max( yV.r, 0.004 ) ); lumT = mix( lumT, dot( yV.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), yV.a ); }
#endif
	// T158 : la teinte du haut porte le motif de la personne (motifs.ts), calculé dans la pose de repos
	vec3 hautM = motifTeinte( vBaseM, vMotif.rgb, motifPart( vRepos, vMotif.a, uCorps, pxM, pxM ) );
	float hautW = texelRoughness.r * ( 1.0 - tete ) * step( 0.0, vShirt.r ), pliM = pow( lumT * uTissu.x, uTissu.y );
	// tenue du joueur : haut écru à manches remontées (la manche couvre la peau du bras), semelles blanches
	if ( vMotif.a >= 7.0 && vMotif.a < 9.0 ) hautM = tenueJoueur( vRepos, vShirt, uCorps, uCoupe, pxM, hautW, pliM, gPeau, clamp( lumT * uCoupe.y, 0.5, 1.35 ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, min( pliM * hautM, vec3( 0.94 ) ), hautW );
	// cheveux (tiers bas de l'atlas, même canal que le haut) : teinte de la variante de la personne, même règle que les vêtements,
	// mais le plafond porte sur le gain et non sur chaque canal : un reflet garde la teinte (T100 : il virait au jaune-vert)
	diffuseColor.rgb = mix( diffuseColor.rgb, teinteCheveux( vChev.rgb, lumT, uChev ), texelRoughness.r * tete * step( 0.0, vChev.r ) );
	// T398 : la matière des cheveux (meches.ts) ; les cartes découpées l'ont déjà lue pour leur contour
	gChev = texelRoughness.r * tete;
#ifndef DOUBLE_SIDED
	if ( gChev > 0.02 ) lireMeche( vRepos, pxM );
#endif
	diffuseColor.rgb *= mix( vec3( 1.0 ), tonMeche( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), gChev );
	if ( gChev > 0.02 ) diffuseColor.rgb = min( diffuseColor.rgb, vec3( 0.72 ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, min( pow( lumT * uTissu.z, uTissu.w ) * vBas.rgb, vec3( 0.94 ) ), texelRoughness.a * step( 0.0, vBas.r ) );
	// T393 : tenue d'hiver du monde de Noël (hiver.ts) ; la peau couverte et les cheveux sous le bonnet sortent de leurs masques
	if ( uHiver > 0.5 ) { diffuseColor.rgb = hiver( diffuseColor.rgb, vRepos, vMotif.a, uCorps, uCoupe.x, pxM, hautM, vBas.rgb, lumT * uCoupe.y, max( hautW, texelRoughness.a ), gPeau ); roughnessFactor = mix( 0.85, roughnessFactor, step( texelRoughness.b, gPeau ) );
		float laineB = sousBonnet( vRepos, vMotif.a, pxM ); gChev *= 1.0 - laineB; roughnessFactor = mix( roughnessFactor, 0.92, laineB ); }
	// T1398 : tenue de football peinte sur tout le corps (motifs.ts). Le relief du vêtement d'origine est resserré, celui d'un pantalon ne reste pas sur la peau
${serre(`	if ( vMotif.a >= 9.0 && tete > 0.5 ) {
		// la teinte d'origine des cheveux (vChev.r négatif) ne se demande pas ici : chaque joueur a la sienne
		// yeux bruns, sauf ceux notés clairs : dans le globe, ce qui n'est ni le blanc ni la pupille
		float crep = uCoiffe.z, globe = max( oeilV, 1.0 - smoothstep( 0.8, 1.0, length( ( vMapUv - vec2( 0.1325, 0.975 ) ) / vec2( 0.035, 0.0233 ) ) ) ), lumI = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
		if ( mod( floor( vMotif.a * 512.0 + 0.0005 ), 2.0 ) < 0.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, lumI * vec3( 0.5, 0.25, 0.13 ), globe * ( 1.0 - smoothstep( 0.2, 0.32, lumI ) ) );
		vec3 tf = teteFoot( vRepos, vMotif.a, pxM, crep ), poilC = max( vChev.rgb, 0.0 ); float q = mod( floor( vMotif.a * 128.0 + 0.0005 ), 4.0 ), mat = crep * step( 0.5, q );
		float n = mod( floor( vMotif.a * 8192.0 + 0.0005 ), 4.0 ), zone = mod( floor( vMotif.a * 2048.0 + 0.0005 ), 4.0 ), cote = abs( vRepos.z );
		// uPeau est plus sombre que la peau peinte du visage : les reprises prennent le ton de la joue
		vec3 peauT = uPeau * vec3( 1.24, 1.48, 1.68 );
		// cheveux crépus : une masse mate, sans mèche ni reflet, sur une peau qui paraît aux bords et aux côtés dégradés
		diffuseColor.rgb = mix( diffuseColor.rgb, peauT * mix( 0.72, 1.0, smoothstep( -0.01, 0.03, vRepos.x ) ), mat * max( smoothstep( 0.1, 0.4, gChev ), smoothstep( 0.02, 0.3, tf.y ) ) ); gChev *= 1.0 - mat;
		// front dégagé des cheveux plaqués ou rejetés en arrière
		if ( crep < 0.5 && q < 1.5 ) { float nu = smoothstep( 0.03, 0.05, vRepos.x ) * smoothstep( 1.7, 1.71, vRepos.y ) * ( 1.0 - smoothstep( -0.006, 0.006, vRepos.y + 0.004 * tf.z - 1.755 - 0.012 * smoothstep( 0.015, 0.04, cote ) + 0.075 * smoothstep( 0.045, 0.07, cote ) ) ); diffuseColor.rgb = max( mix( diffuseColor.rgb, peauT, nu * gChev ), peauT * 0.95 * nu ); gChev *= 1.0 - nu; tf.y *= 1.0 - nu; }
		// la barbe de h3 est dans son atlas : rasée où le joueur n'en porte pas ; à la tempe, l'atlas garde un bout de ses anciens cheveux
		if ( crep > 0.5 ) { float ras = smoothstep( 0.02, 0.05, vRepos.x ) * ( 1.0 - smoothstep( 1.655, 1.672, vRepos.y ) ) * step( 0.02, abs( vRepos.y - 1.6165 ) + step( 0.03, cote ) ) * ( mod( floor( vMotif.a * 32.0 + 0.0005 ), 4.0 ) < 0.5 ? 1.0 : zone > 0.5 ? smoothstep( 0.03, 0.045, cote ) : 0.0 );
			ras = max( ras, smoothstep( 0.045, 0.058, vRepos.x ) * smoothstep( 1.682, 1.69, vRepos.y ) * smoothstep( 0.048, 0.06, cote ) * ( 1.0 - tf.y ) ); diffuseColor.rgb = max( diffuseColor.rgb, peauT * ( 0.84 + 0.1 * tf.z ) * ras ); }
		// tempes : les mèches claires de l'atlas grisonneraient sous une teinte sombre
		diffuseColor.rgb = mix( diffuseColor.rgb, min( diffuseColor.rgb, poilC * 1.5 ), smoothstep( 0.0, 0.5, gChev ) );
		// bas du cou : les bouts de col du vêtement d'origine deviennent de la peau
		diffuseColor.rgb = mix( diffuseColor.rgb, peauT, ( 1.0 - gPeau ) * step( vRepos.y, 1.55 ) );
		// toute la tête suit le gain de la peau : lèvres et paupières, hors du masque de l'atlas, resteraient claires sur une peau foncée
		gPeau = max( gPeau, 1.0 - max( gChev, globe ) );
		float ajout = tf.y * ( 1.0 - gChev ), poil = max( ajout, tf.x * gPeau );
		// nuances : relief des boucles, pointes décolorées, mèches plus claires, barbe rousse
		float creux = mix( 1.0, 0.95 + 0.9 * boucle, mat > 0.5 || q > 2.5 ? 1.0 : 0.25 ); vec3 chevC = poilC * 0.9 + 0.01 * mat;
		diffuseColor.rgb *= mix( 1.0, creux, gChev );
		if ( n == 1.0 ) chevC = mix( chevC, vec3( 0.42, 0.25, 0.1 ), smoothstep( 1.77, 1.82, vRepos.y + 0.02 * boucle ) );
		if ( n == 2.0 ) { float me = smoothstep( 0.2, 0.9, sin( vRepos.z * 330.0 + 2.5 * sin( vRepos.y * 60.0 + vRepos.x * 40.0 ) ) ); chevC *= 1.0 + 0.8 * me; diffuseColor.rgb *= 1.0 + 0.8 * me * gChev; }
		if ( n == 3.0 ) poilC = mix( poilC, vec3( 0.2, 0.07, 0.025 ), 0.7 );
		diffuseColor.rgb = mix( diffuseColor.rgb, ajout > tf.x * gPeau ? max( chevC * creux, 0.002 ) * ( 1.0 + 0.5 * tf.z ) : ( poilC * 0.9 + 0.01 * mat ) * ( 1.0 + 0.9 * tf.z ), poil ); gPeau *= 1.0 - poil; roughnessFactor = mix( roughnessFactor, 0.95, max( poil, tf.y ) );
	} else if ( vMotif.a >= 9.0 ) {
		vec4 kit = tenueFoot( vRepos, vMotif.a, vShirt, vBas.rgb, uCorps, uCoupe.x, pxM );
		{
			// peau d'origine gardée aux bras seulement : au cou ce serait le col blanc d'origine ; sur les jambes, l'atlas d'un pantalon ou d'un genou ombré ferait des taches
			float peauO = gPeau * step( 0.25, abs( vRepos.z ) ), relief = texelRoughness.r > 0.5 ? pliM : texelRoughness.a > 0.5 ? pow( lumT * uTissu.z, uTissu.w ) : 1.0;
			gPeau = kit.a == 2.0 ? 1.0 : 0.0; texelRoughness.a = 0.0; hautW = kit.a == 1.0 ? step( 0.86, vRepos.y ) : 0.0; roughnessFactor = kit.a == 3.0 ? 0.45 : 0.82;
			diffuseColor.rgb = gPeau > 0.5 ? mix( uPeau * ( vRepos.y < 0.86 ? 0.66 + 0.34 * smoothstep( 0.0, 0.06, ${FOOT.short.toFixed(3)} - vRepos.y ) : 1.0 ), diffuseColor.rgb, peauO ) : kit.rgb * clamp( mix( 1.0, relief, vRepos.y > 0.86 ? 0.15 : 0.38 ), 0.74, 1.08 );
		}
	}
`)}	// T272 : volume peint dans la pose de repos, pour tout le monde (quelques opérations, ni carte ni passe) : l'intérieur des jambes
	// est dans l'ombre de l'autre jambe, le bas sous l'ourlet du haut dans celle du haut, le flanc dans celle du bras qui pend.
	// uJambes : |z| de la hanche, hauteur de l'entrejambe, hauteur et |z| de la cheville (articulations au repos).
	float azV = abs( vRepos.z ), axeV = mix( uJambes.w, uJambes.x, saturate( ( vRepos.y - uJambes.z ) / ( uJambes.y - uJambes.z ) ) );
	float volume = 1.0 - ${VOLUME.jambes.toFixed(2)} * ( 1.0 - smoothstep( uJambes.y - 0.03, uJambes.y + 0.05, vRepos.y ) ) * ( 1.0 - smoothstep( 0.2 * axeV, 1.05 * axeV, azV ) );
	volume *= 1.0 - ${VOLUME.ourlet.toFixed(2)} * texelRoughness.a * ( 1.0 - smoothstep( 0.0, 0.1, uCorps.y + uCoupe.z - vRepos.y ) );
	volume *= 1.0 - ${VOLUME.flanc.toFixed(2)} * hautW * smoothstep( 0.72 * uCorps.x, uCorps.x, azV ) * ( 1.0 - smoothstep( uCorps.x, uCorps.x + 0.02, azV ) ) * smoothstep( -0.08, -0.16, vRepos.y - uCorps.y );
	diffuseColor.rgb *= volume;
	if ( vMotif.a >= 7.0 && vMotif.a < 9.0 ) {
		// le joueur. Jean : délavé le long de l'axe de chaque jambe, devant et derrière (avec l'ombre de
		// l'intérieur, la jambe se lit comme un cylindre et non comme un aplat)
		float bas = texelRoughness.a;
		float delave = bas * ( 1.0 - smoothstep( 0.15 * axeV, 0.75 * axeV, abs( azV - axeV ) ) ) * smoothstep( uJambes.z + 0.1, uJambes.z + 0.3, vRepos.y );
		diffuseColor.rgb *= 1.0 + ${JOUEUR.delave.toFixed(2)} * delave;
		// chaussures : baskets blanches jusqu'au-dessus de la cheville, peau du cou-de-pied comprise (chaussette) ; elles se lisaient
		// comme des pieds nus. Semelle plus claire que la tige, relief gardé de la carte.
		float chaus = ( 1.0 - smoothstep( uJambes.z + ${JOUEUR.tige.toFixed(3)} - pxM, uJambes.z + ${JOUEUR.tige.toFixed(3)} + pxM, vRepos.y ) ) * ( 1.0 - tete ) * ( 1.0 - bas );
		float semelle = 1.0 - smoothstep( ${TENUE.semelle.toFixed(3)} - pxM, ${TENUE.semelle.toFixed(3)} + pxM, vRepos.y );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ${TENUE.blanc.map(x => x.toFixed(2)).join(', ')} ) * mix( 0.72 + 0.2 * saturate( lumT * 3.0 ), 1.0, semelle ), chaus );
		gPeau *= 1.0 - chaus; roughnessFactor = mix( roughnessFactor, 0.6, chaus );
	}
	// clignement (vBas.a) : le globe de l'œil, à la même place de l'atlas pour tous les modèles, prend la couleur de la peau
	float oeil = vBas.a * ( 1.0 - smoothstep( 0.8, 1.0, length( ( vMapUv - vec2( 0.1325, 0.975 ) ) / vec2( 0.035, 0.0233 ) ) ) );
	oeil = max( oeil, vBas.a * oeilV );
	diffuseColor.rgb = mix( diffuseColor.rgb, uPeau, oeil ); roughnessFactor = mix( roughnessFactor, 0.7, oeil ); gPeau = max( gPeau, oeil );
	// peau : un peu moins saturée et moins rouge (le soleil chaud du jeu la rougit déjà)
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), 0.14 * gPeau ); diffuseColor.r *= 1.0 - 0.05 * gPeau;
	// T1398 : une peau foncée reste chaude (le gain seul la grisait)
	if ( vMotif.a >= 9.0 ) diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.1, 0.97, 0.82 ), gPeau * ( 1.0 - uCoiffe.z ) * saturate( 1.6 - 1.6 * vChev.a ) );
	// hâle de la variante (vChev.a : gain de la peau)
	diffuseColor.rgb *= mix( 1.0, vChev.a, gPeau );`;
// Relief des normales effacé de 8,5 à 12,5 m de la caméra : au passage au niveau lointain (13 m, sans carte de normales) rien ne saute
// Mèches (matériau découpé, à deux faces, T100) : la normale n'est pas retournée sur l'envers d'une carte ; pack.py lui donne
// celle d'une boule autour de la tête, et retournée elle assombrissait une carte sur deux.
const NORMALE = THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '');
if (NORMALE.includes('normal *= faceDirection')) throw new Error('proches : morceau de nuanceur introuvable (envers)');
const RELIEF = THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - smoothstep( 8.5, 12.5, length( vViewPosition ) ) );');
/** T398, avant le rejet des pixels : taille d'un pixel dans la pose de repos (m) ; le contour des cartes de cheveux suit les mèches. */
const CONTOUR = `float pxM = length( fwidth( vRepos ) ) * 0.6;
#ifdef DOUBLE_SIDED
	// T1161 : une mèche de joueur (UV hors de l'atlas, coiffe-heros.ts) : sa matière est lue le long de la carte, sa couleur à la racine
	bool brin = vMapUv.x > 1.5;
	if ( brin ) {
		vec2 b = vec2( fract( vMapUv.x ), vMapUv.y - 2.0 ); float r = floor( vMapUv.x ) * 0.618, cote = 2.0 * b.x - 1.0;
		vec4 t = textureLod( uMeches, vec2( r + 0.085 * b.x, r * 1.7 + 0.16 * b.y ), max( 0.0, log2( pxM * 1400.0 ) ) );
		diffuseColor.rgb = textureLod( map, uRacine, 3.0 ).rgb; gMeche = vec2( clamp( t.r * 0.75 + 0.3 * b.y, 0.0, 1.0 ), t.g );
		// pleine à la racine, elle s'effile en brins vers la pointe et les bords
		float seuil = mix( -0.25, 0.8, b.y * b.y ) + 0.55 * cote * cote * cote * cote; diffuseColor.a = smoothstep( seuil - 0.12, seuil + 0.12, t.r ) * ( 1.0 - smoothstep( 0.94, 1.0, b.y ) );
	} else lireMeche( vRepos, pxM );
	// le duvet (moitié gauche de l'atlas : le crâne) ne garde que le haut des mèches, dans le masque des cheveux
	float duvetM = texture2D( roughnessMap, vRoughnessMapUv ).r;
	if ( brin ) duvetM = 1.0;
	else if ( vMapUv.x < 0.5 ) diffuseColor.a = duvetM * smoothstep( 0.3, 0.75, gMeche.x );
	else diffuseColor.a += ( gMeche.x - 0.5 ) * ${MECHES.contour.toFixed(2)} * ( 1.0 - abs( 2.0 * diffuseColor.a - 1.0 ) );
	// T434 : sous un bonnet les cheveux sont tassés ; dessinées, leurs cartes traversaient la laine
	if ( uHiver > 0.5 ) diffuseColor.a *= 1.0 - sousBonnet( vRepos, vMotif.a, pxM );
#endif
#include <alphatest_fragment>`;
/** T398 : relief des mèches et des boucles (pente de leur hauteur, en mètres), après la carte de normales. */
const RELIEF_MECHE = `
	{ vec3 pxR = dFdx( vRepos ), pyR = dFdy( vRepos ), sx = - dFdx( vViewPosition ), sy = - dFdy( vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx );
	float dM = dot( sx, r1 );
	if ( gChev > 0.02 ) normal = normalize( abs( dM ) * normal - sign( dM ) * gChev * ( dot( gPente, pxR ) * r1 + dot( gPente, pyR ) * r2 ) ); }`;
if (!RELIEF.includes('smoothstep( 8.5, 12.5')) throw new Error('proches : morceau de nuanceur introuvable (normales)');

/** Cartes d'attente de 1 px : les gabarits compilés avant le départ (rendu.ts) portent les mêmes variantes que les vrais matériaux. */
export function cartesAttente(): CartesProche {
  const [c, n, r] = [[150, 150, 150, 255], [128, 128, 255, 255], [0, 204, 0, 0]].map((v, i) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); if (i === 0) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
  return { c, n, r };
}

/** Matériau d'un maillage : un seul code, quatre variantes compilées (proche avec normales ou lointain, opaque ou découpé).
 *  `mod` : le modèle, pour ses moyennes de tissu et sa peau (absent : gabarit de préchauffage). */
export function matProche(k: CartesProche, bones: THREE.DataTexture, pres: boolean, coupe: boolean, scene: THREE.Scene, mod?: Proche, rang = -1): THREE.MeshStandardMaterial {
  const pli = (l: number) => 0.55 + 0.45 * THREE.MathUtils.smoothstep(l, 0.03, 0.2);
  const tissu = mod ? new THREE.Vector4(1 / Math.max(mod.lum, 0.02), pli(mod.lum), 1 / Math.max(mod.lumBas, 0.02), pli(mod.lumBas)) : new THREE.Vector4(1, 1, 1, 1);
  const chev = mod ? new THREE.Vector2(1 / Math.max(mod.lumChev, 0.01), pli(mod.lumChev)) : new THREE.Vector2(1, 1);
  const peau = mod ? new THREE.Color().setRGB(mod.peau[0], mod.peau[1], mod.peau[2], THREE.SRGBColorSpace).multiplyScalar(0.9) : new THREE.Color(0.5, 0.4, 0.3);
  const corps = mod ? corpsMotif(mod.joints[B.upperarm_l]) : new THREE.Vector2(0.2, 1.4);
  // tenue du joueur : longueur de l'épaule au poignet au repos et 1 / luminance moyenne de la peau (relief de la manche sur un bras nu)
  const taille = coupeTenue(rang); if (mod) { taille.x = mod.joints[B.hand_l].distanceTo(mod.joints[B.upperarm_l]); taille.y = 1 / Math.max(0.05, 0.2126 * peau.r + 0.7152 * peau.g + 0.0722 * peau.b); }
  // T272 : jambes au repos (|z| de la hanche, hauteur de l'entrejambe, hauteur et |z| de la cheville) pour le volume peint
  const jambes = mod ? new THREE.Vector4(Math.abs(mod.joints[B.thigh_l].z), mod.joints[B.thigh_l].y - 0.07, mod.joints[B.foot_l].y, Math.abs(mod.joints[B.foot_l].z)) : new THREE.Vector4(0.09, 0.82, 0.09, 0.09);
  const co = COIFFES[rang] ?? COIFFES[0], nc = Math.hypot(co[0], co[1]), coiffe = new THREE.Vector4(co[0] / nc, co[1] / nc, co[2], 0);
  const teteC = mod ? mod.joints[B.head].clone().add(new THREE.Vector3(0, CENTRE_TETE, 0)) : new THREE.Vector3(0, 1.7, 0);
  const mat = new THREE.MeshStandardMaterial({ map: k.c, normalMap: pres ? k.n : null, roughnessMap: k.r, roughness: 1, metalness: 0 });
  // convention glTF des cartes, tangentes calculées dans le nuanceur à partir d'UV dont v descend
  mat.normalScale.set(1, -1);
  if (coupe) { mat.alphaTest = 0.5; mat.alphaToCoverage = true; mat.side = THREE.DoubleSide; }
  patch(mat, bones, sh => {
    suivreLumiere(scene); sh.uniforms.uCielBord = LUM.uCielBord; sh.uniforms.uJour = LUM.uJour; sh.uniforms.uTissu = { value: tissu }; sh.uniforms.uChev = { value: chev }; sh.uniforms.uPeau = { value: peau }; sh.uniforms.uCorps = { value: corps }; sh.uniforms.uCoupe = { value: taille }; sh.uniforms.uJambes = { value: jambes }; sh.uniforms.uMoy = { value: moyMotif(rang) }; sh.uniforms.uHiver = HIVER_U.uHiver; sh.uniforms.uMeches = { value: carteMeches(co[2]) }; sh.uniforms.uCoiffe = { value: coiffe }; sh.uniforms.uTeteC = { value: teteC }; sh.uniforms.uRacine = { value: new THREE.Vector2(...(mod?.racine ?? [0.25, 0.8])) }; Object.assign(sh.uniforms, uniformesYeux(rang), uniformesBonnet(rang), uniformesTenue(mod?.joints)); ombreRecue(sh);
    // T1451 : sous une tête détaillée (match/tetes.ts), le haut du buste rentre sous le maillot qui vient avec elle
    // T1161 : `vetu`, part habillée d'un joueur (rendu.ts, HABIT) : seizièmes rangés au-dessus de son code de motif ; à 1 son corps se retire sous le tissu
    // T398 : sur la tête, que les motifs ne touchent pas, vBaseM porte l'axe des mèches (celui de l'épi), dans le repère de la caméra
    sh.vertexShader = 'uniform vec4 uCoiffe; uniform vec3 uTeteC; attribute vec4 aBas; attribute vec4 aChev; varying vec4 vBas; varying vec4 vChev; uniform vec3 uMoy; varying vec3 vRepos; flat varying vec4 vMotif; flat varying vec3 vBaseM;\n' + MOTIF_GLSL + FOOT_JAMBE_GLSL + serre(HIVER_GLSL + TASSER_GLSL + RENTRER_GLSL) + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = norB;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed += posB - position;').replace('attribute vec3 aShirt;', 'attribute vec4 aShirt;').replace('vShirt = aShirt;', `float sansT = floor( max( aShirt.w, 0.0 ) / ${SANS_TETE.toFixed(1)} ), codeA = aShirt.w - ${SANS_TETE.toFixed(1)} * sansT, vetu = floor( codeA / 16.0 ), aMo = codeA - 16.0 * vetu; vetu /= 16.0; vec3 posB = position, norB = normal; if ( uHiver > 0.5 ) tasser( posB, norB, aMo ); vec3 repB = posB; if ( aMo >= 9.0 ) posB = posB.y > 1.5 && uv.x < 1.5 && uv.y > 0.66668 ? coupeFoot( posB, aMo, uTeteC, uCoiffe.z, norB ) : colFoot( jambeFoot( posB, norB ), norB ); if ( aMo >= 9.0 && uCoiffe.z > 0.5 && uv.y > 0.66668 && uv.x > 0.5 && mod( floor( aMo * 128.0 + 0.0005 ) - 1.0, 4.0 ) < 1.5 ) posB = uTeteC; if ( aMo >= 9.0 && uCoiffe.z < 0.5 && uv.y > 0.66668 && uv.x > 0.5 && uv.x < 1.5 ) { float bas = max( 0.0, 1.68 - repB.y ); posB += vec3( 0.25, -0.9, -2.6 * repB.z ) * bas; if ( repB.x > 0.05 && repB.y < 1.78 ) posB = uTeteC; } if ( uv.x > 1.5 ) posB = vetu > 0.0 ? posB - normalize( posB - uTeteC ) * 0.035 * ( 1.0 - vetu ) : uTeteC; if ( vetu >= 1.0 ) { int osT = rentrer( posB ); if ( osT >= 0 ) skM = pBone( float( osT ) ); } if ( sansT > 1.5 ? uv.x < 1.5 && uv.y > 0.66668 && aBi.w < 0.5 : sansT > 0.5 && ( uv.x > 1.5 || uv.y > 0.66668 ) ) posB = uTeteC; float aMotif = aMo; vShirt = aShirt.rgb; vBas = aBas; vChev = aChev; vRepos = repB; if ( aMo >= 9.0 && uv.y < 0.66668 && repB.y > 1.3 ) vRepos = posB; if ( aMo >= 9.0 && sansT > 0.5 && sansT < 1.5 ) posB = mix( posB, vec3( 0.0, posB.y - 0.12, posB.z * 0.9 * ( 1.0 - smoothstep( 1.45, 1.51, repB.y ) ) ), 0.36 * smoothstep( 1.27, 1.36, repB.y ) * ( 1.0 - smoothstep( 0.1, 0.14, abs( repB.z ) - 0.07 * smoothstep( 1.37, 1.45, repB.y ) ) ) ); { vec3 deuxM; vBaseM = motifCouleurs( aShirt.rgb, aMotif, uMoy, deuxM ); vMotif = vec4( deuxM, aMotif ); } if ( uv.y > 0.66668 ) vBaseM = normalize( normalMatrix * ( mat3( skM ) * vec3( uCoiffe.xy, 0.0 ) ) );`);
    sh.fragmentShader = 'uniform float uJour; uniform vec4 uCielBord; uniform vec4 uTissu; uniform vec2 uChev; uniform vec3 uPeau; uniform vec2 uCorps; uniform vec3 uCoupe; uniform vec4 uJambes; uniform vec2 uRacine; varying float vSoleil; varying vec3 vShirt; varying vec4 vBas; varying vec4 vChev; varying vec3 vRepos; flat varying vec4 vMotif; flat varying vec3 vBaseM;\nfloat gPeau = 0.0; float gFace = 1.0;\n' + serre(MECHES_GLSL + TEINTE_CHEVEUX) + MOTIF_GLSL + TENUE_GLSL + FOOT_GLSL + TETE_FOOT_GLSL + serre(HIVER_GLSL) + YEUX_GLSL + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', LUMIERE)
      .replace('#include <alphatest_fragment>', CONTOUR).replace('#include <roughnessmap_fragment>', CARTE).replace('#include <normal_fragment_begin>', NORMALE).replace('#include <normal_fragment_maps>', RELIEF + RELIEF_MECHE).replace('#include <opaque_fragment>', BORD).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
	// peau : reflet moins « plastique » (moitié moins fort, jamais plus lisse que 0,62 ; les yeux ne sont pas de la peau)
	material.specularColor *= 1.0 - 0.55 * gPeau; material.roughness = mix( material.roughness, max( material.roughness, 0.62 ), gPeau );
	// mèches (matériau à deux faces) : leur normale est celle d'une boule autour de la tête, pas celle de la carte, donc une carte
	// vue de face peut porter une normale qui tourne le dos à la caméra et regarde le soleil : son reflet et son liseré, qui ne
	// dépendent pas de la couleur des cheveux, y posaient un aplat pâle (l'avant du chignon de f1 à contre-jour). Ils s'éteignent
	// quand la normale tourne le dos (plus rien à −0,25), et restent entiers quand elle fait face.
	#ifdef DOUBLE_SIDED
		gFace = saturate( 1.0 + 4.0 * dot( normal, normalize( vViewPosition ) ) ); material.specularColor *= gFace; material.specularF90 *= gFace;
	#endif`);
    // T313 : la main se referme au niveau proche du corps seulement (les mèches n'ont pas de main)
    if (pres && !coupe) poingNuanceur(sh, mod?.poing ?? POING_NUL);
    // T1398 : les lignes de commentaire ne partent pas à la carte (64 000 caractères sur les huit programmes des corps, plus que les tenues de football)
    sh.vertexShader = sansNotes(sh.vertexShader); sh.fragmentShader = sansNotes(sh.fragmentShader);
    if (!sh.fragmentShader.includes('gPeau = texelRoughness.b') || !sh.fragmentShader.includes('uCielBord.rgb') || !sh.fragmentShader.includes('material.specularColor *= 1.0 - 0.55') || !sh.vertexShader.includes('vChev = aChev;') || !sh.fragmentShader.includes('lumT, uChev )') || !sh.fragmentShader.includes('smoothstep( 8.5, 12.5') || !sh.vertexShader.includes('vRepos = repB;') || !sh.vertexShader.includes('transformed += posB - position;') || !sh.fragmentShader.includes('* hautM,') || !sh.fragmentShader.includes('diffuseColor.rgb *= volume;') || !sh.fragmentShader.includes('dot( gPente, pxR )') || !sh.fragmentShader.includes('( gMeche.x - 0.5 )') || !sh.fragmentShader.includes('refletMeche( directLight') || !sh.vertexShader.includes('uCoiffe.xy, 0.0')) throw new Error('proches : nuanceur');
  });
  mat.customProgramCacheKey = () => 'proche';
  return mat;
}
/** Ombre portée (niveau proche) : même squelette ; cheveux découpés comme à l'écran. */
export function profondeurProche(k: CartesProche, bones: THREE.DataTexture, coupe: boolean): THREE.MeshDepthMaterial {
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  if (coupe) { dm.map = k.c; dm.alphaTest = 0.5; }
  // les mèches des joueurs (UV hors de l'atlas) n'ont pas d'ombre : celle du crâne suffit, et les promeneurs du même corps ne les portent pas
  patch(dm, bones, sh => { if (coupe) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tif ( uv.x > 1.5 ) transformed = vec3( 0.0 );'); }); dm.customProgramCacheKey = () => 'proche-ombre' + (coupe ? '-coupe' : '');
  return dm;
}
