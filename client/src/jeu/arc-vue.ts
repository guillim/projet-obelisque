// T1284 : le jeu de l'Arc à l'écran et sous les doigts : ESCALADER au pied, les boutons de chaque étape, le souffle, l'altimètre, la fiche,
// les caméras, les sons, et ma place écrite à chaque pas (sans les collisions du marcheur). Les étapes sont dans arc.ts, la règle dans
// shared/arc.ts, les dessins dans arc-objets.ts et personnages/grimpeur.ts. Notice : docs/domaines/jeu/arc.md.
import * as THREE from 'three';
import { ARC, cibleSaut, CLE_RECORD_ARC, ESCALIER, EVT_GRIMPE, EVT_SAUT, FACES, H_MIN, lireRecordArc, MEDAILLES, mieuxArc, OBSTACLES, REGLES_SAUT, SAC, voieSous, VOIES, type NoteSaut, type OuGrimpe } from '@shared/arc';
import { trouver } from './activites';
import { hypot } from '@shared/maths';
import { knockPed } from '@shared/peds';
import { claqueVoile, coeurArc, elanArc, enfileSac, finSonArc, glisseArc, mainPierre, pierreFriable, sonArc, tasDeToile, touchArc } from '../audio-arc';
import { look, readStick, touchesTenues } from '../input';
import type { Pose } from '../people';
import { ARC_BOULE, ARC_CHUTE, ARC_ELAN, ARC_GLISSE, ARC_MAIN, ARC_OUVRE, ARC_POIGNEE, ARC_POSE, ARC_RANGE, ARC_REPOS, ARC_RETABLIT, ARC_ROULE, ARC_SAC, ARC_SAUT, ARC_TIENT, ARC_VOILE, creerVueArc, LOIN_MUR, vueDeLoin, type VueArc } from '../personnages/grimpeur';
import { arc, arcTient, auBord, auRebord, brancherArc, descendreEscalier, DUREES, escaladerArc, etapeReseau, lieu, marcheur, pasArc, presDuSac, presEscalier, renoncer, reprendreSaut, sauterArc, sEquiper, sortir, type EntreeArc, type Etape } from './arc';
import { avancePierre, epouser, nouvelEpouse, pierreDeLoin, priseDessinee, roche, type Epouse } from './arc-pierre';
import { creerObjetsArc, PLACES, poussiereArc, PRISE_FRIABLE, PRISE_MAIN, PRISE_REBORD } from './arc-objets';
import { batteEnMain, lacheBatte } from './batte';
import { enSaut, footYaw, nowMs, setAbri, setFootYaw, setVerrou } from './etat';
import { icone } from './icones';
import { montrerCarte, type Carte, type Resultat } from './carte-resultat';
import { bloc, t } from './langue';
import { camera, DT, fade, fx, meBody, people, scene, SLOT_ME, walker, wPrev } from './monde';
import { libre } from './neige-butte-vue';
import { EPREUVE_SAUT } from '@shared/records';
import { envois, liberer, noterJeu, occupeTant } from './records';
import { figePolice, policeTient } from './police';
import { mode, type UsageMonter } from './voiture';
import { enPigeon } from './pigeon-etat';

// ------------------------------------------------------------------ page
/** Le sceau de la fiche, par médaille. */
const TONS = ['bronze', 'argent', 'or', 'diamant'] as const;
const ROUGE = '#ff3b30', TEINTES = ['#8b93a3', '#c9803f', '#c3ccd6', '#f3b81c', '#5fd8ff'];
/** Place d'une hauteur sur l'altimètre (0 en bas, 1 en haut) : les 14 derniers mètres en prennent les deux tiers. */
export const surEchelle = (h: number): number => (h <= 0 ? 0 : h < REGLES_SAUT.ralenti ? 0.66 * h / REGLES_SAUT.ralenti : Math.min(1, 0.66 + 0.34 * (h - REGLES_SAUT.ralenti) / (ARC.haut + 1 - REGLES_SAUT.ralenti)));
const style = document.createElement('style');
style.textContent = `body.arc .pedal:not(.arc),body.arc #emote,body.arc #coins,body.arc.arc-vol #plan{display:none!important}
.pedal.arc{display:none;right:calc(18px + var(--sr));bottom:calc(30px + var(--sb));width:108px;height:108px;font-size:11px;--d:94px}
#arc-bas{bottom:calc(150px + var(--sb));right:calc(34px + var(--sr));width:78px;height:78px;font-size:9.5px;--d:66px}
#arc-ouvrir{width:150px;height:150px;right:calc(14px + var(--sr));bottom:calc(26px + var(--sb));font-size:15px;--d:138px}#arc-ouvrir svg{width:46px;height:46px}#arc-ouvrir::before{background:var(--c);border-color:rgba(255,255,255,.7)}#arc-bas.long{font-size:8.5px}
#arc-hud{position:fixed;left:calc(112px + var(--sl));top:calc(8px + var(--st));z-index:3;display:none;text-align:center;color:#fff;font-weight:800;text-shadow:0 1px 3px rgba(0,0,0,.75);pointer-events:none}
#arc-hud b{display:block;font-size:26px;font-variant-numeric:tabular-nums}#arc-hud i{display:block;width:168px;height:9px;margin:4px auto;border-radius:5px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.55);overflow:hidden}
#arc-hud i s{display:block;height:100%;background:#6fd6ff;transform-origin:left}#arc-hud i.rouge s{background:${ROUGE}}#arc-hud small{font-size:10px;letter-spacing:.12em}
#arc-aide{position:fixed;left:50%;bottom:calc(14px + var(--sb));transform:translateX(-50%);z-index:3;display:none;width:max-content;max-width:min(360px,calc(100vw - 340px));box-sizing:border-box;padding:7px 14px;border-radius:14px;background:rgba(14,20,32,.72);color:#fff;font-weight:700;font-size:14px;line-height:1.25;text-align:center;pointer-events:none}
#arc-alti{position:fixed;left:calc(62px + var(--sl));top:14%;height:46vh;width:14px;z-index:3;display:none;pointer-events:none;border-radius:8px;background:rgba(10,16,28,.55);border:1px solid rgba(255,255,255,.6);color:#fff;font-weight:800;text-shadow:0 1px 3px rgba(0,0,0,.8)}
#arc-alti u{position:absolute;left:0;right:0;bottom:0;border-radius:0 0 7px 7px;background:${ROUGE}}
#arc-alti em{position:absolute;left:0;width:22px;height:3px;margin-bottom:-1px}#arc-alti em.lim{left:-10px;width:32px;height:4px;background:${ROUGE}}#arc-alti em span{position:absolute;right:28px;top:-9px;font:800 15px/20px inherit;font-style:normal;color:#ff8d86;white-space:nowrap}
#arc-alti p{position:absolute;left:-4px;top:0;margin:0;height:0;width:22px;border-top:4px solid #fff;will-change:transform}#arc-alti p b{position:absolute;left:30px;top:-25px;font-size:42px;line-height:46px;font-variant-numeric:tabular-nums;white-space:nowrap}
#arc-alti.rouge p{border-color:${ROUGE}}#arc-alti.rouge p b{color:#ff6a60}
@media (orientation:landscape){#arc-alti{left:calc(196px + var(--sl));top:16%;height:62vh}}
@media (orientation:portrait){#arc-aide{bottom:calc(250px + var(--sb));max-width:calc(100vw - 40px)}}`;
document.head.append(style);

