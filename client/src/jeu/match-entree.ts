// T1400 : on entre au match par la carte et on en sort par la croix. L'entrée est celle de la téléportation (`sauter`, teleport-plan.ts : refus, écran
// noir, sortie de voiture, panne dite), avec un hôte qui charge le stade au lieu d'un lieu de Paris. Le marcheur ne bouge jamais : le match
// se joue dans la même scène, loin au sud (`SITE`), et sortir suffit pour se retrouver où l'on était.
import { creerMatch } from '@shared/match';
import { SITE, type Match } from '@shared/match-types';
import { couperVille } from '../audio';
import { claim, net, sendRelease, sendState } from '../net';
import { fermerSons } from '../audio-match';
import { chargerParc, monterParc } from '../decor/parc';
import { monterBallon } from '../match/ballon';
import { monterCorps } from '../match/corps';
import { fermerTetes, ouvrirTetes } from '../match/tetes';
import type { PaquetParc } from '../match/types';
import { trouver } from './activites';
import { abri, figerParis, nowMs, setAbri, setVerrou, verrou } from './etat';
import { decalerPieces } from './pas';
import { enTrott, maTrott } from './trottinette';
import { coteDe, driving, leaveCarTo, mode, myState } from './voiture';
import { enMatch, fixerMatch } from './match-etat';
import { montrerCarte, type Carte } from './carte-resultat';
import { bloc, t } from './langue';
import { monterEcran } from './match-hud';
import { ouvrirLecon } from './match-lecon';
import { monterMarques } from './match-marques';
import { cacherParis, rendreParis } from './match-paris';
import { fermerVue, imagesMatch, nouveauMatch, ouvrirVue, type Plateau } from './match-vue';
import { body, camera, cars, concertView, NEAR_SPEC, people, renderer, scene, SLOT_SPEC, walker, wPrev } from './monde';
import { envois } from './records';
import { panneZone, type Panne } from './teleport-panne';
import type { Hote } from './teleport-plan';

/** Sans un octet pendant tant de ms, le chargement est abandonné ; puis le temps de monter, et celui d'attendre une image tracée. */
const SANS_RIEN_MS = 20_000, MONTER_MS = 15_000, IMAGE_MS = 2000, TRANCHE_MS = 4;
const horsLigne = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;
const image = () => new Promise<void>(r => { const fin = () => { clearTimeout(filet); r(); }; const filet = setTimeout(fin, 100); requestAnimationFrame(fin); });

let pret: Plateau | null = null, hote: Hote | null = null, sortie = false;
function liberer(p: Plateau): void { scene.remove(p.parc.groupe, p.ballon.groupe, p.marques.groupe); p.corps.rendre(); p.parc.liberer(); p.ballon.liberer(); p.marques.liberer(); }

/** Ce que le téléphone garde : les leçons sues, et le meilleur écart de buts une fois un match gagné ou nul. */
const CLE = 'obelisque.match';
interface Garde { vus: number; ecart: number | null }
function garde(): Garde {
  try { const g = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Garde>; return { vus: Number(g.vus) & 7, ecart: Number.isInteger(g.ecart) ? g.ecart as number : null }; } catch { return { vus: 0, ecart: null }; }
}
function garder(g: Garde): void { try { localStorage.setItem(CLE, JSON.stringify(g)); } catch { /* stockage refusé : rien n'est gardé */ } }
let carte: Carte | null = null;
function fermerCarte(): void { carte?.fermer(); carte = null; body.classList.remove('match-carte'); }
/** La fin : la carte commune (docs/domaines/jeu/cartes-resultat.md). Le score est l'écart de buts ; une défaite ne fait jamais un record. */
function conclure(m: Match): void {
  const avant = garde(), [a, b] = m.score, ecart = a - b, parts = m.possession[0] + m.possession[1], deux = (v: readonly number[]) => bloc(`${v[0]} - ${v[1]}`);
  if (ecart >= 0 && (avant.ecart === null || ecart > avant.ecart)) garder({ ...avant, ecart });
  const issue = t(ecart > 0 ? 'matchVictoire' : ecart ? 'matchDefaite' : 'matchNul');
  fermerCarte(); body.classList.add('match-carte'); carte = montrerCarte({
    jeu: t('matchNom'), mesure: 'points', sens: 'haut', score: ecart, legende: t('matchEcart'), unite: t('matchButs'), unite1: t('matchUnBut'), absolu: 'perso', perso: avant.ecart,
    echec: ecart < 0 ? { titre: issue, raison: t('matchRevanche') } : undefined, sceau: { texte: `${a} - ${b}`, sous: issue, ton: ecart > 2 ? 'diamant' : ecart > 0 ? 'or' : ecart ? 'bronze' : 'argent' },
    details: [{ nom: t('matchTirs'), valeur: deux(m.tirs) }, { nom: t('matchCadres'), valeur: deux(m.cadres) }, { nom: t('matchPossession'), valeur: bloc(`${Math.round(100 * m.possession[0] / (parts || 1))} %`) }, { nom: t('matchPasses'), valeur: deux(m.reussies) }],
  }, { boutons: [{ texte: t('rejouerSki'), principal: true, fait: rejouer }, { texte: t('retourParis'), fait: () => void quitterMatch() }] });
}
const neuf = (): Match => creerMatch((Math.random() * 2 ** 31) | 0);
function rejouer(): void { if (!enMatch()) return; fermerCarte(); fixerMatch(neuf()); nouveauMatch(); monterEcran(() => void quitterMatch()); }
function apprendre(vus: number): void { const g = garde(); if (vus !== g.vus) garder({ ...g, vus }); }

