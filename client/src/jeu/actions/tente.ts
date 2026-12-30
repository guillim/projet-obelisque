// La grande tente du bain de gong (jeu/tente.ts) : MONTER devient ENTRER devant l'entrée ; dedans, le verrou des gestes est posé, donc
// SORTIR a son propre écouteur (comme DESCENDRE au manège). Un appui n'importe où pendant le film saute au matelas. Le cadre blanc de
// l'image fixe et les fondus sont du HTML par-dessus le jeu, pas une passe plein écran.
import { action } from '../actions';
import { demanderSortie, enTente, etatTente, poseMoi, sauterTente, sortirTente, usageTente } from '../tente';
import { icone } from '../icones';
import { ajouterUsageMonter } from '../voiture';

const st = document.createElement('style');
st.textContent =
  // pendant la tente : ni carte, ni émoticônes, ni joystick ; SORTIR seulement dans le bain
  'body.tente #emote,body.tente #plan,body.tente #enter,body.tente #joy,body.tente #joyhint,body.tente .pedal:not(.tente){display:none!important}' +
  '#sortTente{display:none;left:calc(20px + var(--sl,0px));bottom:calc(20px + var(--sb));width:78px;height:78px;--d:62px;font-size:9px;transition:opacity .8s}' +
  'body.tente-bain #sortTente{display:flex}body.tente-calme #sortTente{opacity:.35}' +
  // le cadre blanc (5 % de la hauteur, 9 % en bas), le voile des tons passés, le noir
  '#tente{position:fixed;inset:0;pointer-events:none;z-index:5;display:none}body.tente #tente{display:block}' +
  '#tente>div{position:absolute;inset:0}' +
  '#tente .cadre{border:solid #fbf8f1;border-width:5vh 5vh 9vh;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);opacity:0;transform-origin:50% 48%}' +
  'body.tente-photo #tente .cadre{opacity:1}' +
  '#tente .voile{background:rgba(255,236,205,.14);opacity:0;transition:opacity .9s}body.tente-photo #tente .voile{opacity:1}' +
  '#tente .noir{background:#000;opacity:0}';
document.head.append(st);
const b = document.createElement('button'); b.className = 'pedal tente'; b.id = 'sortTente'; b.setAttribute('aria-label', 'Sortir de la tente'); b.innerHTML = `${icone('sortir')}<b>SORTIR</b>`;
{ const joy = document.getElementById('joy'); if (joy) joy.before(b); else document.body.append(b); }
b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); demanderSortie(); });
// un appui n'importe où pendant le film : on saute au matelas
addEventListener('pointerdown', e => { if (enTente() && e.target !== b) sauterTente(); }, true);
ajouterUsageMonter(usageTente);
action({ pose: poseMoi, crochets: { tente: etatTente, sortirTente, sauterTente, demanderSortie } });
