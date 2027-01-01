// Carte du joueur (T471), sans page ni canevas : le fond décodé, les lieux lus dans le catalogue, le cadre et la place des noms.
// Repère de la carte : mètres autour de l'obélisque, e vers l'est, n vers le nord vrai (le jeu est tourné de ROT_DEG). Le dessin et
// les gestes : carte.ts. Un lieu ajouté au catalogue arrive ici tout seul ; rien n'y nomme une zone.
import { PLACE, type BoiteCat, type ZoneCat } from '@shared/zones';
import { ROT_DEG } from '@shared/map-data';
import { STAGE } from '@shared/concert';
import { TRUCK } from '@shared/camion';
import { LOOP } from '@shared/looping';
import { ARRET, COURSE, devantPorte, GIVREE, PIGEON, SECRETE, TOUTES_CABINES } from '@shared/passage';
import { nouveauGrimpeur, piedVoie, VOIES, FACES } from '@shared/arc';
import { hypot } from '@shared/maths';
import { SITE } from '@shared/match-types';
import { ALPHABET, FOND, REPERES } from './carte-data';
import { estActivite } from './activites';

export type Pt = [number, number];
const ROT = ROT_DEG * Math.PI / 180, CR = Math.cos(ROT), SR = Math.sin(ROT);
/** Point du jeu → est, nord. */
export const versNord = (x: number, y: number): Pt => [x * CR + y * SR, y * CR - x * SR];
/** Cap du jeu (0 = est du jeu, sens direct) → angle CSS (degrés, sens horaire) d'une flèche dessinée vers le haut. */
export const versAngle = (h: number): number => 90 - (h - ROT) * 180 / Math.PI;

/** Formes d'une couche du fond (écrites par tools/map/carte.py, `encoder`). */
export function decoder(nom: string): Pt[][] {
  const [pas, t] = FOND[nom], out: Pt[][] = []; let i = 0, x = 0, y = 0;
  const nombre = (): number => {
    let v = 0, c = ALPHABET.indexOf(t[i++]);
    while (c >= 43) { v = v * 43 + c - 42; c = ALPHABET.indexOf(t[i++]); }
    v = v * 43 + c; return v & 1 ? -(v + 1) / 2 : v / 2;
  };
  while (i < t.length) { const f: Pt[] = []; for (let n = nombre(); n > 0; n--) { x += nombre(); y += nombre(); f.push([x * pas, y * pas]); } out.push(f); }
  return out;
}

/** Les quatre coins d'une boîte du catalogue, au nord vrai. */
export function coins([x, y, w, h, a = 0]: readonly number[]): Pt[] {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => versNord(x + u * c - v * s, y + u * s + v * c));
}
function dansBoite([bx, by, w, h, a = 0]: readonly number[], x: number, y: number): boolean {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
  return Math.abs((x - bx) * c + (y - by) * s) <= w && Math.abs((y - by) * c - (x - bx) * s) <= h;
}
/** T721 (owner, 28 déc.) : les entrées secrètes montrées sur la carte, chacune devant SA porte ; leur nom ne s'écrit qu'une fois trouvées (T1289). Rien d'autre du secret n'y est. */
export const ENTREES = [['playa', 'Concorde Playa', SECRETE], ['patin', 'Concorde on Ice', GIVREE], ['course', 'Grand Prix', COURSE], ['pigeon', 'Pigeon parisien', PIGEON]] as const;
/** T1400 (propriétaire) : le Parc des Princes, à sa vraie place (est, nord), toujours montré et nommé ; un simple toucher propose le match. Aucun lieu
 *  n'y est : on arrive sur la pelouse du match (`SITE`). */
