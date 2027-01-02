// T1435 : l'Assaut ne coupe ni ses joueurs présents ni Paris. Cadence de la présence (« ici ») côté page ; plafond de trafic, salle
// en faute fermée seule, sur `server/assaut.ts` avec des horloges commandées. Rien ici ne lance un processus :
// la présence contre le vrai serveur est dans assaut-serveur.test.mjs.
// T1463 : l'état en trames binaires (shared/assaut/trame.ts) redonne le JSON valeur pour valeur sur une partie entière de bots,
// tient le budget d'octets sans compression, et refuse une trame fausse.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { navigation } from '@shared/assaut/chemins';
import { lireEtat, SIEGES, soldatVide } from '@shared/assaut/enligne';
import { ecrivainAssaut, lecteurAssaut, TRAME_AS, TRAME_AS_MAX, trameAssaut } from '@shared/assaut/trame';
import { ouvrirAssaut } from '../../server/assaut';
import { LIMITES, traficAssaut } from '../../server/garde';
import { creerPresence, PERIODE_ICI } from '../src/jeu/presence';

afterAll(() => { vi.useRealTimers(); });

describe('présence : position figée, joueur présent', () => {
  it('une annonce par période, et seulement après un geste', () => {
    const p = creerPresence();
    expect(p.aDire(0)).toBe(false);
    p.toucher(); expect(p.aDire(1000)).toBe(true);
    p.toucher(); expect(p.aDire(1000 + PERIODE_ICI - 1)).toBe(false);
    expect(p.aDire(1000 + PERIODE_ICI)).toBe(true);
    expect(p.aDire(1000 + 3 * PERIODE_ICI)).toBe(false);
    expect(PERIODE_ICI).toBeLessThan(LIMITES.absentMs / 2);
  });
});

/** Un banc de salles : les messages reçus par téléphone, et le plafond commandé par l'essai. */
function salles() {
  const etat = { niveau: 0 };
  const serveur = ouvrirAssaut((t, m) => {
    const l = typeof m === 'string' ? Buffer.byteLength(m) : m.length, n = l + (l < 126 ? 2 : 4);
    t.octets += n;
    if (typeof m === 'string') t.recevoir(JSON.parse(m)); else { t.trames.push(m); t.recevoir(t.lire(m)); }
  }, () => true, () => etat.niveau);
  const tels = [];
  const tel = (binaire = false) => {
    const t = { ready: true, actif: 0, cd: {}, recu: [], trames: [], octets: 0, binaire, lire: lecteurAssaut() };
    t.recevoir = m => t.recu.push(m);
    return t;
  };
  const entrer = async (binaire = false, niv = 'facile', neuf = tel(binaire)) => { tels.push(neuf); serveur.message(neuf, { a: 'entre', p: 1, niv, ...(binaire && { b: 1 }) }, Date.now()); await passer(2); return neuf; };
  const vivre = () => { for (const t of tels) serveur.message(t, { a: 'c', g: 0, p: [0, 0, 0], r: [0, 0], f: 0 }, Date.now()); };
  /** `s` secondes ; chacun donne signe de vie (une entrée d'une époque passée suffit). */
  const passer = async s => { for (let k = 0; k < s; k++) { vivre(); await vi.advanceTimersByTimeAsync(1000); } };
  const partir = t => { serveur.message(t, { a: 'sort' }, Date.now()); tels.splice(tels.indexOf(t), 1); };
  const dernier = t => t.recu[t.recu.length - 1];
  return { serveur, etat, tel, entrer, passer, vivre, partir, dernier };
}

/** L'état qu'une page tient d'après ses messages. */
function page(t) {
  const etat = { soldats: Array.from({ length: SIEGES }, (_, i) => soldatVide(i)), score: [0, 0], charge: {}, grenades: [], fumees: [], armesSol: [] };
  const p = { etat, messages: [] };
  t.recevoir = m => { t.recu.push(m); if (m.e === 's' || m.e === 'bienvenue') { expect(lireEtat(m, etat)).toBe(true); if (m.e === 'bienvenue') p.siege = m.s; p.messages.push(m); } };
  return p;
}
/** Les bots tiennent les huit soldats, quels que soient les téléphones : des combats comme entre joueurs. */
const auxBots = b => { for (const p of b.serveur.etat().parties) p.etat.soldats.forEach((s, i) => { if (!s.bot) p.rendre(i); }); };

