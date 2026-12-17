// Personnages : dix profils fabriqués hors ligne (tools/humans) à partir du maillage humain MakeHuman (CC0) :
// morphologie, visage, mains, vêtements et coiffure propres à chacun, textures peintes par code.
// Rendu : un maillage instancié par profil et par niveau de détail, déformé par un squelette de 22 os
// dont les matrices sont rangées dans une petite texture (une ligne par personne).
// Animation : clips CC0 de Quaternius recalés hors ligne sur ce squelette (tools/anim), mélangés ici selon la vitesse ; seuls les bras du câlin sont calculés.
// Par-dessus les clips : inclinaison du buste dans les virages (hanches en retard sur le cap, buste en avance), posture de départ et d'arrêt, dernier pas à l'arrêt.
// Visages (T4) : quatre déformations du visage (paupières fermées, sourire, bouche ouverte, sourcils et yeux levés) cuites hors ligne
// à partir des cibles d'expression MakeHuman, appliquées dans le nuanceur de peau avant le skinning avec un poids par personne
// (clignement toutes les 2 à 6 s, sourire pendant le câlin, « oh » de surprise au choc et au coup de poing). Le niveau lointain les ignore.
import * as THREE from 'three';
import { META, BIN, BODY, FACE, MASK } from './humans-data';
import { ANIM, ANIM_BIN } from './anim-data';
import { TAKEDOWN_SELF_S } from '@shared/proto';
import { sitMix } from './people-behaviours';

// sit, talk, idle (T21, voir people-behaviours.ts) : position assise (secondes depuis le début du geste, négatif pour le relevé), variante assise qui discute, variante d'attente imposée
export interface Pose { x: number; y: number; h: number; phase: number; speed: number; lift?: number; tilt?: number; hug?: boolean; lull?: boolean; punch?: boolean; hit?: boolean; take?: boolean; sit?: number; talk?: boolean; idle?: number }
export interface People {
  ready: Promise<void>; limit(count: number): void; look(i: number, profile: number, shirt: number): void; pose(i: number, p: Pose, t: number): void;
  hide(i: number): void;
  /** Envoie les poses au GPU. Avec la caméra : cadrage (personnes hors champ non dessinées) et niveau de détail ; avec (x, z) seuls (tests) : niveau de détail seulement. */
  commit(cam?: THREE.Camera | number, cz?: number): void; profileOf(i: number): number;
  /** Tests : fixe le cycle de pas (0..1) et, si donné, l'avancement du relevé (0..1), le temps de chute (s), le temps depuis le coup de poing donné ou reçu (s),
   *  les poids d'expression imposés [clin, sourire, bouche, surprise] et le temps depuis le début d'une prise donnée (s) ; la vitesse suivante est prise sans lissage. */
  debug(i: number, cycle: number, up?: number, fall?: number, punch?: number, hit?: number, face?: number[], take?: number): void;
  /** Tests : poids d'expression courants de la personne i [clin, sourire, bouche, surprise] (vue vivante). */
  face(i: number): Float32Array;
  /** Tests : articulations de la personne i à sa prochaine pose, dans son repère (avant +x, haut +y), trois nombres par os dans l'ordre de META.bones. */
  probe(i: number): Float32Array;
  /** Matrices d'os de toutes les personnes (3 × 4 par os, lignes, repère de repos → monde), pour attacher un objet à une main (people-behaviours.ts). */
  bones(): Float32Array;
}
export const PROFILE_COUNT = META.profiles.length;

const NB = META.bones.length, B = Object.fromEntries(META.bones.map((n, i) => [n, i])) as Record<string, number>;
const LOD_DIST = 13;
const FAR_DIST = 30;   // m : au-delà, troisième niveau de détail (~1 200 triangles)
// Au plus NEAR_MAX personnes au niveau de détail proche (les plus près de la caméra), les autres au niveau lointain : borne le
// pire cas en triangles quand la foule se masse autour du joueur (fluidité iPhone).
const NEAR_MAX = 10;
// Hors du champ de la caméra (marge d'une sphère de 1,3 m) et à plus de CULL_DIST, une personne n'est pas dessinée : elle
// n'apparaît ni à l'image ni dans l'ombre dynamique qui suit le joueur.
const CULL_DIST = 14;
const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere(new THREE.Vector3(), 1.3);

