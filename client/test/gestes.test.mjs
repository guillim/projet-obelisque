// T211 : les gestes des autres joueurs voyagent au bout de la trame (shared/instantane.ts) au lieu d'un JSON envoyé à tous ;
// JSON tout de suite à qui ils concernent et aux pages d'avant ; rien à qui est à plus de LOIN de l'auteur. Et ce que la
// relecture n'avait pas couvert : plafond de joueurs au-delà de MAX_PLAYERS, départs en pleine prise, conducteur coupé.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CAR_SPAWNS, MAX_PLAYERS, PROTO } from '@shared/proto';
import { avecGestes, ecrit, entiers, geste, GESTES_MAX, lecteur, TRAME_MAX } from '@shared/instantane';
import { duoEndAt, duoFreeAt } from '@shared/duo';
import { banc, jusqua, st } from './lien-outils.mjs';

const b0 = banc('gestes-test'), { serveur, phone } = b0;
beforeAll(() => b0.construire());
afterEach(() => b0.fermer());
afterAll(() => b0.ranger());

describe('les gestes au bout de la trame', () => {
  const O = [
    { t: 'punch', from: 7, to: -1, c: 0, k: 0 }, { t: 'punch', from: 300, to: 12, c: 4, k: 2 }, { t: 'kick', from: 9, to: 2, c: 2, k: 3 },
    { t: 'emote', from: 4000, e: 8 }, { t: 'npc', from: 3, i: 35, k: 1, c: 2, r: 2, x: -1150.25, y: 36.5, h: -3.14 },
    { t: 'grimpe', from: 5, mv: 3, d: 0.93, h: 1.2, z: 1.2, x: -40.51, y: 12.03, dx: -0.71, dy: 0.7 },
  ];
  const trame = () => ecrit(null, entiers({ p: [[1, 0, 1, 2, 0, -1, 0, 0, 0, 0, 0]], c: [], a: [], g: [] }));
  it('relus comme les messages JSON qu\'ils remplacent ; un autre relais reste en JSON', () => {
    const t = trame(); t[0] = 2;
    // trame 2 minimale : aucun joueur, aucun parti, ni voiture, ni abscisse, ni teinte
    const vide = Uint8Array.from([2, 1, 0, 0, 0, 0, 0, 0]);
    const lu = lecteur()(avecGestes(vide, O.map(geste)));
    expect(lu.gestes).toEqual(O);
    expect(lecteur()(vide).gestes).toEqual([]);
    expect(geste(O[0]).length).toBeLessThanOrEqual(3);
    expect(geste({ t: 'hug', from: 1, to: 2 })).toBeNull();
    // coupée ou avec un type inconnu : refusée
    const pleine = avecGestes(vide, O.map(geste));
    expect(lecteur()(pleine.slice(0, -1))).toBeNull();
    expect(lecteur()(avecGestes(vide, [[7]]))).toBeNull();
  });
  it('une trame entière de la place pleine avec autant de gestes que permis reste lisible', () => {
    const p = Array.from({ length: MAX_PLAYERS }, (_, i) => [4000 + i, 1, -1100.11, -1100.11, -3.14, 7, -1.2, 1.6, 8, 12, 1, -90, -90, 17.5, -7]);
    const c = Array.from({ length: 16 }, () => [-1100.11, -1100.11, -3.14, 4000, 63999]);
    const t = ecrit(null, entiers({ p, c, a: Array(14).fill(2000.5), g: Array(14).fill(200) }));
    const gros = geste({ ...O[5], from: 4000, x: -1100.11, y: -1100.11 });
    expect(t.length + GESTES_MAX * gros.length + 2).toBeLessThan(TRAME_MAX);
  });
});

/** Un téléphone qui lit les trames binaires : `gestes` reçus dans les trames, `l` les messages JSON, `periode` de chaque joueur. */
async function page(s, plus = { c: 1, r: 1, g: 1 }) {
  const q = await phone(s, { hello: null }), lit = lecteur();
  q.gestes = []; q.periode = new Map(); q.trames = 0;
  q.ws.onmessage = e => {
    if (typeof e.data === 'string') { q.l.push(JSON.parse(e.data)); return; }
    const lu = lit(new Uint8Array(e.data));
    q.trames++; q.gestes.push(...lu.gestes ?? []);
    lu.periodes?.forEach((v, k) => q.periode.set(lu.p[k][0], v));
  };
  q.ws.binaryType = 'arraybuffer';
  q.send({ t: 'hello', v: PROTO, name: 'Zoé', color: 0, ...plus });
  await jusqua(() => q.a('welcome') || q.a('non'));
  q.id = q.a('welcome')?.id;
  return q;
}
const va = async (q, x, y, h = 0) => { q.send({ ...st(x, y), h }); await q.vu(); };
/** Quelques tours : les rangs sont refaits un tour sur trois, un rythme plus lent annoncé neuf tours. */
async function tours(s, q, n = 14) { for (let i = 0; i < n; i++) { const t = q.trames; await s.avance(70); await jusqua(() => q.trames > t); } }
const recus = (q, t) => [...q.l.filter(m => m.t === t), ...q.gestes.filter(m => m.t === t)];

