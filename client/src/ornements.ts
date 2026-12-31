// Éclairage et dorures de la place (T16 D-4, avec la part « lampes, fontaines, statues » de T7).
// Tout est construit par code : réverbères à fût cannelé et lanterne carrée, candélabres à trois lanternes, lanternes à console,
// colonnes rostrales sur socle à panneaux de marbre vert, obélisque (pyramidion et pointe dorés, piédestal gravé d'or, grille à pointes),
// fontaines (figures de bronze brun-vert, dorures, mur de bassin à pilastres, nappes d'eau), statues assises des guérites.
// Astuce de fluidité : un seul matériau `vcMetal` pour tout le métal ; la composante alpha de la couleur de sommet porte la matière
// (0 = pierre ou peinture mate … 1 = or poli ; 2 = verre éclairé), donc la dorure et le bronze d'un même objet tiennent en un draw call.
import * as THREE from 'three';
import { aoSol } from './contact';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { allegory, indexed, nereid, PATINE, triton } from './sculpture';

export const GOLD = 0xe3a838, BRASS = 0xc39a46, LAMP = 0x252f29, BRONZE = 0x3a4a3c, VERDI = 0x4f7b68, STONE_G = 0x9c9b96, SERP = 0x2c5a45;
/** T42 : bronze vert sombre des vasques et des urnes des fontaines (« vert antique » des photos). */
const BRONZE_V = 0x2f4b3d;
export const MAT = { stone: 0, paint: 0.18, marble: 0.12, patine: PATINE, bronze: 0.5, gold: 1, glow: 2, ecran: 3 };
/** B307 (T172) : brun-vert sombre du bronze des figures, sous sa patine (`patine`, `sculpture.ts`). */
export const BRONZE_FIG = 0x54563c;
/** T92 : part de sa propre couleur qu'émet la classe `MAT.ecran` (toile de fond du concert) ; `basculerNuit` la monte la nuit. */
export const ECRAN_JOUR = 0.3, ECRAN_NUIT = 1.3;
export const ECRAN = { value: ECRAN_JOUR };

/** T38 : part du soleil diffusée par l'or (lobe large ajouté à l'or seul, voir `vcMetal`). */
const OR_SOLEIL = 0.5;
/** Matériau métallique partagé : métal, rugosité et lueur lus dans l'alpha des couleurs de sommet. */
export const vcMetal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1.35 });
vcMetal.onBeforeCompile = s => {
  s.uniforms.uEcran = ECRAN;
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uEcran;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n float vcA = vColor.a; diffuseColor.a = opacity;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vcA > 1.5 ? 0.0 : vcA;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vcA > 2.5 ? 0.92 : vcA > 1.5 ? 0.5 : mix( 0.84, 0.17, vcA );')
    // verre des lanternes : en plein jour (T36) les lampes sont éteintes, le verre dépoli garde un reste de clarté ; l'or n'a plus de fond émissif (revue D-4, corrigé en D-5) ; il tient sa couleur des reflets de la carte
    // d'environnement contrastée (ciel clair, façades sur l'horizon, sol sombre)
    // T38 — l'or accroche le soleil : la feuille d'or n'est pas un miroir, elle diffuse un large lobe chaud. Un métal pur ne
    // renvoie que la carte d'environnement (bleu du ciel × or = olive sombre) et un éclat étroit ; on ajoute donc à l'or seul un lobe
    // large orienté vers le soleil (première lumière directionnelle), un produit scalaire par pixel, sans carte ni passe.
    .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * step( 1.5, vcA ) * ( vcA > 2.5 ? uEcran : 0.1 );
#if NUM_DIR_LIGHTS > 0
 totalEmissiveRadiance += diffuseColor.rgb * ( step( 0.9, vcA ) * step( vcA, 1.5 ) * ${OR_SOLEIL.toFixed(2)} * max( dot( normal, directionalLights[ 0 ].direction ), 0.0 ) );
#endif`);
};
vcMetal.customProgramCacheKey = () => 'vcMetal'; vcMetal.name = 'vcMetal';   // T453 : nommé, il sert aux copies du paquet d'une zone
aoSol(vcMetal);   // T45 : pied des fûts et des grilles assombri par le sol

export type MP = [geo: THREE.BufferGeometry, color: number, mat: number];
/** Fusionne des pièces en une géométrie à couleurs de sommets RGBA (A = matière). Couleur < 0 : la pièce porte déjà ses couleurs RGBA. */
export function mparts(parts: MP[]): THREE.BufferGeometry {
  const col = new THREE.Color();
  return mergeGeometries(parts.map(([geo, c, m]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && (c >= 0 || k !== 'color')) g.deleteAttribute(k);
    if (c < 0) return g;
    col.setHex(c); const n = g.attributes.position.count, arr = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { arr[i * 4] = col.r; arr[i * 4 + 1] = col.g; arr[i * 4 + 2] = col.b; arr[i * 4 + 3] = m; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 4)); return g;
  }))!;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y, z);
const cone = (r: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.ConeGeometry(r, h, seg).translate(x, y, z);
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs).scale(sx, sy, sz).translate(x, y, z);
const lathe = (pts: [number, number][], seg = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** Cylindre orienté de a vers b (membres, bras de candélabre). */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 5): THREE.BufferGeometry {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** Faces planes (pyramidion poli : chaque face reflète d'un bloc). */
function flat(g: THREE.BufferGeometry): THREE.BufferGeometry { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; }
/** Fût cannelé : un sommet sur deux rentré, faces à normales propres (non lissées) → chaque cannelure accroche ou perd la lumière. */
function fluted(r0: number, r1: number, h: number, y: number, n: number, depth = 0.16): THREE.BufferGeometry {
  const c = new THREE.CylinderGeometry(r1, r0, h, n * 2, 1, true), p = c.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), j = Math.round(a / (Math.PI * 2) * n * 2 + n * 4) % 2;
    if (j) { p.setX(i, p.getX(i) * (1 - depth)); p.setZ(i, p.getZ(i) * (1 - depth)); } }
  const g = c.toNonIndexed(); g.computeVertexNormals(); return g.translate(0, y + h / 2, 0);
}
/** Godrons : lobes rayonnants sur le dessous d'une vasque (hauteur modulée selon l'angle). */
function gadroon(pts: [number, number][], seg: number, lobes: number, amp: number): THREE.BufferGeometry {
  const g = lathe(pts, seg), p = g.attributes.position, r0 = pts[0][0], r1 = pts[pts.length - 1][0];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z), k = THREE.MathUtils.clamp((r - r0) / (r1 - r0), 0, 1);
    p.setY(i, p.getY(i) - amp * Math.abs(Math.sin(a * lobes / 2)) * Math.sin(k * Math.PI)); }
  g.computeVertexNormals(); return g;
}
/** T42 — godrons de bronze vert sombre à crête dorée (photo du propriétaire : vasques bronze vert, bords et godrons dorés).
 *  Couleurs RGBA par sommet, six segments par lobe : or sur la seule crête (un sixième du lobe), bronze ailleurs, à passer à `mparts` avec la couleur -1. */
