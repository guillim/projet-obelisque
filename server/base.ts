// Le stockage du leaderboard (T706) : Postgres si DATABASE_URL est donnée (Neon en ligne), sinon la mémoire (local, essais).
// Rien n'interroge la base sans qu'on le demande : elle peut dormir. Ni l'adresse de la base ni le texte d'une erreur ne sortent d'ici.
import { createHash } from 'node:crypto';
import pg from 'pg';
import { rang, RECORDS_N } from '../shared/records';
import { TABLES } from './schema';

export const empreinte = (s: string): string => createHash('sha256').update(s).digest('hex');

/** Un temps tel qu'il s'écrit (`secondes` porte aussi les points du pigeon et la hauteur de l'Arc, T1370) ; `cle` : le pseudo réduit à ce qui le distingue (shared/records.ts, cleNom). */
export interface Temps { epreuve: string; pseudo: string; cle: string; secondes: number; trace: string; version: string }
/** Un pseudo réservé : `empreinte` porte celles des clés secrètes de ses téléphones (T1420 : cinq au plus, du premier ajouté au dernier, séparées par
 *  une espace ; une seule, comme avant, se lit telle quelle), `code` celle du code de reprise. */
export interface Pseudo { cle: string; pseudo: string; empreinte: string; code: string }
export const TELEPHONES_MAX = 5;
export const telephones = (p: Pseudo): string[] => p.empreinte.split(' ');
export interface Deja { cle: string; epreuve: string; secondes: number; annule: boolean }
/** Une ligne de la table, telle que la garde la base en mémoire. */
export interface Rangee extends Temps { empreinte: string; annule: boolean }
/** Les compteurs d'un jour de Paris (T970) : des totaux, jamais une ligne par visite. */
export interface Journee { jour: string; nouveaux: number; revenus: number; repasses: number; solo: number; multi: number; secondes: number }
export const COMPTEURS = ['nouveaux', 'revenus', 'repasses', 'solo', 'multi', 'secondes'] as const;
export const journeeVide = (jour: string): Journee => ({ jour, nouveaux: 0, revenus: 0, repasses: 0, solo: 0, multi: 0, secondes: 0 });
export interface Base {
  /** Ajoute `j` aux compteurs de son jour. */
  compter(j: Journee): Promise<void>;
  /** Les jours comptés depuis `depuis` (compris). */
  journees(depuis: string): Promise<Journee[]>;
  /** Le meilleur non annulé de chaque pseudo, par épreuve, du plus ancien au plus récent ; et les pseudos réservés. */
  charger(): Promise<{ temps: Pick<Temps, 'epreuve' | 'pseudo' | 'secondes'>[]; pseudos: Pseudo[] }>;
  pseudo(cle: string): Promise<Pseudo | null>;
  /** Réserve le pseudo s'il est libre ; rend la réservation qui vaut. */
  reserver(p: Pseudo): Promise<Pseudo>;
  /** Ajoute en une fois un téléphone au pseudo (déjà là : rien ne change ; au-delà de cinq, le plus ancien sort) ; rend la réservation, ou null. */
  ajouterTelephone(cle: string, empreinte: string): Promise<Pseudo | null>;
  changerCode(cle: string, code: string): Promise<void>;
  /** Qui a déjà envoyé exactement cette trace (temps annulés compris) ; reconnue à son empreinte, même une fois la trace effacée. */
  memeTrace(trace: string): Promise<Deja | null>;
  meilleur(epreuve: string, cle: string): Promise<number | null>;
  ajouter(t: Temps): Promise<void>;
  /** Efface la trace des temps absents du tableau (T727) ; les lignes et les empreintes restent. */
  elaguer(): Promise<void>;
  fermer(): Promise<void>;
}

