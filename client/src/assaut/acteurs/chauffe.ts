// Mise en chauffe (T1434) : tous les programmes compilés sans bloquer, puis tout dessiné une fois dans un seul point de l'écran, pour que
// géométries et textures soient sur la carte avant la première manche. Le brouillard compte dans le programme : la scène du jeu doit avoir un `THREE.Fog`.
import * as THREE from 'three';
import type { Main } from './main';
import type { Objets } from './objets';
import type { Ombres } from './ombres';
import type { Soldats } from './soldats';

export async function chauffer(r: THREE.WebGLRenderer, groupe: THREE.Group, main: Main, soldats: Soldats, objets: Objets, ombres: Ombres, effets: readonly THREE.Mesh[]): Promise<void> {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.05, 200); scene.fog = new THREE.Fog(0xffffff, 50, 200); cam.add(main.groupe); scene.add(groupe, cam);
  soldats.tout(true); main.montrerTout(true); objets.poser(0, 'assaut'); objets.mesh.visible = ombres.mesh.visible = true; for (const m of effets) { m.visible = true; const g = m.geometry as THREE.InstancedBufferGeometry; if (!g.instanceCount) g.instanceCount = 1; }
  await r.compileAsync(scene, cam);
  const z = new THREE.Vector4(), v = new THREE.Vector4(), ciseaux = r.getScissorTest(), net = r.autoClear; r.getScissor(z); r.getViewport(v);
  r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.setViewport(0, 0, 1, 1); r.autoClear = false; ombres.chauffer(r); r.render(scene, cam); r.setScissorTest(ciseaux); r.setScissor(z); r.setViewport(v); r.autoClear = net;
  soldats.tout(false); main.montrerTout(false); objets.poser(0, null); ombres.mesh.visible = false; for (const m of effets) m.visible = false;
  scene.remove(groupe); cam.remove(main.groupe);
}
