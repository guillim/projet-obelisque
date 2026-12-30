// La tempête de poussière du campement, à l'image (shared/tempete.ts pour le déroulé, jeu/tempete.ts pour l'état par image) :
// - le brouillard de la nuit resserré (aucun programme ni appel de plus) ;
// - les lumières sans brouillard (festival, feux, flaques, lanternes) éteintes par la poussière, pour que rien ne perce ;
// - en plein régime, la caméra ne voit plus qu'à 26 m : le reste, d'une seule couleur derrière la poussière, n'est plus dessiné ;
// - le maillage `playa-poussiere` (voile, nappes, grains, halos des lampes du camp) : un appel, réglages de `festival-lumieres`
//   en fondu normal (même programme), visible seulement pendant la tempête ;
// - les toiles du camp au vent (`camp-toiles`).
// Rien n'est alloué par image : tableaux posés à la construction, vecteurs de travail du module.
import * as THREE from 'three';
import { brouillardPoussiere, campX, campY } from '@shared/tempete';
import { groundAt } from '@shared/world';
import { VENT_XZ } from '../effects';
import { TOILES, lampesCamp } from './camp';

/** État de la tempête vu par le décor, écrit à chaque image par jeu/tempete.ts : poussière k, vent w, temps t (s), rafale r (0 à 1),
 *  amplitude des toiles, le joueur (repère de la scène) ; `reduit` : « Réduire les animations » du téléphone. */
export const POUSSIERE = { k: 0, w: 0, t: 0, r: 0, amp: 1, jx: 0, jy: 0, jz: 0, reduit: false };
/** Lumières sans brouillard : × (1 − k/0,84)², éteintes au-delà. */
export const attenuation = (): number => { const a = Math.max(0, 1 - POUSSIERE.k / 0.84); return a * a; };
/** Seuils du plein régime : au-dessus de `cache`, rien n'est dessiné au-delà de `loin` m ; on le remontre sous `montre`. */
export const ECONOMIE = { cache: 0.86, montre: 0.84, loin: 26 } as const;
/** Les toiles du camp ne sont pas dessinées au-delà (m). */
export const TOILES_LOIN = 160;

// Vent dans le repère de la scène (x, z), horizontal
const VL = Math.hypot(VENT_XZ[0], VENT_XZ[1]), VX = VENT_XZ[0] / VL, VZ = VENT_XZ[1] / VL;
const OCRE = new THREE.Color(0x7a6850), BRUME = new THREE.Color(), BRUME_NUIT = new THREE.Color();

// --- Brouillard, lumières, économie : avant chaque rendu de nuit (decor/nuit.ts) ---
let principale: THREE.Camera | null = null, farAvant = -1, brouille = false;
const fb = { pres: 0, loin: 0, ocre: 0 };
/** La caméra du jeu : la seule dont on raccourcit la vue (les reflets ont leurs propres caméras). */
export function cameraTempete(c: THREE.Camera): void { principale = c; }
export const economise = (): boolean => farAvant > 0;
/** Brouillard, lumières sans brouillard et vue raccourcie selon la poussière. `nuit` : la brume de la nuit (couleur, début, fin). */
export function appliquerPoussiere(fog: THREE.Fog | null, camera: THREE.Camera, nuit: { brume: number; pres: number; loin: number }, mats: THREE.Material[]): void {
  if (camera !== principale) return;
  const k = POUSSIERE.k, a = attenuation();
  if (fog && (k > 0 || brouille)) {
    brouillardPoussiere(k, nuit.pres, nuit.loin, fb); BRUME_NUIT.setHex(nuit.brume);
    fog.near = fb.pres; fog.far = fb.loin; fog.color.copy(BRUME_NUIT).lerp(OCRE, fb.ocre); if (k <= 0) fog.color.setHex(nuit.brume);
    brouille = k > 0;
  }
  for (const m of mats) { m.userData.opacite ??= m.opacity; m.opacity = m.userData.opacite * a; }
  const cam = camera as THREE.PerspectiveCamera;
  if (farAvant < 0 && k >= ECONOMIE.cache) { farAvant = cam.far; cam.far = ECONOMIE.loin; cam.updateProjectionMatrix(); }
  else if (farAvant > 0 && k < ECONOMIE.montre) { cam.far = farAvant; farAvant = -1; cam.updateProjectionMatrix(); }
}
/** Tout remettre comme avant la tempête (on quitte la nuit) ; le brouillard, lui, est remis par `eclairer` (decor/nuit.ts). */
export function finirPoussiere(mats: THREE.Material[]): void {
  POUSSIERE.k = POUSSIERE.w = 0; brouille = false;
  for (const m of mats) if (m.userData.opacite !== undefined) m.opacity = m.userData.opacite;
  if (farAvant > 0 && principale) { const cam = principale as THREE.PerspectiveCamera; cam.far = farAvant; farAvant = -1; cam.updateProjectionMatrix(); }
}

