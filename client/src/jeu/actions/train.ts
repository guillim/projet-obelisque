// Bandeau HUD en haut au centre et bouton VUE pendant le trajet Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3).
// - À quai dans la rame : compte à rebours avant départ puis alerte fermeture des portes.
// - En trajet : destination + temps restant + bouton VUE (passager / cabine / extérieur).
// - Sur le quai 1-2 quand le train est parti : temps restant avant son retour voie 2.
import { action } from '../actions';
import { icone } from '../icones';
import { t } from '../langue';
import { changerVueTrain, etatTrain, pasTrain, poseTrain } from '../train';

const st = document.createElement('style');
st.textContent =
  '#trainHud{position:fixed;top:calc(14px + var(--st,0px));left:50%;transform:translate(-50%,-10px);z-index:8;pointer-events:none;' +
  'display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:999px;background:rgba(16,22,34,.84);color:#f4f7fb;' +
  'border:1px solid rgba(255,255,255,.18);box-shadow:0 8px 24px rgba(0,0,0,.35);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
  'font:600 13px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.02em;white-space:nowrap;opacity:0;transition:opacity .22s ease,transform .22s ease}' +
  '#trainHud.on{opacity:1;transform:translate(-50%,0)}' +
  '#trainHud .dot{width:9px;height:9px;border-radius:50%;background:#3ee880;box-shadow:0 0 8px #3ee880;flex:0 0 auto}' +
  '#trainHud[data-phase="alerte"] .dot{background:#ffa826;box-shadow:0 0 10px #ffa826;animation:trainBlink .5s infinite alternate}' +
  '#trainHud[data-phase="aller"] .dot,#trainHud[data-phase="retour"] .dot{background:#38a8ff;box-shadow:0 0 10px #38a8ff}' +
  '#trainHud[data-phase="terminus"] .dot{background:#e8c434;box-shadow:0 0 10px #e8c434}' +
  '#trainHud[data-phase="attente"] .dot{background:#a8b4c4;box-shadow:0 0 6px #a8b4c4}' +
  '@keyframes trainBlink{from{opacity:.35}to{opacity:1}}' +
  'body.train-trajet .pedal:not(.train),body.train-trajet #emote,body.train-trajet #plan,body.train-trajet #enter{display:none!important}' +
  '.pedal.train{display:none}body.train-trajet .pedal.train{display:flex}' +
  '#vueTrain{right:calc(22px + var(--sr,0px));bottom:calc(24px + var(--sb,0px));width:78px;height:78px;--d:62px;font-size:9px}';
document.head?.append(st);

const hud = document.createElement('div');
hud.id = 'trainHud';
hud.setAttribute('role', 'status');
hud.setAttribute('aria-live', 'polite');
hud.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="txt"></span>';
document.body?.append(hud);
const txtEl = hud.querySelector('.txt') as HTMLElement;

const btnVue = document.createElement('button');
btnVue.className = 'pedal train';
btnVue.id = 'vueTrain';
btnVue.setAttribute('aria-label', t('vueAria'));
btnVue.innerHTML = `${icone('oeil')}<b>${t('vue')}</b>`;
btnVue.addEventListener('pointerdown', e => {
  e.preventDefault();
  changerVueTrain();
});
const joy = document.getElementById('joy');
if (joy) joy.before(btnVue);
else document.body?.append(btnVue);

let dernierTexte = '';
let dernierOn = false;
let dernierePhase = '';

function majHud(): void {
  const { montree, gare, dedans, presQuai, enTrajet, cycle, retourDans } = etatTrain();
  const aQuaiIci = gare === 'lazare' ? cycle.aQuai : cycle.aQuaiCardinet;
  const attenteQuai = !enTrajet && !dedans && presQuai && !aQuaiIci;
  const on = montree && (dedans || attenteQuai);
  if (on !== dernierOn) {
    dernierOn = on;
    hud.classList.toggle('on', on);
  }
  if (!on) return;

  const estAlerte = cycle.phase === 'alerte' || cycle.phase === 'alerteCardinet';
  const phaseAff = attenteQuai ? 'attente' : estAlerte ? 'alerte' : cycle.phase;
  if (phaseAff !== dernierePhase) {
    dernierePhase = phaseAff;
    hud.dataset.phase = phaseAff;
  }

  let texte = '';
  if (attenteQuai) texte = t('trainAttenteQuai', { s: retourDans });
  else if (estAlerte) texte = t('trainFermeture');
  else if (cycle.phase === 'embarquement') texte = t('trainDepartDans', { s: cycle.secondes });
  else if (cycle.phase === 'aller') texte = t('trainEnRoute', { s: cycle.secondes });
  else if (cycle.phase === 'terminus') texte = t('trainTerminus', { s: cycle.secondes });
  else texte = t('trainRetour', { s: cycle.secondes });

  if (texte !== dernierTexte) {
    dernierTexte = texte;
    txtEl.textContent = texte;
  }
}

action({
  pas: () => {
    pasTrain();
    majHud();
  },
  pose: poseTrain,
  crochets: { train: etatTrain },
});