/** Télécharge, puis monte ; null : prêt. Un échec ne laisse rien derrière lui. */
async function preparer(avance: (octets: number) => void): Promise<Panne | null> {
  const coupe = new AbortController(); let recu = 0, muet: ReturnType<typeof setTimeout> | undefined, tard = false, paquet: PaquetParc;
  const veiller = () => { clearTimeout(muet); muet = setTimeout(() => { tard = true; coupe.abort(); }, SANS_RIEN_MS); };
  const abandon = new Promise<never>((_, non) => coupe.signal.addEventListener('abort', () => non(new Error('abandonné'))));
  veiller();
  try { paquet = await Promise.race([chargerParc(coupe.signal, o => { recu = o; veiller(); avance(o); }), abandon]); }
  catch (e) { return panneZone({ nom: 'parc', etat: tard ? 'charge' : 'echec', raison: tard ? '' : String((e as Error)?.message ?? e), recu }, horsLigne()); }
  finally { clearTimeout(muet); }
  const fin = performance.now() + MONTER_MS, lent = (): Panne => panneZone({ nom: 'parc', etat: 'chantier', raison: '' }, false);
  let parc = monterParc(paquet, TRANCHE_MS);
  while (!parc) { if (performance.now() > fin) return lent(); await image(); parc = monterParc(paquet, TRANCHE_MS); }
  try {
    for (;;) {
      // les joueurs prennent les corps des spectateurs proches : on vide la foule juste avant, dans la même tâche que l'entrée
      viderFoule();
      const corps = monterCorps(SLOT_SPEC); if (corps) { pret = { parc, corps, ballon: monterBallon(), marques: monterMarques(), appris: apprendre, fini: conclure }; return null; }
      if (performance.now() > fin) { parc.liberer(); return lent(); }
      await image();
    }
  } catch (e) { parc.liberer(); throw e; }
}
function viderFoule(): void { concertView.vider(); for (let k = 0; k < NEAR_SPEC; k++) people.ailleurs(SLOT_SPEC + k, false); }

/** T1399 : le match ne change rien à Paris. On y retrouve son véhicule à sa place, arrêté, ses pièces et ses amis : Paris est figé dès le noir
 *  (`step`), et ceci garde ce qu'il faut rendre. */
