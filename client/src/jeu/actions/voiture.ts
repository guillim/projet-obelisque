// Monter dans une voiture libre ou en descendre (bouton MONTER, bouton de sortie, touche d'action).
import { body, cars, meBody, exitBtn } from '../monde';
import { driving, enterCar, exitCar, mode } from '../voiture';
import { lulled } from '../calins';
import { nearCar } from '../etat';
import { action } from '../actions';
import { keyAction } from '../../input';
import { flying } from '@shared/balloon';

action({
  boutons: [{ id: 'enter', evt: 'click', fait: enterCar }, { id: 'exit', evt: 'click', fait: exitCar }],
  touche: keyAction,
  fait: () => { if (mode === 'foot') enterCar(); else exitCar(); },
  hud: () => {
    body.classList.toggle('near', mode === 'foot' && nearCar >= 0 && !lulled() && !flying(meBody.fly));
    exitBtn.classList.toggle('ok', mode === 'car' && Math.abs(cars[driving].s.vf) <= 4);
  },
  crochets: {
    enter: enterCar,
    exit: exitCar,
  },
});
