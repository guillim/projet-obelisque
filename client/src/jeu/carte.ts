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
import { REPERES } from './carte-data';
import { BORDS, cadrer, coins, corps, decoder, entre, lieux, placer, ROND, SIGNES, surLieu, versAngle, versNord, type Lieu, type Nom, type Pose, type Pt, type Vue } from './carte-plan';

const boite = el('carte'), toile = boite.querySelector('canvas')!, pions = el('pions'), bouton = el('plan'), ville = el('carteVille');
const ENCRE = '#2a2233', PAPIER = '#fff6e2', DUREE = 480;
interface Fond { contour: Path2D; eau: Path2D; verts: Path2D; avenues: Path2D; ilots: Path2D; place: Path2D; signes: Record<string, Path2D>; bord: Pt[]; police: string }
let fond: Fond | null = null, ouverte = false, sale = false;
let L: Lieu[] = [], noms: Nom[] = [], points: Pt[] = [];
let g: CanvasRenderingContext2D, w = 0, h = 0, dpr = 1;
let vue: Vue = { e: 0, n: 0, k: 1 }, pres = vue, tout = vue, vol: { a: Vue; b: Vue; t: number } | null = null;
const largeurs = new Map<Nom, number>(), cotes = new Map<Nom, number>(), doigts = new Map<number, Pt>();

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
    signes: Object.fromEntries(Object.entries(SIGNES).map(([s, d]) => [s, new Path2D(d)])),
    bord: contour.flat(), police: getComputedStyle(document.body).fontFamily,
  };
}
const plume = (n: Nom) => `${n.gris ? 600 : 700} ${corps(n)}px ${fond!.police}`;
function mesurer(): void {
  // les encoches : le remplissage de #pions les porte (index.html)
  const s = getComputedStyle(pions), marge = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
  w = boite.clientWidth; h = boite.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  toile.width = Math.round(w * dpr); toile.height = Math.round(h * dpr);
  pres = cadrer(points, w, h, BORDS.map((b, i) => b + marge[i])); tout = cadrer(fond!.bord, w, h, [12, 12, 12, 12]); sale = true;
}

// Le passage secret, un autre monde et un manège n'ont pas de carte (leur bouton est caché par index.html et actions/foire.ts)
const interdite = () => ['passage', 'ailleurs', 'manege'].some(c => document.body.classList.contains(c));
export function ouvrirCarte(): void {
  if (ouverte || interdite()) return;
  ouverte = true; fond ??= preparer(); g ??= toile.getContext('2d', { alpha: false })!;
  L = lieux(ZONES, z => !net.online || net.niveauZones >= z.proto); points = L.flatMap(l => (l.ouvert ? l.boites.flatMap(coins) : []));
  const des = (f: (n: Nom, i: number) => boolean) => L.flatMap(l => l.noms.filter(f).map(n => ({ ...n, gris: !l.ouvert })));
  noms = [...des((n, i) => !n.signe && i === 0), ...des((n, i) => !n.signe && i > 0), ...des(n => !!n.signe), ...REPERES.map(([t, e, n]): Nom => ({ t, p: [e, n], demi: 0, gris: true }))];
  largeurs.clear(); cotes.clear(); doigts.clear(); vol = null;
  for (const n of noms) { g.font = plume(n); largeurs.set(n, g.measureText(n.t).width); }
  boite.classList.add('on'); bouton.classList.add('on'); mesurer(); vue = pres; dire();
  requestAnimationFrame(image);
}
export function fermerCarte(): void {
  if (!ouverte) return;
  ouverte = false; doigts.clear(); vol = null; boite.classList.remove('on'); bouton.classList.remove('on');
  toile.width = toile.height = 1; pions.replaceChildren(); autres.clear(); moi = null;
}
addEventListener('resize', () => { if (ouverte) { mesurer(); vue = pres; vol = null; dire(); } });
export const basculerCarte = (): void => { if (ouverte) fermerCarte(); else ouvrirCarte(); };
/** Crochet de test : la vue, et le point d'écran d'un point du jeu. */
export const etatCarte = () => ({ ouverte, vue: { ...vue }, noms: poses.map(p => p.nom.t + (p.c < 0 ? '*' : '')), ecran: (x: number, y: number) => ecran(versNord(x, y)), pions: pions.childElementCount });

const loin = () => (vol ? vol.b === tout : vue.k < Math.sqrt(pres.k * tout.k));
function dire(): void { const t = loin() ? 'LES LIEUX' : 'TOUT PARIS'; if (ville.textContent !== t) ville.textContent = t; }
const ecran = ([e, n]: Pt): Pt => [w / 2 + (e - vue.e) * vue.k, h / 2 - (n - vue.n) * vue.k];

