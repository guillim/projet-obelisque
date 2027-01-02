// Passage secret (T64a) : près de la porte de la cabine marquée d'arc-en-ciel, le bouton MONTER (#enter, touche E / Entrée)
// devient ENTRER (QUITTER dans la place de nuit). Un appui lance la séquence : la porte s'ouvre, on entre, elle se
// referme, l'écran s'éteint sur un choc sourd puis un grondement, une lumière colorée paraît sous la porte, le titre, et l'on
// ressort de la même cabine dans l'autre monde. Les commandes sont gelées pendant la séquence (durée fixe, DUREE_PASSAGE) ;
// un coup ou une chute avant d'avoir franchi le seuil l'annule. Le monde de nuit est propre à chaque téléphone.
import { flying } from '@shared/balloon';
import { GEL } from '../zones/cycle';
import { garderZones, lieuPret } from '../zones/zones';
import { ARRET, ASSAUT, ATTENTE_HOTE, CABINE_DEMI, COURSE, PIGEON, TOUTES_CABINES, devantPorte, ENGAGE, ETAPES, etapeA, finDirecte, GIVREE, presPorte, SECRETE, type Etape } from '@shared/passage';
import { body, camera, DT, el, fx, meBody, renderer, scene, walker, wPrev } from './monde';
import { mode, ajouterUsageMonter, enEntree } from './voiture';
import { setAbri, setVerrou } from './etat';
import { surPiste } from '@shared/playa';
import { ecarterFoule } from './foule';
import { apaiser } from './temoins';
import { lulled } from './calins';
import { busy } from './plaquage';
import { vuePassage } from '../decor/cabines';
import { basculerNuit, expoBase, preparerNuit } from '../decor/nuit';
import { inscrire } from '../decor/devant';
import { lampesNoel, lampesNuit } from '../personnages/lampes';
import { basculerNoel, preparerNoel } from '../decor/noel';
import { entrerNoel, sortirNoel } from './noel';
import { brancherGp, entrerGp, sortirGp } from './gp';
import { brancherPigeon, entrerPigeon, figerPigeon, pasPigeon, sortirPigeon } from './pigeon-vue';
import { grondement, thud } from '../audio';
import { brancherAssaut, entrerAssaut, etatChargement, sortirAssaut } from './assaut/mode';
import { t as texte } from './langue';
import { trouver } from './activites';
import { pasFeuilles } from './feuilles';

type Monde = 'jour' | 'nuit' | 'noel' | 'gp' | 'pigeon' | 'assaut';
/** Cabine empruntée (la dernière dont on a approché la porte), et ce qui en dépend : place devant, dedans, cap vers la porte. */
const passageDe = (n: number) => { const cab = TOUTES_CABINES[n]; return { n, cab, seuil: devantPorte(cab, ARRET), dedansP: devantPorte(cab, -CABINE_DEMI - 0.12), vers: cab.h + Math.PI }; };
const PORTES_ = [passageDe(SECRETE), passageDe(GIVREE), passageDe(COURSE), passageDe(PIGEON), passageDe(ASSAUT)];
let ici = PORTES_[0];
/** Monde où mène la cabine empruntée : celui de sa porte, ou Paris de jour si l'on y est déjà. */
const vers = (): Monde => { const m = ici.n === GIVREE ? 'noel' : ici.n === COURSE ? 'gp' : ici.n === PIGEON ? 'pigeon' : ici.n === ASSAUT ? 'assaut' : 'nuit'; return monde === m ? 'jour' : m; };
// T761 : « jour » est la carte du retour, la même quel que soit le monde quitté
const TITRES: Record<Monde, [string, string]> = { jour: [texte('retourParis'), 'PLACE DE LA CONCORDE'], nuit: ['CONCORDE PLAYA', 'WELCOME TO THE PLAYA'], noel: ['CONCORDE ON ICE', texte('joyeuxNoel')], gp: ['GRAND PRIX', texte('gpSousTitre')], pigeon: ['PIGEON PARISIEN', texte('pigeonSousTitre')], assaut: ['ASSAUT', texte('asTitre')] };
/** T1465 : la classe de #passage propre à chaque monde, qui porte sa couleur et sa fonte (client/index.html) ; l'arc-en-ciel est à la Playa seule. */
const CARTES: Record<Monde, string> = { jour: 'retour', nuit: 'playa', noel: 'givre', gp: 'gp', pigeon: 'pigeon', assaut: 'assaut' };
const rang = (e: Etape) => ETAPES.findIndex(s => s[0] === e);
const AVANT_NOIR = ETAPES.slice(0, rang('noir')).reduce((a, e) => a + e[1], 0);
const ecran = el('passage');

