// T1040 : ce que l'aperçu d'une devanture sait dire sans bâtir le lieu (docs/lieux/devantures.md, « L'aperçu ») : place dans le lieu bâti, poids contre
// plafonds, règles de `t553` pour ce numéro seulement. Fonctions pures : lues par la commande (node), par la page et par `t1040-apercu.test.mjs`.
import type { MailleZone, PaquetZone } from '../../src/zones/paquet';

/** Une devanture sur son mur : origine, le long du mur, vers la rue, début, fin, hauteur, et 1 sous des arcades (repère du jeu, mètres). */
export type Boite = number[];
export interface Posee { cle: string; arcade: boolean; boite: Boite }
export interface Poids { tri: number; octets: number; texture: number }
export interface Releve { lieu: string; fichier: string; neuf: boolean; boites: Posee[]; voisins: Boite[]; poids: Record<string, { ancienne: Poids | null; nouvelle: Poids; ajoutee?: boolean }>; jamais: string[]; paquet: string; octetsMax: number }
type P3 = [number, number, number];
type Geo = Pick<MailleZone, 'nom' | 'att' | 'idx'>;

const MIO = 1048576;
/** Plafonds écrits dans docs/lieux/ : par boutique (octets, texture), par lieu quand il est plus serré, et les boutiques sous arcades de havre.md, dont la devanture de série n'est qu'une plaque. */
export const PLAFONDS = { octets: 10000, texture: 0.4 * MIO, lieux: { havre: { texture: 0.14 * MIO } } as Record<string, { texture: number }>, tri: { 'havre/painjour': 80, 'havre/pharmacie': 96, 'havre/quai': 110, 'havre/verres': 110 } as Record<string, number>, lieu: { tri: 60000, texture: 24 * MIO } };

const dans = (b: Boite, x: number, y: number, z: number): P3 => { const u = x - b[0], v = y - b[1]; return [u * b[2] + v * b[3], u * b[4] + v * b[5], z]; };
const bornes = (Q: number[][], k: number): [number, number] => { let a = Infinity, b = -Infinity; for (const q of Q) { a = Math.min(a, q[k]); b = Math.max(b, q[k]); } return [a, b]; };
function triangles(m: Geo): P3[][] {
  const p = m.att.position.a, r: P3[][] = [];
  for (let i = 0; i < m.idx.length; i += 3) r.push([0, 1, 2].map(k => { const v = 3 * m.idx[i + k]; return [p[v], -p[v + 2], p[v + 1]] as P3; }));
  return r;
}
const court = (nom: string): string => nom.replace(/^zone-/, '');
const BOUTIQUE = /boutiques/, RELIEF = /mobilier|volumes/, MUR = /murs|pierre|volumes|verre$/;

