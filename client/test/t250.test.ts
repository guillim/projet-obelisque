// T250 — lisière des jardins de l'ouest : voûte fixe sous les couronnes proches, tronc qui entre dans sa couronne, grille à fers
// de lance. Et les six mutations d'une ligne que les essais de T233 laissaient passer (ils prouvaient les listes, pas le shader).
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arbres } from '../src/decor/arbres';
import { ECRAN, LISTES } from '../src/decor/arbres-loin';
import { ENVELOPPES } from '../src/decor/arbres-loin-data';
import { GRILLE, grilleGeo } from '../src/decor/bords';
import type { Decor } from '../src/decor/contexte';
import { BAS, BOIS, GIVRE, givreImage, HAUT, piedFeuillage, VOUTE, voute } from '../src/decor/feuillage';
import { treeWood } from '../src/saison';

const image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const ctx = () => new Proxy({ createImageData: image, getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
const f = (v: number) => v.toFixed(4);

let scene: THREE.Scene, lods: ((px: number, py: number) => void)[], x1 = -1e9;
const maillage = (n: string) => scene.getObjectByName(n) as THREE.InstancedMesh;
function source(nom: string): { vertexShader: string; fragmentShader: string; defines: Record<string, string> } {
  const m = maillage(nom).material as THREE.MeshBasicMaterial;
  const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <map_fragment>\n#include <fog_fragment>' };
  m.onBeforeCompile(sh as never, null as never); return { ...sh, defines: m.defines as Record<string, string> };
}
/** Vrai si une ligne du shader (hors commentaire) commence par ce texte. */
const ligne = (sh: string, debut: string) => sh.split('\n').some(l => l.trim().startsWith(debut));
const camera = (y: number) => maillage('t36-bois-loin').onBeforeRender(null as never, null as never, { position: { y } } as never, null as never, null as never, null as never);
const joueur = (x: number, y: number) => { for (const l of lods) l(x, y); };
/** Les arbres d'un maillage : places (x, y de la simulation). */
const places = (n: string) => { const m = maillage(n), M = new THREE.Matrix4(); return Array.from({ length: m.count }, (_, k) => { m.getMatrixAt(k, M); return [M.elements[12], -M.elements[14]] as const; }); };

beforeAll(() => {
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: ctx }) });
  scene = new THREE.Scene(); lods = []; arbres({ scene, lods, maj: [], differe: [] } as unknown as Decor);
  camera(2.9); joueur(0, 0);
  for (const [x, y] of [...places('t36-bois'), ...places('t36-bois-loin')]) if (x < -60 && y > 20 && y < 80) x1 = Math.max(x1, x);
});
afterAll(() => { vi.unstubAllGlobals(); });

