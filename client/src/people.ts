// Personnages : dix profils originaux (visage peint, coiffure, carrure, tenue), squelette articulé animé par code.
// Tous les humains du jeu (joueur, autres joueurs, mannequin, promeneurs) passent par ce rendu instancié :
// une vingtaine de draw calls pour tout le monde, quelle que soit la foule.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Profile {
  skin: number; hair: number; style: 0 | 1 | 2 | 3;      // 0 court, 1 mi-long, 2 chignon, 3 rasé
  eyes: string; brow: number; beard: number; glasses: boolean; lips: string; lashes: boolean;
  h: number; w: number; sh: number;                       // taille, largeur, carrure d'épaules
  pants: number; shorts: boolean; long: boolean;          // bas, short (mollets nus), manches longues
}

export const PROFILES: Profile[] = [
  { skin: 0xe8b997, hair: 0x2b1d14, style: 0, eyes: '#5b3a22', brow: 5, beard: 0.0, glasses: false, lips: '#b86a5c', lashes: false, h: 1.02, w: 1.03, sh: 1.08, pants: 0x2f3a52, shorts: false, long: false },
  { skin: 0x8d5a3b, hair: 0x15100d, style: 3, eyes: '#2e1c10', brow: 6, beard: 0.55, glasses: false, lips: '#7a4338', lashes: false, h: 1.05, w: 1.08, sh: 1.12, pants: 0x3b3f45, shorts: true, long: false },
  { skin: 0xf1c9a8, hair: 0xa8672c, style: 1, eyes: '#3f6a4a', brow: 3, beard: 0.0, glasses: false, lips: '#c95f66', lashes: true, h: 0.95, w: 0.92, sh: 0.9, pants: 0x1f2633, shorts: false, long: false },
  { skin: 0xc68a5e, hair: 0x1a1210, style: 2, eyes: '#3a2414', brow: 4, beard: 0.0, glasses: false, lips: '#a24a4f', lashes: true, h: 0.96, w: 0.94, sh: 0.92, pants: 0xd8cdb8, shorts: true, long: false },
  { skin: 0xe2ad88, hair: 0x6b6b6e, style: 0, eyes: '#4a6f8f', brow: 5, beard: 0.8, glasses: true, lips: '#a86558', lashes: false, h: 1.0, w: 1.1, sh: 1.04, pants: 0x5a4a3a, shorts: false, long: true },
  { skin: 0x5e3a26, hair: 0x0e0b0a, style: 0, eyes: '#24160e', brow: 6, beard: 0.25, glasses: false, lips: '#5f332c', lashes: false, h: 1.06, w: 1.0, sh: 1.1, pants: 0x20242b, shorts: false, long: false },
  { skin: 0xf4d3b6, hair: 0xd9b56a, style: 2, eyes: '#4d7fa8', brow: 3, beard: 0.0, glasses: true, lips: '#cf6f73', lashes: true, h: 0.97, w: 0.93, sh: 0.9, pants: 0x35507a, shorts: false, long: true },
  { skin: 0xd59b6f, hair: 0x241711, style: 1, eyes: '#4a2e1a', brow: 4, beard: 0.0, glasses: false, lips: '#b2565a', lashes: true, h: 0.93, w: 0.96, sh: 0.93, pants: 0x6a2f3a, shorts: false, long: false },
  { skin: 0xb9794c, hair: 0x18110d, style: 0, eyes: '#2f1d12', brow: 6, beard: 0.4, glasses: false, lips: '#8a4a40', lashes: false, h: 1.01, w: 1.12, sh: 1.06, pants: 0x4f5a45, shorts: true, long: false },
  { skin: 0xeac0a0, hair: 0x7a2f1c, style: 1, eyes: '#5a7a3a', brow: 4, beard: 0.0, glasses: false, lips: '#c46060', lashes: true, h: 0.99, w: 0.9, sh: 0.9, pants: 0x1c1d22, shorts: false, long: true },
];

const srgb = (hex: number, k = 1) => `rgb(${Math.min(255, Math.round(((hex >> 16) & 255) * k))},${Math.min(255, Math.round(((hex >> 8) & 255) * k))},${Math.min(255, Math.round((hex & 255) * k))})`;

