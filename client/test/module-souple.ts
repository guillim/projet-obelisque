// T768 : un module remplacé dont tout nom existe, comme `new Proxy(m, { has: () => true, … })`, mais où un nom déjà posé se lit sans passer
// par ce Proxy. Vitest enveloppe lui-même chaque remplacement et demande `nom in module` puis `module[nom]` à chaque lecture du jeu : un Proxy
// dessous coûtait la moitié de ces essais. Les noms inconnus arrivent au prototype, seul à être un Proxy : ils existent et valent `undefined`.
const TOUT_NOM = new Proxy({}, { has: () => true });
export const souple = <T extends object>(m: T): T => Object.setPrototypeOf(m, TOUT_NOM) as T;
