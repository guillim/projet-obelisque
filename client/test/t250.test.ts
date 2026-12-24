// T250 — lisière des jardins de l'ouest : voûte fixe sous les couronnes proches, tronc qui entre dans sa couronne, grille à fers
// de lance. Et les six mutations d'une ligne que les essais de T233 laissaient passer (ils prouvaient les listes, pas le shader).
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arbres } from '../src/decor/arbres';
import { ECRAN, LISTES } from '../src/decor/arbres-loin';
import { GRILLE, grilleGeo } from '../src/decor/bords';
import type { Decor } from '../src/decor/contexte';
import { BAS, BOIS, GIVRE, HAUT, piedFeuillage, VOUTE, voute } from '../src/decor/feuillage';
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
const places = (n: string) => { const m = maillage(n), a = m.instanceMatrix.array; return Array.from({ length: m.count }, (_, k) => [a[k * 16 + 12], -a[k * 16 + 14]] as const); };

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
    const v = source('t250-voute').vertexShader;
    expect(v).toContain(`hgy = 1.0 - smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y )`);
    expect(v).toContain(`hp.xz *= ( 1.0 - smoothstep( ${f(VOUTE.disque[0])}, ${f(VOUTE.disque[1])}, hdc ) ) * hgy;`);
  });
  it('enchaîne sans saut : disque ouvert avant que l’image rentre, flancs levés avant qu’elle ait disparu, liste plus large que tout', () => {
    expect(VOUTE.image[1]).toBeLessThanOrEqual(VOUTE.disque[0]); expect(VOUTE.flanc[0]).toBeGreaterThanOrEqual(VOUTE.image[0]); expect(VOUTE.flanc[1]).toBeLessThanOrEqual(VOUTE.disque[1]);
    // caméra à 5 m au plus derrière le joueur, listes refaites tous les 4 m
    expect(VOUTE.liste[0]).toBeGreaterThanOrEqual(VOUTE.disque[1] + 5 + LISTES.pas);
    const v = source('t250-voute').vertexShader;
    expect(v).toContain(`vec3 hp = mix( aB.xyz, position, 1.0 - smoothstep( ${f(VOUTE.flanc[0])}, ${f(VOUTE.flanc[1])}, hdc ) );`);
    expect(v).toContain('float hdc = distance( cameraPosition.xz, hm[3].xz )');
    for (const n of ['t141-cartes', 't212-ecrans']) expect(ligne(source(n).vertexShader, `hk *= mix( 1.0, smoothstep( ${f(VOUTE.image[0])}, ${f(VOUTE.image[1])}, hd ), 1.0 - smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y ) );`), n).toBe(true);
  });
  it('la voûte : dessous à la hauteur des couronnes, flancs et dôme rentrés sur le disque, dans l’enveloppe de la couronne', () => {
    const g = voute(), p = g.attributes.position, b = g.attributes.aB, N = VOUTE.n; let rmax = 0, bas = 1e9, haut = 0;
    expect(g.index!.count / 3).toBe(14 * N); expect(maillage('t250-voute').geometry.index!.count).toBe(g.index!.count);
    for (let i = 0; i < p.count; i++) { rmax = Math.max(rmax, Math.hypot(p.getX(i), p.getZ(i))); bas = Math.min(bas, p.getY(i)); haut = Math.max(haut, p.getY(i));
      const rr = Math.hypot(b.getX(i), b.getZ(i));
      if (i <= 2 * N) { expect([b.getX(i), b.getY(i), b.getZ(i)]).toEqual([p.getX(i), p.getY(i), p.getZ(i)]); expect(p.getY(i)).toBeLessThanOrEqual(VOUTE.centre + 1e-5); }
      else { expect(rr).toBeLessThan(4.1); expect(b.getY(i)).toBeLessThanOrEqual(VOUTE.centre + 0.5 + 1e-5); expect(b.getY(i)).toBeGreaterThanOrEqual(BAS - 1e-5); } }
    expect(bas).toBeGreaterThanOrEqual(BAS); expect(bas).toBeLessThan(BAS + 0.25); expect(haut).toBeLessThan(HAUT); expect(rmax).toBeLessThan(5.6); expect(rmax).toBeGreaterThan(4.3);
    const m = maillage('t250-voute').material as THREE.MeshBasicMaterial;
    expect(m.side).toBe(THREE.DoubleSide); expect(m.alphaTest).toBe(0); expect(m.transparent).toBe(false); expect(m.map).toBe((maillage('t36-couronnes').material as THREE.MeshBasicMaterial).map);
  });
});