export const PARC: Nom = { t: 'Parc des Princes', p: [-4990, -2677], demi: 0, signe: 'parc', tenu: true };
export const porteDe = (signe: string): { x: number; y: number; h: number } | null => {
  if (signe === PARC.signe) return { x: SITE.x, y: SITE.y, h: 0 };
  // T1289 : l'Arc n'a pas de porte ; on arrive au pied d'une voie de la face des Champs-Élysées, face au mur
  if (signe === 'parachute') { const p = { x: 0, y: 0 }, f = FACES[VOIES[0].face]; piedVoie(nouveauGrimpeur(0, 0, 0), p); return { ...p, h: Math.atan2(-f.ny, -f.nx) }; }
  const e = ENTREES.find(q => q[0] === signe); if (!e) return null;
  const c = TOUTES_CABINES[e[2]]; return { ...devantPorte(c, ARRET), h: c.h + Math.PI };
};
/** Teinte du rond d'un repère (les autres : encre). */
export const TEINTES: Record<string, string> = { playa: '#c2491d', patin: '#1f6fb5', course: '#b3262a', parachute: '#6d3fa0', pigeon: '#5a6d8c', parc: '#1c7a3e' };
/** T1289 : ce que porte le rond d'une activité pas encore trouvée, à l'encre et sans nom. */
export const INCONNU = 'M8 8.5a4 4 0 1 1 6 3.5c-1.4.8-2 1.6-2 3.5M12 20v.5';
/** Signes des repères : tracés sur une grille de 24, comme jeu/icones.ts. */
export const SIGNES: Record<string, string> = {
  concert: 'M9 17V6l9-2v11M9 9l9-2M4.5 17a2.25 2.25 0 1 0 4.5 0 2.25 2.25 0 1 0-4.5 0M13.5 15a2.25 2.25 0 1 0 4.5 0 2.25 2.25 0 1 0-4.5 0',
  crepes: 'M3 9h12v8H3zM15 11.5h3.5l2.5 3V17h-6M3 9l1-3h10l1 3M5 17a2 2 0 1 0 4 0M14.5 17a2 2 0 1 0 4 0',
  roue: 'M5 11a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 4v14M5 11h14M7 6l10 10M17 6 7 16M12 11l-4 10M12 11l4 10',
  arc: 'M3.5 20V7h17v13M3.5 10h17M9 20v-5a3 3 0 0 1 6 0v5M3.5 20H9M15 20h5.5M9.5 7V4.5h5V7',
  pyramide: 'M12 4 2.5 19.5h19zM7.25 11.75 12 19.5l4.75-7.75zM12 4v7.75',
  gare: 'M7 3.5h10a2 2 0 0 1 2 2v9a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 14.5v-9a2 2 0 0 1 2-2zM5 11h14M8.5 14h.1M15.5 14h.1M8.5 17 6 21M15.5 17l2.5 4',
  boucle: 'M2.5 19h19M12 19a7 7 0 1 1 5-2.2M12 19c4 0 6.5-.5 9-3',
  playa: 'M12 21c0-5 0-8 1-11M13 10C10 6 6 7 4 10M13 10c-1-5-5-6-7-5M13 10c2-4 5-5 7-3M13 10c3-1 6 1 6 4M5 21h14',
  patin: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5',
  course: 'M6 21V3M6 4h13l-3 4.5 3 4.5H6M10.3 4v9M14.6 4v9M6 8.5h10',
  pigeon: 'M17.2 7.2a3 3 0 0 0-5.8 1.1c0 2.7-2.9 3.7-5.4 5.7L2.5 17l6 .6c5.5 0 9-3.1 8.9-8.1zM17.2 7.2l3.3 1.4-3.1.9M14.6 7v.1M11 17.4V21M14 16.2V21M9.5 21h6',
  parc: 'M3 5.5h18v13H3zM12 5.5v13M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 9h3v6H3M21 9h-3v6h3',
  parachute: 'M3 11a9 8 0 0 1 18 0q-3-2.5-6 0q-3-2.5-6 0q-3-2.5-6 0zM3 11l9 7 9-7M10.5 19.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
};
export interface Lieu { boites: BoiteCat[]; jardin: boolean; ouvert: boolean; /** T1241 : lieu sans rue, loin des autres. */ seul?: boolean; noms: Nom[]; dessin: [string, ...number[]][] }
/** Nom ou repère à écrire : p, son point ; demi, la demi-largeur (m) de ce qui l'entoure (assez grand : le nom s'écrit dessus). */
export interface Nom { t: string; p: Pt; demi: number; signe?: string; gris?: boolean; /** T721 : ce repère a toujours son nom, au besoin au bout d'un trait. */ tenu?: boolean }

/** La place, puis chaque zone du catalogue. `ouvre` : faux pour une zone que ce serveur ne connaît pas encore (elle reste grise). */
export function lieux(zones: readonly ZoneCat[], ouvre: (z: ZoneCat) => boolean = () => true): Lieu[] {
  const nom = (boites: BoiteCat[]) => ([t, x, y]: [string, number, number]): Nom => {
    return { t, p: versNord(x, y), demi: Math.max(0, ...boites.filter(b => dansBoite(b, x, y)).map(b => Math.min(b[2], b[3]))) };
  };
  const signe = ([s, t, x, y]: [string, string, number, number]): Nom => ({ t, p: versNord(x, y), demi: 0, signe: s });
  const place: BoiteCat[] = [[0, 0, PLACE.halfW, PLACE.halfH]];
  return [{ boites: place, jardin: false, ouvert: true, dessin: [], noms: [nom(place)(['Place de la Concorde', 0, 0]),
    signe(['concert', 'Concert', STAGE.x, STAGE.y]), signe(['crepes', 'Crêpes', TRUCK.x, TRUCK.y]), signe(['boucle', 'Loopings', LOOP.x, LOOP.y]),
    ...ENTREES.map(([s, t]) => { const p = porteDe(s)!; return { ...signe([s, t, p.x, p.y]), tenu: true }; })] },
  ...zones.map(z => ({ boites: z.aire, jardin: !!z.carte.jardin, ouvert: ouvre(z), seul: z.sansRue, dessin: z.carte.dessin ?? [], noms: [...z.carte.noms.map(nom(z.aire)), ...(z.carte.reperes ?? []).map(signe)] }))];
}

