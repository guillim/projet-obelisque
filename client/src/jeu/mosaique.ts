// Mosaïque de pixels, premier indice du passage secret (T64e). Devant elle, le bouton MONTER (#enter, touche E / Entrée)
// devient REGARDER. Un appui écrit une ligne discrète au bas de l'écran et allume, l'un après l'autre, des chevrons de
// carreaux qui courent vers les cabines, sans les nommer. Rien d'autre dans l'interface ; la phrase n'est écrite dans la page
// qu'au premier appui. Propre à chaque téléphone.
import { flying } from '@shared/balloon';
import { DUREE_LUMIERE, PAS_LUMIERE, ALLUMES, presMosaique } from '@shared/mosaique';
import { DT, el, meBody, walker } from './monde';
import { nearCar } from './etat';
import { mode, ajouterUsageMonter } from './voiture';
import { lulled } from './calins';
import { busy } from './plaquage';
import { enPassage } from './passage';
import { vueMosaique } from '../decor/mosaique';
import { pixel } from '../audio';
import { t as texte } from './langue';

const PHRASE = texte('anomalie');
const MURMURE_S = 5.5;   // durée d'affichage de la ligne (s)
const murmure = el('murmure');

let t = -1, tm = -1, pret = false, dernier = -1;

export const presDeLaMosaique = () => pret;

function regarder(): void {
  if (!murmure.textContent) murmure.textContent = PHRASE;
  murmure.classList.add('on'); tm = 0;
  if (t < 0) { t = 0; dernier = -1; }
}
// après le passage (ENTRER), avant la voiture : devant la mosaïque, l'appui sert à regarder
ajouterUsageMonter({ pret: () => pret, prend: () => { if (!pret) return false; regarder(); return true; }, libelle: () => texte('regarder'), aria: () => texte('regarderAria'), icone: 'oeil' });

/** Un pas de simulation, quel que soit le mode (actions/mosaique.ts) : la portée du bouton ne vaut qu'à pied, la séquence et la ligne suivent leur horloge. */
export function stepMosaique(): void {
  // une voiture à portée l'emporte : MONTER, pas REGARDER
  pret = mode === 'foot' && nearCar < 0 && !enPassage() && presMosaique(walker.x, walker.y) && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly);
  if (t >= 0) {
    t += DT;
    if (t >= DUREE_LUMIERE) t = -1;
    else { const i = Math.floor(t / PAS_LUMIERE) % (ALLUMES.length + 1); if (i !== dernier) { dernier = i; if (i < ALLUMES.length) pixel(i); } }
    vueMosaique?.lumiere(t);
  }
  if (tm >= 0 && (tm += DT) >= MURMURE_S) { tm = -1; murmure.classList.remove('on'); }
}

/** Pour les tests : état de la mosaïque. */
export function etatMosaique(): { pret: boolean; t: number; ligne: boolean } {
  return { pret, t: +t.toFixed(3), ligne: tm >= 0 };
}
