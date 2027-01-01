// L'écran du match, né à la première entrée (modèle : pigeon-vue.ts) et montré par `body.match` : score, minute, joueur dirigé, mots de la partie, zone
// des traits, et la croix, seul bouton. Rien n'est écrit dans la page tant que rien ne change.
import { EFFECTIF } from '@shared/match';
import { PHASE, PSG, campDe, type Match } from '@shared/match-types';
import { bloc, t } from './langue';
import { brancherLecon } from './match-lecon';
import { brancherTraits } from './match-traits';
import { auteurDuBut } from './match-visages';

const STYLE = `#match-ecran{display:none;position:fixed;inset:0;z-index:4;pointer-events:none;color:#fff}body.match #match-ecran{display:block}
body.match .pedal,body.match #emote,body.match #plan,body.match #coins,body.match #tag,body.match #lap,body.match #speed,body.match #lull,body.match #tele-mot{display:none!important}
#match-quitter{position:absolute;right:calc(12px + var(--sr));top:calc(10px + var(--st));width:44px;height:44px;padding:0;pointer-events:auto;border:1px solid #fff6;border-radius:50%;background:rgba(14,20,32,.6);color:#fff;font:700 18px/1 inherit;font-family:inherit;touch-action:none;-webkit-tap-highlight-color:transparent}
#match-quitter.sur{width:auto;padding:0 14px;border-radius:22px;font-size:15px;white-space:nowrap}
#match-traits{position:absolute;right:0;top:0;bottom:0;width:54%;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#match-traits.plein{width:100%}#match-traits.trace~#match-lecon i{visibility:hidden}
body.match #joyhint svg,body.match-carte #match-score,body.match-carte #match-actif,body.match-carte #match-mot,body.match-carte #joyhint,body.match.match-gros #joyhint,body.match.match-gros #joy{display:none}
#match-toile{position:absolute;left:0;top:0;width:100%;height:100%;display:none}
#match-score{position:absolute;left:calc(12px + var(--sl));top:calc(10px + var(--st));direction:ltr;display:flex;flex-direction:column;align-items:flex-start;gap:4px;font-weight:800;font-size:16px;line-height:1;white-space:nowrap}
#match-score div{display:flex;align-items:center;gap:8px;height:30px;padding:0 11px;border-radius:7px;background:rgba(14,20,32,.72)}
#match-score b{font-size:19px;font-variant-numeric:tabular-nums}#match-score i{font-style:normal;font-variant-numeric:tabular-nums;color:#ffe08a}
#match-actif{display:block;padding:5px 10px 6px;border-radius:7px;background:rgba(14,20,32,.72);border-left:4px solid #ffd84a;font-size:15px}
#match-mot{position:absolute;left:50%;top:calc(14px + var(--st));transform:translateX(-50%);max-width:52%;padding:7px 18px 9px;border-radius:10px;background:rgba(14,20,32,.78);text-align:center;font-weight:800;font-size:24px;line-height:1.15;display:none}
#match-mot.on{display:block}#match-mot.petit{font-size:16px;padding:6px 14px 7px}#match-mot small{display:block;font-size:15px;font-weight:700;color:#ffe08a}#match-mot small:empty{display:none}
#match-mot.visage{left:calc(18px + var(--sl));top:auto;bottom:calc(14px + var(--sb));transform:none;text-align:start}
#match-passer{position:absolute;right:calc(18px + var(--sr));bottom:calc(14px + var(--sb));font-weight:700;font-size:14px;padding:6px 12px;border-radius:8px;background:rgba(14,20,32,.6);display:none}#match-passer.on{display:block}
#match-lecon{position:absolute;right:0;width:54%;top:0;bottom:0;display:none}#match-lecon.on{display:block}
#match-lecon b{position:absolute;left:50%;top:calc(62px + var(--st));transform:translateX(-50%);width:max-content;max-width:92%;text-align:center;font-size:16px;line-height:1.2;padding:7px 14px;border-radius:9px;background:rgba(14,20,32,.78)}
#match-lecon i{position:absolute;left:50%;top:60%;width:0;height:0}
#match-lecon i:before,#match-lecon i:after{content:'';position:absolute;animation:1.5s ease-out infinite}
#match-lecon i:before{left:-64px;top:-4px;width:128px;height:8px;border-radius:4px;background:linear-gradient(90deg,#fff0,#fff);transform-origin:0 50%;animation-name:match-sillage}
#match-lecon i:after{left:-84px;top:-20px;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid #fff;box-sizing:border-box;animation-name:match-doigt}
@keyframes match-sillage{0%{transform:scaleX(0);opacity:1}60%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}
@keyframes match-doigt{0%{transform:none;opacity:1}60%{transform:translateX(128px);opacity:1}100%{transform:translateX(128px);opacity:0}}`;
/** La croix : écart (px) au-delà duquel le doigt trace et ne touche pas ; temps laissé au second toucher. */
const GLISSE = 14, ARMEE_MS = 2000;
let croix: HTMLButtonElement | null = null, armee: ReturnType<typeof setTimeout> | undefined, sur = false;
function armer(on: boolean): void {
  clearTimeout(armee); sur = on; if (!croix) return;
  croix.classList.toggle('sur', on); croix.textContent = on ? t('matchQuitter') : '✕'; croix.setAttribute('aria-label', t(on ? 'matchQuitter' : 'quitterMondeAria'));
  if (on) armee = setTimeout(() => armer(false), ARMEE_MS);
}
/** Les textes de l'écran, récrits à chaque match : la langue a pu changer. */
function libeller(): void { armer(false); if (passer) passer.textContent = t('matchPasser'); }
/** La croix agit au relâchement sur elle, sans que le doigt ait glissé : un premier toucher demande, un second quitte. Un trait qui part du coin ne quitte jamais. */
function brancherCroix(b: HTMLButtonElement, quitter: () => void): void {
  let doigt = -1, x = 0, y = 0, glisse = false;
  const loin = (e: PointerEvent) => Math.abs(e.clientX - x) > GLISSE || Math.abs(e.clientY - y) > GLISSE;
  // hors du registre des actions, que le verrou rend sourd
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); doigt = e.pointerId; x = e.clientX; y = e.clientY; glisse = false; });
  b.addEventListener('pointermove', e => { if (e.pointerId === doigt && loin(e)) glisse = true; });
  b.addEventListener('pointercancel', e => { if (e.pointerId === doigt) doigt = -1; });
  b.addEventListener('pointerup', e => {
    if (e.pointerId !== doigt) return;
    doigt = -1; const r = b.getBoundingClientRect();
    if (glisse || loin(e) || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    if (sur) { armer(false); quitter(); } else armer(true);
  });
}
let ecran: HTMLElement | null = null, score: HTMLElement | null = null, minute: HTMLElement | null = null, actif: HTMLElement | null = null, mot: HTMLElement | null = null, sous: HTMLElement | null = null, titre: HTMLElement | null = null, passer: HTMLElement | null = null;
const nouveau = (nom: string, id: string, ou: HTMLElement): HTMLElement => { const e = document.createElement(nom); if (id) e.id = id; ou.append(e); return e; };
/** `quitter` : ce que fait la croix (match-entree.ts). */
export function monterEcran(quitter: () => void): void {
  if (ecran) { libeller(); oublier(); return; }
  const style = document.createElement('style'); style.textContent = STYLE; document.head.append(style);
  ecran = document.createElement('div'); ecran.id = 'match-ecran';
  const toile = nouveau('canvas', 'match-toile', ecran) as HTMLCanvasElement, zone = nouveau('div', 'match-traits', ecran); brancherTraits(zone, toile); brancherLecon(ecran);
  const pan = nouveau('div', 'match-score', ecran), haut = nouveau('div', '', pan), nom = (x: string) => { nouveau('span', '', haut).textContent = x; };
  nom('PSG'); score = nouveau('b', '', haut); nom('ARS'); minute = nouveau('i', '', haut); actif = nouveau('span', 'match-actif', pan);
  mot = nouveau('div', 'match-mot', ecran); titre = nouveau('span', '', mot); sous = nouveau('small', '', mot);
  passer = nouveau('div', 'match-passer', ecran);
  croix = nouveau('button', 'match-quitter', ecran) as HTMLButtonElement; croix.type = 'button'; brancherCroix(croix, quitter);
  document.body.append(ecran); libeller(); oublier();
}
const vu = { a: -1, b: -1, minute: -1, actif: -1, mot: -1, gros: -1 };
/** Un nouveau match : tout se récrit. */
function oublier(): void { vu.a = vu.b = vu.minute = vu.actif = vu.mot = vu.gros = -1; }
/** Le dernier buteur, tel qu'il s'écrit ; contre son camp, ou sans auteur : l'équipe qui marque. */
function buteur(m: Match): string { const k = m.nButs - 1, i = auteurDuBut(m, k); return bloc(`${i >= 0 ? EFFECTIF[i].nom : m.butsCamp[k] === PSG ? 'PSG' : 'Arsenal'} ${m.butsMin[k]}′`); }
/** À chaque image. `gros` : plan rapproché, que l'on peut passer d'un toucher ; `visage` : le corps montré de près, -1 sinon. */
export function imageEcran(m: Match, gros: boolean, visage: number): void {
  if (!score || !minute || !actif || !mot || !titre || !sous || !passer) return;
  if (vu.a !== m.score[0] || vu.b !== m.score[1]) { vu.a = m.score[0]; vu.b = m.score[1]; score.textContent = `${vu.a} - ${vu.b}`; }
  if (vu.minute !== m.minute) { vu.minute = m.minute; minute.textContent = `${vu.minute}′`; }
  if (vu.actif !== m.actif) { vu.actif = m.actif; actif.textContent = `${EFFECTIF[vu.actif].numero}  ${EFFECTIF[vu.actif].nom}`; }
  // un mot par situation ; la remise du PSG attend un trait, elle le dit une fois le preneur au ballon
  const ph = m.phase, remise = (ph === PHASE.engagement || ph === PHASE.touche || ph === PHASE.corner || ph === PHASE.renvoi) && m.remise.camp === PSG && m.balle.porteur >= 0 && campDe(m.balle.porteur) === PSG;
  const q = visage >= 0 ? 10 + visage : ph === PHASE.entree ? 1 : ph === PHASE.but ? 2 : ph === PHASE.miTemps ? 3 : ph === PHASE.fin ? 4 : remise ? 5 : 0;
  if (vu.mot !== q) {
    vu.mot = q; mot.classList.toggle('on', q > 0); mot.classList.toggle('petit', q === 5); mot.classList.toggle('visage', visage >= 0);
    if (visage >= 0) {
      // de près : le numéro et le nom, sous le visage ; puis l'équipe, le but ou le score final
      const e = EFFECTIF[visage]; titre.textContent = bloc(`${e.numero}  ${e.nom}`);
      sous.textContent = ph === PHASE.entree ? campDe(visage) === PSG ? 'PSG' : 'Arsenal' : ph === PHASE.but ? bloc(`${t('matchBut')} ${m.butsMin[m.nButs - 1]}′`) : bloc(`${t('matchFin')} ${m.score[0]} - ${m.score[1]}`);
    } else if (q) { titre.textContent = q === 1 ? 'PSG - Arsenal' : t(q === 2 ? 'matchBut' : q === 3 ? 'matchMiTemps' : q === 4 ? 'matchFin' : 'matchRemise'); sous.textContent = q === 1 ? 'Parc des Princes' : q === 2 ? buteur(m) : q > 2 && q < 5 ? bloc(`${m.score[0]} - ${m.score[1]}`) : ''; }
  }
  if (vu.gros !== +gros) { vu.gros = +gros; passer.classList.toggle('on', gros); document.body.classList.toggle('match-gros', gros); actif.style.display = gros ? 'none' : ''; }
}