describe('T250 : la voûte fixe et le bois des arbres voisins', () => {
  it('liste la voûte et le bois détaillé des seuls arbres voisins du joueur, ensemble', () => {
    camera(2.9); joueur(x1 + 3, 50);
    const v = places('t250-voute'), b = places('t36-bois');
    expect(v.length).toBeGreaterThan(8); expect(v).toEqual(b);
    for (const [x, y] of v) expect(Math.hypot(x - (x1 + 3), y - 50)).toBeLessThan(VOUTE.liste[1]);
    for (const [x, y] of places('t36-bois-loin')) expect(Math.hypot(x - (x1 + 3), y - 50)).toBeGreaterThanOrEqual(VOUTE.liste[0]);
    expect(v.length + places('t36-bois-loin').length).toBe(maillage('t141-cartes').count);
  });
  it('un arbre entre une fois et sort une fois ; un va-et-vient de 20 cm autour de chaque seuil ne change rien', () => {
    camera(2.9); joueur(x1 + 3, 50);
    const [ax, ay] = places('t250-voute')[0], dedans = () => places('t250-voute').some(([x, y]) => x === ax && y === ay);
    // deux points à la même distance de l'arbre, à plus de 4 m l'un de l'autre : les listes sont refaites à chaque fois
    const a = (d: number, k: number) => k % 2 ? joueur(ax, ay + d) : joueur(ax + d, ay);
    joueur(ax + 60, ay); a(VOUTE.liste[1] - 0.1, 1); expect(dedans()).toBe(false); a(VOUTE.liste[0] + 0.1, 0); expect(dedans()).toBe(false);
    a(VOUTE.liste[0] - 0.1, 1); expect(dedans()).toBe(true);
    for (let k = 0; k < 6; k++) { a(VOUTE.liste[0] + (k % 2 ? -0.1 : 0.1), k); expect(dedans()).toBe(true); }
    a(VOUTE.liste[1] - 0.1, 1); expect(dedans()).toBe(true); a(VOUTE.liste[1] + 0.1, 0); expect(dedans()).toBe(false);
    for (let k = 0; k < 6; k++) { a(VOUTE.liste[1] + (k % 2 ? 0.1 : -0.1), k + 1); expect(dedans()).toBe(false); }
    expect(VOUTE.liste[1] - VOUTE.liste[0]).toBeGreaterThanOrEqual(2);
  });
  it('quitte la liste quand la caméra quitte le sol, déjà rentrée, et y revient rentrée', () => {
    camera(2.9); joueur(x1 + 3, 50); expect(maillage('t250-voute').count).toBeGreaterThan(0);
    camera(LISTES.sol[1] + 0.1); joueur(x1 + 3, 50); expect(maillage('t250-voute').count).toBe(0);
    camera(LISTES.sol[0] + 0.1); joueur(x1 + 3, 50); expect(maillage('t250-voute').count).toBe(0);
    camera(LISTES.sol[0] - 0.1); joueur(x1 + 3, 50); expect(maillage('t250-voute').count).toBeGreaterThan(0);
    expect(VOUTE.hauteur[1]).toBeLessThanOrEqual(LISTES.sol[0]);
    expect(ligne(source('t250-voute').vertexShader, `vec3 hp = position; hp.xz *= 1.0 - smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y );`)).toBe(true);
  });
  it('rien ne grandit ni ne s’ouvre avec la distance : la place d’un sommet ne dépend que de la hauteur de la caméra', () => {
    const v = source('t250-voute').vertexShader, corps = v.slice(v.indexOf('vec3 hp = position;'), v.indexOf('vec4 mvPosition'));
    expect(corps.length).toBeGreaterThan(100);
    // la seule distance à la caméra du shader est la direction du regard, pour la lumière : ni `distance(`, ni `length(` sur la place
    expect(corps).not.toMatch(/distance\(|length\(|aB\.xyz/); expect(corps.match(/hp\.(xz|y|xyz) [*+-]?=/g)).toEqual(['hp.xz *=', 'hp.y =']);
    expect(corps).toContain('vec3 hw = ( hm * vec4( hp, 1.0 ) ).xyz');
    const w = source('t36-bois').vertexShader, bloc = w.slice(w.indexOf('vEc = vec4( position,'), w.indexOf('#endif', w.indexOf('vEc = vec4( position,')));
    expect(bloc).toContain('transformed.y +='); expect(bloc).not.toContain('cameraPosition'); expect(treeWood(true).attributes.aPli).toBeUndefined();
  });
  it('l’image ne rentre que caméra sous la voûte, à l’échelle de l’arbre', () => {
    const g = voute(), p = g.attributes.position; let rmin = 1e9;
    for (let i = 1 + 2 * VOUTE.n; i < p.count; i++) rmin = Math.min(rmin, Math.hypot(p.getX(i), p.getZ(i)));
    expect(VOUTE.image[1]).toBeLessThanOrEqual(rmin); expect(VOUTE.image[0]).toBeLessThan(VOUTE.image[1]);
    for (const n of ['t141-cartes', 't212-ecrans']) expect(ligne(source(n).vertexShader, `hk *= mix( 1.0, smoothstep( ${f(VOUTE.image[0])}, ${f(VOUTE.image[1])}, hd / hx ), 1.0 - smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y ) );`), n).toBe(true);
  });
  it('la voûte : une coupe sous la couronne, dans le contour des quatre images vues de côté', () => {
    const g = voute(), p = g.attributes.position, N = VOUTE.n; let bas = 1e9, marge = 1e9;
    expect(g.index!.count / 3).toBe(6 * N); expect(maillage('t250-voute').geometry.index!.count).toBe(g.index!.count);
    const demi = (poly: readonly number[], y: number) => { let l = 1e9, r = -1e9; for (let i = 0; i < poly.length; i += 2) { const j = (i + 2) % poly.length, y0 = poly[i + 1], y1 = poly[j + 1];
      if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1) { const x = poly[i] + (poly[j] - poly[i]) * (y - y0) / (y1 - y0); l = Math.min(l, x); r = Math.max(r, x); } } return Math.min(-l, r); };
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), y = p.getY(i); bas = Math.min(bas, y);
      expect(y).toBeLessThan(VOUTE.bord[1] + 0.16); for (const e of ENVELOPPES) marge = Math.min(marge, demi(e, y) - r); }
    // mesuré : le sommet le plus sorti reste à 0,35 m au plus hors de la plus étroite des quatre images (ses feuilles de bord), jamais en soucoupe
    expect(marge).toBeGreaterThan(-0.4); expect(bas).toBe(Math.fround(VOUTE.fond)); expect(VOUTE.fond).toBeGreaterThan(BAS);
    // les dents du bord : jamais deux sommets voisins au même rayon ni à la même hauteur (pas d'arête droite d'un mètre)
    for (let i = 0; i < 2 * N; i++) { const a = 1 + 2 * N + i, b = 1 + 2 * N + (i + 1) % (2 * N);
      expect(Math.abs(Math.hypot(p.getX(a), p.getZ(a)) - Math.hypot(p.getX(b), p.getZ(b)))).toBeGreaterThan(0.25); expect(Math.abs(p.getY(a) - p.getY(b))).toBeGreaterThan(0.2); }
    const m = maillage('t250-voute').material as THREE.MeshBasicMaterial;
    expect(m.side).toBe(THREE.FrontSide); expect(m.alphaTest).toBe(0); expect(m.transparent).toBe(false); expect(m.map).toBe((maillage('t36-couronnes').material as THREE.MeshBasicMaterial).map);
  });
  it('même arbre que l’image : feuilles agrandies, dessous sombre, givre dessus seulement', () => {
    const g = voute(), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { expect(u.getX(i)).toBeCloseTo(p.getX(i) / VOUTE.tuile, 5); expect(u.getY(i)).toBeCloseTo(p.getZ(i) / VOUTE.tuile, 5); }
    // tuile de 512 px : entre 2,3 cm par texel et celui de l'image d'arbre (3,9 cm, 10 m sur 256 px)
    expect(VOUTE.tuile / 512).toBeGreaterThan(0.023); expect(VOUTE.tuile / 512).toBeLessThan(10 / 256);
    const v = source('t250-voute').vertexShader;
    expect(ligne(v, `vColor.rgb *= ${f(VOUTE.ombre)} * hLum( hn, hy, hb, 0.0, hl ) + aB.w * hb * hb * uLS`)).toBe(true); expect(VOUTE.ombre).toBeLessThan(0.7);
    // T397 : à Noël, le givre des images (même teinte), à 10 % au fond et 20 % au bord
    expect(v).toContain(`vColor.rgb = mix( vColor.rgb, vec3( ${givreImage().map(f).join(', ')} ) * mix( mix( ${f(VOUTE.givre[0])}, ${f(VOUTE.givre[1])}, smoothstep( ${f(VOUTE.fond)}, ${f(VOUTE.bord[1])}, position.y ) ), ${f(VOUTE.givreRasant)}, vRas.w ), uNeige.x );`);
    expect(VOUTE.givre[1]).toBeLessThan(GIVRE.part[1] / 2);
  });
});