function image(t: number): void {
  if (!ouverte) return;
  if (interdite()) { fermerCarte(); return; }
  requestAnimationFrame(image);
  if (vol) {
    vol.t ||= t; const s = Math.min(1, (t - vol.t) / DUREE); vue = entre(vol.a, vol.b, s * s * (3 - 2 * s)); sale = true;
    if (s === 1) { vol = null; dire(); }
  }
  if (sale) { sale = false; dessiner(); }
  placerPions();
}

let poses: Pose[] = [];
function dessiner(): void {
  const f = fond!, k = vue.k, m = 1 / k, champ = (c: string, p: Path2D, r?: CanvasFillRule) => { g.fillStyle = c; g.fill(p, r ?? 'nonzero'); };
  const trait = (c: string, l: number, p: Path2D) => { g.strokeStyle = c; g.lineWidth = l; g.stroke(p); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#a59fa3'; g.fillRect(0, 0, toile.width, toile.height);
  g.setTransform(k * dpr, 0, 0, k * dpr, (w / 2 - vue.e * k) * dpr, (h / 2 + vue.n * k) * dpr); g.lineJoin = g.lineCap = 'round';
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
  g.setTransform(dpr, 0, 0, dpr, (w / 2 - vue.e * k) * dpr, (h / 2 + vue.n * k) * dpr); g.textBaseline = 'middle';
  const s = moiMeme(), [me, mn] = versNord(s.x, s.y);
  poses = placer(noms, vue, n => largeurs.get(n)!, cotes, (e, n) => hypot(e - me, n - mn) * k < 16 || surLieu(L, e, n));
  for (const p of poses) {
    const s = p.nom.signe;
    if (s) {
      const x = p.nom.p[0] * k, y = -p.nom.p[1] * k;
      g.beginPath(); g.arc(x, y, ROND, 0, 7); g.fillStyle = ENCRE; g.fill(); g.lineWidth = 1.5; g.strokeStyle = PAPIER; g.stroke();
      g.save(); g.translate(x - 7, y - 7); g.scale(14 / 24, 14 / 24); g.lineWidth = 2.2; g.stroke(f.signes[s]); g.restore();
    }
    if (p.c < 0) continue;
    g.font = plume(p.nom); g.lineWidth = p.nom.gris ? 2.5 : 4; g.strokeStyle = p.nom.gris ? 'rgba(222,218,215,.85)' : PAPIER; g.strokeText(p.nom.t, p.x, p.y);
    g.fillStyle = p.nom.gris ? '#6b646b' : ENCRE; g.fillText(p.nom.t, p.x, p.y);
  }
}

// Ma flèche et les autres joueurs : des éléments, déplacés sans rien repeindre
interface Pion { e: HTMLElement; t: string; vu: boolean }
const moiMeme = () => (mode === 'car' ? cars[driving].s : walker);
let moi: Pion | null = null; const autres = new Map<number, Pion>();
function pion(html: string): Pion { const e = document.createElement('i'); e.innerHTML = html; pions.append(e); return { e, t: '', vu: true }; }
function poser(p: Pion, x: number, y: number, a = ''): void {
  const [sx, sy] = ecran(versNord(x, y)), t = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)${a}`;
  if (t !== p.t) p.e.style.transform = p.t = t;
}
function placerPions(): void {
  for (const p of autres.values()) p.vu = false;
  for (const r of remotes) {
    let p = autres.get(r.id); const info = net.roster.get(r.id);
    if (!p) { p = pion('<b></b><span></span>'); pions.prepend(p.e); autres.set(r.id, p); }
    p.vu = true; const n = p.e.lastElementChild!, c = `#${(info?.color ?? 0xffffff).toString(16).padStart(6, '0')}`;
    if (n.textContent !== (info?.name ?? '')) { n.textContent = info?.name ?? ''; (p.e.firstElementChild as HTMLElement).style.background = c; }
    poser(p, r.x, r.y);
  }
  for (const [id, p] of autres) if (!p.vu) { p.e.remove(); autres.delete(id); }
  moi ??= pion('<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15"/><path d="M17 4.5 26 26l-9-4.5L8 26z"/></svg>');
  const s = moiMeme(); poser(moi, s.x, s.y, ` rotate(${versAngle(s.h).toFixed(0)}deg)`);
}

// Gestes : un doigt déplace, deux doigts pincent. La carte est au-dessus des zones du joystick et du regard, qui ne reçoivent rien.
function borner(): void {
  vue.k = Math.max(tout.k * 0.9, Math.min(2.4, vue.k)); vue.e = Math.max(-7200, Math.min(10800, vue.e)); vue.n = Math.max(-5500, Math.min(4200, vue.n)); sale = true; dire();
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
const touche = (e: HTMLElement, f: () => void) => {
  e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); f(); });
  // pas de « click » de rattrapage sur ce que la carte découvre en se fermant
  e.addEventListener('touchend', ev => ev.preventDefault(), { passive: false });
};
touche(bouton, basculerCarte); touche(el('carteFin'), fermerCarte);
touche(ville, () => { vol = { a: { ...vue }, b: loin() ? pres : tout, t: 0 }; dire(); });
