// Banc de mesure guidé (T60) : ouvert avec « ?bench » (au départ de la partie) ou par LANCER LE BANC dans le rapport iPhone. Cinq vues
// fixes (banc-parcours.ts), la même trajectoire à chaque fois ; le joueur est posé sur le parcours, à l'abri des gestes et des chocs,
// puis remis où il était et le rapport s'ouvre. Rien ne tourne tant qu'il n'est pas lancé. Solo seulement.
import { flying } from '@shared/balloon';
import { basculerNuit, preparerNuit } from '../decor/nuit';
import { HD_N, hdEtat } from '../hd';
import { net } from '../net';
import { prochesEtat } from '../people';
import { foot } from '../tuning';
import { camera, meBody, pixelRatio, renderer, scene, walker, wPrev } from './monde';
import { mode } from './voiture';
import { footYaw, setAbri, setFootYaw, setVerrou, started } from './etat';
import { lulled } from './calins';
import { busy } from './plaquage';
import { enPassage, monde } from './passage';
import { imposerVue } from './rendu';
import { brancherBanc, ouvrirRapport } from './rapport';
import { begin, setGardeOn } from './boucle';
import { type Camera, DUREE, mediane, mesure, POSE, type Vue, VUES } from './banc-parcours';

const ATTENTE_PAQUETS = 20, CALME = 3, ATTENTE_NUIT = 10;   // s

interface Course {
  phase: 'paquets' | 'nuit' | 'pose' | 'mesure';
  vue: number; t: number; depuis: number; signature: string;
  ms: number[]; dessins: number[]; triangles: number[]; finesses: number[];
  lignes: string[]; caches: number; nuit: boolean;
  retour: { x: number; y: number; h: number; cap: number; nuit: boolean };
}
let course: Course | null = null;
let prec = 0;
let voile: HTMLDivElement | null = null, titre: HTMLDivElement;

/** Pourquoi le banc ne peut pas partir maintenant, ou null. */
function empechement(): string | null {
  if (net.online) return 'SOLO SEULEMENT';
  if (!started) return null;
  if (mode !== 'foot' || meBody.down > 0 || meBody.stag > 0 || flying(meBody.fly) || busy() || lulled() || enPassage()) return 'À PIED ET DEBOUT SEULEMENT';
  return null;
}

function afficher(texte: string): void {
  if (!voile) {
    voile = document.createElement('div'); voile.id = 'banc';
    // voile transparent : il prend les touchers, la partie ne se conduit plus
    voile.style.cssText = 'position:fixed;inset:0;z-index:35;display:flex;flex-direction:column;align-items:center;gap:6px;padding-top:calc(6px + var(--st));touch-action:none';
    titre = document.createElement('div');
    titre.style.cssText = 'padding:6px 12px;border-radius:10px;background:var(--ink);color:#fff;font:700 13px inherit;text-align:center';
    const b = document.createElement('button'); b.textContent = 'ARRÊTER';
    b.style.cssText = 'min-height:44px;padding:0 18px;border-radius:12px;border:2px solid #fff;background:var(--ink);color:#fff;font:700 14px inherit;touch-action:manipulation';
    b.addEventListener('click', () => finir('arrêté avant la fin'));
    voile.append(titre, b); document.body.appendChild(voile);
  }
  voile.style.display = 'flex'; titre.textContent = 'Banc de mesure : ' + texte;
}

const nouvelle = (): Course => ({
  phase: 'paquets', vue: -1, t: 0, depuis: 0, signature: '', ms: [], dessins: [], triangles: [], finesses: [], lignes: [], caches: 0, nuit: false,
  retour: { x: 0, y: 0, h: 0, cap: 0, nuit: false },
});

/** Lance le banc (ou démarre la partie en solo d'abord) ; renvoie la raison d'un refus. */
export function lancerBanc(): string | null {
  if (course) return null;
  const non = empechement(); if (non) return non;
  if (!started) begin(null);
  course = nouvelle();
  prec = 0;
  return null;
}

// La partie est lancée : on retient où j'étais et les commandes sont coupées
function prendre(c: Course): void {
  c.retour = { x: walker.x, y: walker.y, h: walker.h, cap: footYaw, nuit: monde === 'nuit' };
  c.nuit = c.retour.nuit; setVerrou(true); setAbri(true);
}

function paquets(): { signature: string; charge: boolean } {
  const h = hdEtat(), p = prochesEtat();
  return { signature: `${h.etat}${h.poses.length} ${p.etat}${p.modeles.length}`, charge: [h.etat, p.etat].some(e => e === 'repos' || e === 'charge') };
}
const etatPaquets = () => {
  const h = hdEtat(), p = prochesEtat();
  return `photos ${h.etat} ${h.poses.length}/${HD_N}, personnes ${p.etat} ${p.modeles.length} modèles`;
};

function poser(vue: Vue, t: number): void {
  const p = vue.pose(t);
  Object.assign(walker, p); Object.assign(wPrev, { x: p.x, y: p.y, h: p.h }); setFootYaw(p.h);
  imposerVue(() => {
    const cx = Math.cos(p.h), cy = Math.sin(p.h);
    const c: Camera = vue.camera?.(t) ?? { px: p.x - cx * foot.camDist, py: foot.camHeight, pz: -(p.y - cy * foot.camDist), tx: p.x + cx * 2, ty: 1.5, tz: -(p.y + cy * 2), fov: camera.fov };
    camera.position.set(c.px, c.py, c.pz); camera.lookAt(c.tx, c.ty, c.tz);
    if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
  });
}

