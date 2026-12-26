// Monde de Noël : les objets de la place (grand sapin, marché, patinoire et ses guirlandes, statues de glace, bonshommes, cadeaux) et le stand de tir du stade. Géométries à couleurs de sommets,
// fusionnées en deux maillages (facettes, lisse) avec les matières communes ; la neige du dessus vient de la matière (neige.ts).
import * as THREE from 'three';
import { groundAt, SLAB_H } from '@shared/world';
import { BONSHOMMES, CANNES, CHALETS, ENTREES, LANTERNES, PATINOIRE, plaques, RENNES_LIBRES, SAPIN, SAPINEAUX, SOLDATS, STAND, STATUES } from '@shared/noel';
import { sur } from '@shared/stade';
import { ANNEAU_GLACE, COULOIR } from '@shared/vitesse';
import { renneDebout } from './traineau';
import { PLAQUE_R } from '@shared/biathlon';
import { box, colored, cyl, rng, type Part } from './outils';
import { mipsDecoupe } from './feuillage';

export interface Lampe { x: number; y: number; z: number; c: number; k: number }   // repère de la scène ; k : clignote (0) ou fixe
/** Lueur additive : disque au sol [x, y, rayon, teinte, force], ou rectangle éclairé (quatre coins, scène). */
export type Lueur = { d: [number, number, number, number, number] } | { q: THREE.Vector3[]; c: number; a: number };
export interface Objets { facettes: THREE.BufferGeometry[]; lisses: THREE.BufferGeometry[]; lampes: Lampe[]; lueurs: Lueur[] }

const ROUGE = 0xb3141f, OR = 0xe0a83a, VERT = 0x17573a, BLANC = 0xe6ecf4, BOIS = 0x6d4426, BOIS2 = 0x54331c, GUIRLANDE = [0xff5a3c, 0xffc35a, 0x5ae08a, 0x5aa8ff, 0xff7ad0];
export const boulette = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => (r < 0.15 ? new THREE.IcosahedronGeometry(r, 0) : new THREE.SphereGeometry(r, 7, 5)).scale(sx, sy, sz).translate(x, y, z);
export const pose = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry)).translate(x, y, z);
export const cone = (r: number, h: number, s: number, x = 0, y = 0, z = 0) => new THREE.ConeGeometry(r, h, s).translate(x, y, z);
/** Câble à trois pans qui suit des points. */
function cable(pts: THREE.Vector3[], r: number): THREE.BufferGeometry { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, r, 3); }
/** Guirlande tendue entre deux points, avec sa flèche ; pose ses lampes. */
function guirlande(o: Objets, a: THREE.Vector3, b: THREE.Vector3, fleche: number, n: number, teintes = GUIRLANDE): void {
  const pts: THREE.Vector3[] = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= fleche * 4 * t * (1 - t); pts.push(p); if (i && i < n) o.lampes.push({ x: p.x, y: p.y - 0.07, z: p.z, c: teintes[i % teintes.length], k: i }); }
  o.lisses.push(colored([[cable(pts.filter((_, i) => i % 3 === 0 || i === n), 0.018), 0x1c2430]]));
}

// --- Grand sapin (T296) : étages de branches qui ploient. Une branche, c'est une palme de rameaux découpée dans une image
// d'aiguilles, un rideau de rameaux pendu sous sa nervure et un pompon en travers au bout (cartes), un dessous sombre et un
// coussin de neige posé dessus (opaques). Rien ne lit la neige des matériaux : elle est ici une forme, en haut des branches seulement. ---
/** Réglages du sapin (m). `pied` : hauteur du premier étage, le tronc se voit dessous ; `portee` : longueur des branches du bas ;
 *  `ploie` : flèche d'une branche, en longueurs ; `coeur` : rayon du cœur sombre, en portées ; `vue` : sommets des cylindres posés
 *  pour la règle de la caméra (decor/devant.ts) ; `marge` : ce que leur rayon ajoute à la portée de l'étage (en portées, puis en m). */
export const SAPIN_V = { etages: 17, pied: 3.2, portee: 5.3, ploie: 0.36, coeur: 0.42, vue: [4.4, 7, 9.6, 12.2, 14.8, 17.6], marge: [1.16, 0.1] };
const etage = (e: number) => { const t = e / (SAPIN_V.etages - 1); return { t, y: SAPIN_V.pied + (SAPIN.z - SAPIN_V.pied - 1) * Math.pow(t, 0.92), L: SAPIN_V.portee * Math.pow(1 - t, 0.82) + 0.35 }; };
/** Cylindres (rayon, sommet) qui enveloppent les branches, du sol au sommet, du plus large au plus étroit : la règle de la caméra
 *  ne voit sinon que le tronc. Chacun prend le rayon du plus bas étage qui dépasse le cylindre d'en dessous. */
export const SAPIN_VUE: [number, number][] = SAPIN_V.vue.map((z, k) => { let e = 0; while (k && e < SAPIN_V.etages - 1 && etage(e).y + 0.4 < SAPIN_V.vue[k - 1]) e++; return [etage(e).L * SAPIN_V.marge[0] + SAPIN_V.marge[1], z]; });
/** Les deux maillages du sapin : `opaque` (neige, dessous des branches, cœur ; couleurs par sommet, normales lissées) et `cartes`
 *  (palmes, rideaux et pompons, avec leurs coordonnées dans l'image d'aiguilles ; la couleur par sommet y est la lumière). */
