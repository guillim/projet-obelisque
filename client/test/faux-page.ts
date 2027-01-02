// Page et carte graphique factices (B388) : assez pour charger jeu/monde.ts en vitest et faire écrire à Three.js, avec son vrai
// code, les sources des nuanceurs qu'il donnerait à la carte. Rien n'est dessiné ni lié : les sources sont lues et comptées
// (programmes.test.ts). À importer avant tout module du jeu. PAGE_SEARCH='?corps=1' : le jeu tel qu'un drapeau d'adresse l'ouvre.

/** Sources données à la carte, par programme. */
export const PROGRAMMES: Programme[] = [];
export interface Programme { vs: string; fs: string }
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { preparer } from './nuanceurs';

const SOURCES = new WeakMap<object, string>(), FRAGMENT = new WeakSet<object>();

// attributs déclarés et employés par le nuanceur de sommets, comme la carte les rend (T474 : ils font partie de l'état de rendu)
const ATTRIBUTS = new WeakMap<object, { name: string; mat4: boolean }[]>();
function attributs(p: Programme): { name: string; mat4: boolean }[] {
  let l = ATTRIBUTS.get(p); if (l) return l;
  const { code } = preparer(p.vs); l = [...code.matchAll(/\b(?:attribute|in)\s+(\w+)\s+(\w+)\s*;/g)].filter(m => code.split(new RegExp(`\\b${m[2]}\\b`)).length > 2).map(m => ({ name: m[2], mat4: m[1] === 'mat4' }));
  ATTRIBUTS.set(p, l); return l;
}

function fauxGL(): unknown {
  const nombres = new Map<string, number>(); let n = 1;
  const val = (k: string) => { let v = nombres.get(k); if (v === undefined) { v = n++; nombres.set(k, v); } return v; };
  const est = (v: unknown, k: string) => v === val(k);
  const fn: Record<string, (...a: never[]) => unknown> = {
    getParameter: ((p: number) => est(p, 'VERSION') ? 'WebGL 2.0' : est(p, 'SHADING_LANGUAGE_VERSION') ? 'WebGL GLSL ES 3.00' : est(p, 'SCISSOR_BOX') || est(p, 'VIEWPORT') ? new Int32Array([0, 0, 1, 1]) : 16) as never,
    getExtension: () => null, getSupportedExtensions: () => [], getContextAttributes: () => ({ alpha: false }),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createShader: ((t: number) => { const s = {}; if (est(t, 'FRAGMENT_SHADER')) FRAGMENT.add(s); return s; }) as never,
    shaderSource: ((s: object, src: string) => { SOURCES.set(s, src); }) as never,
    createProgram: () => { const p = { vs: "", fs: "" }; PROGRAMMES.push(p); return p; },
    attachShader: ((p: Programme, s: object) => { p[FRAGMENT.has(s) ? 'fs' : 'vs'] = SOURCES.get(s)!; }) as never,
    getProgramParameter: ((p: Programme, q: number) => est(q, 'ACTIVE_ATTRIBUTES') ? attributs(p).length : est(q, 'ACTIVE_UNIFORMS') || est(q, 'ACTIVE_UNIFORM_BLOCKS') ? 0 : true) as never,
    getActiveAttrib: ((p: Programme, i: number) => { const a = attributs(p)[i]; return { name: a.name, size: 1, type: val(a.mat4 ? 'FLOAT_MAT4' : 'FLOAT_VEC4') }; }) as never, getAttribLocation: ((p: Programme, n: string) => attributs(p).findIndex(a => a.name === n)) as never, getShaderParameter: () => true, getProgramInfoLog: () => '', getShaderInfoLog: () => '',
    checkFramebufferStatus: () => val('FRAMEBUFFER_COMPLETE'), getError: () => 0,
  };
  return new Proxy({} as Record<string, unknown>, { get: (t, k: string) => k in t ? t[k] : /^[A-Z0-9_]+$/.test(k) ? val(k) : fn[k] ?? (k.startsWith('create') ? () => ({}) : () => undefined) });
}

