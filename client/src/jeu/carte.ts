// Carte du joueur (T471) : les lieux du catalogue en couleur, le reste de Paris en gris, moi et les autres joueurs. Le jeu continue
// derrière. Fermée : rien ne tourne (display:none, canevas d'un pixel, aucune image demandée). Ouverte : le canevas 2D n'est repeint
// que si la vue change ; ma flèche et les autres joueurs sont des éléments déplacés par transform. Calculs : carte-plan.ts.
import { hypot } from '@shared/maths';
import { ZONES } from '@shared/zones';
import { OSM_BLOCKS, OSM_FOUNTAINS, OSM_ISLAND } from '@shared/map-data';
import { net } from '../net';
import { cars, el, walker } from './monde';
import { driving, mode } from './voiture';
import { remotes } from './reseau';
import { aLaDecouverte, aTrouve } from './activites';
import { aCadrer, cadrer, champLibre, coins, corps, decoder, ecarter, entre, FLECHE, INCONNU, lieux, nomsCarte, ouvrir, PASTILLE, placer, ROND, serrer, SIGNES, surLieu, TEINTES, versAngle, versNord, type Choix, type Lieu, type Nom, type Pose, type Pt, type Vue } from './carte-plan';
import { t } from './langue';

const boite = el('carte'), toile = boite.querySelector('canvas')!, pions = el('pions'), bouton = el('plan'), ville = el('carteVille');
const ENCRE = '#2a2233', PAPIER = '#fff6e2', DUREE = 480;
interface Fond { contour: Path2D; eau: Path2D; verts: Path2D; avenues: Path2D; ilots: Path2D; place: Path2D; signes: Record<string, Path2D>; bord: Pt[]; police: string }
let fond: Fond | null = null, ouverte = false, sale = false;
let L: Lieu[] = [], noms: Nom[] = [], points: Pt[] = [];
// `pres` (l'ouverture) et `tout` (Paris) suivent la taille de l'écran ; `vue` est l'un des deux objets tant qu'aucun doigt n'a touché la carte
const pres = {} as Vue, tout = {} as Vue;
let permis: number[][] = [], permisTout: number[][] = [];
let boucle = 0, serre = false;
let g: CanvasRenderingContext2D, w = 0, h = 0, dpr = 1;
let vue = pres, vol: { a: Vue; b: Vue; t: number } | null = null;
const largeurs = new Map<Nom, number>(), cotes: Choix = new Map(), doigts = new Map<number, Pt>();

/** Formes (est, nord) → un tracé en mètres, le nord vers le haut de l'écran. */
function trace(formes: readonly (readonly Pt[])[], fermer = true, p = new Path2D()): Path2D {
  for (const f of formes) { f.forEach(([e, n], i) => (i ? p.lineTo(e, -n) : p.moveTo(e, -n))); if (fermer) p.closePath(); }
  return p;
}
function preparer(): Fond {
  const contour = decoder('contour'), jeu = (f: readonly (readonly [number, number])[]): Pt[] => f.map(([x, y]) => versNord(x, y));
  return {
    contour: trace(contour), eau: trace(decoder('eau')), verts: trace(decoder('verts')), avenues: trace(decoder('avenues'), false),
    ilots: trace(decoder('loin'), true, trace(decoder('ilots'))), place: trace([jeu(OSM_ISLAND), ...OSM_BLOCKS.map(jeu)]),
    signes: Object.fromEntries(Object.entries({ ...SIGNES, '?': INCONNU }).map(([s, d]) => [s, new Path2D(d)])),
    bord: contour.flat(), police: getComputedStyle(document.body).fontFamily,
  };
}
const plume = (n: Nom) => `${n.gris ? 600 : 700} ${corps(n)}px ${fond!.police}`;
function mesurer(): void {
  // les encoches : le remplissage de #pions les porte (index.html)
  const s = getComputedStyle(pions), marge = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
  w = boite.clientWidth; h = boite.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  toile.width = Math.round(w * dpr); toile.height = Math.round(h * dpr);
  const moiSurPlan = moiMeme(); Object.assign(pres, ouvrir(points, noms, versNord(moiSurPlan.x, moiSurPlan.y), w, h, n => largeurs.get(n)!, (e, n) => surLieu(L, e, n), marge)); permis = champLibre(pres, w, h, marge); Object.assign(tout, cadrer(fond!.bord, w, h, [12, 12, 12, 12])); permisTout = champLibre(tout, w, h, marge); sale = true;
}

