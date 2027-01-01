// T743 : la lumière du dedans d'une devanture proche (docs/lieux/devantures-hd.md). Son atlas porte déjà les lampes et les ombres ; la matière
// éclairée du jeu n'y ajoutait qu'un gain (ciel et sol, pour la normale de la façade) et le reflet du ciel sur le laiton, au prix de sept lectures
// de texture et de tout le calcul de reflet à chaque pixel. Ce gain est calculé ici une fois, par sommet, et la salle se dessine sans éclairage :
// une lecture, avec un programme lié au chargement (`BASE_DEDANS`). Rien d'autre ne change : mêmes triangles, même atlas, même maillage.
// Réservé aux salles que le soleil n'atteint pas : ailleurs les nuages passent dans la vitrine, la matière éclairée reste.
import type { MailleZone } from './paquet';

/** Matière du lointain qui prête son programme : carte, couleurs de sommet, opaque (lointain.ts, façades et toits). Le jour, ses teintes de nuit valent 1,
 *  et sa brume ne commence qu'à 110 m : de près, elle rend la carte telle quelle. */
export const BASE_DEDANS = 'lointain-plat';
type Nuanceur = { uniforms: Record<string, unknown>; fragmentShader: string };
type Prete = { name: string; onBeforeCompile: (sh: never, r: never) => void; customProgramCacheKey: () => string };
/** Ajoute au crochet de `m` un voile (`uVoile`, nul au loin) : le reflet du ciel sur la matière mate du dedans. `aussi` prend le même crochet et la même clé,
 *  donc le même programme : les toits le partageaient déjà avec les façades, mais par l'égalité fortuite de leurs clés. */
export function voiler(m: Prete, aussi?: Prete): void {
  const avant = m.onBeforeCompile;
  m.name = BASE_DEDANS; m.customProgramCacheKey = () => BASE_DEDANS;
  m.onBeforeCompile = (sh: Nuanceur, r: never) => { avant.call(m, sh as never, r); sh.uniforms.uVoile = { value: [0, 0, 0] };
    sh.fragmentShader = 'uniform vec3 uVoile;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += uVoile;\n#include <opaque_fragment>'); };
  if (aussi) { aussi.name = m.name; aussi.customProgramCacheKey = m.customProgramCacheKey; aussi.onBeforeCompile = m.onBeforeCompile; }
}
type V3 = readonly [number, number, number];
/** Le ciel des reflets (la toile de `toileEnv`) en petit : `px`, linéaire, de haut en bas, dans le sens de `equirectUv`. */
export interface CielBas { l: number; h: number; px: Float32Array }
/** Celui du jeu, rempli par `ciel()` (decor/ciel.ts), vide avant. Tenu ici : `zones.ts` ne doit pas entraîner tout le décor. */
export const CIEL_BAS: CielBas = { l: 64, h: 32, px: new Float32Array(0) };
/** Lumières du jour, en linéaire : `ciel` et `sol` de l'hémisphère et le soleil, intensités comprises ; `vers` : du sol vers le soleil ; `env` : part de la carte des reflets. */
export interface Lumiere { ciel: V3; sol: V3; soleil: V3; vers: V3; env: number }
/** Ce que la matière vitrée fait de plus au métal (palais.ts) : normale relevée, reflet renforcé. */
export interface Metal { levee: number; reflet: number }
/** D'où l'on regarde le laiton pour figer son reflet : à 3 m de la vitrine, les yeux à 1,7 m. */
export const OEIL = { recul: 3, haut: 1.7 };

