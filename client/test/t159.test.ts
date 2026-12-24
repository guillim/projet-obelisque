// T159 : cinq détails qui se lisaient comme des erreurs. Frontons debout, combles de la rue Royale fermés du côté de la place,
// damier de la ligne de départ en petites cases nettes, pièces frappées, mur des Tuileries à pilastres, chaperon et verdure.
// Les pièces du décor sont construites sans navigateur, sur une toile qui enregistre les remplissages.
import { describe, expect, it } from 'vitest';
import { ROYALE_MURS } from '@shared/zones';
import * as THREE from 'three';
import { ShaderLib } from 'three';
import { EDGE, START_LINE, WORLD } from '@shared/world';
import { OMBRE_FACADE, SH } from '../src/soleil';

type Toile = { width: number; height: number; getContext(): unknown };
type Rempli = { toile: Toile; style: string; alpha: number; rect: number[] };
const remplis: Rempli[] = [];
function contexte(toile: Toile): unknown {
  const e: Record<string, unknown> = { globalAlpha: 1, fillStyle: '', canvas: toile };
  const donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  const m: Record<string, unknown> = {
    fillRect: (x: number, y: number, w: number, h: number) => remplis.push({ toile, style: String(e.fillStyle), alpha: e.globalAlpha as number, rect: [x, y, w, h] }),
    getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h),
    createRadialGradient: () => ({ addColorStop() { /* rien */ } }), createLinearGradient: () => ({ addColorStop() { /* rien */ } }), measureText: () => ({ width: 10 }),
  };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } });
}
(globalThis as Record<string, unknown>).document = { createElement: () => { let c: unknown; const toile: Toile = { width: 0, height: 0, getContext: () => c ??= contexte(toile) }; return toile; } };
(globalThis as Record<string, unknown>).Path2D = class { constructor() { return new Proxy(this, { get: () => () => undefined }); } };
const { FRONTON, frontonParts, tympanAuSoleil } = await import('../src/decor/fronton');
const { LOGGIA, OMBRE_PALAIS, ombreLoggia } = await import('../src/facades');
const { Decor } = await import('../src/decor/contexte');
const { materiauxPalais, palais } = await import('../src/decor/palais');
const { bords, MUR_TUILERIES, NL_MUR, ombreChaperon } = await import('../src/decor/bords');
const { comblesRoyale, Maille, ROYALE_CROUPE, ROYALE_Y0, VERDURE, verdureMur } = await import('../src/lointain');
const { casesDepart, DAMIER, groundTextures } = await import('../src/decor/sol-texture');
const { buildCoins, PIECE, PIECE_COTES, PIECE_LUEUR, pieceGeo } = await import('../src/scene');
const { rng } = await import('../src/decor/outils');

type Maillage = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
const sommets = (g: THREE.BufferGeometry): number[][] => { const p = g.attributes.position, c = g.attributes.color; return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i), ...(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [])]); };
const triangles = (g: THREE.BufferGeometry): number[][][] => { const s = sommets(g), ix = g.index ? Array.from(g.index.array) : s.map((_, i) => i); return Array.from({ length: ix.length / 3 }, (_, k) => [s[ix[3 * k]], s[ix[3 * k + 1]], s[ix[3 * k + 2]]]); };
const normale = ([a, b, c]: number[][]): number[] => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
const aire2 = (t: number[][]) => Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) / 2;
/** Un fronton est debout quand son point le plus haut est sur son axe et que sa plus grande largeur est à sa base. */
function debout(pts: number[][]): boolean {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const haut = pts.filter(p => p[1] > y1 - 0.02 * (y1 - y0)), bas = pts.filter(p => p[1] < y0 + 0.2 * (y1 - y0)).map(p => p[0]);
  return haut.every(p => Math.abs(p[0] - (x0 + x1) / 2) < 0.03 * (x1 - x0)) && Math.max(...bas) - Math.min(...bas) > 0.9 * (x1 - x0);
}

