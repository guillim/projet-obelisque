/* Page de charge (T1100) : ce qu'on voit et ce qu'on touche. Aucun import du jeu : cet écran
   marche dès les premières secondes, pendant que le jeu se construit dessous. */
import { Carnet, CLE_APPAREIL, stockLocal, type Appareil } from './carnet';
import { MONTEES, chargeChaleur, dureeEstimee, type Montee } from './paliers';
import { TITRES, direAppareil, direChaleur, direCoupure, ligne, texte } from './resultat';
import { AUTRE, MODELES, estIphone, iosDe } from './modeles';

const el = <T extends HTMLElement>(id: string) => document.getElementById(`essai${id}`) as T;
const racine = document.getElementById('essai') as HTMLElement;
/** À l'écran, un nombre ne se coupe pas en deux lignes, ni « 70 % », ni un guillemet de son mot. */
const serre = (s: string) => s.replace(/(\d) (?=\d{3}(?!\d)|%)/g, '$1\u00a0').replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»');
const dire = (id: string, s: string) => { el(id).textContent = serre(s); };
const noeud = (balise: string, s: string, classe = '') => { const n = document.createElement(balise); n.className = classe; n.textContent = serre(s); return n; };
const voir = (id: string, on: boolean) => { el(id).hidden = !on; };

// le jeu dessous n'a pas à voir ces touchers, et il empêche tout défilement de la page
for (const t of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove', 'pointerup', 'keydown', 'keyup', 'contextmenu']) {
  racine.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
}

type Nom = 'accueil' | 'attente' | 'mesure' | 'probleme' | 'resultat';
let montre: Nom = 'accueil';
function montrer(n: Nom): void {
  if (montre !== n) racine.scrollTop = 0;
  montre = n;
  racine.classList.toggle('mesure', n === 'mesure');
  racine.querySelectorAll<HTMLElement>('section').forEach((s) => { s.hidden = s.dataset.ecran !== n; });
}

