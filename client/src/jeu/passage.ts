// Passage secret (T64a) : près de la porte de la cabine marquée d'arc-en-ciel, le bouton MONTER (#enter, touche E / Entrée)
// devient ENTRER (RETOUR À PARIS dans la place de nuit). Un appui lance la séquence : la porte s'ouvre, on entre, elle se
// referme, l'écran s'éteint sur un choc sourd puis un grondement, une lumière colorée paraît sous la porte, le titre, et l'on
// ressort de la même cabine dans l'autre monde. Les commandes sont gelées pendant la séquence (durée fixe, DUREE_PASSAGE) ;
// un coup ou une chute avant d'avoir franchi le seuil l'annule. Le monde de nuit est propre à chaque téléphone.
import { flying } from '@shared/balloon';
import { ARRET, CABINE_DEMI, CABINES, devantPorte, ENGAGE, ETAPES, etapeA, presPorte, SECRETE, type Etape } from '@shared/passage';
import { body, DT, el, meBody, renderer, scene, walker, wPrev } from './monde';
import { mode, ajouterUsageMonter, enEntree } from './voiture';
import { setAbri, setVerrou } from './etat';
import { lulled } from './calins';
import { busy } from './plaquage';
import { vuePassage } from '../decor/cabines';
import { basculerNuit, expoBase, preparerNuit } from '../decor/nuit';
import { grondement, thud } from '../audio';

const cab = CABINES[SECRETE];
const seuil = devantPorte(cab, ARRET), dedansP = devantPorte(cab, -CABINE_DEMI - 0.12);
const VERS_CABINE = cab.h + Math.PI;   // cap de qui fait face à la porte
const rang = (e: Etape) => ETAPES.findIndex(s => s[0] === e);
const ecran = el('passage');

export let monde: 'jour' | 'nuit' = 'jour';
let t = -1;                       // s depuis le début de la séquence ; -1 : pas de passage
let pret = false;                 // assez près de la porte pour entrer (recalculé à chaque pas)
let depart = { x: 0, y: 0, h: 0 };
let bascule = false, titre = false, sonne = false;

export const enPassage = () => t >= 0;
export const presDeLaPorte = () => pret;
/** Le joueur est dans la cabine, porte fermée ou presque : on ne le dessine pas. */
export function dedans(): boolean { const s = t >= 0 ? etapeA(t) : null; return !!s && rang(s.e) >= rang('ferme') && rang(s.e) <= rang('rouvre'); }
/** Cap vers lequel la caméra se tourne pendant le passage (elle regarde la porte), null sinon. */
export const passageCam = (): number | null => t >= 0 ? VERS_CABINE : null;

function commencer(): void {
  t = 0; bascule = titre = sonne = false; pret = false;
  depart = { x: walker.x, y: walker.y, h: walker.h };
  body.classList.add('passage'); setVerrou(true);
  // le titre n'est écrit dans la page qu'au premier passage : rien ne le trahit avant d'avoir franchi la porte
  if (!ecran.firstElementChild!.textContent) { ecran.firstElementChild!.textContent = 'CONCORDE PLAYA'; ecran.lastElementChild!.textContent = 'WELCOME TO THE PLAYA'; }
}
function finir(): void {
  t = -1; setAbri(false); vuePassage?.ouvrir(0); vuePassage?.lueur(0, 0); renderer.toneMappingExposure = expoBase();
  ecran.classList.remove('on'); body.classList.remove('passage'); setVerrou(false);
}
basculerNuit(scene, renderer, false);   // retient l'exposition, le ciel et la brume du jour avant tout fondu
// MONTER mène d'abord ici : près de la porte, il fait entrer ; pendant le passage, il ne fait rien
ajouterUsageMonter({
  pret: () => pret,
  prend: () => { if (t >= 0) return true; if (!pret || enEntree()) return false; commencer(); return true; },
  libelle: () => monde === 'jour' ? 'ENTRER' : 'RETOUR À PARIS',
  aria: () => monde === 'jour' ? 'Entrer' : 'Retour à Paris',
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
  if (t >= 0 && mode !== 'foot') finir();
  if (t < 0) {
    pret = mode === 'foot' && !enEntree() && presPorte(walker.x, walker.y) && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly);
    return false;
  }
  t += DT;
  const s = etapeA(t);
  if (!s) { finir(); walker.vx = walker.vy = 0; return false; }
  if (rang(s.e) < rang(ENGAGE) && (meBody.down > 0 || meBody.stag > 0 || meBody.duo > 0 || flying(meBody.fly))) { finir(); return false; }   // dérangé avant le seuil
  setAbri(rang(s.e) >= rang(ENGAGE));   // le seuil franchi, plus rien ne m'atteint (etat.ts)
  const k = doux(s.k), out = cab.h;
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
  if (monde === 'jour' && !bascule && rang(s.e) >= rang('noir')) preparerNuit(4);
  // Événements, une fois chacun : choc de la porte et grondement, écran noir et titre, changement de monde au milieu
  if (s.e === 'noir' && !sonne) { sonne = true; thud(0.9); grondement(ETAPES[rang('noir')][1] + ETAPES[rang('titre')][1] + ETAPES[rang('revele')][1]); }
  if (s.e === 'titre' && !titre) { titre = true; ecran.classList.add('on'); }
  if (s.e === 'titre' && s.k >= 0.5 && !bascule) { bascule = true; monde = monde === 'jour' ? 'nuit' : 'jour'; basculerNuit(scene, renderer, monde === 'nuit'); }
  if (rang(s.e) >= rang('revele')) ecran.classList.remove('on');
  vuePassage?.ouvrir(porte); vuePassage?.lueur(lueur, t);
  renderer.toneMappingExposure = expoBase() * expo;
  return true;
}
function lerpCap(a: number, b: number, k: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }

/** Pour les tests : état du passage. */
export function etatPassage(): { t: number; e: Etape | null; monde: 'jour' | 'nuit'; pret: boolean } {
  return { t: +t.toFixed(3), e: t >= 0 ? etapeA(t)?.e ?? null : null, monde, pret };
}
