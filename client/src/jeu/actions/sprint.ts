// Bouton SPRINT, à pied, au-dessus de POING (règle : shared/sprint.ts ; état : ../sprint.ts).
import { flying } from '@shared/balloon';
import { body, meBody } from '../monde';
import { mode } from '../voiture';
import { demanderSprint, partSprint, sprintVoulu } from '../sprint';
import { enNoel } from '../../decor/noel';
import { action } from '../actions';

let bouton: HTMLElement | null = null;
action({
  boutons: [{ id: 'sprint', evt: 'pointerdown', fait: demanderSprint, cree: {
    texte: 'SPRINT', icone: 'sprint', couleur: 'rgba(214,154,28,.94)', aria: 'Sprinter',
    css: '#sprint{right:calc(14px + var(--sr));bottom:calc(194px + var(--sb));width:78px;height:74px;display:none;--d:58px;font-size:10px}body.foot.cansprint:not(.fly) #sprint{display:flex}',
  } }],
  touches: ['ShiftLeft', 'ShiftRight'],
  fait: demanderSprint,
  hud: () => {
    body.classList.toggle('cansprint', mode === 'foot' && !flying(meBody.fly) && !enNoel());
    (bouton ??= document.getElementById('sprint'))?.classList.toggle('on', sprintVoulu() || partSprint() > 0.3);
  },
  crochets: { sprint: () => ({ k: partSprint(), voulu: sprintVoulu() }) },
});
