// Carte de résultat des mini-jeux (T1360) : un jeu donne des données, jamais de mise en page. Le cœur est mon score face au record
// absolu : l'obélisque sert de jauge, sa pointe dorée est le record et mon repère monte le long du fût. Règles, états et interdits :
// docs/domaines/jeu/cartes-resultat.md. Tout texte venu d'ailleurs (pseudos) passe par textContent, jamais par innerHTML.
import { fmtTime } from '@shared/lap';
import { bloc, LANGUE, t, type Cle } from './langue';
import { JEU, type Langue } from './textes';

export interface Resultat {
  /** Nom du jeu, et où il se joue : la plaque de rue. */
  jeu: string; lieu?: string;
  mesure: 'points' | 'temps' | 'hauteur';
  /** Pour `points` : le mot de l'unité, déjà traduit, quand ce n'est pas « pts ». */
  unite?: string;
  /** La même au singulier, quand l'écart vaut 1. */
  unite1?: string;
  /** `absolu: 'perso'` sans record à montrer : ce que dit le cartouche vide, quand ce n'est pas une première partie. */
  sansRecord?: string;
  /** Le meilleur est le plus haut (points) ou le plus bas (temps, hauteur d'ouverture). */
  sens: 'haut' | 'bas';
  /** Ce qui se compare au record absolu ; null : rien à montrer (jamais ouvert, pas arrivé). */
  score: number | null;
  /** Ce que le score mesure : « Meilleur tour », « Parachute ouvert à ». */
  legende?: string;
  /** Le record absolu AVANT cette partie ; « aucun » : le tableau est vide ; « inconnu » : hors ligne, ou serveur sans réponse ;
   *  « perso » : ce jeu n'a pas de tableau commun, la pointe dorée est mon record et la carte le dit. */
  absolu: { v: number; nom: string } | 'aucun' | 'inconnu' | 'perso';
  /** Mon record AVANT cette partie. */
  perso: number | null;
  /** Partie ratée : ne compte jamais comme record, quel que soit le score. */
  echec?: { titre: string; raison: string };
  /** Cachet rond : médaille, note sur 100, place à l'arrivée. */
  sceau?: { texte: string; sous?: string; ton?: 'bronze' | 'argent' | 'or' | 'diamant' };
  /** Trois ou quatre chiffres de la partie, déjà écrits ; `nom` vide quand la valeur se lit seule (« sans faute »). */
  details?: { nom: string; valeur: string }[];
  classement?: Ligne[];
}
export interface Ligne { rang: number | null; nom: string; valeur: string; moi?: boolean; enCours?: boolean }
export interface Bouton { texte: string; fait: () => void; principal?: boolean }
export interface Options {
  boutons?: Bouton[];
  /** Forme courte, en haut de l'écran : ne retient aucun toucher, n'a aucun bouton. */
  compacte?: boolean;
  /** Forme courte seulement : son rectangle, et lui seul, se touche, et appelle ceci. */
  toucher?: () => void;
}
export interface Carte { el: HTMLElement; maj(r: Resultat): void; /** Récrit le `i`-ième des `details`, et lui seul (un délai qui court). */ detail(i: number, valeur: string): void; fermer(): void }

/** Les boutons dorment ce temps (ms) : le doigt qui jouait encore ne quitte pas la partie. */
export const ATTENTE_MS = 600;
/** À partir de cette hauteur sur l'obélisque, on est « tout près ». */
export const PRES = 0.95;

// ------------------------------------------------------------------ lecture des données (sans page)
export type Etat = 'rate' | 'inconnu' | 'premier' | 'absolu' | 'perso' | 'egal' | 'pres' | 'loin';
export interface Vue {
  etat: Etat; persoBattu: boolean;
  /** Ma hauteur sur l'obélisque, 0 à 1 (la pointe) ; `ancien` : celle du record que je viens de battre. */
  niveau: number; ancien: number | null;
  /** Écart au record absolu (ou au mien, sans tableau commun), toujours positif ; null s'il n'y a rien à comparer. */
  ecart: number | null;
  score: string; record: string; perso: string;
  titre: string; phrase: string;
}
const PAS = { points: 1, temps: 100, hauteur: 10 } as const;
/** Hauteur de `v` quand `ref` est à la pointe. Pour un temps, 3 % de retard se voient déjà : la pente est quatre fois plus raide. */
function hauteur(v: number, ref: number, sens: Resultat['sens']): number {
  const h = sens === 'haut' ? (ref > 0 ? v / ref : 1) : ref / (ref + 4 * (v - ref) || 1);
  return Math.max(0.05, Math.min(1, h));
}
/** Un texte du jeu dans la langue `l` (les essais les lisent toutes). */
const mot = (cle: Cle, l: Langue): string => JEU[cle][l];
const espacer = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202F');

