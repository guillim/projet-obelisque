// Écran d'accueil : JOUER, SE CONNECTER, pseudo, attente du serveur.
import { depart } from './rapport-lignes';
import { begin, calib, setLast } from './boucle';
import { cleanName, nameFault, PSEUDO_MAX, PSEUDO_MIN, suggestName } from '@shared/names';
import { initInput } from '../input';
import { muteAudio, unlockAudio } from '../audio';
import { connect, DELAIS, disconnect, net, patience, serveurPossible, type Refus } from '../net';
import { contextePerdu } from './chargement';
import { envois } from './records';
import { demanderCode, fermerFiche } from './fiche-pseudo';
import { pagePseudo } from './page-pseudo';
import { canvas, el, me, myProfile, startEl } from './monde';
import { t } from './langue';

const pseudoEl = el('pseudo') as HTMLInputElement, pseudoMsg = el('pseudoMsg'), lienMsg = el('lienMsg');
// lb, k : cette page sait qu'un pseudo peut être réservé, et montre la clé de ce téléphone (T706 ; jamais relayée)
export const helloMsg = () => ({ name: me.name, color: me.color, pf: myProfile, lb: 1, k: envois.cle() });
// Pourquoi on n'entre pas : le serveur refuse, ou rien ne répond
const ECHEC = {
  complet: t('echecComplet'),
  recharge: t('echecRecharge'),
  ancien: t('echecAncien'),
  quota: t('echecQuota'),
  pseudo: '',
  absent: t('echecAbsent'),
};
let joinPoll = 0, joinTo = 0, reveil = 0;
function setStep(s: 'accueil' | 'pseudo' | 'lien' | 'nom'): void { startEl.dataset.step = s; startEl.classList.remove('echec', 'attente'); if (s !== 'pseudo') pseudoEl.blur(); fitStart(); page.peindre(); }
function joinStop(): void { clearInterval(joinPoll); clearTimeout(joinTo); clearTimeout(reveil); joinPoll = joinTo = 0; }
// SE CONNECTER, pseudo validé : on attend la réponse du serveur sur l'écran d'accueil ; la partie ne commence qu'une fois accueilli.
function join(name: string): void {
  joinStop(); me.name = name;
  try { localStorage.setItem('obelisque.name', name); } catch { /* ignoré */ }
  setStep('lien'); lienMsg.textContent = t('connexion');
  const failed = (r: Refus = 'absent') => {
    if (!joinPoll) return;
    joinStop(); disconnect();
    if (r === 'pseudo') { prisAilleurs(name); return; }
    startEl.classList.remove('attente'); startEl.classList.add('echec');
    lienMsg.textContent = ECHEC[r];
  };
  joinPoll = window.setInterval(() => { if (net.online) { joinStop(); begin(name); } }, 50);
  const attente = patience(location.hostname);
  joinTo = window.setTimeout(failed, attente);
  // un serveur endormi met environ une minute à répondre : on le dit, et le solo reste à portée
  if (attente > DELAIS.reveil) reveil = window.setTimeout(() => { startEl.classList.add('attente'); lienMsg.textContent = t('serveurReveil'); }, DELAIS.reveil);
  connect(helloMsg, failed);
}
/** T706 : le pseudo est réservé par un autre téléphone ; on en choisit un autre, ou on le reprend avec son code. */
function prisAilleurs(name: string): void {
  setStep('pseudo'); pseudoMsg.textContent = t('prisAccueil', { nom: name });
  const b = document.createElement('button'); b.type = 'button'; b.className = 'back'; b.textContent = t('entreCode');
  b.onclick = () => demanderCode(envois, name, fermerFiche, () => join(envois.pseudo() ?? name));
  pseudoMsg.append(b);
}
// Clavier d'iOS en paysage : il couvre à peu près la moitié basse de l'écran. L'étape du pseudo est toujours posée en haut de l'écran (CSS), que le
// navigateur signale le clavier ou non (dans le cadre d'un artefact, visualViewport peut ne pas le suivre) : rien ne bouge à la prise de main.
// Si visualViewport signale un décalage (page poussée vers le haut par le clavier), le contenu est redescendu d'autant.
function fitStart(): void {
  const vv = window.visualViewport, kb = !!vv && (startEl.dataset.step === 'pseudo' || startEl.dataset.step === 'nom') && vv.height < window.innerHeight - 60;
  startEl.style.paddingTop = kb ? vv!.offsetTop + 4 + 'px' : '';
}
// Le champ vide vaut la suggestion affichée en filigrane (placeholder) : on peut toujours taper, sans rien avoir à effacer ni à sélectionner.
let suggestion = '';
function suggest(): void { suggestion = suggestName(Math.random, suggestion); pseudoEl.placeholder = suggestion; }
const FAULT = {
  court: t('pseudoCourt', { min: PSEUDO_MIN }),
  long: t('pseudoLong', { max: PSEUDO_MAX }),
  signes: t('pseudoSignes'),
};
function submitPseudo(): void {
  const typed = pseudoEl.value.trim() === '' ? suggestion : pseudoEl.value, fault = nameFault(typed), name = cleanName(typed);
  if (fault !== null || name === null) { pseudoMsg.textContent = FAULT[fault ?? 'signes']; return; }
  pseudoMsg.textContent = ''; pseudoEl.value = name; unlockAudio(); join(name);
}

