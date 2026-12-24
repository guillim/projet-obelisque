// Pièce « sols » : sol de la place (grande texture × détail dans le shader), bordures de granit, sol lointain coupé le long des berges.
import { GLACE_SOL, GLACE_SOL_PARS, NEIGE, sansNeige } from '../neige';
import * as THREE from 'three';
import { DETAIL_TILE, detailTexture, groundTextures } from './sol-texture';
import { GROUND_GLSL, YCC_GLSL } from '../ycc';
import { OSM_REF } from '@shared/map-data';
import { WORLD } from '@shared/world';
import { aoSol } from '../contact';
import { OMBRE_CUITE, OMBRE_FONCE, OMBRE_SOL, ombreUniquePars, SOL_REFLET, SOL_SOLEIL } from '../soleil';
import { kerbGeometry, kerbMaterial, raisedTops } from '../marks';
import { lam } from './outils';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trenchHole } from '../temporaire';
import type { Decor } from './contexte';

/** (B190, T115) Fondu de la teinte par petite dalle (1,2 × 0,6 m) : `plein − pente × taille du pixel au sol` (en tuiles de détail
 *  par pixel), borné à 0…1. La teinte est entière tant qu'une dalle fait plus de 9 pixels de profondeur, nulle sous 2,5. */
export const FONDU_DALLES = { plein: 1.4, pente: 14 };
/** Jumelle du GLSL : part de la teinte gardée quand un pixel couvre `m` mètres de sol. */
export const fonduDalles = (m: number): number => Math.max(0, Math.min(1, FONDU_DALLES.plein - FONDU_DALLES.pente * m / DETAIL_TILE));

/** Le bloc du shader du sol qui remplace `map_fragment` : couleur, ombre cuite, détail, dalles calculées, peinture raidie.
 *  Rien n'y dépend du temps : une ombre cuite ne bouge pas (B112 est restée ouverte, voir PLAN). Testé (`sol.test.ts`). */
export const SOL_CARTE_GLSL = `
	// (T11, T81) carte : luminance et couverture d'ombre cuite ; groundC (demi-résolution) : les deux chrominances (ycc.ts)
	vec2 gF = texture2D( map, vMapUv ).rg, gC = texture2D( groundC, vMapUv ).rg;
	solCuit = 1.0 - gF.g;
	diffuseColor.rgb *= groundLin( gF.r, gC.r, gC.g );
	vec2 dUv = vMapUv * vec2( ${(WORLD.halfW * 2 / DETAIL_TILE).toFixed(3)}, ${(WORLD.halfH * 2 / DETAIL_TILE).toFixed(3)} );
	// (T115) une seule mesure de la taille du pixel au sol pour les quatre fondus (rangs de pavés, grandes et petites dalles, détail) :
	// deux fwidth de moins, pris jusque-là sur des grilles décalées d'un rang sur deux (le saut du décalage y pâlissait à tort le joint)
	vec2 fwD = fwidth( dUv ); float lfD = length( fwD );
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
	vec2 gq = dUv * vec2( 1.5, 3.0 ); gq.x += 0.5 * mod( floor( gq.y ), 2.0 );
	vec2 gw = max( fwD * vec2( 1.5, 3.0 ), vec2( 1e-5 ) ), ge = 0.5 - abs( fract( gq ) - 0.5 );
	vec2 gj = clamp( ( vec2( 0.005, 0.01 ) - ge ) / gw + 0.5, 0.0, 1.0 ) * min( vec2( 1.0 ), vec2( 0.012, 0.024 ) / gw );
	float gt = fract( sin( dot( floor( gq ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
	dd.b = mix( dd.b, ( 0.5 + ( dd.b - 0.5 ) * 0.85 ) * ( 1.0 + gt * 0.08 * clamp( 1.4 - max( gw.x, gw.y ) * 4.0, 0.0, 1.0 ) ) * ( 1.0 - 0.5 * max( gj.x, gj.y ) ), grand );
	float dt = dot( dd, wm );
	vec2 sg = dUv * vec2( 2.0, 4.0 ); sg.x -= 0.5 * mod( floor( sg.y ), 2.0 );
	// T91 : ±4 % (±14 % en T46 : le damier de dalles claires et sombres se lisait comme calculé). B190 (T115) : la teinte s'efface
	// quand une dalle devient petite à l'écran, comme celle des grandes dalles (entière à 9 pixels par dalle, nulle à 2,5)
	dt *= 1.0 + wm.g * ( 1.0 - ring ) * ( fract( sin( dot( floor( sg ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.08 * clamp( ${FONDU_DALLES.plein.toFixed(1)} - lfD * ${FONDU_DALLES.pente.toFixed(1)}, 0.0, 1.0 );
	// Contre la répétition : le détail s'efface avec la distance (là où sa grille se lit en moiré) et une teinte
	// basse fréquence, cuite dans la texture de sol, casse la répétition de 2,4 m. Une seule lecture du détail par pixel (revue de D-2).
	float fd = clamp( 1.45 - lfD * 4.5, 0.3, 1.0 );
	dt = 0.5 + ( dt - 0.5 ) * fd;
	// (la teinte basse fréquence qui casse la répétition est cuite dans la texture de sol : plus de lecture floue ici)
	// Peinture des chaussées plus nette de près (revue de D-2) : la couverture de peinture, lue dans la luminance sur pavés et
	// asphalte (la peinture n'est jamais posée ailleurs), est raidie autour de 0,5 en proportion du grossissement de la texture.
	// T81 : pas sur les grandes dalles de la demi-place est. Leur gris clair tombe au milieu de la rampe : le raidissement y
	// changeait des marbrures de 3 % en grandes taches sombres à bord franc (le « camouflage » vu du ballon).
	float pw = ( wm.r + wm.b ) * ( 1.0 - grand );
	float pl = smoothstep( 0.3, 0.62, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * pw;
	float pk = clamp( 0.22 / max( fwidth( pl ), 1e-4 ), 1.0, 5.0 );
	diffuseColor.rgb += ( clamp( ( pl - 0.5 ) * pk + 0.5, 0.0, 1.0 ) - pl ) * pw * vec3( 0.36, 0.35, 0.33 );
	diffuseColor.rgb *= dt * 2.0;`;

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

