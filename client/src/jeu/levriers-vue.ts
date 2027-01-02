// Le guichet des courses de lévriers (docs/domaines/jeu/levriers.md) : le bouton PARIER, l'écran des paris, la course filmée comme à la
// télévision (ou derrière son chien), le classement du moment, les commentaires et le résultat. Les chiens et le décor sont dans
// levriers.ts, l'argent (des croquettes) dans levriers-bourse.ts, la règle dans shared/levriers.ts. Qui a parié finit sur la carte de
// résultat commune (carte-resultat.ts) ; sans pari, l'arrivée reste dans son panneau.
import * as THREE from 'three';
import { auGuichet, BOITES, chancesPlace, CHENIL, DEFILE, ECURIE, GUICHET, HORAIRE, instantCycle, MISES, N_CHIENS, rapportsTierce, RESULTAT, REVIENT, SECOURS, surPiste, T_LIGNE, TOUR, versJeu, type Evt, type Forme, type Genre } from '@shared/levriers';
import { ding } from '../audio';
import { viserSujet } from '../decor/efface';
import { CASAQUES } from '../decor/levrier';
import { css, SOL } from '../decor/levriers';
import { montrerCarte, type Carte, type Resultat } from './carte-resultat';
import { setAbri, setVerrou } from './etat';
import { lulled } from './calins';
import { bloc, t, type Cle } from './langue';
import { CLE_BOURSE, lireBourse, miser, parisDe, regler, secourir, type Bourse, type Regle } from './levriers-bourse';
import { cynodromeOuvert, duJour, ecouter, heureCourses, imageLevriers, piste, siFerme } from './levriers';
import { camera, meBody, walker } from './monde';
import { busy } from './plaquage';
import { enEntree, mode, type UsageMonter } from './voiture';

