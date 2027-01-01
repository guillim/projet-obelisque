// Le leaderboard (T706) : le serveur est seul à parler à la base ; il garde le tableau en mémoire et n'écrit que les nouveaux temps. Routes HTTP
// `GET /leaderboard`, `POST /leaderboard` (un temps et sa trace), `POST /pseudo` (ajouter ce téléphone à un pseudo avec son code). Règles : docs/domaines/reseau.md.
import { randomInt } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cleanName } from '../shared/names';
import { PAGE_HOTE } from '../shared/proto';
import { cleNom, IDS, lignes, rang, ranger, RETIREES, tableau, type EpreuveRec, type Ligne, type Tableau, EPREUVE_PIGEON, EPREUVE_SAUT } from '../shared/records';
import { lirePigeon, lireSaut } from '../shared/trace/jeux';
import { verifier } from '../shared/trace/verif';
import { empreinte, telephones, type Base, type Pseudo } from './base';
import { adresse, cadence, origineAdmise, quotaEcritures, reseauDe } from './garde';

/** Qui peut envoyer un temps : sur Render, la page publique seule ; ailleurs, comme pour la partie. */
export const origineTemps = (o: string | undefined, surRender: boolean): boolean => (surRender ? o === `https://${PAGE_HOTE}` : origineAdmise(o, false));
const CORPS_MAX = 32_000, FRAIS_MS = 300_000, REESSAI_MS = 5_000;
const SECRET = /^[A-Za-z0-9_-]{16,64}$/, SIGNES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nouveauCode = () => Array.from({ length: 8 }, (_, i) => (i === 4 ? '-' : '') + SIGNES[randomInt(SIGNES.length)]).join('');
/** Le code tel qu'on le compare : ni casse, ni tiret, ni espace. */
const code = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

const reconnu = (p: Pseudo, e: string): boolean => telephones(p).includes(e);

type Reponse = [number, Record<string, unknown>];
export interface Leaderboard {
  /** Le tableau, ou null tant que la base n'a rien donné (le téléphone garde alors le sien). */
  lignes(): Ligne[] | null;
  /** En multi : ce pseudo est-il libre pour qui montre cette clé ? Base pas encore lue : oui. */
  admis(nom: unknown, secret: unknown): boolean;
  charger(): Promise<void>;
  /** `qui` : l'adresse à qui compter l'écriture (`reseauDe`) ; inconnue, rien n'est compté. */
  deposer(corps: Record<string, unknown>, qui?: string): Promise<Reponse>;
  reprendre(corps: Record<string, unknown>, qui?: string): Promise<Reponse>;
  http(req: IncomingMessage, res: ServerResponse): boolean;
  /** À l'arrêt : l'écriture en cours se termine, puis la base est fermée. */
  finir(): Promise<void>;
}

