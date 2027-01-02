// T1470 (essai) : relief proche des façades, rue Royale, derrière `?relief` (à mettre avant le `#`, éteint par défaut ; `?relief=leger` : le
// tiers des triangles). Jusqu'où une façade peut monter, et à quel prix : 42 m de rue, les deux côtés, en vraie géométrie à moins de 30 m de
// la caméra (`cuit-relief-facade.ts`), avec l'ombre que ces pièces se font (`cuit-relief-ombre.ts`).
//  - Rien n'apparaît d'un coup : à 30 m le relief EST la façade d'aujourd'hui (mêmes points, même image), il en sort jusqu'à 22 m, par le
//    seul shader de sommets. Une travée prend la place du mur plat à 31 m et la rend à 33 : là, les deux dessinent la même chose.
//  - Le mur plat d'une travée en relief n'est plus dessiné : il est un bout du maillage des murs (`coupes`), retiré comme ceux des annexes.
//  - Les matériaux dérivent de ceux du lieu, crochets compris (`?cuit` posé avant) : même lumière, même image.
import * as THREE from 'three';
import { SH } from './soleil';
import type { PaquetZone } from './zones/paquet';
import { COTES, PAS, S0, S1, TRAVEES, batir, clesDe, debut, detacher, fenDe, HAUT, PREMIERE, type Ancien, type Cote, type Lot } from './cuit-relief-facade';
import { CASE, HAUTE, LARGE, ombrer, relever } from './cuit-relief-ombre';

/** Mètres de la caméra : le relief est entier en deçà de `plein`, nul au-delà de `nul` ; une travée est prise à `prise`, rendue à `rendue`. */
export const PORTEE = { plein: 22, nul: 30, prise: 31, rendue: 33 };
const voulu = (): RegExpMatchArray | null => (typeof location === 'undefined' ? null : location.search.match(/[?&]relief(?:=(1|leger))?(?:&|$)/));

/** Les travées en relief, avec leur marge. Rend si l'une a changé. */
export function choisir(etat: boolean[], x: number, y: number, mur: number): boolean {
  let change = false;
  for (let i = 0; i < etat.length; i++) { const a = debut(PREMIERE + i), d = Math.hypot(x - mur, Math.max(a - y, 0, y - a - PAS)), on = d < (etat[i] ? PORTEE.rendue : PORTEE.prise); if (on !== etat[i]) { etat[i] = on; change = true; } }
  return change;
}

/** Le crochet commun aux deux matériaux. `mur` : la normale et l'image partent aussi de celles du mur plat. */
export function crochetRelief(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, ombre: { value: THREE.Texture | null }, mur: boolean): void {
  const f = (x: number) => x.toFixed(4); sh.uniforms.reliefOmbre = ombre;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aDepart;
${mur ? 'attribute vec2 aImage;\n' : ''}varying vec3 vRelief;`)
    .replace('#include <uv_vertex>', `#include <uv_vertex>
	float rlf = 1.0 - smoothstep( ${f(PORTEE.plein)}, ${f(PORTEE.nul)}, distance( position.xz, cameraPosition.xz ) );${mur ? `
	vMapUv += ( mapTransform * vec3( aImage * ( 1.0 - rlf ), 0.0 ) ).xy;
	#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv += ( roughnessMapTransform * vec3( aImage * ( 1.0 - rlf ), 0.0 ) ).xy;
	#endif
	#ifdef USE_METALNESSMAP
	vMetalnessMapUv += ( metalnessMapTransform * vec3( aImage * ( 1.0 - rlf ), 0.0 ) ).xy;
	#endif` : ''}
	vRelief = vec3( ( - position.z - ${f(S0)} - normal.z * ${f(1.2 * CASE)} ) / ${f(LARGE * CASE)}, ( clamp( ( position.y + normal.y * ${f(1.2 * CASE)} ) / ${f(HAUTE * CASE)}, 0.002, 0.998 ) + ( position.x > 0.0 ? 1.0 : 0.0 ) ) * 0.5, rlf );`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${mur ? '\n\tobjectNormal = normalize( mix( vec3( position.x > 0.0 ? - 1.0 : 1.0, 0.0, 0.0 ), objectNormal, rlf ) );' : ''}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed += aDepart.xyz * ( 2.0 * ( 1.0 - rlf ) );');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D reliefOmbre;\nvarying vec3 vRelief;')
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
	{ vec2 rlo = mix( vec2( 1.0 ), texture2D( reliefOmbre, vRelief.xy ).rg, vRelief.z );
	  reflectedLight.directDiffuse *= rlo.g; reflectedLight.directSpecular *= rlo.g; reflectedLight.indirectDiffuse *= rlo.r; reflectedLight.indirectSpecular *= rlo.r; }`);
}
function deriver(source: THREE.Material, nom: string, ombre: { value: THREE.Texture | null }, mur: boolean): THREE.Material {
  const ud = source.userData; source.userData = {}; const m = source.clone(); source.userData = ud; m.userData = { ...ud }; m.name = nom;
  m.onBeforeCompile = (sh, r) => { source.onBeforeCompile(sh, r); crochetRelief(sh, ombre, mur); };
  m.customProgramCacheKey = () => source.customProgramCacheKey() + (mur ? '-relief' : '-relief-taille');
  return m;
}