const style = document.createElement('style');
style.textContent = `body.levriers .pedal,body.levriers #joy,body.levriers #joyhint,body.levriers #emote,body.levriers #plan,body.levriers #enter{display:none!important}
#lev{position:fixed;inset:0;z-index:6;display:none;color:#fff;font-weight:700;font-size:14px;touch-action:none;user-select:none;-webkit-user-select:none}body.levriers #lev{display:block}
#lev button{border:0;color:#fff;font:inherit;font-weight:800;touch-action:none;border-radius:10px;background:#33463c;padding:0 12px}
#lev .lv-f{position:absolute;top:calc(8px + env(safe-area-inset-top));right:calc(10px + var(--sr));height:38px;background:#9c2630}
#lev .lv-o{position:absolute;top:calc(54px + env(safe-area-inset-top));right:calc(10px + var(--sr));height:38px;display:none}#lev[data-e=course] .lv-o{display:block}
#lev .lv-p{position:absolute;left:calc(8px + var(--sl,0px));top:calc(6px + env(safe-area-inset-top));bottom:calc(6px + env(safe-area-inset-bottom));width:min(64vw,580px);display:none;grid-template:auto minmax(0,1fr)/minmax(0,1fr) 124px;gap:6px 8px;padding:8px;border-radius:16px;background:rgba(12,28,20,.93);box-sizing:border-box}
#lev[data-e=paris] .lv-p{display:grid}
#lev .lv-g{display:flex;gap:5px}#lev .lv-g button{flex:1;height:36px;min-width:0;padding:0 4px;font-size:13px}#lev button.on{background:#ffcf4a;color:#1b1c20}
#lev .lv-h{display:flex;flex-direction:column;justify-content:center;gap:5px;font-size:12.5px;text-align:center;line-height:1.1}
#lev .lv-t{height:5px;border-radius:3px;background:#22382d;overflow:hidden;flex:none}#lev .lv-t i{display:block;height:100%;background:#6df08e;transform-origin:left}
#lev .lv-c{min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(5,minmax(0,1fr));grid-auto-flow:column;gap:5px}
#lev .lv-c button{display:flex;align-items:center;gap:7px;padding:0 8px 0 5px;background:#1d3529;text-align:start;min-width:0;min-height:0;overflow:hidden;border:2px solid transparent}#lev .lv-c button.on{background:#3c5a2c;color:#fff;border-color:#ffcf4a}
#lev .lv-n{flex:none;width:28px;height:28px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900;position:relative}
#lev .lv-n em{position:absolute;top:-5px;inset-inline-end:-6px;width:17px;height:17px;border-radius:50%;background:#ffcf4a;color:#1b1c20;font:900 11px/17px sans-serif;text-align:center}
#lev .lv-c span:not(.lv-n){flex:1;min-width:0;font-size:12.5px;line-height:1.12;overflow:hidden}#lev .lv-c span small{display:block;font-size:10px;font-weight:600;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#lev .lv-c strong{flex:none;color:#ffcf4a;font-size:17px;font-variant-numeric:tabular-nums}
#lev .lv-d{min-height:0;display:flex;flex-direction:column;gap:6px}#lev .lv-s{color:#ffcf4a;font-size:14px;text-align:center}
#lev .lv-a{flex:1;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:12.5px;line-height:1.2;font-weight:600;text-align:center;white-space:pre-line}
#lev .lv-m{display:grid;grid-template-columns:1fr 1fr;gap:5px}#lev .lv-m button{height:38px;min-width:0;padding:0 4px}#lev .lv-m .lv-v{grid-column:1/-1;height:48px;background:#1f9d55;font-size:15px;line-height:1.1}#lev .lv-m .lv-v:disabled{background:#33463c;opacity:.6}
#lev .lv-r{position:absolute;left:50%;top:calc(10px + env(safe-area-inset-top));margin-left:-172px;width:344px;height:38px;display:none;direction:ltr}#lev[data-e=course] .lv-r{display:block}
#lev .lv-r .lv-n{position:absolute;left:0;top:3px;width:30px;height:30px;transition:transform .28s ease-out;box-shadow:0 1px 4px rgba(0,0,0,.5)}#lev .lv-r .lv-n.moi{outline:3px solid #ffcf4a}
#lev .lv-k{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);width:max-content;max-width:80vw;box-sizing:border-box;padding:8px 18px;border-radius:12px;background:rgba(12,28,20,.86);font-size:17px;text-align:center;display:none}#lev[data-e=course] .lv-k.on{display:block}
#lev .lv-z{position:absolute;left:calc(12px + var(--sl,0px));top:50%;transform:translateY(-50%);width:min(320px,46vw);max-height:88vh;overflow:hidden;padding:12px 16px;border-radius:16px;background:rgba(12,28,20,.93);display:none;box-sizing:border-box}#lev[data-e=fini] .lv-z{display:block}#lev[data-e=fini] .lv-z:empty{display:none}#lev.lv-carte .lv-f{display:none}@media (max-width:640px){body.levriers .cr-liste li{height:auto;min-height:1.8em}body.levriers .cr-liste span{white-space:normal;line-height:1.15}}@media (max-height:290px){body.levriers .cr{--f:10px;padding-top:1.4em}body.levriers .cr-corps{gap:.25em}}
#lev .lv-z h3{margin:0 0 6px;color:#ffcf4a;font-size:16px}#lev .lv-z p{display:flex;align-items:center;gap:8px;margin:5px 0;font-size:14px}#lev .lv-z p span{flex:1}#lev .lv-z p strong{color:#ffcf4a}#lev .lv-z .lv-n em{display:none}
#lev .lv-z .lv-q{text-align:center;opacity:.85;font-size:12.5px;font-weight:600;margin-top:6px}#lev .lv-z hr{border:0;border-top:1px solid #35503f;margin:7px 0}
#lev .lv-g .lv-q0{flex:0 0 34px;font-size:17px;background:#ffcf4a;color:#1b1c20}#lev .lv-h{position:relative;z-index:2}
#lev .lv-i{position:absolute;inset:0;z-index:1;padding:8px 12px;border-radius:16px;background:#0e2118;display:none;flex-direction:column;gap:5px;justify-content:space-between;min-height:0;overflow:hidden}#lev .lv-i.on{display:flex}
#lev .lv-i h3{margin:0;height:34px;line-height:34px;flex:none;color:#ffcf4a;font-size:17px;padding-inline-end:136px;white-space:nowrap}#lev .lv-i p{margin:0;display:flex;gap:10px;align-items:center;font-size:14px;line-height:1.2;font-weight:600}#lev .lv-i p b{flex:0 0 92px;color:#ffcf4a;font-weight:800}#lev .lv-i p span{flex:1;min-width:0}#lev .lv-i button{height:42px;flex:none;background:#1f9d55;font-size:15px}
@media (max-width:740px),(max-height:330px){#lev .lv-i p{font-size:12px;line-height:1.12;gap:8px}#lev .lv-i p b{flex-basis:78px}#lev .lv-i h3{height:30px;line-height:30px;font-size:15px;padding-inline-end:118px}#lev .lv-i button{height:36px}}@media (max-height:300px){#lev .lv-i{gap:2px}#lev .lv-i p{font-size:11px;line-height:1.08}#lev .lv-i button{height:32px}}
@media (max-width:740px){#lev .lv-p{width:min(72vw,580px);grid-template-columns:minmax(0,1fr) 108px}#lev .lv-c button{gap:5px;padding:0 5px 0 3px}#lev .lv-c span:not(.lv-n){font-size:12px;line-height:1.05}#lev .lv-h{font-size:11.5px}#lev .lv-s{font-size:13px}}@media (max-height:330px){#lev .lv-p{gap:4px 6px;padding:5px 6px}#lev .lv-g button{height:32px}#lev .lv-c{gap:4px}#lev .lv-d{gap:4px}#lev .lv-m button{height:34px}#lev .lv-m .lv-v{height:42px}}@media (max-height:300px){#lev .lv-c span small{display:none}#lev .lv-c span:not(.lv-n){font-size:11px;line-height:1}}`;
document.head.append(style);