export interface Sapin { opaque: THREE.BufferGeometry; cartes: THREE.BufferGeometry }
const LUM = 0xc4cfed, DESSOUS = 0x0c3322, COEUR = 0x07160f, NEIGE_BORD = 0xbccbe6;
function sapin(o: Objets): Sapin {
  const r = rng(24), H = SAPIN.z, x0 = SAPIN.x, z0 = -SAPIN.y, C = new THREE.Color(), G = new THREE.Color();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), boules: Part[] = [], teintes = [ROUGE, OR, ROUGE, 0xc9d3e2, OR, 0x1f4fa0];
  // `g` : ce que la lampe de la branche ajoute à la couleur d'un sommet tout contre elle (l'opaque est éclairé en bleu par la scène : le rouge y pèse plus)
  const A = { p: [] as number[], c: [] as number[], i: [] as number[], uv: [] as number[], g: [1.15, 0.72, 0.2] }, B = { p: [] as number[], c: [] as number[], i: [] as number[], uv: [] as number[], g: [1.1, 1.1, 1.1] };
  let lampe = V(0, -99, 0);
  /** Sommet : couleur × k, réchauffée près de la lampe de la branche (`lu` : part de cette lueur). */
  const som = (m: typeof A, p: THREE.Vector3, hex: number, k: number, lu: number, u = 0, v = 0) => {
    const g = lu * Math.exp(-p.distanceToSquared(lampe) / 0.5); C.setHex(hex).multiplyScalar(k);
    m.p.push(x0 + p.x, p.y, z0 + p.z); m.c.push(C.r + g * G.r * m.g[0], C.g + g * G.g * m.g[1], C.b + g * G.b * m.g[2]); m.uv.push(u, 1 - v); return m.p.length / 3 - 1; };
  // demi-largeur d'une palme le long de sa nervure (1 : la plus large), et ombre vers le tronc
  const hw = (u: number) => 0.58 + 0.42 * Math.sin(Math.PI * Math.pow(Math.min(1, u * 0.95 + 0.05), 0.9)), prof = (u: number) => 0.3 + 0.7 * Math.min(1, u * 1.4);
  const US = [0, 0.27, 0.54, 0.8, 1.06], VS = [0.02, 0.27, 0.52, 0.77, 1], UR = [0.26, 0.5, 0.75, 1], HR = [0.7, 1, 1, 0.7], NL = [0.45, 0.85, 0.95, 0.8, 0.3], NH = [0.45, 1, 1.1, 0.85, 0.35];
  for (let e = 0; e < SAPIN_V.etages; e++) {
    const { t, y, L } = etage(e), n = Math.max(6, Math.round(20 - 13 * t)), ph = r() * 6.28;
    for (let b = 0; b < n; b++) {
      const a = ph + (b + (r() - 0.5) * 0.35) / n * Math.PI * 2, l = L * (0.88 + r() * 0.2), dx = Math.cos(a), dz = Math.sin(a), k = 0.8 + r() * 0.4, w = (0.62 * (1 - t) + 0.2) * (l / L), wc = 1.2 * w, mir = r() < 0.5 ? 1 : -1;
      // nervure : monte un peu, ploie sous la neige, relève le bout
      const axe = (u: number) => V(dx * l * u, y + l * (0.0875 * Math.sin(u * 2.4) - SAPIN_V.ploie * u * u + 0.06 * u ** 4), dz * l * u);
      const cote = (p: THREE.Vector3, s: number, f: number) => V(p.x - dz * s * f, p.y - 0.38 * f, p.z + dx * s * f);
      // la lampe de la guirlande tient au bout de la branche ; une sur trois en porte une seconde à mi-longueur
      const iL = o.lampes.length, cl = iL % 5 === 0 ? 0xff4a3c : iL % 5 === 2 ? 0x6ab8ff : 0xffcf7a; lampe = axe(0.99); lampe.y -= 0.08; G.setHex(cl);
      o.lampes.push({ x: x0 + lampe.x, y: lampe.y, z: z0 + lampe.z, c: cl, k: iL });
      if (b % 3 === 0) { const p = axe(0.56); o.lampes.push({ x: x0 + p.x, y: p.y + 0.16, z: z0 + p.z, c: 0xffcf7a, k: iL + 1 }); }
      // palme : cinq stations, bords tombants (en V renversé) ; l'image donne le contour
      for (let j = 0, pc = 0; j < 5; j++) { const u = US[j], p = axe(u), f = hw(u), kk = k * prof(u);
        const c0 = som(B, p, LUM, kk, 1, 0.5, VS[j]); som(B, cote(p, 1, wc * f), LUM, kk * 1.1, 1, 0.5 + 0.5 * mir * f, VS[j]); som(B, cote(p, -1, wc * f), LUM, kk * 1.1, 1, 0.5 - 0.5 * mir * f, VS[j]);
        if (j) B.i.push(pc, pc + 1, c0, c0, pc + 1, c0 + 1, pc, c0, pc + 2, c0, c0 + 2, pc + 2); pc = c0; }
      // rideau : une demi-palme pendue sous la nervure, de hauteur inégale
      for (let j = 0, pr = 0; j < 4; j++) { const u = UR[j], p = axe(u), h = wc * HR[j] * (0.4 + 0.4 * r()), kk = k * prof(u) * 0.8, v = 0.1 + 0.9 * j / 3;
        const a0 = som(B, p, LUM, kk, 1, 0.5, v); som(B, V(p.x, p.y - h, p.z), LUM, kk * 0.85, 1, 0.5 + 0.5 * mir * Math.min(1, h / wc), v);
        if (j) B.i.push(pr, a0, pr + 1, a0, a0 + 1, pr + 1); pr = a0; }
      // pompon : un bout de palme pendu en travers, au bout de la branche (c'est lui qu'on voit quand la branche vient vers soi)
      { const p = axe(0.96), f = wc * 0.5, h = wc * (0.55 + 0.3 * r()), q = (s: number, bas: number, u: number, v: number) => som(B, V(p.x - dz * s * f, p.y + 0.06 - bas, p.z + dx * s * f), LUM, k * 0.95, 1, u, v);
        const t0 = q(-1, 0, 0.08, 0.45); q(1, 0, 0.92, 0.45); q(1, h, 0.92, 1); q(-1, h, 0.08, 1); B.i.push(t0, t0 + 1, t0 + 2, t0, t0 + 2, t0 + 3); }
      // dessous : lame sombre tournée vers le sol, plus étroite que la palme (elle cache ce qui est derrière sans coûter de découpe)
      for (let j = 0, pb = 0; j < 3; j++) { const u = j * 0.5, p = axe(u), f = wc * hw(u) * 0.62, kk = k * (0.45 + 0.55 * u); p.y -= 0.05;
        const b0 = som(A, p, DESSOUS, kk, 0.12); som(A, cote(p, 1, f), DESSOUS, kk, 0.12); som(A, cote(p, -1, f), DESSOUS, kk, 0.12);
        if (j) A.i.push(pb, b0, pb + 1, b0, b0 + 1, pb + 1, pb, pb + 2, b0, b0, pb + 2, b0 + 2); pb = b0; }
      // coussin de neige : de la mi-branche au bout (plus près du tronc, l'étage du dessus abrite), épaisseur et largeur inégales
      const s0 = 0.14 + 0.34 * r(), ep = (0.07 + 0.16 * w) * (0.6 + 0.7 * r()), lar = 0.45 + 0.4 * r();
      for (let j = 0, pn = 0; j < 5; j++) { const u = s0 + (0.95 - s0) * j / 4, p = axe(u), f = wc * hw(u) * lar * NL[j] * (0.8 + 0.4 * r()), h = ep * NH[j] * (0.75 + 0.5 * r());
        const e1 = cote(p, 1, f), e2 = cote(p, -1, f); e1.y += 0.02; e2.y += 0.02; p.y += h + 0.03;
        const n0 = som(A, p, BLANC, 1, 1); som(A, e1, NEIGE_BORD, 0.92, 1); som(A, e2, NEIGE_BORD, 0.92, 1);
        if (j) A.i.push(pn, pn + 1, n0, n0, pn + 1, n0 + 1, pn, n0, pn + 2, n0, n0 + 2, pn + 2); pn = n0; }
      // boule pendue au bout d'une branche sur deux
      if (e < SAPIN_V.etages - 2 && b % 2 === e % 2) { const p = axe(1), R = 0.17 + 0.07 * (1 - t); boules.push([new THREE.SphereGeometry(R, 6, 3).translate(x0 + p.x + dx * 0.06, p.y - R - 0.14, z0 + p.z + dz * 0.06), teintes[(b + e) % teintes.length]]); }
    }
  }
  // cœur sombre et bosselé : on ne voit pas à travers l'arbre, et l'ombre se creuse entre les étages
  { const R = 10, K = 9, base = A.p.length / 3, y0 = SAPIN_V.pied - 0.5; lampe = V(0, -99, 0);
    for (let j = 0; j <= K; j++) { const q = j / K, rr = SAPIN_V.portee * SAPIN_V.coeur * Math.pow(1 - q, 0.9) + 0.12;
      for (let i = 0; i < R; i++) { const a = i / R * 6.283 + j * 0.3, f = rr * (0.85 + 0.3 * r()); som(A, V(Math.cos(a) * f, y0 + (H - 1.4 - y0) * q, Math.sin(a) * f), COEUR, 0.7 + 0.6 * r(), 0); } }
    for (let j = 0; j < K; j++) for (let i = 0; i < R; i++) { const p = base + j * R + i, q = base + j * R + (i + 1) % R; A.i.push(p, p + R, q, q, p + R, q + R); }
    const c = som(A, V(0, y0, 0), COEUR, 0.6, 0); for (let i = 0; i < R; i++) A.i.push(c, base + i, base + (i + 1) % R); }
  const geo = (m: typeof A, uv: boolean) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2)); g.setIndex(m.i); g.computeVertexNormals(); return g; };
  o.lisses.push(colored(boules));
  o.facettes.push(colored([[cyl(0.2, 0.5, H - 1.5, 8, x0, (H - 1.5) / 2, z0), 0x4a3220], [cyl(1.25, 1.05, 0.95, 16, x0, 0.47, z0), 0x7c1420], [cyl(1.32, 1.32, 0.14, 16, x0, 0.92, z0), OR]]));
  // étoile : dix pointes biseautées, tournée vers les deux côtés
  const E: number[] = [], S = 0.85, cy = H - 0.05; for (let k = 0; k < 10; k++) { const P = (j: number) => { const a = j / 10 * Math.PI * 2 + Math.PI / 2, q = j % 2 ? S * 0.42 : S; return [x0 + Math.cos(a) * q, cy + Math.sin(a) * q, z0]; }, A2 = P(k), B2 = P((k + 1) % 10); E.push(...A2, ...B2, x0, cy, z0 + 0.2, ...B2, ...A2, x0, cy, z0 - 0.2); }
  const et = new THREE.BufferGeometry(); et.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); et.computeVertexNormals(); o.facettes.push(colored([[et, 0xffd76a]]));
  for (let k = 0; k < 6; k++) o.lampes.push({ x: x0 + Math.cos(k) * 0.12, y: cy, z: z0 + (k % 2 ? 0.3 : -0.3), c: 0xffe9b0, k: -1 });
  o.lueurs.push({ d: [SAPIN.x, SAPIN.y, 11, 0xffb45a, 0.5] });
  // cadeaux au pied, rubans croisés
  const cad: Part[] = [], tc = [[ROUGE, OR], [0x1d5a8c, BLANC], [0x1d6b43, 0xd62f3a], [0xd9dde8, ROUGE], [0x6a2c86, OR]];
  for (let i = 0; i < 26; i++) { const a = i * 2.399, d = 2.1 + (i % 4) * 0.42 + r() * 0.3, w = 0.32 + r() * 0.4, h = 0.25 + r() * 0.42, q = 0.3 + r() * 0.35, [c, d2] = tc[i % 5], X = x0 + Math.cos(a) * d, Z = z0 + Math.sin(a) * d, ry = r() * 6;
    const add = (g2: THREE.BufferGeometry, c2: number) => cad.push([pose(g2, X, 0, Z, ry), c2]);
    add(box(w, h, q, 0, h / 2), c); add(box(w * 1.02, h * 1.02, 0.06, 0, h * 0.51), d2); add(box(0.06, h * 1.02, q * 1.02, 0, h * 0.51), d2); for (const s of [-1, 1]) add(boulette(0.075, s * 0.07, h + 0.05, 0, 1, 0.6, 0.5), d2); }
  o.facettes.push(colored(cad));
  return { opaque: geo(A, false), cartes: geo(B, true) };
}
/** L'image des cartes du sapin : une palme vue de dessus, pointe en haut, découpée. Nervure, rameaux en arête de poisson plus courts
 *  vers la pointe, aiguilles des deux côtés de chaque rameau, un peu de givre au bout de certaines. 256 px, niveaux de `mipsDecoupe`. */
