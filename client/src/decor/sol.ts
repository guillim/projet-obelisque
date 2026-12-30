// Pièce « sols » : sol de la place (grande texture × détail dans le shader), bordures de granit, sol lointain coupé le long des berges.
import { GLACE_SOL, GLACE_SOL_PARS, NEIGE, sansNeige } from '../neige';
import * as THREE from 'three';
import { brancher } from './sol-garees';
import { DETAIL_TILE, detailTexture, OMBRE_U, peindreSol } from './sol-texture';
import { GROUND_GLSL, YCC_GLSL } from '../ycc';
import { OSM_REF } from '@shared/map-data';
import { WORLD } from '@shared/world';
import { aoSol } from '../contact';
import { surPlat } from './nuages';
import { OMBRE_CUITE, OMBRE_SOL, OUVERT, ombreUniquePars, SOL_FONCE, SOL_FONCE2, SOL_MASSE, SOL_REFLET, SOL_SOLEIL, SOL_VECU } from '../soleil';
import { kerbGeometry, kerbMaterial, raisedTops } from '../marks';
import { lam } from './outils';
import { poserPeinture } from './peinture';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trenchHole } from '../temporaire';
import { ouverturesMetro } from './mobilier-pres';
import { SOL_NUIT_GLSL, SOL_NUIT_PARS, SOL_NUIT_U } from './sol-nuit';
import type { Decor } from './contexte';

/** (T291) Grande dalle : creux de son joint, du plus comblé
 *  au plus creux (0,3 à 0,8 avant : des joints nets partout). La teinte par petite dalle (B190, T115 : un hachage à sinus par pixel)
 *  est retirée : elle paie l'écart de ton de la nuit (`solVecu`). */
export const GRANDE_DALLE = { joint: [0.06, 0.72] };

/** (T163, B117) Menus débris calculés par le shader du sol : une case de `case` m sur 1 / `part` en porte un, et rien n'est
 *  calculé quand un pixel couvre plus de `loin` m de sol. */
export const DEBRIS = { case: 0.6, part: 0.25, loin: 0.085 };
/** (T163) Fissure fine des grandes dalles : part des dalles qui en portent une (au-dessus de `part`), largeur en mètres. */
export const FISSURE = { part: 0.86, large: 0.003 };

/** (T370) Le sol accroche la lumière. `paves` : contraste des pavés ajouté (dessus usés clairs, joints sombres) ; `rugosite` : pavés,
 *  dalles, enrobé, gravier, avant poli ; `poli` : part retirée à la rugosité par un dessus usé (pavés et enrobé, où le ton de la texture
 *  de détail dit la hauteur) et par les dalles les plus lisses ; `suite` : dalles voisines qui partagent un tirage (en long, en rangs ; le
 *  bord d'une suite est dentelé), sans quoi une dalle sur deux tranchait : un damier ; `pente` : une suite de dalles posée un peu de
 *  travers dans le sens du soleil (± la moitié, à la place de la teinte par dalle) ; `bombe` : chaque dalle un peu bombée, d'où un côté
 *  clair et un côté sombre au joint ; `relief` : mètres de creux par unité de ton (une pente en mètres s'efface seule au loin). */
export const GRANIT = { paves: 0.45, rugosite: [0.92, 0.76, 1.0, 1.1], poli: [0.42, 1.0], suite: [3, 2], pente: 0.062, bombe: 0.15, relief: 0.006 };
/** `SOL_ECLAT` : l'éclat du soleil suit le ton de la pierre, d'où des pavés plus clairs que d'autres et des joints éteints (`solReflet` est
 *  donc compté double). À Noël (variante NEIGE) éclat et contraste des pavés d'avant T370 : la glace et la neige ne changent pas. */
export const SOL_PAVES_GLSL = `
#ifdef NEIGE
#define SOL_PAVES 0.0
#define SOL_ECLAT 0.5
#else
#define SOL_PAVES ( solMasse.z + solMasse.w * solPres )
#define SOL_ECLAT dt
#endif`;
/** (T370) Rugosité du sol. Avant, un ton clair rendait la pierre plus mate et le joint plus lisse que le pavé : à l'envers. `gd` : le
 *  tirage des dalles s'efface quand elles deviennent petites à l'écran ; le ton, lui, est déjà fondu par `fd`. */