export function lire(r: Resultat, l: Langue = LANGUE): Vue {
  // on compare ce qui est affiché : un écart caché sous l'arrondi donnerait « 0.00 s de trop »
  const pas = PAS[r.mesure], rond = (v: number) => Math.round(v * pas) / pas;
  const score = r.score === null ? null : rond(r.score), perso = r.perso === null ? null : rond(r.perso);
  const seul = r.absolu === 'perso', abs = typeof r.absolu === 'object' ? rond(r.absolu.v) : seul ? perso : null;
  const mieux = (a: number, b: number) => r.sens === 'haut' ? a > b : a < b;
  const minutes = [score, perso, abs].some(v => (v ?? 0) >= 60);
  const unite = r.mesure === 'points' ? r.unite ?? mot('cartePoints', l) : r.mesure === 'temps' ? 's' : mot('arcMetres', l);
  const ecrire = (v: number) => bloc(r.mesure === 'points' ? espacer(v) : r.mesure === 'temps' ? (minutes ? fmtTime(v) : `${v.toFixed(2)} s`) : `${v.toFixed(1)} ${unite}`);
  const delta = (v: number) => bloc(r.mesure === 'points' ? `${espacer(v)}\u00A0${v === 1 ? r.unite1 ?? unite : unite}` : r.mesure === 'temps' && v >= 60 ? fmtTime(v) : `${v.toFixed(r.mesure === 'temps' ? 2 : 1)}\u00A0${unite}`);
  const reussi = score !== null && !r.echec;
  const persoBattu = reussi && perso !== null && mieux(score, perso);
  const ecart = reussi && abs !== null ? rond(Math.abs(score - abs)) : null;
  let etat: Etat = 'rate', niveau = 0, ancien: number | null = null;
  if (reussi) {
    if (abs === null) { etat = r.absolu === 'aucun' || seul ? 'premier' : 'inconnu'; niveau = etat === 'premier' ? 1 : perso === null ? 0.5 : mieux(score, perso) ? 0.8 : 0.8 * hauteur(score, perso, r.sens); }
    else if (ecart === 0) { etat = 'egal'; niveau = 1; }
    else if (mieux(score, abs)) { etat = seul ? 'perso' : 'absolu'; niveau = 1; ancien = Math.min(0.97, hauteur(abs, score, r.sens)); }
    else { niveau = Math.min(0.97, hauteur(score, abs, r.sens)); etat = niveau >= PRES ? 'pres' : 'loin'; }
  }
  const phrase = (cle: Cle) => mot(cle, l).replace('{e}', () => ecart === null ? '' : delta(ecart));
  const meilleur = persoBattu || (reussi && perso === null) ? score : perso;
  return {
    etat, persoBattu, niveau, ancien, ecart,
    score: score === null ? '–' : ecrire(score), record: abs === null ? '–' : ecrire(abs), perso: meilleur === null ? '–' : ecrire(meilleur),
    titre: etat === 'rate' ? r.echec?.titre ?? '' : etat === 'absolu' ? mot('recordAbsolu', l) : etat === 'egal' ? phrase('carteEgal') : etat === 'premier' ? phrase('cartePremier')
      : persoBattu ? phrase('cartePerso') : etat === 'pres' ? phrase('cartePres') : '',
    phrase: etat === 'rate' ? r.echec?.raison ?? '' : etat === 'absolu' || etat === 'perso' ? phrase('carteMieux') : etat === 'pres' || etat === 'loin' ? phrase(r.sens === 'haut' ? 'carteManque' : 'carteDeTrop')
      : etat === 'premier' ? phrase(seul ? 'cartePremiere' : 'cartePersonne') : '',
  };
}