export function texAiguilles(): THREE.DataTexture {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d', { willReadFrequently: true })!, r = rng(7), VERTS = ['#123d29', '#1c5236', '#2a6a47', '#245a50', '#17483a'];
  c.lineCap = 'round';
  const trait = (x: number, y: number, a: number, L: number, w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(a) * L, y - Math.cos(a) * L); c.stroke(); };
  const rameau = (x: number, y: number, a: number, L: number) => {
    trait(x, y, a, L, 1.6, '#2f2a1c');
    for (let d = 2; d < L + 3; d += 2.6) for (const s of [-1, 1]) { const px = x + Math.sin(a) * d, py = y - Math.cos(a) * d, an = a + s * (0.75 + 0.35 * r()), ln = (7 + 6 * r()) * (1 - 0.35 * d / L);
      trait(px, py, an, ln, 2.1, VERTS[(r() * 5) | 0]); if (r() < 0.22) trait(px + Math.sin(an) * ln * 0.7, py - Math.cos(an) * ln * 0.7, an, ln * 0.3, 1.8, 'rgba(214,230,240,0.85)'); } };
  for (let y = S - 6; y > 24; y -= 13) { const v = 1 - y / S, al = 0.95 - 0.3 * v;
    for (const s of [-1, 1]) { const ang = al + 0.12 * (r() - 0.5), yy = y + 4 * r(); rameau(S / 2, yy, s * ang, Math.min((yy - 6) / Math.cos(ang), 112 * Math.pow(Math.sin(Math.PI * (0.1 + 0.82 * v)), 0.8) * (0.85 + 0.15 * r()) / Math.sin(ang))); } }
  rameau(S / 2, S, 0, S - 8);
  const px = new Uint8Array(c.getImageData(0, 0, S, S).data.buffer); cv.width = cv.height = 0;
  // sous la découpe, le vert moyen : les niveaux réduits ne tirent pas vers le noir
  for (let i = 0; i < px.length; i += 4) if (!px[i + 3]) { px[i] = 28; px[i + 1] = 82; px[i + 2] = 54; }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.mipmaps = mipsDecoupe(px, S) as unknown as THREE.DataTexture['mipmaps']; t.generateMipmaps = false;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}

