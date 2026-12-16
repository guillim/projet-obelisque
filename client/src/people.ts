// Personnages : dix profils fabriqués hors ligne (tools/humans) à partir du maillage humain MakeHuman (CC0) :
// morphologie, visage, mains, vêtements et coiffure propres à chacun, textures peintes par code.
// Rendu : un maillage instancié par profil et par niveau de détail, déformé par un squelette de 22 os
// dont les matrices sont rangées dans une petite texture (une ligne par personne). Animation calculée, sans fichier.
import * as THREE from 'three';
import { META, BIN, BODY, FACE, MASK } from './humans-data';

export interface Pose { x: number; y: number; h: number; phase: number; speed: number; lift?: number; tilt?: number; hug?: boolean; lull?: boolean }
export interface People {
  ready: Promise<void>; limit(count: number): void; look(i: number, profile: number, shirt: number): void; pose(i: number, p: Pose, t: number): void;
  hide(i: number): void; commit(cx?: number, cz?: number): void; profileOf(i: number): number;
}
export const PROFILE_COUNT = META.profiles.length;

const NB = META.bones.length, B = Object.fromEntries(META.bones.map((n, i) => [n, i])) as Record<string, number>;
const LOD_DIST = 13;

function bytes(): ArrayBuffer { const s = atob(BIN), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

const SKIN_VERT = `
attribute vec4 aBi; attribute vec4 aBw; attribute vec2 aUv2; attribute float aFw; attribute vec3 aShirt;
uniform highp sampler2D uBones; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; mat4 skM;
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3;
	vec4 a = texelFetch( uBones, ivec2( x, gl_InstanceID ), 0 ), b = texelFetch( uBones, ivec2( x + 1, gl_InstanceID ), 0 ), c = texelFetch( uBones, ivec2( x + 2, gl_InstanceID ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	skM = aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) + aBw.z * pBone( aBi.z ) + aBw.w * pBone( aBi.w );
	vUv2 = aUv2; vFw = aFw; vShirt = aShirt;`;
function patch(m: THREE.Material, bones: THREE.DataTexture, extra?: (sh: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) => void): void {
  m.onBeforeCompile = sh => {
    sh.uniforms.uBones = { value: bones };
    sh.vertexShader = sh.vertexShader.replace('void main() {', SKIN_VERT)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = mat3( skM ) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = ( skM * vec4( transformed, 1.0 ) ).xyz;');
    extra?.(sh);
  };
  m.customProgramCacheKey = () => 'people' + (extra ? 'c' : 'd');
}

export function buildPeople(scene: THREE.Scene, n: number, blob: THREE.Texture): People {
  const buf = bytes(), nC = META.nC;
  const view = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, r: number[]) => new C(buf, r[0], r[1]);
  const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), fw = view(Uint8Array, META.fw), bi = view(Uint8Array, META.bi), bw = view(Uint8Array, META.bw);
  const idx = [view(Uint16Array, META.hi), view(Uint16Array, META.lo)];
  const loader = new THREE.TextureLoader(), pending: Promise<unknown>[] = [];
  const load = (url: string, srgb = true) => { const t = loader.load(url); pending.push(new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = url; })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mask = load(MASK, false);

  interface Mesh { im: THREE.InstancedMesh; bones: THREE.DataTexture; data: Float32Array; shirt: THREE.InstancedBufferAttribute }
  const meshes: Mesh[][] = [], rest: THREE.Vector3[][] = [], male: boolean[] = [];
  META.profiles.forEach((pm, pi) => {
    const nV = nC + pm.nE, pq = view(Int16Array, pm.pos), nq = view(Int8Array, pm.nrm), euv = view(Uint16Array, pm.euv), eidx = view(Uint16Array, pm.eidx);
    const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), U = new Float32Array(nV * 2), U2 = new Float32Array(nV * 2), FW = new Float32Array(nV), BI = new Float32Array(nV * 4), BW = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = pq[i * 3 + k] / 32767 * 1.25 + (k === 1 ? 1 : 0); nrm[i * 3 + k] = nq[i * 3 + k] / 127; }
      if (i < nC) { U[i * 2] = uv[i * 2] / 65535; U[i * 2 + 1] = uv[i * 2 + 1] / 65535; U2[i * 2] = uv2[i * 2] / 65535; U2[i * 2 + 1] = uv2[i * 2 + 1] / 65535; FW[i] = fw[i] / 255; for (let k = 0; k < 4; k++) { BI[i * 4 + k] = bi[i * 4 + k]; BW[i * 4 + k] = bw[i * 4 + k] / 255; } }
      else { const e = i - nC; U[i * 2] = euv[e * 2] / 65535; U[i * 2 + 1] = euv[e * 2 + 1] / 65535; BI[i * 4] = B.head; BW[i * 4] = 1; }
    }
    rest.push(pm.joints.map(j => new THREE.Vector3(j[0], j[1], j[2]))); male.push(pm.male);
    const body = load(BODY[pi]), face = load(FACE[pi]);
    meshes.push([0, 1].map(lod => {
      const g = new THREE.BufferGeometry(), a = (arr: Float32Array, s: number) => new THREE.BufferAttribute(arr, s);
      g.setAttribute('position', a(pos, 3)); g.setAttribute('normal', a(nrm, 3)); g.setAttribute('uv', a(U, 2)); g.setAttribute('aUv2', a(U2, 2)); g.setAttribute('aFw', a(FW, 1)); g.setAttribute('aBi', a(BI, 4)); g.setAttribute('aBw', a(BW, 4));
      const ix = new Uint16Array(idx[lod].length + eidx.length); ix.set(idx[lod]); ix.set(eidx, idx[lod].length); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const shirt = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('aShirt', shirt);
      const data = new Float32Array(NB * 3 * n * 4), bones = new THREE.DataTexture(data, NB * 3, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({ map: body, roughness: 0.74, metalness: 0, envMapIntensity: 0.55 });
      patch(mat, bones, sh => {
        sh.uniforms.uFace = { value: face }; sh.uniforms.uMask = { value: mask }; sh.uniforms.uSel = { value: new THREE.Vector2(pm.long ? 0 : 1, pm.long ? 1 : 0) };
        sh.fragmentShader = 'uniform sampler2D uFace; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
	vec3 pc = mix( texture2D( map, vMapUv ).rgb, texture2D( uFace, vUv2 ).rgb, vFw );
	float sm = dot( texture2D( uMask, vMapUv ).rg, uSel ) * ( 1.0 - vFw );
	diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm );`);
      });
      const im = new THREE.InstancedMesh(g, mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = lod === 0; im.receiveShadow = false;
      if (lod === 0) { const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm, bones); im.customDepthMaterial = dm; }
      scene.add(im); return { im, bones, data, shirt };
    }));
  });
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.0).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.45 }), n);
  shadow.frustumCulled = false; shadow.count = 0; scene.add(shadow);

  // État par personne
  const prof = new Int8Array(n), vis = new Uint8Array(n), px = new Float32Array(n), pz = new Float32Array(n), ph_ = new Float32Array(n), col = new Float32Array(n * 3), mats = new Float32Array(n * NB * 12);
  // Rotations qui amènent bras et jambes de la pose de repos (bras écartés) à la verticale
  const DOWN = new THREE.Vector3(0, -1, 0), q0 = rest.map(R => {
    const arc = (a: number, b: number, tz = 0) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(0, -1, tz).normalize());
    return { uL: arc(B.upperarm_l, B.lowerarm_l), fL: arc(B.lowerarm_l, B.hand_l), uR: arc(B.upperarm_r, B.lowerarm_r), fR: arc(B.lowerarm_r, B.hand_r),
      tL: arc(B.thigh_l, B.calf_l, -0.035), cL: arc(B.calf_l, B.foot_l), tR: arc(B.thigh_r, B.calf_r, 0.035), cR: arc(B.calf_r, B.foot_r) };
  });
  void DOWN;
  const Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new THREE.Vector3());
  const e = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), v = new THREE.Vector3(), M = new THREE.Matrix4(), Rm = new THREE.Matrix4(), T = new THREE.Matrix4(), c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
  const eul = (out: THREE.Quaternion, rx: number, ry: number, rz: number) => out.setFromEuler(e.set(rx, ry, rz, 'YXZ'));

  return {
    ready: Promise.all(pending).then(() => undefined),
    profileOf: i => prof[i],
    limit() { /* le nombre d'instances est recalculé à chaque image */ },
    look(i, profile, shirt) { prof[i] = ((profile % PROFILE_COUNT) + PROFILE_COUNT) % PROFILE_COUNT; c.setHex(shirt); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; },
    hide(i) { vis[i] = 0; },
    pose(i, q, t) {
      const R = rest[prof[i]], z0 = q0[prof[i]], sp = q.speed, w = Math.min(1, sp / 1.1), run = Math.max(0, Math.min(1, (sp - 2.2) / 3)), ph = q.phase, s = Math.sin(ph), tilt = q.tilt ?? 0;
      const idle = 1 - w, breath = Math.sin(t * 1.7 + i) * 0.008, lull = q.lull ? 1 : 0, down = tilt > 0.05 ? 1 : 0, fem = male[prof[i]] ? 0 : 1;
      // Bassin : balancement latéral, rotation et bascule à chaque pas (un peu plus marqués chez les femmes)
      eul(Q[B.pelvis], w * (0.05 + 0.03 * fem) * s, w * (0.11 + 0.09 * run) * s, -w * 0.03 * run);
      P[B.pelvis].copy(R[B.pelvis]); P[B.pelvis].z += w * 0.02 * s; P[B.pelvis].y -= lull * 0.03;
      // Buste : contre-rotation des épaules, inclinaison en courant, respiration ; réparti sur trois vertèbres
      const lean = -(0.03 + 0.14 * run) * w - lull * 0.26 + (q.hug ? -0.1 : 0), twist = -w * (0.15 + 0.12 * run) * s;
      eul(qa, lull * Math.sin(t * 2.1) * 0.08 - w * 0.03 * s, twist, lean + breath * idle);
      Q[B.spine_01].copy(Q[B.pelvis]).slerp(qa, 0.34); Q[B.spine_02].copy(Q[B.pelvis]).slerp(qa, 0.67); Q[B.spine_03].copy(qa);
      Q[B.clavicle_l].copy(qa); Q[B.clavicle_r].copy(qa);
      // Tête : reste tournée vers l'avant malgré la rotation du buste, léger hochement
      eul(qb, idle * Math.sin(t * 0.43 + i) * 0.03, -twist * 0.8 + idle * Math.sin(t * 0.31 + i * 1.7) * 0.12, -lean * 0.7 + lull * 0.4 + w * 0.02 * Math.cos(2 * ph) + idle * Math.sin(t * 0.6 + i * 2) * 0.03);
      Q[B.head].copy(qa).multiply(qb); Q[B.neck_01].copy(qa).slerp(Q[B.head], 0.5);
      // Bras : balancier opposé aux jambes, coude plus fléchi en courant
      const armA = w * (0.36 + 0.24 * run);
      for (const side of [1, -1]) {
        const L = side < 0, ap = side > 0 ? ph + Math.PI : ph;
        let sh = armA * Math.sin(ap) - run * 0.22 + idle * 0.03, el = 0.16 + w * (0.2 + 1.3 * run) + w * 0.24 * Math.max(0, Math.sin(ap)) + idle * Math.sin(t * 1.1 + i + side) * 0.03, abd = -side * (0.1 + 0.05 * run + 0.03 * (1 - fem));
        if (q.hug) { sh = 1.25; el = 0.4; abd = side * 0.2; }
        if (down) { sh = -2.3 + side * 0.4; el = 0.5; abd = -side * 0.5; }
        eul(qb, abd, 0, sh); qc.copy(qa).multiply(qb);                                  // orientation du bras tendu vers le bas
        Q[L ? B.upperarm_l : B.upperarm_r].copy(qc).multiply(L ? z0.uL : z0.uR);
        eul(qb, 0, side * -0.3, el); qc.multiply(qb);
        Q[L ? B.lowerarm_l : B.lowerarm_r].copy(qc).multiply(L ? z0.fL : z0.fR); Q[L ? B.hand_l : B.hand_r].copy(Q[L ? B.lowerarm_l : B.lowerarm_r]);
      }
      // Jambes : cuisse qui balance, genou qui plie pendant la phase d'envol, pied qui reste presque à plat
      const hipA = w * (0.4 + 0.32 * run), kneeK = w * (0.95 + 0.6 * run);
      for (const side of [1, -1]) {
        const L = side < 0, lp = side > 0 ? ph : ph + Math.PI, hip = hipA * Math.sin(lp) + w * 0.05 + down * (side > 0 ? 0.5 : 0.15);
        const knee = w * 0.08 + kneeK * Math.max(0, Math.cos(lp - 0.35)) ** 1.4 + down * (side > 0 ? 0.7 : 0.2) + lull * 0.12;
        eul(qb, side * -0.02, 0, hip + lull * 0.06); qc.copy(Q[B.pelvis]).multiply(qb); Q[L ? B.thigh_l : B.thigh_r].copy(qc).multiply(L ? z0.tL : z0.tR);
        eul(qb, 0, 0, -knee); qc.multiply(qb); Q[L ? B.calf_l : B.calf_r].copy(qc).multiply(L ? z0.cL : z0.cR);
        const foot = (hip - knee) * 0.45 + w * 0.25 * Math.max(0, -Math.sin(lp - 0.6)) - down * 0.3;
        eul(qb, 0, side * -0.08, foot); Q[L ? B.foot_l : B.foot_r].copy(qb).multiply(L ? z0.cL : z0.cR); Q[L ? B.ball_l : B.ball_r].copy(Q[L ? B.foot_l : B.foot_r]);
      }
      // Positions le long de la chaîne, puis appui : le pied le plus bas touche le sol
      for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      if (!down) {
        let dy = 1e9;
        for (const f of [B.foot_l, B.foot_r]) { const sole = v.set(0.07, -R[f].y, 0).applyQuaternion(Q[f]).y + P[f].y, heel = v.set(-0.05, -R[f].y, 0).applyQuaternion(Q[f]).y + P[f].y; dy = Math.min(dy, sole, heel); }
        for (let b = 0; b < NB; b++) P[b].y -= dy;
      }
      // Racine : position, cap, bascule arrière si la personne est renversée
      Rm.makeRotationFromEuler(e.set(0, q.h, tilt, 'YXZ')); Rm.setPosition(q.x, (q.lift ?? 0) + (tilt > 0 ? 0.14 * Math.sin(tilt) : 0), -q.y);
      const o = i * NB * 12;
      for (let b = 0; b < NB; b++) {
        M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T).premultiply(Rm);
        const m = M.elements, k = o + b * 12;
        mats[k] = m[0]; mats[k + 1] = m[4]; mats[k + 2] = m[8]; mats[k + 3] = m[12]; mats[k + 4] = m[1]; mats[k + 5] = m[5]; mats[k + 6] = m[9]; mats[k + 7] = m[13]; mats[k + 8] = m[2]; mats[k + 9] = m[6]; mats[k + 10] = m[10]; mats[k + 11] = m[14];
      }
      vis[i] = 1; px[i] = q.x; pz[i] = -q.y; ph_[i] = q.h;
    },
    commit(cx, cz) {
      for (const pm of meshes) for (const m of pm) m.im.count = 0;
      let ns = 0;
      for (let i = 0; i < n; i++) {
        if (!vis[i]) continue;
        const far = cx !== undefined && cz !== undefined && (px[i] - cx) ** 2 + (pz[i] - cz) ** 2 > LOD_DIST * LOD_DIST, m = meshes[prof[i]][far ? 1 : 0], k = m.im.count++;
        m.data.set(mats.subarray(i * NB * 12, (i + 1) * NB * 12), k * NB * 12); m.shirt.setXYZ(k, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
        M.makeRotationY(ph_[i]); M.setPosition(px[i], 0, pz[i]); shadow.setMatrixAt(ns++, M);
      }
      for (const pm of meshes) for (const m of pm) if (m.im.count) { m.bones.needsUpdate = true; m.shirt.needsUpdate = true; }
      shadow.count = ns; shadow.instanceMatrix.needsUpdate = true;
    },
  };
}
