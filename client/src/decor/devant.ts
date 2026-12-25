// T263 : rien ne cache le joueur. Une règle pour tout le décor, sans liste d'objets : quand quelque chose de solide se dresse sur
// le segment caméra → joueur (décidé une fois par image, ici, d'après les obstacles partagés), les matériaux éclairés du décor
// passent à leur variante tramée, qui rejette les pixels situés devant le joueur dans une ellipse autour de lui à l'écran (un cône
// dont la pointe est la caméra). Le reste du temps ils gardent leur programme ordinaire, sans `discard` (les puces d'iPhone
// perdent le rejet précoce en profondeur dès qu'un programme en contient un).
// Les deux variantes sont compilées et dessinées une fois au chargement (jeu/boucle.ts). Ensuite, tout programme qui naît pour un
// matériau inscrit (neige de Noël, photos, zone, ombre coupée) fait demander son jumeau de l'autre variante dans les images qui
// suivent (`jumeler`) : le premier obstacle ne lie rien. La variante n'est pas un `#define` du matériau (l'ordre des `defines`
// entre dans la clé du programme : NEIGE puis DEVANT n'est pas DEVANT puis NEIGE) mais un drapeau lu par la clé et par le texte.
// Qui suit la règle : tout matériau Lambert, standard ou sans éclairage, opaque, de la scène qui habille au moins un maillage dressé (plus haut
// que `plat`). Le sol, les marquages et les ombres cuites sont plats ou transparents : ils restent. Les personnes et les voitures
// sont posées hors de la règle par `horsDevant` (jeu/monde.ts), au chargement comme plus tard (paquet des personnes). Ce qui s'efface déjà par instance (T251, T256) garde sa règle.
import * as THREE from 'three';
import { boxU, boxV, SOLIDS, type SolidShape } from '../../../shared/world';
import { dansAire, zonesOuvertes } from '../../../shared/zones';
import { sujetVise } from './efface';

/** Réglages (m, s). `entree`/`sortie` : marge autour du segment pour qu'un obstacle compte, plus large une fois la trame posée
 *  (hystérésis) ; `haut` : l'obstacle compte si son sommet dépasse la ligne caméra → taille du joueur (`taille`, `tailleAuto` en
 *  voiture) de `haut[0]`, et ne compte plus sous `haut[1]`. `dos`/`fin` : rien n'est rejeté plus loin que le dos du joueur (sa demi-longueur × `dos`),
 *  tout `fin` m plus près de la caméra : le panneau auquel il s'adosse part en entier. `rx`/`ry` : marge de l'ellipse autour du corps ; `bord` : part du rayon (au carré) où le fondu du bord commence.
 *  `bordAire` : la caméra sortie de l'aire de jeu de plus de `bordAire[0]` m (derrière une pile, dans une façade) vaut un obstacle,
 *  jusqu'à ce qu'elle y soit rentrée de `bordAire[1]` m ; pas à plus de `ciel` m au-dessus du joueur (ballon).
 *  `monte`/`descend` : durée du fondu. `plat` : hauteur sous laquelle un maillage est du sol. `parImage` : matériaux basculés par image. */
export const DEVANT = { entree: 0.1, sortie: 0.25, haut: [0.1, -0.15], taille: 1, tailleAuto: 0.7, dos: 0.7, fin: 0.15, rx: 0.95, ry: 0.75, centre: 0.9, bord: 0.45, bordAire: [0.1, 0.35], ciel: 6, monte: 0.22, descend: 0.3, plat: 0.5, parImage: 24 };

/** Familles qui s'effacent déjà par instance (T251, T256) ou que la règle ne touche pas (voitures garées) : elles ne la déclenchent pas. */
const SANS = new Set(['lamp', 'edgelamp', 'pavilion', 'garee']);
type P3 = { x: number; y: number; z: number };

/** Quelque chose de solide se dresse-t-il entre la caméra et le joueur ? Repère de la simulation, z : hauteur (caméra, pieds).
 *  `corps` : demi-largeur et demi-longueur du joueur ou de sa voiture ; `tenu` : la trame est déjà posée (marges de sortie). */
