// Carte du joueur (T471), sans page ni canevas : le fond décodé, les lieux lus dans le catalogue, le cadre et la place des noms.
// Repère de la carte : mètres autour de l'obélisque, e vers l'est, n vers le nord vrai (le jeu est tourné de ROT_DEG). Le dessin et
// les gestes : carte.ts. Un lieu ajouté au catalogue arrive ici tout seul ; rien n'y nomme une zone.
import { PLACE, type BoiteCat, type ZoneCat } from '@shared/zones';
import { ROT_DEG } from '@shared/map-data';
import { STAGE } from '@shared/concert';
import { TRUCK } from '@shared/camion';
import { LOOP } from '@shared/looping';
import { ALPHABET, FOND } from './carte-data';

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
/** Signes des repères : tracés sur une grille de 24, comme jeu/icones.ts. */
export const SIGNES: Record<string, string> = {
  concert: 'M9 17V6l9-2v11M9 9l9-2M4.5 17a2.25 2.25 0 1 0 4.5 0 2.25 2.25 0 1 0-4.5 0M13.5 15a2.25 2.25 0 1 0 4.5 0 2.25 2.25 0 1 0-4.5 0',
  crepes: 'M3 9h12v8H3zM15 11.5h3.5l2.5 3V17h-6M3 9l1-3h10l1 3M5 17a2 2 0 1 0 4 0M14.5 17a2 2 0 1 0 4 0',
  roue: 'M5 11a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 4v14M5 11h14M7 6l10 10M17 6 7 16M12 11l-4 10M12 11l4 10',
  boucle: 'M2.5 19h19M12 19a7 7 0 1 1 5-2.2M12 19c4 0 6.5-.5 9-3',
};
export interface Lieu { boites: BoiteCat[]; jardin: boolean; ouvert: boolean; noms: Nom[]; dessin: [string, ...number[]][] }
/** Nom ou repère à écrire : p, son point ; demi, la demi-largeur (m) de ce qui l'entoure (assez grand : le nom s'écrit dessus). */
export interface Nom { t: string; p: Pt; demi: number; signe?: string; gris?: boolean }

/** La place, puis chaque zone du catalogue. `ouvre` : faux pour une zone que ce serveur ne connaît pas encore (elle reste grise). */
export function lieux(zones: readonly ZoneCat[], ouvre: (z: ZoneCat) => boolean = () => true): Lieu[] {
  const nom = (boites: BoiteCat[]) => ([t, x, y]: [string, number, number]): Nom => {
    return { t, p: versNord(x, y), demi: Math.max(0, ...boites.filter(b => dansBoite(b, x, y)).map(b => Math.min(b[2], b[3]))) };
  };
  const signe = ([s, t, x, y]: [string, string, number, number]): Nom => ({ t, p: versNord(x, y), demi: 0, signe: s });
  const place: BoiteCat[] = [[0, 0, PLACE.halfW, PLACE.halfH]];
  return [{ boites: place, jardin: false, ouvert: true, dessin: [], noms: [nom(place)(['Place de la Concorde', 0, 0]),
    signe(['concert', 'Concert', STAGE.x, STAGE.y]), signe(['crepes', 'Crêpes', TRUCK.x, TRUCK.y]), signe(['boucle', 'Loopings', LOOP.x, LOOP.y])] },
  ...zones.map(z => ({ boites: z.aire, jardin: !!z.carte.jardin, ouvert: ouvre(z), dessin: z.carte.dessin ?? [], noms: [...z.carte.noms.map(nom(z.aire)), ...(z.carte.reperes ?? []).map(signe)] }))];
}

/** Vrai si ce point (est, nord) est dans un de ces lieux. */
export function surLieu(L: readonly Lieu[], e: number, n: number): boolean {
  const x = e * CR - n * SR, y = e * SR + n * CR;
  return L.some(l => l.boites.some(b => dansBoite(b, x, y)));
}