const racine = document.createElement('div'); racine.id = 'lev';
racine.innerHTML = `<div class="lv-p"><div class="lv-g"></div><div class="lv-h"><span></span><div class="lv-t"><i></i></div></div><div class="lv-c"></div><div class="lv-d"><b class="lv-s"></b><div class="lv-a"></div><div class="lv-m"></div></div><div class="lv-i"></div></div><div class="lv-r"></div><div class="lv-k" aria-live="polite"></div><div class="lv-z"></div><button type="button" class="lv-o">${t('vue')}</button><button type="button" class="lv-f">${t('quitter')}</button>`;
document.body.append(racine);
const un = <T extends HTMLElement>(s: string): T => racine.querySelector(s) as T;
const annonce = un('.lv-h span'), solde = un('.lv-s'), barre = un('.lv-t i'), onglets = un('.lv-g'), liste = un('.lv-c'), avis = un('.lv-a'), mises = un('.lv-m'), bande = un('.lv-r'), parole = un('.lv-k'), bilan = un('.lv-z'), aide = un('.lv-i');
const appui = (e: HTMLElement, fait: () => void): void => e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); fait(); });
const bouton = (parent: HTMLElement, texte: string, fait: () => void, classe = ''): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.className = classe; b.textContent = texte; appui(b, fait); parent.append(b); return b; };
const pastille = (i: number): string => `<span class="lv-n" style="background:${css(CASAQUES[i][0])};color:${css(CASAQUES[i][1])};flex:none">${i + 1}</span>`;

let dedans = false, genre: Genre = 'gagnant', choix: number[] = [], mise: number = MISES[0], embarque = false, ecran = '', seconde = -1, dessine = -1, avisFin = 0, regles: Regle[] = [], reglee = -1;
let bourse: Bourse = lireBourse(null); let novice = true; try { const b = localStorage.getItem(CLE_BOURSE); novice = b === null; bourse = lireBourse(b); } catch { /* sans mémoire, la bourse de départ */ }
const garder = (): void => { try { localStorage.setItem(CLE_BOURSE, JSON.stringify(bourse)); } catch { /* ignoré */ } };
/** La bourse, dite au singulier quand il reste une croquette. */
const dite = (n: number): string => t(n === 1 ? 'levCroquette1' : 'levCroquettes', { n });
const cote = (c: number): string => { const s = String(c); return ['fr', 'es', 'de', 'it', 'pt', 'ru'].includes(document.documentElement.lang || 'fr') ? s.replace('.', ',') : s; };
const nomDe = (i: number): string => ECURIE[piste.course!.partants[i].chien].nom;

const GENRES: [Genre, Cle][] = [['gagnant', 'levGagnant'], ['place', 'levPlace'], ['tierce', 'levTierce']];
const bGenres = GENRES.map(([g, c]) => bouton(onglets, t(c), () => { genre = g; choix = choix.slice(0, g === 'tierce' ? 3 : 1); maj(); }));
const bAide = bouton(onglets, '?', () => aider(true), 'lv-q0'); bAide.setAttribute('aria-label', t('levAide'));
const bChiens = Array.from({ length: N_CHIENS }, (_, i) => bouton(liste, '', () => choisir(i)));
const bMises = MISES.map(m => bouton(mises, String(m), () => { mise = m; maj(); })), bTout = bouton(mises, t('levTout'), () => { mise = Math.max(MISES[0], bourse.solde); maj(); }), bValider = bouton(mises, t('levValider'), valider, 'lv-v');
appui(un('.lv-f'), quitter); appui(un('.lv-o'), () => { embarque = !embarque; un('.lv-o').classList.toggle('on', embarque); });
const pastilles = Array.from({ length: N_CHIENS }, (_, i) => { const d = document.createElement('div'); d.innerHTML = pastille(i); const e = d.firstElementChild as HTMLElement; bande.append(e); return e; });