export let monde: Monde = 'jour';
let t = -1;                       // s depuis le début de la séquence ; -1 : pas de passage
let pret = false;                 // assez près de la porte pour entrer (recalculé à chaque pas)
let depart = { x: 0, y: 0, h: 0 };
let bascule = false, titre = false, sonne = false;
let attendu = 0;                  // T737b : s passées écran noir à attendre le lieu de la cabine

export const enPassage = () => t >= 0;
export const presDeLaPorte = () => pret;
/** Le joueur est dans la cabine, porte fermée ou presque : on ne le dessine pas. */
export function dedans(): boolean { const s = t >= 0 ? etapeA(t) : null; return !!s && rang(s.e) >= rang('ferme') && rang(s.e) <= rang('rouvre') || t < 0 && (monde === 'pigeon' || monde === 'assaut'); }
/** Cap vers lequel la caméra se tourne pendant le passage, null sinon : elle regarde la porte, puis, le monde changé sous l'écran noir,
 *  le long des cabines vers le cœur de la place (T433 : la première image du festival ou de Noël n'est plus une rangée de cabines, et
 *  le joystick poussé droit devant y mène au lieu de ramener à la porte). */
// T737b : à la cabine du Grand Prix, vers la façade du Petit Palais ; T1464 : aux toilettes des Invalides, de l'autre côté, vers le porche
const ARRIVEE = 1.35, ARRIVEE_GP = 2, ARRIVEE_INVALIDES = -1;
export const passageCam = (): number | null => t < 0 ? null : bascule ? ici.vers + (ici.n === COURSE ? ARRIVEE_GP : ici.n === ASSAUT ? ARRIVEE_INVALIDES : ARRIVEE) : ici.vers;

function commencer(): void {
  t = attendu = 0; bascule = titre = sonne = false; pret = false;
  depart = { x: walker.x, y: walker.y, h: walker.h };
  body.classList.add('passage'); setVerrou(true);
  // le titre n'est écrit dans la page qu'au passage : rien ne le trahit avant d'avoir franchi la porte
  const but = vers(), [a, b] = TITRES[but]; ecran.firstElementChild!.textContent = a; ecran.children[1].textContent = but !== 'jour' ? b : ici.n === PIGEON ? 'RUE DE MAUBEUGE' : ici.n === ASSAUT ? 'HÔTEL DES INVALIDES' : b;
  for (const m in CARTES) ecran.classList.toggle(CARTES[m as Monde], m === but);
}
// T733 : « Quitter » touché pendant la course, à pied devant la cabine
brancherGp(() => { ici = PORTES_[2]; commencer(); });
// T1323 : « Quitter » touché sur la branche ; mon corps n'a pas bougé de la cabine, l'écran s'éteint tout de suite
brancherPigeon(() => { if (t >= 0) return; ici = PORTES_[3]; commencer(); t = AVANT_NOIR; figerPigeon(); });
// T1435 : « Quitter » touché dans l'Assaut, ou son chargement manqué ; le retour sort des mêmes toilettes
brancherAssaut(() => { if (t >= 0) return; ici = PORTES_[4]; commencer(); t = AVANT_NOIR + ETAPES[rang('noir')][1]; });
function finir(): void {
  // T1331 : arrivé sur la branche, mon corps reste à l'abri dans la cabine et les commandes tenues, sans un pas de trou
  const tenu = monde === 'pigeon' || monde === 'assaut';
  t = -1; setAbri(tenu); vuePassage?.ouvrir(0, ici.n); vuePassage?.lueur(0, 0, ici.n); renderer.toneMappingExposure = expoBase();
  ecran.classList.remove('on'); body.classList.remove('passage'); setVerrou(tenu);
  if (monde !== 'gp') garderZones([]);   // T737b : le lieu de la cabine revient à la règle ordinaire
}
basculerNuit(scene, renderer, false);   // retient l'exposition, le ciel et la brume du jour avant tout fondu
// MONTER mène d'abord ici : près de la porte, il fait entrer ; pendant le passage, il ne fait rien
ajouterUsageMonter({
  pret: () => pret,
  prend: () => { if (t >= 0) return true; if (!pret || enEntree()) return false; commencer(); return true; },
  libelle: () => vers() !== 'jour' ? texte('entrer') : texte('quitter'),
  aria: () => vers() !== 'jour' ? texte('entrerAria') : texte('quitterMondeAria'),
  icone: 'porte',
});

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const doux = (k: number) => k * k * (3 - 2 * k);
function place(x: number, y: number, h: number): void {
  walker.vx = (x - walker.x) / DT; walker.vy = (y - walker.y) / DT;
  wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h;
  walker.x = x; walker.y = y; walker.h = h;
}