// Clips : par image, 22 quaternions puis bassin (x, y, z, en hauteurs de hanche) et garde au sol du pied le plus bas
interface Clip { n: number; dur: number; loop: boolean; speed: number; data: Float32Array }
const FS = NB * 4 + 4;
const CLIPS: Record<string, Clip> = (() => {
  const s = atob(ANIM_BIN), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
  const i16 = new Int16Array(raw.buffer), out: Record<string, Clip> = {};
  for (const m of ANIM.clips) {
    const data = new Float32Array(m.n * FS);
    for (let f = 0; f < m.n; f++) {
      const a = m.off + f * ANIM.stride, o = f * FS;
      for (let b = 0; b < NB; b++) { const x = i16[a + b * 3] / 32767, y = i16[a + b * 3 + 1] / 32767, z = i16[a + b * 3 + 2] / 32767; data[o + b * 4] = x; data[o + b * 4 + 1] = y; data[o + b * 4 + 2] = z; data[o + b * 4 + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); }
      for (let k = 0; k < 4; k++) data[o + NB * 4 + k] = i16[a + NB * 3 + k] / 20000;
    }
    out[m.name] = { n: m.n, dur: m.dur, loop: m.loop, speed: m.speed, data };
  }
  return out;
})();
const WALK = CLIPS.marche, JOG = CLIPS.trot, RUN = CLIPS.course, UP = CLIPS.releve, FALL = CLIPS.chute, LULL = CLIPS.torpeur, PUNCH = CLIPS.coup, HIT = CLIPS.recul, TAKE = CLIPS.prise, TAKE_FIN = CLIPS.prise_fin, IDLES = [CLIPS.idle, CLIPS.idle_bras, CLIPS.idle_parle, CLIPS.idle_tel];
const SITN = { assis: CLIPS.assis.n, assis_parle: CLIPS.assis_parle.n, assis_entree: CLIPS.assis_entree.n, assis_sortie: CLIPS.assis_sortie.n };   // T21 : images des clips assis
const IDLE_OF = [0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0];   // variété d'attente selon le rang de la personne (surtout l'attente simple)
// Chute (clip « encaisse un coup et part en arrière ») : la personne touche le sol à FALL_LAND s ; tant que la simulation couche le corps (tilt),
// le clip avance au moins au rythme de tilt, puis sur sa propre horloge. Il finit dans la pose d'où part le relevé.
const FALL_LAND = 0.22;
// Coup de poing (T13) : clips joués une fois, déclenchés sur le front montant du drapeau (punch : celui qui frappe ; hit : celui qui encaisse),
// fondu d'entrée court, dernière image tenue puis effacée. Le clip « recul » part déjà plié (le coup est à son image 0) : cette image
// est tenue HIT_HOLD s avant que la personne ne se redresse. Le pas en arrière vient de la simulation (stagger) : le corps recule,
// et le cycle de marche tourne à l'envers avec la distance (voir `dist` signée), donc les pieds suivent au lieu de glisser.
const HIT_HOLD = 0.3;
// Prise (T14), celui qui balaie : glissade assise (clip « prise »), dernière image tenue jusqu'à TAKE_UP s, puis sortie de glissade (« prise_fin »)
// qui le remet debout ; fondu de sortie court. Le demi-mètre de glissade vient de la simulation (lunge). La cible, elle, tombe (tilt) comme après une voiture.
const TAKE_UP = TAKEDOWN_SELF_S, TAKE_END = TAKE_UP + TAKE_FIN.dur;
// Clignement : fermeture en BLINK_DOWN s, réouverture en BLINK_UP s, puis prochain clignement dans 2 à 6 s
const BLINK_DOWN = 0.06, BLINK_UP = 0.1;
const sstep0 = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const ONE_SHOT = (cl: Clip, t: number, tail: number) => (t < 0 ? 0 : sstep0(0, 0.07, t) * (1 - sstep0(cl.dur, cl.dur + tail, t)));
// Os du haut du corps (spine_02 et descendants) : tournés d'un bloc dans les virages et les départs
const UPPER = META.bones.map((_, b) => { let a = b; while (a >= 0 && a !== B.spine_02) a = META.parent[a]; return a === B.spine_02; });

function bytes(): ArrayBuffer { const s = atob(BIN), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

// aUv2 : (u, v) du visage et poids du visage ; aExpr : poids des quatre expressions par personne. Les déplacements d'expression sont lus
// dans une petite texture (une colonne par sommet du visage, une ligne par expression) : pack.py range ces sommets en tête (0..nX-1),
// ce qui évite un tampon dense par sommet et trois attributs (le nuanceur en utilise 12 sur 16).
const SKIN_VERT = `
attribute vec4 aBi; attribute vec4 aBw; attribute vec3 aUv2; attribute vec3 aShirt;
#ifdef EXPR
attribute vec4 aExpr; uniform highp sampler2D uExpr;
#endif
uniform highp sampler2D uBones; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; mat4 skM;
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3;
	vec4 a = texelFetch( uBones, ivec2( x, gl_InstanceID ), 0 ), b = texelFetch( uBones, ivec2( x + 1, gl_InstanceID ), 0 ), c = texelFetch( uBones, ivec2( x + 2, gl_InstanceID ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	skM = aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) + aBw.z * pBone( aBi.z ) + aBw.w * pBone( aBi.w );
	vUv2 = aUv2.xy; vFw = aUv2.z; vShirt = aShirt;`;
const EXPR_VERT = `
	if ( gl_VertexID < EXPR_N ) { ivec2 ev = ivec2( gl_VertexID, 0 );
		transformed += texelFetch( uExpr, ev, 0 ).xyz * aExpr.x + texelFetch( uExpr, ev + ivec2( 0, 1 ), 0 ).xyz * aExpr.y + texelFetch( uExpr, ev + ivec2( 0, 2 ), 0 ).xyz * aExpr.z + texelFetch( uExpr, ev + ivec2( 0, 3 ), 0 ).xyz * aExpr.w; }`;
function patch(m: THREE.Material, bones: THREE.DataTexture, expr: THREE.DataTexture | undefined, extra?: (sh: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) => void): void {
  m.onBeforeCompile = sh => {
    sh.uniforms.uBones = { value: bones }; if (expr) sh.uniforms.uExpr = { value: expr };
    sh.vertexShader = (expr ? `#define EXPR\n#define EXPR_N ${META.expr.n}\n` : '') + sh.vertexShader.replace('void main() {', SKIN_VERT)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = mat3( skM ) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (expr ? EXPR_VERT : '') + '\n\ttransformed = ( skM * vec4( transformed, 1.0 ) ).xyz;');
    extra?.(sh);
  };
  m.customProgramCacheKey = () => 'people' + (extra ? 'c' : 'd') + (expr ? 'e' : '');
}

// Normales pondérées par l'aire, calculées au chargement (les normales ne sont plus embarquées dans la page). Les listes de
// triangles sont parcourues dans l'ordre ; un sommet prend sa normale dans la première liste qui le touche.
function normals(pos: Float32Array, nV: number, lists: ArrayLike<number>[]): Float32Array {
  const out = new Float32Array(nV * 3), acc = new Float32Array(nV * 3), done = new Uint8Array(nV);
  for (const ix of lists) {
    acc.fill(0);
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const o of [a, b, c]) { acc[o] += nx; acc[o + 1] += ny; acc[o + 2] += nz; }
    }
    for (let i = 0; i < nV; i++) {
      if (done[i]) continue;
      const l = Math.hypot(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]); if (l === 0) continue;
      out[i * 3] = acc[i * 3] / l; out[i * 3 + 1] = acc[i * 3 + 1] / l; out[i * 3 + 2] = acc[i * 3 + 2] / l; done[i] = 1;
    }
  }
  return out;
}

