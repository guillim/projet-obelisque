// T231 — monde de Noël : un seul givre des couronnes pleines aux images d'arbres (la revue de T212 a trouvé les images
// gris-bleu, une sur six olive, et le cœur plein en cristal devant elles) ; et le câblage de `niveau` dans le jeu (B499).
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arbres } from '../src/decor/arbres';
import { ECRAN, LISTES } from '../src/decor/arbres-loin';
import type { Decor } from '../src/decor/contexte';
import { GIVRE, givreImage } from '../src/decor/feuillage';

// toile 2D factice : les textures des feuilles se peignent sans navigateur, rien n'est dessiné
const image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const ctx = () => new Proxy({ createImageData: image, getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
const f = (v: number) => v.toFixed(4);

let scene: THREE.Scene, lods: ((px: number, py: number) => void)[];
const maillage = (n: string) => scene.getObjectByName(n) as THREE.InstancedMesh;
/** Le shader d'un matériau d'arbre tel qu'il le réécrit, sans carte graphique : seuls les morceaux qu'il remplace. */
function source(nom: string): { vertexShader: string; fragmentShader: string; defines: Record<string, string> } {
  const m = maillage(nom).material as THREE.MeshBasicMaterial;
  const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <fog_fragment>' };
  m.onBeforeCompile(sh as never, null as never); return { ...sh, defines: m.defines as Record<string, string> };
}
/** Les blocs `#ifdef NEIGE` d'un shader, et le shader sans eux (celui du jour et de la nuit). */
const blocs = (s: string) => ({ neige: [...s.matchAll(/#if(?:def NEIGE| defined\( NEIGE \)[^\n]*)\n([\s\S]*?)#endif/g)].map(r => r[1]).join('\n'), nu: s.replace(/#if(?:def NEIGE| defined\( NEIGE \)[^\n]*)\n[\s\S]*?#endif/g, '') });

beforeAll(() => {
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: ctx }) });
  scene = new THREE.Scene(); lods = []; arbres({ scene, lods, maj: [], differe: [] } as unknown as Decor);
});
afterAll(() => { vi.unstubAllGlobals(); });

describe('T231 : le givre des arbres, des couronnes pleines aux images', () => {
  it('une seule source : le blanc des couronnes pleines, et celui des images qui en est tiré', () => {
    const plein = blocs(source('t36-couronnes').vertexShader).neige, img = source('t141-cartes');
    expect(plein).toContain(`vec3( ${GIVRE.blanc.map(f).join(', ')} ), uNeige.x * ( ${f(GIVRE.part[0])} + ${f(GIVRE.part[1])} *`);
    expect(img.defines.GIVRE_IMAGE).toBe(GIVRE.blanc.map((v, k) => f(v * GIVRE.image.rapport[k])).join(', '));
    expect(blocs(img.vertexShader).neige).toContain('hal = vec3( GIVRE_IMAGE )');
    // images des arbres, écrans opaques et images des massifs lointains : le même matériau ou les mêmes réglages
    expect(maillage('t212-ecrans').material).not.toBe(maillage('t141-cartes').material);
    expect((maillage('t212-ecrans').material as THREE.Material).defines!.GIVRE_IMAGE).toBe(img.defines.GIVRE_IMAGE);
  });
  it('le rapport mesuré le 24 déc. : l\'albédo givré d\'avant T231 (0,95 ; 0,86 ; 0,92) donnait des images 1,6 fois trop sombres', () => {
    // mesuré dans le jeu, moyenne de la bande des couronnes à 30 et 36 m (sur 255) : couronnes pleines 131,8 et 149,5 ; images
    // à 0,95 / 0,86 / 0,92 sans l'assombrissement de près 83,4 et 92,9 ; à ce rapport 127,5 et 138,8
    const [r, v, b] = givreImage(), avant = [0.95, 0.86, 0.92];
    for (const [k, c] of [r, v, b].entries()) { expect(c / avant[k]).toBeGreaterThan(2.3); expect(c / avant[k]).toBeLessThan(2.9); }
    // même teinte qu'avant (le blanc bleuté des couronnes pleines vient de leur tuile de feuilles, pas de l'albédo)
    expect(r / v).toBeCloseTo(avant[0] / avant[1], 2); expect(b / v).toBeCloseTo(avant[2] / avant[1], 2);
  });
  it('sous le givre une image n\'est ni assombrie près du joueur, ni teintée par le ton de son arbre, ni jaunie à contre-jour', () => {
    const v = source('t141-cartes').vertexShader, { neige } = blocs(v);
    // le facteur de clarté de T212 (0,625 près du joueur) est neutralisé avant d'être appliqué, et n'est appliqué qu'une fois
    expect(neige).toContain('hcl = 1.0;'); expect(v.split('hal *= hcl;').length).toBe(2);
    expect(v.indexOf('hal *= hcl;')).toBeGreaterThan(v.indexOf('hcl = 1.0;')); expect(v.indexOf('hcl = 1.0;')).toBeGreaterThan(v.indexOf('float hcl ='));
    // le ton par arbre (un sur six bleuté ou jaune, clarté de 0,63 à 1,31) : il en reste au plus un quart
    expect(neige).toContain(`vColor.rgb = mix( vColor.rgb, vec3( 1.0 ), ${f(GIVRE.image.ton)} );`); expect(GIVRE.image.ton).toBeGreaterThanOrEqual(0.75); expect(GIVRE.image.ton).toBeLessThan(1);
    // contre-jour : la couleur du givre, pas le jaune-vert de la lumière à travers les feuilles
    expect(neige).toContain(`hct = hal * ${f(GIVRE.image.contre)};`); expect(v).toContain('vCB = uLS * hct * (');
    // il reste de l'ombre dans la couronne : plus blanc en haut qu'au pied, écran plus clair que de jour mais sous l'image
    expect(GIVRE.image.bas).toBeGreaterThan(0.4); expect(GIVRE.image.bas).toBeLessThan(0.8); expect(ECRAN.ombre * GIVRE.image.ecran).toBeLessThan(0.7); expect(GIVRE.image.ecran).toBeGreaterThan(1);
  });
  it('T233 : plus de cœur plein devant l\'image, dans aucun monde : il ne revient que par la pente du regard', () => {
    const v = source('t36-couronnes').vertexShader, img = source('t141-cartes');
    expect(v).toContain('hre = hpe; hto = 1.0 - hpe;'); expect(v).not.toContain('hfa'); expect(v).not.toContain('uCarte'); expect(img.vertexShader).not.toContain('uCarte');
    // les cartes de feuilles suivent le cœur (une instruction, pas un commentaire)
    expect(source('t80-cartes').vertexShader.split('\n').map(l => l.trim()).some(l => l.startsWith('hw += hd * ( hto * ( 1.0 - hf )'))).toBe(true);
    expect(blocs(img.vertexShader).nu).not.toMatch(/GIVRE|hcl = 1\.0/);
  });
});

describe('T231 : la hauteur de la caméra refait les listes des arbres (B499)', () => {
  it('au ballon puis au-dessus, sans avoir marché : les cœurs lointains reviennent dans leur liste, puis la quittent', () => {
    const bois = maillage('t36-bois-loin'), coeurs = maillage('t36-couronnes-loin'), mk = new THREE.Matrix4(), lu = (k: number, q: number) => { bois.getMatrixAt(k, mk); return mk.elements[q]; };
    // l'arbre de l'ouest le plus proche de la place, entre y = 20 et y = 80 ; le joueur à 50 m de lui, et il n'en bouge plus
    let x1 = -1e9; for (let k = 0; k < bois.count; k++) { const x = lu(k, 12), y = -lu(k, 14); if (x < -60 && y > 20 && y < 80) x1 = Math.max(x1, x); }
    const camera = (y: number) => { bois.onBeforeRender(null as never, null as never, { position: { y } } as never, null as never, null as never, null as never); for (const l of lods) l(x1 + 50, 50); };
    for (const l of lods) l(x1 + 50, 50); expect(coeurs.count).toBe(0);
    // caméra du ballon (13,9 m) : les cœurs à moins de `ballon` m sont listés, les autres non
    camera(13.9); const ballon = coeurs.count; expect(ballon).toBeGreaterThan(10); expect(ballon).toBeLessThan(bois.count);
    let attendus = 0; for (let k = 0; k < bois.count; k++) if (Math.hypot(lu(k, 12) - (x1 + 50), -lu(k, 14) - 50) < LISTES.ballon - LISTES.marge) attendus++;
    expect(ballon).toBe(attendus);
    // au-dessus : tous ; redescendue au sol : plus aucun
    camera(15); expect(coeurs.count).toBe(bois.count); camera(3); expect(coeurs.count).toBe(0);
  });
});
