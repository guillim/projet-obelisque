// Zones au-delà de la place (T190), côté jeu : ce que le moteur (client/src/zones/) ne sait pas. Ce qui interdit de charger
// (finesse au minimum, banc, nuit ; T196 : plus les paquets photo et personnes) et ce qui oblige à fermer (passage, autre
// monde, banc, serveur en ligne qui ne connaît pas les zones). `?zones=0` les coupe ; `?zones=1` charge sans attendre la finesse (tests). Peu d'imports, et aucun
// accès au monde avant la première image : des essais chargent le pas avec un monde factice.
import type { PorteBarree } from '@shared/portes';
import { AIRES, dansAire, zoneOuverte, ZONES } from '@shared/zones';
import { hypot } from '@shared/maths';
import { GRILLE } from '@shared/world';
import type { Object3D } from 'three';
import { animerGrille, animerPont } from '../decor/portail';
import { net } from '../net';
import { droits, GEL, REGLES, type Droits } from '../zones/cycle';
import { decalageCiel, placeHorsDePortee, reculDe, VUE } from '../zones/recul';
import { brancherZones, etatZones, imageZones, oublierEchecs, pasZones, portesFermees, porteAttendue, presZones, viserZones, zonesGardees } from '../zones/zones';
import { camera, renderer, scene } from './monde';
import { LIEU_MAX_MS, patience, zonesDuLieu, type ZoneAttendue } from './attente-lieu';
import { imagePlaceLoin, inscrirePlaceLoin } from './place-loin';
import { panneZone, type Panne } from './teleport-panne';

const choix = typeof location === 'undefined' ? '0' : new URLSearchParams(location.search).get('zones'), coupees = choix === '0', forcees = choix === '1';
// T193 : `?loin=0` garde toute la place dessinée et simulée vue d'une zone (pour chronométrer l'écart sur un téléphone)
let loin = typeof location === 'undefined' || new URLSearchParams(location.search).get('loin') !== '0';
/** Coupe ou remet l'effacement de la place par la distance (sonde `test/zones.mjs`) ; rend l'état. */
export function placeLoin(on?: boolean): boolean { if (on !== undefined) loin = on; return loin; }
const MINIMUM = 'finesse au minimum';
let voute: Object3D | null = null;
let branchees = false, enVeille = false, attente = 'pas encore de première image', paquetsFinis = false;
/** Paquets photo et personnes arrivés ou écartés (crochet de test : mesure de leur arrivée avec et sans zone). */
export const paquetsArrives = (): boolean => paquetsFinis;
/** Vrai tant que mon joueur est au-delà de la ligne de veille d'une zone (docs/domaines/zones.md). */
export const zoneVeille = (): boolean => enVeille;
let dort = false;
/** T193 : vrai quand plus aucune personne de la place n'est à portée de vue (marge de 10 m pour s'endormir, 5 m pour se
 *  réveiller) : la foule du concert et d'ambiance, propre à ce téléphone, n'est alors plus simulée. */
export function fouleDort(): boolean { dort = placeHorsDePortee(VUE.recul, dort ? 5 : 10); return dort; }
/** Pourquoi rien ne se charge maintenant, ou '' : dit dans le rapport iPhone. */
export const attenteZones = (): string => (coupees ? 'coupées (?zones=0)' : droitsJeu().raison);
// objets gardés : aucune allocation par pas
const ETAT = { enLigne: false, serveurZones: false, ailleurs: false, banc: false, attente: '' }, DROITS: Droits = { peutCharger: false, doitFermer: false, raison: '' };
function droitsJeu(): Droits {
  ETAT.enLigne = net.online && !zonesGardees(); ETAT.serveurZones = net.zones; ETAT.ailleurs = GEL.ailleurs || toutFermer; ETAT.banc = GEL.banc; ETAT.attente = zonesGardees() ? '' : attente;
  return droits(ETAT, DROITS);
}

