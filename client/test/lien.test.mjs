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
import http from 'node:http';
import crypto from 'node:crypto';
import { CAR_SPAWNS, PAGE_URL, PROTO, SERVEUR_PUBLIC } from '@shared/proto';
import { connect, DELAIS, disconnect, net as lien, revenir } from '../src/net';
import { envoyer, LIMITES } from '../../server/garde';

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
const PUBLIQUE = 'https://guillim.github.io';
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
    const de = ip => phone(u, { origine: PUBLIQUE, entetes: { 'cf-connecting-ip': ip } });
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
  it('par adresse, ce sont les joueurs entrés qui comptent : des connexions ouvertes ensemble n\'en privent pas les premiers', async () => {
    const s = await serveur({ LIMITE_PAR_ADRESSE: '2' }), quatre = [];
    for (let k = 0; k < 4; k++) quatre.push(await phone(s, { hello: null }));
    for (const q of quatre) { q.send({ t: 'hello', v: PROTO, name: 'Zoé', color: 0 }); await jusqua(() => q.a('welcome') || q.a('non')); }
    expect(quatre.map(q => !!q.a('welcome'))).toEqual([true, true, false, false]);
  });
  it('hello répété : ignoré une fois entré, le reste de la salle n\'en reçoit rien', async () => {
    const s = await serveur(), a = await phone(s), b = await phone(s);
    await sleep(200);
    const n = () => [b.l.filter(m => m.t === 'roster').length, a.l.filter(m => m.t === 'welcome').length], avant = n();
    for (let k = 0; k < 20; k++) a.send({ t: 'hello', v: PROTO, name: 'Zoé', color: 0 });
    await sleep(400);
    expect(n()).toEqual(avant);
  });
  it('toute offre de compression d\'un navigateur est acceptée (nue, forme de Chrome, aucune, fenêtre réduite)', async () => {
    const s = await serveur();
    const poignee = ext => new Promise(res => {
      const h = { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'), Origin: PUBLIQUE };
      if (ext) h['Sec-WebSocket-Extensions'] = ext;
      const r = http.request({ host: '127.0.0.1', port: s.port, path: '/ws', headers: h });
      r.on('upgrade', (rs, sock) => { sock.destroy(); res([101, /permessage-deflate/.test(rs.headers['sec-websocket-extensions'] ?? '')]); });
      r.on('response', rs => res([rs.statusCode, false]));
      r.end();
    });
    expect(await poignee('permessage-deflate')).toEqual([101, true]);
    expect(await poignee('permessage-deflate; client_max_window_bits')).toEqual([101, true]);
    expect(await poignee('')).toEqual([101, false]);
    expect(await poignee('permessage-deflate; server_max_window_bits=10')).toEqual([101, false]);
  });
  it('retour après une coupure muette : le jeton rend la place (même numéro, voiture), le fantôme part aussitôt, même serveur plein', async () => {
    const s = await serveur({ LIMITE_JOUEURS: '2' }), a = await phone(s), b = await phone(s);
    const id = a.a('welcome').id, jeton = a.a('welcome').jeton, [cx, cy] = CAR_SPAWNS[0];
    expect(jeton).toMatch(/^[0-9a-f]{32}$/);
    for (let k = 0; k < 5; k++) a.send(st(cx + 2, cy));
    a.send({ t: 'claim', i: 0 });
    expect(await jusqua(() => a.a('claimed')?.ok)).toBe(true);
    const faux = await phone(s, { hello: { v: PROTO, jeton: String(id) } });
    await jusqua(() => faux.a('non'));
    expect(faux.a('non')?.why).toBe('complet');
    const a2 = await phone(s, { hello: { v: PROTO, jeton } });
    expect(a2.a('welcome')?.id).toBe(id);
    expect(await jusqua(() => a.ferme !== null)).toBe(true);
    a2.send({ t: 'claim', i: 0, re: true });
    expect(await jusqua(() => a2.a('claimed')?.ok)).toBe(true);
    await sleep(200);
    expect(b.l.filter(m => m.t === 'roster').at(-1).l.map(e => e[0]).sort()).toEqual([id, b.a('welcome').id].sort());
    expect(JSON.stringify(b.l.filter(m => m !== b.a('welcome')))).not.toContain(jeton);
    expect(s.journal).not.toContain(jeton);
  });
  it('relais sans délai : ami, tour et fin d\'escalade ont une cadence ; les deux envois d\'un changement d\'ami passent', async () => {
    const s = await serveur(), a = await phone(s), b = await phone(s);
    for (let k = 0; k < 5; k++) a.send(st(0, 20));
    a.send({ t: 'npc', i: 1, k: 5, c: 0, x: 0, y: 20, h: 0 });
    a.send({ t: 'npc', i: 2, k: 5, c: 1, x: 0, y: 20, h: 0 });
    await sleep(300);
    expect(b.l.filter(m => m.t === 'npc').length).toBe(2);
    for (let k = 0; k < 30; k++) { a.send({ t: 'npc', i: 1, k: 5, c: 0, x: 0, y: 20, h: 0 }); a.send({ t: 'grimpe', mv: 0 }); }
    await sleep(300);
    expect(b.l.filter(m => m.t === 'npc').length).toBeLessThanOrEqual(5);
    expect(b.l.filter(m => m.t === 'grimpe').length).toBeLessThanOrEqual(2);
    a.send({ t: 'claim', i: 0, re: true });
    a.send({ ...st(0, 20), m: 1 });
    await sleep(200);
    const n = () => b.l.filter(m => m.t === 'board').length, avant = n();
    for (let k = 0; k < 20; k++) a.send({ t: 'lap', time: 100 - k });
    await sleep(300);
    expect(n() - avant).toBe(1);
  });
  it('une prise qui ne lit plus est fermée au-delà du tampon', () => {
    const faite = [], ws = n => ({ readyState: 1, bufferedAmount: n, send: () => faite.push('envoi'), terminate: () => faite.push('coupe') });
    envoyer(ws(LIMITES.tampon), 'x');
    envoyer(ws(LIMITES.tampon + 1), 'x');
    expect([faite, LIMITES.tampon]).toEqual([['envoi', 'coupe'], 256 * 1024]);
  });
  it('déluge dans les limites pendant 10 s : la mémoire et ce que reçoit un joueur honnête restent stables', async () => {
    const s = await serveur(), temoin = await phone(s), mech = [];
    for (let k = 0; k < 11; k++) mech.push(await phone(s));
    const rss = () => +/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${s.p.pid}/status`, 'utf8'))[1] / 1024;
    for (const q of mech) q.send(st(5, 5));
    await sleep(500);
    const r0 = rss(), n0 = temoin.l.length;
    const tm = setInterval(() => { for (const q of mech) if (q.ws.readyState === 1) for (let k = 0; k < 3; k++) { q.send({ t: 'hello', v: PROTO, name: 'Zoé', color: 0 }); q.send({ t: 'npc', i: 1, k: 5, x: 5, y: 5, h: 0 }); q.send({ t: 'grimpe', mv: 0 }); } }, 200);
    const pires = [];
    for (let k = 0; k < 10; k++) { await sleep(1000); pires.push(rss()); }
    clearInterval(tm);
    const parS = (temoin.l.length - n0) / 10;
    expect(Math.max(...pires) - r0).toBeLessThan(60);
    // 15 instantanés, et les relais d'ami et d'escalade des 11 à leur cadence (2 et 5 par seconde chacun)
    expect(parS).toBeLessThan(110);
  }, 30000);
  it('sur Render : sans origine, refusé ; sans en-tête d\'adresse, on ne compte pas tout le monde pour un ; un en-tête ajouté ne trompe pas', async () => {
    const s = await serveur({ RENDER: '1', LIMITE_PAR_ADRESSE: '2' });
    expect((await phone(s)).ouvert).toBe(false);
    for (let k = 0; k < 6; k++) expect((await phone(s, { origine: PUBLIQUE, entetes: { 'x-forwarded-for': '203.0.113.5' } })).a('welcome'), 'sans cf ' + k).toBeTruthy();
    const faux = k => phone(s, { origine: PUBLIQUE, entetes: { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.' + k, 'true-client-ip': '198.51.100.' + k } });
    for (let k = 0; k < 2; k++) expect((await faux(k)).a('welcome')).toBeTruthy();
    const trop = await faux(2);
    await jusqua(() => trop.a('non'));
    expect(trop.a('non')?.why).toBe('complet');
  });
  it('garde du trafic : au-delà du premier seuil plus de nouveaux, au-delà du second plus personne ; un jour après, on rouvre', async () => {
    const s = await serveur({ TRAFIC_PLEIN: '4000', TRAFIC_COUPE: '30000', MUET_MS: '1e12', ABSENT_MS: '1e12' }), a = await phone(s);
    const tm = setInterval(() => a.send(st(Math.random() * 20, 20)), 60);
    let k = 0, b;
    do { await sleep(500); b = await phone(s); await jusqua(() => b.a('non') || b.a('welcome')); b.ws.close(); } while (!b.a('non') && ++k < 20);
    expect(b.a('non')?.why).toBe('quota');
    expect(a.ferme).toBeNull();
    expect(await jusqua(() => a.ferme !== null, 40000)).toBe(true);
    clearInterval(tm);
    expect(a.a('non')?.why).toBe('quota');
    await s.avance(25 * 3600_000);
    expect((await phone(s)).a('welcome')).toBeTruthy();
  }, 70000);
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
  it('coupure muette (rien ne passe plus, rien ne se ferme) : la page rappelle avec son jeton et reprend sa place', async () => {
    const s = await serveur(), liens = [];
    const relais = net.createServer(c => { const v = net.connect(s.port, '127.0.0.1'), l = { mort: false }; liens.push(l); c.on('data', d => { if (!l.mort) v.write(d); }); v.on('data', d => { if (!l.mort) c.write(d); }); c.on('error', () => {}); v.on('error', () => {}); c.on('close', () => { if (!l.mort) v.destroy(); }); v.on('close', () => c.destroy()); });
    const port = await libre();
    await new Promise(r => relais.listen(port, r));
    const temoin = await phone(s);
    page(port);
    DELAIS.silence = 1500;
    connect(hello);
    expect(await jusqua(() => lien.online)).toBe(true);
    const id = lien.id;
    liens[0].mort = true;
    expect(await jusqua(() => avis.includes('retrouve'), 9000)).toBe(true);
    await sleep(300);
    expect([lien.id, temoin.l.filter(m => m.t === 'roster').at(-1).l.length]).toEqual([id, 2]);
    disconnect();
    relais.close();
  }, 20000);
  it('redéploiement : on rappelle en quelques secondes, chacun après un délai tiré au sort', async () => {
    const attentes = [];
    for (const tirage of [0, 0.999]) {
      const s = await serveur();
      page(s.port);
      connect(hello);
      expect(await jusqua(() => lien.online)).toBe(true);
      const hasard = Math.random;
      Math.random = () => tirage;
      s.p.kill('SIGTERM');
      await jusqua(() => !lien.online);
      const t0 = Date.now();
      await jusqua(() => s.sorti !== null);
      await serveur({}, s.port);
      expect(await jusqua(() => lien.online, 9000)).toBe(true);
      attentes.push(Date.now() - t0);
      Math.random = hasard;
      disconnect();
    }
    expect(attentes[0]).toBeLessThan(2500);
    expect(attentes[1]).toBeGreaterThan(3000);
    expect(attentes[1]).toBeLessThan(6000);
  }, 30000);
  it('renvoyé pour immobilité : un seul geste (revenir) le ramène', async () => {
    const s = await serveur({ MUET_MS: '1e12' });
    page(s.port);
    connect(hello);
    await jusqua(() => lien.online);
    await s.avance(601_000);
    expect(await jusqua(() => avis.includes('absent'))).toBe(true);
    revenir();
    expect(await jusqua(() => lien.online)).toBe(true);
    expect(avis).toEqual(['absent', 'retrouve']);
  }, 20000);
});