/** Sol de la place (texture peinte × détail), bordures, sol lointain percé pour la Seine. */
export function sols(d: Decor): void {
  const { scene, renderer, add } = d;
  // --- Sol : grande texture (couleurs, marquages, ombres peintes) × pavés répétés pour la netteté de près ---
  const gt = groundTextures(renderer.capabilities.maxTextureSize), detail = detailTexture();
  const groundMat = new THREE.MeshStandardMaterial({ map: gt.map, roughness: 0.7, metalness: 0, envMapIntensity: 0.55 });
  // Détail : un seul échantillon de la texture à quatre matériaux, pondéré par le masque ; rugosité par matériau,
  // plus faible sur les traces de roues ; relief simulé par la pente du détail (dérivées écran, aucune texture de plus).
  groundMat.userData.soleil = SOL_SOLEIL;   // T91 : la teinte du granit au soleil, pour les contrôles
  groundMat.userData.ombre = OMBRE_SOL;   // l'uniforme partagé de l'ombre unique, pour les contrôles (test/t81.mjs)
  groundMat.onBeforeCompile = sh => {
    sh.uniforms.detailMap = { value: detail }; sh.uniforms.groundC = { value: gt.chroma }; sh.uniforms.matMask = { value: gt.mask }; sh.uniforms.solOmbre = OMBRE_SOL; sh.uniforms.solSoleil = SOL_SOLEIL; sh.uniforms.solReflet = SOL_REFLET; sansNeige(sh); sh.uniforms.solNeige = NEIGE;   // la neige du sol est la sienne : de la glace (neige.ts)
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform sampler2D groundC;' + YCC_GLSL + GROUND_GLSL + '\nuniform sampler2D detailMap;\nuniform sampler2D matMask;')
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + GLACE_SOL_PARS)
      .replace('#include <map_fragment>', SOL_CARTE_GLSL)
      // L'ombre unique (T81). L'ombre cuite (canal V de la carte) et l'ombre dynamique ne retirent plus chacune sa lumière :
      // le sol est éclairé comme en plein soleil, puis ce qu'il reste de soleil (le plus petit des deux : une ombre dans une
      // autre n'assombrit pas deux fois) le fait passer de sa couleur au soleil à cette couleur × solOmbre, un gris froid.
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + ombreUniquePars('Physical'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	// B173 : sur un sol sombre (pavés, enrobé) le pied de la courbe de tons fonçait et bleuissait l'ombre plus que sur les dalles
	// claires ; l'ombre y garde plus de lumière, le rouge d'abord (OMBRE_FONCE, soleil.ts ; rien ne change au-dessus du seuil).
	{ vec3 so = mix( solOmbre * ( 1.0 + vec3( ${OMBRE_FONCE.gain.map(v => v.toFixed(2)).join(', ')} ) * clamp( 1.0 - dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * ${(1 / OMBRE_FONCE.seuil).toFixed(4)}, 0.0, 1.0 ) ), solSoleil, solReste );
	  reflectedLight.directDiffuse *= so; reflectedLight.indirectDiffuse *= so; reflectedLight.directSpecular *= solSoleil * ( solReste * solReflet ); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	roughnessFactor = clamp( dot( wm, vec4( 0.8, 0.66, 0.9, 0.97 ) ) * ( 0.62 + dt * 0.76 ) * ( 1.0 - pol * 0.42 - grand * 0.22 ), 0.18, 1.0 );${GLACE_SOL}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{ vec2 dh = vec2( dFdx( dt ), dFdy( dt ) ) * 0.9;
	  vec3 sx = normalize( dFdx( - vViewPosition ) ), sy = normalize( dFdy( - vViewPosition ) ), r1 = cross( sy, normal ), r2 = cross( normal, sx );
	  float fd = dot( sx, r1 ) * faceDirection;
	  normal = normalize( abs( fd ) * normal - sign( fd ) * ( dh.x * r1 + dh.y * r2 ) ); }`);
  };
  // Dessus des dallages surélevés (T16 D-2) fusionnés dans le maillage du sol : même matériau, aucun draw call de plus
  // Tranchée du tunnel sud (T16 D-6) : le sol et le disque lointain sont percés au-dessus, la tranchée est dessinée dessous.
  const holes = trenchHole();
  const ground = new THREE.Mesh(mergeGeometries([...raisedTops(holes), holes.length ? holedRect(WORLD.halfW, WORLD.halfH, holes) : new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2)])!, groundMat);   // dessus d'abord : le plan caché derrière est rejeté par le test de profondeur
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // bordures de granit : un seul maillage pour toute la place. T45 : le contact du caniveau ne monte que sur 30 cm (avec celui des
  // murs, 1,1 m, toute la face de 22 cm fonçait de 40 %) ; un programme de plus, aucun draw call.
  OMBRE_CUITE.value = gt.map;
  add(kerbGeometry(), aoSol(kerbMaterial(gt.map), 0.3)).receiveShadow = true;
  // Sol lointain : dodécagone de 580 m (l'horizon de la ville, anneau à 560 m, se pose sur son bord). T38 : il couvrait le
  // fleuve ; il est maintenant coupé en deux le long des berges (calotte nord avec la place, calotte sud) et la Seine coule entre.
  const farRing = Array.from({ length: 12 }, (_, k) => new THREE.Vector2(580 * Math.cos(k * Math.PI / 6), 580 * Math.sin(k * Math.PI / 6)));
  const cap = (y0: number, north: boolean) => { const out: THREE.Vector2[] = [], inside = (q: THREE.Vector2) => north ? q.y >= y0 : q.y <= y0;
    farRing.forEach((q, k) => { const r = farRing[(k + 1) % 12], qi = inside(q); if (qi) out.push(q); if (qi !== inside(r)) out.push(new THREE.Vector2(q.x + (r.x - q.x) * (y0 - q.y) / (r.y - q.y), y0)); });
    return new THREE.Shape(out); };
  const farNorth = cap(OSM_REF.south.bankY, true), farSouth = cap(OSM_REF.south.farBankY, false);
  for (const h of holes) farNorth.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  // mur de quai de la rive opposée (face tournée vers la place), dans le même maillage : posé dans celui du pont, il en élargissait
  // la sphère englobante à 580 m et le pont n'était plus jamais écarté par le frustum (+1 draw call dans toutes les vues)
  const farWall = new THREE.PlaneGeometry(1120, 3).rotateX(-Math.PI / 2).translate(0, OSM_REF.south.farBankY, -1.5);
  const far = new THREE.Mesh(mergeGeometries([new THREE.ShapeGeometry([farNorth, farSouth]), farWall])!, lam(0xb3b0a6)); far.rotation.x = -Math.PI / 2; far.position.y = -0.06; far.name = 't38-sol-lointain'; scene.add(far);
  d.sol = gt; d.detail = detail;
}

