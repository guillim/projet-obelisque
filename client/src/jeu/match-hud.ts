// T1400 : l'écran du match, né à la première entrée (modèle : pigeon-vue.ts). Pour l'instant la croix qui ramène à Paris ; la partie D
// (T1399) y ajoute score, minute et nom du joueur dirigé. Montré par `body.match`.
import { t } from './langue';

const STYLE = `#match-ecran{display:none;position:fixed;inset:0;z-index:4;pointer-events:none;color:#fff}body.match #match-ecran{display:block}
body.match .pedal,body.match #emote,body.match #plan,body.match #coins,body.match #tag,body.match #lap,body.match #speed,body.match #lull,body.match #tele-mot{display:none!important}
#match-quitter{position:absolute;right:calc(12px + var(--sr));top:calc(10px + var(--st));width:44px;height:44px;padding:0;pointer-events:auto;border:1px solid #fff6;border-radius:50%;background:rgba(14,20,32,.6);color:#fff;font:700 18px/1 inherit;font-family:inherit;touch-action:none;-webkit-tap-highlight-color:transparent}`;
let ecran: HTMLElement | null = null;
/** `quitter` : ce que fait la croix (match-entree.ts). */
export function monterEcran(quitter: () => void): void {
  if (ecran) return;
  const style = document.createElement('style'); style.textContent = STYLE; document.head.append(style);
  ecran = document.createElement('div'); ecran.id = 'match-ecran';
  const b = document.createElement('button'); b.type = 'button'; b.id = 'match-quitter'; b.textContent = '✕'; b.setAttribute('aria-label', t('quitterMondeAria'));
  // `pointerdown`, hors du registre des actions, que le verrou rend sourd
  b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); quitter(); });
  ecran.append(b); document.body.append(ecran);
}