let maillage: THREE.Mesh | null = null, toilesM: THREE.Mesh | null = null;
/** Avant chaque rendu de nuit : brouillard, lumières, vue raccourcie, maillage de la poussière, toiles au vent. */
export function imagePoussiere(scene: THREE.Scene, camera: THREE.Camera, nuit: { brume: number; pres: number; loin: number }, mats: THREE.Material[]): void {
  if (camera !== principale) return;
  const fog = scene.fog as THREE.Fog | null;
  appliquerPoussiere(fog, camera, nuit, mats);
  if (maillage) poserPoussiere(maillage, camera.position, fog);
  if (toilesM?.visible) animerToiles(toilesM, camera.position);
}

// --- Le maillage de la poussière ---
const VOILE_AZ = 12, VOILE_LAT = 8, NAPPES = 14, NAPPE_U = 4, NAPPE_V = 3, GRAINS = 90, HALO = 6;
const T_VOILE = VOILE_AZ * 2 * (VOILE_LAT - 1), T_NAPPE = (NAPPE_U - 1) * (NAPPE_V - 1) * 2, T_HALO = HALO;
const LAMPES = lampesCamp(), NL = LAMPES.length;
export const TRIANGLES_POUSSIERE = T_VOILE + NAPPES * T_NAPPE + GRAINS * 2 + NL * T_HALO;
// tirages fixes (pas de hasard) : place, vitesse, hauteur de chaque nappe et de chaque grain
const fr = (i: number, s: number) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const NAPPE = Array.from({ length: NAPPES }, (_, i) => ({ sol: i < 4, o: fr(i, 1) * 22, v: (i < 4 ? 12 : 9) + fr(i, 2) * (i < 4 ? 2 : 3),
  d: (fr(i, 3) < 0.5 ? -1 : 1) * (3 + fr(i, 4) * 6), h: i < 4 ? 0.25 + 0.2 * fr(i, 5) : 0.9 + fr(i, 5) * 2.6, a: i < 4 ? 0.22 : 0.1 + 0.1 * fr(i, 6) }));
const GRAIN = Array.from({ length: GRAINS }, (_, i) => ({ o: fr(i, 7) * 16, d: (fr(i, 8) - 0.5) * 14, h: 0.1 + fr(i, 9) * 2.8, l: 0.25 + 0.25 * fr(i, 10) }));

/** Le maillage `playa-poussiere`, invisible hors de la tempête. */
export function construirePoussiere(): THREE.Mesh {
  const n = TRIANGLES_POUSSIERE * 3, g = new THREE.BufferGeometry(), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1;   // présente pour la clé du programme (comme `festival-lumieres`), inutilisée
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  // réglages de `festival-lumieres` (decor/festival.ts, matLum) en fondu normal : le fondu n'entre pas dans la clé du programme
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const m = new THREE.Mesh(g, mat); m.name = 'playa-poussiere'; m.renderOrder = -1; m.frustumCulled = false; m.visible = false;
  maillage = m; return m;
}

// vecteurs de travail
const cam = new THREE.Vector3(), dir = new THREE.Vector3(), dr = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Vector3(), cc = new THREE.Color();
let P: Float32Array, Cc: Float32Array, iv = 0;
const sommet = (x: number, y: number, z: number, r: number, g: number, b: number, a: number) => { P[iv * 3] = x; P[iv * 3 + 1] = y; P[iv * 3 + 2] = z; Cc[iv * 4] = r; Cc[iv * 4 + 1] = g; Cc[iv * 4 + 2] = b; Cc[iv * 4 + 3] = a; iv++; };
let rayon = 850;
/** Sommet (i, j) du voile, de rayon `rayon` autour de la caméra, écrit à la place o. */
const pt = (i: number, j: number, o: number) => { const th = (i / VOILE_LAT) * Math.PI, ph = (j / VOILE_AZ) * Math.PI * 2;
  P[o] = cam.x + rayon * Math.sin(th) * Math.cos(ph); P[o + 1] = cam.y + rayon * Math.cos(th); P[o + 2] = cam.z + rayon * Math.sin(th) * Math.sin(ph); };
