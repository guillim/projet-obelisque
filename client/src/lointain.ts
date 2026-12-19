// Le lointain (T40) : la ville au-delà de la place, en plans successifs.
//  1. `ville` : îlots haussmanniens en volumes simples (murs, mansardes de zinc, souches de cheminées), monuments proches
//     (Madeleine, Assemblée, Grand et Petit Palais, Orsay, Louvre, pont à pylônes dorés), massifs d'arbres des jardins et sols
//     des rues qui partent de la place. Quatre maillages (nord, est, sud, ouest : celui qui est hors champ n'est pas dessiné),
//     un seul matériau non éclairé : la lumière du soleil de T36 est cuite dans les couleurs de sommets (face au soleil chaude
//     et claire, face à l'ombre bleutée), une petite texture de façade répétée donne les fenêtres. La brume de la scène est
//     renforcée pour ce matériau : plus bleu, plus clair et moins contrasté avec la distance.
//  2. `panorama` : deux anneaux de toits peints (640 et 860 m), de plus en plus voilés, et les monuments lointains en cartes
//     à leur azimut réel (tour métallique, dôme doré, butte, arc, tour sombre, grues), couleurs déjà voilées, sans brouillard.
// Positions en repère de simulation (x vers les Tuileries, y vers la rue Royale), d'après le plan réel du quartier ; les
// distances au-delà de 900 m sont ramenées à 900 m en gardant l'azimut et la taille apparente (plan lointain de la caméra :
// 1200 m). Aucune enseigne, aucune marque. Tout est peint et construit par le code.
import * as THREE from 'three';

type G = CanvasRenderingContext2D;
type V3 = [number, number, number];
type Mix = (hex: number, k: number, a?: number) => string;
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w: number, h: number, draw: (g: G) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const lin = (hex: number): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ---------- Texture de la ville : 256 × 1024, répétée en largeur (4 travées = 12 m), cinq bandes en hauteur ----------
const BAIE = 12;
const V_FAC = [0.003, 0.51], V_MAN = [0.518, 0.656], V_ZINC = [0.668, 0.742], V_FEU = [0.754, 0.871];   // façade (21 m), mansarde (4,5 m), zinc à plat, feuillage
const BLANC = [0.5, 0.941, 0.5, 0.941];                                                                  // texel blanc : la couleur vient du sommet
function villeTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 1024, (g) => {
    const r = rng(40);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 1024);
    // feuillage (y 128 à 256) : touffes claires et creux sombres, raccord en largeur
    g.save(); g.beginPath(); g.rect(0, 128, 256, 128); g.clip(); g.fillStyle = '#4c7f30'; g.fillRect(0, 128, 256, 128);
    for (let k = 0; k < 330; k++) { const x = r() * 256, y = 128 + r() * 128, rad = 4 + r() * 11; g.fillStyle = ['rgba(120,176,74,0.5)', 'rgba(96,154,58,0.55)', 'rgba(34,64,26,0.6)', 'rgba(140,190,84,0.4)', 'rgba(24,48,22,0.6)'][Math.floor(r() * 5)];
      for (const ox of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y, rad, rad * (0.6 + r() * 0.3), 0, 0, 7); g.fill(); } }
    g.restore();
    g.translate(0, 256); g.scale(1, 768 / 470); g.translate(0, -42);   // le reste est dessiné sur 470 lignes (42 à 512), étirées sur 768
    // zinc à plat (dessus des toits) : joints debout, quelques châssis et sorties de toit
    g.fillStyle = '#98a3ae'; g.fillRect(0, 42, 256, 56);
    g.fillStyle = 'rgba(58,68,80,0.22)'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 42, 1, 56);
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? 'rgba(52,62,76,0.75)' : 'rgba(190,198,206,0.8)'; g.fillRect(8 + r() * 236, 48 + r() * 40, 6 + r() * 5, 4 + r() * 4); }
    // mansarde : zinc plus clair vers le faîte, joints debout, une lucarne de pierre par travée
    const zg = g.createLinearGradient(0, 100, 0, 190); zg.addColorStop(0, '#a9b3bd'); zg.addColorStop(1, '#8793a0'); g.fillStyle = zg; g.fillRect(0, 98, 256, 92);
    g.fillStyle = 'rgba(52,62,76,0.25)'; for (let x = 5; x < 256; x += 10.67) g.fillRect(x, 98, 1, 92);
    g.fillStyle = '#c3ccd4'; g.fillRect(0, 98, 256, 4);
    for (let b = 0; b < 4; b++) { const x = b * 64 + 18;
      g.fillStyle = '#d6c9aa'; g.fillRect(x, 132, 28, 58); g.beginPath(); g.moveTo(x - 3, 134); g.lineTo(x + 14, 122); g.lineTo(x + 31, 134); g.fill();
      g.fillStyle = '#3a4450'; g.fillRect(x + 5, 140, 18, 44); g.fillStyle = '#66788a'; g.fillRect(x + 5, 140, 18, 14);
      g.fillStyle = '#d6c9aa'; g.fillRect(x + 13, 140, 2, 44); }
    // façade : pierre blonde, joints, rez-de-chaussée à baies sombres (sans enseigne), cinq étages, balcons filants aux 2e et 5e
    g.fillStyle = '#dccdaa'; g.fillRect(0, 190, 256, 322);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,98,60' : '255,246,220'},${0.03 + r() * 0.05})`; g.fillRect(r() * 256, 192 + r() * 320, 20 + r() * 60, 6 + r() * 30); }
    g.fillStyle = 'rgba(110,90,60,0.10)'; for (let y = 200; y < 512; y += 7.6) g.fillRect(0, y, 256, 1);
    g.fillStyle = '#efe5cb'; g.fillRect(0, 190, 256, 8); g.fillStyle = '#8f8062'; g.fillRect(0, 198, 256, 3);          // corniche
    for (let b = 0; b < 4; b++) { const x = b * 64;
      for (let f = 1; f <= 5; f++) { const yb = 448 - f * 49, wy = yb + 8;                                             // yb : haut de l'étage
        g.fillStyle = '#eadfc3'; g.fillRect(x + 17, wy - 3, 30, 42);
        const wg = g.createLinearGradient(0, wy, 0, wy + 36); wg.addColorStop(0, '#62768a'); wg.addColorStop(0.5, '#39434f'); wg.addColorStop(1, '#2a3038'); g.fillStyle = wg; g.fillRect(x + 20, wy, 24, 36);
        if (r() < 0.35) { g.fillStyle = 'rgba(214,210,198,0.55)'; g.fillRect(x + 20 + (r() < 0.5 ? 0 : 13), wy + 2, 11, 34); }  // voilage
        g.fillStyle = '#d2c6a8'; g.fillRect(x + 31, wy, 2, 36); g.fillRect(x + 20, wy + 11, 24, 1);
        const filant = f === 2 || f === 5;
        g.fillStyle = 'rgba(40,40,44,0.85)'; if (filant) g.fillRect(x, yb + 45, 64, 3); else g.fillRect(x + 16, yb + 45, 32, 2);
        g.fillStyle = 'rgba(40,40,44,0.4)'; if (filant) g.fillRect(x, yb + 37, 64, 8); else g.fillRect(x + 18, yb + 38, 28, 7);
        if (filant) { g.fillStyle = 'rgba(110,92,62,0.5)'; g.fillRect(x, yb + 48, 64, 3); } }
      g.fillStyle = '#eadfc3'; g.fillRect(x, 444, 64, 5); g.fillStyle = '#9a8a69'; g.fillRect(x, 449, 64, 2);           // bandeau
      const dg = g.createLinearGradient(0, 458, 0, 506); dg.addColorStop(0, '#465462'); dg.addColorStop(0.4, '#2b3036'); dg.addColorStop(1, '#1f2226'); g.fillStyle = dg;
      g.beginPath(); g.moveTo(x + 9, 506); g.lineTo(x + 9, 470); g.quadraticCurveTo(x + 32, 450, x + 55, 470); g.lineTo(x + 55, 506); g.fill();
      g.fillStyle = 'rgba(210,200,176,0.6)'; g.fillRect(x + 9, 474, 46, 1.5); g.fillRect(x + 31, 474, 1.5, 32); }
    g.fillStyle = '#b5a786'; g.fillRect(0, 506, 256, 6);                                                                 // soubassement
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// ---------- Maillage à lumière cuite ----------
class Maille {
  p: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  private parts: [number, number][] = [[0, 0]];   // [clé de tri, premier indice] de chaque objet
  constructor(readonly lum: (nx: number, ny: number, nz: number) => V3) {}
  /** Début d'un objet en (x, y) : à la fin, les objets sont rangés du plus proche de la place au plus lointain, les sols en dernier
   *  (`cle` imposée) ; le test de profondeur écarte ainsi tôt ce qui est caché derrière un autre, sans le calculer. */
  objet(x: number, y: number, cle = Math.hypot(x, y)): void { this.parts.push([cle, this.i.length]); }
  /** Quad a, b, c, d en sens direct vu de dehors ; uv = [u0, v0, u1, v1] ; t : teinte ; kb, kt : assombrissement en bas, en haut. */
  quad(a: V3, b: V3, c: V3, d: V3, uv: readonly number[], t: V3, kb = 1, kt = 1): void {
    const l = this.face(a, b, d), k = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d); this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    for (const q of [kb, kb, kt, kt]) this.c.push(l[0] * t[0] * q, l[1] * t[1] * q, l[2] * t[2] * q);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a: V3, b: V3, c: V3, t: V3): void {
    const l = this.face(a, b, c), k = this.p.length / 3;
    this.p.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) { this.u.push(BLANC[0], BLANC[1]); this.c.push(l[0] * t[0], l[1] * t[1], l[2] * t[2]); }
    this.i.push(k, k + 1, k + 2);
  }
  private face(a: V3, b: V3, d: V3): V3 {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1;
    return this.lum(nx / n, ny / n, nz / n);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    const ord = this.parts.map((q, n) => [q[0], q[1], n + 1 < this.parts.length ? this.parts[n + 1][1] : this.i.length]).sort((a, b) => a[0] - b[0]), idx: number[] = [];
    for (const [, a, b] of ord) for (let k = a; k < b; k++) idx.push(this.i[k]);
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(idx); return g;
  }
}
/** Repère local d'un volume : centre (cx, cy), cap `rot` ; rend le point de rendu (x, hauteur, −y). */
function repere(cx: number, cy: number, rot: number): (lx: number, ly: number, h: number) => V3 {
  const ca = Math.cos(rot), sa = Math.sin(rot);
  return (lx, ly, h) => [cx + lx * ca - ly * sa, h, -(cy + lx * sa + ly * ca)];
}
const coins = (hw: number, hd: number): [number, number][] => [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];   // sens direct

