// Sons de l'Assaut (T1434), tous synthétisés.
import type * as THREE from 'three';
import type { EtatPartie, Evenement } from '@shared/assaut/types';

export interface Sons { jouer(evenements: readonly Evenement[], etat: EtatPartie, moi: number, cam: THREE.PerspectiveCamera): void; liberer(): void }
export function creerSons(_ctx: AudioContext, _sortie: AudioNode): Sons { return { jouer() {}, liberer() {} }; }
