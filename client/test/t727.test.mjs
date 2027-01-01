// T727 : au plus 100 écritures en base par adresse et par 24 h, sans plafond global ; trace effacée des temps sortis du tableau, doublons toujours refusés.
// En mémoire, et sur une vraie base Postgres vide quand LEADERBOARD_PG en donne une (ses tables sont effacées à chaque essai). En `.mjs` comme leaderboard.test.mjs.
import { createHash } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { baseMemoire, basePostgres } from '../../server/base';
import { adresse, QUOTA, quotaEcritures, reseauDe } from '../../server/garde';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { serveurHttp } from '../../server/page';
import { creerEnvois } from '../src/jeu/envois';
import { F1_CAR } from '../../shared/car';
import { courseStade, STADE, tourEnVoiture } from './courses';

const sha = s => createHash('sha256').update(s).digest('hex'), PAGE = 'https://guillim.github.io';
const fermer = []; afterAll(async () => { for (const f of fermer.reverse()) await f(); });
/** Des courses honnêtes toutes différentes, de la plus lente à la plus rapide. */
const courses = [...new Map(Array.from({ length: 260 }, (_, i) => tourEnVoiture(F1_CAR, 14 + i * 0.06)).map(c => [c.s, c])).values()].sort((a, b) => b.s - a.s).slice(0, 125), sprint = courseStade(STADE[0]);

/** Un serveur comme sur Render : l'adresse vient de l'en-tête du frontal. L'horloge avance de 5 s par envoi, la cadence ne gêne donc pas. */
async function serveur(base) {
  const horloge = { t: 1e9 }, lb = ouvrirLeaderboard(base, () => {}, true, () => horloge.t), s = serveurHttp((q, r) => lb.http(q, r));
  await new Promise(r => s.listen(0, r)); fermer.push(() => s.close());
  const url = `http://127.0.0.1:${s.address().port}`;
  const poster = async (ip, corps, chemin = '/leaderboard') => {
    horloge.t += 5000;
    const r = await fetch(url + chemin, { method: 'POST', headers: { origin: PAGE, 'cf-connecting-ip': ip, 'content-type': 'application/json' }, body: JSON.stringify(corps) });
    return [r.status, await r.json()];
  };
  return { lb, horloge, url, poster };
}
const envoi = (c, n = 'Paul', o = {}) => ({ e: 'tour', n, s: c.s, tr: c.tr, k: sha(n).slice(0, 32), v: 'essai', ...o });
const etats = async (s, ip, liste) => { const r = []; for (const c of liste) r.push((await s.poster(ip, c))[0]); return r; };

