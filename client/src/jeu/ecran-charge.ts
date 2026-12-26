// Écran de chargement, côté jeu (T458) : le moteur du chargement calcule et appelle, ici on montre. Le dessin, le défilé des phrases et
// leurs animations sont dans index.html (#charge et script « place ») : ils vivent avant ce module et continuent fil principal bloqué.
// Aucune animation ne demande d'image au fil principal ; seul un changement ici en coûte une (mesures : performance.md, T458).
// Après un appel, rendre la main une image avant de reprendre un long travail, sinon rien de ce qui vient d'être dit ne se voit.

import { indicateur } from '../prechauffe';

/** Ce que le script « place » d'index.html pose sur l'élément ; `vu` : le jeu a pris la main, le dessin ne démarre plus seul. */
interface Ecran extends HTMLElement { batir(part: number): void; dire(etape: string): void; vu?: boolean }

let fait = 0, trace = 0, rallongeA = 0, etapeDite = '', affiche = Infinity;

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
  if (etape === etapeDite) return;
  etapeDite = etape;
  c.dire(etape);
}

/** Tout est prêt : barre pleine, place entière, et l'accueil apparaît dessous en fondu (sans fondu sur une page de test). */
export function finir(): void { avancer(1, etapeDite, null); indicateur().fondre(location.hash === '#test'); }
