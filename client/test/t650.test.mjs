// T650 : au-delà de 2 000 m (la rue de Maubeuge va jusqu'à (1366, 2956)), un joueur, sa voiture, ses gestes et ceux d'un
// promeneur restent à leur place en ligne. Le serveur est le vrai, construit avec un lieu d'essai à la place du catalogue du jeu.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const M = vi.hoisted(() => ({
  // x de 500 à 1 500, y de 900 à 3 100
  NORD: { nom: 'essai-nord', version: 1, octetsMax: 2097152, remplace: [], carte: { noms: [] }, porte: -1, fermeture: 'grille', proto: 9, x: 500, y: 2000, nx: 1, ny: 0, aire: [[1000, 2000, 500, 1100]] },
}));
vi.mock('../../shared/lieux', () => ({ LIEUX: [M.NORD] }));

import { CAR_SLOTS, niveauZones, PROTO, VOIES, ZONES_PROTO } from '@shared/proto';
import { lireGrimpe, makeGrimpe } from '@shared/escalade';

const BOUT = [1366, 2956];
const GESTE = { t: 'grimpe', mv: 1, d: 0.5, h: 1, z: 1, x: BOUT[0], y: BOUT[1], dx: 1, dy: 0 };
const SERVER = path.resolve(import.meta.dirname, '../../server'), sleep = ms => new Promise(r => setTimeout(r, ms));
const requireServeur = createRequire(path.join(SERVER, 'package.json'));

describe('T650, les bornes', () => {
  it('un serveur au niveau 8 n\'ouvre pas un lieu de niveau 9, celui-ci si', () => {
    expect(niveauZones({ z: 8 })).toBeLessThan(M.NORD.proto);
    expect(niveauZones({ z: ZONES_PROTO })).toBeGreaterThanOrEqual(M.NORD.proto);
  });
  it('un geste d\'escalade au bout de la rue se relit', () => {
    const g = makeGrimpe();
    expect(lireGrimpe(g, GESTE)).toBe(true);
    expect([g.ex, g.ey]).toEqual(BOUT);
  });
});

describe('T650, le relais', () => {
  let srv = null, port = 0, A, B;
  const phones = [];
  async function phone() {
    const WebSocket = requireServeur('ws'), ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), log = [];
    const p = {
      ws, log, id: -1,
      send: o => ws.send(JSON.stringify(o)),
      traite: () => new Promise(r => { ws.once('pong', r); ws.ping(); }),
      // 5 fois : le serveur n'accepte un saut que s'il persiste
      at: (x, y, m = 0) => { for (let k = 0; k < 5; k++) p.send({ t: 'st', m, x, y, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 }); },
      async wait(f, n = log.length) { for (let k = 0; k < 500; k++, await sleep(10)) { const o = log.slice(n).find(f); if (o) return o; } throw new Error('attente vaine'); },
    };
    ws.onmessage = e => log.push(JSON.parse(e.data));
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    p.send({ t: 'hello', v: PROTO, name: 'Essai', color: 0, pf: 1, vo: VOIES });
    p.id = (await p.wait(o => o.t === 'welcome', 0)).id;
    phones.push(p);
    return p;
  }
  /** Ce que B reçoit une fois le dernier envoi de A traité. */
  const vu = async () => { await A.traite(); await B.traite(); return B.wait(o => o.t === 's'); };
  const joueur = async () => (await vu()).p.find(r => r[0] === A.id).slice(2, 4);
  const voiture = async () => (await vu()).c[0].slice(0, 2);
  beforeAll(async () => {
    const sortie = path.join(SERVER, 'dist/t650.mjs'), catalogue = `export const LIEUX = ${JSON.stringify([M.NORD])};`;
    await requireServeur('esbuild').build({ entryPoints: [path.join(SERVER, 'index.ts')], bundle: true, platform: 'node', format: 'esm', external: ['ws', 'pg'], outfile: sortie,
      plugins: [{ name: 'essai', setup(b) { b.onLoad({ filter: /shared[\\/]lieux[\\/]index\.ts$/ }, () => ({ contents: catalogue, loader: 'js' })); } }] });
    port = await new Promise(res => { const s = requireServeur('net').createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
    srv = spawn('node', [sortie], { cwd: SERVER, env: { ...process.env, RENDER: '', PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((res, rej) => { srv.stdout.on('data', d => { if (String(d).includes('localhost')) res(); }); srv.on('exit', c => rej(new Error('serveur arrêté ' + c))); });
    A = await phone(); B = await phone();
    B.at(-90, 150);
  }, 60_000);
  afterAll(async () => {
    for (const p of phones) p.ws.close();
    if (srv && srv.exitCode === null) await new Promise(r => { srv.removeAllListeners('exit'); srv.on('exit', r); srv.kill(); });
  });

  it('le serveur annonce ZONES_PROTO', () => {
    expect(A.log.find(o => o.t === 'welcome').z).toBe(ZONES_PROTO);
  });

  it('un joueur au bout de la rue est relayé tel quel', async () => {
    A.at(...BOUT);
    expect(await joueur()).toEqual(BOUT);
  });

  it('son escalade et son promeneur aussi', async () => {
    const n = B.log.length;
    A.send(GESTE);
    const g = await B.wait(o => o.t === 'grimpe', n);
    expect([g.x, g.y]).toEqual(BOUT);
    A.send({ t: 'npc', i: 0, k: 1, c: 0, r: 2, x: BOUT[0], y: BOUT[1], h: 0 });
    const q = await B.wait(o => o.t === 'npc', n);
    expect([q.x, q.y]).toEqual(BOUT);
  });

  it('une voiture y est prise, conduite et laissée', async () => {
    A.at(CAR_SLOTS[0][0] + 2, CAR_SLOTS[0][1]);
    A.send({ t: 'claim', i: 0 });
    expect((await A.wait(o => o.t === 'claimed', 0)).ok).toBe(true);
    A.at(...BOUT, 1);
    expect(await voiture()).toEqual(BOUT);
    A.send({ t: 'release', x: BOUT[0], y: BOUT[1] + 2, h: 0 });
    expect(await voiture()).toEqual([BOUT[0], BOUT[1] + 2]);
  });
});
