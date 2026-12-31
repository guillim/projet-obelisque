// Le manège de l'obélisque (jeu/manege.ts) : MONTER est l'usage du bouton commun ; en selle, PÉDALER (tenu) et DESCENDRE. Le verrou des
// gestes est posé en selle : ces deux boutons ont leur propre écouteur, comme ceux de la foire (actions/foire.ts). La jauge du bouton
// PÉDALER montre l'élan de la couronne (--elan-manege).
import { action } from '../actions';
import { descendre, enSelle, etatManege, pasManegeJeu, poseManege, tenirPedale, usageManege } from '../manege';
import { icone } from '../icones';
import { ajouterUsageMonter } from '../voiture';

const st = document.createElement('style');
st.textContent = 'body.pedalier .pedal:not(.pedalier),body.pedalier #emote,body.pedalier #plan,body.pedalier #enter,body.pedalier #joy,body.pedalier #joyhint{display:none!important}.pedal.pedalier{display:none}body.pedalier .pedal.pedalier{display:flex}' +
  '#pedaleMan{right:calc(18px + var(--sr));bottom:calc(30px + var(--sb));width:104px;height:104px;--d:90px;font-size:10px;background:conic-gradient(rgba(255,94,196,.55) calc(var(--elan-manege,0) * 360deg),rgba(0,0,0,.35) 0)}' +
  '#descendMan{left:calc(20px + var(--sl,0px));bottom:calc(20px + var(--sb));width:78px;height:78px;--d:62px;font-size:9px}';
document.head.append(st);
const bouton = (id: string, txt: string, aria: string, ico: string) => {
  const b = document.createElement('button'); b.className = 'pedal pedalier'; b.id = id; b.setAttribute('aria-label', aria); b.innerHTML = `${icone(ico)}<b>${txt}</b>`;
  const joy = document.getElementById('joy'); if (joy) joy.before(b); else document.body.append(b); return b;
};
const p = bouton('pedaleMan', 'PÉDALER', 'Pédaler : tenir pour faire tourner le manège', 'monter');
p.addEventListener('pointerdown', e => { e.preventDefault(); tenirPedale(true); try { p.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé : pointerup suit */ } });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) p.addEventListener(ev, () => tenirPedale(false));
bouton('descendMan', 'DESCENDRE', 'Descendre du vélo', 'sortir').addEventListener('pointerdown', e => { e.preventDefault(); descendre(); });
ajouterUsageMonter(usageManege);
action({ pas: pasManegeJeu, pose: poseManege, crochets: { manege: etatManege, enSelle, tenirPedale } });
