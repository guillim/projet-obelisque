// T156 : un serveur seul sur internet. Sans navigateur : des clients Node contre le vrai serveur construit depuis server/. Outils dans
// lien-outils.mjs ; la page qui perd ce serveur et le retrouve : lien-page.test.mjs.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { CAR_SPAWNS, MAX_PLAYERS, PAGE_URL, PROTO } from '@shared/proto';
import { envoyer, LIMITES } from '../../server/garde';
import { banc, jusqua, sleep, st } from './lien-outils.mjs';

const b0 = banc('lien-test'), { serveur, phone } = b0;
const PUBLIQUE = 'https://guillim.github.io';
let dir = '';

beforeAll(async () => { await b0.construire(); dir = b0.dir; }, 120_000);
afterAll(() => b0.ranger());

// côte à côte : chaque essai a ses serveurs et ses téléphones, qui ne se gênent pas
describe.concurrent('serveur seul sur internet', { timeout: 90_000 }, () => {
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
  it('plein : une seule place de 48, puis « complet » ; une seule adresse (Wi-Fi d\'amis, opérateur mobile) peut la remplir', async () => {
    const s = await serveur({ RENDER: '1' });
    const de = ip => phone(s, { origine: PUBLIQUE, entetes: { 'cf-connecting-ip': ip } });
    const tous = [];
    for (let k = 0; k < MAX_PLAYERS; k++) tous.push(await de('203.0.113.1'));
    expect(MAX_PLAYERS).toBe(48);
    expect(tous.filter(q => q.a('welcome')).length).toBe(48);
    // tous dans la même : le dernier voit la liste des 48
    expect(await jusqua(() => tous[47].l.some(m => m.t === 'roster' && m.l.length === 48))).toBe(true);
    for (const autre of [await de('203.0.113.1'), await de('203.0.113.2')]) {
      await jusqua(() => autre.a('non'));
      expect(autre.a('non')?.why).toBe('complet');
    }
    expect(s.journal).not.toMatch(/203\.0|Zoé/);
  });
  it('par adresse : joueurs et connexions bornés, une adresse ne prend pas toutes les prises du serveur', async () => {
    const u = await serveur({ LIMITE_PAR_ADRESSE: '2', LIMITE_PRISES_PAR_ADRESSE: '5', RENDER: '1' });
    const de = (ip, o) => phone(u, { origine: PUBLIQUE, entetes: { 'cf-connecting-ip': ip }, ...o });
    for (let k = 0; k < 2; k++) expect((await de('203.0.113.1')).a('welcome')).toBeTruthy();
    const trop = await de('203.0.113.1');
    await jusqua(() => trop.a('non'));
    expect(trop.a('non')?.why).toBe('complet');
    await jusqua(() => trop.ferme);
    // trois connexions de plus sans `hello` : la sixième est refusée à la poignée de main, une autre adresse entre toujours
    for (let k = 0; k < 3; k++) expect((await de('203.0.113.1', { hello: null })).ouvert).toBe(true);
    expect((await de('203.0.113.1', { hello: null })).ouvert).toBe(false);
    expect((await de('203.0.113.2')).a('welcome')).toBeTruthy();
    expect(LIMITES.prises - LIMITES.prisesParAdresse).toBeGreaterThanOrEqual(MAX_PLAYERS);
    expect(LIMITES.prisesParAdresse).toBeGreaterThanOrEqual(LIMITES.parAdresse);
  });
  it('sans `hello` en 10 s : fermé ; témoin, celui qui l\'a dit reste', async () => {
    const s = await serveur();
    await s.fige();
    const muet = await phone(s, { hello: null }), bavard = await phone(s);
    await s.avance(8000); await muet.vu();
    expect(muet.ferme).toBeNull();
    await s.avance(2500);
    expect(await jusqua(() => muet.ferme !== null)).toBe(true);
    expect(bavard.ferme).toBeNull();
  });
  it('60 s sans message : retiré ; 10 min sans bouger : renvoyé, même s\'il envoie toujours sa position', async () => {
    const s = await serveur(), tait = await phone(s), pose = await phone(s), marche = await phone(s), agit = await phone(s);
    const tous = async (x, k) => { pose.send(st(10 + k % 2, 10)); marche.send(st(x, 20)); agit.send(st(30, 30)); agit.send({ t: 'emote', e: 0 }); await Promise.all([pose.vu(), marche.vu(), agit.vu()]); };
    let x = 0;
    for (let k = 0; k < 2; k++) { await s.avance(25_000); await tous(x += 4, k); }
    await tait.vu();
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
    await honnete.vu();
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
    await a.vu(); await b.vu();
    const n = () => [b.l.filter(m => m.t === 'roster').length, a.l.filter(m => m.t === 'welcome').length], avant = n();
    for (let k = 0; k < 20; k++) a.send({ t: 'hello', v: PROTO, name: 'Zoé', color: 0 });
    await a.vu(); await b.vu();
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
    await a2.vu(); await b.vu();
    expect(b.l.filter(m => m.t === 'roster').at(-1).l.map(e => e[0]).sort()).toEqual([id, b.a('welcome').id].sort());
    expect(JSON.stringify(b.l.filter(m => m !== b.a('welcome')))).not.toContain(jeton);
    expect(s.journal).not.toContain(jeton);
  });
  it('relais sans délai : ami, tour et fin d\'escalade ont une cadence ; les deux envois d\'un changement d\'ami passent', async () => {
    const s = await serveur(), a = await phone(s), b = await phone(s);
    for (let k = 0; k < 5; k++) a.send(st(0, 20));
    await a.vu();
    // heure figée : aucune cadence ne se recharge pendant la rafale, si lente que soit la machine
    await s.fige();
    a.send({ t: 'npc', i: 1, k: 5, c: 0, x: 0, y: 20, h: 0 });
    a.send({ t: 'npc', i: 2, k: 5, c: 1, x: 0, y: 20, h: 0 });
    await a.vu(); await b.vu();
    expect(b.l.filter(m => m.t === 'npc').length).toBe(2);
    for (let k = 0; k < 30; k++) { a.send({ t: 'npc', i: 1, k: 5, c: 0, x: 0, y: 20, h: 0 }); a.send({ t: 'grimpe', mv: 0 }); }
    await a.vu(); await b.vu();
    expect(b.l.filter(m => m.t === 'npc').length).toBeLessThanOrEqual(5);
    expect(b.l.filter(m => m.t === 'grimpe').length).toBeLessThanOrEqual(2);
    a.send({ t: 'claim', i: 0, re: true });
    a.send({ ...st(0, 20), m: 1 });
    await a.vu(); await b.vu();
    const n = () => b.l.filter(m => m.t === 'board').length, avant = n();
    for (let k = 0; k < 20; k++) a.send({ t: 'lap', time: 100 - k });
    await a.vu(); await b.vu();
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
    // mémoire résidente du serveur en Mio : `ps` la donne en Kio sur Linux comme sur macOS, qui n'a pas /proc
    const rss = () => +execFileSync('ps', ['-o', 'rss=', '-p', String(s.p.pid)]) / 1024;
    for (const q of mech) q.send(st(5, 5));
    await sleep(500);
    const r0 = rss(), n0 = temoin.l.length, t0 = Date.now();
    const tm = setInterval(() => { for (const q of mech) if (q.ws.readyState === 1) for (let k = 0; k < 3; k++) { q.send({ t: 'hello', v: PROTO, name: 'Zoé', color: 0 }); q.send({ t: 'npc', i: 1, k: 5, x: 5, y: 5, h: 0 }); q.send({ t: 'grimpe', mv: 0 }); } }, 200);
    const pires = [];
    for (let k = 0; k < 10; k++) { await sleep(1000); pires.push(rss()); }
    clearInterval(tm);
    const parS = (temoin.l.length - n0) / ((Date.now() - t0) / 1000);
    expect(Math.max(...pires) - r0).toBeLessThan(60);
    // 15 instantanés, et les relais d'ami et d'escalade des 11 à leur cadence (2 et 5 par seconde chacun)
    expect(parS).toBeLessThan(110);
  });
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
    const s = await serveur({ TRAFIC_PLEIN: '3000', TRAFIC_COUPE: '15000', MUET_MS: '1e12', ABSENT_MS: '1e12' }), a = await phone(s);
    const tm = setInterval(() => a.send(st(Math.random() * 20, 20)), 60);
    let k = 0, b;
    do { await sleep(150); b = await phone(s); b.ws.close(); } while (!b.a('non') && ++k < 100);
    expect(b.a('non')?.why).toBe('quota');
    expect(a.ferme).toBeNull();
    expect(await jusqua(() => a.ferme !== null, 60_000)).toBe(true);
    clearInterval(tm);
    expect(a.a('non')?.why).toBe('quota');
    await s.avance(25 * 3600_000);
    expect((await phone(s)).a('welcome')).toBeTruthy();
  });
});

