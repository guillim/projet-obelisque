// B874, B1051 — l'arbre qui passe entre la caméra et le joueur s'ouvre (decor/ouvre.ts), et lui seul ; au repos, entier ou parti.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ALLURES, arbres, EFFACE_TRONC, TREES } from '../src/decor/arbres';
import type { Decor } from '../src/decor/contexte';
import { admis } from '../src/decor/devant';
import { partEffacee, viserSujet } from '../src/decor/efface';
import { BAS, HAUT, piedFeuillage } from '../src/decor/feuillage';
import { ecartCouronne, OUVRE, ouvrir, ouvrirCouronnes, partLue, suivreCouronnes } from '../src/decor/ouvre';
import { cadreAuto, cadrePied } from '../src/tuning';

type P = { x: number; y: number; z: number };
type Corps = readonly [number, number];
type Arbre = P & { large: number; haut: number };
const PIED: Corps = [0.3, 0.3], AUTO: Corps = [0.95, 2.3];
/** Les caméras du jeu : à pied, en trottinette, en voiture (arrêtée, lancée), au ballon à `alt` m. */
const VUES: { nom: string; recul: number; haut: number; alt: number; corps: Corps }[] = [
  { nom: 'pied', ...cadrePied(0, 0, 0, 1), alt: 0, corps: PIED }, { nom: 'trottinette', ...cadrePied(0, 0, 1, 1.3), alt: 0, corps: PIED },
  { nom: 'voiture', ...cadreAuto(0, false), alt: 0, corps: AUTO }, { nom: 'voiture lancée', ...cadreAuto(1, false), alt: 0, corps: AUTO },
  ...[1, 3, 6, 10].map(alt => ({ nom: `ballon à ${alt} m`, ...cadrePied(alt, 1, 0, 1), alt, corps: PIED }))];
const PLACE: Arbre[] = TREES.map((t, i) => ({ x: t.x, y: piedFeuillage(t.sc), z: -t.y, large: (t.sx + t.sz) / 2 * ALLURES[i].large, haut: t.sc }));
/** L'arbre (991 ; -58) du Carrousel, le cas signalé. */
const PETIT: Arbre = { x: 991.4, y: piedFeuillage(0.45), z: 58.5, large: 0.45, haut: 0.45 };
const ADULTE: Arbre = { x: 0, y: piedFeuillage(1), z: 0, large: 1, haut: 1 };

/** Joueur placé à `ax` m devant l'arbre et `cote` m de côté, dans la direction `cap` : lui et sa caméra. */
function pose(v: typeof VUES[number], a: Arbre, ax: number, cote: number, cap = 0): { cam: P; moi: P } {
  const c = Math.cos(cap), s = Math.sin(cap), x = a.x + c * ax - s * cote, z = a.z + s * ax + c * cote;
  return { cam: { x: x - c * v.recul, y: v.haut, z: z - s * v.recul }, moi: { x, y: v.alt, z } };
}
const ecart = ({ cam, moi }: { cam: P; moi: P }, corps: Corps, a: Arbre) => ecartCouronne(cam, moi, { x: corps[0], y: corps[1] }, a);
/** Part gardée au repos par un arbre qui était entier (`reste` : qui était déjà parti). */
const repos = (p: { cam: P; moi: P }, corps: Corps, a: Arbre, reste = false) => ecart(p, corps, a) < OUVRE.jeu[reste ? 1 : 0] ? 0 : 1;
const part = (v: typeof VUES[number], a: Arbre, ax: number, cote: number, reste = false) => repos(pose(v, a, ax, cote), v.corps, a, reste);

