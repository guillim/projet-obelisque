// DRS (T759) : le volet de l'aileron arrière, pendant le Grand Prix seulement. Le bouton est grisé et sans effet tant que je ne suis
// pas une seconde au plus derrière un adversaire à un point de détection ; il dit « ARMÉ » avant la ligne droite, « APPUYEZ »
// dedans, « OUVERT » ensuite (règle : shared/drs.ts, la même pour les concurrents). Touche R au clavier.
import { ARME, INDISPONIBLE, OUVERT, PRET } from '@shared/drs';
import { ding } from '../../audio';
import { monDrs, ouvrirMonDrs } from '../gp';
import { action } from '../actions';
import { t } from '../langue';

const MOTS = ['', t('drsArme'), t('drsAppuyez'), t('drsOuvert')];
let vu = -2;
action({
  boutons: [{ id: 'drs', evt: 'pointerdown', fait: ouvrirMonDrs, cree: {
    texte: t('drs'), icone: 'drs', couleur: 'rgba(20,160,74,.96)', aria: t('drsAria'),
    css: '#drs{right:calc(104px + var(--sr));bottom:calc(10px + var(--sb));width:88px;height:88px;font-size:12px;display:none;--d:68px}body.gp #drs{display:flex}body.passage #drs,body.gp #drs[hidden]{display:none}'
      + '#drs::after{content:attr(data-mot);position:absolute;bottom:100%;left:50%;transform:translate(-50%,4px);padding:3px 9px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:.04em;color:#0b0c0f}'
      + '#drs[data-e="0"]::after{display:none}#drs[data-e="1"]::after{background:#ffc53d}#drs[data-e="1"]::before{border:2px solid #ffc53d}'
      + '#drs[data-e="2"]::after,#drs[data-e="3"]::after{background:#35e06f}#drs[data-e="2"]::before{border:3px solid #35e06f}',
  } }],
  touches: ['KeyR'],
  fait: ouvrirMonDrs,
  hud: () => {
    const e = monDrs(); if (e === vu) return;
    // un bip quand il est prêt : les yeux restent sur la piste
    if (e === PRET && vu === ARME) ding(false);
    vu = e; bouton.hidden = e < 0; bouton.dataset.e = String(Math.max(0, e)); bouton.dataset.mot = MOTS[Math.max(0, e)];
    bouton.classList.toggle('cd', e <= INDISPONIBLE); bouton.classList.toggle('on', e === OUVERT); bouton.setAttribute('aria-disabled', String(e <= INDISPONIBLE));
  },
});
const bouton = document.getElementById('drs')!;
