// Les manèges de la foire (jeu/foire.ts) : MONTER est l'usage du bouton commun ; à bord, DESCENDRE et le changement de vue (aussi d'une
// touche brève sur l'écran). Le verrou des gestes est posé à bord : ces deux boutons ont donc leur propre écouteur.
import { action } from '../actions';
import { descendre, etatFoire, pasFoire, poseFoire, usageFoire } from '../foire';
import { icone } from '../icones';
import { ajouterUsageMonter } from '../voiture';
import { t } from '../langue';

const st = document.createElement('style');
st.textContent = 'body.manege .pedal:not(.foire),body.manege #emote,body.manege #plan,body.manege #enter,body.manege:not([data-manege="1"]) #joyhint{display:none!important}.pedal.foire{display:none}body.manege .pedal.foire{display:flex}' +
  '#descendre{right:calc(20px + var(--sr));bottom:calc(20px + var(--sb));width:88px;height:88px;--d:74px;font-size:10px}#vueManege{right:calc(22px + var(--sr));bottom:calc(122px + var(--sb));width:78px;height:78px;--d:62px;font-size:9px}' +
  'body.manege:not([data-manege="1"]) #joy{display:none}#gouttes{position:fixed;inset:0;pointer-events:none;z-index:3;display:none}#gouttes.on{display:block}#gouttes i{position:absolute;border-radius:50% 50% 50% 50%/42% 42% 58% 58%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.85),rgba(210,238,250,.28) 38%,rgba(120,170,200,.34) 72%,rgba(255,255,255,.5));opacity:0}#gouttes.on i{animation:goutte 2.6s ease-in forwards}@keyframes goutte{0%{opacity:0;transform:scale(.3)}8%{opacity:.95;transform:scale(1)}55%{opacity:.8;transform:translateY(8px)}100%{opacity:0;transform:translateY(120px) scaleY(1.5)}}';
document.head.append(st);
for (const [id, txt, aria, ico, fait] of [['descendre', t('descendre'), t('descendreManegeAria'), 'sortir', descendre], ['vueManege', t('vue'), t('vueAria'), 'oeil', () => etatFoire().vue()]] as const) {
  const b = document.createElement('button'); b.className = 'pedal foire'; b.id = id; b.setAttribute('aria-label', aria); b.innerHTML = `${icone(ico)}<b>${txt}</b>`;
  b.addEventListener('pointerdown', e => { e.preventDefault(); fait(); }); const joy = document.getElementById('joy'); if (joy) joy.before(b); else document.body.append(b);
}
ajouterUsageMonter(usageFoire);
action({ pas: pasFoire, pose: poseFoire, crochets: { foire: etatFoire } });