/** Un pas de simulation : `s` mon joueur (à pied ou sa voiture ; `roule` : il conduit une voiture, T625 ; `pied` : ses jambes seules l'avancent, T744), `t` l'horloge du jeu en secondes. */
const RIEN: ArrayLike<number> = [];
/** `occupee(s, t, force)` : ce qui reste de mobile dans la zone (jeu/zones-mobiles.ts ; donné par le pas, ce fichier n'importe pas le monde simulé). */
export function stepZones(s: { x: number; y: number; vx: number; vy: number }, t: number, occupee: (s: { x: number; y: number }, t: number, force: boolean) => ArrayLike<number>, roule = false, pied = false): void {
  if (!branchees) return;
  // T721 : pendant une téléportation, les zones suivent le lieu visé et non mon corps, resté au départ sous l'écran noir
  if (cible) { s = cible; roule = pied = false; }
  // T193 : recul de mon joueur hors de la place ; nul sur la place et dans les autres mondes (rien n'y est retiré)
  VUE.recul = GEL.ailleurs || !loin ? 0 : reculDe(s.x, s.y);
  VUE.autos = VUE.recul > 0 ? reculDe(s.x, 0) : 0; VUE.x = s.x; VUE.y = s.y;
  const d = droitsJeu();
  // T1397 : un téléphone à la finesse minimale ne charge rien en passant, mais la porte devant laquelle on attend s'ouvre, et toutes ensuite tant
  // qu'une zone est ouverte ; avant, la sortie restait fermée sans un mot
  const peine = !d.doitFermer && attente === MINIMUM && (AIRES.length > 0 || porteAttendue(t) >= REGLES.PATIENCE);
  pasZones(t, s.x, s.y, s.vx, s.vy, d.peutCharger || peine, d.doitFermer, AIRES.length > 0 ? occupee(s, t, d.doitFermer) : RIEN, net.online ? net.niveauZones : Infinity, roule, pied, peine);
}
const AUCUNE: readonly PorteBarree[] = [];
/** T550 : les barrières de chargement fermées devant mon joueur (shared/portes.ts), aucune dans les autres mondes. */
export const barrieres = (): readonly PorteBarree[] => (branchees && !GEL.ailleurs ? portesFermees() : AUCUNE);
/** Une image, avant le rendu : `paquets` vrai quand photos et personnes sont arrivées (ou n'arriveront pas ; dit par le crochet
 *  de test seulement : depuis T196 la sortie ne les attend plus), `finesseMin` vrai tant que la finesse est à son minimum ou que
 *  les paquets l'attendent, `envoi` vrai si un paquet vient d'envoyer des octets de texture dans cette image (le chantier d'une
 *  zone passe alors son tour). Une zone ne coûte rien à un téléphone qui peine. */
export function imageDesZones(paquets: boolean, finesseMin: boolean, envoi: boolean, tranche?: number): void {
  paquetsFinis = paquets;
  animerPont(); animerGrille(GRILLE.levee);   // même zones coupées : le stade d'hiver ouvre aussi ce portail
  if (coupees) return;
  if (!branchees) { branchees = true; brancherZones({ scene, renderer, camera, veille: on => { enVeille = on; } }); inscrirePlaceLoin(scene); }
  attente = forcees || saut || !finesseMin ? '' : MINIMUM;
  imageZones(envoi, tranche);
  // T192 : la voûte du ciel suit la caméra au-delà de 300 m : d'une zone lointaine, elle reste en deçà du plan lointain
  // rien à chercher tant qu'aucune zone n'a été ouverte
  if (AIRES.length > 0) voute ??= scene.getObjectByName('ciel') ?? null;
  if (voute) voute.position.set(decalageCiel(camera.position.x), 0, decalageCiel(camera.position.z));
  imagePlaceLoin(camera);   // T193 : le petit mobilier de la place s'efface par la distance, vu d'une zone
}
/** T481, avant le départ : ouvre la zone où est (x, y), et sa parente (ou une zone liée) si leur porte se voit de là. Rend la main quand elles sont
 *  ouvertes, quand la sienne a échoué ou n'a pas le droit de charger, ou au bout de LIEU_MAX_MS ; sans effet sur la place.
 *  `saut` (T754) : la sienne est attendue tant qu'elle avance (`patience`), la parente toujours LIEU_MAX_MS au plus ; T755 : une
 *  coupure du réseau y redemande le paquet après une pause (REPRISE_MS, doublée jusqu'à REPRISE_MAX_MS), jamais hors ligne.
 *  `image` reçoit où en est chaque zone, et le débit de leurs paquets (T531 : le temps annoncé). */