// ------------------------------------------------------------------ dessin
// Pierre de taille claire et plaque de rue émaillée ; le record absolu battu retourne la carte en émail bleu et en or.
const STYLE = `.cr{--f:clamp(11px,3.6vh,17px);position:fixed;inset:0;z-index:6;box-sizing:border-box;display:flex;align-items:center;justify-content:center;pointer-events:none;padding:calc(2.1em + var(--st,0px)) calc(8px + var(--sr,0px)) calc(8px + var(--sb,0px)) calc(8px + var(--sl,0px));font-size:var(--f);line-height:1.2;text-align:left;text-shadow:none;font-variant-numeric:tabular-nums}
body.passage .cr{display:none}.cr *{box-sizing:border-box}
.cr-carte{--fond:#fbf1dc;--trait:#2a2233;--texte:#2a2233;--doux:#6a5d5c;--fort:#a52a1c;--puits:#efdfc0;pointer-events:auto;position:relative;display:flex;gap:1.9em;max-width:100%;max-height:100%;padding:.9em 1.1em .9em 1em;color:var(--texte);border:2px solid var(--trait);border-radius:1.1em;background:var(--fond);box-shadow:0 .5em 1.6em rgba(42,34,51,.38)}
.cr-corps{position:relative;display:flex;flex-direction:column;gap:.55em;width:31em;max-width:100%;min-width:0;flex:0 1 auto}
.cr-tete{display:flex;align-items:center;justify-content:space-between;gap:.8em}
.cr-plaque{min-width:0;padding:.32em .8em .36em;border:.17em solid #2f7a55;border-radius:.3em;outline:1px solid #17402c;background:#1d4a94;color:#fff;font-weight:800;font-size:1.06em;letter-spacing:.05em;text-transform:uppercase;overflow-wrap:anywhere}
.cr-plaque small{display:block;font-size:max(10px,.68em);font-weight:600;letter-spacing:.02em;text-transform:none;opacity:.9}
.cr-sceau{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:3.5em;height:3.5em;margin:-.4em 0;padding:0 .55em;border-radius:2em;border:.16em solid currentColor;outline:1px solid currentColor;outline-offset:-.42em;color:var(--texte);font-weight:800;line-height:1.02;transform:rotate(-7deg)}
.cr-sceau b{font-size:1.2em}.cr-sceau small{font-size:max(10px,.7em)}.cr-sceau.mot b{font-size:max(10px,.86em);padding:0 .35em}
.cr-sceau.bronze,.cr-sceau.argent,.cr-sceau.or,.cr-sceau.diamant{border-color:#2a2233;outline-color:rgba(42,34,51,.5);color:#2a2233}.cr-sceau.bronze{background:#d99a66}.cr-sceau.argent{background:#d3d6dc}.cr-sceau.or{background:#f0c14b}.cr-sceau.diamant{background:#aee3ee}
.cr-duel{display:flex;align-items:stretch;justify-content:space-between;gap:1em}
.cr-moi{flex:none;max-width:100%;display:flex;flex-direction:column;justify-content:center}
.cr small.cr-l{display:block;font-size:max(10px,.8em);font-weight:600;color:var(--doux)}
.cr-score{display:block;font-size:4.3em;font-weight:800;line-height:1;letter-spacing:-.035em;white-space:nowrap}.cr-score.long{font-size:3.3em}
.cr-record{flex:0 1 auto;min-width:0;max-width:15em;padding:.5em .8em .55em;border-radius:.55em;border:2px solid #b67a14;background:#ffe49a;color:#2a2233}
.cr-record small.cr-l{color:#6b4a0c}.cr-record b{display:block;font-size:1.75em;font-weight:800;line-height:1.1;white-space:nowrap;letter-spacing:-.02em}
.cr-record span{display:block;font-weight:700;overflow-wrap:anywhere}
.cr-record.vide{align-self:center;border-style:dashed;border-color:var(--doux);background:none;color:var(--texte)}.cr-record.vide small.cr-l{color:var(--doux)}.cr-record.vide span{font-weight:600}
.cr-verdict{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 .6em;font-size:1.5em;font-weight:800;line-height:1.15}
.cr-verdict b{color:var(--fort);text-transform:uppercase;letter-spacing:.01em}.cr-verdict:empty{display:none}.cr-verdict span{overflow-wrap:anywhere}
.cr-bas{display:flex;flex-wrap:wrap;gap:.2em 1.3em;color:var(--doux);font-weight:600;border-top:1px solid rgba(120,84,40,.3);padding-top:.45em}.cr-bas b{color:var(--texte);font-weight:800;white-space:nowrap}
.cr-boutons{display:flex;gap:.7em;margin-top:.15em}
.cr-boutons button{flex:1 1 0;min-width:min-content;min-height:max(44px,3.1em);padding:.3em .8em;border:2px solid var(--trait);border-radius:.8em;background:none;color:var(--texte);font-family:inherit;font-size:1em;font-weight:800;line-height:1.1;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity .2s;overflow-wrap:break-word}.cr-boutons.trois{gap:.5em}.cr-boutons.trois button{padding:.3em .5em;font-size:.9em}
.cr-boutons .or{flex-grow:1.7;background:#2a2233;border-color:#2a2233;color:#fff;font-size:1.12em}.cr-boutons button:disabled{opacity:.45}.cr-boutons button:active{transform:scale(.97)}
.cr-liste{flex:0 1 20em;min-width:0;align-self:stretch;max-height:17.5em;margin:0;padding:0;list-style:none;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain}
.cr-liste li{display:flex;align-items:center;gap:.5em;height:2.1em;padding:0 .6em;font-weight:600;border-radius:.35em}.cr-liste li:nth-child(odd){background:var(--puits)}
.cr-liste i{flex:none;width:1.5em;font-style:normal;font-weight:800;text-align:right}.cr-liste span{flex:1;min-width:0;padding:.2em 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cr-liste b{flex:none;font-weight:700}
.cr-liste li.cours{color:var(--doux)}.cr-liste li.cours b{font-weight:600;font-style:italic}.cr-liste li.moi{background:#1d4a94;color:#fff;font-weight:800}
.cr.avec-liste .cr-carte{gap:1.5em}.cr.avec-liste .cr-corps{width:25em}.cr.avec-liste .cr-score.long{font-size:3em}
.cr-ob{position:relative;flex:none;width:4.6em;margin-top:-2.7em;display:flex;flex-direction:column;align-items:center}
.cr-pointe{flex:none;position:relative;z-index:1;width:1.9em;height:1.75em;background:linear-gradient(90deg,#ffe28c 50%,#cf8f17 50%);clip-path:polygon(50% 0,100% 100%,0 100%)}
.cr-tour{position:relative;flex:1;min-height:5em;width:100%}
.cr-fut{position:absolute;inset:0 .95em;clip-path:polygon(15% 0,85% 0,100% 100%,0 100%);background:linear-gradient(90deg,#dccbad 50%,#c9b592 50%)}
.cr-plein{position:absolute;inset:0;transform-origin:50% 100%;background:linear-gradient(90deg,#d98f72 50%,#b5674c 50%)}
.cr-fut svg{position:absolute;left:50%;top:0;height:100%;width:1.3em;margin-left:-.65em;fill:none;stroke:rgba(60,26,18,.42);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.cr-socle{flex:none;width:4.1em;height:1.5em;background:linear-gradient(#b9a582 0 .3em,#d8c6a4 .3em 1.1em,#a8936f 1.1em);border-radius:.12em}
.cr-rail{position:absolute;inset:0;pointer-events:none}.cr-rail i{position:absolute;left:.5em;right:.5em;bottom:-.1em;height:.2em;background:var(--trait);border-radius:1em}
.cr-rail u{position:absolute;right:-1.35em;bottom:-.75em;padding:.16em .5em .2em;border-radius:.4em;background:#1d4a94;color:#fff;font-size:max(10px,.8em);font-weight:800;text-decoration:none;white-space:nowrap}
.cr-rail.vieux i{background:#ffe28c;left:.7em;right:.7em;opacity:.95}
.cr-rayons{position:absolute;left:50%;top:.9em;width:22em;height:22em;margin:-11em 0 0 -11em;background:repeating-conic-gradient(rgba(255,214,98,.95) 0 7deg,transparent 7deg 20deg);-webkit-mask:radial-gradient(closest-side,#000 15%,transparent);mask:radial-gradient(closest-side,#000 15%,transparent);pointer-events:none}
.cr-feuilles{position:absolute;left:0;right:0;top:0;height:0;pointer-events:none}.cr-feuilles i{position:absolute;width:.6em;height:.85em;background:#ffd662;opacity:0}
.cr.absolu .cr-carte{--fond:#173d80;--trait:#f0bd45;--texte:#fff8ea;--doux:#c9d6f0;--fort:#ffd662;--puits:#22498f;border-color:#f0bd45}
.cr.absolu .cr-plaque{background:#0f2a5c}.cr.absolu .cr-score{color:#ffd662}.cr.absolu .cr-verdict{order:1}.cr.absolu .cr-verdict b{flex-basis:100%;font-size:1.3em;line-height:1.05;overflow-wrap:anywhere}.cr.absolu .cr-duel{order:2}.cr.absolu .cr-bas{order:3}.cr.absolu .cr-boutons{order:4}
.cr.absolu .cr-record{background:none;border:0;border-left:2px solid #f0bd45;border-radius:0;color:#fff8ea}.cr.absolu .cr-record small.cr-l{color:#c9d6f0}.cr.absolu .cr-record b{font-size:1.35em}
.cr.absolu .cr-plein,.cr.egal .cr-plein,.cr.perso .cr-plein,.cr.premier .cr-plein{background:linear-gradient(90deg,#ffdf80 50%,#d79a1e 50%)}.cr.absolu .cr-bas{border-color:rgba(255,255,255,.3)}.cr.absolu .cr-rail.vieux i{background:#173d80}
.cr.absolu .or{background:#ffd662;border-color:#ffd662;color:#2a2233}.cr.absolu li.moi{background:#ffd662;color:#2a2233}.cr.absolu .cr-rail u{background:#ffd662;color:#2a2233}
.cr.inconnu .cr-pointe,.cr.premier.creuse .cr-pointe{background:linear-gradient(90deg,#dccbad 50%,#c9b592 50%)}
.cr.rate .cr-verdict b{padding:.05em .45em;border:.14em solid var(--fort);border-radius:.25em;margin-bottom:.15em;transform:rotate(-2deg)}.cr.rate .cr-score{color:var(--doux);text-decoration:line-through;text-decoration-thickness:.07em}.cr.rate .cr-score.rien{text-decoration:none}
.cr.compacte{align-items:flex-start;--f:clamp(11px,3.3vh,15px);padding-top:calc(1.9em + var(--st,0px))}
.compacte .cr-carte{pointer-events:none;gap:.9em;padding:.55em 1em .6em .5em;align-items:stretch}.compacte .cr-ob{width:3.2em;margin-top:-1.9em}.compacte .cr-pointe{width:1.1em;height:1em}.compacte .cr-tour{min-height:3.2em}.compacte .cr-fut{inset:0 .88em}.compacte .cr-socle{width:2.5em;height:.7em}.compacte .cr-rail u,.compacte .cr-rayons,.compacte .cr-fut svg{display:none}
.compacte .cr-corps{width:auto;max-width:31em;gap:.15em}.compacte .cr-duel{align-items:center;justify-content:flex-start;gap:1.1em}.compacte .cr-score{font-size:2.5em}.compacte .cr-score.long{font-size:2.1em}.compacte .cr-record{min-width:min-content;padding:.22em .7em .28em}.compacte .cr-record b{display:inline;font-size:1.15em}.compacte .cr-record span{display:inline;margin-left:.45em}.compacte .cr-record.vide span{margin:0}.compacte .cr-verdict{font-size:1.1em}.compacte .cr-bas{font-size:.9em;border:0;padding:0}.cr.absolu.compacte .cr-verdict b{flex-basis:auto;font-size:1em}.cr.absolu.compacte .cr-verdict{order:3}.compacte .cr-sceau{margin:0 0 0 auto}
@media (orientation:portrait){.cr{--f:clamp(12px,3.9vw,18px);align-items:flex-end;padding-bottom:calc(1.4em + var(--sb,0px))}.cr-carte{width:25em;flex-wrap:wrap}.cr-corps,.cr.avec-liste .cr-corps{flex:1 1 0;width:0}.cr-duel{flex-direction:column;gap:.5em}.cr:not(.compacte) .cr-verdict{font-size:1.3em}.cr-record{max-width:none}.cr-record.vide{align-self:stretch}.cr-boutons{flex-wrap:wrap}.cr-boutons.trois button{padding:.3em .7em;min-width:max(44px,4.9em)}.cr-boutons button{flex-basis:8em}.cr-boutons .or{flex-basis:100%;min-height:max(44px,3.5em)}.cr-liste{flex:1 1 100%;max-height:min(14.7em,100vh - 38.6em);max-height:min(14.7em,100dvh - 38.6em)}.cr-score,.cr.avec-liste .cr-score{font-size:4.1em}.cr-score.long,.cr.avec-liste .cr-score.long{font-size:3.3em}
.cr.compacte{--f:clamp(11px,3.5vw,15px)}.compacte .cr-carte{width:auto}.compacte .cr-corps{flex:0 1 auto;width:auto}.compacte .cr-duel{flex-direction:row}.cr.compacte .cr-score{font-size:2.3em}.cr.compacte .cr-score.long{font-size:1.9em}}
@media (max-width:340px){.compacte .cr-duel{flex-wrap:wrap}}
@media (orientation:landscape) and (max-height:440px){.cr.absolu:not(.compacte) .cr-carte{padding-top:.6em;padding-bottom:.6em}.cr.absolu .cr-corps{gap:.35em}.cr.absolu .cr-record b{font-size:1.2em}}
@media (prefers-reduced-motion:no-preference){.cr.neuve .cr-carte{animation:crCarte .28s ease-out both}.cr.neuve .cr-plein{animation:crPlein .75s .18s cubic-bezier(.2,.7,.2,1) both}.cr.neuve .cr-liste li{animation:crCarte .28s ease-out both}.cr.neuve .cr-rail.moi{animation:crRail .75s .18s cubic-bezier(.2,.7,.2,1) both}
.cr.neuve.absolu .cr-rayons{animation:crRayons .6s .7s ease-out both}.cr.neuve.absolu .cr-verdict b{animation:crCoup .35s .75s ease-out both}.cr.neuve .cr-feuilles i{animation:crFeuille 1.5s .8s ease-in both}.cr.neuve.rate .cr-verdict b{animation:crCoup .3s .2s ease-out both}}
@keyframes crCarte{from{opacity:0;transform:translateY(1.2em)}}@keyframes crPlein{from{transform:scaleY(0)}}@keyframes crRail{from{transform:none}}@keyframes crRayons{from{opacity:0;transform:scale(.3) rotate(-25deg)}}@keyframes crCoup{from{opacity:0;transform:scale(1.6)}}@keyframes crFeuille{0%{opacity:1;transform:none}70%{opacity:1}100%{opacity:0;transform:translate(1.5em,17em) rotate(300deg)}}`;
// Signes gravés du fût, inventés ici : soleil, oiseau, Seine, roue, porte, étoile
const SIGNES = '<svg viewBox="0 0 20 150" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="M5 17a5 5 0 1 0 10 0 5 5 0 1 0-10 0M10 17v.1M4 44c2-6 7-7 9-3l3 1-3 1c0 5-4 6-7 5zM8 48v4M4 66q3-4 6 0t6 0M4 72q3-4 6 0t6 0M4 93a6 6 0 1 0 12 0 6 6 0 1 0-12 0M10 87v12M4 93h12M5 126v-9a5 5 0 0 1 10 0v9M3 126h14M10 137v9M6 139l8 5M14 139l-8 5"/></svg>';