describe('trame binaire de l’Assaut', () => {
  it('une partie entière de bots puis la revanche : une page d’avant et une neuve voient les mêmes valeurs, à chaque envoi', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const b = salles();
    const vieux = b.tel(), neuf = b.tel(true), pv = page(vieux), pn = page(neuf);
    await b.entrer(false, 'difficile', vieux);
    await b.entrer(true, 'difficile', neuf);
    const vus = new Set(), sections = new Set();
    let compares = 0, deltas = 0, tardif = null, pt = null, revenu = false, revanche = 0;
    let eblouis = 0;
    const comparer = (x, y) => {
      expect(y.etat).toEqual(x.etat);
      const a = x.messages.at(-1), c = y.messages.at(-1);
      expect([c.n, c.m, c.p, c.v]).toEqual([a.n, a.m, a.p, a.v]);
      // `moi` est propre à chacun : l'éblouissement se compare à celui du soldat de son siège, dans la partie du serveur
      const { soldats } = b.serveur.etat().parties[0].etat;
      for (const q of [x, y]) {
        const aveugle = Math.round(soldats[q.siege].aveugle * 100);
        expect(q.messages.at(-1).moi[2]).toBe(aveugle);
        if (aveugle) eblouis++;
      }
    };
    for (let k = 0; k < 3000 && revanche < 100; k++) {
      auxBots(b);
      // des éblouissements à coup sûr, sur tous les sièges
      if (k % 50 === 10) for (const s of b.serveur.etat().parties[0].etat.soldats) s.aveugle = 2.5;
      b.vivre();
      let lus = vieux.recu.length, lusNeuf = neuf.recu.length;
      // un pas de réveil à la fois : un envoi au plus, comparé aussitôt
      for (let j = 0; j < 15; j++) {
        await vi.advanceTimersByTimeAsync(33);
        if (vieux.recu.length === lus) continue;
        const a = vieux.recu.at(-1), c = neuf.recu.at(-1);
        expect([vieux.recu.length - lus, neuf.recu.length - lusNeuf]).toEqual([1, 1]);
        lus++; lusNeuf++;
        if (a.e !== 's') continue;
        comparer(pv, pn);
        // hors arrivée, la trame dit exactement le message JSON
        if (!(neuf.trames.at(-1)[1] & 1)) { expect({ t: 'as', ...c, moi: a.moi }).toEqual(a); expect(c.moi.slice(0, 2)).toEqual(a.moi.slice(0, 2)); deltas++; }
        if (tardif && tardif.recu.at(-1).e === 's') comparer(pv, pt);
        compares++;
        for (const l of a.v ?? []) vus.add(l[0]);
        for (const s of ['g', 'u', 'a']) if (a[s]?.length) sections.add(s);
        if (a.c?.[0] === 3) sections.add('posee');
      }
      // arrivé en pleine manche, puis parti et revenu
      if (k === 60) { tardif = b.tel(true); pt = page(tardif); await b.entrer(true, 'difficile', tardif); }
      if (k === 200) { b.partir(tardif); tardif = null; }
      if (k === 220) { tardif = b.tel(true); pt = page(tardif); await b.entrer(true, 'difficile', tardif); revenu = true; }
      if (vieux.recu.filter(m => m.e === 'bienvenue').length > 1) revanche++;
    }
    expect(revenu).toBe(true);
    expect(eblouis).toBeGreaterThan(20);
    // la revanche a eu lieu, comparée elle aussi
    expect(revanche).toBe(100);
    expect(deltas).toBeGreaterThan(compares * 0.95);
    expect([...sections].sort()).toEqual(['a', 'g', 'posee', 'u']);
    process.stdout.write(`ASSAUT trame : ${compares} envois comparés, ${deltas} à l'identique, événements ${[...vus].sort((x, y) => x - y)}\n`);
    // tous les genres d'événements, sauf ceux d'un désamorçage que les bots ne font pas à chaque partie
    for (const type of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18]) expect(vus).toContain(type);
    b.serveur.arreter();
  }, 150_000);

  /** Salle pleine de bots, dix minutes de jeu : les octets par seconde et par téléphone, en combat et toutes phases. */
  const mesurer = async binaire => {
    // parcours des bots déjà prêt : la chauffe dure alors toujours autant, et la graine (l'heure d'entrée) est la même, essai seul ou fichier entier
    navigation();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const b = salles(), tous = [];
    for (let i = 0; i < SIEGES; i++) tous.push(await b.entrer(binaire, 'normal'));
    const total = () => tous.reduce((n, t) => n + t.octets, 0), debut = total();
    let octets = 0, s = 0;
    for (let k = 0; k < 1200; k++) {
      auxBots(b);
      b.vivre();
      const combat = ['action', 'posee'].includes(b.serveur.etat().parties[0].etat.phase), avant = total();
      await vi.advanceTimersByTimeAsync(500);
      if (combat) { s += 0.5; octets += total() - avant; }
      for (const t of tous) t.recu.length = t.trames.length = 0;
    }
    const mesure = { combat: octets / s / SIEGES, tout: (total() - debut) / 600 / SIEGES, s, compte: b.serveur.etat().octets, recus: total() };
    b.serveur.arreter();
    return mesure;
  };

  it('salle pleine sur dix minutes : au plus 1 ko/s par téléphone en combat sans compression, et le compte du mode est ce qui est parti', async () => {
    const trames = await mesurer(true), json = await mesurer(false);
    const dire = (nom, x) => `ASSAUT salle pleine, ${nom} : en combat ${x.combat.toFixed(0)} o/s par téléphone sur ${x.s} s (${(x.combat * SIEGES * 3600 / 1e6).toFixed(0)} Mo/h la salle), toutes phases ${x.tout.toFixed(0)} o/s sur 600 s\n`;
    process.stdout.write(dire('trames', trames) + dire('JSON', json));
    expect(trames.s).toBeGreaterThan(200);
    expect(trames.combat).toBeLessThan(1000);
    expect(trames.compte).toBe(trames.recus);
    expect(json.compte).toBe(json.recus);
  }, 120_000);

  it('une trame tronquée, abîmée, trop grosse ou sans base est refusée sans jamais lever', async () => {
    vi.useFakeTimers();
    const b = salles();
    const a = await b.entrer(true);
    for (let k = 0; k < 20; k++) { auxBots(b); await b.passer(1); }
    const [entiere, ...suite] = a.trames;
    expect(entiere[0]).toBe(TRAME_AS);
    const neuf = (...avant) => { const lire = lecteurAssaut(); for (const t of avant) expect(lire(t)).not.toBeNull(); return lire; };
    // une suite sans la trame entière
    expect(neuf()(suite[0])).toBeNull();
    const grosse = suite.reduce((m, t) => t.length > m.length ? t : m);
    const i = a.trames.indexOf(grosse);
    for (const [trame, avant] of [[entiere, []], [grosse, a.trames.slice(0, i)]]) {
      expect(neuf(...avant)(trame)).not.toBeNull();
      for (let n = 0; n < trame.length; n++) expect(neuf(...avant)(trame.subarray(0, n)), `coupée à ${n}`).toBeNull();
      expect(neuf(...avant)(Uint8Array.from([...trame, 0]))).toBeNull();
      // chaque octet abîmé : refusée, ou lue, jamais d'exception ni de liste démesurée
      for (let n = 0; n < trame.length; n++) for (const v of [0, 127, 128, 255, trame[n] ^ 1]) {
        const faux = trame.slice();
        faux[n] = v;
        const lu = neuf(...avant)(faux);
        if (lu) { expect(lu.p).toHaveLength(SIEGES); expect((lu.v ?? []).length).toBeLessThanOrEqual(400); }
      }
    }
    // bien formée de bout en bout : seule sa taille la fait refuser, juste au-dessus de la borne
    const lourde = n => {
      const ecrit = ecrivainAssaut(), loin = k => k % 2 ? -9e8 : 9e8;
      const c = { n: 1, m: Array(7).fill(0), p: Array.from({ length: SIEGES }, () => Array(8).fill(0)),
        g: Array.from({ length: n }, (_, i) => [i, ...Array(5).fill(9e8)]), v: Array.from({ length: 400 }, (_, k) => [0, 9e8, 1, ...Array(6).fill(loin(k))]) };
      ecrit.suite(c);
      return trameAssaut(true, 0, false, 0, ecrit.entier(c.v));
    };
    let n = 0;
    while (n < 256 && lourde(n + 1).length <= TRAME_AS_MAX) n++;
    expect(n).toBeLessThan(256);
    expect(neuf()(lourde(n))).not.toBeNull();
    expect(neuf()(lourde(n + 1))).toBeNull();
    // des longueurs qui mentent : la liste des fusils de la trame entière ne fait rien allouer
    expect(neuf()(Uint8Array.from([TRAME_AS, 1, 1, 127, ...Array(40).fill(255)]))).toBeNull();
    // après une faute, le lecteur ne lit plus de suite : la base n'est plus sûre
    const lire = neuf(entiere);
    expect(lire(suite[0].subarray(0, 3))).toBeNull();
    expect(lire(suite[0])).toBeNull();
    b.serveur.arreter();
  }, 60_000);
});