// Visage peint sur une cellule de 256 px ; le centre de la cellule correspond à l'avant de la tête.
function drawFace(g: CanvasRenderingContext2D, x0: number, y0: number, p: Profile): void {
  const S = 256, cx = x0 + S / 2;
  g.save(); g.beginPath(); g.rect(x0, y0, S, S); g.clip();
  g.fillStyle = srgb(p.skin); g.fillRect(x0, y0, S, S);
  // Modelé : front et pommettes éclairés, tempes et mâchoire ombrées
  let gr = g.createRadialGradient(cx, y0 + 112, 8, cx, y0 + 120, 92);
  gr.addColorStop(0, 'rgba(255,240,225,0.20)'); gr.addColorStop(0.6, 'rgba(255,240,225,0)'); gr.addColorStop(1, 'rgba(60,25,15,0.22)');
  g.fillStyle = gr; g.fillRect(x0, y0, S, S);
  gr = g.createLinearGradient(0, y0 + 168, 0, y0 + 256); gr.addColorStop(0, 'rgba(60,25,15,0)'); gr.addColorStop(1, 'rgba(60,25,15,0.30)');
  g.fillStyle = gr; g.fillRect(x0, y0 + 168, S, 88);
  for (const s of [-1, 1]) {                                   // joues rosées
    gr = g.createRadialGradient(cx + s * 34, y0 + 150, 2, cx + s * 34, y0 + 150, 20);
    gr.addColorStop(0, 'rgba(210,90,80,0.20)'); gr.addColorStop(1, 'rgba(210,90,80,0)'); g.fillStyle = gr; g.fillRect(cx + s * 34 - 22, y0 + 128, 44, 44);
  }
  // Oreilles (sur les côtés de la tête)
  for (const s of [-1, 1]) { g.fillStyle = srgb(p.skin, 0.9); g.beginPath(); g.ellipse(cx + s * 66, y0 + 132, 7, 15, 0, 0, 7); g.fill(); g.strokeStyle = srgb(p.skin, 0.62); g.lineWidth = 2; g.beginPath(); g.ellipse(cx + s * 66, y0 + 132, 3.5, 9, 0, 0, 7); g.stroke(); }
  // Barbe (du voile de fin de journée à la barbe pleine)
  if (p.beard > 0) {
    g.fillStyle = srgb(p.hair); g.globalAlpha = 0.25 + p.beard * 0.6;
    g.beginPath(); g.moveTo(cx - 46, y0 + 150); g.quadraticCurveTo(cx - 44, y0 + 205, cx, y0 + 214); g.quadraticCurveTo(cx + 44, y0 + 205, cx + 46, y0 + 150);
    g.quadraticCurveTo(cx + 30, y0 + 176, cx + 17, y0 + 166); g.quadraticCurveTo(cx, y0 + 160, cx - 17, y0 + 166); g.quadraticCurveTo(cx - 30, y0 + 176, cx - 46, y0 + 150); g.fill();
    g.globalAlpha = 1;
  }
  // Yeux
  for (const s of [-1, 1]) {
    const ex = cx + s * 18, ey = y0 + 124;
    g.fillStyle = 'rgba(70,35,25,0.22)'; g.beginPath(); g.ellipse(ex, ey - 2, 12, 8, 0, 0, 7); g.fill();               // orbite
    g.fillStyle = '#efe8e0'; g.beginPath(); g.ellipse(ex, ey, 7.6, 3.6, 0, 0, 7); g.fill();
    g.fillStyle = p.eyes; g.beginPath(); g.arc(ex, ey, 3.5, 0, 7); g.fill();
    g.fillStyle = '#0c0907'; g.beginPath(); g.arc(ex, ey, 1.6, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(ex + 1.2, ey - 1.2, 0.9, 0, 7); g.fill();
    g.strokeStyle = p.lashes ? '#1a1210' : 'rgba(40,24,18,0.85)'; g.lineWidth = p.lashes ? 2.2 : 1.5; g.beginPath(); g.ellipse(ex, ey, 7.8, 4.0, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();   // paupière
    g.strokeStyle = 'rgba(90,50,40,0.45)'; g.lineWidth = 1; g.beginPath(); g.ellipse(ex, ey, 7.6, 3.6, 0, 0.15, Math.PI - 0.15); g.stroke();
    // Sourcil
    g.strokeStyle = srgb(p.hair, p.hair > 0x888888 ? 0.8 : 1); g.lineWidth = p.brow; g.lineCap = 'round';
    g.lineWidth = p.brow * 0.75; g.beginPath(); g.moveTo(ex - s * 8, ey - 11); g.quadraticCurveTo(ex + s * 2, ey - 15, ex + s * 11, ey - 11); g.stroke();
  }
  // Nez : arête éclairée, flanc ombré, narines
  g.strokeStyle = 'rgba(255,240,225,0.28)'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 1, y0 + 120); g.lineTo(cx - 1, y0 + 150); g.stroke();
  g.strokeStyle = 'rgba(70,35,25,0.30)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 6, y0 + 122); g.quadraticCurveTo(cx + 9, y0 + 146, cx + 11, y0 + 153); g.stroke();
  g.fillStyle = 'rgba(55,25,18,0.55)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 6, y0 + 156, 3.2, 1.8, s * 0.3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(70,35,25,0.30)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, y0 + 152, 11, 0.25, Math.PI - 0.25); g.stroke();
  // Bouche
  g.fillStyle = p.lips; g.beginPath(); g.moveTo(cx - 13, y0 + 178); g.quadraticCurveTo(cx - 5, y0 + 173, cx, y0 + 175); g.quadraticCurveTo(cx + 5, y0 + 173, cx + 13, y0 + 178);
  g.quadraticCurveTo(cx, y0 + 187, cx - 13, y0 + 178); g.fill();
  g.strokeStyle = 'rgba(60,20,20,0.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 13, y0 + 178); g.quadraticCurveTo(cx, y0 + 180, cx + 13, y0 + 178); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(cx, y0 + 183, 7, 2, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(70,35,25,0.18)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, y0 + 196, 12, 0.3, Math.PI - 0.3); g.stroke();   // menton
  // Lunettes
  if (p.glasses) {
    g.strokeStyle = '#1c1c20'; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 18, y0 + 125, 12, 10, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx + s * 30, y0 + 122); g.lineTo(cx + s * 62, y0 + 118); g.stroke(); }
    g.beginPath(); g.moveTo(cx - 6, y0 + 123); g.lineTo(cx + 6, y0 + 123); g.stroke();
    g.fillStyle = 'rgba(200,225,255,0.14)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 18, y0 + 125, 11, 9, 0, 0, 7); g.fill(); }
  }
  g.restore();
}