describe('T250 : le tronc entre dans sa couronne', () => {
  it('le bois proche tient dans le budget de B505, tronc à 8 pans ; le bois lointain est le tronc seul', () => {
    const pres = treeWood(true), loin = treeWood(false), pied = (g: THREE.BufferGeometry) => { let n = 0; for (let i = 0; i < g.attributes.position.count; i++) if (Math.abs(g.attributes.position.getY(i)) < 0.02) n++; return n; };
    expect(pres.index!.count / 3).toBeLessThanOrEqual(116); expect(loin.index!.count / 3).toBeLessThanOrEqual(20);
    expect(pied(pres)).toBeGreaterThanOrEqual(8); expect(maillage('t36-bois').geometry.index!.count).toBe(pres.index!.count);
  });
  it('la fourche s’écarte de plus de 1 m et finit à `BOIS.cime` ; le tronc lointain monte `BOIS.loin` m plus haut, sur l’axe', () => {
    const haut = (g: THREE.BufferGeometry) => { const p = g.attributes.position; let h = 0, e = 0, eh = 0; for (let i = 0; i < p.count; i++) h = Math.max(h, p.getY(i));
      for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - 0.08, p.getZ(i)); e = Math.max(e, d); if (p.getY(i) > h - 0.05) eh = Math.max(eh, d); } return [h, e, eh]; };
    const [hp, ep] = haut(treeWood(true)), [hl, , el] = haut(treeWood(false));
    expect(ep).toBeGreaterThan(1); expect(Math.abs(hp - BOIS.cime)).toBeLessThan(0.08); expect(Math.abs(hl - BOIS.cime - BOIS.loin)).toBeLessThan(0.02); expect(el).toBeLessThan(0.12);
  });
  it('le shader porte le bout des branches juste au-dessus du fond de la voûte de chaque arbre, sous son bord', () => {
    const v = source('t36-bois').vertexShader;
    expect(ligne(v, `transformed.y += ( bu / bs + ${f(BOIS.entre - BOIS.cime)} ) * clamp( ( position.y - ${f(BOIS.fourche)} ) / ${f(BOIS.cime - BOIS.fourche)}, 0.0, 1.0 );`)).toBe(true);
    expect(v).toContain(`bu = bs < 0.8 ? ${f(BAS * 1.25)} * bs : ${f(BAS)};`);
    // le jumeau du calcul : à toute échelle et toute hauteur de dôme (0,84 à 1,24) le bout des branches perce le fond de la voûte
    // (son anneau intérieur, 0,14 m au plus au-dessus du fond) et reste sous le creux de ses dents ; le tronc lointain reste sous la cime
    for (const sc of [0.55, 0.7, 0.8, 1, 1.3]) { const dessous = piedFeuillage(sc) + BAS * sc, haut = (sc < 0.8 ? BAS * 1.25 * sc : BAS) + BOIS.entre * sc;
      expect(dessous).toBeCloseTo(sc < 0.8 ? BAS * 1.25 * sc : BAS, 6);
      expect(haut - (dessous + sc * (VOUTE.fond + 0.14 - BAS) * 1.24)).toBeGreaterThan(0.05); expect(haut).toBeLessThan(dessous + sc * (VOUTE.bord[0] - 0.15 - BAS) * 0.84);
      expect(haut + BOIS.loin * sc).toBeLessThan(piedFeuillage(sc) + HAUT * sc * 0.84); }
    // T302 : l'écorce est une tuile de photo lue par pixel (essais dans `ecorce.test.ts`), plus deux sinus effacés par `fwidth`
    expect(source('t36-bois').fragmentShader).toContain(`diffuseColor.rgb *= 1.0 + ${f(BOIS.ecorce)} * ( 2.0 * be - ${f(256 / 255)} ) * ( 1.0 - smoothstep( uEcHaut, uEcHaut + ${f(BOIS.fondu)}, vEc.y ) );`);
  });
});

