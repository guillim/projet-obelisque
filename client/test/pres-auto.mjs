// T995 : quelles devantures proches l'outil a posées tout seul (`auto` dans la fiche). Leur dehors est celui de la devanture simple, sauf entre les piles : les essais qui
// cherchent une enseigne, une corniche ou une photo dans une HD faite à la main n'y ont rien à lire ; `t995-pose-automatique.test.mjs` les tient.
import fs from 'node:fs';
export const fichePres = nom => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')).paquet.pres ?? [];
export const autos = nom => new Set(fichePres(nom).filter(p => p.auto).map(p => p.cle));
export const aLaMain = z => { const a = autos(z.nom); return (z.pres ?? []).filter(p => !a.has(p.cle)); };
