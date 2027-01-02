// T1436, T1463 : l'Assaut sur le vrai serveur (dist), salle pleine sans compression, une page d'avant dedans : octets par seconde et
// par téléphone, processeur du serveur, plus long silence du relais à la chauffe. Serveur lancé et arrêté par son PID, port libre.
// T1435 : la présence (« ici ») face à la coupure des absents, sur un second serveur à horloge commandée (banc de lien-outils.mjs).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import { PROTO, VOIES } from '@shared/proto';
import { ASSAUT_PROTO, ecrireEntree, lirePositions } from '@shared/assaut/enligne';
import { lecteurAssaut, TRAME_AS } from '@shared/assaut/trame';
import { utiliser } from './verrou-dist.mjs';
import { banc, jusqua, st } from './lien-outils.mjs';

const SERVER = path.resolve(import.meta.dirname, '../../server'), sleep = (ms) => new Promise(r => setTimeout(r, ms));
const WebSocket = createRequire(path.join(SERVER, 'package.json'))('ws');
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
let port = 0, srv = null, rendre = null;
const B = banc('assaut-serveur-test');

class Tel {
  recu = []; bas = 0; haut = 0; s = -1; g = 0; p = null; trames = 0; textes = 0; lire = lecteurAssaut();
  constructor(binaire = true) { this.binaire = binaire; }
  async ouvrir(nom) {
    // sans compression, comme à travers le relais de Render
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { perMessageDeflate: false });
    this.ws.on('message', (d, binaire) => {
      let m;
      if (binaire) {
        // les instantanés de la place ne sont pas comptés ici
        if (d[0] !== TRAME_AS) return;
        m = this.lire(new Uint8Array(d));
        if (!m) throw new Error('trame illisible');
        this.trames++;
      } else {
        m = JSON.parse(String(d));
        if (m.t !== 'as') { this.recu.push(m); return; }
        if (m.e === 's') this.textes++;
      }
      this.bas += d.length + (d.length < 126 ? 2 : 4);
      if (m.e !== 's') this.recu.push(m);
      if (m.e === 'bienvenue') this.s = m.s;
      if (m.moi && m.moi[0] !== this.g) { this.g = m.moi[0]; this.p = lirePositions(m.p)[this.s]; }
    });
    await new Promise((res, rej) => { this.ws.on('open', res); this.ws.on('error', rej); });
    this.dire({ t: 'hello', v: PROTO, name: nom, color: 0x3f78c9, pf: 1, vo: VOIES, c: 1 });
    await this.attendre(m => m.t === 'welcome');
    return this;
  }
  dire(o) { const t = JSON.stringify(o); if (o.t === 'as') this.haut += t.length; this.ws.send(t); }
  async attendre(f, ms = 10_000) {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(5)) { const m = this.recu.find(f); if (m) return m; }
    throw new Error('message attendu : ' + JSON.stringify(this.recu.map(m => m.e ?? m.t)));
  }
  /** Une entrée comme la page : sur place, visée qui tourne, un coup de temps en temps. */
  jouer(k) {
    if (!this.p) return;
    const [x, y, z] = this.p;
    this.dire(ecrireEntree({ g: this.g, x, y, z, yaw: k / 20, pitch: 0, posture: 0, coups: k % 8 ? [] : [[k / 20, 0, 100]], demandes: [] }));
  }
}
const tempsCpu = (pid) => { const c = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (+c[11] + +c[12]) * 10; };

beforeAll(async () => {
  rendre = utiliser();
  const b = spawnSync('npm', ['run', 'build'], { cwd: SERVER, encoding: 'utf8' });
  if (b.status !== 0) throw new Error('construction du serveur : ' + b.stderr);
  port = await freePort();
  srv = spawn('node', ['dist/server.mjs'], { cwd: SERVER, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (String(d).includes('localhost')) res(); }); srv.on('exit', c => rej(new Error('serveur arrêté ' + c))); });
}, 60_000);
afterAll(() => { B.ranger(); srv?.kill(); rendre?.(); });

