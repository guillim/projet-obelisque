// T743 : les vrais paquets, montés par le vrai moteur, avec les vraies matières du lointain (`buildLointain`) et le vrai ciel (`ciel`). Chaque dedans
// de métier à l'ombre prend la matière sans éclairage du lointain, avec son programme, et la rend en partant ; celui où entre le soleil garde la
// sienne. Seuls sont faux : la toile (grise), la carte des reflets et le ciel photo, qui demandent une carte graphique.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { brancherZones, etatZones, imageZones, pasZones, viserZones } from '../src/zones/zones';
import { BASE_DEDANS, CIEL_BAS } from '../src/zones/pres-lumiere';
import { LUM } from '../src/personnages/materiaux';
import { OSM_REF } from '@shared/map-data';
import { buildLointain } from '../src/lointain';
import { ciel, HAZE } from '../src/decor/ciel';
import { SH } from '../src/soleil';
import { autos } from './pres-auto.mjs';
import { comparer } from './lumiere-attendue.mjs';

vi.mock('three', async original => ({ ...await original(), PMREMGenerator: class { fromEquirectangular() { return { texture: {} }; } dispose() {} } }));
vi.mock('../src/decor/ciel-photo', () => ({ cielPhotoInit() {} }));
vi.mock('../src/decor/reflets-ciel', () => ({ creerReflets() {} }));

// une toile grise qui accepte tout
const image = (w, h) => ({ data: new Uint8ClampedArray(4 * w * h).fill(180) });
const ctx2d = () => new Proxy({}, { get: (_t, k) => (k === 'getImageData' ? (_x, _y, w, h) => image(w, h) : k === 'createImageData' ? image : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}) });
const toile = () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} });
// tout ce dont three.js tire un programme : chaque réglage de la matière (une texture ou un objet : présent ou non), et les attributs du maillage
const reglages = m => Object.fromEntries(Object.entries(m).filter(([k]) => !['uuid', 'name', 'userData', 'color', 'version', '_listeners'].includes(k) && typeof m[k] !== 'function').map(([k, v]) => [k, v !== null && typeof v === 'object' ? 'oui' : v]));
const programme = o => ({ ...reglages(o.material), cle: o.material.customProgramCacheKey().replace(/\|devant1?/, ''), espace: o.material.map.colorSpace, attributs: Object.keys(o.geometry.attributes).sort(), couleur: o.geometry.attributes.color.itemSize });

