// T192 : ce que la zone des Tuileries demande au moteur (docs/domaines/zones.md) : portail à vantaux, zone à pied, copies
// instanciées, deux zones à la suite, serveur d'avant.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { MARGE_VOILE, reculDe, voilee } from '../src/zones/recul';
import * as THREE from 'three';
import { admettre, AIRES, AIRES_V, boiteAire, nomPaquet, PLACE, ZONES } from '@shared/zones';
import { BORNES_GRILLE, fermerZone, GRILLE, ouvrirZone, SOLIDS, STATICS, stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { spawnPoint } from '@shared/proto';
import { collideCars, DEFAULT_CAR, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { arbreCache, cacherArbres } from '../src/zones/masque';
import { MARGES, NIVEAUX, niveauArbre } from '../src/zones/inst';
import { avancer, cycleNeuf } from '../src/zones/cycle';
import { brancherZones, ecranZones, etatZones, imageZones, pasZones, viesOuvertes } from '../src/zones/zones';

const DT = 1 / 60, T = ZONES.find(z => z.nom === 'tuileries');
const sim = pietons => ({ nom: T.nom, pietons, aire: [[116, 0, 14, 2.9]].map(boiteAire), solides: [], trottoirs: [] });
const pas = s => { for (let i = 0; i < s / DT; i++) stepClosures([], DT); };
const ferme = () => { fermerZone(T.nom, -1); GRILLE.min = 0; pas(2); };
/** Marche 6 s plein est depuis (98, y). */
function marcher(y = 0) {
  const w = makeWalker(98, y, 0);
  for (let i = 0; i < 360; i++) stepWalker(w, 1, 0, DEFAULT_WALKER, [], DT);
  return w.x;
}
function rouler(x = 80, v = 30) {
  const c = makeCar(x, 0, 0); c.vx = v; let max = x;
  for (let i = 0; i < 240; i++) { stepCar(c, { ...IDLE_INPUT, handbrake: false, throttle: 1 }, DEFAULT_CAR, DT); max = Math.max(max, c.x); }
  return max;
}

describe('portail des Tuileries', () => {
  afterEach(ferme);
  it('fermé : la grille arrête comme avant, rien n’est ajouté', () => {
    const n = STATICS.length, m = SOLIDS.length;
    expect(marcher()).toBeLessThan(106.11);
    ouvrirZone(sim(true), -1); ferme();
    expect([STATICS.length, SOLIDS.length]).toEqual([n, m]);
    expect(marcher()).toBeLessThan(106.11);
  });
  it('ne laisse passer qu’une fois grand ouvert, et par le seul portail', () => {
    ouvrirZone(sim(true), -1); pas(0.5);
    expect(marcher()).toBeGreaterThan(98);
    ferme(); ouvrirZone(sim(true), -1); pas(0.5); const w = makeWalker(105.6, 0, 0);
    stepWalker(w, 1, 0, DEFAULT_WALKER, [], DT); expect(w.x).toBeLessThan(106.11);
    pas(1);
    expect(marcher()).toBeGreaterThan(125);
    // les grilles fixes, de part et d'autre du portail, arrêtent toujours
    const g = makeWalker(98, 8, 0); for (let i = 0; i < 360; i++) stepWalker(g, 1, 0, DEFAULT_WALKER, [], DT);
    expect(g.x).toBeLessThan(106.11);
  });
  it('le signe de chargement ne fait qu’entrouvrir : toujours fermé', () => {
    GRILLE.min = 0.22; pas(1);
    expect(GRILLE.levee).toBeCloseTo(0.22, 5); expect(marcher()).toBeLessThan(106.11);
  });
});

describe('T280 : bornes en travers du portail', () => {
  afterEach(ferme);
  const rouleY = (y, fin = false) => { const c = makeCar(90, y, 0, fin); c.vx = 8; let max = 90; for (let i = 0; i < 300; i++) { stepCar(c, { ...IDLE_INPUT, handbrake: false, throttle: 1 }, DEFAULT_CAR, DT); max = Math.max(max, c.x); } return max; };
  const sans = f => { const retires = STATICS.filter(o => o.tag === 'borne-grille'); for (const o of retires) STATICS.splice(STATICS.indexOf(o), 1); try { return f(); } finally { STATICS.push(...retires); } };
  it('voiture et moto butent dessus, portail grand ouvert (témoin : sans elles, leur nez entre dans le portail)', () => {
    ouvrirZone(sim(true), -1); pas(2);
    for (const fin of [false, true]) for (const y of [-1.5, 0, 1.5]) {
      const avec = rouleY(y, fin), libre = sans(() => rouleY(y, fin));
      expect(avec, `${fin} ${y}`).toBeLessThan(BORNES_GRILLE.x);
      expect(libre - avec, `${fin} ${y}`).toBeGreaterThan(0.15);
    }
  });
  it('un marcheur passe, au milieu comme entre deux bornes', () => {
    ouvrirZone(sim(true), -1); pas(2);
    for (const y of [0, 1.47, -1.47]) expect(marcher(y), `${y}`).toBeGreaterThan(115);
  });
});

describe('zone à pied', () => {
  afterEach(ferme);
  // sans les bornes du portail (T280), qui arrêtent aussi une voiture là où l'aire s'ouvre
  let bornes = [];
  beforeEach(() => { bornes = STATICS.filter(o => o.tag === 'borne-grille'); for (const o of bornes) STATICS.splice(STATICS.indexOf(o), 1); });
  afterEach(() => { STATICS.push(...bornes); });
  it('arrête les voitures au bord de la place, pas les marcheurs (témoin : la même zone ouverte aux voitures)', () => {
    ouvrirZone(sim(true), -1); pas(1.5);
    expect([AIRES.length, AIRES_V.length]).toEqual([1, 0]);
    for (const v of [5, 30, 62]) expect(rouler(80, v)).toBeLessThan(PLACE.halfW);
    expect(marcher()).toBeGreaterThan(125);
    ferme(); ouvrirZone(sim(false), -1); pas(1.5);
    expect(rouler()).toBeGreaterThan(115);
  });
  it('ni en dérapage ni poussée par une autre voiture', () => {
    ouvrirZone(sim(true), -1); pas(1.5);
    for (const h of [0.5, -0.8, 1.3]) {
      const c = makeCar(92, 0, h); c.vx = 25;
      for (let i = 0; i < 240; i++) { stepCar(c, { steer: 1, throttle: 1, brake: 0, handbrake: true }, DEFAULT_CAR, DT); expect(c.x).toBeLessThan(PLACE.halfW); }
    }
    const a = makeCar(104, 0, 0), b = makeCar(94, 0, 0); b.vx = 30; let choc = false;
    for (let i = 0; i < 240; i++) {
      stepCar(a, IDLE_INPUT, DEFAULT_CAR, DT); stepCar(b, IDLE_INPUT, DEFAULT_CAR, DT); expect(Math.max(a.x, b.x)).toBeLessThan(PLACE.halfW);
      const x = a.x; collideCars(a, b, DEFAULT_CAR); choc ||= a.x !== x;
    }
    expect(choc).toBe(true);
  });
  it('ses solides hors d’atteinte des voitures leur sont épargnés, pas ceux de la porte ni aux marcheurs', () => {
    const z = sim(true), loin = { kind: 'box', x: 120, y: 0, hw: 0.3, hh: 2.9, tag: 'bloc', z: 2 }, pres = { ...loin, x: 106.6 };
    z.solides.push(loin, pres); ouvrirZone(z, -1); pas(1.5);
    expect([!!loin.horsVoitures, !!pres.horsVoitures]).toEqual([true, false]);
    expect(marcher()).toBeLessThan(106.6);
  });
  it('le relais n’y admet pas de voiture', () => {
    const o = { x: 0, y: 0 };
    admettre(120, 0, o); expect(o.x).toBe(120);
    admettre(120, 0, o, true); expect(o.x).toBe(PLACE.halfW);
    admettre(0, 200, o, true); expect(o.y).toBe(200);
  });
});

it('aucun point d’apparition ne charge le jardin au démarrage', () => {
  for (let i = 0; i < 18; i++) { const p = spawnPoint(i); expect(Math.hypot(p[0] - T.x, p[1] - T.y)).toBeGreaterThan(60); }
});

it('arbres : niveaux à marge, stables à 0,2 m de part et d’autre de chaque seuil', () => {
  NIVEAUX.forEach((s, n) => {
    for (const depart of [n, n + 1]) for (const d of [s - 0.2, s, s + 0.2]) expect(niveauArbre(d, depart)).toBe(depart);
    expect(niveauArbre(s + MARGES[n] + 0.1, n)).toBe(n + 1); expect(niveauArbre(s - MARGES[n] - 0.1, n + 1)).toBe(n);
  });
});

it('arbres de la place : cachés dans l’aire montrée seulement', () => {
  const boites = [boiteAire([177, 0, 50, 40])];
  cacherArbres(boites); expect([arbreCache(150, 10), arbreCache(-150, 10), arbreCache(150, 60)]).toEqual([true, false, false]);
  cacherArbres([]); expect(arbreCache(150, 10)).toBe(false);
});

it('la zone ouverte et vide cède à celle vers laquelle on va, pas sous un mobile ni sous mon joueur', () => {
  const R = ZONES[0], e = { t: 100, x: 0, y: 150, vx: 0, vy: 0, peutCharger: true, doitFermer: false, paquet: 'attente', chantierFini: false, occupee: false, ceder: true };
  const essai = (plus) => { const c = cycleNeuf(); c.etat = 'ouverte'; return [avancer(c, T, { ...e, ...plus }), c.etat]; };
  expect(Math.hypot(e.x - T.x, e.y - T.y)).toBeLessThan(230);
  expect(essai({})).toEqual(['liberer', 'repos']);
  expect(essai({ ceder: false })).toEqual(['rien', 'ouverte']);
  expect(essai({ occupee: true })).toEqual(['rien', 'ouverte']);
  expect(essai({ x: 125, y: 0 })).toEqual(['rien', 'ouverte']);
  expect(R.porte).toBe(0);
});

// --- le moteur entier, avec un paquet fabriqué ici ---
function paquet(cat, extra) {
  const tableaux = []; let taille = 0;
  const ajouter = a => { const o = taille; tableaux.push(Buffer.from(a.buffer)); taille += a.byteLength; return o; };
  const tri = () => ({ att: { position: [ajouter(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])), 9, 3] }, idx: [ajouter(new Uint32Array([0, 1, 2])), 3], u32: true, tri: 1, ombre: 0, ordre: 0 });
  const doc = { v: 2, nom: cat.nom, version: cat.version, source: 'essai', vie: { gens: [], garees: [], mobilier: [] }, tex: [], mats: [],
    sim: { aire: cat.aire, solides: [], trottoirs: [] }, mailles: [{ nom: 'royale-murs', mat: 'vcFlatP', ...tri() }, { nom: 'banc', mat: 'vcFlatP', modele: true, ...tri() }, { nom: 'tronc', mat: 'bois-arbre', modele: true, ...tri() }], inst: [] };
  for (const [nom, modele, poses] of extra) doc.inst.push({ nom, modele, poses: [ajouter(new Float32Array(poses)), poses.length] });
  let j = Buffer.from(JSON.stringify(doc)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
  const tete = Buffer.alloc(8); tete.write('ZON1'); tete.writeUInt32LE(j.length, 4);
  const brut = Buffer.concat([tete, j, ...tableaux]), n = Buffer.alloc(4); n.writeUInt32LE(brut.length);
  return Buffer.concat([n, deflateSync(brut)]).toString('base64');
}
function place() {
  const scene = new THREE.Scene();
  const inst = (nom, mat = new THREE.MeshBasicMaterial()) => { const w = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat, 1); w.name = nom; scene.add(w); return w; };
  // T261 : le bois des arbres est nommé et n'existe qu'en instances dans la place ; un modèle de paquet le prend quand même
  const boisMat = new THREE.MeshBasicMaterial(); boisMat.name = 'bois-arbre';
  for (const n of ['t36-bois', 't36-bois-loin', 't250-voute', 't141-cartes', 't212-ecrans']) inst(n, n === 't36-bois' ? boisMat : undefined);
  scene.getObjectByName('t36-bois').userData.arbre = { pied: () => 1, carreau: () => new THREE.BufferGeometry(), massif: (m, x, y, hs, hx) => m.makeScale(hx, hs, hx).setPosition(x, 0, -y) };
  const plat = new THREE.MeshBasicMaterial(); plat.name = 'vcFlatP';
  inst('mobilier', plat); scene.add(new THREE.Mesh(new THREE.BufferGeometry(), plat));
  for (const n of ['royale-murs', 'royale-chaussee']) { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); m.name = n; scene.add(m); }
  return scene;
}