describe('frontons des pavillons (T159)', () => {
  const parts = frontonParts(41, 21.85, 12.9, 6), pts = parts.flatMap(([g]) => sommets(g));
  it('debout : le faîte sur l\'axe, la base en bas ; l\'ancien prisme, couché, échoue', () => {
    expect(debout(pts)).toBe(true);
    const ancien = (tour: number) => sommets(new THREE.CylinderGeometry(9.2, 9.2, 1.2, 3).rotateX(Math.PI / 2).rotateZ(tour).scale(1, 0.36, 1));
    expect(debout(ancien(Math.PI / 2))).toBe(false);
    expect(debout(ancien(Math.PI))).toBe(true);
  });
  it('proportions : large comme la corniche du portique, pente d\'un fronton classique, symétrique', () => {
    const tymp = [...sommets(parts[0][0]), ...sommets(parts[1][0])];
    expect(Math.min(...tymp.map(p => p[0]))).toBeCloseTo(41 - 7.5, 4); expect(Math.max(...tymp.map(p => p[0]))).toBeCloseTo(41 + 7.5, 4);
    const pente = Math.atan2(FRONTON.fleche, FRONTON.demi) * 180 / Math.PI;
    expect(pente).toBeGreaterThan(20); expect(pente).toBeLessThan(27);
    expect(Math.min(...pts.map(p => p[0])) + Math.max(...pts.map(p => p[0]))).toBeCloseTo(82, 4);
    expect(Math.min(...pts.map(p => p[1]))).toBeCloseTo(21.85, 4);
  });
  it('tympan en retrait des rampants, de face, sans trou ni recouvrement ; toit fermé jusqu\'au comble', () => {
    const tymp = [...triangles(parts[0][0]), ...triangles(parts[1][0])];
    for (const t of tymp) { for (const p of t) expect(p[2]).toBeCloseTo(12.9, 4); expect(normale(t)[2]).toBeGreaterThan(0); }
    expect(tymp.reduce((a, t) => a + aire2(t), 0)).toBeCloseTo(FRONTON.demi * FRONTON.fleche, 2);
    const rampants = [...sommets(parts[2][0]), ...sommets(parts[3][0])];
    expect(Math.max(...rampants.map(p => p[2]))).toBeCloseTo(12.9 + FRONTON.saillie, 4);
    // les rampants se recoupent au faîte : pas d'encoche, le point le plus haut est sur l'axe
    const yh = Math.max(...rampants.map(p => p[1]));
    expect(rampants.filter(p => p[1] > yh - 1e-4).every(p => Math.abs(p[0] - 41) < 1e-4)).toBe(true);
    const toit = triangles(parts[4][0]);
    expect(Math.min(...toit.flat().map(p => p[2]))).toBeCloseTo(6, 4);
    for (const t of toit) { const n = normale(t); expect(n[1]).toBeGreaterThan(0); expect(Math.sign(n[0])).toBe(Math.sign((t[0][0] + t[1][0] + t[2][0]) / 3 - 41)); }
  });
  it('ombre cuite du rampant sur le tympan : à l\'est et en bas de ce que donne le soleil de la place, plus sombre que la pierre', () => {
    const [l1, l2, l3] = tympanAuSoleil(), s = FRONTON.saillie;
    expect(l3[0]).toBeCloseTo(OMBRE_FACADE.est * s, 9); expect(l3[1]).toBeCloseTo(FRONTON.fleche - OMBRE_FACADE.bas * s, 9);
    // le triangle au soleil tient dans le tympan
    for (const [x, y] of [l1, l2, l3]) { expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(FRONTON.fleche * (1 - Math.abs(x) / FRONTON.demi) + 1e-9); }
    // la part à l'ombre est du côté du soleil (ouest) : plus de la moitié de la moitié ouest, moins d'un quart de la moitié est
    const O = triangles(parts[1][0]), aireCote = (c: number) => O.reduce((a, t) => a + (Math.sign(t.reduce((q, p) => q + p[0] - 41, 0)) === c ? aire2(t) : 0), 0);
    expect(aireCote(-1)).toBeGreaterThan(aireCote(1));
    const cl = new THREE.Color(parts[0][1]).toArray(), co = new THREE.Color(parts[1][1]).toArray();
    // T164 : la part de lumière du mur de la loggia, entre son pied et son plafond, et non l'ombre de mur nue (× 1 : un triangle
    // anthracite, 68 / 67 / 71 à l'écran contre 85 à 97 pour le mur de la loggia) ; les couleurs de sommets sont à 1/255 près en sRGB
    const pied = ombreLoggia(LOGGIA.bas), plafond = ombreLoggia(LOGGIA.haut);
    for (const k of [0, 1, 2]) { const r = co[k] / cl[k];
      expect(r).toBeGreaterThan(plafond[k] - 0.01); expect(r).toBeLessThan(pied[k] + 0.01); expect(r / OMBRE_PALAIS[k]).toBeGreaterThan(1.3); expect(r).toBeLessThan(0.45); }
  });
  it('dans la scène : les quatre pavillons portent leur faîte sur leur axe, rien ne pointe plus à côté ; triangles ajoutés', () => {
    const d = new Decor(new THREE.Scene(), null as never); materiauxPalais(d); palais(d);
    const entab = (d.scene.children as Maillage[]).filter(m => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; return b.max.x - b.min.x > 97 && b.max.x - b.min.x < 99 && b.max.y > 25; });
    expect(entab.length).toBe(2);
    for (const m of entab) for (const ex of [-41, 41]) {
      const s = sommets(m.geometry).filter(p => p[1] > 23);
      expect(Math.max(...s.filter(p => Math.abs(p[0] - ex) < 0.3).map(p => p[1]))).toBeGreaterThan(21.85 + FRONTON.fleche);
      // l'ancien coin avait sa pointe à 9,2 m à l'est de l'axe, à 23,2 m
      expect(s.filter(p => Math.abs(p[0] - ex) > 6 && Math.abs(p[0] - ex) < 12 && p[2] > 8).length).toBe(0);
    }
    const tri = parts.reduce((a, [g]) => a + triangles(g).length, 0);
    expect(tri).toBe(33);
  });
});

