// T1370 : le serveur et la base des tableaux du pigeon et de l'Arc, en mémoire, avec des lignes déjà là. En `.mjs` comme t727.
import { describe, expect, it } from 'vitest';
import { EPREUVE_PIGEON, EPREUVE_SAUT, lignes, tableau } from '../../shared/records';
import { creerEnvois } from '../src/jeu/envois';
import { baseMemoire } from '../../server/base';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { jouer, sauter } from './jeux-robots';

describe('le tableau du pigeon et de l’Arc côté serveur', () => {
  it('serveur et base : le meilleur gardé est le bon, les traces hors du tableau seules sont effacées, les lignes d’avant ne bougent pas', async () => {
    const vieux = (epreuve, cle, secondes) => ({ epreuve, pseudo: cle, cle, secondes, trace: 't' + epreuve + cle + secondes, version: '', empreinte: epreuve + cle + secondes, annule: false });
    const lignesBase = [vieux('sprint', 'un', 131.27), vieux('sprint', 'un', 144), vieux('sprint', 'deux', 129.5)];
    const base = baseMemoire(lignesBase), srv = ouvrirLeaderboard(base, () => {}, false);
    await srv.charger();
    expect(srv.lignes()).toEqual([['sprint', 'deux', 129.5], ['sprint', 'un', 131.27]]);
    const envoyer = (e, n, s, tr) => srv.deposer({ e, n, s, tr, k: n.repeat(16).slice(0, 32), v: 'essai' });
    const m1 = jouer(1315), m2 = jouer(4);
    expect(m1.p.score).not.toBe(m2.p.score);
    const [bas, haut] = m1.p.score < m2.p.score ? [m1, m2] : [m2, m1];
    for (const m of [haut, bas]) expect((await envoyer(EPREUVE_PIGEON, 'Lea', m.p.score, m.preuve))[0]).toBe(200);
    // le moins bon, envoyé après, n'est pas ajouté
    expect(lignesBase.filter(l => l.epreuve === EPREUVE_PIGEON).map(l => l.secondes)).toEqual([haut.p.score]);
    expect((await envoyer(EPREUVE_PIGEON, 'Max', bas.p.score + 5, jouer(9).preuve))).toEqual([422, { why: 'score' }]);
    const a = sauter(30), b = sauter(6), h = x => Math.round(x * 100) / 100;
    for (const m of [a, b]) expect((await envoyer(EPREUVE_SAUT, 'Lea', h(m.hauteur), m.preuve))[0]).toBe(200);
    expect(await base.meilleur(EPREUVE_SAUT, 'lea')).toBe(h(b.hauteur));
    expect(srv.lignes().filter(l => l[0] === EPREUVE_SAUT)).toEqual([[EPREUVE_SAUT, 'Lea', h(b.hauteur)]]);
    // redémarré sur la même base : le même tableau
    const apres = ouvrirLeaderboard(base, () => {}, false); await apres.charger();
    expect(apres.lignes()).toEqual(srv.lignes());
    expect(lignesBase.find(l => l.epreuve === EPREUVE_PIGEON)?.trace).toBe(haut.preuve);
    expect(lignesBase.filter(l => l.epreuve === EPREUVE_SAUT).map(l => l.trace !== '')).toEqual([false, true]);
    expect(lignesBase.filter(l => l.epreuve === 'sprint').map(l => [l.secondes, l.trace !== ''])).toEqual([[131.27, true], [144, false], [129.5, true]]);
    expect(lignes(tableau())).toEqual([]);
  });
});