const rien = () => {};
// contexte 2D : toute méthode inconnue ne fait rien et rend un objet (dégradés, mesures de texte) ; les tampons ont la bonne taille
function ctx2d(): unknown {
  const tampon = (w: number, h: number) => ({ width: Math.max(1, w | 0), height: Math.max(1, h | 0), data: new Uint8ClampedArray(4 * Math.max(1, w | 0) * Math.max(1, h | 0)) });
  const o: Record<string, unknown> = { createImageData: tampon, getImageData: (_x: number, _y: number, w: number, h: number) => tampon(w, h) };
  return new Proxy(o, { get: (t, k: string) => t[k] ?? (() => ({ addColorStop: rien, width: 10 })), set: () => true });
}
const gl = fauxGL();
// identifiants de la page (index.html), puis ceux que le jeu donne aux éléments qu'il crée
const PAR_ID = new Map<string, Record<string, unknown> | null>([...(readFileSync(new URL('../index.html', import.meta.url), 'utf8') as string).matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], null]));
export function element(): Record<string, unknown> {
  const o: Record<string, unknown> = {
    width: 0, height: 0, clientWidth: 844, clientHeight: 390, style: new Proxy({ setProperty: rien }, { set: () => true }), dataset: {},
    classList: { add: rien, remove: rien, toggle: rien, contains: () => false }, children: [],
    getContext: (t: string) => t === '2d' ? ctx2d() : gl,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 844, height: 390, right: 844, bottom: 390 }),
    querySelector: () => element(), querySelectorAll: () => [], toDataURL: () => '',
  };
  for (const m of ['addEventListener', 'removeEventListener', 'append', 'appendChild', 'before', 'after', 'replaceChildren', 'prepend', 'insertBefore', 'remove', 'setAttribute', 'removeAttribute', 'setPointerCapture', 'focus', 'blur']) o[m] = rien;
  Object.defineProperty(o, 'id', { set: (v: string) => { PAR_ID.set(v, o); }, get: () => '' });
  o.firstElementChild = o; o.lastElementChild = o; o.parentElement = o;
  return o;
}
const g = globalThis as unknown as Record<string, unknown>;
const poser = (nom: string, v: unknown) => Object.defineProperty(g, nom, { value: v, configurable: true, writable: true });
poser('window', g); poser('self', g);
poser('document', { getElementById: (id: string) => { if (!PAR_ID.has(id)) return null; return PAR_ID.get(id) ?? PAR_ID.set(id, element()).get(id)!; }, createElement: element, createElementNS: element, addEventListener: rien, removeEventListener: rien, body: element(), head: element(), documentElement: element(), querySelector: element, querySelectorAll: () => [], hidden: false });
poser('location', { hash: '#test', search: (g.process as { env: Record<string, string | undefined> }).env.PAGE_SEARCH ?? '', href: 'http://localhost/', hostname: 'localhost', protocol: 'http:', host: 'localhost', pathname: '/' });
poser('navigator', { userAgent: 'node', language: 'fr', maxTouchPoints: 0 });
poser('localStorage', { getItem: () => null, setItem: rien, removeItem: rien });
poser('Image', class { onload: unknown; onerror: unknown; set src(_: string) {} });
poser('devicePixelRatio', 2); poser('innerWidth', 844); poser('innerHeight', 390);
for (const m of ['addEventListener', 'removeEventListener', 'requestAnimationFrame', 'cancelAnimationFrame']) poser(m, rien);
poser('matchMedia', () => ({ matches: false, addEventListener: rien }));
// objets du navigateur que les peintures emploient
poser('Path2D', new Proxy(class {}, { construct: () => new Proxy({}, { get: () => rien }) }));
for (const m of ['DOMMatrix', 'ImageData']) poser(m, class {});