export const SOL_POLI_GLSL = `
	float gd = clamp( 1.4 - max( gw.x, gw.y ) * 4.0, 0.0, 1.0 ), gl2 = wm.g - ring + grand;
	float gp = fract( dot( floor( gc * vec2( ${GRANIT.suite.map(v => (1 / v).toFixed(3)).join(', ')} ) + gt ), vec2( 0.7549, 0.5698 ) ) );
	roughnessFactor = dot( wm, vec4( ${GRANIT.rugosite.map(v => v.toFixed(2)).join(', ')} ) ) * ( 1.0 - max( dt * 2.0 - 0.7, 0.0 ) * mix( ${GRANIT.poli[0].toFixed(2)}, ${GRANIT.poli[1].toFixed(2)} * gp * gp * gd, gl2 ) );`;
/** (T370) Relief du sol, sans lecture de texture : la pente du détail par mètre, plus le plan propre à chaque dalle. Noël garde le calcul d'avant. */
export const SOL_RELIEF_GLSL = `
	{ vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
#ifdef NEIGE
	  sx = normalize( sx ); sy = normalize( sy ); vec2 dh = vec2( dFdx( dt ), dFdy( dt ) ) * 0.9;
#else
	  vec2 gi = gf * ${(-GRANIT.bombe * DETAIL_TILE).toFixed(3)}; gi.x += gp * ${(GRANIT.pente * DETAIL_TILE).toFixed(3)} - ${(GRANIT.pente * DETAIL_TILE / 2).toFixed(3)}; gi *= gd * gl2;
	  vec2 dh = vec2( dFdx( dt ), dFdy( dt ) ) * ${GRANIT.relief.toFixed(4)} + vec2( dot( gi, dUx ), dot( gi, dUy ) );
#endif
	  vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx );
	  float fd = dot( sx, r1 ) * faceDirection;
	  normal = normalize( abs( fd ) * normal - sign( fd ) * ( dh.x * r1 + dh.y * r2 ) ); }`;

/** Le bloc du shader du sol qui remplace `map_fragment` : couleur, ombre cuite, détail, dalles calculées, peinture raidie.
 *  Rien n'y dépend du temps : une ombre cuite ne bouge pas (B112 est restée ouverte, voir PLAN). Testé (`sol.test.ts`). */
