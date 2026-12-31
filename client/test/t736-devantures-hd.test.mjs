// T736 (docs/lieux/devantures-hd.md) : les devantures en haute définition, chargées près du joueur. La règle seule, puis le vrai moteur sur le
// carrefour d'essai de t582-essai.mjs : à chaque image, la devanture simple ou la proche, jamais les deux ni aucune.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../src/zones/pres', async original => (await import('./reprises-essai.mjs')).suivre(await original()));
vi.mock('../../shared/lieux', async original => {
  const { avecEssais } = await import('./t582-essai.mjs'), un = { version: 1, demi: 4, ny: 0 };
  // au bord ouest d'`essai-t`, face à la rue ; `sans` : le paquet du lieu n'a pas sa coupe ; `loin` : à portée de la porte d'`essai-h` ; `bord` : à 14 m de l'entrée
  const pres = [{ cle: 'a', x: -13, y: 760, nx: 1, ...un }, { cle: 'b', x: -13, y: 772, nx: 1, ...un }, { cle: 'sans', x: 13, y: 850, nx: -1, ...un }, { cle: 'loin', x: -13, y: 930, nx: 1, ...un }, { cle: 'bord', x: -13, y: 676, nx: 1, ...un }];
  return { LIEUX: avecEssais((await original()).LIEUX).map(z => (z.nom === 'essai-t' ? { ...z, pres, annexes: [{ voisin: 'essai-h', version: 1, portee: 40 }] } : z)) };
});
import { ESSAIS } from './t582-essai.mjs';
import { paquetEssai } from './chaine-essai.mjs';
import { oublierEchecs } from './reprises-essai.mjs';
import { stepClosures } from '@shared/world';
import { nomPaquet, paquetPres, PRES, rangEn, ZONES } from '@shared/zones';
import { admis, desinscrire, inscrire, trame } from '../src/decor/devant';
import { brancherZones, cadrerZones, etatZones, imageZones, pasZones, presZones } from '../src/zones/zones';
import { distancePres, refusPres, reglerPres } from '../src/zones/pres';

const DT = 1 / 60, T = ZONES.findIndex(z => z.nom === 'essai-t'), CLES = ['a', 'b', 'sans', 'loin', 'bord'];
const fichier = cle => `essai-t-pres-${cle}-v1.txt`, A = fichier('a'), B = fichier('b');
/** Triangles coupés du mur d'`essai-t` : des puissances de deux, pour lire dans le compte dessiné quels bouts manquent. */
const BOUTS = { bord: 1, loin: 2, b: 4, a: 8, 'essai-h': 16 };
const camera = new THREE.PerspectiveCamera(140), demandes = [], jetees = new Set(), abandons = [];
let scene, t = 0, ici = -1, force = false, retards = {}, contenus = {}, permis = true, envois = 0, echanges = 0, avant = '', packs, pire = 0;

