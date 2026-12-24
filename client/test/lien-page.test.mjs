// T156 : la page (src/net.ts) contre le serveur, qui la perd et la retrouve. Sans navigateur ; les minuteries et `performance.now`
// de la page sont une horloge commandée (T161) : on avance le temps et on attend ce que répond le serveur, sans dépendre de la charge
// de la machine. Une seule page à la fois (net.ts est unique) : ces essais se suivent. Outils dans lien-outils.mjs.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import net from 'node:net';
import { PROTO, SERVEUR_PUBLIC } from '@shared/proto';
import { connect, DELAIS, disconnect, net as lien, revenir, sampleRemotes } from '../src/net';
import { banc, jusqua, libre, VraiWS } from './lien-outils.mjs';

const b0 = banc('lien-page-test'), { serveur, phone } = b0;
const DeNode = globalThis.WebSocket;

beforeAll(() => b0.construire(), 120_000);
afterEach(() => { disconnect(); b0.fermer(); vi.useRealTimers(); vi.restoreAllMocks(); });
afterAll(() => b0.ranger());

describe('la page (net.ts) contre le serveur', { timeout: 90_000 }, () => {
  const delais = { ...DELAIS };
  let avis = [], liaisons = [];
  /** La page publique : ses connexions vers le serveur public sont menées au serveur d'essai, sur un autre port. */
  const page = port => {
    avis = []; liaisons = [];
    globalThis.location = { protocol: 'https:', hostname: 'guillim.github.io', host: 'guillim.github.io' };
    globalThis.window = globalThis;
    globalThis.WebSocket = class extends VraiWS { constructor(u) { expect(u).toBe(`wss://${SERVEUR_PUBLIC}/ws`); super(`ws://127.0.0.1:${port}/ws`, { headers: { origin: 'https://guillim.github.io' } }); liaisons.push(this); } };
    lien.onAvis = a => avis.push(a);
  };
  /** Le temps de la page avance ; puis chaque liaison qu'elle vient d'ouvrir a sa réponse (ouverte ou refusée). */
  const avance = async ms => {
    await vi.advanceTimersByTimeAsync(ms);
    expect(await jusqua(() => liaisons.every(l => l.readyState !== 0))).toBe(true);
  };
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] }));
  afterEach(() => { Object.assign(DELAIS, delais); globalThis.WebSocket = DeNode; delete globalThis.location; delete globalThis.window; });
  const hello = () => ({ name: 'Zoé', color: 0 });
  const enLigne = async () => expect(await jusqua(() => lien.online)).toBe(true);
  const horsLigne = async () => expect(await jusqua(() => !lien.online)).toBe(true);

  it('serveur qui répond tard (endormi) : la page insiste et finit par entrer, sans déclarer d\'échec', async () => {
    const port = await libre(), echecs = [];
    page(port);
    connect(hello, r => echecs.push(r ?? 'absent'));
    await avance(0);
    // un essai toutes les 3 s : bien plus que les deux d'une page d'essai, et plus que les 5 s d'un serveur local
    for (let k = 2; k <= 5; k++) { await avance(2999); expect(liaisons.length).toBe(k - 1); await avance(1); expect(liaisons.length).toBe(k); }
    expect([lien.online, echecs]).toEqual([false, []]);
    await serveur({}, port);
    await avance(3000);
    await enLigne();
    expect([echecs, avis]).toEqual([[], []]);
  });
  // avant l'essai de la trame fausse, qui laisse ce module en JSON
  it('gestes au bout de la trame (T211) : la page les rejoue comme les messages JSON', async () => {
    const s = await serveur();
    page(s.port);
    const recus = [], avant = [lien.onPunch, lien.onEmote];
    lien.onPunch = (...a) => recus.push(['punch', ...a]); lien.onEmote = (...a) => recus.push(['emote', ...a]);
    connect(hello);
    await enLigne();
    const autre = await phone(s);
    const id = autre.a('welcome').id;
    let textes = 0;
    liaisons[0].on('message', (d, binaire) => { if (!binaire && /"t":"(punch|emote)"/.test(String(d))) textes++; });
    autre.send({ t: 'st', m: 0, x: 0, y: 30, h: 0, steer: 0 });
    autre.send({ t: 'punch', to: -1, c: 2 }); autre.send({ t: 'emote', e: 3 });
    expect(await jusqua(() => recus.length === 2)).toBe(true);
    expect(recus).toEqual([['punch', id, -1, 0, 0, 0, 2], ['emote', id, 3]]);
    expect(textes).toBe(0);
    [lien.onPunch, lien.onEmote] = avant;
  });
  it('instantanés compacts (T162) : l\'autre joueur est vu à sa place ; une trame fausse, et la page reprend la liaison en JSON', async () => {
    const s = await serveur();
    page(s.port);
    connect(hello);
    await enLigne();
    const autre = await phone(s);
    autre.send({ t: 'st', m: 0, x: 12.34, y: -56.78, h: 1.5, steer: 0 });
    const vu = () => sampleRemotes(performance.now() + 1000).map(r => [r.x, r.y, r.h]);
    let binaires = 0;
    liaisons[0].on('message', (d, binaire) => { if (binaire) binaires++; });
    expect(await jusqua(() => vu()[0]?.[0] === 12.34)).toBe(true);
    expect(vu()).toEqual([[12.34, -56.78, 1.5]]);
    expect(binaires).toBeGreaterThan(0);
    liaisons[0].emit('message', Uint8Array.of(1, 0, 200).buffer, true);
    expect([lien.online, avis]).toEqual([false, ['perdu']]);
    await avance(3300);
    await enLigne();
    let apres = 0, textes = 0;
    liaisons[1].on('message', (d, binaire) => { if (binaire) apres++; else if (String(d).startsWith('{"t":"s"')) textes++; });
    autre.send({ t: 'st', m: 0, x: 13, y: -56, h: 1.5, steer: 0 });
    expect(await jusqua(() => textes > 2 && vu()[0]?.[0] === 13)).toBe(true);
    expect(apres).toBe(0);
  });
  it('SIGTERM puis redémarrage : « perdu », puis la page revient d\'elle-même', async () => {
    const s = await serveur();
    page(s.port);
    connect(hello);
    await enLigne();
    s.p.kill('SIGTERM');
    await horsLigne();
    expect(avis).toEqual(['perdu']);
    expect(await jusqua(() => s.sorti !== null)).toBe(true);
    // le premier essai (0,3 à 3,3 s après la coupure) ne trouve personne
    await avance(3300);
    expect(liaisons.length).toBeGreaterThan(1);
    expect(lien.online).toBe(false);
    await serveur({}, s.port);
    await avance(6250);
    await enLigne();
    expect(avis).toEqual(['perdu', 'retrouve']);
  });
  it('serveur disparu plus longtemps que le délai de retour : abandon, plus aucun essai', async () => {
    const s = await serveur();
    page(s.port);
    DELAIS.retour = 2000;
    connect(hello);
    await enLigne();
    s.p.kill('SIGKILL');
    await horsLigne();
    for (let k = 0; k < 40 && !avis.includes('abandon'); k++) await avance(500);
    expect(avis).toEqual(['perdu', 'abandon']);
    const essais = liaisons.length;
    expect(await jusqua(() => s.sorti !== null)).toBe(true);
    await serveur({}, s.port);
    await avance(60_000);
    expect([lien.online, liaisons.length, avis]).toEqual([false, essais, ['perdu', 'abandon']]);
  });
  it('refus : complet avant d\'entrer ; immobile 10 min en partie, sans retour', async () => {
    const plein = await serveur({ LIMITE_JOUEURS: '0' }), echecs = [];
    page(plein.port);
    connect(hello, r => echecs.push(r));
    expect(await jusqua(() => echecs.length > 0)).toBe(true);
    await avance(60_000);
    expect([echecs, liaisons.length]).toEqual([['complet'], 1]);
    const s = await serveur({ MUET_MS: '1e12' });
    page(s.port);
    connect(hello);
    await enLigne();
    await s.avance(601_000);
    await horsLigne();
    await avance(60_000);
    expect([lien.online, liaisons.length, avis]).toEqual([false, 1, ['absent']]);
  });
  it('coupure muette (rien ne passe plus, rien ne se ferme) : la page rappelle avec son jeton et reprend sa place', async () => {
    const s = await serveur(), liens = [];
    const relais = net.createServer(c => { const v = net.connect(s.port, '127.0.0.1'), l = { mort: false, c, v }; liens.push(l); c.on('data', d => { if (!l.mort) v.write(d); }); v.on('data', d => { if (!l.mort) c.write(d); }); c.on('error', () => {}); v.on('error', () => {}); c.on('close', () => { if (!l.mort) v.destroy(); }); v.on('close', () => c.destroy()); });
    const port = await libre();
    await new Promise(r => relais.listen(port, r));
    const temoin = await phone(s);
    page(port);
    DELAIS.silence = 1500;
    connect(hello);
    await enLigne();
    const id = lien.id;
    let recus = 0;
    liaisons[0].on('message', () => recus++);
    const unMessage = async () => { const n = recus; expect(await jusqua(() => recus > n)).toBe(true); };
    // témoin : tant que les instantanés arrivent, la liaison n'est pas jugée morte
    for (let k = 0; k < 5; k++) { await unMessage(); await avance(1000); }
    expect([lien.online, liaisons.length, avis]).toEqual([true, 1, []]);
    liens[0].mort = true;
    for (let k = 0; k < 3 && !avis.includes('perdu'); k++) await avance(1000);
    expect(avis).toEqual(['perdu']);
    await avance(3300);
    expect(await jusqua(() => avis.includes('retrouve'))).toBe(true);
    await temoin.vu();
    expect([lien.id, temoin.l.filter(m => m.t === 'roster').at(-1).l.length]).toEqual([id, 2]);
    disconnect();
    for (const l of liens) { l.c.destroy(); l.v.destroy(); }
    relais.close();
  });
  it('redéploiement : on rappelle en quelques secondes, chacun après un délai tiré au sort', async () => {
    // tirage le plus bas, puis le plus haut : l'essai part à 0,3 s, puis à 3,3 s, ni avant ni après
    for (const [tirage, delai] of [[0, 300], [0.999, 3297]]) {
      const s = await serveur();
      page(s.port);
      connect(hello);
      await enLigne();
      vi.spyOn(Math, 'random').mockReturnValue(tirage);
      s.p.kill('SIGTERM');
      await horsLigne();
      expect(await jusqua(() => s.sorti !== null)).toBe(true);
      await serveur({}, s.port);
      await avance(delai - 1);
      expect(liaisons.length).toBe(1);
      await avance(2);
      expect(liaisons.length).toBe(2);
      await enLigne();
      vi.restoreAllMocks();
      disconnect();
    }
  });
  it('renvoyé pour immobilité : un seul geste (revenir) le ramène', async () => {
    const s = await serveur({ MUET_MS: '1e12' });
    page(s.port);
    connect(hello);
    await enLigne();
    await s.avance(601_000);
    expect(await jusqua(() => avis.includes('absent'))).toBe(true);
    revenir();
    await enLigne();
    expect(avis).toEqual(['absent', 'retrouve']);
  });
});