/** Le ciel des reflets, réduit d'une toile RVBA (sRVB) : moyenne linéaire des pixels de chaque case. */
export function reduireCiel(q: ArrayLike<number>, w: number, h: number, l = 64, n = 32): CielBas {
  const px = new Float32Array(3 * l * n), lin = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4)), a = w / l, b = h / n, pas = Math.max(1, a >> 2);
  for (let y = 0; y < n; y++) for (let x = 0; x < l; x++) {
    let k = 0; const o = 3 * (y * l + x);
    for (let v = y * b; v < (y + 1) * b; v += pas) for (let u = x * a; u < (x + 1) * a; u += pas) { const i = 4 * (v * w + u); k++; for (let c = 0; c < 3; c++) px[o + c] += lin[q[i + c]]; }
    for (let c = 0; c < 3; c++) px[o + c] /= k;
  }
  return { l, h: n, px };
}
/** Le ciel vu dans la direction `r` à la rugosité `rug`, comme le flou de la carte des reflets de Three.js (GGX) ; à 1, l'éclairement diffus. */
export function flouCiel(c: CielBas, r: V3, rug: number): [number, number, number] {
  const a = Math.max(0.05, rug * rug), a2 = a * a - 1, s: [number, number, number] = [0, 0, 0]; let poids = 0;
  for (let y = 0; y < c.h; y++) {
    const t = (0.5 - (y + 0.5) / c.h) * Math.PI, ct = Math.cos(t), ry = r[1] * Math.sin(t);
    for (let x = 0; x < c.l; x++) {
      const f = ((x + 0.5) / c.l - 0.5) * 2 * Math.PI, d = (r[0] * Math.cos(f) + r[2] * Math.sin(f)) * ct + ry; if (d <= 0) continue;
      const q = 0.5 * (1 + d) * a2 + 1, w = d * ct / (q * q), o = 3 * (y * c.l + x);
      poids += w; for (let k = 0; k < 3; k++) s[k] += w * c.px[o + k];
    }
  }
  return poids ? [s[0] / poids, s[1] / poids, s[2] / poids] : s;
}
/** Part du ciel renvoyée par une matière de rugosité `rug` vue sous le cosinus `nv` : [échelle de F0, ajout], l'intégrale que Three.js lit dans sa table. */
export function partReflet(rug: number, nv: number): [number, number] {
  const a = Math.max(0.002, rug * rug), a2 = a * a, v = Math.max(1 / 32, nv), vx = Math.sqrt(1 - v * v), N = 32; let x = 0, y = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u = (i + 0.5) / N, f = (j + 0.5) / N * Math.PI, ch = Math.sqrt((1 - u) / (1 + (a2 - 1) * u)), sh = Math.sqrt(1 - ch * ch), vh = vx * sh * Math.cos(f) + v * ch, l = 2 * vh * ch - v;
    if (l <= 0 || vh <= 0) continue;
    const g = 2 * l * vh / (ch * (l * Math.sqrt(a2 + (1 - a2) * v * v) + v * Math.sqrt(a2 + (1 - a2) * l * l))), F = (1 - vh) ** 5; x += (1 - F) * g; y += F * g;
  }
  return [x / (N * N), y / (N * N)];
}
/** Le soleil touche-t-il la salle ? Sa matière ne porte qu'une normale, celle de la façade (ou l'envers, B1087) : c'est la plus fréquente. */
export function auSoleil(normales: ArrayLike<number>, vers: V3): boolean {
  let eclaires = 0; const n = normales.length;
  for (let i = 0; i < n; i += 3) if (normales[i] * vers[0] + normales[i + 1] * vers[1] + normales[i + 2] * vers[2] > 0) eclaires++;
  return eclaires * 6 > n;
}
const unite = (x: number, y: number, z: number): [number, number, number] => { const n = Math.hypot(x, y, z) || 1; return [x / n, y / n, z / n]; };
/** Ce que la salle reçoit : `couleurs`, le gain de chaque sommet sur l'atlas ; `voile`, le reflet du ciel qui s'y ajoute, le même partout. */
export interface LumiereDedans { couleurs: Float32Array; voile: [number, number, number] }
/** Lumière des sommets de la salle `m` : ce que la matière éclairée du jeu multiplierait à son atlas. Le masque du métier (`l` × `h`, vert : rugosité,
 *  bleu : métal) dit où est le laiton ; la matière mate ne dépend que de la normale, calculée une fois. `oeil` : voir OEIL. */
