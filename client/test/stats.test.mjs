// T970 : le serveur compte les joueurs (server/stats.ts) : origine, corps, cadence, totaux par jour de Paris, écritures groupées,
// base en panne, arrêt, clé de la page des chiffres. Le dernier essai lance le vrai serveur ; avec LEADERBOARD_PG (base jetable),
// il vérifie aussi la table, le SQL et l'écriture à l'arrêt.
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { baseMemoire, basePostgres } from '../../server/base';
import { ajout, GROUPE_MS, ouvrirStats, REPRISE_MS } from '../../server/stats';
import { serveurHttp } from '../../server/page';
import { banc, jusqua, libre } from './lien-outils.mjs';

const PAGE = 'https://guillim.github.io', CLE = ['cle', 'd', 'essai'].join('-');
const ouverts = [];
async function serveur(base = baseMemoire(), { cle = CLE, surRender = true, heure = { t: Date.parse('2026-03-10T12:00:00Z') } } = {}) {
  const stats = ouvrirStats(base, cle, surRender, () => heure.t), s = serveurHttp((q, r) => stats.http(q, r)), port = await libre();
  await new Promise(r => s.listen(port, r));
  ouverts.push(s);
  const url = `http://127.0.0.1:${port}`;
  const poster = (corps, origine = PAGE, entetes = {}) => fetch(url + '/stats', { method: 'POST', body: typeof corps === 'string' ? corps : JSON.stringify(corps), headers: { ...(origine && { origin: origine }), ...entetes } }).then(r => r.status);
  const lire = (c = cle) => fetch(url + '/stats/donnees', { headers: { 'cf-connecting-ip': '198.51.100.4', ...(c && { 'x-stats-cle': c }) } });
  return { stats, url, poster, lire, heure, base };
}
const total = async (base, jour = '2026-03-10') => (await base.journees(jour)).find(j => j.jour === jour);
afterAll(() => { for (const s of ouverts) { s.closeAllConnections(); s.close(); } });

describe('compter', () => {
  it('totaux du jour de Paris, décidé par le serveur ; les chiffres ne contiennent que des totaux', async () => {
    const s = await serveur();
    for (const c of [{ v: 'nouveau', m: 'solo' }, { v: 'jour', m: 'multi' }, { v: 'repasse', m: 'solo' }, { d: 100 }, { d: 50 }]) expect(await s.poster(c)).toBe(204);
    s.heure.t = Date.parse('2026-03-10T23:30:00Z');
    expect(await s.poster({ v: 'jour', m: 'solo' })).toBe(204);
    const r = await s.lire();
    expect(r.status).toBe(200);
    const { jours } = await r.json();
    expect(jours.length).toBe(30);
    expect(jours[0]).toEqual({ jour: '2026-03-11', nouveaux: 0, revenus: 1, repasses: 0, solo: 1, multi: 0, secondes: 0 });
    expect(jours[1]).toEqual({ jour: '2026-03-10', nouveaux: 1, revenus: 1, repasses: 1, solo: 2, multi: 1, secondes: 150 });
    expect(jours[29].jour).toBe('2026-02-10');
  });
  it('origine refusée, corps refusé ou trop long : rien n’est compté', async () => {
    const s = await serveur(), bon = { v: 'nouveau', m: 'solo' };
    expect(await s.poster(bon, 'https://ailleurs.example')).toBe(403);
    expect(await s.poster(bon, 'http://localhost:5173')).toBe(403);
    expect(await s.poster(bon, null)).toBe(403);
    for (const c of ['x', '[]', 'null', {}, { v: 'nouveau' }, { v: 'autre', m: 'solo' }, { v: 'jour', m: 'autre' }, { d: 0 }, { d: -5 }, { d: 1.5 }, { d: 14401 }, { d: '9' }, { d: 9, v: 'jour' }, { ...bon, id: 'x' }])
      expect(await s.poster(c), JSON.stringify(c)).toBe(422);
    expect(await s.poster('x'.repeat(5000)).catch(() => 413)).toBe(413);
    await s.stats.finir();
    expect(await s.base.journees('2000-01-01')).toEqual([]);
    expect(ajout({ d: 14400 }, 'j').secondes).toBe(14400);
  });
  it('cadence par adresse', async () => {
    const s = await serveur(), de = ip => s.poster({ d: 1 }, PAGE, { 'cf-connecting-ip': ip });
    for (let i = 0; i < 30; i++) expect(await de('203.0.113.7')).toBe(204);
    expect(await de('203.0.113.7')).toBe(429);
    expect(await de('203.0.113.8')).toBe(204);
    s.heure.t += 10_000;
    expect(await de('203.0.113.7')).toBe(204);
  });
  it('écritures groupées ; base en panne : gardé, réessayé plus tard, santé et envois répondent', async () => {
    const memoire = baseMemoire(), ecrits = [];
    let panne = true;
    const base = { ...memoire, compter: async j => { ecrits.push({ ...j }); if (panne) throw Object.assign(new Error('non'), { code: 'X' }); await memoire.compter(j); } };
    const s = await serveur(base), journal = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      // sans passer par le réseau : seule la minuterie des écritures est simulée
      const { Readable } = await import('node:stream');
      const envoyer = () => new Promise(fini => {
        const req = Object.assign(Readable.from([Buffer.from('{"d":10}')]), { url: '/stats', method: 'POST', headers: { origin: PAGE }, socket: {} });
        const res = { writableEnded: false, writeHead: e => { res.etat = e; }, end: () => { res.writableEnded = true; fini(res.etat); } };
        s.stats.http(req, res);
      });
      expect(await envoyer()).toBe(204);
      expect(await envoyer()).toBe(204);
      expect(ecrits).toEqual([]);
      await vi.advanceTimersByTimeAsync(GROUPE_MS);
      expect(ecrits.map(j => j.secondes)).toEqual([20]);
      expect(await envoyer()).toBe(204);
      panne = false;
      await vi.advanceTimersByTimeAsync(REPRISE_MS);
      expect((await total(memoire)).secondes).toBe(30);
      // plus rien à écrire : plus aucune minuterie, la base peut dormir
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); journal.mockRestore(); }
    expect((await fetch(s.url + '/health')).status).toBe(200);
  });
  it('base muette : l’envoi est confirmé sans l’attendre, les chiffres répondent 503', async () => {
    const non = async () => { throw new Error('non'); };
    const s = await serveur({ ...baseMemoire(), compter: () => new Promise(() => {}), journees: non });
    expect(await s.poster({ d: 5 })).toBe(204);
    const m = await serveur({ ...baseMemoire(), journees: non }), journal = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect((await m.lire()).status).toBe(503);
    journal.mockRestore();
  });
  it('à l’arrêt, ce qui attend est écrit', async () => {
    const s = await serveur();
    await s.poster({ d: 42 });
    expect(await total(s.base)).toBeUndefined();
    await s.stats.finir();
    expect((await total(s.base)).secondes).toBe(42);
  });
});