export const SOL_CARTE_GLSL = `
	// (T11, T81) carte : luminance et couverture d'ombre cuite ; groundC (demi-résolution) : les deux chrominances (ycc.ts)
	vec2 gF = texture2D( map, vMapUv ).rg, gC = texture2D( groundC, vMapUv ).rg;
	solCuit = 1.0 - min( gF.g * ( 1.0 + solMasse.y * gF.g * gF.g ), 1.0 );
	// (T291) solVecu : (1, 0) à Noël, donc × 1 exactement, (SOL_JOUR, 0) de jour depuis T295 ; la nuit du festival l'écart de ton du sol est creusé autour du ton des dallages
	diffuseColor.rgb *= groundLin( gF.r, gC.r, gC.g ) * ( solVecu.x + solVecu.y * gF.r );
	vec2 dUv = vMapUv * vec2( ${(WORLD.halfW * 2 / DETAIL_TILE).toFixed(3)}, ${(WORLD.halfH * 2 / DETAIL_TILE).toFixed(3)} ) * uEchSol; dUv.x *= uGrainX;   // (T971) une feuille rognée en largeur agrandit son u : le grain garde ses mètres
	// (T115) une seule mesure de la taille du pixel au sol pour les quatre fondus (rangs de pavés, grandes et petites dalles, détail) :
	// deux fwidth de moins, pris jusque-là sur des grilles décalées d'un rang sur deux (le saut du décalage y pâlissait à tort le joint)
	vec2 dUx = dFdx( dUv ), dUy = dFdy( dUv ), fwD = abs( dUx ) + abs( dUy ); float lfD = length( fwD );
	vec4 mk = texture2D( matMask, vMapUv );
	vec4 wm = vec4( mk.rgb, max( 0.0, 1.0 - mk.r - mk.g - mk.b ) );
	wm = wm * wm * wm; wm /= max( dot( wm, vec4( 1.0 ) ), 1e-3 );          // transitions nettes malgré le masque à 0,33 m
	vec4 dd = texture2D( detailMap, dUv );
	// Couronne de pavés en rangs droits autour des fontaines : A sur dallage = pavés (le canal dalles, 6 fois plus fin)
	float ring = mk.a * wm.g, grand = mk.a * wm.b, pol = mk.a - ring - grand;
	// (rangs droits calculés, sans seconde lecture de texture : joints sombres d'une grille de 10 × 11 cm décalée d'un rang sur deux)
	vec2 rq = dUv * vec2( 24.0, 22.0 ); rq.x += 0.5 * mod( floor( rq.y ), 2.0 ); vec2 rf = abs( fract( rq ) - 0.5 );
	float rfd = clamp( 1.6 - length( fwD * vec2( 24.0, 22.0 ) ) * 2.2, 0.0, 1.0 );           // s'efface au loin (pas de moiré)
	dd.g = mix( dd.g, 0.5 + rfd * ( 0.12 - 0.32 * smoothstep( 0.36, 0.48, max( rf.x, rf.y ) ) ), ring );
	// Grandes dalles de la demi-place est (T81 ; A sur asphalte) : grille de 1,6 × 0,8 m à joints décalés, calculée ; chaque
	// dalle sa teinte, joint de 1,6 cm filtré à la taille du pixel (il pâlit au loin au lieu de scintiller), grain de l'asphalte adouci
	// (T370) la même grille, au pas de 1,2 × 0,6 m, suit les petites dalles peintes dans la texture de détail : un tirage par dalle partout
	vec2 gs = vec2( 2.0, 4.0 ) - vec2( 0.5, 1.0 ) * step( 0.3, grand ), gq = dUv * gs; gq.x += 0.5 * mod( floor( gq.y ), 2.0 );
	vec2 gw = max( fwD * gs, vec2( 1e-5 ) ), gf = fract( gq ) - 0.5, ge = 0.5 - abs( gf );
	vec2 gj = clamp( ( vec2( 0.005, 0.01 ) - ge ) / gw + 0.5, 0.0, 1.0 ) * min( vec2( 1.0 ), vec2( 0.012, 0.024 ) / gw );
	vec2 gc = floor( gq );
	float gt = fract( sin( dot( gc, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
	// (T163) d'une dalle à l'autre le joint est plus ou moins creux (0,3 à 0,8 ; 0,5 partout avant), et une dalle sur sept porte
	// une fissure fine en travers (3 mm, à peine sinueuse, filtrée à la taille du pixel comme le joint : elle pâlit au loin)
	float gh = fract( gt * 91.7 + 0.5 ), gu = fract( gh * 3.3 ), gy = gf.y + 0.5;
	float gx = 0.3 + 0.4 * fract( gh * 7.7 ) + ( gy - 0.5 ) * ( fract( gh * 13.3 ) - 0.5 ) * 0.5 + 0.012 * sin( gy * 31.0 + gh * 40.0 );
	float gfi = step( ${FISSURE.part.toFixed(2)}, gh ) * clamp( 1.0 - abs( gf.x + 0.5 - gx ) / gw.x, 0.0, 1.0 ) * min( 1.0, ${(FISSURE.large / 1.6).toFixed(5)} / gw.x );
	dd.b = mix( dd.b, ( 0.075 + dd.b * 0.85 ) * ( 1.0 - ( ${GRANDE_DALLE.joint[0].toFixed(2)} + ${(GRANDE_DALLE.joint[1] - GRANDE_DALLE.joint[0]).toFixed(2)} * gu ) * max( gj.x, gj.y ) - 0.5 * gfi ), grand );
	float dt = dot( dd, wm );
	// (T291) plus de teinte tirée par petite dalle (± 4 %, un hachage à sinus par pixel : avec les ± 7 % de la texture de détail, un damier)
	// Contre la répétition : le détail s'efface avec la distance (là où sa grille se lit en moiré) et une teinte
	// basse fréquence, cuite dans la texture de sol, casse la répétition de 2,4 m. Une seule lecture du détail par pixel (revue de D-2).
	float fd = clamp( 1.45 - lfD * 4.5, 0.3, 1.0 );
	// (T163) de près le grain de l'enrobé est plus marqué (× 1,6 sous 1,5 cm par pixel, rien au-delà de 5 cm) : il se lisait lisse
	// (T1124) 1 autour du joueur (10 m de la caméra), 0 à 16 m : le relief y revient, le lointain reste calme
	float solPres = clamp( ( 16.0 - vViewPosition.z ) / 6.0, 0.0, 1.0 );
	dt = 0.5 + ( dt - 0.5 ) * fd * ( 1.0 + SOL_PAVES * wm.r + 0.6 * wm.b * ( 1.0 - grand ) * clamp( 1.4 - lfD * 50.0, 0.0, 1.0 ) );
	// (la teinte basse fréquence qui casse la répétition est cuite dans la texture de sol : plus de lecture floue ici)
	// (T163) La peinture routière n'est plus dans la texture (peinture.ts) : son raidissement d'ici (un fwidth, un smoothstep,
	// une vingtaine d'opérations par pixel de sol) est retiré, et paie ce qui suit.
	diffuseColor.rgb *= dt * 2.0;
	// (T163, B117) Menus débris nets de près : au plus un par case de 60 cm (une case sur ${Math.round(1 / DEBRIS.part)}), tiré de la case : feuille sèche,
	// mégot, tache sombre de gomme, gravillon clair ; ellipse filtrée à la taille du pixel, donc sans scintillement, et rien
	// n'est calculé au-delà de ${(DEBRIS.loin * 100).toFixed(0)} cm par pixel (branche : le lointain ne paie rien). Aucune lecture de texture.
	if ( lfD < ${(DEBRIS.loin / (DETAIL_TILE * 0.7)).toFixed(4)} ) {
	  vec2 bq = dUv * ${(DETAIL_TILE / DEBRIS.case).toFixed(1)}, bc = floor( bq );
	  float bh = fract( sin( dot( bc, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
	  if ( bh < ${DEBRIS.part.toFixed(2)} ) {
	    float bk = bh * ${(1 / DEBRIS.part).toFixed(3)}, b2 = fract( bh * 157.3 ), b3 = fract( bh * 731.9 ), ba = ( b2 + b3 ) * 6.283;
	    vec2 bl = ( bq - bc - 0.25 - 0.5 * vec2( b2, b3 ) ) * ${DEBRIS.case.toFixed(2)}, bx = vec2( cos( ba ), sin( ba ) );
	    // demi-axes en mètres et couleur selon l'espèce : feuille, mégot, gomme, gravillon
	    vec2 br = bk < 0.12 ? vec2( 0.05, 0.028 ) : ( bk < 0.3 ? vec2( 0.015, 0.006 ) : ( bk < 0.62 ? vec2( 0.02 + 0.02 * b3, 0.013 + 0.014 * b2 ) : vec2( 0.008 + 0.008 * b3 ) ) );
	    vec4 bt = bk < 0.12 ? vec4( vec3( 0.36, 0.25, 0.09 ) * ( 0.6 + 0.8 * b3 ), 0.9 ) : ( bk < 0.3 ? vec4( 0.74, 0.69, 0.58, 0.85 ) : ( bk < 0.62 ? vec4( vec3( 0.07 ), 0.34 ) : vec4( 0.66, 0.64, 0.58, 0.6 ) ) );
	    float bm = min( br.x, br.y ), bp = lfD * ${(DETAIL_TILE * 0.7).toFixed(2)};
	    float bcv = clamp( ( 1.0 - length( vec2( dot( bl, bx ), dot( bl, vec2( - bx.y, bx.x ) ) ) / br ) ) * bm / bp + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * bm / bp );
	    diffuseColor.rgb = mix( diffuseColor.rgb, bt.rgb, bcv * bt.a );
	  } }`;