const dessine = new THREE.MeshBasicMaterial(); suivreCouronnes(dessine);
/** Une image du jeu, comme dans la boucle : les couronnes dessinées, le joueur visé, la décision. */
function image(lot: THREE.InstancedMesh, { cam, moi }: { cam: P; moi: P }, corps: Corps, dt: number, on = true): void {
  dessine.onBeforeRender(null as never, null as never, null as never, null as never, lot as never, null as never);
  viserSujet(moi.x, moi.y, moi.z, corps[0], corps[1], on); ouvrirCouronnes(cam, dt);
}
function planter(l: Arbre[]): THREE.InstancedMesh { const w = new THREE.InstancedMesh(new THREE.BufferGeometry(), dessine, l.length), m = new THREE.Matrix4(); l.forEach((a, i) => w.setMatrixAt(i, m.makeScale(a.large, a.haut, a.large).setPosition(a.x, a.y, a.z))); return w; }
const LOIN = planter([{ ...ADULTE, x: 9000 }]);
/** Repart d'une place vide, tout refermé. */
function vider(): void { for (let i = 0; i < 30; i++) image(LOIN, { cam: { x: 8000, y: 2, z: 0 }, moi: { x: 8000, y: 0, z: 0 } }, PIED, 1 / 60, false); }
/** Le segment p → q traverse-t-il la couronne, réduite à la part `k` autour de sa cime comme dans le shader ? */
function traverse(p: P, q: P, a: Arbre, k: number): boolean {
  if (k <= 0) return false;
  const cime = a.y + HAUT * a.haut, cy = cime + ((BAS + HAUT) / 2 * a.haut + a.y - cime) * k, r = OUVRE.rayon * a.large * k, h = (HAUT - BAS) / 2 * a.haut * k;
  for (let i = 0; i <= 60; i++) { const t = i / 60, x = (p.x + (q.x - p.x) * t - a.x) / r, y = (p.y + (q.y - p.y) * t - cy) / h, z = (p.z + (q.z - p.z) * t - a.z) / r; if (x * x + y * y + z * z < 1) return true; }
  return false;
}
/** Tête, taille, genoux et épaules du joueur vus de la caméra, arrêtés 0,6 m avant lui (l'arbre qu'il touche est à côté de lui). */
function cache({ cam, moi }: { cam: P; moi: P }, a: Arbre, k: number): boolean {
  const L = Math.hypot(moi.x - cam.x, moi.z - cam.z), nx = -(moi.z - cam.z) / L * 0.25, nz = (moi.x - cam.x) / L * 0.25, t = 1 - 0.6 / L;
  return [[0, 1.7], [0, 1], [0, 0.5], [1, 1.4], [-1, 1.4]].some(([e, h]) => traverse(cam, { x: cam.x + (moi.x + nx * e - cam.x) * t, y: cam.y + (moi.y + h - cam.y) * t, z: cam.z + (moi.z + nz * e - cam.z) * t }, a, k));
}

describe('B874 : ce qui s’ouvre', () => {
  it('aucune couronne ne reste sur le joueur, à pied, en voiture ou au ballon ; sans la règle elles le cachent', () => {
    let sans = 0, avec = 0, poses = 0;
    const essai = (v: typeof VUES[number], a: Arbre) => { for (let ax = -3; ax <= 11; ax += 0.7) for (let cote = -6; cote <= 6; cote += 0.75) {
      const p = pose(v, a, ax, cote, 0.4); poses++; if (cache(p, a, 1)) sans++; if (cache(p, a, repos(p, v.corps, a))) avec++; } };
    for (const v of VUES) { essai(v, PETIT); for (let i = 0; i < PLACE.length; i += 12) essai(v, PLACE[i]); }
    expect(poses).toBeGreaterThan(50_000); expect(sans).toBeGreaterThan(poses / 50); expect(avec).toBe(0);
  });
  it('le petit arbre du Carrousel part en entier quand son tronc est entre la caméra et moi, en voiture bien avant', () => {
    expect(part(VUES[0], PETIT, 1, 0)).toBe(0); expect(part(VUES[0], PETIT, 3, 0)).toBe(0); expect(part(VUES[2], PETIT, 3.5, 0)).toBe(0); expect(part(VUES[2], PETIT, 3.5, 1.5)).toBe(0);
  });
});

