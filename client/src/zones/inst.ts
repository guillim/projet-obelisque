// T192 (docs/domaines/zones.md) : copies instanciées d'un paquet de zone. Un modèle est soit un arbre de la place (`arbre` :
// bois, voûte, image et écran de T141, niveaux par la distance ; `arbre-loin` : l'image entière de T210 seule), soit un maillage
// `modele` du paquet. Toujours les géométries et matériaux de la place, sur la même forme de dessin (instances, couleur par
// instance) : aucun programme de plus. Un appel de dessin par genre et par niveau ; les images lointaines ont un maillage par
// entrée du paquet (tri hors champ par région).
import * as THREE from 'three';
import { POSE, type InstZone } from './paquet';
import { partPortee } from './recul';

/** Seuils (m) entre les niveaux d'un arbre, et la marge de part et d'autre : détaillé ; bois léger et image ; image lointaine et
 *  bois léger ; image lointaine seule. */
export const NIVEAUX = [40, 90, 150] as const, MARGES = [2, 3, 3] as const;
export function niveauArbre(d: number, avant: number): number {
  let n = avant;
  while (n < 3 && d > NIVEAUX[n] + MARGES[n]) n++;
  while (n > 0 && d < NIVEAUX[n - 1] - MARGES[n - 1]) n--;
  return n;
}

/** T271 (B579) : niveau d'une copie d'un modèle du paquet, `seuils` croissants (m), 2 m de marge de part et d'autre. */
export const MARGE_MODELE = 2;
export function niveauModele(d: number, avant: number, seuils: readonly number[]): number {
  let n = avant;
  while (n < seuils.length && d > seuils[n] + MARGE_MODELE) n++;
  while (n > 0 && d < seuils[n - 1] - MARGE_MODELE) n--;
  return n;
}

/** Premier maillage instancié de la place dont le matériau porte ce nom : la forme de dessin qu'un modèle du paquet doit suivre. */
export function gabaritInstance(scene: THREE.Scene, mat: string): THREE.InstancedMesh | null {
  let g: THREE.InstancedMesh | null = null;
  scene.traverse(o => { const w = o as THREE.InstancedMesh; if (!g && w.isInstancedMesh && !Array.isArray(w.material) && w.material.name === mat && !o.name.startsWith('zone-')) g = w; });
  return g;
}

/** Ce que la place dit de ses arbres (posé par decor/arbres.ts sur `t36-bois`) : ce fichier n'importe pas le décor. */
export interface ModeleArbre { pied: (sc: number) => number; carreau: () => THREE.BufferGeometry; massif: (m: THREE.Matrix4, x: number, y: number, hs: number, hx: number) => THREE.Matrix4 }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), C2 = new THREE.Color(), BLANC = new THREE.Color(1, 1, 1);
function matrice(p: Float32Array, i: number, bas: number, large = 1, part = 1): THREE.Matrix4 {
  const k = i * POSE, s = p[k + 4] * part;
  return M.compose(P.set(p[k], p[k + 1] + bas, p[k + 2]), Q.setFromAxisAngle(Y, p[k + 3]), S.set(s * large, s, s * large));
}
/** T825 : l'arbre penche autour de son pied (hauteur `y0`), de `kx`, `kz` mètres par mètre de haut ; le tronc, le houppier et ses images lointaines du même angle. */
export function pencher(m: THREE.Matrix4, y0: number, kx: number, kz: number): THREE.Matrix4 {
  const e = m.elements; for (let c = 0; c < 16; c += 4) { const h = c === 12 ? e[13] - y0 : e[c + 1]; e[c] += kx * h; e[c + 2] += kz * h; }
  return m;
}
/** Sphère englobante posée à la main : les images sont placées par leur shader, three.js ne la trouverait pas seul. */
function englober(w: THREE.InstancedMesh, pts: ArrayLike<number>, n: number): void {
  const s = w.boundingSphere ??= new THREE.Sphere(); let x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) { x += pts[i * 3]; y += pts[i * 3 + 1]; z += pts[i * 3 + 2]; }
  s.center.set(x / (n || 1), y / (n || 1), z / (n || 1)); let r = 0;
  for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(pts[i * 3] - s.center.x, pts[i * 3 + 1] - s.center.y, pts[i * 3 + 2] - s.center.z));
  s.radius = r + 20;
  const b = w.boundingBox ??= new THREE.Box3(); b.makeEmpty(); for (let i = 0; i < n; i++) b.expandByPoint(P.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])); b.expandByScalar(8);
}
const BM = new THREE.Box3(), SM = new THREE.Sphere();
/** T826 : un modèle posé une seule fois peut être un monument (134 m de long) : sa vraie boîte s'ajoute aux 8 m autour de son pied, sinon il
 *  disparaissait dès que ce pied sortait du champ. T1285 : de même pour toutes les copies d'un grand modèle (un îlot fait 42 m sur 26). */