function gadroonGilt(pts: [number, number][], lobes: number, amp: number): THREE.BufferGeometry {
  const g = gadroon(pts, lobes * 6, lobes, amp).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 4);
  const b = new THREE.Color(BRONZE_V), o = new THREE.Color(GOLD), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const crest = Math.abs(Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * lobes / 2)) > 0.9;
    t.copy(crest ? o : b); c.set([t.r, t.g, t.b, crest ? MAT.gold : MAT.bronze], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}

// ---------- Lanternes ----------

/** Lanterne carrée « R4 » : coupelle, quatre vitres sales en trapèze, montants, chapeau, couronne ajourée, fleuron doré. Base en y. */
function lantern4(s: number, y: number, body = LAMP): MP[] {
  const lean = Math.atan2(0.08, 0.6), out: MP[] = [
    [cone(0.16 * s, 0.14 * s, 4, 0, 0, 0).rotateX(Math.PI).translate(0, y - 0.07 * s, 0), body, MAT.paint],
    [cyl(0.24 * s, 0.16 * s, 0.6 * s, 4, 0, y + 0.3 * s, 0, true), 0xf2dfb0, MAT.glow],
    [cyl(0.29 * s, 0.26 * s, 0.07 * s, 4, 0, y + 0.635 * s, 0), body, MAT.paint],
    // chapeau tronqué à dessus plat : la couronne et le fleuron y sont posés (revue D-4 : ils flottaient sur la pointe)
    [cyl(0.1 * s, 0.31 * s, 0.26 * s, 4, 0, y + 0.8 * s, 0), body, MAT.paint],
    [cyl(0.08 * s, 0.1 * s, 0.12 * s, 4, 0, y + 0.99 * s, 0), BRASS, MAT.gold],
    [cone(0.045 * s, 0.26 * s, 5, 0, y + 1.18 * s, 0), GOLD, MAT.gold],
  ];
  for (let k = 0; k < 4; k++) out.push([box(0.03 * s, 0.62 * s, 0.03 * s).rotateX(lean).translate(0, y + 0.3 * s, 0.205 * s).rotateY(k * Math.PI / 2), body, MAT.paint]);
  return out;
}
/** Part de la teinte des montants mêlée au verre des lanternes carrées lointaines (T118, B217), réglée pour que la moyenne d'une
 *  fenêtre posée sur la lanterne à 26 m soit celle du niveau proche de jour (mesures : PROGRESS, T118). Elle dépasse la part du
 *  verre que cachent les montants (environ 15 %) : de près, la coupelle, le bandeau du toit et l'épaisseur des montants
 *  assombrissent aussi la lanterne, et le niveau lointain n'a que la teinte du verre pour le rendre. */
export const VERRE_LOIN = { reverbere: 0.62, candelabre: 0.55 };
const verreLoin = (verre: number, corps: number, part: number) => new THREE.Color(verre).lerp(new THREE.Color(corps), part).getHex();
/** La même lanterne pour le niveau lointain (T118, B217 : au changement de niveau, à 26 m, la lanterne changeait de forme et de
 *  ton : pas de montants, un toit plus petit, pas de fleuron). Autant de triangles qu'avant (16) : le toit et le fleuron sont
 *  deux pyramides sans fond à la place d'une pyramide fermée ; les montants, plus fins qu'un pixel à la caméra du jeu, ne sont
 *  pas des triangles (les 188 lanternes lointaines sont presque toujours toutes dessinées) : leur ombre est dans la teinte du verre. */
function lantern4Loin(s: number, y: number, part: number, x = 0, body = LAMP): MP[] {
  return [
    [cyl(0.24 * s, 0.16 * s, 0.6 * s, 4, x, y + 0.3 * s, 0, true), verreLoin(0xf2dfb0, body, part), MAT.glow],
    [new THREE.ConeGeometry(0.31 * s, 0.4 * s, 4, 1, true).translate(x, y + 0.8 * s, 0), body, MAT.paint],
    [new THREE.ConeGeometry(0.07 * s, 0.4 * s, 4, 1, true).translate(x, y + 1.11 * s, 0), GOLD, MAT.gold],
  ];
}
/** Lanterne des colonnes rostrales, niveau lointain (T118, B217) : anneau doré, toit vert-de-gris et fleuron doré comme de près
 *  (c'était une pyramide tout en or), sans montants (la fenêtre de mesure est déjà 4 % plus sombre que de près) : 34 triangles
 *  au lieu de 24, sur douze colonnes. */
function lantern6Loin(y: number): MP[] {
  return [
    [cyl(0.36, 0.25, 0.78, 6, 0, y + 0.39, 0, true), 0xf4e2b4, MAT.glow],
    [cyl(0.43, 0.38, 0.09, 6, 0, y + 0.82, 0, true), GOLD, MAT.gold],
    [new THREE.ConeGeometry(0.42, 0.34, 6, 1, true).translate(0, y + 1.03, 0), VERDI, MAT.bronze],
    [new THREE.ConeGeometry(0.1, 0.55, 4, 1, true).translate(0, y + 1.475, 0), GOLD, MAT.gold],
  ];
}
/** Lanterne Durenne des colonnes rostrales : six pans, couronne et fleuron dorés. Base en y. */
function lantern6(y: number): MP[] {
  const out: MP[] = [
    [cone(0.26, 0.2, 6, 0, 0, 0).rotateX(Math.PI).translate(0, y - 0.1, 0), VERDI, MAT.bronze],
    [cyl(0.36, 0.25, 0.78, 6, 0, y + 0.39, 0, true), 0xf4e2b4, MAT.glow],
    [cyl(0.43, 0.38, 0.09, 6, 0, y + 0.82, 0), GOLD, MAT.gold],
    [cone(0.42, 0.34, 6, 0, y + 1.03, 0), VERDI, MAT.bronze],
    [cyl(0.1, 0.14, 0.16, 6, 0, y + 1.27, 0, true), GOLD, MAT.gold],
    [cone(0.06, 0.4, 6, 0, y + 1.55, 0), GOLD, MAT.gold],
  ];
  const lean = Math.atan2(0.11, 0.78);
  for (let k = 0; k < 6; k++) out.push([box(0.035, 0.8, 0.035).rotateX(lean).translate(0, y + 0.39, 0.305 * Math.cos(Math.PI / 6)).rotateY(k * Math.PI / 3 + Math.PI / 6), VERDI, MAT.bronze]);
  return out;
}

