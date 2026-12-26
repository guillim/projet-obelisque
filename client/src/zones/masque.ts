// T192 : les arbres de la place qui tombent dans l'aire d'une zone montrée sont retirés de leurs listes (la zone pose les siens,
// avec leurs troncs solides ; ceux de la place se traversaient). Écrit par le moteur des zones, lu par decor/arbres.ts.
import { boxU, boxV, type BoxShape } from '@shared/world';

export const MASQUE = { boites: [] as readonly BoxShape[], version: 0, gene: null as ((x: number, y: number) => boolean) | null };
/** Règle de plus, tant qu'elle est posée (pistes du monde de Noël, decor/noel.ts). */
export function generArbres(f: typeof MASQUE.gene): void { if (f !== MASQUE.gene) { MASQUE.gene = f; MASQUE.version++; } }
export function cacherArbres(boites: readonly BoxShape[]): void { if (boites !== MASQUE.boites) { MASQUE.boites = boites; MASQUE.version++; } }
export function arbreCache(x: number, y: number): boolean {
  for (let i = 0; i < MASQUE.boites.length; i++) { const b = MASQUE.boites[i]; if (Math.abs(boxU(b, x, y)) <= b.hw && Math.abs(boxV(b, x, y)) <= b.hh) return true; }
  return MASQUE.gene !== null && MASQUE.gene(x, y);
}