// Le passage secret, un autre monde et un manège n'ont pas de carte (leur bouton est caché par index.html et actions/foire.ts)
const interdite = () => ['passage', 'ailleurs', 'manege', 'saut', 'match'].some(c => document.body.classList.contains(c));
/** Les noms et repères à écrire, et leur largeur. */
function composer(): void {
  noms = nomsCarte(L, aTrouve); largeurs.clear(); cotes.clear();
  for (const n of noms) { g.font = plume(n); largeurs.set(n, g.measureText(n.t).width); }
}
// une activité trouvée carte ouverte : elle prend son signe et son nom sur-le-champ
aLaDecouverte.push(() => { if (ouverte) { composer(); sale = true; } });
export function ouvrirCarte(): void {
  if (ouverte || interdite()) return;
  ouverte = true; fond ??= preparer(); g ??= toile.getContext('2d', { alpha: false })!;
  L = lieux(ZONES, z => !net.online || net.niveauZones >= z.proto); const moi = moiMeme(); points = aCadrer(L, versNord(moi.x, moi.y));
  doigts.clear(); vol = null; composer();
  boite.classList.add('on'); bouton.classList.add('on'); mesurer(); vue = pres; serre = false; dire();
  // rouverte dans la même image, l'ancienne boucle attend encore
  cancelAnimationFrame(boucle); boucle = requestAnimationFrame(image);
}
export function fermerCarte(): void {
  if (!ouverte) return;
  ouverte = false; doigts.clear(); vol = null; for (const f of aLaFermeture) f(); boite.classList.remove('on'); bouton.classList.remove('on');
  toile.width = toile.height = 1; pions.replaceChildren(); autres.clear(); moi = null; marque = null;
}
// un écran tourné garde le centre et l'échelle choisis au doigt ; sinon il recadre la même échelle
addEventListener('resize', () => { if (ouverte) { mesurer(); vue = vol?.b ?? vue; vol = null; dire(); } });
/** T721 (jeu/teleport.ts) : ce qu'il y a sous un point de l'écran, au nord vrai, et le même en pixels depuis l'origine de la carte. */
export const planSous = (sx: number, sy: number) => ouverte ? { e: (sx - ox) / vue.k, n: (oy - sy) / vue.k, x: sx - ox, y: sy - oy, k: vue.k, L, poses } : null;
/** Les doigts posés ne déplacent plus rien. */
export const lacherDoigts = (): void => { doigts.clear(); };
export const aLaFermeture: (() => void)[] = [];
/** L'épingle du lieu visé (est, nord), ou rien. */
export function marquer(p: Pt | null): void {
  marque?.pion.e.remove(); marque = null;
  if (p && ouverte) marque = { p, pion: pion('<svg viewBox="0 0 24 32"><path d="M12 31C12 31 2 18 2 11a10 10 0 0 1 20 0c0 7-10 20-10 20z"/><circle cx="12" cy="11" r="3.5"/></svg>') };
  marque?.pion.e.classList.add('cible');
}
let marque: { p: Pt; pion: Pion } | null = null;
export const basculerCarte = (): void => { if (ouverte) fermerCarte(); else ouvrirCarte(); };
/** Crochet de test : la vue, les noms posés, et le point d'écran d'un point du jeu. */
export const etatCarte = () => ({ ouverte, vue: { ...vue }, poses, ecran: (x: number, y: number) => ecran(versNord(x, y)) });

