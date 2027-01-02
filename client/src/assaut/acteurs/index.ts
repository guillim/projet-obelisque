// Acteurs de l'Assaut (T1434) : soldats, armes, mains et effets, derrière une seule interface.
import * as THREE from 'three';
import type { EtatPartie, Evenement } from '@shared/assaut/types';
import { libererAtlas } from './atlas';
import { chauffer } from './chauffe';
import { creerEffets, PLACES } from './effets';
import { AU_SOL, creerSol } from './sol';
import { libererDetail } from './lumiere';
import { creerMain } from './main';
import { creerObjets } from './objets';
import { creerOmbres } from './ombres';
import { creerSoldats, MAX } from './soldats';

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
export async function creerActeurs(renderer: THREE.WebGLRenderer): Promise<Acteurs> {
  const groupe = new THREE.Group(), objets = creerObjets(MAX + PLACES + AU_SOL), soldats = creerSoldats(objets), ombres = creerOmbres(soldats, objets), main = creerMain(), effets = creerEffets(soldats, objets, main), sol = creerSol(objets, soldats, MAX + PLACES);
  groupe.add(soldats.groupe, objets.mesh, ombres.mesh, ...effets.meshes);
  await chauffer(renderer, groupe, main, soldats, objets, ombres, effets.meshes); effets.vider(); soldats.vider(); main.vider();
  return {
    groupe, enMain: main.groupe,
    pas(dt, e, ev, moi, cam) { cam.updateMatrixWorld(); const s = e.soldats[moi] ?? null; soldats.pas(dt, e, ev, moi, cam); main.pas(dt, s, e, ev, cam, s ? soldats.jour[moi] : 1); effets.pas(dt, e, ev, moi, cam); sol.pas(dt, e, ev); ombres.pas(renderer, e, soldats); },
    vider() { effets.vider(); sol.vider(); soldats.vider(); main.vider(); },
    liberer() { effets.liberer(); soldats.liberer(); ombres.liberer(); objets.liberer(); main.liberer(); libererAtlas(); libererDetail(); groupe.removeFromParent(); },
  };
}
