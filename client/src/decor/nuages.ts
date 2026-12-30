// Ombres de nuages (T436) : de jour, de grandes ombres douces glissent lentement sur la place. Le sol n'était qu'un gris uni sur la moitié de
// l'image ; entre deux nuages il est maintenant en plein soleil, sous un nuage à l'ombre, à l'échelle de 5 à 30 m.
// Essayées une première fois en T91, cuites dans la couche d'ombre : ce qui se tenait dedans restait au soleil, elles se lisaient comme des
// taches. Ici tout ce qui est éclairé lit le même nuage : par pixel sur le sol, les bordures et la peinture, par sommet sur le reste.
import * as THREE from 'three';
import { SH } from '../soleil';

export const NUAGES = {
  /** Côté de la tuile (m) et de l'image (texels) ; elle ne revient donc jamais deux fois dans la place. */
  tuile: 360, px: 128,
  /** Part du soleil retirée au cœur d'un nuage : presque une ombre portée (T1124 ; 0,74 avant, un voile qui se lisait comme un ton de sol). */
  force: 0.9,
  /** Des nuages de beau temps, posés un par un (un bruit seuillé semait des miettes claires de 3 m) : grille `cases` (décalée d'un rang sur deux),
   *  part de cases vides, demi-largeur (m), lobes par nuage, et bord du cœur au plein soleil, en parts de la demi-largeur. T1124 : plus
   *  petits et plus nets, pour que le clair et le sombre tiennent ensemble dans une vue ; à 15–24 m ils mettaient des vues entières à l'ombre. */
  cases: [8, 8], vide: 0.15, taille: [9, 14], lobes: 6, bord: [0.86, 1.25], graine: 10,
  /** Vent (m/s) et place du nuage à l'ouverture du jeu (m) : de 12 à 44 s, le joueur au départ est à l'ombre, le sol devant lui au soleil. */
  vent: [1.1, 0.35], depart: [66, 270],
  /** Hauteur (m) où le nuage commence à lâcher ce qu'il ombre, et où il n'y touche plus : les palais, au fond, restent au soleil. */
  haut: [7, 19],
} as const;

/** Ondes qui dentellent le bord : tours par tuile, phase, poids. */
const DENTELLE = [[9, 5, 1, 0.4], [-7, 13, 2, 0.35], [19, -8, 0.3, 0.25], [11, 23, 4, 0.2], [-27, 6, 5, 0.15]];
/** Couverture des nuages (0 à 255), `px` × `px`, qui se referme sur elle-même. */
export function carteNuages(px: number = NUAGES.px): Uint8Array {
  const { tuile: T, cases: [nx, ny], taille, lobes, bord, vide } = NUAGES, out = new Uint8Array(px * px), L: number[] = []; let s: number = NUAGES.graine;
  const r = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = Math.imul(s ^ s >>> 16, 0x297a2d39); t ^= t >>> 15; return (t >>> 0) / 4294967296; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const rien = r() < vide, cx = (i + 0.5 + 0.5 * (j % 2) + (r() - 0.5) * 0.7) * T / nx, cy = (j + 0.5 + (r() - 0.5) * 0.7) * T / ny, a = (r() - 0.5) * 2.4, e = taille[0] + (taille[1] - taille[0]) * r();
    for (let k = 0; k < lobes; k++) { const t = k / (lobes - 1) * 2 - 1, R = e * (1 - 0.4 * t * t) * (0.7 + 0.35 * r()), dx = (r() - 0.5) * e * 0.8, dy = (r() - 0.5) * e * 0.8;
      if (!rien) L.push(cx + Math.cos(a) * t * e * 1.2 + dx, cy + Math.sin(a) * t * e * 1.2 + dy, R); }
  }
  const brut = new Float32Array(px * px), pres = (d: number) => d - T * Math.round(d / T);
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const x = (i + 0.5) * T / px, y = (j + 0.5) * T / px; let som = 1e-9;
    for (let k = 0; k < L.length; k += 3) { const dx = pres(x - L[k]), dy = pres(y - L[k + 1]); som += Math.exp(-6 * Math.sqrt(dx * dx + dy * dy) / L[k + 2]); }
    let d = -Math.log(som) / 6; for (const [kx, ky, p, w] of DENTELLE) d += 0.11 * w * Math.cos(2 * Math.PI * (kx * x + ky * y) / T + p);
    const t = Math.min(1, Math.max(0, (d - bord[0]) / (bord[1] - bord[0]))); brut[j * px + i] = 1 - t * t * (3 - 2 * t);
  }
  // le creux entre deux lobes gardait un bord franc : deux passes de flou (1, 2, 1) dans les deux sens, 5 m de fondu au moins partout
  let a = brut; for (const d of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const b = new Float32Array(px * px), v = (i: number, j: number) => a[((j + px) % px) * px + (i + px) % px];
    for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) b[j * px + i] = (v(i - d[0], j - d[1]) + 2 * v(i, j) + v(i + d[0], j + d[1])) / 4;
    a = b; }
  for (let k = 0; k < out.length; k++) out[k] = Math.round(255 * a[k]);
  return out;
}
/** Uniformes partagés par tous les matériaux éclairés. `uNuage` : échelle, décalage (deux), force ; force 0 la nuit et à Noël, où le facteur
 *  vaut exactement 1. Ni la texture ni le tableau ne sont copiés quand Three.js clone les uniformes d'un matériau. */
