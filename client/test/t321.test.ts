// T321 — mobilier vu à 2 m : colonne d'affichage ronde, bouche de métro creusée sous le sol, images sur une seule texture.
// Sans navigateur : les géométries sont bâties comme dans le jeu, la texture est peinte sur une toile qui enregistre ses textes.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUS_POLE_LIST, groundAt, METRO, MORRIS_COLS } from '@shared/world';
import { admis } from '../src/decor/devant';
import { raisedTops } from '../src/marks';
import { ECRAN, mparts } from '../src/ornements';
import { affichesTex, BOUCHE, boucheMetro, COLONNE, fonteColonne, imagesMobilier, materiauImages, ouvertureBouche, ouverturesMetro, profondeurBouche, tambour, ZONES } from '../src/decor/mobilier-pres';

type P3 = [number, number, number];
const points = (g: THREE.BufferGeometry): P3[] => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i): P3 => [p.getX(i), p.getY(i), p.getZ(i)]); };
const L = 3.4, Wd = 1.25;

describe('T321 — bouche de métro', () => {
  const trous = ouverturesMetro();
  /** Vrai si un triangle des dessus de dalle couvre le point (x, y) de la simulation. */
  const couvre = (tops: THREE.BufferGeometry[], x: number, y: number) => tops.some(g => { const p = g.attributes.position, ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [p.getX(ix.getX(i + k)), p.getY(ix.getX(i + k))]);
      const s = (u: number[], v: number[]) => (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]), d = [s(a, b), s(b, c), s(c, a)];
      if (d.every(v => v >= 0) || d.every(v => v <= 0)) return true; }
    return false; });

  it('le sol est percé sous chaque trémie, et seulement là', () => {
    const pleins = raisedTops([]), perces = raisedTops(trous);
    expect(trous.length).toBe(METRO.length);
    expect(METRO.some(f => groundAt(f.x, f.y) > 0)).toBe(true);
    trous.forEach((t, i) => { const f = METRO[i], cx = (t[0][0] + t[2][0]) / 2, cy = (t[0][1] + t[2][1]) / 2, sureleve = groundAt(f.x, f.y) > 0;
      // dedans : le centre et les quatre coins rentrés de 5 cm ; dehors : les mêmes coins sortis de 5 cm
      const vers = (k: number, e: number): [number, number] => { const d = Math.hypot(t[k][0] - cx, t[k][1] - cy); return [t[k][0] + (t[k][0] - cx) / d * e, t[k][1] + (t[k][1] - cy) / d * e]; };
      for (const [x, y] of [[cx, cy], ...[0, 1, 2, 3].map(k => vers(k, -0.05))]) { expect(couvre(pleins, x, y)).toBe(sureleve); expect(couvre(perces, x, y)).toBe(false); }
      for (const [x, y] of [0, 1, 2, 3].map(k => vers(k, 0.05))) expect(couvre(perces, x, y)).toBe(couvre(pleins, x, y));
      // l'ouverture tient dans le solide de la bouche, première marche en retrait du bord
      for (const [x, y] of t) { expect(Math.abs(x - f.x)).toBeLessThanOrEqual(f.hw - BOUCHE.entree + 1e-9); expect(Math.abs(y - f.y)).toBeLessThanOrEqual(f.hh - BOUCHE.entree + 1e-9); }
      // même hauteur de sol sous toute l'ouverture : elle ne chevauche pas un bord de dalle
      for (const [x, y] of t) expect(groundAt(x, y)).toBe(groundAt(f.x, f.y)); });
  });

  it('l’escalier descend d’un étage sous le sol, dans l’ouverture', () => {
    const { pierre } = boucheMetro(L, Wd), [x0, x1, w] = ouvertureBouche(L, Wd), P = profondeurBouche(), sous = points(pierre).filter(p => p[1] < -1e-3);
    expect(P).toBeGreaterThanOrEqual(2.4);
    expect(Math.min(...sous.map(p => p[1]))).toBeCloseTo(-P, 6);
    for (const [x, , z] of sous) { expect(x).toBeGreaterThanOrEqual(x0 - 1e-6); expect(x).toBeLessThanOrEqual(x1 + 1e-6); expect(Math.abs(z)).toBeLessThanOrEqual(w + 1e-6); }
    // une marche par niveau : faces tournées vers le haut, à n hauteurs distinctes sous le sol, plus le palier
    const n = pierre.attributes.normal, niveaux = new Set<number>();
    points(pierre).forEach((p, i) => { if (p[1] < -1e-3 && n.getY(i) > 0.99) niveaux.add(Math.round(p[1] * 1000)); });
    expect(niveaux.size).toBe(BOUCHE.n);
    expect(x0 + BOUCHE.n * BOUCHE.giron).toBeLessThan(x1 - 1);
  });

  it('au-dessus du sol tout tient dans le solide ; seul le mât en sort, comme avant', () => {
    const { pierre, fonte, images } = boucheMetro(L, Wd), mat = (p: P3) => Math.hypot(p[0] - (-L + 0.2), p[2] - (Wd + 0.15)) < 0.6;
    const haut = [...points(pierre).filter(p => p[1] >= 0), ...points(mparts(fonte))];
    expect(haut.filter(mat).length).toBeGreaterThan(0);
    for (const p of haut.filter(p => !mat(p))) { expect(Math.abs(p[0])).toBeLessThanOrEqual(L + 0.022 + 1e-6); expect(Math.abs(p[2])).toBeLessThanOrEqual(Wd + 0.022 + 1e-6); expect(p[1]).toBeLessThanOrEqual(1.3); }
    // (2,2 cm : le débord du quart-de-rond de la margelle, à 25 cm du sol) ; dessus de la margelle à BOUCHE.haut
    expect(Math.max(...points(pierre).map(p => p[1]))).toBeCloseTo(BOUCHE.haut, 6);
    // enseigne et plan (deux faces chacun), puis le couvercle : seul à avoir un alpha de 0, à plat sur toute l'ouverture, au-dessus des calques du sol (5 cm)
    expect(images.length).toBe(5);
    const [x0, x1, w] = ouvertureBouche(L, Wd), lid = images[4], pl = points(lid);
    images.forEach((g, i) => { const c = g.attributes.color; for (let k = 0; k < c.count; k++) expect(c.getW(k)).toBe(i === 4 ? 0 : 1); });
    // bas à l'entrée (au-dessus des calques, 5 cm), puis à `plafond` : 20 cm au-dessus d'eux et sous le dessus de la margelle, qui cache ses bords
    for (const p of pl) expect(p[1]).toBeCloseTo(p[0] < x0 + 1e-6 ? BOUCHE.couvercle : BOUCHE.plafond, 6);
    expect(pl.some(p => Math.abs(p[0] - (x0 + BOUCHE.rampe)) < 1e-6)).toBe(true);
    expect(BOUCHE.couvercle).toBeGreaterThan(0.05);
    expect(BOUCHE.plafond - 0.05).toBeGreaterThanOrEqual(0.2);
    expect(BOUCHE.plafond).toBeLessThan(BOUCHE.haut);
    expect([Math.min(...pl.map(p => p[0])), Math.max(...pl.map(p => p[0])), Math.max(...pl.map(p => p[2])), Math.min(...pl.map(p => p[2]))].map(v => +v.toFixed(6))).toEqual([x0, x1, w, -w].map(v => +v.toFixed(6)));
    // un seul modèle sert aux trois bouches
    expect(new Set(METRO.map(f => Math.max(f.hw, f.hh) + '/' + Math.min(f.hw, f.hh))).size).toBe(1);
  });
});

