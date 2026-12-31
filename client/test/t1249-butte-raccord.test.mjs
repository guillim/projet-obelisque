// T1249 : la Butte dans le jeu, par le vrai moteur, le vrai catalogue et le vrai paquet : on y saute depuis la carte et l'on en revient ; un serveur
// de niveau 25 la garde fermée ; les cabines et le manège suivent l'heure commune, et plus rien ne tourne quand le lieu n'est pas affiché.
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ net: { online: false, zones: false, niveauZones: 0 }, monde: {}, heures: 0 }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/decor/portail', () => ({ animerGrille() {}, animerPont() {} }));
vi.mock('../src/jeu/place-loin', () => ({ inscrirePlaceLoin() {}, imagePlaceLoin() {} }));
vi.mock('../src/jeu/monde', () => ({ get scene() { return M.monde.scene; }, get camera() { return M.monde.camera; }, renderer: { initTexture() {}, compileAsync: async () => {} } }));
vi.mock('../src/jeu/horloge', () => ({ heureCommune: () => (M.heures++, M.monde.t) }));
// la place d'essai n'a ni les arbres ni les gens du jeu : ces copies-là ne sont pas l'objet de cet essai
vi.mock('../src/zones/inst', async original => { const v = await original(); return { ...v, monterCopies: (scene, zone, inst, ...r) => v.monterCopies(scene, zone, inst.filter(d => M.garder(d.nom)), ...r) }; });

const PLACE = { x: 5, y: 20 }, OUVERT = () => [1, 1, 1, 1, 1, 1, 1, 1];
async function monter(garder = n => n === 'cabines' || n === 'manege') {
  vi.resetModules(); M.garder = garder; M.heures = 0; Object.assign(M.net, { online: false, zones: false, niveauZones: 0 }); M.monde.t = 1_000_000;
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const T = await import('three'), { place } = await import('./zones-paquet.mjs'), scene = M.monde.scene = place(); M.monde.camera = new T.PerspectiveCamera();
  const banc = new T.Mesh(new T.BoxGeometry(4, 3, 4), new T.MeshBasicMaterial()); banc.name = 'banc-de-la-place'; banc.position.set(0, 0, -40); scene.add(banc); scene.updateMatrixWorld(true);
  const Z = await import('@shared/zones'), W = await import('@shared/world'), P = await import('@shared/proto'), jeu = await import('../src/jeu/zones');
  const cat = Z.ZONES.find(z => z.nom === 'butte'), demandes = [], pack = fs.readFileSync(new URL(`../public/zones/${Z.nomPaquet(cat)}`, import.meta.url), 'utf8');
  vi.stubGlobal('fetch', async u => { const f = u.split('/').pop(); demandes.push(f); return f === Z.nomPaquet(cat) ? new Response(pack) : new Response('', { status: 404 }); });
  vi.stubGlobal('DecompressionStream', undefined); vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
  // chaque matière que le paquet emprunte au jeu, sous son nom : la page, elle, les a toutes (`lieu.mjs` le contrôle)
  const { deBase64, decompresser, lirePaquet } = await import('../src/zones/paquet'), q = lirePaquet(await decompresser(deBase64(pack)), cat, pack.length);
  for (const n of new Set([...q.mats.map(d => d.base), ...[...q.mailles, ...q.inst].map(d => d.mat)])) if (n && !q.mats.some(d => d.nom === n)) { const mat = new T.MeshLambertMaterial(); mat.name = n; scene.add(new T.Mesh(new T.BufferGeometry(), mat), new T.InstancedMesh(new T.BufferGeometry(), mat, 1)); }
  let t = 0, heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.05, t * 1000)));
  const image = async () => { t += 1 / 60; scene.updateMatrixWorld(); jeu.imageDesZones(true, false, false); await new Promise(r => setImmediate(r)); };
  const tenir = async (p, n = 30) => { for (let i = 0; i < n; i++) { M.monde.camera.position.set(p.x, 2, -p.y); jeu.stepZones({ x: p.x, y: p.y, vx: 0, vy: 0 }, t, OUVERT); await image(); } };
  const sauter = async (vers, de) => { const panne = await jeu.allerZones(vers.x, vers.y, de, image); jeu.lacherCible(); if (!panne) await tenir(vers); return panne; };
  const maille = nom => { let m = null; scene.traverse(o => { if (o.name === `zone-butte-${nom}`) m = o; }); return m; };
  jeu.imageDesZones(true, false, false);
  return { Z, W, P, jeu, place: () => M.monde.camera.layers.test(banc.layers) && banc.visible, cat, demandes: () => demandes.filter(f => f.startsWith('butte')).length, etat: () => jeu.etatZones().find(z => z.nom === 'butte').etat, ouvert: () => Z.zoneOuverte('butte'), tenir, sauter, maille, ici: { x: cat.x - 3 * cat.nx, y: cat.y - 3 * cat.ny } };
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const poses = m => Array.from(m.instanceMatrix.array);