const tex = new THREE.DataTexture(carteNuages(), NUAGES.px, NUAGES.px, THREE.RedFormat);
tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
tex.clone = () => tex;
export const NUAGE_U = { uNuages: { value: tex }, uNuage: { value: new Float32Array([1 / NUAGES.tuile, 0, 0, NUAGES.force]) } };
export const NUAGE_PARS = 'uniform sampler2D uNuages; uniform vec4 uNuage;\n';
/** Part de soleil laissée par les nuages au point du sol `p` (x, z du rendu). */
export const nuageSol = (p: string): string => `( 1.0 - uNuage.w * texture2D( uNuages, ${p} * uNuage.x + uNuage.yz ).r )`;
/** Le même, pour un point `P` (vec3 du rendu) au-dessus du sol : lu là où son rayon de soleil touche le sol, et lâché en hauteur. */
export const nuageEnHaut = (P: string): string => `( 1.0 - uNuage.w * clamp( ( ${NUAGES.haut[1].toFixed(1)} - ${P}.y ) * ${(1 / (NUAGES.haut[1] - NUAGES.haut[0])).toFixed(5)}, 0.0, 1.0 ) * texture2D( uNuages, ( ${P}.xz + vec2( ${(SH.dx * SH.k).toFixed(4)}, ${(-SH.dy * SH.k).toFixed(4)} ) * max( ${P}.y, 0.0 ) ) * uNuage.x + uNuage.yz ).r )`;

/** Fait glisser les nuages : `t` en secondes. */
export function glisserNuages(t: number): void {
  const u = NUAGE_U.uNuage.value, f = (v: number) => v - Math.floor(v);
  u[1] = f(-(NUAGES.depart[0] + NUAGES.vent[0] * t) / NUAGES.tuile); u[2] = f((NUAGES.depart[1] + NUAGES.vent[1] * t) / NUAGES.tuile);
}
export function nuagesDeJour(jour: boolean): void { NUAGE_U.uNuage.value[3] = jour ? NUAGES.force : 0; }

/** Pour un grand aplat fait de deux triangles (sol lointain, avenue, pelouses) : nuage lu par pixel, lui aussi. Posé après la construction :
 *  passé en paramètre, Three.js ignore `defines` sur un matériau Lambert, et l'aplat restait en plein soleil au bord d'une place à l'ombre. */
export const surPlat = <M extends THREE.Material>(m: M): M => { m.defines = { ...m.defines, NUAGE_PLAT: 1 }; return m; };
const ECLAIRE = '#if defined( STANDARD ) || defined( LAMBERT )';
/** Pose les nuages dans les blocs de lumière et de brouillard de Three.js, après `poserAir` et avant le premier shader : tout matériau éclairé
 *  de la scène les reçoit sans une ligne. `vAir.z` porte la part de soleil du sommet ; un matériau qui définit `NUAGE_PIXEL` (le sol, les
 *  bordures, la peinture, par `ombreUniquePars`) lit la texture par pixel à la place, ses triangles étant trop grands. */
export function poserNuages(blocs: Record<string, string> = THREE.ShaderChunk as unknown as Record<string, string>, lib: Record<string, { uniforms: Record<string, unknown> }> = THREE.ShaderLib as never): void {
  const pose = (k: string, avant: string, apres: string) => { if (blocs[k].includes(apres)) return; if (!blocs[k].includes(avant)) throw new Error(`nuages : le bloc ${k} de Three.js a changé`); blocs[k] = blocs[k].replace(avant, apres); };
  pose('fog_pars_vertex', 'varying vec3 vAir;', `varying vec3 vAir;\n\t${ECLAIRE}\n\t${NUAGE_PARS}\t#endif`);
  pose('fog_vertex', 'vAir.z = 1.0;', `vAir.z = 1.0;\n\t${ECLAIRE}\n\t{ vec3 pN = cameraPosition + mvPosition.xyz * mat3( viewMatrix ); if ( pN.y > 0.005 ) vAir.z = ${nuageEnHaut('pN')}; }\n\t#endif`);
  const lu = 'getDirectionalLightInfo( directionalLight, directLight );';
  pose('lights_fragment_begin', lu, `${lu}
		#ifdef NUAGE_PIXEL
		directLight.color *= ${nuageSol('( cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz ).xz')};
		#elif defined( USE_FOG )
		directLight.color *= vAir.z;
		#endif`);
  pose('lights_pars_begin', 'uniform bool receiveShadow;', `uniform bool receiveShadow;\n#ifdef NUAGE_PLAT\n#define NUAGE_PIXEL\n${NUAGE_PARS}#endif`);
  for (const k of ['standard', 'physical', 'lambert']) Object.assign(lib[k].uniforms, NUAGE_U);
}
