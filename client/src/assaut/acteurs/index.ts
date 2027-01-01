// Acteurs de l'Assaut (T1434) : soldats, armes, mains et effets, derrière une seule interface.
import * as THREE from 'three';
import type { EtatPartie, Evenement } from '@shared/assaut/types';

export interface Acteurs {
  /** Soldats, effets, armes au sol, charge : ajouté à la scène. */
  groupe: THREE.Group;
  /** Arme à la première personne : ajouté à la caméra. */
  enMain: THREE.Group;
  /** Une image ; `moi` : id regardé (le joueur, ou l'équipier suivi). */
  pas(dt: number, etat: EtatPartie, evenements: readonly Evenement[], moi: number, cam: THREE.PerspectiveCamera): void;
  /** Début de manche : corps, sang, impacts. */
  vider(): void;
  liberer(): void;
}
export async function creerActeurs(_renderer: THREE.WebGLRenderer): Promise<Acteurs> {
  return { groupe: new THREE.Group(), enMain: new THREE.Group(), pas() {}, vider() {}, liberer() {} };
}
