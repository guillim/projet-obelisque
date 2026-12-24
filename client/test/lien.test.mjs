// T156 : un serveur seul sur internet, et une page qui le perd et le retrouve. Sans navigateur : des clients Node et le code de la
// page (src/net.ts) contre le vrai serveur construit depuis server/. Horloge avancée par horloge-serveur.mjs (SIGUSR2).
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PAGE_URL, PROTO, SERVEUR_PUBLIC } from '@shared/proto';
import { connect, DELAIS, disconnect, net as lien } from '../src/net';

const SERVER = path.resolve(import.meta.dirname, '../../server'), OUT = SERVER + '/dist/lien-test.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const libre = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const jusqua = async (f, ms = 3000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(10)) if (f()) return true; return false; };
// le client de `ws` : celui de Node ne signale pas la fermeture d'une connexion refusée, ce que tous les navigateurs font
const VraiWS = createRequire(SERVER + '/x.js')('ws'), DeNode = globalThis.WebSocket;
let dir = '', serveurs = [], phones = [];

async function serveur(env = {}, port) {
  port ??= await libre();
  const saut = path.join(dir, 'saut-' + port);
  const s = { port, sorti: null, journal: '' };
  s.p = spawn('node', ['--import', path.resolve(import.meta.dirname, 'horloge-serveur.mjs'), OUT], { env: { ...process.env, RENDER: '', CLIENT_DIST: dir, PORT: String(port), HORLOGE_SAUT: saut, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  serveurs.push(s);
  s.p.stderr.on('data', d => { s.journal += d; });
  s.p.on('exit', (code, sig) => { s.sorti = code ?? sig; });
  await new Promise((res, rej) => { s.p.stdout.on('data', d => { s.journal += d; if (String(d).includes('localhost')) res(); }); s.p.on('exit', c => rej(new Error('serveur arrêté ' + c + s.journal))); });
  s.avance = async ms => { fs.rmSync(saut + '.ok', { force: true }); fs.writeFileSync(saut, String(ms)); s.p.kill('SIGUSR2'); await jusqua(() => fs.existsSync(saut + '.ok')); };
  return s;
}

/** Un téléphone nu. */
async function phone(s, { origine, hello = { v: PROTO }, entetes = {} } = {}) {
  const ws = new VraiWS(`ws://127.0.0.1:${s.port}/ws`, { headers: { ...(origine ? { origin: origine } : {}), ...entetes } });
  const q = { ws, l: [], ferme: null, send: o => ws.send(typeof o === 'string' ? o : JSON.stringify(o)), a: t => q.l.find(m => m.t === t) };
  ws.onmessage = e => q.l.push(JSON.parse(String(e.data)));
  ws.onclose = e => { q.ferme = e.code; };
  q.ouvert = await new Promise(res => { ws.onopen = () => res(true); ws.onerror = () => res(false); });
  if (q.ouvert && hello) { q.send({ t: 'hello', name: 'Zoé', color: 0, ...hello }); await jusqua(() => q.a('welcome') || q.a('non')); }
  phones.push(q);
  return q;
}
const st = (x, y) => ({ t: 'st', m: 0, x, y, h: 0, steer: 0 });

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 't156-'));
  await build({ entryPoints: [SERVER + '/index.ts'], bundle: true, platform: 'node', format: 'esm', external: ['ws'], outfile: OUT, logLevel: 'silent' });
}, 30000);
afterEach(() => { disconnect(); for (const q of phones) q.ws.close(); for (const s of serveurs) s.p.kill('SIGKILL'); phones = []; serveurs = []; });
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('serveur seul sur internet', () => {
  it('origine : la page publique et les pages locales entrent (port différent compris), les autres sont refusées à la poignée de main', async () => {
    const s = await serveur();
    for (const o of ['https://guillim.github.io', 'http://localhost:5173', 'http://192.168.1.20:4000', undefined]) expect((await phone(s, { origine: o })).a('welcome'), String(o)).toBeTruthy();
    for (const o of ['https://exemple.fr', 'https://claude.ai', 'http://guillim.github.io', 'https://guillim.github.io.exemple.fr', 'null']) expect((await phone(s, { origine: o })).ouvert, o).toBe(false);
  });
  it('protocole différent ou absent : « non, version », et rien d\'autre', async () => {
    const s = await serveur();
    for (const hello of [{ v: PROTO + 1 }, { v: undefined }]) {
      const q = await phone(s, { hello });
      await jusqua(() => q.ferme);
      expect(q.l).toEqual([{ t: 'non', why: 'version', v: PROTO }]);
      expect(q.ferme).toBe(4000);
    }
  });
  it('plein : joueurs en tout, salles, adresse', async () => {
    const s = await serveur({ LIMITE_JOUEURS: '3' });
    for (let k = 0; k < 3; k++) expect((await phone(s)).a('welcome')).toBeTruthy();
    expect((await phone(s)).a('non')?.why).toBe('complet');
    const t = await serveur({ LIMITE_SALLES: '1' });
    for (let k = 0; k < 12; k++) await phone(t, { entetes: {} });
    expect(phones.at(-1).a('welcome')).toBeTruthy();
    expect((await phone(t)).a('non')?.why).toBe('complet');
    const u = await serveur({ LIMITE_PAR_ADRESSE: '2', RENDER: '1' });
    const de = ip => phone(u, { entetes: { 'x-forwarded-for': ip + ', 10.0.0.1' } });
    for (let k = 0; k < 2; k++) expect((await de('203.0.113.1')).a('welcome')).toBeTruthy();
    const trop = await de('203.0.113.1');
    await jusqua(() => trop.a('non'));
    expect(trop.a('non')?.why).toBe('complet');
    expect((await de('203.0.113.2')).a('welcome')).toBeTruthy();
    expect(u.journal).not.toMatch(/203\.0|Zoé/);
  });
  it('sans `hello` en 10 s : fermé ; témoin, celui qui l\'a dit reste', async () => {
    const s = await serveur(), muet = await phone(s, { hello: null }), bavard = await phone(s);
    await s.avance(8000); await sleep(700);
    expect(muet.ferme).toBeNull();
    await s.avance(2500);
    expect(await jusqua(() => muet.ferme !== null)).toBe(true);
    expect(bavard.ferme).toBeNull();
  });
  it('60 s sans message : retiré ; 10 min sans bouger : renvoyé, même s\'il envoie toujours sa position', async () => {
    const s = await serveur(), tait = await phone(s), pose = await phone(s), marche = await phone(s), agit = await phone(s);
    const tous = async (x, k) => { pose.send(st(10 + k % 2, 10)); marche.send(st(x, 20)); agit.send(st(30, 30)); agit.send({ t: 'emote', e: 0 }); await sleep(40); };
    let x = 0;
    for (let k = 0; k < 2; k++) { await s.avance(25_000); await tous(x += 4, k); }
    await sleep(700);
    expect(tait.ferme).toBeNull();
    await s.avance(12_000); await tous(x += 4, 0);
    expect(await jusqua(() => tait.ferme !== null)).toBe(true);
    expect(tait.a('non')?.why).toBe('muet');
    expect([pose.ferme, marche.ferme, agit.ferme]).toEqual([null, null, null]);
    for (let k = 0; k < 12; k++) { await s.avance(50_000); await tous(x += 4, k); }
    expect(await jusqua(() => pose.ferme !== null)).toBe(true);
    expect(pose.a('non')?.why).toBe('absent');
    expect([marche.ferme, agit.ferme]).toEqual([null, null]);
  });
  it('débit : ce qu\'un téléphone honnête envoie passe ; un déluge est coupé', async () => {
    const s = await serveur(), honnete = await phone(s), deluge = await phone(s);
    // 3 s de coupure à 15 états par seconde, arrivés d'un coup, puis la rafale de chocs de multi.mjs
    for (let k = 0; k < 150; k++) honnete.send(st(k % 3, 0));
    honnete.send({ t: 'emote', e: 0 });
    for (let k = 0; k < 2000; k++) deluge.send(st(k % 3, 0));
    expect(await jusqua(() => deluge.ferme !== null)).toBe(true);
    expect(deluge.ferme).toBe(1008);
    expect(honnete.ferme).toBeNull();
    expect(await jusqua(() => deluge.l.length > 0)).toBe(true);
  });
  it('un message mal formé n\'arrête pas le serveur', async () => {
    const s = await serveur(), q = await phone(s);
    for (const m of ['null', '12', '"x"', '{', '{"t":"hug","to":{}}', '{"t":"st","fp":[null],"cs":[1]}']) q.send(m);
    expect((await phone(s)).a('welcome')).toBeTruthy();
    expect(s.sorti).toBeNull();
  });
  it('compressé ; /health ne dit que ok et le protocole ; sur Render, `/` renvoie à la page et rien n\'est servi', async () => {
    fs.writeFileSync(path.join(dir, 'index.html'), 'page locale');
    const local = await serveur(), enligne = await serveur({ RENDER: '1' });
    expect((await phone(local)).ws.extensions).toContain('permessage-deflate');
    const get = (s, u) => fetch(`http://127.0.0.1:${s.port}${u}`, { redirect: 'manual' });
    expect(await (await get(enligne, '/health')).json()).toEqual({ ok: true, proto: PROTO });
    const r = await get(enligne, '/');
    expect([r.status, r.headers.get('location')]).toEqual([302, PAGE_URL]);
    expect((await get(enligne, '/index.html')).status).toBe(404);
    expect(await (await get(local, '/')).text()).toBe('page locale');
    fs.rmSync(path.join(dir, 'index.html'));
  });
  it('SIGTERM : les téléphones sont prévenus, fermés proprement, le processus sort', async () => {
    const s = await serveur(), q = await phone(s);
    s.p.kill('SIGTERM');
    expect(await jusqua(() => s.sorti !== null && q.ferme !== null)).toBe(true);
    expect([s.sorti, q.ferme, !!q.a('bye')]).toEqual([0, 1001, true]);
  });
});

