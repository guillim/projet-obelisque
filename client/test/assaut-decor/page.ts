// Page d'essai du décor de l'Assaut (T1433) : servie par `npx vite`, jamais construite. Pilotée par vues.mjs.
import * as THREE from 'three';
import { creerDecor } from '../../src/assaut/decor/index';
import { GLSL_IMAGE, IMAGE, SORTIE_IMAGE } from '../../src/assaut/image';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 400), t0 = performance.now(), D = await creerDecor(r), creation = performance.now() - t0;
D.installer(scene);
// deux silhouettes de soldat, pour juger s'ils se détachent du fond
const corps = (c: number): THREE.Group => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, IMAGE); sh.fragmentShader = sh.fragmentShader.replace('void main() {', GLSL_IMAGE + '\nvoid main() {').replace('#include <tonemapping_fragment>', SORTIE_IMAGE).replace('#include <colorspace_fragment>', ''); }; const a = (w: number, h: number, d: number, x: number, y: number, z: number): void => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(w, h, 6, 12), m); o.position.set(x, y, z); o.scale.z = d; g.add(o); }; a(0.2, 0.36, 0.7, 0, 1.2, 0); a(0.085, 0.66, 1, -0.11, 0.42, 0); a(0.085, 0.66, 1, 0.11, 0.42, 0); a(0.11, 0.05, 1, 0, 1.64, 0); a(0.055, 0.45, 1, -0.27, 1.15, 0.05); a(0.055, 0.45, 1, 0.27, 1.15, 0.05); return g; };
const gens = [corps(0x4a5138), corps(0x2d3644)]; scene.add(...gens);
Object.assign(window, {
  creation,
  // x, y, z du jeu, cap et site en degrés
  vue(x: number, y: number, z: number, cap: number, site: number, qui: [number, number, number][] = [], champ = 50) {
    const a = cap * Math.PI / 180, s = site * Math.PI / 180; cam.fov = champ; cam.updateProjectionMatrix(); cam.position.set(x, z, -y); cam.lookAt(x + Math.cos(a) * Math.cos(s), z + Math.sin(s), -y - Math.sin(a) * Math.cos(s));
    gens.forEach((g, i) => { const q = qui[i]; g.visible = !!q; if (q) g.position.set(q[0], q[2], -q[1]); });
    D.pas(0.9, cam); r.render(scene, cam);
    return { appels: r.info.render.calls, triangles: r.info.render.triangles, programmes: r.info.programs!.length, blocs: D.groupe.children.filter(o => o.visible && o.userData.bloc).map(o => o.userData.bloc as string) };
  },
  pret: true,
});
