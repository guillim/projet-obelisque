// La balançoire du papillon (jeu/papillon.ts) : MONTER est l'usage du bouton commun ; assis, POUSSER et DESCENDRE. Le verrou des gestes
// est posé sur la balançoire : ces deux boutons ont leur propre écouteur, comme ceux de la foire (actions/foire.ts).
import { action } from '../actions';
import { asseoir, etatBalancoire, pasBalancoireJeu, poseBalancoire, pousser, relever, usageBalancoire } from '../papillon';
import { icone } from '../icones';
import { ajouterUsageMonter } from '../voiture';

const st = document.createElement('style');
st.textContent = 'body.balancoire .pedal:not(.balancoire),body.balancoire #emote,body.balancoire #plan,body.balancoire #enter,body.balancoire #joy,body.balancoire #joyhint{display:none!important}.pedal.balancoire{display:none}body.balancoire .pedal.balancoire{display:flex}' +
  '#pousseBal{right:calc(18px + var(--sr));bottom:calc(30px + var(--sb));width:104px;height:104px;--d:90px;font-size:10px}#releveBal{left:calc(20px + var(--sl,0px));bottom:calc(20px + var(--sb));width:78px;height:78px;--d:62px;font-size:9px}';
document.head.append(st);
for (const [id, txt, aria, ico, fait] of [['pousseBal', 'POUSSER', 'Pousser la balançoire, en rythme', 'monter', pousser], ['releveBal', 'DESCENDRE', 'Descendre de la balançoire', 'sortir', relever]] as const) {
  const b = document.createElement('button'); b.className = 'pedal balancoire'; b.id = id; b.setAttribute('aria-label', aria); b.innerHTML = `${icone(ico)}<b>${txt}</b>`;
  b.addEventListener('pointerdown', e => { e.preventDefault(); fait(); }); const joy = document.getElementById('joy'); if (joy) joy.before(b); else document.body.append(b);
}
ajouterUsageMonter(usageBalancoire);
action({ pas: pasBalancoireJeu, pose: poseBalancoire, crochets: { balancoire: etatBalancoire, pousserBalancoire: pousser, asseoirBalancoire: asseoir } });