export function* lumiereDedans(m: MailleZone, masque: { l: number; h: number; data: ArrayLike<number> }, ciel: CielBas, L: Lumiere, M: Metal, oeil: V3): Generator<void, LumiereDedans, void> {
  const p = m.att.position.a, no = m.att.normal.a, uv = m.att.uv.a, n = p.length / 3, sortie = new Float32Array(3 * n), mats = new Map<string, { diffus: V3; soleil: number; rebond: V3; un: number }>(), vus = new Map<string, V3>(), voile: [number, number, number] = [0, 0, 0]; const aires = new Float32Array(n), ix = m.idx; let metaux = 0, mates = 0;
  // le voile, le même partout, se moyenne sur ce que l'œil voit : chaque triangle tourné vers lui, selon la place qu'il prend dans la vue
  for (let i = 0; i + 2 < ix.length; i += 3) {
    if (i % 1536 === 1533) yield;
    const [a, b, c] = [3 * ix[i], 3 * ix[i + 1], 3 * ix[i + 2]], u = [0, 1, 2].map(k => p[b + k] - p[a + k]), w = [0, 1, 2].map(k => p[c + k] - p[a + k]), o = [0, 1, 2].map(k => oeil[k] - p[a + k]);
    const s = Math.max(0, (u[1] * w[2] - u[2] * w[1]) * o[0] + (u[2] * w[0] - u[0] * w[2]) * o[1] + (u[0] * w[1] - u[1] * w[0]) * o[2]) / (Math.hypot(...o) ** 3 || 1); for (const k of [a, b, c]) aires[k / 3] += s;
  }
  yield;
  for (let i = 0; i < n; i++) {
    if (i % 512 === 511) yield;
    const x = Math.min(masque.l - 1, Math.max(0, Math.floor(uv[2 * i] * masque.l))), y = Math.min(masque.h - 1, Math.max(0, Math.floor(uv[2 * i + 1] * masque.h))), t = 4 * (y * masque.l + x);
    const rug = masque.data[t + 1] / 255, met = masque.data[t + 2] / 255, N: V3 = [no[3 * i], no[3 * i + 1], no[3 * i + 2]], cle = N.join();
    const vers = unite(oeil[0] - p[3 * i], oeil[1] - p[3 * i + 1], oeil[2] - p[3 * i + 2]), nvm = Math.max(0, N[0] * vers[0] + N[1] * vers[1] + N[2] * vers[2]), pas = masque.data[t + 1] + ',' + Math.round(nvm * 8);
    let mat = mats.get(cle + pas);   // une matière par rugosité exacte : à 1/32 près, la première venue prêtait son reflet à sa voisine, 2,8 % d'écart en vue rasante (Caramel, T901)
    if (!mat) {
      const e = flouCiel(ciel, N, 1), s = 0.5 + 0.5 * N[1], k = Math.max(0, N[0] * L.vers[0] + N[1] * L.vers[1] + N[2] * L.vers[2]), [fx, fy] = partReflet(rug, Math.round(nvm * 8) / 8);
      const un = 0.04 * fx + fy, ems = 1 - fx - fy, mo = 0.04 + 0.96 * 0.047619, multi = un * mo / (1 - ems * mo) * ems;   // F0 0,04 et rebonds, comme la matière physique
      const recu = [0, 1, 2].map(c => (L.sol[c] * (1 - s) + L.ciel[c] * s) / Math.PI + e[c] * L.env);
      mats.set(cle + pas, mat = { diffus: recu.map(v => v * (1 - un - multi)) as unknown as V3, soleil: k / Math.PI, rebond: recu.map(v => v * multi) as unknown as V3, un }); yield;
    }
    // le soleil direct : la matière éclairée lui ôte la seule part de Fresnel au demi-angle (F0 0,04), pas tout ce qu'elle renvoie (B1712) ; elle dépend de l'œil, sommet par sommet
    const vh = Math.sqrt(Math.max(0, (1 + vers[0] * L.vers[0] + vers[1] * L.vers[1] + vers[2] * L.vers[2]) / 2)), direct = mat.soleil * (0.96 - 0.96 * (1 - vh) ** 5);
    const diffus = [0, 1, 2].map(c => mat.diffus[c] + L.soleil[c] * direct);
    if (met < 0.02) {
      sortie.set(diffus, 3 * i);
      // la direction vue : le miroir de l'œil, ramené vers la normale à mesure que la matière est rugueuse ; à normale retournée (B1087) elle change beaucoup d'un point à l'autre
      const q = rug ** 4, d = 2 * (N[0] * vers[0] + N[1] * vers[1] + N[2] * vers[2]), r = unite((d * N[0] - vers[0]) * (1 - q) + N[0] * q, (d * N[1] - vers[1]) * (1 - q) + N[1] * q, (d * N[2] - vers[2]) * (1 - q) + N[2] * q);
      const ou = Math.round(rug * 16) + ',' + r.map(v => Math.round(v * 5)).join(); let vu = vus.get(ou); if (!vu) { vus.set(ou, vu = flouCiel(ciel, r, rug)); if (vus.size % 16 === 0) yield; }
      mates += aires[i]; for (let c = 0; c < 3; c++) voile[c] += (vu[c] * L.env * mat.un + mat.rebond[c]) * aires[i]; continue;
    }
    // laiton : le ciel renvoyé vers l'œil, et l'éclat du soleil
    const [a, b, c] = unite(N[0], N[1] + M.levee * met, N[2]), v = unite(oeil[0] - p[3 * i], oeil[1] - p[3 * i + 1], oeil[2] - p[3 * i + 2]), nv = Math.max(0.05, a * v[0] + b * v[1] + c * v[2]);
    const r = unite(2 * nv * a - v[0], 2 * nv * b - v[1], 2 * nv * c - v[2]), e = flouCiel(ciel, r, rug), nl = Math.max(0, a * L.vers[0] + b * L.vers[1] + c * L.vers[2]);
    const H = unite(v[0] + L.vers[0], v[1] + L.vers[1], v[2] + L.vers[2]), nh = Math.max(0, a * H[0] + b * H[1] + c * H[2]), al = rug * rug, q = nh * nh * (al * al - 1) + 1, vis = 0.5 / Math.max(1e-4, 2 * nl * nv * (1 - al) + (nl + nv) * al);
    for (let k = 0; k < 3; k++) sortie[3 * i + k] = diffus[k] * (1 - met) + met * (e[k] * L.env * (1 + M.reflet * met) + L.soleil[k] * nl * vis * al * al / (Math.PI * q * q));
    if (++metaux % 24 === 0) yield;
  }
  return { couleurs: sortie, voile: voile.map(v => v / (mates || 1)) as [number, number, number] };
}
/** T767 (docs/lieux/devantures-hd.md) : `aFen.w` d'un sommet dont la lumière est déjà cuite (`figerDedans`) : `aFen.xyz` est alors
 *  le gain sur la carte, et le pixel sort avant tout le calcul d'éclairage. Un triangle l'est par ses trois sommets ou pas du tout. Ailleurs (0 ou 1,
 *  un attribut absent rend 1), rien ne change. */