function creer<K extends keyof HTMLElementTagNameMap>(balise: K, id: string, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(balise); e.id = id; e.innerHTML = html; document.body.append(e); return e;
}
/** Un appui : `pointerdown`, sans passer par le registre des actions (le verrou y ferait la sourde oreille). */
const appui = (e: HTMLElement, fait: () => void): void => e.addEventListener('pointerdown', ev => { ev.preventDefault(); fait(); });
function pedale(id: string, couleur: string, fait: () => void): HTMLButtonElement { const e = creer('button', id); e.className = 'pedal arc'; e.style.setProperty('--c', couleur); appui(e, fait); return e; }
const bPrise = pedale('arc-prise', 'rgba(38,120,214,.96)', () => { appuiSaut = true; }), bAgir = pedale('arc-agir', 'rgba(38,168,98,.96)', () => agir()), bBas = pedale('arc-bas', 'rgba(90,104,130,.94)', () => redescendre()),
  bOuvrir = pedale('arc-ouvrir', 'rgba(222,48,38,.96)', () => { appuiOuvrir = true; });
const habiller = (b: HTMLElement, ico: string, mot: string, aria: string): void => { b.innerHTML = `${icone(ico)}<b>${mot}</b>`; b.setAttribute('aria-label', aria); };
habiller(bPrise, 'bond', t('arcSauter'), t('arcPrise')); habiller(bOuvrir, 'parachute', t('arcOuvrir'), t('arcOuvrirAria'));
const hud = creer('div', 'arc-hud', `<b></b><i><s></s></i><small>${t('souffle')}</small>`), aide = creer('div', 'arc-aide');
const alti = creer('div', 'arc-alti', `<u style="height:${surEchelle(H_MIN) * 100}%"></u>${MEDAILLES.map((m, i) => `<em style="bottom:${surEchelle(m) * 100}%;background:${TEINTES[i + 1]}"></em>`).join('')}<em class="lim" style="bottom:${surEchelle(H_MIN) * 100}%"><span>${H_MIN} ${t('arcMetres')}</span></em><p><b></b></p>`);
const haut = hud.querySelector('b')!, barre = hud.querySelector('i')!, souffle = hud.querySelector('s') as HTMLElement, curseur = alti.querySelector('p') as HTMLElement, chiffre = alti.querySelector('p b') as HTMLElement;
/** Les hauteurs écrites d'avance : au dixième sous 14 m, au mètre au-dessus. */
const DIXIEMES = Array.from({ length: 140 }, (_, i) => (i / 10).toFixed(1)), METRES = Array.from({ length: 60 }, (_, i) => `${i} ${t('arcMetres')}`);

/** Les appuis attendent le pas suivant ; en chute, tout doigt posé hors du stick ouvre aussi. */
let appuiSaut = false, appuiOuvrir = false, appuiLacher = false;
document.getElementById('lookzone')?.addEventListener('pointerdown', () => { if (arc.s?.etape === 'chute') appuiOuvrir = true; });

type Geste = '' | 'sac' | 'saut' | 'bas';
let offreAgir: Geste = '', offreBas: '' | 'lacher' | 'renoncer' = '', dite = '', montre: Etape | 'chute' | '' = '', atout = false;
function agir(): void {
  if (offreAgir === 'sac') { if (sEquiper()) enfileSac(); } else if (offreAgir === 'saut') { if (sauterArc()) elanArc(); } else if (offreAgir === 'bas') descendreEscalier();
}
function redescendre(): void { if (offreBas === 'lacher') appuiLacher = true; else if (offreBas === 'renoncer') renoncer(); }
const montrer = (e: HTMLElement, oui: boolean, facon = 'flex'): void => { e.style.display = oui ? facon : 'none'; };
type Aide = '' | 'arcAideMur' | 'arcAideRebord' | 'arcAideVide' | 'arcAideSac' | 'arcAideBord' | 'arcAideSaut' | 'arcInterrompu';
function dire(cle: Aide): void { if (cle === dite) return; dite = cle; if (cle) aide.textContent = t(cle, { m: H_MIN }); montrer(aide, cle !== '', 'block'); }
/** Aides déjà lues sur cet appareil (bits) : 1 le mur, 2 le rebord. */
const CLE_VU = 'obelisque.arc.vu';
let vu = 0; try { vu = Number(localStorage.getItem(CLE_VU)) || 0; } catch { /* ignoré */ }
const lue = (bit: number): void => { if (vu & bit) return; vu |= bit; try { localStorage.setItem(CLE_VU, String(vu)); } catch { /* ignoré */ } };

/** Ce que l'étape montre ; la page n'est touchée que lorsque quelque chose change. */
function ecran(): void {
  const e = arc.etape, s = arc.s, vol: typeof montre = e === 'saut' && s!.etape === 'chute' ? 'chute' : e;
  if (vol !== montre) {
    montre = vol; document.body.classList.toggle('arc', e !== 'non'); document.body.classList.toggle('arc-vol', e === 'saut');
    montrer(hud, e === 'grimpe', 'block'); montrer(bPrise, e === 'grimpe'); montrer(bOuvrir, vol === 'chute'); montrer(alti, e === 'saut', 'block'); fade.classList.toggle('on', e === 'fondu');
    affiche = -1;
  }
  const a: Geste = presDuSac() ? 'sac' : arc.sac && auBord() >= 0 ? 'saut' : presEscalier() ? 'bas' : '';
  if (a !== offreAgir) {
    offreAgir = a; montrer(bAgir, a !== '');
    if (a === 'sac') habiller(bAgir, 'sac', t('arcEquiper'), t('arcEquiperAria')); else if (a === 'saut') habiller(bAgir, 'bond', t('arcSauter'), t('arcVide')); else if (a === 'bas') habiller(bAgir, 'marches', t('arcDescendre'), t('arcDescendreAria'));
  }
  const g = arc.g, b = e !== 'grimpe' ? '' : auRebord() ? 'renoncer' : g!.geste === 'tient' && VOIES[g!.voie].prises[g!.de].etage === 0 && VOIES[g!.voie].prises[g!.de].z <= 6 ? 'lacher' : g!.vers >= 0 && offreBas === 'lacher' && VOIES[g!.voie].prises[g!.vers].z <= 6 ? 'lacher' : '';
  if (b !== offreBas) { offreBas = b; montrer(bBas, b !== ''); bBas.classList.toggle('long', t('arcDescendre').length > 8 && b === 'renoncer'); if (b === 'lacher') habiller(bBas, 'marches', t('arcLacher'), t('arcDescendreAria')); else if (b) habiller(bBas, 'marches', t('arcDescendre'), t('arcDescendreAria')); }
  if (e === 'grimpe') {
    if (g!.t > 9) lue(1); if (auRebord() && g!.tPrise > 4) lue(2);
    dire((g!.geste === 'glisse' || g!.geste === 'tombe') && g!.souffle < 0.02 ? 'arcAideVide' : !(vu & 1) && g!.t > 0.5 ? 'arcAideMur' : !(vu & 2) && auRebord() ? 'arcAideRebord' : '');
  } else dire(e === 'terrasse' ? (!arc.sac ? 'arcAideSac' : a === 'saut' ? 'arcAideSaut' : 'arcAideBord') : e === 'saut' && s!.etape === 'elan' ? 'arcAideSaut' : '');
}