/** Réverbère de la famille A (≈ 4,9 m) : socle de pierre, base moulée, fût cannelé vert-brun très sombre, bagues et chapiteau à bandes laiton, lanterne R4. */
export function lampA(corps = LAMP): THREE.BufferGeometry {
  return mparts([
    [box(0.46, 0.22, 0.46, 0, 0.11, 0), 0x8f8b82, MAT.stone],
    [lathe([[0.19, 0.22], [0.19, 0.34], [0.15, 0.4], [0.155, 0.5], [0.12, 0.57], [0.1, 0.8], [0.085, 0.88], [0.075, 0.95]], 8), corps, MAT.paint],
    [lathe([[0.083, 0.95], [0.083, 1.02]], 8), BRASS, MAT.gold],
    [fluted(0.074, 0.062, 2.92, 1.02, 12), corps, MAT.paint],
    [lathe([[0.07, 3.94], [0.085, 3.97], [0.085, 4.03], [0.07, 4.06]], 8), BRASS, MAT.gold],
    [lathe([[0.068, 4.06], [0.1, 4.14], [0.14, 4.22], [0.165, 4.26]], 8), corps, MAT.paint],
    [lathe([[0.165, 4.26], [0.165, 4.3], [0.12, 4.32]], 8), BRASS, MAT.gold],
    [cyl(0.04, 0.06, 0.16, 6, 0, 4.39, 0, true), corps, MAT.paint],
    ...lantern4(1, 4.47, corps),
  ]);
}
/** Même réverbère, lointain : ~60 triangles. */
export function lampAFar(): THREE.BufferGeometry {
  return mparts([
    [cyl(0.17, 0.19, 0.95, 5, 0, 0.47, 0, true), LAMP, MAT.paint],
    [cyl(0.065, 0.075, 3.1, 5, 0, 2.5, 0, true), LAMP, MAT.paint],
    // chapiteau : sombre comme de près (il était en laiton : un entonnoir doré sous la lanterne lointaine)
    [cyl(0.16, 0.07, 0.3, 5, 0, 4.17, 0, true), LAMP, MAT.paint],
    ...lantern4Loin(1, 4.47, VERRE_LOIN.reverbere),
  ]);
}

/** Candélabre de la famille B : fût cannelé plus fort, deux bras à volutes, trois lanternes (la centrale plus haute). Bras le long de x. */
export function candelabra(): THREE.BufferGeometry {
  const parts: MP[] = [
    [box(0.74, 0.32, 0.74, 0, 0.16, 0), 0x8f8b82, MAT.stone],
    [lathe([[0.3, 0.32], [0.3, 0.48], [0.24, 0.56], [0.25, 0.7], [0.18, 0.8], [0.15, 1.1], [0.13, 1.2], [0.115, 1.28]], 10), LAMP, MAT.paint],
    [lathe([[0.12, 1.28], [0.12, 1.36]], 10), BRASS, MAT.gold],
    [fluted(0.11, 0.09, 2.2, 1.36, 12), LAMP, MAT.paint],
    [lathe([[0.095, 3.56], [0.115, 3.6], [0.115, 3.66], [0.095, 3.7]], 10), BRASS, MAT.gold],
    [lathe([[0.095, 3.7], [0.15, 3.8], [0.2, 3.88], [0.22, 3.92], [0.16, 3.95]], 10), LAMP, MAT.paint],
    [cyl(0.05, 0.07, 0.62, 6, 0, 4.26, 0, true), LAMP, MAT.paint],
    [lathe([[0.075, 4.3], [0.09, 4.33], [0.075, 4.36]], 8), BRASS, MAT.gold],
    ...lantern4(1.05, 4.6),
  ];
  for (const sx of [-1, 1]) {
    // bras, volute dessous, petite crosse dorée, lanterne en bout ; construit vers +x puis retourné pour le côté -x
    const arm: MP[] = [
      [limb(V(0, 3.9, 0), V(0.66, 3.98, 0), 0.035, 0.03), LAMP, MAT.paint],
      [new THREE.TorusGeometry(0.15, 0.022, 4, 9, Math.PI * 1.4).rotateZ(-0.3).translate(0.34, 3.8, 0), LAMP, MAT.paint],
      [new THREE.TorusGeometry(0.05, 0.014, 3, 6, Math.PI * 1.5).translate(0.18, 3.98, 0), BRASS, MAT.gold],
      [cyl(0.035, 0.05, 0.16, 6, 0.66, 4.05, 0, true), LAMP, MAT.paint],
      ...lantern4(0.85, 4.15).map(([g, c, m]): MP => [g.translate(0.66, 0, 0), c, m]),
    ];
    for (const [g, c, m] of arm) parts.push([sx < 0 ? g.rotateY(Math.PI) : g, c, m]);
  }
  return mparts(parts);
}
/** Candélabre lointain (~90 triangles). */
export function candelabraFar(): THREE.BufferGeometry {
  return mparts([
    [cyl(0.2, 0.3, 1.3, 5, 0, 0.65, 0, true), LAMP, MAT.paint], [cyl(0.09, 0.11, 2.6, 5, 0, 2.6, 0, true), LAMP, MAT.paint], [box(1.32, 0.06, 0.06, 0, 3.95, 0), LAMP, MAT.paint],
    ...lantern4Loin(1.05, 4.6, VERRE_LOIN.candelabre), ...lantern4Loin(0.85, 4.15, VERRE_LOIN.candelabre, -0.66), ...lantern4Loin(0.85, 4.15, VERRE_LOIN.candelabre, 0.66),
  ]);
}

/** Lanterne à console des arcades (façade vers +z) : potence à volute, lanterne R4 réduite. */
export function consoleLantern(): THREE.BufferGeometry {
  const parts: MP[] = [
    [box(0.12, 0.34, 0.06, 0, 4.3, 0.03), LAMP, MAT.paint],
    [limb(V(0, 4.42, 0.05), V(0, 4.42, 0.62), 0.025, 0.022, 5), LAMP, MAT.paint],
    [new THREE.TorusGeometry(0.16, 0.018, 3, 8, Math.PI * 0.9).rotateY(Math.PI / 2).rotateX(0.1).translate(0, 4.26, 0.2), LAMP, MAT.paint],
    [cyl(0.02, 0.02, 0.12, 4, 0, 4.36, 0.62, true), LAMP, MAT.paint],
  ];
  for (const [g, c, m] of lantern4(0.7, 4.0)) parts.push([g.translate(0, 0, 0.62), c, m]);
  return mparts(parts);
}

