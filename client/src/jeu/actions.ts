// Registre des actions du joueur (T59e). Une action = un fichier de jeu/actions/ qui appelle action({ … }) avec ses boutons, ses
// touches, ce qu'elle déclenche, son pas, sa pose, l'état de ses boutons et ses crochets de test, plus une ligne d'import dans
// jeu/actions/index.ts. Le geste lui-même, mêmes règles pour tous les corps, reste dans son domaine (coups.ts, plaquage.ts…).
import { touchesTenues } from '../input';
import { verrou } from './etat';
import type { Pose } from '../people';
import { icone } from './icones';

export interface Bouton {
  id: string;
  // « pointerdown » part dès le contact (le doigt ne sélectionne rien : preventDefault) ; « click » au relâcher
  evt: 'pointerdown' | 'click';
  fait: () => void;
  // Bouton créé par le registre (une nouvelle action ne touche pas index.html) : petit libellé, libellé accessible, règles CSS de
  // sa place, de sa zone de toucher et de son affichage (ex. « #grimper{right:…;bottom:…;width:74px;height:74px;display:none}
  // body.foot.cangrimper #grimper{display:flex} »). T93 : le verre, l'icône et l'état appuyé viennent de la feuille commune ;
  // « icone » est un nom de jeu/icones.ts ou un tracé SVG sur une grille de 24 (absent : l'anneau par défaut), « couleur » celle
  // qui paraît sous le doigt (absente : l'or commun). Sans « cree », le bouton doit déjà être dans index.html (les sept
  // premières actions, mises en page à la main, icône nommée par data-i).
  cree?: { texte: string; icone?: string; couleur?: string; aria: string; css: string };
}
export interface Action {
  boutons?: Bouton[];
  // Codes des touches (KeyboardEvent.code) : l'action part une fois au front montant, à la fin du pas, dans l'ordre d'enregistrement
  touches?: string[];
  fait?: () => void;
  // Appelé à chaque pas de simulation (1/60 s, pas.ts), dans l'ordre d'enregistrement, juste avant la lecture des touches
  pas?: () => void;
  // Retouche la pose demandée pour mon personnage à chaque image (rendu.ts), après tout le reste ; le dessin d'un geste nouveau
  // est une couche de pose de personnages/ (un fichier + une ligne dans son registre) qui lit le champ posé ici
  pose?: (p: Pose) => void;
  // État des boutons et des classes du corps de page, tous les 3 rafraîchissements de l'interface (hud.ts)
  hud?: (now: number) => void;
  // Ajoutés à window.__game (crochets.ts) ; un nom déjà pris fait échouer le chargement
  crochets?: Record<string, unknown>;
}

const actions: Action[] = [], tenues: boolean[] = [], noms = new Set<string>();
export function action(a: Action): void {
  for (const n of Object.keys(a.crochets ?? {})) {
    if (noms.has(n)) throw new Error(`actions : crochet de test « ${n} » déclaré deux fois`);
    noms.add(n);
  }
  actions.push(a); tenues.push(false);
  for (const b of a.boutons ?? []) {
    let e = document.getElementById(b.id);
    if (b.cree) {
      if (e) throw new Error(`actions : le bouton #${b.id} existe déjà dans la page`);
      e = document.createElement('button'); e.className = 'pedal'; e.id = b.id; e.setAttribute('aria-label', b.cree.aria); e.innerHTML = `${icone(b.cree.icone)}<b>${b.cree.texte}</b>`;
      if (b.cree.couleur) e.style.setProperty('--c', b.cree.couleur);
      const st = document.createElement('style'); st.textContent = b.cree.css; document.head.append(st);
      const joy = document.getElementById('joy'); if (joy) joy.before(e); else document.body.append(e);
    }
    if (!e) { console.error(`actions : bouton #${b.id} absent de index.html ; déclare-le avec « cree » (contenu, libellé, CSS)`); continue; }
    e.addEventListener(b.evt, ev => { if (b.evt === 'pointerdown') ev.preventDefault(); if (!verrou) b.fait(); });
  }
}
// T93 : les boutons de la page reçoivent leur icône (data-i) ; la couleur d'un bouton ne paraît que sous le doigt : « appui » est
// posé au contact et retiré au relâcher de ce doigt-là, où qu'il ait lieu (bouton caché entre-temps, doigt sorti du bouton)
document.querySelectorAll<HTMLElement>('[data-i]').forEach(e => e.insertAdjacentHTML('afterbegin', icone(e.dataset.i)));
const appuis = new Map<number, Element>();
const eteint = (id: number) => { const b = appuis.get(id); appuis.delete(id); if (b && ![...appuis.values()].includes(b)) b.classList.remove('appui'); };   // un autre doigt peut encore tenir le bouton
const leve = (ev: PointerEvent) => eteint(ev.pointerId);
addEventListener('blur', () => { for (const id of [...appuis.keys()]) eteint(id); });   // page quittée doigt posé : iOS n'envoie pas toujours « pointercancel »
addEventListener('pointerdown', ev => {
  const b = ev.target instanceof Element ? ev.target.closest('.pedal,#emote,#plan') : null;
  if (b) { leve(ev); b.classList.add('appui'); appuis.set(ev.pointerId, b); }
}, true);
addEventListener('pointerup', leve, true); addEventListener('pointercancel', leve, true);
export function pasActions(): void { for (const a of actions) a.pas?.(); }
export function touchesActions(): void {
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i]; if (!a.touches) continue;
    const k = touchesTenues(a.touches); if (k && !tenues[i] && !verrou) a.fait?.(); tenues[i] = k;
  }
}
export function poseActions(p: Pose): Pose { for (const a of actions) a.pose?.(p); return p; }
export function hudActions(now: number): void { for (const a of actions) a.hud?.(now); }
export function crochetsActions(): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const a of actions) Object.assign(o, a.crochets);
  return o;
}