// ------------------------------------------------------------------ les marques des prises, une fois au chargement
const objets = creerObjetsArc(scene, people), debuts: number[] = [];
{
  const xyz: number[] = [], nor: number[] = [], sorte: number[] = [], pente: number[] = [], lieux: [number, number][] = [], o = new Float64Array(6);
  for (const v of VOIES) {
    const f = FACES[v.face], n = Math.atan2(f.ny, f.nx); debuts.push(sorte.length);
    v.prises.forEach((p, i) => { priseDessinee(VOIES.indexOf(v), i, o); xyz.push(o[0], o[1], o[2]); pente.push(-o[3], -o[4], -o[5]); lieux.push([VOIES.indexOf(v), i]); nor.push(n); sorte.push(p.genre === 'rebord' ? PRISE_REBORD : p.genre === 'friable' ? PRISE_FRIABLE : PRISE_MAIN); });
  }
  objets.prises(sorte.length, xyz, nor, sorte, { pente, avance: (i, a, b) => avancePierre(lieux[i][0], lieux[i][1], a, b) });
}
/** Voie dont les marques sont montrées (-1 : aucune) ; prises cédées à rendre au prochain replat. */
let voieVue = -1; const cedees: number[] = [];
function marquer(v: number): void {
  if (v === voieVue) return; reparer(); voieVue = v;
  if (v < 0) objets.montrer(0, 0); else objets.montrer(debuts[v], VOIES[v].prises.length);
}
function reparer(): void { for (let i = 0; i < cedees.length; i++) objets.cedee(cedees[i], false); cedees.length = 0; }

// ------------------------------------------------------------------ ma place, au pas d'avant (A), à ce pas (C), à l'image (M)
const A = nouvelEpouse(), C = nouvelEpouse(), M = nouvelEpouse();
const copier = (s: OuGrimpe, o: OuGrimpe): void => { o.x = s.x; o.y = s.y; o.z = s.z; o.h = s.h; for (let i = 0; i < 3; i++) { o.mg[i] = s.mg[i]; o.md[i] = s.md[i]; o.pg[i] = s.pg[i]; o.pd[i] = s.pd[i]; } };
const suivre = (s: Epouse, o: Epouse): void => { copier(s, o); o.ventre = s.ventre; o.buste = s.buste; o.paumes.set(s.paumes); };
let pose = false, horloge = 0, virage = 0, tSol = 0, kA = 0, gesteA = '';
function placer(): void {
  suivre(C, A); copier(lieu, C); C.ventre = C.buste = 9;
  if (!pose || Math.abs(C.x - A.x) + Math.abs(C.y - A.y) + Math.abs(C.z - A.z) > 3) { suivre(C, A); pose = true; }
  walker.x = C.x; walker.y = C.y; walker.h = C.h; const m = arc.etape === 'terrasse'; walker.vx = m ? marcheur.vx : 0; walker.vy = m ? marcheur.vy : 0;
  // la hauteur part sur le réseau et tient à l'écart les gestes du sol
  meBody.fly.alt = C.z; meBody.sur = 0; meBody.z = 0; meBody.tilt = 0;
  // le dessin seul épouse la pierre : le réseau garde la place de la règle
  if (arc.g) epouser(arc.g, C);
}
const mele = (a: number, b: number, k: number): number => a + (b - a) * k;
const ici = new Float64Array(6), monde = (voie: number, i: number, o: VueArc): void => { priseDessinee(voie, i, ici); o.vx = ici[0]; o.vy = ici[1]; o.vz = ici[2]; };
const moi = creerVueArc();
/** Le geste montré, d'après l'étape ; faux : je marche ou j'attends debout. */
function geste(alpha: number): boolean {
  const e = arc.etape, a = moi, s = arc.s, t0 = horloge + (alpha - 1) * DT;
  a.bouge = 0; a.pend = 0; a.relief = null; a.vire = virage; a.voit = 0; a.souffle = 1;
  if (e === 'equipe') { a.geste = ARC_SAC; a.t = arc.t; a.k = Math.min(1, arc.t / DUREES.equipe); return true; }
  if (arc.g) {
    const g = arc.g, v = VOIES[g.voie], p = v.prises[g.de], q = g.vers >= 0 ? v.prises[g.vers] : null, k = g.geste === gesteA && g.k >= kA ? mele(kA, g.k, alpha) : g.k * alpha;
    a.t = t0; a.k = k; a.souffle = g.souffle; a.pend = (p.levre ? 1 : 0) + ((q?.levre ? 1 : 0) - (p.levre ? 1 : 0)) * k;
    if (g.geste === 'main') { a.geste = ARC_MAIN; a.bouge = (q!.s > p.s) === k < 0.5 ? 2 : 1; } else if (g.geste === 'saut') { a.geste = ARC_SAUT; a.bouge = 3; }
    else if (g.geste === 'retablit') a.geste = ARC_RETABLIT; else if (g.geste === 'repos') { if (q) return false; a.geste = ARC_REPOS; }
    else if (g.geste === 'glisse' || g.geste === 'tombe') a.geste = ARC_GLISSE; else if (g.geste === 'approche') { if (k < 0.7) return false; a.geste = ARC_MAIN; a.k = (k - 0.7) / 0.3; a.bouge = 3; } else a.geste = ARC_TIENT;
    if (g.geste === 'tombe') a.k = Math.min(0.5, k);
    const vise = q && g.geste !== 'tombe' ? g.vers : g.vers < 0 ? p.haut : -1; if (vise >= 0) { monde(g.voie, vise, a); a.voit = 1; }
    for (let i = 0; i < 3; i++) { a.mains[i] = M.mg[i]; a.mains[i + 3] = M.md[i]; a.pieds[i] = M.pg[i]; a.pieds[i + 3] = M.pd[i]; }
    a.ventre = M.ventre; a.buste = M.buste; a.paumes.set(M.paumes); roche(a, g.voie, M.x, M.y); return true;
  }
  if (!s) return false;
  // posé : il ramasse sa voile ; `t` suit l'horloge du sol, la toile ne saute pas d'un geste à l'autre
  if (e === 'range') { a.geste = ARC_RANGE; a.t = tSol; a.k = Math.min(1, arc.t / DUREES.range); a.arrive = s.arrivee === 'boule' ? 2 : s.arrivee === 'roule' ? 1 : 0; return true; }
  a.t = s.tEtape;
  if (s.etape === 'elan') { a.geste = ARC_ELAN; a.k = Math.min(1, s.tEtape / REGLES_SAUT.elan); }
  else if (s.etape === 'chute') { a.geste = ARC_CHUTE; a.k = 1; }
  else if (s.etape === 'ouvre' || s.etape === 'voile') {
    // la main tire la poignée, le paquet file, la toile claque : à cheval sur les deux étapes de la règle
    if (tOuvre < 0.1) { a.geste = ARC_POIGNEE; a.t = tOuvre; a.k = tOuvre / 0.1; } else if (tOuvre < 0.7) { a.geste = ARC_OUVRE; a.t = tOuvre - 0.1; a.k = a.t / 0.6; } else { a.geste = ARC_VOILE; a.t = tOuvre; a.k = 1; }
  } else {
    const [g, d] = s.arrivee === 'boule' ? BOULE : s.arrivee === 'roule' ? ROULADE : DEBOUT; a.geste = g; a.t = tSol; a.k = Math.min(1, tSol / d);
  }
  return true;
}
const BOULE = [ARC_BOULE, 4], ROULADE = [ARC_ROULE, 1.3], DEBOUT = [ARC_POSE, 0.8];
let tOuvre = 0;
/** Ma pose, dernière retouche avant le dessin (jeu/rendu.ts). */
export function poserArc(p: Pose, alpha: number): Pose {
  if (!arcTient() || !pose) return p;
  M.x = mele(A.x, C.x, alpha); M.y = mele(A.y, C.y, alpha); M.z = mele(A.z, C.z, alpha); M.h = A.h + Math.atan2(Math.sin(C.h - A.h), Math.cos(C.h - A.h)) * alpha;
  for (let i = 0; i < 3; i++) { M.mg[i] = mele(A.mg[i], C.mg[i], alpha); M.md[i] = mele(A.md[i], C.md[i], alpha); M.pg[i] = mele(A.pg[i], C.pg[i], alpha); M.pd[i] = mele(A.pd[i], C.pd[i], alpha); }
  M.ventre = mele(A.ventre, C.ventre, alpha); M.buste = mele(A.buste, C.buste, alpha); for (let i = 0; i < 6; i++) M.paumes[i] = mele(A.paumes[i], C.paumes[i], alpha);
  p.x = M.x; p.y = M.y; p.h = M.h; p.lift = M.z; p.floor = 0; p.near = true; p.tilt = 0; p.hang = 0; p.batte = undefined; p.act = undefined; p.actT = undefined; p.hug = false; p.lull = false; p.hold = false; p.sert = false; p.loop = undefined;
  const g = arc.g;
  // marcher le long d'un rebord, ou jusqu'au pied du mur : au pas
  if (g && ((g.geste === 'repos' && g.vers >= 0) || g.geste === 'approche')) { p.speed = 1.5; p.phase = horloge * 5; } else if (arc.etape !== 'terrasse') p.speed = 0;
  p.arc = geste(alpha) ? moi : undefined; return p;
}