const loin = () => (vol ? vol.b === tout : serrer(vue.k, pres.k, tout.k, serre));
function dire(): void { const titre = loin() ? t('lieux') : t('toutParis'); if (ville.textContent !== titre) ville.textContent = titre; }
// l'obélisque à l'écran, à la dernière image
let ox = 0, oy = 0;
const ecran = ([e, n]: Pt): Pt => [ox + e * vue.k, oy - n * vue.k];

function image(t: number): void {
  if (!ouverte) return;
  if (interdite()) { fermerCarte(); return; }
  boucle = requestAnimationFrame(image);
  if (vol) {
    vol.t ||= t; const s = Math.min(1, (t - vol.t) / DUREE); vue = entre(vol.a, vol.b, s * s * (3 - 2 * s)); sale = true;
    if (s === 1) { vue = vol.b; vol = null; dire(); }
  }
  placerPions();
  // ma flèche ou un joueur a bougé de 4 px : les repères et les noms lui refont de la place
  if (sale || gens.some(([x, y], i) => !vus[i] || hypot(x - vus[i][0], y - vus[i][1]) > 4)) { sale = false; dessiner(); }
}

let poses: Pose[] = [], gens: number[][] = [], vus = gens;
function dessiner(): void {
  const f = fond!, k = vue.k, m = 1 / k, champ = (c: string, p: Path2D, r?: CanvasFillRule) => { g.fillStyle = c; g.fill(p, r ?? 'nonzero'); };
  const trait = (c: string, l: number, p: Path2D) => { g.strokeStyle = c; g.lineWidth = l; g.stroke(p); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#a59fa3'; g.fillRect(0, 0, toile.width, toile.height);
  g.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr); g.lineJoin = g.lineCap = 'round';
  // Paris, en gris
  champ('#d8d4d2', f.contour); champ('#c2c8bd', f.verts);
  trait('#eceae7', Math.max(1.3 * m, 16), f.avenues);
  const pate = Math.min(1, Math.max(0, (k - 0.055) / 0.06)); if (pate > 0) { g.globalAlpha = pate; champ('#c4bebe', f.ilots); g.globalAlpha = 1; }
  champ('#a3b0bb', f.eau, 'evenodd'); trait('#a3b0bb', m, f.eau); trait('#857e84', 1.5 * m, f.contour);
  // là où l'on peut aller : un seul contour autour de l'ensemble, puis chaque lieu
  const sols = L.map(l => trace(l.boites.map(coins)));
  L.forEach((l, i) => { if (!l.ouvert) trait('#857e84', 1.5 * m, sols[i]); });
  for (const [c, l] of [['rgba(233,181,72,.5)', 11], [ENCRE, 4.6], ['#ffd98a', 1.6]] as const) L.forEach((o, i) => { if (o.ouvert) trait(o.jardin && l < 2 ? '#93c476' : c, l * m, sols[i]); });
  L.forEach((l, i) => {
    champ(!l.ouvert ? '#cdc8c6' : l.jardin ? '#93c476' : '#ffd98a', sols[i]);
    if (!l.ouvert) return;
    for (const [q, x, y, a, b, r] of l.dessin) {
      if (q === 'eau') { const [e, n] = versNord(x, y); g.beginPath(); g.arc(e, -n, a, 0, 7); g.fillStyle = '#5fb0d3'; g.fill(); continue; }
      champ(q === 'bati' ? '#d99a5b' : q === 'allee' ? '#f6e3b4' : '#b7dd8d', trace([coins([x, y, a, b, r ?? 0])]));
    }
  });
  g.save(); g.clip(sols[0]); champ('#fff1cd', f.place); g.restore();
  for (const [x, y, r] of OSM_FOUNTAINS) { const [e, n] = versNord(x, y); g.beginPath(); g.arc(e, -n, r, 0, 7); g.fillStyle = '#5fb0d3'; g.fill(); }
  g.beginPath(); g.arc(0, 0, Math.max(3, 1.6 * m), 0, 7); g.fillStyle = ENCRE; g.fill();
  // noms et repères, en pixels
  g.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr); g.textBaseline = 'middle';
  serre = serrer(k, pres.k, tout.k, serre); vus = gens;
  poses = placer(noms, vue, n => largeurs.get(n)!, cotes, (e, n) => surLieu(L, e, n), gens, serre, serre ? permisTout : permis);
  g.beginPath(); for (const p of poses) if (p.r || p.c > 8 || (serre && !p.nom.gris)) {
    const x = p.nom.p[0] * k, y = -p.nom.p[1] * k;
    // vers un nom, le trait arrive sur son flanc, ou au-dessus et au-dessous quand le point est en face
    const [X, Y] = p.r ?? (x > p.x && x < p.x + p.w ? [x, p.y + (y > p.y ? 9 : -9)] : [p.x > x ? p.x - 3 : p.x + p.w + 3, p.y]);
    g.moveTo(x, y); g.arc(x, y, 1.2, 0, 7); g.lineTo(X, Y);
    // T721 : le nom d'une entrée écarté de son rond y est relié
    if (p.r && p.c > 8 && p.w) { g.moveTo(X, Y); g.lineTo(p.x > X ? p.x - 3 : p.x + p.w + 3, p.y); }
  }
  g.lineWidth = 3.6; g.strokeStyle = PAPIER; g.stroke(); g.lineWidth = 1.4; g.strokeStyle = ENCRE; g.stroke();
  for (const p of poses) {
    if (p.r) {
      const [x, y] = p.r;
      g.beginPath(); g.arc(x, y, ROND, 0, 7); g.fillStyle = (p.nom.t && TEINTES[p.nom.signe!]) || ENCRE; g.fill(); g.lineWidth = 1.5; g.strokeStyle = PAPIER; g.stroke();
      g.save(); g.translate(x - 7, y - 7); g.scale(14 / 24, 14 / 24); g.lineWidth = 2.2; g.stroke(f.signes[p.nom.t ? p.nom.signe! : '?']); g.restore();
    }
    if (p.c < 0) continue;
    g.font = plume(p.nom); g.lineWidth = p.nom.gris ? 2.5 : 4; g.strokeStyle = p.nom.gris ? 'rgba(222,218,215,.85)' : PAPIER; g.strokeText(p.nom.t, p.x, p.y);
    g.fillStyle = p.nom.gris ? '#6b646b' : ENCRE; g.fillText(p.nom.t, p.x, p.y);
  }
}

