// Rapport à copier-coller (T60) : ce que l'iPhone a mesuré, en quelques ko de texte. Cinq touchers rapides sur le compteur de pièces
// en jeu, ou sur le titre de l'écran d'accueil. Rien n'est envoyé nulle part : le texte s'affiche et se copie.
// Le même panneau lance le banc de mesure guidé (banc.ts).
import { hypot } from '@shared/maths';
import { sansFeuilles } from '../decor/feuillage';
import { ligneZones } from './zones';
import { annonces, durees, essai, prixCarte, rallonge } from './chargement';
import { ligneCalib } from '../finesse';
import type * as THREE from 'three';
import { hdEtat } from '../hd';
import { prochesEtat } from '../people';
import { programmesEnEchec, type Chauffe, type Essai } from '../prechauffe';
import { ambShown, crowdShown, pixelRatio, PR_MAX, renderer, scene, specShown, el } from './monde';

declare const __BUILD__: string;
const GARDE_S = 30, TOUCHERS = 5, TOUCHERS_MS = 2500;
// l'état du départ et du garde-fou, donné par la boucle (couche au-dessus)
export interface Depart { calib: { finesse: number; ms: number; force: boolean; bride: boolean; essais: [number, number][] } | null; chauffe: Chauffe | null; ombre: boolean }
let depart: () => Depart = () => ({ calib: null, chauffe: null, ombre: true });
export function brancherRapport(f: () => Depart): void { depart = f; }
// Banc de mesure guidé (banc.ts, couche au-dessus) et les figures de sa dernière course
interface Banc { image(now: number): void; lancer(): string | null; enCours(): boolean }
let banc: Banc | null = null, figuresBanc = '';
export function brancherBanc(b: Banc): void { banc = b; }
const s1 = (ms: number) => (ms / 1000).toFixed(1) + ' s';

// cadence des 30 dernières secondes de jeu : [instant, intervalle] de chaque image
const images: [number, number][] = [];
let prec = 0;
export function noterImage(now: number, enJeu: boolean): void {
  banc?.image(now);
  // rapport ouvert : ses images ne sont pas celles du jeu
  if (rapportOuvert()) { prec = 0; return; }
  if (enJeu && prec && !document.hidden) images.push([now, now - prec]);
  prec = now;
  while (images.length && now - images[0][0] > GARDE_S * 1000) images.shift();
}
const changements: string[] = [];
let dernierHd = '';
export function noterFinesseChange(now: number, r: number, raison: string): void {
  changements.push(`${s1(now)} x${r.toFixed(3)} ${raison}`);
  if (changements.length > 40) changements.splice(8, 1);   // les premiers (le départ) et les derniers restent
}
function noterHd(): void {
  const h = hdEtat(), t = h.etat + (h.raison ? ` (${h.raison})` : '');
  if (h.etat !== 'repos' && t !== dernierHd) { dernierHd = t; changements.push(`${s1(performance.now())} photos ${t}`); }
}
// T444 : le chargement étape par étape, et les secondes annoncées à côté de celles qui ont vraiment suivi
export function lignesChargement(d: Record<string, number>, a: readonly (readonly [number, number, number | null])[], pretMs: number | undefined, rallonge = 0): string[] {
  const dits = pretMs === undefined ? [] : a.filter(x => x[2] !== null && x[0] < pretMs), pas = Math.max(1, Math.ceil(dits.length / 12));
  const muet = a.find(x => x[2] !== null);
  return [`étapes (ms) : ${Object.entries(d).filter(x => x[1] > 0).map(([n, ms]) => `${n} ${ms}`).join(', ') || 'aucune'}`,
    `reste annoncé contre vrai : ${dits.filter((_, i) => i % pas === 0).map(x => `à ${s1(x[0])} ${x[2]} s, vrai ${s1(pretMs! - x[0])}`).join(' ; ') || 'rien d\'annoncé'}${muet ? ` (première annonce à ${s1(muet[0])}${rallonge ? `, rallongée à ${s1(rallonge)}` : ''})` : ''}`];
}
/** T472 : la vitesse de la carte graphique, essayée au début du chargement, puis payée par la préparation (ms par millier de caractères de programme). */
export const ligneCarte = (e: Essai | null, paye: number | null): string => `carte graphique : ${e ? `essai de ${e.programmes} programmes en ${Math.round(e.filMs + e.carteMs)} ms (liaison ${Math.round(e.lienMs)}, fil ${Math.round(e.filMs)}, carte ${Math.round(e.carteMs)}), soit ${((e.filMs + e.carteMs) / e.poids).toFixed(2)} ms par millier de caractères` : 'essai sans réponse'} ; lots ${paye === null ? '?' : paye.toFixed(2)}`;
window.setInterval(noterHd, 1000);
// le temps passé onglet caché n'est pas une image
document.addEventListener('visibilitychange', () => { prec = 0; });
const erreurs: string[] = [];
const noterErreur = (m: string) => { if (erreurs.length < 8) erreurs.push(m.replace(/\b(?:https?|wss?|file|blob|data):\S+/g, '[adresse]').slice(0, 160)); };
window.addEventListener('error', e => noterErreur(String(e.message)));
window.addEventListener('unhandledrejection', e => noterErreur(String(e.reason)));