/** Couleur de vertex qui sort à l'écran comme la brume : la couleur du brouillard est déjà dans l'espace de travail (linéaire). */
const commeBrume = (c: THREE.Color) => cc.copy(c);
// coins des deux triangles d'un carreau (u, v), et du voile : posés une fois, rien n'est alloué par image
const CARREAU = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], VOILE_Q = [0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0];
/** Une nappe molle : grille u × v, transparente au bord ; centre (x, y, z), axe horizontal (ax, az) de 5 m, haute de 1,6 m. */
function nappe(x: number, y: number, z: number, ax: number, az: number, a: number): void {
  const L = 5, H = 1.6;
  for (let i = 0; i < NAPPE_U - 1; i++) for (let j = 0; j < NAPPE_V - 1; j++) for (let e = 0; e < 12; e += 2) {
    const u = (i + CARREAU[e]) / (NAPPE_U - 1), v = (j + CARREAU[e + 1]) / (NAPPE_V - 1), bord = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    sommet(x + ax * L * (u - 0.5), y + H * (v - 0.5), z + az * L * (u - 0.5), 0.62, 0.53, 0.42, a * bord);
  }
}
/** Réécrit le maillage de la poussière autour de la caméra (repère de la scène). Visible seulement si k > 0. */
export function poserPoussiere(m: THREE.Mesh, c: THREE.Vector3, fog: THREE.Fog | null): void {
  const k = POUSSIERE.k; m.visible = k > 0;
  if (!m.visible) return;
  const g = m.geometry, pa = g.attributes.position as THREE.BufferAttribute, ca = g.attributes.color as THREE.BufferAttribute;
  P = pa.array as Float32Array; Cc = ca.array as Float32Array; iv = 0; cam.copy(c);
  const t = POUSSIERE.t, sol = groundAt(cam.x, -cam.z);
  // 1. voile : une sphère tournée vers l'intérieur, couleur de la brume, juste au-delà de la fin du brouillard (et dans la vue raccourcie)
  { const R = Math.max(ECONOMIE.loin - 1.5, Math.min(850, (fog?.far ?? 850) + 1)), a = Math.min(1, k / 0.8), b = commeBrume(fog?.color ?? BRUME.setHex(0x1f1830));
    rayon = R;
    for (let i = 0; i < VOILE_LAT; i++) for (let j = 0; j < VOILE_AZ; j++) {
      for (let s = 0; s < 6; s += 3) {
        if ((i === 0 && s === 0) || (i === VOILE_LAT - 1 && s === 3)) continue;   // aux pôles, un seul triangle par quartier
        // sommets pris à rebours : les triangles regardent vers l'intérieur, vers la caméra
        for (let e = 0; e < 3; e++) { const ii = i + VOILE_Q[(s + 2 - e) * 2], jj = j + VOILE_Q[(s + 2 - e) * 2 + 1]; pt(ii, jj, iv * 3); Cc[iv * 4] = b.r; Cc[iv * 4 + 1] = b.g; Cc[iv * 4 + 2] = b.b; Cc[iv * 4 + 3] = a; iv++; }
      }
    } }
  // 2. nappes : elles filent dans le sens du vent et reviennent de l'autre côté ; jamais plus de 12 % entre la caméra et le joueur
  dir.set(POUSSIERE.jx - cam.x, 0, POUSSIERE.jz - cam.z); const dj = dir.length() || 1; dir.divideScalar(dj);
  for (const n of NAPPE) {
    const u = ((n.o + n.v * t) % 22) - 11, x = cam.x + VX * u - VZ * n.d, z = cam.z + VZ * u + VX * n.d, y = sol + n.h;
    dr.set(x - cam.x, 0, z - cam.z); const l = dr.length() || 1; dr.divideScalar(l);
    let a = n.a * k * (POUSSIERE.reduit ? 0.7 : 1);
    if (l < dj + 2.5 && dr.dot(dir) > 0.85) a = Math.min(a, 0.12);
    q.crossVectors(dr, up).normalize(); nappe(x, y, z, q.x, q.z, a);   // tournée vers la caméra
  }
  // 3. grains : traits fins dans le sens du vent, autour de la caméra, aucun à moins de 0,8 m
  for (let i = 0; i < GRAINS; i++) {
    const gr = GRAIN[i], u = ((gr.o + 16 * t) % 16) - 8, on = !POUSSIERE.reduit || i < 40;
    let x = cam.x + VX * u - VZ * gr.d, z = cam.z + VZ * u + VX * gr.d; const y = sol + gr.h;
    const dx = x - cam.x, dz = z - cam.z, dy = y - cam.y, d = Math.sqrt(dx * dx + dz * dz + dy * dy);
    if (d < 0.8) { x += (dx / (d || 1)) * 0.8; z += (dz / (d || 1)) * 0.8; }
    const w = 0.012, ex = -VZ * w, ez = VX * w, lx = VX * gr.l, lz = VZ * gr.l, a = on ? 0.45 * k : 0;
    sommet(x, y, z, 0.8, 0.7, 0.56, a); sommet(x + lx, y + 0.01, z + lz, 0.8, 0.7, 0.56, 0); sommet(x + lx + ex, y + 0.01, z + lz + ez, 0.8, 0.7, 0.56, 0);
    sommet(x, y, z, 0.8, 0.7, 0.56, a); sommet(x + lx + ex, y + 0.01, z + lz + ez, 0.8, 0.7, 0.56, 0); sommet(x + ex, y, z + ez, 0.8, 0.7, 0.56, a);
  }
  // 4. halos des lampes du camp : deux fois plus larges et plus mous que leurs ampoules, qui s'éteignent avec le reste du festival
  { const a = 0.55 * Math.min(1, k / 0.5);
    for (const L of LAMPES) {
      dr.set(L.x - cam.x, L.y - cam.y, L.z - cam.z).normalize(); q.crossVectors(dr, up).normalize(); const r = 0.6, vx = q.x * r, vz = q.z * r;
      for (let s = 0; s < HALO; s++) { const a1 = (s / HALO) * Math.PI * 2, a2 = ((s + 1) / HALO) * Math.PI * 2;
        sommet(L.x, L.y, L.z, 1, 0.72, 0.4, a);
        sommet(L.x + vx * Math.cos(a1), L.y + r * Math.sin(a1), L.z + vz * Math.cos(a1), 1, 0.6, 0.3, 0);
        sommet(L.x + vx * Math.cos(a2), L.y + r * Math.sin(a2), L.z + vz * Math.cos(a2), 1, 0.6, 0.3, 0); }
    } }
  pa.needsUpdate = true; ca.needsUpdate = true;
}