describe('moteur', () => {
  it('monte les copies, les nomme à part, les libère, puis ouvre l’autre zone', async () => {
    const R = ZONES[0], scene = place(), avant = scene.children.length;
    const poses = [110, 0, 0, 0, 1, 170, 0, 5, 0, 1, 230, 0, 0, 0, 1];
    const packs = { [nomPaquet(T)]: paquet(T, [['bosquet', 'arbre', poses], ['fond', 'arbre-loin', [300, 0, 0, 0, 1]], ['bancs', 'banc', [115, 0, 1, 0, 1, 118, 0, 1, 0, 1]], ['troncs', 'tronc', [120, 0, 2, 0, 1]]]), [nomPaquet(R)]: paquet(R, []) };
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    vi.stubGlobal('fetch', async u => new Response(packs[u.split('/').pop()]));
    brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera: new THREE.PerspectiveCamera(), veille() {} });
    let t = 0;
    let mobiles = 0;
    const jouer = async (x, y, niveau, n = 60, envoi = false) => { for (let i = 0; i < n; i++) { t += DT; pasZones(t, x, y, 0, 0, true, false, mobiles, niveau); imageZones(envoi); stepClosures([], DT); await new Promise(r => setTimeout(r, 1)); } };
    const etat = nom => etatZones().find(z => z.nom === nom).etat;
    // serveur d'avant (niveau 1) : le jardin reste fermé, la rue Royale ouvre
    await jouer(60, 0, 1, 20); expect(etat('tuileries')).toBe('repos'); expect(GRILLE.levee).toBe(0);
    await jouer(60, 0, Infinity, 150); expect([etat('tuileries'), etatZones()[1].raison]).toEqual(['ouverte', '']);
    const z = n => scene.getObjectByName(`zone-tuileries-${n}`);
    expect([z('bois').count, z('bois-loin').count, z('images').count, z('bosquet').count, z('fond').count, z('bancs').count]).toEqual([0, 2, 1, 2, 1, 2]);
    expect(z('bancs').material.name).toBe('vcFlatP'); expect(z('troncs').material).toBe(scene.getObjectByName('t36-bois').material); expect(z('troncs').count).toBe(1); expect(z('ecrans').instanceMatrix).toBe(z('images').instanceMatrix);
    expect(z('royale-murs').visible).toBe(true);
    // on s'approche : le premier arbre passe au détail
    await jouer(100, 0, Infinity, 5); expect([z('bois').count, z('voute').count, z('images').count]).toEqual([1, 1, 2]);
    // vers la rue Royale, à 180 m de la grille : le jardin, vide, est libéré et la rue ouvre
    await jouer(0, 140, 1, 150);
    expect([etat('tuileries'), etat('royale')]).toEqual(['repos', 'ouverte']);
    expect(z('bois')).toBeUndefined(); expect(GRILLE.cible).toBe(0);
    // B548 : la pièce de la place est cachée, le maillage de la zone du même nom ne l'est pas
    expect(scene.getObjectByName('royale-murs').visible).toBe(false); expect(scene.getObjectByName('zone-royale-royale-murs').visible).toBe(true);
    pasZones(t += DT, 0, 0, 0, 0, false, true, 0); expect(scene.children.length).toBe(avant);
    // T280 : la rue occupée (voiture laissée, promeneur, autre joueur) ne peut pas se fermer : le jardin ouvre quand même, à côté
    await jouer(0, 140, Infinity, 150); expect(etat('royale')).toBe('ouverte');
    mobiles = 1; await jouer(75, 0, Infinity, 150);
    expect([etat('royale'), etat('tuileries')]).toEqual(['ouverte', 'ouverte']);
    expect(GRILLE.cible).toBe(1); expect(z('royale-murs').visible).toBe(true); expect(scene.getObjectByName('royale-murs').visible).toBe(false);
    for (let i = 0; i < 90; i++) stepClosures([], DT);
    expect(marcher()).toBeGreaterThan(125);
    // les passants : au jardin une fois la porte de la rue à plus de 150 m ; rien ne bascule tant qu'on reste à moins de 150 m
    // de la porte de la zone qui les a
    mobiles = 3; const jardin = viesOuvertes()[0]; await jouer(20, 25, Infinity, 2); expect(viesOuvertes()[0] === jardin, 'jardin 1').toBe(true);
    await jouer(0, 150, Infinity, 2); const rue = viesOuvertes()[0]; expect(rue !== jardin, "rue").toBe(true);
    await jouer(20, 40, Infinity, 2); expect(viesOuvertes()[0] === rue, "rue").toBe(true);
    await jouer(100, 0, Infinity, 2); expect(viesOuvertes()[0] === jardin, 'jardin 2').toBe(true);
    // témoin : la rue vide cède, ses maillages partent et le jardin reste
    mobiles = 0; await jouer(75, 0, Infinity, 3);
    expect([etat('royale'), etat('tuileries')]).toEqual(['repos', 'ouverte']); expect(viesOuvertes()[0] === jardin, 'jardin 3').toBe(true);
    expect(scene.getObjectByName('royale-murs').visible).toBe(true);
    pasZones(t += DT, 0, 0, 0, 0, false, true, 0); expect(scene.children.length).toBe(avant);
    expect(scene.getObjectByName('royale-murs').visible).toBe(true);
    vi.unstubAllGlobals();
  }, 20000);
  it('T288 : dans la rue, ce que ses murs cachent de la place sort de la couche dessinée, et y revient', async () => {
    const R = ZONES[0], scene = place(), camera = new THREE.PerspectiveCamera();
    const piece = (nom, x, y, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(4, h, 4).translate(0, h / 2, 0), new THREE.MeshBasicMaterial()); m.name = nom; m.position.set(x, 0, -y); scene.add(m); return m; };
    // de (0, 300) la baie de la porte laisse voir ±40 m autour de l'axe à y = -100 : deux pièces hors du secteur, une dedans, une haute
    const loin = piece('bas-loin', 80, -100, 3), mobile = piece('mobile', -80, -100, 3), axe = piece('bas-axe', 0, -100, 3), haute = piece('haute-loin', 80, -100, 20);
    scene.updateMatrixWorld(true);
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    vi.stubGlobal('fetch', async () => new Response(paquet(R, [])));
    brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille() {} });
    let t = 1000;
    const jouer = async (x, y, n, ferme = false) => { for (let i = 0; i < n; i++) { t += DT; pasZones(t, x, y, 0, 0, !ferme, ferme, 0, Infinity); imageZones(false); await new Promise(r => setTimeout(r, 1)); } };
    const vues = () => [loin, mobile, axe, haute].map(m => m.layers.test(camera.layers));
    camera.position.set(0, 2.9, -100); await jouer(0, 140, 150);
    expect(etatZones()[0].etat).toBe('ouverte'); expect(ecranZones().fixes).toBeGreaterThanOrEqual(4);
    // caméra sur la place : rien n'est retiré
    expect(vues()).toEqual([true, true, true, true]);
    camera.position.set(0, 2.9, -300); await jouer(0, 300, 2);
    expect(vues()).toEqual([false, false, true, true]); expect(ecranZones().hors).toBe(2);
    // témoin : la règle coupée, tout revient ; remise, les deux mêmes repartent
    ecranZones(false); await jouer(0, 300, 1); expect(vues()).toEqual([true, true, true, true]);
    ecranZones(true); await jouer(0, 300, 1); expect(vues()).toEqual([false, false, true, true]);
    // une pièce qui bouge n'est plus jamais retirée (sa boîte relevée ne vaut plus)
    mobile.position.x += 0.5; scene.updateMatrixWorld(true); camera.position.x = 0.3; await jouer(0, 300, 1);
    expect(vues()).toEqual([false, true, true, true]);
    // caméra passée derrière une façade (hors de l'aire) : tout est redessiné
    camera.position.set(30, 2.9, -300); await jouer(0, 300, 1); expect(vues()).toEqual([true, true, true, true]);
    camera.position.set(0, 2.9, -300); await jouer(0, 300, 1); expect(vues()).toEqual([false, true, true, true]);
    // la zone se ferme : la pièce revient, plus rien n'est suivi
    await jouer(0, 0, 2, true);
    expect(etatZones()[0].etat).toBe('repos'); expect(vues()).toEqual([true, true, true, true]); expect(ecranZones()).toEqual({ on: true, fixes: 0, hors: 0 });
    vi.unstubAllGlobals();
  }, 20000);
});