/** Un triangle `T` du lieu, dans le repère de la boîte, fait-il partie de la devanture qu'elle remplace ? Son centre en décide. */
function ancienne(nom: string, b: Boite, T: P3[]): boolean {
  const boutique = BOUTIQUE.test(nom), c = [0, 1, 2].map(k => (T[0][k] + T[1][k] + T[2][k]) / 3); if (c[0] < b[6] - 0.05 || c[0] > b[7] + 0.05 || c[1] > 2.2) return false;
  // un relief qui déborde chez les voisines est au front entier : la corniche de 20 m de la rue d'Amsterdam partait avec une devanture, et laissait voir le ciel (T1043)
  if (!boutique) { const s = bornes(T, 0); if (s[0] < b[6] - 0.6 || s[1] > b[7] + 0.6) return false; }
  // sous les arcades, les piles, la glace et la salle sont au lieu : seul ce qui est devant la glace (à 45 cm derrière le nu) part
  if (b[9]) return c[1] > (boutique ? -0.42 : 0.02) && c[2] < b[8];
  return c[1] > -8 && c[2] < b[8] + (boutique ? 2 : 0.6);
}
/** Le polygone gardé d'un côté d'un plan : `f` positif reste. */
function trancher(P: number[][], f: (q: number[]) => number): [number[][], number[][]] {
  const de: number[][] = [], hors: number[][] = [];
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) de.push(a); if (u <= 0) hors.push(a); if (u * v < 0) { const m = a.map((q, k) => q + (b[k] - q) * u / (u - v)); de.push(m); hors.push(m); } });
  return [de, hors];
}
export interface Prepare { att: MailleZone['att']; idx: MailleZone['idx']; otes: number }
/** Le maillage du lieu sans l'ancienne devanture, et son mur ouvert là où une boîte n'a jamais été bâtie (`ouvrir`) ; `null` si rien n'y change. */
export function preparer(m: Geo, boites: Boite[], ouvrir: Boite[] = []): Prepare | null {
  const nom = court(m.nom), perce = BOUTIQUE.test(nom) || RELIEF.test(nom), mur = ouvrir.length > 0 && MUR.test(nom) && !BOUTIQUE.test(nom); if (!perce && !mur) return null;
  const cles = Object.keys(m.att), P = m.att.position.a, garde: number[] = [], neufs: number[][] = []; let otes = 0; const total = P.length / 3;
  const lire = (v: number): number[] => { const r = [P[3 * v], -P[3 * v + 2], P[3 * v + 1]]; for (const k of cles) { const { a, t } = m.att[k]; for (let i = 0; i < t; i++) r.push(a[v * t + i]); } return r; };
  for (let i = 0; i < m.idx.length; i += 3) {
    const v = [m.idx[i], m.idx[i + 1], m.idx[i + 2]];
    if (perce && boites.some(b => ancienne(nom, b, v.map(k => dans(b, P[3 * k], -P[3 * k + 2], P[3 * k + 1]))))) { otes++; continue; }
    let morceaux: number[][][] | null = null;
    if (mur) for (const b of ouvrir) {
      const D = v.map(k => dans(b, P[3 * k], -P[3 * k + 2], P[3 * k + 1])), s = bornes(D, 0), d = bornes(D, 1), z = bornes(D, 2);
      if (s[1] < b[6] || s[0] > b[7] || d[0] < -0.65 || d[1] > 1 || z[1] < 0.02 || z[0] > b[8]) continue;
      const suite: number[][][] = [];
      for (let q of morceaux ?? [v.map(lire)]) for (const f of [(w: number[]) => dans(b, w[0], w[1], 0)[0] - b[6], (w: number[]) => b[7] - dans(b, w[0], w[1], 0)[0], (w: number[]) => b[8] - w[2]]) { const [de, hors] = trancher(q, f); if (hors.length > 2) suite.push(hors); q = de; if (q.length < 3) break; }
      morceaux = suite;
    }
    if (!morceaux) { garde.push(...v); continue; }
    for (const q of morceaux) for (let k = 1; k + 1 < q.length; k++) { const n = total + neufs.length; neufs.push(q[0], q[k], q[k + 1]); garde.push(n, n + 1, n + 2); }
  }
  if (garde.length === m.idx.length && !neufs.length) return null;
  const att: MailleZone['att'] = {}; let o = 3;
  for (const k of cles) { const { a, t } = m.att[k], r = new Float32Array(a.length + neufs.length * t), e = o; r.set(a); neufs.forEach((q, i) => { for (let j = 0; j < t; j++) r[a.length + i * t + j] = q[e + j]; }); o += t; att[k] = { a: neufs.length ? r : a, t }; }
  return { att, idx: total + neufs.length > 65535 ? new Uint32Array(garde) : new Uint16Array(garde), otes };
}