/** Coque de proue (T7) : sections en demi-ellipse sous un pont plat, de la colonne (x = 0,26) vers l'étrave (x = 0,8), quille qui remonte,
 *  flancs renflés ; éperon à la flottaison, étrave enroulée en volute. Vers +x, centrée en y = 0. */
function prowHull(): THREE.BufferGeometry {
  const st = [[0.26, 0.17, 0.24], [0.44, 0.165, 0.245], [0.6, 0.12, 0.2], [0.72, 0.06, 0.14], [0.8, 0.012, 0.08]];   // x, demi-largeur, creux
  const J = 5, ring = (x: number, w: number, h: number) => { const r: number[][] = [];
    for (let j = 0; j <= J; j++) { const t = Math.PI * j / J; r.push([x, 0.11 - h * Math.sin(t) * (1 - 0.25 * Math.cos(t) ** 2), w * Math.cos(t) * (1 + 0.12 * Math.sin(t))]); } return r; };
  const R = st.map(([x, w, h]) => ring(x, w, h));
  // coque : grille indexée (sommets partagés) → normales lissées, la carène se lit galbée et non à facettes (revue T7)
  const pos = R.flat().flat(), idx: number[] = [], v = (i: number, j: number) => i * (J + 1) + j;
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < J; j++) idx.push(v(i, j), v(i + 1, j + 1), v(i + 1, j), v(i, j), v(i, j + 1), v(i + 1, j + 1));
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
  // pont : plat, arête vive avec la coque
  const deck: number[] = [];
  for (let i = 0; i + 1 < R.length; i++) { const a = R[i][J], b = R[i + 1][J], c = R[i + 1][0], d = R[i][0]; deck.push(...a, ...c, ...b, ...a, ...d, ...c); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(deck, 3)); dg.computeVertexNormals();
  return mergeGeometries([hull.toNonIndexed(), dg])!;
}
const PROW: MP[] = [
  [prowHull(), GOLD, MAT.gold],
  [cone(0.045, 0.24, 4).rotateZ(-Math.PI / 2).translate(0.9, -0.04, 0), GOLD, MAT.gold],                                   // éperon
  [new THREE.TorusGeometry(0.065, 0.026, 3, 5, Math.PI * 1.5).rotateZ(-0.6).translate(0.76, 0.18, 0), GOLD, MAT.gold],     // volute d'étrave
];

/** Colonne rostrale : socle de pierre grise à panneaux de marbre vert serpentine veiné, fût cannelé vert-de-gris,
 *  proues de navire, bagues, acanthes, globe et ancres dorés, lanterne Durenne. */
export function rostralColumn(): THREE.BufferGeometry {
  const parts: MP[] = [
    [box(1.5, 0.26, 1.5, 0, 0.13, 0), 0x96918a, MAT.stone],
    [box(1.24, 1.3, 1.24, 0, 0.91, 0), STONE_G, MAT.stone],
    [box(1.46, 0.18, 1.46, 0, 1.65, 0), 0xaaa498, MAT.stone],
    [box(1.0, 0.2, 1.0, 0, 1.84, 0), STONE_G, MAT.stone],
    [lathe([[0.44, 1.94], [0.44, 2.04], [0.37, 2.1], [0.37, 2.18], [0.32, 2.24]], 12), VERDI, MAT.bronze],
    [lathe([[0.33, 2.24], [0.34, 2.3], [0.33, 2.36]], 12), GOLD, MAT.gold],
    [fluted(0.31, 0.27, 4.6, 2.36, 16, 0.07), 0x56806d, MAT.bronze],
    [lathe([[0.28, 6.96], [0.3, 7.0], [0.28, 7.04]], 12), GOLD, MAT.gold],
    [lathe([[0.27, 7.04], [0.33, 7.18], [0.42, 7.32], [0.45, 7.4], [0.3, 7.44]], 12), VERDI, MAT.bronze],
    [ball(0.17, 0, 7.58, 0, 1, 0.9, 1, 8, 6), GOLD, MAT.gold],
    ...lantern6(7.66),
  ];
  for (let f = 0; f < 4; f++) {
    const r = f * Math.PI / 2;
    // panneau de marbre vert, cadre doré, deux veines claires
    parts.push([box(0.82, 0.86, 0.03, 0, 0.92, 0.625).rotateY(r), SERP, MAT.marble]);
    parts.push([box(0.9, 0.035, 0.035, 0, 1.36, 0.63).rotateY(r), GOLD, MAT.gold], [box(0.9, 0.035, 0.035, 0, 0.48, 0.63).rotateY(r), GOLD, MAT.gold]);
    parts.push([box(0.035, 0.9, 0.035, 0.435, 0.92, 0.63).rotateY(r), GOLD, MAT.gold], [box(0.035, 0.9, 0.035, -0.435, 0.92, 0.63).rotateY(r), GOLD, MAT.gold]);
    parts.push([box(0.6, 0.64, 0.03, 0, 0.92, 0.635).rotateY(r), 0x31604a, MAT.marble]);   // table intérieure plus claire (marbre veiné lu de loin)
    // ancre dorée sur le dé supérieur : verge et bras en arc
    parts.push([box(0.035, 0.3, 0.03, 0, 1.89, 0.8).rotateY(r + Math.PI / 4), GOLD, MAT.gold]);
    parts.push([new THREE.TorusGeometry(0.11, 0.018, 3, 6, Math.PI).rotateZ(Math.PI).translate(0, 1.86, 0.8).rotateY(r + Math.PI / 4), GOLD, MAT.gold]);
    // acanthes dorées sous le chapiteau
    for (const da of [0, Math.PI / 4]) parts.push([cone(0.07, 0.3, 3).scale(1, 1, 0.45).rotateX(0.35).translate(0, 7.2, 0.3).rotateY(r + da), GOLD, MAT.gold]);
  }
  // proues de navire dorées sur trois niveaux, en quinconce
  for (let lv = 0; lv < 3; lv++) for (let k = 0; k < 4; k++) {
    const y = 3.2 + lv * 1.3, a = k * Math.PI / 2 + (lv % 2) * Math.PI / 4;
    for (const [g, c, m] of PROW) parts.push([g.clone().translate(0, y, 0).rotateY(a), c, m]);
  }
  return mparts(parts);
}
/** Colonne rostrale lointaine (~110 triangles). */
export function rostralFar(): THREE.BufferGeometry {
  return mparts([
    [box(1.3, 1.9, 1.3, 0, 0.95, 0), STONE_G, MAT.stone],
    [cyl(0.29, 0.4, 5.1, 8, 0, 4.4, 0, true), 0x56806d, MAT.bronze],
    [cyl(0.44, 0.28, 0.5, 8, 0, 7.2, 0, true), VERDI, MAT.bronze],
    [box(1.2, 0.3, 0.3, 0, 3.8, 0), GOLD, MAT.gold], [box(0.3, 0.3, 1.2, 0, 4.7, 0), GOLD, MAT.gold], [box(1.2, 0.3, 0.3, 0, 5.6, 0), GOLD, MAT.gold],
    ...lantern6Loin(7.66),
  ]);
}