// Ma flèche et les autres joueurs : des éléments, déplacés sans rien repeindre
interface Pion { e: HTMLElement; t: string }
const moiMeme = () => (mode === 'car' ? cars[driving].s : walker);
let moi: Pion | null = null; const autres = new Map<number, Pion>();
function pion(html: string): Pion { const e = document.createElement('i'); e.innerHTML = html; pions.append(e); return { e, t: '' }; }
function poser(p: Pion, [sx, sy]: Pt, a = ''): void {
  const t = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)${a}`;
  if (t !== p.t) p.e.style.transform = p.t = t;
}
function placerPions(): void {
  ox = w / 2 - vue.e * vue.k; oy = h / 2 + vue.n * vue.k;
  const s = moiMeme(), m = ecran(versNord(s.x, s.y)), eux = ecarter(m, remotes.map(r => ecran(versNord(r.x, r.y))));
  // les mêmes en pixels depuis l'origine de la carte, comme `placer`
  gens = [m, ...eux].map(([x, y], i) => [x - ox, y - oy, i ? PASTILLE : FLECHE]);
  for (const [i, r] of remotes.entries()) {
    let p = autres.get(r.id); const info = net.roster.get(r.id);
    if (!p) { p = pion('<b></b><span></span>'); pions.prepend(p.e); autres.set(r.id, p); }
    const n = p.e.lastElementChild!, nom = info?.name ?? '', c = `#${(info?.color ?? 0xffffff).toString(16).padStart(6, '0')}`;
    if (n.textContent !== nom) { n.textContent = nom; (p.e.firstElementChild as HTMLElement).style.background = c; }
    // tout près de ma flèche, son nom s'écrit du côté opposé
    const cote = p.e.className, dx = eux[i][0] - m[0], pres = hypot(dx, eux[i][1] - m[1]) < (cote ? 44 : 38), va = pres ? dx < (cote === 'g' ? 3 : -3) ? 'g' : 'd' : '';
    if (va !== cote) p.e.className = va;
    // son nom, pris pour un rond : aucun repère dessous
    gens.push([eux[i][0] - ox + (va ? va < 'g' ? 30 : -30 : 0), eux[i][1] - oy + (va ? 0 : 16), 18]);
    poser(p, eux[i]);
  }
  for (const [id, p] of autres) if (!remotes.some(r => r.id === id)) { p.e.remove(); autres.delete(id); }
  if (marque) poser(marque.pion, ecran(marque.p));
  moi ??= pion('<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15"/><path d="M17 4.5 26 26l-9-4.5L8 26z"/></svg>');
  poser(moi, m, ` rotate(${versAngle(s.h).toFixed(0)}deg)`);
}

