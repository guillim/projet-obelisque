// Coup de pied (T44 : trois variantes ; règles dans shared/kick.ts et coups.ts).
import { meBody } from '../monde';
import { lulled } from '../calins';
import { kick, kickBtn } from '../coups';
import { action } from '../actions';
import { keyKick } from '../../input';
import { canKick } from '@shared/actor';

action({
  boutons: [{ id: 'kick', evt: 'pointerdown', fait: () => kick() }],
  touche: keyKick,
  fait: () => kick(),
  hud: () => {
    kickBtn.classList.toggle('cd', !canKick(meBody) || lulled());
  },
  crochets: {
    kick,
    kickReady: () => meBody.kcd <= 0,
  },
});
