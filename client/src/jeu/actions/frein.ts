// Frein à main : bouton tenu du pouce droit pendant que le gauche conduit (Paul, 23 déc.) ; barre d'espace au clavier. Il fait déraper
// la voiture dans les virages ; trop serré, elle part en tonneau (règles : shared/drift.ts, lu par le pas de simulation).
import { freinTenu, tenirFrein } from '../../input';
import { mode } from '../voiture';
import { action } from '../actions';
import { t } from '../langue';

let doigt = -1;
action({
  boutons: [{ id: 'frein', evt: 'pointerdown', fait: () => tenirFrein(true), cree: {
    texte: t('frein'), icone: 'frein', couleur: 'rgba(214,52,32,.94)', aria: t('freinAria'),
    css: '#frein{right:calc(12px + var(--sr));bottom:calc(8px + var(--sb));width:86px;height:86px;font-size:9px;display:none;--d:64px;-webkit-user-select:none;user-select:none}body.car #frein{display:flex}',
  } }],
  hud: () => { bouton.classList.toggle('on', mode === 'car' && freinTenu()); },
});
// Tenu tant que ce doigt-là est posé, même s'il glisse hors du bouton
const bouton = document.getElementById('frein')!, lache = (e: PointerEvent) => { if (e.pointerId === doigt) { doigt = -1; tenirFrein(false); } };
bouton.addEventListener('pointerdown', e => { doigt = e.pointerId; try { bouton.setPointerCapture(doigt); } catch { /* toucher simulé */ } });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) bouton.addEventListener(t, lache);