// teintes (linéaires, multipliées par la lumière cuite)
const CLAIR: V3 = [0.78, 0.68, 0.5], MUR_OMBRE: V3 = [0.42, 0.38, 0.3], PIGNON: V3 = [0.66, 0.6, 0.5], SOUCHE: V3 = [0.62, 0.52, 0.4], POT: V3 = [0.6, 0.24, 0.12];
const TOIT_GRIS: V3 = [0.36, 0.42, 0.44], ARDOISE: V3 = [0.56, 0.6, 0.7], VERRE: V3 = [0.42, 0.56, 0.6], OR: V3 = [1.5, 1.0, 0.28], FEUILLE: V3 = [1.15, 1.2, 1];
const PIERRES: V3[] = [[1, 1, 1], [0.95, 0.94, 0.92], [1.04, 1, 0.93], [0.9, 0.9, 0.92], [1, 0.97, 0.9]];

function boite(m: Maille, cx: number, cy: number, w: number, d: number, rot: number, h0: number, h1: number, t: V3, dessus: V3 = t, kb = 1): void {
  const P = repere(cx, cy, rot), cn = coins(w / 2, d / 2); m.objet(cx, cy);
  for (let k = 0; k < 4; k++) { const a = cn[k], b = cn[(k + 1) % 4]; m.quad(P(a[0], a[1], h0), P(b[0], b[1], h0), P(b[0], b[1], h1), P(a[0], a[1], h1), BLANC, t, kb, 1); }
  m.quad(P(cn[0][0], cn[0][1], h1), P(cn[1][0], cn[1][1], h1), P(cn[2][0], cn[2][1], h1), P(cn[3][0], cn[3][1], h1), BLANC, dessus);
}
/** Fût de colonne à n pans, sans dessus ni dessous. */
function fut(m: Maille, x: number, y: number, r: number, h0: number, h1: number, n: number, t: V3): void {
  m.objet(x, y);
  for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, x0 = x + Math.cos(a0) * r, y0 = y + Math.sin(a0) * r, x1 = x + Math.cos(a1) * r, y1 = y + Math.sin(a1) * r;
    m.quad([x0, h0, -y0], [x1, h0, -y1], [x1, h1, -y1], [x0, h1, -y0], BLANC, t, 0.9, 1); }
}
/** Coupole à n pans et `rg` rangs, de la hauteur h0 à h0 + hg. */
function coupole(m: Maille, x: number, y: number, r: number, h0: number, hg: number, t: V3, n = 8, rg = 3): void {
  m.objet(x, y);
  for (let j = 0; j < rg; j++) { const f0 = j / rg * Math.PI / 2, f1 = (j + 1) / rg * Math.PI / 2, r0 = r * Math.cos(f0), r1 = Math.max(0.05, r * Math.cos(f1)), z0 = h0 + hg * Math.sin(f0), z1 = h0 + hg * Math.sin(f1);
    for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      m.quad([x + c0 * r0, z0, -(y + s0 * r0)], [x + c1 * r0, z0, -(y + s1 * r0)], [x + c1 * r1, z1, -(y + s1 * r1)], [x + c0 * r1, z1, -(y + s0 * r1)], BLANC, t); } }
}
/** Voûte en demi-berceau le long de l'axe local x (verrières, gare) : n pans, pignons en éventail. */
function voute(m: Maille, cx: number, cy: number, len: number, rad: number, rot: number, base: number, haut: number, t: V3, n = 8): void {
  const P = repere(cx, cy, rot), L = len / 2; m.objet(cx, cy);
  for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI, a1 = (k + 1) / n * Math.PI, y0 = -rad * Math.cos(a0), y1 = -rad * Math.cos(a1), z0 = base + haut * Math.sin(a0), z1 = base + haut * Math.sin(a1);
    m.quad(P(-L, y0, z0), P(L, y0, z0), P(L, y1, z1), P(-L, y1, z1), BLANC, t);
    m.tri(P(L, y0, z0), P(L, 0, base), P(L, y1, z1), t); m.tri(P(-L, y1, z1), P(-L, 0, base), P(-L, y0, z0), t); }
}