export const FIGE = -9;
/** T767 : ce qui se fige du dedans d'une devanture faite d'un seul maillage : à plus de `fond` m derrière la façade, et mat (métal du masque au plus
 *  `metal`, rugosité d'au moins `rugosite`, sur 255) : ni la vitrerie, ni le laiton, ni un vernis, dont le reflet suit l'œil. À 128, les sacs satinés de
 *  Théma perdaient en vue rasante un reflet qui se voyait (13 sur 255) ; à 160 ils restent éclairés. */
export const FIGER = { fond: 0.3, metal: 5, rugosite: 160 };
/** Les sommets des triangles de `m` à figer (1), les autres (0). Le pied de la devanture `c` est en repère du jeu, y vers le nord. Un triangle que touche
 *  le soleil reste éclairé (les nuages y passent), comme celui qui partage un sommet avec un triangle éclairé : sinon une couture se verrait entre eux. */
export function* aFiger(m: MailleZone, masque: { l: number; h: number; data: ArrayLike<number> }, c: { x: number; y: number; nx: number; ny: number }, vers: V3): Generator<void, Uint8Array, void> {
  const p = m.att.position.a, no = m.att.normal.a, uv = m.att.uv.a, ix = m.idx, n = p.length / 3, nt = ix.length / 3, sommet = new Uint8Array(n), oui = new Uint8Array(nt), { l, h, data } = masque;
  for (let i = 0; i < n; i++) sommet[i] = (p[3 * i] - c.x) * c.nx - (p[3 * i + 2] + c.y) * c.ny <= -FIGER.fond && no[3 * i] * vers[0] + no[3 * i + 1] * vers[1] + no[3 * i + 2] * vers[2] <= 0 ? 1 : 0;
  yield; let lus = 0;
  for (let t = 0; t < nt; t++) {
    const s = [ix[3 * t], ix[3 * t + 1], ix[3 * t + 2]]; if (!s.every(i => sommet[i])) continue;
    const U = s.map(i => uv[2 * i]), V = s.map(i => uv[2 * i + 1]), x0 = Math.floor(Math.min(...U) * l), x1 = Math.ceil(Math.max(...U) * l) - 1, y0 = Math.floor(Math.min(...V) * h), y1 = Math.ceil(Math.max(...V) * h) - 1;
    if (x0 < 0 || y0 < 0 || x1 >= l || y1 >= h) continue;   // une carte répétée : rien à lire d'avance
    let mat = 1; for (let y = y0; mat && y <= Math.max(y0, y1); y++) for (let x = x0; x <= Math.max(x0, x1); x++) { const e = 4 * (y * l + x); if (data[e + 2] > FIGER.metal || data[e + 1] < FIGER.rugosite) { mat = 0; break; } }
    oui[t] = mat; lus += (Math.max(0, x1 - x0) + 1) * (Math.max(0, y1 - y0) + 1) + 16; if (lus > 20000) { lus = 0; yield; }
  }
  for (let change = true; change;) {
    change = false; yield;
    for (let t = 0; t < nt; t++) if (!oui[t]) for (let k = 0; k < 3; k++) sommet[ix[3 * t + k]] = 0;
    for (let t = 0; t < nt; t++) if (oui[t] && !(sommet[ix[3 * t]] && sommet[ix[3 * t + 1]] && sommet[ix[3 * t + 2]])) { oui[t] = 0; change = true; }
  }
  sommet.fill(0); for (let t = 0; t < nt; t++) if (oui[t]) for (let k = 0; k < 3; k++) sommet[ix[3 * t + k]] = 1;
  return sommet;
}
/** Fige la lumière du dedans de `m` dans son `aFen` (`FIGE`, lu par `fenetreShader`, decor/fenetres-nuit.ts) : même maillage, même matière, donc ni appel ni programme de plus.
 *  Rend le voile à donner à sa matière (`uVoileFige`), ou `null` si rien n'est à figer. */
