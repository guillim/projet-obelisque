// T1241 : un lieu « sans rue » (docs/lieux/moteur.md), à 2 850 m de la place, joint par la seule téléportation depuis la carte : le vrai moteur,
// le vrai saut, le vrai catalogue (ses lieux reliés) plus un lieu factice, avec un relief. Le témoin est le même lieu sans la marque.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defautsChaine } from './lieu/chaine.mjs';

const M = vi.hoisted(() => {
  const x = 445, y = 2809, FACTICE = { nom: 'factice', version: 1, octetsMax: 2097152, sansRue: true, fermeture: 'aucune', porte: -2, proto: 3, x, y: y - 74, nx: 0, ny: 1,
    aire: [[x, y, 60, 80]], remplace: [], carte: { noms: [['Lieu factice', x, y]] } };
  // le même, relié à la place comme l'était jusqu'ici tout lieu sans parent
  const { sansRue: _, ...TEMOIN } = { ...FACTICE, fermeture: 'grille', porte: -1 };
  return { FACTICE, TEMOIN, marque: true, net: { online: false, zones: false, niveauZones: 0 }, monde: {} };
});
const { FACTICE, TEMOIN } = M, { nom: NOM, aire: [[X, Y]] } = FACTICE;
// lu à chaque démarrage : la fabrique d'un `vi.mock` ne tourne qu'une fois, `resetModules` ne la refait pas
vi.mock('../../shared/lieux', async original => { const { LIEUX } = await original(); return { get LIEUX() { return [...LIEUX.filter(z => !z.sansRue), M.marque ? M.FACTICE : M.TEMOIN]; } }; });
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/decor/portail', () => ({ animerGrille() {}, animerPont() {} }));
vi.mock('../src/jeu/place-loin', () => ({ inscrirePlaceLoin() {}, imagePlaceLoin() {} }));
vi.mock('../src/jeu/monde', () => ({ get scene() { return M.monde.scene; }, get camera() { return M.monde.camera; }, renderer: { initTexture() {}, compileAsync: async () => {} } }));

/** Une grille de 9 × 11 sommets sur l'aire, qui monte de 4 m par rangée. */
const RELIEF = { x0: X - 60, y0: Y - 80, pas: 16, nx: 9, ny: 11, cap: 0, z: Array.from({ length: 99 }, (_, i) => 400 * Math.floor(i / 9)) };
const ICI = { x: X, y: Y }, PLACE = { x: 5, y: 20 }, OUVERT = () => [1, 1, 1, 1, 1, 1, 1, 1];

