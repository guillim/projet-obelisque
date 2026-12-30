// T824 : l'eau vue du parapet. Les lieux du fleuve portent la Seine de la place (`eauDuLieu`), sans la trame des bassins, avec leurs propres rives ;
// devant la place rien ne change. L'ancienne eau sert de témoin : la même mesure la refuse.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EAU_EST, sud } from '../src/decor/sud';
import { fontaines } from '../src/decor/monuments';
import { Decor } from '../src/decor/contexte';
import { rives } from '../src/zones/rives';
import { eauDuLieu, materiau, variante } from '../src/zones/zones';
import { charger } from './lieu/index.mjs';
import { ZONES } from '@shared/zones';

const LIEUX = ['arts', 'colonnade', 'notredame', 'orfevres', 'pontneuf'];
let scene, seine, bassin;
/** Une page dont les toiles gardent les pixels qu'on y pose (les cartes de pentes). */
const page = () => ({ createElement: () => { const c = { width: 0, height: 0, style: {}, addEventListener() {} };
  const g = new Proxy({}, { get: (_t, k) => k === 'getImageData' || k === 'createImageData' ? (...a) => { const [w, h] = a.slice(-2); return { data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w }; }
    : k === 'putImageData' ? i => { c.pixels = i; } : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
  c.getContext = () => g; return c; } });
beforeAll(() => {
  const avant = { document: globalThis.document, location: globalThis.location }; scene = new THREE.Scene();
  globalThis.document = page(); globalThis.location = { search: '' };
  try { const d = new Decor(scene, null), ciel = document.createElement('canvas'); ciel.width = ciel.height = 64; d.skyTex = new THREE.CanvasTexture(ciel); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize(); sud(d); fontaines(d); }
  finally { Object.assign(globalThis, avant); }
  seine = materiau(scene, 't38-seine'); bassin = materiau(scene, 'eau-bassin');
});
/** Lecture bilinéaire répétée d'une carte de pentes, centrée. */
const lire = (img, u, v, c) => { const N = img.width, x = (u - Math.floor(u)) * N, y = (v - Math.floor(v)) * N, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, t = (p, q) => img.data[((q % N) * N + (p % N)) * 4 + c] / 255 - 0.5;
  return (t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b; };
/** Somme des deux lectures au point (x, z) du monde, pour la matière donnée. */
const pente = m => { const tourne = (x, z) => [0.8 * x + 0.6 * z, -0.6 * x + 0.8 * z];
  if (m.uniforms) { const img = m.uniforms.tN.value.image.pixels, [[a, b], [c, d]] = EAU_EST.ondes; return (x, z, k) => { const [p, q] = tourne(x, z); return lire(img, x * a, z * b, k) + lire(img, p * c, q * d, k); }; }
  // la houle des bassins, posée à 30 m par tour dans les paquets
  const img = m.normalMap.image.pixels, r = m.normalMap.repeat.x / 30; return (x, z, k) => { const [p, q] = tourne(x * r, z * r); return lire(img, x * r, z * r, k) + lire(img, p * 1.7 + 0.31, q * 1.7 + 0.31, k); }; };
/** Plus forte ressemblance de l'eau avec elle-même décalée de 4 à 40 m : 1 = une trame parfaite. */
const trame = m => { const f = pente(m), P = Array.from({ length: 160 }, (_, i) => [1500 + (i * 0.754877 % 1) * 90, 200 + (i * 0.569840 % 1) * 90]); let pire = 0;
  const A = P.flatMap(([x, z]) => [f(x, z, 0), f(x, z, 1)]), na = Math.hypot(...A);
  for (let dx = 0; dx <= 28; dx += 0.2) for (let dz = -28; dz <= 28; dz += 0.2) { if (Math.hypot(dx, dz) < 4) continue; let s = 0, nb = 0;
    for (let i = 0; i < 40; i++) { const x = P[i][0] + dx, z = P[i][1] + dz, u = f(x, z, 0), v = f(x, z, 1); s += u * A[2 * i] + v * A[2 * i + 1]; nb += u * u + v * v; }
    if (s < 0.6 * Math.sqrt(nb) * na * 0.5) continue;
    s = nb = 0; for (let i = 0; i < P.length; i++) { const u = f(P[i][0] + dx, P[i][1] + dz, 0), v = f(P[i][0] + dx, P[i][1] + dz, 1); s += u * A[2 * i] + v * A[2 * i + 1]; nb += u * u + v * v; }
    pire = Math.max(pire, s / (na * Math.sqrt(nb))); }
  return pire; };

describe.each(LIEUX)('%s', nom => {
  it('porte la Seine de la place, et chaque colonne d\'eau connaît ses deux rives', async () => {
    const { paquet } = await charger(nom), d = paquet.mats.find(m => m.nom === 'z-seine'), eau = paquet.mailles.filter(m => m.mat === 'z-seine'); expect(d).toBeTruthy();
    // T824 : la nappe du lieu, et au plus une par vue d'un voisin (`repli-…` du parent, `loin-<enfant>-…`), éteinte quand il est montré
    expect(eau.filter(m => !/^(loin|repli)-/.test(m.nom)).length).toBe(1); const vues = eau.map(m => m.nom).filter(n => /^(loin|repli)-/.test(n)), voisins = ZONES.filter(z => z.parent === nom).map(z => `loin-${z.nom}-seine`);
    expect(new Set(vues).size).toBe(vues.length); for (const v of vues) expect(['repli-seine', ...voisins]).toContain(v);
    expect(eauDuLieu(scene, d)).toBe(seine);
    for (const n of eau) {
      const g = new THREE.BufferGeometry(), p = n.att.position.a; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.att.uv.a), 2)); rives(g, true);
      const U = g.attributes.uv; for (let i = 0; i < U.count; i++) { const z = p[i * 3 + 2]; expect([U.getX(i), U.getY(i)]).toContain(z); expect(U.getY(i) - U.getX(i), `colonne ${p[i * 3]}`).toBeGreaterThan(25); expect(U.getY(i)).toBeGreaterThan(2); expect(p[i * 3]).toBeGreaterThan(330); }
      rives(g, false); expect(Math.max(...U.array)).toBe(0);
    }
  });
});
it('les autres eaux d\'un paquet restent celles des bassins', async () => {
  const { paquet } = await charger('louvre'), d = paquet.mats.find(m => m.nom === 'z-eau'); expect(d.base).toBe('eau-bassin'); expect(eauDuLieu(scene, d)).toBeNull();
});
it('l\'eau se ressemble nettement moins d\'un décalage à l\'autre que l\'ancienne trame', async () => {
  const { paquet } = await charger('arts'), ancienne = variante(bassin, paquet.mats.find(m => m.nom === 'z-seine'), new Map()), a = trame(ancienne), b = trame(seine);
  console.log('trame, ancienne puis nouvelle :', a.toFixed(3), b.toFixed(3));
  // mesuré le 29 déc. : 0,909 et 0,687 ; l'écart exigé vient du témoin, pas d'un seuil posé à la main
  expect(a).toBeGreaterThan(0.85); expect(b).toBeLessThan(a - 0.15);
});
it('devant la place l\'eau garde ses rides, ses lectures et sa teinte', () => {
  const { vertexShader: v, fragmentShader: f, uniforms: u } = seine;
  expect(EAU_EST.devant).toEqual([[0.021, 0.052], [0.047, 0.13]]); expect(v).toContain('w.xz * vec2( 0.021, 0.052 )'); expect(v).toContain('* vec2( 0.047, 0.130 )'); expect(v).toContain('vUv += vEst.x *');
  expect(f.match(/texture2D\(/g).length).toBe(3); expect(u.uDeep.value.getHex()).toBe(0x0b6d7c); expect(u.uShallow.value.getHex()).toBe(0x2aa5a4);
  // brun-vert sombre : le vert domine, le bleu est le plus faible
  const c = new THREE.Color(EAU_EST.eau); expect(c.g).toBeGreaterThan(c.r); expect(c.r).toBeGreaterThan(c.b);
});