// ---------- Obélisque ----------

/** Pyramidion poli et pointe-paratonnerre dorés, grille basse noire à pointes dorées et frise de palmettes dorée (carré de 9 m). */
export function obeliskMetal(): THREE.BufferGeometry {
  const parts: MP[] = [
    [flat(new THREE.ConeGeometry(1.1, 2.3, 4).rotateY(Math.PI / 4).translate(0, 28.85, 0)), GOLD, MAT.gold],
    [cone(0.035, 1.3, 4, 0, 30.6, 0), GOLD, MAT.gold],
    [ball(0.06, 0, 30.02, 0, 1, 1, 1, 6, 4), GOLD, MAT.gold],
  ];
  const H = 4.5, Y0 = 0.5;
  for (let s = 0; s < 4; s++) {
    const r = s * Math.PI / 2;
    parts.push([box(9, 0.04, 0.04, 0, Y0 + 0.9, H).rotateY(r), 0x161816, MAT.paint], [box(9, 0.05, 0.05, 0, Y0 + 0.1, H).rotateY(r), 0x161816, MAT.paint]);
    parts.push([box(9, 0.11, 0.025, 0, Y0 + 0.22, H + 0.02).rotateY(r), GOLD, MAT.gold]);
    for (let i = 0; i < 37; i++) {
      const x = -4.5 + i * 0.25;
      parts.push([cyl(0.017, 0.017, 0.95, 3, x, Y0 + 0.5, H, true).rotateY(r), 0x161816, MAT.paint]);
      parts.push([cone(0.036, 0.16, 3, x, Y0 + 1.03, H).rotateY(r), GOLD, MAT.gold]);
      if (i % 2 === 0) parts.push([cone(0.07, 0.16, 3).scale(1, 1, 0.3).translate(x + 0.125, Y0 + 0.34, H + 0.03).rotateY(r), GOLD, MAT.gold]);
    }
  }
  return mparts(parts);
}

/** Texture du piédestal (atlas 4 faces + dessus) : granit gris, moulures, schémas de l'érection et inscriptions dorés (traits abstraits, pas de texte lisible).
 *  Le masque porte la rugosité (G) et le métal (B) : l'or est un vrai métal poli sous la carte d'environnement. */
export function pedestalTextures(): { map: THREE.CanvasTexture; orm: THREE.CanvasTexture } {
  const W = 1024, H = 256;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cv = mk(), cm = mk(), g = cv.getContext('2d')!, m = cm.getContext('2d')!;
  let seed = 77; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.fillStyle = '#8f8c87'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26000; i++) { const v = r(); g.fillStyle = v > 0.7 ? 'rgba(235,230,222,0.16)' : v > 0.35 ? 'rgba(40,38,40,0.16)' : 'rgba(120,96,92,0.12)'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  m.fillStyle = 'rgb(0,200,0)'; m.fillRect(0, 0, W, H);
  const both = (f: (c: CanvasRenderingContext2D) => void) => { g.save(); m.save(); f(g); f(m); g.restore(); m.restore(); };
  for (let face = 0; face < 4; face++) {
    const x0 = face * 256;
    // cadre mouluré (ombre et lumière) et coulures grises en bas
    g.strokeStyle = 'rgba(40,40,44,0.45)'; g.lineWidth = 3; g.strokeRect(x0 + 18, 18, 220, 220);
    g.strokeStyle = 'rgba(230,228,220,0.25)'; g.lineWidth = 2; g.strokeRect(x0 + 22, 22, 212, 212);
    for (let k = 0; k < 10; k++) { const sx = x0 + 10 + r() * 236; const gr = g.createLinearGradient(0, 160, 0, 256); gr.addColorStop(0, 'rgba(50,50,50,0)'); gr.addColorStop(1, 'rgba(50,50,50,0.22)'); g.fillStyle = gr; g.fillRect(sx, 150 + r() * 40, 2 + r() * 5, 120); }
    // dorures : traits sur la couleur, métal plein dans le masque
    both(c => { const gold = c === g; c.strokeStyle = gold ? '#d8a640' : 'rgb(0,70,255)'; c.fillStyle = c.strokeStyle; c.lineWidth = 2; c.lineCap = 'round';
      if (face % 2 === 0) {
        // schéma d'érection : rampe, obélisque couché sur son ber, chèvres et câbles, cabestans
        c.beginPath(); c.moveTo(x0 + 34, 200); c.lineTo(x0 + 222, 200); c.stroke();
        c.beginPath(); c.moveTo(x0 + 40, 196); c.lineTo(x0 + 150, 150); c.lineTo(x0 + 150, 196); c.stroke();
        c.save(); c.translate(x0 + 92, 168); c.rotate(-0.4); c.strokeRect(-48, -6, 96, 12); c.beginPath(); c.moveTo(48, -6); c.lineTo(58, 0); c.lineTo(48, 6); c.stroke(); c.restore();
        for (const px of [150, 176, 202]) { c.beginPath(); c.moveTo(x0 + px, 196); c.lineTo(x0 + px - 14, 70); c.lineTo(x0 + px + 6, 196); c.stroke(); c.beginPath(); c.moveTo(x0 + px - 14, 70); c.lineTo(x0 + 120, 160); c.stroke(); }
        for (const cx of [60, 200]) { c.beginPath(); c.arc(x0 + cx, 222, 8, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x0 + cx - 14, 222); c.lineTo(x0 + cx + 14, 222); c.stroke(); }
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x0 + 50, 40 + k * 9); c.lineTo(x0 + 206, 40 + k * 9); c.globalAlpha = 0.85; c.lineWidth = 1.5; c.setLineDash([5, 3, 2, 3]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      } else {
        // inscription : lignes de « lettres » abstraites centrées, filet doré au-dessus et au-dessous
        c.fillRect(x0 + 46, 50, 164, 3); c.fillRect(x0 + 46, 206, 164, 3);
        for (let l = 0; l < 9; l++) { const w = 120 + (l % 3) * 18 - (l === 8 ? 60 : 0), y = 70 + l * 15; let x = x0 + 128 - w / 2;
          while (x < x0 + 128 + w / 2) { const lw = 4 + r() * 6; c.fillRect(x, y, lw, 8); x += lw + 2 + (r() > 0.8 ? 6 : 0); } }
      }
    });
  }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const orm = new THREE.CanvasTexture(cm); orm.anisotropy = 4;
  return { map, orm };
}
/** Boîte du piédestal dont les quatre flancs prennent chacun un quart de l'atlas ; dessus et dessous sur une bande neutre. */
export function pedestalBox(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, w), uv = g.attributes.uv;
  const slot = [0, 1, -1, -1, 2, 3];   // +x, -x, +y, -y, +z, -z
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, s = slot[f];
    if (s < 0) uv.setXY(i, 0.005 + uv.getX(i) * 0.01, 0.95); else uv.setX(i, (s + uv.getX(i)) / 4); }
  return g;
}

