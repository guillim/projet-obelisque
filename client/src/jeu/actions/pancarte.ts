// Lire en grand la pancarte du piédestal (T1130) : bouton « LIRE » devant elle, à pied, puis le message sur un panneau par-dessus le jeu,
// qui continue derrière. Le texte et l'objet : decor/pancarte.ts.
import { flying, holding } from '@shared/balloon';
import { MESSAGE } from '../../decor/pancarte';
import { net } from '../../net';
import { action } from '../actions';
import { lulled, posing } from '../calins';
import { touche } from '../carte';
import { enSaut, nowMs, verrou } from '../etat';
import { icone } from '../icones';
import { t } from '../langue';
import { body, meBody, walker } from '../monde';
import { busy } from '../plaquage';
import { enTrott } from '../trottinette';
import { enEntree, mode } from '../voiture';

/** Où le bouton s'offre (m, face +x du piédestal) : du granit jusqu'à `loin`, 5 m au-delà de la grille, sur `cote` m de part et d'autre.
 *  Offert, la place s'élargit de `marge` : rien ne bat au bord. */
export const PLACE = { pres: 2.3, loin: 9.5, cote: 4, marge: 1 };
export function devantPancarte(x: number, y: number, avant: boolean): boolean {
  const m = avant ? PLACE.marge : 0; return x > PLACE.pres && x < PLACE.loin + m && Math.abs(y) < PLACE.cote + m;
}

const etat = { offerte: false, ouverte: false };
const st = document.createElement('style');
st.textContent = `#pancarte{position:fixed;inset:0;z-index:3;display:none;align-items:center;justify-content:center;box-sizing:border-box;padding:calc(10px + var(--st)) calc(60px + var(--sr)) calc(10px + var(--sb)) calc(60px + var(--sl));background:rgba(16,12,20,.62);touch-action:none}
#pancarte.on{display:flex}
#pancarte>div{box-sizing:border-box;width:min(560px,100%);max-height:100%;padding:min(4vh,20px) 26px;border:12px solid #5c381d;border-radius:4px;background:#f3ead2;color:#1c2742;text-align:center;font:700 min(6.6vh,27px)/1.3 Georgia,"Times New Roman",serif;text-wrap:balance;box-shadow:0 14px 40px #000a,inset 0 0 0 5px #f3ead2,inset 0 0 0 7px #1c2742,inset 0 0 50px #8a69403d}
#pancarte p{margin:0}#pancarte p+p{margin-top:min(2.8vh,12px)}#pancarte i{font-size:1.08em}#pancarte .s{font-size:.86em}
#pancarteFin{position:absolute;top:calc(8px + var(--st));right:calc(8px + var(--sr));width:48px;height:48px;padding:11px;box-sizing:border-box;border:1px solid var(--fil);border-radius:50%;background:var(--verre);color:#fff}
#pancarteFin svg{display:block;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}`;
document.head.append(st);
const fond = document.createElement('div'), carton = document.createElement('div'), fin = document.createElement('button');
fond.id = 'pancarte'; fond.setAttribute('role', 'dialog'); fond.setAttribute('aria-label', t('lireAria'));
// le message n'est pas traduit : français, de gauche à droite, même dans une page en arabe
carton.lang = 'fr'; carton.dir = 'ltr';
for (const [mots, c] of [[[MESSAGE.tete], 'i'], [MESSAGE.corps, ''], [MESSAGE.signature, 's']] as const) {
  const p = document.createElement('p');
  if (c === 'i') { const i = document.createElement('i'); i.textContent = mots.join(' '); p.append(i); }
  else if (c === 's') { p.className = 's'; mots.forEach((m, k) => { const i = document.createElement('i'); i.textContent = m; if (k) p.append(document.createElement('br')); p.append(i); }); }
  else p.textContent = mots.join(' ');
  carton.append(p);
}
fin.id = 'pancarteFin'; fin.setAttribute('aria-label', t('fermer')); fin.innerHTML = icone('croix');
fond.append(carton, fin); document.body.append(fond);

function montrer(oui: boolean): void { etat.ouverte = oui; fond.classList.toggle('on', oui); }
const lire = (): void => { if (etat.ouverte) montrer(false); else if (etat.offerte) montrer(true); };
const fermer = (): void => montrer(false);
// toucher le carton ne fait rien ; autour, ou la croix, ferme
touche(carton, () => {}); touche(fin, fermer); touche(fond, fermer);

const libre = (): boolean => mode === 'foot' && !verrou && !enSaut && !enEntree() && !enTrott() && !busy() && !lulled() && (posing.get(net.id) ?? 0) <= nowMs
  && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly) && !holding(meBody.fly);

action({
  // la place de « REGARDER » (les cabines des records sont loin d'ici), au-dessus de POING
  boutons: [{ id: 'lire', evt: 'pointerdown', fait: lire, cree: {
    texte: t('lire'), icone: 'pancarte', couleur: 'rgba(178,128,62,.94)', aria: t('lireAria'),
    css: '#lire{right:calc(14px + var(--sr));bottom:calc(192px + var(--sb));width:78px;height:78px;display:none;--d:66px}body.foot.canlire #lire{display:flex}',
  } }],
  touches: ['KeyI'],
  fait: lire,
  // percuté, à terre, téléporté, dans un autre monde, au volant ou trop loin : le panneau se ferme de lui-même
  hud: () => {
    etat.offerte = libre() && devantPancarte(walker.x, walker.y, etat.offerte);
    body.classList.toggle('canlire', etat.offerte); if (etat.ouverte && !etat.offerte) montrer(false);
  },
  crochets: { pancarte: () => ({ ...etat }) },
});