export function ouvrirLeaderboard(base: Base, change: (l: Ligne[]) => void, surRender = !!process.env.RENDER, maintenant = () => Date.now()): Leaderboard {
  let T: Tableau = tableau(), lu = 0, essai = -Infinity, enCours: Promise<void> | null = null, file: Promise<unknown> = Promise.resolve(), signale = '';
  // une lecture en cours peut avoir vu la base d'avant une écriture : ce qui s'écrit pendant ce temps est remis après elle
  let pendant: (() => void)[] = [];
  const retenir = (f: () => void) => { f(); if (enCours) pendant.push(f); };
  const pseudos = new Map<string, Pseudo>(), relus = new Map<string, number>(), limites = new Map<string, Record<string, number>>();
  // à part de `limites`, qui se vide d'un coup
  const quota = quotaEcritures(), plein = (qui?: string) => qui !== undefined && !quota.libre(qui, maintenant());
  // le code d'une erreur seulement : son texte peut nommer la machine ou l'utilisateur de la base
  const panne = (e: unknown) => { const c = String((e as { code?: unknown })?.code ?? 'sans code'); if (c !== signale) { signale = c; console.log(`leaderboard : base injoignable (${c.slice(0, 20)})`); } };
  const borne = (qui: string, quoi: string, rafale: number, ms: number) => {
    if (limites.size > 5000) limites.clear();
    let d = limites.get(qui); if (!d) limites.set(qui, d = {});
    return cadence(d, quoi, maintenant(), rafale, ms);
  };

  function charger(): Promise<void> {
    if (enCours) return enCours;
    if (maintenant() - essai < REESSAI_MS || (lu && maintenant() - lu < FRAIS_MS)) return Promise.resolve();
    essai = maintenant(); pendant = [];
    return enCours = base.charger().then(d => {
      const t = tableau(), avant = JSON.stringify(lignes(T));
      for (const q of d.temps) ranger(t, q.epreuve, q.pseudo, q.secondes);
      pseudos.clear(); for (const p of d.pseudos) pseudos.set(p.cle, p);
      const premier = !lu; T = t; for (const f of pendant) f(); lu = maintenant(); signale = '';
      if (premier || JSON.stringify(lignes(T)) !== avant) change(lignes(T));
    }).catch(panne).finally(() => { enCours = null; });
  }

  function admis(nom: unknown, secret: unknown): boolean {
    void charger();
    const n = cleanName(nom); if (!n) return true;
    const cle = cleNom(n), p = pseudos.get(cle);
    if (!p || (typeof secret === 'string' && reconnu(p, empreinte(secret)))) return true;
    // libéré ou repris depuis la lecture : relu pour l'essai suivant
    if (maintenant() - (relus.get(cle) ?? -Infinity) > REESSAI_MS) {
      relus.set(cle, maintenant());
      void base.pseudo(cle).then(q => { if (q) pseudos.set(cle, q); else pseudos.delete(cle); }).catch(panne);
    }
    return false;
  }

  /** Les écritures se font une à une : ni deux réservations croisées, ni un arrêt au milieu. */
  function aSonTour(f: () => Promise<Reponse>): Promise<Reponse> {
    const r = file.then(f).catch((e): Reponse => { panne(e); return [503, { why: 'base' }]; });
    file = r; return r;
  }

  function deposer(m: Record<string, unknown>, qui?: string): Promise<Reponse> {
    if (RETIREES.includes(m.e as string)) return aSonTour(async () => { await charger(); return lu ? [200, { l: lignes(T), ev: IDS }] : [503, { why: 'base' }]; });
    // tout est contrôlé avant la première écriture ; `v` sans caractère de contrôle : Postgres refuse le NUL
    const e = m.e as EpreuveRec, n = cleanName(m.n), s = typeof m.s === 'number' ? Math.round(m.s * 100) / 100 : NaN, k = m.k, tr = m.tr, v = m.v ?? '';
    if (!n || !ranger(tableau(), e, n, s) || typeof k !== 'string' || !SECRET.test(k) || typeof tr !== 'string' || typeof v !== 'string' || /[\u0000-\u001f\u007f]/.test(v)) return Promise.resolve([422, { why: 'refuse' }]);
    // un temps se contrôle tout de suite ; une partie classée se rejoue plus bas, après le pseudo, le doublon et le quota, moins chers
    // d'un film, seule la forme : un film illisible ne coûte rien à la base
    const jeu = e === EPREUVE_PIGEON || e === EPREUVE_SAUT, faute = !jeu ? verifier(e, s, tr) : (e === EPREUVE_PIGEON ? lirePigeon : lireSaut)(tr) ? null : 'trace';
    if (faute) return Promise.resolve([422, { why: faute }]);
    return aSonTour(async () => {
      await charger(); if (!lu) return [503, { why: 'base' }];
      const cle = cleNom(n), e1 = empreinte(k);
      let p = await base.pseudo(cle), neuf = '';
      if (p && !reconnu(p, e1)) { pseudos.set(cle, p); return [409, { why: 'pris' }]; }
      // la même trace, au même pseudo, à la même épreuve et au même temps : le téléphone n'a pas reçu la confirmation, rien à réécrire
      const deja = await base.memeTrace(tr);
      // à l'Arc, deux joueurs partis du même coin sans toucher au manche font le même film : le second égale le premier, sans refus ni ligne
      if (deja && e === EPREUVE_SAUT && deja.cle !== cle && deja.epreuve === e && deja.secondes === s) return [200, { l: lignes(T), ev: IDS }];
      if (deja && (deja.cle !== cle || deja.epreuve !== e || deja.secondes !== s)) return [422, { why: 'doublon' }];
      const mieux = deja ? null : await base.meilleur(e, cle), ajoute = !deja && (mieux === null || rang(e, s) < rang(e, mieux));
      // T1420 : un code neuf tuerait celui des autres téléphones ; tiré seulement quand le pseudo n'en a qu'un
      const refaire = m.sc === 1 && !!p && telephones(p).length === 1;
      if ((!p || refaire || ajoute) && plein(qui)) return [429, { why: 'quota' }];
      // toujours avant la première écriture ; la même preuve déjà reçue (`deja`) a été rejouée à son arrivée
      const fausse = jeu && !deja ? verifier(e, s, tr) : null;
      if (fausse) return [422, { why: fausse }];
      // un envoi compte pour une écriture, dès la première qui a réussi
      let compte = qui === undefined; const ecrit = () => { if (!compte) { compte = true; quota.compter(qui!, maintenant()); } };
      if (!p) {
        neuf = nouveauCode();
        p = await base.reserver({ cle, pseudo: n, empreinte: e1, code: empreinte(code(neuf)) });
        if (!reconnu(p, e1)) return [409, { why: 'pris' }];
        ecrit();
      } else if (refaire) {
        // le seul téléphone du pseudo n'a pas son code (réponse perdue) : sa clé suffit pour en tirer un autre
        neuf = nouveauCode(); p = { ...p, code: empreinte(code(neuf)) }; await base.changerCode(cle, p.code); ecrit();
      }
      const moi = p; retenir(() => pseudos.set(cle, moi));
      if (ajoute) {
        await base.ajouter({ epreuve: e, pseudo: p.pseudo, cle, secondes: s, trace: tr, version: v.slice(0, 40) }); ecrit();
        // le temps est écrit : un ménage manqué se refait au suivant ou au démarrage
        await base.elaguer().catch(panne);
      }
      // un temps annulé à la main ne revient pas au tableau par le renvoi de sa trace
      let entre = false; if (!deja?.annule) retenir(() => { entre = ranger(T, e, moi.pseudo, s) || entre; }); if (entre) change(lignes(T));
      return [200, { l: lignes(T), ev: IDS, ...(neuf && { code: neuf }) }];
    });
  }

  function reprendre(m: Record<string, unknown>, qui?: string): Promise<Reponse> {
    const n = cleanName(m.n), k = m.k, c = m.code;
    if (!n || typeof k !== 'string' || !SECRET.test(k) || typeof c !== 'string') return Promise.resolve([422, { why: 'refuse' }]);
    const cle = cleNom(n);
    // essais comptés par pseudo, d'où qu'ils viennent : dix d'affilée, puis un par six minutes
    if (!borne('pseudo ' + cle, 'code', 10, 360_000)) return Promise.resolve([429, { why: 'essais' }]);
    return aSonTour(async () => {
      const p = await base.pseudo(cle);
      if (!p || p.code !== empreinte(code(c))) return [403, { why: 'code' }];
      const e1 = empreinte(k); let q: Pseudo = p;
      // un téléphone déjà reconnu n'écrit rien, et ne compte donc pas
      if (!reconnu(p, e1)) {
        if (plein(qui)) return [429, { why: 'quota' }];
        const ajoute = await base.ajouterTelephone(cle, e1); if (!ajoute) return [403, { why: 'code' }];
        q = ajoute; if (qui !== undefined) quota.compter(qui, maintenant());
      }
      retenir(() => pseudos.set(cle, q));
      return [200, { n: q.pseudo }];
    });
  }

  function http(req: IncomingMessage, res: ServerResponse): boolean {
    const url = (req.url ?? '/').split('?')[0];
    if (url !== '/leaderboard' && url !== '/pseudo') return false;
    const o = req.headers.origin, admise = origineTemps(o, surRender), ip = adresse(req.headers, req.socket.remoteAddress, surRender), qui = ip === undefined ? undefined : reseauDe(ip);
    const tete: Record<string, string> = { 'cache-control': 'no-store', vary: 'origin', ...(admise && o && { 'access-control-allow-origin': o }) };
    const rendre = (etat: number, corps?: unknown) => {
      if (res.writableEnded) return;
      res.writeHead(etat, { ...tete, ...(corps !== undefined && { 'content-type': 'application/json' }) }); res.end(corps === undefined ? undefined : JSON.stringify(corps));
    };
    if (req.method === 'OPTIONS') {
      if (admise) Object.assign(tete, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
      rendre(admise ? 204 : 403); return true;
    }
    if (req.method === 'GET' && url === '/leaderboard') {
      if (qui !== undefined && !borne(qui, 'lire', 30, 1000)) rendre(429, { why: 'essais' });
      else void charger().then(() => (lu ? rendre(200, { l: lignes(T), ev: IDS }) : rendre(503, { why: 'base' })));
      return true;
    }
    if (req.method !== 'POST') { rendre(405); return true; }
    if (!admise) { rendre(403, { why: 'origine' }); return true; }
    // l'adresse inconnue (relais sans en-tête) n'est pas comptée ; celle qui l'est n'est écrite nulle part
    if (qui !== undefined && !borne(qui, url, url === '/pseudo' ? 5 : 12, url === '/pseudo' ? 120_000 : 5000)) { rendre(429, { why: 'essais' }); return true; }
    const morceaux: Buffer[] = []; let n = 0;
    const lent = setTimeout(() => req.destroy(), 15_000);
    req.on('close', () => clearTimeout(lent));
    req.on('data', (d: Buffer) => { n += d.length; if (n > CORPS_MAX) { rendre(413, { why: 'taille' }); req.destroy(); } else morceaux.push(d); });
    req.on('end', () => {
      clearTimeout(lent);
      let m: unknown; try { m = JSON.parse(Buffer.concat(morceaux).toString()); } catch { m = null; }
      if (!m || typeof m !== 'object') { rendre(422, { why: 'refuse' }); return; }
      const corps = m as Record<string, unknown>;
      void (url === '/pseudo' ? reprendre(corps, qui) : deposer(corps, qui)).then(([etat, r]) => rendre(etat, r)).catch(e => { panne(e); rendre(503, { why: 'base' }); });
    });
    return true;
  }

  async function finir(): Promise<void> {
    await file.catch(() => {});
    await base.fermer().catch(panne);
  }
  return { lignes: () => (lu ? lignes(T) : null), admis, charger, deposer, reprendre, http, finir };
}
