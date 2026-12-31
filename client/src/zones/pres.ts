// T736 (docs/lieux/devantures-hd.md) : la devanture en haute définition d'une boutique, chargée quand le joueur s'en approche. Ici, sans
// rendu : la distance, ce qu'il faut charger, montrer ou rendre, et ce qu'un paquet a le droit de peser. Le reste est dans zones.ts.
import { hypot } from '@shared/maths';
import { PRES, type PresCat } from '@shared/zones';
import { REGLES } from './cycle';
import type { MailleZone, PaquetZone, PosePiece } from './paquet';

/** `repos` : rien en mémoire ; `charge` : en téléchargement ; `chantier` : monté par tranches ; `prete` : peut être montrée ; `echec` :
 *  la devanture simple reste, jusqu'au prochain essai (`Reprise`), s'il y en a un. */
export type EtatPres = 'repos' | 'charge' | 'chantier' | 'prete' | 'echec';
/** T744 : ce qu'un échec laisse à une devanture ou à un métier, et qui lui reste quand il est rendu : ses échecs de suite, et les secondes de jeu
 *  avant de pouvoir être redemandé (0 : tout de suite ; Infinity : plus jamais). `absente` : la page est passée en arrière-plan depuis la demande. */
export interface Reprise { echecs: number; attente: number; absente: boolean }
/** Un échec. `fin` : le redemander donnerait la même chose (fichier absent, contenu refusé). Sinon les délais des lieux (`REGLES`), et rien de compté
 *  si la page était en arrière-plan (T441). */
export function noterEchec(r: Reprise, fin: boolean): void {
  if (fin) r.attente = Infinity;
  else if (r.absente) r.attente = 0;
  else r.attente = REGLES.REESSAI + (++r.echecs >= REGLES.ECHECS ? REGLES.REPRISE : 0);
}
/** La page passe en arrière-plan, ou revient au premier plan : ce qui attendait un délai peut repartir. */
export function noterPage(r: Reprise, cachee: boolean): void { if (cachee) r.absente = true; else if (r.attente < Infinity) r.attente = 0; }
/** T744 : un téléphone qui peine de façon prolongée rend les devantures. `peine` : secondes de peine, chaque seconde sans peine en retire une ;
 *  `calme` : secondes de suite sans peine, et `depuis` : secondes, depuis le retrait ; `cede` : aucune n'est permise. */
export interface Menage { peine: number; calme: number; depuis: number; treve: number; cede: boolean }
export const menageNeuf = (): Menage => ({ peine: 0, calme: 0, depuis: 0, treve: PRES.TREVE, cede: false });
/** `peine` : le téléphone peine en ce moment ; `tenu` : une devanture ou un métier tient de la mémoire (sinon il n'y a rien à retirer). */
export function menager(m: Menage, dt: number, peine: boolean, tenu: boolean): void {
  if (!m.cede) {
    m.peine = peine && tenu ? m.peine + dt : Math.max(0, m.peine - dt);
    if (m.peine >= PRES.PEINE) { m.cede = true; m.peine = m.calme = m.depuis = 0; }
    return;
  }
  m.depuis += dt; m.calme = peine ? 0 : m.calme + dt;
  if (m.depuis >= m.treve && m.calme >= PRES.CALME) { m.cede = false; m.treve *= 2; }
}
/** T741 : un métier vu par la règle : ce qu'il tient en mémoire (`octets`), devantures qui s'en servent, instant où la dernière est partie. */
export interface Partage extends Reprise { octets: number; gens: { size: number }; vu: number; ordre: '' | 'rendre' }
/** Une devanture vue par la règle. `octets` : ce qu'elle tient en mémoire (`pese`), sans son métier. `d` : distance du joueur (m), infinie si son lieu n'est pas montré ; `montree` : dessinée en ce moment.
 *  Écrits par la règle : `ordre`, et `voulue`, à dessiner dans cette image. */
export interface Proche extends Reprise { octets: number; metier: Partage | null; d: number; etat: EtatPres; montree: boolean; ordre: '' | 'charger' | 'rendre'; voulue: boolean }

/** Distance au pied de la devanture, un segment : une vitrine de 13 m longée au bord est aussi proche qu'en son milieu. */
export function distancePres(c: PresCat, x: number, y: number): number {
  const u = Math.max(-c.demi, Math.min(c.demi, (y - c.y) * c.nx - (x - c.x) * c.ny));
  return hypot(x - c.x + u * c.ny, y - c.y - u * c.nx);
}
const geometrie = (m: MailleZone): number => m.idx.byteLength + Object.values(m.att).reduce((n, t) => n + t.a.byteLength, 0);
/** T741 (B1085) : ce qu'une devanture montée tient en mémoire (octets) : ses textures, puis sa géométrie, dans le jeu et dans la carte, pièces du
 *  métier `m` comprises. Ses images décodées n'y sont plus : chacune est rendue une fois envoyée à la carte. */