/** T1289 : ce que la carte écrit, dans l'ordre de `placer` : noms des lieux, repères, grands repères gris. Une activité pas trouvée perd son
 *  nom (et n'est plus `tenu`) ; dans un lieu fermé elle n'est pas montrée. Celle d'un lieu du catalogue passe après tous les repères :
 *  son rond n'en déplace aucun. */
export function nomsCarte(L: readonly Lieu[], trouve: (signe: string) => boolean): Nom[] {
  const des = (f: (n: Nom, i: number) => boolean) => L.flatMap(l => l.noms.filter(f).map(n => ({ ...n, gris: !l.ouvert })));
  const reperes = des(n => !!n.signe).filter(n => !(n.gris && estActivite(n.signe)))
    .map(n => estActivite(n.signe) && !trouve(n.signe) ? { ...n, t: '', tenu: false } : n);
  const apres = (n: Nom) => n.signe === 'parachute';
  return [...des((n, i) => !n.signe && i === 0), ...des((n, i) => !n.signe && i > 0), ...reperes.filter(n => !apres(n)), ...reperes.filter(apres), { ...PARC },
    ...REPERES.map(([t, e, n]): Nom => ({ t, p: [e, n], demi: 0, gris: true }))];
}

/** Vrai si ce point (est, nord) est dans un de ces lieux. Les boîtes sont rangées par cases de 64 m au premier appel (T694 : l'ouverture
 *  le demande des centaines de milliers de fois, sur plus de 300 boîtes). */
export function surLieu(L: readonly Lieu[], e: number, n: number): boolean {
  const x = e * CR - n * SR, y = e * SR + n * CR, cle = (i: number, j: number) => i * 4096 + j;
  let cases = rangees.get(L);
  if (!cases) {
    rangees.set(L, cases = new Map());
    for (const l of L) for (const b of l.boites) {
      const [bx, by, w, h] = b, r = w + h;
      for (let i = Math.floor((bx - r) / 64); i <= Math.floor((bx + r) / 64); i++) for (let j = Math.floor((by - r) / 64); j <= Math.floor((by + r) / 64); j++) {
        const c = cases.get(cle(i, j)); if (c) c.push(b); else cases.set(cle(i, j), [b]);
      }
    }
  }
  return !!cases.get(cle(Math.floor(x / 64), Math.floor(y / 64)))?.some(b => dansBoite(b, x, y));
}
const rangees = new WeakMap<readonly Lieu[], Map<number, BoiteCat[]>>();

/** Les points que la vue d'ouverture montre : les lieux ouverts reliés entre eux. T1241 : un lieu sans rue, à des kilomètres, écraserait
 *  l'échelle de tous les autres : il n'y entre pas (la carte entière le montre), sauf si j'y suis (`moi`) ; alors il y est seul. */
export function aCadrer(L: readonly Lieu[], moi: Pt): Pt[] {
  const ici = L.find(l => l.ouvert && l.seul && surLieu([l], ...moi));
  return (ici ? [ici] : L.filter(l => l.ouvert && !l.seul)).flatMap(l => l.boites.flatMap(coins));
}

/** Vue : centre (est, nord) et échelle k (pixels par mètre). */
export interface Vue { e: number; n: number; k: number }
/** Ce que les boutons et la légende couvrent en haut, à droite, en bas et à gauche du cadre d'ouverture (px, encoches en plus) ; puis (T688)
 *  ce que la légende prend encore à droite et en bas, laissé libre seulement s'il reste de la place : les noms du Louvre passaient dessous. */
