/* Page d'essai (T1464) : ce qui n'est pas arrivé ou s'est cassé, gardé pour l'écran de mesures. */
export const fautes: string[] = [];
export function noter(s: string): void { if (fautes.length < 12 && !fautes.includes(s)) fautes.push(s); }