export const pese = (q: PaquetZone, m?: PaquetZone): number => q.gpu + 2 * (q.mailles.reduce((n, o) => n + geometrie(o), 0) + (q.pieces ?? []).reduce((n, [nom]) => n + geometrie(m!.mailles.find(o => o.nom === nom)!), 0));
/** De même pour un métier : son atlas ; ses modèles, gardés dans le jeu seulement ; et son masque (quatre canaux), qu'il relit à chaque devanture
 *  qui arrive pour cuire la lumière de sa salle (T743). */
export const peseMetier = (m: PaquetZone): number => m.gpu + m.tex.reduce((n, t) => n + (t.c === 4 ? 4 * t.l * t.h : 0), 0) + m.mailles.reduce((n, o) => n + geometrie(o), 0);
/** T741 (B1085) : ce qu'il faut rendre avant de charger `p`, une chose par image ; null : la place y est ; `p` : rien à rendre, elle attend.
 *  D'abord les métiers dont personne ne se sert, le plus ancien, puis la devanture cachée la plus lointaine, si elle l'est de 3 m de plus que
 *  `p` : deux boutiques aussi proches ne se chassent pas l'une l'autre. */
export function placePres(p: Proche, l: readonly Proche[], metiers: readonly Partage[]): Proche | Partage | null {
  let pris = PRES.ARRIVEE - (p.metier?.octets ?? 0), vieux: Partage | null = null, loin: Proche | null = null;
  for (const m of metiers) { pris += m.octets; if (m.octets && !m.gens.size && m !== p.metier && (!vieux || m.vu < vieux.vu)) vieux = m; }
  for (const q of l) { pris += q.octets; if (q.etat === 'prete' && !q.montree && q.d > p.d + PRES.CACHE - PRES.MONTRE && (!loin || q.d > loin.d)) loin = q; }
  return pris <= PRES.MEMOIRE ? null : vieux ?? loin ?? p;
}
/** La règle, à chaque image, pour toutes les devantures ensemble (aucune allocation). Une seule en route à la fois, la plus proche d'abord.
 *  `permis` : les zones ont le droit de charger ; `coupees` : aucune n'est montrée (photos avant et après), le chargement continue.
 *  Montrée sous MONTRE, retirée au-delà de CACHE ; à plus de MONTREES, une nouvelle ne prend la place d'une montrée qu'en étant plus proche
 *  de toute cette marge : à égale distance, rien ne bat.
 *  T744 : `cede` (voir `Menage`) : plus rien n'est montré ni demandé, dès cette image ; devantures, puis métiers, sont rendus un par image. */
export function reglerPres(l: readonly Proche[], vitesse: number, permis: boolean, coupees = false, metiers: readonly Partage[] = [], cede = false): void {
  let route = false, rendue = false, suivante: Proche | null = null;
  for (const p of l) {
    p.voulue = false; p.ordre = '';
    if (p.d > PRES.LIBERE) { if (p.etat !== 'repos') p.ordre = 'rendre'; }
    else if (cede) { if (!rendue && p.etat !== 'repos' && p.etat !== 'echec') { p.ordre = 'rendre'; rendue = true; } }
    else if (p.etat === 'charge' || p.etat === 'chantier') route = true;
    else if ((p.etat === 'repos' || p.etat === 'echec') && !p.attente && !p.metier?.attente && p.d < PRES.CHARGE && (!suivante || p.d < suivante.d)) suivante = p;
  }
  let seuls = 0, vieux: Partage | null = null;
  for (const m of metiers) { m.ordre = ''; if (m.octets && !m.gens.size) { seuls++; if (m !== suivante?.metier && (!vieux || m.vu < vieux.vu)) vieux = m; } }
  if (cede ? vieux && !rendue : seuls > PRES.RESERVE) vieux!.ordre = 'rendre';
  if (suivante && !route && permis && vitesse < PRES.VITESSE) { const x = placePres(suivante, l, metiers); if (!x) suivante.ordre = 'charger'; else if (x !== suivante) x.ordre = 'rendre'; }
  if (coupees || cede) return;
  for (let n = 0; n < PRES.MONTREES; n++) {
    let mieux: Proche | null = null, m = 0;
    for (const p of l) {
      if (p.voulue || p.etat !== 'prete' || !(p.montree ? p.d <= PRES.CACHE : p.d < PRES.MONTRE)) continue;
      const v = p.d - (p.montree ? PRES.CACHE - PRES.MONTRE : 0);
      if (!mieux || v < m || (v === m && p.montree && !mieux.montree)) { mieux = p; m = v; }
    }
    if (!mieux) return;
    mieux.voulue = true;
  }
}
/** T741 : le dedans d'une devanture en un maillage : la salle `d`, déjà en place, et les pièces du métier posées devant elle, une par étape ; puis tous
 *  les triangles de la rue vers le fond, pour que ce qu'un objet cache ne soit pas peint pour rien. Repère d'une pièce : x vers la droite de la
 *  façade, y vers le haut, z vers la rue. */