const TRANCHE_ECRAN_MS = 50, REPRISE_MS = 1000, REPRISE_MAX_MS = 4000;
const horsLigne = () => typeof navigator !== 'undefined' && navigator.onLine === false;
export async function chargerZonesDe(x: number, y: number, paquets: () => boolean, finesseMin: () => boolean, image: (l: readonly ZoneAttendue[], debit: number) => Promise<void>, saut = false): Promise<void> {
  const rangs = zonesDuLieu(x, y), [k, p = -1] = rangs; if (!rangs.length) return;
  const ou = { x, y, vx: 0, vy: 0 }, fin = performance.now() + LIEU_MAX_MS;
  // une coupure du réseau seulement : ni refus, ni paquet absent ou illisible
  const coupure = (j: number) => saut && etatZones()[j].etat === 'echec' && panneZone(etatZones()[j], horsLigne()).quoi === 'reseau';
  const attendue = (j: number) => j >= 0 && !zoneOuverte(ZONES[j].nom) && (etatZones()[j].etat !== 'echec' || coupure(j));
  let pause = REPRISE_MS, reprise = 0;
  const tient = saut ? patience(performance.now()) : null, dans = () => performance.now() < fin;
  // seul ce qui est acquis compte : un nouvel essai qui n'a encore rien reçu n'est pas un progrès
  const acquis = rangs.map(() => '');
  const signe = () => rangs.map((j, i) => {
    const z = etatZones()[j];
    if (z.etat === 'chantier' || z.etat === 'ouverte') acquis[i] = z.etat;
    else if (z.etat === 'charge' && (z.recu > 0 || z.enMain)) acquis[i] = `${z.recu} ${z.enMain}`;
    return acquis[i];
  }).join();
  const encore = () => (attendue(k) ? (tient ? tient(performance.now(), signe(), typeof document !== 'undefined' && !!document.hidden) : dans())
    : zoneOuverte(ZONES[k].nom) && attendue(p) && dans());
  viserZones(k, p);
  try {
    while (encore()) {
      const j = attendue(k) ? k : p;
      if (coupure(j)) {
        if (!reprise) reprise = performance.now() + pause;
        else if (performance.now() >= reprise) { oublierEchecs([j]); reprise = 0; pause = Math.min(2 * pause, REPRISE_MAX_MS); }
      }
      imageDesZones(paquets(), finesseMin(), false, TRANCHE_ECRAN_MS);
      stepZones(ou, performance.now() / 1000, () => RIEN);
      if (!branchees || !droitsJeu().peutCharger) return;
      const l = rangs.map(j => etatZones()[j]), vu = l.find(z => z.etat === 'charge' && z.recu > 3e5);
      await image(l.map((z, i) => ({ arrive: z.etat !== 'repos' && z.etat !== 'charge', recu: z.recu, ouverte: zoneOuverte(ZONES[rangs[i]].nom) })), vu ? vu.recu / Math.max(1, performance.now() - vu.debut) : 0);
    }
  } finally { viserZones(-1, -1); }
}
let cible: { x: number; y: number; vx: number; vy: number } | null = null, toutFermer = false;
// T753 : un saut charge sous l'écran noir, qui ne coûte aucune image : la finesse au minimum ne le retient pas (marcher vers une zone, si)
let saut = false;
/** T721 : les zones suivent de nouveau mon joueur. */
export const lacherCible = (): void => { cible = null; toutFermer = saut = false; };
/** T721, sous l'écran noir : ouvre les zones qu'il faut pour se tenir en (x, y) en venant de `de`. Si elles ne sont pas déjà toutes
 *  ouvertes, ou si le saut est long, tout ferme d'abord (une zone hors de la place à la fois). Rend null, ou pourquoi la sienne ne
 *  s'est pas ouverte. */
export async function allerZones(x: number, y: number, de: { x: number; y: number }, attendre: () => Promise<void>, recu: (octets: number) => void = () => {}): Promise<Panne | null> {
  const rangs = zonesDuLieu(x, y);
  if (rangs.every(j => zoneOuverte(ZONES[j].nom)) && (rangs.length > 0 || hypot(x - de.x, y - de.y) < 150)) { cible = { x, y, vx: 0, vy: 0 }; return null; }
  // ce qui interdit de charger se sait d'avance : inutile de tout fermer puis d'attendre le délai
  const k = rangs[0];
  if (k !== undefined && !zoneOuverte(ZONES[k].nom)) {
    if (coupees) return { quoi: 'page', technique: 'zones coupées (?zones=0)' };
    if (net.online && (!net.zones || net.niveauZones < ZONES[k].proto)) return { quoi: 'serveur', technique: `${ZONES[k].nom} : serveur de niveau ${net.niveauZones}, il faut ${ZONES[k].proto}` };
  }
  saut = true;
  // vu du milieu de la place, aucune zone n'est « la mienne » : toutes peuvent fermer
  cible = { x: 0, y: 0, vx: 0, vy: 0 }; toutFermer = true;
  for (let i = 0; i < 12 && etatZones().some(z => z.etat !== 'repos' && z.etat !== 'echec'); i++) { stepZones(cible, performance.now() / 1000, () => RIEN); await attendre(); }
  toutFermer = false; cible = { x, y, vx: 0, vy: 0 };
  if (!rangs.length) return null;
  oublierEchecs(rangs);
  await chargerZonesDe(x, y, () => paquetsFinis, () => attente !== '', () => { recu(rangs.reduce((n, j) => { const z = etatZones()[j]; return n + (z.etat === 'charge' || z.etat === 'chantier' ? z.recu : 0); }, 0)); return attendre(); }, true);
  if (!zoneOuverte(ZONES[k].nom)) return panneZone(etatZones()[k], horsLigne());
  return dansAire(x, y) ? null : { quoi: 'sol', technique: `${ZONES[k].nom} : point hors de l'aire` };
}
/** Ligne du rapport iPhone. */
export function ligneZones(): string {
  const a = attenteZones();
  return 'zones : ' + etatZones().map(z => { const m = z.mesures;
    return `${z.nom} ${z.etat}${z.raison ? ` (${z.raison})` : ''}${m ? `, paquet ${(m.octets / 1024).toFixed(0)} Ko ${m.cache ? 'du cache' : 'du réseau'} en ${m.reseau.toFixed(0)} ms, décodage ${m.decodage.toFixed(0)} ms, chantier ${m.chantier.toFixed(0)} ms (plus longue tranche ${m.tranche.toFixed(1)} ms), ouverte ${m.total.toFixed(0)} ms après la demande` : ''}`;
  }).join(' ; ') + (a ? ` ; en attente : ${a}` : '');
}
export { etatZones, presZones };
