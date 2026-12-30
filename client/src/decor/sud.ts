// Sud : quai, pont et Seine (T38, shader d'eau sans passe de rendu).
import * as THREE from 'three';
import { EDGE, WORLD } from '@shared/world';
import { OSM_REF } from '@shared/map-data';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, canvasTex, colored, rng } from './outils';
import { QUAI, stoneShader } from '../pierre';
import { aoSol } from '../contact';
import { hdMonu } from '../hd';
import { ecrireBloc, VIDE } from './fusion';
import type { Decor } from './contexte';
import { TEINTE_T36 } from './ciel';


// La Seine (T38) : eau turquoise qui reflète le ciel, sans passe de rendu supplémentaire. Un seul fragment shader non éclairé,
// tenu au plus bas coût (revue : le fleuve couvre un quart de l'image depuis un ballon) :
// - deux lectures d'une texture de pentes qui défilent en sens croisés (coordonnées calculées par sommet, filtrage bilinéaire sur le
//   mip le plus proche, sans anisotropie) ; l'amplitude baisse avec la distance ;
// - réflexion au premier ordre en la pente (ni normalisation ni `reflect`) ;
// - le ciel réfléchi est lu dans une petite image « en dôme » (projection stéréographique de la toile du ciel, calculée une fois au
//   chargement) : une lecture de texture ordinaire, sans atan ni asin par pixel ; la ville voilée de l'autre rive y est déjà peinte
//   au ras de l'horizon ;
// - reflet du mur de quai quand le rayon réfléchi arrive sous son arête (sans division) ; Fresnel plafonné et éclat du soleil par
//   carrés successifs (aucun `pow`) ; brouillard de la scène.
const SEINE_Y = -2.6;
/** T503 : à l'est de la place le fleuve descend en pente douce jusqu'à son vrai niveau sous les quais du Louvre (même pente dans
 *  `tools/lieux/commun/facade_quais.py`, `niveau`) : de [x, hauteur] à [x, hauteur]. */
