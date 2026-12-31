// T749 (docs/lieux/devantures-hd.md, « Intérieurs à part ») : une devanture que le propriétaire a voulue différente n'a plus ni métier ni pièces
// posées ; les essais du métier la passent (`skipIf(aPart(lieu, cle))`), et la cherchent par sa clé, jamais par son métier.
import fs from 'node:fs';

/** La marque est dans la fiche du lieu, pas au catalogue du jeu. */
export const aPart = (lieu, cle) => 'aPart' in JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${lieu}/fiche.json`, import.meta.url), 'utf8')).paquet.pres.find(p => p.cle === cle);