// ------------------------------------------------------------------ les autres joueurs
export interface LoinArc { vue: VueArc; pas: number; depuis: number }
export const loinArc = (): LoinArc => ({ vue: creerVueArc(), pas: 0, depuis: 0 });
let autres = 0;
/** Un autre joueur à pied : l'étape reçue (`r.cp`) devient sa pose ; sans étape, un marcheur. */
export function poserLoin(l: LoinArc, p: Pose, pas: number, haut: number, s: number): void {
  if (pas !== l.pas) { l.pas = pas; l.depuis = s; }
  if (pas === LOIN_MUR) pierreDeLoin(l.vue, p, haut);
  if (pas > 0 && vueDeLoin(l.vue, pas, s - l.depuis, p.x, p.y, haut, p.h, s)) { p.arc = l.vue; p.speed = 0; }
}
/** Son sac et sa voile, corps posé : les trois premiers seulement. */
export function equiperLoin(l: LoinArc, slot: number, s: number): void {
  if (l.pas < 3 || autres >= PLACES - 1) return;
  autres++; objets.equiper(autres, slot, l.vue, true, 0, s);
}

// ------------------------------------------------------------------ caméra
const corps = new THREE.Vector3(), oeil = new THREE.Vector3(), vise = new THREE.Vector3(), dOeil = new THREE.Vector3(), dVise = new THREE.Vector3(), suivi = new THREE.Vector3(), av = new THREE.Vector3(), co = new THREE.Vector3(), quitteP = new THREE.Vector3(), quitteQ = new THREE.Quaternion();
let camPrete = false, orbite = 0, tangage = 0, capVu = 0, contour = 0, sortie = 0, champ = 0;
/** Ouverture de champ ajoutée en chute (jeu/rendu.ts l'adoucit). */
export const champArc = (): number => champ;
/** L'œil resterait-il dans l'Arc, corniche comprise ? */
const dansArc = (x: number, y: number, z: number, m: number): boolean => z < ARC.haut + 0.8 && Math.abs(x - ARC.x) < ARC.demiX + ARC.saillie + m && Math.abs(y - ARC.y) < ARC.demiY + ARC.saillie + m;
const CONTOURS = [0, 0.5, -0.5, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8];
/** Derrière le sauteur à `r` mètres, tourné juste assez pour ne pas entrer dans l'Arc ; l'angle en cours est gardé tant qu'il convient. */
function derriere(cap: number, r: number): number {
  const ok = (a: number, m: number): boolean => !dansArc(M.x - Math.cos(cap + a) * r, M.y - Math.sin(cap + a) * r, 1, m);
  if (!ok(contour, 0.2)) for (let i = 0; i < CONTOURS.length; i++) if (ok(CONTOURS[i], 1)) { contour = CONTOURS[i]; break; }
  return cap + contour;
}
/** T1384, T1385 : hauteur sous laquelle l'œil entrerait, plan proche compris, dans le massif, le pavillon de l'escalier ou le présentoir. Elle
 *  ne dépend que de la place de l'œil, ni du tangage ni du cap : continue. Massif et sac, en pentes de 1,3 m par mètre : la vue abaissée ne
 *  descend pas sous celle du repos (2,3 m) jusqu'à 0,9 m, la portée du plan proche ; au ras et au-dessus, elle passe à 0,35 m par-dessus. Toit du
 *  pavillon (dessiné, etoile_sommet.py : il dépasse de 0,18 m la cote de la règle et n'a pas son emprise) et fanion du présentoir : le repos
 *  (2,3 m) est plus bas qu'eux, l'œil passe à 0,57 m au-dessus de leur point le plus haut dès que le plan proche les atteindrait, en pentes douces
 *  (`PENTE_TOIT`, T1386 : à 1,3, la vue au repos montait plus vite qu'avant T1385). Loin de tout : aucun plancher. Ces planchers n'existent qu'en
 *  haut (`partPlancher`, T1387). */
const TOIT = { x: ESCALIER.x, y: ESCALIER.y - 0.24, hw: 1.18, hh: 1.74, z: ESCALIER.z + 0.18 + 0.57 };
/** Le fanion et son mât : de 2,2 à 2,7 m, à l'est du sac. */
const FANION = { x: SAC.x + 0.94, y: SAC.y, hw: 0.38, hh: 0, z: 2.7 + 0.57 };
/** Jusqu'où le coin du plan proche atteint, à plat, jusqu'à un écran de rapport 2,5. */
const PORTEE = 0.95;
const PENTE_TOIT = 0.7;
const ecart = (x: number, y: number, b: { x: number; y: number; hw: number; hh: number }): number => hypot(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(y - b.y) - b.hh));
const parDessus = (x: number, y: number, b: typeof TOIT): number => b.z - PENTE_TOIT * Math.max(0, ecart(x, y, b) - PORTEE);
function plancherToit(x: number, y: number): number {
  let haut = Math.max(parDessus(x, y, TOIT), parDessus(x, y, FANION));
  for (let i = 0; i < OBSTACLES.length; i++) {
    const b = OBSTACLES[i]; if (b === ESCALIER) continue;
    const dessus = b.z + 0.35 - 1.3 * ecart(x, y, b);
    haut = Math.max(haut, dessus, Math.min(2.3, dessus + 1.3 * 0.9));
  }
  return haut > 0 ? ARC.haut + haut : -Infinity;
}
/** T1387 : part des planchers appliquée, d'après la hauteur du corps : entière sur la terrasse et à l'élan, nulle sous l'attique, fondue entre les
 *  deux (chute, dernier rétablissement). Sans elle, au pied de la grande arche, la pente du toit (à plat, 5,45 m) envoyait à 49,66 m l'œil resté
 *  sous la voûte. */
