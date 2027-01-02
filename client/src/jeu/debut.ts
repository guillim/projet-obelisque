// T1440 : les premiers pas dans la page (règles : jeu/debut-plan.ts, mémoire : jeu/debut-memoire.ts). Une ligne et la croix « Passer »
// (#debut dans index.html), le bouton concerné cerclé d'or, et à la fin l'offre du Grand Prix (jeu/guide.ts). Fini, tout est ôté de la page
// et plus rien n'est lu.
import { flying } from '@shared/balloon';
import { hypot } from '@shared/maths';
import { look, stick } from '../input';
import { lulled } from './calins';
import { carteOuverte, touche } from './carte';
import { noterDebut, NEUF } from './debut-memoire';
import { grandPrixOuvert, lancerGuide } from './guide';
import { creerDebut, type Ligne, type Vu } from './debut-plan';
import { abri, verrou } from './etat';
import { horsService } from './explosions';
import { t } from './langue';
import { cars, DT, el, meBody, walker } from './monde';
import { busy } from './plaquage';
import { regimeMonture } from './trottinette';
import { carFree, mode, usageMonter } from './voiture';

/** Une voiture libre à moins de ceci (m). */
const PRES = 30;
// classes du corps de page : un autre monde, un manège, une épreuve ou une vue qui a son propre écran
const AILLEURS = ['passage', 'ailleurs', 'manege', 'saut', 'gp', 'arc', 'pigeon', 'descente', 'levriers', 'police', 'lecture', 'stade'];
// cartes posées par-dessus le jeu (résultat, pseudo, rechargement, téléportation, roue des émoticônes)
const PAR_DESSUS = '.cr-carte,#fiche.on,#frais.on,#tele.on,#emowheel.open';

let debut = NEUF ? creerDebut() : null;
let montree: Ligne | null = null, surCarte = false, note = false, guide: ReturnType<typeof lancerGuide> | null = null;
const boite = typeof document === 'undefined' ? null : document.getElementById('debut');
const couche = debut ? matchMedia('(orientation:portrait) and (pointer:coarse)') : null;

const vu: Vu = {
  dt: DT, marche: false, regard: 0, monte: false, carte: false, occupe: false, offrePossible: grandPrixOuvert,
  voitureLibre: () => cars.some((c, i) => carFree(i) && !horsService(i) && hypot(c.s.x - walker.x, c.s.y - walker.y) < PRES),
};
const occupe = (): boolean => verrou || abri || meBody.down > 0 || meBody.stag > 0 || lulled() || busy() || flying(meBody.fly) || document.hidden
  || couche!.matches || AILLEURS.some(c => document.body.classList.contains(c)) || document.querySelector(PAR_DESSUS) !== null;

const cercler = (id: string, oui: boolean): void => { el(id).classList.toggle('guide', oui); };
function montrer(l: Ligne | null): void {
  montree = l; surCarte = vu.carte;
  boite!.classList.toggle('on', l !== null);
  boite!.classList.toggle('secrets', l === 'secrets' && surCarte);
  boite!.classList.toggle('offre', l === 'offre');
  const b = el('debutPasser').querySelector('b')!;
  b.removeAttribute('data-t'); b.textContent = t(l === 'offre' ? 'debutTard' : 'passer');
  cercler('joyhint', l === 'glisse'); cercler('plan', l === 'carte');
  if (l) boite!.querySelector('span')!.textContent = l === 'glisse' ? t('debutGlisse') : l === 'monter' ? t('debutMonter', { bouton: t('monter') }) : l === 'carte' ? t('debutCarte') : l === 'secrets' ? t('debutSecrets') : t('debutOffre');
  if (l === 'offre') el('debutOui').textContent = t('debutOui');
}
function finir(garder = false): void { montrer(null); cercler('enter', false); if (!garder) boite!.remove(); debut = null; }
// l'offre acceptée : la boîte passe au guide, son second bouton disparaît
function accepter(): void {
  if (!debut || montree !== 'offre') return;
  finir(true); el('debutOui').remove(); boite!.classList.add('route');
  guide = lancerGuide(boite!, el('debutPasser').querySelector('b')!, () => { guide = null; });
}

/** Un pas de jeu. Rien n'est alloué ; une fois fini, un seul test. */
export function pasDebut(): void {
  if (!debut) { guide?.pas(occupe() || carteOuverte()); return; }
  const auVolant = mode === 'car';
  vu.marche = !auVolant && hypot(stick.x, stick.y) > 0.3;
  vu.regard = look.vu;
  vu.monte = auVolant || regimeMonture()[0] > 0;
  vu.carte = carteOuverte();
  vu.occupe = occupe();
  const l = debut.pas(vu);
  // la ligne des « ? » change de place quand la carte s'ouvre ou se ferme
  if (l !== montree || (l === 'secrets' && vu.carte !== surCarte)) montrer(l);
  // le bouton MONTER ne paraît qu'à portée ; devant tout autre usage (libellé différent), il n'est pas cerclé
  if (l === 'monter') cercler('enter', usageMonter() === null);
  else cercler('enter', false);
  if (l && !note) { note = true; noterDebut(); }
  if (debut.fini) finir();
}

if (debut) {
  touche(el('debutPasser'), () => { if (guide) guide.arreter(); else if (debut) { debut.passer(); noterDebut(); finir(); } });
  touche(el('debutOui'), accepter);
} else boite?.remove();
