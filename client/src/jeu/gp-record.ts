// Record absolu du meilleur tour du Grand Prix (T765) : chaque tour bouclé est chronométré, tracé et proposé au leaderboard ; l'écran des
// résultats montre le record à battre et les trois meilleurs ; un record battu est annoncé. La course elle-même reste dans gp.ts.
import type { Course } from '@shared/gp';
import { TOURS } from '@shared/gp';
import { EPREUVE_GP } from '@shared/records';
import { fmtTime } from '@shared/lap';
import { debut, finir, makeTrace, noter as tracer } from '@shared/trace/trace';
import { el } from './monde';
import { t as texte } from './langue';
import { envois, noter } from './records';

/** Durée de l'annonce d'un record battu (s). */
const ANNONCE_S = 4;
const trace = makeTrace();
/** `conduit` : secondes de course conduites ici, pas à pas. Le tour se chronomètre ainsi, comme en solo : en ligne, `c.t` suit l'heure
 *  du serveur et saute après un arrêt du jeu, ce qui laisserait un trou que la relecture refuse. */
let conduit = 0;
/** `depuis` : ce chrono au début du tour en cours ; `tour` : tours déjà relevés ; `reste` : ce qui reste de l'annonce ; `battu` : le record
 *  est tombé pendant cette course ; `montre` : la liste affichée aux résultats. */
let depuis = 0, tour = 0, reste = 0, battu = false, montre: [string, number][] | null = null;
let annonce: HTMLElement, fiche: HTMLElement;

export function brancherRecordGp(): void { annonce = el('gpRecord'); fiche = el('gpAbsolu'); }
/** Sur la grille, au départ comme à « Encore » : la trace repart, et un temps resté sans pseudo est redemandé. */
export function departRecordGp(s: { x: number; y: number }): void {
  arretRecordGp(); conduit = depuis = tour = 0; battu = false; debut(trace, s.x, s.y);
}
/** La course est finie ou quittée : la carte du pseudo peut se montrer sans gêner la conduite. */
export function arretRecordGp(): void { trace.vive = false; reste = 0; montre = null; annonce.textContent = fiche.textContent = ''; envois.relancer(); }

/** Un pas, après `stepCourse` ; `s` : ma voiture. */
export function pasRecordGp(c: Course, s: { x: number; y: number }, dt: number): void {
  if (reste > 0 && (reste -= dt) <= 0) annonce.textContent = '';
  if (c.ph === 'feux') return;
  conduit += dt;
  const moi = c.pilotes[0];
  if (moi.tour > tour) {
    const temps = conduit - depuis; tour = moi.tour; depuis = conduit;
    if (noter(EPREUVE_GP, temps, finir(trace, temps, s.x, s.y), true)) {
      battu = true; reste = ANNONCE_S; montre = null; annonce.textContent = `${texte('recordAbsolu')} ${fmtTime(temps)}`;
    }
    if (tour < TOURS) debut(trace, s.x, s.y); else envois.relancer();
  } else tracer(trace, conduit - depuis, s.x, s.y);
  if (c.ph === 'fini') resultats();
}
/** Le record à battre et les trois meilleurs, refaits quand le tableau change. */
function resultats(): void {
  const l = envois.meilleurs(EPREUVE_GP);
  if (l === montre) return;
  montre = l; fiche.replaceChildren();
  // les noms viennent d'ailleurs : du texte, jamais du HTML
  const ligne = (balise: 'b' | 'div', t: string) => { const e = document.createElement(balise); e.textContent = t; fiche.append(e); };
  if (battu) ligne('b', texte('recordAbsolu'));
  if (!l.length) return;
  ligne('b', texte('recordAbsoluDe', { t: fmtTime(l[0][1]), nom: l[0][0] }));
  if (l.length > 1) ligne('div', l.slice(1).map(([nom, t], i) => `${i + 2}. ${nom} ${fmtTime(t)}`).join(' · '));
}
