// T111 : façades et pierre. Fenêtres de la loggia axées entre les colonnes (B198), variantes de travée lues par les UV (B101, B236),
// appareil déréglé du mur des Tuileries (B199), joints et teintes pâles du quai et du pont (B53, B235).
import { describe, expect, it } from 'vitest';
import nuitSource from '../src/decor/nuit.ts?raw';
import * as THREE from 'three';
import { Color, ShaderLib } from 'three';
import { LOG_COLS, LOG_SUITE, LOG_VARIANTES, loggiaMur, loggiaPlan, logX } from '../src/facades';
import { QUAI, stoneShader } from '../src/pierre';
import { Decor } from '../src/decor/contexte';
import { materiauxPalais, palais } from '../src/decor/palais';
import { PONT, sud } from '../src/decor/sud';
import { bords } from '../src/decor/bords';
import { MUR_TUILERIES } from '../src/decor/mur';
import { bloc, lumiereCuite, Maille } from '../src/lointain';
import { PIERRE_SOLEIL, PIERRE_SOLEIL_JOUR, SH } from '../src/soleil';

// Faux canevas : les pièces du décor se construisent sans navigateur ; chaque `fillRect` est noté avec sa couleur et sa translation,
// chaque `rect` d'un chemin (découpes) aussi.
type Appel = { style: string; rect: number[] };
const CHEMIN = 'chemin';
type Faux = { width: number; height: number; appels: Appel[]; getContext: () => unknown };
function fauxCanevas(): Faux {
  const appels: Appel[] = [], pile: number[][] = []; let tx = 0, ty = 0;
  const image = (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() {} });
  const cv: Faux = { width: 0, height: 0, appels, getContext: () => g };
  const base: Record<string | symbol, unknown> = { canvas: cv, fillStyle: '', save() { pile.push([tx, ty]); }, restore() { [tx, ty] = pile.pop() ?? [0, 0]; },
    translate(x: number, y: number) { tx += x; ty += y; }, rect(x: number, y: number, w: number, h: number) { appels.push({ style: CHEMIN, rect: [x + tx, y + ty, w, h] }); }, fillRect(x: number, y: number, w: number, h: number) { appels.push({ style: String(base.fillStyle), rect: [x + tx, y + ty, w, h] }); },
    createLinearGradient: degrade, createRadialGradient: degrade, measureText: () => ({ width: 0 }),
    getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h), createImageData: image };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { t[k] = v; return true; } });
  return cv;
}
(globalThis as { document?: unknown }).document ??= { createElement: fauxCanevas };
const decor = () => new Decor(new THREE.Scene(), null as never);
const lambert = () => ({ uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader });
type Maillage = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
const maillages = (d: Decor) => d.scene.children as Maillage[];
const compiler = (m: THREE.Material) => { const sh = lambert(); m.onBeforeCompile(sh as never, null as never); return sh; };

const N = 13, Z_MUR = -6;
/** Triangles d'une géométrie non indexée : [x, y, z, u, v] par sommet. */
function triangles(g: { attributes: Record<string, { array: ArrayLike<number>; count: number }> }): number[][][] {
  const p = g.attributes.position.array, uv = g.attributes.uv.array, t: number[][][] = [];
  for (let k = 0; k < g.attributes.position.count; k += 3) t.push([0, 1, 2].map(j => [p[3 * (k + j)], p[3 * (k + j) + 1], p[3 * (k + j) + 2], uv[2 * (k + j)], uv[2 * (k + j) + 1]]));
  return t;
}
/** Par travée du mur plein : étendue en x et en u, et sens de lecture de la texture. */
function travees(dec: number): { x0: number; x1: number; variante: number; sens: number }[] {
  const par = new Map<number, number[][]>();
  for (const t of triangles(loggiaPlan(dec))) { const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, i = LOG_COLS.filter(c => c < cx).length; par.set(i, [...(par.get(i) ?? []), ...t]); }
  return [...par.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => { const g = s.reduce((a, b) => (b[0] < a[0] ? b : a)), d = s.reduce((a, b) => (b[0] > a[0] ? b : a));
    return { x0: g[0], x1: d[0], variante: Math.floor((g[3] + d[3]) / 2 * LOG_VARIANTES), sens: Math.sign(d[3] - g[3]) }; });
}