// --- Les toiles au vent ---
/** A (battement le long de la normale) et B (poussée du vent), en m, par toile (`TOILES`, decor/camp.ts). */
const AB: Record<string, [number, number]> = { bacheG: [0.16, 0.22], bacheD: [0.22, 0.35], auvent: [0.14, 0.18], hublots: [0.04, 0.1], tentes: [0.04, 0.12], fanions: [0.05, 0.1], moulinet: [0, 0], cordage: [0.02, 0.05] };
const A_ = Float32Array.from(TOILES, s => AB[s][0]), B_ = Float32Array.from(TOILES, s => AB[s][1]);
const PLIEES = new Set([TOILES.indexOf('bacheG'), TOILES.indexOf('bacheD'), TOILES.indexOf('auvent')]), MOULINET = TOILES.indexOf('moulinet');
/** Les toiles s'écartent au plus de 0,40 m de leur place au repos. */
export const ECART_TOILES = 0.4;
interface Toiles { repos: Float32Array; nrepos: Float32Array; poids: Float32Array; sorte: Uint8Array; sol: number; moyeu: THREE.Vector3; axe: THREE.Vector3; angle: number; tPrec: number; calme: boolean }
let toiles: Toiles | null = null;
/** Les toiles ne partent pas au-delà de TOILES_LOIN : elles n'y font que quelques pixels (vues lointaines de la nuit, t391, t432). */
export function toilesAPortee(m: THREE.Object3D, c: THREE.Vector3): void {
  const T = toiles; m.visible = !T || (c.x - T.moyeu.x) ** 2 + (c.z - T.moyeu.z) ** 2 < TOILES_LOIN * TOILES_LOIN;
}
/** Retient la forme au repos des toiles (à la construction). */
export function preparerToiles(m: THREE.Mesh): void {
  toilesM = m;
  const g = m.geometry, p = g.attributes.position.array as Float32Array, n = g.attributes.normal.array as Float32Array, sorte = g.userData.sorte as Uint8Array;
  const moyeu = new THREE.Vector3(), axe = new THREE.Vector3(); let nm = 0;
  for (let i = 0; i < sorte.length; i++) if (sorte[i] === MOULINET) { moyeu.x += p[i * 3]; moyeu.y += p[i * 3 + 1]; moyeu.z += p[i * 3 + 2]; if (!nm) axe.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); nm++; }
  moyeu.divideScalar(Math.max(1, nm));
  toiles = { repos: p.slice(), nrepos: n.slice(), poids: g.userData.poids as Float32Array, sorte, sol: groundAt(campX(0, 9), campY(0, 9)), moyeu, axe: axe.normalize(), angle: 0, tPrec: -1, calme: true };
}
const vv = new THREE.Vector3(), nx = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
/** Fait bouger les toiles selon le vent ; rien si la caméra est à plus de 45 m (elles restent telles quelles). */
export function animerToiles(m: THREE.Mesh, c: THREE.Vector3): void {
  const T = toiles; if (!T) return;
  const t = POUSSIERE.t, w = POUSSIERE.w, dt = T.tPrec < 0 ? 0 : Math.min(0.1, Math.max(0, t - T.tPrec)); T.tPrec = t;
  if ((c.x - T.moyeu.x) ** 2 + (c.z - T.moyeu.z) ** 2 > 45 * 45) return;
  if (w <= 0 && T.calme) return;
  T.calme = w <= 0;
  const g = m.geometry, pa = g.attributes.position as THREE.BufferAttribute, na = g.attributes.normal as THREE.BufferAttribute, p = pa.array as Float32Array, n = na.array as Float32Array;
  const red = POUSSIERE.reduit ? 0.5 : 1, amp = POUSSIERE.amp * red, R = T.repos, NR = T.nrepos;
  T.angle += 2 * Math.PI * (1 + 14 * w) * dt; const ca = Math.cos(T.angle), sa = Math.sin(T.angle);
  for (let i = 0, nv = T.poids.length; i < nv; i++) {
    const o = i * 3, s = T.sorte[i], x = R[o], y = R[o + 1], z = R[o + 2];
    if (s === MOULINET) {   // le moulinet tourne autour de son moyeu (Rodrigues)
      vv.set(x - T.moyeu.x, y - T.moyeu.y, z - T.moyeu.z); const a = T.axe, d = vv.dot(a); nx.crossVectors(a, vv);
      p[o] = T.moyeu.x + vv.x * ca + nx.x * sa + a.x * d * (1 - ca); p[o + 1] = T.moyeu.y + vv.y * ca + nx.y * sa + a.y * d * (1 - ca); p[o + 2] = T.moyeu.z + vv.z * ca + nx.z * sa + a.z * d * (1 - ca);
      continue;
    }
    const mm = T.poids[i]; if (mm <= 0) { p[o] = x; p[o + 1] = y; p[o + 2] = z; continue; }
    const sv = x * VX + z * VZ, ph = x * 0.7 + z * 1.3;
    const vague = Math.sin(2 * Math.PI * 1.3 * t - 2.1 * sv) * 0.55 + Math.sin(2 * Math.PI * 2.7 * t - 4.3 * sv + ph) * 0.3 + Math.sin(2 * Math.PI * 5.1 * t - 7 * sv) * 0.15;
    const kA = A_[s] * amp * w * mm * vague, kB = B_[s] * amp * w * mm * mm;
    let dx = NR[o] * kA + VX * kB, dy = NR[o + 1] * kA, dz = NR[o + 2] * kA + VZ * kB;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l > ECART_TOILES) { const f = ECART_TOILES / l; dx *= f; dy *= f; dz *= f; }
    p[o] = x + dx; p[o + 1] = Math.max(T.sol + 0.01, y + dy); p[o + 2] = z + dz;
  }
  // les bâches et l'auvent : normales refaites (ce sont les reflets qui courent sur l'argent qui font lire le vent)
  for (let i = 0, nv = T.poids.length; i < nv; i += 3) {
    if (!PLIEES.has(T.sorte[i])) continue;
    const o = i * 3; e1.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]); e2.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]); nx.crossVectors(e1, e2).normalize();
    // la normale au repos garde le sens (dessus / dessous) : on ne fait que l'incliner
    if (nx.x * NR[o] + nx.y * NR[o + 1] + nx.z * NR[o + 2] < 0) nx.negate();
    for (let k = 0; k < 3; k++) { n[o + k * 3] = nx.x; n[o + k * 3 + 1] = nx.y; n[o + k * 3 + 2] = nx.z; }
  }
  pa.needsUpdate = true; na.needsUpdate = true;
}
