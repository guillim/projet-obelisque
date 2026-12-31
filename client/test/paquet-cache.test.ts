// T120 (B157) : la copie du paquet des personnes dans le Cache API n'est qu'un raccourci. Faux stockages : plein, refusé, absent,
// muet ; nouvelle version du paquet ; copie abîmée de la bonne taille ; fichier d'un autre modèle sous ce nom ; réseau abîmé aussi.
// Sans navigateur, sur les vrais fichiers du paquet du dépôt.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ATTENTE_MS, CACHE_PROCHES, cacheProches, lireModele, type Lu } from '../src/personnages/paquet-cache';
import { EMPREINTES } from '../src/personnages/paquet-empreintes';
import { deBase64 } from '../src/hd';
import { inflateRaw } from '../src/blob';
import { COPIE_VERSION } from '../src/personnages/paquet';
import { fichierPaquet } from './paquet-commite';

type Boite = Map<string, ArrayBuffer>;
/** Faux CacheStorage ; `plein` : put refuse (quota) ; `muet` : match ne répond jamais ; `sourd` : has non plus ; `refuse` : open lève une erreur. */
function faux(o: { plein?: boolean; muet?: boolean; sourd?: boolean; refuse?: boolean } = {}) {
  const tout = new Map<string, Boite>();
  const depot = {
    has: (n: string) => o.sourd ? new Promise<boolean>(() => undefined) : Promise.resolve(tout.has(n)), keys: async () => [...tout.keys()], delete: async (n: string) => tout.delete(n),
    open: async (n: string) => { if (o.refuse) throw new Error('SecurityError'); if (!tout.has(n)) tout.set(n, new Map()); const b = tout.get(n)!;
      return { match: (u: string) => o.muet ? new Promise<Response | undefined>(() => undefined) : Promise.resolve(b.has(u) ? new Response(b.get(u)!.slice(0)) : undefined),
        put: async (u: string, r: Response) => { if (o.plein) throw new Error('QuotaExceededError'); b.set(u, await r.arrayBuffer()); },
        delete: async (u: string) => b.delete(u) }; },
  };
  return { tout, depot: depot as unknown as CacheStorage };
}
const fichier = (nom: string): ArrayBuffer => { const b = readFileSync(new URL('../public/tex/' + nom, import.meta.url)) as Uint8Array; return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
// la version du paquet que la page demande (paquet.ts) : les noms des fichiers et du cache en dépendent
const V = COPIE_VERSION;
const H1N = `${V}-h1-n.ktx2.txt`, F1N = `${V}-f1-n.ktx2.txt`, GEO = `${V}-h1-geo.txt`, MANIF = `${V}-manifeste.txt`, url = (n: string) => 'http://x/tex/' + n, NOM = CACHE_PROCHES + V;
const tous = (n: number, v: number) => new Uint8Array(n).fill(v).buffer as ArrayBuffer, repos = () => new Promise(ok => setTimeout(ok, 5));
const MAN = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };

describe('copie locale du paquet des personnes (B157)', () => {
  it('rien de rangé : null, et aucun cache créé par une lecture', async () => {
    const f = faux(), c = cacheProches(V, () => f.depot);
    expect(await c.lire(url(H1N), EMPREINTES[H1N])).toBeNull(); expect(f.tout.size).toBe(0);
  });
  it('rangé puis relu : les mêmes octets ; un fichier sans empreinte connue (le manifeste) n\'est ni rangé ni lu', async () => {
    const f = faux(), c = cacheProches(V, () => f.depot), bon = fichier(H1N);
    await c.ranger(url(H1N), bon, EMPREINTES[H1N]);
    const b = await c.lire(url(H1N), EMPREINTES[H1N]);
    const x = new Uint8Array(b ?? new ArrayBuffer(0)), y = new Uint8Array(bon);
    expect(x.length === y.length && x.every((v, i) => v === y[i])).toBe(true);
    await c.ranger(url(MANIF), tous(50, 1), EMPREINTES[MANIF]);
    expect(f.tout.get(NOM)!.size).toBe(1);
    expect(await c.lire(url(MANIF), undefined)).toBeNull();
  });
  it('copie abîmée de la même taille : refusée et effacée (la taille seule la laissait passer à chaque visite)', async () => {
    const f = faux(), c = cacheProches(V, () => f.depot), bon = fichier(GEO);
    await c.ranger(url(GEO), bon, EMPREINTES[GEO]);
    f.tout.get(NOM)!.set(url(GEO), tous(bon.byteLength, 65));
    expect(await c.lire(url(GEO), EMPREINTES[GEO])).toBeNull();
    await repos(); expect(f.tout.get(NOM)!.has(url(GEO))).toBe(false);
  });
  it('l\'atlas de h1 rangé sous le nom de f1, même taille : refusé à la lecture comme au rangement', async () => {
    const f = faux(), c = cacheProches(V, () => f.depot), h1 = fichier(H1N), f1 = fichier(F1N);
    expect(h1.byteLength).toBe(f1.byteLength);
    await c.ranger(url(F1N), h1, EMPREINTES[F1N]);
    expect(f.tout.get(NOM)?.has(url(F1N)) ?? false).toBe(false);
    f.tout.set(NOM, new Map([[url(F1N), h1]]));
    expect(await c.lire(url(F1N), EMPREINTES[F1N])).toBeNull();
    await repos(); expect(f.tout.get(NOM)!.has(url(F1N))).toBe(false);
  });
  it('sans crypto.subtle (page hors https) : la copie n\'est ni lue ni écrite', async () => {
    const f = faux(), avec = cacheProches(V, () => f.depot), sans = cacheProches(V, () => f.depot, ATTENTE_MS, () => null), bon = fichier(H1N);
    await sans.ranger(url(H1N), bon, EMPREINTES[H1N]); expect(f.tout.size).toBe(0);
    await avec.ranger(url(H1N), bon, EMPREINTES[H1N]);
    expect(await sans.lire(url(H1N), EMPREINTES[H1N])).toBeNull();
    expect(await avec.lire(url(H1N), EMPREINTES[H1N])).not.toBeNull();
  });
  it('stockage plein, refusé ou absent : aucune erreur, le réseau fera le travail', async () => {
    for (const d of [() => faux({ plein: true }).depot, () => faux({ refuse: true }).depot, () => null, () => { throw new Error('SecurityError'); }] as (() => CacheStorage | null)[]) {
      const c = cacheProches(V, d);
      await expect(c.ranger(url(H1N), fichier(H1N), EMPREINTES[H1N])).resolves.toBeUndefined();
      await expect(c.lire(url(H1N), EMPREINTES[H1N])).resolves.toBeNull();
      await expect(c.menage()).resolves.toBeUndefined();
      await expect(c.oublier(url(H1N))).resolves.toBeUndefined();
    }
  });
  it('stockage muet (match ou has sans réponse) : la lecture rend la main dans le délai, le départ n\'attend pas', async () => {
    // T223 : minuteries commandées, le délai se compte à la milliseconde près quelle que soit la machine
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      for (const o of [{ muet: true }, { sourd: true }]) {
        const f = faux(o); f.tout.set(NOM, new Map([[url(H1N), fichier(H1N)]]));
        const c = cacheProches(V, () => f.depot, 30);
        let rendu: ArrayBuffer | null | undefined; void c.lire(url(H1N), EMPREINTES[H1N]).then(v => { rendu = v; });
        await vi.advanceTimersByTimeAsync(29); expect(rendu).toBeUndefined();
        await vi.advanceTimersByTimeAsync(1); expect(rendu).toBeNull();
      }
    } finally { vi.useRealTimers(); }
    expect(ATTENTE_MS).toBeLessThanOrEqual(500);
  });
  it('B648 : cinq étapes lentes qui répondent chacune à temps : la copie est rendue ; une étape muette reste coupée au délai', async () => {
    vi.useFakeTimers();
    try {
      const buf = tous(64, 7), lent = <T>(v: T, ms: number): Promise<T> => new Promise(ok => setTimeout(() => ok(v), ms));
      const depot = (ms: number) => ({ has: () => lent(true, 150), open: () => lent({ match: () => lent({ arrayBuffer: () => lent(buf, 150) }, ms) }, 150), keys: () => lent([], 0), delete: () => lent(true, 0) }) as unknown as CacheStorage;
      const hache = { digest: () => lent(new Uint8Array(32).buffer as ArrayBuffer, 150) } as unknown as SubtleCrypto;
      const lire = async (ms: number) => { const p = cacheProches(V, () => depot(ms), 200, () => hache).lire(url(GEO), '0'.repeat(16)); await vi.advanceTimersByTimeAsync(2000); return p; };
      expect(await lire(150)).toBe(buf);
      expect(await lire(250)).toBeNull();
    } finally { vi.useRealTimers(); }
  });
  it('nouvelle version : les anciennes copies sont effacées, le paquet photo est laissé', async () => {
    // le cas réel du 23 déc. : le paquet p1 remplacé par p2 ; la copie de l'ancienne version s'en va
    const f = faux(), neuf = cacheProches(V, () => f.depot);
    expect(V).not.toBe('p1');
    f.tout.set(CACHE_PROCHES + 'p1', new Map([[url(H1N), fichier(H1N)]])); f.tout.set(CACHE_PROCHES + 'p0', new Map()); f.tout.set('obelisque-tex-v3', new Map());
    expect(await neuf.lire(url(H1N), EMPREINTES[H1N])).toBeNull();
    await neuf.ranger(url(H1N), fichier(H1N), EMPREINTES[H1N]); await neuf.menage();
    expect([...f.tout.keys()].sort()).toEqual([NOM, 'obelisque-tex-v3']);
    // le ménage du paquet photo (hd.ts) efface ce qui commence par son préfixe : le nôtre ne doit pas en être
    expect(CACHE_PROCHES.startsWith('obelisque-tex-')).toBe(false);
  });
});

