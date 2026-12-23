// Batte de baseball : bouton affiché à pied, près d'une voiture (règles : shared/dommages.ts ; geste : ../batte.ts).
import { net } from '../../net';
import { body, meBody } from '../monde';
import { mode } from '../voiture';
import { batteCible, battePrete, frapper, lacheBatte, stepBatte } from '../batte';
import { action } from '../actions';
import { flying } from '@shared/balloon';

let bouton: HTMLElement | null = null;
action({
  boutons: [{ id: 'batte', evt: 'pointerdown', fait: frapper, cree: {
    html: '<span>⚾</span>BATTE', aria: 'Frapper la voiture à la batte',
    css: '#batte{right:calc(194px + var(--sr));bottom:calc(112px + var(--sb));width:70px;height:70px;font-size:11px;display:none;background:rgba(150,96,44,.92);border-color:#f3dcb8;flex-direction:column;gap:2px}#batte span{font-size:22px;line-height:1}#batte.cd{opacity:.55}body.foot.canbatte:not(.canballoon):not(.fly) #batte{display:flex}',
  } }],
  touches: ['KeyC'],
  fait: frapper,
  pas: stepBatte,
  hud: () => {
    body.classList.toggle('canbatte', mode === 'foot' && batteCible() >= 0 && !flying(meBody.fly));
    (bouton ??= document.getElementById('batte'))?.classList.toggle('cd', !battePrete());
  },
  crochets: { batte: frapper, batteCible, lacheBatte, netId: () => net.id },
});
