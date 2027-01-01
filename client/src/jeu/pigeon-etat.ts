// T1323 : joue-t-on au pigeon ? Seul fait de ce jeu que les couches basses lisent, sans rien importer (comme gp-etat.ts).
import { PASSANTS } from '@shared/pigeon';
let actif = false;
export const enPigeon = (): boolean => actif;
export function fixerPigeon(on: boolean): void { actif = on; }
/** Première des places de promeneurs qui prêtent leur corps aux passants du jeu ; leurs vrais promeneurs sont sur la place, hors de vue. T1331 : après
 *  le vendeur de crêpes et tous les personnages (RANGS), que jeu/allures.ts rhabille à chaque image et qui portent leurs objets. */
export const PREMIERE = 18;
/** La place du promeneur i est-elle prêtée en ce moment ? */
export const pretee = (i: number): boolean => actif && i >= PREMIERE && i < PREMIERE + PASSANTS;
/** Les promeneurs dont crepes.ts dessine le téléphone ou la crêpe : jamais ceux qui prêtent leur corps, sinon un passant les aurait en main. */
export const objetsDe = (vus: number): number => actif ? Math.min(vus, PREMIERE) : vus;