/** Immeuble ou îlot : murs à fenêtres, mansarde de zinc, dessus à plat, souches de cheminées.
 *  `croupe` : mansarde sur les quatre côtés (îlot entier) ; sinon pignons aveugles sur les petits côtés (immeuble entre mitoyens). */
function bloc(m: Maille, r: () => number, cx: number, cy: number, w: number, d: number, rot: number, h: number,
  o: { croupe?: boolean; toit?: V3; pierre?: V3; souches?: number; comble?: number } = {}): void {
  const P = repere(cx, cy, rot), hw = w / 2, hd = d / 2, ms = 2.2, rise = o.comble ?? 4.5, croupe = o.croupe ?? true, toit = o.toit ?? [1, 1, 1], pierre = o.pierre ?? PIERRES[Math.floor(r() * PIERRES.length)];
  const cn = coins(hw, hd), ci = coins(hw - (croupe ? ms : 0), hd - ms), ht = h + rise, u0 = Math.floor(r() * 4) / 4; m.objet(cx, cy);
  for (let k = 0; k < 4; k++) {
    const a = cn[k], b = cn[(k + 1) % 4], ia = ci[k], ib = ci[(k + 1) % 4], n = Math.max(1, Math.round((k % 2 ? d : w) / BAIE));
    if (!croupe && k % 2) {   // pignon aveugle, jusqu'au faîte
      m.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h), BLANC, PIGNON, 0.8, 1);
      m.quad(P(a[0], a[1], h), P(b[0], b[1], h), P(ib[0], ib[1], ht), P(ia[0], ia[1], ht), BLANC, PIGNON);
    } else {
      m.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h), [u0, V_FAC[0], u0 + n, V_FAC[1]], pierre, 0.8, 1);
      m.quad(P(a[0], a[1], h), P(b[0], b[1], h), P(ib[0], ib[1], ht), P(ia[0], ia[1], ht), [u0, V_MAN[0], u0 + n, V_MAN[1]], toit);
    }
  }
  m.quad(P(ci[0][0], ci[0][1], ht), P(ci[1][0], ci[1][1], ht), P(ci[2][0], ci[2][1], ht), P(ci[3][0], ci[3][1], ht), [0, V_ZINC[0], Math.max(1, Math.round(w / 16)), V_ZINC[1]], toit);
  const ns = o.souches ?? Math.max(1, Math.round((w + d) / 45));
  for (let k = 0; k < ns; k++) {   // souches : sur le mitoyen (immeuble) ou le long du faîte (îlot), mitrons de terre cuite
    const lx = croupe ? (r() - 0.5) * (w - 10) : (k % 2 ? 1 : -1) * (hw - 0.7), ly = croupe ? (r() < 0.5 ? -1 : 1) * (hd - ms - 1.2) : (r() - 0.5) * (d - 9);
    const q = P(lx, ly, 0); boite(m, q[0], -q[2], croupe ? 3 + r() * 3 : 1.1, croupe ? 1.1 : 3.5 + r() * 2.5, rot, ht - 1.2, ht + 1.5 + r() * 0.8, SOUCHE, POT);
  }
}
/** Îlot détaillé : immeubles de 14 à 26 m de façade sur le pourtour, hauteurs et pierres variées, cour au milieu. */
function ilot(pick: (x: number, y: number) => Maille, r: () => number, x0: number, y0: number, x1: number, y1: number, h: number, o: { toit?: V3 } = {}): void {
  const dp = Math.min(13, (y1 - y0) / 2, (x1 - x0) / 2), rang = (a0: number, a1: number, place: (c: number, f: number) => void) => {
    for (let a = a0; a < a1 - 0.5;) { let f = 14 + r() * 12; if (a1 - a - f < 12) f = a1 - a; place(a + f / 2, f); a += f; } };
  for (const ya of y1 - y0 > 2 * dp + 1 ? [y0 + dp / 2, y1 - dp / 2] : [(y0 + y1) / 2])
    rang(x0, x1, (c, f) => bloc(pick(c, ya), r, c, ya, f, dp, 0, h + (r() - 0.5) * 3.6, { croupe: false, souches: 1, ...o }));
  if (y1 - y0 > 2 * dp + 12) for (const xa of [x0 + dp / 2, x1 - dp / 2])
    rang(y0 + dp, y1 - dp, (c, f) => bloc(pick(xa, c), r, xa, c, f, dp, Math.PI / 2, h + (r() - 0.5) * 3.6, { croupe: false, souches: 1, ...o }));
}
/** Massif d'arbres : nappe bosselée (une bosse par couronne) à lisière festonnée, feuillage texturé ; les couronnes s'arrêtent
 *  à 3,6 m du sol, au-dessus d'un sous-bois sombre, en retrait pour les massifs proches (maille de moins de 12 m). */
