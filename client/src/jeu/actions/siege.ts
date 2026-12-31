// S'asseoir sur un banc ou une chaise, et se relever (T301 ; règle dans shared/siege.ts, côté jeu dans siege.ts).
import { body } from '../monde';
import { asseoirOuLever, monSiege, poseMonSiege, siegeOffert } from '../siege';
import { action } from '../actions';
import { icone } from '../icones';
import { S_RIEN } from '@shared/siege';
import { t } from '../langue';

let txt = '';
action({
  boutons: [{ id: 'siege', evt: 'pointerdown', fait: asseoirOuLever, cree: {
    texte: t('asseoir'), icone: 'siege', couleur: 'rgba(178,128,62,.94)', aria: t('asseoirAria'),
    css: '#siege{right:calc(186px + var(--sr));bottom:calc(20px + var(--sb));width:78px;height:78px;display:none;--d:62px;font-size:9px}' +
      'body.foot.canseat #siege{display:flex}body.foot.near #siege{right:calc(276px + var(--sr))}body.foot.fly #siege,body.passage #siege{display:none}',
  } }],
  touches: ['KeyX'],
  fait: asseoirOuLever,
  pose: poseMonSiege,
  hud: () => {
    const assis = monSiege.etat !== S_RIEN;
    body.classList.toggle('canseat', assis || siegeOffert() !== null);
    const mot = assis ? t('lever') : t('asseoir');
    if (mot !== txt) { txt = mot; const e = document.getElementById('siege')!; e.innerHTML = `${icone('siege')}<b>${mot}</b>`; e.setAttribute('aria-label', assis ? t('leverAria') : t('asseoirAria')); }
  },
  crochets: { siege: () => monSiege, siegeOffert, asseoir: asseoirOuLever },
});
