// T494 : le moteur pour les lieux du Louvre (docs/lieux/louvre.md), sur un catalogue d'essai : la place → `essai-jardin` (à pied,
// jusqu'à 1 600 m) → `essai-quai` (à voitures, jusqu'à 1 950 m), leurs aires se recouvrant de 3 m à la porte, le lieu à pied rangé
// le premier. Le serveur est le vrai, construit avec ce catalogue à la place de celui du jeu.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const M = vi.hoisted(() => {
  const COMMUN = { version: 1, octetsMax: 2097152, remplace: [], carte: { noms: [] } };
  const jardin = { nom: 'essai-jardin', ...COMMUN, porte: -1, fermeture: 'grille', pietons: true, proto: 6, x: 106.5, y: 0, nx: 1, ny: 0, aire: [[851.75, 0, 748.25, 15]], sansPlace: 40 };
  const quai = { nom: 'essai-quai', ...COMMUN, porte: -2, fermeture: 'barriere', parent: 'essai-jardin', proto: 6, x: 1600, y: 0, nx: 1, ny: 0, aire: [[1773.5, 0, 176.5, 15]] };
  return { ESSAIS: [jardin, quai], cars: [], pedSt: [], remotes: [], net: { online: false } };
});
vi.mock('../../shared/lieux', () => ({ LIEUX: M.ESSAIS }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 0 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));

import { CAR_SLOTS, CAR_SPAWNS, niveauZones, PROTO, VOIES, ZONES_PROTO } from '@shared/proto';
import { fermerZone, ouvrirZone, STATICS } from '@shared/world';
import { boiteAire, ZONES } from '@shared/zones';
import { zoneOccupee } from '../src/jeu/zones-mobiles';
import { defautsChaine } from './lieu/chaine.mjs';
import { controler } from './lieu/regles.mjs';
import { utiliser } from './verrou-dist.mjs';

const [JARDIN, QUAI] = M.ESSAIS;
const sim = (z, solides = []) => ({ nom: z.nom, pietons: z.pietons, aire: z.aire.map(boiteAire), solides, trottoirs: [] });

describe('T494, côté page', () => {
  // T625 : 9 depuis le tour de l'Opéra ; T695 : 11 depuis l'Étoile ; T667 : 12 depuis la rue d'Amsterdam et la place de Clichy ; T684 : 13 depuis les rues de liaison, qu'un serveur d'avant ne connaît pas ; T650 : 14 depuis la rue La Fayette ; T789 : 17 depuis l'esplanade des Invalides ; T822 : 18 depuis le quai du Louvre (`arts`) et la Colonnade ; T789 : 19 depuis les Invalides ; T924 : 20 depuis les Grands Boulevards ; T880 : 23 depuis le boulevard des Batignolles ; T1210 : 24 depuis `villiers` ; T1251 : 25 depuis `monceau` ; T1249 : 26 depuis la Butte ; T1297 à T1299 : 27 depuis `courcelles`, 28 depuis `ternes`, 29 depuis `wagram`
  it('le numéro de zones a passé 8 : un serveur d\'avant n\'ouvre pas le Louvre', () => {
    expect(ZONES_PROTO).toBe(29);
    expect(niveauZones({ t: 'welcome', z: ZONES_PROTO })).toBeGreaterThanOrEqual(8);
  });

  it('une voiture dans le recouvrement retient le lieu à voitures, pas le lieu à pied', () => {
    ouvrirZone(sim(JARDIN), -1); ouvrirZone(sim(QUAI), -2);
    const occupe = x => { M.cars.splice(0, M.cars.length, { s: { x, y: 0 } }); return [...zoneOccupee({ x: 0, y: 0 }, 0, false)].flatMap((v, k) => v ? [ZONES[k].nom] : []); };
    expect(occupe(1598)).toEqual([QUAI.nom]);
    // témoin : hors du recouvrement, chacun le sien
    expect(occupe(1500)).toEqual([JARDIN.nom]);
    M.cars.length = 0; fermerZone(QUAI.nom, -2); fermerZone(JARDIN.nom, -1);
  });

  it('un solide du lieu à pied à la portée d\'une voiture du lieu voisin l\'arrête ; les autres non', () => {
    const rond = x => ({ kind: 'circle', x, y: 0, r: 0.5, tag: 'essai', z: 1 }), pres = rond(1598), loin = rond(1500);
    ouvrirZone(sim(JARDIN, [pres, loin]), -1);
    expect([pres.horsVoitures, loin.horsVoitures]).toEqual([undefined, true]);
    fermerZone(JARDIN.nom, -1);
    expect(STATICS).not.toContain(pres);
  });

  it('un lieu à voitures derrière un lieu à pied : voitures garées ou autre porte carrossable, sinon refusé', () => {
    const refus = (zones, garees) => defautsChaine(zones, garees).filter(t => t.includes('ouverte aux voitures'));
    expect(refus(ZONES)).toHaveLength(1);
    expect(refus(ZONES, n => n === QUAI.nom)).toEqual([]);
    const suite = { ...QUAI, nom: 'essai-pont', parent: QUAI.nom, x: 1900 };
    expect(refus([...ZONES, suite])).toEqual([]);
    expect(refus([...ZONES, { ...suite, pietons: true }])).toHaveLength(1);
    // le contrôle des lieux (règle `catalogue`) lit les voitures garées du paquet
    const juge = garees => controler({ cat: QUAI, paquet: { nom: QUAI.nom, version: 1, source: 'OpenStreetMap', sim: sim(QUAI), vie: { gens: [], garees, mobilier: [] }, mailles: [{ nom: 'porte' }] } }, ['catalogue']).catalogue;
    expect(juge([])).toMatchObject({ ok: false });
    expect(juge([[1700, 5, 0, 0, 0]])).toMatchObject({ ok: true });
  });
});

