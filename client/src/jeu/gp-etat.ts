// Le Grand Prix est-il en cours ? Seul fait de la course que les couches basses lisent, sans rien importer (T734).
let actif = false;
export const enGp = (): boolean => actif;
export function fixerGp(on: boolean): void { actif = on; }