function bosquet(m: Maille, r: () => number, x0: number, y0: number, x1: number, y1: number, h: number, cell: number): void {
  const nx = Math.max(1, Math.round((x1 - x0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell)), dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, k0 = m.p.length / 3, H: number[] = [], X: number[] = [], Y: number[] = [];
  m.objet((x0 + x1) / 2, (y0 + y1) / 2);
  const bord = (i: number, j: number) => i === 0 || j === 0 || i === nx || j === ny, id = (i: number, j: number) => Math.min(ny, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const b = bord(i, j), av = b ? r() * 2.6 : 0;   // la lisière avance par endroits
    H.push(h * (b ? 0.56 + 0.2 * r() : 0.82 + 0.18 * r() - ((i + j) % 2 ? 0.17 : 0)));
    X.push(x0 + i * dx + (i === 0 ? -av : i === nx ? av : (r() - 0.5) * dx * 0.3)); Y.push(y0 + j * dy + (j === 0 ? -av : j === ny ? av : (r() - 0.5) * dy * 0.3)); }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const hh = H[id(i, j)], gx = (H[id(i + 1, j)] - H[id(i - 1, j)]) / (2 * dx), gy = (H[id(i, j + 1)] - H[id(i, j - 1)]) / (2 * dy), n = Math.hypot(gx, 1, gy), l = m.lum(-gx / n, 1 / n, gy / n);
    const k = (0.6 + 0.6 * (hh / h - 0.56) / 0.44) * (0.85 + 0.3 * r());
    m.p.push(X[id(i, j)], hh, -Y[id(i, j)]); m.u.push(i * 0.5, j % 2 ? V_FEU[1] : V_FEU[0]); m.c.push(FEUILLE[0] * l[0] * k * (0.85 + 0.3 * r()), FEUILLE[1] * l[1] * k, FEUILLE[2] * l[2] * k);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = k0 + j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1; m.i.push(a, b, c, a, c, d); }
  const tour: [number, number][] = [], HB = 3.6, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, SOUS: V3 = [0.05, 0.07, 0.035], pres = cell < 12, rentre = (v: number, c: number) => pres ? v + Math.sign(c - v) * Math.min(3, Math.abs(c - v) * 0.6) : v;
  for (let i = 0; i < nx; i++) tour.push([i, 0]); for (let j = 0; j < ny; j++) tour.push([nx, j]); for (let i = nx; i > 0; i--) tour.push([i, ny]); for (let j = ny; j > 0; j--) tour.push([0, j]);
  for (let k = 0; k < tour.length; k++) { const ia = id(...tour[k]), ib = id(...tour[(k + 1) % tour.length]), xa = X[ia], ya = Y[ia], xb = X[ib], yb = Y[ib], xc = rentre(xa, cx), yc = rentre(ya, cy), xd = rentre(xb, cx), yd = rentre(yb, cy);
    m.quad([xa, HB, -ya], [xb, HB, -yb], [xb, H[ib], -yb], [xa, H[ia], -ya], [k * 0.5, V_FEU[0], k * 0.5 + 0.5, V_FEU[1]], FEUILLE, 0.42, 1);   // flanc des couronnes
    if (pres) m.quad([xc, HB, -yc], [xd, HB, -yd], [xb, HB, -yb], [xa, HB, -ya], BLANC, SOUS);                                                         // dessous
    m.quad([xc, 0, -yc], [xd, 0, -yd], [xd, HB, -yd], [xc, HB, -yc], BLANC, SOUS, 1.6, 0.8); }                                               // sous-bois
}
/** Sol (rue, quai, allée, pelouse) un peu au-dessus du disque du sol lointain ; `hx0` : hauteur du bord x0 s'il monte. */
function sol(m: Maille, x0: number, y0: number, x1: number, y1: number, t: V3, h = 0.06, hx0 = h): void {
  m.objet(0, 0, 5000); m.quad([x0, hx0, -y0], [x1, h, -y0], [x1, h, -y1], [x0, hx0, -y1], BLANC, t);
}
function disque(m: Maille, x: number, y: number, rad: number, t: V3, h: number, n = 8): void {
  m.objet(0, 0, 5001);
  for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2; m.tri([x, h, -y], [x + Math.cos(a0) * rad, h, -(y + Math.sin(a0) * rad)], [x + Math.cos(a1) * rad, h, -(y + Math.sin(a1) * rad)], t); }
}
/** Temple à colonnes : socle, cella dans l'ombre, colonnes de face (et de dos, et de côté), entablement, fronton, toit à deux pentes. */
function temple(m: Maille, cx: number, cy: number, w: number, d: number, rot: number, o: { socle: number; col: number; nf: number; nc: number; dos: boolean }): void {
  const P = repere(cx, cy, rot), S = (lx: number, ly: number): [number, number] => { const q = P(lx, ly, 0); return [q[0], -q[2]]; };
  boite(m, cx, cy, w + 4, d + 4, rot, 0, o.socle, CLAIR, CLAIR, 0.8);
  boite(m, ...S(0, o.dos ? 0 : 2.5), w - 9, d - (o.dos ? 9 : 5), rot, o.socle, o.socle + o.col, MUR_OMBRE);
  const rc = o.col / 19, he = o.socle + o.col, ht = he + 3.2, hf = ht + w * 0.14, e = 1.7;
  for (let k = 0; k < o.nf; k++) for (const ly of o.dos ? [-d / 2 + e, d / 2 - e] : [-d / 2 + e]) fut(m, ...S(-w / 2 + e + k * (w - 2 * e) / (o.nf - 1), ly), rc, o.socle, he, 5, CLAIR);
  for (let k = 1; k <= o.nc; k++) for (const lx of [-w / 2 + e, w / 2 - e]) fut(m, ...S(lx, -d / 2 + e + k * (d - 2 * e) / (o.nc + 1)), rc, o.socle, he, 4, CLAIR);
  boite(m, cx, cy, w, d, rot, he, ht, CLAIR, TOIT_GRIS);
  m.objet(cx, cy); m.tri(P(-w / 2, -d / 2, ht), P(w / 2, -d / 2, ht), P(0, -d / 2, hf), CLAIR); m.tri(P(w / 2, d / 2, ht), P(-w / 2, d / 2, ht), P(0, d / 2, hf), CLAIR);
  m.quad(P(w / 2, -d / 2, ht), P(w / 2, d / 2, ht), P(0, d / 2, hf), P(0, -d / 2, hf), BLANC, TOIT_GRIS); m.quad(P(-w / 2, d / 2, ht), P(-w / 2, -d / 2, ht), P(0, -d / 2, hf), P(0, d / 2, hf), BLANC, TOIT_GRIS);
}