describe('loggia des palais nord (T111)', () => {
  it('B198 : chaque vitre en retrait est axée au milieu de son entrecolonnement, au millimètre', () => {
    const vitres = triangles(loggiaMur()).filter(t => t.every(s => s[2] < Z_MUR - 0.1 && s[1] < 14));
    const axes = Array.from({ length: N }, (_, i) => { const xs = vitres.filter(t => Math.abs((t[0][0] + t[1][0] + t[2][0]) / 3 - logX(i)) < 1).flatMap(t => t.map(s => s[0]));
      expect(xs.length).toBe(6); return (Math.min(...xs) + Math.max(...xs)) / 2; });
    for (let i = 1; i < N - 1; i++) expect(Math.abs(axes[i] - (LOG_COLS[i - 1] + LOG_COLS[i]) / 2)).toBeLessThan(0.001);
    // travées de bout : entre le fût de la dernière colonne (rayon 0,7 m) et le mur du pavillon (34 m), à 10 cm près ; symétriques
    expect(Math.abs(axes[N - 1] - (LOG_COLS[11] + 0.7 + 34) / 2)).toBeLessThan(0.1); expect(axes[0]).toBeCloseTo(-axes[N - 1], 6);
    // l'ancienne répartition (13 travées égales sur 70 m) s'écartait de 58 cm à la deuxième travée : ce test la refuse
    expect(Math.abs((-35 + 1.5 * 70 / 13) - (LOG_COLS[0] + LOG_COLS[1]) / 2)).toBeGreaterThan(0.5);
  });
  it('B236 : treize travées jointives sur 70 m, jamais deux fois la même variante côte à côte, les quatre variantes servies', () => {
    for (const dec of [0, 5]) {
      const t = travees(dec); expect(t.length).toBe(N); expect(t[0].x0).toBeCloseTo(-35, 6); expect(t[N - 1].x1).toBeCloseTo(35, 6);
      for (let i = 1; i < N; i++) { expect(t[i].x0).toBeCloseTo(t[i - 1].x1, 6); expect(t[i].variante).not.toBe(t[i - 1].variante); }
      expect(new Set(t.map(q => q.variante)).size).toBe(LOG_VARIANTES);
      expect(new Set(t.map(q => q.variante + ':' + q.sens)).size).toBeGreaterThanOrEqual(7);
      for (let v = 0; v < LOG_VARIANTES; v++) expect(t.filter(q => q.variante === v).length).toBeLessThanOrEqual(4);
      t.forEach((q, i) => { expect([q.variante, q.sens]).toEqual(LOG_SUITE[(i + dec) % N]); });
    }
    const est = travees(0), ouest = travees(5);
    expect(est.filter((q, i) => q.variante !== ouest[i].variante).length).toBeGreaterThanOrEqual(9);
  });
  it('B236 : la vitre en retrait lit la vitre peinte de sa variante, au pixel de texture près, à l\'endroit comme en miroir', () => {
    const vitres = triangles(loggiaMur()).filter(t => t.every(s => s[2] < Z_MUR - 0.1 && s[1] < 14)), px = 1 / (256 * LOG_VARIANTES);
    for (let i = 0; i < N; i++) { const us = vitres.filter(t => Math.abs((t[0][0] + t[1][0] + t[2][0]) / 3 - logX(i)) < 1).flatMap(t => t.map(s => s[3])), [v] = LOG_SUITE[i];
      // grande baie peinte : 88 px de large au milieu des 256 px de sa variante
      expect(Math.abs(Math.min(...us) - (v * 256 + 84) * px)).toBeLessThan(px); expect(Math.abs(Math.max(...us) - (v * 256 + 172) * px)).toBeLessThan(px); }
  });
});

