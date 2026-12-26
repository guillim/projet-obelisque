// T444 : le déroulé du chargement. Le montage du jeu (monde.ts, scene.ts), puis la préparation (boucle.ts) annoncent leurs unités par
// `etape`, qui rend la main au navigateur entre deux : l'écran vit et les minuteries passent. L'ordre des créations ne change pas.
// Une page de test (« #test ») monte tout d'un bloc, comme avant.
import { Avancement, type Unite } from './avancement';
import { avancer, finir } from './ecran-charge';

export const PLAFOND_RESEAU_MS = 15000;
// Barème : temps de chaque unité, mesuré en émulation (Chrome, rendu logiciel, une machine, 26 déc.) ; seules les proportions comptent,
// la vitesse du téléphone est mesurée à chaque visite. À refaire quand une unité change beaucoup : `__game.chargement()` (« #boucle »),
// ou la ligne « étapes » du rapport iPhone.
export const UNITES: readonly Unite[] = [
  { nom: 'modules', etape: 'page', genre: 'calcul', ms: 20 },
  { nom: 'ciel', etape: 'lumiere', genre: 'calcul', ms: 20 },
  { nom: 'materiaux-palais', etape: 'facades', genre: 'calcul', ms: 20 },
  { nom: 'sols', etape: 'sol', genre: 'calcul', ms: 20 },
  { nom: 'obelisque', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'fontaines', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'guerites', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'balustrades', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'mobilier-metal', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'reverberes', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'renversables', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'deux-roues', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'halos', etape: 'lumiere', genre: 'calcul', ms: 20 },
  { nom: 'mobilier-fixe', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'palais', etape: 'facades', genre: 'calcul', ms: 20 },
  { nom: 'sud', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'bords', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'arbres', etape: 'arbres', genre: 'calcul', ms: 20 },
  { nom: 'herbes', etape: 'arbres', genre: 'calcul', ms: 20 },
  { nom: 'tags', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'drapeaux', etape: 'facades', genre: 'calcul', ms: 20 },
  { nom: 'lointain', etape: 'facades', genre: 'calcul', ms: 20 },
  { nom: 'massifs', etape: 'arbres', genre: 'calcul', ms: 20 },
  { nom: 'cabines', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'looping', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'mosaique', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'nuit', etape: 'lumiere', genre: 'calcul', ms: 20 },
  { nom: 'sol-vivant', etape: 'sol', genre: 'calcul', ms: 20 },
  { nom: 'fusion', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'effets', etape: 'voitures', genre: 'calcul', ms: 20 },
  { nom: 'flotte', etape: 'voitures', genre: 'calcul', ms: 20 },
  { nom: 'personnes', etape: 'personnes', genre: 'calcul', ms: 20 },
  { nom: 'crepes', etape: 'concert', genre: 'calcul', ms: 20 },
  { nom: 'concert', etape: 'concert', genre: 'calcul', ms: 20 },
  { nom: 'rue', etape: 'mobilier', genre: 'calcul', ms: 20 },
  { nom: 'branchement', etape: 'personnes', genre: 'calcul', ms: 20 },
  { nom: 'differes', etape: 'monuments', genre: 'calcul', ms: 20 },
  { nom: 'visages', etape: 'personnes', genre: 'calcul', ms: 20 },
  { nom: 'programmes-demande', etape: 'matieres', genre: 'calcul', ms: 20 },
  { nom: 'programmes', etape: 'matieres', genre: 'programmes', ms: 20 },
  { nom: 'textures', etape: 'lumiere', genre: 'calcul', ms: 20 },
  { nom: 'lots', etape: 'lumiere', genre: 'calcul', ms: 20 },
  { nom: 'paquets', etape: 'photos', genre: 'reseau', ms: 20 },
  { nom: 'paquets-attente', etape: 'photos', genre: 'horloge', ms: 20 },
  { nom: 'programmes-demande-2', etape: 'matieres', genre: 'calcul', ms: 20 },
  { nom: 'programmes-2', etape: 'matieres', genre: 'programmes', ms: 20 },
  { nom: 'textures-2', etape: 'photos', genre: 'calcul', ms: 20 },
  { nom: 'lots-2', etape: 'photos', genre: 'calcul', ms: 20 },
  { nom: 'reglage', etape: 'reglage', genre: 'horloge', ms: 20 },
];
const CLE = 'obelisque.charge', BLOC = location.hash === '#test';
const t = () => performance.now();
function memoire(): Record<string, number> | null { try { return JSON.parse(localStorage.getItem(CLE) ?? 'null') as Record<string, number> | null; } catch { return null; } }

const suivi = new Avancement(UNITES, BLOC ? null : memoire(), PLAFOND_RESEAU_MS);
/** Ce qui a été annoncé, pour le rapport : [instant, part, secondes annoncées]. */
export const annonces: [number, number, number | null][] = [];
let enCours = '', fini = false, dernierPas = t(), minuterie = 0;
export const etapeEnCours = (): string => enCours;
export const durees = (): Record<string, number> => suivi.durees();