export const partPlancher = (z: number): number => Math.max(0, Math.min(1, (z - (ARC.haut - 3)) / 2.5));
/** T1385 : vitesse à laquelle l'œil redescend après la pierre, en m/s. */
const DESCEND = 2.5;
/** L'œil était tenu par la pierre à l'image d'avant. */
let tenu = false;
/** Hors de la pierre, vers le haut seulement : à plat, l'œil reste où la caméra le mène (T1386 : retenu au pied de la pente, il la passait d'un
 *  bond de plusieurs mètres). Le plancher étant continu, il monte au rythme de sa marche. `neuf` : pas d'image d'avant (`quitteP`). */
function horsPierre(dt: number, neuf: boolean): void {
  const p = camera.position;
  const part = partPlancher(M.z), sol = part > 0 ? plancherToit(p.x, -p.z) : -Infinity;
  let y = sol > p.y ? p.y + part * (sol - p.y) : p.y;
  if (tenu && !neuf) y = Math.max(y, quitteP.y - DESCEND * dt);
  tenu = y > p.y; p.y = y;
}
/** T1388 : la prise en main de l'escalade contourne le joueur. En ligne droite d'une vue à l'autre, l'œil parti de devant lui (côté mur) passait à
 *  0,31 m de son corps et la vue se renversait (68° en une image à 30 images/s). Ici l'œil tourne autour de lui (`a` : angle depuis la sortie du
 *  mur, sans jamais repasser par le côté du mur ; `glisser` : ni dans la pierre) et le regard est compté depuis la direction du joueur, qui reste donc dans l'image. Vitesses bornées :
 *  2,7 rad/s autour de lui, 7 m/s vers lui ou au loin, 1,5 rad/s pour le regard : au plus 5,7 rad/s de vue, et à plat 15 m/s à 5 m. */
const TOUR = 2.7, ELOIGNE = 7, REGARD = 1.5;
/** Temps qui reste à la prise en main (s) ; 0 : finie. Borné : contre la pierre, l'œil pourrait ne jamais atteindre son but. */
let depart = 0;
const borne = (v: number, m: number): number => Math.max(-m, Math.min(m, v));
const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Dans une pile (les passages font 4,22 et 7,31 m de demi-largeur) ou dans le piédestal d'un groupe ; (`x`, `y`, `z`) : repère du rendu. */
function dansPierre(x: number, y: number, z: number): boolean {
  const dx = Math.abs(x - ARC.x), dy = Math.abs(-z - ARC.y);
  if (dx < ARC.demiX) return y < ARC.haut && dx > 4.22 && dy > 7.31 && dy < ARC.demiY;
  return dx < ARC.demiX + ARC.socleP && Math.abs(dy - ARC.pile) < ARC.socleL && y < ARC.socleH;
}
/** L'œil, sorti de la pierre à l'image d'avant (`q`), n'y entre pas : il glisse le long de la face. Parti dedans, il en sort de lui-même. */
function glisser(q: THREE.Vector3): void {
  const x = suivi.x + dOeil.x, y = suivi.y + dOeil.y, z = suivi.z + dOeil.z;
  if (!dansPierre(x, y, z) || dansPierre(q.x, q.y, q.z)) return;
  if (!dansPierre(x, y, q.z)) dOeil.z = q.z - suivi.z; else { dOeil.x = q.x - suivi.x; if (dansPierre(q.x, y, z)) dOeil.z = q.z - suivi.z; }
}
function contourner(f: (typeof FACES)[number], avant: THREE.Vector3, k: number, dt: number): void {
  const nz = -f.ny, tz = -f.ty, depuis = (v: THREE.Vector3): number => Math.atan2(v.x * f.tx + v.z * tz, v.x * f.nx + v.z * nz);
  av.copy(dVise).sub(dOeil); co.copy(vise).sub(oeil);
  let lacet = angle(Math.atan2(av.z, av.x) - Math.atan2(-dOeil.z, -dOeil.x)), site = Math.atan2(av.y, hypot(av.x, av.z)), loin = av.length();
  const lacetBut = angle(Math.atan2(co.z, co.x) - Math.atan2(-oeil.z, -oeil.x)), siteBut = Math.atan2(co.y, hypot(co.x, co.z));
  // pas d'enroulement : l'angle de départ va à celui du jeu par l'avant du mur, jamais à travers lui
  let a = depuis(dOeil), r = hypot(dOeil.x, dOeil.z); const ea = depuis(oeil) - a, er = hypot(oeil.x, oeil.z) - r, el = angle(lacetBut - lacet), es = siteBut - site;
  a += borne(ea * k, TOUR * dt); r += borne(er * k, ELOIGNE * dt); lacet += borne(el * k, REGARD * dt); site += borne(es * k, REGARD * dt); loin += (co.length() - loin) * k;
  const c = Math.cos(a), i = Math.sin(a);
  dOeil.set((f.nx * c + f.tx * i) * r, dOeil.y + borne((oeil.y - dOeil.y) * k, ELOIGNE * dt), (nz * c + tz * i) * r); glisser(avant);
  const cap = Math.atan2(-dOeil.z, -dOeil.x) + lacet, h = Math.cos(site) * loin;
  dVise.set(dOeil.x + Math.cos(cap) * h, dOeil.y + Math.sin(site) * loin, dOeil.z + Math.sin(cap) * h);
  depart = Math.abs(ea) > 0.02 || Math.abs(er) > 0.05 || Math.abs(el) > 0.02 || Math.abs(es) > 0.02 ? Math.max(0, depart - dt) : 0;
}
function filmer(dt: number): void {
  if (!arcTient() || !pose) {
    champ = 0; camPrete = false;
    if (sortie > 0) { sortie = Math.max(0, sortie - dt); const k = sortie / 0.45, d = k * k * (3 - 2 * k); camera.position.lerp(quitteP, d); camera.quaternion.slerp(quitteQ, d); }
    return;
  }
  // T1285 : le glissement vertical ne sert que sur la terrasse, mais se consomme partout : gardé, il renversait la caméra d'un coup en arrivant là-haut ou au sol
  const dy = look.dy; look.dy = 0;
  const e = arc.etape, s = arc.s, g = arc.g, portrait = camera.aspect < 0.8;
  corps.set(M.x, M.z, -M.y); let vite = 6, tient = 0.6, aSol = false, cote = 0; champ = 0;
  // le pouce droit a tourné `footYaw` : au mur, c'est un pas de côté qui se défait tout seul
  const tourne = Math.atan2(Math.sin(footYaw - capVu), Math.cos(footYaw - capVu)); capVu = footYaw;
  if (g) {
    const f = FACES[VOIES[g.voie].face], sous = M.z > 33 && M.z < 40.6, rebord = g.geste === 'repos';
    orbite = Math.max(-0.9, Math.min(0.9, orbite + tourne)); if (!look.active) orbite -= orbite * Math.min(1, dt * 1.5);
    const r = sous ? 7.6 : rebord ? 6.4 : portrait ? 5.8 : 5, c = Math.cos(orbite + 0.22), i = Math.sin(orbite + 0.22);
    // un peu de côté : le relief des prises et l'avancée de la corniche se lisent mieux que de face
    av.set(f.nx * c + f.tx * i, 0, -(f.ny * c + f.ty * i));
    oeil.copy(av).multiplyScalar(r); oeil.y = sous ? -0.4 : 0.9; vise.set(0, sous ? 3 : rebord ? 2.9 : 2.5, 0);
    // la caméra regarde un point du mur, pas le dos : le corps passe sous le milieu de l'image
    vise.x -= f.nx * 0.4; vise.z += f.ny * 0.4; vite = 3.5;
  } else if (e === 'terrasse' || e === 'equipe' || e === 'fondu') {
    const c = Math.cos(footYaw), i = Math.sin(footYaw); tangage = Math.max(-0.35, Math.min(0.7, tangage + dy * 0.004));
    oeil.set(-c * 4.2 * Math.cos(tangage), 2.3 + 4.2 * Math.sin(tangage), i * 4.2 * Math.cos(tangage));
    vise.set(c * 2, 1.25, -i * 2); vite = Math.min(9, 2 + arc.t * 9);
  } else if (s && (s.etape === 'elan' || s.etape === 'chute')) {
    const c = Math.cos(s.cap), i = Math.sin(s.cap), elan = s.etape === 'elan';
    if (elan) { oeil.set(-c * 3.6, 2.4, i * 3.6); vise.set(c * 3, -0.2, -i * 3); vite = 5; } else { oeil.set(-c * 2.6, 4.6, i * 2.6); vise.set(c * 1.7, -3.2, -i * 1.7); vite = 3.2; champ = 12; tient = 1.6; }
    contour = 0;
  } else if (s && (s.etape === 'ouvre' || s.etape === 'voile')) {
    const bas = Math.min(1, M.z / 6), r = (portrait ? 11.5 : 9) * (0.72 + 0.28 * bas), a = derriere(s.cap, r);
    oeil.set(-Math.cos(a) * r, 2 + 1.6 * bas, Math.sin(a) * r); vise.set(0, 2 + 1.4 * bas, 0); vite = 4; tient = 1.4;
  } else {
    // posé : en paysage, la fiche vient en haut à droite ; le personnage passe de l'autre côté, la vue glissée en parallèle
    // au sol, il reprend le dos dès qu'il y a la place : le contournement gardé de la voile le montrait de côté
    const r = portrait ? 5.6 : 5; if (contour && !dansArc(M.x - Math.cos(M.h) * r, M.y - Math.sin(M.h) * r, 1, 1)) contour = 0;
    const a = derriere(M.h, r); av.set(Math.cos(a), 0, -Math.sin(a)); co.set(-av.z, 0, av.x);
    aSol = true; cote = portrait ? 0 : 1.2; oeil.copy(av).multiplyScalar(-r).addScaledVector(co, cote); oeil.y = 2.1; vise.copy(co).multiplyScalar(cote); vise.y = portrait ? -0.1 : 0.9; vite = 3;
  }
  const neuf = !camPrete;
  if (neuf) {
    // la prise en main part de la dernière image du jeu : la caméra ordinaire, évitée par le mur, vient de reculer de 2 m d'un coup
    camPrete = true; if (auPied) { auPied = false; camera.position.copy(quitteP); camera.quaternion.copy(quitteQ); } suivi.copy(corps); dOeil.copy(camera.position).sub(corps); camera.getWorldDirection(dVise).multiplyScalar(5).add(dOeil); orbite = tangage = 0; sortie = 0;
    depart = g && !suite ? 3 : 0;
    if (suite) { suite = false; dOeil.copy(oeil); dVise.copy(vise); }
  }
  suivi.lerp(corps, 1 - Math.exp(-9 * dt)); av.copy(suivi).sub(corps); const l = av.length(); if (l > tient) suivi.copy(corps).addScaledVector(av, tient / l);
  const k = 1 - Math.exp(-vite * dt);
  if (aSol) {
    // le regard tourne d'un seul côté jusqu'à son dos, par le plus court, et le reste suit cet angle : en ligne droite d'une vue à l'autre,
    // l'œil passait par lui et la direction allait et venait
    av.copy(dVise).sub(dOeil); let a = Math.atan2(-av.z, av.x), r = hypot(av.x, av.z);
    const bx = vise.x - oeil.x, bz = vise.z - oeil.z, but = Math.atan2(-bz, bx); a += Math.atan2(Math.sin(but - a), Math.cos(but - a)) * k; r += (hypot(bx, bz) - r) * k;
    co.set(Math.sin(a) * cote, vise.y, Math.cos(a) * cote); dVise.lerp(co, k); dOeil.set(dVise.x - Math.cos(a) * r, dOeil.y + (oeil.y - dOeil.y) * k, dVise.z + Math.sin(a) * r);
  } else if (depart && g) contourner(FACES[VOIES[g.voie].face], neuf ? camera.position : quitteP, k, dt);
  else { dOeil.lerp(oeil, k); dVise.lerp(vise, k); }
  camera.position.copy(suivi).add(dOeil);
  // jamais dans la pierre : l'œil est poussé dehors, du côté où est le corps
  if (s && s.etape !== 'elan') {
    const p = camera.position, mx = ARC.demiX + ARC.saillie + 0.5, my = ARC.demiY + ARC.saillie + 0.5, dx = M.x - ARC.x, dy = M.y - ARC.y;
    if (dansArc(p.x, -p.z, p.y, 0.5)) { if (Math.abs(dx) - ARC.demiX > Math.abs(dy) - ARC.demiY) p.x = ARC.x + Math.sign(dx) * mx; else p.z = -(ARC.y + Math.sign(dy) * my); }
  }
  // le bord de la terrasse ne passe jamais devant l'œil : le plancher monte avec le corps au rétablissement, sans saut d'image
  camera.position.y = Math.max(camera.position.y, M.z > 46 ? Math.min(50.2, M.z - 0.5 + 1.16 * Math.min(1, (M.z - 46) / 3)) : 0.7);
  // sur l'œil tel qu'il est dessiné, pas sur son but : en retard sur le joueur qui tourne, il couperait par la pierre
  horsPierre(dt, neuf);
  camera.lookAt(av.copy(suivi).add(dVise)); quitteP.copy(camera.position); quitteQ.copy(camera.quaternion);
}
/** Au retour d'une page cachée, la caméra est prise d'emblée. */
let suite = false, auPied = false;

