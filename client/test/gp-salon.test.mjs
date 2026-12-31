// T764 : le salon du Grand Prix et les règles de la course, contre le vrai serveur (aucun navigateur). Horloge du serveur figée puis
// avancée à la main : aucune attente ne dépend de la machine.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LONGUEUR, PILOTES, TOURS } from '@shared/gp';
import * as S from '@shared/gp-salon';
import { banc, jusqua } from './lien-outils.mjs';

const b = banc('gp-salon'); let s;
beforeAll(() => b.construire(), 60_000); afterAll(() => b.ranger()); afterEach(() => b.fermer());
beforeEach(async () => { s = await b.serveur({ MUET_MS: '9000000', ABSENT_MS: '9000000' }); await s.fige(); });

/** Un téléphone : `phone` du banc, dont les trames binaires sont lues à part. */
async function tel(name) {
  const q = await b.phone(s, { hello: null }), json = []; q.trames = [];
  q.ws.binaryType = 'arraybuffer'; q.l = json;
  q.ws.onmessage = e => { if (typeof e.data === 'string') json.push(JSON.parse(e.data)); else q.trames.push(new Uint8Array(e.data)); };
  q.send({ t: 'hello', v: 1, name, color: 0 }); await jusqua(() => q.a('welcome'));
  q.id = q.a('welcome').id; q.gp = (a, o = {}) => q.send({ t: 'gp', a, ...o });
  q.dernier = e => json.filter(m => m.t === 'gp' && m.e === e).at(-1);
  q.salon = () => q.dernier('salon')?.l.map(l => l[0]); q.course = () => q.dernier('course');
  return q;
}
const tels = async n => { const l = []; for (let k = 0; k < n; k++) l.push(await tel('Pilote' + 'ABCDEFGHI'[k])); return l; };
const entrent = async l => { for (const q of l) { q.gp('entre'); await q.vu(); } };
const tous = async l => { for (const q of l) await q.vu(); };
const ARRIVE = TOURS * LONGUEUR;
const ligne = (p, t, x, couru = 0) => S.code(p, { t, x, y: 0, h: 0, vx: 50, vy: 0, w: 0, steer: 0, couru, volet: 0 });
/** Deux humains en course, le vert donné, l'horloge `apres` ms après lui. */
async function enCourse(n = 2, apres = 0) {
  const l = await tels(n); await entrent(l); if (n < 8) l[0].gp('lance'); await tous(l);
  for (const q of l) q.gp('pret'); await tous(l); await s.avance(0); await jusqua(() => l[0].course().d > 0);
  await s.avance(S.AVANCE_MS + apres); await tous(l); return l;
}

describe('T764 : le salon', () => {
  it('annoncé dans welcome ; le nombre de places est celui de la course', async () => { const [a] = await tels(1); expect(a.a('welcome').gp).toBe(S.GP_PROTO); expect(S.SIEGES).toBe(PILOTES); });
  it('seul, on ne lance pas ; à deux, le premier entré lance, pas le second ; mêmes places pour les deux', async () => {
    const [x, y, z] = await tels(3); await entrent([y]); y.gp('lance'); await y.vu(); expect(y.course()).toBeUndefined();
    await entrent([x]); await y.vu(); expect(y.salon()).toEqual([y.id, x.id]); expect(x.salon()).toEqual([y.id, x.id]);
    x.gp('lance'); await x.vu(); await y.vu(); expect(y.course()).toBeUndefined();
    y.gp('lance'); await y.vu(); await x.vu();
    const cx = x.course(), cy = y.course();
    expect(cy.s).toBe(0); expect(cx.s).toBe(1); expect(cx.l).toEqual(cy.l); expect(cx.l.map(l => l[0])).toEqual([y.id, x.id, -1, -1, -1, -1, -1, -1]); expect(cx.ia).toBe(0);
    // le secret de chacun n'est dit qu'à lui, et Paris n'entend rien
    expect(cx.k).not.toBe(cy.k); expect(JSON.stringify(cx)).not.toContain(cy.k); await z.vu(); expect(z.l.some(m => m.t === 'gp')).toBe(false);
  }, 30_000);
  it('à huit, le départ se donne seul ; le neuvième attend dans le salon suivant, et le lance à son tour', async () => {
    const l = await tels(9); await entrent(l.slice(0, 7)); await l[0].vu(); expect(l[0].course()).toBeUndefined();
    await entrent([l[7]]); await tous(l);
    for (let k = 0; k < 8; k++) expect(l[k].course().s).toBe(k);
    await entrent([l[8]]); expect(l[8].salon()).toEqual([l[8].id]); expect(l[8].course()).toBeUndefined();
  }, 30_000);
  it('le premier part (bouton, connexion fermée, ou téléphone muet) : le suivant décide', async () => {
    const [x, y, z, w] = await tels(4); await entrent([x, y, z, w]);
    x.gp('sort'); await x.vu(); await y.vu(); expect(y.salon()).toEqual([y.id, z.id, w.id]);
    y.ws.close(); await jusqua(() => z.salon()[0] === z.id); expect(z.salon()).toEqual([z.id, w.id]);
    // z ne dit plus rien ; w, si
    await s.avance(S.SALON_MUET_MS - 1000); w.gp('heure', { c: 1 }); await w.vu(); await s.avance(2000);
    expect(await jusqua(() => w.salon().length === 1)).toBe(true); expect(w.salon()).toEqual([w.id]);
  }, 30_000);
});