// Plan du sol (repère local : x, y de la simulation) percé de trous rectangulaires, avec les UV de PlaneGeometry.
function holedRect(hw: number, hh: number, holes: [number, number][][]): THREE.BufferGeometry {
  const c: [number, number][] = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], hs = holes.map(h => [...h].reverse() as [number, number][]), p = [...c, ...hs.flat()];
  const tri = THREE.ShapeUtils.triangulateShape(c.map(([x, y]) => new THREE.Vector2(x, y)), hs.map(h => h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([x, y]) => [x, y, 0]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(([x, y]) => [(x + hw) / (2 * hw), (y + hh) / (2 * hh)]), 2));
  g.setIndex(tri.flat()); return g;
}

/** La vraie rive gauche à l'ouest du port (axe du parapet de `bourbon`, tools/lieux/commun/bourbon.py) : du bord sud du fleuve droit au dernier point. */
const RIVE_OUEST = [[-100.8, OSM_REF.south.farBankY], [-113.1, -353.6], [-420, -515.5]] as const;
/** Coupe la calotte sud le long de `RIVE_OUEST` : la terre, puis le coin que le fleuve occupe en vrai. */
export function riveOuest(sud: THREE.Shape): [THREE.Shape, THREE.Shape] {
  const [w, a, ...reste] = sud.getPoints(), [p, q, r] = RIVE_OUEST.map(([x, y]) => new THREE.Vector2(x, y));
  // où la rive sort du premier côté du dodécagone (de `w`, au bord du fleuve, à `a`)
  const u = r.clone().sub(q), v = a.clone().sub(w), sortie = q.clone().addScaledVector(u, w.clone().sub(q).cross(v) / u.cross(v));
  return [new THREE.Shape([sortie, a, ...reste, p, q]), new THREE.Shape([w, sortie, q, p])];
}

