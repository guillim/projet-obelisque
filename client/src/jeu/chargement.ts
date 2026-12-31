// T444 : le déroulé du chargement. Le montage du jeu (monde.ts, scene.ts), puis la préparation (boucle.ts) annoncent leurs unités par
// `etape`, qui rend la main au navigateur entre deux : l'écran vit et les minuteries passent. L'ordre des créations ne change pas.
// Une page de test (« #test ») monte tout d'un bloc, comme avant.
import { Avancement, type Unite } from './avancement';
import { avancer, finir } from './ecran-charge';
import type { Essai } from '../prechauffe';
import { CACHE_ZONES, nomPaquet, ZONES } from '@shared/zones';
import { attenteLieu, CLE_LIEU, LIEU_MAX_MS, zonesDuLieu, type ZoneAttendue } from './attente-lieu';
import { decoderLieu } from './lieu-memoire';

export const PLAFOND_RESEAU_MS = 15000;
// Barème : temps de chaque unité, mesuré en émulation (Chrome, rendu logiciel, une machine, 26 déc.) ; seules les proportions comptent,
// la vitesse du téléphone est mesurée à chaque visite. À refaire quand une unité change beaucoup : `__game.chargement()` (« #boucle »),
// ou la ligne « étapes » du rapport iPhone.
// Les lots sont presque toute l'attente sur une carte lente : l'écran y fait le tour de la place (T472)
const THEMES = ['lumiere', 'facades', 'arbres', 'sol', 'voitures', 'monuments', 'personnes', 'mobilier', 'concert', 'matieres'];
export const UNITES: readonly Unite[] = [
  { nom: 'modules', etape: 'page', genre: 'calcul', ms: 510 },
  { nom: 'ciel', etape: 'lumiere', genre: 'calcul', ms: 130 },
  { nom: 'materiaux-palais', etape: 'facades', genre: 'calcul', ms: 22 },
  { nom: 'sols', etape: 'sol', genre: 'calcul', ms: 1310 },
  { nom: 'essai-carte', etape: 'sol', genre: 'horloge', ms: 120 },
  { nom: 'obelisque', etape: 'monuments', genre: 'calcul', ms: 89 },
  { nom: 'fontaines', etape: 'monuments', genre: 'calcul', ms: 94 },
  { nom: 'guerites', etape: 'monuments', genre: 'calcul', ms: 7 },
  { nom: 'balustrades', etape: 'monuments', genre: 'calcul', ms: 16 },
  { nom: 'mobilier-metal', etape: 'mobilier', genre: 'calcul', ms: 7 },
  { nom: 'reverberes', etape: 'mobilier', genre: 'calcul', ms: 120 },
  { nom: 'renversables', etape: 'mobilier', genre: 'calcul', ms: 42 },
  { nom: 'deux-roues', etape: 'mobilier', genre: 'calcul', ms: 22 },
  { nom: 'halos', etape: 'lumiere', genre: 'calcul', ms: 1 },
  { nom: 'mobilier-fixe', etape: 'mobilier', genre: 'calcul', ms: 140 },
  { nom: 'palais', etape: 'facades', genre: 'calcul', ms: 44 },
  { nom: 'sud', etape: 'monuments', genre: 'calcul', ms: 37 },
  { nom: 'bords', etape: 'monuments', genre: 'calcul', ms: 360 },
  { nom: 'arbres', etape: 'arbres', genre: 'calcul', ms: 90 },
  { nom: 'herbes', etape: 'arbres', genre: 'calcul', ms: 3 },
  { nom: 'tags', etape: 'mobilier', genre: 'calcul', ms: 1 },
  { nom: 'drapeaux', etape: 'facades', genre: 'calcul', ms: 1 },
  { nom: 'lointain', etape: 'facades', genre: 'calcul', ms: 35 },
  { nom: 'massifs', etape: 'arbres', genre: 'calcul', ms: 2 },
  { nom: 'cabines', etape: 'mobilier', genre: 'calcul', ms: 6 },
  { nom: 'looping', etape: 'mobilier', genre: 'calcul', ms: 12 },
  { nom: 'mosaique', etape: 'mobilier', genre: 'calcul', ms: 12 },
  { nom: 'nuit', etape: 'lumiere', genre: 'calcul', ms: 1 },
  { nom: 'sol-vivant', etape: 'sol', genre: 'calcul', ms: 140 },
  { nom: 'fusion', etape: 'mobilier', genre: 'calcul', ms: 34 },
  { nom: 'effets', etape: 'voitures', genre: 'calcul', ms: 96 },
  { nom: 'flotte', etape: 'voitures', genre: 'calcul', ms: 180 },
  { nom: 'personnes', etape: 'personnes', genre: 'calcul', ms: 140 },
  { nom: 'crepes', etape: 'concert', genre: 'calcul', ms: 26 },
  { nom: 'concert', etape: 'concert', genre: 'calcul', ms: 22 },
  { nom: 'foule-corps', etape: 'concert', genre: 'calcul', ms: 180 },
  { nom: 'concert-vue', etape: 'concert', genre: 'calcul', ms: 250 },
  { nom: 'rue', etape: 'mobilier', genre: 'calcul', ms: 10 },
  { nom: 'branchement', etape: 'personnes', genre: 'calcul', ms: 42 },
  { nom: 'differes', etape: 'monuments', genre: 'calcul', ms: 400 },
  { nom: 'visages', etape: 'personnes', genre: 'calcul', ms: 4 },
  { nom: 'programmes', etape: 'matieres', genre: 'programmes', ms: 1450, themes: ['matieres', 'monuments', 'mobilier'] },
  { nom: 'textures', etape: 'lumiere', genre: 'calcul', ms: 99 },
  { nom: 'lots', etape: 'lumiere', genre: 'graphique', ms: 950, poids: 4000, themes: THEMES },
  { nom: 'paquets', etape: 'photos', genre: 'reseau', ms: 3120 },
  { nom: 'paquets-attente', etape: 'photos', genre: 'horloge', ms: 0 },
  { nom: 'programmes-2', etape: 'matieres', genre: 'programmes', ms: 140 },
  { nom: 'textures-2', etape: 'photos', genre: 'calcul', ms: 2 },
  { nom: 'lots-2', etape: 'photos', genre: 'graphique', ms: 140, poids: 700, themes: ['photos', 'personnes'] },
  { nom: 'reglage', etape: 'reglage', genre: 'graphique', ms: 210, poids: 300, max: 1500, retenue: 4500 },
  { nom: 'lieu', etape: 'reglage', genre: 'horloge', ms: 0, max: LIEU_MAX_MS },
];
// photos, ciel et personnes, compressés en route (textures-hd.md)
const PAQUETS_OCTETS = 6.8e6;
const CLE = 'obelisque.charge', BLOC = location.hash === '#test';
const t = () => performance.now();
function memoire(): Record<string, number> | null { try { return JSON.parse(localStorage.getItem(CLE) ?? 'null') as Record<string, number> | null; } catch { return null; } }

