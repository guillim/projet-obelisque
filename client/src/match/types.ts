import type * as THREE from 'three';
import type { Match } from '@shared/match-types';

export interface Parc {                                  // S/decor/parc.ts (B)
  readonly groupe: THREE.Group;                          // déjà décalé de SITE ; aucun de ses maillages n’est au premier plan (userData.devant faux)
  ambiance(k: number): void;                             // public : 0 calme .. 1 debout
  filet(cote: 0 | 1, x: number, y: number, z: number): void;   // choc dans le but gauche (0) ou droit (1)
  image(t: number, dt: number): void;                    // aucune allocation
  liberer(): void;                                       // géométries et textures, jamais les matières communes
}
export type ChargerParc = (signal: AbortSignal, avance: (octets: number) => void) => Promise<PaquetParc>;
export type MonterParc = (p: PaquetParc, ms: number) => Parc | null;      // null : rappeler à l'image suivante (tranches de 4 ms)
export interface PaquetParc { readonly octets: number }                   // opaque pour D
export interface CorpsMatch {                            // S/match/corps.ts (C)
  poser(m: Match, alpha: number, dt: number, tS: number): void;   // pose les 23 corps + dos + cheveux ; people.commit reste à D
  tete(i: number, vers: THREE.Vector3): boolean;         // pour les gros plans
  rendre(): void;                                        // rend les places du concert
}
export type MonterCorps = (place0: number) => CorpsMatch | null;          // null : modèles pas encore prêts
export interface BallonVue { readonly groupe: THREE.Group; image(m: Match, alpha: number, camera: THREE.Camera): void; liberer(): void }   // S/match/ballon.ts (C)