const texte = nom => readFileSync(new URL(`../public/zones/${nom}`, import.meta.url), 'utf8'), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(140), VERS = new THREE.Vector3(-0.793, 0.507, 0.336);
// toutes les devantures de métier, à une adresse près par lieu et par métier
const CAS = ZONES.flatMap((z, k) => (z.pres ?? []).filter(p => p.metier).map(p => ({ k, z, p, soleil: p.nx * VERS.x - p.ny * VERS.z > 0 })));
let t = 0, heure = 0, lointaines = [];
beforeAll(async () => {
  const noms = new Set(), cats = [...new Set(CAS.map(c => c.z))];
  for (const c of [...cats, ...cats.flatMap(z => z.pres.map(p => paquetPres(z.nom, p))), ...[...new Set(cats.flatMap(z => z.pres.flatMap(p => p.metier ?? [])))].map(paquetMetier)]) {
    const s = texte(nomPaquet(c)), q = lirePaquet(await decompresser(deBase64(s)), c, s.length); for (const m of q.mats) noms.add(m.base); for (const m of [...q.mailles, ...q.inst ?? []]) if (m.mat) noms.add(m.mat);
  }
  for (const n of noms) { const m = new THREE.MeshLambertMaterial(); m.name = n; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m), new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1)); }
  // les arbres de la place, que le Rond-Point reprend en copies (T1312) : sans eux le moteur refuse le lieu entier, et chaque boutique avec lui ; les mêmes que dans `zones-paquet.mjs`
  for (const n of ['t36-bois', 't36-bois-loin', 't250-voute', 't141-cartes', 't212-ecrans']) { const o = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial(), 1); o.name = n; scene.add(o); }
  scene.getObjectByName('t36-bois').userData.arbre = { pied: () => 1, carreau: () => new THREE.BufferGeometry(), massif: (m, x, y, hs, hx) => m.makeScale(hx, hs, hx).setPosition(x, 0, -y) };
  vi.stubGlobal('document', { createElement: toile });
  buildLointain(scene, SH, HAZE, OSM_REF.south.bankY, OSM_REF.south.farBankY); ciel({ scene, renderer: {}, maj: [] });
  // les matières du lointain qui prêtent leur programme : la ville et les toits de la rue Royale
  lointaines = ['lointain-ville', 'lointain-royale'].map(n => scene.getObjectByName(n));
  LUM.uSunDir.value.copy(VERS); LUM.uSky.value.setRGB(0.27, 0.33, 0.46); LUM.uGround.value.setRGB(0.32, 0.26, 0.18); LUM.uSun.value.setRGB(3.1, 2.5, 1.8);
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/', createElement: toile });
  vi.stubGlobal('fetch', async u => new Response(texte(u.split('/').pop()))); vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
  vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} });
}, 120000);
/** Une image du jeu, le joueur en (x, y) ; `peine` : la finesse est au minimum, les zones n'ont plus le droit de charger. */
async function image1(x, y, peine = false) {
  t += 1 / 60; pasZones(t, x, y, 0, 0, !peine, false, [], Infinity); camera.position.set(x, 2, -y); scene.updateMatrixWorld(); imageZones(false); await new Promise(r => setImmediate(r));
}
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('les deux matières du lointain font le même programme : carte, couleurs de sommet, brume, opaque, une face', () => {
  const [ville, toits] = lointaines.map(programme);
  expect(toits).toEqual(ville); expect(ville).toMatchObject({ cle: BASE_DEDANS, fog: true, vertexColors: true, map: 'oui', alphaMap: null, transparent: false, _alphaTest: 0, side: THREE.FrontSide, couleur: 3, attributs: ['color', 'position', 'uv'] });
});
it('le ciel du jeu a rempli la petite toile des reflets', () => { expect(CIEL_BAS.px).toHaveLength(3 * 64 * 32); expect(CIEL_BAS.px[0]).toBeGreaterThan(0); });
it('des salles à l\'ombre et une au soleil existent', () => { expect(CAS.some(c => c.soleil)).toBe(true); expect(CAS.filter(c => !c.soleil).length).toBeGreaterThan(1); });
/** Deux ou trois sommets de leur laiton prennent l'éclat du soleil : 15,6 mesurés à l'Hôtel Masséna, 18,2 chez Marionneau (B1477, T1053). */
const ECLATS = { marechal: 17, marionnette: 20 };
it.each(CAS.map(c => [`${c.z.nom} ${c.p.cle}`, c]))('%s', async (_n, { k, z, p }) => {
  const x = p.x + 4 * p.nx, y = p.y + 4 * p.ny, E = () => etatZones()[k];
  const P = () => E().pres.find(q => q.cle === p.cle);
  // d'un lieu à l'autre, le joueur repasse par la place : un lieu visé attend que celui d'avant, à deux pas et sans porte commune, se ferme (des Mathurins à Vignon, T1063)
  if (etatZones().some((e, j) => j !== k && e.etat !== 'repos')) { viserZones(-1, -1); for (let i = 0; i < 6000 && etatZones().some((e, j) => j !== k && e.etat !== 'repos'); i++) await image1(0, 0); }
  viserZones(k, -1); for (let i = 0; i < 6000 && !P().montree; i++) await image1(x, y);
  expect(E().pres.find(q => q.cle === p.cle)).toMatchObject({ montree: true, raison: '', appels: autos(z.nom).has(p.cle) ? 2 : 3 });      // T995 : posée toute seule, elle garde la glace de la simple : un appel de moins
  const s = texte(nomPaquet(paquetPres(z.nom, p))), q = lirePaquet(await decompresser(deBase64(s)), paquetPres(z.nom, p), s.length), miennes = []; scene.traverse(o => { if (o.isMesh && o.name.startsWith(`zone-${z.nom}-pres-${p.cle}-`)) miennes.push(o); });
  const dedans = miennes.filter(o => o.name.includes('dedans')), autres = miennes.filter(o => !o.name.includes('dedans')); expect(dedans).toHaveLength(1); expect(miennes).toHaveLength(q.mailles.length);
  const { geometry: g, material: m } = dedans[0], n = q.mailles.find(b => dedans[0].name.endsWith(b.nom)).att.normal.a;
  let faces = 0; for (let i = 0; i < n.length; i += 3) if (n[i] * VERS.x + n[i + 1] * VERS.y + n[i + 2] * VERS.z > 0) faces++;
  const soleil = faces * 2 > n.length / 3;
  if (soleil) { expect(m.isMeshBasicMaterial).toBeFalsy(); expect(g.attributes.normal).toBeDefined(); expect(g.attributes.color).toBeUndefined(); } else {
    // sans éclairage, avec le programme du lointain : mêmes réglages, mêmes attributs et mêmes formats que ses façades
    expect(m.isMeshBasicMaterial).toBe(true); expect(programme(dedans[0])).toEqual(programme(lointaines[0]));
    expect(g.attributes.color).toMatchObject({ normalized: false }); expect(g.attributes.color.array).toBeInstanceOf(Float32Array);
    // le masque dont sa lumière est tirée reste au métier, et compte dans sa mémoire avec l'atlas et les modèles
    const c = paquetMetier(z.pres.find(a => a.cle === p.cle).metier), sm = texte(nomPaquet(c)), qm = lirePaquet(await decompresser(deBase64(sm)), c, sm.length), masque = qm.tex.filter(a => a.c === 4);
    expect(masque).toHaveLength(1); expect(P().metier.masque).toBe(4 * masque[0].l * masque[0].h); expect(P().metier.plans).toBeGreaterThan(0);
    const modeles = qm.mailles.reduce((s0, o) => s0 + Object.values(o.att).reduce((n0, a) => n0 + a.a.byteLength, o.idx.byteLength), 0);
    expect(P().metier.octets).toBeGreaterThanOrEqual(qm.gpu + modeles + P().metier.masque);
    // mat : sous 12 partout ; deux boutiques nommées (`ECLATS`) passent au-dessus, sur leur laiton seulement (bleu du masque)
    const uv = g.attributes.uv.array, laiton = i => masque[0].data[4 * (Math.min(masque[0].h - 1, Math.floor(uv[2 * i + 1] * masque[0].h)) * masque[0].l + Math.min(masque[0].l - 1, Math.floor(uv[2 * i] * masque[0].l))) + 2] > 5;
    expect(g.attributes.color.array.every((v, i) => v > 0 && v < (ECLATS[p.cle] && laiton(Math.floor(i / 3)) ? ECLATS[p.cle] : 12))).toBe(true); const sh = { uniforms: {}, fragmentShader: '', vertexShader: '' }; m.onBeforeCompile(sh, null); expect(Math.min(...sh.uniforms.uVoile.value)).toBeGreaterThan(0);
    // la clarté de la salle, contre un calcul fait à part : la toile grise (180) fait un ciel uni
    const L = { ciel: [0.27, 0.33, 0.46], sol: [0.32, 0.26, 0.18], soleil: [3.1, 2.5, 1.8], vers: VERS.toArray(), env: scene.environmentIntensity }, gris = ((180 / 255 + 0.055) / 1.055) ** 2.4; expect(L.env).toBeGreaterThan(0.1);
    const A = comparer(q.mailles.find(b => dedans[0].name.endsWith(b.nom)), masque[0], p, L, [gris, gris, gris], () => true, (i, c0) => g.attributes.color.array[3 * i + c0]); expect(A.lus).toBeGreaterThan(300); expect(A.pire).toBeLessThan(0.02);
    A.voile.forEach(([bas, haut], c0) => { expect(sh.uniforms.uVoile.value[c0]).toBeGreaterThan(bas * 0.95); expect(sh.uniforms.uVoile.value[c0]).toBeLessThan(haut * 1.05); });
  }
  if (!autos(z.nom).has(p.cle)) for (const o of autres) expect(o.geometry.attributes.color, o.name).toBeUndefined();      // le châssis d'une pose automatique porte les siennes, livrées avec lui (T995)
  // au loin, la devanture est rendue, et sa matière avec elle (une de plus gardée à chaque arrivée, sinon)
  let rendue = false; m.addEventListener('dispose', () => { rendue = true; });
  for (let i = 0; i < 600 && P().etat !== 'repos'; i++) await image1(x + 100 * p.nx, y + 100 * p.ny);
  // la matière éclairée d'une salle au soleil est celle du métier : elle reste avec lui
  expect(P().etat).toBe('repos'); expect(rendue).toBe(!soleil);
}, 60000);
it('un téléphone qui peine : chaque métier rendu ne garde ni masque, ni plans, ni mémoire', async () => {
  const metiers = () => etatZones().flatMap(z => z.pres.flatMap(p => p.metier ?? []));
  expect(metiers().some(m => m.masque > 0 && m.plans > 0 && m.octets > 0)).toBe(true);
  for (let i = 0; i < 60 * (PRES.PEINE + 5); i++) await image1(0, 0, true);
  for (const m of metiers()) expect(m, m.nom).toMatchObject({ octets: 0, pret: false, gens: 0, plans: 0, masque: 0 });
}, 60000);