let avant: { verrou: boolean; abri: boolean; t: number } | null = null, lachee = -1;
function lever(): void {
  if (!avant) return;
  figerParis(false); setVerrou(avant.verrou); setAbri(avant.abri); decalerPieces(nowMs - avant.t); avant = null;
}
/** Le stade est là : ce qui roule s'arrête, et ma voiture est rendue au serveur le temps du match (on m'y voit debout à côté). */
function laisser(): void {
  if (enTrott()) maTrott.v = 0;
  if (mode !== 'car') return;
  const c = cars[driving].s; c.vx = c.vy = c.vf = c.slip = 0;
  if (!net.online) return;
  const [dx, dy] = coteDe(c);
  Object.assign(walker, { x: c.x + dx, y: c.y + dy, h: c.h, vx: 0, vy: 0 }); Object.assign(wPrev, { x: walker.x, y: walker.y, h: c.h });
  sendRelease(driving, c.x, c.y, c.h); cars[driving].touched = 0; lachee = driving;
}
/** Au retour : je reprends ma voiture si elle est libre, sinon je suis à pied à côté de sa place. Le serveur de `main` suffit (`re`). */
async function reprendre(): Promise<void> {
  const i = lachee; lachee = -1;
  if (i < 0 || !net.online || mode !== 'car' || driving !== i) return;
  const aPied = () => { if (mode === 'car' && driving === i) leaveCarTo(walker.x, walker.y, cars[i].s.h); };
  const chez = net.carOwner[i]; if (chez !== -1 && chez !== net.id) { aPied(); return; }
  sendState(myState());
  if (!await claim(i, true)) aPied();
}

function entrer(): void {
  const p = pret!; pret = null;
  laisser();
  monterEcran(() => void quitterMatch()); ouvrirLecon(garde().vus);
  fixerMatch(neuf()); ouvrirVue(p);
  for (let i = 0; i < SLOT_SPEC + NEAR_SPEC; i++) people.hide(i);
  scene.add(p.parc.groupe, p.ballon.groupe, p.marques.groupe); cacherParis([p.parc.groupe, p.ballon.groupe, p.marques.groupe]);
  // les programmes de Paris se rendent avant que le match lie les siens. Les repères au sol, cachés jusqu'au coup d'envoi, se compilent derrière le noir : sinon
  // à la première image de jeu
  ouvrirTetes(SLOT_SPEC); renderer.compile(p.marques.groupe, camera, scene);
  couperVille(true); body.classList.add('match'); trouver('match');
}
/** Tout est rendu, sans attendre : Paris, caméra, sons, places de la foule. Sans effet hors du match. */
export function fermerMatch(): void { void fermer(); }
function fermer(): Promise<void> {
  if (pret) { liberer(pret); pret = null; }
  if (!enMatch()) return Promise.resolve();
  fermerCarte(); fermerSons(); fixerMatch(null); const p = fermerVue(); if (p) liberer(p);
  for (let k = 0; k < NEAR_SPEC; k++) people.hide(SLOT_SPEC + k);
  concertView.vider(); rendreParis(); fermerTetes(); couperVille(false); body.classList.remove('match', 'match-gros'); lever();
  return reprendre();
}
/** La croix : écran noir, Paris, et les scores qui attendaient partent. */
export async function quitterMatch(): Promise<void> {
  if (!enMatch() || sortie || !hote) return;
  sortie = true;
  try { await hote.noir(true); await fermer(); envois.relancer(); await image(); await image(); }
  finally { sortie = false; await hote.noir(false); }
}

/** `avance` : octets reçus, pour l'écran noir. L'hôte de la téléportation, tourné vers le match : seul le point du stade lui appartient, tout le reste (l'échec, le retour) va à `h`. */
export function hoteMatch(h: Hote, avance: (octets: number) => void): Hote {
  hote = h; const site = { x: SITE.x, y: SITE.y, h: 0 }, ici = (p: { x: number; y: number }) => p.x === SITE.x && p.y === SITE.y;
  return {
    ...h,
    // ni descente de voiture ou d'engin, ni tour, pièces ou amitiés perdus : le stade se charge, ou rien n'a changé
    descendre() {}, annuler() {},
    // Paris n'a pas été fermé : rien à rouvrir au retour
    charger: p => ici(p) ? preparer(avance) : Promise.resolve(null),
    arrivee: () => site,
    poser: p => { if (ici(p)) entrer(); else h.poser(p); },
    // le verrou et l'abri tiennent tout le match : ni geste, ni coup reçu ; la croix les rend
    geler(on) {
      if (on) { avant = { verrou, abri, t: nowMs }; figerParis(true); }
      h.geler(on);
      if (!on && enMatch()) { setVerrou(true); setAbri(true); } else if (!on) lever();
    },
    async noir(on) { if (!on && enMatch()) { const fin = performance.now() + IMAGE_MS; while (imagesMatch() < 2 && performance.now() < fin) await image(); } return h.noir(on); },
  };
}
