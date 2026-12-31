// Le sol de nuit prend la lumière (T395). Avant, la nuit du festival posait sur la pierre des disques clairs (`nuit-flaques`,
// additifs) : le même gris bleu des pieds à l'horizon, sans un reflet, et les joints noyés sous chaque lampe. Ici le sol se compte
// lui-même deux lumières de plus, dans son nuanceur, sans lumière de Three.js, sans passe ni cible de rendu :
//  — la CARTE : ce que reçoit la pierre, en couleur (lampes, écran, cube, char, feu), cuite une fois ; son alpha dit où elle est mouillée ;
//  — la BANDE : une petite image du sol vu de la caméra (colonne : direction ; ligne : distance), repeinte par le processeur à chaque
//    image. Une lampe se reflète sur la ligne qui va d'elle à l'œil : dans ce repère, un trait vertical. Couleur : ces traits, pour toutes
//    les lampes à la fois ; alpha : la lumière des phares. Une seule lecture par pixel, quel que soit le nombre de lampes et de voitures.
// Le jour et à Noël, `uSolNuit.w` vaut 0 : le nuanceur saute tout le bloc, l'image est la même au bit près.
import { ENVOL } from '@shared/envol';
import * as THREE from 'three';
import { WORLD } from '@shared/world';
import { CUBE, lumiereCube, onde, type Onde } from '@shared/cube';
import { flamme, flammeBouche, PIEUVRE } from '@shared/festival';
import { ECLAIRS_N, ECLAIRS_U } from './eclairs';
import { eclairsPhares, type Eclair } from './phares';

/** Réglages. `carte`, `phare`, `reflet` : forces dans le nuanceur ; `fond` : part de l'ambiance de la lune gardée loin des lampes ;
 *  `alpha`, `alphaL` : étalement du reflet le long de la ligne de visée et en travers ; `portee` (m) : au-delà, une lampe n'a plus de reflet. */
export const SOL_NUIT = {
  carte: 2.1, phare: 3.7, reflet: 3.2, fond: 0.72, alpha: 0.42, alphaL: 0.13, portee: 85, fondu: 25,
  /** lumière d'un réverbère (linéaire) et sa portée au sol (× le rayon de sa flaque) */
  lampe: [1, 0.56, 0.22] as const, rayon: 1.25,
} as const;
/** T430 : la glace de Noël. `vide` : lumière des phares que la glace diffuse dans son épaisseur. */
export const SOL_NOEL = { phare: 1.5, reflet: 2.6, vide: 0.22, lampe: [1, 0.52, 0.2] } as const;
/** Sources du festival (repère du jeu, hauteur z, demi-largeur) : lumière au sol, distance (m) où il en reste la moitié, reflet. */
const FEU = 2, CUBES = 4;
const SOURCES = [
  { x: 71, y: -77, z: 4.5, l: 3.2, sol: [1.25, 0.34, 0.5], mi: 8, k: 3.2 },
  { x: 40, y: -30, z: 3, l: 1.6, sol: [1.2, 0.14, 1.05], mi: 7, k: 1.6 },
  { x: PIEUVRE.x, y: PIEUVRE.y, z: 8, l: 1.5, sol: [1.0, 0.34, 0.06], mi: 8, k: 1.4 },
  { x: ENVOL.x, y: ENVOL.y, z: 4.5, l: 2, sol: [1.15, 0.5, 0.1], mi: 6, k: 1.6 },   // l'Envol : le reflet doré de la statue sur la pierre mouillée
  ...[-1, 0, 1].map(c => ({ x: CUBE.x + c * 2.6, y: CUBE.y - c * 2.6, z: 4, l: 1.5, sol: [0.12, 0.3, 0.6], mi: 8, k: 2 })),
];

export const BANDE = { n: 96, m: 40, s0: 12 } as const;
/** T430 : le feu de croisement au sol. `large`, `ouvre` : demi-largeur (m) au nez et par mètre ; `mi` (m) : où il en reste la moitié ; `coupe` : fin nette
 *  (m), plus loin du côté du trottoir (`droite` m) ; `fin` : longueur du bord ; `vide` : lumière rendue par l'enrobé le plus noir ; `derriere` : part
 *  gardée d'une voiture derrière l'œil ; `clair` : part retirée aux pierres claires. */
