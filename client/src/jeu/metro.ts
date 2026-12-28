// Voyage en métro (T631, shared/metro.ts, docs/lieux/montmartre-spec.md §4) : en haut des marches de la bouche de la rue Royale,
// MONTER devient le nom du lieu desservi (MONTMARTRE) ; un appui lance la descente et le chargement du lieu (jamais avant : on passe
// devant la bouche sans vouloir partir). Fondu, carton « LIGNE 12 » et bruit de rame tant que le lieu n'est pas ouvert, puis son nom,
// et l'on sort de la gare. Au bout de 20 s, ou si le paquet échoue : « LIGNE INTERROMPUE », on remonte à la place. Retour par le même
// bouton (CONCORDE) depuis la sortie du lieu. Rien de ce voyage n'est envoyé : chacun voyage chez soi, le serveur admet la position.
import { flying } from '@shared/balloon';
import { ZONES } from '@shared/zones';
import { avant, avancerVoyage, BAS_MARCHES, ENGAGE_METRO, HAUT_MARCHES, lieuMetro, partEtape, presBouche, presSortie, voyageNeuf, type Voyage } from '@shared/metro';
import { body, el, fx, meBody, walker, wPrev, DT } from './monde';
import { mode, ajouterUsageMonter, enEntree } from './voiture';
import { setAbri, setFootYaw, setVerrou } from './etat';
import { lulled } from './calins';
import { busy } from './plaquage';
import { enPassage, monde } from './passage';
import { GEL } from '../zones/cycle';
import { etatZone, rendreMetro, voyagerVers } from '../zones/zones';
import { zoneOuverte } from '@shared/zones';
import { net } from '../net';
import { grondement, thud } from '../audio';

const LIEU = lieuMetro(ZONES), K = LIEU ? ZONES.indexOf(LIEU) : -1;
const NOM = LIEU ? (LIEU.carte?.noms?.[0]?.[0] ?? LIEU.nom).toUpperCase() : '';
let ecranEl: HTMLElement | null = null;
const ecran = () => (ecranEl ??= el('passage'));   // lu au premier voyage : les essais sans page importent ce module
const V: Voyage = voyageNeuf(true);
let actif = false, pret = false, sonne = false;
const depart = { x: 0, y: 0, h: 0 };

/** Dans le lieu desservi (au-delà de la place, dans son aire ouverte). */
const ici = () => LIEU !== null && zoneOuverte(LIEU.nom) && presSortie(LIEU, walker.x, walker.y);
export const enMetro = () => actif;
/** Le joueur est sous terre (descendu, ou pas encore ressorti) : on ne le dessine pas. */
export const sousTerre = () => actif && !avant(V.e, 'noir') && avant(V.e, 'sort');
/** Cap où la caméra se tourne pendant le voyage, null sinon. */
export const metroCam = (): number | null => !actif ? null : V.aller && avant(V.e, 'titre') ? HAUT_MARCHES.h : walker.h;

// MONTER : à la bouche, le nom du lieu ; à sa sortie, CONCORDE. Absent sans lieu en métro au catalogue, ou face à un serveur qui ne le connaît pas.
if (LIEU) ajouterUsageMonter({
  pret: () => pret,
  prend: () => { if (actif) return true; if (!pret || enEntree()) return false; commencer(!ici()); return true; },
  libelle: () => ici() ? 'CONCORDE' : NOM,
  aria: () => ici() ? 'Reprendre le métro vers la Concorde' : 'Prendre le métro vers ' + NOM.toLowerCase(),
  icone: 'porte',
});

function commencer(aller: boolean): void {
  Object.assign(V, voyageNeuf(aller)); actif = true; pret = false; sonne = false;
  depart.x = walker.x; depart.y = walker.y; depart.h = walker.h;
  body.classList.add('passage'); setVerrou(true); ecran().classList.add('metro');
  carton('LIGNE 12', aller ? 'DIRECTION MONTMARTRE' : 'DIRECTION CONCORDE');
  if (aller) voyagerVers(K);   // le chargement commence ici, à l'appui
}
function finir(): void {
  actif = false; setAbri(false); ecran().classList.remove('on'); ecran().classList.remove('metro'); body.classList.remove('passage'); setVerrou(false);
  walker.vx = walker.vy = 0;
}
function carton(a: string, b: string): void { ecran().firstElementChild!.textContent = a; ecran().lastElementChild!.textContent = b; }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const doux = (k: number) => k * k * (3 - 2 * k);
function place(x: number, y: number, h: number): void {
  walker.vx = (x - walker.x) / DT; walker.vy = (y - walker.y) / DT;
  wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h; walker.x = x; walker.y = y; walker.h = h;
}
/** Posé ailleurs d'un coup (sous le carton) : rien n'est interpolé entre les deux points. */
function sauter(x: number, y: number, h: number): void {
  walker.x = wPrev.x = x; walker.y = wPrev.y = y; walker.h = wPrev.h = h; walker.vx = walker.vy = 0; setFootYaw(h); fx.vider();
}

