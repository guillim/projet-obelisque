// T789 : à pied de la place au pont, au quai, à l'esplanade des Invalides, et retour. Vrais paquets, vrai moteur des zones (chargement,
// barrières, libération), le marcheur du jeu ; puis le vrai serveur. Porte ouest : (-264,7 ; -451,3), à `s` m le long de sa normale.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fermerZone, LANES, makeProps, ouvrirZone, pushFromProps, stepClosures } from '@shared/world';
import { dansAire, dansZone, PLACE, ZONES } from '@shared/zones';
import { CAR_SLOTS, PROTO, VOIES, ZONES_PROTO } from '@shared/proto';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { ALLURES, SPRINT } from '@shared/sprint';
import { brancher, DT, H, pas, zone } from './t550-conduite.mjs';
import { charger, monter } from './lieu/monde.mjs';
import { depuisPorte, versPorte } from './lieu/passage.mjs';
import { degage } from '../src/jeu/lieu-memoire';

const BOURBON = ZONES.find(z => z.nom === 'bourbon'), ESPLANADE = ZONES.find(z => z.nom === 'esplanade'), OUEST = ESPLANADE;
const porte = (s, d = 0) => depuisPorte(OUEST, s, d), sd = w => versPorte(OUEST, w.x, w.y);
const OBELISQUE = [0, -15];
/** Comment le réseau répond pour `esplanade` : le paquet, rien (404), jamais, ou un paquet coupé en deux. */
let reseau = 'bon';
const demandes = [], PROPS = makeProps();
const paquets = {};

