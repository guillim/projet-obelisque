// T1370 : les deux jeux classés (le pigeon, le saut de l'Arc). La preuve d'un score est la suite des gestes : la page les note pas à pas dans
// un tampon de taille fixe (rien d'alloué pendant la partie), le serveur rejoue la règle de `shared/` et retrouve le même nombre.
import { ARC, FACES, H_MIN, nouveauSaut, REGLES_SAUT, stepSaut, surTerrasse, type EntreeSaut, type Saut } from '../arc';
import { appuyer, avancer, flaner, nouvellePartie, type Partie } from '../pigeon';

/** Le pas de simulation de la page (`DT`, jeu/monde.ts) : la relecture doit avoir exactement le même. */
export const PAS_JEU = 1 / 60;
/** Le stick est arrondi au soixantième AVANT d'entrer dans la règle : page et serveur calculent avec le même nombre. */
const CRANS = 60;
const enCran = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * CRANS) + CRANS;
const deCran = (c: number): number => (c - CRANS) / CRANS;

/** `l` octets par pas, `n` pas notés ; `plein` : trop long, la preuve ne vaut plus rien. */
export interface Film { l: number; n: number; max: number; o: Uint8Array; plein: boolean }
const nouveauFilm = (l: number, max: number): Film => ({ l, n: 0, max, o: new Uint8Array(l * max), plein: false });
const vider = (f: Film): void => { f.n = 0; f.plein = false; };

/** Les pas répétés sont comptés (1 à 255), le tout en base 64. */
function emballer(f: Film): string {
  let s = '';
  for (let i = 0; i < f.n;) {
    let n = 1;
    suite: while (n < 255 && i + n < f.n) { for (let k = 0; k < f.l; k++) if (f.o[(i + n) * f.l + k] !== f.o[i * f.l + k]) break suite; n++; }
    for (let k = 0; k < f.l; k++) s += String.fromCharCode(f.o[i * f.l + k]);
    s += String.fromCharCode(n); i += n;
  }
  return btoa(s);
}
/** Relit un film de `max` pas au plus ; null si le texte n'en est pas un. L'appelant réécrit la preuve entière et refuse tout autre texte :
 *  une partie n'a qu'une écriture, reconnue à son empreinte (sinon la même remplirait les trois places sous trois pseudos). */
function deballer(texte: string, l: number, max: number): Film | null {
  if (texte.length > Math.ceil(max * (l + 1) / 3) * 4) return null;
  let s: string; try { s = atob(texte); } catch { return null; }
  if (s.length % (l + 1)) return null;
  const f = nouveauFilm(l, max);
  for (let i = 0; i < s.length; i += l + 1) {
    const n = s.charCodeAt(i + l); if (!n || f.n + n > max) return null;
    for (let j = 0; j < n; j++, f.n++) for (let k = 0; k < l; k++) f.o[f.n * l + k] = s.charCodeAt(i + k);
  }
  return f;
}

// ------------------------------------------------------------------ le pigeon
/** Pas notés d'une manche : 60 s et la dernière fiente qui finit sa chute. */
const PAS_PIGEON = 4000;
/** Pas d'attente devant l'aide (la rue vit déjà) : dix minutes au plus ; au-delà la manche ne s'envoie pas. */
export const ATTENTE_MAX = 36_000;
/** Un octet par pas : le stick sur 7 bits, et le bit de poids fort pour « LÂCHER juste avant ce pas ». */
const APPUI = 128;
export interface FilmPigeon extends Film { attente: number; appui: boolean }
export const filmPigeon = (): FilmPigeon => ({ ...nouveauFilm(1, PAS_PIGEON), attente: 0, appui: false });
export function reprendreFilmPigeon(f: FilmPigeon): void { vider(f); f.attente = 0; f.appui = false; }
/** Un pas de `flaner` avant la manche (chaque pas compte : les passants et le hasard avancent). */
export function noterAttente(f: FilmPigeon): void { if (f.attente < ATTENTE_MAX) f.attente++; else f.plein = true; }
/** `appuyer` a réussi : compte au pas suivant. */
export function noterAppui(f: FilmPigeon): void { f.appui = true; }
/** Note un pas et rend le `cote` à donner à `avancer`. */
export function noterCote(f: FilmPigeon, cote: number): number {
  const c = enCran(cote);
  if (f.n < f.max) f.o[f.n++] = c | (f.appui ? APPUI : 0); else f.plein = true;
  f.appui = false; return deCran(c);
}
/** La preuve : graine, pas d'attente, gestes ; null si la manche a été trop longue pour être notée. */
export const preuvePigeon = (f: FilmPigeon, p: Pick<Partie, 'graine'>): string | null => (f.plein ? null : `${p.graine}.${f.attente}.${emballer(f)}`);
/** La forme seule, sans rejeu : graine, attente et gestes bornés, écrits comme la page les écrit ; sinon null. */
export function lirePigeon(preuve: unknown): { graine: number; attente: number; f: NonNullable<ReturnType<typeof deballer>> } | null {
  if (typeof preuve !== 'string') return null;
  const m = /^(\d{1,10})\.(\d{1,5})\.([A-Za-z0-9+/=]*)$/.exec(preuve); if (!m) return null;
  const graine = Number(m[1]), attente = Number(m[2]), f = graine <= 0xffffffff && attente <= ATTENTE_MAX ? deballer(m[3], 1, PAS_PIGEON) : null;
  return f && preuve === `${graine}.${attente}.${emballer(f)}` ? { graine, attente, f } : null;
}
/** Rejoue la manche ; le score, ou null si la preuve n'en est pas une (forme, geste impossible, manche inachevée ou pas en trop). */
export function rejouerPigeon(preuve: unknown): number | null {
  const l = lirePigeon(preuve); if (!l) return null;
  const { graine, attente, f } = l, p = nouvellePartie(graine);
  for (let i = 0; i < attente; i++) flaner(p, PAS_JEU);
  for (let i = 0; i < f.n; i++) {
    const o = f.o[i], c = o & ~APPUI;
    if (p.fini || c > 2 * CRANS || (o & APPUI && !appuyer(p))) return null;
    avancer(p, PAS_JEU, deCran(c));
  }
  return p.fini ? p.score : null;
}