describe('T250 : le tronc entre dans sa couronne', () => {
  it('le bois proche tient dans le budget de B505, tronc à 8 pans ; le bois lointain est le tronc seul', () => {
    const pres = treeWood(true), loin = treeWood(false), pied = (g: THREE.BufferGeometry) => { let n = 0; for (let i = 0; i < g.attributes.position.count; i++) if (Math.abs(g.attributes.position.getY(i)) < 0.02) n++; return n; };
    expect(pres.index!.count / 3).toBeLessThanOrEqual(116); expect(loin.index!.count / 3).toBeLessThanOrEqual(20);
    expect(pied(pres)).toBeGreaterThanOrEqual(8); expect(maillage('t36-bois').geometry.index!.count).toBe(pres.index!.count);
    expect([...loin.attributes.aPli.array]).toEqual([...loin.attributes.position.array]);
  });
  it('repliée, la fourche tient dans le prolongement du tronc ; déployée, elle s’écarte de plus de 1 m', () => {
    const g = treeWood(true), p = g.attributes.position, q = g.attributes.aPli; let ecart = 0, plie = 0, haut = 0;
    for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - 0.08, p.getZ(i)), e = Math.hypot(q.getX(i) - 0.08, q.getZ(i));
      if (p.getY(i) < BOIS.fourche - 0.35) { expect([q.getX(i), q.getY(i), q.getZ(i)]).toEqual([p.getX(i), p.getY(i), p.getZ(i)]); continue; }
      ecart = Math.max(ecart, d); plie = Math.max(plie, e); haut = Math.max(haut, q.getY(i)); expect(q.getY(i)).toBeGreaterThanOrEqual(BOIS.fourche - 0.02); }
    expect(ecart).toBeGreaterThan(1); expect(plie).toBeLessThan(0.25); expect(haut).toBeCloseTo(BOIS.cime, 5);
  });
  it('le shader replie par la distance de la caméra, monte le haut du tronc dans la couronne de chaque arbre et le recule derrière la coque', () => {
    const v = source('t36-bois').vertexShader;
    expect(ligne(v, 'transformed = mix( position, aPli, bp );')).toBe(true);
    expect(v).toContain(`float bp = max( smoothstep( ${f(VOUTE.flanc[0])}, ${f(VOUTE.flanc[1])}, bd ), smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y ) );`);
    expect(v).toContain(`float bu = bs < 0.8 ? ${f(BAS * 1.25)} * bs : ${f(BAS)}, bc = ( bu + ${f(BOIS.entre)} * min( bs / 0.8, 1.0 ) ) / bs;`);
    expect(v).toContain('transformed.y = mix( transformed.y, bc, bh );');
    expect(v).toMatch(/transformed\.x \+= bq \* dot\( bv, bx \)/); expect(BOIS.recul).toBeGreaterThan(0.4 + 0.1);
    // le jumeau du calcul : à toute échelle le haut du tronc dépasse le dessous de la couronne (celui des ombres cuites) et reste sous sa cime
    for (const sc of [0.55, 0.7, 0.8, 1, 1.3]) { const dessous = piedFeuillage(sc) + BAS * sc, haut = (sc < 0.8 ? BAS * 1.25 * sc : BAS) + BOIS.entre * Math.min(sc / 0.8, 1);
      expect(dessous).toBeCloseTo(sc < 0.8 ? BAS * 1.25 * sc : BAS, 6); expect(haut - dessous).toBeGreaterThan(0.7); expect(haut).toBeLessThan(piedFeuillage(sc) + HAUT * sc * 0.84); }
    expect(source('t36-bois').fragmentShader).toContain(`diffuseColor.rgb *= 1.0 + ${f(BOIS.ecorce)} * be * ( 1.0 - smoothstep( 0.03, 0.09, fwidth( vEc.x ) + fwidth( vEc.z ) ) );`);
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
    expect(s.fragmentShader).toContain(`#ifdef NEIGE\n#define OMBRE_GIVRE ${f(GIVRE.image.ecran)}\n#else\n#define OMBRE_GIVRE 1.0\n#endif`);
    expect(s.defines.OMBRE).toBe(`${f(ECRAN.ombre)} * OMBRE_GIVRE`);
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
