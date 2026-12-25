// T244 (B186) — les reflets nets suivent le ciel photo, sans navigateur : la carte d'environnement est réécrite sur place, moitié ciel
// de ses deux niveaux nets seulement, par petits morceaux, et la nuit garde le ciel peint.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const W = 512, H = 256;
/** Toile factice : une image unie (r, v, b) dont la moitié basse est la même pour toutes. */
const toile = (c: number[]) => { const data = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const q = i < W * H / 2 ? c : [90, 80, 70]; data.set([q[0], q[1], q[2], 255], i * 4); }
  return { width: W, height: H, data, getContext: () => ({ getImageData: () => ({ data }) }) } as unknown as HTMLCanvasElement & ImageData; };
const PEINT = [120, 160, 220], PHOTO = [230, 232, 236];

vi.mock('../src/decor/ciel', () => ({ HAZE: 0xd6dbdc, soleilSurToile() {}, accorderCiel: function* () {}, toileEnv: function* () { yield; return toile(PHOTO); } }));
vi.mock('../src/decor/sud', () => ({ refaireDomeJour: function* () { yield; } }));
import { cielPhotoEtat, cielPhotoInit, cielPhotoTick, poserCielPhoto } from '../src/decor/ciel-photo';
import { creerReflets, direction, FACE, lireCiel, melange, MORCEAUX, NIVEAUX, TEXELS, type Reflets } from '../src/decor/reflets-ciel';

interface Envoi { f: number; n: number; y: number; w: number; h: number; px: Uint16Array }
function banc(): { rendu: THREE.WebGLRenderer; env: THREE.Texture; envois: Envoi[] } {
  const envois: Envoi[] = [], env = new THREE.Texture(), carte = {};
  const gl = new Proxy({ TEXTURE_CUBE_MAP_POSITIVE_X: 100, createTexture: () => ({}), texSubImage2D: (cible: number, n: number, x: number, y: number, w: number, h: number, _f: number, _t: number, px: Uint16Array) => {
    if (cible >= 100) { expect(x).toBe(0); envois.push({ f: cible - 100, n, y, w, h, px: px.slice(0, w * h * 4) }); } } } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (/^[A-Z]/.test(k) ? 1 : () => undefined) });
  const rendu = { getContext: () => gl, properties: { get: (t: unknown) => t === env ? { __webglTexture: carte } : {} }, state: { bindTexture() {}, pixelStorei() {} } } as unknown as THREE.WebGLRenderer;
  return { rendu, env, envois };
}
const derouler = (g: Generator<void, void>) => { let n = 0; while (!g.next().done) n++; return n; };
const demi = (c: number) => { const v = c / 255; return THREE.DataUtils.toHalfFloat(v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); };

