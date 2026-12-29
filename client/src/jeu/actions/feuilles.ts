// Regarder la feuille des records au dos d'une cabine, puis dézoomer (T775 ; règles : jeu/feuilles-plan.ts, branchement : jeu/feuilles.ts).
import { body } from '../monde';
import { etatFeuilles, regarder } from '../feuilles';
import { action } from '../actions';
import { icone } from '../icones';
import { envois } from '../records';
import { t } from '../langue';

let lue = false;
action({
  // au-dessus de POING, une place que rien d'autre ne prend à pied et que la feuille, une fois lue, ne couvre pas
  boutons: [{ id: 'regarder', evt: 'pointerdown', fait: regarder, cree: {
    texte: t('regarder'), icone: 'yeux', couleur: 'rgba(178,128,62,.94)', aria: t('feuilleAria'),
    css: '#regarder{right:calc(14px + var(--sr));bottom:calc(192px + var(--sb));width:78px;height:78px;display:none;--d:70px;font-size:9px;letter-spacing:0}body:not(.lecture) #regarder svg{width:30px;height:30px;margin:-4px 0 -5px}body.foot.canregarder #regarder{display:flex}' +
      'body.lecture .pedal:not(#regarder),body.lecture #joyhint{display:none!important}',
  } }],
  touches: ['KeyL'],
  fait: regarder,
  hud: () => {
    const e = etatFeuilles(); body.classList.toggle('canregarder', e.offerte >= 0); body.classList.toggle('lecture', e.ouverte);
    if (e.ouverte === lue) return;
    lue = e.ouverte; const b = document.getElementById('regarder')!; b.innerHTML = `${icone(lue ? 'dezoom' : 'yeux')}<b>${t(lue ? 'dezoomer' : 'regarder')}</b>`; b.setAttribute('aria-label', t(lue ? 'dezoomerAria' : 'feuilleAria'));
  },
  // `recevoirRecords` : un tableau donné comme s'il venait du serveur
  crochets: { feuilles: etatFeuilles, regarder, recevoirRecords: (l: unknown) => envois.recevoir(l) },
});