describe('T764 : la course vue du serveur', () => {
  it('le vert attend que tous soient prêts, sans dépasser PREPA_MS ; le même instant pour tous', async () => {
    const [x, y] = await tels(2); await entrent([x, y]); x.gp('lance'); x.gp('pret'); await x.vu();
    await s.avance(S.PREPA_MS - 1000); await tous([x, y]); expect(x.course().d).toBe(0);
    await s.avance(2000); expect(await jusqua(() => x.course().d > 0 && y.course().d > 0)).toBe(true); expect(x.course().d).toBe(y.course().d);
  }, 30_000);
  it('les voitures vont aux pilotes de la course, jamais la sienne ; une place qui n\'est pas à soi est refusée', async () => {
    const [x, y] = await enCourse(), paris = await tel('Zoe');
    const vues = q => { const o = new Map(); for (const t of q.trames) S.litTrame(t, 0, (p, v) => o.set(p, v)); return o; };
    x.gp('v', { v: [ligne(0, 0, -1300), ligne(1, 0, -1200), ligne(5, 0, -1250)] }); y.gp('v', { v: [ligne(1, 0, -1310), ligne(6, 0, -1260), ligne(0, 0, 5)] }); await tous([x, y]);
    await s.avance(70); await jusqua(() => x.trames.length && y.trames.length);
    expect([...vues(x).keys()]).toEqual([1]); expect(vues(x).get(1).x).toBeCloseTo(-1310, 1);
    expect([...vues(y).keys()].sort()).toEqual([0, 5]); expect(paris.trames.length).toBe(0);
  }, 30_000);
  it('qui conduit les concurrents se tait ou s\'en va : un autre les prend ; la course continue', async () => {
    const [x, y, z] = await enCourse(3); expect(x.course().ia).toBe(0);
    await s.avance(S.RELEVE_MS + 200); y.gp('v', { v: [] }); z.gp('v', { v: [] }); await tous([y, z]);
    expect(await jusqua(() => z.course().ia !== 0)).toBe(true); const i = z.course().ia, h = [x, y, z][i], reste = [x, y, z].filter(q => q !== h);
    for (const q of reste) q.gp('heure', { c: 0 }); await tous(reste);
    h.gp('sort'); await h.vu(); await tous(reste); expect(reste[0].course().ia).not.toBe(i); expect(reste[0].course().l[i][2]).toBe(1);
  }, 30_000);
  it('coupé puis revenu : sa place l\'attend, son secret seul la rend ; au-delà de RETOUR_MS il a quitté', async () => {
    const [x, y] = await enCourse(), { n, k } = y.course(); y.ws.close(); await jusqua(() => y.ferme !== null); await x.vu(); expect(x.course().l[1][2]).toBe(0);
    const v = await tel('Voleur'); v.gp('revient', { n, k: x.course().k + 'z' }); await v.vu(); expect(v.dernier('perdue')).toBeTruthy();
    v.gp('revient', { n, k }); await v.vu(); await x.vu(); expect(v.course().s).toBe(1); expect(x.course().l[1][0]).toBe(v.id);
    v.ws.close(); await jusqua(() => v.ferme !== null); await x.vu(); await s.avance(S.RETOUR_MS + 500); x.gp('heure', { c: 0 });
    expect(await jusqua(() => x.course().l[1][2] === 1)).toBe(true);
  }, 30_000);
  it('le même classement pour tous ; les temps impossibles et ceux des autres sont refusés', async () => {
    const [x, y] = await enCourse(2, 240_000);
    x.gp('v', { v: [ligne(0, 240, -1300, ARRIVE), ligne(2, 240, -1300, 8000), ligne(3, 240, -1300, 8500), ligne(4, 240, -1300, ARRIVE)] }); y.gp('v', { v: [ligne(1, 240, -1300, ARRIVE)] });
    x.gp('fin', { s: 0, f: 100 }); x.gp('fin', { s: 1, f: 230 }); x.gp('fin', { s: 0, f: 260 }); await tous([x, y]); expect(y.course().l.map(l => l[3]).every(f => !f)).toBe(true);
    x.gp('fin', { s: 4, f: 231 }); x.gp('fin', { s: 0, f: 235.5 }); y.gp('fin', { s: 5, f: 200 }); await tous([x, y]); expect(y.course().cl).toBeUndefined();
    y.gp('fin', { s: 1, f: 229 }); await tous([x, y]); await s.avance(70); expect(await jusqua(() => x.course().cl && y.course().cl)).toBe(true);
    expect(x.course().cl).toEqual(y.course().cl); expect(x.course().cl.slice(0, 5)).toEqual([1, 4, 0, 3, 2]);
  }, 30_000);
  it('un seul arrivé : les autres ont CLOTURE_MS, puis la course se clôt', async () => {
    const [x, y] = await enCourse(2, 240_000); x.gp('v', { v: [ligne(0, 240, -1300, ARRIVE)] }); x.gp('fin', { s: 0, f: 239 }); await tous([x, y]);
    await s.avance(S.CLOTURE_MS - 1000); await tous([x, y]); expect(y.course().cl).toBeUndefined();
    await s.avance(2000); expect(await jusqua(() => y.course().cl)).toBe(true); expect(y.course().cl[0]).toBe(0);
  }, 30_000);
  it('un choc va à qui conduit la voiture touchée, borné', async () => {
    const [x, y] = await enCourse(); y.gp('choc', { s: 4, d: 1, x: 900, y: -2 }); y.gp('choc', { s: 0, d: 3, x: 1, y: 1 }); await tous([y, x]);
    expect(x.l.filter(m => m.e === 'choc')).toEqual([{ t: 'gp', e: 'choc', s: 4, d: 1, x: 15, y: -2 }]);
  }, 30_000);
});