/** Un triangle vu en tranches verticales de 10 cm : la part de hauteur qu'il couvre en `s`, entre `bas` et `haut`. */
function tranche(T: P3[], s: number): [number, number, number] | null {
  const z: number[][] = []; T.forEach((a, k) => { const b = T[(k + 1) % 3]; if ((a[0] - s) * (b[0] - s) < 0) { const q = (s - a[0]) / (b[0] - a[0]); z.push([a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]); } });
  return z.length === 2 ? [Math.max(z[0][0], z[1][0]), Math.min(z[0][1], z[1][1]), Math.max(z[0][1], z[1][1])] : null;
}
/** Mètres de la boîte où le mur du lieu bâti est encore fermé, et mètres d'ancienne devanture restés de part et d'autre, hors de toute boutique. */
export function emprise(P: Pick<PaquetZone, 'mailles'>, q: Posee, boites: Boite[], voisins: Boite[]): { mur: number; reste: number } {
  const b = q.boite; if (q.arcade) return { mur: 0, reste: 0 };
  const L = 8, pres = (re: RegExp, sauf: RegExp): P3[][] => P.mailles.filter(m => !m.modele && re.test(m.nom) && !sauf.test(m.nom)).flatMap(triangles).map(t => t.map(([x, y, z]) => dans(b, x, y, z)))
    .filter(t => { const s = bornes(t, 0), d = bornes(t, 1), z = bornes(t, 2); return d[0] > -0.4 && d[1] < 0.4 && d[1] - d[0] < 0.1 && s[1] > b[6] - L && s[0] < b[7] + L && z[1] > 0.5 && z[0] < b[8] - 0.5; });
  const murs = pres(/murs-b|murs-\d|pierre|volumes|murs$/, /boutiques|^(porte|repli|loin)/), devantures = pres(BOUTIQUE, /^(porte|repli|loin)/);
  const plein = (T: P3[][], s: number): number => { const Z = T.map(t => tranche(t, s)).filter(z => z !== null).map(z => [Math.max(z[1], 0.5), Math.min(z[2], b[8] - 0.5)]).filter(z => z[1] > z[0]).sort((u, v) => u[0] - v[0]); let h = 0, haut = 0; for (const [a, c] of Z) { h += Math.max(0, c - Math.max(a, haut)); haut = Math.max(haut, c); } return h / (b[8] - 1); };
  let mur = 0, reste = 0; const prises = [...boites, ...voisins].filter(v => !v[9] && v[4] * b[4] + v[5] * b[5] > 0.99 && Math.abs(dans(b, v[0], v[1], 0)[1]) < 0.5).map(v => { const o = dans(b, v[0], v[1], 0)[0], k = Math.sign(v[2] * b[2] + v[3] * b[3]); return bornes([[o + k * v[6]], [o + k * v[7]]], 0); });
  for (let s = b[6] + 0.25; s < b[7] - 0.2; s += 0.1) if (plein(murs, s) > 0.6) mur += 0.1;
  // les bouts se suivent depuis la boîte : une boutique d'un autre front, plus loin, n'est pas un reste
  for (const k of [-1, 1]) for (let s = (k < 0 ? b[6] : b[7]) + k * 0.15, i = 0; i < L * 10; i++, s += k * 0.1) { if (prises.some(p => s > p[0] - 0.12 && s < p[1] + 0.12) || plein(devantures, s) < 0.3) break; reste += 0.1; }
  return { mur: +mur.toFixed(1), reste: +reste.toFixed(1) };
}

/** Triangles au pire endroit (compte de `part_prise`, tools/lieux/lieu.py), mémoire des textures et octets du lieu bâti. */
export function lieuBati(P: PaquetZone, octets: number): Poids {
  const tri = new Map(P.mailles.map(m => [m.nom, m.tri])); let fixe = 0, pire = 0; for (const m of P.mailles) if (!m.modele) fixe += m.tri;
  const C = P.inst.map(i => ({ p: i.poses, n: [[0, tri.get(i.modele) ?? 0], ...(i.niveaux ?? []).map(([q, d]) => [d, tri.get(q) ?? 0])] as number[][] })), K = [-0.8, -0.4, 0, 0.4, 0.8];
  for (const b of P.sim.aire as unknown as { x: number; y: number; hw: number; hh: number }[]) for (const a of K) for (const c of K) {
    const x = b.x + a * b.hw, z = -(b.y + c * b.hh); let n = 0;
    for (const { p, n: N } of C) for (let k = 0; k < p.length; k += 5) { const d = Math.hypot(x - p[k], z - p[k + 2]); let t = 0; for (const [m, q] of N) if (m <= d) t = q; n += t; }
    pire = Math.max(pire, n);
  }
  return { tri: fixe + pire, octets, texture: P.tex.reduce((n, t) => n + t.l * t.h * (t.c || 4), 0) * 4 / 3 };
}