/** Départ en solo ; ce que l'ouverture du son retient du toucher est noté pour le rapport (T531). */
function seul(): void { const a = performance.now(); unlockAudio(); depart.a = a; depart.son = performance.now() - a; begin(null); }

initInput();
// Écran d'accueil (T35) : JOUER (solo, tout de suite) ou SE CONNECTER (pseudo tapé ; champ vide avec une suggestion en filigrane, ou le dernier
// pseudo validé)
{
  let saved: string | null = null; try { saved = cleanName(localStorage.getItem('obelisque.name')); } catch { /* ignoré */ }
  pseudoEl.value = saved ?? ''; suggest();
}
// T1410 : la page PSEUDO ; un pseudo changé là, ou sur la carte du tableau, est celui que SE CONNECTER propose
const page = pagePseudo(el, envois, setStep); page.peindre();
{
  let avant = envois.pseudo();
  envois.surChangement(() => { const n = envois.pseudo(); if (n !== avant) pseudoEl.value = (avant = n) ?? ''; page.peindre(); });
}
el('go').addEventListener('click', seul);
// T156, T706 : réveille le serveur public (il dort après 15 min sans personne) et rapporte le tableau
void envois.ouvrir();
// T131 : la page arrive avec le bouton désactivé ; il ne s'allume que là où un serveur peut répondre.
const seConnecter = el('connect') as HTMLButtonElement;
if (serveurPossible(location.protocol, location.hostname)) { seConnecter.disabled = false; seConnecter.querySelector('small')!.textContent = t('avecAutres'); }
seConnecter.addEventListener('click', () => { pseudoMsg.textContent = ''; setStep('pseudo'); });
el('retour').addEventListener('click', () => setStep('accueil'));
el('reroll').addEventListener('pointerdown', e => e.preventDefault());   // le champ garde la main (le clavier reste ouvert)
el('reroll').addEventListener('click', () => { pseudoEl.value = ''; suggest(); pseudoMsg.textContent = ''; });
el('pseudoForm').addEventListener('submit', e => { e.preventDefault(); submitPseudo(); });
// La limite se dit pendant la frappe : le champ ne bloque jamais une touche en silence (maxlength large, règle dans nameFault).
pseudoEl.addEventListener('input', () => { pseudoMsg.textContent = nameFault(pseudoEl.value) === 'long' ? FAULT.long : ''; });
el('solo').addEventListener('click', () => { joinStop(); disconnect(); seul(); });
el('annuler').addEventListener('click', () => { joinStop(); disconnect(); setStep('pseudo'); });
window.visualViewport?.addEventListener('resize', fitStart); window.visualViewport?.addEventListener('scroll', fitStart);
document.addEventListener('visibilitychange', () => { if (document.hidden) muteAudio(); else { setLast(performance.now()); if (calib) { calib.saut = 2; calib.depuis = 0; } } });   // calibrage : l'essai en cours est repris
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); contextePerdu(); });
canvas.addEventListener('webglcontextrestored', () => location.reload());

performance.mark('obelisque:fin');