export const SEINE_EST = [[110, SEINE_Y], [330, -6.5]] as const;
// Pentes des vaguelettes (R, V = pente en x et en y) : seize ondes de directions et de longueurs tirées au sort, à vecteurs d'onde
// entiers pour que la texture se répète sans couture ; sans la trame régulière de la houle des fontaines (quatre sinus).
function riverNormals(): THREE.CanvasTexture {
  const N = 128, r = rng(38), W = Array.from({ length: 16 }, () => { const kx = Math.round((r() - 0.5) * 8), ky = Math.round(1 + r() * 9) * (r() < 0.5 ? -1 : 1); return [kx, ky, r() * 6.283, 1 / Math.hypot(kx, ky)]; });
  const t = canvasTex(N, N, (g, w, h) => { const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let dx = 0, dy = 0;
      for (const [kx, ky, ph, am] of W) { const c = Math.cos((kx * x + ky * y) * 6.283185 / N + ph) * am; dx += c * kx; dy += c * ky; }
      const i = (y * w + x) * 4; img.data[i] = 128 + dx * 22; img.data[i + 1] = 128 + dy * 22; img.data[i + 2] = 255; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 1; t.minFilter = THREE.LinearMipmapNearestFilter; return t;
}
// Ciel « en dôme » pour le reflet : direction R (R.y ≥ 0) ↔ point R.xz / (1 + R.y) du disque unité. Chaque texel relit la toile du
// ciel (même projection que la sphère : u = atan(z, −x) / 2π, v = hauteur / 90°), relevée de `leve` quarts de tour au-dessus du voile
// pâle de l'horizon et teintée par `teinte` ; sous 1 à 5° de hauteur, la teinte de la ville voilée de l'autre rive.
/** Le dôme du jour : relevé de 10° (4,5° avant T80, dont la bande pâle est plus large) et ramené à la teinte du ciel de T36. */
function skyDome(sky: THREE.Texture, city: [number, number, number]): THREE.CanvasTexture {
  const it = domeParLignes(sky, city, TEINTE_T36, 0.11); let r = it.next(); while (!r.done) r = it.next(); return r.value;
}
const VILLE: [number, number, number] = [143, 163, 184];
let domeJour: THREE.CanvasTexture | null = null;
/** Le dôme du jour recalculé sur une autre toile de ciel (le ciel photo, `ciel-photo.ts`), par morceaux, dans la même texture :
 *  la nuit du passage, qui garde cette texture pour le retour de jour, n'a rien à savoir. */
export function* refaireDomeJour(toile: HTMLCanvasElement): Generator<void, void> {
  if (!domeJour) return;
  const t = yield* domeParLignes({ image: toile } as THREE.Texture, VILLE, TEINTE_T36, 0.11, 32);
  domeJour.image = t.image; domeJour.needsUpdate = true;
}
/** Le dôme, calculé par paquets de lignes (un `yield` toutes les `paquet` lignes : 8 pour la nuit du passage, où 32 d'un bloc
 *  coûtaient 10 ms en rendu logiciel ; 32 pour le ciel photo, un morceau par image) : la nuit du passage (T64b) le construit en jeu, sans la
 *  teinte ni le relevé du jour (son ciel n'a pas de bande pâle : 4,5° suffisent). */
export function* domeParLignes(sky: THREE.Texture, city: [number, number, number], teinte: readonly number[] = [1, 1, 1], leve = 0.05, paquet = 8): Generator<void, THREE.CanvasTexture> {
  const src = sky.image as HTMLCanvasElement, sw = src.width, sh = src.height, S = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, sw, sh).data, N = 256;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d')!, w = N, h = N, img = g.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    if (j % paquet === paquet - 1) yield;
    for (let i = 0; i < w; i++) {
      const px = (i + 0.5) / w * 2 - 1, pz = 1 - (j + 0.5) / h * 2, r2 = Math.min(1, px * px + pz * pz), ry = (1 - r2) / (1 + r2), k = (1 + ry) / Math.max(1, Math.hypot(px, pz));
      const u = Math.atan2(pz * k, -px * k) / 6.283185, v = Math.min(0.999, Math.asin(ry) / 1.570796 + leve);
      const o = (Math.min(sh - 1, Math.floor((1 - v) * sh)) * sw + Math.floor((u - Math.floor(u)) * sw) % sw) * 4, d = (j * w + i) * 4;
      const c = Math.min(1, Math.max(0, (ry - 0.02) / 0.065));   // 0 : ville voilée, 1 : ciel
      for (let q = 0; q < 3; q++) img.data[d + q] = city[q] + (Math.min(255, S[o + q] * teinte[q]) - city[q]) * c;
      img.data[d + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;   // comme canvasTex
  t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
/** T824 : l'eau à l'est de la place, vue des parapets (8 à 9 m au-dessus d'elle), accordée sur une photo prise du pont des Arts. `ondes` : tours de la carte de
 *  pentes par mètre, deux lectures (x, z), sans rapport simple entre elles, choisies pour se ressembler le moins d'un décalage à l'autre (essai t824-eau). `ancre` : le
 *  point (x, z) autour duquel l'échelle change de 110 à 330, pour que les rides n'y soient pas cisaillées. */
export const EAU_EST = { eau: 0x4d5747, rive: 0x505646, ondes: [[0.033, 0.067], [0.159, 0.271]], devant: [[0.021, 0.052], [0.047, 0.13]], ancre: [220, 250] } as const;
const v2 = (v: readonly number[]): string => `vec2( ${v.map(x => x.toFixed(3)).join(', ')} )`, ecart = (k: 0 | 1): string => v2(EAU_EST.ondes[k].map((x, i) => x - EAU_EST.devant[k][i]));
function riverMaterial(sky: THREE.Texture, sun: THREE.Vector3, bank: number, far: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 't38-seine', fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tN: { value: riverNormals() }, tDome: { value: (domeJour = skyDome(sky, VILLE)) }, uT: { value: 0 }, uSun: { value: sun.clone() },
      uBank: { value: new THREE.Vector2(bank, far) },
      uDeep: { value: new THREE.Color(0x0b6d7c) }, uShallow: { value: new THREE.Color(0x2aa5a4) }, uQuay: { value: new THREE.Color(0xc9b68e) },
      uEst: { value: 1 }, uOuest: { value: 0 }, uEau: { value: new THREE.Color(EAU_EST.eau) }, uRive: { value: new THREE.Color(EAU_EST.rive) } },   // uQuay : pierre du quai de la place (au soleil) ; le mur d'en face, à l'ombre, en garde 55 %
    vertexShader: `uniform float uT; varying vec3 vToCam; varying vec4 vUv; varying float vZ; varying vec4 vEst;
uniform float uEst; uniform float uOuest; uniform vec2 uBank;
#include <fog_pars_vertex>
void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vToCam = cameraPosition - w.xyz; vZ = w.z;
  // T503 : part des quais du Louvre (0 devant la place, 1 après 220 m vers l'est), hauteur de l'eau sous la rue, berges qui remontent
  // vers le nord ; affine entre les colonnes de sommets du fleuve, donc exact
  vEst = vec4( uEst * clamp( ( w.x - 110.0 ) / 220.0, 0.0, 1.0 ), - w.y, uBank.x - 0.11 * max( w.x - 900.0, 0.0 ), uBank.y - 20.0 * clamp( ( w.x - 250.0 ) / 310.0, 0.0, 1.0 ) - 0.07 * max( w.x - 860.0, 0.0 ) - 0.2 * max( w.x - 1265.0, 0.0 ) );
  if ( uv.y > 2.0 ) vEst.zw = uv;
  // T824 (ligne d'avant) : les rives propres d'un lieu, écrites dans ses uv par la fonction rives
  // T783 : lieu bourbon montré, la rive gauche s'écarte vers l'ouest à partir du port
  vEst.w += uOuest * 0.5245 * max( ${COUDE_OUEST.toFixed(1)} - w.x, 0.0 );
  // les deux lectures de pentes, étirées dans le sens du courant (x), la seconde tournée de 37° ; tout est linéaire : exact par sommet
  vec2 tourne = mat2( 0.8, -0.6, 0.6, 0.8 ) * w.xz, ancre = ${v2(EAU_EST.ancre)};
  vUv = vec4( w.xz * ${v2(EAU_EST.devant[0])} + uT * vec2( 0.016, 0.006 ), tourne * ${v2(EAU_EST.devant[1])} + uT * vec2( -0.023, 0.031 ) );
  // T824 : à l'est, d'autres échelles (EAU_EST)
  vUv += vEst.x * vec4( ( w.xz - ancre ) * ${ecart(0)}, ( tourne - mat2( 0.8, -0.6, 0.6, 0.8 ) * ancre ) * ${ecart(1)} );
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D tN; uniform sampler2D tDome; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uQuay; uniform vec3 uEau; uniform vec3 uRive;
varying vec3 vToCam; varying vec4 vUv; varying float vZ; varying vec4 vEst;
#include <common>
#include <fog_pars_fragment>
void main() {
  float d2 = dot( vToCam, vToCam ), inv = inversesqrt( d2 ); vec3 V = vToCam * inv;
  vec2 sl = ( texture2D( tN, vUv.xy ).xy + texture2D( tN, vUv.zw ).xy - 1.0 ) * mix( 0.27 * clamp( 1.0 - d2 * inv * 0.0035, 0.3, 1.0 ), 0.36 * clamp( 1.0 - d2 * inv * 0.0025, 0.4, 1.0 ), vEst.x );
  // normale ( sl.x, 1, sl.y ) non normalisée : produit scalaire et rayon réfléchi au premier ordre en la pente
  float sv = dot( sl, V.xz ), nv = max( V.y + sv, 0.0 );
  vec3 R = vec3( 2.0 * nv * sl.x - V.x, abs( V.y + 2.0 * sv ) + 0.002, 2.0 * nv * sl.y - V.z );
  vec3 refl = texture2D( tDome, R.xz * ( 0.5 / ( 1.0 + R.y ) ) + 0.5 ).rgb;
  // mur de quai : le rayon réfléchi atteint la berge sous son arête quand R.y × distance à la berge < hauteur × |R.z|
  bool south = R.z > 0.0;
  // T503 : loin × R.y / |R.z| est la hauteur où le rayon touche la berge ; devant les quais du Louvre elle porte des arbres et des façades
  float loin = south ? vEst.w - vZ : vZ - vEst.z, haut = vEst.y + ( south ? 0.0 : 1.1 ), rz = abs( R.z ), q = R.y * loin - haut * rz;
  vec3 mur = south ? uQuay * 0.55 : uQuay;
  // T824 : vues de loin, seules les faces des rides tournées vers l'œil se voient : elles renvoient plus haut que le miroir (0,13), donc le ciel, et la
  // rive ne se reflète qu'à son pied, sans bord net
  float h = ( R.y + 0.13 ) * loin / ( rz + 0.02 ) - haut;
  // le ciel se voile dans l'eau trouble : gris vert, à la même clarté
  vec3 trouble = mix( refl, vec3( 0.98, 1.0, 0.94 ) * dot( refl, vec3( 0.3, 0.5, 0.2 ) ), 0.74 );
  trouble = mix( uRive, trouble, smoothstep( -4.0, 34.0, h ) );
  refl = mix( mix( mur, refl, clamp( q * 2.0 + 0.5, 0.0, 1.0 ) ), trouble, vEst.x );
  float f = 1.0 - nv; f *= f; f = 0.03 + ( 0.62 + 0.14 * vEst.x ) * f * f;   // Fresnel plafonné : même en incidence rasante (caméra du jeu) l'eau garde sa teinte
  float cl = clamp( 0.3 + ( sl.x + sl.y ) * 2.2, 0.0, 1.0 );
  vec3 eau = mix( mix( uDeep, uShallow, cl * ( 0.3 + 0.7 * nv ) ), uEau * ( 0.75 + 0.5 * cl ), vEst.x );
  vec3 col = mix( eau, refl, f );
  // éclat du soleil : puissances 32 (halo) et 256 (étincelles) par carrés successifs
  // T824 : à l'est le rayon est relevé vers la hauteur du soleil : la traînée va jusqu'à l'horizon, où la carte de pentes, moyennée, n'a plus de rides ; et il suit aux
  // sept dixièmes l'eau plate, sinon la traînée se casse en plaques blanches ; bornée à 1 à l'est seulement
  float sp = clamp( mix( dot( R, uSun ), V.y * uSun.y - dot( V.xz, uSun.xz ), 0.7 * vEst.x ) + vEst.x * 0.35 * uSun.y * ( uSun.y - R.y ), 0.0, mix( 9.0, 1.0, vEst.x ) ); sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp; float sp32 = sp; sp *= sp; sp *= sp; sp *= sp;
  col += vec3( 1.0, 0.93, 0.8 ) * mix( sp * 5.0 + sp32 * 0.1, sp * 0.6 + sp32 * ( 0.12 + cl * 0.8 ), vEst.x );
  gl_FragColor = vec4( col, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
  });
}

/** T394 — le pont était une dalle blanche nue. Tablier : chaussée d'asphalte entre deux trottoirs clairs (même dessus, à la hauteur 0 : les
 *  voitures y roulent), axe en tirets ; dés de parapet et candélabres, en quinconce d'une rive à l'autre. Tout est dans le maillage du quai. */
export const PONT = { trottoir: 3.6, des: 16.5, lampes: 33, tiret: [3, 9], chaussee: 0x5b554f, fonte: 0x1c2a26, verre: 0xf4ead0 } as const;
/** Longueur du tablier, du bord de l'aire de jeu à la rive opposée. */
const PONT_L = -OSM_REF.south.farBankY - WORLD.halfH + 4;
/** La lueur est posée devant la face de la lanterne tournée vers la place : au milieu de cette boîte opaque, elle était cachée. */
const AVANT = 0.42;
/** Lanternes du pont (repère du rendu, milieu de la lanterne) ; la nuit et à Noël `lanternes()` leur donne le halo et la flaque de celles de
 *  la place. `bord` : la flaque s'arrête au parapet (|x|), sinon elle flotterait au-dessus de l'eau. Trois lueurs
 *  par lanterne (`r` 0 : sans flaque) : vues de 40 à 200 m, une seule se perdait. */
export function lampesPont(): { x: number; y: number; z: number; r: number; bord: number }[] {
  const bw = EDGE.bridgeHalf, out: { x: number; y: number; z: number; r: number; bord: number }[] = [];
  for (const s of [-1, 1]) for (let z = 17 + (s > 0 ? PONT.lampes / 2 : 0); z < PONT_L - 4; z += PONT.lampes) for (const h of [0, -0.22, 0.22]) out.push({ x: s * (bw - PONT.trottoir + 0.7), y: 6.5 + h, z: WORLD.halfH + z - AVANT, r: h ? 0 : 13, bord: bw - 0.8 });
  return out;
}
function pont(bw: number, l: number): [THREE.BufferGeometry, number][] {
  const M: [THREE.BufferGeometry, number][] = [], c = bw - PONT.trottoir;
  for (const s of [-1, 1]) { M.push([box(PONT.trottoir, 4, l, s * (c + PONT.trottoir / 2), -2, 0), QUAI.pont]);
    for (let z = -l / 2 + 6; z < l / 2 - 2; z += PONT.des) M.push([box(1.1, 1.35, 1.5, s * (bw - 0.4), 0.675, z), QUAI.parapet]);
  }
  for (const q of lampesPont()) if (q.r) { const x = q.x, z = q.z + AVANT - WORLD.halfH - l / 2;
    M.push([new THREE.CylinderGeometry(0.08, 0.24, 6.1, 4, 1, true).translate(x, 3.05, z), PONT.fonte], [box(0.62, 0.8, 0.62, x, 6.5, z), PONT.verre], [new THREE.CylinderGeometry(0.1, 0.62, 0.35, 4, 1, true).rotateY(Math.PI / 4).translate(x, 7.05, z), PONT.fonte]); }
  // la chaussée, dessus seul, en trois bandes autour des tirets : aucun plan posé sur un autre, rien ne scintille au loin
  const dessus = (w: number, x: number, z0: number, z1: number, hex: number) => M.push([new THREE.PlaneGeometry(w, z1 - z0).rotateX(-Math.PI / 2).translate(x, 0, (z0 + z1) / 2), hex]);
  for (const s of [-1, 1]) dessus(c - 0.1, s * (c + 0.1) / 2, -l / 2, l / 2, PONT.chaussee);
  const [t, pas] = PONT.tiret; for (let z = -l / 2; z < l / 2; z += pas) { const fin = Math.min(z + pas, l / 2), a = Math.min(z + t, fin); dessus(0.2, 0, z, a, QUAI.parapet); if (fin - a > 0.01) dessus(0.2, 0, a, fin, PONT.chaussee); }
  return M;
}
/** Abscisse où la berge de la place laisse la suite au lieu `quai` (T503). */
const QUAI_EST = 106;
/** Coude de la rive gauche à l'ouest du pont ; au-delà elle s'écarte de 0,5245 m par mètre (T783). */
const COUDE_OUEST = -114.1;
/** T782 : confie le pont au maillage du quai, et le replie sur un point tant que son témoin est caché (`rondpoint-chaussee`, bords.ts). */
function pontLoin(d: Decor, m: THREE.Mesh, ouest: THREE.IUniform<number>): void {
  const temoin = new THREE.Object3D(), plat = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, prev = d.scene.onBeforeRender; let ecrire = (_m: THREE.Matrix4) => {}, vue = true;
  temoin.name = 'pont-loin'; d.scene.add(temoin); d.fondre('t111-quai', m, { pose: (h, o) => { ecrire = k => ecrireBloc(h, o, plat, k); } });
  d.scene.onBeforeRender = (...a) => { prev.apply(d.scene, a); if (temoin.visible !== vue) { vue = temoin.visible; ouest.value = vue ? 0 : 1; const sol = d.scene.getObjectByName('t38-sol-lointain') as THREE.Mesh; sol.geometry.setDrawRange(0, vue ? sol.userData.tout : sol.userData.sec); ecrire(vue ? m.matrixWorld : VIDE); } };
}
/** Sud : quai, pont, Seine. */
export function sud(d: Decor): void {
  const { add, sunDir, skyTex } = d;
  // --- Sud : quai, pont, fleuve, palais à colonnade sur l'autre rive ---
  const BANK = -OSM_REF.south.bankY, FAR = -OSM_REF.south.farBankY, BW = EDGE.bridgeHalf;   // berge, rive opposée, demi-largeur du pont
  // T111 (B53, B235) : quai, pont et parapets étaient des aplats de sable sans joints (`vcFlatP`). Même pierre claire (calcaire photo,
  // teinte de soleil de T95, pied assombri) avec l'appareil calculé de `pierre.ts`, déréglé, en blocs d'environ 1,25 m sur 62 cm,
  // et les teintes pâles de `QUAI` ; sur le dessus du quai et le tablier (un dallage), l'appareil ne garde que 45 % de sa force. Un matériau
  // pour les trois maillages : aucun draw call ni texture de plus, un programme de plus. Créé AVANT celui du fleuve : le tri du rendu
  // suit `material.id`, et le quai dessiné d'abord épargne au fleuve les pixels qu'il couvre (`vcFlatP`, créé tôt, le faisait).
  const quaiM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  quaiM.onBeforeCompile = sh => stoneShader(sh, '0.75', 'box', 0, 'vColor.r > 0.3', { libre: true, echelle: 0.8, dessus: 0.45, local: true }); quaiM.customProgramCacheKey = () => 'quai'; quaiM.name = 't111-quai'; quaiM.userData.local = true;
  hdMonu(aoSol(quaiM));
  const river = riverMaterial(skyTex, sunDir, BANK, FAR);
  const fleuve = new THREE.PlaneGeometry(1400, FAR - BANK + 14, 6, 1).rotateX(-Math.PI / 2), P = fleuve.attributes.position;
  // T503 : colonnes de sommets aux coudes de la pente (`SEINE_EST`) et de la rive (`vEst`)
  { const [[x0], [x1, bas]] = SEINE_EST, X = [-700, COUDE_OUEST, x0, 250, x1, 560, 700]; for (let i = 0; i < P.count; i++) { const x = X[i % 7]; P.setXYZ(i, x, (bas - SEINE_Y) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), P.getZ(i)); } }
  const riverMesh = add(fleuve, river, 0, SEINE_Y, (BANK + FAR) / 2); riverMesh.name = 't38-seine';
  const BL = PONT_L;
  // T146 (B302) : le dessus du tablier est à la hauteur de la chaussée (0), dans le plan du sol de la place qu'il prolonge et du dessus
  // des quais. Il était 10 cm plus haut : depuis T121 les voitures du trafic y roulaient les roues enfoncées de 10 cm, leur ombre
  // dessous, et une contremarche barrait la chaussée au bord de l'aire de jeu (`hauteur-sol.test.ts`).
  // T390 : le nom du groupe est celui de la matière, que les zones cherchent (`voile`)
  // T782 : `pont-loin`, témoin sans dessin que le lieu `bourbon` nomme dans `remplace` : le pont se replie alors dans le maillage du quai
  const tablier = add(colored([...pont(BW, BL), [box(0.8, 1.1, BL, BW - 0.4, 0.55, 0), QUAI.parapet], [box(0.8, 1.1, BL, -BW + 0.4, 0.55, 0), QUAI.parapet]]), quaiM, 0, 0, WORLD.halfH + BL / 2); pontLoin(d, tablier, river.uniforms.uOuest);
  const berge = (x0: number, x1: number, pied = 5): THREE.Mesh => add(colored([[box(x1 - x0, pied, BANK - WORLD.halfH + 1, 0, -pied / 2, 0), QUAI.mur], [box(x1 - x0, 1.1, 0.8, 0, 0.55, (BANK - WORLD.halfH) / 2), QUAI.parapet]]), quaiM, (x0 + x1) / 2, 0, (BANK + WORLD.halfH) / 2);
  d.fondre('t111-quai', berge(-BW - 340, -BW)); d.fondre('t111-quai', berge(BW, QUAI_EST));
  // T503 : au-delà de la porte du quai, la berge est un maillage à part, que le lieu `quai` remplace (`remplace`) : son dessus est dans le plan de la chaussée
  const est = berge(QUAI_EST, BW + 340, 7), cx = (QUAI_EST + BW + 340) / 2, cz = (BANK + WORLD.halfH) / 2; est.name = 'quai-est';
  // la passerelle lointaine, d'une rive à l'autre (jusqu'ici dans `lointain-ville`)
  // et le pied du mur de la rive opposée, sous son parapet : l'eau y descend plus bas que devant la place
  { const g = est.geometry, p = colored([[box(9, 0.8, FAR - BANK + 8, 408 - cx, 0, (BANK + FAR) / 2 - cz), PONT.chaussee], [box(700 - QUAI_EST, 7, 0.4, (700 + QUAI_EST) / 2 - cx, -3.5, FAR + 0.8 - cz), QUAI.mur]]); est.geometry = mergeGeometries([g, p])!; }
  d.maj.push(t => { river.uniforms.uT.value = t % 1000; });
}

