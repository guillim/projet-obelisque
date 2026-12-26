// T180 : personne n'est hôte, le serveur tient la partie. Le premier arrivé s'en va (coupé sans au revoir ou fermeture, au volant,
// chat, en plein câlin, ballon en main) : les deux autres jouent toujours ; puis le deuxième : le dernier joue encore, et un nouveau
// venu le rejoint sur la même place. Après un redémarrage du serveur, deux pages se retrouvent sans rien toucher.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CAR_SPAWNS, PROTO } from '@shared/proto';
import { BALLOON_SPOTS } from '@shared/balloon';
import { banc, jusqua, st, VraiWS } from './lien-outils.mjs';

const b0 = banc('departs-test'), { serveur, phone } = b0;
beforeAll(() => b0.construire());
afterEach(() => b0.fermer());
afterAll(() => b0.ranger());

// la voiture 0 à sa place, et à pied à côté
const [VX, VY] = CAR_SPAWNS[0], PRES = [VX + 0.5, VY + 2];
const dernier = (q, t) => q.l.filter(m => m.t === t).at(-1);
const moi = q => q.a('welcome').id;
/** La ligne du joueur `id` dans le dernier instantané reçu par `q`. */
const ligne = (q, id) => dernier(q, 's')?.p.find(l => l[0] === id);
const voit = (q, id, x, y) => jusqua(() => { const l = ligne(q, id); return !!l && Math.hypot(l[2] - x, l[3] - y) < 0.05; });
const envoie = async (q, x, y) => { q.send(st(x, y)); await q.vu(); };

describe('le premier arrivé s\'en va', () => {
  for (const comment of ['coupé sans au revoir', 'fermeture']) for (const etat of ['au volant', 'chat', 'en plein câlin', 'ballon en main'])
    it(`${comment}, ${etat} : les deux autres continuent`, async () => {
      const s = await serveur();
      await s.fige();
      const [a, b, c] = [await phone(s), await phone(s), await phone(s)];
      const [A, B, C] = [moi(a), moi(b), moi(c)];
      const [bx, by] = BALLOON_SPOTS[0];
      const pa = etat === 'au volant' ? PRES : etat === 'ballon en main' ? [bx + 1, by] : [30, 10];
      await envoie(a, ...pa); await envoie(b, 31.5, 10); await envoie(c, -30, 40);
      await s.avance(100);
      if (etat === 'au volant') {
        a.send({ t: 'claim', i: 0 });
        expect(await jusqua(() => a.a('claimed')?.ok)).toBe(true);
        a.send({ t: 'st', m: 1, x: VX, y: VY, h: 1.57, steer: 0, vx: 0, vy: 9 }); await a.vu();
        await s.avance(100);
        expect(await jusqua(() => dernier(b, 's')?.c[0][3] === A)).toBe(true);
      }
      if (etat === 'chat') {
        // qui que soit le chat, B l'amène sur A (ou C vers lui puis lui vers A) jusqu'à ce que A le devienne
        expect(await jusqua(() => dernier(a, 'tag')?.it > 0)).toBe(true);
        for (let k = 0; k < 4 && dernier(a, 'tag').it !== A; k++) {
          const chat = dernier(a, 'tag').it, q = chat === B ? b : c;
          // le temps d'arriver (pas de saut), de quoi toucher, puis retour à sa place
          await s.avance(7000);
          await envoie(q, pa[0] + 0.5, pa[1]); await s.avance(100); await q.vu(); await a.vu();
          await s.avance(1000);
          await envoie(q, q === b ? 31.5 : -30, q === b ? 10 : 40); await s.avance(100); await a.vu();
        }
        // le serveur le dit aux trois, mais B peut lire sa ligne après A
        expect(await jusqua(() => dernier(b, 'tag')?.it === A)).toBe(true);
      }
      if (etat === 'en plein câlin') {
        a.send({ t: 'hug', to: B });
        expect(await jusqua(() => b.a('hug')?.to === B)).toBe(true);
      }
      if (etat === 'ballon en main') {
        a.send({ t: 'bal', i: 0 });
        expect(await jusqua(() => dernier(b, 'bal')?.w === A)).toBe(true);
      }
      if (comment === 'fermeture') a.ws.close(); else a.ws.terminate();
      expect(await jusqua(() => dernier(b, 'roster').l.length === 2 && dernier(c, 'roster').l.length === 2)).toBe(true);
      await s.avance(100);
      expect(await jusqua(() => !ligne(b, A) && !ligne(c, A))).toBe(true);
      // le jeu continue : chacun voit l'autre bouger
      await envoie(b, 32, 11); await envoie(c, -31, 41); await s.avance(100);
      expect(await voit(c, B, 32, 11)).toBe(true);
      expect(await voit(b, C, -31, 41)).toBe(true);
      expect(await jusqua(() => [B, C].includes(dernier(b, 'tag').it) && dernier(c, 'tag').it === dernier(b, 'tag').it)).toBe(true);
      // sa voiture est libre : un autre la prend
      expect(dernier(b, 's').c.every(v => v[3] !== A)).toBe(true);
      if (etat === 'au volant') {
        await s.avance(3000);
        await envoie(c, ...PRES);
        await s.avance(100);
        c.send({ t: 'claim', i: 0 });
        expect(await jusqua(() => c.a('claimed')?.ok)).toBe(true);
      }
      // personne ne reste figé : B, qui était dans le câlin, frappe C aussitôt le temps du câlin passé
      if (etat === 'en plein câlin') {
        await s.avance(5100); await envoie(c, 33, 11); await s.avance(100);
        b.send({ t: 'punch', to: C, c: 0 }); await b.vu();
        expect(await jusqua(() => dernier(c, 'punch')?.from === B)).toBe(true);
      }
      if (etat === 'ballon en main') {
        await s.avance(31_000); await envoie(b, 32, 11); await envoie(c, bx - 1, by); await s.avance(31_000); await envoie(c, bx - 1, by); await s.avance(100);
        c.send({ t: 'bal', i: 0 });
        expect(await jusqua(() => dernier(b, 'bal')?.w === C)).toBe(true);
      }

      // le deuxième s'en va : le dernier joue encore, plus de chat
      if (comment === 'fermeture') b.ws.close(); else b.ws.terminate();
      expect(await jusqua(() => dernier(c, 'roster').l.length === 1)).toBe(true);
      await s.avance(100);
      expect(await jusqua(() => dernier(c, 'tag').it === -1)).toBe(true);
      const n = c.l.filter(m => m.t === 's').length;
      await s.avance(3000); await envoie(c, -28, 42); await s.avance(100);
      expect(await jusqua(() => c.l.filter(m => m.t === 's').length > n)).toBe(true);
      expect(c.ferme).toBeNull();
      // un nouveau venu le rejoint sur la même place
      const d = await phone(s);
      await envoie(d, -26, 42); await s.avance(100);
      expect(await voit(c, moi(d), -26, 42)).toBe(true);
      expect(await voit(d, C, -28, 42)).toBe(true);
      expect(dernier(d, 'roster').l.map(j => j[0]).sort()).toEqual([C, moi(d)].sort());
    });

  it('parti sans que rien ne le dise (réseau coupé) : retiré au bout d\'une minute, sa voiture libérée', async () => {
    const s = await serveur();
    await s.fige();
    const a = await phone(s), b = await phone(s);
    await envoie(a, ...PRES); await envoie(b, 30, 10); await s.avance(100);
    a.send({ t: 'claim', i: 0 });
    expect(await jusqua(() => a.a('claimed')?.ok)).toBe(true);
    await s.avance(31_000); await envoie(b, 30, 10); await s.avance(31_000);
    expect(await jusqua(() => dernier(b, 'roster').l.length === 1)).toBe(true);
    await envoie(b, 31, 10); await s.avance(100);
    expect(await jusqua(() => dernier(b, 's').c[0][3] === -1)).toBe(true);
    expect(b.ferme).toBeNull();
  });
});

