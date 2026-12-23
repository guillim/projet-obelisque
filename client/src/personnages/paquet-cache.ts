// Copie du paquet des personnes dans le Cache API (T120, B157), comme le paquet photo (hd.ts) : un raccourci, jamais une
// dépendance. Rien ici ne lève d'erreur ni n'attend plus de ATTENTE_MS : stockage absent (cadre isolé, page en fichier), plein,
// refusé, ou qui ne répond pas → le fichier vient du réseau comme avant. Une copie n'est rendue que si elle a la taille que le
// manifeste (toujours lu sur le réseau) annonce pour ce fichier : un paquet refait sous le même nom de version ne se mélange pas
// à l'ancien. Les caches des versions d'avant sont effacés ; celui du paquet photo (autre préfixe) n'est pas touché.
export const CACHE_PROCHES = 'obelisque-proches-';
/** Une lecture du cache qui ne répond pas dans ce délai est abandonnée : le départ n'attend jamais le stockage. */
export const ATTENTE_MS = 400;

type Depot = Pick<CacheStorage, 'open' | 'keys' | 'delete' | 'has'>;
const depot = (): Depot | null => { try { return typeof caches === 'undefined' ? null : caches; } catch { return null; } };

export function cacheProches(version: string, d: () => Depot | null = depot, attente = ATTENTE_MS) {
  const nom = CACHE_PROCHES + version;
  // au plus `attente` ms pour une lecture ; null à la moindre erreur
  const borne = <T>(f: () => Promise<T | null>): Promise<T | null> => new Promise(ok => {
    const g = setTimeout(() => ok(null), attente);
    let p: Promise<T | null>; try { p = f(); } catch { p = Promise.resolve(null); }
    p.then(v => { clearTimeout(g); ok(v); }, () => { clearTimeout(g); ok(null); });
  });
  return {
    /** Efface les caches des autres versions du paquet. */
    async menage(): Promise<void> {
      try { const c = d(); if (c) for (const k of await c.keys()) if (k.startsWith(CACHE_PROCHES) && k !== nom) await c.delete(k); } catch { /* pas de stockage ici */ }
    },
    /** La copie de `url`, si elle fait `octets` octets ; sinon null (une copie d'une autre taille est effacée). */
    lire(url: string, octets: number): Promise<ArrayBuffer | null> {
      return borne(async () => {
        const c = d(); if (!c || !(await c.has(nom))) return null;
        const boite = await c.open(nom), r = await boite.match(url); if (!r) return null;
        const buf = await r.arrayBuffer(); if (buf.byteLength === octets) return buf;
        void boite.delete(url).catch(() => undefined); return null;
      });
    },
    /** Range une copie ; stockage plein ou refusé : rien. */
    async ranger(url: string, buf: ArrayBuffer): Promise<void> {
      try { const c = d(); if (c) await (await c.open(nom)).put(url, new Response(buf.slice(0), { headers: { 'Content-Type': 'text/plain' } })); } catch { /* quota, cadre isolé */ }
    },
  };
}