export function baseMemoire(temps: Rangee[] = []): Base {
  const pseudos = new Map<string, Pseudo>(), jours = new Map<string, Journee>();
  const meilleurs = () => {
    const m = new Map<string, Rangee>();
    for (const t of temps) { const q = t.epreuve + ' ' + t.cle, a = m.get(q); if (!t.annule && (!a || rang(t.epreuve, t.secondes) < rang(a.epreuve, a.secondes))) m.set(q, t); }
    return temps.filter(t => m.get(t.epreuve + ' ' + t.cle) === t);
  };
  return {
    compter: async j => { const a = jours.get(j.jour) ?? journeeVide(j.jour); for (const k of COMPTEURS) a[k] += j[k]; jours.set(j.jour, a); },
    journees: async depuis => [...jours.values()].filter(j => j.jour >= depuis).map(j => ({ ...j })),
    charger: async () => ({ temps: meilleurs(), pseudos: [...pseudos.values()].map(p => ({ ...p })) }),
    pseudo: async cle => { const p = pseudos.get(cle); return p ? { ...p } : null; },
    reserver: async p => { const a = pseudos.get(p.cle) ?? p; pseudos.set(p.cle, { ...a }); return { ...a }; },
    // sans attente entre la lecture et l'écriture : deux ajouts ne se croisent pas
    ajouterTelephone: async (cle, e) => {
      const p = pseudos.get(cle); if (!p) return null;
      if (!telephones(p).includes(e)) p.empreinte = [...telephones(p), e].slice(-TELEPHONES_MAX).join(' ');
      return { ...p };
    },
    changerCode: async (cle, code) => { const p = pseudos.get(cle); if (p) p.code = code; },
    memeTrace: async trace => { const e = empreinte(trace); return temps.find(t => t.empreinte === e) ?? null; },
    meilleur: async (e, cle) => meilleurs().find(t => t.epreuve === e && t.cle === cle)?.secondes ?? null,
    ajouter: async t => { temps.push({ ...t, empreinte: empreinte(t.trace), annule: false }); },
    elaguer: async () => {
      const bons = meilleurs().sort((a, b) => rang(a.epreuve, a.secondes) - rang(b.epreuve, b.secondes)), pris = new Map<string, number>(), gardes = new Set<Rangee>();
      for (const t of bons) { const r = pris.get(t.epreuve) ?? 0; pris.set(t.epreuve, r + 1); if (r < RECORDS_N) gardes.add(t); }
      for (const t of temps) if (!gardes.has(t)) t.trace = '';
    },
    fermer: async () => {},
  };
}

/** `rang` de shared/records.ts, en SQL : les points du pigeon vont du plus grand au plus petit. */
const ORDRE = "(case when epreuve like 'pigeon-%' then -secondes else secondes end)";

// T727. L'empreinte des lignes qui n'en ont pas (écrites par un serveur d'avant), toujours avant d'effacer une trace ; puis l'effacement. Rejouables.
const MENAGE = `
update leaderboard set empreinte = encode(sha256(convert_to(trace, 'UTF8')), 'hex') where empreinte = '' and trace <> '';
update leaderboard set trace = '' where trace <> '' and empreinte <> '' and id not in (
  select id from (select id, row_number() over (partition by epreuve order by ${ORDRE}, id) as rang
    from (select distinct on (epreuve, cle) id, epreuve, secondes from leaderboard where not annule order by epreuve, cle, ${ORDRE}, id) m) r
  where rang <= ${RECORDS_N});`;