describe('combles de la rue Royale (T159)', () => {
  const m = new Maille(() => [1, 1, 1]); comblesRoyale(m, () => 0.5);
  const T = triangles(m.geo().geo), sud = T.filter(t => { const n = normale(t), l = Math.hypot(...n); return n[2] / l > 0.3 && n[1] / l > 0.3; });
  it('une croupe au bout sud du premier immeuble de chaque côté, tournée vers la place', () => {
    // T180 : deux suites d'immeubles par côté (carrefour Saint-Honoré), une croupe au bout sud de chacune ; ici celles de la première
    expect(sud.length).toBe(8);
    for (const c of [-1, 1]) { const q = sud.filter(t => Math.sign(t[0][0]) === c && t.every(p => -p[2] < ROYALE_Y0 + 20)).flat(), ax = c * (ROYALE_MURS[0][c < 0 ? 2 : 3] + 15);
      expect(q.length).toBe(6);
      expect(Math.min(...q.map(p => p[0]))).toBeCloseTo(ax - 15, 4); expect(Math.max(...q.map(p => p[0]))).toBeCloseTo(ax + 15, 4);
      expect(Math.min(...q.map(p => p[1]))).toBeCloseTo(24, 4); expect(Math.max(...q.map(p => p[1]))).toBeCloseTo(28.5, 4);
      expect(Math.max(...q.map(p => p[2]))).toBeCloseTo(-ROYALE_Y0, 4); expect(Math.min(...q.map(p => p[2]))).toBeCloseTo(-ROYALE_Y0 - ROYALE_CROUPE, 4); }
  });
  it('le toit est fermé de ce côté : au-dessus de la façade, aucune arête libre dans les 20 premiers mètres', () => {
    // arêtes des pans du comble (souches à part : elles dépassent 28,5 m ou partent de 27,5 m) portées par un seul triangle
    const cle = (a: number[], b: number[]) => [a, b].map(p => p.slice(0, 3).map(v => v.toFixed(3)).join(',')).sort().join('|'), n = new Map<string, number>();
    const pans = T.filter(t => t.every(p => p[1] > 23.99 && p[1] < 28.51) && t.some(p => p[1] < 24.01));
    const tous = [...pans, ...T.filter(t => t.every(p => Math.abs(p[1] - 28.5) < 1e-6))];
    for (const t of tous) for (let k = 0; k < 3; k++) n.set(cle(t[k], t[(k + 1) % 3]), (n.get(cle(t[k], t[(k + 1) % 3])) ?? 0) + 1);
    const libres = [...n].filter(([, c]) => c === 1).map(([k]) => k.split('|').map(p => p.split(',').map(Number)));
    const auBout = libres.filter(([a, b]) => Math.max(a[1], b[1]) > 24.01 && Math.min(-a[2], -b[2]) < ROYALE_Y0 + 20);
    expect(auBout).toEqual([]);
    // témoin : le bout nord du dernier immeuble, laissé ouvert (jamais vu de la place), a bien des arêtes libres
    expect(libres.filter(([a, b]) => Math.max(a[1], b[1]) > 24.01 && Math.max(-a[2], -b[2]) > ROYALE_MURS[1][1] - 0.01).length).toBeGreaterThan(0);
  });
});