describe('T1249 : la Butte dans le jeu', () => {
  it('trois allers-retours depuis la place, en ligne au niveau du jeu : ouverte là-bas, sur son relief ; au retour rien ne reste', async () => {
    const m = await monter(); Object.assign(M.net, { online: true, zones: true, niveauZones: m.P.ZONES_PROTO }); await m.tenir(PLACE); const fixes = m.W.STATICS.length;
    // au bas de la place, au milieu du square, sur le parvis : partout la Butte est ouverte et la place hors de l'image
    for (const [ou, bas, haut] of [[m.ici, 0, 6], [{ x: 507.97, y: 2678.84 }, 15, 40], [{ x: 442.48, y: 2763.36 }, 48, 56]]) {
      expect(m.place()).toBe(true); expect(await m.sauter(ou, PLACE)).toBeNull(); expect([m.ouvert(), m.etat() !== 'repos', m.place()]).toEqual([true, true, false]); const z = m.W.groundAt(ou.x, ou.y); expect(z).toBeGreaterThan(bas); expect(z).toBeLessThan(haut); expect(m.W.STATICS.length).toBeGreaterThan(fixes + 300);
      expect(await m.sauter(PLACE, ou)).toBeNull(); expect([m.ouvert(), m.etat(), m.W.STATICS.length, m.maille('cabines')]).toEqual([false, 'repos', fixes, null]);
    }
  }, 90_000);
  it('serveur de niveau 25 : le saut est refusé avant toute demande, je reste où je suis, et la place se tient ; à 26 il réussit', async () => {
    const m = await monter(); expect([m.cat.proto, m.P.ZONES_PROTO >= 26]).toEqual([26, true]); await m.tenir(PLACE); const fixes = m.W.STATICS.length;
    Object.assign(M.net, { online: true, zones: true, niveauZones: 25 });
    expect(await m.sauter(m.ici, PLACE)).toMatchObject({ quoi: 'serveur' }); await m.tenir(PLACE, 60);
    // même tenu là-bas (un joueur qui y était quand le serveur a changé), rien ne se charge
    await m.tenir(m.ici, 60); expect([m.ouvert(), m.etat(), m.demandes(), m.W.STATICS.length]).toEqual([false, 'repos', 0, fixes]);
    M.net.niveauZones = 26; expect(await m.sauter(m.ici, PLACE)).toBeNull(); expect(m.ouvert()).toBe(true);
  }, 60_000);
  it('les cabines et le manège suivent l\'heure commune, une lecture par image ; rien n\'est lu avant l\'arrivée ni après le départ', async () => {
    const m = await monter(); await m.tenir(PLACE); expect(M.heures).toBe(0);
    await m.sauter(m.ici, PLACE); const c = m.maille('cabines'), g = m.maille('manege'); expect([c.count, g.count]).toEqual([2, 1]);
    const lus = M.heures; await m.tenir(m.ici, 10); expect(M.heures - lus).toBe(10);
    const a = poses(c), b = poses(g); await m.tenir(m.ici, 5); expect([poses(c), poses(g)]).toEqual([a, b]);
    // le cycle entier : chaque cabine monte et redescend, à contresens, et le manège tourne
    let bas = 1e9, haut = -1e9; for (let k = 0; k < 60; k++) { M.monde.t += 5; await m.tenir(m.ici, 1); const q = poses(c); bas = Math.min(bas, q[13]); haut = Math.max(haut, q[13]); expect(q[13] + q[29]).toBeCloseTo(a[13] + a[29], 1); }
    expect(haut - bas).toBeGreaterThan(31.5); expect(haut - bas).toBeLessThan(32.4); expect(poses(g)).not.toEqual(b);
    await m.sauter(PLACE, m.ici); const n = M.heures; await m.tenir(PLACE, 20); expect(M.heures).toBe(n);
  }, 60_000);
  it('témoin : sans les deux maillages, l\'heure n\'est jamais lue', async () => {
    const m = await monter(n => n === 'cabines'); await m.sauter(m.ici, PLACE); expect([m.ouvert(), M.heures]).toEqual([true, 0]);
  }, 60_000);
});
