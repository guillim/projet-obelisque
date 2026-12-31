// Copie du paquet des personnes dans le Cache API (T120, B157), comme le paquet photo (hd.ts) : un raccourci, jamais une
// dépendance. Rien ici ne lève d'erreur ni ne reste plus de ATTENTE_MS sans avancer : stockage absent (cadre isolé, page en fichier), plein,
// refusé, ou qui ne répond pas → le fichier vient du réseau comme avant.
// Une copie n'est rendue que si son contenu est celui du paquet de cette page : empreinte SHA-256 comparée à la liste
// paquet-empreintes.ts (tenue égale aux fichiers du dépôt par paquet-empreintes.test.ts). La taille ne suffit pas (15 des 20
// fichiers ont la taille d'un autre) et une copie abîmée de la bonne taille était rendue à chaque visite. Une copie qui ne
// correspond pas est effacée. Sans crypto.subtle (page servie hors https), la copie n'est ni lue ni écrite. L'empreinte est
// calculée par le navigateur hors du fil principal (digest asynchrone).
// Les caches des versions d'avant sont effacés ; celui du paquet photo (autre préfixe) n'est pas touché.
export const CACHE_PROCHES = 'obelisque-proches-';
/** Une lecture du cache dont une étape ne répond pas dans ce délai est abandonnée : un stockage muet ne retient rien. B648 : le délai
 *  repart à chaque étape (cinq allers-retours) ; compté sur la lecture entière, un fil principal chargé renvoyait au réseau. */
export const ATTENTE_MS = 400;
/** Longueur gardée de l'empreinte (chiffres hexadécimaux du SHA-256) : un contrôle d'intégrité, pas une sécurité. */
export const EMPREINTE_N = 16;

type Depot = Pick<CacheStorage, 'open' | 'keys' | 'delete' | 'has'>;
type Hache = Pick<SubtleCrypto, 'digest'>;
const depot = (): Depot | null => { try { return typeof caches === 'undefined' ? null : caches; } catch { return null; } };
const hache = (): Hache | null => { try { return typeof crypto === 'undefined' ? null : crypto.subtle ?? null; } catch { return null; } };

/** Empreinte d'un fichier (EMPREINTE_N premiers chiffres hexadécimaux de son SHA-256). */
export async function empreinte(buf: ArrayBuffer, h: Hache): Promise<string> {
  const d = new Uint8Array(await h.digest('SHA-256', buf)); let s = '';
  for (let i = 0; i < EMPREINTE_N / 2; i++) s += d[i].toString(16).padStart(2, '0');
  return s;
}

export function cacheProches(version: string, d: () => Depot | null = depot, attente = ATTENTE_MS, h: () => Hache | null = hache) {
  const nom = CACHE_PROCHES + version;
  // au plus `ms` sans qu'une étape réponde (`pas` après chacune) ; null à la moindre erreur
  const borne = <T>(f: (pas: <U>(v: U) => U) => Promise<T | null>, ms: number): Promise<T | null> => new Promise(ok => {
    let fini = false, g = setTimeout(() => finir(null), ms);
    const finir = (v: T | null): void => { fini = true; clearTimeout(g); ok(v); };
    const pas = <U>(v: U): U => { if (fini) throw new Error('abandonnée'); clearTimeout(g); g = setTimeout(() => finir(null), ms); return v; };
    let p: Promise<T | null>; try { p = f(pas); } catch { p = Promise.resolve(null); }
    p.then(finir, () => finir(null));
  });
  const oublier = async (url: string): Promise<void> => { try { const c = d(); if (c && await c.has(nom)) await (await c.open(nom)).delete(url); } catch { /* pas de stockage ici */ } };
  return {
    /** Efface les caches des autres versions du paquet. */
    async menage(): Promise<void> {
      try { const c = d(); if (c) for (const k of await c.keys()) if (k.startsWith(CACHE_PROCHES) && k !== nom) await c.delete(k); } catch { /* pas de stockage ici */ }
    },
    /** La copie de `url` si son contenu a l'empreinte `attendue` ; sinon null (une copie qui ne correspond pas est effacée).
     *  `patience` (T298) : délai de cette lecture, pour un fichier demandé d'avance que rien n'attend encore. */
    lire(url: string, attendue: string | undefined, patience = attente): Promise<ArrayBuffer | null> {
      return borne(async pas => {
        const c = d(), s = h(); if (!c || !s || !attendue || !pas(await c.has(nom))) return null;
        const r = pas(await pas(await c.open(nom)).match(url)); if (!r) return null;
        const buf = pas(await r.arrayBuffer()); if (pas(await empreinte(buf, s)) === attendue) return buf;
        void oublier(url); return null;
      }, patience);
    },
    /** Range une copie si son contenu a l'empreinte `attendue` ; stockage plein ou refusé : rien. */
    async ranger(url: string, buf: ArrayBuffer, attendue: string | undefined): Promise<void> {
      try {
        const c = d(), s = h(); if (!c || !s || !attendue || await empreinte(buf, s) !== attendue) return;
        await (await c.open(nom)).put(url, new Response(buf.slice(0), { headers: { 'Content-Type': 'text/plain' } }));
      } catch { /* quota, cadre isolé */ }
    },
    /** Efface la copie de `url` (elle n'a pas pu être décodée). */
    oublier,
  };
}

export interface Lu { nom: string; buf: ArrayBuffer; copie: boolean }
/** Lit les fichiers `noms` d'un modèle (`lire(nom, sansCopie)`) et les décode. Si le décodage échoue alors qu'une copie locale a
 *  servi, ces copies sont effacées (`oublier`), leurs fichiers redemandés au réseau, et le décodage refait une seule fois ; un
 *  second échec, ou un échec sans copie, remonte tel quel (le paquet s'arrête comme pour un fichier abîmé du réseau). */
export async function lireModele<T>(noms: string[], lire: (nom: string, sansCopie: boolean) => Promise<Lu>, decoder: (b: ArrayBuffer[]) => T, oublier: (nom: string) => void): Promise<{ v: T; lus: Lu[] }> {
  let lus = await Promise.all(noms.map(n => lire(n, false)));
  try { return { v: decoder(lus.map(x => x.buf)), lus }; }
  catch (e) {
    if (!lus.some(x => x.copie)) throw e;
    for (const x of lus) if (x.copie) oublier(x.nom);
    lus = await Promise.all(lus.map(x => x.copie ? lire(x.nom, true) : x));
    return { v: decoder(lus.map(x => x.buf)), lus };
  }
}