function vueSuivante(c: Course): void {
  c.vue++; c.t = 0; c.ms = []; c.dessins = []; c.triangles = []; c.finesses = [];
  const vue = VUES[c.vue];
  if (!vue) return finir();
  afficher(`${vue.nom} (${c.vue + 1}/${VUES.length})`);
  c.phase = vue.nuit ? 'nuit' : 'pose';
  if (!vue.nuit && c.nuit) { basculerNuit(scene, renderer, false); c.nuit = false; }
}

function noter(c: Course): void {
  const vue = VUES[c.vue], m = mesure(c.ms);
  if (!m) { c.lignes.push(`${vue.nom} : aucune image mesurée`); return; }
  const fps = (ms: number) => Math.round(1000 / ms), r = [...new Set(c.finesses.map(v => 'x' + v.toFixed(3)))];
  c.lignes.push(`${vue.nom} : médiane ${m.mediane.toFixed(1)} ms (${fps(m.mediane)} i/s), 1 % lent ${m.lent.toFixed(1)} ms (${fps(m.lent)} i/s), ${Math.round(mediane(c.dessins))} dessins, ${Math.round(mediane(c.triangles))} triangles, ${m.n} images\n  finesse ${r.join(' puis ')}, ${etatPaquets()}`);
}

// Appelé à chaque image de la boucle (rapport.ts), avant la simulation et le dessin : l'intervalle et les compteurs sont ceux de l'image précédente
function image(now: number): void {
  const c = course;
  if (!c || !started) return;
  if (document.hidden) return;
  // « ?bench » puis SE CONNECTER : le banc est solo seulement, il ne part pas
  if (!c.depuis && empechement()) { course = null; return; }
  const ms = prec ? now - prec : 0; prec = now;
  if (!ms) {
    // retour d'arrière-plan : la vue en cours est reprise depuis le début
    if (c.phase === 'mesure' || c.phase === 'pose') { c.caches++; c.phase = 'pose'; c.t = 0; c.ms = []; c.dessins = []; c.triangles = []; c.finesses = []; }
    else if (c.phase === 'paquets' && !c.depuis) { prendre(c); c.depuis = now; afficher('chargement des textures…'); }
    return;
  }
  const s = ms / 1000;
  if (c.phase === 'paquets') {
    // le garde-fou règle encore la finesse pendant l'attente ; elle est figée à la sortie
    const p = paquets(), total = (now - c.depuis) / 1000;
    c.t = p.signature === c.signature && !p.charge ? c.t + s : 0; c.signature = p.signature;
    if (c.t >= CALME || total >= ATTENTE_PAQUETS) { setGardeOn(false); vueSuivante(c); }
    return;
  }
  const vue = VUES[c.vue];
  if (c.phase === 'nuit') {
    // la nuit se construit par petits morceaux avant sa vue (decor/nuit.ts) ; la construction n'est pas mesurée
    poser(VUES[c.vue - 1], DUREE);
    c.t += s;
    if (preparerNuit(4)) { basculerNuit(scene, renderer, true); c.nuit = true; c.phase = 'pose'; c.t = 0; }
    else if (c.t > ATTENTE_NUIT) { c.lignes.push(`${vue.nom} : non mesurée (construction trop longue)`); vueSuivante(c); }
    return;
  }
  if (c.phase === 'mesure') {
    c.ms.push(ms); c.dessins.push(renderer.info.render.calls); c.triangles.push(renderer.info.render.triangles); c.finesses.push(pixelRatio);
  }
  c.t += s;
  if (c.phase === 'pose' && c.t >= POSE) { c.phase = 'mesure'; c.t = 0; }
  else if (c.phase === 'mesure' && c.t >= DUREE) { noter(c); vueSuivante(c); if (!course) return; }
  poser(VUES[c.vue], c.phase === 'mesure' ? c.t : 0);
}

/** Fin (ou arrêt) : le joueur retrouve sa place et la main, le garde-fou reprend, le rapport s'ouvre. */
function finir(coupe?: string): void {
  const c = course;
  if (!c) return;
  course = null; imposerVue(null);
  if (voile) voile.style.display = 'none';
  // arrêt avant le départ de la partie : rien n'a encore été pris au joueur
  if (c.depuis) {
    const r = c.retour;
    if (c.nuit !== r.nuit) basculerNuit(scene, renderer, r.nuit);
    Object.assign(walker, { x: r.x, y: r.y, h: r.h, vx: 0, vy: 0 }); Object.assign(wPrev, { x: r.x, y: r.y, h: r.h }); setFootYaw(r.cap);
    setVerrou(false); setAbri(false); setGardeOn(true);
  }
  const tete = `banc guidé (${VUES.length} vues de ${DUREE} s, finesse tenue fixe pour que les vues se comparent)${coupe ? `, ${coupe}` : ''}${c.caches ? `, ${c.caches} passage(s) en arrière-plan : vue reprise` : ''} :`;
  ouvrirRapport([tete, ...c.lignes].join('\n  '));
}

// rAF s'arrête onglet caché : sans cela, toute l'absence compterait comme une seule image
document.addEventListener('visibilitychange', () => { prec = 0; });
brancherBanc({ image, lancer: lancerBanc, enCours: () => course !== null });
// « ?bench » : lancé tout seul au départ de la partie (image() attend qu'elle soit partie)
if (new URLSearchParams(location.search).has('bench')) {
  course = nouvelle();
}