describe('T321 — colonne d’affichage', () => {
  const angles = (ps: P3[]) => new Set(ps.map(p => Math.round(Math.atan2(p[0], p[2]) * 1e4))).size;
  it('silhouette ronde : la flèche du plus grand cercle est sous 6 mm, moins de la moitié de celle d’avant', () => {
    const ps = points(mparts(fonteColonne(0))), rmax = Math.max(...ps.map(p => Math.hypot(p[0], p[2]))), bord = ps.filter(p => Math.hypot(p[0], p[2]) > rmax - 1e-4);
    const fleche = rmax * (1 - Math.cos(Math.PI / angles(bord))), avant = 0.74 * (1 - Math.cos(Math.PI / 16));
    expect(angles(bord)).toBe(COLONNE.seg);
    expect(fleche).toBeLessThan(0.006);
    expect(fleche).toBeLessThan(avant / 2);
    // sous 2 m rien ne dépasse le socle d'avant (0,72 m) : le solide de 0,68 m n'a pas bougé
    expect(Math.max(...ps.filter(p => p[1] < 2).map(p => Math.hypot(p[0], p[2])))).toBeCloseTo(COLONNE.pied, 6);
    expect(COLONNE.pied).toBe(0.72);
    expect(MORRIS_COLS.every(f => f.hw === 0.68)).toBe(true);
    // dôme et épi : au-dessus de la marquise, jusqu'à la pointe
    expect(Math.max(...ps.map(p => p[1]))).toBeCloseTo(COLONNE.y1 + 1.2, 6);
  });

  it('tambour lisse à trois rangs, ombre de la marquise cuite en haut', () => {
    const g = tambour(0.7), ps = points(g), n = g.attributes.normal, c = g.attributes.color, ys = [...new Set(ps.map(p => Math.round(p[1] * 1000)))].sort((a, b) => a - b);
    expect(ys).toEqual([COLONNE.y0, COLONNE.y1 - COLONNE.ombre.h, COLONNE.y1].map(v => Math.round(v * 1000)));
    ps.forEach((p, i) => { const r = Math.hypot(p[0], p[2]); expect(r).toBeCloseTo(COLONNE.r, 6);
      expect((n.getX(i) * p[0] + n.getZ(i) * p[2]) / r).toBeGreaterThan(0.9999);
      expect(c.getX(i)).toBeCloseTo(p[1] > COLONNE.y1 - 1e-3 ? COLONNE.ombre.k : 1, 6); });
    expect(angles(ps)).toBe(COLONNE.seg);
  });
});