describe('T250 : ce que les essais de T233 ne voyaient pas dans les shaders', () => {
  it('la coque porte l’image : même texture, couleur de l’image là où son alpha est fort, ombre ailleurs', () => {
    const e = maillage('t212-ecrans').material as THREE.MeshBasicMaterial, c = maillage('t141-cartes').material as THREE.MeshBasicMaterial;
    expect(e.map).toBeTruthy(); expect(e.map).toBe(c.map);
    const fr = source('t212-ecrans').fragmentShader;
    expect(fr).toContain('diffuseColor = vec4( hL.r * vCG + hL.g * vCD + hL.b * ( vCC + hL.b * vCB ), hT.a );');
    expect(fr).toContain('diffuseColor = vec4( mix( vCC * OMBRE, diffuseColor.rgb, hT.a ), 1.0 );');
  });
  it('la pointe de la coque vient vers la caméra, son bord devant l’image', () => {
    const v = source('t212-ecrans'), c = source('t141-cartes');
    expect(v.vertexShader).toMatch(/hw = mix\( hc, hw, hk \) \+ hF \* \( position\.z \* \d+\.\d+ \* min\( hx, hs \) \* hk - RECUL \);/);
    expect(v.vertexShader).toContain('vec3 hF = vec3( hv.x, 0.0, hv.z ) / hd'); expect(v.vertexShader).toContain('hv = cameraPosition - hc');
    expect(+v.defines.RECUL).toBeLessThan(+c.defines.RECUL); expect(+v.defines.RECUL).toBe(ECRAN.recul);
  });
  it('la lumière des lampadaires ne touche pas les images lointaines', () => {
    for (const n of ['t141-cartes', 't212-ecrans']) expect(source(n).vertexShader).toMatch(/vec3 hla = uLL \* \( \( 1\.0 - hlo \) \* \d/);
  });
  it('la coque givrée est éclaircie, et seulement à Noël', () => {
    const s = source('t212-ecrans');
    expect(GIVRE.image.ecran).toBeGreaterThan(1.2);
    expect(s.fragmentShader).toContain(`#ifdef NEIGE\n#define OMBRE_ECRAN ${f(ECRAN.ombre * GIVRE.image.ecran)}\n#else\nuniform float uGainLoin;\n#define OMBRE_ECRAN mix( ${f(ECRAN.ombre)}, ${f(ECRAN.jour)}, uGainLoin * ${f(1 / 0.6)} )\n#endif`);
    expect(s.defines.OMBRE).toBe('OMBRE_ECRAN');
  });
});

describe('T250 : la grille du jardin', () => {
  it('deux bandes : la tête lit le haut de la texture à pleine finesse, les barreaux le reste', () => {
    const g = grilleGeo(100), p = g.attributes.position, uv = g.attributes.uv, ys = [...new Set(Array.from({ length: p.count }, (_, i) => +p.getY(i).toFixed(4)))].sort((a, b) => b - a);
    expect(g.index!.count / 3).toBe(4); expect(ys).toEqual([GRILLE.haut / 2, GRILLE.haut / 2 - GRILLE.tete, -GRILLE.haut / 2].map(v => +v.toFixed(4)));
    for (let i = 0; i < p.count; i++) expect(uv.getY(i)).toBeCloseTo(p.getY(i) > GRILLE.haut / 2 - 0.01 ? 1 : p.getY(i) < -GRILLE.haut / 2 + 0.01 ? 0 : 1 - GRILLE.rangs / GRILLE.lignes, 6);
    // la tête à moins de 7 mm par ligne (2,6 cm avant), assez pour un fer de 6 cm de large
    expect(GRILLE.tete / GRILLE.rangs).toBeLessThan(0.007);
  });
});