/** Le jeu tel qu'il démarre, avec ou sans la marque. */
async function monter(marque = true) {
  vi.resetModules(); M.marque = marque;
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const T = await import('three'), { place } = await import('./zones-paquet.mjs'), { paquetEssai, retoucher } = await import('./chaine-essai.mjs');
  const scene = M.monde.scene = place(); M.monde.camera = new T.PerspectiveCamera();
  const banc = new T.Mesh(new T.BoxGeometry(4, 3, 4), new T.MeshBasicMaterial()); banc.name = 'banc-de-la-place'; banc.position.set(0, 0, -40); scene.add(banc); scene.updateMatrixWorld(true);
  const Z = await import('@shared/zones'), W = await import('@shared/world'), R = await import('@shared/relief'), jeu = await import('../src/jeu/zones');
  const cat = Z.ZONES.find(z => z.nom === NOM), demandes = [];
  const pack = retoucher(paquetEssai(cat), d => { d.sim.relief = RELIEF; d.sim.solides = [[X + 20, Y, 2, 2, 5]]; });
  vi.stubGlobal('fetch', async u => { const f = u.split('/').pop(); demandes.push(f); return f === Z.nomPaquet(cat) ? new Response(pack) : new Response('', { status: 404 }); });
  vi.stubGlobal('DecompressionStream', undefined);
  // l'heure est comptée, jamais mesurée : une image avance d'un soixantième, chaque lecture coûte un peu
  let t = 0, heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.05, t * 1000)));
  const image = async () => { t += 1 / 60; scene.updateMatrixWorld(); jeu.imageDesZones(true, false, false); await new Promise(r => setImmediate(r)); };
  const ouvert = () => Z.zoneOuverte(NOM), etat = () => jeu.etatZones().find(z => z.nom === NOM).etat;
  /** Le joueur se tient en `p` (la caméra avec lui) pendant n images. */
  const tenir = async (p, n = 30) => { for (let i = 0; i < n; i++) { M.monde.camera.position.set(p.x, 2, -p.y); jeu.stepZones({ x: p.x, y: p.y, vx: 0, vy: 0 }, t, OUVERT); await image(); } };
  const sauter = async (vers, de) => { const panne = await jeu.allerZones(vers.x, vers.y, de, image); jeu.lacherCible(); await tenir(vers); return panne; };
  const compte = () => ({ aires: Z.AIRES.length, voitures: Z.AIRES_V.length, trottoirs: Z.TROTTOIRS?.length, fixes: W.STATICS.length, solides: W.SOLIDS.length, reliefs: R.RELIEFS.length, objets: (() => { let n = 0; scene.traverse(() => { n++; }); return n; })() });
  const dessine = o => { const c = M.monde.camera; return c.layers.test(o.layers) && o.visible; };
  jeu.imageDesZones(true, false, false);
  return { Z, W, R, jeu, scene, banc, demandes: () => demandes.filter(f => f.startsWith(NOM)).length, image, ouvert, etat, tenir, sauter, compte, dessine };
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('un lieu sans rue, par le vrai moteur', () => {
  it('dix allers-retours depuis la place : ouvert là-bas, la place hors de l\'image ; au retour, rien ne reste', async () => {
    const m = await monter(); await m.tenir(PLACE); const avant = m.compte(), sol = m.W.groundAt(0, 0);
    expect(m.dessine(m.banc)).toBe(true);
    for (let i = 0; i < 10; i++) {
      expect(await m.sauter(ICI, PLACE), `aller ${i}`).toBeNull();
      expect([m.ouvert(), m.etat(), m.dessine(m.banc), m.R.RELIEFS.length], `aller ${i}`).toEqual([true, 'dedans', false, 1]);
      expect(m.W.groundAt(X, Y)).toBeCloseTo(20, 1); expect(m.compte().aires).toBe(avant.aires + 1); expect(m.compte().solides).toBeGreaterThan(avant.solides);
      expect(await m.sauter(PLACE, ICI), `retour ${i}`).toBeNull();
      expect([m.ouvert(), m.etat(), m.dessine(m.banc)], `retour ${i}`).toEqual([false, 'repos', true]);
      expect(m.compte(), `retour ${i}`).toEqual(avant); expect(m.W.groundAt(0, 0)).toBe(sol);
    }
  }, 60_000);
  it('témoin : sans la marque, la place reste dessinée là-bas', async () => {
    const m = await monter(false); await m.tenir(PLACE);
    expect(await m.sauter(ICI, PLACE)).toBeNull(); expect(m.ouvert()).toBe(true); expect(m.dessine(m.banc)).toBe(true);
  }, 60_000);
  // 26 m devant son point, là où un lieu relié charge
  const DEVANT = { x: X, y: Y - 100 };
  it('jamais demandé à l\'approche, si près que l\'on passe ; témoin : sans la marque, il se charge', async () => {
    const m = await monter(); for (const p of [PLACE, { x: 0, y: 125 }, DEVANT]) await m.tenir(p, 60);
    expect([m.demandes(), m.etat()]).toEqual([0, 'repos']);
    vi.restoreAllMocks();
    const n = await monter(false); await n.tenir(DEVANT, 60); expect(n.demandes()).toBe(1);
  }, 60_000);
  it('à la reprise, si le joueur y était : il s\'ouvre avant le départ, la place absente de l\'image', async () => {
    const m = await monter(); await m.jeu.chargerZonesDe(X, Y, () => true, () => false, m.image);
    expect(m.ouvert()).toBe(true); await m.tenir(ICI); expect([m.ouvert(), m.dessine(m.banc)]).toEqual([true, false]);
  }, 60_000);
  it('aucune porte n\'y mène, d\'où que l\'on soit ; les lieux reliés gardent leurs rangs de portes', async () => {
    const { Z } = await monter(), k = Z.ZONES.length - 1;
    expect(Z.ZONES[k].nom).toBe(NOM); expect(Z.PORTES[k].a).toBe(-2); expect(Z.PARENT[k]).toBe(-1); expect(Z.NIVEAU[k]).toBe(2);
    for (let i = -1; i < k; i++) expect(Z.porteEntre(i, k)).toBe(-1);
    Z.ZONES.slice(0, k).forEach((z, i) => expect([Z.PORTES[i].a, Z.PORTES[i].b], z.nom).toEqual([Z.PARENT[i], i]));
  }, 60_000);
});

