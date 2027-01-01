// Têtes sculptées (T1230 : le héros ; T1231 : la joueuse et les passants), lues dans le paquet commité.
import * as THREE from 'three';
import { inflateRaw } from '../src/blob';
import { TETES_GENS_FORME, TETE_HEROS_FORME } from '../src/personnages/paquet';
import { lireTete, type Tetes3D } from '../src/personnages/tete-fichier';
import type { GroupeTetes, TetesModele } from '../src/personnages/tete-heros';

const FICHIERS = import.meta.glob('../public/tex/v*-tete.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** `quoi` : « heros » ou « gens ». */
export function octetsTete(quoi: 'heros' | 'gens'): Uint8Array {
  const f = FICHIERS[`../public/tex/${quoi === 'heros' ? `${TETE_HEROS_FORME}-h1` : `${TETES_GENS_FORME}-gens`}-tete.txt`], k = f.indexOf(':');
  return inflateRaw(Uint8Array.from(atob(f.slice(k + 1)), c => c.charCodeAt(0)), parseInt(f.slice(0, k)));
}
export const teteDe = (quoi: 'heros' | 'gens'): Tetes3D => lireTete(octetsTete(quoi).buffer as ArrayBuffer);
const carte = (): THREE.DataTexture => new THREE.DataTexture(new Uint8Array(4), 1, 1), NOMS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3'];
let heros: GroupeTetes | null = null, gens: GroupeTetes | null = null;
/** Les têtes d'un modèle comme paquet.ts les donne à people.modele, sans cartes ; `joueurs` : porté par des joueurs. */
export function tetesDe(nom: string, joueurs: boolean): TetesModele {
  heros ??= { t: teteDe('heros'), c: carte(), n: carte(), rangs: [0] }; const t = gens?.t ?? teteDe('gens'); gens ??= { t, c: carte(), n: carte(), rangs: t.visages.map(v => NOMS.indexOf(v.corps!)) };
  const passant = { g: gens, visage: t.visages.findIndex(v => v.corps === nom) }; return { joueur: !joueurs ? undefined : nom === 'h1' ? { g: heros, visage: 0 } : passant, passant };
}