// --- Chalets du marché : madriers, comptoir éclairé, toit débordant, stalactites, guirlande, marchandises ---
function chalet(o: Objets, i: number): void {
  const { x, y, h, c } = CHALETS[i], r = rng(70 + i), p: Part[] = [], l: Part[] = [], z = groundAt(x, y), W = 1.7, P = 1.05, HM = 2.15, FA = 3.05;   // +x : façade ; z : largeur
  const store = [ROUGE, 0x1d6b43, 0x1d4f86, 0xb06a18, 0x7a2440][c];
  for (let k = 0; k < 9; k++) { const yy = 0.12 + k * 0.235, q = k % 2 ? BOIS : BOIS2; p.push([box(0.12, 0.215, W * 2 + 0.25, -P, yy, 0), q]); for (const s of [-1, 1]) p.push([box(P * 2 + 0.2, 0.215, 0.12, 0, yy, s * W), k % 2 ? BOIS2 : BOIS]); if (k < 4 || k > 7) p.push([box(0.12, 0.215, W * 2 + 0.25, P, yy, 0), q]); }
  p.push([box(0.62, 0.07, W * 2 + 0.1, P + 0.16, 1.04, 0), 0x8a5a33]); for (const s of [-1, 0, 1]) p.push([box(0.13, HM, 0.13, P, HM / 2, s * (W - 0.02)), 0x4a2c18]);
  // pignons et toit à deux pans, planches de rive découpées
  for (const s of [-1, 1]) { const t = new THREE.Shape([new THREE.Vector2(-P - 0.1, HM), new THREE.Vector2(P + 0.1, HM), new THREE.Vector2(0, FA)]); const g = new THREE.ExtrudeGeometry(t, { depth: 0.1, bevelEnabled: false }).translate(0, 0, s * W - 0.05); p.push([g, BOIS]); }
  const pan = Math.hypot(P + 0.55, FA - HM + 0.35), an = Math.atan2(FA - HM + 0.35, P + 0.55);
  for (const s of [-1, 1]) { p.push([box(pan, 0.1, W * 2 + 0.7, pan / 2, 0, 0).rotateZ(-an).rotateY(s > 0 ? 0 : Math.PI).translate(0, FA + 0.08, 0), 0x3a2416]);
    // neige épaisse du toit, bourrelet arrondi au bord
    l.push([new THREE.CapsuleGeometry(0.13, W * 2 + 0.42, 2, 6).rotateX(Math.PI / 2).translate(s * (P + 0.5), HM - 0.18, 0), BLANC]);
    l.push([box(pan - 0.1, 0.16, W * 2 + 0.62, pan / 2, 0.1, 0).rotateZ(-an).rotateY(s > 0 ? 0 : Math.PI).translate(0, FA + 0.08, 0), BLANC]); }
  l.push([new THREE.CapsuleGeometry(0.14, W * 2 + 0.36, 2, 6).rotateX(Math.PI / 2).translate(0, FA + 0.2, 0), BLANC]);
  for (let k = 0; k < 15; k++) { const L = 0.12 + r() * 0.26; l.push([cone(0.032, L, 3).rotateX(Math.PI).translate(P + 0.56, HM - 0.3 - L / 2, -W - 0.1 + k / 14 * (W * 2 + 0.2)), 0xbfe0f2]); }
  p.push([box(0.32, 0.75, 0.32, -0.45, FA + 0.1, W * 0.5), 0x7a4636], [box(0.4, 0.09, 0.4, -0.45, FA + 0.5, W * 0.5), 0x5a3226]);
  // dos : fenêtre à petits bois, couronne de sapin, bûches et congère au pied
  p.push([box(0.08, 0.1, 0.86, -P - 0.08, 1.02, 0), 0x8a5a33], [box(0.08, 0.1, 0.86, -P - 0.08, 1.76, 0), 0x8a5a33]); for (const q of [-0.4, 0, 0.4]) p.push([box(0.07, 0.7, q ? 0.08 : 0.04, -P - 0.08, 1.39, q), 0x8a5a33]); p.push([box(0.07, 0.04, 0.78, -P - 0.08, 1.39, 0), 0x8a5a33]);
  for (const s of [-1, 1]) p.push([box(0.05, 0.72, 0.34, -P - 0.08, 1.39, s * 0.66), store]); l.push([box(0.16, 0.05, 0.9, -P - 0.12, 1.09, 0), BLANC]);
  for (const s of [-1, 1]) { l.push([new THREE.TorusGeometry(0.2, 0.055, 4, 10).translate(0.1, 1.6, s * (W + 0.08)), VERT]); for (let k = 0; k < 5; k++) l.push([boulette(0.035, 0.1 + 0.2 * Math.cos(k * 1.257), 1.6 + 0.2 * Math.sin(k * 1.257), s * (W + 0.14)), k % 2 ? OR : ROUGE]); }
  for (let k = 0; k < 9; k++) l.push([new THREE.CylinderGeometry(0.085, 0.085, 0.5, 4).rotateZ(Math.PI / 2).translate(-P - 0.33, 0.1 + 0.15 * Math.floor(k / 4), -W + 0.3 + (k % 4) * 0.18 + (k > 3 ? 0.09 : 0)), k % 2 ? 0x8a6238 : 0x74502c]);
  for (const [a, b, q] of [[-P - 0.1, 0.9, 0.8], [0.1, -W - 0.15, 0.9], [-0.5, W + 0.15, 0.75]]) l.push([new THREE.SphereGeometry(q, 8, 4).scale(1.1, 0.34, 0.8).translate(a, 0, b), BLANC]);
  // auvent rayé
  for (let k = 0; k < 12; k++) { const zz = -W + (k + 0.5) * W * 2 / 12; p.push([box(0.62, 0.025, W * 2 / 12, 0.31, 0, 0).rotateZ(-0.42).translate(P + 0.05, HM - 0.02, zz), k % 2 ? store : BLANC]); p.push([box(0.02, 0.15, W * 2 / 12, P + 0.62, HM - 0.34, zz), k % 2 ? store : BLANC]); }
  // étagère du fond et marchandises
  p.push([box(0.3, 0.05, W * 1.8, -P + 0.25, 1.5, 0), 0x8a5a33]);
  for (let k = 0; k < 12; k++) { const zz = -W + 0.28 + k * 0.255, q = [ROUGE, OR, 0x2f7a4a, 0xc9d3e2, 0x9a4a1c][(k + i) % 5];
    if ((k + i) % 3 === 0) l.push([cyl(0.065, 0.055, 0.15, 10, P + 0.2, 1.155, zz), BLANC], [cyl(0.055, 0.055, 0.01, 10, P + 0.2, 1.235, zz), 0x5a1420]);         // tasse de vin chaud
    else if ((k + i) % 3 === 1) p.push([box(0.16, 0.045, 0.2, P + 0.22, 1.1, zz), 0xa9662f], [box(0.165, 0.012, 0.1, P + 0.22, 1.128, zz), BLANC]);                    // pain d'épices glacé
    else l.push([boulette(0.085, P + 0.2, 1.16, zz), q]);
    l.push([boulette(0.1, -P + 0.25, 1.63, zz), q]); }
  l.push([cyl(0.2, 0.17, 0.3, 14, P - 0.2, 1.22, W - 0.45), 0xb0763a]);                                                                                                    // marmite de cuivre
  const place = (ps: Part[], vers: THREE.BufferGeometry[]) => vers.push(pose(colored(ps), x, z, -y, h)); place(p, o.facettes); place(l, o.lisses);
  const M = new THREE.Matrix4().makeRotationY(h).setPosition(x, z, -y), pt = (a: number, b: number, d: number) => new THREE.Vector3(a, b, d).applyMatrix4(M);
  o.lueurs.push({ q: [pt(-P + 0.09, 1.0, W - 0.1), pt(-P + 0.09, 1.0, -W + 0.1), pt(-P + 0.09, HM, W - 0.1), pt(-P + 0.09, HM, -W + 0.1)], c: 0xffa040, a: 0.75 });
  for (const [a, b] of [[-0.36, -0.02], [0.02, 0.36]]) for (const [u, v] of [[1.07, 1.37], [1.41, 1.71]]) o.lueurs.push({ q: [pt(-P - 0.07, u, b), pt(-P - 0.07, u, a), pt(-P - 0.07, v, b), pt(-P - 0.07, v, a)], c: 0xffa040, a: 0.9 });
  o.lueurs.push({ d: [x - Math.cos(h) * 2, y - Math.sin(h) * 2, 2.6, 0xffa64a, 0.4] });
  for (let k = 0; k < 15; k++) { const q = pt(-P - 0.62, HM - 0.3, (k / 14 * 2 - 1) * (W + 0.25)); o.lampes.push({ x: q.x, y: q.y, z: q.z, c: GUIRLANDE[(k + i) % 5], k: k + i }); }
  o.lueurs.push({ d: [x + Math.cos(h) * 2, y + Math.sin(h) * 2, 4.6, 0xffa64a, 0.75] });
  for (let k = 0; k < 19; k++) { const u = k / 18, q = pt(P + 0.66, HM - 0.42 - 0.12 * Math.abs(Math.sin(u * Math.PI * 4)), (u * 2 - 1) * (W + 0.25)); o.lampes.push({ x: q.x, y: q.y, z: q.z, c: GUIRLANDE[(k + i) % 5], k: k + i * 3 }); }
  for (const s of [-1, 1]) { const q = pt(P - 0.3, HM - 0.25, s * 0.75); for (let k = 0; k < 2; k++) o.lampes.push({ x: q.x, y: q.y, z: q.z, c: 0xffb860, k: -1 }); }
}

