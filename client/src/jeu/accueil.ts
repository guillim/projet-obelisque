// Écran d'accueil : JOUER, SE CONNECTER, pseudo, attente du serveur.
import { begin, calib, setLast } from './boucle';
import { cleanName, nameFault, PSEUDO_MAX, PSEUDO_MIN, suggestName } from '@shared/names';
import { initInput } from '../input';
import { muteAudio, unlockAudio } from '../audio';
import { connect, DELAIS, disconnect, net, patience, reveiller, serveurPossible, type Refus } from '../net';
import { contextePerdu } from './chargement';
import { canvas, el, me, myProfile, startEl } from './monde';

const pseudoEl = el('pseudo') as HTMLInputElement, pseudoMsg = el('pseudoMsg'), lienMsg = el('lienMsg');
export const helloMsg = () => ({ name: me.name, color: me.color, pf: myProfile });
// Pourquoi on n'entre pas : le serveur refuse, ou rien ne répond
const ECHEC = {
  complet: 'Le serveur est complet. Réessaie dans quelques minutes, ou joue en solo.',
  recharge: 'Le jeu a changé : recharge la page pour jouer à plusieurs.',
  ancien: 'Le serveur n\'est pas encore à jour. Réessaie dans quelques minutes, ou joue en solo.',
  quota: 'Le serveur a atteint sa limite du jour. Reviens plus tard, ou joue en solo.',
  absent: 'Aucun serveur ne répond : le jeu à plusieurs n\'est pas disponible ici pour le moment. Tu peux jouer en solo.',
};
let joinPoll = 0, joinTo = 0, reveil = 0;
function setStep(s: 'accueil' | 'pseudo' | 'lien'): void { startEl.dataset.step = s; startEl.classList.remove('echec', 'attente'); if (s !== 'pseudo') pseudoEl.blur(); fitStart(); }
function joinStop(): void { clearInterval(joinPoll); clearTimeout(joinTo); clearTimeout(reveil); joinPoll = joinTo = 0; }
// SE CONNECTER, pseudo validé : on attend la réponse du serveur sur l'écran d'accueil ; la partie ne commence qu'une fois accueilli.
function join(name: string): void {
  joinStop(); me.name = name;
  try { localStorage.setItem('obelisque.name', name); } catch { /* ignoré */ }
  setStep('lien'); lienMsg.textContent = 'Connexion…';
  const failed = (r: Refus = 'absent') => {
    if (!joinPoll) return;
    joinStop(); disconnect(); startEl.classList.remove('attente'); startEl.classList.add('echec');
    lienMsg.textContent = ECHEC[r];
  };
  joinPoll = window.setInterval(() => { if (net.online) { joinStop(); begin(name); } }, 50);
  const attente = patience(location.hostname);
  joinTo = window.setTimeout(failed, attente);
  // un serveur endormi met environ une minute à répondre : on le dit, et le solo reste à portée
  if (attente > DELAIS.reveil) reveil = window.setTimeout(() => { startEl.classList.add('attente'); lienMsg.textContent = 'Le serveur se réveille, environ une minute…'; }, DELAIS.reveil);
  connect(helloMsg, failed);
}
// Clavier d'iOS en paysage : il couvre à peu près la moitié basse de l'écran. L'étape du pseudo est toujours posée en haut de l'écran (CSS), que le
// navigateur signale le clavier ou non (dans le cadre d'un artefact, visualViewport peut ne pas le suivre) : rien ne bouge à la prise de main.
// Si visualViewport signale un décalage (page poussée vers le haut par le clavier), le contenu est redescendu d'autant.
function fitStart(): void {
  const vv = window.visualViewport, kb = !!vv && startEl.dataset.step === 'pseudo' && vv.height < window.innerHeight - 60;
  startEl.style.paddingTop = kb ? vv!.offsetTop + 4 + 'px' : '';
}
// Le champ vide vaut la suggestion affichée en filigrane (placeholder) : on peut toujours taper, sans rien avoir à effacer ni à sélectionner.
let suggestion = '';
function suggest(): void { suggestion = suggestName(Math.random, suggestion); pseudoEl.placeholder = suggestion; }
const FAULT = {
  court: `Il faut au moins ${PSEUDO_MIN} caractères.`,
  long: `Trop long : ${PSEUDO_MAX} caractères au plus.`,
  signes: `Pseudo refusé : seulement des lettres, chiffres, espaces, tirets et apostrophes.`,
};
function submitPseudo(): void {
  const typed = pseudoEl.value.trim() === '' ? suggestion : pseudoEl.value, fault = nameFault(typed), name = cleanName(typed);
  if (fault !== null || name === null) { pseudoMsg.textContent = FAULT[fault ?? 'signes']; return; }
  pseudoMsg.textContent = ''; pseudoEl.value = name; unlockAudio(); join(name);
}

initInput();
// Écran d'accueil (T35) : JOUER (solo, tout de suite) ou SE CONNECTER (pseudo tapé ; champ vide avec une suggestion en filigrane, ou le dernier
// pseudo validé)
{
  let saved: string | null = null; try { saved = cleanName(localStorage.getItem('obelisque.name')); } catch { /* ignoré */ }
  pseudoEl.value = saved ?? ''; suggest();
}
el('go').addEventListener('click', () => { unlockAudio(); begin(null); });
reveiller(location.hostname);                // T156 : le serveur public dort après 15 min sans personne
// T131 : la page arrive avec le bouton désactivé ; il ne s'allume que là où un serveur peut répondre.
const seConnecter = el('connect') as HTMLButtonElement;
if (serveurPossible(location.protocol, location.hostname)) { seConnecter.disabled = false; seConnecter.querySelector('small')!.textContent = 'avec d\'autres joueurs'; }
seConnecter.addEventListener('click', () => { pseudoMsg.textContent = ''; setStep('pseudo'); });
el('retour').addEventListener('click', () => setStep('accueil'));
el('reroll').addEventListener('pointerdown', e => e.preventDefault());   // le champ garde la main (le clavier reste ouvert)
el('reroll').addEventListener('click', () => { pseudoEl.value = ''; suggest(); pseudoMsg.textContent = ''; });
el('pseudoForm').addEventListener('submit', e => { e.preventDefault(); submitPseudo(); });
// La limite se dit pendant la frappe : le champ ne bloque jamais une touche en silence (maxlength large, règle dans nameFault).
pseudoEl.addEventListener('input', () => { pseudoMsg.textContent = nameFault(pseudoEl.value) === 'long' ? FAULT.long : ''; });
el('solo').addEventListener('click', () => { joinStop(); disconnect(); unlockAudio(); begin(null); });
el('annuler').addEventListener('click', () => { joinStop(); disconnect(); setStep('pseudo'); });
window.visualViewport?.addEventListener('resize', fitStart); window.visualViewport?.addEventListener('scroll', fitStart);
document.addEventListener('visibilitychange', () => { if (document.hidden) muteAudio(); else { setLast(performance.now()); if (calib) { calib.saut = 2; calib.depuis = 0; } } });   // calibrage : l'essai en cours est repris
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); contextePerdu(); });
canvas.addEventListener('webglcontextrestored', () => location.reload());

performance.mark('obelisque:fin');