describe('T244, B186 : reflets nets du ciel photo', () => {
  it('chaque texel regarde où le regarde la carte que Three.js a dessinée (ses propres caméras)', () => {
    const cube = new THREE.CubeCamera(0.1, 10, new THREE.WebGLCubeRenderTarget(4)); cube.coordinateSystem = THREE.WebGLCoordinateSystem; cube.updateCoordinateSystem(); cube.updateMatrixWorld(true);
    const v = new THREE.Vector3(), d = [0, 0, 0];
    for (let f = 0; f < 6; f++) for (const [s, t] of [[-0.8, -0.3], [0.1, 0.9], [0.55, -0.7]]) {
      v.set(s, t, 0.5).unproject(cube.children[f] as THREE.PerspectiveCamera).normalize(); direction(f, s, t, d); const l = Math.hypot(d[0], d[1], d[2]);
      expect(Math.hypot(v.x - d[0] / l, v.y - d[1] / l, v.z - d[2] / l), `face ${f}`).toBeLessThan(1e-5);
    }
  });

  it('seule la moitié ciel des deux niveaux nets est réécrite : ni l\'horizon ni l\'appoint de lumière ne bougent', () => {
    let texels = 0; const d = [0, 0, 0];
    for (const m of MORCEAUX) { const c = FACE >> m.n; expect(m.n).toBeLessThan(NIVEAUX); expect(m.h * c).toBeLessThanOrEqual(4096); expect(m.o).toBe(texels); texels += m.h * c;
      for (const y of [m.y, m.y + m.h - 1]) for (let x = 0; x < c; x++) { direction(m.f, (x + 0.5) / c * 2 - 1, (y + 0.5) / c * 2 - 1, d); expect(d[1]).toBeGreaterThan(0); } }
    // une demi-carte exactement par niveau : rien d'oublié
    expect(texels).toBe(3 * FACE * FACE * (1 + 1 / 4)); expect(TEXELS).toBe(texels);
    // la peinture des voitures (rugosité 0,32) ne lit que les niveaux 2 et 3 : même règle que Three.js
    expect(5 * 0.32 * (2 - 0.32)).toBeGreaterThan(NIVEAUX);
  });

  it('la lecture place chaque direction : un point clair du ciel tombe sur les texels qui le regardent', () => {
    // disque clair au tiers du tour et à 40° de hauteur
    const px = new Uint8ClampedArray(W * H * 4), az = 2 * Math.PI / 3, el = 40 * Math.PI / 180;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(((x + 0.5) / W - 0.5) * 2 * Math.PI - az, (0.5 - (y + 0.5) / H) * Math.PI - el) < 0.12) px[(y * W + x) * 4] = 255;
    // lu avec un autre ciel, tout noir : chacun le sien ; aucun morceau de plus de deux lignes au-delà de 2 000 directions (deux ciels, trois canaux)
    const demis = vi.spyOn(THREE.DataUtils, 'toHalfFloat'), g = lireCiel([px, new Uint8ClampedArray(W * H * 4)], W, H); let r = g.next(), n = 0, pire = 0;
    while (!r.done) { n++; pire = Math.max(pire, demis.mock.calls.length); demis.mockClear(); r = g.next(); } demis.mockRestore(); expect(pire).toBeLessThanOrEqual(6 * 2048);
    const [o, noir] = r.value as Uint16Array[]; expect(noir.every(v => v === 0)).toBe(true);
    const vers = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], d = [0, 0, 0]; let vus = 0;
    for (const m of MORCEAUX) { const c = FACE >> m.n; for (let i = 0; i < m.h * c; i++) if (o[(m.o + i) * 3] > demi(200)) { vus++; direction(m.f, ((i % c) + 0.5) / c * 2 - 1, (m.y + Math.floor(i / c) + 0.5) / c * 2 - 1, d);
      const l = Math.hypot(d[0], d[1], d[2]); expect((d[0] * vers[0] + d[1] * vers[1] + d[2] * vers[2]) / l).toBeGreaterThan(Math.cos(0.17)); } }
    expect(vus).toBeGreaterThan(200); expect(n).toBeGreaterThan(100);
  });

  it('fondu : exact aux deux bouts, monotone entre les deux, deux morceaux au plus par image, rien une fois à jour', () => {
    const { rendu, env, envois } = banc(), r = creerReflets(rendu, env, toile(PEINT));
    r.tick(0.5, true); expect(envois.length).toBe(0);
    derouler(r.preparer((function* () { return toile(PHOTO); })())); expect(envois.length).toBe(0);
    // `tout` : la carte entière dans la même image (changement de monde, écran noir)
    r.tick(0.1, true); expect(envois.length).toBe(MORCEAUX.length);
    const bleu = () => envois[envois.length - 1].px; let avant = demi(PEINT[0]);
    for (const k of [0.25, 0.5, 0.75]) { r.tick(k, true); const v = bleu()[0]; expect(v).toBeGreaterThan(avant); expect(v).toBeLessThan(demi(PHOTO[0])); expect(bleu()[3]).toBe(0x3c00); avant = v; }
    envois.length = 0; let n = 0; for (; n < 100; n++) { const a = envois.length; r.tick(1); if (envois.length === a) break; expect(envois.length - a).toBeLessThanOrEqual(2); }
    // chaque morceau une fois, dans l'état final exact
    expect(n).toBe(MORCEAUX.length / 2); expect(new Set(envois.map(e => `${e.f} ${e.n} ${e.y}`)).size).toBe(MORCEAUX.length);
    for (const e of envois) expect(Math.abs(e.px[0] - demi(PHOTO[0]))).toBeLessThanOrEqual(1);
    envois.length = 0; r.tick(0, true); expect(envois.length).toBe(MORCEAUX.length); expect(Math.abs(bleu()[0] - demi(PEINT[0]))).toBeLessThanOrEqual(1);
    const m = MORCEAUX[0], x = new Uint16Array(TEXELS * 3).fill(100), y = new Uint16Array(TEXELS * 3).fill(300), out = new Uint16Array(4096 * 4); melange(x, y, 0.5, m, out); expect([...out.slice(0, 4)]).toEqual([200, 200, 200, 0x3c00]);
  });
});

describe('T244, B186 : branché sur le fondu du ciel photo', () => {
  let horloge = 0;
  beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => horloge += 50);
    vi.stubGlobal('createImageBitmap', async () => ({ width: 2048, height: 512, close() {} }));
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, fillRect() {}, createLinearGradient: () => ({ addColorStop() {} }), getImageData: () => ({ data: new Uint8ClampedArray(4) }) }) }) }); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it('les reflets suivent la voûte ; la nuit remet le ciel peint d\'un coup, le retour au jour remet la photo', async () => {
    const appels: [number, boolean][] = []; let pret = false;
    const espion: Reflets = { *preparer(p) { yield* p; pret = true; }, tick: (k, tout = false) => { expect(pret).toBe(true); appels.push([k, tout]); } };
    const scene = new THREE.Scene(), voute = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: new THREE.Texture() })), { rendu } = banc();
    cielPhotoInit(scene, rendu, voute, espion); await poserCielPhoto(new Blob([]));
    for (let i = 0; i < 2000 && cielPhotoEtat().etat !== 'photo'; i++) { cielPhotoTick(); if (cielPhotoEtat().etat === 'fondu') { const voile = scene.getObjectByName('ciel-photo') as THREE.Mesh; expect(appels[appels.length - 1][0]).toBeCloseTo((voile.material as THREE.MeshBasicMaterial).opacity, 6); } }
    expect(cielPhotoEtat().etat).toBe('photo'); expect(appels[appels.length - 1]).toEqual([1, false]); for (let i = 1; i < appels.length; i++) expect(appels[i][0]).toBeGreaterThanOrEqual(appels[i - 1][0]);
    voute.visible = false; cielPhotoTick(); expect(appels[appels.length - 1]).toEqual([0, true]); cielPhotoTick(); expect(appels[appels.length - 1]).toEqual([0, false]);
    voute.visible = true; cielPhotoTick(); expect(appels[appels.length - 1]).toEqual([1, true]);
  });
});