// ------------------------------------------------------------------ record et note
const garde = () => { try { return lireRecordArc(localStorage.getItem(CLE_RECORD_ARC)); } catch { return lireRecordArc(null); } };
function garder(hauteur: number, montee: number): void {
  const r = garde(), n = mieuxArc(r, hauteur, montee); if (n !== r) try { localStorage.setItem(CLE_RECORD_ARC, JSON.stringify(n)); } catch { /* ignoré */ }
}
/** Ce que la fiche montrera, lu à l'atterrissage : le record est celui d'avant ce saut. */
let fait: Resultat | null = null;
function ecrireNote(n: NoteSaut): void {
  const perso = garde().hauteur || null; if (n.valide) garder(n.hauteur, 0);
  const rate = t('arcIlFallait', { m: H_MIN });
  fait = {
    jeu: 'Arc de Triomphe', mesure: 'hauteur', sens: 'bas', legende: t('arcOuvert'),
    // sous la limite, l'arrondi ne doit pas afficher « 4,0 m : trop tard »
    score: n.raison === 'jamais' ? null : n.valide ? Math.max(H_MIN, n.hauteur) : Math.floor(n.hauteur * 10) / 10,
    // l'ouverture la plus basse gagne ; un saut manqué n'envoie rien
    absolu: noterJeu(EPREUVE_SAUT, n.valide ? n.hauteur : null, arc.preuve), perso,
    ...(n.valide ? {} : { echec: { titre: t('arcTropTard'), raison: n.raison === 'jamais' ? `${t('arcJamais')} ${rate}` : rate } }),
    ...(n.medaille ? { sceau: { texte: t(`arcMedaille${n.medaille}` as 'arcMedaille1'), ton: TONS[n.medaille - 1] } } : {}),
    details: [{ nom: t('arcMontee'), valeur: bloc(`${arc.montee.toFixed(1)} s`) }, { nom: t('record'), valeur: bloc(`${garde().montee.toFixed(1)} s`) }],
  };
}
// ------------------------------------------------------------------ la fiche
/** Temps qui reste à la fiche (s) ; 0 : cachée. Elle ne retient rien : un toucher la ferme, et elle s'en va seule. */
// `ficheAttend` : la carte était ouverte quand elle devait venir ; ses secondes ne courent qu'une fois montrée
let ficheReste = 0, ficheX = 0, ficheY = 0, ficheAttend = false;
const carteOuverte = (): boolean => !!document.getElementById('carte')?.classList.contains('on');
const FICHE_S = 6;
let fiche: Carte | null = null;
occupeTant(() => enPigeon() || arcTient() || ficheReste > 0);
function montrerFiche(): void { ficheAttend = false; if (fait) fiche = montrerCarte(fait, { compacte: true, toucher: () => cacherFiche() }); }
function cacherFiche(relance = true): void {
  if (!fiche && ficheReste <= 0) return;
  ficheReste = 0; ficheAttend = false; fiche?.fermer(); fiche = null;
  // la carte du pseudo attendait que celle-ci soit partie ; pas quand je repars escalader
  if (relance) envois.relancer();
}
/** Chaque pas, une fois libre : partie après son temps, en voiture, carte ouverte, ou déplacé d'un coup (téléportation, manège). */
function suivreFiche(): void {
  if (ficheReste <= 0) return;
  // T1384 : la téléportation ferme la carte avant de déplacer : la fiche en attente ne doit pas paraître dans l'intervalle, ni après (même
  // saut court ou raté) ; la carte du pseudo, elle, attend la fin du saut
  if (enSaut) { fiche?.fermer(); fiche = null; ficheX = Infinity; return; }
  const loin = Math.abs(walker.x - ficheX) > 3 || Math.abs(walker.y - ficheY) > 3; ficheX = walker.x; ficheY = walker.y;
  if (loin || mode !== 'foot') cacherFiche();
  // ouverte après la fiche, la carte la ferme ; ouverte avant, la fiche l'attend
  else if (carteOuverte()) { if (!ficheAttend) cacherFiche(); }
  else if (ficheAttend) montrerFiche();
  else if ((ficheReste -= DT) <= 0) cacherFiche();
}

