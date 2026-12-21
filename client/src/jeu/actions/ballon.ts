// Saisir un ballon cœur (T25 ; règles dans shared/balloon.ts et calins.ts).
import { balloonFx, balloons, body, meBody } from '../monde';
import { mode } from '../voiture';
import { grabBalloon, pedTakeBalloon } from '../calins';
import { nearBal } from '../etat';
import { action } from '../actions';
import { keyBalloon } from '../../input';
import { flying } from '@shared/balloon';

action({
  boutons: [{ id: 'balloon', evt: 'pointerdown', fait: grabBalloon }],
  touche: keyBalloon,
  fait: grabBalloon,
  hud: () => {
    body.classList.toggle('canballoon', mode === 'foot' && nearBal >= 0); body.classList.toggle('fly', mode === 'foot' && flying(meBody.fly));
  },
  crochets: {
    balloons,
    grabBalloon,
    nearBal: () => nearBal,
    balloonFx,
    pedFly: pedTakeBalloon,
  },
});