// T1431 : les pièces de la Concorde sont retirées ; une page d'avant et une base d'avant parlent encore de « etoiles »
describe('épreuve retirée', () => {
  const ancienne = { epreuve: 'etoiles', pseudo: 'un', cle: 'un', secondes: 31.27, trace: 't', version: '', empreinte: 'e', annule: false };
  it('serveur : l’envoi est accepté sans rien écrire, la ligne d’avant n’est ni montrée ni touchée', async () => {
    const lignesBase = [{ ...ancienne }], srv = ouvrirLeaderboard(baseMemoire(lignesBase), () => {}, false);
    await srv.charger();
    expect(srv.lignes()).toEqual([]);
    const [code, rep] = await srv.deposer({ e: 'etoiles', n: 'Lea', s: 40, tr: 'x', k: 'a'.repeat(32), v: 'essai' });
    expect([code, rep.l]).toEqual([200, []]);
    expect(rep.ev).not.toContain('etoiles');
    expect(lignesBase).toEqual([ancienne]);
  });
  it('téléphone : un temps resté en file et les lignes d’un serveur d’avant n’envoient ni ne demandent rien, les autres records passent', async () => {
    const m = new Map([['obelisque.envois', JSON.stringify({ etoiles: { s: 40, tr: 'x', v: '' } })]]), corps = [], demandes = [], attentes = [];
    const e = creerEnvois({ api: 'http://essai', memoire: { getItem: k => m.get(k) ?? null, setItem: (k, x) => m.set(k, x), removeItem: k => m.delete(k) }, version: 'essai',
      aller: async (_u, o) => { if (o.body) corps.push(JSON.parse(o.body)); return Response.json({ l: [['etoiles', 'Max', 30], ['tour', 'Max', 60]], ev: ['etoiles'] }); },
      alea: n => new Uint8Array(n), plusTard: f => attentes.push(f), demander: () => demandes.push(1), reserve: () => {}, refuse: () => {} });
    await e.ouvrir();
    expect([corps, demandes, attentes]).toEqual([[], [], []]);
    expect(e.absolu('tour')).toEqual({ nom: 'Max', t: 60 });
    e.nommer('Lea'); e.noter('tour', 59, 'x');
    await new Promise(r => setTimeout(r, 5));
    expect(corps.map(c => c.e)).toEqual(['tour']);
  });
});

const vieille = (epreuve, cle, secondes, i) => ({ epreuve, pseudo: cle, cle, secondes, trace: 't' + i, version: '', empreinte: 'e' + i, annule: false });
it('base en mémoire : plus de trois pseudos, le pire envoyé d’abord ; le plus grand au pigeon, le plus petit à l’Arc, traces comprises', async () => {
  const valeurs = [['un', 30], ['deux', 200], ['un', 45], ['un', 12], ['trois', 100], ['quatre', 20], ['cinq', 31]];
  for (const [e, meilleurDeUn, bons] of [[EPREUVE_PIGEON, 45, [['deux', 200], ['un', 45], ['trois', 100]]], [EPREUVE_SAUT, 12, [['un', 12], ['quatre', 20], ['cinq', 31]]]]) {
    const lignesBase = valeurs.map(([c, s], i) => vieille(e, c, s, i)), base = baseMemoire(lignesBase);
    expect(await base.meilleur(e, 'un')).toBe(meilleurDeUn);
    expect((await base.charger()).temps.map(t => [t.pseudo, t.secondes]).filter(t => t[0] === 'un')).toEqual([['un', meilleurDeUn]]);
    await base.elaguer();
    expect(lignesBase.filter(l => l.trace).map(l => [l.pseudo, l.secondes])).toEqual(bons);
  }
});

/** La page sans réseau ni tableau reçu : ce qu'elle met en file et ce qu'elle demande. */
function page(nom) {
  const m = new Map(nom ? [['obelisque.name', nom]] : []), vu = { demandes: 0, appels: 0 };
  const envois = creerEnvois({ api: 'http://essai', memoire: { getItem: k => m.get(k) ?? null, setItem: (k, x) => m.set(k, x), removeItem: k => m.delete(k) }, version: 'essai',
    aller: async () => { vu.appels++; throw new Error('hors ligne'); }, alea: n => new Uint8Array(n), plusTard: () => {}, demander: () => { vu.demandes++; }, reserve: () => {}, refuse: () => {} });
  return { envois, vu, file: () => Object.fromEntries(Object.entries(JSON.parse(m.get('obelisque.envois') ?? '{}')).map(([e, a]) => [e, a.s])) };
}
it('file de la page : elle garde le plus grand score et la plus basse ouverture, et dit quand le record absolu tombe', () => {
  const p = page();
  for (const s of [500, 900, 700]) p.envois.noter(EPREUVE_PIGEON, s, 'x');
  for (const s of [20, 8, 12]) p.envois.noter(EPREUVE_SAUT, s, 'x');
  expect(p.file()).toEqual({ [EPREUVE_PIGEON]: 900, [EPREUVE_SAUT]: 8 });
  p.envois.recevoir([[EPREUVE_PIGEON, 'Max', 1000], [EPREUVE_SAUT, 'Max', 6]]);
  expect([p.envois.noter(EPREUVE_PIGEON, 950, 'x'), p.envois.noter(EPREUVE_PIGEON, 1100, 'x'), p.envois.noter(EPREUVE_SAUT, 7, 'x'), p.envois.noter(EPREUVE_SAUT, 5, 'x')]).toEqual([false, true, false, true]);
});
it('hors des bornes de l’épreuve, tableau pas encore reçu : ni carte du pseudo, ni file, ni envoi', () => {
  const p = page();
  for (const [e, s] of [[EPREUVE_PIGEON, 0], [EPREUVE_PIGEON, 47_501], [EPREUVE_SAUT, 3.91], [EPREUVE_SAUT, 53]]) expect(p.envois.noter(e, s, 'x')).toBe(false);
  p.envois.relancer();
  expect([p.file(), p.vu]).toEqual([{}, { demandes: 0, appels: 0 }]);
  p.envois.noter(EPREUVE_PIGEON, 25, 'x');
  expect([p.file(), p.vu.demandes]).toEqual([{ [EPREUVE_PIGEON]: 25 }, 1]);
});