/** `n` pages, rangées pour que le chat du jeu (toujours envoyé à plein rythme) soit la dernière : on le tire avant de placer. */
async function sansChatDevant(s, n) {
  const l = [];
  for (let i = 0; i < n; i++) { l.push(await page(s)); await va(l[i], -40, 5 * i); }
  await s.avance(100);
  const chat = () => l[0].l.filter(m => m.t === 'tag').at(-1)?.it;
  expect(await jusqua(() => chat() > 0)).toBe(true);
  const it = chat();
  await s.avance(3000);
  return l.sort((a, b) => (a.id === it) - (b.id === it));
}

describe('qui reçoit un geste, et comment', () => {
  it('concerné : JSON ; les autres : dans la trame ; page d\'avant : JSON ; l\'auteur d\'un coup dans le vide : en quelques octets', async () => {
    const s = await serveur();
    await s.fige();
    const a = await page(s), b = await page(s), c = await page(s), ancienne = await page(s, { c: 1, r: 1 });
    await va(a, 30, 10); await va(b, 31, 10, Math.PI); await va(c, 28, 10); await va(ancienne, 29, 12);
    await tours(s, a, 3);
    const dans = (q, t) => jusqua(() => q.gestes.some(m => m.t === t));
    a.send({ t: 'punch', to: -1, c: 2 }); a.send({ t: 'emote', e: 3 }); a.send({ t: 'grimpe', mv: 0 });
    a.send({ t: 'npc', i: 4, k: 1, c: 1, r: 1, x: 30.5, y: 10, h: 1 }); await a.vu();
    await s.avance(100);
    for (const t of ['punch', 'emote', 'grimpe', 'npc']) {
      expect(await dans(b, t)).toBe(true); expect(b.a(t)).toBeUndefined();
      expect(await jusqua(() => !!ancienne.a(t))).toBe(true); expect(ancienne.gestes).toEqual([]);
      // le coup revient à son auteur (dans la trame), le reste non
      if (t === 'punch') expect(await dans(a, t)).toBe(true); else expect(recus(a, t)).toEqual([]);
      expect(a.a(t)).toBeUndefined();
      expect(b.gestes.find(m => m.t === t).from).toBe(a.id);
    }
    expect(b.gestes.find(m => m.t === 'punch')).toMatchObject({ to: -1, c: 2, k: 0 });
    await s.avance(1000);
    a.send({ t: 'kick', to: b.id, c: 0 }); await a.vu();
    await s.avance(100);
    expect(await dans(c, 'kick')).toBe(true);
    expect(c.a('kick')).toBeUndefined();
    for (const q of [a, b]) { expect(await jusqua(() => q.a('kick')?.to === b.id)).toBe(true); expect(q.a('kick').dx).toBeGreaterThan(0.9); expect(q.gestes.some(m => m.t === 'kick')).toBe(false); }
  });
  it('à plus de 70 m de l\'auteur : rien du geste, mais qui tient qui arrive', async () => {
    const s = await serveur();
    await s.fige();
    // huit voisins autour du joueur lointain : l'auteur n'est plus parmi ses plus proches, toujours envoyés à plein rythme
    const [a, b, loin, ...voisins] = await sansChatDevant(s, 11);
    await va(a, 30, 10); await va(b, 31.5, 10, Math.PI);
    for (const [i, q] of [loin, ...voisins].entries()) await va(q, -60 - i * 1.5, 10);
    await tours(s, loin);
    expect(loin.periode.get(a.id)).toBe(5);
    a.send({ t: 'punch', to: -1, c: 0 }); a.send({ t: 'emote', e: 1 }); a.send({ t: 'npc', i: 4, k: 1, c: 1, r: 1, x: 30, y: 10, h: 0 });
    await a.vu(); await s.avance(100);
    await s.avance(1000);
    a.send({ t: 'take', to: b.id, ox: 31.5, oy: 10, h: 0, sx: 30, sy: 10, dh: 0 }); await a.vu();
    // après la prise : ce câlin-là l'aurait refusée
    a.send({ t: 'npc', i: 4, k: 3, c: 0, r: 1, x: 30, y: 10, h: 0 }); await a.vu();
    await s.avance(300);
    await tours(s, loin, 2);
    expect(await jusqua(() => loin.a('take')?.to === b.id && loin.gestes.length > 0)).toBe(true);
    expect([...recus(loin, 'punch'), ...recus(loin, 'emote')]).toEqual([]);
    expect(recus(loin, 'npc').map(m => m.k)).toEqual([3]);
    // le témoin : à côté de l'auteur, tout arrive
    expect(await jusqua(() => recus(b, 'punch').length === 1 && recus(b, 'emote').length === 1 && recus(b, 'npc').length === 2)).toBe(true);
  });
});