export const CROISEMENT = { large: 1.3, ouvre: 0.26, ecart: 0.8, mi: 23, coupe: 27, droite: 11, fin: 5, vide: 0.09, derriere: 0.35, clair: 0.8 } as const;
const CL = 192, CH = 256;
const octets = new Uint8Array(BANDE.n * BANDE.m * 4), somme = new Float32Array(BANDE.n * BANDE.m * 4);
const texture = (d: Uint8Array, l: number, h: number) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, l, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
const bande = texture(octets, BANDE.n, BANDE.m);
/** Uniformes du sol. `uSolVue` : direction avant de la caméra, à plat, dans son propre repère (y, z), échelle des colonnes, `s0` ;
 *  `uSolNuit` : forces de la carte, des phares, des reflets, ambiance gardée (0 : bloc éteint). */
export const SOL_NUIT_U = { uSolCarte: { value: texture(new Uint8Array(4), 1, 1) as THREE.Texture }, uSolBande: { value: bande as THREE.Texture },
  uSolVue: { value: new THREE.Vector4(0, -1, 0.5, BANDE.s0) }, uSolNuit: { value: new THREE.Vector4() },
  // les phares les plus proches de la caméra (decor/eclairs.ts), sous un autre nom : les bordures déclarent déjà les leurs
  uSolPh: ECLAIRS_U.uPhares, uSolPhD: ECLAIRS_U.uPharesD, uSolPhN: ECLAIRS_U.uPharesN };

// --- Les lampes et leur niveau (les allumeurs du chemin les allument une à une, decor/nuit.ts) ---
let lx = new Float32Array(0), lz = lx, lh = lx, lr = lx, niveau = lx;
/** Les lampes de la nuit (repère du rendu) : appelé une fois, à la construction. `r` nul : globe jumeau, sans lumière au sol. */
export function lampesDuSol(ls: readonly { x: number; y: number; z: number; r: number }[]): void {
  const n = ls.length; lx = new Float32Array(n); lz = new Float32Array(n); lh = new Float32Array(n); lr = new Float32Array(n); niveau = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) { lx[i] = ls[i].x; lz[i] = ls[i].z; lh[i] = ls[i].y; lr[i] = ls[i].r; }
}
export function niveauLampe(i: number, v: number): void { niveau[i] = v; }

/** T430 : les sources du monde de Noël : place, hauteur, demi-largeur (m), force. */
interface Glace { x: number; h: number; z: number; l: number; k: number }
let glace: readonly Glace[] = [], monde: 'nuit' | 'noel' | null = null;
export function lampesDeGlace(l: readonly Glace[]): void { glace = l; }

/** Vrai si le sol de la place prend toute la flaque d'une lampe en (x, y) : elle n'a plus d'éventail additif. */
export const solCompte = (x: number, y: number, r: number): boolean => Math.abs(x) < WORLD.halfW - r && Math.abs(y) < WORLD.halfH - r;
/** La carte cuite : racine carrée de la lumière reçue (les faibles valeurs gardent leurs nuances), alpha : pierre mouillée. `eteintes` :
 *  lampes du chemin, qui ne s'allument qu'au passage du meneur : elles gardent leur flaque additive, comme celles du bord. */