// Gestes : un doigt déplace, deux doigts pincent. La carte est au-dessus des zones du joystick et du regard, qui ne reçoivent rien.
function borner(): void {
  vue.e = Math.max(-7200, Math.min(10800, vue.e)); vue.n = Math.max(-5500, Math.min(4200, vue.n)); sale = true; dire();
}
const milieu = (): [number, number, number] => { const [a, b = a] = doigts.values(); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hypot(a[0] - b[0], a[1] - b[1])]; };
boite.addEventListener('pointerdown', ev => {
  ev.preventDefault(); if ((ev.target as Element).closest('button') || doigts.size > 1) return;
  boite.setPointerCapture(ev.pointerId); doigts.set(ev.pointerId, [ev.clientX, ev.clientY]); vol = null; vue = { ...vue };
});
boite.addEventListener('pointermove', ev => {
  if (!doigts.has(ev.pointerId)) return;
  const [x0, y0, d0] = milieu(); doigts.set(ev.pointerId, [ev.clientX, ev.clientY]); const [x1, y1, d1] = milieu();
  const e = vue.e + (x0 - w / 2) / vue.k, n = vue.n - (y0 - h / 2) / vue.k;   // ce point du plan reste sous les doigts
  if (d0 > 8 && d1 > 8) vue.k = Math.max(tout.k * 0.9, Math.min(2.4, vue.k * d1 / d0));
  vue.e = e - (x1 - w / 2) / vue.k; vue.n = n + (y1 - h / 2) / vue.k; borner();
});
const lever = (ev: PointerEvent) => { doigts.delete(ev.pointerId); };
boite.addEventListener('pointerup', lever); boite.addEventListener('pointercancel', lever); boite.addEventListener('lostpointercapture', lever);
export const touche = (e: HTMLElement, f: () => void) => {
  e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); f(); });
  // pas de « click » de rattrapage sur ce que la carte découvre en se fermant
  e.addEventListener('touchend', ev => ev.preventDefault(), { passive: false });
};
touche(bouton, basculerCarte); touche(el('carteFin'), fermerCarte);
touche(ville, () => {
  // « Réduire les animations » : le vol est déjà fini à l'image suivante
  vol = { a: { ...vue }, b: loin() ? pres : tout, t: matchMedia('(prefers-reduced-motion:reduce)').matches ? -1e9 : 0 }; dire();
});