// ------------------------------------------------------------------ le saut de l'Arc
/** De l'élan à l'ouverture : quelques secondes ; vingt au plus. */
const PAS_SAUT = 1200;
/** Trois octets par pas : stick en x, en y, OUVRIR tenu. */
export interface FilmSaut extends Film { x: number; y: number; face: number }
export const filmSaut = (): FilmSaut => ({ ...nouveauFilm(3, PAS_SAUT), x: 0, y: 0, face: 0 });
export function reprendreFilmSaut(f: FilmSaut, s: Saut): void { vider(f); f.x = s.x0; f.y = s.y0; f.face = s.face; }
/** Avant chaque `stepSaut` : arrondit `e` comme la relecture, et le note tant que la voile n'est pas ouverte. */
export function noterSautPas(f: FilmSaut, s: Saut, e: EntreeSaut): void {
  const x = enCran(e.x), y = enCran(e.y); e.x = deCran(x); e.y = deCran(y);
  if (s.ouvert >= 0) return;
  if (f.n >= f.max) { f.plein = true; return; }
  f.o[f.n * 3] = x; f.o[f.n * 3 + 1] = y; f.o[f.n * 3 + 2] = e.ouvrir ? 1 : 0; f.n++;
}
export const preuveSaut = (f: FilmSaut): string | null => (f.plein ? null : `${f.face}:${f.x}:${f.y}:${emballer(f)}`);
/** La forme seule, sans rejeu : face, départ sur la terrasse et près de son bord, gestes bornés ; sinon null. */
export function lireSaut(preuve: unknown) {
  if (typeof preuve !== 'string') return null;
  // tout ce que `String` écrit : jusqu'à 22 décimales près de zéro (`0.0000012345678901234567`), en exposant en deçà (`5e-7`)
  const m = /^([0-3]):(-?\d{1,6}(?:\.\d{1,24})?(?:e-\d{1,3})?):(-?\d{1,6}(?:\.\d{1,24})?(?:e-\d{1,3})?):([A-Za-z0-9+/=]*)$/.exec(preuve); if (!m) return null;
  const face = Number(m[1]), x = Number(m[2]), y = Number(m[3]), F = FACES[face];
  if (!surTerrasse(x, y) || F.fond - (x - ARC.x) * F.nx - (y - ARC.y) * F.ny > REGLES_SAUT.bord) return null;
  const f = deballer(m[4], 3, PAS_SAUT); return f && preuve === `${face}:${x}:${y}:${emballer(f)}` ? { face, x, y, f } : null;
}
/** Rejoue le saut ; la hauteur d'ouverture (m), ou null : forme (`lireSaut`), geste impossible, ouverture absente, trop basse ou suivie de pas. */
export function rejouerSaut(preuve: unknown): number | null {
  const l = lireSaut(preuve); if (!l) return null;
  const { face, x, y, f } = l;
  const s = nouveauSaut(x, y, face), e: EntreeSaut = { x: 0, y: 0, ouvrir: false };
  for (let i = 0; i < f.n; i++) {
    const a = f.o[i * 3], b = f.o[i * 3 + 1], c = f.o[i * 3 + 2];
    if (s.ouvert >= 0 || a > 2 * CRANS || b > 2 * CRANS || c > 1) return null;
    e.x = deCran(a); e.y = deCran(b); e.ouvrir = c === 1; stepSaut(s, e, PAS_JEU);
  }
  return s.ouvert >= H_MIN ? s.ouvert : null;
}