beforeAll(async () => {
  brancher(vi);
  // les arbres et le mobilier des paquets sont des copies : la place du banc doit porter leurs matériaux en instances
  for (const nom of ['bois-arbre', 'vcFlat-efface']) { let m; H.scene.traverse(o => { if (o.material?.name === nom) m = o.material; }); H.scene.add(new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1)); }
  const vrai = globalThis.fetch;
  vi.stubGlobal('fetch', async (u, o) => {
    const nom = u.split('/').pop(); demandes.push(nom);
    if (!nom.startsWith('esplanade-') || reseau === 'bon') return vrai(u, o);
    if (reseau === 'absent') return new Response('', { status: 404 });
    if (reseau === 'coupe') { const t = await (await vrai(u, o)).text(); return new Response(t.slice(0, t.length >> 1)); }
    return new Promise((_, non) => o?.signal?.addEventListener('abort', () => non(new DOMException('coupé', 'AbortError'))));
  });
  H.etapes = 2000; H.roule = false;
  for (const n of ['bourbon', 'esplanade']) { const q = await charger(n); paquets[n] = monter(q.cat, q.paquet); }
}, 60_000);
afterAll(() => { H.etapes = 0; H.roule = true; H.niveau = Infinity; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const etats = () => [zone('bourbon').etat, zone('esplanade').etat];
const ouverte = n => ['ouverte', 'dedans'].includes(zone(n).etat);
const chargees = () => ['bourbon', 'esplanade'].filter(n => !['repos', 'echec'].includes(zone(n).etat));
const barriere = () => H.scene.getObjectByName('zone-bourbon-porte-esplanade');
/** Tout se ferme (comme à la nuit), puis le marcheur est posé sur la place. */
async function neuf(x = OBELISQUE[0], y = OBELISQUE[1]) {
  reseau = 'bon'; H.niveau = Infinity;
  const w = makeWalker(-60, -100, 0); for (let i = 0; i < 30; i++) await pas(w, true, true);
  Object.assign(w, makeWalker(x, y, 0)); demandes.length = 0;
  return w;
}
/** Un pas du jeu : moteur des zones puis marcheur, manette vers (mx, my). Rend le déplacement. */
async function un(w, mx, my, vitesse) {
  await pas(w);
  const x = w.x, y = w.y; stepWalker(w, mx, my, { ...DEFAULT_WALKER, speed: vitesse }, [], DT); pushFromProps(PROPS, w, WALKER_R);
  return Math.hypot(w.x - x, w.y - y);
}
const pousser = async (w, sens, secondes, vitesse = DEFAULT_WALKER.speed) => { let saut = 0; for (let i = 0; i < secondes * 60; i++) saut = Math.max(saut, await un(w, sens * OUEST.nx, sens * OUEST.ny, vitesse)); return saut; };
/** Jusqu'à ce que `fini` ; rend le temps de jeu passé, ou échoue. */
async function attendre(w, fini, max = 90) { for (let i = 0; i < max * 60; i++) { if (fini()) return i / 60; await un(w, 0, 0, 0); } throw new Error(`attente vaine : ${etats()} ${zone("bourbon").raison} | ${zone("esplanade").raison}`); }

/** Par la porte nord, comme le jeu : `bourbon` s'ouvre, puis le marcheur est porté au quai, à `s` m de la porte ouest. */
async function auQuai(w, s, d = 0) {
  Object.assign(w, makeWalker(1, -160, 0)); await attendre(w, () => ouverte('bourbon'));
  Object.assign(w, makeWalker(...porte(s, d), 0)); demandes.length = 0;
}
/** Les chemins, trouvés d'avance sur une grille d'un demi-mètre, les deux lieux ouverts à la main. */
function tracer(etapes) {
  const lieux = [BOURBON, ESPLANADE];
  for (const z of lieux) ouvrirZone(paquets[z.nom].sim, z.porte);
  for (let i = 0; i < 270; i++) stepClosures([], DT);
  const P = 0.5, X0 = -360, Y0 = -540, L = 900, Hh = 1100, libre = new Int8Array(L * Hh);
  const c = ([x, y]) => Math.round((y - Y0) / P) * L + Math.round((x - X0) / P), pt = k => [X0 + (k % L) * P, Y0 + Math.floor(k / L) * P];
  const ok = k => { if (!libre[k]) { const [x, y] = pt(k); libre[k] = dansAire(x, y, WALKER_R + 0.15) && degage(x, y) ? 1 : -1; } return libre[k] > 0; };
  const trajet = etapes.slice(1).map(([nom, x, y], i) => {
    const vu = new Int32Array(L * Hh).fill(-2), d = c(etapes[i].slice(1)), f = c([x, y]), file = [d]; vu[d] = -1;
    for (let j = 0; j < file.length && vu[f] === -2; j++) for (const v of [1, -1, L, -L, L + 1, L - 1, 1 - L, -L - 1]) { const k = file[j] + v; if (k >= 0 && k < L * Hh && vu[k] === -2 && ok(k)) { vu[k] = file[j]; file.push(k); } }
    if (vu[f] === -2) throw new Error(`pas de chemin vers ${nom}`);
    const r = []; for (let k = f; k >= 0; k = vu[k]) r.push(pt(k));
    return { nom, but: [x, y], points: r.reverse() };
  });
  for (const z of lieux) fermerZone(z.nom, z.porte);
  for (let i = 0; i < 270; i++) stepClosures([], DT);
  return trajet;
}
const ALLER = [['obélisque', ...OBELISQUE], ['porte nord', 1, -173], ['pont', 0, -285], ['quai', 0, -368], ['devant la porte ouest', ...porte(-14)], ['esplanade', ...porte(30)]];
const RETOUR = [...ALLER].reverse();

describe('T789 : de la place aux Invalides et retour, à pied', () => {
  let trajets;
  beforeAll(async () => { await neuf(); trajets = [...tracer(ALLER), ...tracer(RETOUR)]; }, 60_000);

  it.each([['en marchant', ALLURES.v], ['en courant', DEFAULT_WALKER.speed], ['au sprint', SPRINT.v]])('%s : sans arrêt ni saut, deux lieux au plus, libérés au retour', async (_, vitesse) => {
    const w = await neuf();
    let saut = 0, lieux = 0;
    for (const { nom, but, points } of trajets) {
      let i = 0, mieux = 0, depuis = 0, k = 0;
      for (; k < 60 * 900; k++) {
        while (i < points.length - 1 && Math.hypot(points[i][0] - w.x, points[i][1] - w.y) < 1.5) i++;
        const dx = points[i][0] - w.x, dy = points[i][1] - w.y, n = Math.hypot(dx, dy);
        if (i === points.length - 1 && n < 1) break;
        saut = Math.max(saut, await un(w, dx / n, dy / n, vitesse)); lieux = Math.max(lieux, chargees().length);
        // une barrière qui ne s'est pas ouverte à temps : une seconde et demie sans avancer d'un point
        if (i > mieux) { mieux = i; depuis = k; } else if (k - depuis > 90 + 60 * 2 / vitesse) throw new Error(`${nom} : arrêté en (${w.x.toFixed(1)} ; ${w.y.toFixed(1)}), ${etats()}`);
      }
      expect(Math.hypot(w.x - but[0], w.y - but[1]), nom).toBeLessThan(1.5);
      if (nom === 'esplanade') { expect(etats().every(e => e === 'ouverte' || e === 'dedans'), `${etats()}`).toBe(true); expect(sd(w)[0]).toBeGreaterThan(28); }
    }
    expect(saut).toBeLessThan(vitesse * DT + 0.03);
    expect(lieux).toBe(2);
    // sur la place : l'esplanade est rendue en chemin, le pont après vingt secondes à plus de 150 m de sa porte
    expect(zone('esplanade').etat).toBe('repos');
    await attendre(w, () => zone('bourbon').etat === 'repos', 40);
    expect(chargees()).toEqual([]);
    expect(H.scene.getObjectByName('zone-bourbon-porte')?.parent ?? null).toBeNull();
    expect(dansAire(...porte(30))).toBe(false);
  }, 240_000);

  it('toute la largeur utile du passage se franchit droit, dans les deux sens ; les bacs arrêtent', async () => {
    const w = await neuf(); await auQuai(w, -14);
    await attendre(w, () => ouverte('esplanade') && barriere().visible === false);
    const ecarts = [];
    for (const d of [-7, -6, -4, -2, 0, 2, 4, 5.5]) {
      Object.assign(w, makeWalker(...porte(-6, d), 0));
      await pousser(w, 1, 2.5); const [s1, d1] = sd(w);
      Object.assign(w, makeWalker(...porte(8, d), 0));
      await pousser(w, -1, 2.5); const [s0, d0] = sd(w);
      if (s1 < 6 || s0 > -4 || Math.abs(d1 - d) > 0.05 || Math.abs(d0 - d) > 0.05) ecarts.push([d, s1.toFixed(2), d1.toFixed(2), s0.toFixed(2), d0.toFixed(2)]);
    }
    expect(ecarts).toEqual([]);
    // les bords près des bacs : un bac à 9,1 m de chaque côté, on bute devant, on ne le traverse pas
    for (const d of [-9.3, 9.3]) { Object.assign(w, makeWalker(...porte(-6, d), 0)); await pousser(w, 1, 3); expect(sd(w)[0], `bac à ${d}`).toBeLessThan(0); }
  }, 60_000);

  // La boîte d'entrée d'`esplanade` était tournée de 21,4° pour une porte à 27,8° : de 5,8 à 7,6 m du milieu, on butait sur rien en s = -0,37.
  it('le côté droit du passage, de 5,8 à 7 m, est libre', async () => {
    const w = await neuf(); await auQuai(w, -14);
    await attendre(w, () => ouverte('esplanade'));
    for (const d of [6, 6.8]) { Object.assign(w, makeWalker(...porte(-6, d), 0)); await pousser(w, 1, 2); expect(sd(w)[0], `à ${d}`).toBeGreaterThan(4); }
  }, 60_000);

  it('passé la porte, on ne sort pas de côté : ni vers l\'eau, ni dans les haies', async () => {
    const w = await neuf(); await auQuai(w, -14);
    await attendre(w, () => ouverte('esplanade'));
    await pousser(w, 1, 4); expect(sd(w)[0]).toBeGreaterThan(0.5);
    for (const cote of [-1, 1]) for (const s of [1.5, 2, 6, 12, 17]) {
      Object.assign(w, makeWalker(...porte(s, 0), 0));
      for (let i = 0; i < 60 * 5; i++) await un(w, -OUEST.ny * cote, OUEST.nx * cote, DEFAULT_WALKER.speed);
      const d = Math.abs(sd(w)[1]); expect(d, `s ${s}, côté ${cote}`).toBeGreaterThan(6.9); expect(d, `s ${s}, côté ${cote}`).toBeLessThan(8.3);
    }
  }, 60_000);
});

describe('T789 : porte fermée, paquet absent ou interrompu', () => {
  /** Au quai, `bourbon` ouvert, devant la porte, réseau d'`esplanade` comme dit. */
  async function devant(mode, d = 0) {
    const w = await neuf();
    reseau = mode; await auQuai(w, -12, d);
    return w;
  }
  it.each(['absent', 'jamais', 'coupe'])('%s : barrière dressée, on bute devant sans la toucher, on repart ; puis elle s\'ouvre sous ses yeux', async mode => {
    const w = await devant(mode);
    for (let k = 0; k < 2; k++) {
      await pousser(w, 1, 20);
      expect(ouverte('esplanade')).toBe(false); expect(barriere().visible).toBe(true); expect(barriere().matrix.elements[13]).toBeGreaterThan(-0.7);
      // la barrière est dessinée de 0,2 à 0,8 m : le corps reste en deçà
      expect(sd(w)[0]).toBeLessThan(0.2 - WALKER_R + 0.05); expect(sd(w)[0]).toBeGreaterThan(-1);
      await pousser(w, -1, 2); expect(sd(w)[0]).toBeLessThan(-8);
    }
    expect(zone('esplanade').echecs).toBeGreaterThan(0);
    // le réseau revient ; on attend contre la barrière, manette poussée
    reseau = 'bon';
    let i = 0, saut = 0;
    for (; i < 60 * 180 && !(sd(w)[0] > 8); i++) saut = Math.max(saut, await un(w, OUEST.nx, OUEST.ny, DEFAULT_WALKER.speed));
    expect(sd(w)[0], `${etats()}`).toBeGreaterThan(8); expect(saut).toBeLessThan(DEFAULT_WALKER.speed * DT + 0.03);
    await pousser(w, 0, 3); expect(barriere().visible).toBe(false);
  }, 120_000);

  it('paquet lent (12 s) : on attend devant, la porte s\'ouvre et on passe', async () => {
    const reseauAvant = H.reseau, w = await devant('bon');
    H.reseau = 12;
    try {
      await pousser(w, 1, 6); expect(ouverte('esplanade')).toBe(false); expect(sd(w)[0]).toBeLessThan(0);
      let saut = 0; for (let i = 0; i < 60 * 30 && !(sd(w)[0] > 8); i++) saut = Math.max(saut, await un(w, OUEST.nx, OUEST.ny, DEFAULT_WALKER.speed));
      expect(sd(w)[0]).toBeGreaterThan(8); expect(saut).toBeLessThan(DEFAULT_WALKER.speed * DT + 0.03);
    } finally { H.reseau = reseauAvant; }
  }, 60_000);

  it('serveur d\'avant : au niveau 15 on reste sur la place, au niveau 16 `esplanade` n\'est pas demandée ; au niveau 17 les deux s\'ouvrent', async () => {
    expect([BOURBON.proto, ESPLANADE.proto]).toEqual([16, 17]);
    const w = await neuf(1, -150);
    H.niveau = 15;
    for (let i = 0; i < 600; i++) await un(w, 0, -1, DEFAULT_WALKER.speed);
    expect(w.y).toBeGreaterThan(-172); expect(demandes).toEqual([]);
    H.niveau = 16;
    await attendre(w, () => ouverte('bourbon'));
    Object.assign(w, makeWalker(...porte(-12), 0));
    for (let i = 0; i < 600; i++) await un(w, 0, 0, 0);
    expect(ouverte('esplanade')).toBe(false); expect(demandes.filter(n => /^esplanade-/.test(n))).toEqual([]);
    H.niveau = 17;
    await attendre(w, () => ouverte('esplanade'));
    expect(demandes.filter(n => /^(bourbon|esplanade)-/.test(n)).length).toBeGreaterThanOrEqual(2);
  }, 60_000);
});

describe('T789 : à pied seulement', () => {
  it('ni voiture garée ni voie de circulation au-delà du pont', () => {
    expect([BOURBON.pietons, ESPLANADE.pietons]).toEqual([true, true]);
    for (const n of ['bourbon', 'esplanade']) expect(paquets[n].garees, n).toEqual([]);
    const boites = paquets.esplanade.sim.aire;
    expect(LANES.some(l => l.x.some((x, i) => dansZone(x, l.y[i], 0, boites)))).toBe(false);
  });
});

describe('T789 : le relais', () => {
  const SERVER = path.resolve(import.meta.dirname, '../../server'), requireServeur = createRequire(path.join(SERVER, 'package.json'));
  let srv = null, port = 0;
  const phones = [];
  async function phone() {
    const WebSocket = requireServeur('ws'), ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), log = [];
    const p = {
      ws, log, id: -1,
      send: o => ws.send(JSON.stringify(o)),
      traite: () => new Promise(r => { ws.once('pong', r); ws.ping(); }),
      // 5 fois : le serveur n'accepte un saut que s'il persiste
      at: (x, y, m = 0) => { for (let k = 0; k < 5; k++) p.send({ t: 'st', m, x, y, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 }); },
      async wait(f, n = log.length) { for (let k = 0; k < 500; k++, await new Promise(r => setTimeout(r, 10))) { const o = log.slice(n).find(f); if (o) return o; } throw new Error('attente vaine'); },
    };
    ws.on('message', d => log.push(JSON.parse(d)));
    await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
    p.send({ t: 'hello', v: PROTO, name: 'Essai', color: 0, pf: 1, vo: VOIES });
    p.welcome = await p.wait(o => o.t === 'welcome', 0); p.id = p.welcome.id;
    phones.push(p);
    return p;
  }
  beforeAll(async () => {
    const sortie = path.join(SERVER, 'dist', 'essai-t789.mjs');
    await requireServeur('esbuild').build({ entryPoints: [path.join(SERVER, 'index.ts')], bundle: true, platform: 'node', format: 'esm', external: ['ws', 'pg'], outfile: sortie });
    port = await new Promise(res => { const s = requireServeur('net').createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
    srv = spawn('node', [sortie], { cwd: SERVER, env: { ...process.env, RENDER: '', PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((res, rej) => { srv.stdout.on('data', d => { if (String(d).includes('localhost')) res(); }); srv.on('exit', c => rej(new Error('serveur arrêté ' + c))); });
  }, 60_000);
  afterAll(async () => {
    for (const p of phones) p.ws.close();
    if (srv && srv.exitCode === null) await new Promise(r => { srv.removeAllListeners('exit'); srv.on('exit', r); srv.kill(); });
  });

  it('au niveau 17, un piéton est relayé tel quel sur l\'esplanade ; une voiture est ramenée sur la place', async () => {
    const A = await phone(), B = await phone();
    expect(A.welcome.z).toBe(ZONES_PROTO); expect(ZONES_PROTO).toBeGreaterThanOrEqual(ESPLANADE.proto);
    B.at(-90, 150);
    /** Ce que B reçoit une fois le dernier envoi de A traité. */
    const vu = async () => { await A.traite(); await B.traite(); return B.wait(o => o.t === 's'); };
    const la = porte(30).map(v => Math.round(v * 10) / 10);
    A.at(...la);
    expect((await vu()).p.find(r => r[0] === A.id).slice(2, 4)).toEqual(la);
    A.at(CAR_SLOTS[0][0] + 2, CAR_SLOTS[0][1]);
    A.send({ t: 'claim', i: 0 });
    expect((await A.wait(o => o.t === 'claimed', 0)).ok).toBe(true);
    A.at(...la, 1);
    const [x, y] = (await vu()).c[0].slice(0, 2);
    expect(Math.abs(x)).toBeLessThanOrEqual(PLACE.halfW); expect(Math.abs(y)).toBeLessThanOrEqual(PLACE.halfH);
    A.send({ t: 'release', x: la[0], y: la[1], h: 0 });
    expect(Math.abs((await vu()).c[0][1])).toBeLessThanOrEqual(PLACE.halfH);
  }, 30_000);
});
