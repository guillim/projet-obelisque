// Décor provisoire de l'Assaut (aplats des boîtes de la carte), le temps que client/src/assaut/decor arrive.
import * as THREE from 'three';
import { BOITES, EMPRISE } from '@shared/assaut/carte';
import type { Matiere } from '@shared/assaut/types';

const TEINTES: Record<Matiere, number> = { pierre: 0xbfae8e, bois: 0x8a6134, metal: 0x707880, sable: 0xc7b083, toile: 0x7d8a6a, bronze: 0x4f6a58 };

export interface Decor { groupe: THREE.Object3D; installer(scene: THREE.Scene): void; pas(dt: number, cam: THREE.Camera): void; liberer(): void }
export async function creerDecor(_r: THREE.WebGLRenderer): Promise<Decor> {
  const groupe = new THREE.Group(), cube = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshLambertMaterial();
  const boites = new THREE.InstancedMesh(cube, mat, BOITES.length), m = new THREE.Matrix4(), c = new THREE.Color();
  BOITES.forEach((b, i) => {
    m.makeScale(b.x1 - b.x0, b.z1 - b.z0, b.y1 - b.y0).setPosition((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, -(b.y0 + b.y1) / 2);
    boites.setMatrixAt(i, m); boites.setColorAt(i, c.setHex(TEINTES[b.matiere]).multiplyScalar(0.85 + (i % 5) * 0.06));
  });
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(EMPRISE.x1 - EMPRISE.x0, EMPRISE.y1 - EMPRISE.y0).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9d9384 }));
  sol.position.set((EMPRISE.x0 + EMPRISE.x1) / 2, 0, -(EMPRISE.y0 + EMPRISE.y1) / 2);
  groupe.add(boites, sol);
  const ciel = new THREE.Color(0x9cc3e4), hemi = new THREE.HemisphereLight(0xdfeaff, 0x6a5c48, 1.6), soleil = new THREE.DirectionalLight(0xfff0d8, 1.7);
  soleil.position.set(30, 60, 20); groupe.add(hemi, soleil);
  return {
    groupe, installer(scene) { scene.background = ciel; }, pas() {},
    liberer() { cube.dispose(); mat.dispose(); boites.dispose(); sol.geometry.dispose(); (sol.material as THREE.Material).dispose(); },
  };
}
