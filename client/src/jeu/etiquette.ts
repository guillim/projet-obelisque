// L'étiquette de nom d'un autre joueur (T211) : un canevas de 256 × 64 et sa texture. Créée la première fois qu'elle se montre
// (seuls les plus proches en portent une, rang-joueurs.ts), libérée quand il part.
import type * as THREE from 'three';

export interface Nomme { label: THREE.Sprite | null; name: string; nom: boolean }

export function poserNom(rv: Nomme, scene: THREE.Object3D, fabrique: (texte: string) => THREE.Sprite, x: number, y: number, z: number): void {
  if (rv.nom && !rv.label) scene.add(rv.label = fabrique(rv.name));
  if (!rv.label) return;
  rv.label.visible = rv.nom;
  rv.label.position.set(x, y, z);
}
export function oterNom(rv: Nomme, scene: THREE.Object3D): void {
  const l = rv.label; if (!l) return;
  scene.remove(l); l.material.map?.dispose(); l.material.dispose();
  rv.label = null;
}