describe('T288 : paliers du voile de la place vue du jardin (T283)', () => {
  const V = T.voile;
  it('paliers croissants, aucun nom en double, rien de voilé avant le fond de l’octogone', () => {
    expect(V.map(p => p.recul)).toEqual([120, 200]);
    const noms = V.flatMap(p => p.noms); expect(new Set(noms).size).toBe(noms.length);
    // revue 4 : un palier plus proche se voit (jusqu'à 2 220 pixels à (160, -85)) : du portail au bord ouest de l'octogone rien n'est voilé
    for (const x of [107, 150, 209.9]) expect(V.map(p => voilee(reculDe(x, 0), false, p.recul))).toEqual([false, false]);
    expect(V.map(p => voilee(reculDe(330, 0), false, p.recul))).toEqual([true, true]);
  });
  it('chaque nom est celui d’une pièce de la place, lu dans la source (un renommage échoue ici)', () => {
    const cherche = nom => execFileSync('grep', ['-rlE', `['\`]${nom}['\`]|['\`]${nom.replace(/-[^-]+$/, '')}-['\`$]`, 'src', '--include=*.ts'], { encoding: 'utf8' }).trim();
    for (const nom of V.flatMap(p => p.noms)) expect(cherche(nom), nom).not.toBe('');
    // témoin : un nom inventé n'est trouvé nulle part
    expect(() => cherche('t288-absent')).toThrow();
  });
  it('aucun palier ne bat : stable à 0,2 m de part et d’autre du seuil, bascule seulement passé la marge', () => {
    for (const { recul } of V) {
      for (const d of [recul - 0.2, recul, recul + 0.2]) { expect(voilee(d, false, recul)).toBe(false); expect(voilee(d, true, recul)).toBe(true); }
      expect(voilee(recul + MARGE_VOILE + 0.01, false, recul)).toBe(true); expect(voilee(recul - MARGE_VOILE - 0.01, true, recul)).toBe(false);
    }
    expect(MARGE_VOILE).toBeGreaterThanOrEqual(1.5);
  });
});
