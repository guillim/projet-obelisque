// T1370 : les requêtes des tableaux du pigeon et de l'Arc sur un vrai Postgres. Sauté sans LEADERBOARD_PG (adresse d'une base jetable). Il ne
// touche que son propre schéma, créé puis effacé : les tables des autres essais restent. En `.mjs` comme t727.
import { afterAll, describe, expect, it } from 'vitest';
import { EPREUVE_PIGEON, EPREUVE_SAUT } from '../../shared/records';
import { baseMemoire, basePostgres, empreinte } from '../../server/base';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { serveurHttp } from '../../server/page';
import { TABLES } from '../../server/schema';
import { jouer, sauter } from './jeux-robots';

const pg = process.env.LEADERBOARD_PG, SCHEMA = 't1370_essai';
/** [épreuve, pseudo, valeur, annulée] : plusieurs essais par pseudo, des ex æquo, des lignes annulées. */
const ESSAIS = ['etoiles', EPREUVE_PIGEON, EPREUVE_SAUT].flatMap(e => [[e, 'un', 30], [e, 'deux', 200], [e, 'un', 45], [e, 'un', 12], [e, 'trois', 45], [e, 'quatre', 45], [e, 'deux', 900, true], [e, 'cinq', 5, true], [e, 'cinq', 31]]);
const rangees = () => ESSAIS.map(([epreuve, cle, secondes, annule = false], i) => ({ epreuve, pseudo: cle, cle, secondes, trace: 't' + i, version: '', empreinte: empreinte('t' + i), annule }));
const vu = async base => {
  const meilleurs = [];
  for (const e of ['etoiles', EPREUVE_PIGEON, EPREUVE_SAUT, 'tour']) for (const c of ['un', 'deux', 'cinq', 'personne']) meilleurs.push([e, c, await base.meilleur(e, c)]);
  return { temps: (await base.charger()).temps.map(t => [t.epreuve, t.pseudo, t.secondes]), meilleurs };
};

describe.skipIf(!pg)('tableaux du pigeon et de l’Arc sur Postgres', () => {
  const aFermer = [];
  afterAll(async () => { for (const f of aFermer.reverse()) await f(); });
  const ouvrir = async () => {
    const { default: PG } = await import('../../server/node_modules/pg/lib/index.js'), sql = new PG.Client({ connectionString: pg });
    await sql.connect();
    await sql.query(`drop schema if exists ${SCHEMA} cascade; create schema ${SCHEMA}; set search_path to ${SCHEMA}; ${TABLES}`);
    const u = new URL(pg); u.searchParams.set('options', `-c search_path=${SCHEMA}`);
    aFermer.push(async () => { await sql.query(`drop schema if exists ${SCHEMA} cascade`); await sql.end(); });
    return { sql, adresse: u.toString(), neuve: () => { const b = basePostgres(u.toString()); aFermer.push(() => b.fermer()); return b; } };
  };

  it('même réponses qu’en mémoire ; le plus grand au pigeon, le plus petit ailleurs ; seules les traces des trois meilleurs restent', async () => {
    const { sql, neuve } = await ouvrir(), lignes = rangees();
    for (const l of lignes) await sql.query('insert into leaderboard (epreuve, pseudo, cle, secondes, trace, empreinte, annule) values ($1, $2, $3, $4, $5, $6, $7)', [l.epreuve, l.pseudo, l.cle, l.secondes, l.trace, l.empreinte, l.annule]);
    const base = neuve(), memoire = baseMemoire(lignes), ici = await vu(base);
    expect(ici).toEqual(await vu(memoire));
    const de = (e, c) => ici.meilleurs.find(m => m[0] === e && m[1] === c)[2];
    expect([de('etoiles', 'un'), de(EPREUVE_PIGEON, 'un'), de(EPREUVE_SAUT, 'un'), de(EPREUVE_PIGEON, 'deux'), de(EPREUVE_SAUT, 'cinq'), de('tour', 'un'), de('etoiles', 'personne')]).toEqual([12, 45, 12, 200, 31, null, null]);
    await base.elaguer(); await memoire.elaguer();
    const traces = (await sql.query('select trace from leaderboard order by id')).rows.map(r => r.trace);
    expect(traces).toEqual(lignes.map(l => l.trace));
    const gardes = e => lignes.filter(l => l.epreuve === e && l.trace).map(l => [l.cle, l.secondes]);
    expect(gardes('etoiles')).toEqual([['un', 12], ['trois', 45], ['cinq', 31]]);
    expect(gardes(EPREUVE_SAUT)).toEqual([['un', 12], ['trois', 45], ['cinq', 31]]);
    expect(gardes(EPREUVE_PIGEON)).toEqual([['deux', 200], ['un', 45], ['trois', 45]]);
  }, 30_000);

  it('un envoi par HTTP pour chaque jeu, puis un redémarrage : le record est toujours là', async () => {
    const { neuve } = await ouvrir(), m = jouer(1315), a = sauter(10), h = Math.round(a.hauteur * 100) / 100;
    const serveur = async () => {
      const lb = ouvrirLeaderboard(neuve(), () => {}, false), s = serveurHttp((q, r) => lb.http(q, r));
      await new Promise(r => s.listen(0, r)); aFermer.push(() => { s.closeAllConnections(); s.close(); });
      return { url: `http://127.0.0.1:${s.address().port}/leaderboard`, lire: async url => (await (await fetch(url)).json()).l };
    };
    const un = await serveur();
    for (const [e, s, tr] of [[EPREUVE_PIGEON, m.p.score, m.preuve], [EPREUVE_SAUT, h, a.preuve]]) {
      const r = await fetch(un.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e, n: 'Lea', s, tr, k: 'a'.repeat(32), v: 'essai' }) });
      expect(r.status).toBe(200);
    }
    const deux = await serveur();
    expect(await deux.lire(deux.url)).toEqual([[EPREUVE_PIGEON, 'Lea', m.p.score], [EPREUVE_SAUT, 'Lea', h]]);
  }, 30_000);
});