// ---- le relais (vrai serveur, catalogue d'essai) ----
const SERVER = path.resolve(import.meta.dirname, '../../server'), sleep = ms => new Promise(r => setTimeout(r, ms));
const requireServeur = createRequire(path.join(SERVER, 'package.json'));
let srv = null, tmp = '', saut = '', port = 0, rendre = null;
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
async function jump(ms) {
  for (const p of phones) await p.traite();
  fs.rmSync(saut + '.ok', { force: true }); fs.writeFileSync(saut, String(ms)); process.kill(srv.pid, 'SIGUSR2');
  for (let k = 0; k < 200 && !fs.existsSync(saut + '.ok'); k++) await sleep(5);
}
const phones = [];
async function phone() {
  const WebSocket = requireServeur('ws'), ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), log = [];
  const p = {
    ws, log, id: -1,
    send: o => ws.send(JSON.stringify(o)),
    traite: () => new Promise(r => { ws.once('pong', r); ws.ping(); }),
    // 5 fois : le serveur n'accepte un saut que s'il persiste
    at: (x, y, m = 0) => { for (let k = 0; k < 5; k++) p.send({ t: 'st', m, x, y, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 }); },
    async wait(f) { const n = log.length; for (let k = 0; k < 500; k++, await sleep(10)) { const o = log.slice(n).find(f); if (o) return o; } throw new Error('attente vaine'); },
    async attend(f) { for (let k = 0; k < 500; k++, await sleep(10)) { const o = log.find(f); if (o) return o; } throw new Error('attente vaine'); },
  };
  ws.onmessage = e => log.push(JSON.parse(e.data));
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  p.send({ t: 'hello', v: PROTO, name: 'Essai', color: 0, pf: 1, vo: VOIES });
  p.id = (await p.attend(o => o.t === 'welcome')).id;
  phones.push(p);
  return p;
}

describe('T494, le relais', () => {
  let A, B;
  /** Ce que B reçoit une fois le dernier envoi de A traité. */
  const vu = async () => { await A.traite(); await B.traite(); return B.wait(o => o.t === 's'); };
  const joueur = async () => (await vu()).p.find(r => r[0] === A.id).slice(2, 4);
  const voiture = async () => (await vu()).c[0].slice(0, 2);
  beforeAll(async () => {
    rendre = utiliser();
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't494-'));
    const sortie = path.join(SERVER, 'dist/t494.mjs'), catalogue = `export const LIEUX = ${JSON.stringify(M.ESSAIS)};`;
    await requireServeur('esbuild').build({ entryPoints: [path.join(SERVER, 'index.ts')], bundle: true, platform: 'node', format: 'esm', external: ['ws', 'pg'], outfile: sortie,
      plugins: [{ name: 'essai', setup(b) { b.onLoad({ filter: /shared[\\/]lieux[\\/]index\.ts$/ }, () => ({ contents: catalogue, loader: 'js' })); } }] });
    port = await freePort(); saut = path.join(tmp, 'saut');
    srv = spawn('node', ['--import', path.resolve(import.meta.dirname, 'horloge-serveur.mjs'), sortie], { cwd: SERVER, env: { ...process.env, PORT: String(port), HORLOGE_SAUT: saut, MUET_MS: '1e12', ABSENT_MS: '1e12' }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((res, rej) => { srv.stdout.on('data', d => { if (String(d).includes('localhost')) res(); }); srv.on('exit', c => rej(new Error('serveur arrêté ' + c))); });
    A = await phone(); B = await phone();
    await jump('fige');
    B.at(-90, 150);
  }, 60_000);
  afterAll(async () => {
    for (const p of phones) p.ws.close();
    if (srv && srv.exitCode === null) await new Promise(r => { srv.removeAllListeners('exit'); srv.on('exit', r); srv.kill(); });
    rendre?.(); if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('une position à 1 700 m de l\'obélisque est relayée telle quelle', async () => {
    A.at(1700, 4);
    expect(await joueur()).toEqual([1700, 4]);
  });

  it('une voiture dans le recouvrement y est admise, pas plus loin dans le lieu à pied', async () => {
    const [cx, cy] = CAR_SPAWNS[0];
    A.at(cx + 2, cy);
    A.send({ t: 'claim', i: 0 });
    expect((await A.attend(o => o.t === 'claimed')).ok).toBe(true);
    A.at(1598, 2, 1);
    expect(await voiture()).toEqual([1598, 2]);
    // témoin : au cœur du lieu à pied, ramenée sur la place
    A.at(1500, 2, 1);
    expect(await voiture()).toEqual([106.5, 2]);
    A.at(1598, 2, 1);
    A.send({ t: 'release', x: 1598, y: 2, h: 0 });
    expect(await voiture()).toEqual([1598, 2]);
  });

  it('laissée là, elle reste tant qu\'on est dans son lieu, puis rentre après 60 s hors de vue', async () => {
    A.at(1900, 0);
    await A.traite(); await jump(1000); await sleep(100); await jump(120000); await sleep(100);
    expect(await voiture()).toEqual([1598, 2]);
    A.at(-88, 150);
    await A.traite(); await sleep(100); await jump(59000); await sleep(100);
    expect(await voiture()).toEqual([1598, 2]);
    await jump(3000); await sleep(100);
    expect(await voiture()).toEqual(CAR_SLOTS[0].slice(0, 2));
  });
});