/** Un tas en tampons serrés : places en mètres, départs en 1/16384 de mètre, normales en octets. */
export function geometrie(l: Lot, c: Cote, ancien: Ancien | null): THREE.BufferGeometry {
  const n = l.pos.length / 3, g = new THREE.BufferGeometry(), P = new Float32Array(3 * n), D = new Int16Array(4 * n), N = new Int8Array(4 * n), s16 = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < n; i++) {
    P[3 * i] = c.x + l.pos[3 * i + 2] * c.sens; P[3 * i + 1] = l.pos[3 * i + 1]; P[3 * i + 2] = -l.pos[3 * i];
    D[4 * i] = s16(l.dep[3 * i + 2] * c.sens / 2); D[4 * i + 1] = s16(l.dep[3 * i + 1] / 2); D[4 * i + 2] = s16(-l.dep[3 * i] / 2);
    N[4 * i] = Math.round(l.nor[3 * i + 2] * c.sens * 127); N[4 * i + 1] = Math.round(l.nor[3 * i + 1] * 127); N[4 * i + 2] = Math.round(-l.nor[3 * i] * 127);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aDepart', new THREE.BufferAttribute(D, 4, true));
  if (ancien) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(l.tex), 2)); g.setAttribute('aImage', new THREE.BufferAttribute(new Int16Array(l.dtex.map(s16)), 2, true));
    // la lumière cuite du mur d'aujourd'hui, au même endroit ; sans elle, quatre zéros
    const F = ancien.cuit ? new Float32Array(4 * n) : new Int8Array(4 * n); if (ancien.cuit) for (let i = 0; i < n; i++) F.set(fenDe(ancien.plan[Math.min(TRAVEES - 1, Math.max(0, Math.floor((l.pos[3 * i] - S0) / PAS)))], l.pos[3 * i], l.pos[3 * i + 1]), 4 * i);
    g.setAttribute('aFen', new THREE.BufferAttribute(F, 4));
  } else g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(l.coul), 3));
  // en face, le repère est un miroir : on retourne les faces
  const I = new Uint32Array(l.idx); if (c.sens < 0) for (let t = 0; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(c.x - 0.8, 0, -S1), new THREE.Vector3(c.x + 0.8, HAUT + 0.1, -S0)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}