// `first` : profil à décoder tout de suite (celui du joueur) ; les neuf autres sont décodés ensuite pendant les temps morts, pour que
// l'écran d'accueil réponde plus tôt. Sans `first` (tests), tout est décodé immédiatement. Une personne dont le profil n'est pas
// encore décodé n'est pas dessinée.
export function buildPeople(scene: THREE.Scene, n: number, blob: THREE.Texture, first?: number): People {
  const buf = bytes(), nC = META.nC;
  const view = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, r: number[]) => new C(buf, r[0], r[1]);
  const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), fw = view(Uint8Array, META.fw), bi = view(Uint8Array, META.bi), bw = view(Uint8Array, META.bw);
  const idx = [view(Uint16Array, META.hi), view(Uint16Array, META.lo), view(Uint16Array, META.xlo)];
  const loader = new THREE.TextureLoader(), pending: Promise<unknown>[] = [];
  const load = (url: string, srgb = true) => { const t = loader.load(url); pending.push(new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = url; })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mask = load(MASK, false);
  // Expressions : les nX premiers sommets, quatre déplacements chacun (int8 × échelle), en unités du maillage de base
  const exD = view(Int8Array, META.expr.d), nX = META.expr.n;

  interface Mesh { im: THREE.InstancedMesh; bones: THREE.DataTexture; data: Float32Array; shirt: THREE.InstancedBufferAttribute; expr?: THREE.InstancedBufferAttribute }
  const meshes: (Mesh[] | undefined)[] = META.profiles.map(() => undefined), rest = META.profiles.map(pm => pm.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])));
  let resolveReady: () => void = () => undefined; const ready = new Promise<void>(r => { resolveReady = r; }); let decoded = 0;
  const decode = (pi: number): void => {
    const pm = META.profiles[pi], nV = nC + pm.nE, pq = view(Int16Array, pm.pos), euv = view(Uint16Array, pm.euv), eidx = view(Uint16Array, pm.eidx);
    const pos = new Float32Array(nV * 3), U = new Float32Array(nV * 2), U2 = new Float32Array(nV * 3), BI = new Float32Array(nV * 4), BW = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = pq[i * 3 + k] / 32767 * 1.25 + (k === 1 ? 1 : 0);
      if (i < nC) { U[i * 2] = uv[i * 2] / 65535; U[i * 2 + 1] = uv[i * 2 + 1] / 65535; U2[i * 3] = uv2[i * 2] / 65535; U2[i * 3 + 1] = uv2[i * 2 + 1] / 65535; U2[i * 3 + 2] = fw[i] / 255; for (let k = 0; k < 4; k++) { BI[i * 4 + k] = bi[i * 4 + k]; BW[i * 4 + k] = bw[i * 4 + k] / 255; } }
      else { const e = i - nC; U[i * 2] = euv[e * 2] / 65535; U[i * 2 + 1] = euv[e * 2 + 1] / 65535; BI[i * 4] = B.head; BW[i * 4] = 1; }
    }
    const nrm = normals(pos, nV, [idx[0], eidx, idx[1], idx[2]]);
    // Déplacements d'expression de ce profil (mis à son échelle) : texture nX × 4 (une ligne par expression)
    const EX = new Float32Array(nX * 4 * 4);
    for (let m = 0; m < 4; m++) { const sc = META.expr.scale[m] * pm.scale; for (let j = 0; j < nX; j++) for (let k = 0; k < 3; k++) EX[(m * nX + j) * 4 + k] = exD[(m * nX + j) * 3 + k] * sc; }
    const exTex = new THREE.DataTexture(EX, nX, 4, THREE.RGBAFormat, THREE.FloatType); exTex.needsUpdate = true;
    const body = load(BODY[pi]), face = load(FACE[pi]);
    meshes[pi] = [0, 1, 2].map(lod => {
      const g = new THREE.BufferGeometry(), a = (arr: Float32Array, s: number) => new THREE.BufferAttribute(arr, s);
      g.setAttribute('position', a(pos, 3)); g.setAttribute('normal', a(nrm, 3)); g.setAttribute('uv', a(U, 2)); g.setAttribute('aUv2', a(U2, 3)); g.setAttribute('aBi', a(BI, 4)); g.setAttribute('aBw', a(BW, 4));
      let expr: THREE.InstancedBufferAttribute | undefined;
      if (lod === 0) { expr = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aExpr', expr); }   // expressions au niveau proche seulement
      const ix = new Uint16Array(idx[lod].length + eidx.length); ix.set(idx[lod]); ix.set(eidx, idx[lod].length); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const shirt = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('aShirt', shirt);
      const data = new Float32Array(NB * 3 * n * 4), bones = new THREE.DataTexture(data, NB * 3, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({ map: body, roughness: 0.74, metalness: 0, envMapIntensity: 0.55 });
      patch(mat, bones, lod === 0 ? exTex : undefined, sh => {
        sh.uniforms.uFace = { value: face }; sh.uniforms.uMask = { value: mask }; sh.uniforms.uSel = { value: new THREE.Vector2(pm.long ? 0 : 1, pm.long ? 1 : 0) };
        sh.fragmentShader = 'uniform sampler2D uFace; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
	vec3 pc = mix( texture2D( map, vMapUv ).rgb, texture2D( uFace, vUv2 ).rgb, vFw );
	float sm = dot( texture2D( uMask, vMapUv ).rg, uSel ) * ( 1.0 - vFw );
	diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm );`);
      });
      const im = new THREE.InstancedMesh(g, mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = lod === 0; im.receiveShadow = false;
      if (lod === 0) { const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm, bones, exTex); im.customDepthMaterial = dm; }
      scene.add(im); return { im, bones, data, shirt, expr };
    });
    if (++decoded === PROFILE_COUNT) Promise.all(pending).then(resolveReady);
  };
  if (first === undefined) for (let pi = 0; pi < PROFILE_COUNT; pi++) decode(pi);
  else {
    decode(first); const queue = META.profiles.map((_, pi) => pi).filter(pi => pi !== first);
    const idle = (f: () => void) => { const w = window as unknown as { requestIdleCallback?: (cb: () => void, o: { timeout: number }) => void }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 200 }); else setTimeout(f, 16); };
    const next = (): void => { const pi = queue.shift(); if (pi === undefined) return; decode(pi); idle(next); };
    idle(next);
  }
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.0).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.45 }), n);
  shadow.frustumCulled = false; shadow.count = 0; scene.add(shadow);

  // État par personne
  const prof = new Int8Array(n), vis = new Uint8Array(n), px = new Float32Array(n), pz = new Float32Array(n), ph_ = new Float32Array(n), col = new Float32Array(n * 3), mats = new Float32Array(n * NB * 12);
  const cyc = new Float32Array(n), spd = new Float32Array(n), lastT = new Float64Array(n).fill(-1e9), lx = new Float32Array(n), ly = new Float32Array(n), prevTilt = new Float32Array(n), fallen = new Uint8Array(n), d2s = new Float32Array(n), culled = new Uint8Array(n), rise = new Float32Array(n), hugA = new Float32Array(n), lullA = new Float32Array(n), snap = new Uint8Array(n);
  const hd = new Float32Array(n), yaw = new Float32Array(n), lean = new Float32Array(n), fallT = new Float32Array(n), mv = new Float32Array(n);
  const punchT = new Float32Array(n).fill(-1), hitT = new Float32Array(n).fill(-1), takeT = new Float32Array(n).fill(-1), flags = new Uint8Array(n);   // temps depuis le coup / la prise (−1 : aucun) ; drapeaux précédents (bit 0 punch, bit 1 hit, bit 2 take)
  // Visage : poids courants [clin, sourire, bouche, surprise], instant du prochain clignement, poids imposés (tests, NaN = libre)
  const ex = new Float32Array(n * 4), blinkAt = new Float64Array(n), forced = new Float32Array(n * 4).fill(NaN);
  let probed = -1; const probeOut = new Float32Array(NB * 3);
  // Correction de pose de repos, par profil : amène chaque os de notre pose en A sur la pose en T des clips (les rotations des clips sont relatives à celle-ci)
  const corr = rest.map(R => META.bones.map((_, b) => { const d = ANIM.dirs[b], kid = META.parent.indexOf(b); return d ? new THREE.Quaternion().setFromUnitVectors(R[kid].clone().sub(R[b]).normalize(), new THREE.Vector3(d[0], d[1], d[2])) : new THREE.Quaternion(); }));
  for (const C of corr) { C[B.hand_l].copy(C[B.lowerarm_l]); C[B.hand_r].copy(C[B.lowerarm_r]); C[B.ball_l].copy(C[B.foot_l]); C[B.ball_r].copy(C[B.foot_r]); }
  // Bras du câlin (calculés, le pack n'a pas de clip) : une étreinte résolue contre le corps réel du partenaire (T19). Le bras droit passe
  // par-dessus son épaule gauche, main sur le haut du dos ; le bras gauche passe sous son bras droit, main au milieu du dos. Les deux font de
  // même, donc sur chaque côté du couple un bras passe dessus et l'autre dessous. Coudes tenus hors du tronc (cylindre) et de la tête (sphère)
  // du partenaire, et sous son menton. Chaque bras : cible de la main, coude par la loi des cosinus dans le plan du pôle, puis rotations absolues
  // (repère du corps : x devant, y haut, z droite) qui amènent l'os de repos sur sa direction, le coude plié dans son plan de flexion de repos.
  const HUG_TORSO = 0.13, HUG_HEAD = 0.13, HUG_DIST0 = 0.45, HUG_PALM = 0;   // m : rayon du tronc, rayon de la tête (cheveux compris), distance par défaut sans partenaire
  const hv = Array.from({ length: 10 }, () => new THREE.Vector3()), hq = new THREE.Quaternion();
  // Positions de repos des membres supérieurs et leur plan de flexion (u0 = bras, f0 = avant-bras, n0 = normale de flexion)
  const arm0 = rest.map(R => [false, true].map(L => { const up = L ? B.upperarm_l : B.upperarm_r, lo = L ? B.lowerarm_l : B.lowerarm_r, ha = L ? B.hand_l : B.hand_r;
    const u0 = R[lo].clone().sub(R[up]), f0 = R[ha].clone().sub(R[lo]), L1 = u0.length(), L2 = f0.length(); u0.normalize(); f0.normalize();
    return { up, lo, ha, L1, L2, u0, f0, n0: u0.clone().cross(f0).normalize() }; }));
  // Rayon approximatif du corps autour de chaque os, pour poser au sol une personne allongée
  const RAD = META.bones.map(nm => /pelvis|spine/.test(nm) ? 0.09 : /head/.test(nm) ? 0.1 : /neck|clav|thigh/.test(nm) ? 0.07 : 0.045);
  const Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new THREE.Vector3());
  const e = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), v = new THREE.Vector3(), M = new THREE.Matrix4(), Rm = new THREE.Matrix4(), T = new THREE.Matrix4(), c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
  const eul = (out: THREE.Quaternion, rx: number, ry: number, rz: number) => out.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
  const clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x));
  const sstep = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // Mélange de clips : somme pondérée des rotations (même hémisphère), du bassin et de la garde au sol
  const acc = new Float32Array(FS); let wsum = 0;
  const add = (cl: Clip, f: number, w: number) => {
    if (w < 0.002) return;
    let i0 = Math.floor(f), fr = f - i0, i1 = i0 + 1;
    if (cl.loop) { i0 = ((i0 % cl.n) + cl.n) % cl.n; i1 = (i0 + 1) % cl.n; } else if (i0 >= cl.n - 1) { i0 = i1 = cl.n - 1; fr = 0; } else if (i0 < 0) { i0 = i1 = 0; fr = 0; }
    const d = cl.data, o0 = i0 * FS, o1 = i1 * FS;
    for (let k = 0; k < NB * 4; k += 4) {
      const x0 = d[o0 + k], y0 = d[o0 + k + 1], z0 = d[o0 + k + 2], w0 = d[o0 + k + 3]; let x1 = d[o1 + k], y1 = d[o1 + k + 1], z1 = d[o1 + k + 2], w1 = d[o1 + k + 3];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      const x = x0 + (x1 - x0) * fr, y = y0 + (y1 - y0) * fr, z = z0 + (z1 - z0) * fr, ww = w0 + (w1 - w0) * fr;
      const s = wsum > 0 && x * acc[k] + y * acc[k + 1] + z * acc[k + 2] + ww * acc[k + 3] < 0 ? -w : w;
      acc[k] += x * s; acc[k + 1] += y * s; acc[k + 2] += z * s; acc[k + 3] += ww * s;
    }
    for (let k = NB * 4; k < FS; k++) acc[k] += (d[o0 + k] + (d[o1 + k] - d[o0 + k]) * fr) * w;
    wsum += w;
  };

  return {
    ready,
    profileOf: i => prof[i],
    limit() { /* le nombre d'instances est recalculé à chaque image */ },
    look(i, profile, shirt) { prof[i] = ((profile % PROFILE_COUNT) + PROFILE_COUNT) % PROFILE_COUNT; c.setHex(shirt); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; },
    hide(i) { vis[i] = 0; },
    probe(i) { probed = i; return probeOut; },
    bones: () => mats,
    debug(i, cycle, up, fall, punch, hit, face, take) { cyc[i] = cycle; snap[i] = 1; fallen[i] = 0; rise[i] = 0; fallT[i] = 0; prevTilt[i] = 0; mv[i] = 0; spd[i] = 0; lean[i] = 0; yaw[i] = 0;   // état propre : rien ne reste de la séquence précédente (chute, relevé, allure)
      if (up !== undefined) { fallen[i] = 2; rise[i] = up; } if (fall !== undefined) { fallen[i] = 1; fallT[i] = fall; } punchT[i] = punch ?? -1; hitT[i] = hit ?? -1; takeT[i] = take ?? -1; flags[i] = 0;
      for (let k = 0; k < 4; k++) forced[i * 4 + k] = face ? face[k] : NaN; },
    face: i => ex.subarray(i * 4, i * 4 + 4),
    pose(i, q, t) {
      const pf = prof[i], R = rest[pf], C = corr[pf], hipH = R[B.pelvis].y, tilt = q.tilt ?? 0;
      // Temps écoulé et distance parcourue depuis la dernière image de cette personne
      let dt = t - lastT[i]; const fresh = !(dt >= 0 && dt < 0.5) || snap[i] === 1;
      // Reprise après une longue absence (personne sortie du champ, remise en place, nouveau joueur) : aucun coup ni prise à mi-course, et debout, rien ne reste d'une chute ou d'un relevé
      if (fresh && snap[i] !== 1) { punchT[i] = hitT[i] = takeT[i] = -1; flags[i] = 0; if (tilt < 0.05) { fallen[i] = 0; rise[i] = 0; fallT[i] = 0; prevTilt[i] = 0; } }
      lastT[i] = t; snap[i] = 0; dt = fresh ? 0 : Math.min(dt, 0.1);
      // (distance signée : négative quand la personne recule par rapport à son cap, le cycle de pas tourne alors à l'envers)
      const ddx = q.x - lx[i], ddy = q.y - ly[i]; let dist = Math.hypot(ddx, ddy); if (fresh || dist > 1.5) dist = 0; lx[i] = q.x; ly[i] = q.y;
      if (ddx * Math.cos(q.h) + ddy * Math.sin(q.h) < 0) dist = -dist;
      const ease = (k: number) => fresh ? 1 : 1 - Math.exp(-dt * k);
      // Cap et vitesse : vitesse de lacet lissée (virages) et accélération lissée (départs, arrêts) ; nulles après un saut ou une remise à zéro
      let dh = q.h - hd[i]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); hd[i] = q.h;
      yaw[i] += ((fresh || dt <= 0 || Math.abs(dh) > 1 ? 0 : dh / dt) - yaw[i]) * ease(12);
      lean[i] += ((fresh ? 0 : (q.speed - spd[i]) * 9) - lean[i]) * ease(5);
      spd[i] += (q.speed - spd[i]) * ease(9); hugA[i] += ((q.hug ? 1 : 0) - hugA[i]) * ease(9); lullA[i] += ((q.lull ? 1 : 0) - lullA[i]) * ease(4);
      const sp = spd[i];
      // Marche et course : le cycle avance avec la distance parcourue (une foulée du clip = sa longueur réelle à l'échelle du profil), les pieds ne glissent donc pas
      // Trois allures : marche, petite foulée, sprint (gardé pour la vitesse de pointe), fondues deux à deux sur des plages de vitesse étroites
      const vW = WALK.speed * hipH, vJ = JOG.speed * hipH, vR = RUN.speed * hipH, u1 = sstep(1.55 * vW, 0.74 * vJ, sp), u2 = sstep(1.3 * vJ, 0.86 * vR, sp);
      const wW = 1 - u1, wJ = u1 * (1 - u2), wR = u1 * u2, stride = vW * WALK.dur * wW + vJ * JOG.dur * wJ + vR * RUN.dur * wR;
      cyc[i] = (cyc[i] + dist / stride + 1) % 1;
      // Arrêt : la marche s'efface en ~0,45 s, pendant que le dernier pas se termine (le cycle continue à la cadence de la marche
      // jusqu'au prochain croisement des pieds, puis s'y arrête : les pieds se rejoignent avant que l'attente ne prenne le dessus)
      const moveNow = sstep(0.08, 0.5 * vW, sp);
      if (moveNow < mv[i] && moveNow < 0.6) { const goal = cyc[i] < 0.3 ? 0.3 : cyc[i] < 0.8 ? 0.8 : 1.3; cyc[i] = Math.min(goal, cyc[i] + dt / WALK.dur) % 1; }
      mv[i] += (moveNow - mv[i]) * ease(moveNow < mv[i] ? 4.5 : 12); if (fresh) mv[i] = moveNow;
      const move = mv[i];
      // Renversé : fondu vers la pose allongée pendant la chute, puis clip « se relever » joué sur sa propre horloge
      if (tilt > 0.05 && tilt >= prevTilt[i] - 1e-4) { if (fallen[i] !== 1) fallT[i] = 0; else fallT[i] += dt; fallen[i] = 1; }
      else if (fallen[i] === 1) { if (tilt > 0.05 && prevTilt[i] - tilt < 0.5) { fallen[i] = 2; rise[i] = 0; } else fallen[i] = 0; }
      if (fallen[i] === 2) { rise[i] += dt * 1.5 / UP.dur; if (rise[i] >= 1) fallen[i] = 0; }
      prevTilt[i] = tilt;
      // Coup de poing : départ sur le front montant du drapeau, puis horloge propre jusqu'à la fin du clip
      const fl = (q.punch ? 1 : 0) | (q.hit ? 2 : 0) | (q.take ? 4 : 0);
      if (!fresh) { if (q.punch && !(flags[i] & 1)) punchT[i] = 0; else if (punchT[i] >= 0) punchT[i] = punchT[i] + dt > PUNCH.dur + 0.3 ? -1 : punchT[i] + dt;
        if (q.hit && !(flags[i] & 2)) hitT[i] = 0; else if (hitT[i] >= 0) hitT[i] = hitT[i] + dt > HIT_HOLD + HIT.dur + 0.5 ? -1 : hitT[i] + dt;
        if (q.take && !(flags[i] & 4)) takeT[i] = 0; else if (takeT[i] >= 0) takeT[i] = takeT[i] + dt > TAKE_END + 0.35 ? -1 : takeT[i] + dt; }
      flags[i] = fl;
      const hitS = hitT[i] < 0 ? -1 : Math.max(0, hitT[i] - HIT_HOLD), wPunch = ONE_SHOT(PUNCH, punchT[i], 0.25), wHit = hitT[i] < 0 ? 0 : sstep0(0, 0.07, hitT[i]) * (1 - sstep0(HIT.dur, HIT.dur + 0.45, hitS));
      // Prise : fondu de debout à assis en 0,12 s (le clip part déjà au sol), glissade, pose assise tenue, puis relevé ; la part « sortie » passe du clip assis au clip de relevé en 0,1 s, et de l'accroupi final à l'attente en 0,3 s
      const tk = takeT[i], wTake = tk < 0 ? 0 : sstep0(0, 0.12, tk) * (1 - sstep0(TAKE_END, TAKE_END + 0.3, tk)), kFin = tk < 0 ? 0 : sstep0(TAKE_UP - 0.1, TAKE_UP, tk);
      const act = Math.min(1, wPunch + wHit + wTake), wAct = Math.max(1, wPunch + wHit + wTake);
      const sol = fallen[i] === 1 ? sstep(0, 0.25, fallT[i]) : fallen[i] === 2 ? (1 - sstep(0.82, 1, rise[i])) * (1 - sstep(1.5, 4, sp)) : 0;
      // Chute : clip joué depuis le choc, au moins aussi avancé que la bascule de la simulation, et fondu depuis la pose debout sur 0,25 s
      // (le corps quitte ses pieds au lieu d'y être téléporté) ; au relevé, sa dernière image s'efface vers le clip « se relever »
      const fallS = Math.max(fallT[i], tilt / (Math.PI / 2) * FALL_LAND), wUp = fallen[i] === 2 ? sstep(0, 0.1, rise[i]) : 0;
      // Assis (T21) : les clips assis prennent le pas sur l'attente et la marche ; la variante d'attente peut être imposée (parle, téléphone)
      const sm = sitMix(q.sit ?? 0, !!q.talk, t, i, SITN), lull = 0.3 * lullA[i], live = (1 - sol) * (1 - lull) * (1 - act) * (1 - sm.w), idle = IDLES[q.idle ?? IDLE_OF[i % IDLE_OF.length]];
      acc.fill(0); wsum = 0;
      add(PUNCH, punchT[i] / PUNCH.dur * (PUNCH.n - 1), (1 - sol) * wPunch / wAct);
      add(HIT, Math.max(0, hitS) / HIT.dur * (HIT.n - 1), (1 - sol) * wHit / wAct);
      if (wTake > 0) { add(TAKE, Math.min(1, tk / TAKE.dur) * (TAKE.n - 1), (1 - sol) * wTake * (1 - kFin) / wAct); add(TAKE_FIN, Math.max(0, Math.min(1, (tk - TAKE_UP) / TAKE_FIN.dur)) * (TAKE_FIN.n - 1), (1 - sol) * wTake * kFin / wAct); }
      add(idle, (t * (0.85 + (i % 5) * 0.06) + i * 1.37) / idle.dur * idle.n, live * (1 - move));
      add(CLIPS[sm.clip], sm.f, (1 - sol) * (1 - lull) * (1 - act) * sm.w);
      add(WALK, cyc[i] * WALK.n, live * move * wW);
      add(JOG, cyc[i] * JOG.n, live * move * wJ);
      add(RUN, cyc[i] * RUN.n, live * move * wR);
      add(LULL, (t + i) / LULL.dur * LULL.n, (1 - sol) * lull * (1 - act));
      add(FALL, fallen[i] === 2 ? FALL.n - 1 : fallS / FALL.dur * (FALL.n - 1), sol * (1 - wUp));
      add(UP, fallen[i] === 2 ? rise[i] * (UP.n - 1) : 0, sol * wUp);
      for (let b = 0; b < NB; b++) { const k = b * 4; Q[b].set(acc[k], acc[k + 1], acc[k + 2], acc[k + 3]).normalize().multiply(C[b]); }
      const o4 = NB * 4; P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hipH / wsum, R[B.pelvis].y + acc[o4 + 1] * hipH / wsum, R[B.pelvis].z + acc[o4 + 2] * hipH / wsum);
      // Câlin : bras résolus contre le partenaire (voir arm0), en fondu sur la pose du clip
      if (hugA[i] > 0.01) {
        // Partenaire : la personne en câlin la plus proche (à moins de 1,3 m, posée récemment) ; sinon un partenaire virtuel de mon gabarit à 0,45 m devant
        let j = -1, bd = 1.3 * 1.3;
        for (let k = 0; k < n; k++) if (k !== i && vis[k] && hugA[k] > 0.01 && t - lastT[k] < 0.6) { const d2 = (lx[k] - q.x) ** 2 + (ly[k] - q.y) ** 2; if (d2 < bd) { bd = d2; j = k; } }
        const ch = Math.cos(q.h), sh = Math.sin(q.h), ddx = j < 0 ? 0 : lx[j] - q.x, ddy = j < 0 ? 0 : ly[j] - q.y, Rj = rest[j < 0 ? pf : prof[j]];
        let cf = j < 0 ? HUG_DIST0 : ddx * ch + ddy * sh, cr = j < 0 ? 0 : ddx * sh - ddy * ch;   // centre du partenaire dans mon repère (devant, droite)
        const cd = Math.hypot(cf, cr); if (cd < 0.3) { cf *= 0.3 / cd; cr *= 0.3 / cd; }
        const ux = cf / Math.hypot(cf, cr), uz = cr / Math.hypot(cf, cr);   // vers le partenaire ; (−uz, ux) : vers ma droite
        const shJ = Rj[B.upperarm_r].y, chinY = Rj[B.head].y - 0.03, headY = Rj[B.head].y + 0.1;
        for (let b = 1; b <= B.upperarm_r; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
        for (const A of arm0[pf]) {
          const L = A.up === B.upperarm_l, s = L ? -1 : 1, over = !L, S = P[A.up], T_ = hv[0], E = hv[1], H = hv[2], d = hv[3], pl = hv[4];
          // Cible du poignet : sur le flanc arrière du partenaire, à 65° (dessus, haut du dos) ou 75° (dessous, milieu du dos) de l'axe qui s'éloigne
          // de moi autour de son tronc, du côté où le bras s'enroule (le droit par ma droite) ; à 0,45 m le bras est presque tendu, la main
          // continue autour, tangente au dos et un peu vers le bas (c'est elle qui se pose sur le dos)
          const phi = over ? 1.6 : 1.7, rr = HUG_TORSO + 0.02, cph = Math.cos(phi), sph = Math.sin(phi);
          T_.set(cf + rr * (cph * ux - s * sph * uz), over ? shJ - 0.1 : shJ - 0.27, cr + rr * (cph * uz + s * sph * ux));
          const tx = sph * ux - s * cph * uz, tz = sph * uz + s * cph * ux;   // tangente au tronc au poignet, vers le milieu du dos
          d.copy(T_).sub(S); let dT = d.length(); const reach = 0.985 * (A.L1 + A.L2); if (dT > reach) { T_.copy(S).addScaledVector(d, reach / dT); dT = reach; } d.normalize();
          const cosA = Math.max(-1, Math.min(1, (A.L1 * A.L1 + dT * dT - A.L2 * A.L2) / (2 * A.L1 * dT))), sinA = Math.sqrt(1 - cosA * cosA);
          pl.set(over ? -0.1 : 0.1, over ? 0.5 : -0.35, s * (over ? 0.85 : 1)); pl.addScaledVector(d, -pl.dot(d)).normalize();
          E.copy(S).addScaledVector(d, A.L1 * cosA).addScaledVector(pl, A.L1 * sinA);
          // Coude : hors du tronc du partenaire, au-dessus de son épaule et sous son menton (dessus) ou sous son épaule (dessous), hors de sa tête (deux passes, la seconde après remise à longueur)
          for (let pass = 0; pass < 2; pass++) {
            let ex_ = E.x - cf, ez = E.z - cr, er = Math.hypot(ex_, ez); const rMin = HUG_TORSO + 0.06;
            if (er < rMin) { E.x = cf + ex_ / er * rMin; E.z = cr + ez / er * rMin; }
            if (over) E.y = Math.min(chinY - 0.02, Math.max(shJ + 0.04, E.y)); else E.y = Math.min(shJ - 0.08, E.y);
            if (E.y > chinY - 0.12) { ex_ = E.x - cf; ez = E.z - cr; er = Math.hypot(ex_, ez); const hr = HUG_HEAD + 0.05 - Math.max(0, headY - E.y) * 0.5; if (er < hr) { E.x = cf + ex_ / er * hr; E.z = cr + ez / er * hr; } }
            E.sub(S).setLength(A.L1).add(S);
          }
          H.copy(T_).sub(E).setLength(A.L2).add(E);
          // Rotations : bras sur (E − S) avec son plan de flexion de repos tourné vers (H − E) ; avant-bras par la rotation minimale depuis le bras ;
          // main à plat sur le dos (sa direction perd l'essentiel de sa composante radiale), paume vers le partenaire
          const d1 = hv[5].copy(E).sub(S).normalize(), d2 = hv[6].copy(H).sub(E).normalize();
          qb.setFromUnitVectors(A.u0, d1); const n0 = hv[7].copy(A.n0).applyQuaternion(qb), nn = hv[8].copy(d1).cross(d2);
          if (nn.lengthSq() < 1e-3) nn.copy(d1).cross(pl);   // bras presque tendu : le plan de flexion suit le pôle
          n0.addScaledVector(d1, -n0.dot(d1)); nn.addScaledVector(d1, -nn.dot(d1));
          if (nn.lengthSq() > 1e-6) { const ang = Math.atan2(hv[9].copy(n0).cross(nn).dot(d1), n0.dot(nn)); qb.premultiply(hq.setFromAxisAngle(d1, ang)); }
          qc.setFromUnitVectors(hv[7].copy(A.f0).applyQuaternion(qb), d2).multiply(qb);
          const hd_ = hv[9].set(tx, -0.45, tz).normalize();
          qa.setFromUnitVectors(d2, hd_).multiply(qc).premultiply(hq.setFromAxisAngle(hd_, s * HUG_PALM));
          Q[A.up].slerp(qb, hugA[i]); Q[A.lo].slerp(qc, hugA[i]); Q[A.ha].slerp(qa, hugA[i]);
        }
        // Tête (T16) : tournée vers sa gauche et un peu penchée, pour passer à côté de celle du partenaire (lunettes et cheveux ne la traversent plus)
        eul(qb, -0.1 * hugA[i], 0.55 * hugA[i], 0.06 * hugA[i]); Q[B.head].premultiply(qb); eul(qb, -0.05 * hugA[i], 0.2 * hugA[i], 0); Q[B.neck_01].premultiply(qb);
      }
      // Visage. Clignement : fermeture puis réouverture à l'instant tiré au sort, prochain tirage 2 à 6 s plus tard (plus long en torpeur, où les
      // paupières restent mi-closes). Sourire : câlin (les deux) et torpeur. « Oh » de surprise (sourcils et yeux levés, bouche ouverte) : coup
      // de poing reçu et chute, net à l'entrée, effacé en une demi-seconde ; rien pendant le relevé. Bouche : la variante d'attente « parle »
      // remue un peu les lèvres. Les poids se lissent à ~15 Hz sauf le clignement, pris tel quel.
      if (fresh || t >= blinkAt[i] + BLINK_DOWN + BLINK_UP) blinkAt[i] = t + (fresh ? Math.random() * 4 : 2 + Math.random() * 4);
      const bt = t - blinkAt[i], blink = bt < 0 ? 0 : bt < BLINK_DOWN ? sstep0(0, BLINK_DOWN, bt) : 1 - sstep0(BLINK_DOWN, BLINK_DOWN + BLINK_UP, bt);
      const shock = Math.max(hitT[i] < 0 ? 0 : 1 - sstep0(0.7, 1.3, hitT[i]), fallen[i] === 1 ? 1 - sstep0(1.0, 1.6, fallT[i]) : 0) * (1 - sol * wUp);
      const talk = idle === IDLES[2] ? (1 - move) * live * 0.22 * Math.max(0, Math.sin(t * 7.3 + i) * Math.sin(t * 2.9 + i * 0.7)) : 0;
      const tgt = [Math.max(blink, 0.45 * lullA[i]), Math.max(hugA[i], lullA[i]) * (1 - shock), Math.max(talk, 0.42 * shock), shock];
      for (let k = 0; k < 4; k++) { const f = forced[i * 4 + k], o = i * 4 + k; ex[o] = f === f ? f : k === 0 && blink > ex[o] ? blink : ex[o] + (tgt[k] - ex[o]) * ease(k === 0 ? 20 : 14); }
      // Virage : le buste penche vers l'intérieur au-dessus des hanches (les pieds restent à plat), peu en marchant, franchement en courant ;
      // les hanches suivent le cap avec retard et le buste le devance. Départ et arrêt : le corps se penche dans le sens de l'accélération.
      const roll = clamp(1.2 * Math.atan(sp * yaw[i] / 9.81), 0.3) * (0.3 + 0.7 * sstep(1.3 * vW, 1.1 * vJ, sp)) * move * live, lag = clamp(yaw[i] * 0.1, 0.25) * move * live, pitch = clamp(lean[i] * 0.04, 0.2) * live;
      if (Math.abs(roll) + Math.abs(lag) + Math.abs(pitch) > 1e-3) {
        eul(qb, -roll, lag * 1.5, -pitch * 0.6);
        for (let b = 0; b < NB; b++) if (UPPER[b]) Q[b].premultiply(qb);
      }
      // Positions le long de la chaîne, puis appui : debout, le pied le plus bas est à la hauteur voulue par le clip ; allongé, rien ne passe sous le sol
      for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      let feet = 1e9, low = 0;
      for (const f of [B.foot_l, B.ball_l, B.foot_r, B.ball_r]) feet = Math.min(feet, P[f].y - R[f].y);
      if (sol > 0) for (let b = 0; b < NB; b++) low = Math.min(low, P[b].y - RAD[b]);
      const dy = (feet - acc[o4 + 3] * hipH / wsum) * (1 - sol) + low * sol;
      for (let b = 0; b < NB; b++) P[b].y -= dy;
      if (i === probed) for (let b = 0; b < NB; b++) P[b].toArray(probeOut, b * 3);
      // Racine : position et cap (la pose allongée vient du clip, plus de bascule du corps entier)
      Rm.makeRotationFromQuaternion(eul(qa, 0, q.h - lag, -pitch * 0.4)); Rm.setPosition(q.x, q.lift ?? 0, -q.y);
      const o = i * NB * 12;
      for (let b = 0; b < NB; b++) {
        M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T).premultiply(Rm);
        const m = M.elements, k = o + b * 12;
        mats[k] = m[0]; mats[k + 1] = m[4]; mats[k + 2] = m[8]; mats[k + 3] = m[12]; mats[k + 4] = m[1]; mats[k + 5] = m[5]; mats[k + 6] = m[9]; mats[k + 7] = m[13]; mats[k + 8] = m[2]; mats[k + 9] = m[6]; mats[k + 10] = m[10]; mats[k + 11] = m[14];
      }
      vis[i] = 1; px[i] = q.x; pz[i] = -q.y; ph_[i] = q.h;
    },
    commit(cam, cz) {
      for (const pm of meshes) if (pm) for (const m of pm) m.im.count = 0;
      let ns = 0, near2 = LOD_DIST * LOD_DIST, cx: number | undefined;
      culled.fill(0);
      if (typeof cam === 'number') cx = cam;
      else if (cam) {
        cx = cam.position.x; cz = cam.position.z;
        cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); frustum.setFromProjectionMatrix(pv);
        for (let i = 0; i < n; i++) {
          if (!vis[i] || (px[i] - cx) ** 2 + (pz[i] - cz) ** 2 < CULL_DIST * CULL_DIST) continue;
          sph.center.set(px[i], 0.9, pz[i]); if (!frustum.intersectsSphere(sph)) culled[i] = 1;
        }
      }
      if (cx !== undefined && cz !== undefined) {
        // Seuil de distance : la NEAR_MAX-ième plus petite distance² parmi les personnes visibles (sélection partielle)
        let nv = 0;
        for (let i = 0; i < n; i++) if (vis[i] && !culled[i]) d2s[nv++] = (px[i] - cx) ** 2 + (pz[i] - cz) ** 2;
        if (nv > NEAR_MAX) {
          const a = d2s.subarray(0, nv).slice().sort();
          near2 = Math.min(near2, (a[NEAR_MAX - 1] + a[NEAR_MAX]) / 2);
        }
      } else near2 = Infinity;
      for (let i = 0; i < n; i++) {
        if (!vis[i] || culled[i]) continue;
        const pm = meshes[prof[i]]; if (!pm) continue;
        const d2 = (px[i] - (cx ?? 0)) ** 2 + (pz[i] - (cz ?? 0)) ** 2, m = pm[d2 > FAR_DIST * FAR_DIST ? 2 : d2 > near2 ? 1 : 0], k = m.im.count++;
        m.data.set(mats.subarray(i * NB * 12, (i + 1) * NB * 12), k * NB * 12); m.shirt.setXYZ(k, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
        if (m.expr) m.expr.setXYZW(k, ex[i * 4], ex[i * 4 + 1], ex[i * 4 + 2], ex[i * 4 + 3]);
        M.makeRotationY(ph_[i]); M.setPosition(px[i], 0, pz[i]); shadow.setMatrixAt(ns++, M);
      }
      for (const pm of meshes) if (pm) for (const m of pm) if (m.im.count) { m.bones.needsUpdate = true; m.shirt.needsUpdate = true; if (m.expr) m.expr.needsUpdate = true; }
      shadow.count = ns; shadow.instanceMatrix.needsUpdate = true;
    },
  };
}