/** Mémoire graphique des textures des matériaux de la scène (estimation d'après les tailles) ; les photos HD sont comptées à part. */
function texturesMo(): number {
  const vues = new Set<THREE.Texture>(); let o = 0;
  scene.traverse(x => {
    const m = (x as THREE.Mesh).material;
    for (const mat of m ? (Array.isArray(m) ? m : [m]) : []) for (const v of Object.values(mat)) if (v?.isTexture) vues.add(v as THREE.Texture);
  });
  for (const t of vues) {
    const i = t.image as { width?: number; height?: number } | undefined;
    // 1028 : RedFormat, 1030 : RGFormat (plans de luminance et de couleur), sinon 4 octets par point
    const oct = t.format === 1028 ? 1 : t.format === 1030 ? 2 : 4;
    if (i?.width && i.height) o += i.width * i.height * oct * (t.generateMipmaps ? 4 / 3 : 1);
  }
  return o / 1e6;
}

function cadence(): string {
  if (images.length < 10) return 'pas encore mesurée (jouer quelques secondes)';
  const d = images.map(i => i[1]).sort((a, b) => a - b), n = d.length, somme = d.reduce((a, b) => a + b, 0);
  const pires = d.slice(n - Math.max(1, Math.round(n / 100))), bas = 1000 / (pires.reduce((a, b) => a + b, 0) / pires.length);
  const pire = [...images].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, ms]) => `${Math.round(ms)} ms à ${s1(t)}`);
  return `${Math.round(n * 1000 / somme)} i/s moyenne, ${Math.round(1000 / d[n >> 1])} médiane, ${Math.round(bas)} au 1 % le plus lent (${Math.round(somme / 1000)} s)\npires images : ${pire.join(' ; ')}`;
}

export function rapport(): string {
  noterHd();
  const { calib: c, chauffe, ombre } = depart(), h = hdEtat(), pp = prochesEtat(), i = renderer.info, marque = (n: string) => performance.getEntriesByName(n)[0]?.startTime;
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const t = (v: number | undefined) => v === undefined ? '?' : s1(v);
  return [
    `Projet Obélisque, rapport du ${new Date().toISOString().slice(0, 19)}Z, version ${typeof __BUILD__ === 'string' ? __BUILD__ : '?'}`,
    navigator.userAgent,
    `écran ${screen.width}x${screen.height}, fenêtre ${innerWidth}x${innerHeight}, dpr ${devicePixelRatio}, finesse max ${PR_MAX}, ASTC ${renderer.extensions.has('WEBGL_compressed_texture_astc') ? 'oui' : 'non'}`,
    `finesse maintenant x${pixelRatio.toFixed(3)} (${renderer.domElement.width}x${renderer.domElement.height})`,
    ...(figuresBanc ? [figuresBanc] : []),
    c ? ligneCalib(c) : 'calibrage : aucun (départ sans attendre)',
    ...(sansFeuilles() ? ['cartes de feuilles des arbres cachées (?feuilles=0)'] : []),
    `changements :\n  ${changements.join('\n  ') || 'aucun'}`,
    `cadence : ${cadence()}`,
    `dessins ${i.render.calls}, triangles ${i.render.triangles}, textures ${i.memory.textures}, géométries ${i.memory.geometries}, programmes ${i.programs?.length ?? '?'}`,
    `mémoire des textures (estimation) : ${texturesMo().toFixed(1)} Mo + photos HD ${(h.octetsGpu / 1e6).toFixed(1)} Mo`,
    `photos HD : ${h.etat}${h.raison ? ` (${h.raison})` : ''}, ${h.poses.join('+') || 'rien de posé'}`,
    `personnes proches : ${pp.etat}${pp.raison ? ` (${pp.raison})` : ''}, ${pp.modeles.join('+') || 'aucun modèle posé'}`,
    `ombre dynamique ${ombre ? 'oui' : 'coupée'}, foule ${crowdShown}, spectateurs ${specShown}, ambiance ${ambShown}`,
    ligneZones(),
    `chargement : page lue ${t(nav?.domContentLoadedEventEnd)}, jeu monté ${t(marque('obelisque:fin'))}, préchauffage ${t(chauffe?.ms)}, prêt ${t(marque('obelisque:pret'))}`,
    ...lignesChargement(durees(), annonces, marque('obelisque:pret'), rallonge),
    ligneCarte(essai, prixCarte()),
    `programmes : ${i.programs?.length ?? '?'}, ${durees().programmes ?? '?'} ms avant le départ, liaison en parallèle (KHR_parallel_shader_compile) ${renderer.extensions.has('KHR_parallel_shader_compile') ? 'oui' : 'non'}`,
    ...programmesEnEchec(renderer).slice(0, 3).map(x => x.slice(0, 300)),
    `erreurs : ${erreurs.join(' | ') || 'aucune'}`,
  ].join('\n');
}

