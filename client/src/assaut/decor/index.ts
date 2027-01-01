// L'Assaut (T1433) : le décor de la cour. Tout vient d'un paquet cuit par tools/assaut/faire.mjs depuis les boîtes de shared/assaut/carte.ts ;
// repère du jeu (x, y, z) dessiné en (x, z, -y). Contrat : docs/domaines/jeu/assaut-decor.md.
import * as THREE from 'three';
import { charger, type Paquet } from './lecture';
import { matiere, uniformes, type Uniformes } from './matiere';
import { preparer, souffler } from './textures';
import { monter, rangDe, sousGalerie, type Bloc } from './blocs';
import { ciel, poussiere } from './ciel';

export interface Decor { groupe: THREE.Group; installer(scene: THREE.Scene): void; pas(dt: number, cam: THREE.Camera): void; liberer(): void }
/** Au-dessus de cette hauteur ou hors de la carte, la liste cuite ne vaut plus : seul le champ trie (mort, plan de fin). */
const PLAFOND = 5.6;

/** Part de soleil (0 à 1) à un endroit du jeu : pour assombrir un personnage à l'ombre. */
function soleilEn(P: Paquet, x: number, y: number, z: number): number {
  const [nx, ny, x0, y0] = P.t.grille, n = z < 1 ? 0 : z < 2 ? 1 : z < 3.3 ? 2 : 3, a = Math.min(Math.max(x - x0 - 0.5, 0), nx - 1.001), b = Math.min(Math.max(y - y0 - 0.5, 0), ny - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = n * nx * ny + j * nx + i, G = P.soleil;
  return ((G[o] * (1 - u) + G[o + 1] * u) * (1 - v) + (G[o + nx] * (1 - u) + G[o + nx + 1] * u) * v) / 255;
}
export async function creerDecor(renderer: THREE.WebGLRenderer): Promise<Decor> {
  const P = await charger(), T = await preparer(P), u: Uniformes = { ...uniformes(P.t), uTex: { value: T.tableau }, uSol: { value: T.soleil }, uReb: { value: T.rebond } };
  const mur = matiere(u, false), pochoir = matiere(u, true); let blocs: Bloc[] = await monter(P, mur, pochoir);
  const voute = ciel(u, T.nuages), grains = poussiere(u, P.t, P.soleil), groupe = new THREE.Group(); groupe.name = 'assaut-decor'; groupe.matrixAutoUpdate = false;
  groupe.add(...blocs.map(b => b.mesh), voute, grains.points);
  groupe.userData.soleil = (x: number, y: number, z: number): number => soleilEn(P, x, y, z);
  for (const t of [T.tableau, T.rebond, T.soleil, T.nuages]) { renderer.initTexture(t); await souffler(); }
  await renderer.compileAsync(groupe, new THREE.PerspectiveCamera());

  const lumieres: THREE.Object3D[] = [], L = P.t.lumiere, [CASE, NX, NY, X0, Y0] = P.t.cases, cone = new THREE.Frustum(), M = new THREE.Matrix4(), ou = new THREE.Vector3(); let lieu: THREE.Scene | null = null, temps = 0, galerie = false;
  const taille = new THREE.Vector2(), pixels = (grains.points.material as THREE.ShaderMaterial).uniforms.uPixels;
  return {
    groupe,
    installer(scene) {
      const h = L.horizon; lieu = scene; scene.background = new THREE.Color(h[0] * 0.5, h[1] * 0.5, h[2] * 0.5); scene.environment = null; scene.fog = new THREE.Fog(new THREE.Color(h[0] * 0.78, h[1] * 0.78, h[2] * 0.78), 6, 205);
      // three divise l'éclat d'une lumière par π : les personnages reçoivent le même soleil que les murs
      const s = new THREE.DirectionalLight(new THREE.Color(...L.eclat), Math.PI), [x, y, z] = L.soleil; s.position.set(x, z, -y).multiplyScalar(50); s.matrixAutoUpdate = true;
      lumieres.push(s, s.target, new THREE.HemisphereLight(new THREE.Color(0.5, 0.56, 0.68), new THREE.Color(0.46, 0.38, 0.28), Math.PI * 0.95)); scene.add(...lumieres, groupe);
    },
    pas(dt, cam) {
      temps += dt; u.uTemps.value = temps; cam.updateMatrixWorld(); ou.setFromMatrixPosition(cam.matrixWorld); cone.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      pixels.value = renderer.getDrawingBufferSize(taille).y;
      // vu d'en haut, l'air est plus clair : la cour entière reste lisible
      u.uBrume.value = 0.0042 / (1 + Math.max(ou.y - 8, 0) * 0.08);
      const i = Math.floor((ou.x - X0) / CASE), j = Math.floor((-ou.z - Y0) / CASE), v = ou.y > PLAFOND || i < 0 || j < 0 || i >= NX || j >= NY ? 0xffffffff : P.vis[j * NX + i];
      galerie = sousGalerie(ou.x, -ou.z, galerie);
      for (const b of blocs) {
        b.mesh.visible = (v >>> b.bit & 1) === 1 && cone.intersectsBox(b.boite);
        const r = rangDe(b.boite.distanceToPoint(ou), galerie, b.rang);
        if (r !== b.rang) { b.rang = r; b.mesh.geometry.setDrawRange(0, b.fins[r]); }
      }
    },
    liberer() {
      groupe.removeFromParent(); for (const l of lumieres) { l.removeFromParent(); if (l instanceof THREE.Light) l.dispose(); }
      for (const b of blocs) b.mesh.geometry.dispose(); blocs = [];
      voute.geometry.dispose(); (voute.material as THREE.Material).dispose(); mur.dispose(); pochoir.dispose(); grains.liberer(); T.liberer();
      if (lieu) { lieu.background = null; lieu.fog = null; lieu = null; }
    },
  };
}