/** La place d'avant suit un corps déplacé d'un coup. */
const poserAvant = (p: { x: number; y: number; h: number }): void => { wPrev.x = p.x; wPrev.y = p.y; wPrev.h = p.h; };
/** Temps qui reste au mot d'un saut interrompu (s), dit dans la bulle d'aide ; elle s'en va comme la fiche. */
let avisReste = 0;
function suivreAvis(): void {
  if (avisReste <= 0) return;
  avisReste -= DT;
  if (avisReste <= 0 || mode !== 'foot' || carteOuverte()) { avisReste = 0; dire(''); }
}

/** Je reste où un autre m'a mis (carte, serveur) : la sortie ne me déplace pas. */
let surPlace = false;
brancherArc({
  haut(montee) { garder(0, montee); lue(3); touchArc(0.4); setFootYaw(C.h); },
  note: ecrireNote,
  fiche() { cacherFiche(); ficheReste = FICHE_S; ficheX = walker.x; ficheY = walker.y; if (carteOuverte()) ficheAttend = true; else montrerFiche(); },
  sortie(tombe, auSol) {
    // une téléportation ou un policier gardent leur verrou
    setAbri(enSaut); setVerrou(enSaut || figePolice()); marquer(-1); objets.viser(-1, 0); objets.ranger(0); finSonArc(); appuiSaut = appuiOuvrir = appuiLacher = false;
    meBody.fly.alt = 0; pose = false; sortie = !surPlace && montre !== 'fondu' ? 0.45 : 0;
    // tout arrêt passe ici, avec ou sans fondu : le champ de la chute, la vue de l'Arc et l'ESCALADER d'avant la montée ne restent pas (T1292)
    champ = 0; camPrete = false; suite = false; offerte = -1;
    // `wPrev` aussi quand la place change vraiment, sinon une image se dessine entre les deux
    if (!surPlace) { if (Math.abs(walker.x - lieu.x) + Math.abs(walker.y - lieu.y) > 0.01) poserAvant(lieu); walker.x = lieu.x; walker.y = lieu.y; walker.h = lieu.h; walker.vx = walker.vy = 0; if (montre === 'fondu') setFootYaw(lieu.h);
      // posé d'un saut : la vue reste celle de l'atterrissage, derrière lui (`contour` : tournée si derrière était dans la pierre)
      else if (auSol) setFootYaw(lieu.h + contour); }
    // tombé du mur : la chute ordinaire du jeu, vers le large ; il se relève seul
    if (tombe) { const n = lieu.h + Math.PI; meBody.safe = 0; knockPed(meBody, Math.cos(n) * 1.6, Math.sin(n) * 1.6); touchArc(0.8); }
    ecran();
  },
});
/** Tout s'arrête, au sol et libre de ses mouvements (téléportation : jeu/teleport.ts). */
export function quitterArc(place = false): void { surPlace = place; sortir(); surPlace = false; }
// écran éteint ou page quittée : la chute n'a pas lieu sans lui (`reprendreSaut`) ; le mur et la terrasse l'attendent
document.addEventListener('visibilitychange', () => {
  appuiSaut = appuiOuvrir = appuiLacher = false; if (!document.hidden || !arcTient()) return;
  const avant = arc.etape; reprendreSaut(); camPrete = false; finSonArc();
  // reprise au bord : corps et boutons posés tout de suite, la première image au retour peut précéder le premier pas
  if (avant === 'saut' && arc.etape === 'terrasse') { pose = false; placer(); poserAvant(walker); ecran(); }
  // au retour : la vue du jeu de l'Arc prise d'emblée ; s'il s'est arrêté (T1292), celle du sol, derrière lui, sans vol depuis le haut
  suite = arcTient(); if (!suite) { sortie = 0; setFootYaw(lieu.h); avisReste = FICHE_S; dire('arcInterrompu'); }
});

// ------------------------------------------------------------------ le pas et l'image
const voieOfferte = (): number => (!arcTient() && Math.abs(walker.x - ARC.x) < 20 && Math.abs(walker.y - ARC.y) < 32 && mode === 'foot' && libre() && !policeTient() ? voieSous(walker.x, walker.y, walker.h) : -1);
let offerte = -1;
function prendre(): boolean {
  // le bouton commun ne prend ni voiture ni engin tant que je tiens le mur
  if (arcTient()) return true;
  const v = voieOfferte(); if (v < 0 || !escaladerArc(v, walker.x, walker.y)) return false;
  if (batteEnMain()) lacheBatte(); cacherFiche(false); avisReste = 0; pose = false; horloge = 0; gesteA = ''; trouver('parachute'); setAbri(true); setVerrou(true); capVu = footYaw; marquer(v); ecran(); return true;
}
/** Le bouton du contexte, au pied d'une face (actions/arc.ts). */
export const usageEscalader: UsageMonter = { pret: () => offerte >= 0 && !arcTient(), prend: prendre, libelle: () => t('escalader'), aria: () => t('escaladerAria'), icone: 'grimpe' };