/** Bonhomme de neige, tourné vers +x ; `i` : son écharpe. `lames` : il a chaussé des patins. */
export function bonhomme(i: number, lames = false): THREE.BufferGeometry {
  const l: Part[] = [], ec = [ROUGE, 0x1d6b43, 0x2453a0][i % 3], B = (r: number, yy: number, sy = 0.92) => new THREE.SphereGeometry(r, 10, 7).scale(1, sy, 1).translate(0, yy, 0);
  l.push([B(0.5, 0.42, 0.88), BLANC], [B(0.36, 1.03), BLANC], [B(0.25, 1.5), BLANC]);
  l.push([cone(0.045, 0.34, 7).rotateZ(-Math.PI / 2).translate(0.38, 1.5, 0), 0xe07a24]);
  for (const s of [-1, 1]) l.push([boulette(0.032, 0.215, 1.58, s * 0.09), 0x101418]); for (let k = -2; k <= 2; k++) l.push([boulette(0.018, 0.225 - 0.006 * k * k, 1.4 + 0.012 * k * k, k * 0.045), 0x101418]); for (let k = 0; k < 3; k++) l.push([boulette(0.03, 0.345 - 0.012 * Math.abs(k - 1), 0.9 + k * 0.13, 0), 0x101418]);
  l.push([new THREE.TorusGeometry(0.215, 0.06, 6, 14).rotateX(Math.PI / 2).translate(0, 1.3, 0), ec], [box(0.05, 0.42, 0.13, 0.3, 1.08, 0.14).rotateZ(0.06), ec]);
  l.push([cyl(0.27, 0.27, 0.03, 12, 0, 1.7, 0), 0x15171c], [cyl(0.165, 0.175, 0.3, 12, -0.01, 1.85, 0), 0x15171c], [cyl(0.18, 0.18, 0.06, 12, 0, 1.745, 0), ec]);
  for (const s of [-1, 1]) { const b = new THREE.CylinderGeometry(0.014, 0.022, 0.62, 5).rotateX(s * 1.05).translate(0, 1.22, s * 0.56); l.push([b, 0x4a3220]); for (const k of [-1, 1]) l.push([new THREE.CylinderGeometry(0.008, 0.011, 0.17, 4).rotateX(s * (1.05 + k * 0.6)).translate(0, 1.36 + 0.02 * k, s * (0.86 + 0.02 * k)), 0x4a3220]); }
  if (lames) for (const [g] of l) g.translate(0, 0.13, 0);
  if (lames) for (const s of [-1, 1]) l.push([box(0.4, 0.17, 0.16, 0.06, 0.115, s * 0.2), 0x15171c], [box(0.5, 0.05, 0.022, 0.06, 0.015, s * 0.2), 0xc4ccd6]);
  return colored(l);
}

/** Sucre d'orge : crosse à bandes rouges et blanches. */
function canne(x: number, y: number, ry: number, H = 2.1, R = 0.085): THREE.BufferGeometry {
  const L = 0.32 * Math.max(1, R / 0.085 * 0.8);
  const pts: THREE.Vector3[] = []; for (let k = 0; k <= 6; k++) pts.push(new THREE.Vector3(0, H * k / 6, 0)); for (let k = 1; k <= 7; k++) { const a = k / 7 * 3.5; pts.push(new THREE.Vector3(L - Math.cos(a) * L, H + Math.sin(a) * L, 0)); }
  const N = 14, S = 8, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, R, S).toNonIndexed(), uv = g.attributes.uv, n = uv.count, c = new Float32Array(n * 3), A = new THREE.Color(ROUGE), B = new THREE.Color(BLANC);
  for (let f = 0; f < n; f += 6) { const s = Math.floor(f / 6 / S), q = f / 6 % S, C = ((s * 2 + q) % 8 + 8) % 8 < 4 ? A : B; for (let k = 0; k < 6; k++) c.set([C.r, C.g, C.b], (f + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return pose(g, x, groundAt(x, y), -y, ry);
}

// --- Patinoire : bourrelet de neige, cannes géantes, ciel de guirlandes jusqu'à l'obélisque, flocon de lumière dans la glace ---
/** Ce qui reste du bourrelet à l'angle a : 0 au milieu d'une entrée, 1 ailleurs. */
function bourrelet(a: number): number { let k = 1; for (const e of ENTREES) { const d = Math.abs(((a - e + 9.42477796) % 6.283185307) - 3.141592654) * Math.hypot(PATINOIRE.rx * Math.sin(e), PATINOIRE.ry * Math.cos(e)); k = Math.min(k, Math.max(0, Math.min(1, (d - 1.5) / 0.9))); } return k; }
/** Ajoute à un cadeau ses rubans croisés et son nœud. */
function cadeau(l: Part[], x: number, z: number, y: number, w: number, h: number, q: number, ry: number, c: number, d: number): void {
  const add = (g: THREE.BufferGeometry, t: number) => l.push([pose(g, x, y, z, ry), t]);
  add(box(w, h, q, 0, h / 2), c); add(box(w * 1.02, h * 1.02, 0.06, 0, h * 0.51), d); add(box(0.06, h * 1.02, q * 1.02, 0, h * 0.51), d); for (const s of [-1, 1]) add(boulette(0.075, s * 0.07, h + 0.05, 0, 1, 0.6, 0.5), d);
}
const PAPIERS = [[ROUGE, OR], [0x1d5a8c, BLANC], [0x1d6b43, 0xd62f3a], [0xd9dde8, ROUGE], [0x6a2c86, OR]];
function* patinoire(o: Objets): Generator<void, void> {
  const r = rng(26), { rx, ry } = PATINOIRE, N = 144, PR = [[-0.45, 0], [-0.24, 0.17], [0.06, 0.25], [0.36, 0.16], [0.75, 0]], pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const a = i / N * 6.283185307, k = bourrelet(a), q = 0.8 + 0.4 * Math.abs(Math.sin(a * 23) * Math.cos(a * 9)), c = Math.cos(a), s = Math.sin(a);
    for (const [d, h] of PR) { const x = c * (rx + d), y = s * (ry + d); pos.push(x, (d > 0.2 ? groundAt(x, y) * 0.6 + 0.03 : SLAB_H) + h * k * q - (h || d < 0 ? 0 : 0.05), -y); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const q = g.toNonIndexed(), c = new Float32Array(q.attributes.position.count * 3), C = new THREE.Color(BLANC); for (let i = 0; i < c.length; i += 3) c.set([C.r, C.g, C.b], i); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.lisses.push(q); } yield;
  // cannes, guirlandes de l'une à l'autre et jusqu'au fût de l'obélisque : un chapiteau de lumières
  const H = 4.5, R = 0.15, CH = [0xffd9a0, 0xffd9a0, 0x9fd8ff, 0xffd9a0, 0xffb0d8], haut = CANNES.map(([x, y]) => new THREE.Vector3(x, groundAt(x, y) + H + 0.4, -y));
  for (let i = 0; i < CANNES.length; i++) {
    const [x, y] = CANNES[i], h = Math.atan2(-y, -x); o.lisses.push(canne(x, y, h, H, R)); o.lisses.push(colored([[new THREE.SphereGeometry(0.5, 7, 4).scale(1, 0.55, 1).translate(x, groundAt(x, y), -y), BLANC]]));
    guirlande(o, haut[i], haut[(i + 1) % CANNES.length], 0.6, 13);
    const l = Math.hypot(x, y), bas = new THREE.Vector3(x / l * 1.15, 14.5, -y / l * 1.15); guirlande(o, haut[i], bas, l * 0.055, Math.round(l * 0.95), CH); yield;
  }
  // cadeaux au pied de l'obélisque
  const cad: Part[] = []; for (let i = 0; i < 28; i++) { const k = i / 28 * 4, c = Math.floor(k), u = (k - c) * 2 - 1, d = 5.35 + (i % 3) * 0.3, x = [d, -u * 5, -d, u * 5][c], y = [u * 5, d, -u * 5, -d][c], [t, e] = PAPIERS[i % 5]; cadeau(cad, x, -y, SLAB_H, 0.35 + r() * 0.5, 0.3 + r() * 0.5, 0.35 + r() * 0.45, r() * 6, t, e); }
  o.facettes.push(colored(cad)); yield;
  // dans la glace : un flocon à six branches, deux anneaux
  const z = SLAB_H + 0.04, k = (x: number, y: number) => new THREE.Vector3(x * 0.66, z, -y), quad = (x0: number, y0: number, x1: number, y1: number, w: number, c: number, a: number) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w; o.lueurs.push({ q: [k(x0 + nx, y0 + ny), k(x0 - nx, y0 - ny), k(x1 + nx, y1 + ny), k(x1 - nx, y1 - ny)], c, a }); };
  for (let b = 0; b < 6; b++) { const t = (b + 0.5) * Math.PI / 3, c = Math.cos(t), s = Math.sin(t), P = (u: number, v: number): [number, number] => [c * u - s * v, s * u + c * v];
    quad(...P(8.5, 0), ...P(27, 0), 0.2, 0x7fd0ff, 0.34); for (const [u, l] of [[12.5, 3.2], [17.5, 4.4], [22.5, 3]]) for (const q of [-1, 1]) quad(...P(u, 0), ...P(u + l * 0.7, q * l * 0.75), 0.16, 0x7fd0ff, 0.3); }
  for (const [d, w, c, a] of [[29, 0.22, 0xffd28a, 0.3], [8.5, 0.16, 0x7fd0ff, 0.34]]) for (let i = 0; i < 48; i++) { const t0 = i / 48 * 6.28319, t1 = (i + 1) / 48 * 6.28319; quad(Math.cos(t0) * d, Math.sin(t0) * d, Math.cos(t1) * d, Math.sin(t1) * d, w, c, a); }
  // le couloir du patinage de vitesse : corde rouge, bord bleu, ligne d'arrivée (shared/vitesse.ts)
  { const V = (p: { x: number; y: number; h: number }, d: number) => new THREE.Vector3(p.x - Math.sin(p.h) * d, z, -(p.y + Math.cos(p.h) * d)), M = 64, L = ANNEAU_GLACE.L, p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 };
    for (let i = 0; i < M; i++) { sur(ANNEAU_GLACE, i / M * L, p); sur(ANNEAU_GLACE, (i + 1) / M * L, q); for (const [d, c] of [[COULOIR.demi, 0xff5a4a], [-COULOIR.demi, 0x4aa0ff]]) o.lueurs.push({ q: [V(p, d + 0.05), V(p, d - 0.05), V(q, d + 0.05), V(q, d - 0.05)], c, a: 0.5 }); }
    sur(ANNEAU_GLACE, 0, p); sur(ANNEAU_GLACE, 0.35, q); o.lueurs.push({ q: [V(p, COULOIR.demi), V(p, -COULOIR.demi), V(q, COULOIR.demi), V(q, -COULOIR.demi)], c: 0xffe0a0, a: 0.8 }); }
}