describe('copie qui ne se décode pas : effacée, réseau, une seule reprise (B157)', () => {
  const taille = MAN.modeles.find(m => m.nom === 'h1')!.fichiers.geo.taille, bon = fichier(GEO), abime = tous(bon.byteLength, 65);
  // le décodage du jeu (paquet.ts, poser) : base64 puis deflate ; un fichier de « A » est tout à zéro une fois décodé
  const decoder = ([g]: ArrayBuffer[]) => inflateRaw(new Uint8Array(deBase64(g)), taille).length;
  const essai = (copie: ArrayBuffer | null, reseau: ArrayBuffer) => { const appels: string[] = [], oublies: string[] = [];
    const lire = async (nom: string, sansCopie: boolean): Promise<Lu> => { appels.push(sansCopie ? 'réseau seul' : copie ? 'copie' : 'réseau'); return !sansCopie && copie ? { nom, buf: copie, copie: true } : { nom, buf: reseau, copie: false }; };
    return { appels, oublies, fin: lireModele([GEO], lire, decoder, n => oublies.push(n)) }; };
  it('copie abîmée, réseau bon : la copie est effacée, le fichier redemandé une fois, le modèle décodé', async () => {
    const e = essai(abime, bon), r = await e.fin;
    expect(r.v).toBe(taille); expect(r.lus[0].copie).toBe(false); expect(e.oublies).toEqual([GEO]); expect(e.appels).toEqual(['copie', 'réseau seul']);
  });
  it('copie abîmée et réseau abîmé aussi : une erreur, pas de boucle', async () => {
    const e = essai(abime, abime);
    await expect(e.fin).rejects.toThrow(/inflate/); expect(e.appels).toEqual(['copie', 'réseau seul']); expect(e.oublies).toEqual([GEO]);
  });
  it('réseau abîmé sans copie : une erreur au premier décodage, rien de redemandé ; copie bonne : rien d\'effacé', async () => {
    const e = essai(null, abime);
    await expect(e.fin).rejects.toThrow(/inflate/); expect(e.appels).toEqual(['réseau']); expect(e.oublies).toEqual([]);
    const b = essai(bon, abime), r = await b.fin;
    expect(r.v).toBe(taille); expect(b.appels).toEqual(['copie']); expect(b.oublies).toEqual([]);
  });
  it('le chargeur lit la copie avant le réseau par l\'empreinte, range après la pose, et passe par lireModele', () => {
    const src: string = readFileSync(new URL('../src/personnages/paquet.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/if \(!sansCopie\) \{ const c = await copie\.lire\(adresse\(nom\), EMPREINTES\[nom\], patient \? PATIENCE_MS : undefined\); if \(c\) \{ duCache\.add\(nom\); return c; \} \}/);
    expect(src).toMatch(/etat\.modeles\.push\(m\.nom\); etat\.etat = 'actif';\n[^\n]*\n\s*for \(const x of lus\) if \(!x\.copie\) void copie\.ranger\(adresse\(x\.nom\), x\.buf, EMPREINTES\[x\.nom\]\);/);
    expect(src).toMatch(/await lireModele\(fichiersDe\(m\), lire,/); expect(src).toMatch(/nom => void copie\.oublier\(adresse\(nom\)\)/); expect(src).toMatch(/void copie\.menage\(\)/);
    // le manifeste n'a pas d'empreinte : il vient toujours du réseau
    expect(Object.keys(EMPREINTES).some(k => k.includes('manifeste'))).toBe(false);
  });
});