export function* assembler(d: MailleZone, modeles: ReadonlyMap<string, MailleZone>, poses: readonly PosePiece[], c: PresCat): Generator<void, MailleZone, void> {
  const l = poses.map(p => modeles.get(p[0])!), sommets = (m: MailleZone) => m.att.position.a.length / 3, att: MailleZone['att'] = {};
  const nv = l.reduce((n, m) => n + sommets(m), sommets(d)), ni = l.reduce((n, m) => n + m.idx.length, d.idx.length), idx = new Uint16Array(ni);
  for (const k in d.att) { const { a, t } = d.att[k]; att[k] = { a: new Float32Array(nv * t), t }; att[k].a.set(a); }
  idx.set(d.idx); let v = sommets(d), i = d.idx.length; const p = att.position.a;
  for (const [j, m] of l.entries()) {
    yield;
    const [, s, e, z, angle, sens = 1] = poses[j], q = angle * Math.PI / 180, S = s - c.demi, u = c.nx * Math.cos(q), w = c.ny * Math.cos(q), g = c.nx * Math.sin(q), h = c.ny * Math.sin(q), n = sommets(m);
    for (const k in att) {
      const { a, t } = att[k], b = m.att[k].a, droit = k === 'position' ? 1 : 0, f = droit || sens; if (!droit && k !== 'normal') { a.set(b, v * t); continue; }
      const x0 = droit * (c.x - c.ny * S + c.nx * e), z0 = -droit * (c.y + c.nx * S + c.ny * e);
      for (let r = 0; r < 3 * n; r += 3) { const o = 3 * v + r; a[o] = x0 + f * ((u - h) * b[r + 2] - (w + g) * b[r]); a[o + 1] = droit * z + f * b[r + 1]; a[o + 2] = z0 - f * ((u - h) * b[r] + (w + g) * b[r + 2]); }
    }
    for (const r of m.idx) idx[i++] = r + v;
    v += n;
  }
  yield;
  const fond = new Float32Array(ni / 3); for (let r = 0; r < ni; r++) fond[(r / 3) | 0] += p[3 * idx[r]] * c.nx - p[3 * idx[r] + 2] * c.ny;
  const rang = Uint16Array.from(fond, (_, r) => r).sort((a, b) => fond[b] - fond[a] || a - b); yield;
  const tri = new Uint16Array(ni); rang.forEach((r, k) => { tri[3 * k] = idx[3 * r]; tri[3 * k + 1] = idx[3 * r + 1]; tri[3 * k + 2] = idx[3 * r + 2]; });
  return { ...d, att, idx: tri, tri: ni / 3 };
}
/** Ce qu'un paquet de devanture dépasse ou n'a pas le droit de porter, ou '' (le moteur le refuse, `lieu.mjs` le signale). `m` : le paquet de son métier,
 *  une fois là : les plafonds se comptent alors sur la devanture montée. */
export function refusPres(q: PaquetZone, m?: PaquetZone): string {
  const appels = PRES.APPELS + (q.metier ? 1 : 0), gpu = q.gpu + (m?.gpu ?? 0); let tri = q.mailles.reduce((n, o) => n + o.idx.length / 3, 0);
  if (m) {
    if (`metier-${q.metier?.nom}` !== m.nom || q.metier!.version !== m.version) return `faite pour ${q.metier?.nom} v${q.metier?.version}, pas ${m.nom} v${m.version}`;
    for (const [nom] of q.pieces!) { const o = m.mailles.find(x => x.nom === nom); if (!o) return `pièce inconnue : ${nom}`; tri += o.idx.length / 3; }
    if (q.mailles.filter(o => m.mats.some(x => x.nom === o.mat)).length !== 1) return 'une salle, peinte par son métier';
  }
  return q.inst.length || q.mailles.some(m => m.modele) ? 'ni modèle ni copie'
    : q.mailles.length > appels ? `${q.mailles.length} appels sur ${appels}`
    : tri > PRES.TRIANGLES ? `${tri} triangles sur ${PRES.TRIANGLES}`
    : gpu > PRES.TEXTURES ? `textures ${(gpu / 1048576).toFixed(2)} Mio sur ${PRES.TEXTURES / 1048576}` : '';
}
/** De même pour le paquet d'un métier : un atlas et des pièces, rien qui se dessine seul. */
export const refusMetier = (m: PaquetZone): string => (m.inst.length || m.mats.length !== 1 || !m.mailles.every(o => o.modele && o.mat === m.mats[0].nom) ? 'des pièces, peintes d\'un seul matériau' : m.gpu > PRES.TEXTURES ? 'textures' : '');