// --- Autour de la glace : petits sapins, statues, casse-noisettes, rennes, lanternes, halte du traîneau ---
function sapineau(o: Objets, [x, y, H]: [number, number, number], i: number): void {
  const z = groundAt(x, y), l: Part[] = [[cyl(0.05 * H, 0.06 * H, H * 0.2, 6, x, z + H * 0.1, -y), 0x4a3220], [new THREE.SphereGeometry(H * 0.2, 7, 4).scale(1.2, 0.3, 1.2).translate(x, z, -y), BLANC]];
  for (let k = 0; k < 4; k++) { const R = H * (0.3 - 0.06 * k), h = H * 0.34, b = z + H * (0.13 + 0.19 * k); l.push([cone(R, h, 9, x, b + h / 2, -y), k % 2 ? 0x1d5a3c : 0x174d33], [cone(R * 0.74, h * 0.76, 9, x, b + h * 0.66, -y), BLANC]); }
  o.lisses.push(colored(l)); for (let k = 0; k < 16; k++) { const u = k / 16, R = H * (0.27 - 0.2 * u), a = k * 2.4 + i; o.lampes.push({ x: x + Math.cos(a) * R, y: z + H * (0.2 + 0.68 * u), z: -y + Math.sin(a) * R, c: GUIRLANDE[(k + i) % 5], k: k * 3 + i }); }
  for (let k = 0; k < 2; k++) o.lampes.push({ x, y: z + H * 1.05, z: -y, c: 0xffe9b0, k: -1 });
}
const GLACE = 0x9ed6f2, GLACE2 = 0xd4effb;
/** Statues de glace taillées à facettes, éclairées par dessous. */
function statue(o: Objets, [x, y, h, sujet]: [number, number, number, number]): void {
  const z = groundAt(x, y), f: Part[] = [], V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c), tige = (p: THREE.Vector3[], r: number, n = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n, r, 6);
  if (sujet === 0) {   // cygne
    f.push([box(1.7, 0.35, 1.2, 0, 0.17, 0), GLACE2], [new THREE.IcosahedronGeometry(0.62, 1).scale(1.25, 0.72, 0.85).translate(-0.05, 0.85, 0), GLACE], [tige([V(0.5, 0.95, 0), V(0.95, 1.35, 0), V(0.72, 1.85, 0), V(0.78, 2.2, 0), V(1.12, 2.15, 0)], 0.11, 12), GLACE], [cone(0.07, 0.34, 5).rotateZ(-Math.PI / 2 - 0.25).translate(1.3, 2.08, 0), GLACE2], [cone(0.26, 0.8, 5).rotateZ(1.15).translate(-0.95, 1.1, 0), GLACE2]);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) f.push([cone(0.2 - 0.02 * k, 1.1 + 0.16 * k, 4).rotateZ(0.95 - 0.16 * k).rotateX(s * 0.42).translate(-0.35 - 0.08 * k, 1.2 + 0.14 * k, s * 0.5), k % 2 ? GLACE : GLACE2]);
  } else if (sujet === 1) {   // château
    f.push([box(3, 0.3, 3, 0, 0.15, 0), GLACE2], [box(2, 1.4, 2, 0, 1, 0), GLACE], [cyl(0.55, 0.62, 3, 8, 0, 1.9, 0), GLACE2], [cone(0.75, 1.3, 8, 0, 4.05, 0), GLACE], [new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12).rotateZ(Math.PI / 2).translate(1.02, 0.85, 0), 0x3d7fa6], [box(0.12, 0.6, 0.64, 1.0, 0.55, 0), 0x3d7fa6]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.push([cyl(0.36, 0.42, 2.1, 7, a * 1.1, 1.2, b * 1.1), GLACE2], [cone(0.52, 1, 7, a * 1.1, 2.75, b * 1.1), GLACE]); for (let k = 0; k < 12; k++) { const u = (k % 3 - 1) * 0.55, [a, b] = [[1.02, u], [u, 1.02], [-1.02, u], [u, -1.02]][k >> 2]; f.push([box(0.24, 0.24, 0.24, a, 1.8, b), GLACE2]); }
    for (const [a, b, c] of [[0, 2.7, 0.6], [1.45, 1.6, 1.1], [1.45, 1.6, -1.1], [1.04, 0.85, 0]]) { const q = V(a, b, c).applyAxisAngle(V(0, 1, 0), h); for (let k = 0; k < 2; k++) o.lampes.push({ x: x + q.x, y: z + q.y, z: -y + q.z, c: 0x8fdcff, k: -1 }); }
  } else {   // étoile de neige
    f.push([box(1.2, 0.4, 1.2, 0, 0.2, 0), GLACE2], [cyl(0.12, 0.3, 0.9, 6, 0, 0.8, 0), GLACE]); for (let k = 0; k < 6; k++) { const g = (q: THREE.BufferGeometry, c: number) => f.push([q.rotateX(k * Math.PI / 3).translate(0, 2.3, 0), c]); g(cone(0.16, 1.25, 4, 0, 0.62, 0), GLACE); for (const s of [-1, 1]) g(cone(0.09, 0.5, 4).rotateX(s * 0.9).translate(0, 0.75, s * 0.2), GLACE2); } }
  o.facettes.push(pose(colored(f), x, z, -y, h)); o.lueurs.push({ d: [x, y, sujet === 1 ? 4 : 2.8, 0x6fc8ff, 0.85] });
}
/** Casse-noisette de 2,3 m, au garde-à-vous. */
function soldat(o: Objets, [x, y, h]: [number, number, number], i: number): void {
  const T = i % 4 < 2 ? 0xb01722 : 0x1c4d8f, l: Part[] = []; for (const s of [-1, 1]) l.push([cyl(0.13, 0.14, 0.5, 8, 0, 0.25, s * 0.16), 0x14161b], [box(0.34, 0.1, 0.2, 0.06, 0.05, s * 0.16), 0x14161b], [cyl(0.12, 0.13, 0.42, 8, 0, 0.7, s * 0.16), BLANC], [cyl(0.085, 0.095, 0.66, 7, 0, 1.2, s * 0.37), T], [boulette(0.1, 0, 0.84, s * 0.37), BLANC], [cyl(0.17, 0.12, 0.09, 8, 0, 1.55, s * 0.34), OR]);
  l.push([cyl(0.27, 0.24, 0.68, 12, 0, 1.22, 0), T], [cyl(0.275, 0.275, 0.09, 12, 0, 0.95, 0), 0x14161b], [box(0.05, 0.09, 0.12, 0.26, 0.95, 0), OR], [cyl(0.2, 0.2, 0.36, 12, 0, 1.75, 0), 0xe9b48f], [cyl(0.235, 0.215, 0.4, 12, 0, 2.12, 0), 0x14161b], [cyl(0.245, 0.245, 0.06, 12, 0, 1.95, 0), OR], [boulette(0.09, 0.05, 2.38, 0), ROUGE]);
  l.push([box(0.1, 0.13, 0.17, 0.17, 1.63, 0), BLANC], [cone(0.12, 0.26, 6).rotateX(Math.PI).translate(0.16, 1.5, 0), BLANC], [box(0.05, 0.04, 0.24, 0.2, 1.72, 0), 0x14161b], [boulette(0.035, 0.21, 1.78, 0), 0xe09a78]); for (const s of [-1, 1]) l.push([boulette(0.03, 0.185, 1.84, s * 0.075), 0x14161b], [boulette(0.05, 0.15, 1.73, s * 0.12), 0xd9695c]); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) l.push([boulette(0.028, 0.265, 1.12 + k * 0.17, s * 0.09), OR]);
  o.lisses.push(pose(colored(l), x, groundAt(x, y), -y, h));
}
function* alentours(o: Objets): Generator<void, void> {
  for (let i = 0; i < SAPINEAUX.length; i++) { sapineau(o, SAPINEAUX[i], i); if (i % 3 === 2) yield; } for (const s of STATUES) statue(o, s); yield; SOLDATS.forEach((s, i) => soldat(o, s, i)); yield;
  for (const [x, y, h] of RENNES_LIBRES) { o.lisses.push(pose(renneDebout(), x, groundAt(x, y), -y, h)); yield; }
  const l: Part[] = []; for (const [x, y] of LANTERNES) { const z = groundAt(x, y); l.push([new THREE.SphereGeometry(0.2, 6, 4).scale(1, 0.7, 1).translate(x, z, -y), BLANC]); for (let k = 0; k < 2; k++) o.lampes.push({ x, y: z + 0.26, z: -y, c: 0xffa84a, k: -1 }); o.lueurs.push({ d: [x, y, 1.5, 0xffa040, 0.55] }); }
  o.lisses.push(colored(l)); yield;
  // halte du traîneau : un quai de lumière entre deux cannes, foin et cadeaux qui attendent
  const f: Part[] = []; f.push([new THREE.CylinderGeometry(0.42, 0.42, 1, 10).rotateZ(Math.PI / 2).translate(-42.2, 0.42, 3), 0xc9a04a], [new THREE.CylinderGeometry(0.42, 0.42, 1, 10).rotateX(Math.PI / 2).translate(-43.4, 0.42, 1.6), 0xb98f3c]);
  const r = rng(12); for (let k = 0; k < 9; k++) cadeau(f, -42 - r() * 2.4, -5.5 - r() * 2.2, 0, 0.4 + r() * 0.5, 0.35 + r() * 0.5, 0.4 + r() * 0.4, r() * 6, PAPIERS[k % 5][0], PAPIERS[k % 5][1]); o.facettes.push(colored(f));
  for (const s of [-1, 1]) { o.lisses.push(canne(-33, 2 + s * 1.5, s > 0 ? 1.5708 : -1.5708, 2.5)); } o.lueurs.push({ d: [-36, 2, 5, 0xffc070, 0.6] });
  const S = (x: number, y: number) => new THREE.Vector3(x, 0.045, -y); for (const [a, b, c, d] of [[-36.4, 0.9, -32.8, 1.02], [-36.4, 2.98, -32.8, 3.1], [-32.92, 0.9, -32.8, 3.1], [-35.6, 1.94, -34, 2.06], [-35.6, 1.7, -35.4, 2.3]]) o.lueurs.push({ q: [S(a, b), S(c, b), S(a, d), S(c, d)], c: 0xffb347, a: 0.7 }); yield;
}