export function basePostgres(adresse: string): Base {
  let url: URL;
  // une adresse illisible : le serveur tourne sans tableau, et son texte (un secret) n'est recopié nulle part
  try { url = new URL(adresse); } catch {
    const non = async (): Promise<never> => { throw Object.assign(new Error('base'), { code: 'ADRESSE_ILLISIBLE' }); };
    return { compter: non, journees: non, charger: non, pseudo: non, reserver: non, ajouterTelephone: non, changerCode: non, memeTrace: non, meilleur: non, ajouter: non, elaguer: non, fermer: async () => {} };
  }
  const local = /^(localhost|127\.|\[::1\])/.test(url.hostname) || url.hostname === '';
  // les réglages TLS de l'adresse passeraient devant les nôtres : retirés, le certificat d'une base distante est toujours vérifié
  for (const k of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat']) url.searchParams.delete(k);
  // pas de `statement_timeout` : il part à la connexion, et un pooler (l'adresse « pooled » de Neon) peut la refuser pour cela
  const pool = new pg.Pool({
    connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: true }, max: 3,
    connectionTimeoutMillis: 10_000, query_timeout: 10_000, idleTimeoutMillis: 30_000,
  });
  // une connexion au repos coupée par la base qui s'endort : sans écouteur, l'erreur arrêterait le serveur
  pool.on('error', () => {});
  let pretes: Promise<unknown> | null = null;
  const q = async <R extends pg.QueryResultRow>(sql: string, v: unknown[] = []): Promise<R[]> => {
    pretes ??= pool.query(TABLES + MENAGE).catch(e => { pretes = null; throw e; });
    await pretes;
    return (await pool.query<R>(sql, v)).rows;
  };
  const un = async <R extends pg.QueryResultRow>(sql: string, v: unknown[]) => (await q<R>(sql, v))[0] ?? null;
  const pseudo = (cle: string) => un<Pseudo>('select cle, pseudo, empreinte, code from pseudos where cle = $1', [cle]);
  return {
    compter: async j => {
      await q(`insert into stats_jours (jour, ${COMPTEURS.join(', ')}) values ($1, $2, $3, $4, $5, $6, $7)
        on conflict (jour) do update set ${COMPTEURS.map(k => `${k} = stats_jours.${k} + excluded.${k}`).join(', ')}`, [j.jour, ...COMPTEURS.map(k => j[k])]);
    },
    journees: depuis => q<Journee>(`select to_char(jour, 'YYYY-MM-DD') as jour, nouveaux, revenus, repasses, solo, multi, secondes::float8 as secondes
      from stats_jours where jour >= $1 order by jour`, [depuis]),
    charger: async () => ({
      temps: await q<Temps>(`select epreuve, pseudo, secondes from (select distinct on (epreuve, cle) id, epreuve, pseudo, secondes
        from leaderboard where not annule order by epreuve, cle, ${ORDRE}, id) m order by id`),
      pseudos: await q<Pseudo>('select cle, pseudo, empreinte, code from pseudos'),
    }),
    pseudo,
    reserver: async p => {
      await q('insert into pseudos (cle, pseudo, empreinte, code) values ($1, $2, $3, $4) on conflict (cle) do nothing', [p.cle, p.pseudo, p.empreinte, p.code]);
      return (await pseudo(p.cle))!;
    },
    // une seule instruction : deux serveurs qui ajoutent en même temps se suivent sur la ligne, le second part de ce que le premier a écrit
    ajouterTelephone: (cle, e) => un<Pseudo>(`update pseudos set empreinte = case when $2 = any(string_to_array(empreinte, ' ')) then empreinte
      else array_to_string((string_to_array(empreinte, ' ') || $2::text)[greatest(1, cardinality(string_to_array(empreinte, ' ')) - ${TELEPHONES_MAX - 2}):], ' ') end
      where cle = $1 returning cle, pseudo, empreinte, code`, [cle, e]),
    changerCode: async (cle, code) => { await q('update pseudos set code = $2 where cle = $1', [cle, code]); },
    memeTrace: trace => un<Deja>('select cle, epreuve, secondes, annule from leaderboard where empreinte = $1 order by id limit 1', [empreinte(trace)]),
    meilleur: async (e, cle) => (await un<{ s: number }>(`select secondes as s from leaderboard where epreuve = $1 and cle = $2 and not annule order by ${ORDRE} limit 1`, [e, cle]))?.s ?? null,
    ajouter: async t => { await q('insert into leaderboard (epreuve, pseudo, cle, secondes, trace, version, empreinte) values ($1, $2, $3, $4, $5, $6, $7)', [t.epreuve, t.pseudo, t.cle, t.secondes, t.trace, t.version, empreinte(t.trace)]); },
    elaguer: async () => { await q(MENAGE); },
    fermer: () => pool.end(),
  };
}
