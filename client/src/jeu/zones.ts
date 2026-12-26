// Zones au-delà de la place (T190), côté jeu : ce que le moteur (client/src/zones/) ne sait pas. Ce qui interdit de charger
// (finesse au minimum, banc, nuit ; T196 : plus les paquets photo et personnes) et ce qui oblige à fermer (passage, autre
// monde, banc, serveur en ligne qui ne connaît pas les zones). `?zones=0` les coupe ; `?zones=1` charge sans attendre la finesse (tests). Peu d'imports, et aucun
// accès au monde avant la première image : des essais chargent le pas avec un monde factice.
import type { PorteBarree } from '@shared/portes';
import { AIRES, zoneOuverte, ZONES } from '@shared/zones';
import { GRILLE } from '@shared/world';
import type { Object3D } from 'three';
import { animerGrille } from '../decor/portail';
import { net } from '../net';
import { droits, GEL, type Droits } from '../zones/cycle';
import { decalageCiel, placeHorsDePortee, reculDe, VUE } from '../zones/recul';
import { brancherZones, etatZones, imageZones, pasZones, portesFermees, viserZones } from '../zones/zones';
import { camera, renderer, scene } from './monde';
import { LIEU_MAX_MS, zonesDuLieu, type ZoneAttendue } from './attente-lieu';
import { imagePlaceLoin, inscrirePlaceLoin } from './place-loin';

const choix = typeof location === 'undefined' ? '0' : new URLSearchParams(location.search).get('zones'), coupees = choix === '0', forcees = choix === '1';
// T193 : `?loin=0` garde toute la place dessinée et simulée vue d'une zone (pour chronométrer l'écart sur un téléphone)
let loin = typeof location === 'undefined' || new URLSearchParams(location.search).get('loin') !== '0';
/** Coupe ou remet l'effacement de la place par la distance (sonde `test/zones.mjs`) ; rend l'état. */
export function placeLoin(on?: boolean): boolean { if (on !== undefined) loin = on; return loin; }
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
  ETAT.enLigne = net.online; ETAT.serveurZones = net.zones; ETAT.ailleurs = GEL.ailleurs; ETAT.banc = GEL.banc; ETAT.attente = attente;
  return droits(ETAT, DROITS);
}

/** Un pas de simulation : `s` mon joueur (à pied ou sa voiture), `t` l'horloge du jeu en secondes. */
/** `occupee(s, t, force)` : ce qui reste de mobile dans la zone (jeu/zones-mobiles.ts ; donné par le pas, ce fichier n'importe pas le monde simulé). */
export function stepZones(s: { x: number; y: number; vx: number; vy: number }, t: number, occupee: (s: { x: number; y: number }, t: number, force: boolean) => number): void {
  if (!branchees) return;
  // T193 : recul de mon joueur hors de la place ; nul sur la place et dans les autres mondes (rien n'y est retiré)
  VUE.recul = GEL.ailleurs || !loin ? 0 : reculDe(s.x, s.y);
  VUE.autos = VUE.recul > 0 ? reculDe(s.x, 0) : 0; VUE.x = s.x; VUE.y = s.y;
  const d = droitsJeu();
  pasZones(t, s.x, s.y, s.vx, s.vy, d.peutCharger, d.doitFermer, AIRES.length > 0 ? occupee(s, t, d.doitFermer) : 0, net.online ? net.niveauZones : Infinity);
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
  animerGrille(GRILLE.levee);   // même zones coupées : le stade d'hiver ouvre aussi ce portail
  if (coupees) return;
  if (!branchees) { branchees = true; brancherZones({ scene, renderer, camera, veille: on => { enVeille = on; } }); inscrirePlaceLoin(scene); }
  attente = forcees || !finesseMin ? '' : 'finesse au minimum';
  imageZones(envoi, tranche);
  // T192 : la voûte du ciel suit la caméra au-delà de 300 m : d'une zone lointaine, elle reste en deçà du plan lointain
  // rien à chercher tant qu'aucune zone n'a été ouverte
  if (AIRES.length > 0) voute ??= scene.getObjectByName('ciel') ?? null;
  if (voute) voute.position.set(decalageCiel(camera.position.x), 0, decalageCiel(camera.position.z));
  imagePlaceLoin(camera);   // T193 : le petit mobilier de la place s'efface par la distance, vu d'une zone
}
/** T481, avant le départ : ouvre la zone où est (x, y), et sa parente si sa porte se voit de là. Rend la main quand elles sont
 *  ouvertes, quand la sienne a échoué ou n'a pas le droit de charger, ou au bout de LIEU_MAX_MS ; sans effet sur la place.
 *  `image` reçoit où en est chaque zone, et le débit de leurs paquets (T531 : le temps annoncé). */
const TRANCHE_ECRAN_MS = 50;
export async function chargerZonesDe(x: number, y: number, paquets: () => boolean, finesseMin: () => boolean, image: (l: readonly ZoneAttendue[], debit: number) => Promise<void>): Promise<void> {
  const rangs = zonesDuLieu(x, y), [k, p = -1] = rangs; if (!rangs.length) return;
  const ou = { x, y, vx: 0, vy: 0 }, fin = performance.now() + LIEU_MAX_MS;
  const attendue = (j: number) => j >= 0 && !zoneOuverte(ZONES[j].nom) && etatZones()[j].etat !== 'echec';
  viserZones(k, p);
  try {
    while ((attendue(k) || (zoneOuverte(ZONES[k].nom) && attendue(p))) && performance.now() < fin) {
      imageDesZones(paquets(), finesseMin(), false, TRANCHE_ECRAN_MS);
      stepZones(ou, performance.now() / 1000, () => 0);
      if (!branchees || !droitsJeu().peutCharger) return;
      const l = rangs.map(j => etatZones()[j]), vu = l.find(z => z.etat === 'charge' && z.recu > 3e5);
      await image(l.map((z, i) => ({ arrive: z.etat !== 'repos' && z.etat !== 'charge', recu: z.recu, ouverte: zoneOuverte(ZONES[rangs[i]].nom) })), vu ? vu.recu / Math.max(1, performance.now() - vu.debut) : 0);
    }
  } finally { viserZones(-1, -1); }
}
/** Ligne du rapport iPhone. */
export function ligneZones(): string {
  const a = attenteZones();
  return 'zones : ' + etatZones().map(z => { const m = z.mesures;
    return `${z.nom} ${z.etat}${z.raison ? ` (${z.raison})` : ''}${m ? `, paquet ${(m.octets / 1024).toFixed(0)} Ko ${m.cache ? 'du cache' : 'du réseau'} en ${m.reseau.toFixed(0)} ms, décodage ${m.decodage.toFixed(0)} ms, chantier ${m.chantier.toFixed(0)} ms (plus longue tranche ${m.tranche.toFixed(1)} ms), ouverte ${m.total.toFixed(0)} ms après la demande` : ''}`;
  }).join(' ; ') + (a ? ` ; en attente : ${a}` : '');
}
export { etatZones };