interface Rect { P: P3[]; U: [number, number][] }
/** Les rectangles d'un maillage (deux triangles à la suite, quatre sommets), avec leur lecture de texture. */
function rectangles(m: Geo, b: Boite): Rect[] {
  const p = m.att.position.a, u = m.att.uv?.a, r: Rect[] = [];
  for (let i = 0; i + 5 < m.idx.length; i += 3) {
    const a = m.idx[i], six = Array.from(m.idx.slice(i, i + 6)); if (new Set(six).size !== 4 || Math.max(...six) !== a + 3) continue;
    const v = [a, a + 1, a + 2, a + 3]; r.push({ P: v.map(k => dans(b, p[3 * k], -p[3 * k + 2], p[3 * k + 1])), U: u ? v.map(k => [u[2 * k], u[2 * k + 1]]) : [] }); i += 3;
  }
  return r;
}
function coupe(T: P3[][], A: P3, B: P3): boolean {
  const moins = (u: P3, v: P3): P3 => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], croix = (u: P3, v: P3): P3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], par = (u: P3, v: P3): number => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], d = moins(B, A);
  return T.some(([a, b, c]) => { const e = moins(b, a), f = moins(c, a), h = croix(d, f), D = par(e, h); if (Math.abs(D) < 1e-9) return false; const s = moins(A, a), u = par(s, h) / D, q = croix(s, e), v = par(d, q) / D, t = par(f, q) / D; return u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1; });
}
/** Les règles de `t553` sur les seules devantures du numéro (`G` : le petit paquet d'apercu.py) : une phrase par défaut. Sous des arcades, ni glace ni salle : elles sont au lieu. */
export function juger(G: Pick<PaquetZone, 'mailles' | 'tex'>, posees: Posee[]): string[] {
  const F: string[] = [], de = (re: RegExp): MailleZone[] => G.mailles.filter(m => re.test(m.nom)), feuille = G.tex.find(t => t.nom === 'boutiques')!, m2 = (n: number): string => n.toFixed(2).replace('.', ',') + ' m';
  for (const { cle, boite: b, arcade } of posees) {
    const dit = (t: string): void => { const l = `${cle} : ${t}`; if (!F.includes(l)) F.push(l); }, [s0, s1] = [b[6], b[7]], du = (Q: number[][]): boolean => { const s = bornes(Q, 0), d = bornes(Q, 1); return d[0] > -3 && d[1] < 4 && s[0] > s0 - 0.6 && s[1] < s1 + 0.6; }, ici = (m: Geo): P3[][] => triangles(m).map(t => t.map(q => dans(b, ...q)));
    const noms = de(/-boutiques-(ombre|soleil)$/).flatMap(m => rectangles(m, b)).filter(({ P: Q, U }) => { const z = bornes(Q, 2), l = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]); return du(Q) && bornes(Q, 1)[0] > -0.25 && z[0] > 2.2 && z[1] - z[0] > 0.3 && z[1] - z[0] < 0.75 && l > 1.2 && U.length > 0 && Math.abs(U[1][0] - U[0][0]) * feuille.l > 30 && Math.abs(Q[1][0] - Q[0][0]) > 0.99 * l; });
    if (!noms.length && !arcade) dit('aucune enseigne de face à hauteur de bandeau (plus de 2,20 m du sol, 30 à 75 cm de haut, plus de 1,20 m de long)');
    const relief = de(/-(mobilier\d?|volumes|boutiques-(ombre|soleil|relief))$/).flatMap(ici), sens = Math.sign(-b[5] * b[2] + b[4] * b[3]);
    for (const { P: Q, U } of noms) {
      const s = bornes(Q, 0), lu = (U[1][0] - U[0][0]) * feuille.l, haut = (U[3][1] - U[0][1]) * feuille.h, ou = `l’enseigne en s = ${s.map(q => q.toFixed(2)).join(' à ')}`;
      if (s[0] < s0 - 0.03 || s[1] > s1 + 0.03) dit(`${ou} déborde de sa façade (${s0.toFixed(2)} à ${s1.toFixed(2)})`);
      if ((Q[1][0] - Q[0][0]) * sens <= 0 || lu <= 0 || haut <= 0) { dit(`${ou} se lit à l’envers`); continue; }
      const e = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]) / (Q[3][2] - Q[0][2]) / (lu / haut) - 1; if (Math.abs(e) >= 0.2) dit(`${ou} est ${e > 0 ? 'étirée' : 'serrée'} de ${Math.round(Math.abs(e) * 100)} % en largeur (20 % au plus)`);
      let n = 0; for (let k = 0.05; k < 1; k += 0.1) for (const z of [0.2, 0.5, 0.8]) { const B = [0, 1, 2].map(i => Q[0][i] + (Q[1][i] - Q[0][i]) * k + (Q[3][i] - Q[0][i]) * z); if (coupe(relief, [B[0], B[1] + 1.52, B[2] + (2.4 - B[2]) * 1.5 / 8], [B[0], B[1] + 0.02, B[2]])) n++; }
      if (n) dit(`${ou} est cachée par un store, un drapeau ou une corniche en ${n} points sur 30, vue de 8 m`);
    }
    if (arcade) continue;
    const V = de(/-boutiques-verre$/).flatMap(m => rectangles(m, b)).filter(r => du(r.P)).map(r => r.P), T = de(/-(boutiques-(verre|ombre|soleil|relief)|mobilier\d?)$/).flatMap(ici).filter(t => { const s = bornes(t, 0), d = bornes(t, 1); return d[1] < 0 && d[0] > -4 && d[1] - d[0] < 0.05 && s[1] > s0 && s[0] < s1; }), vides: number[] = []; let n = 0;
    for (let s = s0 + 0.05; s < s1; s += 0.1) {
      const G2 = V.flatMap(Q => { const t = tranche4(Q, s); return t && t[2] - t[1] > 1.2 ? [t] : []; }); if (!G2.length) continue; n++;
      const d = Math.max(...G2.map(x => x[0])), recul = d < -0.2 ? 0.005 : 0.5; let h = 0, bas = 0, haut = -1;
      for (const [, a, c] of T.map(t => tranche(t, s)).filter(x => x !== null).filter(x => x[0] < d - recul).sort((x, y) => x[1] - y[1])) { if (a > haut + 0.03) bas = a; haut = Math.max(haut, c); h = Math.max(h, haut - bas); }
      if (h < 1.5) vides.push(s);
    }
    if (n <= 5) dit('aucune glace de plus de 1,20 m de haut');
    else if (vides.length / n >= 0.1) dit(`face manquante ou collée à la glace : pas de fond à 50 cm derrière elle sur ${m2(vides.length / 10)} (s = ${vides[0].toFixed(2)} à ${vides[vides.length - 1].toFixed(2)})`);
  }
  return F;
}
function tranche4(Q: P3[], s: number): [number, number, number] | null {
  const z: number[][] = []; Q.forEach((a, k) => { const b = Q[(k + 1) % Q.length]; if ((a[0] - s) * (b[0] - s) < 0) { const q = (s - a[0]) / (b[0] - a[0]); z.push([a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]); } });
  return z.length === 2 ? [Math.max(z[0][0], z[1][0]), Math.min(z[0][1], z[1][1]), Math.max(z[0][1], z[1][1])] : null;
}