describe('B874 : ce qui ne s’ouvre pas', () => {
  it('une jeune couronne n’est jamais entière au-dessus d’un tronc effacé, même en pointillé ; et elle ne part pas pour rien', () => {
    let debout = 0, partis = 0, pointilles = 0;
    for (const v of VUES.slice(0, 4)) for (const haut of [0.42, 0.45, 0.5, 0.6, 0.7]) for (let ax = -4; ax <= 9; ax += 0.1) for (let cote = -4; cote <= 4; cote += 0.2) { const a = { ...PETIT, y: piedFeuillage(haut), large: haut, haut }, { cam, moi } = pose(v, a, ax, cote);
      const t = partEffacee(cam, moi, [...v.corps], { x: a.x, z: a.z }, EFFACE_TRONC[0], EFFACE_TRONC[1], haut), k = repos({ cam, moi }, v.corps, a);
      if (ax > v.recul + OUVRE.rayon * haut) continue;
      if (t > 0.001) { pointilles++; if (k) expect(k, `${v.nom} ${haut} ${ax} ${cote}`).toBe(0); } else if (k) debout++; else partis++; }
    // `partis` : tronc plein mais couronne sur le joueur, qui est à son pied
    expect(pointilles).toBeGreaterThan(20_000); expect(debout).toBeGreaterThan(60_000); expect(partis).toBeGreaterThan(0); expect(partis).toBeLessThan(pointilles / 10);
  });
  it('du sol, à pied comme en voiture, un arbre adulte garde toute sa couronne, où qu’il soit', () => {
    for (const v of VUES.slice(0, 4)) for (const haut of [0.8, 1, 1.24]) for (let ax = -12; ax <= 14; ax += 0.5) for (let cote = 0; cote <= 6; cote += 1)
      expect(part(v, { ...ADULTE, y: piedFeuillage(haut), large: haut, haut }, ax, cote, true), `${v.nom} ${haut} ${ax} ${cote}`).toBe(1);
  });
  it('devant le joueur, derrière la caméra ou à côté du chemin, elle reste entière à toutes les vues', () => {
    for (const v of VUES) for (const a of [PETIT, ADULTE]) { const R = OUVRE.rayon * a.large + OUVRE.jeu[1];
      expect(part(v, a, -R - 0.7, 0, true), v.nom).toBe(1); expect(part(v, a, v.recul + R + 0.3, 0, true), v.nom).toBe(1);
      for (const s of [-1, 1]) expect(part(v, a, v.recul / 2, s * (R + OUVRE.corps + v.corps[0] + OUVRE.bord), true), v.nom).toBe(1); }
  });
  it('un ballon qui dérive dans l’allée ne touche pas aux arbres de l’autre bord', () => {
    const v = VUES[5], p = pose(v, { ...ADULTE, x: -90 }, 0, 0); let ouverts = 0;
    for (const a of PLACE) if (!repos(p, v.corps, a, true)) ouverts++;
    expect(ouverts).toBe(0);
  });
});