function choisir(i: number): void {
  const k = choix.indexOf(i); if (genre !== 'tierce') choix = k < 0 ? [i] : []; else if (k >= 0) choix.splice(k, 1); else if (choix.length < 3) choix.push(i); else choix = [i];
  avisFin = 0; maj();
}
function dire(texte: string, duree = 2.6): void { avis.textContent = texte; avisFin = performance.now() / 1000 + duree; }
function valider(): void {
  if (!piste.course || ecran !== 'paris' || choix.length !== (genre === 'tierce' ? 3 : 1)) return;
  const r = miser(bourse, { n: piste.n, genre, chiens: choix.slice(), mise }); if (r) { dire(t(r === 'plein' ? 'levPlein' : 'levPauvre')); return; }
  garder(); ding(); choix = []; mise = MISES[0]; maj(); dire(t('levPris'));
}
const FORMES: Record<Forme, Cle> = { feu: 'levFeu', forme: 'levForme', moyen: 'levMoyen', mou: 'levMou', siesteux: 'levSieste' };
/** La chance de chaque partant de finir dans les trois premiers. */
let dans3: number[] = [];
/** La règle des paris (T1490) : par le « ? », et d'elle-même à qui n'a jamais parié. L'exemple de cote est le favori de la course à venir. */
function aider(on: boolean): void {
  aide.classList.toggle('on', on); aide.innerHTML = ''; if (!on || !piste.course) return;
  const l = piste.course.partants, f = l.reduce((a, p, i) => (p.gagnant < l[a].gagnant ? i : a), 0), m = MISES[0];
  const lignes: [string, string][] = [[t('levGagnant'), t('levAideGagnant')], [t('levPlace'), t('levAidePlace')], [t('levTierce'), t('levAideTierce')],
    [`${t('levCote')} ${bloc(cote(l[f].gagnant))}`, t('levAideCote', { m, nom: bloc(nomDe(f)), n: Math.round(m * l[f].gagnant) })], [t('levCroq'), t('levAideCroq', { n: SECOURS })]];
  aide.innerHTML = `<h3>${t('levAide')}</h3>${lignes.map(([a, b]) => `<p><b>${a}</b><span>${b}</span></p>`).join('')}`;
  bouton(aide, t('levCompris'), () => { novice = false; garder(); aider(false); });
}
/** Récrit l'écran des paris. */
function maj(): void {
  if (!dedans || !piste.course) return; const l = piste.course.partants, joues = parisDe(bourse, piste.n);
  solde.textContent = dite(bourse.solde); bGenres.forEach((b, i) => { b.classList.toggle('on', GENRES[i][0] === genre); });
  if (dessine !== piste.n) { dessine = piste.n; dans3 = chancesPlace(l.map(p => p.p)); bChiens.forEach((b, i) => { b.innerHTML = `${pastille(i)}<span>${nomDe(i)}<small></small></span><strong></strong>`; }); }
  bChiens.forEach((b, i) => {
    const k = choix.indexOf(i); b.classList.toggle('on', k >= 0); b.querySelector('strong')!.textContent = cote(genre === 'place' ? l[i].place : l[i].gagnant);
    b.querySelector('small')!.textContent = genre === 'tierce' ? t('levChance3', { n: Math.round(dans3[i] * 100) }) : t(FORMES[l[i].forme]);
    const n = b.querySelector('.lv-n')!, e = n.querySelector('em'); if (genre === 'tierce' && k >= 0) { const m = e ?? document.createElement('em'); m.textContent = String(k + 1); if (!e) n.append(m); } else e?.remove();
  });
  bMises.forEach((b, i) => { b.classList.toggle('on', mise === MISES[i]); }); bTout.classList.toggle('on', !(MISES as readonly number[]).includes(mise));
  const plein = choix.length === (genre === 'tierce' ? 3 : 1); bValider.disabled = !plein; bValider.textContent = `${t('levValider')} ${mise}`;
  if (plein) { if (genre === 'tierce') { const r = rapportsTierce(l, choix[0], choix[1], choix[2]); avis.textContent = t('levRapport3', { a: Math.round(mise * r.ordre), b: Math.round(mise * r.desordre) }); } else avis.textContent = t('levRapport', { n: Math.round(mise * (genre === 'place' ? l[choix[0]].place : l[choix[0]].gagnant)) }); }
  else if (joues.length) avis.textContent = joues.map(p => `${p.chiens.map(c => c + 1).join('-')} · ${t(GENRES.find(g => g[0] === p.genre)![1])} · ${p.mise}`).join('\n');
  else avis.textContent = t(genre === 'tierce' ? 'levChoix3' : 'levChoix1');
}

/** La carte de ma course (T1372) : le gain de tous mes paris face à mon meilleur gain d'avant, l'arrivée, mes paris, ma bourse et la
 *  course suivante dans `s` secondes. Aucun tableau commun ne garde ce jeu. */