describe('appareil de pierre (T111)', () => {
  const neuf = () => ({ vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' });
  it('B199 : l\'appareil déréglé ne touche que le matériau qui le demande', () => {
    const a = neuf(), b = neuf(); stoneShader(a, '0.55'); stoneShader(b, '0.55', 'box', 0, '', { libre: true });
    expect(a.fragmentShader).not.toContain('stoneLibre');
    expect(b.fragmentShader).toContain('vec2 stoneLibre( vec2 q )'); expect(b.fragmentShader).toContain('stoneSurf( stoneLibre( stoneBoxUv( vSP, vSN ) ), 0.55 )');
    // constantes lues dans le GLSL : ondulation des assises, pas des deux suites, longueur de bloc et décalage par assise
    const nb = (re: RegExp) => { const m = b.fragmentShader.match(re); expect(m, String(re)).not.toBeNull(); return m!.slice(1).map(Number); };
    const [amp, freq] = nb(/q\.y \+= ([\d.]+) \* sin\( q\.y \* ([\d.]+) \)/), [, pas, phase] = nb(/vec2\( ([\d.]+), ([\d.]+) \) \+ ([\d.]+) \)/);
    const [l0, l1, dec] = nb(/q\.x \* \( ([\d.]+) \+ ([\d.]+) \* h\.y \) \+ ([\d.]+) \* h\.x/);
    // hauteur d'assise : 50 cm divisés par la pente de l'ondulation, qui reste croissante (sinon des assises se replient)
    expect(amp * freq).toBeLessThan(0.25); expect(0.5 / (1 + amp * freq)).toBeGreaterThan(0.4); expect(0.5 / (1 - amp * freq) - 0.5 / (1 + amp * freq)).toBeGreaterThan(0.1);
    // longueurs de bloc des neuf assises du mur (4,4 m) : entre 0,8 et 1,4 m, étalées sur plus de 35 cm, jamais deux assises voisines égales
    const h = (n: number) => { const v = n * pas + phase; return v - Math.floor(v); }, lg = Array.from({ length: 9 }, (_, n) => 1 / (l0 + l1 * h(n)));
    expect(Math.min(...lg)).toBeGreaterThan(0.8); expect(Math.max(...lg)).toBeLessThan(1.4); expect(Math.max(...lg) - Math.min(...lg)).toBeGreaterThan(0.35);
    for (let n = 1; n < 9; n++) expect(Math.abs(lg[n] - lg[n - 1])).toBeGreaterThan(0.05);
    expect(dec).toBeGreaterThan(2);
    // en cylindre (margelles des bassins) l'appareil doit se refermer : jamais déréglé
    const c = neuf(); stoneShader(c, '1.0', 'cyl', 62, '', { libre: true }); expect(c.fragmentShader).not.toContain('stoneLibre');
  });
  it('B53 : quai et pont portent des joints, atténués sur les faces tournées vers le ciel', () => {
    const q = neuf(); stoneShader(q, '0.75', 'box', 0, '', { libre: true, echelle: 0.8, dessus: 0.45 });
    expect(q.fragmentShader).toContain('diffuseColor.rgb *= mix( vec3( 1.0 ), stoneSurf( stoneLibre( stoneBoxUv( vSP, vSN ) * 0.800 ), 0.75 ), abs( vSN.y ) > 0.5 ? 0.45 : 1.0 );');
  });
  it('B235 : teintes du quai et du pont dans la famille pâle de T95, plus de sable', () => {
    const SABLE = [0xc9b68e, 0xd3c198, 0xe0cea6], MUR_TUILERIES = 0xc4c3bc, ecart = (hex: number) => { const c = new Color(hex); return Math.round((c.r - c.b) * 255); };
    // Color lit l'hexadécimal en sRGB et le range en linéaire : l'écart rouge − bleu est comparé dans cet espace des deux côtés
    for (const hex of Object.values(QUAI)) { expect(ecart(hex)).toBeLessThan(Math.min(...SABLE.map(ecart)) / 2); expect(ecart(hex)).toBeGreaterThanOrEqual(ecart(MUR_TUILERIES)); }
    expect(QUAI.parapet).toBeGreaterThan(QUAI.pont); expect(QUAI.pont).toBeGreaterThan(QUAI.mur);
  });
});

// Le câblage dans la scène : chaque pièce est construite sans navigateur et ce qu'elle a posé est relu (revue du 23 déc. : cinq
// mutations de ces lignes laissaient vitest vert).
describe('câblage dans la scène (T111)', () => {
  const VOILAGE = '#b6b8ba', MAT = 'rgb(0,200,0)';
  const d = decor(); materiauxPalais(d); palais(d);
  const rects = (t: THREE.Texture, style: string) => [...new Set((t.image as Faux).appels.filter(a => a.style === style).map(a => a.rect.join()))].sort();
  // T257 : le câblage de T255 dans la vraie scène (quatre mutations d'une ligne passaient : crochet des fenêtres retiré de la
  // matière vitrée, états des pavillons, états de la loggia proche, scène non passée aux flaques)
  const allumes = (m: Maillage) => { const f = m.geometry.attributes.aFen; let n = 0; for (let k = 0; k < f.count; k++) if (f.getX(k) > 0) n++; return n / f.count; };
  const vitres = () => maillages(d).filter(m => m.geometry?.attributes?.aFen);
  it('T255 : toute matière dont la géométrie porte un état de fenêtre reçoit la ligne de lueur', () => {
    const v = vitres(); expect(v.length).toBeGreaterThanOrEqual(7);
    for (const m of v) { const sh = { uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
      m.material.onBeforeCompile(sh as never, null as never); expect(sh.fragmentShader, m.name).toContain('vFenC'); expect(sh.vertexShader, m.name).toContain('aFen'); }
  });
  it('T255 : les quatre pavillons portent des fenêtres allumées, pas partout', () => {
    const tous = vitres().filter(m => Math.abs(m.position.y - 13.3) < 0.01), pav = tous.filter(m => m.name !== 'royale-flanc-haut'); expect(pav.length).toBe(4);
    // T271 : le flanc du palais ouest sur la rue Royale, reposé devant pour prendre la lumière renvoyée, garde les fenêtres de son pavillon
    const flanc = tous.find(m => m.name === 'royale-flanc-haut')!, etats = (m: typeof flanc, droite: boolean) => { const n = m.geometry.attributes.normal, f = m.geometry.attributes.aFen, r: number[] = []; for (let i = 0; i < n.count; i++) if (!droite || n.getX(i) > 0.9) r.push(f.getX(i), f.getY(i), f.getZ(i), f.getW(i)); return r; };
    expect(etats(flanc, false)).toEqual(etats(pav.find(m => Math.abs(m.position.x - flanc.position.x) < 0.01)!, true)); expect(etats(flanc, false).length).toBe(72);
    for (const m of pav) { expect(allumes(m)).toBeGreaterThan(0.1); expect(allumes(m)).toBeLessThan(0.5); }
  });
  it('T255 : la loggia proche est allumée comme la loggia lointaine, travée pour travée en proportion', () => {
    const pres = vitres().find(m => m.name === 't48-loggia')!, loin = vitres().filter(m => m.position.y === 0 && Math.abs(Math.abs(m.position.x) - 58.7) < 0.1);
    expect(loin.length).toBe(2); expect(allumes(pres)).toBeGreaterThan(0.2);
    expect(allumes(pres)).toBeCloseTo((allumes(loin[0]) + allumes(loin[1])) / 2, 6);
  });
  it('T255 : la construction de la nuit passe la scène aux flaques (lumière sur la pierre, fenêtres lointaines)', () => {
    expect(nuitSource).toMatch(/flaquesMesh\(ls, NUIT\.flaque, scene\)/);
  });
  it('B236 : pans mats du masque des vitres et voilages peints au même endroit, loggia comme pavillons', () => {
    const mats = rects(d.pal.orm.loggia, MAT); expect(mats.length).toBe(6);
    expect(rects(d.pal.tex.loggia, VOILAGE)).toEqual(mats); expect(rects(d.pal.tex.wall, VOILAGE)).toEqual(mats);
    // seconde passe (vitres repeintes par-dessus l'ombre cuite) : la découpe épargne les pans mats de la même variante ; sur la
    // texture des pavillons, les trois travées de face seulement (768 px)
    const taille = (r: string) => r.split(',').slice(2).join(), tailles = new Set(mats.map(taille)), decoupes = (t: THREE.Texture) => rects(t, CHEMIN).filter(r => tailles.has(taille(r)));
    expect(decoupes(d.pal.tex.loggia)).toEqual(mats); expect(decoupes(d.pal.tex.wall)).toEqual(mats.filter(r => +r.split(',')[0] < 768));
  });
  it('B236 : niveau lointain et niveau proche de chaque loggia lisent la même variante travée par travée (aucun saut à 30 m)', () => {
    const loin = maillages(d).filter(m => m.material.name === 't38-vitres' && m.geometry.attributes.position.count === 13 * 6), pres = d.scene.getObjectByName('t48-loggia') as Maillage;
    expect(loin.length).toBe(2); expect(pres).toBeTruthy();
    const axes = loin.map(m => m.position.x), zMur = loin[0].position.z - 6;
    const lire = (m: Maillage, sortie: Map<string, Set<string>>) => { for (const t of triangles(m.geometry as never)) {
      const w = t.map(s => [s[0] + m.position.x, s[1] + m.position.y, s[2] + m.position.z, s[3]]); if (w.some(s => Math.abs(s[2] - zMur) > 0.01)) continue;
      const cx = (w[0][0] + w[1][0] + w[2][0]) / 3, axe = axes.reduce((a, c) => (Math.abs(c - cx) < Math.abs(a - cx) ? c : a)), i = LOG_COLS.filter(c => c < cx - axe).length;
      const [a, c] = Math.abs(w[1][0] - w[0][0]) > 1e-4 ? [w[0], w[1]] : [w[0], w[2]], cle = Math.sign(axe) + ':' + i;
      sortie.set(cle, (sortie.get(cle) ?? new Set()).add(Math.floor((w[0][3] + w[1][3] + w[2][3]) / 3 * LOG_VARIANTES) + ':' + Math.sign((c[3] - a[3]) / (c[0] - a[0])))); } return sortie; };
    const L = new Map<string, Set<string>>(), P = lire(pres, new Map()); for (const m of loin) lire(m, L);
    expect(L.size).toBe(26); expect(P.size).toBe(26);
    for (const [cle, v] of L) { expect(v.size, cle).toBe(1); expect([...P.get(cle)!], cle).toEqual([...v]); }
    // les deux palais ne montrent pas la même suite
    expect(Array.from({ length: 13 }, (_, i) => i).filter(i => [...L.get('-1:' + i)!][0].split(':')[0] !== [...L.get('1:' + i)!][0].split(':')[0]).length).toBeGreaterThanOrEqual(9);
  });
  it('B199 : le mur des Tuileries demande l\'appareil déréglé', () => {
    const b = decor(); bords(b);
    expect(compiler((b.scene.getObjectByName('d5-mur') as Maillage).material).fragmentShader).toContain(`stoneSurf( stoneLibre( stoneBoxUv( vSP, vSN ) * ${MUR_TUILERIES.echelle.toFixed(3)} ), ${MUR_TUILERIES.joints} )`);
  });
  it('B53, B235 : quai et pont sur le matériau à joints, teinté au soleil, aux teintes pâles, créé avant celui du fleuve', () => {
    const s = decor(), ciel = fauxCanevas(); ciel.width = 64; ciel.height = 16; s.skyTex = new THREE.CanvasTexture(ciel as never); s.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize(); sud(s);
    const quai = maillages(s).filter(m => m.material.name === 't111-quai'), fleuve = s.scene.getObjectByName('t38-seine') as Maillage;
    expect(quai.length).toBe(3); expect(new Set(quai.map(m => m.material)).size).toBe(1);
    const sh = compiler(quai[0].material);
    expect(sh.fragmentShader).toContain('diffuseColor.rgb *= mix( vec3( 1.0 ), stoneSurf( stoneLibre( stoneBoxUv( vSP, vSN ) * 0.800 ), 0.75 ), abs( vSN.y ) > 0.5 ? 0.45 : 1.0 );');
    expect(sh.uniforms.pierreSoleil).toBe(PIERRE_SOLEIL);
    // le tri du rendu suit `material.id` : le quai dessiné avant le fleuve lui épargne les pixels qu'il couvre
    expect(quai[0].material.id).toBeLessThan(fleuve.material.id);
    const teinte = (hex: number) => new Color(hex).toArray().map(v => v.toFixed(4)).join(), vues = new Set<string>();
    for (const m of quai) { const c = m.geometry.attributes.color.array; for (let k = 0; k < c.length; k += 3) vues.add([c[k], c[k + 1], c[k + 2]].map(v => v.toFixed(4)).join()); }
    expect([...vues].sort()).toEqual([...Object.values(QUAI), PONT.chaussee, PONT.fonte, PONT.verre].map(teinte).sort());
    // l'appareil de pierre épargne la chaussée et la fonte du pont (T394), plus sombres que toute pierre du quai
    expect(sh.fragmentShader).toContain('if ( vColor.r > 0.3 )');
    for (const h of Object.values(QUAI)) expect(new Color(h).r).toBeGreaterThan(0.3); for (const h of [PONT.chaussee, PONT.fonte]) expect(new Color(h).r).toBeLessThan(0.3);
  });
  it('B235 : la pierre de taille des îlots lointains prend la teinte de soleil de T95, elle seule', () => {
    const lum = lumiereCuite(SH), hl = Math.hypot(SH.dx, SH.dy), n = [-SH.dx / hl, 0, SH.dy / hl] as const;
    // mur vertical face au soleil, puis dos au soleil (même lumière d'ambiance) : la différence est le soleil direct
    const direct = (p: boolean) => lum(n[0], n[1], n[2], p).map((v, k) => v - lum(-n[0], 0, -n[2], p)[k]);
    direct(false).forEach((v, k) => { expect(v).toBeGreaterThan(0.3); expect(direct(true)[k] / v).toBeCloseTo(PIERRE_SOLEIL_JOUR[k], 9); });
    expect(lum(-n[0], 0, -n[2], true)).toEqual(lum(-n[0], 0, -n[2], false));
    // un îlot : ses quatre murs sont de la pierre de taille, ni la mansarde ni le toit
    const vus: [number, boolean][] = [], m = new Maille((_x, ny, _z, p) => { vus.push([ny, !!p]); return [1, 1, 1]; });
    bloc(m, () => 0.5, 0, 0, 20, 12, 0, 18, { souches: 0 });
    const murs = vus.filter(([ny]) => Math.abs(ny) < 1e-9), reste = vus.filter(([ny]) => Math.abs(ny) >= 1e-9);
    expect(murs.length).toBe(4); expect(murs.every(([, p]) => p)).toBe(true); expect(reste.length).toBeGreaterThanOrEqual(5); expect(reste.some(([, p]) => p)).toBe(false);
  });
});