/** Un pas de simulation (tous modes : hors du mode à pied, aucun passage ne reste actif). Vrai si le passage conduit le joueur : la marche, les gestes et les commandes attendent. */
export function stepPassage(): boolean {
  // T190 : aucune zone ne charge ni ne reste ouverte pendant un passage ou dans un autre monde que la place de jour
  // T1323 : la cabine du pigeon ne mène pas ailleurs que dans sa rue, qui reste montée
  // T1464 : celle de l'Assaut non plus pendant le passage, que l'on voit depuis les Invalides : ils restent montés
  GEL.ailleurs = monde !== 'gp' && ici.n !== PIGEON && (t >= 0 ? ici.n !== ASSAUT : monde !== 'jour');
  if (t >= 0 && mode !== 'foot') finir();
  vuePassage?.pres(camera.position.x, -camera.position.z); pasFeuilles(monde === 'jour');
  // T1323 : pendant le jeu du pigeon mon corps attend dans la cabine, commandes tenues, hors d'atteinte ; la branche a les siennes
  if (t < 0 && monde === 'pigeon') {
    pret = false; setAbri(true); setVerrou(true); place(ici.dedansP.x, ici.dedansP.y, ici.cab.h); walker.vx = walker.vy = 0; pasPigeon(DT); return true;
  }
  // T1435 : pendant l'Assaut mon corps attend de même dans sa cabine ; le mode a ses propres commandes et sa propre boucle
  if (t < 0 && monde === 'assaut') {
    pret = false; setAbri(true); setVerrou(true); place(ici.dedansP.x, ici.dedansP.y, ici.cab.h); walker.vx = walker.vy = 0; return true;
  }
  if (t < 0) {
    const pres = PORTES_.find(p => presPorte(walker.x, walker.y, p.n)); if (pres) ici = pres;
    // T737b : sans condition d'être sur la place, la cabine du Grand Prix est dans un lieu
    pret = !!pres && mode === 'foot' && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly);
    return false;
  }
  t += DT;
  // T737b : une cabine à hôte est dans un lieu ; celui du Grand Prix est remonté sans les arbres de la piste à l'aller, avec eux au retour : l'écran reste noir
  // jusqu'à ce qu'il soit là, ATTENTE_HOTE s au plus ; à l'aller la grille prend alors la suite de l'attente, au retour on sort sur la place
  const { hote } = ici.cab;
  if (hote && bascule && etapeA(t)?.e !== 'titre' && etapeA(t - DT)?.e === 'titre' && !lieuPret(hote.lieu)) {
    if ((attendu += DT) < ATTENTE_HOTE) t -= DT;
    else if (monde === 'jour') { place(hote.secours.x, hote.secours.y, hote.secours.h); wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h; walker.vx = walker.vy = 0; finir(); return false; }
  }
  // T1435 : l'Assaut se charge écran noir : le titre reste tant qu'il n'est pas prêt ; manqué ou trop long, on revient
  if (monde === 'assaut' && bascule && etapeA(t)?.e !== 'titre' && etapeA(t - DT)?.e === 'titre' && etatChargement() === 'charge') t -= DT;
  const s = etapeA(t);
  if (!s || finDirecte(ici.cab, monde !== 'jour', s.e)) { finir(); walker.vx = walker.vy = 0; return monde === 'pigeon' || monde === 'assaut'; }
  if (rang(s.e) < rang(ENGAGE) && (meBody.down > 0 || meBody.stag > 0 || meBody.duo > 0 || flying(meBody.fly))) { finir(); return false; }   // dérangé avant le seuil
  setAbri(rang(s.e) >= rang(ENGAGE));   // le seuil franchi, plus rien ne m'atteint (etat.ts)
  const k = doux(s.k), { seuil, dedansP } = ici, VERS_CABINE = ici.vers, out = ici.cab.h;
  let porte = 0, lueur = 0, expo = 1;
  switch (s.e) {
    case 'approche': place(lerp(depart.x, seuil.x, k), lerp(depart.y, seuil.y, k), lerpCap(depart.h, VERS_CABINE, k)); break;
    case 'ouvre': place(seuil.x, seuil.y, VERS_CABINE); porte = k; break;
    case 'entre': place(lerp(seuil.x, dedansP.x, k), lerp(seuil.y, dedansP.y, k), VERS_CABINE); porte = 1; break;
    case 'ferme': place(dedansP.x, dedansP.y, out); porte = 1 - k; break;
    case 'noir': place(dedansP.x, dedansP.y, out); expo = lerp(1, 0.04, k); lueur = k; break;
    case 'titre': place(dedansP.x, dedansP.y, out); expo = 0.04; lueur = 1; break;
    case 'revele': place(dedansP.x, dedansP.y, out); expo = lerp(0.04, 1, k); lueur = 1; break;
    case 'rouvre': place(dedansP.x, dedansP.y, out); porte = k; lueur = 1 - k; break;
    case 'sort': place(lerp(dedansP.x, seuil.x, k), lerp(dedansP.y, seuil.y, k), out); porte = 1; break;
    case 'referme': place(seuil.x, seuil.y, out); porte = 1 - k; walker.vx = walker.vy = 0; break;
  }
  // T64b : la nuit se construit par petits morceaux pendant que l'écran s'éteint. 4 ms par pas, plus le dernier morceau entamé
  // (≤ 6 ms en rendu logiciel hors charge) : ~100 ms de travail en tout, pour 3,5 s entre le noir et le changement de monde (sinon le filet de
  // basculerNuit la finit d'un bloc, écran noir)
  if (!bascule && rang(s.e) >= rang('noir')) { const but = vers(); if (but === 'nuit') preparerNuit(4); else if (but === 'noel') preparerNoel(scene, 4, [renderer, camera]); }
  // Événements, une fois chacun : choc de la porte et grondement, écran noir et titre, changement de monde au milieu
  if (s.e === 'noir' && !sonne) { sonne = true; thud(0.9); grondement(ETAPES[rang('noir')][1] + ETAPES[rang('titre')][1] + ETAPES[rang('revele')][1]); }
  if (s.e === 'titre' && !titre) { titre = true; ecran.classList.add('on'); }
  if (s.e === 'titre' && s.k >= 0.5 && !bascule) { bascule = true; changerMonde(vers()); }
  if (rang(s.e) >= rang('revele')) ecran.classList.remove('on');
  vuePassage?.ouvrir(porte, ici.n); vuePassage?.lueur(lueur, t, ici.n);
  renderer.toneMappingExposure = expoBase() * expo;
  return true;
}
/** T1289 : l'activité de chaque monde, trouvée en y entrant. */
const ACTIVITE_DE = { nuit: 'playa', noel: 'patin', gp: 'course', pigeon: 'pigeon', assaut: 'assaut' } as const;
/** Change de monde : le quitté rend ses lumières et ses solides avant que l'autre ne pose les siens. */
export function changerMonde(m: Monde): void {
  if (monde === 'noel' && m !== 'noel') { sortirNoel(); basculerNoel(scene, renderer, false); lampesNoel(false); }
  if (monde === 'nuit' && m !== 'nuit') { ecarterFoule(null); basculerNuit(scene, renderer, false); lampesNuit(false); }
  if (monde === 'gp' && m !== 'gp') sortirGp();
  if (monde === 'pigeon' && m !== 'pigeon') sortirPigeon();
  // T1464 : ouvert, le lieu des toilettes n'a pas bougé ; fermé (pages de test), il se charge écran noir, `finir` le relâche
  if (monde === 'assaut' && m !== 'assaut') { sortirAssaut(); garderZones([ici.cab.hote!.lieu]); }
  if (monde !== m) apaiser();
  if (m !== 'jour') trouver(ACTIVITE_DE[m]);
  body.classList.toggle('ailleurs', m !== 'jour');   // T471 : ni carte ni bouton de carte hors de Paris
  monde = m; fx.vider();   // la gomme et la fumée d'un monde ne passent pas dans l'autre (T244)
  if (m === 'nuit') { basculerNuit(scene, renderer, true); lampesNuit(true); ecarterFoule(surPiste); } else if (m === 'gp') entrerGp(); else if (m === 'pigeon') entrerPigeon(); else if (m === 'assaut') entrerAssaut(); else if (m === 'noel') { basculerNoel(scene, renderer, true); lampesNoel(true); entrerNoel(); }
  // T263 : ce que ce monde a posé suit la règle du décor tramé (decor/devant.ts)
  inscrire(scene);
}
function lerpCap(a: number, b: number, k: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }

/** Pour les tests : dans l'Assaut sans traverser la porte (le retour, lui, sort de la cabine). */
export function allerAssaut(): void { if (t >= 0 || monde !== 'jour') return; ici = PORTES_[4]; changerMonde('assaut'); }

/** Pour les tests : état du passage. */
export function etatPassage(): { t: number; e: Etape | null; monde: Monde; pret: boolean } {
  return { t: +t.toFixed(3), e: t >= 0 ? etapeA(t)?.e ?? null : null, monde, pret };
}