let panneau: HTMLDivElement | null = null, texte: HTMLTextAreaElement;
export function rapportOuvert(): boolean { return !!panneau && panneau.style.display !== 'none'; }
function copier(bouton: HTMLButtonElement): void {
  const fait = (ok: boolean) => { bouton.textContent = ok ? 'COPIÉ' : 'SÉLECTIONNE LE TEXTE ET COPIE'; };
  // repli (presse-papiers refusé dans un cadre isolé) : la zone est sélectionnée puis copiée à l'ancienne
  const vieux = () => { texte.focus(); texte.select(); texte.setSelectionRange(0, texte.value.length); fait(document.execCommand('copy')); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texte.value).then(() => fait(true), vieux);
  else vieux();
}
/** Ouvre le rapport ; `figures` : celles d'une course du banc qui vient de finir. */
export function ouvrirRapport(figures?: string): void {
  if (figures !== undefined) figuresBanc = figures;
  if (!panneau) {
    panneau = document.createElement('div'); panneau.id = 'rapport';
    panneau.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:calc(8px + var(--st)) calc(12px + var(--sr)) calc(8px + var(--sb)) calc(12px + var(--sl));background:var(--stone);touch-action:auto';
    texte = document.createElement('textarea'); texte.readOnly = true;
    texte.style.cssText = 'flex:1;min-height:0;font:11px/1.35 ui-monospace,Menlo,monospace;color:var(--ink);background:#fff;border-radius:8px;border:1px solid var(--ink);-webkit-user-select:text;user-select:text;touch-action:pan-y';
    const rang = document.createElement('div'); rang.style.cssText = 'display:flex;gap:10px;justify-content:center';
    const bouton = (nom: string, f: (b: HTMLButtonElement) => void) => {
      const b = document.createElement('button'); b.textContent = nom;
      b.style.cssText = 'min-height:44px;padding:0 18px;border-radius:12px;border:2px solid var(--ink);background:var(--ink);color:#fff;font:700 15px inherit;touch-action:manipulation';
      b.addEventListener('click', () => f(b)); rang.appendChild(b); return b;
    };
    const fermer = () => { panneau!.style.display = 'none'; };
    bouton('COPIER LE RAPPORT', copier); bouton('FERMER', fermer);
    bouton('LANCER LE BANC', b => { const non = banc?.lancer(); if (non) b.textContent = non; else fermer(); });
    panneau.append(texte, rang); document.body.appendChild(panneau);
  }
  texte.value = rapport(); panneau.style.display = 'flex';
  const boutons = panneau.querySelectorAll('button'), copie = boutons[0], lance = boutons[2];
  copie.textContent = 'COPIER LE RAPPORT'; lance.textContent = 'LANCER LE BANC';
}
// Cinq touchers rapides : un pouce qui marche glisse ou reste posé, il ne tape pas cinq fois. Écouté au document : le compteur est
// sous la zone du joystick et ne prend pas les touchers (aucune mise en page changée).
function touchers(cibles: HTMLElement[]): void {
  let instants: number[] = [], x = 0, y = 0, t0 = 0;
  const dedans = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  document.addEventListener('pointerdown', ev => { x = ev.clientX; y = ev.clientY; t0 = ev.timeStamp; }, true);
  document.addEventListener('pointerup', ev => {
    // pendant le banc, les touchers vont au banc
    if (banc?.enCours()) return;
    // un glissé ou un appui qui dure n'est pas un toucher
    if (ev.timeStamp - t0 > 400 || hypot(ev.clientX - x, ev.clientY - y) > 12 || !cibles.some(dedans)) { instants = []; return; }
    const t = performance.now(); instants = [...instants.filter(i => t - i < TOUCHERS_MS), t];
    if (instants.length >= TOUCHERS) { instants = []; ouvrirRapport(); }
  }, true);
}
// le titre de l'écran d'accueil (avant la partie), le compteur de pièces (en jeu : l'écran d'accueil caché n'a plus de boîte)
touchers([el('coins'), document.querySelector('#start h1') as HTMLElement]);