describe('T764 : la trame et l\'heure', () => {
  it('une voiture revient à l\'identique, au pas près, et l\'instant passe le tour du compteur', () => {
    const v = { t: 70.123, x: -1900.4, y: 812.7, h: -1.2, vx: -61.3, vy: 12.9, w: 1.25, steer: -0.44, couru: 7801.6, volet: 1 }, l = S.code(7, v);
    expect(S.ligneValide(l)).toBe(true); expect(S.ligneValide([...l.slice(0, 2), 40000, ...l.slice(3)])).toBe(false);
    let r; expect(S.litTrame(S.ecritTrame([l]), 70.3, (p, q) => { r = { p, ...q }; })).toBe(true);
    expect(r.p).toBe(7); expect(r.t).toBeCloseTo(v.t, 3); for (const k of ['x', 'y', 'vx', 'vy', 'w', 'steer']) expect(Math.abs(r[k] - v[k])).toBeLessThan(0.035);
    expect(r.couru).toBeCloseTo(v.couru, 0); expect(Math.cos(r.h - v.h)).toBeGreaterThan(0.99999); expect(r.volet).toBe(1);
    expect(S.litTrame(S.ecritTrame([l]).slice(0, 9), 0, () => {})).toBe(false);
  });
  it('l\'heure du serveur se retrouve malgré un réseau irrégulier', () => {
    const h = new S.Horloge(); let g = 7; const alea = () => (g = g * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 20; k++) { const t = k * 500, a = 30 + alea() * 200, r = 30 + alea() * 200; h.ajoute(t, t + a + 1e6, t + a + r); }
    expect(Math.abs(h.heure(0) - 1e6)).toBeLessThan(40);
  });
});