/** Vue : centre (est, nord) et échelle k (pixels par mètre). */
export interface Vue { e: number; n: number; k: number }
/** Ce que les boutons et la légende couvrent en haut, à droite, en bas et à gauche du cadre d'ouverture (px, encoches en plus). */
export const BORDS = [26, 60, 40, 60];
/** La vue la plus proche qui montre tous ces points dans l'écran, `bords` [haut, droite, bas, gauche] (px) gardés libres. */
export function cadrer(pts: readonly Pt[], w: number, h: number, [ht, dr, ba, ga]: readonly number[]): Vue {
  let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity;
  for (const [e, n] of pts) { e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
  const k = Math.min((w - ga - dr) / (e1 - e0), (h - ht - ba) / (n1 - n0));
  return { e: (e0 + e1) / 2 + (dr - ga) / 2 / k, n: (n0 + n1) / 2 + (ht - ba) / 2 / k, k };
}
/** Entre deux vues (s de 0 à 1) : l'échelle va d'un facteur constant, et le point commun aux deux ne bouge pas à l'écran. */
export function entre(a: Vue, b: Vue, s: number): Vue {
  const k = a.k * (b.k / a.k) ** s, q = Math.abs(b.k / a.k - 1) < 1e-3 ? s : (1 - a.k / k) / (1 - a.k / b.k);
  return { e: a.e + (b.e - a.e) * q, n: a.n + (b.n - a.n) * q, k };
}

export interface Pose { nom: Nom; x: number; y: number; w: number; c: number }
/** Taille (px) d'un texte de la carte et d'un repère. */
export const corps = (n: Nom): number => n.gris || n.signe ? 11 : 13;
export const ROND = 10;
/** Place les noms sans qu'ils se touchent, dans l'ordre donné : au milieu s'il y a la place, sinon à droite, à gauche, dessous, dessus.
 *  Un repère garde son rond et perd son nom, puis disparaît, plutôt que de couvrir. x, y : pixels depuis le centre de la vue (donc
 *  inchangés quand on glisse) ; `gene(e, n)` : vrai là où un nom cacherait un lieu ou ma flèche : le côté qui y touche le moins est
 *  préféré, et celui de la dernière fois (`avant`) gardé tant qu'il en touche à peine plus (rien ne saute pendant un pincement). */
export function placer(noms: readonly Nom[], v: Vue, large: (n: Nom) => number, avant: Map<Nom, number>, gene: (e: number, n: number) => boolean): Pose[] {
  const pris: number[][] = [], out: Pose[] = [];
  const libre = (b: number[]) => pris.every(p => b[2] < p[0] - 5 || b[0] > p[2] + 5 || b[3] < p[1] || b[1] > p[3]);
  const cache = ([x0, y0, x1, y1]: number[]): number => { let c = 0; for (let i = 0; i < 24; i++) if (gene((x0 + (x1 - x0) * (i >> 1) / 11) / v.k, -(i & 1 ? y1 : y0) / v.k)) c++; return c; };
  for (const nom of noms) {
    const x = nom.p[0] * v.k, y = -nom.p[1] * v.k, w = large(nom), h = corps(nom) * 0.62;
    const r = nom.signe ? ROND + 1 : 0;
    if (r) { const b = [x - r, y - r, x + r, y + r]; if (!libre(b)) { avant.delete(nom); continue; } pris.push(b); }
    const d = r ? r + 3 : nom.demi * v.k + 6;
    const boite = (c: number): number[] => c === 0 ? [x - w / 2, y - h, x + w / 2, y + h] : c === 1 ? [x + d, y - h, x + d + w, y + h] : c === 2 ? [x - d - w, y - h, x - d, y + h]
      : c === 3 ? [x - w / 2, y + d, x + w / 2, y + d + 2 * h] : [x - w / 2, y - d - 2 * h, x + w / 2, y - d];
    const a = avant.get(nom), milieu = nom.gris || (!r && nom.demi * 2 * v.k > w * (a === 0 ? 0.4 : 0.44) && libre(boite(0)));
    let c = -1, mieux = Infinity;
    for (const q of milieu ? [0] : [1, 2, 3, 4]) if (libre(boite(q))) { const m = cache(boite(q)) - (q === a ? 9 : 0); if (m < mieux) { mieux = m; c = q; } }
    if (c < 0) { avant.delete(nom); if (r) out.push({ nom, x, y, w: 0, c: -1 }); continue; }
    avant.set(nom, c); const b = boite(c); pris.push(b); out.push({ nom, x: b[0], y: (b[1] + b[3]) / 2, w, c });
  }
  return out;
}