// ---------- Figures sculptées ----------

/** Position (repère de la figure, échelle 1) de la bouche du poisson, d'où part le jet. */
export const FISH_MOUTH = V(0.72, 0.98, 0.1);

/** Statue assise des guérites : figure drapée couronnée sur bloc brut à feuillage, pierre gris-brun plus sale que la balustrade.
 *  Allégorie modelée par champ de distance (T7) : `near` à la maille fine, sinon la version grossière du même champ (niveau lointain). */
export function pavilionStatue(near = false): THREE.BufferGeometry {
  const S = 2.3, P: MP[] = [
    [box(1.5, 1.0, 1.7, -0.2, 7.0, 0), 0xb3a891, MAT.stone],
    [ball(0.32, 0.55, 7.45, 0.7, 1.2, 0.7, 1, 6, 4), 0x9c9a84, MAT.stone], [ball(0.28, -0.6, 7.5, -0.7, 1, 0.8, 1.2, 6, 4), 0x9c9a84, MAT.stone], [ball(0.26, 0.85, 6.85, -0.6, 1, 0.8, 1, 6, 4), 0x9c9a84, MAT.stone],
  ];
  const M = new THREE.Matrix4().makeScale(S, S, S).premultiply(new THREE.Matrix4().makeTranslation(0, 7.5 - 0.45 * S, 0));
  return mergeGeometries([indexed(mparts(P)), (near ? SCULPT.statue() : SCULPT.statueFar()).clone().applyMatrix4(M)])!;
}

// ---------- Fontaines ----------

/** Siège des grandes figures du bassin (haut du rocher), au-dessus de l'eau (0,82 m) pour qu'on les voie en entier (T7). */
const SEAT = 1.12;
/** Niveau de l'eau du bassin (0,82 m) dans le repère des grandes figures (échelle 1,45) : rien n'est maillé dessous. */
const CLIP = (0.8 - (SEAT - 0.45 * 1.45)) / 1.45;
const lazy = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** Figures sculptées, calculées une fois, à la demande. Niveau proche (maille 8 cm) : `scene.ts` les prépare une par tâche après le
 *  premier rendu. Niveau lointain (revue T7) : le même champ à maille grossière, un peu gonflé, ~300 à 500 triangles, calculé au
 *  chargement (quelques ms) ; la silhouette ne change pas au passage. `basin` / `basinFar` : les quatre allégories de bronze sous la
 *  vasque basse, à demi cachées, grossières de près et plus encore de loin. */
export const SCULPT = {
  triton: lazy(() => triton(BRONZE_FIG, GOLD, 0x50584c, 0.08, CLIP)),
  nereid: lazy(() => nereid(BRONZE_FIG, GOLD, 0x50584c, 0.08, CLIP)),
  statue: lazy(() => allegory(0xbcb19c, MAT.stone, 0xb2a78f, MAT.stone, 0.08)),
  tritonFar: lazy(() => triton(BRONZE_FIG, GOLD, 0x50584c, 0.15, CLIP, 0.02)),
  nereidFar: lazy(() => nereid(BRONZE_FIG, GOLD, 0x50584c, 0.15, CLIP, 0.02)),
  statueFar: lazy(() => allegory(0xbcb19c, MAT.stone, 0xb2a78f, MAT.stone, 0.2, 0.025)),
  basinTres: lazy(() => allegory(BRONZE_FIG, MAT.patine, GOLD, MAT.gold, 0.26, 0.035)),
  basin: lazy(() => allegory(BRONZE_FIG, MAT.patine, GOLD, MAT.gold, 0.15, 0.02)),
  basinFar: lazy(() => allegory(BRONZE_FIG, MAT.patine, GOLD, MAT.gold, 0.2, 0.025)),
};

/** Bronze, dorures et figures d'une fontaine, en mètres, centrée sur l'origine. FS = échelle radiale (diamètre réel du bassin).
 *  Deux niveaux de détail (T7) : `near` porte les figures sculptées (tritons et néréides sur rochers, modelés par champ de distance), `far` les mêmes à maille grossière ; le socle, les vasques, les dorures et les figures sous la vasque sont communs. */