describe('ligne de départ (T159)', () => {
  it('petites cases entières, nettes, alternées, centrées sur la ligne chronométrée et jamais au-delà', () => {
    for (const s of [9.09, 6.02, 4.545, 3.0]) {
      const x0 = (START_LINE.x0 + WORLD.halfW) * s, x1 = (START_LINE.x1 + WORLD.halfW) * s, yc = (WORLD.halfH - START_LINE.y) * s, C = casesDepart(s, x0, x1, yc);
      const c = C[0][2];
      expect(c / s).toBeGreaterThan(0.6); expect(c / s).toBeLessThan(1.0);
      expect(C.length).toBeGreaterThanOrEqual(DAMIER.rangs * (Math.floor((x1 - x0) / c) - 1)); expect(C.length % DAMIER.rangs).toBe(0);
      for (const [px, py, cc] of C) { expect(Number.isInteger(px) && Number.isInteger(py) && Number.isInteger(cc)).toBe(true); expect(cc).toBe(c); expect(px).toBeGreaterThanOrEqual(x0); expect(px + c).toBeLessThanOrEqual(x1); }
      const ys = C.map(q => q[1]);
      expect(Math.abs((Math.min(...ys) + Math.max(...ys) + c) / 2 - yc)).toBeLessThanOrEqual(0.5);
      const par = new Map(C.map(q => [q[0] + ':' + q[1], q[3]]));
      for (const [px, py, , clair] of C) for (const [dx, dy] of [[c, 0], [0, c]]) { const v = par.get((px + dx) + ':' + (py + dy)); if (v !== undefined) expect(v).toBe(!clair); }
      // ce qui reste sans case aux deux bouts : moins d'une case
      expect(Math.min(...C.map(q => q[0])) - x0).toBeLessThan(c); expect(x1 - Math.max(...C.map(q => q[0])) - c).toBeLessThan(c);
    }
  });
  it('dans la cuisson du sol : ces cases et elles seules, pleines, plus de grandes cases à 62 %', () => {
    const H = 2048; groundTextures(H);
    const dam = remplis.filter(r => r.style === DAMIER.clair || r.style === DAMIER.sombre), toile = dam[0]?.toile;
    expect(toile).toBeDefined();
    // la toile est vidée à la fin de la cuisson : sa taille se recalcule comme dans `groundTextures`
    const W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4, s = W / (WORLD.halfW * 2), attendu = casesDepart(s, (START_LINE.x0 + WORLD.halfW) * s, (START_LINE.x1 + WORLD.halfW) * s, (WORLD.halfH - START_LINE.y) * H / (WORLD.halfH * 2));
    expect(attendu.length).toBeGreaterThan(80);
    expect(dam.length).toBe(attendu.length);
    dam.forEach((r, k) => { expect(r.toile).toBe(toile); expect(r.alpha).toBe(1); expect(r.rect).toEqual([attendu[k][0], attendu[k][1], attendu[k][2], attendu[k][2]]); expect(r.style).toBe(attendu[k][3] ? DAMIER.clair : DAMIER.sombre); });
    expect(attendu[0][2] / s).toBeLessThan(0.9);
    // l'ancien damier : 28 cases de 2,84 m et 700 mouchetures, aux couleurs de l'ancienne peinture
    const bande = (r: Rempli) => r.toile === toile && r.rect[0] + r.rect[2] > attendu[0][0] && r.rect[0] < attendu[attendu.length - 1][0] && Math.abs(r.rect[1] + r.rect[3] / 2 - attendu[0][1] - attendu[0][2]) < 1.6 * s;
    const large = (START_LINE.x1 - START_LINE.x0) / 14 * s + 1;
    expect(remplis.filter(r => bande(r) && Math.abs(r.rect[2] - large) < 0.01 && Math.abs(r.rect[3] - 1.6 * s - 1) < 0.01).length).toBe(0);
    expect(remplis.filter(r => bande(r) && r.style === '#b2aea7').length).toBe(0);
  });
});