const mil = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ' '), mio = (n: number): string => (n / MIO).toFixed(2).replace('.', ',');
/** Le poids de chaque boutique contre ses plafonds, puis ce qui reste au lieu. `sortis` : triangles que le lieu bâti a aujourd'hui à cette place. */
export function poids(r: Releve, L: Poids, sortis: number): { lignes: string[]; fautes: string[] } {
  const lignes: string[] = [], fautes: string[] = []; let tri = 0, dO = 0, dT = 0;
  for (const [cle, { ancienne: a, nouvelle: n, ajoutee }] of Object.entries(r.poids)) {
    const maxT = PLAFONDS.tri[`${r.lieu}/${cle}`] ?? a?.tri, maxX = PLAFONDS.lieux[r.lieu]?.texture ?? PLAFONDS.texture, signe = (v: number, m: number | undefined): string => (m === undefined ? '' : v > m ? ' DÉPASSÉ' : ' ok');
    tri += n.tri; dO += n.octets - (a?.octets ?? 0); dT += n.texture - (a?.texture ?? 0);
    lignes.push(`${cle}${ajoutee ? ' (ajoutée ; plafond : la devanture ordinaire de son métier)' : ''} : ${n.tri} triangles sur ${maxT ?? '?'}${signe(n.tri, maxT)} ; environ ${mil(n.octets)} octets sur ${mil(PLAFONDS.octets)}${signe(n.octets, PLAFONDS.octets)} ; ${mio(n.texture)} Mio de texture sur ${mio(maxX)}${signe(n.texture, maxX)}`);
    if (maxT !== undefined && n.tri > maxT) fautes.push(`${cle} : ${n.tri - maxT} triangles de trop`);
    if (n.octets > PLAFONDS.octets) fautes.push(`${cle} : environ ${mil(n.octets - PLAFONDS.octets)} octets de trop`);
    if (n.texture > maxX) fautes.push(`${cle} : ${mio(n.texture - maxX)} Mio de texture de trop`);
  }
  const apres = L.tri - sortis + tri; lignes.push(`Lieu ${r.lieu}, paquet bâti ${r.paquet} : ${mil(L.tri)} triangles au pire sur ${mil(PLAFONDS.lieu.tri)} ; avec ce numéro environ ${mil(apres)}, reste ${mil(PLAFONDS.lieu.tri - apres)}`);
  lignes.push(`  reste ${mil(r.octetsMax - L.octets)} octets et ${mio(PLAFONDS.lieu.texture - L.texture)} Mio de texture au paquet bâti ; ce numéro, face à la devanture de série : ${dO < 0 ? '−' : '+'}${mil(Math.abs(dO))} octets et ${dT < 0 ? '−' : '+'}${mio(Math.abs(dT))} Mio (à 8 ko près : le mur et les voisines changent aussi)`);
  if (apres > PLAFONDS.lieu.tri) fautes.push(`lieu : ${mil(apres - PLAFONDS.lieu.tri)} triangles de trop au pire endroit`);
  return { lignes, fautes };
}