const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined, souvenir = BLOC ? null : memoire();
const suivi = new Avancement(UNITES, souvenir, PLAFOND_RESEAU_MS);
/** Ce qui a été annoncé, pour le rapport : [instant, part, secondes annoncées] ; `rallonge` : l'instant où l'annonce a été corrigée. */
export const annonces: [number, number, number | null][] = [];
export let rallonge = 0;
/** Une visite précédente a laissé ses durées : programmes et paquets sont peut-être encore gardés par le téléphone. */
export const revenu = !!souvenir;
// T531 : la zone du dernier lieu joué sera rouverte à la fin (T481) ; son attente est annoncée dès la première seconde, puis suivie
let debit = 0, aRouvrir: ZoneAttendue[] = [];
/** `vu` : débit mesuré sur ces paquets mêmes, dès qu'il en arrive. */
export function prevoirLieu(l: readonly ZoneAttendue[], vu = 0): void { const a = attenteLieu(l.map((z, i) => ({ ...z, arrive: z.arrive || aRouvrir[i]?.arrive === true })), vu || debit); suivi.prevoir('lieu', a.fixe, a.fil, t()); }
if (!BLOC && !/[?&](bench\b|zones=0)/.test(location.search)) try {
  const l = decoderLieu(localStorage.getItem(CLE_LIEU)), rangs = l ? zonesDuLieu(l.x, l.y) : [];
  // paquet gardé par le téléphone à la visite où la zone a été ouverte ; sinon (nouvelle version) il viendra du réseau
  aRouvrir = rangs.map(() => ({ arrive: true, recu: 0, ouverte: false }));
  if (rangs.length) { prevoirLieu(aRouvrir); rangs.forEach((k, i) => { void caches.has(CACHE_ZONES + nomPaquet(ZONES[k])).then(la => { aRouvrir[i].arrive = la; }, () => {}); }); }
} catch { /* stockage bloqué : rien ne sera rouvert */ }
let enCours = '', fini = false, dernierPas = t(), minuterie = 0;
export const durees = (): Record<string, number> => suivi.durees();

