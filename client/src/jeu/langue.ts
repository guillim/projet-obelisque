// Les textes dans la langue du navigateur (T751). La langue est choisie une fois, par le script « textes » posé en tête de page
// (vite-textes.ts), qui l'écrit sur <html lang> ; sans page (essais), c'est le français.
import { JEU, type Langue } from './textes';

const ecrite = (globalThis as { document?: { documentElement?: { lang?: string } } }).document?.documentElement?.lang;
export const LANGUE: Langue = ecrite && ecrite in JEU.toi ? ecrite as Langue : 'fr';

export type Cle = keyof typeof JEU;
/** Une valeur insérée dans une phrase ; en arabe (de droite à gauche), isolée pour que pseudo, temps ou « km/h » gardent leur ordre. */
const isoler = (x: string): string => LANGUE === 'ar' ? `\u2068${x}\u2069` : x;
/** « 1 / 8 », « 42 km/h » : en arabe, le tout se lit de gauche à droite, sinon les nombres et l'unité s'inversent. */
export const bloc = (x: string): string => LANGUE === 'ar' ? `\u2066${x}\u2069` : x;
/** Les mêmes suites dans un texte à trous : « {a}/{b} », « {but} km/h ». */
const SUITES = /\{\w+\}(?:(?: ?\/ ?\{\w+\})+| km\/h)/g;
/** Le texte `cle`, ses `{variables}` remplacées. */
export function t(cle: Cle, v: Record<string, string | number> = {}): string {
  return JEU[cle][LANGUE].replace(SUITES, bloc).replace(/\{(\w+)\}/g, (tout, k: string) => (k in v ? isoler(String(v[k])) : tout));
}

/** « 1er », « 2nd », « 3. » : le rang d'arrivée. */
export function ordinal(n: number, l: Langue = LANGUE): string {
  if (l === 'de') return `${n}.`;
  if (l === 'es' || l === 'it' || l === 'pt') return `${n}º`;
  if (l === 'ru') return `${n}-е`;
  // arabe, chinois, hindi : la phrase dit le rang autour du nombre
  if (l === 'ar' || l === 'zh' || l === 'hi') return `${n}`;
  if (l === 'fr') return n === 1 ? '1er' : `${n}e`;
  const d = n % 100 > 10 && n % 100 < 14 ? 0 : n % 10;
  return `${n}${['th', 'st', 'nd', 'rd'][d] ?? 'th'}`;
}