/** Les mêmes essais sur chaque base ; `vider` en rend une neuve, `lignes` sa table dans l'ordre, `annuler` : à la main. */
function essais(vider) {
  it('100 écritures par adresse, la 101e refusée avant d\'écrire ; une autre adresse passe ; rendu après 24 h', async () => {
    const { base, lignes } = await vider(), s = await serveur(base);
    expect(await etats(s, '203.0.113.7', courses.slice(0, 100).map(c => envoi(c)))).toEqual(Array(100).fill(200));
    expect(await s.poster('203.0.113.7', envoi(courses[100]))).toEqual([429, { why: 'quota' }]);
    expect(await s.poster('203.0.113.7', envoi(courses[101], 'Zoé'))).toEqual([429, { why: 'quota' }]);
    expect((await lignes()).length).toBe(100);
    expect(await base.pseudo('zoe')).toBeNull();
    // rien à écrire : confirmé quand même
    expect((await s.poster('203.0.113.7', envoi(courses[99])))[0]).toBe(200);
    expect((await s.poster('203.0.113.8', envoi(courses[101], 'Zoé')))[0]).toBe(200);
    s.horloge.t += QUOTA.ms;
    expect((await s.poster('203.0.113.7', envoi(courses[100])))[0]).toBe(200);
  }, 60_000);

  it('un envoi refusé, ou qui n\'écrit rien, n\'entame pas le quota ; un pseudo seul le fait', async () => {
    const { base } = await vider(), s = await serveur(base), ip = '203.0.113.9';
    // reste d'un pseudo libéré : ses temps sont là, plus rapides que ce qui suit
    await base.ajouter({ epreuve: 'tour', pseudo: 'Anna', cle: 'anna', secondes: 11, trace: 'vieille', version: '' });
    expect((await s.poster(ip, envoi(courses[0])))[0]).toBe(200);
    for (let i = 0; i < 60; i++) {
      expect((await s.poster(ip, envoi(courses[0])))[0]).toBe(200);
      expect((await s.poster(ip, envoi(courses[0], 'Zoé')))[0]).toBe(422);
      expect((await s.poster(ip, envoi(courses[1], 'Paul', { k: 'x'.repeat(32) })))[0]).toBe(409);
    }
    expect((await s.poster(ip, envoi(courses[1], 'Anna')))[0]).toBe(200);
    // deux écritures jusqu'ici : il en reste 98
    expect(await etats(s, ip, courses.slice(2, 101).map(c => envoi(c)))).toEqual([...Array(98).fill(200), 429]);
  }, 60_000);

  it('trace effacée hors du tableau (temps battu, quatrième), ligne gardée, rejeu reconnu', async () => {
    const { base, lignes, annuler } = await vider(), s = await serveur(base), ip = '203.0.113.10';
    const [d, c, b, a, a2] = [0, 10, 20, 30, 40].map(i => courses[i]);
    expect(await etats(s, ip, [envoi(a, 'Anna'), envoi(b, 'Bob'), envoi(c, 'Chloé'), envoi(d, 'David'), envoi(a2, 'Anna'), envoi(sprint, 'David', { e: 'sprint' })])).toEqual(Array(6).fill(200));
    const attendu = [['Anna', ''], ['Bob', b.tr], ['Chloé', c.tr], ['David', ''], ['Anna', a2.tr], ['David', sprint.tr]];
    expect((await lignes()).map(l => [l.pseudo, l.trace])).toEqual(attendu);
    expect((await lignes()).map(l => l.empreinte)).toEqual([a, b, c, d, a2, sprint].map(q => sha(q.tr)));
    // réponse perdue : le même envoi est confirmé, sans nouvelle ligne ; un autre pseudo est refusé
    expect((await s.poster(ip, envoi(d, 'David')))[0]).toBe(200);
    expect(await s.poster(ip, envoi(d, 'Zoé'))).toEqual([422, { why: 'doublon' }]);
    expect(await s.poster(ip, envoi(a, 'Zoé'))).toEqual([422, { why: 'doublon' }]);
    expect((await lignes()).length).toBe(6);
    // annulé à la main : sa trace, même renvoyée par son auteur, ne le ramène pas
    await annuler(a2.s); s.horloge.t += 4e5; await s.lb.charger();
    const sans = [['tour', 'Anna', a.s], ['tour', 'Bob', b.s], ['tour', 'Chloé', c.s]];
    expect(s.lb.lignes().filter(l => l[0] === 'tour')).toEqual(sans);
    expect((await s.poster(ip, envoi(a2, 'Anna')))[1].l.filter(l => l[0] === 'tour')).toEqual(sans);
    expect(await s.poster(ip, envoi(a2, 'Zoé'))).toEqual([422, { why: 'doublon' }]);
    expect((await lignes()).length).toBe(6);
  });

  it('un effacement manqué ne fait pas refuser le temps', async () => {
    const { base, lignes } = await vider(), s = await serveur({ ...base, elaguer: async () => { throw new Error('non'); } });
    expect((await s.poster('203.0.113.11', envoi(courses[0])))[0]).toBe(200);
    expect((await lignes()).length).toBe(1);
  });
}

describe('base en mémoire', () => essais(async () => {
  const t = [];
  return { base: baseMemoire(t), lignes: async () => t, annuler: async s => { t.find(l => l.secondes === s).annule = true; } };
}));