function vraieBoite(w: THREE.InstancedMesh): void {
  const g = w.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!, grand = Math.max(-b.min.x, -b.min.y, -b.min.z, b.max.x, b.max.y, b.max.z) > 8; if (!w.count || w.count > 1 && !grand) return;
  for (let i = 0; i < w.count; i++) { w.getMatrixAt(i, M); w.boundingBox!.union(BM.copy(b).applyMatrix4(M)); }
  w.boundingSphere!.union(w.boundingBox!.getBoundingSphere(SM));
}
const AV = new THREE.Vector3();
/** T271 (B571) : la boîte est tout entière derrière le plan de la caméra, de plus de 2 m. La sphère de three.js garde un maillage de
 *  280 m posé derrière la caméra ; ce plan-là, à 40° au moins du bord du champ, ne coupe rien de visible même une image en retard. */
export function derriere(cam: THREE.Camera, b: THREE.Box3 | null): boolean {
  if (!b || b.isEmpty()) return false;
  const e = cam.matrixWorld.elements; AV.set(-e[8], -e[9], -e[10]);
  const d = (AV.x > 0 ? b.max.x : b.min.x) * AV.x + (AV.y > 0 ? b.max.y : b.min.y) * AV.y + (AV.z > 0 ? b.max.z : b.min.z) * AV.z;
  return d - (e[12] * AV.x + e[13] * AV.y + e[14] * AV.z) < -2;
}

/** T706 : la boîte est tout entière hors du champ, à gauche ou à droite, de plus de 2 m. La sphère de three.js, 130 m autour d'une rue,
 *  gardait les treize maillages d'une rue qu'aucun pixel ne montre. La caméra doit être celle de l'image : `cadrerZones`, juste avant le tracé.
 *  T1283 : `v`, au-dessus ou au-dessous du champ, pour une caméra en hauteur qui plonge. */
export function horsChamp(cam: THREE.PerspectiveCamera, b: THREE.Box3 | null, v = false): boolean {
  if (!b || b.isEmpty()) return false;
  const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements, c = v ? 4 : 0, t = 1 / p[v ? 5 : 0], n = Math.hypot(1, t); if (p[v ? 9 : 8] !== 0) return false;
  for (let s = -1; s < 2; s += 2) {
    AV.set(s * e[c] - t * e[8], s * e[c + 1] - t * e[9], s * e[c + 2] - t * e[10]);
    const d = (AV.x > 0 ? b.max.x : b.min.x) * AV.x + (AV.y > 0 ? b.max.y : b.min.y) * AV.y + (AV.z > 0 ? b.max.z : b.min.z) * AV.z;
    if (d - (e[12] * AV.x + e[13] * AV.y + e[14] * AV.z) < -2 * n) return true;
  }
  return false;
}

/** T283 : clarté d'une copie tirée de sa place entre `t[0]` et `t[1]`, un peu plus chaude ou plus froide : deux troncs voisins ne
 *  sont plus de la même écorce. */