export function obstrue(cam: P3, sujet: P3, corps: readonly [number, number], listes: readonly (readonly SolidShape[])[], tenu: boolean): boolean {
  let ux = sujet.x - cam.x, uy = sujet.y - cam.y; const L = Math.sqrt(ux * ux + uy * uy); if (L < 0.5) return false;
  ux /= L; uy /= L;
  // ce qui est contre le joueur (à côté de lui, sous sa main) ne compte pas
  const fin = L - corps[1] * DEVANT.dos; if (fin <= 0) return false;
  const m = tenu ? DEVANT.sortie : DEVANT.entree, seuil = DEVANT.haut[tenu ? 1 : 0], mi = sujet.z + (corps[1] > 1 ? DEVANT.tailleAuto : DEVANT.taille);
  const mx = cam.x + ux * fin * 0.5, my = cam.y + uy * fin * 0.5, demi = fin * 0.5 + m;
  for (let k = 0; k < listes.length; k++) { const l = listes[k];
    for (let i = 0; i < l.length; i++) { const s = l[i], r = s.kind === 'circle' ? s.r : s.hw + s.hh;
      if (Math.abs(s.x - mx) > demi + r || Math.abs(s.y - my) > demi + r || SANS.has(s.tag)) continue;
      // abscisse, le long du segment, du point de l'obstacle le plus proche du joueur (là où la ligne de visée est la plus basse)
      let a = -1;
      if (s.kind === 'circle') {
        const px = s.x - cam.x, py = s.y - cam.y, t = Math.max(0, Math.min(fin, px * ux + py * uy)), dx = px - ux * t, dy = py - uy * t, R = s.r + m, d2 = dx * dx + dy * dy;
        if (d2 < R * R) a = Math.min(fin, t + Math.sqrt(R * R - d2));
      } else {
        // segment dans le repère de la boîte, coupé par ses deux paires de faces
        const pu = boxU(s, cam.x, cam.y), pv = boxV(s, cam.x, cam.y), du = boxU(s, cam.x + ux, cam.y + uy) - pu, dv = boxV(s, cam.x + ux, cam.y + uy) - pv;
        let t0 = 0, t1 = fin;
        if (Math.abs(du) < 1e-9) { if (Math.abs(pu) > s.hw + m) t1 = -1; } else { const q0 = (-s.hw - m - pu) / du, q1 = (s.hw + m - pu) / du; t0 = Math.max(t0, Math.min(q0, q1)); t1 = Math.min(t1, Math.max(q0, q1)); }
        if (Math.abs(dv) < 1e-9) { if (Math.abs(pv) > s.hh + m) t1 = -1; } else { const q0 = (-s.hh - m - pv) / dv, q1 = (s.hh + m - pv) / dv; t0 = Math.max(t0, Math.min(q0, q1)); t1 = Math.min(t1, Math.max(q0, q1)); }
        if (t0 <= t1) a = t1;
      }
      if (a >= 0 && s.z > cam.z + (mi - cam.z) * (a / L) + seuil) return true;
    }
  }
  return false;
}

/** La caméra est-elle sortie de l'aire de jeu (place et zones ouvertes) ? Ce qui borde l'aire (piles, façades, arcades) n'est pas
 *  dans les obstacles partagés : le joueur ne peut pas y aller, la caméra si. */
export function dehors(cam: P3, sujet: P3, tenu: boolean): boolean {
  return cam.z - sujet.z < DEVANT.ciel && !dansAire(cam.x, cam.y, tenu ? DEVANT.bordAire[1] : -DEVANT.bordAire[0]);
}

/** Fondu dans le temps : la part monte en `monte` s quand la vue est bouchée, redescend en `descend` s. */
export function fondre(force: number, bouche: boolean, dt: number): number {
  return Math.max(0, Math.min(1, force + (bouche ? dt / DEVANT.monte : -dt / DEVANT.descend)));
}

// Centre de l'ellipse (pixels du tampon), inverse de ses rayons ; profondeur du dos du joueur, inverse de la rampe, force.
const ELLIPSE = { value: new THREE.Vector4(0, 0, 1, 1) }, PROF = { value: new THREE.Vector3(0, 1, 0) };
const f = (v: number) => v.toFixed(3);
/** Rejet par pixel : devant le joueur (profondeur de vue : 1 / gl_FragCoord.w) et dans l'ellipse ; trame de `matFondu`. */
export const DEVANT_FRAG = `
	{ vec2 dvE = ( gl_FragCoord.xy - uDevantE.xy ) * uDevantE.zw; float dvQ = dot( dvE, dvE );
	if ( dvQ < 1.0 ) { float dvP = uDevantP.z * ( 1.0 - smoothstep( ${f(DEVANT.bord)}, 1.0, dvQ ) ) * clamp( ( uDevantP.x - 1.0 / gl_FragCoord.w ) * uDevantP.y, 0.0, 1.0 );
		if ( dvP > 0.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) < dvP ) discard; } }`;