/** Un pas de simulation (tous modes). Vrai si le voyage conduit le joueur : la marche et les commandes attendent. */
export function stepMetro(): boolean {
  if (!LIEU) return false;
  if (actif && mode !== 'foot') { if (V.aller && avant(V.e, 'titre')) rendreMetro(K); finir(); }
  if (!actif) {
    const serveur = !net.online || (net.zones && net.niveauZones >= LIEU.proto);
    pret = serveur && monde === 'jour' && !GEL.banc && mode === 'foot' && !enPassage() && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly)
      && (presBouche(walker.x, walker.y) || ici());
    return false;
  }
  const derange = meBody.down > 0 || meBody.stag > 0 || meBody.duo > 0 || flying(meBody.fly);
  const ev = avancerVoyage(V, DT, zoneOuverte(LIEU.nom), V.aller && etatZone(K) === 'echec', derange);
  if (ev === 'annule') { if (V.aller) rendreMetro(K); finir(); return false; }
  if (ev === 'fini') { finir(); return false; }
  if (ev === 'panne') { rendreMetro(K); carton('LIGNE INTERROMPUE', 'RÉESSAIE'); }
  setAbri(!avant(V.e, ENGAGE_METRO));
  const k = doux(partEtape(V)), v = LIEU.acces!.vers;
  if (ev === 'bascule') {
    if (V.aller) { sauter(v[0], v[1], v[2]); voyagerVers(-1); }
    else { sauter(BAS_MARCHES.x, BAS_MARCHES.y, HAUT_MARCHES.h + Math.PI); rendreMetro(K); }
    carton(V.aller ? NOM : 'CONCORDE', V.aller ? 'BUTTE MONTMARTRE' : 'PLACE DE LA CONCORDE');
  }
  // départ : de la place, en haut des marches puis en bas ; du lieu, on s'enfonce sur place (la gare est sous les pieds)
  const dep = V.aller ? HAUT_MARCHES : depart, bas = V.aller ? BAS_MARCHES : depart;
  // à l'arrivée : dans le lieu, quelques pas droit devant ; à la place (retour ou panne), on remonte les marches
  const auLieu = V.aller && V.e !== 'panne';
  switch (V.e) {
    case 'approche': place(lerp(depart.x, dep.x, k), lerp(depart.y, dep.y, k), lerpCap(depart.h, dep.h, k)); break;
    case 'descend': place(lerp(dep.x, bas.x, k), lerp(dep.y, bas.y, k), dep.h); if (k > 0.45) ecran().classList.add('on'); break;
    case 'noir': case 'ligne': case 'panne': place(bas.x, bas.y, dep.h); ecran().classList.add('on'); break;
    case 'titre': break;
    case 'revele': ecran().classList.remove('on'); if (!auLieu && walker.x !== BAS_MARCHES.x) sauter(BAS_MARCHES.x, BAS_MARCHES.y, HAUT_MARCHES.h + Math.PI); break;
    case 'sort':
      if (auLieu) place(v[0] + Math.cos(v[2]) * 2 * k, v[1] + Math.sin(v[2]) * 2 * k, v[2]);
      else place(lerp(BAS_MARCHES.x, HAUT_MARCHES.x, k), lerp(BAS_MARCHES.y, HAUT_MARCHES.y, k), HAUT_MARCHES.h + Math.PI);
      break;
  }
  if (V.e === 'ligne' && !sonne) { sonne = true; thud(0.4); grondement(4); }
  return true;
}
function lerpCap(a: number, b: number, k: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }

/** Pour les tests : état du voyage. */
export function etatMetro(): { actif: boolean; e: string; t: number; aller: boolean; pret: boolean; lieu: string } {
  return { actif, e: V.e, t: +V.t.toFixed(2), aller: V.aller, pret, lieu: LIEU?.nom ?? '' };
}
