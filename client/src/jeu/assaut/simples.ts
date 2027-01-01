// Dessin provisoire (aplats des boîtes, gélules pour les soldats), le temps que les vrais modules arrivent.
import * as THREE from 'three';
import { BOITES, EMPRISE } from '@shared/assaut/carte';
import type { EtatPartie, Evenement, Matiere } from '@shared/assaut/types';

const TEINTES: Record<Matiere, number> = { pierre: 0xbfae8e, bois: 0x8a6134, metal: 0x707880, sable: 0xc7b083, toile: 0x7d8a6a, bronze: 0x4f6a58 };

export interface Acteurs {
  groupe: THREE.Object3D; enMain: THREE.Object3D;
  pas(dt: number, etat: EtatPartie, evenements: readonly Evenement[], moi: number, cam: THREE.Camera): void;
  vider(): void; liberer(): void;
}
export interface Decor { groupe: THREE.Object3D; installer(scene: THREE.Scene): void; pas(dt: number, cam: THREE.Camera): void; liberer(): void }
export interface Sons { jouer(evenements: readonly Evenement[], etat: EtatPartie, moi: number, cam: THREE.Camera): void; liberer(): void }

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

export async function creerActeurs(_r: THREE.WebGLRenderer): Promise<Acteurs> {
  const groupe = new THREE.Group(), enMain = new THREE.Group(), geo = new THREE.CapsuleGeometry(0.35, 1.1, 4, 8).translate(0, 0.9, 0);
  const mats = [new THREE.MeshLambertMaterial({ color: 0x3b4a78 }), new THREE.MeshLambertMaterial({ color: 0x8c3b33 })], corps: THREE.Mesh[] = [];
  return {
    groupe, enMain,
    pas(_dt, etat, _e, moi) {
      for (const s of etat.soldats) {
        let m = corps[s.id]; if (!m) { m = corps[s.id] = new THREE.Mesh(geo, mats[s.equipe]); groupe.add(m); }
        m.visible = s.id !== moi && s.vivant; m.position.set(s.x, s.z, -s.y); m.scale.y = s.hauteur / 1.8;
      }
    },
    vider() { for (const m of corps) if (m) m.visible = false; },
    liberer() { geo.dispose(); for (const m of mats) m.dispose(); },
  };
}

export function creerSons(_ctx: BaseAudioContext, _sortie: AudioNode): Sons { return { jouer() {}, liberer() {} }; }