function ton(x: number, z: number, t: readonly [number, number]): THREE.Color {
  const u = Math.abs(Math.sin(x * 12.9898 - z * 78.233) * 43758.5453) % 1, v = Math.abs(Math.sin(x * 39.346 + z * 11.135) * 24634.6345) % 1, k = t[0] + (t[1] - t[0]) * u * u;
  return C.setRGB(k * (1.08 - 0.16 * v), k, k * (0.84 + 0.32 * v));
}

export interface Copies {
  mailles: THREE.InstancedMesh[];
  /** Géométries créées ici (celles de la place ne sont jamais libérées). */ geometries: THREE.BufferGeometry[];
  /** Range les arbres par niveau autour de mon joueur (sim) ; ne refait rien tant qu'il n'a pas bougé de 4 m. */ maj(x: number, y: number): void;
  /** T1111 : la copie `i` du lot `lot` (rang dans `inst`) sort du dessin, un modèle détaillé la remplace ; effet au prochain `ranger`, qui ne refait que les lots touchés. */ cacher(lot: number, i: number, oui: boolean): void; ranger(): void;
  /** Copies du lot dessinées avec le modèle le plus fin. */ proches(lot: number): number;
}

/** Copie d'un maillage de la place sur une autre géométrie ou le même matériau, pour `n` instances. */
function copie(g: THREE.InstancedMesh, n: number, nom: string, geo = g.geometry, mat = g.material, couleur = true): THREE.InstancedMesh {
  const w = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); w.name = nom; w.renderOrder = g.renderOrder;
  w.castShadow = g.castShadow; w.receiveShadow = g.receiveShadow; w.matrixAutoUpdate = false; w.visible = false;
  if (couleur) w.setColorAt(0, BLANC);
  return w;
}

