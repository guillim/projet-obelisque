// T751 : la traduction de la page. Le script « textes », posé en tête, choisit la langue du navigateur avant tout le reste (écran de
// chargement compris) ; `traduire()`, à chaque marque <!--traduire--> d'index.html, pose les textes des éléments data-t (contenu) et
// data-ta (aria-label). Le français est déjà écrit dans la page : rien n'y est touché.
import type { Plugin } from 'vite';
import { JEU, PAGE, type Langue } from './textes';

const LANGUES: Langue[] = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ru', 'ar', 'zh', 'hi'];

/** Le script de tête pour cette page : les seuls textes qu'elle nomme. Une clé inconnue arrête la construction. */
export function scriptTextes(html: string): string {
  const tous: Record<string, Record<Langue, string>> = { ...JEU, ...PAGE };
  // nommés par data-t, data-ta, ou mot('cle', …) dans un script de la page
  const cles = new Set([...html.matchAll(/(?: data-ta?="|\bmot\(')(\w+)/g)].map(m => m[1]).concat('phrases', 'astuce'));
  const table: Record<string, Record<string, string>> = {};
  for (const l of LANGUES.slice(1)) table[l] = Object.fromEntries([...cles].map(k => { if (!tous[k]) throw new Error(`texte inconnu dans index.html : ${k}`); return [k, tous[k][l]]; }));
  return `(function (langues, table) {
  var n = navigator, voulues = [].concat(n.languages || [], n.language || []), choix = 'en', i, l;
  for (i = 0; i < voulues.length; i++) { l = String(voulues[i]).toLowerCase().split(/[-_]/)[0]; if (langues.indexOf(l) >= 0) { choix = l; break; } }
  document.documentElement.lang = choix;
  window.tx = table[choix];
  window.traduire = function () {
    var x = window.tx;
    if (!x) return;
    document.querySelectorAll('[data-t]').forEach(function (e) { e.innerHTML = x[e.getAttribute('data-t')]; e.removeAttribute('data-t'); });
    document.querySelectorAll('[data-ta]').forEach(function (e) { e.setAttribute('aria-label', x[e.getAttribute('data-ta')]); e.removeAttribute('data-ta'); });
  };
})(${JSON.stringify(LANGUES)}, ${JSON.stringify(table).replace(/</g, '\\u003c')});`;
}

export const poserTextes = (html: string): string => html
  // après les balises d'aperçu des messageries (T1261), qui doivent précéder tout script
  .replace(/<meta charset="utf-8">(?:\n<(?:!--.*?--|meta [^>]*)>)*/, m => `${m}\n<script id="textes">${scriptTextes(html)}</script>`)
  .replace(/<!--traduire-->/g, '<script id="traduit">traduire()</script>');

export const traduction = (): Plugin => ({ name: 'traduction', transformIndexHtml: { order: 'pre', handler: poserTextes } });
