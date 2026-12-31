// T970 : la page compte les joueurs (jeu/comptage.ts) : jamais venu, premier passage du jour, déjà passé ; jour de Paris ; secondes à
// l'écran sans double compte ; rien hors de la page publique ; le jeu n'attend rien.
import { describe, expect, it } from 'vitest';
import { jourParis, STATS_DUREE_MAX } from '@shared/proto';
import { comptee, creerComptage, JOUR } from '../src/jeu/comptage';

function telephone(garde = new Map<string, string>(), api: string | null = 'https://s') {
  const envois: Record<string, unknown>[] = [], e = { date: Date.parse('2026-03-10T12:00:00Z'), horloge: 0, cachee: false, reponse: true as boolean | 'panne' };
  const c = creerComptage({
    api,
    memoire: () => ({ getItem: k => garde.get(k) ?? null, setItem: (k, v) => void garde.set(k, v), removeItem: k => void garde.delete(k) }),
    aller: (async (u: string, o: RequestInit) => {
      expect(u).toBe('https://s/stats'); expect(o.keepalive).toBe(true); expect(o.credentials).toBe('omit'); expect(o.headers).toBeUndefined();
      envois.push(JSON.parse(o.body as string) as Record<string, unknown>);
      if (e.reponse === 'panne') throw new Error('réseau');
      return { ok: e.reponse };
    }) as unknown as typeof fetch,
    date: () => e.date, horloge: () => e.horloge, cachee: () => e.cachee,
  });
  return { c, e, envois, garde };
}
const vider = () => new Promise(r => setTimeout(r, 0));

describe('départ', () => {
  it('jamais venu, puis déjà venu aujourd’hui, puis premier passage d’un autre jour ; le téléphone ne garde que le jour', () => {
    const garde = new Map<string, string>(), un = telephone(garde);
    un.c.partie('solo'); un.c.partie('solo');
    expect(un.envois).toEqual([{ v: 'nouveau', m: 'solo' }]);
    expect([...garde]).toEqual([[JOUR, '2026-03-10']]);
    const deux = telephone(garde);
    deux.c.partie('multi');
    expect(deux.envois).toEqual([{ v: 'repasse', m: 'multi' }]);
    const trois = telephone(garde);
    trois.e.date += 86_400_000; trois.c.partie('solo');
    expect(trois.envois).toEqual([{ v: 'jour', m: 'solo' }]);
  });
  it('le jour change à minuit à Paris, heure d’été comprise', () => {
    expect(jourParis(Date.parse('2026-03-10T22:59:59Z'))).toBe('2026-03-10');
    expect(jourParis(Date.parse('2026-03-10T23:00:00Z'))).toBe('2026-03-11');
    expect(jourParis(Date.parse('2026-07-10T22:00:00Z'))).toBe('2026-07-11');
    const garde = new Map([[JOUR, '2026-03-10']]), t = telephone(garde);
    t.e.date = Date.parse('2026-03-10T23:00:01Z'); t.c.partie('solo');
    expect(t.envois[0].v).toBe('jour');
  });
  it('envoi pas arrivé (serveur d’avant, réseau) : le jour n’est pas noté, la partie suivante le compte', async () => {
    for (const reponse of [false, 'panne'] as const) {
      const garde = new Map<string, string>(), t = telephone(garde);
      t.e.reponse = reponse; t.c.partie('solo'); await vider();
      expect(garde.has(JOUR)).toBe(false);
      garde.set(JOUR, '2026-03-01');
      const u = telephone(garde);
      u.e.reponse = reponse; u.c.partie('solo'); await vider();
      expect(garde.get(JOUR)).toBe('2026-03-01');
    }
  });
  it('mémoire refusée par le navigateur : compté quand même, sans erreur', () => {
    let envoi = '';
    const c = creerComptage({ api: 'https://s', memoire: () => { throw new Error('bloquée'); }, aller: (async (_: string, o: RequestInit) => { envoi = o.body as string; return { ok: true }; }) as unknown as typeof fetch, date: () => 0, horloge: () => 0, cachee: () => false });
    c.partie('solo');
    expect(JSON.parse(envoi)).toEqual({ v: 'nouveau', m: 'solo' });
  });
  it('hors de la page publique : rien n’est envoyé ni noté', () => {
    expect(comptee('https:', 'guillim.github.io', false)).toBe(true);
    for (const [p, h, pilote] of [['http:', 'localhost', false], ['http:', '192.168.1.2', false], ['file:', '', false], ['https:', 'claude.ai', false], ['http:', 'guillim.github.io', false], ['https:', 'guillim.github.io', true]] as const)
      expect(comptee(p, h, pilote), p + h).toBe(false);
    const t = telephone(new Map(), null);
    t.c.partie('solo'); t.e.horloge = 9000; t.c.cacher();
    expect(t.envois).toEqual([]); expect(t.garde.size).toBe(0);
  });
});

describe('durée', () => {
  const durees = (e: Record<string, unknown>[]) => e.filter(m => 'd' in m).map(m => m.d);
  it('le temps à l’écran seulement, chaque seconde envoyée une fois', () => {
    const t = telephone();
    t.c.cacher();
    t.c.partie('solo');
    t.e.horloge = 90_600; t.e.cachee = true; t.c.cacher(); t.c.cacher();
    // une heure en poche : pas comptée
    t.e.horloge += 3_600_000; t.c.revenir();
    t.e.cachee = false; t.c.revenir(); t.c.revenir();
    t.e.horloge += 30_600; t.c.cacher();
    // 90,6 + 30,6 = 121 : les fractions se reportent
    expect(durees(t.envois)).toEqual([90, 31]);
  });
  it('partie lancée page cachée, moins d’une seconde, et quatre heures au plus par visite', () => {
    const t = telephone();
    t.e.cachee = true; t.c.partie('solo'); t.e.horloge = 60_000; t.c.cacher();
    t.e.cachee = false; t.c.revenir(); t.e.horloge += 400; t.c.cacher();
    expect(durees(t.envois)).toEqual([]);
    for (let i = 0; i < 3; i++) { t.c.revenir(); t.e.horloge += 3 * 3_600_000; t.c.cacher(); }
    expect(durees(t.envois)).toEqual([10800, STATS_DUREE_MAX - 10800]);
  });
});