describe('la grille des marcheurs, si loin', () => {
  it('une liste commune pour toutes les cases vides ; ailleurs, tout obstacle à portée y est, dans l\'ordre', async () => {
    const { Z, W } = await monter(), solides = [];
    for (let i = -5; i <= 5; i++) for (let j = -6; j <= 6; j++) solides.push({ kind: 'box', x: X + 11 * i, y: Y + 12 * j, hw: 1 + (i & 1), hh: 0.6, tag: 'zone-mur', z: 5 });
    W.ouvrirZone({ nom: NOM, aire: FACTICE.aire.map(Z.boiteAire), solides, trottoirs: [] }, -2);
    // entre la place et le lieu : rien qu'à lui, donc une seule liste, celle des lisses de la place
    const vide = W.fixesPres(X, 1000); expect(W.fixesPres(0, 1500)).toBe(vide); expect(vide.length).toBeGreaterThan(0);
    for (const i of vide) expect(W.STATICS[i].tag).toBe('ouv-lisse');
    let vus = 0; const portee = W.STATICS.map(s => (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)));
    const essayer = (x, y) => { const l = W.fixesPres(x, y); for (const i of vide) expect(l.includes(i)).toBe(true); for (let k = 1; k < l.length; k++) expect(l[k]).toBeGreaterThan(l[k - 1]);
      W.STATICS.forEach((o, i) => { if (Math.abs(o.x - x) > portee[i] + 1 || Math.abs(o.y - y) > portee[i] + 1 || W.staticGap(o, x, y) > 0.5) return; vus++; expect(l.includes(i), `${o.tag} en ${x} ; ${y}`).toBe(true); }); };
    for (let k = 0; k < 40; k++) for (let j = 0; j < 40; j++) { essayer(X - 58 + 2.9 * k, Y - 78 + 3.9 * j); essayer(-105 + 5.3 * k, -90 + 4.7 * j); }
    expect(vus).toBeGreaterThan(100); W.fermerZone(NOM, -2);
  }, 60_000);
});

describe('la carte', () => {
  it('appui long sur le lieu, puis sur la place : le but est là où le doigt se pose, et la vue d\'ouverture reste celle des lieux reliés', async () => {
    const { Z } = await monter(), P = await import('../src/jeu/carte-plan'), S = await import('../src/jeu/teleport-plan'), L = P.lieux(Z.ZONES);
    const doigt = (x, y, k = 0.05) => { const [e, n] = P.versNord(x, y); return { e, n, x: e * k, y: -n * k, k, L, poses: [] }; };
    // la carte entière : un doigt posé à 40 m du bord est ramené dedans
    for (const p of [ICI, { x: X + 100, y: Y }]) { const b = S.butSous(doigt(p.x, p.y), [], 0); expect(b.t).toBe('Lieu factice'); expect(Math.abs(b.x - X)).toBeLessThan(60); expect(Math.abs(b.y - Y)).toBeLessThan(80); }
    expect(S.butSous(doigt(PLACE.x, PLACE.y, 0.5), [], 0)).toMatchObject({ t: 'Place de la Concorde' });
    const relies = P.lieux(Z.ZONES.filter(z => z.nom !== NOM)), ici = P.versNord(X, Y), place = P.versNord(0, 0);
    expect(P.aCadrer(L, place)).toEqual(P.aCadrer(relies, place)); expect(P.aCadrer(relies, place)).toEqual(relies.flatMap(l => l.boites.flatMap(P.coins)));
    expect(P.aCadrer(L, ici)).toEqual(P.coins(FACTICE.aire[0]));
    // un serveur trop ancien : gris, le doigt n'y mène pas, et j'y serais que la vue resterait celle des autres
    const vieux = P.lieux(Z.ZONES, z => z.nom !== NOM); expect(S.butSous({ ...doigt(X, Y), L: vieux }, [], 0)).toBeNull(); expect(P.aCadrer(vieux, ici)).toEqual(P.aCadrer(relies, ici));
  }, 60_000);
});

describe('le contrôle des lieux', () => {
  it('accepte la fiche factice parmi les vraies, et refuse ce qui la relierait', async () => {
    const { Z } = await monter(), vrais = Z.ZONES.filter(z => z.nom !== NOM), base = defautsChaine(vrais);
    const de = (z, l = vrais) => defautsChaine([...l, z]).filter(t => !base.includes(t));
    expect(de(FACTICE)).toEqual([]);
    const refuse = (plus, mot) => expect(de({ ...FACTICE, ...plus }).join(' | '), JSON.stringify(plus)).toContain(mot);
    refuse({ parent: 'royale' }, 'parent à retirer'); refuse({ sansPlace: 40 }, 'sansPlace à retirer'); refuse({ repli: ['loin'] }, 'repli à retirer');
    refuse({ fermeture: 'barriere' }, 'fermeture aucune'); refuse({ porte: -1 }, 'fermeture aucune'); refuse({ y: Y - 79 }, 'dans son aire'); refuse({ nx: 1 }, 'non normée');
    refuse({ aire: [[X, Y, 60, 80], [0, 0, 20, 20]] }, 'touche la place'); refuse({ aire: [[X, Y, 60, 80], [0, 300, 5, 5]] }, 'touche celle de royale');
    expect(de({ ...TEMOIN, fermeture: 'aucune' }).join()).toContain('seulement pour un lieu sans rue');
    expect(defautsChaine([...vrais, FACTICE, { ...TEMOIN, nom: 'fille', parent: NOM, fermeture: 'barriere', porte: -2, y: Y + 200, aire: [[X, Y + 300, 60, 80]] }]).join()).toContain('fille y a une porte');
  }, 60_000);
});