// Quand les paquets seront arrivés : octets reçus (Resource Timing : un fichier compte à sa fin) et vitesse à laquelle ils viennent ; avant
// le premier, celle de la page, un peu moins vite (les fichiers s'attendent l'un l'autre). À la visite suivante le téléphone les a gardés : rien à attendre tant que le réseau n'en apporte pas.
export function finReseau(now: number, l: readonly { startTime: number; responseEnd: number; encodedBodySize: number }[], debitPage: number, garde: boolean): number {
  const o = l.reduce((s, x) => s + x.encodedBodySize, 0), reste = PAQUETS_OCTETS * 0.98 - o; if (reste <= 0 || (garde && l.length < 2)) return now;
  const debut = Math.min(...l.map(x => x.startTime)), fin = Math.max(...l.map(x => x.responseEnd));
  if (o < 3e5) return debitPage > 0 ? now + PAQUETS_OCTETS / (0.7 * debitPage) : -1;
  const v = o / Math.max(1, fin - debut), prevu = fin + reste / v;
  // plus rien depuis longtemps à cette vitesse-là : elle est retombée
  return now - fin > 1000 + 1.5e6 / v ? now + reste * (now - debut) / o : Math.max(prevu, now + 200);
}
/** Finesse retenue au minimum : les paquets ne sont pas demandés, leur arrivée n'est pas attendue tant que le réglage n'en a pas décidé (T531). */
let sansPaquets = false;
export function ecarterPaquets(on: boolean): void { sansPaquets = on; }
function regarderReseau(now: number): void {
  const page = nav && nav.transferSize > 3e5 && nav.responseEnd - nav.responseStart > 100 ? nav.transferSize / (nav.responseEnd - nav.responseStart) : 0;
  const f = finReseau(now, (performance.getEntriesByType?.('resource') ?? []).filter(x => x.name.includes('/tex/')) as PerformanceResourceTiming[], page, !!souvenir);
  if (sansPaquets) suivi.reseau(now); else if (f >= 0) suivi.reseau(f);
  if (page) debit = page;
  // une fois l'étape commencée, c'est elle qui dit où elle en est (souvenir.ts)
  if (aRouvrir.length && enCours !== 'lieu') prevoirLieu(aRouvrir);
}
function peindre(): void {
  if (fini || BLOC) return;
  const now = t(); regarderReseau(now); const l = suivi.lire(now), d = annonces[annonces.length - 1];
  if (l.plusLong) rallonge = Math.round(now);
  if (!d || now - d[0] > 1000 || l.plusLong || (d[2] === null && l.resteS !== null)) annonces.push([Math.round(now), +l.part.toFixed(3), l.resteS]);
  avancer(l.part, l.etape, l.resteS, l.plusLong);
}
// Rend la main. Une image n'est attendue (elle coûte jusqu'à 16 ms) que si la dernière date de plus de PEINT_MS ; onglet caché, aucune
// image ne vient : 100 ms au plus
const PEINT_MS = 100, canal = typeof MessageChannel === 'function' ? new MessageChannel() : null, reprises: (() => void)[] = [];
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
/** Part faite de l'unité en cours. */
export function fait(f: number): void { dernierPas = t(); suivi.fraction(enCours, f, dernierPas); }
/** L'essai de la carte graphique (T472) : son prix par millier de caractères, une fois retiré ce qu'une carte
 *  rapide y passe ; dans une petite image, sans rien d'autre à faire, elle va plus vite que pendant les lots (ESSAI_PETIT). LIEN_MS :
 *  liaison au barème, par millier de caractères (mesurable là où le compilateur travaille à part). */