function faceAtlas(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 512;
  const g = cv.getContext('2d')!;
  // La rangée du bas du canvas correspond à v ∈ [0 ; 0,5] : profils 0 à 4 en bas, 5 à 9 en haut.
  PROFILES.forEach((p, i) => drawFace(g, (i % 5) * 256, i < 5 ? 256 : 0, p));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Couleurs-repères : remplacées dans le shader par la couleur propre à chaque personne.
const SHIRT = 0xffffff, PANTS = 0xff00ff, HAIR = 0x00ffff, SKIN = 0xffff00, LOWER = 0x0000ff, FORE = 0x00ff00;
type Part = [THREE.BufferGeometry, number];
function tint(parts: Part[]): THREE.BufferGeometry {
  const col = new THREE.Color();
  return mergeGeometries(parts.map(([geo, c]) => {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    col.setHex(c); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  }))!;
}
// Membre effilé : articulation à l'origine, s'étend vers le bas.
const limb = (r0: number, r1: number, len: number) => mergeGeometries([new THREE.CylinderGeometry(r0, r1, len, 8, 1, true).translate(0, -len / 2, 0),
  new THREE.SphereGeometry(r0, 8, 4), new THREE.SphereGeometry(r1, 8, 4).translate(0, -len, 0)].map(g => g.toNonIndexed()))!;
const blobG = (r: number, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 8, 5).scale(sx, sy, sz).translate(x, y, z);

function geometries() {
  const pelvis = tint([[new THREE.SphereGeometry(1, 12, 8).scale(0.115, 0.12, 0.165), PANTS]]);
  // Buste : profil tourné puis aplati (section elliptique), encolure et cou
  const torsoG = new THREE.LatheGeometry([[0.001, -0.04], [0.15, -0.03], [0.152, 0.08], [0.16, 0.22], [0.184, 0.34], [0.192, 0.4], [0.182, 0.445], [0.1, 0.485], [0.06, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 16).scale(0.64, 1, 1);
  const torso = tint([[torsoG, SHIRT], [new THREE.CylinderGeometry(0.052, 0.06, 0.08, 10).translate(0.005, 0.52, 0), SKIN]]);
  const uArm = tint([[limb(0.048, 0.047, 0.13), SHIRT], [limb(0.047, 0.041, 0.15).translate(0, -0.13, 0), FORE]]);
  const fArm = tint([[limb(0.041, 0.032, 0.24), FORE], [blobG(1, 0.034, 0.062, 0.024, 0.004, -0.3, 0), SKIN], [blobG(1, 0.014, 0.03, 0.012, 0.03, -0.28, 0), SKIN]]);
  const thigh = tint([[limb(0.088, 0.062, 0.42), PANTS]]);
  const shin = tint([[limb(0.06, 0.042, 0.4), LOWER], [blobG(1, 0.115, 0.045, 0.052, 0.055, -0.43, 0), 0x22232a], [blobG(1, 0.06, 0.028, 0.05, 0.02, -0.455, 0), 0xe9e6df]]);
  // Tête : ovale, mâchoire resserrée, nez et arcades modelés dans le maillage (les UV restent ceux de la sphère)
  const head = new THREE.SphereGeometry(1, 18, 12), hp = head.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const jaw = y < 0 ? 1 - 0.3 * y * y - 0.1 * -y : 1; x *= jaw; z *= jaw;
    if (x > 0) {
      x += 0.26 * Math.exp(-((y + 0.16) ** 2) / 0.022 - (z * z) / 0.012);          // nez
      x += 0.05 * Math.exp(-((y - 0.14) ** 2) / 0.006 - (z * z) / 0.2);             // arcades
      x -= 0.045 * Math.exp(-((y - 0.02) ** 2) / 0.008) * (Math.exp(-((z - 0.24) ** 2) / 0.02) + Math.exp(-((z + 0.24) ** 2) / 0.02));   // orbites
      x += 0.035 * Math.exp(-((y + 0.5) ** 2) / 0.012 - (z * z) / 0.06);            // lèvres
    }
    hp.setXYZ(i, x * 0.1, y * 0.128 + 0.128, z * 0.098);
  }
  head.computeVertexNormals();
  // Cheveux : calotte dégagée du visage ; variantes mi-long (nuque couverte) et chignon
  const cap = (grow: number, nape: number) => {
    const g = new THREE.SphereGeometry(1, 16, 11), p = g.attributes.position, sm = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // d > 0 : zone du visage ou sous la nuque → les cheveux s'effacent progressivement à l'intérieur du crâne
      const d = Math.max(Math.min(x - (-0.05 + Math.abs(z) * 0.55), 0.66 - x * 0.2 - y), nape - y), k = grow - (grow - 0.55) * sm(d / 0.12);
      p.setXYZ(i, x * 0.1 * k, y * 0.128 * k + 0.128, z * 0.098 * k);
    }
    g.computeVertexNormals(); return g;
  };
  const hair = [
    tint([[cap(1.055, -0.25), HAIR]]),
    tint([[cap(1.1, -0.5), HAIR], [blobG(1, 0.07, 0.13, 0.105, -0.045, 0.03, 0), HAIR]]),
    tint([[cap(1.06, -0.3), HAIR], [blobG(1, 0.05, 0.048, 0.05, -0.085, 0.2, 0), HAIR]]),
    tint([[cap(1.02, -0.2), HAIR]]),
  ];
  return { pelvis, torso, uArm, fArm, thigh, shin, head, hair };
}

export interface Pose { x: number; y: number; h: number; phase: number; speed: number; lift?: number; tilt?: number; hug?: boolean; lull?: boolean }
export interface People { limit(count: number): void; look(i: number, profile: number, shirt: number): void; pose(i: number, p: Pose, t: number): void; hide(i: number): void; commit(): void; profileOf(i: number): number }

export function buildPeople(scene: THREE.Scene, n: number, blob: THREE.Texture): People {
  const G = geometries();
  const attr = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  const cols = { aShirt: attr(), aPants: attr(), aHair: attr(), aSkin: attr(), aLower: attr(), aFore: attr() };
  const aFace = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  for (const g of [G.pelvis, G.torso, G.uArm, G.fArm, G.thigh, G.shin]) for (const [k, a] of Object.entries(cols)) g.setAttribute(k, a);
  const hairCols = G.hair.map(g => { const a = attr(); for (const k of Object.keys(cols)) g.setAttribute(k, a); return a; });
  G.head.setAttribute('aFace', aFace);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 aShirt;\nattribute vec3 aPants;\nattribute vec3 aHair;\nattribute vec3 aSkin;\nattribute vec3 aLower;\nattribute vec3 aFore;\n' + sh.vertexShader.replace('#include <color_vertex>', `
	vColor = vec4( 1.0 );
	vec3 pc = color.rgb;
	if ( pc.r > 0.97 && pc.g > 0.97 && pc.b > 0.97 ) pc = aShirt;
	else if ( pc.r > 0.97 && pc.g < 0.03 && pc.b > 0.97 ) pc = aPants;
	else if ( pc.r < 0.03 && pc.g > 0.97 && pc.b > 0.97 ) pc = aHair;
	else if ( pc.r > 0.97 && pc.g > 0.97 && pc.b < 0.03 ) pc = aSkin;
	else if ( pc.r < 0.03 && pc.g < 0.03 && pc.b > 0.97 ) pc = aLower;
	else if ( pc.r < 0.03 && pc.g > 0.97 && pc.b < 0.03 ) pc = aFore;
	vColor.rgb = pc;`);
  };
  const headMat = new THREE.MeshLambertMaterial({ map: faceAtlas() });
  headMat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float aFace;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = ( vMapUv + vec2( mod( aFace, 5.0 ), floor( aFace / 5.0 ) ) ) * vec2( 0.2, 0.5 );');
  };
  const mk = (g: THREE.BufferGeometry, m: THREE.Material = mat) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; };
  const M = { pelvis: mk(G.pelvis), torso: mk(G.torso), head: mk(G.head, headMat), hair: G.hair.map(g => mk(g)),
    uL: mk(G.uArm), uR: mk(G.uArm), fL: mk(G.fArm), fR: mk(G.fArm), tL: mk(G.thigh), tR: mk(G.thigh), sL: mk(G.shin), sR: mk(G.shin) };
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.0).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.45 }), n);
  shadow.frustumCulled = false; scene.add(shadow);
  const all = [M.pelvis, M.torso, M.head, ...M.hair, M.uL, M.uR, M.fL, M.fR, M.tL, M.tR, M.sL, M.sR, shadow];
  const prof = new Int8Array(n), hairSlot = new Int16Array(n).fill(-1), hairN = [0, 0, 0, 0];
  for (const hm of M.hair) hm.count = 0;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) for (const m of all) m.setMatrixAt(i, zero);
  const base = [M.pelvis, M.torso, M.head, M.uL, M.uR, M.fL, M.fR, M.tL, M.tR, M.sL, M.sR, shadow];

  // Cinématique directe : petites matrices temporaires réutilisées
  const R = new THREE.Matrix4(), P = new THREE.Matrix4(), S0 = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), L = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  const e = new THREE.Euler(), c = new THREE.Color(), V = new THREE.Vector3();
  // out = parent · T(x, y, z) · R(rx, ry, rz) [· S(sx, 1, sz)]
  const joint = (out: THREE.Matrix4, parent: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx = 1, sz = 1) => {
    L.makeRotationFromEuler(e.set(rx, ry, rz, 'YXZ')); L.setPosition(x, y, z); if (sx !== 1 || sz !== 1) L.scale(V.set(sx, 1, sz)); out.multiplyMatrices(parent, L); return out;
  };

  return {
    profileOf: i => prof[i],
    limit(count) { for (const m of base) m.count = Math.min(n, count); },
    look(i, profile, shirt) {
      const p = PROFILES[profile % PROFILES.length]; prof[i] = profile % PROFILES.length;
      const set = (a: THREE.InstancedBufferAttribute, hex: number) => { c.setHex(hex); a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; };
      set(cols.aShirt, shirt); set(cols.aPants, p.pants); set(cols.aHair, p.hair); set(cols.aSkin, p.skin);
      set(cols.aLower, p.shorts ? p.skin : p.pants); set(cols.aFore, p.long ? shirt : p.skin);
      aFace.setX(i, prof[i]); aFace.needsUpdate = true;
      // Place dans le maillage de sa coiffure (attribuée une fois ; les couleurs y sont recopiées)
      if (hairSlot[i] < 0 || hairSlot[i] >> 12 !== p.style) { hairSlot[i] = (p.style << 12) | hairN[p.style]++; M.hair[p.style].count = hairN[p.style]; }
      const hs = hairSlot[i] & 4095, hc = hairCols[p.style]; c.setHex(p.hair); hc.setXYZ(hs, c.r, c.g, c.b); hc.needsUpdate = true;
    },
    hide(i) { for (const m of base) m.setMatrixAt(i, zero); if (hairSlot[i] >= 0) M.hair[hairSlot[i] >> 12].setMatrixAt(hairSlot[i] & 4095, zero); },
    pose(i, q, t) {
      const p = PROFILES[prof[i]], v = q.speed, w = Math.min(1, v / 1.1), run = Math.max(0, Math.min(1, (v - 2.2) / 3)), ph = q.phase, s = Math.sin(ph), tilt = q.tilt ?? 0;
      const idle = 1 - w, breath = Math.sin(t * 1.7 + i) * 0.006;
      // Racine : position, cap, bascule arrière si la personne est renversée
      L.makeRotationFromEuler(e.set(0, q.h, tilt, 'YXZ')); L.setPosition(q.x, (q.lift ?? 0) + (tilt > 0 ? 0.17 * Math.sin(tilt) : 0), -q.y); R.copy(L).scale(V.set(p.h, p.h, p.h));
      tmp.makeRotationY(q.h); tmp.setPosition(q.x, 0, -q.y); shadow.setMatrixAt(i, tmp);
      const bob = w * (0.018 + 0.03 * run) * Math.cos(2 * ph), sway = w * 0.022 * s, lull = q.lull ? 1 : 0, down = tilt > 0.05 ? 1 : 0;
      // Bassin : rebond, balancement latéral, rotation et bascule à chaque pas
      joint(P, R, 0, 0.955 + bob - lull * 0.03, sway, w * 0.06 * s, w * (0.12 + 0.1 * run) * s, 0);
      M.pelvis.setMatrixAt(i, tmp.copy(P).scale(V.set(p.w, 1, p.w)));
      // Jambes : cuisse qui balance, genou qui plie pendant la phase d'envol, pied solidaire du tibia
      const hipA = w * (0.42 + 0.3 * run), kneeK = w * (0.95 + 0.55 * run);
      for (const side of [1, -1]) {
        const lp = side > 0 ? ph : ph + Math.PI, hip = hipA * Math.sin(lp) + w * 0.06 + down * (side > 0 ? 0.5 : 0.15);
        const knee = w * 0.1 + kneeK * Math.max(0, Math.cos(lp - 0.35)) ** 1.4 + down * (side > 0 ? 0.7 : 0.2) + lull * 0.12;
        joint(A, P, 0, -0.045, side * 0.092 * p.w, side * -0.03, 0, hip); (side > 0 ? M.tL : M.tR).setMatrixAt(i, A);
        joint(B, A, 0, -0.42, 0, 0, 0, -knee); (side > 0 ? M.sL : M.sR).setMatrixAt(i, B);
      }
      // Buste : contre-rotation des épaules, légère inclinaison vers l'avant en courant, respiration
      const lean = -(0.02 + 0.13 * run) * w - lull * 0.28 + (q.hug ? -0.12 : 0), twist = -w * (0.16 + 0.12 * run) * s;
      joint(S0, R, 0, 1.0 + bob - lull * 0.03, sway * 0.6, lull * Math.sin(t * 2.1) * 0.08, twist, lean + breath * idle);
      M.torso.setMatrixAt(i, tmp.copy(S0).scale(V.set(p.w, 1, p.w * p.sh)));
      // Bras : balancier opposé aux jambes, coude plus fléchi en courant ; les mains suivent l'avant-bras
      const armA = w * (0.38 + 0.45 * run);
      for (const side of [1, -1]) {
        const ap = side > 0 ? ph + Math.PI : ph;
        let sh = armA * Math.sin(ap) - run * 0.15, el = 0.12 + w * (0.22 + 1.05 * run) + w * 0.22 * Math.max(0, Math.sin(ap)) + idle * Math.sin(t * 1.1 + i + side) * 0.03, abd = -side * (0.09 + 0.05 * run);
        if (q.hug) { sh = 1.25; el = 0.35; abd = side * 0.18; }
        if (down) { sh = -2.3 + side * 0.4; el = 0.5; abd = -side * 0.5; }
        joint(A, S0, 0, 0.415, side * 0.2 * p.w * p.sh, abd, 0, sh); (side > 0 ? M.uL : M.uR).setMatrixAt(i, A);
        joint(B, A, 0, -0.28, 0, 0, side * -0.25, el); (side > 0 ? M.fL : M.fR).setMatrixAt(i, B);
      }
      // Tête : reste tournée vers l'avant malgré la rotation du buste, léger hochement
      joint(A, S0, 0.005, 0.528, 0, 0, -twist * 0.75, -lean * 0.7 + lull * 0.35 + w * 0.02 * Math.cos(2 * ph) + idle * Math.sin(t * 0.6 + i * 2) * 0.03);
      M.head.setMatrixAt(i, A);
      if (hairSlot[i] >= 0) M.hair[hairSlot[i] >> 12].setMatrixAt(hairSlot[i] & 4095, A);
    },
    commit() { for (const m of all) m.instanceMatrix.needsUpdate = true; },
  };
}