/** Jumeau du calcul par pixel, pour les tests : part rejetée d'un pixel (x, y du tampon) à la profondeur de vue donnée. */
export function partDevant(x: number, y: number, profondeur: number): number {
  const e = ELLIPSE.value, p = PROF.value, ex = (x - e.x) * e.z, ey = (y - e.y) * e.w, q = ex * ex + ey * ey; if (q >= 1) return 0;
  const t = Math.max(0, Math.min(1, (q - DEVANT.bord) / (1 - DEVANT.bord)));
  return p.z * (1 - t * t * (3 - 2 * t)) * Math.max(0, Math.min(1, (p.x - profondeur) * p.y));
}

type Mat = THREE.Material & { defines?: Record<string, unknown> };
const inscrits: Mat[] = [], connus = new Set<THREE.Material>();
// `pose` : variante demandée ; `rang` : nombre de matériaux déjà passés à la variante tramée (ils basculent par lots)
let pose = false, rang = 0, force = 0, bouche = false;
const genre = (m: THREE.Material) => (m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
/** Le matériau peut-il suivre la règle ? Lambert, standard ou sans éclairage (camion, clôtures, autocar), opaque, écrit la profondeur, et pas déjà effacé par instance (T251, T256). */
export function admis(m: THREE.Material): boolean {
  if (!genre(m) || m.transparent || !m.depthWrite || m.userData.devant === false) return false;
  const c = m.customProgramCacheKey(); return !c.includes('|efface') && !c.includes('aplati');
}
/** Le matériau porte-t-il la variante tramée à cet instant ? */
export const trame = (m: THREE.Material): boolean => m.userData.trame === true;
function marquer(m: THREE.Material, on: boolean): void { if (trame(m) !== on) { m.userData.trame = on; m.needsUpdate = true; } }
const SUFFIXE = /\|devant1?/g, suffixe = (m: THREE.Material) => (trame(m) ? '|devant1' : '|devant');

// Programmes nés pour un matériau inscrit, dont le jumeau reste à demander : matériau, ses `defines` et sa variante à la naissance
const file: { m: Mat; defines: Record<string, unknown> | undefined; trame: boolean; essais: number }[] = [];
let jumelage = false, neuf = false, attente = 0;
const memes = (a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
function naissance(m: Mat): void {
  if (jumelage || !connus.has(m)) return;
  for (let i = 0; i < file.length; i++) if (file[i].m === m && file[i].trame === trame(m) && memes(file[i].defines, m.defines)) return;
  file.push({ m, defines: m.defines ? { ...m.defines } : undefined, trame: trame(m), essais: 0 }); neuf = true;
}
function accrocher(m: Mat): void {
  if (!m.customProgramCacheKey().includes('|devant')) {
    // `this` : le matériau compilé, qui peut être une copie reprenant ce crochet (photos HD, hd.ts)
    const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
    m.onBeforeCompile = function (this: Mat, sh, r) {
      avant.call(this, sh, r);
      sh.uniforms.uDevantE = ELLIPSE; sh.uniforms.uDevantP = PROF;
      if (trame(this)) sh.fragmentShader = 'uniform vec4 uDevantE; uniform vec3 uDevantP;\n' + sh.fragmentShader.replace('void main() {', 'void main() {' + DEVANT_FRAG);
      naissance(this);
    };
    m.customProgramCacheKey = function (this: Mat) { return cle.call(this) + suffixe(this); };
  } else {
    // copie dont la clé a été figée avec celle de son modèle (hd.ts) : la variante y est relue à chaque demande
    const fixe = m.customProgramCacheKey;
    m.customProgramCacheKey = function (this: Mat) { return fixe.call(this).replace(SUFFIXE, '') + suffixe(this); };
  }
  connus.add(m); inscrits.push(m); m.needsUpdate = true;
  // le nouveau venu prend la variante en cours : les `rang` premiers inscrits sont tramés
  if (pose) { const k = inscrits.length - 1; inscrits[k] = inscrits[rang]; inscrits[rang++] = m; marquer(m, true); } else marquer(m, false);
}
const boite = new THREE.Box3();
function dresse(o: THREE.Mesh): number {
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!;
  if ((o as THREE.InstancedMesh).isInstancedMesh) return b.max.y - b.min.y;
  o.updateWorldMatrix(true, false); boite.copy(b).applyMatrix4(o.matrixWorld); return boite.max.y - boite.min.y;
}
/** Met hors de la règle tout ce que le constructeur `f` ajoute à la scène, pendant sa construction et plus tard (le paquet des
 *  personnes arrive après le départ) : `f` reçoit la scène, vue à travers un relais qui marque ce qu'on lui ajoute. On ne voit
 *  jamais à travers les personnes ni les voitures. */
export function horsDevant<T>(scene: THREE.Scene, f: (scene: THREE.Scene) => T): T {
  const ajouter = (...o: THREE.Object3D[]) => { for (const x of o) x.userData.devant = false; scene.add(...o); return relais; };
  const relais: THREE.Scene = new Proxy(scene, {
    get: (t, k) => { if (k === 'add') return ajouter; const v = Reflect.get(t, k) as unknown; return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v; },
    set: (t, k, v) => Reflect.set(t, k, v),
  });
  return f(relais);
}
/** Inscrit les matériaux du décor sous `racine` (sans effet sur ceux qui le sont déjà) ; rend le nombre de nouveaux venus. */
export function inscrire(racine: THREE.Object3D): number {
  let n = 0;
  const voir = (o: THREE.Object3D) => {
    if (o.userData.devant === false) return;
    const me = o as THREE.Mesh;
    if (me.isMesh && me.geometry) for (const m of Array.isArray(me.material) ? me.material : [me.material]) {
      if (!m || connus.has(m) || !admis(m) || !(dresse(me) > DEVANT.plat)) continue;
      accrocher(m); n++;
    }
    for (let i = 0; i < o.children.length; i++) voir(o.children[i]);
  };
  voir(racine);
  return n;
}
/** Une copie d'un matériau inscrit, posée en cours de route (photos HD), suit la même règle. */
export function suivre(m: THREE.Material): void { if (!connus.has(m) && admis(m) && m.customProgramCacheKey().includes('|devant')) accrocher(m); }
/** Le matériau suit-il la règle ? */
export const tramable = (m: THREE.Material): boolean => connus.has(m);
/** Le temps de `f`, tous les inscrits portent la variante tramée (ou l'ordinaire) : compilation et image forcée du chargement. */
export function avecTrame<T>(on: boolean, f: () => T): T {
  const avant = inscrits.map(trame);
  inscrits.forEach(m => marquer(m, on));
  try { return f(); } finally { inscrits.forEach((m, i) => marquer(m, avant[i])); }
}

const ESSAIS = 40, PATIENCE = 15, parMat = new Map<THREE.Material, THREE.Mesh[]>(), sorte = (o: THREE.Mesh) => { const im = o as THREE.InstancedMesh, g = o.geometry;
  return [!!im.isInstancedMesh, !!im.instanceColor, g.attributes.color?.itemSize, !!g.attributes.tangent, Object.keys(g.morphAttributes).length, o.receiveShadow].join(); };
/** À chaque image : demande le jumeau (l'autre variante, mêmes `defines`) des programmes nés depuis la dernière fois, et les deux
 *  variantes pour chaque sorte de maillage qui porte le matériau, pendant `budget` ms au plus (un au moins). Un matériau qu'aucun maillage de la scène
 *  ne porte encore (photos en cours de pose, zone en chantier) attend : un essai toutes les `PATIENCE` images, `ESSAIS` au plus.
 *  Rien quand la file est vide. */
export function jumeler(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, budget = 3): number {
  if (!file.length || (!neuf && ++attente % PATIENCE !== 0)) return 0;
  const t0 = performance.now(); let faits = 0; neuf = false;
  parMat.clear(); for (let i = 0; i < file.length; i++) parMat.set(file[i].m, []);
  scene.traverse(o => { const me = o as THREE.Mesh, l = me.isMesh && !Array.isArray(me.material) ? parMat.get(me.material) : undefined; if (!l) return;
    const s = sorte(me); for (let i = 0; i < l.length; i++) if (sorte(l[i]) === s) return; l.push(me); });
  jumelage = true;
  try {
    for (let i = 0; i < file.length && (faits === 0 || performance.now() - t0 < budget);) {
      const e = file[i], l = parMat.get(e.m)!;
      if (!l.length) { if (++e.essais > ESSAIS) file.splice(i, 1); else i++; continue; }
      const m = e.m, d = m.defines, t = trame(m);
      // les deux variantes, pour chaque sorte de maillage : le programme né ne l'a été que pour l'une d'elles
      m.defines = e.defines;
      try { for (let v = 0; v < 2; v++) { m.userData.trame = v === 0 ? !e.trame : e.trame; for (let k = 0; k < l.length; k++) renderer.compile(l[k], camera, scene); } }
      finally { m.defines = d; m.userData.trame = t; m.needsUpdate = true; }
      file.splice(i, 1); faits++;
    }
    // ce qui reste faute de temps repasse à l'image suivante ; ce qui attend un maillage, plus tard
    for (let i = 0; i < file.length; i++) if (file[i].essais === 0) neuf = true;
  } finally { jumelage = false; parMat.clear(); }
  return faits;
}

const LISTES: (readonly SolidShape[])[] = [];
const centre = new THREE.Vector3(), CAM: P3 = { x: 0, y: 0, z: 0 }, SUJ: P3 = { x: 0, y: 0, z: 0 }, CORPS: [number, number] = [0.3, 0.3];
/** À chaque image, caméra posée et tournée : décide si la vue est bouchée, fait monter ou descendre la trame, bascule les
 *  matériaux (par lots de `parImage`) et vise l'ellipse. `largeur`, `hauteur` : le tampon de dessin, en pixels. */
export function regarderDevant(camera: THREE.PerspectiveCamera, dt: number, largeur: number, hauteur: number): void {
  const s = sujetVise(), zones = zonesOuvertes();
  LISTES.length = 0; LISTES.push(SOLIDS); for (let i = 0; i < zones.length; i++) LISTES.push(zones[i].solides);
  CAM.x = camera.position.x; CAM.y = -camera.position.z; CAM.z = camera.position.y; SUJ.x = s.sujet.x; SUJ.y = -s.sujet.z; SUJ.z = s.sujet.y; CORPS[0] = s.corps.x; CORPS[1] = s.corps.y;
  bouche = s.sujet.w > 0 && (dehors(CAM, SUJ, bouche) || obstrue(CAM, SUJ, CORPS, LISTES, bouche));
  force = fondre(force, bouche, dt); pose = bouche || force > 0;
  // bascule par lots : `rang` avance vers tous (tramés) ou recule vers zéro
  for (let k = 0; k < DEVANT.parImage && (pose ? rang < inscrits.length : rang > 0); k++) { if (pose) marquer(inscrits[rang++], true); else marquer(inscrits[--rang], false); }
  if (!pose) { PROF.value.z = 0; return; }
  const auto = CORPS[1] > 1, hc = auto ? DEVANT.tailleAuto : DEVANT.centre;
  camera.updateMatrixWorld(); centre.set(s.sujet.x, s.sujet.y + hc, s.sujet.z).applyMatrix4(camera.matrixWorldInverse);
  const d = -centre.z; if (d < 0.3) { PROF.value.z = 0; return; }
  const e = camera.projectionMatrix.elements, ppm = e[5] * 0.5 * hauteur / d;
  ELLIPSE.value.set((e[0] * centre.x / d * 0.5 + 0.5) * largeur, (e[5] * centre.y / d * 0.5 + 0.5) * hauteur, 1 / ((DEVANT.rx + (auto ? Math.max(CORPS[0], CORPS[1] * 0.6) : CORPS[0])) * ppm), 1 / ((DEVANT.ry + hc) * ppm));
  PROF.value.set(d - CORPS[1] * DEVANT.dos, 1 / DEVANT.fin, force);
}
/** Pour les tests et les sondes. */
export function etatDevant(): { bouche: boolean; force: number; pose: boolean; trames: number; inscrits: number; file: number } {
  return { bouche, force, pose, trames: rang, inscrits: inscrits.length, file: file.length };
}
