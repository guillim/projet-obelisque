// Pages de test rejouables (B219). Sous `#test`, le hasard de la page (`Math.random` : corps et couleur du joueur, textures tirées au chargement,
// effets) suit une suite fixe ; `?graine=<entier>` en choisit une autre. Le jeu réel garde son joueur tiré au hasard, sauf sous `?bench`
// (banc de mesure, jeu/banc.ts : la même chose à chaque fois). Ce module est importé en
// premier par `main.ts`, avant tout module qui tire au sort. Un test qui a déjà remplacé `Math.random` avant la page (regression.mjs, marche.mjs)
// garde sa propre suite, sauf s'il demande une graine dans l'adresse.
export const GRAINE_TEST = 1;

/** Suite pseudo-aléatoire (mulberry32) de nombres dans [0, 1[. */
export function suite(graine: number): () => number {
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Remplace `math.random` sur une page de test ; renvoie vrai si la suite a été posée. */
export function poserGraine(hash: string, search: string, math: { random: () => number }): boolean {
  const q = new URLSearchParams(search);
  if (hash !== '#test' && !q.has('bench')) return false;
  const g = q.get('graine');
  if (g === null && !String(math.random).includes('[native code]')) return false;
  math.random = suite(g === null ? GRAINE_TEST : Number(g));
  return true;
}

if (typeof location !== 'undefined') poserGraine(location.hash, location.search, Math);