describe('ce que la relecture n\'avait pas couvert', () => {
  it('un réglage de 50 joueurs ne bloque pas le serveur : le 49e est refusé', async () => {
    const s = await serveur({ LIMITE_JOUEURS: '50', LIMITE_PAR_ADRESSE: '60' });
    for (let i = 0; i < MAX_PLAYERS; i++) expect((await phone(s)).a('welcome')).toBeTruthy();
    const q = await phone(s);
    expect(q.a('non')?.why).toBe('complet');
    expect((await (await fetch(`http://127.0.0.1:${s.port}/health`, { signal: AbortSignal.timeout(20_000) })).json()).ok).toBeTruthy();
  });
  it('l\'auteur d\'une prise s\'en va au milieu : la cible agit et redevient saisissable', async () => {
    const s = await serveur();
    await s.fige();
    const a = await page(s), b = await page(s), c = await page(s);
    await va(a, 30, 10); await va(b, 31, 10, Math.PI); await va(c, 32, 10, Math.PI);
    a.send({ t: 'take', to: b.id, ox: 31.5, oy: 10, h: 0, sx: 30, sy: 10, dh: 0 }); await a.vu();
    expect(await jusqua(() => b.a('take')?.from === a.id)).toBe(true);
    await s.avance(1000);
    a.ws.terminate();
    expect(await jusqua(() => c.l.filter(m => m.t === 'roster').at(-1).l.length === 2)).toBe(true);
    await s.avance((duoFreeAt(-1) + 6) * 1000);
    await va(b, 31, 10, 0); await va(c, 32, 10, Math.PI);
    c.send({ t: 'take', to: b.id, ox: 31, oy: 10, h: Math.PI, sx: 32, sy: 10, dh: 0 }); await c.vu();
    expect(await jusqua(() => b.a('take') && b.l.filter(m => m.t === 'take').at(-1).from === c.id)).toBe(true);
    expect(c.a('takeno')).toBeUndefined();
  });
  it('la cible d\'une prise s\'en va au milieu : l\'auteur agit de nouveau ; la prise finie, son partenaire n\'est plus envoyé à plein rythme', async () => {
    const s = await serveur();
    await s.fige();
    const [a, b, ...voisins] = await sansChatDevant(s, 10);
    await va(a, 30, 10); await va(b, 31.5, 10, Math.PI);
    for (const [i, q] of voisins.entries()) await va(q, 30, 13 + 1.5 * i);
    a.send({ t: 'take', to: b.id, ox: 31.5, oy: 10, h: 0, sx: 30, sy: 10, dh: 0 }); await a.vu();
    expect(await jusqua(() => b.a('take')?.from === a.id)).toBe(true);
    // la prise finie, le partenaire part à 90 m (assez tard pour que le saut soit admis)
    await s.avance((duoEndAt(-1) + 1) * 1000);
    await va(b, -60, 10);
    await tours(s, a, 16);
    expect(a.periode.get(b.id)).toBe(5);
    // et au milieu d'une seconde prise, la cible s'en va
    const v = voisins[0];
    await s.avance(8000); await va(v, 31.5, 10, Math.PI);
    a.send({ t: 'take', to: v.id, ox: 31.5, oy: 10, h: 0, sx: 30, sy: 10, dh: 0 }); await a.vu();
    expect(await jusqua(() => v.a('take')?.from === a.id)).toBe(true);
    await s.avance(500);
    v.ws.terminate();
    expect(await jusqua(() => a.l.filter(m => m.t === 'roster').at(-1).l.length === 9)).toBe(true);
    await s.avance((duoEndAt(-1) + 8) * 1000);
    await va(voisins[1], 31.5, 10, Math.PI);
    a.send({ t: 'take', to: voisins[1].id, ox: 31.5, oy: 10, h: 0, sx: 30, sy: 10, dh: 0 }); await a.vu();
    expect(await jusqua(() => voisins[1].a('take')?.from === a.id)).toBe(true);
  });
  it('conducteur coupé sans un mot : retiré au bout du délai, sa voiture se reprend', async () => {
    const s = await serveur({ MUET_MS: '5000' });
    await s.fige();
    const a = await page(s), b = await page(s);
    const [x0, y0] = CAR_SPAWNS[0], y = y0 + 2;
    await va(a, x0 + 0.5, y); await va(b, x0, y);
    a.send({ t: 'claim', i: 0 });
    expect(await jusqua(() => a.a('claimed')?.ok)).toBe(true);
    b.send({ t: 'claim', i: 0 });
    expect(await jusqua(() => b.a('claimed')?.ok === false)).toBe(true);
    await s.avance(4000); await va(b, x0, y); await s.avance(2000);
    expect(await jusqua(() => b.l.filter(m => m.t === 'roster').at(-1).l.length === 1)).toBe(true);
    b.send({ t: 'claim', i: 0 });
    expect(await jusqua(() => b.l.filter(m => m.t === 'claimed').at(-1).ok)).toBe(true);
  });
});