export function* figerDedans(m: MailleZone, masque: { l: number; h: number; data: ArrayLike<number> }, c: { x: number; y: number; nx: number; ny: number }, ciel: CielBas, L: Lumiere, M: Metal): Generator<void, [number, number, number] | null, void> {
  const F = yield* aFiger(m, masque, c, L.vers), rang = new Int32Array(F.length), garde: number[] = [], fen = m.att.aFen.a;
  for (let i = 0; i < F.length; i++) if (F[i]) { rang[i] = garde.length; garde.push(i); }
  if (!garde.length) return null;
  const pris = (k: string, t: number) => { const a = new Float32Array(t * garde.length), de = m.att[k].a; garde.forEach((i, j) => { for (let q = 0; q < t; q++) a[t * j + q] = de[t * i + q]; }); return { a, t }; };
  const idx: number[] = []; for (let t = 0; t < m.idx.length; t += 3) if (F[m.idx[t]] && F[m.idx[t + 1]] && F[m.idx[t + 2]]) idx.push(rang[m.idx[t]], rang[m.idx[t + 1]], rang[m.idx[t + 2]]);
  yield;
  const { couleurs, voile } = yield* lumiereDedans({ ...m, att: { position: pris('position', 3), normal: pris('normal', 3), uv: pris('uv', 2) }, idx: Uint32Array.from(idx) }, masque, ciel, L, M, oeilDe(c));
  garde.forEach((i, j) => { fen.set([couleurs[3 * j], couleurs[3 * j + 1], couleurs[3 * j + 2], FIGE], 4 * i); });
  return voile;
}
/** L'œil de `OEIL` devant la devanture `c`, en repère du rendu. */
export const oeilDe = (c: { x: number; y: number; nx: number; ny: number }): V3 => [c.x + c.nx * OEIL.recul, OEIL.haut, -(c.y + c.ny * OEIL.recul)];