describe('page des chiffres', () => {
  it('sans STATS_CLE elle n’existe pas, et le comptage continue', async () => {
    for (const cle of [undefined, '']) {
      const s = await serveur(baseMemoire(), { cle: cle ?? null });
      expect((await fetch(s.url + '/stats')).status).toBe(404);
      expect((await s.lire('')).status).toBe(404);
      expect((await s.lire(CLE)).status).toBe(404);
      expect(await s.poster({ d: 1 })).toBe(204);
    }
  });
  it('clé absente ou fausse : 401 sans chiffres ; bonne clé en en-tête seulement ; essais bornés', async () => {
    const s = await serveur();
    const page = await fetch(s.url + '/stats');
    expect(page.status).toBe(200);
    expect(page.headers.get('content-security-policy')).toContain("default-src 'none'");
    const texte = await page.text();
    expect(texte).not.toContain(CLE);
    expect(texte).not.toContain('innerHTML');
    for (const c of ['', CLE + 'x', CLE.slice(1)]) { const r = await s.lire(c); expect(r.status).toBe(401); expect(await r.text()).toBe(''); }
    expect((await fetch(s.url + '/stats/donnees?cle=' + CLE, { headers: { 'cf-connecting-ip': '198.51.100.4' } })).status).toBe(401);
    expect((await s.lire()).status).toBe(200);
    for (let i = 0; i < 5; i++) await s.lire('faux');
    expect((await s.lire()).status).toBe(429);
  });
});

describe('vrai serveur', () => {
  const b = banc('stats'), pg = process.env.LEADERBOARD_PG;
  beforeAll(() => b.construire());
  afterAll(() => b.ranger());
  const lire = async s => (await (await fetch(`http://127.0.0.1:${s.port}/stats/donnees`, { headers: { 'x-stats-cle': CLE } })).json()).jours[0];
  const poster = (s, c) => fetch(`http://127.0.0.1:${s.port}/stats`, { method: 'POST', body: JSON.stringify(c), headers: { origin: 'http://localhost:5173' } }).then(r => r.status);
  it('routes branchées dans server/index.ts', async () => {
    const s = await b.serveur({ STATS_CLE: CLE, DATABASE_URL: '' });
    expect(await poster(s, { v: 'nouveau', m: 'multi' })).toBe(204);
    expect(await lire(s)).toMatchObject({ nouveaux: 1, multi: 1 });
  });
  it.skipIf(!pg)('Postgres : table créée, ajout atomique, écrit sur SIGTERM, relu après redémarrage', async () => {
    const env = { STATS_CLE: CLE, DATABASE_URL: pg };
    const s = await b.serveur(env);
    // la base jetable peut déjà porter des totaux : on compare des écarts
    const avant = await lire(s);
    await poster(s, { v: 'nouveau', m: 'solo' }); await poster(s, { d: 30 });
    s.p.kill('SIGTERM');
    expect(await jusqua(() => s.sorti !== null)).toBe(true);
    const t = await b.serveur(env), ecart = async () => { const j = await lire(t); return Object.fromEntries(Object.entries(j).filter(([k]) => k !== 'jour').map(([k, v]) => [k, v - avant[k]])); };
    expect(await ecart()).toEqual({ nouveaux: 1, revenus: 0, repasses: 0, solo: 1, multi: 0, secondes: 30 });
    await poster(t, { v: 'jour', m: 'solo' }); await poster(t, { d: 12 });
    expect(await ecart()).toEqual({ nouveaux: 1, revenus: 1, repasses: 0, solo: 2, multi: 0, secondes: 42 });
    const base = basePostgres(pg);
    expect((await base.journees('2000-01-01')).at(-1).secondes).toBe(avant.secondes + 42);
    await base.fermer();
  });
});