export function* carteSol(eteintes: ReadonlySet<number>): Generator<void, void> {
  const px = 2 * WORLD.halfW / CL, py = 2 * WORLD.halfH / CH, e = new Float32Array(CL * CH * 3), d = new Uint8Array(CL * CH * 4);
  const verse = (x: number, y: number, R: number, c: readonly number[], f: (d2: number) => number) => {
    const i0 = Math.max(0, Math.floor((x - R + WORLD.halfW) / px)), i1 = Math.min(CL - 1, Math.ceil((x + R + WORLD.halfW) / px)), j0 = Math.max(0, Math.floor((y - R + WORLD.halfH) / py)), j1 = Math.min(CH - 1, Math.ceil((y + R + WORLD.halfH) / py));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const ax = (i + 0.5) * px - WORLD.halfW - x, ay = (j + 0.5) * py - WORLD.halfH - y, d2 = ax * ax + ay * ay; if (d2 >= R * R) continue;
      const w = f(d2) * (1 - d2 / (R * R)), k = (j * CL + i) * 3; e[k] += c[0] * w; e[k + 1] += c[1] * w; e[k + 2] += c[2] * w; } };
  for (let i = 0; i < lx.length; i++) { if (i % 30 === 29) yield; if (lr[i] <= 0 || eteintes.has(i) || !solCompte(lx[i], -lz[i], lr[i])) continue; const h2 = lh[i] * lh[i];
    verse(lx[i], -lz[i], lr[i] * SOL_NUIT.rayon, SOL_NUIT.lampe, d2 => { const q = h2 / (h2 + d2); return q * Math.sqrt(q); }); }
  for (const s of SOURCES) { yield; verse(s.x, s.y, s.mi * 4, s.sol, d2 => 1 / (1 + d2 / (s.mi * s.mi))); }
  yield;
  // la pierre mouillée : deux houles de taches de 5 à 12 m, faites de sinus (rien d'aléatoire : la même place pour tous)
  for (let k = 0; k < CL * CH; k++) {
    if (k % (CL * 32) === CL * 32 - 1) yield;
    const x = (k % CL) * px, y = Math.floor(k / CL) * py, a = Math.sin(x * 0.61 + 1.7 * Math.sin(y * 0.37)) + Math.sin(y * 0.83 + 1.3 * Math.sin(x * 0.29 + 2)) + 0.6 * Math.sin(x * 1.7 + y * 1.3);
    for (let c = 0; c < 3; c++) d[k * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, e[k * 3 + c])));
    d[k * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, 0.42 + 0.3 * a)));
  }
  SOL_NUIT_U.uSolCarte.value = texture(d, CL, CH);
}

// --- La bande ---
const on = {} as Onde, teinte = new Float32Array(3), couleurs = new Float32Array(SOURCES.length * 3);
/** Couleur du moment des sources du festival (`t` : horloge du festival, celle qui les anime). */
export function rythmeSol(t: number): void {
  for (let i = 0; i < CUBES; i++) for (let c = 0; c < 3; c++) couleurs[i * 3 + c] = SOURCES[i].sol[c];
  let f = flammeBouche(t); for (let i = 0; i < 8; i++) f = Math.max(f, flamme(i, t));
  for (let c = 0; c < 3; c++) couleurs[FEU * 3 + c] *= 0.3 + 1.6 * f;
  onde(t, on);
  for (let i = CUBES; i < SOURCES.length; i++) { const s = SOURCES[i]; lumiereCube(s.x - CUBE.x, s.y - CUBE.y, 4, on, 1, teinte, 0); couleurs[i * 3] = teinte[0]; couleurs[i * 3 + 1] = teinte[1]; couleurs[i * 3 + 2] = teinte[2]; }
}
const vue = { x: 0, y: 0, z: 0, ax: 0, az: -1, tan: 1 };
/** Le trait d'une source : à chaque ligne (distance f), la bissectrice de l'œil et de la source dit la force (loi à longue traîne), et
 *  la largeur ; puis une boucle courte, sans racine. */