export const BORDS = [22, 60, 54, 60, 92, 16];
/** La vue la plus proche qui montre tous ces points dans l'écran, `bords` [haut, droite, bas, gauche] (px) gardés libres. */
export function cadrer(pts: readonly Pt[], w: number, h: number, [ht, dr, ba, ga, lx = 0, ly = 0]: readonly number[]): Vue {
  let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity;
  for (const [e, n] of pts) { e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
  const k = Math.min((w - ga - dr) / (e1 - e0), (h - ht - ba) / (n1 - n0));
  // T688 : `lx`, `ly` élargissent le bord droit et le bas tant que l'échelle n'y perd rien
  const jx = Math.min(lx, w - ga - dr - (e1 - e0) * k), jy = Math.min(ly, h - ht - ba - (n1 - n0) * k);
  return { e: (e0 + e1) / 2 + (dr + jx - ga) / 2 / k, n: (n0 + n1) / 2 + (ht - ba - jy) / 2 / k, k };
}
/** La vue d'ouverture (T694) : tous les lieux ouverts (`pts`) quand leurs noms tiennent ; sinon de plus en plus près, centrée sur
 *  `moi` sans sortir du plan, jusqu'à ce que chaque nom dont le point est à l'écran y tienne (un peut manquer sous 340 px de haut).
 *  Les autres noms s'atteignent en faisant glisser. Jusqu'à sept fois plus près (T789, T824 : quatre puis six ne suffisaient plus, chaque lieu au bout du plan baisse l'échelle de départ). */
export function ouvrir(pts: readonly Pt[], noms: readonly Nom[], moi: Pt, w: number, h: number, large: (n: Nom) => number, gene: (e: number, n: number) => boolean, marge: readonly number[] = [0, 0, 0, 0]): Vue {
  const bords = BORDS.map((b, i) => b + (marge[i] ?? 0)), tout = cadrer(pts, w, h, bords), [ht, dr, ba, ga] = bords;
  const bornes = [0, 1].map(i => [Math.min(...pts.map(p => p[i])), Math.max(...pts.map(p => p[i]))]);
  // centre de la partie libre de l'écran : sur moi, arrêté au bord du plan
  const centre = (i: number, large_: number) => { const [a, b] = bornes[i]; return large_ >= b - a ? (a + b) / 2 : Math.max(a + large_ / 2, Math.min(b - large_ / 2, moi[i])); };
  let v = tout;
  for (let k = tout.k; k < tout.k * 7; k *= 1.08) {
    if (k > tout.k) v = { e: centre(0, (w - ga - dr) / k) + (dr - ga) / 2 / k, n: centre(1, (h - ht - ba) / k) + (ht - ba) / 2 / k, k };
    const champ = champLibre(v, w, h, marge), P = placer(noms, v, large, new Map(), gene, [[moi[0] * k, -moi[1] * k, FLECHE]], false, champ);
    const poses = new Set(P.filter(p => p.c !== ANNEAU).map(p => p.nom));   // un nom rejeté par les anneaux (T669) ne tient pas : le cadre serre encore
    if (noms.filter(n => !n.signe && !n.gris && dansChamp(champ, n.p) && !poses.has(n)).length <= (h < 340 ? 1 : 0)) break;
  }
  return v;
}
/** Vrai si ce point (est, nord) est dans l'écran d'ouverture. */
export const dansChamp = ([[a, b, c, d]]: readonly number[][], [e, n]: Pt): boolean => e >= a && e <= c && n >= b && n <= d;
/** Entre deux vues (s de 0 à 1) : l'échelle va d'un facteur constant, et le point commun aux deux ne bouge pas à l'écran. */
export function entre(a: Vue, b: Vue, s: number): Vue {
  const k = a.k * (b.k / a.k) ** s, q = Math.abs(b.k / a.k - 1) < 1e-3 ? s : (1 - a.k / k) / (1 - a.k / b.k);
  return { e: a.e + (b.e - a.e) * q, n: a.n + (b.n - a.n) * q, k };
}

/** Où peut s'écrire le nom d'un lieu de l'écran d'ouverture (T688, T694) : cet écran [est, nord, est, nord], puis ce qu'y couvrent le bouton de la carte, celui qui ferme
 *  et la légende (index.html ; `marge` : les encoches, haut, droite, bas, gauche). En mètres, donc fixe sur le plan quand on glisse ou pince.
 *  Le plan va de l'Étoile à la cour Carrée : cadré au plus juste, un nom écrit à côté de son lieu sortait de l'écran ou passait sous un bouton. */
export function champLibre(v: Vue, w: number, h: number, [ht, dr, ba, ga]: readonly number[] = [0, 0, 0, 0]): number[][] {
  const m = ([a, b, c, d]: number[]) => [v.e + (a - w / 2) / v.k, v.n - (d - h / 2) / v.k, v.e + (c - w / 2) / v.k, v.n - (b - h / 2) / v.k];
  return [[1, 1, w - 1, h - 1], [55 + ga, 3 + ht, 105 + ga, 53 + ht], [w - 55 - dr, 5 + ht, w - 9 - dr, 51 + ht], [w - 143 - dr, h - 53 - ba, w - 9 - dr, h - 7 - ba]].map(m);
}
/** x, y, w : le nom (bord gauche, milieu, largeur), c : son côté (-1 : pas écrit). r : le rond d'un repère. Un trait les relie au vrai point. */
export interface Pose { nom: Nom; x: number; y: number; w: number; c: number; r?: Pt }
/** Taille (px) d'un texte de la carte ; rayons d'un repère, de ma flèche et de la pastille d'un joueur (index.html). */
export const corps = (n: Nom): number => n.gris || n.signe ? 11 : 13;
export const ROND = 10, FLECHE = 14, PASTILLE = 6;
/** Anneaux (de 13 px) essayés pour un nom écarté au bout d'un trait. */
const LOIN = 9;
/** Le côté d'un nom posé par ces anneaux (T669) ; 0 à 10 : `nommer`. */
const ANNEAU = 11;
/** Écart de plus, en pixels, d'un nom de lieu rejeté au bout d'un trait (côtés 9, à droite, et 10, à gauche). */
const ECART = 20;
/** Les colonnes de `serre` : à mi-chemin des deux échelles, avec une marge pour qu'un doigt qui tremble n'y bascule pas. */
export const serrer = (k: number, pres: number, tout: number, avant: boolean): boolean => k < Math.sqrt(pres * tout) * (avant ? 1.04 : 0.96);
export type Choix = Map<Nom, { c: number; s: number; t?: number; e?: boolean }>;
/** Place les noms sans qu'ils se touchent, dans l'ordre donné : au milieu s'il y a la place, sinon à droite, à gauche, dessous, dessus ; à défaut plus loin à droite ou à gauche, au bout d'un trait.
 *  Un repère dont le point est pris va à côté, au bout d'un trait. `serre` (tout Paris) : les lieux se touchent, leurs noms se rangent
 *  en deux colonnes, à l'ouest et à l'est, du nord au sud, chacun au bout d'un trait ; pas de repère. `gens` [x, y, rayon] : ma flèche, puis les
 *  autres joueurs ; aucun rond dessous, aucun nom sous ma flèche. x, y : pixels depuis l'origine de la carte (donc inchangés quand on glisse) ; `gene(e, n)` : vrai là où un nom cacherait
 *  un lieu : le côté qui y touche le moins est préféré, et la place d'avant gardée tant qu'elle va (rien ne saute en pinçant).
 *  `champ` (`champLibre`) : le nom d'un lieu de l'écran d'ouverture n'en sort pas et ne passe sous aucun de ses boutons. */
export function placer(noms: readonly Nom[], v: Vue, large: (n: Nom) => number, avant: Choix, gene: (e: number, n: number) => boolean, gens: readonly number[][] = [], serre = false, champ?: readonly number[][]): Pose[] {
  const k = v.k, out: Pose[] = [], pris: number[][] = [], prendre = (x: number, y: number, r: number) => pris.push([x - r, y - r, x + r, y + r]), ronds = [...gens], traits: number[][] = [];
  const libre = (b: number[], m = 0) => pris.every(p => b[2] < p[0] - m || b[0] > p[2] + m || b[3] < p[1] || b[1] > p[3]);
  const permis = ([X, Y, Z, T]: number[]) => !champ || champ.every(([a, b, c, d], i) => (i ? Z < a * k || X > c * k || -T > d * k || -Y < b * k : X >= a * k && Z <= c * k && -T >= b * k && -Y <= d * k));
  const loin = (x: number, y: number, r: number, R = ronds) => R.every(q => hypot(q[0] - x, q[1] - y) >= q[2] + r);
  const cache = ([x0, y0, x1, y1]: number[]): number => { let c = 0; for (let i = 0; i < 24; i++) if (gene((x0 + (x1 - x0) * (i >> 1) / 11) / k, -(i & 1 ? y1 : y0) / k)) c++; return c; };
  const signes = noms.filter(n => n.signe), villes = noms.filter(n => !n.signe && !n.gris);
  const nommer = (nom: Nom, s = 0, r?: Pt): void => {
    // T1289 : un rond sans nom ne prend aucune place pour écrire
    if (!nom.t && r) { avant.set(nom, { c: -1, s }); out.push({ nom, x: r[0], y: r[1], w: 0, c: -1, r }); return; }
    const borne = champ && dansChamp(champ, nom.p);
    const [x, y] = r ?? [nom.p[0] * k, -nom.p[1] * k], w = large(nom), h = corps(nom) * 0.62, a = avant.get(nom)?.c, d = r ? ROND + 4 : nom.demi * k + 6;
    // 1 à 4 : à droite, à gauche, dessous, dessus ; 5 à 8 (T688) : les quatre coins ; 9 et 10 (T693) : plus loin à droite ou à gauche
    const boite = (c: number): number[] => { const coin = c > 4 && c < 9, D = coin ? d * 0.7 : c > 8 ? d + ECART : d, est = c === 1 || c === 5 || c === 7 || c === 9, ouest = c === 2 || c === 6 || c === 8 || c === 10, sud = c === 3 || c === 5 || c === 6, nord = c === 4 || c === 7 || c === 8;
      const X = est ? x + D : ouest ? x - D - w : x - w / 2, Y = sud ? y + D : nord ? y - D - 2 * h : y - h; return [X, Y, X + w, Y + 2 * h]; };
    // 8 px de plus pour changer de place que pour la garder (3, ou 6 depuis un trait, jusqu'à T825) : un nom revenu d'un trait trouvait mieux
    // à l'appel suivant, et ses voisins avec lui, sous un doigt qui tremble
    const va = ([X, Y, Z, T]: number[], q: number, m = a === undefined || q === a ? 0 : 8) => libre([X - m, Y - m / 2, Z + m, T + m / 2], 5) && (nom.gris || !borne || permis([X, Y, Z, T]));
    let c = -1, mieux = Infinity;
    const choisir = (essais: number[]): void => { for (const q of essais) { const b = boite(q), m = va(b, q) ? cache(b) - (q === a ? 9 : 0) : Infinity; if (m < mieux) { mieux = m; c = q; } } };
    choisir(nom.gris || (!r && nom.demi * k > w * (a === 0 ? 0.2 : 0.22) && va(boite(0), 0)) ? [0] : [1, 2, 3, 4]);
    // T688 : aucun côté ne va, un coin
    if (c < 0 && !nom.gris && (r || a !== ANNEAU)) choisir([5, 6, 7, 8]);
    // T693 : aucun coin non plus (place Vendôme entre trois noms) : plus loin à droite ou à gauche, au bout d'un trait
    if (c < 0 && !r && !nom.gris && a !== ANNEAU) choisir([9, 10]);
    // un nom sans place le note aussi : sans cela il revenait sans marge, et clignotait avec ses voisins sous un doigt qui tremble
    // pour un nom, `s` retient sa case de la seconde passe (+1 ; 0 : aucune), même quand un côté est repris entre-temps
    avant.set(nom, { c, s: r ? s : avant.get(nom)?.s ?? 0, t: avant.get(nom)?.t, e: avant.get(nom)?.e }); if (c < 0 && !r) return;
    const b = c < 0 ? [x, y, x, y] : boite(c); if (c >= 0) pris.push(b);
    out.push({ nom, x: b[0], y: (b[1] + b[3]) / 2, w: b[2] - b[0], c, r });
  };
  if (gens[0]) prendre(gens[0][0], gens[0][1], FLECHE - 3);
  if (serre) {
    // une rue en plusieurs lieux n'y est écrite qu'une fois
    const N = villes.filter((n, i) => villes.findIndex(q => q.t === n.t) === i).sort((a, b) => a.p[0] - b.p[0]), demi = Math.ceil(N.length / 2);
    for (const c of [-1, 1]) {
      const col = (c < 0 ? N.slice(0, demi) : N.slice(demi)).sort((a, b) => b.p[1] - a.p[1]), bord = c * (Math.max(...N.map(n => c * n.p[0] + n.demi)) * k + 22);
      col.forEach((nom, i) => {
        const w = large(nom), x = c < 0 ? bord - w : bord, y = (i - (col.length - 1) / 2) * 17 - (col[0].p[1] + col[col.length - 1].p[1]) / 2 * k;
        // la place prise va jusqu'au milieu : les traits y passent
        pris.push([Math.min(x, 0), y - 8, Math.max(x + w, 0), y + 8]); out.push({ nom, x, y, w, c: 1 });
      });
    }
    // T1400 : le Parc des Princes s'y voit et s'y touche aussi, loin à l'ouest : rond et nom ensemble, au plus près de son point, hors des noms écrits
    const parc = signes.find(n => n.signe === PARC.signe);
    if (parc) {
      const x = parc.p[0] * k, y = -parc.p[1] * k, w = large(parc), h = corps(parc) * 0.62, d = ROND + 4;
      const vide = (X: number, Y: number, Z: number, T: number) => out.every(p => { const H = corps(p.nom) * 0.62; return Z < p.x || X > p.x + p.w || T < p.y - H || Y > p.y + H; });
      // T1399 : sur un petit écran le nom sortait à gauche ; d'abord dans l'écran de la vue « tout Paris », sinon où il tient
      let bords = true; const dans = (X: number, Y: number, Z: number, T: number) => !bords || permis([X, Y, Z, T]);
      const poser = (i: number, c: number, force = false): boolean => {
        const r = i && 17 + 9 * Math.ceil(i / 16), u = x + r * Math.cos(i * Math.PI / 8), v = y + r * Math.sin(i * Math.PI / 8), X = [u + d, u - w / 2, u - w / 2, u - d - w][c], Y = [v, v + d + h, v - d - h, v][c];
        if (!force && !(dans(X, Y - h, X + w, Y + h) && dans(u - ROND, v - ROND, u + ROND, v + ROND) && vide(u - ROND, v - ROND, u + ROND, v + ROND) && vide(X, Y - h, X + w, Y + h))) return false;
        out.push({ nom: parc, x: X, y: Y, w, c: 1, r: [u, v] }); return true;
      };
      let mis = false;
      // à gauche en dernier : tout Paris vu, l'écran s'arrête vite de ce côté
      for (const b of champ ? [true, false] : [false]) for (const cotes of [[0, 1, 2], [3]]) for (let i = 0; i < (b ? 193 : 81) && !mis; i++) for (const c of cotes) if (!mis) { bords = b; mis = poser(i, c); }
      if (!mis) poser(0, 1, true);
    }
  } else {
    // T788 : un nom effacé par un rond (T504) reprenait son côté à l'appel suivant, puis le reperdait : il clignotait sous un doigt qui tremble.
    // Il se place désormais après les ronds, et garde ce rang : il ne revient que si la place est vraiment libre
    const effaces = new Set(villes.filter(n => avant.get(n)?.e)), debut = new Map(avant), deja = effaces.size;
    villes.forEach(n => { if (!effaces.has(n)) nommer(n); });
    signes.map((nom): [Nom, number, Pt] => {
      const x = nom.p[0] * k, y = -nom.p[1] * k, a = avant.get(nom)?.s; let s = 0, mieux = Infinity, X = 0, Y = 0;
      // son point d'abord, la place d'avant ensuite ; sinon tout autour (seize directions), au plus près, sans croiser un autre trait
      for (let i = 0; i < 81; i++) {
        const r = i && 17 + 9 * Math.ceil(i / 16), dx = r * Math.cos(i * Math.PI / 8), dy = r * Math.sin(i * Math.PI / 8), u = x + dx, v = y + dy, R = ROND + (i === a ? 1 : 5);
        if (!loin(u, v, R) || !libre([u - R, v - R, u + R, v + R])) continue;
        const m = i && i !== a ? i + [0.4, 0.6, 0.8].filter(t => !loin(x + dx * t, y + dy * t, 0, traits)).length * 24 : i ? -1 : -2;
        if (m < mieux) { mieux = m; s = i; X = dx; Y = dy; }
      }
      // T504 : les noms ont tout pris autour ; le rond va au plus près hors de ma flèche et des autres ronds, et le nom qu'il couvrirait s'efface
      if (mieux === Infinity) {
        for (let i = 0; i < 81; i++) {
          const r = i && 17 + 9 * Math.ceil(i / 16), dx = r * Math.cos(i * Math.PI / 8), dy = r * Math.sin(i * Math.PI / 8);
          if (loin(x + dx, y + dy, ROND + (i === a ? 1 : 4)) && (i === a ? -1 : i) < mieux) { mieux = i === a ? -1 : i; s = i; X = dx; Y = dy; }
        }
        const u = x + X, v = y + Y;
        for (let j = out.length - 1; j >= 0; j--) { const p = out[j], h = corps(p.nom) * 0.62; if (!p.r && u + ROND > p.x && u - ROND < p.x + p.w && v + ROND > p.y - h && v - ROND < p.y + h) { effaces.add(p.nom); out.splice(j, 1); } }
      }
      const r: Pt = [x + X, y + Y]; ronds.push([...r, ROND + 1]); prendre(...r, ROND - 2);
      for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) traits.push([x + X * t, y + Y * t, 6]);
      return [nom, s, r];
    }).forEach(q => nommer(...q));
    // effacé à l'instant : tout se replace aussitôt avec ce rang, sinon les ronds bougeaient encore à l'appel suivant
    if (debut.size && effaces.size > deja) {
      avant.clear(); debut.forEach((c, n) => avant.set(n, effaces.has(n) ? { ...c, e: true } : c));
      return placer(noms, v, large, avant, gene, gens, serre, champ);
    }
    effaces.forEach(n => { if (avant.get(n)?.e) nommer(n); });
    // T669 : la carte va jusqu'à la place de Clichy, les lieux se touchent. Un nom sans place (ou qu'un rond a effacé) va au plus près qui soit
    // libre, au bout d'un trait (côté `ANNEAU`) ; après les repères, qui gardent ainsi la leur.
    const ecarte = (nom: Nom, x: number, y: number): number[] | null => {
      const w = large(nom), h = corps(nom) * 0.62, a = avant.get(nom)!;
      // seize directions, de plus en plus loin, l'ouest et le haut d'abord (les lieux montent vers l'ouest ; le bas à droite est au bouton)
      const boite = (i: number): number[] => {
        const q = i % 16, t = Math.PI + (q & 1 ? (q + 1) / 2 : -q / 2) * Math.PI / 8, r = 18 + 13 * Math.floor(i / 16), c = Math.cos(t), X = x + r * c - w * (c > 0.3 ? 0 : c < -0.3 ? 1 : 0.5), Y = y + r * Math.sin(t) - h;
        return [X, Y, X + w, Y + 2 * h];
      };
      const va = (b: number[], m: number) => libre([b[0] - m, b[1] - m / 2, b[2] + m, b[3] + m / 2], 5) && ronds.every(q => hypot(q[0] - Math.max(b[0], Math.min(b[2], q[0])), q[1] - Math.max(b[1], Math.min(b[3], q[1]))) >= q[2]);
      // la case tenue se garde jusqu'à 2 px de recouvrement : un doigt qui tremble ne la fait pas changer
      const tenue = nom.signe ? a.t : a.s;
      let s = tenue && va(boite(tenue - 1), -2) ? tenue - 1 : -1;
      // T1249 : un nom resté sans place demande plus de marge pour revenir : sa seule case, juste assez grande, s'ouvrait et se fermait sous un doigt qui tremble
      const marge = debut.get(nom)?.c === -1 ? 8 : 3;
      // dans le cadre d'ouverture et hors de ses boutons (`champ`) : toujours pour un lieu de ce cadre, si possible pour les autres
      for (let i = 0; s < 0 && i < 24 * LOIN; i++) if (va(boite(i), marge) && permis(boite(i))) s = i;
      for (let i = 0; s < 0 && !(champ && dansChamp(champ, nom.p)) && i < 16 * LOIN; i++) if (va(boite(i), marge)) s = i;
      avant.set(nom, nom.signe ? { c: s < 0 ? -1 : ANNEAU, s: a.s, t: s + 1 } : { c: s < 0 ? -1 : ANNEAU, s: s + 1, e: effaces.has(nom) }); if (s < 0) return null;
      const b = boite(s); pris.push(b); return b;
    };
    villes.filter(n => !out.some(p => p.nom === n)).forEach(nom => {
      const b = ecarte(nom, nom.p[0] * k, -nom.p[1] * k); if (b) out.push({ nom, x: b[0], y: (b[1] + b[3]) / 2, w: b[2] - b[0], c: ANNEAU });
    });
    // T721 : une entrée sans nom à côté de son rond l'écrit au plus près libre, relié au rond
    for (const p of out) if (p.nom.tenu && p.c < 0) {
      const b = ecarte(p.nom, ...p.r!); if (b) Object.assign(p, { x: b[0], y: (b[1] + b[3]) / 2, w: b[2] - b[0], c: ANNEAU });
    }
  }
  noms.forEach(n => { if (n.gris) nommer(n); });
  return out;
}
/** Les autres joueurs, écartés de ma flèche quand elle les cacherait : la même direction, juste au bord (deux au même endroit : côte à
 *  côte). Points d'écran ; le résultat suit l'ordre reçu. */
export function ecarter([mx, my]: Pt, pts: readonly Pt[]): Pt[] {
  const R = FLECHE + PASTILLE + 1, pris: Pt[] = [];
  return pts.map(p => {
    const dx = p[0] - mx, dy = p[1] - my, a = Math.atan2(dy, dx); if (hypot(dx, dy) >= R) return p;
    for (let t = a; t < a + 6; t += 0.9) { p = [mx + R * Math.cos(t), my + R * Math.sin(t)]; if (pris.every(o => hypot(o[0] - p[0], o[1] - p[1]) > 2 * PASTILLE)) break; }
    pris.push(p); return p;
  });
}
