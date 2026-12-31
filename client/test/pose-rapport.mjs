// T1300 : ce que les essais refusent, en JSON, pour `tools/lieux/commun/pres_rue.py` : une ligne par erreur, avec la mesure entière (le rapport JSON de vitest coupe les listes) et le premier
// argument du `expect` fautif. Lancé par l'outil seulement : npx vitest run t743 … --reporter=./test/pose-rapport.mjs ; le fichier est nommé par POSE_RAPPORT.
import fs from 'node:fs';
import path from 'node:path';

/** L'argument de l'`expect(…)` le plus proche avant cette colonne : `A.lus`, `tri`… */
export function mesure(ligne, col) {
  const i = ligne.lastIndexOf('expect(', col); if (i < 0) return '';
  let n = 0; for (let k = i + 6; k < ligne.length; k++) { if ('([{'.includes(ligne[k])) n++; else if (')]}'.includes(ligne[k]) && --n === 0) return ligne.slice(i + 7, k); else if (ligne[k] === ',' && n === 1) return ligne.slice(i + 7, k); }
  return '';
}
const texte = v => (v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));
export default class {
  onTestRunEnd(modules, fautes) {
    const essais = [], arrets = fautes.map(e => String(e.message));
    for (const m of modules) {
      const fichier = path.basename(m.moduleId);
      for (const e of m.errors()) arrets.push(`${fichier} : ${e.message}`);
      for (const t of m.children.allTests()) {
        const r = t.result(); if (r.state === 'skipped') continue;
        essais.push({ fichier, titre: t.name, vert: r.state === 'passed', erreurs: (r.errors ?? []).map(e => {
          const s = e.stacks?.find(x => path.basename(x.file) === fichier) ?? e.stacks?.[0], ligne = s ? fs.readFileSync(s.file, 'utf8').split('\n')[s.line - 1] ?? '' : '';
          return { message: String(e.message), mesure: mesure(ligne, s?.column ?? 0), obtenu: texte(e.actual) };
        }) });
      }
      for (const s of m.children.allSuites()) for (const e of s.errors()) arrets.push(`${fichier}, ${s.name} : ${e.message}`);
    }
    fs.writeFileSync(process.env.POSE_RAPPORT, JSON.stringify({ essais, arrets }));
  }
}