function trait(x: number, h: number, z: number, large: number, r: number, g: number, b: number, k: number): void {
  const dx = x - vue.x, dz = z - vue.z, a = dx * vue.ax + dz * vue.az, l = dz * vue.ax - dx * vue.az, { n, m, s0 } = BANDE;
  if (a < 1.5 || Math.abs(l) > a * vue.tan * 1.25 + large) return;
  const loin = Math.min(1, (SOL_NUIT.portee - Math.sqrt(a * a + l * l)) / SOL_NUIT.fondu, (a - 1.5) / 3); if (loin <= 0) return;
  const t = l / a, axe = Math.sqrt(1 + t * t), hc = Math.max(0.5, vue.y), D = a * axe, pas = 2 * vue.tan / n;
  for (let j = 0; j < m; j++) {
    const v = (j + 0.5) / m, f = (s0 / v - s0) * axe, dv = Math.sqrt(f * f + hc * hc), av = D - f, dl = Math.sqrt(av * av + h * h);
    const sv = hc / dv, hy = sv + h / dl, tg = (av / dl - f / dv) / hy, q = 1 + tg * tg / (SOL_NUIT.alpha * SOL_NUIT.alpha), rase = 1 - sv, r2 = rase * rase;
    const e = k * loin * (0.05 + 0.95 * r2 * r2) / (q * q) / (1 + dl * dl * 0.0035); if (e < 0.004) continue;
    const s = Math.max(1.1 * pas, SOL_NUIT.alphaL * hy / (1 / dv + 1 / dl) / Math.max(f, 1) + large / a), i0 = Math.max(0, Math.floor((t - 3 * s + vue.tan) / pas)), i1 = Math.min(n - 1, Math.ceil((t + 3 * s + vue.tan) / pas));
    for (let i = i0; i <= i1; i++) { const u = ((i + 0.5) * pas - vue.tan - t) / s, c = 1 - u * u / 9; if (c <= 0) continue;
      const w = e * c * c / (1 + u * u), o = (j * n + i) * 4; somme[o] += r * w; somme[o + 1] += g * w; somme[o + 2] += b * w; }
  }
}
/** La lumière des phares d'une voiture, au sol : elle part devant le capot, s'élargit, se coupe net et s'arrête au premier solide. */
function faisceau(p: Eclair): void {
  const ca = Math.cos(p.h), sa = Math.sin(p.h), { n, m, s0 } = BANDE, pas = 2 * vue.tan / n, C = CROISEMENT;
  // une voiture derrière l'œil inonderait tout le premier plan d'un aplat crème : elle s'atténue en passant derrière lui (6 m de fondu)
  const devant = (p.x - vue.x) * vue.ax - (p.y + vue.z) * vue.az, force = p.nv * 0.62 * (C.derriere + (1 - C.derriere) * Math.max(0, Math.min(1, (devant + 3) / 6)));
  for (let j = 0; j < m; j++) {
    const f = s0 * m / (j + 0.5) - s0; if (f > 75) continue;
    for (let i = 0; i < n; i++) {
      const l = ((i + 0.5) * pas - vue.tan) * f, wx = vue.x + vue.ax * f - vue.az * l - p.x, wy = -(vue.z + vue.az * f + vue.ax * l) - p.y;
      const d = wx * ca + wy * sa - p.nez; if (d < 0.2 || d > p.portee - p.nez) continue;
      const g = wy * ca - wx * sa, w = C.large + C.ouvre * d; if (g > 5 * w + 1 || g < -5 * w - 1) continue;
      // deux taches près du capot, une nappe plus loin : plateau, puis un bord franc (puissance quatre) ; le côté droit porte plus loin
      let a = (g - C.ecart) / w, b = (g + C.ecart) / w; a *= a; b *= b; const cote = -g / w, bout = C.coupe + C.droite * (cote <= 0 ? 0 : cote >= 1 ? 1 : cote);
      let v = Math.min(1, (d - 0.2 - 0.45 * Math.max(0, Math.abs(g) - C.ecart)) / 4, (p.portee - p.nez - d + 1.5) / 4, Math.max(0.05, (bout - d) / C.fin + 1)); if (v <= 0) continue;
      v *= force * (1 / (1 + a * a) + 1 / (1 + b * b)) / (1 + d * d / (C.mi * C.mi));
      // une voiture devant coupe la lumière : son ombre s'élargit derrière elle
      for (let k = 0; k < p.nc; k++) { const D = p.caches[k * 3], u = d / D; if (u <= 1) continue; const z = Math.abs(g - p.caches[k * 3 + 1] * u) / (p.caches[k * 3 + 2] * u); if (z < 1.25) v *= Math.min(1, Math.max(0.06, (z - 0.85) / 0.4, 1 - (d - D) * 0.8)); }
      somme[(j * n + i) * 4 + 3] += v;
    }
  }
}
/** Repeint la bande pour cette caméra. Rien n'est alloué. */
export function peindreSol(camera: THREE.PerspectiveCamera): void {
  if (SOL_NUIT_U.uSolNuit.value.w <= 0) return;
  const e = camera.matrixWorld.elements; let ax = -e[8], az = -e[10]; if (ax * ax + az * az < 1e-3) { ax = e[4]; az = e[6]; }
  const q = 1 / Math.sqrt(ax * ax + az * az); ax *= q; az *= q;
  vue.x = e[12]; vue.y = e[13]; vue.z = e[14]; vue.ax = ax; vue.az = az;
  vue.tan = 1.12 / (camera.projectionMatrix.elements[0] * Math.max(0.35, Math.abs(ax * e[8] + az * e[10])));
  SOL_NUIT_U.uSolVue.value.set(ax * e[4] + az * e[6], ax * e[8] + az * e[10], 0.5 / vue.tan, BANDE.s0);
  somme.fill(0);
  // les lampes les plus proches devant l'œil : la portée se referme toute seule, aucune n'apparaît d'un coup
  if (monde === 'noel') for (let i = 0; i < glace.length; i++) { const s = glace[i]; trait(s.x, s.h, s.z, s.l, SOL_NOEL.lampe[0], SOL_NOEL.lampe[1], SOL_NOEL.lampe[2], s.k); }
  else for (let i = 0; i < lx.length; i++) if (lr[i] > 0 && niveau[i] > 0) trait(lx[i], lh[i], lz[i], 0.15, SOL_NUIT.lampe[0], SOL_NUIT.lampe[1], SOL_NUIT.lampe[2], niveau[i]);
  if (monde === 'nuit') for (let i = 0; i < SOURCES.length; i++) { const s = SOURCES[i]; trait(s.x, s.z, -s.y, s.l, couleurs[i * 3], couleurs[i * 3 + 1], couleurs[i * 3 + 2], s.k); }
  const ph = eclairsPhares();
  for (let i = 0; i < ph.n; i++) { const p = ph.l[i]; faisceau(p);
    // ses phares et ses feux se reflètent aussi, vus de face ou de dos
    const c = Math.cos(p.h), s = Math.sin(p.h), d = Math.sqrt((p.x - vue.x) ** 2 + (p.y + vue.z) ** 2) + 0.01, face = (c * (vue.x - p.x) + s * (-vue.z - p.y)) / d;
    if (face > 0.1) trait(p.x + c * p.nez, 0.65, -(p.y + s * p.nez), 0.7, 1, 0.85, 0.62, 1.6 * p.nv * face); else if (face < -0.1) trait(p.x - c * p.nez, 0.7, -(p.y - s * p.nez), 0.7, 1, 0.08, 0.04, 0.9 * p.nv * -face); }
  for (let k = 0; k < somme.length; k++) { const v = somme[k]; octets[k] = v >= 1 ? 255 : v > 0 ? 255 * Math.sqrt(v) + 0.5 : 0; }
  bande.needsUpdate = true;
}
/** Allume (nuit du festival, Noël) ou éteint (jour) le bloc du sol ; appelé au changement de monde, écran noir. À Noël pas de carte : la
 *  neige garde ses lueurs additives, la lumière du soir est entière (`w` = 1). */
