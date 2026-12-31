// T1041 : `npm run check -- --devanture <lieu>`, le contrôle court d'un dessinateur. Quels essais tournent, et lesquels sont laissés à l'assemblage.
// La règle va dans le sens sûr : dans un fichier retenu, on n'écarte que ce qui porte le nom d'un AUTRE lieu ; un essai nouveau, ou nommé
// autrement, tourne donc d'office (« -t havre » en sautait onze sans le dire).
import fs from 'node:fs';
import path from 'node:path';

const racine = path.resolve(import.meta.dirname, '../../..'), essais = path.join(racine, 'client/test'), commun = path.join(racine, 'tools/lieux/commun/numeros');
const lire = f => fs.readFileSync(f, 'utf8'), mot = (texte, m) => new RegExp(`(?<![\\w-])${m}(?![\\w-])`).test(texte);
/** Les essais de tous les commerces, et de la caméra devant toutes les façades. */
const TOUJOURS = ['t425.test.mjs', 't553-commerces.test.mjs'];
/** Ce qui précède le nom d'un lieu dans le nom d'un essai qui n'est que pour lui. */
const PROPRES = ['commerces du lieu', 'toutes les poses'];

export const tousLieux = () => fs.readdirSync(path.join(racine, 'tools/lieux'), { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(path.join(racine, 'tools/lieux', d.name, 'fiche.json'))).map(d => d.name).sort();
/** Les numéros de rue d'un lieu ; un numéro vu de deux lieux compte dans les deux. */
export const numerosDe = lieu => fs.readdirSync(commun).filter(f => /^[^_].*\.py$/.test(f) && mot(/^LIEU = (.*(?:\n[ \t}].*)*)/m.exec(lire(path.join(commun, f)))?.[1] ?? '', lieu)).map(f => f.slice(0, -3));
/** Le filtre `-t` de vitest, essayé sur « bloc > essai » : tout, sauf les essais propres à un autre lieu. */
export const filtre = (lieu, lieux = tousLieux()) => `^(?!.*(?:${PROPRES.join('|')}) (?:> )?(?:${lieux.filter(l => l !== lieu).join('|')})(?: |$))`;

/** { lances, filtre, laisses, sansEssai } : les fichiers à lancer, ceux qui parlent du lieu mais attendent l'assemblage, les numéros sans essai à eux. */
export function essaisDevanture(lieu) {
  const lieux = tousLieux();
  if (!lieux.includes(lieu)) throw new Error(`--devanture : lieu inconnu « ${lieu} » ; lieux : ${lieux.join(', ')}`);
  const N = numerosDe(lieu), F = fs.readdirSync(essais).filter(f => /\.test\.\w+$/.test(f)).map(f => ({ f, texte: lire(path.join(essais, f)) }));
  // les essais des numéros : ils citent un numéro du lieu ; `devantures-numeros` lit les siens dans `numeros/`
  const cas = N.some(n => fs.existsSync(path.join(essais, 'numeros', `${n}.mjs`)));
  const retenu = ({ f, texte }) => TOUJOURS.includes(f) || cas && f === 'devantures-numeros.test.mjs' || N.some(n => mot(texte, n));
  const sansEssai = N.filter(n => !fs.existsSync(path.join(essais, 'numeros', `${n}.mjs`)) && !F.some(({ texte }) => mot(texte, n)));
  return { sansEssai, lances: F.filter(retenu).map(x => x.f), filtre: filtre(lieu, lieux), laisses: F.filter(x => !retenu(x) && mot(x.texte, lieu)).map(x => x.f) };
}