export function fountainMetal(FS: number): { near: () => THREE.BufferGeometry; far: THREE.BufferGeometry; tres: THREE.BufferGeometry; mouths: THREE.Vector3[] } {
  const { base, mouths, near, far } = fontaine(FS, 1);
  // T432 : `tres`, au-delà de TRES_LOIN : mêmes profils, moitié moins de pans sur ce qui est rond et lisse, allégories sous la vasque à maille
  // plus grosse ; les tritons et leurs poissons dorés restent ceux de `far` : à 20 cm de maille ils disparaissaient, et ça se voyait à 78 m
  const t = fontaine(FS, 0.5); return { near, far: mergeGeometries([base, ...far.map(g => g())])!, tres: mergeGeometries([t.base, ...t.tres.map(g => g())])!, mouths };
}
/** Distance (m, du joueur à l'axe) où une fontaine passe à son niveau le plus léger, et marge de part et d'autre ; à 65 m, un pixel fait 8 à 13 cm. */
export const TRES_LOIN = 65, TRES_MARGE = 2.5;
function fontaine(FS: number, fin: number): { base: THREE.BufferGeometry; near: () => THREE.BufferGeometry; far: (() => THREE.BufferGeometry)[]; tres: (() => THREE.BufferGeometry)[]; mouths: THREE.Vector3[] } {
  const pans = (n: number) => Math.round(n * fin);
  const fs = (pts: [number, number][]) => pts.map(([r, y]) => [r * FS, y] as [number, number]);
  const P: MP[] = [
    [lathe(fs([[2.1, 0.5], [1.9, 0.9], [1.2, 1.2], [0.9, 2.6], [1.3, 3.4]]), 20), BRONZE, MAT.bronze],
    [gadroonGilt(fs([[1.3, 3.4], [2.5, 3.6], [4.1, 3.9]]), 20, 0.07), -1, 0],
    [lathe(fs([[4.1, 3.9], [4.26, 4.0], [4.2, 4.15]]), pans(40)), GOLD, MAT.gold],                 // lèvre dorée de la vasque basse
    [lathe(fs([[4.2, 4.15], [3.6, 4.2]]), pans(40)), 0x5b8673, MAT.bronze],
    [lathe(fs([[3.6, 4.2], [1.0, 4.0]]), 20), 0x2e3a33, MAT.bronze],
    [new THREE.TorusGeometry(4.24 * FS, 0.05, 4, pans(40)).rotateX(Math.PI / 2).translate(0, 4.0, 0), GOLD, MAT.gold],
    [lathe(fs([[1.0, 4.0], [0.7, 4.6], [0.55, 5.9], [1.0, 6.3]]), pans(16)), BRONZE, MAT.bronze],
    [lathe(fs([[0.62, 5.2], [0.68, 5.28], [0.6, 5.36]]), pans(16)), GOLD, MAT.gold],
    [gadroonGilt(fs([[1.0, 6.3], [1.6, 6.42], [2.1, 6.6]]), 14, 0.05), -1, 0],
    [lathe(fs([[2.1, 6.6], [2.17, 6.7], [2.15, 6.8]]), pans(28)), GOLD, MAT.gold],                 // lèvre dorée de la vasque haute
    [lathe(fs([[2.15, 6.8], [1.6, 6.85]]), pans(28)), 0x5b8673, MAT.bronze],
    [lathe(fs([[1.6, 6.85], [0.5, 6.7]]), pans(16)), 0x2e3a33, MAT.bronze],
    [lathe(fs([[0.5, 6.7], [0.35, 7.3], [0.42, 7.6], [0.5, 7.85], [0, 8.0]]), 12), GOLD, MAT.gold],
  ];
  // T42 : urnes de bronze vert à ceinture et flamme dorées sur les dés de la margelle (les pommes de pin de T16 lisaient comme des œufs sombres)
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + Math.PI / 12, R = 9.85 * FS;
    P.push([lathe([[0.07, 1.08], [0.05, 1.13], [0.12, 1.22], [0.14, 1.32], [0.1, 1.42], [0.07, 1.45], [0.1, 1.48]], fin < 1 ? 5 : 8).translate(0, 0, R).rotateY(a), BRONZE_V, MAT.bronze],
      [lathe([[0.141, 1.27], [0.148, 1.3], [0.141, 1.33]], fin < 1 ? 5 : 8).translate(0, 0, R).rotateY(a), GOLD, MAT.gold],
      [cone(0.05, 0.14, fin < 1 ? 4 : 6, 0, 1.55, R).rotateY(a), GOLD, MAT.gold]); }
  // coquilles dorées au bord de la vasque basse
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; P.push([ball(0.12, 0, 0, 0, 1, 0.7, 0.45, 6, fin < 1 ? 3 : 4).translate(0, 3.92, 4.3 * FS).rotateY(a), GOLD, MAT.gold]); }
  const far: (() => THREE.BufferGeometry)[] = [], tres: (() => THREE.BufferGeometry)[] = [], basinFigs: (() => THREE.BufferGeometry)[] = [], nearM: [() => THREE.BufferGeometry, THREE.Matrix4][] = [];
  // quatre figures assises au pied, sous la vasque basse, tournées vers l'extérieur
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, M = new THREE.Matrix4().makeRotationY(a), S = new THREE.Matrix4().makeScale(1.25, 1.25, 1.25).premultiply(new THREE.Matrix4().makeTranslation(1.72, 0.5, 0)).premultiply(M);
    P.push([box(0.55, 0.56, 0.7, 1.6, 0.78, 0).applyMatrix4(M), BRONZE, MAT.bronze]);
    basinFigs.push(() => SCULPT.basin().clone().applyMatrix4(S)); far.push(() => SCULPT.basinFar().clone().applyMatrix4(S)); tres.push(() => SCULPT.basinTres().clone().applyMatrix4(S));   // à demi cachées
  }
  // six grandes figures sur rochers dans le bassin, tournées vers l'extérieur, un poisson doré qui crache ; proue dorée au pied de chaque rocher.
  // De près : tritons barbus à queue enroulée et néréides drapées en alternance, sur rochers modelés.
  const mouths: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, M = new THREE.Matrix4().makeRotationY(-a), R = 6.2 * FS, s = 1.45;
    const S = new THREE.Matrix4().makeScale(s, s, s).premultiply(new THREE.Matrix4().makeTranslation(R - 0.1, SEAT - 0.45 * s, 0)).premultiply(M);
    P.push([cone(0.2, 0.9, 4).rotateZ(-Math.PI / 2).scale(1, 1.2, 0.6).translate(R + 0.75, 0.88, 0).rotateY(-a), GOLD, MAT.gold]);
    far.push(() => (i % 2 ? SCULPT.nereidFar : SCULPT.tritonFar)().clone().applyMatrix4(S)); tres.push(far[far.length - 1]);
    nearM.push([i % 2 ? SCULPT.nereid : SCULPT.triton, S]);
    mouths.push(FISH_MOUTH.clone().applyMatrix4(S));
  }
  const base = indexed(mparts(P));
  return { base, near: () => mergeGeometries([base, ...basinFigs.map(b => b()), ...nearM.map(([q, m]) => q().clone().applyMatrix4(m))])!, far, tres, mouths };
}

/** Mur du bassin (Lambert, couleurs RGB) : calcaire chaud à pierres de teinte inégale, coulures, pilastres surmontés de dés (les urnes
 *  de bronze sont dans `fountainMetal`), médaillons ronds, margelle et paroi intérieure mouillées (plus sombres), fond sombre. Occlusion ambiante dans les
 *  couleurs de sommet (revue T7) : pied du mur et bande sous la margelle en surplomb (un rang de sommets de plus à 0,66 m la borne). */