function peindre(): void {
  if (fini || BLOC) return;
  const now = t(), l = suivi.lire(now), d = annonces[annonces.length - 1];
  if (!d || now - d[0] > 1000) annonces.push([Math.round(now), +l.part.toFixed(3), l.resteS]);
  avancer(l.part, l.etape, l.resteS);
}
// Rend la main. Une image n'est attendue (elle coûte jusqu'à 16 ms) que si la dernière date de plus de PEINT_MS ; onglet caché, aucune
// image ne vient : 100 ms au plus
const PEINT_MS = 50, canal = typeof MessageChannel === 'function' ? new MessageChannel() : null, reprises: (() => void)[] = [];
if (canal) canal.port1.onmessage = () => reprises.shift()?.();
let peint = t();
export function souffle(): Promise<void> {
  if (BLOC) return Promise.resolve();
  if (t() - peint < PEINT_MS && canal) return new Promise(f => { reprises.push(f); canal.port2.postMessage(0); });
  peindre();
  return new Promise(f => { let vu = false; const suite = () => { if (vu) return; vu = true; clearTimeout(g); peint = t(); f(); };
    const g = setTimeout(suite, 100); requestAnimationFrame(() => setTimeout(suite, 0)); });
}
export const attendre = (ms: number): Promise<void> => new Promise(f => setTimeout(f, ms));

/** Finit l'unité en cours, commence `nom` et rend la main. */
export async function etape(nom: string): Promise<void> {
  const now = t(); if (enCours) suivi.finit(enCours, now);
  enCours = nom; dernierPas = now; await souffle();
  suivi.commence(nom, t());
}
/** Part faite de l'unité en cours, ou d'une autre qui se fait à côté (réseau). */
export function fait(f: number, nom = enCours): void { suivi.fraction(nom, f); if (nom === enCours) dernierPas = t(); }
/** L'unité du réseau, qui se fait à côté des autres. */
export function aCote(nom: string, f?: number): void { if (f === undefined) suivi.commence(nom, t()); else if (f >= 1) suivi.finit(nom, t()); else suivi.fraction(nom, f); }
export const montrer = (nom: string): void => suivi.montrer(nom);

/** Un montage découpé : il rend le nom de l'unité qui commence, ou une promesse à attendre (calcul fait hors du fil principal). */
export type Montage<T> = Generator<string | Promise<unknown> | undefined, T, void>;
export async function derouler<T>(g: Montage<T>): Promise<T> {
  for (;;) { const r = g.next(); if (r.done) return r.value;
    if (typeof r.value === 'string') await etape(r.value); else if (r.value) await r.value; else await souffle(); }
}

/** Tout est prêt : l'écran part, les durées sont retenues pour la prochaine visite. */
export function termine(): void {
  if (fini) return;
  suivi.finit(enCours, t()); clearInterval(minuterie); enCours = '';
  if (!BLOC) { annonces.push([Math.round(t()), 1, 0]); avancer(1, 'reglage', 0); try { localStorage.setItem(CLE, JSON.stringify(suivi.durees())); } catch { /* ignoré */ } }
  fini = true; finir();
}

// Garde contre un vrai blocage : contexte graphique perdu, montage arrêté par une erreur, ou plus rien de fini depuis longtemps
// (l'onglet caché ne compte pas). Le jeu ne part jamais à moitié prêt : l'écran propose RECHARGER (classes de #charge, index.html).
export const BLOQUE_MS = 60000, ERREUR_MS = 8000;
const issue = (classe: 'lent' | 'panne'): void => { document.getElementById('charge')?.classList.add(classe); };
let erreurA = 0;
export function contextePerdu(): void { if (!fini) issue('lent'); }
export function veiller(now: number, cache: boolean): void {
  if (cache) { dernierPas = now; return; }
  if (erreurA && dernierPas <= erreurA && now - erreurA > ERREUR_MS) issue('panne');
  else if (now - dernierPas > BLOQUE_MS) issue('lent');
}
if (!BLOC) {
  // le script tourne : la page (index.html) ne décide plus seule que le jeu n'a pas démarré
  const e = document.getElementById('charge'); if (e?.dataset) e.dataset.vit = '1';
  // la page est arrivée ; le script a été lu et ses modules évalués jusqu'ici
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined, recu = nav?.responseEnd ?? 0;
  if (recu > 0) { suivi.commence('modules', recu); enCours = 'modules'; }
  if (typeof addEventListener === 'function') addEventListener('error', () => { erreurA ||= t(); });
  minuterie = setInterval(() => { veiller(t(), document.hidden); peindre(); }, 200) as unknown as number;
}
