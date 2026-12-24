// Zones au-delà de la place (T190), côté jeu : ce que le moteur (client/src/zones/) ne sait pas. Ce qui interdit de charger
// (finesse au minimum, paquets photo et personnes pas encore arrivés, banc, nuit) et ce qui oblige à fermer (passage, autre
// monde, banc, serveur en ligne qui ne connaît pas les zones). `?zones=0` les coupe ; `?zones=1` charge sans attendre finesse ni paquets (tests). Peu d'imports, et aucun
// accès au monde avant la première image : des essais chargent le pas avec un monde factice.
import { AIRES } from '@shared/zones';
import { net } from '../net';
import { droits, GEL, type Droits } from '../zones/cycle';
import { brancherZones, etatZones, imageZones, pasZones } from '../zones/zones';
import { camera, renderer, scene } from './monde';

const choix = typeof location === 'undefined' ? '0' : new URLSearchParams(location.search).get('zones'), coupees = choix === '0', forcees = choix === '1';
let branchees = false, enVeille = false, attente = 'pas encore de première image';
/** Vrai tant que mon joueur est au-delà de la ligne de veille d'une zone (docs/domaines/zones.md). */
export const zoneVeille = (): boolean => enVeille;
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
export function stepZones(s: { x: number; y: number; vx: number; vy: number }, t: number, occupee: (s: { x: number; y: number }, t: number, force: boolean) => boolean): void {
  if (!branchees) return;
  const d = droitsJeu();
  pasZones(t, s.x, s.y, s.vx, s.vy, d.peutCharger, d.doitFermer, AIRES.length > 0 && occupee(s, t, d.doitFermer));
}
/** Une image, avant le rendu : `paquets` vrai quand photos et personnes sont arrivées (ou n'arriveront pas), `finesseMin`
 *  vrai tant que la finesse est à son minimum ou que les paquets l'attendent. Une zone ne coûte rien à un téléphone qui peine. */
export function imageDesZones(paquets: boolean, finesseMin: boolean): void {
  if (coupees) return;
  if (!branchees) { branchees = true; brancherZones({ scene, renderer, camera, veille: on => { enVeille = on; } }); }
  attente = forcees ? '' : finesseMin ? 'finesse au minimum' : paquets ? '' : 'paquets photo et personnes en cours';
  imageZones();
}
/** Ligne du rapport iPhone. */
export function ligneZones(): string {
  const a = attenteZones();
  return 'zones : ' + etatZones().map(z => { const m = z.mesures;
    return `${z.nom} ${z.etat}${z.raison ? ` (${z.raison})` : ''}${m ? `, paquet ${(m.octets / 1024).toFixed(0)} Ko ${m.cache ? 'du cache' : 'du réseau'} en ${m.reseau.toFixed(0)} ms, décodage ${m.decodage.toFixed(0)} ms, chantier ${m.chantier.toFixed(0)} ms (plus longue tranche ${m.tranche.toFixed(1)} ms), ouverte ${m.total.toFixed(0)} ms après la demande` : ''}`;
  }).join(' ; ') + (a ? ` ; en attente : ${a}` : '');
}
export { etatZones };