describe('le serveur redémarre', () => {
  it('deux pages (net.ts) se retrouvent sur la même place sans rien toucher', async () => {
    let port = 0;
    class WS {
      constructor() { const w = new VraiWS(`ws://127.0.0.1:${port}/ws`); w.binaryType = 'arraybuffer'; return w; }
    }
    vi.stubGlobal('WebSocket', WS); vi.stubGlobal('window', globalThis);
    vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', host: 'localhost' });
    try {
      const s = await serveur();
      port = s.port;
      const pages = [];
      for (const nom of ['Zoé', 'Max']) {
        vi.resetModules();
        const { net, connect, disconnect, sendState } = await import('../src/net');
        const q = { net, disconnect, sendState, avis: [] };
        net.onAvis = a => q.avis.push(a);
        connect(() => ({ v: PROTO, name: nom, color: 0 }));
        pages.push(q);
      }
      const ensemble = () => pages.every(q => q.net.online && q.net.roster.size === 2);
      expect(await jusqua(ensemble)).toBe(true);
      s.p.kill('SIGTERM');
      expect(await jusqua(() => s.sorti !== null && pages.every(q => !q.net.online))).toBe(true);
      await serveur({}, port);
      expect(await jusqua(ensemble)).toBe(true);
      expect(pages.map(q => q.avis)).toEqual([['perdu', 'retrouve'], ['perdu', 'retrouve']]);
      expect(pages.map(q => [...q.net.roster.values()].map(j => j.name).sort())).toEqual([['Max', 'Zoé'], ['Max', 'Zoé']]);
      pages.forEach(q => q.disconnect());
    } finally { vi.unstubAllGlobals(); }
  });
});