export let essai: Essai | null = null;
const ESSAI_FIL_MS = 85, ESSAI_CARTE_MS = 40, ESSAI_PETIT = 1.3, LIEN_MS = 0.2;
export function graphique(e: Essai | null): void {
  // l'annonce en dépend : la prochaine pause la montre sans attendre
  essai = e; peint = -Infinity; if (e) suivi.graphique((Math.max(0, e.filMs - ESSAI_FIL_MS * suivi.fil('bareme')) + Math.max(0, e.carteMs - ESSAI_CARTE_MS)) * ESSAI_PETIT / e.poids, e.lienMs / e.poids / LIEN_MS);
}
export const prixCarte = (): number | null => suivi.prixPaye(false);
/** Lots de l'unité en cours : part des objets, part des programmes neufs dessinée, et leur poids. */
export function faitGraphique(objets: number, programmes: number, poids: number): void { dernierPas = t(); suivi.lots(enCours, objets, programmes, poids, dernierPas); }
/** L'unité du réseau, qui se fait à côté des autres : demandée, puis (`fini`) tout ce qu'elle apporte est là. */
export function aCote(nom: string, fini = false): void { if (fini) suivi.finit(nom, t()); else suivi.commence(nom, t()); }
export const montrer = (nom: string): void => suivi.montrer(nom);

/** Un montage découpé : il rend le nom de l'unité qui commence, ou une promesse à attendre (calcul fait hors du fil principal). */
type Montage<T> = Generator<string | Promise<unknown> | undefined, T, void>;
export async function derouler<T>(g: Montage<T>): Promise<T> {
  for (;;) { const r = g.next(); if (r.done) return r.value;
    if (typeof r.value === 'string') await etape(r.value); else if (r.value) await r.value; else await souffle(); }
}

/** Tout est prêt : l'écran part, les durées sont retenues pour la prochaine visite. */
export function termine(): void {
  if (fini) return;
  suivi.finit(enCours, t()); clearInterval(minuterie); enCours = '';
  // fini plus tôt que prévu (visite suivante, programmes gardés par le navigateur) : la barre et le dessin ont le temps d'aboutir
  const saut = !BLOC && suivi.reste(t()) > 0.05 * t();
  if (!BLOC) { annonces.push([Math.round(t()), 1, 0]); avancer(1, 'reglage', 0); try { localStorage.setItem(CLE, JSON.stringify({ ...suivi.memoire(), paquets: undefined, 'paquets-attente': undefined })); } catch { /* ignoré */ } }
  fini = true; if (saut) setTimeout(finir, 600); else finir();
}

// Garde contre un vrai blocage : contexte graphique perdu, montage arrêté par une erreur, ou plus rien de fini depuis longtemps
// (l'onglet caché ne compte pas). Le jeu ne part jamais à moitié prêt : l'écran propose RECHARGER (classes de #charge, index.html).
const BLOQUE_MS = 60000, ERREUR_MS = 8000;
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
  const e = document.getElementById('charge'); if (e?.dataset) { e.dataset.vit = '1'; suivi.reprendre(Number(e.dataset.part) || 0); }
  // la page est arrivée ; le script a été lu et ses modules évalués jusqu'ici
  const recu = nav?.responseEnd ?? 0;
  if (recu > 0) { suivi.commence('modules', recu); enCours = 'modules'; }
  if (typeof addEventListener === 'function') addEventListener('error', () => { erreurA ||= t(); });
  minuterie = setInterval(() => { veiller(t(), document.hidden); peindre(); }, 200) as unknown as number;
}
