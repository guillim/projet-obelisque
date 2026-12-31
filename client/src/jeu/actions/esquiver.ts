// ESQUIVER (T1252) : à la place de PIED pendant la chasse de la Butte (règle : shared/comportements/police.ts).
import { action } from '../actions';
import { t } from '../langue';
import { esquiverJeu, poseMenottes } from '../police';

action({
  boutons: [{ id: 'esquiver', evt: 'pointerdown', fait: () => esquiverJeu(), cree: {
    texte: t('esquiver'), icone: 'pied', couleur: 'rgba(214,160,30,.94)', aria: t('esquiverAria'),
    css: '#esquiver{right:calc(16px + var(--sr));bottom:calc(22px + var(--sb));width:74px;height:74px;display:none;--d:62px}body.foot.police #esquiver{display:flex}body.foot.police #kick,body.foot.police.fly #esquiver{display:none}#esquiver b{font-size:10px}',
  } }],
  touches: ['KeyN'],
  fait: () => esquiverJeu(),
  pose: poseMenottes,
});