describe('B1051 : dans le temps', () => {
  const DT = 1 / 60, CADRE = cadrePied(0, 0, 0, 1);
  /** Le cas signalé : debout en (992,6 ; -58,9), la caméra tournée à `deg`. */
  const tour = (deg: number) => { const r = deg * Math.PI / 180, moi = { x: 992.6, y: 0, z: 58.9 }; return { moi, cam: { x: moi.x - Math.cos(r) * CADRE.recul, y: CADRE.haut, z: moi.z + Math.sin(r) * CADRE.recul } }; };
  it('à l’arrêt, à toute orientation, l’arbre du Carrousel est entier ou parti en moins de 0,35 s, puis ne bouge plus', () => {
    let partis = 0, entiers = 0; const w = planter([PETIT]);
    for (const depart of [-90, 90, 180]) for (let deg = 0; deg < 360; deg += 2) { vider();
      for (let i = 0; i < 30; i++) image(w, tour(deg + depart), PIED, DT);
      for (let i = 0; i < 21; i++) image(w, tour(deg), PIED, DT);
      const k = partLue(PETIT.x, PETIT.z); expect([0, 1], `${deg}`).toContain(k); if (k) entiers++; else partis++;
      for (let i = 0; i < 20; i++) { image(w, tour(deg), PIED, DT); if (partLue(PETIT.x, PETIT.z) !== k) expect.fail(`${deg}`); } }
    expect(partis).toBeGreaterThan(30); expect(entiers).toBeGreaterThan(250);
  });
  it('au bord du seuil, un tremblement de 0,2 m et de 2° ne le fait pas revenir', () => {
    const w = planter([PETIT]); let bords = 0;
    for (const v of VUES.slice(0, 4)) for (const cote of [0, 0.8, 1.5]) for (let ax = -4; ax <= 12; ax += 0.1) { vider(); let avant = 1, retours = 0, departs = 0;
      for (let i = 0; i < 120; i++) { const h = Math.floor(i / 20) % 2 ? 0.1 : -0.1, q = pose(v, PETIT, ax + h, cote, h * 0.17); image(w, q, v.corps, DT); const k = partLue(PETIT.x, PETIT.z); if (k > avant) retours++; if (k < avant) departs++; avant = k; }
      if (departs) bords++; expect(retours, `${v.nom} ${cote} ${ax}`).toBe(0); }
    expect(bords).toBeGreaterThan(100);
  });
  it('en marchant, en courant, en voiture, à 60 et à 120 Hz : la part ne saute pas, et la couronne ne passe guère sur le joueur pendant qu’elle part', () => {
    const w = planter([PETIT]);
    // vitesse (m/s), plus grand pas par image ; la règle sans fondu de B874 : 0,34 en courant, 0,58 en voiture lancée
    for (const [v, vit, max] of [[VUES[0], 2, 0.12], [VUES[0], 6.2, 0.13], [VUES[0], 11, 0.19], [VUES[3], 20, 0.34]] as const) for (const pas of [DT, DT / 2]) for (const cote of [0, 0.4, 0.9]) {
      vider(); let avant = 1, p = 0, bas = 1, cachee = 0;
      for (let ax = -8; ax <= 24; ax += vit * pas) { const q = pose(v, PETIT, ax, cote, 0.4); image(w, q, v.corps, pas); const k = partLue(PETIT.x, PETIT.z); p = Math.max(p, Math.abs(k - avant)); avant = k; bas = Math.min(bas, k); if (cache(q, PETIT, k)) cachee += pas; }
      const n = `${v.nom} ${vit} m/s, ${cote} m`; expect(bas, n).toBe(0); expect(avant, n).toBe(1); expect(p, n).toBeLessThan(max); expect(cachee, n).toBeLessThan(0.1); }
  });
  it('interrompu, le fondu repart d’où il en était ; règle levée (manège, traîneau), tout revient ; téléporté, pas de fondu', () => {
    const w = planter([PETIT]), lue = () => partLue(PETIT.x, PETIT.z); vider(); for (let i = 0; i < 5; i++) image(w, tour(180), PIED, DT); expect(lue()).toBe(1);
    for (let i = 0; i < 6; i++) image(w, tour(30), PIED, DT); const mi = lue(); expect(mi).toBeGreaterThan(0.2); expect(mi).toBeLessThan(0.8);
    image(w, tour(180), PIED, DT); expect(lue()).toBeGreaterThan(mi); expect(lue() - mi).toBeLessThan(0.12);
    for (let i = 0; i < 40; i++) image(w, tour(30), PIED, DT); expect(lue()).toBe(0);
    image(w, tour(30), PIED, DT, false); expect(lue()).toBeLessThan(0.1); for (let i = 0; i < 20; i++) image(w, tour(30), PIED, DT, false); expect(lue()).toBe(1);
    vider(); image(w, { ...tour(30), moi: { x: 960, y: 0, z: 58.9 } }, PIED, DT); image(w, tour(30), PIED, DT); expect(lue()).toBe(0);
  });
  it('les places suffisent : jamais plus de `max` arbres partis à la fois, où que dérive un ballon', () => {
    let plus = 0;
    for (const alt of [0, 2, 4, 6, 8]) { const v = cadrePied(alt, alt ? 1 : 0, 0, 1);
      for (let i = 0; i < PLACE.length; i += 4) { const c = PLACE[i], l = PLACE.filter(q => Math.hypot(q.x - c.x, q.z - c.z) < 30);
        for (let cap = 0; cap < 6.28; cap += 0.35) for (const r of [0, 3]) { const moi = { x: c.x + r, y: alt, z: c.z + r }, cam = { x: moi.x - Math.cos(cap) * v.recul, y: v.haut, z: moi.z - Math.sin(cap) * v.recul };
          let n = 0; for (const a of l) if (!repos({ cam, moi }, PIED, a, true)) n++; plus = Math.max(plus, n); } } }
    expect(plus).toBeGreaterThan(5); expect(plus).toBeLessThanOrEqual(OUVRE.max);
  });
});