export function solDeNuit(m: 'nuit' | 'noel' | null): void {
  monde = m; const v = SOL_NUIT_U.uSolNuit.value;
  if (m === 'nuit') v.set(SOL_NUIT.carte, SOL_NUIT.phare, SOL_NUIT.reflet, SOL_NUIT.fond); else if (m) v.set(0, SOL_NOEL.phare, SOL_NOEL.reflet, 1); else v.set(0, 0, 0, 0);
}

export const SOL_NUIT_PARS = `\nuniform sampler2D uSolCarte;\nuniform sampler2D uSolBande;\nuniform vec4 uSolVue;\nuniform vec4 uSolNuit;
uniform vec4 uSolPh[ ${ECLAIRS_N} ];\nuniform vec4 uSolPhD[ ${ECLAIRS_N} ];\nuniform int uSolPhN;`;
/** `calme` : 0 dans la nappe d'un phare, 1 loin d'elle. Reflets et phares se lisent dans la même image, en un seul point : déplacé par la
 *  pente de chaque dalle, il cassait aussi la nappe, une marche de lumière par dalle, un damier. Dans la nappe il ne bouge donc plus. */
export const CALME_GLSL = `
	  float calme = 1.0; vec2 solP = ( vMapUv - 0.5 ) * vec2( ${(2 * WORLD.halfW).toFixed(3)}, ${(-2 * WORLD.halfH).toFixed(3)} );
	  for ( int i = 0; i < ${ECLAIRS_N}; i ++ ) { if ( i >= uSolPhN ) break;
	    vec2 pd = solP - uSolPh[ i ].xz, pa = uSolPhD[ i ].xy; float px = dot( pd, pa ), pl = abs( pd.y * pa.x - pd.x * pa.y );
	    calme *= 1.0 - uSolPh[ i ].w * clamp( px * 0.5 + 1.0, 0.0, 1.0 ) * clamp( 6.0 - px * 0.12, 0.0, 1.0 ) * clamp( 3.0 - pl / ( ${CROISEMENT.large} + ${CROISEMENT.ouvre} * max( px, 0.0 ) ), 0.0, 1.0 ); }`;
