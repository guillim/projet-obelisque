// Monde de Noël : chausser patins ou skis (en sortant de la cabine, puis par GLISSE), partir en course de biathlon, épauler et tirer.
import { changerMonde } from '../passage';
import { chausser, choixOuvert, demanderChoix, equip, etatGlisse } from '../noel';
import { C, abandonner, enJoue, enTir, etatBiathlon, hudBiathlon, partir, peutPartir, peutTirer, T, tirer } from '../biathlon';
import { enNoel, etatNoel, NOEL, preparerNoel } from '../../decor/noel';
import { body, scene, walker } from '../monde';
import { GIVREE, presPorte, SECRETE } from '@shared/passage';
import { mode } from '../voiture';
import { action } from '../actions';

const css = (id: string, place: string, t = 74) => `#${id}{${place};width:${t}px;height:${t}px;font-size:9px;display:none;--d:${t - 14}px}`;
action({
  boutons: [
    { id: 'patins', evt: 'pointerdown', fait: () => chausser(equip === 1 ? 0 : 1), cree: { texte: 'PATINS', icone: 'patins', couleur: 'rgba(56,132,214,.94)', aria: 'Chausser ou retirer les patins', css: css('patins', 'left:calc(50% - 96px);bottom:calc(14px + var(--sb))', 88) + 'body.foot.choixglisse #patins{display:flex}@media (orientation:portrait){#patins,#skis,#course,#epauler{bottom:calc(204px + var(--sb))!important}}' } },
    { id: 'skis', evt: 'pointerdown', fait: () => chausser(equip === 2 ? 0 : 2), cree: { texte: 'SKIS<br>DE FOND', icone: 'skis', couleur: 'rgba(206,44,56,.94)', aria: 'Chausser ou retirer les skis de fond', css: css('skis', 'left:calc(50% + 8px);bottom:calc(14px + var(--sb))', 88) + 'body.foot.choixglisse #skis{display:flex}' } },
    { id: 'glisser', evt: 'pointerdown', fait: demanderChoix, cree: { texte: 'GLISSE', icone: 'flocon', couleur: 'rgba(56,132,214,.94)', aria: 'Changer de patins ou de skis', css: css('glisser', 'right:calc(194px + var(--sr));bottom:calc(22px + var(--sb))', 66) + 'body.foot.noel:not(.choixglisse):not(.portenoel) #glisser{display:flex}' } },
    { id: 'course', evt: 'pointerdown', fait: partir, cree: { texte: 'BIATHLON', icone: 'skis', couleur: 'rgba(214,150,30,.96)', aria: 'Partir en course de biathlon', css: css('course', 'left:calc(50% - 46px);bottom:calc(14px + var(--sb))', 92) + 'body.foot.canbiathlon:not(.choixglisse) #course{display:flex}' } },
    { id: 'epauler', evt: 'pointerdown', fait: enJoue, cree: { texte: 'ÉPAULER', icone: 'cible', couleur: 'rgba(214,52,32,.96)', aria: 'Épauler la carabine', css: css('epauler', 'left:calc(50% - 46px);bottom:calc(14px + var(--sb))', 92) + 'body.foot.canepauler:not(.choixglisse) #epauler{display:flex}' } },
    { id: 'tirer', evt: 'pointerdown', fait: tirer, cree: { texte: 'TIRER', icone: 'cible', couleur: 'rgba(214,52,32,.96)', aria: 'Tirer', css: css('tirer', 'right:calc(18px + var(--sr));bottom:calc(30px + var(--sb))', 104) + 'body.vise #tirer{display:flex}' } },
    { id: 'abandon', evt: 'click', fait: abandonner, cree: { texte: 'QUITTER', icone: 'croix', aria: 'Quitter le biathlon', css: css('abandon', 'left:calc(12px + var(--sl,0px));top:calc(96px + env(safe-area-inset-top))', 58) + 'body.vise #abandon,body.courseski #abandon{display:flex}' } },
  ],
  touches: ['Enter'],
  fait: () => { if (enTir()) tirer(); else if (peutTirer()) enJoue(); else if (peutPartir()) partir(); },
  hud: () => {
    const pied = mode === 'foot', k = body.classList; k.toggle('noel', enNoel()); k.toggle('portenoel', enNoel() && [SECRETE, GIVREE].some(i => presPorte(walker.x, walker.y, i))); k.toggle('choixglisse', pied && choixOuvert()); k.toggle('canbiathlon', peutPartir()); k.toggle('canepauler', peutTirer());
    k.toggle('courseski', enNoel() && C.ph !== 'non' && C.ph !== 'fini'); if (T.on || enNoel() || k.contains('vise')) hudBiathlon();
    for (const [id, e] of [['patins', 1], ['skis', 2]] as const) document.getElementById(id)?.classList.toggle('on', equip === e);
  },
  crochets: { noel: etatNoel, reglagesNoel: NOEL, changerMonde, preparerNoel: (b = 12) => preparerNoel(scene, b), chausser, glisse: etatGlisse, biathlon: etatBiathlon, tirer, enJoue, partirBiathlon: partir, tirBrut: T },
});