it('les contrôles bon marché répondent avant la relecture : pseudo pris, puis quota, puis la preuve', async () => {
  const srv = ouvrirLeaderboard(baseMemoire(), () => {}, false), m = jouer(1315), faux = jouer(7).preuve;
  await srv.charger();
  const envoyer = (n, s, tr, k = n, qui) => srv.deposer({ e: EPREUVE_PIGEON, n, s, tr, k: k.repeat(32).slice(0, 32), v: 'essai' }, qui);
  expect((await envoyer('aa', m.p.score, m.preuve))[0]).toBe(200);
  expect(await envoyer('aa', 900, faux, 'b')).toEqual([409, { why: 'pris' }]);
  expect(await envoyer('cc', 900, faux)).toEqual([422, { why: 'score' }]);
  expect(await srv.deposer({ e: EPREUVE_PIGEON, n: 'cc', s: 900, tr: faux, k: 'c'.repeat(32), v: 'essai' })).toEqual([422, { why: 'score' }]);
  // le pseudo d'une preuve refusée n'est pas réservé
  expect((await envoyer('cc', 900, faux, 'd'))[1]).toEqual({ why: 'score' });
  for (let i = 0; i < 100; i++) expect((await srv.deposer({ e: EPREUVE_PIGEON, n: 'aa', s: m.p.score, tr: m.preuve, k: 'a'.repeat(32), v: 'essai', sc: 1 }, 'adresse'))[0]).toBe(200);
  expect(await envoyer('ee', 900, faux, 'e', 'adresse')).toEqual([429, { why: 'quota' }]);
});

const monde = () => {
  const lignesBase = [], memoire = baseMemoire(lignesBase), appels = [];
  const base = new Proxy(memoire, { get: (b, k) => (...a) => { appels.push(k); return b[k](...a); } });
  return { lignesBase, appels, srv: ouvrirLeaderboard(base, () => {}, false) };
};
const depot = (e, n, s, tr) => ({ e, n, s, tr, k: n[0].repeat(32), v: 'essai' });

it('à l’Arc, le même film venu d’un autre pseudo égale le premier sans refus ni seconde ligne ; au pigeon il reste refusé', async () => {
  const { lignesBase, srv } = monde(), a = sauter(10), h = Math.round(a.hauteur * 100) / 100, m = jouer(1315);
  await srv.charger();
  expect((await srv.deposer(depot(EPREUVE_SAUT, 'aa', h, a.preuve)))[0]).toBe(200);
  expect(await srv.deposer(depot(EPREUVE_SAUT, 'bb', h, a.preuve))).toEqual([200, { l: [[EPREUVE_SAUT, 'aa', h]], ev: expect.any(Array) }]);
  expect(lignesBase).toHaveLength(1);
  // ni un autre score sous ce film
  expect(await srv.deposer(depot(EPREUVE_SAUT, 'bb', h - 0.5, a.preuve))).toEqual([422, { why: 'doublon' }]);
  expect((await srv.deposer(depot(EPREUVE_PIGEON, 'aa', m.p.score, m.preuve)))[0]).toBe(200);
  expect(await srv.deposer(depot(EPREUVE_PIGEON, 'bb', m.p.score, m.preuve))).toEqual([422, { why: 'doublon' }]);
});

it('un film mal formé est refusé sans toucher à la base', async () => {
  const { appels, srv } = monde();
  await srv.charger();
  appels.length = 0;
  for (const tr of ['x', '', '1.0.!!', '01.0.', '1.99999.AA==', `1.0.${btoa('\x01\x01').repeat(5000)}`, '0:1:1:AA', '9:1:1:', `0:1:1:${'A'.repeat(30_000)}`]) for (const [e, s] of [[EPREUVE_PIGEON, 900], [EPREUVE_SAUT, 9]]) expect(await srv.deposer(depot(e, 'aa', s, tr))).toEqual([422, { why: 'trace' }]);
  expect(appels).toEqual([]);
});
