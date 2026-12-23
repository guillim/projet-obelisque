// T120 (B157) : la copie du paquet des personnes dans le Cache API n'est qu'un raccourci. Faux stockages : plein, refusé, absent,
// muet ; nouvelle version du paquet ; fichier refait sous le même nom. Sans navigateur.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ATTENTE_MS, CACHE_PROCHES, cacheProches } from '../src/personnages/paquet-cache';

type Boite = Map<string, ArrayBuffer>;
/** Faux CacheStorage ; `plein` : put refuse (quota) ; `muet` : match ne répond jamais ; `refuse` : open lève une erreur. */
function faux(o: { plein?: boolean; muet?: boolean; refuse?: boolean } = {}) {
  const tout = new Map<string, Boite>();
  const depot = {
    has: async (n: string) => tout.has(n), keys: async () => [...tout.keys()], delete: async (n: string) => tout.delete(n),
    open: async (n: string) => { if (o.refuse) throw new Error('SecurityError'); if (!tout.has(n)) tout.set(n, new Map()); const b = tout.get(n)!;
      return { match: (u: string) => o.muet ? new Promise<Response | undefined>(() => undefined) : Promise.resolve(b.has(u) ? new Response(b.get(u)!.slice(0)) : undefined),
        put: async (u: string, r: Response) => { if (o.plein) throw new Error('QuotaExceededError'); b.set(u, await r.arrayBuffer()); },
        delete: async (u: string) => b.delete(u) }; },
  };
  return { tout, depot: depot as unknown as CacheStorage };
}
const octets = (n: number, v = 7) => new Uint8Array(n).fill(v).buffer as ArrayBuffer, U = 'http://x/tex/p1-h1-c.ktx2.txt';

describe('copie locale du paquet des personnes (B157)', () => {
  it('rien de rangé : null, et aucun cache créé par une lecture', async () => {
    const f = faux(), c = cacheProches('p1', () => f.depot);
    expect(await c.lire(U, 100)).toBeNull(); expect(f.tout.size).toBe(0);
  });
  it('rangé puis relu à la taille du manifeste ; une autre taille est refusée et la copie effacée', async () => {
    const f = faux(), c = cacheProches('p1', () => f.depot);
    await c.ranger(U, octets(100));
    const b = await c.lire(U, 100); expect(b && new Uint8Array(b).every(v => v === 7) && b.byteLength).toBe(100);
    expect(await c.lire(U, 101)).toBeNull();
    await new Promise(ok => setTimeout(ok, 5));
    expect(f.tout.get(CACHE_PROCHES + 'p1')!.has(U)).toBe(false);
    expect(await c.lire(U, 100)).toBeNull();
  });
  it('stockage plein, refusé ou absent : aucune erreur, le réseau fera le travail', async () => {
    for (const d of [() => faux({ plein: true }).depot, () => faux({ refuse: true }).depot, () => null, () => { throw new Error('SecurityError'); }] as (() => CacheStorage | null)[]) {
      const c = cacheProches('p1', d);
      await expect(c.ranger(U, octets(10))).resolves.toBeUndefined();
      await expect(c.lire(U, 10)).resolves.toBeNull();
      await expect(c.menage()).resolves.toBeUndefined();
    }
  });
  it('stockage muet : la lecture rend la main dans le délai, le départ n\'attend pas', async () => {
    const f = faux({ muet: true }); f.tout.set(CACHE_PROCHES + 'p1', new Map([[U, octets(10)]]));
    const c = cacheProches('p1', () => f.depot, 30), t0 = performance.now();
    expect(await c.lire(U, 10)).toBeNull();
    const dt = performance.now() - t0; expect(dt).toBeGreaterThan(20); expect(dt).toBeLessThan(250);
    expect(ATTENTE_MS).toBeLessThanOrEqual(500);
  });
  it('nouvelle version : les anciennes copies sont effacées, le paquet photo est laissé', async () => {
    const f = faux(), vieux = cacheProches('p0', () => f.depot), neuf = cacheProches('p1', () => f.depot);
    await vieux.ranger(U, octets(10)); f.tout.set('obelisque-tex-v3', new Map());
    expect(await neuf.lire(U, 10)).toBeNull();
    await neuf.ranger(U, octets(10, 9)); await neuf.menage();
    expect([...f.tout.keys()].sort()).toEqual(['obelisque-proches-p1', 'obelisque-tex-v3']);
    // le ménage du paquet photo (hd.ts) efface ce qui commence par son préfixe : le nôtre ne doit pas en être
    expect(CACHE_PROCHES.startsWith('obelisque-tex-')).toBe(false);
  });
  it('le chargeur lit la copie avant le réseau, range après la pose, et demande toujours le manifeste au réseau', () => {
    const src: string = readFileSync(new URL('../src/personnages/paquet.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/const c = await copie\.lire\(adresse\(nom\), octets\); if \(c\) \{ duCache\.add\(nom\); return c; \}/);
    expect(src).toMatch(/etat\.modeles\.push\(m\.nom\); etat\.etat = 'actif';\n[^\n]*\n\s*for \(const \[nom, buf\] of bruts\) void copie\.ranger\(adresse\(nom\), buf\);/);
    expect(src).toMatch(/void copie\.menage\(\)/);
    // tailles n'est rempli que pour les fichiers des modèles : sans taille connue, le manifeste ne passe jamais par la copie
    expect(src.match(/tailles\.set\(/g)?.length).toBe(1);
    expect(src).toMatch(/tailles\.set\(`\$\{PROCHES_VERSION\}-\$\{x\.nom\}-\$\{sf\}`/);
  });
});
