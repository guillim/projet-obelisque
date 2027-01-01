// Record absolu du meilleur tour du Grand Prix (T765) : chaque tour bouclé est chronométré, tracé et proposé au leaderboard ; l'écran des
// résultats (carte commune) montre mon meilleur tour face au record d'avant la course ; un record battu est annoncé. La course elle-même reste dans gp.ts.
import type { Course } from '@shared/gp';
import { TOURS } from '@shared/gp';
import { EPREUVE_GP } from '@shared/records';
import { fmtTime } from '@shared/lap';
import { debut, finir, makeTrace, noter as tracer } from '@shared/trace/trace';
import { el } from './monde';
import { bloc, ordinal, t as texte } from './langue';
import { montrerCarte, type Bouton, type Carte, type Ligne, type Resultat } from './carte-resultat';
import { avant, bat, envois, noter } from './records';

/** Durée de l'annonce d'un record battu (s). */
const ANNONCE_S = 4;
const trace = makeTrace();
/** `conduit` : secondes de course conduites ici, pas à pas. Le tour se chronomètre ainsi, comme en solo : en ligne, `c.t` suit l'heure
 *  du serveur et saute après un arrêt du jeu, ce qui laisserait un trou que la relecture refuse. */
let conduit = 0;
/** `depuis` : ce chrono au début du tour en cours ; `tour` : tours déjà relevés ; `reste` : ce qui reste de l'annonce. */
let depuis = 0, tour = 0, reste = 0;
/** Mon meilleur tour de cette course (Infinity : aucun) et le record absolu auquel il se compare, lu avant la course ;
 *  `sur` : le serveur avait répondu quand il a été lu, un tour peut donc être dit le battre. */
let meilleur = Infinity, aBattre: Resultat['absolu'] = 'inconnu', sur = false, valable = true, carte: Carte | null = null;
/** Mon meilleur tour de toujours, gardé sur le téléphone. */
const CLE_TOUR = 'obelisque.gp.tour';
function monRecord(): number | null { let v = NaN; try { v = parseFloat(localStorage.getItem(CLE_TOUR) ?? ''); } catch { /* ignoré */ } return v > 0 ? v : null; }
let annonce: HTMLElement;

export function brancherRecordGp(): void { annonce = el('gpRecord'); }
/** Sur la grille, au départ comme à « Encore » : la trace repart. Le pseudo n'est pas demandé ici : sa fiche couvrirait les feux. */
export function departRecordGp(s: { x: number; y: number }): void {
  arreter(); conduit = depuis = tour = 0; meilleur = Infinity; aBattre = avant(EPREUVE_GP); sur = envois.connu(); valable = true; debut(trace, s.x, s.y);
}
const arreter = (): void => { trace.vive = false; reste = 0; carte?.fermer(); carte = null; annonce.textContent = ''; };
/** La course est quittée : la fiche du pseudo peut se montrer sans gêner la conduite ni couvrir la carte d'arrivée. */
export function arretRecordGp(): void { arreter(); envois.relancer(); }

/** Un pas, après `stepCourse` ; `s` : ma voiture. */
export function pasRecordGp(c: Course, s: { x: number; y: number }, dt: number): void {
  if (reste > 0 && (reste -= dt) <= 0) annonce.textContent = '';
  if (c.ph === 'feux') return;
  conduit += dt;
  const moi = c.pilotes[0];
  if (moi.tour > tour) {
    const temps = conduit - depuis; tour = moi.tour; depuis = conduit;
    // le tableau n'est arrivé qu'après le départ : aucun de mes tours n'y est encore
    if (!sur && tour === 1) { aBattre = avant(EPREUVE_GP); sur = envois.connu(); }
    const r = noter(EPREUVE_GP, temps, finir(trace, temps, s.x, s.y), true);
    if (temps < meilleur) {
      const battu = bat(temps, aBattre); meilleur = temps; valable = r !== 'inconnu' && (sur || !battu);
      // au dernier tour, c'est la carte d'arrivée qui le dit
      if (tour < TOURS && valable && battu) { reste = ANNONCE_S; annonce.textContent = `${texte('recordAbsolu')} ${fmtTime(temps)}`; }
    }
    if (tour < TOURS) debut(trace, s.x, s.y);
  } else tracer(trace, conduit - depuis, s.x, s.y);
}
/** La carte d'arrivée : mon meilleur tour face au record absolu, ma place au sceau, le classement à côté. */
export function montrerArriveeGp(classement: Ligne[], boutons: Bouton[]): void {
  const perso = monRecord(), score = meilleur === Infinity ? null : meilleur; carte?.fermer();
  if (score !== null && score < (perso ?? Infinity)) try { localStorage.setItem(CLE_TOUR, String(score)); } catch { /* ignoré */ }
  carte = montrerCarte({
    jeu: 'Grand Prix', lieu: 'Champs-Élysées', mesure: 'temps', sens: 'bas', score, legende: texte('carteTour'), absolu: valable ? aBattre : 'inconnu', perso,
    sceau: { texte: ordinal(classement.findIndex(x => x.moi) + 1), sous: bloc(`/ ${classement.length}`) }, classement,
  }, { boutons });
}