export function basinGeo(FS: number): THREE.BufferGeometry {
  const col = new THREE.Color(), stone = new THREE.Color(0xd9c8a3), wet = new THREE.Color(0x8c8270), floor = new THREE.Color(0x46524b);
  const g0 = lathe([[9.9, 0], [9.9, 0.16], [9.76, 0.22], [9.745, 0.66], [9.74, 0.8], [9.98, 0.86], [9.98, 1.0], [9.6, 1.06], [9.16, 1.02], [9.04, 0.9], [8.96, 0.84], [8.92, 0.5], [0, 0.5]].map(([r, y]) => [r * FS, y] as [number, number]), 40).toNonIndexed();
  const p = g0.attributes.position, c = new Float32Array(p.count * 3);
  const h = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z) / FS, blk = Math.floor((Math.atan2(x, z) + Math.PI) / (Math.PI * 2) * 30 + 0.5);
    if (y < 0.51 && r < 8.93) col.copy(floor).multiplyScalar(0.9 + 0.2 * h(blk + 50) * (r / 9));
    else { col.copy(stone).multiplyScalar(0.92 + 0.12 * h(blk)); if (h(blk + 9) < 0.3 && r > 9.7 && y < 0.82) col.multiplyScalar(0.86 + 0.25 * y / 0.8);   // coulures grises
      if (r < 9.3) col.lerp(wet, r < 9.1 ? 0.75 : 0.45); if (y < 0.2) col.multiplyScalar(y < 0.01 ? 0.72 : 0.85);
      if (r > 9.7 && r < 9.78 && y > 0.75 && y < 0.85) col.multiplyScalar(0.68); }                                     // sous la margelle
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  // angle en tours (0 à 1) pour l'appareil du mur (`stoneShader` en cylindre) : u du tour, sans la couture d'un atan par pixel
  g0.setAttribute('aArc', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => g0.attributes.uv.getX(i)), 1));
  g0.deleteAttribute('uv'); g0.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const parts: [THREE.BufferGeometry, number][] = [];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + Math.PI / 12, R = 9.76 * FS;
    parts.push([box(0.44, 0.64, 0.14, 0, 0.53, R + 0.05).rotateY(a), 0xe0d0ac], [box(0.54, 0.08, 0.2, 0, 0.82, R + 0.05).rotateY(a), 0xd6c6a0]);
    parts.push([box(0.3, 0.08, 0.3, 0, 1.04, 9.85 * FS).rotateY(a), 0xcbbb96]);   // dé de la margelle ; l'urne est en bronze (`fountainMetal`, T42)
    const b = a + Math.PI / 12;
    parts.push([new THREE.CylinderGeometry(0.18, 0.2, 0.04, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0.52, R + 0.02).rotateY(b), 0xc4b18b]);
    parts.push([new THREE.CircleGeometry(0.18, 12).translate(0, 0.52, R + 0.04).rotateY(b), 0xd2c19b]);
  }
  const rest = mergeGeometries(parts.map(([g, cc]) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); col.setHex(cc); const a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; } n.setAttribute('color', new THREE.BufferAttribute(a, 3));
    // angle en tours, déroulé à partir du premier sommet de la pièce (le médaillon à 360° chevauche la couture)
    const q = n.attributes.position, a0 = Math.atan2(q.getX(0), q.getZ(0)), t = (a0 / (Math.PI * 2) + 1) % 1;
    const da = (i: number) => { const d = Math.atan2(q.getX(i), q.getZ(i)) - a0; return d - Math.PI * 2 * Math.round(d / (Math.PI * 2)); };   // comme LatheGeometry : φ = atan2(x, z)
    n.setAttribute('aArc', new THREE.BufferAttribute(Float32Array.from({ length: q.count }, (_, i) => t + da(i) / (Math.PI * 2)), 1)); return n; }))!;
  return mergeGeometries([g0, rest])!;
}

/** Surfaces d'eau d'une fontaine : bassin, vasque basse, vasque haute (un seul maillage). */
export function waterGeo(FS: number): THREE.BufferGeometry {
  const d = (r: number, y: number, seg: number) => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2).translate(0, y, 0);
  return mergeGeometries([d(8.92 * FS, 0.82, 48), d(3.62 * FS, 4.16, 28), d(1.6 * FS, 6.8, 18)])!;
}

/** Nappes d'eau qui tombent des vasques et anneaux d'écume à leur pied (UV v le long de la chute ou du rayon : la texture défile). */
export function curtainGeo(FS: number): THREE.BufferGeometry {
  const L = (pts: [number, number][], seg: number) => lathe(pts.map(([r, y]) => [r * FS, y] as [number, number]), seg);
  return mergeGeometries([
    L([[2.18, 6.74], [2.24, 6.4], [2.3, 5.4], [2.36, 4.17]], 28),
    L([[4.3, 4.06], [4.42, 3.4], [4.56, 2.2], [4.7, 0.84]], 40),
    L([[2.3, 4.175], [3.0, 4.175]], 28),
    L([[4.6, 0.835], [5.7, 0.835]], 40),
  ].map(g => { g.deleteAttribute('normal'); return g; }))!;
}

/** Texture des nappes : filets verticaux clairs, irréguliers, sur fond presque transparent (répétée et défilante).
 *  T42 : voile de fond 0,32 → 0,12 ; les photos montrent des nappes minces à travers lesquelles on voit le bronze et l'or. */
export function curtainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const t = new THREE.CanvasTexture(c); peindreNappe(t, false); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 1); return t;
}
/** Peint la nappe sur sa toile ; `arc` : celle de la nuit du festival (T64c), rayée des teintes de l'arc-en-ciel sur sa largeur,
 *  filets blancs par-dessus. Même texture repeinte (aucune texture de plus) ; envoyée de nouveau à la carte graphique. */
export function peindreNappe(t: THREE.CanvasTexture, arc: boolean): void {
  const c = t.image as HTMLCanvasElement, g = c.getContext('2d')!;
  let seed = 5; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.clearRect(0, 0, 64, 128); g.fillStyle = 'rgba(220,236,240,0.12)'; g.fillRect(0, 0, 64, 128);
  if (arc) for (let x = 0; x < 64; x++) { g.fillStyle = `hsla(${x / 64 * 360},100%,60%,0.55)`; g.fillRect(x, 0, 1, 128); }
  for (let i = 0; i < 90; i++) { const x = r() * 64, y = r() * 128, l = 10 + r() * 50, a = 0.25 + r() * 0.6;
    const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, 1 + r() * 2.5, l); if (y + l > 128) g.fillRect(x, y - 128, 1 + r() * 2.5, l); }
  t.needsUpdate = true;
}