/** Plaques blanches qui recouvrent mes cibles touchées, puis bagues claires du tir couché (elles ne laissent voir que le petit point noir qui compte) :
 *  rang du premier sommet dans la géométrie rendue, sommets par plaque, sommets des cinq bagues. */
export interface Caches { geo: THREE.BufferGeometry; n: number; bagues: number }
/** Le stand du stade des Tuileries : `n` postes, le mien au rang `moi`, à l'abscisse x ; `sol` : hauteur du sol. */
export function stand(o: Objets, L: { x: number; y0: number; y1: number; n: number; moi: number; sol: number }): Caches {
  const f: Part[] = [], l: Part[] = [], zc = -L.y1, z = L.sol, zt = L.sol, r = rng(8), mi = L.x + ((L.n - 1) / 2 - L.moi) * STAND.pas, large = L.n * STAND.pas + 0.6, dx = L.x - STAND.x, B = Math.round(large / 2 / 1.35 + 0.6);
  const poste = (i: number) => L.x + (i - L.moi) * STAND.pas, cibles = (i: number) => plaques(i - L.moi + 2).map(([x, h]): [number, number] => [x + dx, h]);
  // butte de neige derrière les cibles, boudins
  for (let k = 0; k <= 2 * B; k++) { const x = mi + (k - B) * 1.35, R = 1.15 + r() * 0.45; l.push([new THREE.SphereGeometry(R, 9, 6).scale(1.15, 1.05 + r() * 0.35, 0.8).translate(x, z - 0.15, zc - 1.6 - r() * 0.5), BLANC]); }
  for (let i = 0; i < L.n; i++) {
    const X = poste(i), t = (g: THREE.BufferGeometry, c: number, q = f) => q.push([g, c]);
    t(box(2.62, 0.52, 0.06, X, z + 1.05, zc - 0.04), 0xf0f3f8); t(box(2.74, 0.05, 0.12, X, z + 1.335, zc - 0.04), 0x20262e); t(box(2.74, 0.05, 0.12, X, z + 0.765, zc - 0.04), 0x20262e); for (const s of [-1, 1]) t(box(0.07, 1.36, 0.1, X + s * 1.34, z + 0.68, zc - 0.04), 0x20262e);
    t(box(0.62, 0.42, 0.05, X, z + 1.68, zc - 0.05), [ROUGE, 0x1d4f9c, OR, 0x1d6b43, 0x6a2c86, 0x1f7f8c, 0xb8541a, 0x3a3f4a][i]);
    // chiffre du poste, en barres
    const seg = [[1, 4], [0, 1, 6, 5, 3], [0, 1, 6, 4, 3], [2, 6, 1, 4], [0, 2, 6, 4, 3], [0, 2, 3, 4, 5, 6], [0, 1, 4], [0, 1, 2, 3, 4, 5, 6]][i], S: [number, number, number, number][] = [[0, 0.13, 0.15, 0.04], [0.07, 0.07, 0.04, 0.13], [-0.07, 0.07, 0.04, 0.13], [0, -0.13, 0.15, 0.04], [0.07, -0.07, 0.04, 0.13], [-0.07, -0.07, 0.04, 0.13], [0, 0, 0.15, 0.04]];
    for (const k of seg) { const [a, b, w, h] = S[k]; t(box(w, h, 0.02, X + a, z + 1.68 + b, zc - 0.015), 0xffffff); }
    for (const [x, h] of cibles(i)) t(new THREE.CircleGeometry(0.175, 20).translate(x, z + h, zc + 0.0), 0x0b0d11);
    // tapis de tir, support de carabine, fanion
    t(box(1.25, 0.05, 2.1, X, zt + 0.05, -L.y0 + 0.55), 0x1f4a38); t(box(1.25, 0.055, 0.08, X, zt + 0.05, -L.y0 - 0.46), OR);
    for (const s of [-1, 1]) t(box(0.05, 0.8, 0.05, X + 1.38, zt + 0.4, -L.y0 + s * 0.25), 0x5d6470); t(box(0.06, 0.05, 0.6, X + 1.38, zt + 0.8, -L.y0), 0x5d6470);
    t(cyl(0.015, 0.018, 1.5, 5, X - 1.4, zt + 0.75, -L.y0 - 0.9), 0xd8dde6); t(box(0.32, 0.16, 0.012, X - 1.24, zt + 1.4, -L.y0 - 0.9), 0xff7a1c);
    for (const s of [-1, 1]) for (let k = 1; k < 9; k++) l.push([boulette(0.11, X + s * 1.4, z + 0.02, -L.y0 - 1.2 - k * (L.y1 - L.y0 - 3) / 9, 1.2, 0.8, 1.2), BLANC]);
    o.lampes.push({ x: X, y: z + 2.2, z: zc + 0.35, c: 0xeaf2ff, k: -1 });
    o.lueurs.push({ q: [new THREE.Vector3(X - 1.3, z + 0.79, zc - 0.005), new THREE.Vector3(X + 1.3, z + 0.79, zc - 0.005), new THREE.Vector3(X - 1.3, z + 1.31, zc - 0.005), new THREE.Vector3(X + 1.3, z + 1.31, zc - 0.005)], c: 0xdfeaff, a: 0.38 });
  }
  f.push([box(large, 0.09, 0.09, mi, z + 2.3, zc + 0.3), 0x2a3038]); for (const s of [-1, 1]) f.push([box(0.1, 2.3, 0.1, mi + s * large / 2, z + 1.15, zc + 0.3), 0x2a3038]);
  o.lueurs.push({ d: [mi, L.y0, large / 2, 0xbcd4ff, 0.4] }, { d: [mi, L.y1 - 2, large / 2, 0xcfe0ff, 0.4] });
  o.facettes.push(colored(f)); o.lisses.push(colored(l));
  const caches = colored(cibles(L.moi).map(([x, h]): Part => [new THREE.CircleGeometry(0.19, 20).translate(x, z + h, zc + 0.016), 0xf4f7fb]).concat(cibles(L.moi).map(([x, h]): Part => [new THREE.RingGeometry(PLAQUE_R[1] - 0.005, 0.158, 24, 1).translate(x, z + h, zc + 0.008), 0xf4f7fb]))); const cc = caches.attributes.color.array as Float32Array; for (let i = 0; i < cc.length; i++) cc[i] *= 1.9; const bagues = new THREE.RingGeometry(0.1, 0.2, 24, 1).toNonIndexed().attributes.position.count * 5; return { geo: caches, n: (caches.attributes.position.count - bagues) / 5, bagues };
}