function maCarte(ici: Regle[], s: number): Resultat {
  const k = piste.course!, total = ici.reduce((a, r) => a + r.gain, 0), joues = new Set(ici.flatMap(r => r.pari.chiens));
  const arrivee = k.arrivee.slice(0, 3).map((i, r) => ({ rang: r + 1, nom: `${i + 1} · ${nomDe(i)}`, valeur: cote(k.partants[i].gagnant), moi: joues.has(i) }));
  // mes paris suivent l'arrivée dans la liste, sans rang : elle défile, la carte ne grandit pas avec eux
  const paris = ici.map(r => {
    const ordre = r.pari.genre === 'tierce' && r.gain > 0 && r.pari.chiens.every((c, i) => c === k.arrivee[i]);
    return { rang: null, nom: `${bloc(r.pari.chiens.map(c => c + 1).join('-'))} · ${t(ordre ? 'levOrdre' : GENRES.find(g => g[0] === r.pari.genre)![1])}`, valeur: bloc(r.gain ? `+ ${r.gain}` : `− ${r.pari.mise}`) };
  });
  return {
    jeu: t('levJeu'), lieu: `${t('levArrivee')} · ${t('levCourse', { n: duJour(piste.n) })}`, mesure: 'points', unite: t('levUnite'), unite1: t('levUnite1'), sens: 'haut',
    score: total || null, legende: t('levGain'), absolu: 'perso', perso: ici[0].avant || null, sansRecord: ici[0].avant === 0 ? t('levAucunGain') : undefined, echec: total ? undefined : { titre: t('levPerdu'), raison: '' },
    details: [{ nom: '', valeur: dite(bourse.solde) }, { nom: '', valeur: t('levProchaine', { s }) }],
    classement: [...arrivee, ...paris],
  };
}
let carte: Carte | null = null;
function fermerCarte(): void { carte?.fermer(); carte = null; racine.classList.remove('lv-carte'); }
/** Le résultat : la carte de mes paris, sinon l'arrivée dans son panneau. */
function ecrireBilan(): void {
  const k = piste.course!, ici = regles.filter(r => r.pari.n === piste.n);
  if (ici.length) { bilan.innerHTML = ''; seconde = Math.ceil(HORAIRE.cycle - piste.cy); carte = montrerCarte(maCarte(ici, seconde), { boutons: [{ texte: t('quitter'), fait: quitter }] }); racine.classList.add('lv-carte'); return; }
  bilan.innerHTML = `<h3>${t('levArrivee')} · ${t('levCourse', { n: duJour(piste.n) })}</h3>` + k.arrivee.slice(0, 3).map(i => `<p>${pastille(i)}<span>${nomDe(i)}</span><strong>${cote(k.partants[i].gagnant)}</strong></p>`).join('') + '<hr>'
    + `<div class="lv-q">${t('levSansPari')}</div><div class="lv-q">${dite(bourse.solde)}</div><div class="lv-q lv-x"></div>`;
}

// ------------------------------------------------------------------ entrer, sortir
let champ = 0;
const pret = (): boolean => !dedans && cynodromeOuvert() && mode === 'foot' && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && auGuichet(walker.x, walker.y);
export const usageParier: UsageMonter = { pret, prend: () => { if (!pret()) return false; entrer(); return true; }, libelle: () => t('levParier'), aria: () => t('levParierAria'), icone: 'patte' };
function entrer(): void {
  dedans = true; ecran = ''; seconde = -1; dessine = -1; choix = []; genre = 'gagnant'; mise = MISES[0]; embarque = false; un('.lv-o').classList.remove('on'); champ = camera.fov; walker.vx = walker.vy = 0;
  const p = versJeu(GUICHET.x, GUICHET.y, { x: 0, y: 0 }); walker.h = Math.atan2(p.y - walker.y, p.x - walker.x);
  setVerrou(true); setAbri(true); ecouter(1); document.body.classList.add('levriers');
}
export function quitter(): void {
  if (!dedans) return; dedans = false; fermerCarte(); setVerrou(false); setAbri(false); ecouter(0); document.body.classList.remove('levriers'); camera.fov = champ; camera.updateProjectionMatrix(); plan = '';
}
siFerme(quitter);

// ------------------------------------------------------------------ commentaires
const PHRASES: Record<Evt, readonly Cle[]> = {
  depart: ['levDepart', 'levDepart2', 'levDepart3'], tete: ['levTete', 'levTete2', 'levTete3', 'levTete4', 'levTete5', 'levTete6', 'levTete7'], chute: ['levChute', 'levChute2', 'levChute3'], pipi: ['levPipi', 'levPipi2', 'levPipi3'],
  demiTour: ['levDemi', 'levDemi2', 'levDemi3'], assis: ['levAssis', 'levAssis2', 'levAssis3'], trebuche: ['levTreb', 'levTreb2', 'levTreb3'], remonte: ['levRemonte', 'levRemonte2', 'levRemonte3'], tour: ['levTour', 'levTour2'], droite: ['levDroite', 'levDroite2', 'levDroite3'],
  photo: ['levPhoto', 'levPhoto2', 'levPhoto3'], gagne: ['levGagne', 'levGagne2', 'levGagne3'], echappe: ['levEchappe', 'levEchappe2', 'levEchappe3'], creuse: ['levCreuse', 'levCreuse2', 'levCreuse3'], craque: ['levCraque', 'levCraque2', 'levCraque3'],
  lache: ['levLache', 'levLache2', 'levLache3'], avale: ['levAvale', 'levAvale2', 'levAvale3'], duel: ['levDuel', 'levDuel2'], facile: ['levFacile', 'levFacile2', 'levFacile3'], revenant: ['levRevenant', 'levRevenant2', 'levRevenant3'],
};
/** La prochaine phrase de chaque sorte : chacune passe à son tour avant qu'une seule revienne, d'une course à l'autre aussi. */
const tours = new Map<Evt, number>();
function phrase(e: Evt): Cle { const l = PHRASES[e], k = tours.get(e) ?? Math.floor(Math.random() * l.length); tours.set(e, (k + 1) % l.length); return l[k]; }
let dit = -1, ditJusqua = 0;
function commenter(): void {
  const m = piste.course!.moments; let k = -1; for (let i = 0; i < m.length && m[i].t <= piste.t; i++) k = i;
  if (k !== dit) {
    // un changement de tête ne coupe pas une phrase plus importante qu'on vient de lire
    const e = k >= 0 ? m[k] : null; if (e && !(e.quoi === 'tete' && piste.cy < ditJusqua)) { parole.textContent = t(phrase(e.quoi), { nom: nomDe(e.chien) }); parole.classList.add('on'); ditJusqua = piste.cy + (e.quoi === 'tete' ? 1.2 : 2.2); }
    dit = k;
  } else if (parole.classList.contains('on') && piste.cy > ditJusqua + 1.4) parole.classList.remove('on');
}