const lu = () => { const u: Record<string, unknown> = {}; ouvrir(u); return u.uOuvre; };
describe('B874 : dans les shaders', () => {
  let scene: THREE.Scene;
  const image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const ctx = () => new Proxy({ createImageData: image, getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h) } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
  beforeAll(() => { vi.stubGlobal('location', { search: '' }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: ctx }) });
    scene = new THREE.Scene(); arbres({ scene, lods: [], maj: [], differe: [] } as unknown as Decor); });
  afterAll(() => { vi.unstubAllGlobals(); });
  it('les cinq matières de couronne s’ouvrent après tout le reste, sans pixel rejeté de plus, et ne suivent plus la trame du décor', () => {
    for (const n of ['t141-cartes', 't212-ecrans', 't250-voute', 't36-couronnes', 't80-cartes']) {
      const m = (scene.getObjectByName(n) as THREE.InstancedMesh).material as THREE.Material, sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <fog_fragment>' };
      m.onBeforeCompile(sh as never, null as never);
      const l = sh.vertexShader.split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('//') && !x.startsWith('#')), i = l.indexOf('hw = hOuvre( hw, hm, vec2( hx, hs ) );');
      expect(i, n).toBeGreaterThan(0); expect(l[i + 1], n).toMatch(/^vec4 mvPosition = viewMatrix \* vec4\( hw, 1\.0 \)/);
      expect(sh.uniforms.uOuvre, n).toBe(lu()); expect(sh.vertexShader, n).not.toContain('uEffaceS');
      m.onBeforeRender(null as never, null as never, null as never, null as never, planter([PETIT]) as never, null as never);
      expect(sh.vertexShader.split('vec3 hOuvre(').length, n).toBe(2);
      expect(admis(m), n).toBe(false); expect(m.customProgramCacheKey(), n).not.toContain('efface');
      expect(sh.fragmentShader.replace(/#ifdef NEIGE[\s\S]*?#endif/g, ''), n).not.toContain('discard');
    }
    // témoin : une matière du décor sans l'exemption suit bien la trame
    expect(admis(new THREE.MeshLambertMaterial())).toBe(true);
  });
  it('les cotes de la couronne et les réglages du shader sont ceux du jumeau', () => {
    expect([OUVRE.bas, OUVRE.haut, OUVRE.tronc]).toEqual([BAS, HAUT, EFFACE_TRONC[0]]);
    const m = (scene.getObjectByName('t250-voute') as THREE.InstancedMesh).material as THREE.Material, sh = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '' }; m.onBeforeCompile(sh as never, null as never);
    for (const v of [`uniform vec3 uOuvre[ ${OUVRE.max} ];`, `i < ${OUVRE.max};`, 'if ( o.z > 1.5 ) break;', '< 0.02 ) return o.z;', `${OUVRE.haut.toFixed(3)} * r.y`]) expect(sh.vertexShader).toContain(v);
    expect((lu() as { value: Float32Array }).value.length).toBe(OUVRE.max * 3);
  });
  it('le bois des arbres part et revient avec sa couronne', () => {
    let bois = null as unknown as THREE.Material; scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m?.name === 'bois-arbre') bois = m; });
    const m = bois, sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; m.onBeforeCompile(sh as never, null as never);
    expect(sh.uniforms.uOuvre).toBe(lu()); expect(sh.vertexShader.split('vEfface = max( vEfface, 1.0 - hPart( eO.xz ) );').length).toBe(2); expect(m.customProgramCacheKey()).toContain('efface'); expect(m.customProgramCacheKey()).toContain('|ouvre');
  });
});