const stock = stockLocal();
export const carnet = new Carnet(stock);
export const iphone = estIphone(navigator.userAgent);
/** Pour essayer la page sans attendre : paliers et pauses raccourcis, et le résultat le dit. */
export const COURT = /[?#&]court\b/.test(location.search + location.hash);

export type Demande = { quoi: 'montees'; reprise: boolean } | { quoi: 'chaleur'; montee: Montee };
/** Ce que fait la mesure, posé par `pilote.ts` quand le jeu est construit. */
interface Pilote { lancer(d: Demande): void; arreter(): void }
let pilote: Pilote | null = null, demande: Demande | null = null;
export function brancher(p: Pilote): void { pilote = p; if (demande) p.lancer(demande); }

// ——— l'appareil ———
const modele = el<HTMLSelectElement>('Modele'), autre = el<HTMLInputElement>('Autre'), ios = el<HTMLInputElement>('Ios');
for (const m of MODELES) modele.add(new Option(m, m));
try {
  const a = JSON.parse(stock?.getItem(CLE_APPAREIL) ?? 'null') as Appareil | null;
  if (a?.modele) { const connu = MODELES.includes(a.modele); modele.value = connu ? a.modele : AUTRE; if (!connu) autre.value = a.modele; }
  ios.value = iosDe(navigator.userAgent) || a?.ios || '';
} catch { ios.value = iosDe(navigator.userAgent); }
export const appareil = (): Appareil => ({ modele: modele.value === AUTRE ? autre.value.trim() || AUTRE : modele.value, ios: ios.value.trim().replace(',', '.') });
function noterAppareil(): void {
  voir('AutreCase', modele.value === AUTRE);
  try { stock?.setItem(CLE_APPAREIL, JSON.stringify(appareil())); } catch { /* il sera à redire */ }
}
for (const c of [modele, autre, ios]) c.addEventListener('input', () => { noterAppareil(); voir('Manque', false); });
noterAppareil();
voir('Memoire', !carnet.garde);

// ——— l'écran reste allumé, si le navigateur le permet ———
type Veille = { release(): Promise<void> };
let veille: Veille | null = null, eteindra = true;
function veiller(): void {
  const w = (navigator as { wakeLock?: { request(t: 'screen'): Promise<Veille> } }).wakeLock;
  if (veille || !w) return;
  w.request('screen').then((v) => { veille = v; eteindra = false; }, () => { eteindra = true; });
}
function relacher(): void { void veille?.release().catch(() => {}); veille = null; eteindra = true; }

// ——— ce que la mesure montre ———
let guet = 0;
/** Le jeu se charge encore : sa propre barre dit où il en est. */
function guetter(): void {
  const rue = document.querySelector<HTMLElement>('#charge .rue');
  let vu = -1, depuis = performance.now();
  window.clearInterval(guet);
  guet = window.setInterval(() => {
    const p = Number(rue?.style.getPropertyValue('--p')) || 0;
    if (p !== vu) { vu = p; depuis = performance.now(); el<HTMLProgressElement>('Part').value = p; }
    const bloque = performance.now() - depuis > 60_000;
    if (bloque) dire('Attente', 'Plus rien ne bouge depuis une minute. Vérifiez le réseau, puis rechargez la page.');
    voir('Recharger', bloque);
  }, 400);
}
export const ecran = {
  attente(titre: string, detail: string): void {
    window.clearInterval(guet); voir('Recharger', false); voir('Part', false);
    dire('AttenteTitre', titre); dire('Attente', detail); montrer('attente');
  },
  mesure(titre: string, detail: string): void {
    window.clearInterval(guet);
    dire('Titre', titre);
    dire('Detail', eteindra && iphone ? `${detail} Touchez l’écran de temps en temps pour qu’il reste allumé.` : detail);
    montrer('mesure');
  },
  /** La scène normale rame : réessayer, ou mesurer quand même ? */
  probleme(phrase: string): Promise<'reessayer' | 'quandMeme'> {
    dire('Probleme', phrase); montrer('probleme');
    return new Promise((r) => {
      el('Reessayer').onclick = () => r('reessayer');
      el('QuandMeme').onclick = () => r('quandMeme');
    });
  },
  resultat(avis = ''): void {
    const e = carnet.essai;
    relacher(); demande = null; window.clearInterval(guet);
    if (!e) { montrer('accueil'); return; }
    dire('Appareil', direAppareil(e));
    dire('Avis', avis); voir('Avis', !!avis);
    voir('Copie', false); voir('Texte', false);
    voir('Reprendre', carnet.reste().length > 0);
    el('Montees').replaceChildren(...MONTEES.map((m) => {
      const l = ligne(m, e.montees[m]), bloc = noeud('div', '', 'montee'), dl = document.createElement('dl');
      const paire = (a: string, b: string) => { if (b) dl.append(noeud('dt', a), noeud('dd', b)); };
      paire('60 images par seconde', l.a60); paire('30 images par seconde', l.a30); paire('Par rapport au budget', l.marge);
      bloc.append(noeud('h2', l.titre), dl, ...[l.compte, l.note].filter(Boolean).map((s) => noeud('p', s, 'petit')));
      return bloc;
    }));
    const possibles = MONTEES.filter((m) => chargeChaleur(e.montees[m]) !== null), c = e.chaleur;
    voir('Chaleur', possibles.length > 0 || !!c);
    voir('ChaleurChoix', possibles.length > 0);
    el<HTMLSelectElement>('ChaleurMontee').replaceChildren(...possibles.map((m) => new Option(TITRES[m], m)));
    const d = c && direChaleur(c, e.montees[c.montee]);
    dire('ChaleurTitre', d ? d.titre : 'Chaleur');
    el('Minutes').replaceChildren(...(d ? [...d.minutes, d.note] : []).map((s) => noeud('p', s, 'petit')));
    montrer('resultat');
  },
};

// ——— les boutons ———
function lancer(d: Demande): void {
  veiller(); demande = d;
  dire('AttenteTitre', 'Le jeu se charge'); dire('Attente', 'La mesure commence toute seule ensuite.');
  voir('Part', true); voir('Recharger', false); montrer('attente'); guetter();
  pilote?.lancer(d);
}
el('Go').onclick = () => {
  // Safari ne dit pas le modèle : sans lui, un chiffre d'iPhone ne sert à rien
  if (iphone && !modele.value) { voir('Manque', true); modele.focus(); return; }
  lancer({ quoi: 'montees', reprise: false });
};
el('Reprendre').onclick = () => lancer({ quoi: 'montees', reprise: true });
el('ChaleurGo').onclick = () => lancer({ quoi: 'chaleur', montee: el<HTMLSelectElement>('ChaleurMontee').value as Montee });
el('Voir').onclick = () => ecran.resultat();
el('Refaire').onclick = () => { voir('Voir', !!carnet.essai); montrer('accueil'); };
el('Recharger').onclick = () => location.reload();
el('Stop').onclick = () => pilote?.arreter();
// pas encore de mesure : on revient d'où l'on vient
el('Annuler').onclick = () => { demande = null; pilote?.arreter(); if (montre === 'attente') { relacher(); window.clearInterval(guet); if (carnet.essai) ecran.resultat(); else montrer('accueil'); } };
el('Copier').onclick = () => {
  const e = carnet.essai, zone = el<HTMLTextAreaElement>('Texte');
  if (!e) return;
  zone.value = texte(e);
  const refuse = () => {
    voir('Texte', true); voir('Copie', true);
    dire('Copie', 'Copie refusée par le navigateur. Appuyez longuement sur le texte, puis Tout sélectionner et Copier.');
    zone.focus(); zone.select();
  };
  try {
    navigator.clipboard.writeText(zone.value).then(() => { voir('Texte', false); voir('Copie', true); dire('Copie', 'Copié. Collez-le dans un message.'); }, refuse);
  } catch { refuse(); }
};

// ——— l'arrivée ———
// une scène moyenne qui tient deux fois sa charge : l'ordre de grandeur annoncé, à la minute supérieure (une minute pour charger et régler)
const minutes = Math.ceil(dureeEstimee({ triangles: 3e5, appels: 140, pixels: 8.3e5, ombres: 140 }, 2) / 60_000) + 1;
dire('Duree', `environ ${minutes} minutes`);
el<HTMLButtonElement>('Go').disabled = false; dire('Go', 'Commencer');
if (carnet.essai) ecran.resultat(carnet.coupure ? direCoupure(carnet.coupure, carnet.essai) : 'Voici le dernier essai fait sur ce téléphone.');