beforeAll(() => {
  scene = new THREE.Scene();
  const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  packs = Object.fromEntries(ZONES.map(z => {
    const enfants = z.nom === 'royale' ? ESSAIS.filter(e => e.nom === 'essai-t') : ESSAIS.filter(e => e.parent === z.nom && !(z.nom === 'essai-t' && e.nom === 'essai-h'));
    return [nomPaquet(z), paquetEssai(z, enfants, 'vcFlatP', 0, z.nom === 'essai-t' ? { coupes: { mur: Object.entries(BOUTS).map(([k, n]) => [k === 'essai-h' ? k : `pres/${k}`, n]) } } : {})];
  }));
  packs['essai-t-essai-h-v1.txt'] = paquetEssai({ nom: 'essai-t-essai-h', version: 1, aire: [] }, [], 'vcFlatP', 0, { pieces: [['porte-essai-h', 0, 960], ['loin-essai-h', 0, 964]] });
  for (const p of ZONES[T].pres) packs[fichier(p.cle)] = proche(p.cle, p.x, p.y);
  vi.stubGlobal('fetch', async (u, o) => {
    const nom = u.split('/').pop(); demandes.push(nom); const t0 = t;
    o?.signal?.addEventListener('abort', () => abandons.push(nom));
    while (t < t0 + (retards[nom] ?? 0.2)) { if (o?.signal?.aborted) throw new Error('abandon'); await new Promise(r => setImmediate(r)); }
    const c = nom in contenus ? contenus[nom] : packs[nom]; return c === null ? new Response('', { status: 404 }) : new Response(c);
  });
  vi.stubGlobal('DecompressionStream', undefined);
  for (const [C, m] of [[THREE.BufferGeometry, 'dispose'], [THREE.Material, 'dispose'], [THREE.Texture, 'dispose']]) {
    const vrai = C.prototype[m]; vi.spyOn(C.prototype, m).mockImplementation(function () { jetees.add(this); vrai.call(this); });
  }
  let heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
  brancherZones({ scene, renderer: { initTexture() { envois++; }, compileAsync: async () => {} }, camera, veille: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Le paquet d'une devanture : deux maillages, deux textures. */
const proche = (cle, x, y, o = {}) => paquetEssai({ nom: `essai-t-pres-${cle}`, version: 1, aire: [] }, [], 'vcFlatP', 0, { pieces: [['mur', x, y], ['vitre', x, y]], feuilles: 2, ...o });
const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
const E = () => etatZones()[T], P = cle => E().pres.find(p => p.cle === cle), objet = n => scene.getObjectByName(n);
const maillages = cle => scene.children.filter(o => o.name.startsWith(`zone-essai-t-pres-${cle}-`));
/** Les maillages dessinés pour de bon : ni cachés, ni à taille nulle le temps de l'échauffement. */
const dessinee = cle => maillages(cle).filter(o => o.visible && o.matrix.elements[0] === 1).length;
/** La devanture simple `cle` est-elle dessinée ? Lu dans les triangles du mur. */
const simple = cle => { const g = objet('zone-essai-t-mur').geometry; return !((g.index.count - Math.min(g.drawRange.count, g.index.count)) / 3 & BOUTS[cle]); };
/** Une image, comme le jeu : pas, chantier, cadrage ; et ce qui doit y être vrai toujours. */
function pas(x, y, v = 0) {
  t += DT; ici = rangEn(x, y, ici);
  pasZones(t, x, y, 0, v, permis, force, [], Infinity);
  camera.position.set(x + 9, 2.9, -y); camera.lookAt(x - 30, 2, -y); camera.updateMatrixWorld(); scene.updateMatrixWorld();
  const n = envois; imageZones(false); cadrerZones(); pire = Math.max(pire, envois - n); stepClosures([], DT);
  if (!E().vue) return;
  for (const cle of ['a', 'b', 'loin', 'bord']) { const n = dessinee(cle); expect(n, `${cle} à ${y}`).toBe(simple(cle) ? 0 : P(cle).appels); expect(P(cle).montree).toBe(!simple(cle)); }
  const m = CLES.map(c => +P(c).montree).join(''); if (m !== avant) { avant = m; echanges++; }
}
async function rester(x, y, s, v = 0) { for (let i = 0; i < s / DT; i++) { pas(x, y, v); await souffler(); } }
let ou = [-60, -100];
async function aller(x, y, v = 14) {
  for (let n = 0; Math.hypot(x - ou[0], y - ou[1]) > v * DT; n++) {
    const d = Math.hypot(x - ou[0], y - ou[1]); ou = [ou[0] + (x - ou[0]) / d * v * DT, ou[1] + (y - ou[1]) / d * v * DT];
    pas(...ou, v); if (n % 4 === 0) await souffler();
  }
  ou = [x, y];
}
/** De la place au milieu d'`essai-t`, hors de portée de toute devanture. */
async function entrer() { await aller(5, 120); await aller(5, 620); await aller(0, 645); await aller(0, 722); await rester(0, 722, 2); expect(E().vue).toBe(true); }
async function sortir() { force = true; ou = [-60, -100]; await rester(...ou, 0.2); force = false; ici = -1; }

beforeEach(async () => { oublierEchecs(); retards = {}; contenus = {}; permis = true; presZones(true); await sortir(); demandes.length = 0; abandons.length = 0; jetees.clear(); echanges = 0; avant = '00000'; pire = 0; });

describe('T736 : la règle, sans rendu', () => {
  const un = (d, etat = 'prete', montree = false) => ({ d, etat, montree, ordre: '', voulue: false, octets: 0, metier: null, echecs: 0, attente: 0, absente: false });
  const suivre = (l, ds) => ds.map(d => { l[0].d = d; reglerPres(l, 0, true); l[0].montree = l[0].voulue; return +l[0].montree; }).join('');
  it('distance au segment, pas au milieu', () => {
    const c = { cle: 'x', version: 1, x: 10, y: 20, nx: 0, ny: 1, demi: 6 };
    expect(distancePres(c, 16, 25)).toBeCloseTo(5, 9); expect(distancePres(c, 4, 25)).toBeCloseTo(5, 9); expect(distancePres(c, 19, 24)).toBeCloseTo(5, 9);
    const s = Math.SQRT1_2; expect(distancePres({ ...c, nx: s, ny: s }, 10 + 6 * s, 20 - 6 * s)).toBeCloseTo(0, 9); expect(distancePres({ ...c, nx: s, ny: s }, 10 + 6 * s, 20 + 6 * s)).toBeCloseTo(6, 9);
  });
  it('montrée et retirée avec une marge : ±0,2 m autour de chaque seuil ne change rien', () => {
    expect(suivre([un(0)], [12.2, 11.8, 12.2, 11.8, 14.8, 15, 15.2, 14.8, 15.2, 12.2, 11.8])).toBe('01111100001');
  });
  it('chargée sous 30 m et sous 4,2 m/s seulement, une à la fois, la plus proche d\'abord ; la vitesse ne retire rien', () => {
    const l = [un(25, 'repos'), un(20, 'repos'), un(8, 'prete', true)];
    reglerPres(l, 4.3, true); expect(l.map(p => p.ordre)).toEqual(['', '', '']); expect(l[2].voulue).toBe(true);
    reglerPres(l, 4.1, false); expect(l.map(p => p.ordre)).toEqual(['', '', '']);
    reglerPres(l, 4.1, true); expect(l.map(p => p.ordre)).toEqual(['', 'charger', '']);
    for (const e of ['charge', 'chantier']) { l[1].etat = e; reglerPres(l, 0, true); expect(l[0].ordre, e).toBe(''); }
    l[1].etat = 'echec'; l[1].attente = 5; reglerPres(l, 0, true); expect(l[0].ordre).toBe('charger');
    l[0].d = 30.1; reglerPres(l, 0, true); expect(l[0].ordre).toBe('');
  });
  it('rendue au-delà de 45 m, où qu\'elle en soit', () => {
    for (const e of ['charge', 'chantier', 'prete', 'echec']) { const p = un(44.9, e); reglerPres([p], 0, true); expect(p.ordre, e).toBe(''); p.d = 45.1; reglerPres([p], 0, true); expect(p.ordre, e).toBe('rendre'); }
    const p = un(Infinity, 'repos'); reglerPres([p], 0, true); expect(p.ordre).toBe('');
  });
  it('trois au plus, les plus proches ; entre deux aussi proches, rien ne bat', () => {
    const l = [un(9), un(4), un(6), un(5)], tour = () => { reglerPres(l, 0, true); for (const p of l) p.montree = p.voulue; return l.map(p => +p.montree).join(''); };
    expect(tour()).toBe('0111');
    // la première et la troisième se croisent de 0,2 m, dix fois : la place reste à celle qui l'a, jusqu'à 3 m d'écart
    for (let i = 0; i < 10; i++) { l[0].d = 6 + (i % 2 ? 0.2 : -0.2); expect(tour()).toBe('0111'); }
    l[0].d = 6 - 2.9; expect(tour()).toBe('0111'); l[0].d = 6 - 3.1; expect(tour()).toBe('1101'); l[0].d = 6; expect(tour()).toBe('1101');
    reglerPres(l, 0, true, true); expect(l.some(p => p.voulue)).toBe(false);
  });
  it('un paquet hors des bornes est refusé', () => {
    const m = n => ({ idx: { length: 3 * n } }), q = o => ({ inst: [], mailles: [m(3000), m(3000)], gpu: PRES.TEXTURES, ...o });
    expect(refusPres(q())).toBe('');
    for (const o of [{ inst: [{}] }, { mailles: [{ ...m(1), modele: true }] }, { mailles: [m(1), m(1), m(1)] }, { mailles: [m(6001)] }, { gpu: PRES.TEXTURES + 1 }]) expect(refusPres(q(o)), JSON.stringify(o)).not.toBe('');
    expect(paquetPres('havre', { cle: 'x', version: 2, octetsMax: 9e9 })).toEqual({ nom: 'havre-pres-x', version: 2, octetsMax: PRES.OCTETS });
  });
  it('un matériau rendu quitte la règle des objets devant la caméra', () => {
    const m = new THREE.MeshBasicMaterial(), o = new THREE.Mesh(new THREE.PlaneGeometry(), m); inscrire(o); expect(admis(m)).toBe(true);
    const cle = m.customProgramCacheKey(); expect(cle).toContain('|devant'); desinscrire(m); desinscrire(m); expect(trame(m)).toBe(false);
    // réinscrit, il l'est une seule fois
    inscrire(o); expect(m.customProgramCacheKey()).toBe(cle); desinscrire(m);
  });
});

describe('T736 : dans le moteur', () => {
  it('chargée à l\'approche, montrée à 12 m d\'un seul échange, une texture par image, rendue au loin', async () => {
    await entrer(); expect(demandes.filter(n => n.includes('-pres-'))).toEqual([]); pire = 0;
    // à 14 m/s sous 30 m : rien ne part ; à l'arrêt, elle part
    await aller(0, 735); expect(demandes).not.toContain(A); await rester(0, 735, 1.5);
    expect(demandes.filter(n => n === A).length).toBe(1); expect(P('a')).toMatchObject({ etat: 'prete', montree: false, appels: 2, textures: 2 }); expect(P('a').d).toBeGreaterThan(PRES.CACHE);
    expect(pire).toBe(1); expect(echanges).toBe(0);
    await aller(-5, 755); expect(P('a').montree).toBe(true); expect(dessinee('a')).toBe(2); expect(maillages('a').every(o => o.material.map)).toBe(true);
    const tout = maillages('a').flatMap(o => [o.geometry, o.material, o.material.map]), n = E().mailles; expect(tout.length).toBe(6);
    await rester(-5, 755, 1); await aller(-5, 711, 4); expect(P('a').etat).toBe('repos'); expect(P('b').etat).toBe('repos');
    expect(tout.every(o => jetees.has(o))).toBe(true); expect(maillages('a')).toEqual([]); expect(E().mailles).toBeLessThan(n);
    // elle revient, du début
    demandes.length = 0; await aller(-5, 755, 4); await rester(-5, 755, 1); expect(P('a').montree).toBe(true); expect(demandes).toContain(A);
  });
  it('un pas en avant, un pas en arrière au seuil : un seul échange', async () => {
    await entrer(); await aller(-1, 740); await rester(-1, 740, 1.5); await aller(-1, 762); await rester(-1, 762, 0.2); expect(P('a').d).toBeCloseTo(12, 6); expect(echanges).toBe(0);
    for (let i = 0; i < 20; i++) pas(-1 + (i % 2 ? 0.2 : -0.2), 762); expect(P('a').montree).toBe(true); expect(echanges).toBe(1);
    // le même battement au seuil de retrait (15 m) : elle part une fois
    for (let i = 0; i < 20; i++) pas(2 + (i % 2 ? 0.2 : -0.2), 762); expect(P('a').montree).toBe(false); expect(echanges).toBe(2);
  });
  it('le joueur s\'en va pendant le téléchargement : transfert coupé, rien ne reste', async () => {
    retards[A] = 5; await entrer(); await aller(0, 735); await rester(0, 735, 0.5); expect(P('a').etat).toBe('charge');
    await aller(0, 705); expect(P('a').etat).toBe('repos'); expect(abandons).toContain(A);
    await rester(0, 705, 6); expect(P('a').etat).toBe('repos'); expect(maillages('a')).toEqual([]);
  });
  it('le lieu se ferme pendant le chantier, puis rouvre', async () => {
    await entrer(); await aller(0, 735);
    for (let i = 0; i < 600 && P('a').etat !== 'chantier'; i++) { pas(0, 735); await souffler(); }
    pas(0, 735); pas(0, 735); expect(P('a').etat).toBe('chantier'); expect(P('a').textures).toBeGreaterThan(0);
    jetees.clear(); await sortir(); expect(P('a')).toMatchObject({ etat: 'repos', textures: 0, appels: 0 }); expect(maillages('a')).toEqual([]); expect([...jetees].filter(o => o.isTexture).length).toBeGreaterThan(0);
    await entrer(); await aller(0, 735); await rester(0, 735, 1.5); await aller(-5, 755); expect(P('a').montree).toBe(true);
  });
  it('le lieu se ferme avec une devanture montrée : tout part avec lui, et la simple revient', async () => {
    await entrer(); await aller(-5, 755); await rester(-5, 755, 1.5); expect(P('a').montree).toBe(true);
    await sortir(); expect(maillages('a')).toEqual([]); expect(P('a').montree).toBe(false);
    await entrer(); expect(simple('a')).toBe(true);
  });
  it('le lieu se ferme avec le joueur encore à 21 m : rendue dans la même image', async () => {
    await entrer(); await aller(0, 690); await rester(0, 690, 1.5); expect(P('bord').etat).toBe('prete');
    await aller(0, 655); await rester(0, 655, 0.5); expect(E().vue).toBe(true); expect(P('bord').etat).toBe('prete'); expect(P('bord').d).toBeLessThan(PRES.CHARGE);
    force = true; for (let i = 0; i < 120 && E().vue; i++) pas(0, 655); expect(E().vue).toBe(false); expect(P('bord')).toMatchObject({ etat: 'repos', appels: 0 }); expect(maillages('bord')).toEqual([]);
  });
  it('absente, trop lourde, hors des bornes ou illisible : la devanture simple reste, la voisine se charge', async () => {
    const lourd = 'A'.repeat(PRES.OCTETS + 1), trois = proche('a', -13, 760, { pieces: [['x', 0, 0], ['y', 0, 0], ['z', 0, 0]] });
    for (const [nom, c] of [['absente', null], ['lourde', lourd], ['trois appels', trois], ['illisible', 'AAAA']]) {
      contenus[A] = c; await entrer(); demandes.length = 0; await aller(-5, 760); await rester(-5, 760, 3);
      expect(P('a'), nom).toMatchObject({ etat: 'echec', montree: false, appels: 0 }); expect(P('a').raison, nom).not.toBe(''); expect(simple('a')).toBe(true);
      // un fichier absent ou refusé n'est demandé qu'une fois ; un transfert abîmé, deux (T744)
      expect(demandes.filter(n => n === A).length, nom).toBe(nom === 'illisible' ? 2 : 1); expect(P('b').montree, nom).toBe(true);
      await sortir(); oublierEchecs();
    }
  });
  it('trop lente : abandonnée après PRES.ATTENTE s, la voisine prend son tour', async () => {
    retards[A] = 1e9; await entrer(); await aller(-5, 758); await rester(-5, 758, PRES.ATTENTE - 1); expect(P('a').etat).toBe('charge'); expect(demandes).not.toContain(B);
    await rester(-5, 758, 3); expect(P('a').etat).toBe('echec'); expect(abandons).toContain(A); expect(P('b').etat).toBe('prete');
  });
  it('sans sa coupe dans le paquet du lieu : jamais demandée', async () => {
    await entrer(); await aller(5, 850); await rester(5, 850, 1.5); expect(P('sans')).toMatchObject({ etat: 'echec', montree: false }); expect(demandes).not.toContain(fichier('sans'));
  });
  it('à portée d\'une porte : l\'annexe et la devanture coupent chacune leur bout du même mur', async () => {
    await entrer(); await aller(-5, 932); await rester(-5, 932, 1.5);
    const coupe = () => { const g = objet('zone-essai-t-mur').geometry; return (g.index.count - g.drawRange.count) / 3; };
    expect(E().annexes[0].coupee).toBe(true); expect(P('loin').montree).toBe(true); expect(coupe()).toBe(18);
    presZones(false); pas(-5, 932); expect(coupe()).toBe(16); presZones(true); pas(-5, 932); expect(coupe()).toBe(18);
  });
  it('un voisin se montre à côté : elle reste dessinée, et sort du dessin hors du champ comme les maillages du lieu', async () => {
    await entrer(); await aller(-5, 940); await rester(-5, 940, 5);
    expect(etatZones().find(z => z.nom === 'essai-h').vue).toBe(true); expect(P('loin').montree).toBe(true); expect(dessinee('loin')).toBe(2);
    camera.lookAt(camera.position.x + 40, 2, camera.position.z); cadrerZones(); expect(dessinee('loin')).toBe(0);
  });
  it('coupées pour une photo : la simple revient à la même pose, rien n\'est rendu ni rechargé', async () => {
    await entrer(); await aller(-5, 755); await rester(-5, 755, 1.5); expect(P('a').montree).toBe(true); demandes.length = 0;
    presZones(false); pas(-5, 755); expect(P('a')).toMatchObject({ montree: false, etat: 'prete' }); expect(simple('a')).toBe(true);
    presZones(true); pas(-5, 755); expect(P('a').montree).toBe(true); expect(demandes).toEqual([]);
  });
  it('chargement interdit (menu, réseau) : rien ne part', async () => {
    await entrer(); permis = false; await rester(-5, 755, 1); expect(demandes).not.toContain(A); permis = true; await rester(-5, 755, 1); expect(demandes).toContain(A);
  });
});