/** Contours du sol lointain (repère de la simulation), percés : au nord avec la place, au sud du fleuve. Aussi lu par l'essai du sol vu
 *  sous les immeubles ouverts (T423). */
export function contoursLointains(): THREE.Shape[] {
  const farRing = Array.from({ length: 12 }, (_, k) => new THREE.Vector2(580 * Math.cos(k * Math.PI / 6), 580 * Math.sin(k * Math.PI / 6)));
  const cap = (y0: number, north: boolean) => { const out: THREE.Vector2[] = [], inside = (q: THREE.Vector2) => north ? q.y >= y0 : q.y <= y0;
    farRing.forEach((q, k) => { const r = farRing[(k + 1) % 12], qi = inside(q); if (qi) out.push(q); if (qi !== inside(r)) out.push(new THREE.Vector2(q.x + (r.x - q.x) * (y0 - q.y) / (r.y - q.y), y0)); });
    return new THREE.Shape(out); };
  const farNorth = cap(OSM_REF.south.bankY, true), farSouth = cap(OSM_REF.south.farBankY, false);
  for (const h of [...trenchHole(), ...ouverturesMetro()]) farNorth.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  // T271 : percé aussi sous le jardin des Tuileries, que couvre toujours une autre feuille (`tuileries-loin` ou le sol de la zone) :
  // par les trous que celle-ci a sous ses bassins, on voit alors le reflet, dessiné plus bas
  farNorth.holes.push(new THREE.Path([[118, -144], [535, -144], [560, -60], [560, 60], [535, 152], [118, 152]].map(([x, y]) => new THREE.Vector2(x, y))));
  // T423, T425 : de part et d'autre et au nord de la Madeleine, au-delà des 560 m, rien n'était dessiné : immeubles ouverts, ou rue Tronchet
  // pas encore chargée, on y voyait le ciel
  const madeleine = new THREE.Shape([[-84, 550], [-58, 550], [-58, 655], [58, 655], [58, 550], [84, 550], [84, 690], [-84, 690]].map(([x, y]) => new THREE.Vector2(x, y)));
  return [farNorth, farSouth, madeleine];
}
/** Sol de la place (texture peinte × détail), bordures, sol lointain percé pour la Seine. */
export function* sols(d: Decor): Generator<undefined, void, void> {
  const { scene, renderer, add } = d;
  // --- Sol : grande texture (couleurs, marquages, ombres peintes) × pavés répétés pour la netteté de près ---
  const gt = yield* peindreSol(renderer.capabilities.maxTextureSize); yield;
  const detail = detailTexture(); yield;
  brancher(renderer, gt.map, OMBRE_U.value, (gt.map.image as { height: number }).height, gt.releve);
  const groundMat = new THREE.MeshStandardMaterial({ map: gt.map, roughness: 0.7, metalness: 0, envMapIntensity: 0.55 });
  // Détail : un seul échantillon de la texture à quatre matériaux, pondéré par le masque ; rugosité par matériau,
  // plus faible sur les traces de roues ; relief simulé par la pente du détail (dérivées écran, aucune texture de plus).
  groundMat.name = 'sol';   // T191 : nommés, les matériaux du sol, des bordures et de la peinture servent aux zones (docs/domaines/zones.md)
  groundMat.userData.soleil = SOL_SOLEIL;   // T91 : la teinte du granit au soleil, pour les contrôles
  groundMat.userData.fonce = [SOL_FONCE, SOL_FONCE2];   // T295 : le relevé de l'ombre sur sol sombre, pour les contrôles
  groundMat.userData.ombre = OMBRE_SOL;   // l'uniforme partagé de l'ombre unique, pour les contrôles (test/t81.mjs)
  groundMat.onBeforeCompile = sh => {
    sh.uniforms.detailMap = { value: detail }; sh.uniforms.groundC = { value: gt.chroma }; sh.uniforms.matMask = { value: gt.mask }; sh.uniforms.solOmbre = OMBRE_SOL; sh.uniforms.uDevantO = OUVERT.boite; sh.uniforms.uOuvert = OUVERT.ombre; sh.uniforms.solFonce = SOL_FONCE; sh.uniforms.solFonce2 = SOL_FONCE2; sh.uniforms.solMasse = SOL_MASSE; sh.uniforms.solSoleil = SOL_SOLEIL; sh.uniforms.solReflet = SOL_REFLET; sh.uniforms.solVecu = SOL_VECU; sh.uniforms.uEchSol = { value: 1 }; sh.uniforms.uGrainX = { value: 1 }; Object.assign(sh.uniforms, SOL_NUIT_U); sansNeige(sh); sh.uniforms.solNeige = NEIGE;   // la neige du sol est la sienne : de la glace (neige.ts)
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform sampler2D groundC;' + YCC_GLSL + GROUND_GLSL + '\nuniform vec4 solMasse;' + SOL_PAVES_GLSL + '\nuniform sampler2D detailMap;\nuniform sampler2D matMask;\nuniform vec2 solVecu;\nuniform float uEchSol;\nuniform float uGrainX;\nuniform vec4 solFonce;\nuniform vec3 solFonce2;\n' + SOL_NUIT_PARS)
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + GLACE_SOL_PARS)
      .replace('#include <map_fragment>', SOL_CARTE_GLSL)
      // L'ombre unique (T81). L'ombre cuite (canal V de la carte) et l'ombre dynamique ne retirent plus chacune sa lumière :
      // le sol est éclairé comme en plein soleil, puis ce qu'il reste de soleil (le plus petit des deux : une ombre dans une
      // autre n'assombrit pas deux fois) le fait passer de sa couleur au soleil à cette couleur × solOmbre, un gris froid.
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + ombreUniquePars('Physical'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	// B173 : sur un sol sombre (pavés, enrobé) le pied de la courbe de tons fonçait et bleuissait l'ombre plus que sur les dalles
	// claires ; l'ombre y garde plus de lumière, le rouge d'abord (soleil.ts : OMBRE_FONCE_JOUR de jour, OMBRE_FONCE la nuit et à
	// Noël, par les uniformes solFonce et solFonce2 ; rien ne change au-dessus du seuil).
	{ float sr = clamp( 1.0 - dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * solFonce.a, 0.0, 1.0 );
	  vec3 so = mix( solOmbre * ( 1.0 + sr * ( solFonce.rgb + solFonce2 * sr ) ), solSoleil, solReste );
	  // T1124 : à l'ombre le grain de la pierre s'efface vers son ton moyen (dt = 0,5) : une masse, pas la même dentelle qu'au soleil
	  so *= mix( 1.0, 0.5 / max( dt, 0.12 ), solMasse.x * ( 1.0 - 0.5 * solPres ) * ( 1.0 - solReste ) );
	  reflectedLight.directDiffuse *= so; reflectedLight.indirectDiffuse *= so; reflectedLight.directSpecular *= solReflet * ( solReste * SOL_ECLAT ); }`)
      .replace('#include <opaque_fragment>', SOL_NUIT_GLSL + '\n#include <opaque_fragment>')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	${SOL_POLI_GLSL}${GLACE_SOL}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${SOL_RELIEF_GLSL}`);
  };
  // Dessus des dallages surélevés (T16 D-2) fusionnés dans le maillage du sol : même matériau, aucun draw call de plus
  // Tranchée du tunnel sud (T16 D-6) : le sol et le disque lointain sont percés au-dessus, la tranchée est dessinée dessous.
  // T321 : et sous les trémies du métro, dont l'escalier est une vraie géométrie (decor/mobilier-pres.ts)
  const holes = [...trenchHole(), ...ouverturesMetro()];
  const ground = new THREE.Mesh(mergeGeometries([...raisedTops(holes), holes.length ? holedRect(WORLD.halfW, WORLD.halfH, holes) : new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2)])!, groundMat);   // dessus d'abord : le plan caché derrière est rejeté par le test de profondeur
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // bordures de granit : un seul maillage pour toute la place. T45 : le contact du caniveau ne monte que sur 30 cm (avec celui des
  // murs, 1,1 m, toute la face de 22 cm fonçait de 40 %) ; un programme de plus, aucun draw call.
  OMBRE_CUITE.value = gt.map;
  const bordure = aoSol(kerbMaterial(gt.map), 0.3); bordure.name = 'bordure';
  add(kerbGeometry(), bordure).receiveShadow = true;
  // (T163) peinture routière par-dessus le sol, dans la scène dès le chargement
  (poserPeinture(scene, gt.map, gt.mask, detail).material as THREE.Material).name = 'peinture';
  // Sol lointain : dodécagone de 580 m (l'horizon de la ville, anneau à 560 m, se pose sur son bord). T38 : il couvrait le
  // fleuve ; il est maintenant coupé en deux le long des berges (calotte nord avec la place, calotte sud) et la Seine coule entre.
  const contours = contoursLointains();
  // mur de quai de la rive opposée (face tournée vers la place), dans le même maillage : posé dans celui du pont, il en élargissait
  // la sphère englobante à 580 m et le pont n'était plus jamais écarté par le frustum (+1 draw call dans toutes les vues)
  // T783 : à l'ouest du pont la vraie rive s'écarte vers le sud. Le coin de sol et le bout de mur qui couvrent là le fleuve sont les derniers
  // indices : le lieu `bourbon` montré, qui y pose l'eau et son quai, `pontLoin` (sud.ts) ne les dessine plus (`userData.sec`, `userData.tout`).
  const mur = (x0: number, x1: number) => new THREE.PlaneGeometry(x1 - x0, 3).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, OSM_REF.south.farBankY, -1.5);
  const [terre, coin] = riveOuest(contours[1]), sec = mergeGeometries([new THREE.ShapeGeometry([contours[0], terre]), mur(RIVE_OUEST[0][0], 560)])!;
  const far = new THREE.Mesh(mergeGeometries([sec, new THREE.ShapeGeometry(coin), mur(-560, RIVE_OUEST[0][0])])!, surPlat(lam(0xb3b0a6))); far.rotation.x = -Math.PI / 2; far.position.y = -0.06; far.name = 't38-sol-lointain'; scene.add(far);
  far.userData.sec = sec.index!.count; far.userData.tout = far.geometry.index!.count;
  d.sol = gt; d.detail = detail;
}

