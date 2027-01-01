// La police de la Butte, branchée au jeu (T1252, B1659). Deux appels suffisent : `demarrerPolice` et `arreterPolice`.
// Le pas, la pose et le dessin sont appelés par pas.ts et rendu.ts ; tout le déroulé est dans police-chasse.ts.
import { epingle } from '@shared/comportements/caracteres/postes';
import { VENDOR } from '@shared/camion';
import { free } from '@shared/actor';
import { flying } from '@shared/balloon';
import { propDiscs, type Disc } from '@shared/duo';
import { LOOP_CLAP, type Pose } from '../people';
import { coupDeSifflet, slap, thud, whoosh } from '../audio';
import { readStick } from '../input';
import { allCarStates, avoid, crepes, meBody, minds, pedVus, peds, people, shown, SLOT_PED, world } from './monde';
import { abri, footYaw, setVerrou } from './etat';
import { mode } from './voiture';
import { HEURTS_POLICE } from './calins';
import { placer } from './biathlon';
import { pedAct } from './coups';
import { duoArret, duoRelache } from './plaquage';
import { surEpaule } from './neige-butte';
import { pretes, creerChasse, esquiverChasse, figeChasse, pasChasse, rendreChasse, type Chasse, type Hote } from './police-chasse';
import { cacherHabits, dessinerHabits, HABIT, montrerCarton, noircir, preparerHabits, retirerCarton } from './police-habits';

let chasse: Chasse | null = null, skis: () => boolean = () => false, arrestations = 0;
const disques: Disc[] = [], passer = () => { if (chasse) chasse.appui = true; };

const HOTE: Hote = {
  peds, moi: meBody,
  prenable: i => { const p = peds[i]; return i !== VENDOR && i < pedVus && !epingle(i) && shown(i) && free(p) && !flying(p.fly) && p.fly.alt <= 0 && !(crepes.hold[i] > 0) && p.lull <= 0 && minds[i].fr <= 0 && !pretes[i]; },
  preter: (i, oui) => { pretes[i] = oui ? 1 : 0; minds[i].calm = oui || epingle(i); pedAct[i] = -1; people.habiller(SLOT_PED + i, oui ? HABIT : null); },
  aPied: () => mode === 'foot', abri: () => abri,
  cars: () => allCarStates, discs: () => propDiscs(world.props, disques),
  eviter: () => avoid, heurts: HEURTS_POLICE,
  plaquer: (i, a) => duoArret(i, a), relacher: () => duoRelache(), verrouiller: oui => setVerrou(oui), replacer: (x, y, h) => placer(x, y, h),
  effet: (type, loin, amende) => {
    const v = Math.max(0, 1 - loin / 45);
    if (type === 'alerte') coupDeSifflet(v);
    else if (type === 'plonge') whoosh(v);
    else if (type === 'rate') thud(v * 0.6);
    else if (type === 'menottes') slap(0.45);
    else if (type === 'carton') montrerCarton(amende, passer);
    else if (type === 'fondu') { retirerCarton(); noircir(true, passer); }
    else if (type === 'reprise' || type === 'annule') { retirerCarton(); noircir(false, passer); }
  },
};

export const policeActive = (): boolean => chasse !== null;
/** Une arrestation est en cours, debout comme au sol : de la saisie à la reprise. */
export const policeTient = (): boolean => chasse !== null && chasse.regle.prise.phase !== 'aucune';
/** Pour les essais et la sonde. */
export const chassePolice = (): Chasse | null => chasse;
/** Démarre la police ; `enSkis` dit si je me suis élancé (par défaut : les skis ont quitté l'épaule) ; ils s'arrêtent alors, et l'un
 *  applaudit. Faux : personne à emprunter. */
export function demarrerPolice(enSkis: () => boolean = () => !surEpaule()): boolean {
  arreterPolice();
  skis = enSkis; preparerHabits();
  chasse = creerChasse(HOTE, skis(), arrestations);
  document.body.classList.toggle('police', !!chasse && !skis());
  return chasse !== null;
}
/** Rend la police : corps à leur place, commandes et boutons rendus. */
export function arreterPolice(): void {
  if (!chasse) return;
  const c = chasse; chasse = null; arrestations = c.regle.arrestations; rendreChasse(c); cacherHabits(); document.body.classList.remove('police');
}
export function pasPoliceJeu(dt: number): void {
  if (!chasse) return;
  const descend = skis();
  document.body.classList.toggle('police', !descend);
  if (!pasChasse(chasse, descend, dt)) arreterPolice();
}
export const figePolice = (): boolean => chasse !== null && figeChasse(chasse);
/** ESQUIVER (bouton ou touche) : du côté du stick. */
export function esquiverJeu(): void {
  if (!chasse || mode !== 'foot') return;
  const st = readStick(), fx = Math.cos(footYaw), fy = Math.sin(footYaw);
  if (esquiverChasse(chasse, fx * st.y + fy * st.x, fy * st.y - fx * st.x)) whoosh(0.5);
}
/** Ma pose : les mains dans le dos. */
export function poseMenottes(p: Pose): void { if (chasse && chasse.mains > 0) p.menottes = chasse.mains; }
/** Le policier qui se ramasse, plonge ou reste étalé penche en avant. */
export function posePolice(i: number, q: Pose): void {
  if (!chasse || !pretes[i]) return;
  const k = chasse.rangs.indexOf(i), t = k < 0 ? 0 : chasse.bascule[k];
  if (t > 0.01) { q.tilt = t; q.avant = true; }
  if (k >= 0 && k === chasse.bravo) { q.loop = LOOP_CLAP; q.loopT = chasse.bravoT / 1.9 % 1; q.speed = 0; }
}
export function renderPolice(temps: number): void { if (chasse) dessinerHabits(chasse, temps); }