// ------------------------------------------------------------------ réalisation
type Plan = '' | 'sortie' | 'rentree' | 'defile' | 'boites' | 'cote' | 'haut' | 'devant' | 'incident' | 'ligne' | 'vainqueur' | 'chien' | 'heros' | 'tribune';
let plan: Plan = '', depuis = 0;
const A = { x: 0, y: 0, h: 0 }, oeil = new THREE.Vector3(), vise = new THREE.Vector3(), oeilV = new THREE.Vector3(), viseV = new THREE.Vector3(), droite = new THREE.Vector3();
const lieu = (s: number, lat: number, h: number, o: THREE.Vector3): THREE.Vector3 => { surPiste(s, lat, A); return o.set(A.x, SOL + h, -A.y); };
/** Le milieu du groupe de tête (m). */
let groupe = 0;
const LIGNE = instantCycle(T_LIGNE);
/** Le plan voulu à cet instant ; il ne change pas plus d'une fois toutes les deux secondes, sauf à la ligne. */
function choisirPlan(): Plan {
  const cy = piste.cy, tt = piste.t, k = piste.course!;
  if (cy >= HORAIRE.ferme && cy < HORAIRE.ferme + 3.6) return 'tribune';   // le tifo se déploie
  if (cy >= HORAIRE.depart - 8 && cy < HORAIRE.depart) return 'boites';
  if (cy < HORAIRE.depart) { const c = choix.length ? choix[choix.length - 1] : Math.floor(cy / 5) % N_CHIENS, e = piste.etats[c]; return e.allure === 'boite' ? 'boites' : e.allure === 'pas' && e.s - BOITES + DEFILE > 5.5 ? 'defile' : 'sortie'; }
  // la caméra ne suit personne dans la tente : elle regarde la meute y rentrer
  if (cy > HORAIRE.retour) return 'rentree'; if (cy > LIGNE + 2.6) return 'vainqueur'; if (tt > T_LIGNE - 1.5) return 'ligne';
  if (embarque) return 'chien'; if (tt < 1.7) return 'boites';
  // celui qui revient de loin a son plan, avant toute bêtise ; une échappée se voit de devant, le peloton au fond
  if (k.scenario === 'remontee' && tt > REVIENT && tt < REVIENT + 2.8) return 'heros';
  for (const x of k.incidents) if (x.quoi !== 'trebuche' && tt > x.t0 - 0.15 && tt < x.t0 + 2.6 && tt < T_LIGNE - 5) return 'incident';
  if ((k.scenario === 'echappee' || k.scenario === 'rattrape') && tt > 12 && tt < 15) return 'devant';
  const u = piste.n % 2; return tt < 7 ? 'cote' : tt < 11 ? (u ? 'haut' : 'devant') : tt < 16 ? 'cote' : tt < 20.5 ? (u ? 'devant' : 'haut') : 'cote';
}
/** Mon chien : le premier de mes paris de cette course, sinon le favori. */
function monChien(): number { for (const p of bourse.paris) if (p.n === piste.n) return p.chiens[0]; for (const r of regles) if (r.pari.n === piste.n) return r.pari.chiens[0]; const l = piste.course!.partants; let b = 0; for (let i = 1; i < N_CHIENS; i++) if (l[i].p > l[b].p) b = i; return b; }
function filmer(dt: number): void {
  const k = piste.course!, E = piste.etats, tete = E[piste.rang[0]].s, proche = (i: number): number => Math.max(E[piste.rang[i]].s, tete - 4), moyen = (tete * 2 + proche(1) + proche(2) + proche(3)) / 5,   // un échappé reste à l'image, même seul
     voulu = choisirPlan();
  let coupe = false; if (voulu !== plan) { plan = voulu; depuis = piste.cy; coupe = true; }
  const va = (E[piste.rang[0]].v * 2 + E[piste.rang[1]].v + E[piste.rang[2]].v + E[piste.rang[3]].v) / 5 * dt;
  // la caméra roule avec la tête de course et ne rattrape que les écarts : sans cela elle traînait, d'autant plus que l'appareil est lent
  groupe = coupe || Math.abs(groupe - moyen) > 25 ? moyen : groupe + va + (moyen - groupe - va) * (1 - Math.exp(-5 * dt));
  const u = piste.cy - depuis; let f = 46, vite = 9, decal = 0;
  if (plan === 'sortie') { lieu(CHENIL.s + 11.5, 1.2, 1.5, oeil); lieu(CHENIL.s + 3, 3.3, 0.95, vise); f = 46; decal = 0.62; }
  else if (plan === 'rentree') { lieu(CHENIL.s - 14, -2.6, 2.1, oeil); lieu(CHENIL.s - 4, 3.2, 1, vise); f = 46; decal = 0.24; }
  else if (plan === 'defile') { const c = choix.length ? choix[choix.length - 1] : Math.floor(piste.cy / 5) % N_CHIENS, e = E[c]; lieu(e.s + 1.9, e.lat - 3.1, 1.15, oeil); lieu(e.s + 0.15, e.lat, 0.62, vise); f = 48; decal = 0.64; vite = 5; }
  else if (plan === 'boites') { const a = Math.min(1, u / 9); lieu(BOITES + 8.5 - 2.6 * a, -2.2 + 0.7 * a, 1.5 - 0.35 * a, oeil); lieu(BOITES, 3.4, 0.55, vise); f = 50 - 6 * a; if (ecran === 'paris') { decal = 0.5; f = 58; } if (piste.t > 0) { vise.lerp(lieu(groupe, 2.6, 0.6, viseV), 0.5); vite = 30; } }
  else if (plan === 'cote') { const pres = piste.t > 21 ? 1 : 0; lieu(groupe + 2.4 + 1.5 * pres, -5.6 + 0.6 * pres, 2.1 - 0.5 * pres, oeil); lieu(groupe - 0.6, 2, 0.5, vise); f = 36 - 2 * pres; }
  else if (plan === 'tribune') { const a = Math.min(1, u / 4); lieu(115 - 12 * a, -3.2 - 4 * a, 2.2 + 0.9 * a, oeil); lieu(108 - a, 11, 3.5, vise); f = 58; }
  else if (plan === 'heros') { const e = E[Math.max(0, k.heros)]; lieu(e.s + 3.2, e.lat - 6.6, 1.5, oeil); lieu(e.s + 0.9, e.lat, 0.85, vise); f = 44; vite = 12; }
  else if (plan === 'haut') { lieu(groupe - 10.5, 1.5, 4.6, oeil); lieu(groupe - 1.6, 2.4, 0, vise); f = 42; }
  else if (plan === 'devant') { lieu(tete + 6, 2.6, 0.95, oeil); lieu(groupe - 1, 2.3, 0.4, vise); f = 34; }
  else if (plan === 'incident') { let x = k.incidents[0]; for (const y of k.incidents) if (y.quoi !== 'trebuche' && piste.t > y.t0 - 0.2 && piste.t < y.t0 + 2.7) x = y; const e = E[x.chien]; const r = Math.abs(((e.s - BOITES + TOUR * 3.5) % TOUR) - TOUR / 2) < 7; if (r) lieu(e.s + 6.5, 2.2, 1.1, oeil); else lieu(e.s + 3, Math.min(e.lat, 4) - 4.2, 1.35, oeil); lieu(e.s, e.lat, 0.5, vise); f = 44; vite = 6; }
  else if (plan === 'ligne') { lieu(5.6, 0.1, 1.75, oeil); // au loin, la meute grossit dans l'objectif ; sur la ligne, on ne voit plus qu'elle
    const g = groupe > -1.7 ? -1.7 + Math.min(1.6, (groupe + 1.7) * 0.3) : groupe; lieu(g, 2.7, 0.45, vise); f = Math.max(17, Math.min(50, Math.atan(3.1 / (5.6 - g)) * 360 / Math.PI)); vite = 14; }
  else if (plan === 'vainqueur') { const e = E[k.arrivee[0]], a = Math.min(1, u / 14), c = e.lat < 3.4 ? 1 : -1; lieu(e.s + 2.7 - 2 * a, e.lat + c * (2.3 + 0.6 * a), 1.1, oeil); // du côté de la piste : la lice ne lui coupe pas les pattes
    lieu(e.s + 0.1, e.lat, 0.68, vise); f = 42; decal = 0.24; vite = 8; }
  else if (plan === 'chien') { const e = E[monChien()]; lieu(e.s - 3.7, e.lat + 0.25, 1.75, oeil); lieu(e.s + 5, e.lat * 0.8 + 0.4, 0.5, vise); f = 66; vite = 16; }
  if (coupe) { oeilV.copy(oeil); viseV2.copy(vise); } else {
    const saut = piste.t > 0 ? 36 : 9;   // en course, 16 m/s : même à trois images par seconde, la caméra reste avec le chien
    if (suivi === plan && oeilA.distanceToSquared(oeil) < saut && viseA.distanceToSquared(vise) < saut) { oeilV.add(oeil).sub(oeilA); viseV2.add(vise).sub(viseA); }
    const r = 1 - Math.exp(-vite * dt); oeilV.lerp(oeil, r); viseV2.lerp(vise, r); }
  oeilA.copy(oeil); viseA.copy(vise); suivi = plan;
  // le sujet laisse la place au panneau, à gauche de l'écran ; panneau fermé, il revient au milieu sans à-coup
  decalV = coupe ? decal : decalV + (decal - decalV) * (1 - Math.exp(-4 * dt)); champV = coupe ? f : champV + (f - champV) * (1 - Math.exp(-8 * dt)); if (plan === 'boites') f = champV;
  if (camera.aspect < 1.5) f *= 1.12; if (Math.abs(camera.fov - f) > 0.05) { camera.fov = f; camera.updateProjectionMatrix(); }
  camera.position.copy(oeilV); viseV.copy(viseV2); if (decalV > 0.002) { droite.subVectors(viseV2, oeilV); const d = droite.length(); droite.set(-droite.z, 0, droite.x).normalize(); viseV.addScaledVector(droite, -decalV * 2 * d * Math.tan(f * Math.PI / 360) * camera.aspect * 0.5); }
  camera.up.set(0, 1, 0); camera.lookAt(viseV);
  viserSujet(0, 0, 0, 0.3, 0.3, false);   // la caméra ne me suit plus : rien ne s'ouvre pour me montrer
}
const viseV2 = new THREE.Vector3(), oeilA = new THREE.Vector3(), viseA = new THREE.Vector3(); let suivi: Plan = '', decalV = 0, champV = 46;