describe('T321 — images', () => {
  it('un maillage : chaque triangle lit une seule zone de la texture, sans déborder', () => {
    const g = imagesMobilier(), uv = g.attributes.uv, ix = g.index!, zones = Object.values(ZONES);
    expect(ix.count / 3).toBe(MORRIS_COLS.length * COLONNE.seg * 4 + METRO.length * 12 + BUS_POLE_LIST.length * 4);
    const vues = new Set<number>();
    for (let i = 0; i < ix.count; i += 3) { const px = [0, 1, 2].map(k => [uv.getX(ix.getX(i + k)) * 512, (1 - uv.getY(ix.getX(i + k))) * 512]);
      const z = zones.findIndex(([x, y, w, h]) => px.every(([u, v]) => u >= x - 0.01 && u <= x + w + 0.01 && v >= y - 0.01 && v <= y + h + 0.01));
      expect(z).toBeGreaterThanOrEqual(0); vues.add(z); }
    expect(vues.size).toBe(zones.length);
    // les zones ne se chevauchent pas et tiennent dans 512 × 512
    zones.forEach(([x, y, w, h], i) => { expect(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 512).toBe(true);
      zones.forEach(([x2, y2, w2, h2], j) => { if (j > i) expect(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y).toBe(true); }); });
    expect(['position', 'normal', 'uv', 'color'].every(a => !!g.attributes[a])).toBe(true);
  });

  it('texture de 512 peinte une fois ; polices valides, titres inventés, largeur bornée', () => {
    const textes: { s: string; police: string; large: unknown }[] = [], toiles: { width: number; height: number }[] = [];
    (globalThis as Record<string, unknown>).document = { createElement: () => { const etat = { font: '' };
      const g = new Proxy(etat as Record<string, unknown>, { get: (t, k: string) => k === 'font' ? t.font : k === 'fillText' ? (s: string, _x: number, _y: number, l: unknown) => { textes.push({ s, police: String(t.font), large: l }); } : () => ({ addColorStop: () => {} }),
        set: (t, k: string, v) => { t[k] = v; return true; } });
      const toile = { width: 0, height: 0, getContext: () => g }; toiles.push(toile); return toile; } };
    const t = affichesTex();
    expect(affichesTex()).toBe(t);
    expect(toiles.length).toBe(1);
    expect([toiles[0].width, toiles[0].height]).toEqual([512, 512]);
    expect(t.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(t.generateMipmaps).toBe(true);
    expect(t.anisotropy).toBe(4);
    // CSS exige le style avant la taille : sinon la police est ignorée et le texte garde la précédente
    for (const x of textes) { expect(x.police).toMatch(/^(bold|italic) \d+(\.\d+)?px \S/); expect(typeof x.large === 'number' && x.large > 0).toBe(true); }
    const dits = textes.map(x => x.s);
    for (const s of ['LES NUITS', 'BLEUES', 'CIRQUE', 'EXPOSITION', 'TRAMWAY', 'DES COMÈTES', 'BAL DES', 'MÉTRO', 'BUS', 'PLAN DU QUARTIER']) expect(dits).toContain(s);
    // la plus grande lettre fait au moins 25 cm sur la colonne (lisible à 3 m) : la bande de 512 px fait le tour, 2π r
    const pxParM = 512 / (2 * Math.PI * COLONNE.r), grande = Math.max(...textes.filter(x => x.s !== 'MÉTRO').map(x => parseFloat(x.police.split(' ')[1])));
    expect(grande / pxParM).toBeGreaterThan(0.25);
  });

  it('matériau : la texture, les couleurs de sommets, une lueur nulle de jour qui suit l’uniforme de nuit partagé', () => {
    const m = materiauImages(), sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(m.map).toBe(affichesTex());
    expect(m.vertexColors).toBe(true);
    // transparent pour le seul couvercle ; il demande à suivre la règle du décor tramé, sinon le tambour cacherait le joueur
    expect(m.transparent).toBe(true);
    expect(m.depthWrite).toBe(true);
    expect(m.userData.devant).toBe(true);
    expect(admis(m)).toBe(true);
    expect(sh.uniforms.uEcran).toBe(ECRAN);
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += diffuseColor.rgb * max( uEcran - 0.30, 0.0 )');
    expect(sh.fragmentShader).toContain('uniform float uEcran;');
    expect(m.customProgramCacheKey()).toContain('t321-images');
  });

  it('la fonte est confiée aux ornements avant leur fusion', async () => {
    const tout: string = (await import('../src/scene.ts?raw')).default, src = tout.slice(tout.indexOf('const PIECES')), a = src.indexOf(' mobilierMetal,'), b = src.indexOf(' reverberes,', a);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(src.indexOf(' reverberes,')).toBe(b);
  });
});