describe('la page (net.ts) contre le serveur', () => {
  const delais = { ...DELAIS };
  let avis = [], caches = false, voir = () => {};
  /** La page publique : ses connexions vers le serveur public sont menées au serveur d'essai, sur un autre port. */
  const page = port => {
    avis = [];
    globalThis.location = { protocol: 'https:', hostname: 'guillim.github.io', host: 'guillim.github.io' };
    globalThis.window = globalThis;
    globalThis.WebSocket = class extends VraiWS { constructor(u) { expect(u).toBe(`wss://${SERVEUR_PUBLIC}/ws`); super(`ws://127.0.0.1:${port}/ws`, { headers: { origin: 'https://guillim.github.io' } }); } };
    lien.onAvis = a => avis.push(a);
  };
  afterEach(() => { Object.assign(DELAIS, delais); globalThis.WebSocket = DeNode; delete globalThis.location; delete globalThis.window; });
  const hello = () => ({ name: 'Zoé', color: 0 });

  it('serveur qui répond tard (endormi) : la page insiste et finit par entrer, sans déclarer d\'échec', async () => {
    const port = await libre(), echecs = [];
    page(port);
    connect(hello, r => echecs.push(r ?? 'absent'));
    await sleep(4000);
    expect([lien.online, echecs]).toEqual([false, []]);
    await serveur({}, port);
    expect(await jusqua(() => lien.online, 5000)).toBe(true);
    expect([echecs, avis]).toEqual([[], []]);
  }, 20000);
  it('SIGTERM puis redémarrage : « perdu », puis la page revient d\'elle-même', async () => {
    const s = await serveur();
    page(s.port);
    connect(hello);
    expect(await jusqua(() => lien.online)).toBe(true);
    s.p.kill('SIGTERM');
    expect(await jusqua(() => !lien.online)).toBe(true);
    expect(avis).toEqual(['perdu']);
    await jusqua(() => s.sorti !== null);
    await sleep(1500);
    await serveur({}, s.port);
    expect(await jusqua(() => lien.online, 8000)).toBe(true);
    expect(avis).toEqual(['perdu', 'retrouve']);
  }, 20000);
  it('serveur disparu plus longtemps que le délai de retour : abandon, plus aucun essai', async () => {
    const s = await serveur();
    page(s.port);
    DELAIS.retour = 2000;
    connect(hello);
    await jusqua(() => lien.online);
    s.p.kill('SIGKILL');
    expect(await jusqua(() => avis.includes('abandon'), 8000)).toBe(true);
    await serveur({}, s.port);
    await sleep(3000);
    expect([lien.online, avis]).toEqual([false, ['perdu', 'abandon']]);
  }, 20000);
  it('refus : complet avant d\'entrer ; immobile 10 min en partie, sans retour', async () => {
    const plein = await serveur({ LIMITE_JOUEURS: '0' }), echecs = [];
    page(plein.port);
    connect(hello, r => echecs.push(r));
    expect(await jusqua(() => echecs.length > 0)).toBe(true);
    await sleep(2000);
    expect(echecs).toEqual(['complet']);
    const s = await serveur({ MUET_MS: '1e12' });
    page(s.port);
    connect(hello);
    await jusqua(() => lien.online);
    await s.avance(601_000);
    expect(await jusqua(() => !lien.online)).toBe(true);
    await sleep(2500);
    expect([lien.online, avis]).toEqual([false, ['absent']]);
  }, 20000);
});