const entree: EntreeArc = { x: 0, y: 0, mx: 0, my: 0, saut: false, lacher: false, ouvrir: false }, TOUCHE = ['Space'];
export function pasVueArc(): void {
  if (!arcTient()) {
    liberer(); suivreFiche(); suivreAvis(); offerte = voieOfferte(); if (offerte >= 0) marquer(offerte); else if (voieVue >= 0) marquer(-1);
    return;
  }
  // déplacé par un autre (carte, serveur), ou plus à pied : tout s'arrête là où je suis
  if (mode !== 'foot' || (pose && (Math.abs(walker.x - C.x) > 3 || Math.abs(walker.y - C.y) > 3))) { quitterArc(true); return; }
  // pris malgré l'abri (règle d'un autre téléphone) : en bas, sans attendre
  if (meBody.duo !== 0 || meBody.down > 0) { quitterArc(); return; }
  setAbri(true); setVerrou(true); meBody.safe = Math.max(meBody.safe, 0.2);
  const st = readStick(), c = Math.cos(footYaw), i = Math.sin(footYaw), barre = touchesTenues(TOUCHE), av = arc.etape;
  entree.x = st.x; entree.y = st.y; entree.mx = c * st.y + i * st.x; entree.my = i * st.y - c * st.x;
  entree.saut = appuiSaut || barre; entree.ouvrir = appuiOuvrir || barre; entree.lacher = appuiLacher; appuiSaut = appuiOuvrir = appuiLacher = false;
  virage += (st.x - virage) * 0.12; horloge += DT;
  const g0 = arc.g; kA = g0 ? g0.k : 0; gesteA = g0 ? g0.geste : '';
  const s0 = arc.s?.etape; pasArc(entree, DT); if (!arcTient()) return;
  if (av === 'grimpe' && arc.etape === 'terrasse') marquer(-1);
  const s = arc.s; if (s) { tOuvre = s.etape === 'ouvre' || s.etape === 'voile' ? (s0 === 'chute' ? 0 : tOuvre + DT) : 0; tSol = s.z > 0 ? 0 : tSol + DT; }
  placer(); bruits(); ecran();
}
function bruits(): void {
  const e = arc.evtsG, g = arc.g, s = arc.s, f = arc.evtsS;
  if (e) {
    if (e & EVT_GRIMPE.prise) { mainPierre(gesteA === 'saut' ? 1.6 : 1); if (gesteA === 'saut') poussiereArc(fx, C.md[0], C.md[1], C.md[2], 0.5, nowMs); }
    if (e & (EVT_GRIMPE.saut | EVT_GRIMPE.rate | EVT_GRIMPE.force)) elanArc();
    if (e & EVT_GRIMPE.craque) { pierreFriable(true); poussiereArc(fx, C.md[0], C.md[1], C.md[2], 0.3, nowMs); }
    if (e & EVT_GRIMPE.casse && g) { const i = debuts[g.voie] + g.de; cedees.push(i); objets.eclater(i, nowMs / 1000); objets.cedee(i, true); pierreFriable(false); }
    if (e & EVT_GRIMPE.glisse) glisseArc();
    if (e & EVT_GRIMPE.replat || (g && gesteA === 'tombe' && g.geste === 'repos')) { touchArc(gesteA === 'tombe' ? 0.8 : 0.3); poussiereArc(fx, C.x, C.y, C.z, gesteA === 'tombe' ? 1 : 0.4, nowMs); }
  }
  // les prises cédées tiennent jusqu'au replat suivant (règle)
  if (cedees.length && (!g || g.casse === 0)) reparer();
  if (!f || !s) return;
  if (f & EVT_SAUT.pas) touchArc(0.2);
  if (f & EVT_SAUT.bond) elanArc();
  if (f & EVT_SAUT.ouvre) claqueVoile();
  if (f & EVT_SAUT.pose) { touchArc(f & EVT_SAUT.roule ? 0.8 : 0.4); poussiereArc(fx, s.x, s.y, 0, f & EVT_SAUT.roule ? 0.9 : 0.5, nowMs); }
  if (f & EVT_SAUT.boule) { tasDeToile(); poussiereArc(fx, s.x, s.y, 0, 1, nowMs); }
}
let affiche = -1, jauge = -1, hAlti = 0;
/** Les chiffres : la page n'est touchée que s'ils changent. */
function chiffres(): void {
  const s = arc.s, g = arc.g;
  if (g) {
    const m = Math.max(0, Math.min(59, Math.round(M.z))); if (m !== affiche) { affiche = m; haut.textContent = METRES[m]; }
    const q = Math.round(g.souffle * 100); if (q !== jauge) { jauge = q; souffle.style.transform = TRANCHES[q]; barre.classList.toggle('rouge', q < 35); }
  } else if (s && arc.etape === 'saut') {
    // une fois ouvert, l'altimètre garde la hauteur jouée, arrondie comme sur la carte
    const h = Math.max(0, s.ouvert >= 0 ? s.ouvert : M.z), i = h < 14 ? Math.min(139, s.ouvert >= H_MIN ? Math.round(h * 10) : Math.floor(h * 10)) : 1000 + Math.min(59, Math.floor(h));
    if (i !== affiche) { affiche = i; chiffre.textContent = i < 1000 ? DIXIEMES[i] : METRES[i - 1000]; alti.classList.toggle('rouge', h < H_MIN); }
    const e = Math.round(surEchelle(h) * 400); if (e !== hAlti) { hAlti = e; curseur.style.transform = `translateY(${(1 - e / 400) * hautAlti}px)`; }
  }
}
const TRANCHES = Array.from({ length: 101 }, (_, i) => `scaleX(${i / 100})`);
let hautAlti = innerHeight * 0.46;
const mesurer = (): void => { hautAlti = innerHeight * (innerWidth > innerHeight ? 0.62 : 0.46); hAlti = -1; };
addEventListener('resize', mesurer); mesurer();


/** À chaque image, corps posés : caméra, halo, sac et voile, sons, chiffres. `s` : l'heure de l'image. */
export function imageArc(s: number, dt: number): void {
  if (arcTient() && pose) {
    const e = arc.etape, a = moi, j = arc.s, g = arc.g, vol = e === 'saut' && (j!.etape === 'chute' || j!.etape === 'ouvre' || j!.etape === 'voile');
    filmer(dt);
    objets.equiper(0, SLOT_ME, (arc.g || j || e === 'equipe') ? a : null, arc.sac || e === 'equipe' || !!j, 0, s);
    const st = g ? readStick() : null, cible = g && e === 'grimpe' ? cibleSaut(g, st!.x, st!.y) : -1; objets.viser(cible < 0 ? -1 : debuts[g!.voie] + cible, s);
    if ((cible >= 0) !== atout) { atout = cible >= 0; bPrise.classList.toggle('cd', !atout); }
    sonArc(vol ? hypot(hypot(j!.vx, j!.vy), j!.vz) * (j!.etape === 'voile' ? 0.6 : 1) : 0, M.z, vol && j!.etape !== 'chute' ? Math.min(1, tOuvre * 2) : 0); if (j && j.etape === 'chute') coeurArc(M.z, s);
    chiffres();
  } else {
    if (sortie > 0) filmer(dt);
    auPied = offerte >= 0; if (auPied) { quitteP.copy(camera.position); quitteQ.copy(camera.quaternion); }
  }
  for (let p = autres + 1; p < PLACES; p++) objets.ranger(p); autres = 0;
  objets.maj(s);
}
export const etatArc = () => ({ arc, lieu, marcheur, vue: moi, offerte, etape: etapeReseau(), prendre, agir, redescendre, sauter: () => { appuiSaut = true; }, ouvrir: () => { appuiOuvrir = true; }, cible: () => (arc.g ? cibleSaut(arc.g, 0, 0) : -1), objets: objets.mesures() });