export interface Relief {
  mailles: THREE.Mesh[]; materiaux: THREE.Material[];
  /** Les bouts de mur plat à ne plus dessiner. */ caches: Set<string>;
  /** Pose les matériaux, dérivés de ceux du lieu une fois leurs crochets posés. */ vetir: (mats: Map<string, THREE.Material | null>, pierre: THREE.Material, textures: THREE.Texture[], r: THREE.WebGLRenderer) => void;
  /** À chaque image : les travées à portée et dans le champ. Rend une clé par mur à redécouper. */ suivre: (cam: THREE.PerspectiveCamera) => string[];
}
const ECRAN = new THREE.Frustum(), M = new THREE.Matrix4();

/** Pendant le chantier d'un lieu, après la lumière cuite et avant ses maillages. Nul drapeau éteint ou hors de la rue Royale : rien n'est touché. */
export function* enRelief(nom: string, p: PaquetZone): Generator<void, Relief | null, void> {
  const q = voulu(); if (!q || nom !== 'royale') return null;
  const murs = COTES.map(c => p.mailles.find(m => m.nom === c.maille)); if (murs.some(m => !m)) return null;
  const px = new Uint8Array(2 * LARGE * HAUTE * 2), faces: { c: Cote; etat: boolean[]; cles: string[]; boites: THREE.Box3[]; mailles: [THREE.Mesh, Lot['bornes']][] }[] = [];
  for (const [k, c] of COTES.entries()) {
    const ancien = detacher(murs[k]!, c); yield;
    const f = yield* batir(c, ancien, { leger: q[1] === 'leger' });
    // vers le soleil, par mètre de haut : la façade de l’est lui fait face
    yield* ombrer(yield* relever([f.mur, f.taille]), c.sens < 0 ? [-SH.dy * SH.k, SH.dx * SH.k] : null, px, 2 * LARGE * HAUTE * k);
    const mailles = ([['mur', f.mur, ancien], ['taille', f.taille, null]] as const).map(([n, l, a]): [THREE.Mesh, number[]] => {
      const o = new THREE.Mesh(geometrie(l, c, a)); o.name = `zone-royale-relief-${n}-${c.nom}`; o.matrixAutoUpdate = false; o.visible = false; o.userData.loin = true; o.geometry.setDrawRange(0, 3); return [o, l.bornes]; });
    faces.push({ c, etat: new Array<boolean>(TRAVEES).fill(false), cles: clesDe(c), mailles, boites: clesDe(c).map((_, i) => new THREE.Box3(new THREE.Vector3(c.x - 0.8, 0, -debut(PREMIERE + i + 1)), new THREE.Vector3(c.x + 0.8, HAUT + 0.1, -debut(PREMIERE + i)))) }); yield;
  }
  const ombre: { value: THREE.Texture | null } = { value: null }, caches = new Set<string>(), materiaux: THREE.Material[] = [];
  return {
    mailles: faces.flatMap(f => f.mailles.map(m => m[0])), materiaux, caches,
    vetir(mats, pierre, textures, r) {
      const t = ombre.value = new THREE.DataTexture(px, LARGE, 2 * HAUTE, THREE.RGFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; textures.push(t); r.initTexture(t);
      const taille = deriver(pierre, 'z-relief-taille', ombre, false); materiaux.push(taille);
      for (const f of faces) { const mur = deriver(mats.get(f.c.mat)!, `${f.c.mat}-relief`, ombre, true); materiaux.push(mur); f.mailles[0][0].material = mur; f.mailles[1][0].material = taille; }
    },
    suivre(cam) {
      const refaits: string[] = []; ECRAN.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const f of faces) {
        if (choisir(f.etat, cam.position.x, -cam.position.z, f.c.x)) { refaits.push(f.cles[0]); f.cles.forEach((k, i) => { if (f.etat[i]) caches.add(k); else caches.delete(k); }); }
        let a = -1, b = -1; for (let i = 0; i < TRAVEES; i++) if (f.etat[i] && ECRAN.intersectsBox(f.boites[i])) { if (a < 0) a = i; b = i + 1; }
        for (const [o, B] of f.mailles) { o.userData.loin = a < 0; if (a >= 0) o.geometry.setDrawRange(B[a], B[b] - B[a]); }
      }
      return refaits;
    },
  };
}
