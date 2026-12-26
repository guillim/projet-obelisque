// Monde de Noël : chausser patins ou skis (en sortant de la cabine, puis par GLISSE), appeler le traîneau, aller au stade de biathlon, épauler et tirer.
import { changerMonde } from '../passage';
import { chausser, choixOuvert, demanderChoix, equip, etatGlisse, F, peutPousser, pousser } from '../noel';
import { abandonner, changerPosture, changerSouffle, E, enJoue, enTir, etatBiathlon, hudBiathlon, peutTirer, sEntrainer, T, tirer } from '../biathlon';
import { abandonnerStade, enCourseStade, enStade, etatStade, fermerMenu, hudStade, lancer, lancerVitesse, menuOuvert, ouvrirMenu, presArche, surPatinoire } from '../stade';
import { appelerTraineau } from '../traineau';
import { enNoel, etatNoel, NOEL, preparerNoel } from '../../decor/noel';
import { body, scene, walker } from '../monde';
import { GIVREE, presPorte, SECRETE } from '@shared/passage';
import { mode } from '../voiture';
import { action } from '../actions';

const css = (id: string, place: string, t = 74) => `#${id}{${place};width:${t}px;height:${t}px;font-size:9px;display:none;--d:${t - 14}px}`;
action({
  boutons: [
    { id: 'patins', evt: 'pointerdown', fait: () => chausser(equip === 1 ? 0 : 1), cree: { texte: 'PATINS', icone: 'patins', couleur: 'rgba(56,132,214,.94)', aria: 'Chausser ou retirer les patins', css: css('patins', 'left:calc(50% - 192px);bottom:calc(14px + var(--sb))', 88) + 'body.foot.choixglisse #patins{display:flex}@media (orientation:portrait){#patins,#skis,#course,#vitesse,#epauler{bottom:calc(300px + var(--sb))!important}#patins,#mcourse{left:calc(50% - 96px)!important}#skis,#mtraineau{left:calc(50% + 8px)!important}#mcourse,#mtraineau{bottom:calc(204px + var(--sb))!important}}' } },
    { id: 'skis', evt: 'pointerdown', fait: () => chausser(equip === 2 ? 0 : 2), cree: { texte: 'SKIS<br>DE FOND', icone: 'skis', couleur: 'rgba(206,44,56,.94)', aria: 'Chausser ou retirer les skis de fond', css: css('skis', 'left:calc(50% - 94px);bottom:calc(14px + var(--sb))', 88) + 'body.foot.choixglisse #skis{display:flex}' } },
    { id: 'mcourse', evt: 'click', fait: () => { demanderChoix(true); ouvrirMenu(); }, cree: { texte: 'COURSE<br>BIATHLON', icone: 'drapeau', couleur: 'rgba(214,150,30,.96)', aria: 'Aller au stade de biathlon', css: css('mcourse', 'left:calc(50% + 4px);bottom:calc(14px + var(--sb))', 88) + 'body.foot.choixglisse #mcourse{display:flex}' } },
    { id: 'mtraineau', evt: 'click', fait: () => { demanderChoix(true); appelerTraineau(); }, cree: { texte: 'LE<br>TRAÎNEAU', icone: 'traineau', couleur: 'rgba(150,24,34,.96)', aria: 'Rejoindre le traîneau du Père Noël', css: css('mtraineau', 'left:calc(50% + 102px);bottom:calc(14px + var(--sb))', 88) + 'body.foot.choixglisse #mtraineau{display:flex}body.foot.choixglisse #enter{bottom:calc(110px + var(--sb))}' } },
    { id: 'pousser', evt: 'pointerdown', fait: pousser, cree: { texte: 'POUSSER', icone: 'skis', couleur: 'rgba(38,168,98,.96)', aria: 'Pousser, en rythme', css: css('pousser', 'right:calc(18px + var(--sr));bottom:calc(30px + var(--sb))', 104) + 'body.foot.skieur #pousser{display:flex}body.skieur #punch,body.skieur #kick,body.skieur #take,body.skieur #hug,body.skieur #batte,body.courseski #punch,body.courseski #kick{display:none!important}' } },
    { id: 'glisser', evt: 'pointerdown', fait: () => demanderChoix(), cree: { texte: 'GLISSE', icone: 'flocon', couleur: 'rgba(56,132,214,.94)', aria: 'Patins, skis, biathlon ou traîneau', css: css('glisser', 'right:calc(194px + var(--sr));bottom:calc(22px + var(--sb))', 66) + 'body.foot.noel:not(.choixglisse):not(.portenoel):not(.courseski) #glisser{display:flex}' } },
    { id: 'course', evt: 'click', fait: ouvrirMenu, cree: { texte: 'BIATHLON', icone: 'skis', couleur: 'rgba(214,150,30,.96)', aria: 'Choisir une course de biathlon', css: css('course', 'left:calc(50% - 46px);bottom:calc(14px + var(--sb))', 92) + 'body.foot.canbiathlon:not(.choixglisse) #course{display:flex}' } },
    { id: 'vitesse', evt: 'click', fait: lancerVitesse, cree: { texte: 'COURSE<br>DE VITESSE', icone: 'patins', couleur: 'rgba(56,132,214,.96)', aria: 'Lancer une course de patinage de vitesse', css: css('vitesse', 'left:calc(50% - 46px);bottom:calc(14px + var(--sb))', 92) + 'body.foot.canvitesse:not(.choixglisse) #vitesse{display:flex}' } },
    { id: 'epauler', evt: 'pointerdown', fait: enJoue, cree: { texte: 'TIR<br>LIBRE', icone: 'cible', couleur: 'rgba(214,52,32,.96)', aria: "S'entraîner au tir", css: css('epauler', 'left:calc(50% - 46px);bottom:calc(14px + var(--sb))', 92) + 'body.foot.canepauler:not(.choixglisse) #epauler{display:flex}' } },
    { id: 'tirer', evt: 'pointerdown', fait: tirer, cree: { texte: 'TIRER', icone: 'cible', couleur: 'rgba(214,52,32,.96)', aria: 'Tirer', css: css('tirer', 'right:calc(18px + var(--sr));bottom:calc(30px + var(--sb))', 104) + 'body.vise #tirer{display:flex}' } },
    { id: 'posture', evt: 'click', fait: changerPosture, cree: { texte: 'DEBOUT<br>COUCHÉ', icone: 'cible', aria: 'Tirer debout ou couché', css: css('posture', 'left:calc(12px + var(--sl,0px));top:calc(172px + env(safe-area-inset-top))', 66) + 'body.vise.ecole #posture{display:flex}' } },
    { id: 'souffle', evt: 'click', fait: changerSouffle, cree: { texte: 'SOUFFLE', icone: 'calin', aria: 'Tirer au calme ou essoufflé', css: css('souffle', 'left:calc(88px + var(--sl,0px));top:calc(172px + env(safe-area-inset-top))', 66) + 'body.vise.ecole #souffle{display:flex}' } },
    { id: 'abandon', evt: 'click', fait: () => { if (enStade()) { abandonner(); abandonnerStade(); } else abandonner(); }, cree: { texte: 'QUITTER', icone: 'croix', aria: 'Quitter la course', css: css('abandon', 'left:calc(12px + var(--sl,0px));top:calc(96px + env(safe-area-inset-top))', 58) + 'body.vise #abandon,body.courseski #abandon{display:flex}' } },
  ],
  touches: ['Enter', 'Space'],
  fait: () => { if (enTir()) tirer(); else if (peutTirer()) enJoue(); else if (presArche() && !enCourseStade() && equip !== 2) ouvrirMenu(); else pousser(); },
  hud: () => {
    const pied = mode === 'foot', k = body.classList; k.toggle('noel', enNoel()); k.toggle('portenoel', enNoel() && [SECRETE, GIVREE].some(i => presPorte(walker.x, walker.y, i))); k.toggle('choixglisse', pied && choixOuvert()); k.toggle('canbiathlon', presArche() && !enStade()); k.toggle('canepauler', peutTirer()); k.toggle('canvitesse', surPatinoire());
    k.toggle('skieur', pied && peutPousser()); k.toggle('courseski', enNoel() && enCourseStade()); if (menuOuvert() && !pied) fermerMenu(); hudBiathlon(); hudStade();
    for (const [id, e] of [['patins', 1], ['skis', 2]] as const) document.getElementById(id)?.classList.toggle('on', equip === e);
  },
  crochets: { noel: etatNoel, reglagesNoel: NOEL, changerMonde, preparerNoel: (b = 12) => preparerNoel(scene, b), chausser, glisse: etatGlisse, biathlon: etatBiathlon, tirer, enJoue, tirBrut: T, pousser, foulee: F, sEntrainer, ecole: E, stade: etatStade, lancerStade: lancer, menuStade: ouvrirMenu },
});
