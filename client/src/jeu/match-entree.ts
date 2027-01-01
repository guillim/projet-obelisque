// T1400 : on entre au match par la carte et on en sort par la croix. L'entrée est celle de la téléportation (`sauter`, teleport-plan.ts : refus, écran
// noir, sortie de voiture, panne dite), avec un hôte qui charge le stade au lieu d'un lieu de Paris. Le marcheur ne bouge jamais : le match
// se joue dans la même scène, loin au sud (`SITE`), et sortir suffit pour se retrouver où l'on était.
import { creerMatch } from '@shared/match';
import { SITE } from '@shared/match-types';
import { couperVille } from '../audio';
import { chargerParc, monterParc } from '../decor/parc';
import { monterBallon } from '../match/ballon';
import { monterCorps } from '../match/corps';
import type { PaquetParc } from '../match/types';
import { trouver } from './activites';
import { setAbri, setVerrou } from './etat';
import { enMatch, fixerMatch } from './match-etat';
import { monterEcran } from './match-hud';
import { cacherParis, rendreParis } from './match-paris';
import { fermerVue, imagesMatch, ouvrirVue, type Plateau } from './match-vue';
import { body, concertView, NEAR_SPEC, people, scene, SLOT_SPEC } from './monde';
import { envois } from './records';
import { panneZone, type Panne } from './teleport-panne';
import type { Hote } from './teleport-plan';

/** Sans un octet pendant tant de ms, le chargement est abandonné ; puis le temps de monter, et celui d'attendre une image tracée. */
const SANS_RIEN_MS = 20_000, MONTER_MS = 15_000, IMAGE_MS = 2000, TRANCHE_MS = 4;
const horsLigne = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;
const image = () => new Promise<void>(r => { const fin = () => { clearTimeout(filet); r(); }; const filet = setTimeout(fin, 100); requestAnimationFrame(fin); });

let pret: Plateau | null = null, hote: Hote | null = null, sortie = false;
function liberer(p: Plateau): void { scene.remove(p.parc.groupe, p.ballon.groupe); p.corps.rendre(); p.parc.liberer(); p.ballon.liberer(); }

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
      const corps = monterCorps(SLOT_SPEC); if (corps) { pret = { parc, corps, ballon: monterBallon() }; return null; }
      if (performance.now() > fin) { parc.liberer(); return lent(); }
      await image();
    }
  } catch (e) { parc.liberer(); throw e; }
}
function viderFoule(): void { concertView.vider(); for (let k = 0; k < NEAR_SPEC; k++) people.ailleurs(SLOT_SPEC + k, false); }

function entrer(): void {
  const p = pret!; pret = null;
  monterEcran(() => void quitterMatch());
  fixerMatch(creerMatch((Math.random() * 2 ** 31) | 0)); ouvrirVue(p);
  for (let i = 0; i < SLOT_SPEC + NEAR_SPEC; i++) people.hide(i);
  scene.add(p.parc.groupe, p.ballon.groupe); cacherParis([p.parc.groupe, p.ballon.groupe]);
  couperVille(true); body.classList.add('match'); trouver('match');
}
/** Tout est rendu, sans attendre : Paris, caméra, sons, places de la foule. Sans effet hors du match. */
export function fermerMatch(): void {
  if (pret) { liberer(pret); pret = null; }
  if (!enMatch()) return;
  fixerMatch(null); const p = fermerVue(); if (p) liberer(p);
  for (let k = 0; k < NEAR_SPEC; k++) people.hide(SLOT_SPEC + k);
  concertView.vider(); rendreParis(); couperVille(false); body.classList.remove('match'); setVerrou(false); setAbri(false);
}
/** La croix : écran noir, Paris, et les scores qui attendaient partent. */
export async function quitterMatch(): Promise<void> {
  if (!enMatch() || sortie || !hote) return;
  sortie = true;
  try { await hote.noir(true); fermerMatch(); envois.relancer(); await image(); await image(); }
  finally { sortie = false; await hote.noir(false); }
}

/** `avance` : octets reçus, pour l'écran noir. L'hôte de la téléportation, tourné vers le match : seul le point du stade lui appartient, tout le reste (l'échec, le retour) va à `h`. */
export function hoteMatch(h: Hote, avance: (octets: number) => void): Hote {
  hote = h; const site = { x: SITE.x, y: SITE.y, h: 0 }, ici = (p: { x: number; y: number }) => p.x === SITE.x && p.y === SITE.y;
  return {
    ...h,
    // Paris n'a pas été fermé : rien à rouvrir au retour
    charger: p => ici(p) ? preparer(avance) : Promise.resolve(null),
    arrivee: () => site,
    poser: p => { if (ici(p)) entrer(); else h.poser(p); },
    // le verrou et l'abri tiennent tout le match : ni geste, ni coup reçu ; la croix les rend
    geler(on) { h.geler(on); if (!on && enMatch()) { setVerrou(true); setAbri(true); } },
    async noir(on) { if (!on && enMatch()) { const fin = performance.now() + IMAGE_MS; while (imagesMatch() < 2 && performance.now() < fin) await image(); } return h.noir(on); },
  };
}
