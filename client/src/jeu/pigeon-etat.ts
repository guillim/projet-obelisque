// T1323 : joue-t-on au pigeon ? Seul fait de ce jeu que les couches basses lisent, sans rien importer (comme gp-etat.ts).
import { PASSANTS } from '@shared/pigeon';
let actif = false;
export const enPigeon = (): boolean => actif;
export function fixerPigeon(on: boolean): void { actif = on; }
/** Les premières places de promeneurs prêtent leur corps aux passants du jeu ; leurs vrais promeneurs sont sur la place, hors de vue. */
export const EMPRUNTES = PASSANTS;
