// Comptage anonyme des joueurs (T970) : `POST /stats` (un départ `{v, m}` ou des secondes jouées `{d}`), `GET /stats` (la page des
// chiffres) et `GET /stats/donnees` (ses chiffres, clé en en-tête). Des totaux par jour de Paris ; ni identifiant, ni pseudo, ni
// adresse, ni navigateur n'est gardé. Les écritures sont groupées : rien ne touche la base sans un envoi. Règles : docs/domaines/reseau.md.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { jourParis, MODES, STATS_DUREE_MAX, VENUES, type Mode, type Venue } from '../shared/proto';
import { COMPTEURS, journeeVide, type Base, type Journee } from './base';
import { adresse, cadence, reseauDe } from './garde';
import { origineTemps } from './leaderboard';
import { PAGE_STATS } from './stats-page';

const CORPS_MAX = 100, JOURS = 30;
/** ms : les envois sont gardés ce temps avant d'être écrits ; après un échec, l'essai suivant. */
export const GROUPE_MS = 60_000, REPRISE_MS = 300_000;
const hache = (s: string) => createHash('sha256').update(s).digest();
const COLONNE: Record<Venue, 'nouveaux' | 'revenus' | 'repasses'> = { nouveau: 'nouveaux', jour: 'revenus', repasse: 'repasses' };

/** Ce qu'un corps ajoute au jour, ou null s'il est refusé. */
export function ajout(m: unknown, jour: string): Journee | null {
  if (!m || typeof m !== 'object') return null;
  const { v, m: mode, d, ...autre } = m as Record<string, unknown>, j = journeeVide(jour);
  if (Object.keys(autre).length) return null;
  if (d !== undefined) {
    if (v !== undefined || mode !== undefined || !Number.isInteger(d) || (d as number) < 1 || (d as number) > STATS_DUREE_MAX) return null;
    j.secondes = d as number;
  } else {
    if (!VENUES.includes(v as Venue) || !MODES.includes(mode as Mode)) return null;
    j[COLONNE[v as Venue]] = 1; j[mode as Mode] = 1;
  }
  return j;
}

export function ouvrirStats(base: Base, cle: string | undefined, surRender = !!process.env.RENDER, maintenant = () => Date.now()) {
  let attente = new Map<string, Journee>(), minuteur: ReturnType<typeof setTimeout> | null = null, file: Promise<unknown> = Promise.resolve(), signale = '', fini = false;
  const limites = new Map<string, Record<string, number>>(), empreinte = cle ? hache(cle) : null;
  // le code d'une erreur seulement (comme leaderboard.ts)
  const panne = (e: unknown) => { const c = String((e as { code?: unknown })?.code ?? 'sans code'); if (c !== signale) { signale = c; console.log(`stats : base injoignable (${c.slice(0, 20)})`); } };
  const borne = (qui: string | undefined, quoi: string, rafale: number, ms: number) => {
    if (qui === undefined) return true;
    if (limites.size > 5000) limites.clear();
    let d = limites.get(qui); if (!d) limites.set(qui, d = {});
    return cadence(d, quoi, maintenant(), rafale, ms);
  };
  const garder = (j: Journee) => { const a = attente.get(j.jour); if (a) for (const k of COMPTEURS) a[k] += j[k]; else attente.set(j.jour, j); };
  const prevoir = (ms: number) => { if (!minuteur && !fini) minuteur = setTimeout(() => { minuteur = null; void ecrire().catch(() => {}); }, ms); };

  /** Une écriture à la fois ; ce qui n'est pas parti est remis en attente. */
  function ecrire(): Promise<void> {
    const r = file.then(async () => {
      const lot = [...attente.values()]; attente = new Map();
      for (let i = 0; i < lot.length; i++) {
        try { await base.compter(lot[i]); signale = ''; } catch (e) { panne(e); lot.slice(i).forEach(garder); prevoir(REPRISE_MS); throw e; }
      }
    });
    file = r.catch(() => {}); return r;
  }

  /** Les 30 derniers jours, le plus récent d'abord, jours sans personne compris. */
  async function chiffres(): Promise<Journee[]> {
    const midi = Date.parse(jourParis(maintenant()) + 'T12:00:00Z');
    const jours = Array.from({ length: JOURS }, (_, i) => new Date(midi - i * 86_400_000).toISOString().slice(0, 10));
    await ecrire();
    const lus = new Map((await base.journees(jours[JOURS - 1])).map(j => [j.jour, j]));
    return jours.map(j => lus.get(j) ?? journeeVide(j));
  }

  function http(req: IncomingMessage, res: ServerResponse): boolean {
    const url = (req.url ?? '/').split('?')[0];
    if (url !== '/stats' && url !== '/stats/donnees') return false;
    const o = req.headers.origin, admise = origineTemps(o, surRender), ip = adresse(req.headers, req.socket.remoteAddress, surRender), qui = ip === undefined ? undefined : reseauDe(ip);
    const tete: Record<string, string> = { 'cache-control': 'no-store', vary: 'origin' };
    const rendre = (etat: number, corps?: string, type = 'application/json') => {
      if (res.writableEnded) return;
      res.writeHead(etat, { ...tete, ...(corps !== undefined && { 'content-type': type }) }); res.end(corps);
    };
    if (req.method === 'GET') {
      if (!empreinte) rendre(404);
      else if (url === '/stats') {
        Object.assign(tete, { 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
        rendre(200, PAGE_STATS, 'text/html; charset=utf-8');
      } else if (!borne(qui, 'lire', 10, 10_000)) rendre(429);
      // les deux empreintes ont la même longueur : la comparaison prend le même temps quelle que soit la clé donnée
      else if (!timingSafeEqual(hache(String(req.headers['x-stats-cle'] ?? '')), empreinte)) rendre(401);
      else void chiffres().then(jours => rendre(200, JSON.stringify({ jours }))).catch(e => { panne(e); rendre(503); });
      return true;
    }
    if (url !== '/stats' || req.method !== 'POST') { rendre(url === '/stats/donnees' && !empreinte ? 404 : 405); return true; }
    if (!admise) { rendre(403); return true; }
    if (o) tete['access-control-allow-origin'] = o;
    if (!borne(qui, 'compter', 30, 10_000)) { rendre(429); return true; }
    const morceaux: Buffer[] = []; let n = 0;
    const lent = setTimeout(() => req.destroy(), 15_000);
    req.on('close', () => clearTimeout(lent));
    req.on('data', (d: Buffer) => { n += d.length; if (n > CORPS_MAX) { rendre(413); req.destroy(); } else morceaux.push(d); });
    req.on('end', () => {
      clearTimeout(lent);
      if (res.writableEnded) return;
      let m: unknown; try { m = JSON.parse(Buffer.concat(morceaux).toString()); } catch { m = null; }
      const j = ajout(m, jourParis(maintenant()));
      if (!j) { rendre(422); return; }
      // répondu sans attendre la base
      garder(j); prevoir(GROUPE_MS); rendre(204);
    });
    return true;
  }

  /** À l'arrêt : ce qui attend est écrit (un essai ; la base n'est pas fermée ici). */
  async function finir(): Promise<void> {
    fini = true;
    if (minuteur) clearTimeout(minuteur);
    minuteur = null;
    await ecrire().catch(() => {});
  }
  return { http, finir };
}