let style: HTMLStyleElement | null = null;
function noeud(balise: string, classe: string, ...dedans: (Node | string | null)[]): HTMLElement {
  const e = document.createElement(balise); if (classe) e.className = classe;
  for (const d of dedans) if (d !== null) e.append(d);
  return e;
}
function obelisque(v: Vue): HTMLElement {
  const plein = noeud('div', 'cr-plein'); plein.style.transform = `scaleY(${v.niveau})`;
  const fut = noeud('div', 'cr-fut', plein), signes = noeud('div', ''); signes.innerHTML = SIGNES; fut.append(signes);
  const rail = (classe: string, h: number, ...d: (Node | null)[]) => { const e = noeud('div', `cr-rail ${classe}`, noeud('i', ''), ...d); e.style.transform = `translateY(${-h * 100}%)`; return e; };
  // le repère glisse avec son cadre, haut comme le fût : un pourcentage de translation suffit, sans mesurer la page
  const tour = noeud('div', 'cr-tour', fut, v.ancien === null ? null : rail('vieux', v.ancien), v.etat === 'rate' ? null : rail('moi', v.niveau, noeud('u', '', t('toi'))));
  const o = noeud('div', 'cr-ob', v.etat === 'absolu' ? noeud('div', 'cr-rayons') : null, noeud('div', 'cr-pointe'), tour, noeud('div', 'cr-socle')); o.setAttribute('aria-hidden', 'true');
  return o;
}
function cartouche(r: Resultat, v: Vue): HTMLElement {
  const nom = typeof r.absolu === 'object' ? r.absolu.nom : r.absolu === 'perso' ? (v.record === '–' ? r.sansRecord ?? t('cartePremiere') : null) : t(r.absolu === 'aucun' ? 'cartePersonne' : 'carteInconnu');
  const titre = t(v.etat === 'absolu' || v.etat === 'perso' ? 'carteAncien' : r.absolu === 'perso' ? 'tonRecord' : 'carteAbsolu');
  return noeud('div', `cr-record${v.record === '–' ? ' vide' : ''}`, noeud('small', 'cr-l', titre), v.record === '–' ? null : noeud('b', '', v.record), nom === null ? null : noeud('span', '', nom));
}
function remplir(carte: HTMLElement, r: Resultat, v: Vue, boutons: HTMLElement | null, compacte: boolean): { liste: HTMLElement | null; chiffres: HTMLElement[] } {
  const score = noeud('strong', `cr-score${v.score.length > 6 ? ' long' : ''}${r.score === null ? ' rien' : ''}`, v.score);
  const sceau = r.sceau ? noeud('div', `cr-sceau ${r.sceau.ton ?? ''}${r.sceau.texte.length > 4 ? ' mot' : ''}`, noeud('b', '', r.sceau.texte), r.sceau.sous ? noeud('small', '', r.sceau.sous) : null) : null;
  const duel = noeud('div', 'cr-duel', noeud('div', 'cr-moi', r.legende ? noeud('small', 'cr-l', r.legende) : null, score), cartouche(r, v), compacte ? sceau : null);
  // la phrase du premier record est déjà dans le cartouche
  const verdict = noeud('div', 'cr-verdict', v.titre ? noeud('b', '', v.titre) : null, v.phrase && v.etat !== 'premier' ? noeud('span', '', v.phrase) : null);
  const corps = noeud('div', 'cr-corps');
  let liste: HTMLElement | null = null;
  const chiffre = (nom: string, valeur: HTMLElement) => noeud('span', '', nom && `${nom} `, valeur), gras = (v: string) => noeud('b', '', v);
  const chiffres = (r.details ?? []).map(d => gras(d.valeur)), details = chiffres.map((b, i) => chiffre(r.details![i].nom, b));
  // mon record est déjà dans le cartouche quand le jeu n'en a pas d'autre ; la forme courte ne montre que ses détails
  if (!compacte && r.absolu !== 'perso') details.unshift(chiffre(t('tonRecord'), gras(v.perso)));
  const bas = details.length ? noeud('div', 'cr-bas', ...details) : null;
  if (compacte) corps.append(duel, verdict, ...(bas ? [bas] : []));
  else {
    corps.append(noeud('div', 'cr-tete', noeud('div', 'cr-plaque', r.jeu, r.lieu ? noeud('small', '', r.lieu) : null), sceau), duel, verdict, ...(bas ? [bas] : []));
    if (boutons) corps.append(boutons);
    if (r.classement) liste = noeud('ol', 'cr-liste', ...r.classement.map((x, i, l) => {
      const li = noeud('li', `${x.moi ? 'moi' : ''}${x.enCours ? ' cours' : ''}`, noeud('i', '', x.rang === null ? '' : String(x.rang)), noeud('span', '', x.nom), noeud('b', '', x.valeur));
      // à l'entrée, le classement se dévoile du dernier au premier
      li.style.animationDelay = `${(0.25 + (l.length - 1 - i) * 0.12).toFixed(2)}s`; return li;
    }));
    // le jeu retient tout glissé sur la page (`input.ts`) : une liste qui déborde garde le sien, sinon le doigt ne la fait pas défiler
    const l = liste; l?.addEventListener('touchmove', e => { if (l.scrollHeight > l.clientHeight) e.stopPropagation(); }, { passive: true });
  }
  carte.replaceChildren(obelisque(v), corps, ...(liste ? [liste] : []));
  return { liste, chiffres };
}