// ---------- Panorama peint : 1024 × 1024 ; en haut les monuments lointains, en bas deux bandes de toits ----------
// cases [x, y, largeur, hauteur] en pixels
const CASE = { tour: [0, 0, 192, 512], grue: [192, 0, 256, 256], dome: [448, 0, 256, 256], arc: [704, 0, 128, 128], barre: [832, 0, 64, 256], butte: [192, 256, 320, 128], blanc: [904, 8, 112, 112] } as const;
function bandeToits(g: G, top: number, metres: number, k: number, seed: number, mix: Mix): void {
  const Y0 = top + 256, px = 256 / metres, r = rng(seed);
  g.save(); g.beginPath(); g.rect(0, top, 1024, 256); g.clip();
  for (const [kk, hmin, hvar] of [[Math.min(0.92, k + 0.14), 25, 9], [k, 17, 7]] as const) {
    for (let x = -10; x < 1024;) {
      const bw = (11 + r() * 24) * px, hgt = hmin + r() * hvar, yt = Y0 - hgt * px, pierre = [0xe0d3b6, 0xd4c6a8, 0xe6dac0, 0xcfc3aa][Math.floor(r() * 4)];
      g.fillStyle = mix(pierre, kk); g.fillRect(x, yt, bw + 1, hgt * px);
      g.fillStyle = mix(0xa89c88, kk, 0.55); g.fillRect(x + bw * 0.8, yt, bw * 0.2 + 1, hgt * px);                              // retour dans l'ombre
      g.fillStyle = mix(0x5c6672, kk + 0.06);
      for (let f = 1; f * 3.1 + 2.4 < hgt; f++) for (let wx = x + 1.3 * px; wx < x + bw - 1.6 * px; wx += 2.7 * px) g.fillRect(wx, Y0 - (f * 3.1 + 2.2) * px, 1.05 * px, 1.8 * px);
      g.fillStyle = mix(0x55504a, kk, 0.5); g.fillRect(x, Y0 - 9.1 * px, bw, 1); g.fillRect(x, yt + 2.9 * px, bw, 1);            // balcons filants
      g.fillStyle = mix(0x8894a2, kk); g.beginPath(); g.moveTo(x, yt); g.lineTo(x + 1.2 * px, yt - 3.9 * px); g.lineTo(x + bw - 1.2 * px, yt - 3.9 * px); g.lineTo(x + bw + 1, yt); g.fill();   // mansarde de zinc
      g.fillStyle = mix(0xbcc6cf, kk); g.fillRect(x + 1.2 * px, yt - 3.9 * px, bw - 2.4 * px, 1);
      g.fillStyle = mix(0xdacdb0, kk); for (let wx = x + 2 * px; wx < x + bw - 2.5 * px; wx += 3 * px) g.fillRect(wx, yt - 2.6 * px, 1.1 * px, 2 * px);                                       // lucarnes
      for (let c = 0; c < bw / (9 * px); c++) { const sx = x + 1.5 * px + r() * Math.max(1, bw - 5 * px), sw = (1.4 + r() * 1.6) * px, st = yt - (5 + r() * 1.3) * px;
        g.fillStyle = mix(0xc4b396, kk); g.fillRect(sx, st, sw, yt - 2.5 * px - st); g.fillStyle = mix(0xb4653e, kk); g.fillRect(sx, st - 0.7 * px, sw, Math.max(1, 0.7 * px)); }                // souches et mitrons
      const sp = r();
      if (kk > k && sp < 0.07) { const dw = (9 + r() * 9) * px, dyy = yt - 11 * px, cxx = x + bw / 2;                                // dôme d'ardoise sur tambour, lanternon
        g.fillStyle = mix(0xd8ccb2, kk); g.fillRect(cxx - dw / 2, dyy, dw, 11 * px);
        g.fillStyle = mix(0x7c8794, kk); g.beginPath(); g.ellipse(cxx, dyy, dw / 2, dw * 0.62, 0, Math.PI, 0); g.fill(); g.fillRect(cxx - 1, dyy - dw * 0.62 - 5 * px, 2, 5 * px); }
      else if (kk > k && sp < 0.13) { const sh = (20 + r() * 26) * px, cxx = x + bw / 2; g.fillStyle = mix(0xcabda4, kk); g.fillRect(cxx - 2.6 * px, yt - sh * 0.45, 5.2 * px, sh * 0.45);
        g.fillStyle = mix(0x7c8794, kk); g.beginPath(); g.moveTo(cxx - 2.6 * px, yt - sh * 0.45); g.lineTo(cxx, yt - sh); g.lineTo(cxx + 2.6 * px, yt - sh * 0.45); g.fill(); }             // clocher
      x += bw + (kk > k && r() < 0.12 ? (4 + r() * 12) * px : 0);
    }
  }
  const fd = g.createLinearGradient(0, Y0 - 13 * px, 0, Y0 - 1); fd.addColorStop(0, mix(0, 1, 0)); fd.addColorStop(1, mix(0, 1));   // pied fondu dans la brume
  g.fillStyle = fd; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, Y0 - 13 * px, 1024, 13 * px + 1); g.restore();
}
function panoramaTexture(haze: number): THREE.CanvasTexture {
  const hz = [haze >> 16 & 255, haze >> 8 & 255, haze & 255];
  const mix: Mix = (hex, k, a = 1) => { const c = [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v, i) => Math.round(v + (hz[i] - v) * k)); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  return canvasTex(1024, 1024, (g) => {
    g.clearRect(0, 0, 1024, 1024);
    const dans = (c: readonly number[], f: (w: number, h: number) => void) => { g.save(); g.translate(c[0] + 3, c[1] + 3); g.beginPath(); g.rect(0, 0, c[2] - 6, c[3] - 6); g.clip(); f(c[2] - 6, c[3] - 6); g.restore(); };
    g.fillStyle = '#fff'; g.fillRect(...CASE.blanc);
    // Tour métallique à contre-jour (2,1 km) : quatre pieds courbes, trois plates-formes, arche, treillis ajouré
    dans(CASE.tour, (w, h) => {
      g.fillStyle = mix(0x5f564c, 0.52);
      g.beginPath(); g.moveTo(w * 0.04, h); g.bezierCurveTo(w * 0.3, h * 0.8, w * 0.43, h * 0.55, w * 0.475, h * 0.035); g.lineTo(w * 0.525, h * 0.035); g.bezierCurveTo(w * 0.57, h * 0.55, w * 0.7, h * 0.8, w * 0.96, h);
      g.lineTo(w * 0.72, h); g.quadraticCurveTo(w * 0.5, h * 0.66, w * 0.28, h); g.closePath(); g.fill();
      g.fillRect(w * 0.2, h * 0.795, w * 0.6, h * 0.024); g.fillRect(w * 0.36, h * 0.615, w * 0.28, h * 0.018); g.fillRect(w * 0.455, h * 0.2, w * 0.09, h * 0.012); g.fillRect(w * 0.492, 0, w * 0.016, h * 0.04);
      g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.4;
      for (let y = h * 0.08; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 8); g.moveTo(0, y + 8); g.lineTo(w, y); g.stroke(); }
    });
    // Grue à tour (chantiers de 2026) : mât en treillis, flèche, contre-flèche et lest, cabine, câble et crochet
    dans(CASE.grue, () => {
      const ox = 70, top = 46; g.strokeStyle = g.fillStyle = mix(0x6a7482, 0.35, 0.95);
      g.lineWidth = 1.6; g.strokeRect(ox - 5, top, 10, 256 - top);
      g.lineWidth = 0.8; for (let y = top; y < 256; y += 10) { g.beginPath(); g.moveTo(ox - 5, y); g.lineTo(ox + 5, y + 10); g.moveTo(ox + 5, y); g.lineTo(ox - 5, y + 10); g.stroke(); }
      g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox - 48, top); g.lineTo(ox + 170, top); g.moveTo(ox - 48, top + 7); g.lineTo(ox + 170, top + 5); g.stroke();
      g.lineWidth = 0.7; for (let x = ox - 46; x < ox + 168; x += 8) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 4, top + 6); g.lineTo(x + 8, top); g.stroke(); }
      g.lineWidth = 1; g.beginPath(); g.moveTo(ox, top - 22); g.lineTo(ox + 120, top); g.moveTo(ox, top - 22); g.lineTo(ox - 44, top); g.stroke();
      g.fillRect(ox - 3, top - 22, 6, 22); g.fillRect(ox - 46, top + 6, 18, 12); g.fillRect(ox + 4, top + 6, 9, 9);
      g.lineWidth = 0.7; g.beginPath(); g.moveTo(ox + 96, top + 6); g.lineTo(ox + 96, top + 90); g.stroke(); g.fillRect(ox + 93, top + 90, 6, 5);
    });
    // Dôme doré sur tambour à colonnes (1,3 km), lanternon et flèche, le soleil sur son flanc droit
    dans(CASE.dome, (w, h) => {
      const cx = w / 2, k = 0.5;
      g.fillStyle = mix(0xd9cdb4, k); g.fillRect(cx - w * 0.36, h * 0.74, w * 0.72, h * 0.26); g.fillRect(cx - w * 0.2, h * 0.5, w * 0.4, h * 0.25);
      g.fillStyle = mix(0x9c8f7c, k); for (let i = 0; i < 9; i++) g.fillRect(cx - w * 0.19 + i * w * 0.045, h * 0.53, w * 0.017, h * 0.19);
      g.fillStyle = mix(0x74808c, k); g.beginPath(); g.ellipse(cx, h * 0.5, w * 0.2, h * 0.3, 0, Math.PI, 0); g.fill();
      g.strokeStyle = mix(0xe2bc58, k - 0.1); g.lineWidth = 2.4; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx + i * w * 0.062, h * 0.5); g.quadraticCurveTo(cx + i * w * 0.05, h * 0.3, cx + i * w * 0.012, h * 0.21); g.stroke(); }
      g.fillStyle = mix(0xf2d680, k - 0.15, 0.7); g.beginPath(); g.ellipse(cx + w * 0.09, h * 0.36, w * 0.035, h * 0.1, 0.35, 0, 7); g.fill();
      g.fillStyle = mix(0xe2bc58, k - 0.1); g.fillRect(cx - w * 0.03, h * 0.13, w * 0.06, h * 0.09); g.beginPath(); g.moveTo(cx - w * 0.022, h * 0.13); g.lineTo(cx, h * 0.01); g.lineTo(cx + w * 0.022, h * 0.13); g.fill();
      g.fillStyle = mix(0x6c7884, k); g.fillRect(cx - w * 0.4, h * 0.7, w * 0.8, h * 0.05);
    });
    // Arc au bout de l'avenue (2,1 km), à contre-jour dans la brume claire
    dans(CASE.arc, (w, h) => {
      g.fillStyle = mix(0xc4b196, 0.48); g.fillRect(w * 0.06, h * 0.1, w * 0.88, h * 0.9); g.fillStyle = mix(0x9c8d7a, 0.48); g.fillRect(w * 0.06, h * 0.1, w * 0.88, h * 0.07); g.fillRect(w * 0.06, h * 0.3, w * 0.88, h * 0.03);
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(w * 0.33, h); g.lineTo(w * 0.33, h * 0.56); g.arc(w / 2, h * 0.56, w * 0.17, Math.PI, 0); g.lineTo(w * 0.67, h); g.fill();
    });
    // Tour de bureaux sombre (2,6 km)
    dans(CASE.barre, (w, h) => { g.fillStyle = mix(0x4a4f5a, 0.7); g.fillRect(w * 0.14, h * 0.03, w * 0.72, h); g.fillStyle = mix(0x6f7a88, 0.7); g.fillRect(w * 0.62, h * 0.03, w * 0.24, h); g.fillStyle = mix(0x3c4048, 0.7); g.fillRect(w * 0.14, h * 0.03, w * 0.72, h * 0.02); });
    // Butte au nord (2,8 km) : pentes couvertes de toits, basilique blanche à dômes, éclairée par le sud-ouest
    dans(CASE.butte, (w, h) => {
      const r = rng(9); g.fillStyle = mix(0xbfb7a6, 0.72); g.beginPath(); g.moveTo(0, h); g.bezierCurveTo(w * 0.25, h * 0.8, w * 0.35, h * 0.46, w * 0.52, h * 0.44); g.bezierCurveTo(w * 0.7, h * 0.46, w * 0.8, h * 0.8, w, h); g.fill(); g.save(); g.clip();
      g.fillStyle = mix(0x8a8f96, 0.72); for (let i = 0; i < 150; i++) g.fillRect(r() * w, h * (0.5 + r() * 0.5), 3 + r() * 5, 1.5); g.restore();
      g.fillStyle = mix(0xf4efe4, 0.6); const cx = w * 0.52, by = h * 0.45; g.fillRect(cx - 20, by - 16, 40, 18);
      for (const [dx, rr, hh] of [[0, 9, 30], [-15, 4.5, 15], [15, 4.5, 15]]) { g.fillRect(cx + dx - rr, by - hh, rr * 2, hh); g.beginPath(); g.ellipse(cx + dx, by - hh, rr, rr * 1.7, 0, Math.PI, 0); g.fill(); }
      g.fillRect(cx + 26, by - 34, 6, 36); g.beginPath(); g.moveTo(cx + 26, by - 34); g.lineTo(cx + 29, by - 44); g.lineTo(cx + 32, by - 34); g.fill();
    });
    bandeToits(g, 512, 110, 0.72, 77, mix);    // anneau lointain (860 m) : 110 m sur 256 px
    bandeToits(g, 768, 80, 0.46, 404, mix);    // anneau proche (640 m) : 80 m sur 256 px
  });
}
/** Anneaux, raccord de sol et cartes du panorama. `Lx`, `Lz` : direction horizontale du soleil (rendu). */
function panoramaGeo(Lx: number, Lz: number, haze: number): THREE.BufferGeometry {
  const p: number[] = [], u: number[] = [], c: number[] = [], idx: number[] = [], N = 36;
  const quad = (a: V3, b: V3, cc: V3, d: V3, uv: readonly number[], ca: V3, cb: V3 = ca) => { const k = p.length / 3; p.push(...a, ...b, ...cc, ...d); u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); c.push(...ca, ...cb, ...cb, ...ca); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const wb = [(CASE.blanc[0] + 56) / 1024, 1 - (CASE.blanc[1] + 56) / 1024], hz = lin(haze);
  // raccord : du bord du disque du sol (580 m, à demi voilé) à la brume pleine sous l'anneau lointain
  const dedans: V3 = [0.32, 0.37, 0.41];
  for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
    const k0 = p.length / 3; for (const [a, rr, col] of [[a0, 572, dedans], [a1, 572, dedans], [a1, 900, hz], [a0, 900, hz]] as const) { p.push(Math.cos(a) * rr, -0.05, Math.sin(a) * rr); u.push(wb[0], wb[1]); c.push(...col); }
    idx.push(k0, k0 + 2, k0 + 1, k0, k0 + 3, k0 + 2); }
  // anneaux : la bande de 1024 px couvre 3 pans (30°), une fois sur deux en miroir ; teinte selon l'orientation au soleil
  for (const [R, H, m, v0, ph] of [[860, 84, 110, 0.254, 1], [640, 46, 80, 0.004, 0]] as const) for (let k = 0; k < N; k++) {
    if (k === 18) continue;                                                                    // axe de l'avenue : l'arc s'y détache sur le ciel
    const a0 = (k - 0.5) / N * Math.PI * 2, a1 = (k + 0.5) / N * Math.PI * 2, q = k + ph, rep = Math.floor(q / 3), f = (x: number) => rep % 2 ? 1 - x : x, v1 = v0 + H / m * 0.25;
    const teinte = (a: number): V3 => { const t = Math.max(0, -(Math.cos(a) * Lx + Math.sin(a) * Lz)); return [0.84 + 0.22 * t, 0.89 + 0.12 * t, 1 - 0.08 * t]; };
    const k0 = p.length / 3; for (const [a, uu, y] of [[a0, f((q % 3) / 3), 0], [a1, f((q % 3 + 1) / 3), 0], [a1, f((q % 3 + 1) / 3), H], [a0, f((q % 3) / 3), H]] as const) { p.push(Math.cos(a) * R, y, Math.sin(a) * R); u.push(uu, y ? v1 : v0); c.push(...teinte(a)); }
    idx.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
  }
  // cartes : [case, x, y (simulation), largeur, hauteur, pied, miroir], face au centre de la place
  const cartes: [readonly number[], number, number, number, number, number, boolean][] = [
    [CASE.tour, -605, -667, 53, 141, 0, false],      // azimut réel 222°, 2,1 km ramenés à 900 m
    [CASE.dome, -41, -879, 72, 72, 0, false],        // 183°, 1,3 km
    [CASE.arc, -906, 0, 20, 21, 7.5, false],          // 270°, 2,1 km, dans l'axe de l'avenue
    [CASE.barre, 410, -801, 17, 72, 0, false],       // 153°, 2,6 km
    [CASE.butte, 133, 890, 150, 60, 0, false],       // 9°, 2,8 km
    [CASE.grue, 420, -470, 60, 60, 0, false], [CASE.grue, -150, 300, 64, 64, 0, true], [CASE.grue, 640, 420, 56, 56, 0, true],
  ];
  for (const [cs, x, y, w, h, pied, miroir] of cartes) {
    const d = Math.hypot(x, y), tx = -y / d * w / 2, ty = x / d * w / 2, u0 = (cs[0] + 3) / 1024, u1 = (cs[0] + cs[2] - 3) / 1024, v0 = 1 - (cs[1] + cs[3] - 3) / 1024, v1 = 1 - (cs[1] + 3) / 1024;
    quad([x - tx, pied, -(y - ty)], [x + tx, pied, -(y + ty)], [x + tx, pied + h, -(y + ty)], [x - tx, pied + h, -(y - ty)], miroir ? [u1, v0, u0, v1] : [u0, v0, u1, v1], [1, 1, 1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  return g;
}

/** Construit le lointain. `sh` : direction et allongement des ombres (SH de scene.ts) ; `haze` : couleur de la brume ;
 *  `bank`, `far` : ordonnées (simulation) des deux berges. Rend les maillages à ajouter à la scène, nommés `lointain-*`. */
export function buildLointain(sh: { dx: number; dy: number; k: number }, haze: number, bank: number, far: number): THREE.Mesh[] {
  // Lumière cuite, à l'échelle des matériaux éclairés voisins (soleil 2,7 / π) : soleil chaud, ciel bleu d'en haut, renvoi chaud du sol
  // (un mur à l'ombre garde environ 38 % de la lumière d'un mur au soleil : ombre lumineuse d'un après-midi d'été)
  const el = Math.atan(1 / sh.k), hl = Math.hypot(sh.dx, sh.dy), L: V3 = [-sh.dx / hl * Math.cos(el), Math.sin(el), sh.dy / hl * Math.cos(el)];
  const SUN: V3 = [0.86, 0.7, 0.5], SKY: V3 = [0.12, 0.16, 0.25], GND: V3 = [0.52, 0.45, 0.36];
  const lum = (nx: number, ny: number, nz: number): V3 => { const d = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), up = 0.5 + 0.5 * ny; return [SUN[0] * d + SKY[0] * up + GND[0] * (1 - up), SUN[1] * d + SKY[1] * up + GND[1] * (1 - up), SUN[2] * d + SKY[2] * up + GND[2] * (1 - up)]; };
  const M = { n: new Maille(lum), e: new Maille(lum), s: new Maille(lum), o: new Maille(lum) }, royale = new Maille(lum), r = rng(2026);
  const pick = (x: number, y: number) => Math.abs(x) / 106.5 > Math.abs(y) / 172 ? (x > 0 ? M.e : M.o) : (y > 0 ? M.n : M.s);
  const fond = (x0: number, y0: number, x1: number, y1: number, h: number, o: Parameters<typeof bloc>[8] = {}) => bloc(pick((x0 + x1) / 2, (y0 + y1) / 2), r, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0, h + (r() - 0.5) * 4, o);
  const arbres = (x0: number, y0: number, x1: number, y1: number, h = 13) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; bosquet(pick(cx, cy), r, x0, y0, x1, y1, h, Math.hypot(cx, cy) < 400 ? 9.5 : 18); };
  const ASPHALTE = lin(0x8d8882), TROTTOIR = lin(0xc6bda8), GRAVIER = lin(0xcbb88e), PELOUSE: V3 = [0.16, 0.3, 0.07], EAU: V3 = [0.2, 0.33, 0.4];

  // --- Nord : toits de la rue Royale (ses façades existent), temple au bout, îlots derrière les palais, rue de Rivoli ---
  for (const sx of [-1, 1]) for (let y = 195; y < 474; y += 40) {   // mansardes et souches sur les immeubles de la rue Royale (24 m)
    const P = repere(sx * 26.4, y + 20, 0), t: V3 = [1, 1, 1]; royale.objet(sx * 26.4, y + 20);
    royale.quad(P(15, -20, 24), P(15, 20, 24), P(12.8, 20, 28.5), P(12.8, -20, 28.5), [0, V_MAN[0], 3, V_MAN[1]], t);
    royale.quad(P(-15, 20, 24), P(-15, -20, 24), P(-12.8, -20, 28.5), P(-12.8, 20, 28.5), [0, V_MAN[0], 3, V_MAN[1]], t);
    royale.quad(P(-12.8, -20, 28.5), P(12.8, -20, 28.5), P(12.8, 20, 28.5), P(-12.8, 20, 28.5), [0, V_ZINC[0], 2, V_ZINC[1]], t);
    for (const ly of [-19.4, 0.2]) { const q = P((r() - 0.5) * 14, ly + 0.6, 0); boite(royale, q[0], -q[2], 5 + r() * 4, 1.1, 0, 27.5, 30 + r(), SOUCHE, POT); }
  }
  temple(M.n, 0, 546, 43, 104, 0, { socle: 4, col: 19, nf: 8, nc: 12, dos: true });
  sol(M.n, -70, 474, 70, 610, ASPHALTE);
  for (const s of [-1, 1]) {
    ilot(pick, r, s > 0 ? 46 : -122, 204, s > 0 ? 122 : -46, 330, 21);               // derrière chaque palais
    fond(s > 0 ? 46 : -122, 340, s > 0 ? 122 : -46, 440, 22); fond(s > 0 ? 76 : -122, 450, s > 0 ? 122 : -76, 540, 22); fond(s > 0 ? 76 : -122, 550, s > 0 ? 122 : -76, 640, 22);
  }
  ilot(pick, r, 132, 176, 330, 254, 22); ilot(pick, r, 340, 176, 530, 254, 22);        // rue de Rivoli, côté nord
  fond(545, 176, 760, 254, 22); fond(772, 176, 1000, 254, 22);
  for (const [x0, x1] of [[132, 330], [340, 530], [545, 760], [772, 1000]]) for (const [y0, y1] of [[264, 340], [350, 440], [450, 540], [550, 640]]) if (Math.hypot(x0, y0) < 900) fond(x0, y0, x1, y1, 22);
  ilot(pick, r, -232, 180, -134, 262, 18);                                             // avenue Gabriel
  arbres(-600, 186, -430, 292); arbres(-420, 186, -245, 292);                          // jardins au nord de l'avenue Gabriel
  for (const [x0, x1] of [[-330, -134], [-530, -340], [-760, -545]]) for (const [y0, y1] of [[302, 345], [355, 440], [450, 540], [550, 640]]) if (Math.hypot(x0, y0) < 900) fond(x0, y0, x1, y1, 21);
  sol(M.e, 107, 152, 1000, 175, ASPHALTE); sol(M.e, 107, 175, 1000, 178, TROTTOIR, 0.09);

  // --- Est : jardin (allée, bassins, bosquets en quinconce, terrasses plantées), palais à pavillons d'ardoise au fond ---
  sol(M.e, 112, -150, 800, 150, GRAVIER);
  disque(M.e, 186, 0, 30, EAU, 0.1); disque(M.e, 672, 0, 20, EAU, 0.1);
  for (const s of [-1, 1]) { sol(M.e, 566, s > 0 ? 26 : -120, 780, s > 0 ? 120 : -26, PELOUSE, 0.09);
    for (const [x0, x1] of [[232, 300], [312, 380], [392, 460], [472, 540]]) for (const [y0, y1] of [[20, 70], [80, 128]]) arbres(x0, s > 0 ? y0 : -y1, x1, s > 0 ? y1 : -y0, 14);
    arbres(168, s > 0 ? 136 : -148, 780, s > 0 ? 148 : -136, 17);
    fond(800, s > 0 ? 108 : -140, 968, s > 0 ? 140 : -108, 24, { toit: ARDOISE, comble: 7 }); fond(786, s > 0 ? 102 : -146, 812, s > 0 ? 146 : -102, 33, { toit: ARDOISE, comble: 10, souches: 2 }); }
  fond(968, -140, 1000, 140, 26, { toit: ARDOISE, comble: 8 }); boite(M.e, 850, 0, 8, 22, 0, 0, 15, CLAIR);
  sol(M.e, 107, -180, 1000, -160, ASPHALTE);

  // --- Sud : rive gauche. Palais à douze colonnes face au pont, quais, gare à verrière, esplanade, pont à pylônes dorés ---
  const q0 = far - 14;                                                                 // alignement des façades du quai
  boite(M.s, 0, far - 4, 1800, 8, 0, -3.6, 0.9, lin(0xc9b68e), lin(0xe0cea6));         // mur et parapet du quai
  sol(M.s, -900, q0, 900, far - 8, ASPHALTE);
  temple(M.s, 0, q0 - 8, 62, 16, Math.PI, { socle: 5, col: 16, nf: 12, nc: 0, dos: false });
  for (const s of [-1, 1]) boite(M.s, s * 46, q0 - 12, 30, 8, 0, 0, 15, CLAIR, CLAIR, 0.8);
  fond(-62, q0 - 86, 62, q0 - 18, 17, { toit: ARDOISE });
  ilot(pick, r, 70, q0 - 76, 232, q0, 21); ilot(pick, r, 242, q0 - 76, 420, q0, 21); ilot(pick, r, -250, q0 - 76, -70, q0, 20);
  fond(430, q0 - 70, 610, q0, 23, { souches: 0 }); voute(M.s, 520, q0 - 35, 176, 18, 0, 25, 13, VERRE);
  for (const x of [436, 604]) boite(M.s, x, q0 - 6, 12, 12, 0, 0, 36, CLAIR, ARDOISE);
  fond(620, q0 - 76, 800, q0, 21); fond(-760, q0 - 76, -545, q0, 21);
  for (const [x0, x1] of [[-760, -545], [-250, -70], [-58, 58], [70, 232], [242, 420], [430, 610], [620, 800]]) for (const [y0, y1] of [[-166, -88], [-256, -176], [-346, -266]])
    if (Math.hypot(x0, q0 + y0) < 880) fond(x0, q0 + y0, x1, q0 + y1, 21);
  sol(M.s, -495, q0 - 340, -297, q0 - 12, PELOUSE, 0.09); arbres(-532, q0 - 340, -503, q0 - 10); arbres(-290, q0 - 340, -261, q0 - 10);
  boite(M.s, -420, (bank + far) / 2, 40, bank - far + 8, 0, -2.6, 0.5, lin(0xb9b2a4), ASPHALTE);                                         // pont à pylônes
  for (const sx of [-1, 1]) for (const y of [bank + 3, far - 3]) { boite(M.s, -420 + sx * 22, y, 4.4, 4.4, 0, 0, 17, CLAIR, CLAIR, 0.85); boite(M.s, -420 + sx * 22, y, 2.6, 3.4, 0, 17, 21, OR); }
  boite(M.s, 408, (bank + far) / 2, 9, bank - far + 8, 0, -1.4, 0.4, lin(0x8f8d88));                                                      // passerelle

  // --- Ouest : avenue plantée puis bordée d'immeubles, qui monte vers l'arc ; palais à verrière, petit palais à dôme, quai planté ---
  const MONTEE = 8;                                                                    // m gagnés entre x = −706 (fin de la chaussée de scene.ts) et l'arc
  sol(M.o, -905, -13.2, -706, 13.2, ASPHALTE, 0.02, MONTEE);
  for (const s of [-1, 1]) { sol(M.o, -706, s > 0 ? 13.2 : -30, -107, s > 0 ? 30 : -13.2, TROTTOIR, 0.05); sol(M.o, -905, s > 0 ? 13.2 : -36, -706, s > 0 ? 36 : -13.2, TROTTOIR, 0.05, MONTEE);
    for (const [x0, x1] of [[-250, -168], [-340, -260], [-430, -350]]) { arbres(x0, s > 0 ? 17 : -84, x1, s > 0 ? 84 : -17, 16); if (s < 0 || x0 !== -340) arbres(x0, s > 0 ? 96 : -160, x1, s > 0 ? 160 : -96); }
    arbres(-900, s > 0 ? 17 : -30, -446, s > 0 ? 30 : -17, 20);                        // alignements le long des immeubles
    ilot(pick, r, -640, s > 0 ? 36 : -100, -446, s > 0 ? 100 : -36, 23); fond(-770, s > 0 ? 36 : -100, -652, s > 0 ? 100 : -36, 23); fond(-900, s > 0 ? 36 : -100, -782, s > 0 ? 100 : -36, 23); }
  fond(-640, 110, -446, 176, 22); fond(-900, 110, -652, 190, 22); fond(-900, 200, -652, 290, 22); fond(-900, -190, -700, -110, 22); fond(-900, -290, -700, -200, 22);
  boite(M.o, -311, 128, 34, 22, 0, 0, 9, CLAIR, TOIT_GRIS); coupole(M.o, -311, 128, 8, 9, 6, TOIT_GRIS);                                   // pavillon dans les jardins
  fond(-520, -250, -442, -130, 15, { souches: 0, toit: ARDOISE, comble: 3 }); coupole(M.o, -448, -190, 13, 18, 14, ARDOISE);              // petit palais
  fond(-680, -310, -562, -108, 19, { souches: 0, toit: VERRE, comble: 3 }); voute(M.o, -621, -209, 190, 24, Math.PI / 2, 22, 21, VERRE); voute(M.o, -621, -209, 100, 20, 0, 22, 19, VERRE);
  coupole(M.o, -621, -209, 19, 38, 11, VERRE);                                                                                           // grand palais : nef, transept, dôme
  arbres(-700, -166, -168, -152, 17); sol(M.o, -900, -180, -107, -168, ASPHALTE);

  const tex = villeTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
  // Perspective atmosphérique : au-delà de 110 m, la brume monte plus vite que le brouillard de la scène (19 % à 300 m, 34 % à 500 m)
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>',
    'float fogFactor = max(smoothstep(fogNear, fogFar, vFogDepth), 1.0 - exp(-max(0.0, vFogDepth - 110.0) / 950.0));\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);'); };
  const mesh = (m: Maille, nom: string, mt: THREE.Material) => { const o = new THREE.Mesh(m.geo(), mt); o.name = nom; o.matrixAutoUpdate = false; return o; };
  const out = [mesh(M.n, 'lointain-nord', mat), mesh(M.e, 'lointain-est', mat), mesh(M.s, 'lointain-sud', mat), mesh(M.o, 'lointain-ouest', mat),
    mesh(royale, 'lointain-royale', new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }))];   // brouillard de la scène, comme les façades qu'il coiffe
  const pano = new THREE.Mesh(panoramaGeo(L[0], L[2], haze), new THREE.MeshBasicMaterial({ map: panoramaTexture(haze), vertexColors: true, transparent: true, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  pano.name = 'lointain-panorama'; pano.renderOrder = -2; pano.matrixAutoUpdate = false; pano.frustumCulled = false; out.push(pano);
  return out;
}