/** `modeles` : géométries et matériaux des maillages `modele` du paquet ; `materiau` : matériau par nom (dérivé ou de la place). */
export function monterCopies(scene: THREE.Scene, zone: string, inst: readonly InstZone[], modeles: Map<string, { geo: THREE.BufferGeometry; mat: string; ordre: number; ombre: boolean }>, materiau: (nom: string) => THREE.Material | null, base: (nom: string) => string): Copies {
  const mailles: THREE.InstancedMesh[] = [], geometries: THREE.BufferGeometry[] = [];
  const hub = (n: string) => (scene.getObjectByName(n) as THREE.InstancedMesh | undefined) ?? null;
  const arbres: InstZone[] = [], loin: InstZone[] = [], rangers: ((x: number, y: number) => void)[] = [];
  let rx = 1e9, ry = 1e9;
  const lots: { cachees: Uint8Array; w: THREE.InstancedMesh; ranger: (x: number, y: number) => void }[] = [], sales = new Set<number>();
  const echange = {
    cacher: (lot: number, i: number, oui: boolean) => { lots[lot].cachees[i] = +oui; sales.add(lot); },
    ranger: () => { for (const k of sales) lots[k].ranger(rx, ry); sales.clear(); },
    proches: (lot: number) => lots[lot].w.count,
  };
  const majModeles = (x: number, y: number) => { if (!rangers.length || Math.hypot(x - rx, y - ry) < 4) return; rx = x; ry = y; for (const f of rangers) f(x, y); };
  for (const [rang, d] of inst.entries()) {
    if (d.modele === 'arbre') arbres.push(d); else if (d.modele === 'arbre-loin') loin.push(d);
    else {
      // un maillage par niveau ; sans niveaux, un seul, rangé une fois pour toutes
      // T283 : un dernier niveau sans modèle est la portée des copies : elles rétrécissent vers leur pied sur son dernier cinquième
      const dernier = d.niveaux[d.niveaux.length - 1], portee = dernier && dernier[0] === '' ? dernier[1] : 0, etages = portee ? d.niveaux.slice(0, -1) : d.niveaux;
      const n = d.poses.length / POSE, seuils = etages.map(v => v[1]), ws = [d.modele, ...etages.map(v => v[0])].map((nm, k) => {
        const m = modeles.get(nm)!, nom = d.mat ?? m.mat, g = gabaritInstance(scene, base(nom)), mat = materiau(nom);
        if (!g || !mat) throw new Error(`matériau sans forme instanciée dans la place : ${nom}`);
        const w = copie(g, n, `zone-${zone}-${d.nom}${k ? '-' + k : ''}`, m.geo, mat, !!g.instanceColor);
        w.receiveShadow = d.ombre || m.ombre; w.renderOrder = m.ordre; w.castShadow = false; mailles.push(w);
        return { w, pts: new Float32Array(n * 3), n: 0 };
      });
      const niv = new Uint8Array(n).fill(seuils.length), cachees = new Uint8Array(n), ranger = (x: number, y: number) => {
        for (const f of ws) f.n = 0;
        for (let i = 0; i < n; i++) {
          if (cachees[i]) continue;
          const k = i * POSE, dist = Math.hypot(d.poses[k] - x, -d.poses[k + 2] - y), f = ws[niv[i] = niveauModele(dist, niv[i], seuils)], part = portee ? partPortee(dist, portee) : 1;
          if (part <= 0) continue;
          f.w.setMatrixAt(f.n, matrice(d.poses, i, 0, 1, part)); if (f.w.instanceColor) f.w.setColorAt(f.n, d.tons ? ton(d.poses[k], d.poses[k + 2], d.tons) : BLANC); f.pts.set(d.poses.subarray(k, k + 3), f.n++ * 3);
        }
        for (const f of ws) { f.w.count = f.n; f.w.instanceMatrix.needsUpdate = true; if (f.w.instanceColor) f.w.instanceColor.needsUpdate = true; englober(f.w, f.pts, f.n); vraieBoite(f.w); }
      };
      lots[rang] = { cachees, w: ws[0].w, ranger };
      // T320 : un lot qui n'a qu'une portée (les statues) se range aussi quand le joueur marche ; rangé une fois depuis (0, 0), il restait vide
      if (seuils.length || portee) rangers.push(ranger); else ranger(0, 0);
    }
  }
  if (!arbres.length && !loin.length) return { mailles, geometries, maj: majModeles, ...echange };

  // --- arbres ---
  const image = hub('t141-cartes'), ecran = hub('t212-ecrans'), voute = hub('t250-voute');
  const besoin = (n: string) => { const g = hub(n); if (!g) throw new Error(`arbre de la place absent : ${n}`); return g; };
  const bois = besoin('t36-bois'), boisLoin = besoin('t36-bois-loin');
  const modele = bois.userData.arbre as ModeleArbre;
  let carreau: THREE.BufferGeometry | null = null;
  if (image) geometries.push(carreau = modele.carreau());
  /** Une famille d'instances remplie à chaque rangement. */
  const famille = (g: THREE.InstancedMesh | null, n: number, nom: string, geo?: THREE.BufferGeometry) => {
    if (!g) return null;
    const w = copie(g, n, `zone-${zone}-${nom}`, geo ?? g.geometry), pts = new Float32Array(Math.max(1, n) * 3); w.count = 0; mailles.push(w);
    return { w, pts, n: 0 };
  };
  type Famille = NonNullable<ReturnType<typeof famille>>;
  const ajouter = (f: Famille | null, m: THREE.Matrix4, c: THREE.Color) => {
    if (!f) return;
    f.w.setMatrixAt(f.n, m); f.w.setColorAt(f.n, c); f.pts.set([m.elements[12], m.elements[13], m.elements[14]], f.n * 3); f.n++;
  };
  const clore = (f: Famille | null) => { if (!f) return; f.w.count = f.n; f.w.instanceMatrix.needsUpdate = true; f.w.instanceColor!.needsUpdate = true; englober(f.w, f.pts, f.n); };
  const total = arbres.reduce((n, d) => n + d.poses.length / POSE, 0);
  const pres = total ? [famille(bois, total, 'bois'), famille(voute, total, 'voute'), ...image ? [famille(image, total, 'images')] : [famille(hub('t36-couronnes'), total, 'couronnes'), famille(hub('t80-cartes'), total, 'feuilles')]] : [];
  const legers = total ? famille(boisLoin, total, 'bois-loin') : null;
  // les écrans opaques suivent les images, mêmes tampons (comme sur la place)
  const images = image && pres[2] ? pres[2] : null;
  let ecrans: THREE.InstancedMesh | null = null;
  if (images && ecran) { ecrans = copie(ecran, total, `zone-${zone}-ecrans`, ecran.geometry, ecran.material, false); ecrans.instanceMatrix = images.w.instanceMatrix; ecrans.instanceColor = images.w.instanceColor; ecrans.count = 0; mailles.push(ecrans); }
  const lointains = image ?? hub('t36-couronnes-loin');
  /** Teinte et clarté tirées de la place de l'arbre, comme sur la place. */
  const tirer = (x: number, z: number) => { const u = Math.abs(Math.sin(x * 12.9898 - z * 78.233) * 43758.5453) % 1; return { u, cl: 0.83 + 0.38 * u }; };
  const regions = [...arbres, ...loin].map(d => ({ d, proche: d.modele === 'arbre', f: famille(lointains, d.poses.length / POSE, d.nom, carreau ?? undefined), niv: new Uint8Array(d.poses.length / POSE).fill(3) }));
  let ax = 1e9, ay = 1e9;
  const maj = (x: number, y: number) => {
    majModeles(x, y);
    if (Math.hypot(x - ax, y - ay) < 4) return; ax = x; ay = y;
    for (const f of [...pres, legers]) if (f) f.n = 0;
    for (const r of regions) {
      const p = r.d.poses, large = r.d.large ?? 1, tv = r.d.teinte?.voute, tb = r.d.teinte?.bois; if (r.f) r.f.n = 0;
      for (let i = 0; i < r.niv.length; i++) {
        const k = i * POSE, px = p[k], pz = p[k + 2], n = r.niv[i] = r.proche ? niveauArbre(Math.hypot(px - x, -pz - y), r.niv[i]) : 3;
        const { u, cl } = tirer(px, pz), f = (r.d.penche ?? 0) * u, kx = f * Math.cos(p[k + 3] * 5), kz = f * Math.sin(p[k + 3] * 5), y0 = p[k + 1];
        C.setRGB((0.84 + 0.3 * u) * cl, (0.9 + 0.18 * u) * cl, (0.7 + 0.5 * u) * cl);
        const feuil = pencher(matrice(p, i, modele.pied(p[k + 4]), large), y0, kx, kz);
        // T282 : le dessous du houppier (famille 1) prend la teinte du lot
        if (n === 0) for (let j = 1; j < pres.length; j++) { if (j !== 2 || !images) ajouter(pres[j], feuil, j === 1 && tv ? C2.setRGB(C.r * tv[0], C.g * tv[1], C.b * tv[2]) : C); }
        if (n <= 1 && images) ajouter(images, feuil, C);
        // sans les images (?feuilles=0), les couronnes pleines restent jusqu'au niveau lointain
        if (n === 1 && !images) ajouter(pres[2] ?? null, feuil, C);
        if (n >= 2) ajouter(r.f, image ? pencher(modele.massif(M, px, -pz, p[k + 4], p[k + 4] * large).setPosition(px, y0 + modele.pied(p[k + 4]), pz), y0, kx, kz) : feuil, C);
        if (n <= 2 && r.proche) { C.setScalar(0.82 + 0.3 * u); if (tb) C.setRGB(C.r * tb[0], C.g * tb[1], C.b * tb[2]); ajouter(n === 0 ? pres[0] : legers, pencher(matrice(p, i, 0, large), y0, kx, kz), C); }
      }
      clore(r.f);
    }
    for (const f of [...pres, legers]) clore(f);
    if (ecrans && images) { ecrans.count = images.w.count; ecrans.boundingSphere = images.w.boundingSphere; ecrans.boundingBox = images.w.boundingBox; }
  };
  return { mailles, geometries, maj, ...echange };
}