/** Un bouton agit dès l'appui ; au lever du doigt, la page envoie encore un clic, sur ce qui se trouve alors dessous (un menu que le bouton
 *  vient d'ouvrir) : il est avalé. Le clic d'un clavier ou d'un script (`detail` 0) passe, et l'appui suivant libère les clics. */
function avaler(): void {
  const clic = (ev: MouseEvent) => { if (ev.detail === 0) return; ev.preventDefault(); ev.stopImmediatePropagation(); finir(); };
  const finir = () => { removeEventListener('click', clic, true); removeEventListener('pointerdown', finir, true); };
  addEventListener('click', clic, true); addEventListener('pointerdown', finir, true);
}

/** Montre une carte dans la page. Le jeu la ferme lui-même ; `maj` la réécrit (record arrivé du serveur, rival à l'arrivée) sans rejouer l'entrée, sauf si elle apprend que le record absolu est battu. */
export function montrerCarte(r: Resultat, o: Options = {}): Carte {
  if (!style) { style = document.createElement('style'); style.textContent = STYLE; document.head.append(style); }
  const compacte = !!o.compacte, carte = noeud('div', 'cr-carte'), el = noeud('div', 'cr', carte);
  let boutons: HTMLElement | null = null, liste: HTMLElement | null = null, chiffres: HTMLElement[] = [], reveil: ReturnType<typeof setTimeout> | undefined;
  if (compacte) {
    el.setAttribute('role', 'status');
    const { toucher } = o;
    if (toucher) { carte.style.pointerEvents = 'auto'; carte.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); avaler(); toucher(); }); }
  }
  else {
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', r.jeu);
    carte.addEventListener('pointerdown', e => e.stopPropagation());
    if (o.boutons?.length) {
      const nes = o.boutons.map(b => {
        const e = noeud('button', b.principal ? 'or' : '', b.texte) as HTMLButtonElement; e.type = 'button'; e.disabled = true;
        let doigt = -Infinity;
        e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); doigt = ev.timeStamp; if (!e.disabled) { avaler(); b.fait(); } });
        // le clavier ne donne qu'un clic (detail 0) ; celui que le script « zoom » de la page refait après une double tape a déjà eu son doigt
        e.addEventListener('click', ev => { if (ev.detail === 0 && ev.timeStamp - doigt > 1000 && !e.disabled) b.fait(); });
        return e;
      });
      boutons = noeud('div', nes.length > 2 ? 'cr-boutons trois' : 'cr-boutons', ...nes);
      reveil = setTimeout(() => { for (const e of nes) e.disabled = false; }, ATTENTE_MS);
    }
  }
  let etat: Etat | null = null;
  const ecrire = (q: Resultat, neuve: boolean) => {
    const v = lire(q), defile = liste?.scrollTop; etat = v.etat;
    el.className = `cr ${v.etat}${compacte ? ' compacte' : ''}${q.classement && !compacte ? ' avec-liste' : ''}${neuve ? ' neuve' : ''}`;
    ({ liste, chiffres } = remplir(carte, q, v, boutons, compacte));
    if (neuve && v.etat === 'absolu' && !compacte) {
      const feuilles = noeud('div', 'cr-feuilles');
      for (let i = 0; i < 12; i++) { const f = noeud('i', ''); f.style.left = `${67 + i * 2.6}%`; f.style.animationDelay = `${0.7 + (i * 5 % 12) * 0.05}s`; feuilles.append(f); }
      carte.prepend(feuilles);
    }
    return defile;
  };
  ecrire(r, true); document.body.append(el);
  // ma ligne d'abord, au milieu de la liste ; ensuite, là où le joueur l'a laissée
  const centrer = () => { const moi = liste?.querySelector<HTMLElement>('.moi'); if (liste && moi) liste.scrollTop = moi.offsetTop - liste.offsetTop - liste.clientHeight / 2 + moi.offsetHeight / 2; };
  centrer();
  return {
    el,
    maj(q) { const y = ecrire(q, etat !== 'absolu' && lire(q).etat === 'absolu'); if (!liste) return; if (y === undefined) centrer(); else liste.scrollTop = y; },
    detail(i, valeur) { chiffres[i].textContent = valeur; },
    fermer() { clearTimeout(reveil); el.remove(); },
  };
}