describe('plafond de trafic de l’Assaut', () => {
  it('bien sous celui du relais, dont il se retire avant la coupure', () => {
    expect(LIMITES.assautCoupe).toBeLessThanOrEqual(LIMITES.plein / 2);
    expect(traficAssaut(0, 0)).toBe(0);
    expect(traficAssaut(LIMITES.assautPlein + 1, 0)).toBe(1);
    expect(traficAssaut(LIMITES.assautCoupe + 1, 0)).toBe(2);
    expect(traficAssaut(0, LIMITES.plein - 150e6 + 1)).toBe(1);
    expect(traficAssaut(0, LIMITES.plein - 50e6 + 1)).toBe(2);
  });
  it('atteint : personne n’entre, la partie en cours finit sans revanche ; dépassé : les salles ferment', async () => {
    vi.useFakeTimers();
    const b = salles();
    const a = await b.entrer();
    b.etat.niveau = 1;
    const refuse = await b.entrer();
    expect(refuse.recu).toEqual([{ t: 'as', e: 'non', why: 'quota' }]);
    await b.passer(3);
    expect(b.dernier(a).e).toBe('s');
    b.serveur.etat().parties[0].etat.phase = 'finPartie';
    await b.passer(15);
    expect(b.dernier(a)).toEqual({ t: 'as', e: 'sorti', why: 'quota' });
    expect(b.serveur.etat()).toMatchObject({ salles: 0, horloge: false });
    b.etat.niveau = 0;
    const c = await b.entrer();
    b.etat.niveau = 2;
    await b.passer(1);
    expect(b.dernier(c)).toEqual({ t: 'as', e: 'sorti', why: 'quota' });
    expect(b.serveur.etat().salles).toBe(0);
    b.serveur.arreter();
  }, 30_000);
});

describe('une salle en faute', () => {
  it('ferme seule : l’autre salle et l’horloge continuent', async () => {
    vi.useFakeTimers();
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    const b = salles(), tous = [];
    for (let i = 0; i <= SIEGES; i++) tous.push(await b.entrer());
    expect(b.serveur.etat().salles).toBe(2);
    b.serveur.etat().parties[0].pas = () => { throw new TypeError('faute voulue'); };
    await b.passer(2);
    expect(b.serveur.etat()).toMatchObject({ salles: 1, horloge: true });
    for (const t of tous.slice(0, SIEGES)) expect(b.dernier(t)).toMatchObject({ e: 'sorti' });
    expect(b.dernier(tous[SIEGES]).e).toBe('s');
    expect(erreur).toHaveBeenCalledTimes(1);
    erreur.mockRestore();
    b.serveur.arreter();
  }, 30_000);
});