// ------------------------------------------------------------------ chaque image
/** Après la caméra du jeu : les chiens, puis l'écran si l'on est au guichet. */
let hAvant = 0;
export function imageGuichet(): void {
  // le temps passé se lit à l'heure des courses, celle qui place les chiens : l'allure, les pattes et la caméra avancent d'autant
  const h = heureCourses(), dt = Math.max(0, Math.min(0.25, h - hAvant)); hAvant = h;
  imageLevriers(dt); if (!cynodromeOuvert() || !piste.course) return;
  // les paris se règlent où que je sois sur l'esplanade
  if (bourse.paris.length && (reglee !== piste.n || !regles.length)) { const r = regler(bourse, heureCourses()); if (r.length) { regles = r; reglee = piste.n; garder(); if (dedans && r.some(x => x.gain)) ding(true); } }
  if (!dedans) return; if (mode !== 'foot' || !auGuichet(walker.x, walker.y)) { quitter(); return; }
  walker.vx = walker.vy = 0; const cy = piste.cy, e = cy < HORAIRE.ferme ? 'paris' : cy < RESULTAT ? 'course' : 'fini';
  if (e !== ecran || piste.n !== joue) {
    ecran = e; joue = piste.n; racine.dataset.e = e; seconde = -1; fermerCarte();
    if (e === 'paris') { choix = []; regles = []; mise = MISES[0]; if (secourir(bourse)) { garder(); maj(); dire(t('levSecours', { n: SECOURS }), 5); } else maj(); aider(novice); }
    if (e === 'course') { dit = -1; const m = parisDe(bourse, piste.n); pastilles.forEach((p, i) => { p.classList.toggle('moi', m.some(x => x.chiens.includes(i))); }); parole.classList.add('on'); parole.textContent = t('levFermes'); ditJusqua = cy + 2; }
    if (e === 'fini') ecrireBilan();
  }
  if (e === 'paris') { const s = Math.ceil(HORAIRE.ferme - cy); if (s !== seconde) { seconde = s; annonce.textContent = t('levOuverts', { s }); barre.style.transform = `scaleX(${s / HORAIRE.ferme})`; barre.style.background = s < 9 ? '#ff7a5c' : '#6df08e'; if (s <= 3) ding(); } if (avisFin && performance.now() / 1000 > avisFin) { avisFin = 0; maj(); } }
  if (e === 'course') { if (piste.t > 0) commenter(); for (let i = 0; i < N_CHIENS; i++) { const c = piste.t < 0 ? i : piste.rang[i]; if (places[c] !== i) { places[c] = i; pastilles[c].style.transform = `translateX(${i * 34.8}px)`; } } }
  // sur la carte, le délai est son second chiffre : lui seul se récrit
  if (e === 'fini') { const s = Math.ceil(HORAIRE.cycle - cy); if (s !== seconde) { seconde = s; const reste = t('levProchaine', { s }); if (carte) carte.detail(1, reste); else { const x = bilan.querySelector('.lv-x'); if (x) x.textContent = reste; } } }
  filmer(dt);
}
/** La course de l'écran affiché. */
let joue = -1;
const places = new Int8Array(N_CHIENS).fill(-1);
export const etatGuichet = () => ({ dedans, ecran, plan, bourse, choix, genre, mise, regles, entrer: () => { if (cynodromeOuvert()) { const p = versJeu(GUICHET.x + 2.4, GUICHET.y, { x: 0, y: 0 }); walker.x = p.x; walker.y = p.y; if (!dedans) entrer(); } }, quitter, choisir, valider, genrer: (g: Genre) => { genre = g; choix = []; maj(); }, suivre: (v: boolean) => { embarque = v; } });