/** Lumière rendue par la pierre : l'enrobé noir en rend un peu, la dalle claire moins que son compte, sinon elle vire au crème uni. */
const RENDU = `( diffuseColor.rgb + ${CROISEMENT.vide} ) / ( 1.0 + ${CROISEMENT.clair} * diffuseColor.g ) * vec3( 1.0, 0.84, 0.6 )`;
/** Bordures et peinture routière, posées sur le même sol : la même lumière, sans reflet (`uv` : leur place dans la carte du sol). */
export const poseNuit = (uv: string) => `
	if ( uSolNuit.w > 0.0 ) { vec3 sc = texture2D( uSolCarte, ${uv} ).rgb; float av = max( - dot( vViewPosition.yz, uSolVue.xy ), 0.5 ), sb = texture2D( uSolBande, vec2( 0.5 - uSolVue.z * vViewPosition.x / av, uSolVue.w / ( av + uSolVue.w ) ) ).a;
	  outgoingLight = outgoingLight * uSolNuit.w + diffuseColor.rgb * ( sc * sc * uSolNuit.x ) + ${RENDU} * ( sb * sb * uSolNuit.y ); }`;
/** Après la somme des lumières du sol, dont le calcul du jour ne change donc pas d'une opération. Une dalle un peu de travers et le creux d'un joint déplacent le point lu : le reflet se casse. `net` : cette
 *  cassure s'efface quand un pixel couvre plus d'un demi-pavé (`lfD`, sol.ts), sinon le lointain scintillerait en marchant. */
export const SOL_NUIT_GLSL = `
#ifdef NEIGE
	if ( uSolNuit.w > 0.0 ) {
	  // T430 : la neige (gNe, neige.ts) prend la lumière des phares sans rien refléter ; la glace reflète lampes, sapin et chalets
${CALME_GLSL}
	  float av = max( - dot( vViewPosition.yz, uSolVue.xy ), 0.5 ), net = clamp( 1.3 - lfD * 14.0, 0.15, 1.0 ) * ( 1.0 - 0.7 * gNe ) * calme;
	  vec4 sb = texture2D( uSolBande, vec2( 0.5 + uSolVue.z * ( normal.x * 0.3 * net - vViewPosition.x / av ), uSolVue.w / ( av + uSolVue.w ) + dot( normal.yz, uSolVue.xy ) * net * 0.15 ) );
	  outgoingLight += ( diffuseColor.rgb + ${SOL_NOEL.vide} * ( 1.0 - gNe ) ) * vec3( 1.0, 0.84, 0.6 ) * ( sb.a * sb.a * uSolNuit.y ) + sb.rgb * sb.rgb * ( uSolNuit.z * ( 1.0 - 0.94 * gNe ) );
	}
#else
	if ( uSolNuit.w > 0.0 ) {
	  vec4 sc = texture2D( uSolCarte, vMapUv );${CALME_GLSL}
	  float av = max( - dot( vViewPosition.yz, uSolVue.xy ), 0.5 ), net = clamp( 1.3 - lfD * 14.0, 0.15, 1.0 ), penche = - dot( normal.yz, uSolVue.xy ) * net * calme;
	  vec4 sb = texture2D( uSolBande, vec2( 0.5 + uSolVue.z * ( normal.x * 0.5 * net * calme - vViewPosition.x / av ), uSolVue.w / ( av + uSolVue.w ) - penche * 0.25 ) );
	  float lisse = clamp( 0.75 + ( dt - 0.5 ) * ( 0.8 + 1.8 * net ), 0.0, 1.4 ) * ( 0.35 + 1.1 * sc.a );
	  outgoingLight = outgoingLight * ( uSolNuit.w * ( 1.12 - 0.3 * sc.a ) ) + diffuseColor.rgb * ( sc.rgb * sc.rgb * uSolNuit.x ) + ${RENDU} * ( sb.a * sb.a * uSolNuit.y * ( 0.5 + dt ) ) + sb.rgb * sb.rgb * ( uSolNuit.z * lisse );
	}
#endif`;