describe('pièces (T159)', () => {
  const g = pieceGeo(), T = triangles(g), R = PIECE[PIECE.length - 1][0], r = (p: number[]) => Math.hypot(p[0], p[1]);
  it('un listel, un champ en creux et plus sombre, un bouton : les deux faces pareilles, tournées vers le dehors', () => {
    const champ = T.flat().filter(p => r(p) > 0.22 && r(p) < 0.49), listel = T.flat().filter(p => r(p) > 0.5), bouton = T.flat().filter(p => r(p) < 0.21);
    const zc = Math.max(...champ.map(p => Math.abs(p[2]))), zl = Math.min(...listel.map(p => Math.abs(p[2]))), zb = Math.min(...bouton.map(p => Math.abs(p[2])));
    expect(zl - zc).toBeGreaterThan(0.03); expect(zb - zc).toBeGreaterThan(0.02);
    expect(Math.max(...champ.map(p => p[3]))).toBeLessThan(0.6 * Math.min(...listel.filter(p => Math.abs(p[2]) > 0.07).map(p => p[3])));
    for (const f of [1, -1]) expect(T.flat().filter(p => Math.sign(p[2]) === f).length).toBe(T.flat().length / 2);
    for (const t of T) { const n = normale(t), c = [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3); expect(n[0] * c[0] + n[1] * c[1] + n[2] * c[2] * 40).toBeGreaterThan(0); }
    expect(Math.max(...T.flat().map(r))).toBeCloseTo(R, 4);
  });
  it('pas plus lourde qu\'avant à 40 triangles près, et une lueur propre sous l\'ancienne (T163 : elle suit le relief)', () => {
    const ancienne = 4 * 20 + 2 * 6 * 20;
    expect(T.length).toBe(20 * PIECE_COTES); expect(T.length).toBeLessThanOrEqual(ancienne + 40);
    const sc = new THREE.Scene(); buildCoins(sc, [[0, 0], [5, 5]]);
    const im = sc.children.find(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh, mat = im.material as THREE.MeshStandardMaterial;
    expect(im.geometry.attributes.position.count).toBe(T.length * 3);
    // T163 : la lueur n'est plus unie, elle suit le relief (teinte du sommet × orientation) ; sa valeur de crête reste sous l'ancienne
    expect(mat.emissiveIntensity).toBe(PIECE_LUEUR); expect(PIECE_LUEUR).toBeLessThan(0.85); expect(PIECE_LUEUR).toBeGreaterThan(0.15);
    expect(mat.vertexColors).toBe(true); expect(sc.children.length).toBe(2);
  });
});

describe('mur des Tuileries (T159)', () => {
  const d = new Decor(new THREE.Scene(), null as never); bords(d);
  const mur = d.scene.getObjectByName('d5-mur') as Maillage, S = sommets(mur.geometry), H = MUR_TUILERIES.haut;
  const sideL = WORLD.halfH - EDGE.gateHalf, n = Math.round(sideL / MUR_TUILERIES.pilastre.pas);
  it('pilastres peu saillants à pas régulier, coiffés par le chaperon, tous derrière le bord de la carte', () => {
    const face = -MUR_TUILERIES.pilastre.saillie, zs = [...new Set(S.filter(p => Math.abs(p[0] - face) < 1e-6 && Math.abs(p[1] - H) < 1e-6).map(p => +p[2].toFixed(3)))].sort((a, b) => a - b);
    // deux arêtes par pilastre
    expect(zs.length).toBe(2 * 2 * (n - 1));
    const axes = zs.filter((_, k) => k % 2 === 0).map((z, k) => (z + zs[2 * k + 1]) / 2), nord = axes.filter(z => z < 0);
    for (let k = 1; k < nord.length; k++) { expect(nord[k] - nord[k - 1]).toBeGreaterThan(11); expect(nord[k] - nord[k - 1]).toBeLessThan(13); }
    expect(zs[1] - zs[0]).toBeCloseTo(MUR_TUILERIES.pilastre.l, 3);
    expect(Math.min(...S.map(p => p[0]))).toBeCloseTo(-MUR_TUILERIES.chaperon.saillie, 4);
    expect(MUR_TUILERIES.chaperon.saillie).toBeGreaterThan(MUR_TUILERIES.pilastre.saillie);
    expect(mur.position.x + Math.min(...S.map(p => p[0]))).toBeGreaterThan(WORLD.halfW - 0.1);
  });
  it('ligne d\'ombre du chaperon : sa hauteur vient du soleil de la place, sa teinte de l\'ombre des murs ; joints adoucis', () => {
    expect(ombreChaperon()).toBeCloseTo(MUR_TUILERIES.chaperon.saillie / (SH.k * SH.dx), 9);
    expect(NL_MUR).toBeGreaterThan(0.7); expect(NL_MUR).toBeLessThan(0.85);
    const faceMur = triangles(mur.geometry).filter(t => t.every(p => Math.abs(p[0]) < 1e-6)), bande = faceMur.filter(t => t.every(p => p[1] > H - ombreChaperon() - 1e-6));
    expect(bande.length).toBe(4);
    const clair = faceMur.find(t => t.some(p => p[1] < 1))![0], sombre = bande[0][0];
    for (const k of [3, 4, 5]) { expect(sombre[k] / clair[k]).toBeGreaterThan(0.05); expect(sombre[k] / clair[k]).toBeLessThan(0.3); }
    expect(Math.min(...bande.flat().map(p => p[1]))).toBeCloseTo(H - ombreChaperon(), 4);
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
    mur.material.onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain(`stoneSurf( stoneLibre( stoneBoxUv( vSP, vSN ) ), ${MUR_TUILERIES.joints} )`);
    expect(+MUR_TUILERIES.joints).toBeLessThan(0.55 * 0.7); expect(+MUR_TUILERIES.joints).toBeGreaterThan(0.2);
  });
  it('verdure : un drapé fermé contre le mur, du parapet au haut du mur, à frange inégale, sans maillage de plus', () => {
    expect((d.scene.children as Maillage[]).filter(m => m.name.startsWith('t159')).length).toBe(0);
    const xm = WORLD.halfW + 0.3, rv = rng(159); let tv = 0;
    for (const c of [-1, 1]) for (const [dz, L] of VERDURE) { const m = new Maille(() => [1, 1, 1]), y = c * (EDGE.gateHalf + dz); verdureMur(m, rv, xm, y, L);
      const T = triangles(m.geo().geo), P = T.flat(); tv += T.length;
      // par-dessus le parapet (5,65 m), retombant sous le chaperon, devant le mur sans passer 0,5 m au-delà du bord de la carte
      expect(Math.max(...P.map(p => p[1]))).toBeGreaterThan(6); expect(Math.max(...P.map(p => p[1]))).toBeLessThan(7.3);
      expect(Math.min(...P.map(p => p[1]))).toBeLessThan(H - 0.2); expect(Math.min(...P.map(p => p[1]))).toBeGreaterThan(2.9);
      expect(Math.min(...P.map(p => p[0]))).toBeLessThan(xm - MUR_TUILERIES.chaperon.saillie); expect(Math.min(...P.map(p => p[0]))).toBeGreaterThan(WORLD.halfW - 0.5);
      expect(Math.min(...P.map(p => -p[2]))).toBeCloseTo(y - L / 2, 4); expect(Math.max(...P.map(p => -p[2]))).toBeCloseTo(y + L / 2, 4);
      expect(Math.max(...P.map(p => Math.abs(p[2])))).toBeLessThan(WORLD.halfH); expect(Math.min(...P.map(p => Math.abs(p[2])))).toBeGreaterThan(EDGE.gateHalf + 5);
      // frange inégale : le bas du drapé varie de plus de 0,3 m d'une section à l'autre
      const bas = [...new Set(P.map(p => p[2].toFixed(3)))].map(z => Math.min(...P.filter(p => p[2].toFixed(3) === z).map(p => p[1])));
      expect(Math.max(...bas) - Math.min(...bas)).toBeGreaterThan(0.3);
      // fermé : devant, dessus et aux deux bouts, chaque face regarde dehors (vers la place, le ciel ou le long du mur)
      for (const t of T) { const nn = normale(t), g = [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3); expect(nn[0] * (g[0] - xm - 0.5) + nn[1] * (g[1] - 4.9) + nn[2] * (g[2] + y) * 0.2).toBeGreaterThan(0); }
      // feuillage : la bande de la tuile que la nuit reconnaît
      const uv = m.geo().geo.attributes.uv; for (let k = 0; k < uv.count; k++) { expect(uv.getY(k)).toBeGreaterThanOrEqual(0.754 - 1e-6); expect(uv.getY(k)).toBeLessThanOrEqual(0.871 + 1e-6); } }
    // budget de la tâche : + 4 000 triangles en tout (frontons, croupes, pièces, mur, verdure)
    const tm = 2 * 12 * (n - 1) + 2 * 2 * 12;
    expect(tv).toBeLessThanOrEqual(900);
    expect(tv + tm + 4 * (33 - 12) + 4 + 14 * (20 * PIECE_COTES - 320)).toBeLessThanOrEqual(2200);
  });
});
