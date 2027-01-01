// La petite carte du pseudo (T706) : demandée au premier temps qui entre au tableau (ou quand le nôtre est pris), reprise par code, code à noter.
// En haut de l'écran, au-dessus du clavier d'iOS ; le jeu continue derrière.
import { cleanName, nameFault, PSEUDO_MAX, PSEUDO_MIN, suggestName } from '@shared/names';
import { codeComplet } from './envois';
import { t } from './langue';

const STYLE = `#fiche{position:fixed;left:50%;top:calc(6px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;display:none;box-sizing:border-box;width:min(430px,calc(100vw - 24px));max-height:calc(100% - 12px);overflow:auto;touch-action:pan-y;padding:10px 14px;border-radius:18px;background:rgba(10,24,58,.96);color:#fff;text-align:center;font-size:14px;font-weight:600}
#fiche.on{display:block}#fiche p{margin:0 0 7px}#fiche b.code{display:block;font-size:25px;letter-spacing:3px;margin:4px 0;-webkit-user-select:text;user-select:text}#fiche .l{display:flex;gap:8px;justify-content:center}
#fiche input{flex:1;min-width:0;height:44px;box-sizing:border-box;border-radius:12px;border:0;padding:0 10px;font-family:inherit;font-size:18px;font-weight:600;text-align:center;-webkit-user-select:text;user-select:text}
#fiche button{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.45);background:rgba(255,255,255,.14);color:#fff;font-family:inherit;font-size:14px;font-weight:700;touch-action:manipulation}#fiche .aide{margin:2px 0 8px;font-size:13px;font-weight:500;line-height:1.3}#fiche .m{min-height:18px;margin:5px 0 0;color:#ffd23a;font-size:13px}`;
export const FAUTE = { court: t('pseudoCourt', { min: PSEUDO_MIN }), long: t('pseudoLong', { max: PSEUDO_MAX }), signes: t('signes') };
export interface Actions {
  code(nom: string): string | null;
  nommer(nom: string): void;
  reprendre(nom: string, code: string): Promise<'ok' | 'code' | 'essais' | 'panne'>;
}
const REFUS = { code: t('mauvaisCode'), essais: t('tropEssais'), panne: t('panneServeur') };

let boite: HTMLElement | null = null;
function ouvrir(html: string): HTMLElement {
  if (!boite) {
    const st = document.createElement('style'); st.textContent = STYLE; document.head.append(st);
    boite = document.createElement('div'); boite.id = 'fiche'; document.body.append(boite);
    // la page annule tout glissé (input.ts) : sans cela une carte plus haute que l'écran ne défilerait pas
    const b = boite; b.addEventListener('touchmove', e => { if (b.scrollHeight > b.clientHeight) e.stopPropagation(); }, { passive: true });
  }
  boite.innerHTML = html; boite.classList.add('on'); return boite;
}
// B1820 : tant qu'on tape un code, ce que le serveur annonce attend la fermeture de la carte, une annonce à la fois
let saisie = false, annonces: { montrer: () => void; question: boolean }[] = [];
/** `question` : on demande un pseudo, ce qui ne vaut plus une fois le code accepté. */
export function apresSaisie(montrer: () => void, question = false): void { if (saisie) annonces.push({ montrer, question }); else montrer(); }
export function fermerFiche(): void { boite?.classList.remove('on'); (document.activeElement as HTMLElement | null)?.blur?.(); saisie = false; annonces.shift()?.montrer(); }
const q = <E extends HTMLElement = HTMLElement>(b: HTMLElement, s: string) => b.querySelector(s) as E;

/** « Choisis ton pseudo » ; `pris` : celui qui est réservé ailleurs. */
export function demanderPseudo(a: Actions, pris: string | null): void {
  const b = ouvrir(`<p></p><form class="l" novalidate><input type="text" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button>${t('valider')}</button></form><p class="m"></p><div class="l"><button type="button" data-a="code">${t('aiUnCode')}</button><button type="button" data-a="non">${t('plusTard')}</button></div>`);
  // jamais de texte venu d'ailleurs dans le HTML
  q(b, 'p').textContent = pris ? t('prisFiche', { nom: pris }) : t('tempsTableau');
  const champ = q<HTMLInputElement>(b, 'input'), mot = q(b, '.m'), idee = suggestName(Math.random, pris ?? '');
  champ.placeholder = idee;
  q<HTMLFormElement>(b, 'form').onsubmit = ev => {
    ev.preventDefault(); const tape = champ.value.trim() === '' ? idee : champ.value, faute = nameFault(tape), nom = cleanName(tape);
    if (faute !== null || nom === null) { mot.textContent = FAUTE[faute ?? 'signes']; return; }
    fermerFiche(); a.nommer(nom);
  };
  q(b, '[data-a=code]').onclick = () => demanderCode(a, pris ?? cleanName(champ.value) ?? '', () => demanderPseudo(a, pris));
  q(b, '[data-a=non]').onclick = fermerFiche;
}
/** Les mots de l'interface que les modes d'emploi citent, tels qu'ils sont écrits sur les boutons. */
export const boutons = () => ({ page: t('champPseudo').toUpperCase(), copier: t('copier'), ai: t('aiUnCode') });
const modeEmploi = (): string => `${t('ouEstLeCode', boutons())} ${t('deuxGardent')}`;
/** Reprendre un pseudo avec son code ; le mode d'emploi est sous les champs, que le clavier ne couvre pas. */
export function demanderCode(a: Actions, nom: string, retour: () => void, fait: () => void = () => {}): void {
  const b = ouvrir(`<p>${t('pseudoEtCode')}</p><form class="l" novalidate><input type="text" maxlength="40" placeholder="${t('champPseudo')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"><input type="text" maxlength="60" placeholder="${t('champCode')}" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false"><button>${t('ok')}</button></form><p class="m"></p><p class="aide">${modeEmploi()}</p><button type="button" data-a="non">${t('retour')}</button>`);
  const l = b.querySelectorAll('input'), champ = l[0], code = l[1], mot = q(b, '.m'), aide = q(b, '.aide'); let occupe = false, propose = '';
  saisie = true; champ.value = nom;
  // B1820 : ce téléphone garde déjà le code de ce pseudo : il est proposé, sans renvoyer vers un autre téléphone
  const proposer = (): void => {
    if (code.value && code.value !== propose) return;
    code.value = propose = a.code(cleanName(champ.value) ?? '') ?? ''; aide.textContent = propose ? t('deuxGardent') : modeEmploi();
  };
  proposer(); champ.oninput = proposer;
  q<HTMLFormElement>(b, 'form').onsubmit = ev => {
    ev.preventDefault(); const n = cleanName(champ.value);
    // un second toucher pendant l'attente userait un essai
    if (occupe) return;
    if (!n || !code.value.trim()) { mot.textContent = t('fautPseudoCode'); return; }
    if (!codeComplet(code.value)) { mot.textContent = t('codeIncomplet'); return; }
    mot.textContent = t('instant'); occupe = true;
    void a.reprendre(n, code.value).then(r => { occupe = false; if (r === 'ok') { annonces = annonces.filter(x => !x.question); fermerFiche(); fait(); } else mot.textContent = REFUS[r]; });
  };
  q(b, '[data-a=non]').onclick = retour;
}
/** Le code, montré à la réservation. */
export function montrerCode(nom: string, code: string): void {
  const b = ouvrir(`<p></p><b class="code"></b><p>${t('noteCode')}</p><button type="button">${t('cestNote')}</button>`);
  q(b, 'p').textContent = t('reserveIci', { nom }); q(b, '.code').textContent = code;
  q(b, 'button').onclick = fermerFiche;
}