const pg = process.env.LEADERBOARD_PG;
describe.skipIf(!pg)('Postgres', () => {
  const sql = async (q, v) => {
    const { default: PG } = await import('../../server/node_modules/pg/lib/index.js'), c = new PG.Client({ connectionString: pg });
    await c.connect(); try { return (await c.query(q, v)).rows; } finally { await c.end(); }
  };
  const lignes = () => sql('select * from leaderboard order by id');
  const ouvrir = () => { const b = basePostgres(pg); fermer.push(() => b.fermer()); return b; };
  essais(async () => {
    await sql('drop table if exists leaderboard, pseudos');
    return { base: ouvrir(), lignes, annuler: s => sql('update leaderboard set annule = true where secondes = $1', [s]) };
  });

  it('table à l\'ancien format : mise à niveau au démarrage, sans perdre de ligne, rejouable', async () => {
    await sql('drop table if exists leaderboard, pseudos');
    // la table telle que T706 l'a créée
    await sql(`create table leaderboard (id bigserial primary key, epreuve text not null, pseudo text not null, cle text not null,
      secondes double precision not null, cree_le timestamptz not null default now(), annule boolean not null default false,
      trace text not null, version text not null default '')`);
    const vieux = (n, c, annule = false) => sql('insert into leaderboard (epreuve, pseudo, cle, secondes, trace, version, annule) values ($1, $2, $3, $4, $5, $6, $7)', ['tour', n, n.toLowerCase(), c.s, c.tr, 'v1', annule]);
    const c = [0, 10, 20, 30, 40, 50].map(i => courses[i]);
    await vieux('Anna', c[1]); await vieux('Anna', c[4]); await vieux('Bob', c[3]); await vieux('Carl', c[2]); await vieux('Dan', c[0]); await vieux('Eve', c[5], true);
    const avant = await lignes(), garde = [false, true, true, true, false, false];
    const voulu = avant.map((l, i) => ({ ...l, trace: garde[i] ? l.trace : '', empreinte: sha(l.trace) }));
    for (let i = 0; i < 2; i++) { await ouvrir().charger(); expect(await lignes()).toEqual(voulu); }
    const s = await serveur(ouvrir());
    for (const q of [c[0], c[1], c[5]]) expect(await s.poster('203.0.113.12', envoi(q, 'Zoé'))).toEqual([422, { why: 'doublon' }]);
    // écrite par un serveur d'avant pendant un déploiement : son empreinte se remplit avant que sa trace parte
    await vieux('Fred', courses[5]);
    expect((await s.poster('203.0.113.12', envoi(courses[60], 'Zoé')))[0]).toBe(200);
    const fred = (await lignes()).find(l => l.pseudo === 'Fred');
    expect([fred.trace, fred.empreinte]).toEqual(['', sha(courses[5].tr)]);
  });
});