describe('Assaut sur le vrai serveur', () => {
  it('annoncé à part ; chauffe sans arrêter le relais ; salle pleine dans les budgets ; une page d’avant ne reçoit rien', async () => {
    const vieux = await new Tel(false).ouvrir('Avant');
    const welcome = vieux.recu.find(m => m.t === 'welcome');
    expect(welcome).toMatchObject({ v: PROTO, as: ASSAUT_PROTO });
    const tels = [];
    // la huitième est une page d'avant : même salle, en JSON
    for (let i = 0; i < 8; i++) tels.push(await new Tel(i < 7).ouvrir('T' + i));
    // l'écho du relais pendant la chauffe : le plus long aller-retour d'un ping
    let pire = 0, sonde = true;
    const pings = (async () => { while (sonde) { const t0 = performance.now(); await new Promise(r => { vieux.ws.once('pong', r); vieux.ws.ping(); }); pire = Math.max(pire, performance.now() - t0); await sleep(2); } })();
    const t0 = performance.now();
    for (const t of tels) t.dire({ t: 'as', a: 'entre', p: ASSAUT_PROTO, niv: 'difficile', ...(t.binaire && { b: 1 }) });
    for (const t of tels) await t.attendre(m => m.e === 'bienvenue');
    const chauffe = performance.now() - t0;
    sonde = false; await pings;
    expect(tels.map(t => t.s).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    // des messages faux de toutes sortes : le serveur reste debout
    for (const m of ['x', '{', '{"t":"as"}', '{"t":"as","a":"c","p":[1e999,0,0]}', JSON.stringify({ t: 'as', a: 'c', x: 'x'.repeat(5000) })]) tels[0].ws.send(m);
    for (const t of tels) { t.bas = t.haut = t.trames = t.textes = 0; t.lus = t.ws._socket.bytesRead; }
    const cpu0 = tempsCpu(srv.pid), d0 = Date.now();
    for (let k = 0; Date.now() - d0 < 20_000; k++) { for (const t of tels) t.jouer(k); await sleep(1000 / 15); }
    const s = (Date.now() - d0) / 1000, cpu = (tempsCpu(srv.pid) - cpu0) / s / 10;
    expect(tels[0].ws.extensions).toBe('');
    // la première a envoyé un message trop gros : le serveur l'a fermée
    const binaires = tels.slice(1, 7), ancien = tels[7];
    const bas = Math.max(...binaires.map(t => t.bas / s / 1000)), vieuxBas = ancien.bas / s / 1000, haut = Math.max(...tels.map(t => t.haut / s / 1000));
    const fil = Math.max(...tels.map(t => (t.ws._socket.bytesRead - t.lus) / s / 1000));
    process.stdout.write(`ASSAUT salle pleine sans compression : ${bas.toFixed(2)} ko/s en trames, ${vieuxBas.toFixed(1)} ko/s pour la page d'avant (JSON), tout compris ${fil.toFixed(1)} ko/s au plus ; monte ${haut.toFixed(2)} ko/s par téléphone ; processeur du serveur ${cpu.toFixed(1)} % ; chauffe ${chauffe.toFixed(0)} ms, ping au pire ${pire.toFixed(0)} ms\n`);
    for (const t of binaires) { expect(t.trames).toBeGreaterThan(s * 10); expect(t.textes).toBe(0); }
    expect(ancien.trames).toBe(0);
    expect(ancien.textes).toBeGreaterThan(s * 10);
    expect(bas).toBeLessThan(1);
    expect(haut).toBeLessThan(4);
    expect(srv.exitCode).toBeNull();
    expect(vieux.bas).toBe(0);
    tels[1].dire({ t: 'as', a: 'sort' });
    await sleep(200);
    const avant = tels[1].bas;
    await sleep(300);
    expect(tels[1].bas).toBe(avant);
    for (const t of [vieux, ...tels]) t.ws.close();
  }, 90_000);
});

describe('présence : position figée, joueur présent', () => {
  it('le relais garde qui dit « ici » et coupe toujours qui n’envoie que sa position figée', async () => {
    await B.construire();
    const s = await B.serveur({ ABSENT_MS: '3000', MUET_MS: '60000' });
    await s.fige();
    const present = await B.phone(s), absent = await B.phone(s);
    for (let k = 0; k < 8; k++) {
      for (const q of [present, absent]) if (q.ferme === null) { q.send(st(5, 5)); await q.vu(); }
      if (present.ferme === null) { present.send({ t: 'ici' }); await present.vu(); }
      await s.avance(1000);
    }
    await jusqua(() => absent.ferme !== null);
    expect(absent.a('non')?.why).toBe('absent');
    expect(present.ferme).toBeNull();
  }, 60_000);
});