/** Tous les objets, par morceaux. */
export function* objetsNoel(): Generator<void, { o: Objets; arbre: Sapin }> {
  const o: Objets = { facettes: [], lisses: [], lampes: [], lueurs: [] };
  const arbre = sapin(o); yield; for (let i = 0; i < CHALETS.length; i++) { chalet(o, i); yield; }
  BONSHOMMES.forEach(([x, y, h], i) => o.lisses.push(pose(bonhomme(i), x, groundAt(x, y), -y, h))); yield; yield* patinoire(o); yield* alentours(o);
  // guirlandes du sommet du sapin vers les chalets, et de chalet en chalet
  const top = (i: number) => new THREE.Vector3(CHALETS[i].x, groundAt(CHALETS[i].x, CHALETS[i].y) + 3.35, -CHALETS[i].y), H = new THREE.Vector3(SAPIN.x, SAPIN.z - 2.2, -SAPIN.y);
  for (let i = 0; i < 5; i++) { guirlande(o, H, top(i), 1.6, 30, [0xffd08a]); yield; } for (const [a, b] of [[0, 1], [1, 2], [3, 4]]) guirlande(o, top(a), top(b), 0.9, 22); yield;
  for (const [x, y, h] of [[27, 11, 0], [44.5, -2, 3], [42, 11, 2], [29, -1.5, 1]] as const) { o.lisses.push(canne(x, y, h)); }
  // congères et petites buttes de neige
  const r = rng(5), c: Part[] = []; for (const [x, y, n] of [[26, 20, 5], [47, 19, 5], [23, -14, 4], [49, -11, 4], [38, 26, 4], [66, -62, 4], [72, -92, 4], [80, -92, 3], [-29, 24, 5], [-33, -22, 5], [-45, 12, 4], [-46, -12, 4], [-30, 3.2, 2]] as const) for (let k = 0; k < n; k++) { const X = x + (r() - 0.5) * 3, Y = y + (r() - 0.5) * 2, R = 0.5 + r() * 0.8; c.push([new THREE.SphereGeometry(R, 9, 5).scale(1.5, 0.42, 1.2).rotateY(r() * 3).translate(X, groundAt(X, Y) - 0.03, -Y), BLANC]); }
  o.lisses.push(colored(c)); yield; return { o, arbre };
}