describe('adresses', () => {
  it('IPv6 par /64, IPv4 écrite en IPv6 comme l\'IPv4', () => {
    for (const [ip, r] of [['203.0.113.7', '203.0.113.7'], ['::ffff:203.0.113.7', '203.0.113.7'], ['::FFFF:cb00:7107', '203.0.113.7'], ['0:0:0:0:0:ffff:203.0.113.7', '203.0.113.7'],
      ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'], ['2001:0DB8:0001:0002::9', '2001:db8:1:2::/64'], ['2001:db8:1:3::9', '2001:db8:1:3::/64'], ['2001:db8::9', '2001:db8:0:0::/64'],
      ['::1', '0:0:0:0::/64'], ['fe80::1%eth0', 'fe80:0:0:0::/64'], ['illisible', 'illisible']]) expect(reseauDe(ip), ip).toBe(r);
    // les connexions du multi gardent l'adresse entière
    expect(adresse({ 'cf-connecting-ip': '2001:db8:1:2::9' }, undefined, true)).toBe('2001:db8:1:2::9');
  });
  it('un /64 entier partage quota et cadence, le voisin non', async () => {
    const s = await serveur(baseMemoire());
    for (let i = 0; i < 100; i++) expect((await s.poster(`2001:db8:1:2::${(i + 1).toString(16)}`, envoi(courses[i])))[0]).toBe(200);
    expect(await s.poster('2001:db8:1:2:aaaa::1', envoi(courses[100]))).toEqual([429, { why: 'quota' }]);
    expect((await s.poster('2001:db8:1:3::1', envoi(courses[100])))[0]).toBe(200);
    const vus = [];
    for (let i = 0; i < 13; i++) { s.horloge.t -= 5000; vus.push((await s.poster(`2001:db8:9:9::${i + 1}`, envoi(courses[100])))[0]); }
    expect(vus).toEqual([...Array(12).fill(200), 429]);
  }, 60_000);
  it('un afflux d\'adresses ne remet pas un bot à zéro ; la mémoire reste bornée ; le décompte glisse sur 24 h', async () => {
    const s = await serveur(baseMemoire());
    expect(await etats(s, '203.0.113.7', courses.slice(0, 100).map(c => envoi(c)))).toEqual(Array(100).fill(200));
    // plus de 5000 adresses qui lisent : la cadence s'oublie, pas le quota
    for (let i = 0; i < 5200; i += 100) await Promise.all(Array.from({ length: 100 }, (_, j) => fetch(s.url + '/leaderboard', { headers: { 'cf-connecting-ip': `10.0.${(i + j) >> 8}.${(i + j) & 255}` } }).then(r => r.text())));
    expect(await s.poster('203.0.113.7', envoi(courses[100]))).toEqual([429, { why: 'quota' }]);

    const q = quotaEcritures(50), t = 1e9;
    for (let i = 0; i < 100; i++) q.compter('bot', t + i);
    for (let i = 0; i < 5000; i++) q.compter('a' + i, t + 200);
    expect([q.taille(), q.libre('bot', t + 300), q.libre('autre', t + 300)]).toEqual([50, false, true]);
    expect([q.libre('bot', t + QUOTA.ms - 1), q.libre('bot', t + QUOTA.ms)]).toEqual([false, true]);
    q.compter('bot', t + QUOTA.ms);
    expect(q.libre('bot', t + QUOTA.ms)).toBe(false);
  }, 60_000);
});

describe('téléphone', () => {
  it('un 429 : le temps attend et repartira plus tard, une seule fois ; les autres envois passent', async () => {
    const m = new Map([['obelisque.name', 'Paul']]), demandes = [], attentes = [], refus = [];
    let plein = true;
    const e = creerEnvois({
      api: 'http://x', version: '', alea: n => new Uint8Array(n), memoire: { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) },
      plusTard: (f, ms) => attentes.push([f, ms]), demander() {}, reserve() {}, refuse: () => refus.push(1),
      aller: async (_u, o) => { const id = JSON.parse(o.body).e; demandes.push(id); return plein && id === 'tour' ? Response.json({ why: 'quota' }, { status: 429 }) : Response.json({ l: [] }); },
    });
    m.set('obelisque.name', ''); e.noter('tour', courses[0].s, courses[0].tr); e.noter('sprint', sprint.s, sprint.tr); m.set('obelisque.name', 'Paul');
    await e.envoyer();
    expect(demandes).toEqual(['tour', 'sprint']);
    expect(Object.keys(JSON.parse(m.get('obelisque.envois')))).toEqual(['tour']);
    expect(attentes.map(a => a[1])).toEqual([30_000]);
    // refus après refus : les délais doublent jusqu'à 5 min, un seul rappel à la fois
    for (let i = 0; i < 5; i++) { attentes.at(-1)[0](); await new Promise(r => setTimeout(r, 5)); }
    expect(attentes.map(a => a[1])).toEqual([30_000, 60_000, 120_000, 240_000, 300_000, 300_000]);
    plein = false; await e.envoyer();
    expect([m.get('obelisque.envois'), refus.length]).toEqual(['{}', 0]);
  });
});
