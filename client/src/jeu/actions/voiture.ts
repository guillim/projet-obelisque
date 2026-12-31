// Monter dans une voiture libre ou en descendre (bouton MONTER, bouton de sortie, touche d'action).
import { body, cars, el, meBody, exitBtn } from '../monde';
import { driving, enterCar, exitCar, mode, usageMonter } from '../voiture';
import { lulled } from '../calins';
import { nearCar } from '../etat';
import { action } from '../actions';
import { icone } from '../icones';
import { flying } from '@shared/balloon';
import { voitureProposee } from '@shared/sprint';
import { partSprint } from '../sprint';
import { t } from '../langue';

const enterBtn = el('enter');
let enterTxt = t('monter'), enterIcone: string | undefined = 'monter';

action({
  boutons: [{ id: 'enter', evt: 'click', fait: enterCar }, { id: 'exit', evt: 'click', fait: exitCar }],
  touches: ['KeyE', 'Enter'],
  fait: () => { if (mode === 'foot') enterCar(); else exitCar(); },
  hud: () => {
    // T64a, T64e : devant la porte du passage ou la mosaïque, le même bouton sert à autre chose et change de libellé
    const u = usageMonter();
    body.classList.toggle('near', mode === 'foot' && (voitureProposee(nearCar, partSprint()) || u !== null) && !lulled() && !flying(meBody.fly));
    const txt = u ? u.libelle() : t('monter'), ic = u ? u.icone : 'monter';
    // l'icône compte aussi : devant une trottinette le mot est le même que devant une voiture
    if (txt !== enterTxt || ic !== enterIcone) { enterTxt = txt; enterIcone = ic; enterBtn.innerHTML = `${icone(ic)}<b>${txt}</b>`; enterBtn.classList.toggle('long', txt.length > 9); enterBtn.setAttribute('aria-label', u ? u.aria() : t('monterAria')); }
    exitBtn.classList.toggle('ok', mode === 'car' && Math.abs(cars[driving].s.vf) <= 4 && !cars[driving].tour && cars[driving].drift.t <= 0);
  },
  crochets: {
    enter: enterCar,
    exit: exitCar,
  },
});
