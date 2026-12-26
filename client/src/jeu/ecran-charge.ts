// Écran de chargement, côté jeu (T458) : le moteur du chargement calcule et appelle, ici on montre. Le dessin, le défilé des phrases et
// leurs animations sont dans index.html (#charge et script « place ») : ils vivent avant ce module et continuent fil principal bloqué.
// Aucune animation ne demande d'image au fil principal ; seul un changement ici en coûte une (mesures : performance.md, T458).
// Après un appel, rendre la main une image avant de reprendre un long travail, sinon rien de ce qui vient d'être dit ne se voit.

import { indicateur } from '../prechauffe';

/** Ce que le script « place » d'index.html pose sur l'élément ; `vu` : le jeu a pris la main, le dessin ne démarre plus seul. */
interface Ecran extends HTMLElement { batir(part: number): void; dire(phrases: string[]): void; vu?: boolean }

/** Phrases par étape, à lire entre « On » et « … ». Elles racontent, sans dire l'état exact du travail ; la barre et le temps, eux, disent vrai. */
export const PHRASES: Record<string, string[]> = {
  page: ['installe tout ça sur la place', 'cherche le mode d\'emploi. En hiéroglyphes'],
  sol: ['pose les pavés un par un, dans le bon sens', 'cherche la plage sous les pavés', 'efface les traces de pneus. Enfin, presque toutes', 'balaie la place avant ton arrivée'],
  monuments: ['redresse l\'obélisque', 'dore la pointe de l\'obélisque', 'remplit les fontaines sans éclabousser', 'brosse la crinière des chevaux de marbre'],
  facades: ['aligne les colonnes au cordeau', 'ouvre les volets un par un', 'époussette les balcons'],
  arbres: ['coiffe les arbres des Tuileries', 'déplie les feuilles une par une', 'demande aux arbres de rester en rang'],
  mobilier: ['visse les réverbères dans le bon sens', 'tourne les bancs vers la belle vue', 'compte les bornes. Il en manque une', 'resserre les boulons du looping'],
  voitures: ['explique la priorité à droite', 'cherche à qui est cette voiture rouge', 'teste les klaxons. Pardon, les voisins'],
  personnes: ['apprend aux pigeons à s\'écarter', 'montre aux passants comment flâner', 'distribue les lunettes de soleil', 'rappelle qu\'un câlin, ça se rend'],
  concert: ['fait les essais de voix : un, deux, un, deux', 'retourne les crêpes', 'cherche le chanteur. Il mange une crêpe'],
  lumiere: ['accroche le soleil au bon endroit', 'étire les ombres de l\'après-midi', 'demande aux nuages de passer doucement', 'verse un peu d\'or sur les façades'],
  photos: ['développe les photos', 'accroche le ciel au-dessus des toits', 'nettoie l\'objectif'],
  matieres: ['lustre le marbre et le bronze', 'donne du grain à la pierre', 'froisse les chemises, juste un peu'],
  reglage: ['vérifie que tout est fluide', 'fait un dernier tour de la place', 'règle l\'image pour ton téléphone', 'retient les pigeons encore un instant'],
};

/** Astuces pour débuter, vraies dans le jeu (la règle est citée). Jamais un mot du passage secret. */
export const ASTUCES = [
  'après un câlin, un passant te suit deux minutes.',              // FRIEND_T
  'près d\'une voiture, touche MONTER.',
  'cours droit sur une barrière, tu la franchis.',                 // shared/escalade.ts, sans bouton
  'le frein à main fait déraper la voiture.',                      // shared/drift.ts
  'un ballon cœur t\'emmène à dix mètres de haut.',                // BAL_TOP
  'quatorze pièces à ramasser autour de l\'obélisque.',            // COINS
  'pour le looping, arrive à plus de 71 km/h.',                    // V_TOUR
  'on peut s\'asseoir au bord des fontaines.',                     // jeu/siege.ts, SIEGES_PLACE
];

const melange = <T>(l: T[]): T[] => l.map(x => ({ x, r: Math.random() })).sort((a, b) => a.r - b.r).map(o => o.x);

let fait = 0, trace = 0, rallongeA = 0, etapeDite = '', affiche = Infinity, astuces: string[] | null = null;
const dites = new Set<string>();

/** Temps restant en toutes lettres, sans fausse précision. */
const enClair = (s: number): string => s < 4 ? 'encore quelques secondes' : `encore ${s} s environ`;
const arrondi = (s: number): number => s > 20 ? Math.round(s / 5) * 5 : Math.ceil(s);
/** T472 : l'attente sera plus longue que ce qui avait été dit. */
export const RALLONGE = 'On avait vu trop court : ', RALLONGE_MS = 6000;

/**
 * Où en est le chargement : `part` de 0 à 1 (jamais montrée en recul), clé d'étape (une clé inconnue garde les phrases en cours),
 * secondes restantes ou null (rien n'est montré). Le temps montré ne remonte pas, sauf quand le moteur le dit (`plusLong`) : alors le
 * nouveau chiffre est donné tel quel, et la phrase l'avoue pendant RALLONGE_MS.
 */
export function avancer(part: number, etape: string, resteS: number | null, plusLong = false): void {
  const c = document.getElementById('charge') as Ecran | null;
  if (!c?.batir) return;
  // la page a fini par arriver : « le réseau est peut-être coupé » (script de garde, T94) n'est plus vrai
  if (!c.vu && c.className === 'lent') c.className = '';
  c.vu = true;
  fait = Math.max(fait, Math.min(1, part || 0));
  c.batir(fait);
  if (fait - trace >= 0.004 || (fait === 1 && trace < 1)) {
    trace = fait;
    c.querySelector<HTMLElement>('.barre i')!.style.transform = `scaleX(${fait})`;
    c.querySelector<HTMLElement>('.barre s')!.style.transform = `translateX(${fait * 100}%)`;
  }
  const reste = fait === 1 || resteS === null || !(resteS >= 0) ? null : arrondi(resteS), dit = c.querySelector('.reste')!;
  if (plusLong && reste !== null) { affiche = reste; rallongeA = performance.now(); }
  if (reste !== null && reste <= affiche) affiche = reste;
  const avoue = rallongeA > 0 && affiche >= 4 && performance.now() - rallongeA < RALLONGE_MS;
  const texte = reste === null || reste > affiche * 1.4 + 2 ? '' : (avoue ? RALLONGE : '') + enClair(affiche);
  if (dit.textContent !== texte) dit.textContent = texte;
  if (etape === etapeDite || !(etape in PHRASES) || dites.has(etape)) return;
  etapeDite = etape; dites.add(etape);
  const l = melange(PHRASES[etape]).map(x => `On ${x}…`);
  astuces ??= melange(ASTUCES);
  if (astuces.length) l.splice(1, 0, `Astuce : ${astuces.pop()}`);
  c.dire(l);
}

/** Tout est prêt : barre pleine, place entière, et l'accueil apparaît dessous en fondu (sans fondu sur une page de test). */
export function finir(): void { avancer(1, etapeDite, null); indicateur().fondre(location.hash === '#test'); }
