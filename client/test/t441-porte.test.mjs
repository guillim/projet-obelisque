// T441 : aucune issue d'un chargement ne laisse une porte fermée pour de bon (docs/domaines/zones.md). Vrai moteur, catalogue d'essai
// place → royale → essai-a ; le réseau, le décodeur d'images et le cache sont tenus par l'essai, les minuteries suivent l'horloge du jeu.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../shared/lieux', async original => { const { ESSAIS } = await import('./chaine-essai.mjs'); return { LIEUX: [...(await original()).LIEUX.filter(z => !z.parent), ...ESSAIS] }; });
import { ESSAI_A, ESSAI_B, paquetEssai } from './chaine-essai.mjs';
import { stepClosures } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';
import { brancherZones, etatZones, imageZones, pasZones } from '../src/zones/zones';

const DT = 1 / 60, IMAGES = 3, ecoutes = {}, page = { baseURI: 'http://essai/', hidden: false, addEventListener: (n, f) => { ecoutes[n] = f; } };
const bons = Object.fromEntries([[ZONES[0], [ESSAI_A]], [ZONES[1], []], [ESSAI_A, [ESSAI_B]], [ESSAI_B, []]].map(([z, e]) => [z.nom, paquetEssai(z, e, 'vcFlatP', IMAGES)]));
/** Ce que l'essai retient : `reseau(nom)` rend la réponse, `image()` attend avant de décoder, `ranger()` avant d'écrire au cache. */
const H = {};
const S = { demandes: [], ouvertes: 0, fermees: 0, geometries: 0, textures: 0, cache: new Map() };
let t = 5000, sauts = 0;
const E = nom => etatZones().find(z => z.nom === nom), etat = nom => E(nom).etat;
const nomDe = u => u.split('/').pop().replace(/-v\d+\.txt$/, '');
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', page);
  vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => { await H.image(); S.ouvertes++; let la = true; return { width: 4, height: 4, close() { if (la) { la = false; S.fermees++; } } }; });
  vi.stubGlobal('fetch', async (u, o) => { const nom = nomDe(u); S.demandes.push(nom);
    return Promise.race([H.reseau(nom), new Promise((_, non) => o.signal.addEventListener('abort', () => non(new DOMException('coupé', 'AbortError'))))]); });
  vi.stubGlobal('caches', { keys: async () => [...S.cache.keys()], delete: async k => S.cache.delete(k),
    open: async k => ({ match: async () => (S.cache.has(k) ? new Response(S.cache.get(k)) : undefined), put: async (_, r) => { await H.ranger(); S.cache.set(k, await r.text()); } }) });
  const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  const jeter = THREE.BufferGeometry.prototype.dispose, poser = THREE.BufferGeometry.prototype.setIndex;
  vi.spyOn(THREE.BufferGeometry.prototype, 'setIndex').mockImplementation(function (i) { S.geometries++; return poser.call(this, i); });
  vi.spyOn(THREE.BufferGeometry.prototype, 'dispose').mockImplementation(function () { S.geometries--; return jeter.call(this); });
  const vider = THREE.Texture.prototype.dispose; vi.spyOn(THREE.Texture.prototype, 'dispose').mockImplementation(function () { S.textures--; return vider.call(this); });
  brancherZones({ scene, renderer: { initTexture() { S.textures++; H.envoi(); }, compileAsync: async () => {} }, camera: new THREE.PerspectiveCamera(), veille() {} });
});
afterAll(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
/** `s` secondes de jeu en (x, y) ; s'arrête dès que `fini` rend vrai et rend le temps passé. */
async function jouer(s, x, y, fini = () => false, ferme = false) {
  for (let i = 0; i < s / DT; i++) {
    t += DT; pasZones(t, x, y, 0, 0, !ferme, ferme, 0); imageZones(false); stepClosures([], DT); vi.advanceTimersByTime(DT * 1000);
    if (i % 6 === 0) for (let k = 0; k < 3; k++) await new Promise(r => setImmediate(r));
    if (fini()) return i * DT;
  }
  return s;
}
/** La page passe en arrière-plan : le jeu s'arrête, les minuteries et l'horloge du téléphone avancent. */
async function absence(s) { page.hidden = true; ecoutes.visibilitychange?.(); vi.advanceTimersByTime(s * 1000); t += s; await new Promise(r => setImmediate(r)); page.hidden = false; ecoutes.visibilitychange?.(); }
const attendre = s => new Promise(r => setTimeout(r, s * 1000)), PORTE = [5, 150], ouverte = nom => () => etat(nom) === 'ouverte' || etat(nom) === 'dedans';
const bon = async nom => new Response(bons[nom]);
beforeEach(async () => {
  Object.assign(H, { reseau: bon, image: async () => {}, ranger: async () => {}, envoi() {} });
  await jouer(0.2, -60, -100, undefined, true); await jouer(200, -60, -100); S.cache.clear(); S.demandes.length = 0;
  expect(etatZones().map(z => z.etat)).toEqual(['repos', 'repos', 'repos', 'repos', 'repos']);
  S.ouvertes = S.fermees = 0; sauts = S.geometries;
});
/** Tout ce qui a été décodé ou monté est rendu une fois la zone fermée. */
async function rienNeFuit() { await jouer(0.2, -60, -100, undefined, true); await jouer(60, -60, -100); expect([S.ouvertes - S.fermees, S.geometries - sauts, S.textures]).toEqual([0, 0, 0]); }

describe('un chargement finit toujours', () => {
  it('une image qui se décode en 21 s : échec, puis la porte s\'ouvre au nouvel essai', async () => {
    let n = 0; H.image = () => (n++ === 1 ? attendre(21) : undefined);
    expect(await jouer(90, ...PORTE, ouverte('royale'))).toBeLessThan(60); await rienNeFuit();
  }, 60000);
  it('un décodage lent mais qui avance (3 images de 9 s) n\'est pas un échec', async () => {
    H.image = () => attendre(9); expect(await jouer(60, ...PORTE, ouverte('royale'))).toBeLessThan(35); expect([S.demandes.length, E('royale').echecs]).toEqual([1, 0]);
  }, 60000);
  it('une image qui ne répond jamais, puis répond trop tard : nouvel essai, rien ne se mélange, rien ne reste', async () => {
    let rendre; const attente = new Promise(r => { rendre = r; }); let n = 0; H.image = () => (n++ === 1 ? attente : undefined);
    await jouer(22, ...PORTE); expect(etat('royale')).toBe('echec'); H.image = async () => {};
    expect(await jouer(60, ...PORTE, ouverte('royale'))).toBeLessThan(40); rendre(); await jouer(2, ...PORTE); expect(ouverte('royale')()).toBe(true);
    await rienNeFuit();
  }, 60000);
  it('une image illisible après d\'autres : celles déjà décodées sont rendues', async () => {
    let n = 0; H.image = async () => { if (n++ === 2) throw new Error('illisible'); };
    await jouer(1, ...PORTE); expect(etat('royale')).toBe('echec'); expect(S.ouvertes).toBe(2); await jouer(0.2, ...PORTE); expect(S.fermees).toBe(2);
  }, 60000);
  it('abandon pendant l\'écriture au cache, puis retour : le vieux paquet ne revient pas dans le nouveau chargement', async () => {
    let rendre; const attente = new Promise(r => { rendre = r; }); H.ranger = () => attente;
    await jouer(0.05, ...PORTE); await jouer(0.05, ...PORTE, undefined, true); H.ranger = async () => {}; let n = 0; H.image = () => (n++ === 0 ? attendre(3) : undefined);
    await jouer(0.2, ...PORTE); rendre(); await jouer(1, ...PORTE); expect(['charge', 'repos']).toContain(etat('royale'));
    expect(await jouer(10, ...PORTE, ouverte('royale'))).toBeLessThan(5); await rienNeFuit();
  }, 60000);
  it('une exception pendant le chantier : échec, tout est rendu, puis la zone s\'ouvre', async () => {
    let n = 0; H.envoi = () => { if (n++ === 1) throw new Error('mémoire'); };
    await jouer(2, ...PORTE); expect(etat('royale')).toBe('echec'); expect(S.ouvertes - S.fermees).toBe(0);
    expect(await jouer(60, ...PORTE, ouverte('royale'))).toBeLessThan(31); await rienNeFuit();
  }, 60000);
  it('un cache abîmé est jeté : le nouvel essai repart du réseau', async () => {
    S.cache.set(`obelisque-zones-${nomPaquet(ZONES[0])}`, 'abîmé'); await jouer(1, ...PORTE); expect([etat('royale'), S.demandes.length]).toEqual(['echec', 0]);
    expect(await jouer(60, ...PORTE, ouverte('royale'))).toBeLessThan(31);
  }, 60000);
  it('réseau lent : 40 s de transfert qui avance aboutissent ; un transfert qui s\'arrête échoue en 20 s', async () => {
    const goutte = (total, stop = Infinity) => async nom => { const o = new TextEncoder().encode(bons[nom]); let i = 0; const P = Math.ceil(o.length / total);
      return new Response(new ReadableStream({ async pull(c) { if (i >= stop) return new Promise(() => {}); await attendre(1); c.enqueue(o.subarray(i * P, ++i * P)); if (i >= total) c.close(); } })); };
    H.reseau = goutte(40); const d = await jouer(60, ...PORTE, ouverte('royale')); expect(d).toBeGreaterThan(38); expect(d).toBeLessThan(45); expect(S.demandes.length).toBe(1);
    await jouer(0.2, -60, -100, undefined, true); S.cache.clear();
    H.reseau = goutte(40, 3); const e = await jouer(60, ...PORTE, () => etat('royale') === 'echec'); expect(e).toBeGreaterThan(20); expect(e).toBeLessThan(26);
    H.reseau = bon; expect(await jouer(60, ...PORTE, ouverte('royale'))).toBeLessThan(31);
  }, 60000);
  it('trois échecs : les essais s\'espacent, ils ne cessent pas', async () => {
    H.reseau = async () => new Response('', { status: 503 }); await jouer(100, ...PORTE); expect(S.demandes.length).toBe(3);
    await jouer(50, ...PORTE); expect(S.demandes.length).toBe(3); H.reseau = bon; expect(await jouer(200, ...PORTE, ouverte('royale'))).toBeLessThan(150); expect(S.demandes.length).toBe(4);
  }, 60000);
});

describe('page en arrière-plan', () => {
  it('dix minutes d\'absence en plein décodage ne comptent pas comme une lenteur', async () => {
    H.image = () => attendre(2); await jouer(1, ...PORTE); let rendre; const attente = new Promise(r => { rendre = r; }); H.image = () => attente;
    await absence(600); await jouer(5, ...PORTE); expect(etat('royale')).toBe('charge'); rendre();
    expect(await jouer(10, ...PORTE, ouverte('royale'))).toBeLessThan(3); expect([E('royale').echecs, S.demandes.length]).toEqual([0, 1]);
  }, 60000);
  it('un transfert coupé par l\'absence repart tout de suite, sans compter d\'échec', async () => {
    let casser; H.reseau = () => new Promise((_, non) => { casser = non; }); await jouer(1, ...PORTE); await absence(600); H.reseau = bon; casser(new TypeError('Load failed'));
    expect(await jouer(10, ...PORTE, ouverte('royale'))).toBeLessThan(3); expect([E('royale').echecs, S.demandes.length]).toEqual([0, 2]);
    await rienNeFuit();
  }, 60000);
});

describe('rebrousser chemin', () => {
  const entrer = async () => { await jouer(20, ...PORTE, ouverte('royale')); await jouer(2, 5, 300); await jouer(2, 5, 500); };
  it('le chargement de la suivante, resté derrière, cède à la porte vers laquelle je vais', async () => {
    await entrer(); H.reseau = nom => (nom === 'essai-a' ? new Promise(() => {}) : bon(nom));
    await jouer(2, 5, 620); expect(etat('essai-a')).toBe('charge'); await jouer(1, 5, 500); expect(etat('essai-a')).toBe('charge');
    await jouer(2, 5, 230); await jouer(2, 40, 130); expect(await jouer(10, 60, 0, ouverte('tuileries'))).toBeLessThan(3);
    expect([etat('essai-a'), E('essai-a').echecs]).toEqual(['repos', 0]); H.reseau = bon;
    // et la suite s'ouvre toujours, une fois revenu
    expect(await jouer(10, ...PORTE, ouverte('royale'))).toBeLessThan(3); await jouer(2, 5, 300); expect(await jouer(10, 5, 620, ouverte('essai-a'))).toBeLessThan(3); await rienNeFuit();
  }, 60000);
  it('au fond d\'essai-a : parti vers essai-b sans fin, le retour vers royale charge aussitôt', async () => {
    await entrer(); await jouer(6, 5, 620); await jouer(2, 0, 700); await jouer(2, 0, 830); await jouer(0.2, 0, 830);
    H.reseau = nom => (nom === 'essai-b' ? new Promise(() => {}) : bon(nom)); await jouer(1, 0, 920); expect([etat('essai-b'), etat('royale')]).toEqual(['charge', 'repos']);
    expect(await jouer(10, 0, 700, ouverte('royale'))).toBeLessThan(3); expect([etat('essai-b'), E('essai-b').echecs]).toEqual(['repos', 0]);
  }, 60000);
});
