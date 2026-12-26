// T162 : l'instantané compact (shared/instantane.ts) : aller-retour, trames fausses, ancienne page à côté d'une nouvelle sur le même
// serveur, et la taille sur le fil. Outils dans lien-outils.mjs.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ecrit, entiers, lecteur, TRAME_MAX } from '@shared/instantane';
import { CAR_SPAWNS, PROTO } from '@shared/proto';
import { banc, jusqua, st, VraiWS } from './lien-outils.mjs';

const b0 = banc('instantane-test'), { serveur } = b0;
let prises = [];
beforeAll(() => b0.construire());
afterEach(() => { for (const p of prises) p.ws.close(); prises = []; b0.fermer(); });
afterAll(() => b0.ranger());

/** Un instantané tiré au sort, aux précisions du serveur ; `avant` : la plupart des valeurs en sont reprises. */
let graine = 7;
const hasard = () => (graine = graine * 48271 % 2147483647) / 2147483647;
const r2 = v => Math.round(v * 100) / 100;
function tirage(avant) {
  const val = (v, f) => (v !== undefined && hasard() < 0.6 ? v : f());
  const pos = () => r2((hasard() - 0.5) * 200), entier = () => Math.floor(hasard() * 25) - 1;
  const p = [];
  for (let id = 1; id <= 12; id++) {
    if (hasard() < 0.2) continue;
    const a = avant?.p.find(l => l[0] === id);
    // 11 champs à pied, 13 au volant, 15 dans le looping
    const n = [11, 13, 15][Math.floor(hasard() * 3)];
    p.push(Array.from({ length: n }, (_, i) => (i === 0 ? id : i === 1 || i === 5 || i === 10 ? val(a?.[i], entier) : val(a?.[i], pos))));
  }
  const c = Array.from({ length: 12 }, (_, k) => {
    const a = avant?.c[k], l = [val(a?.[0], pos), val(a?.[1], () => r2(-9500 - hasard() * 60)), val(a?.[2], pos), val(a?.[3], entier)];
    if (k >= 8) l.push(val(a?.[4], () => Math.floor(hasard() * 14000) - 1));
    return l;
  });
  return { p, c, a: Array.from({ length: 14 }, (_, k) => val(avant?.a[k], () => (hasard() < 0.1 ? -1 : Math.round(hasard() * 9000) / 10))), g: Array.from({ length: 14 }, (_, k) => val(avant?.g[k], entier)) };
}

describe('la trame (shared/instantane.ts)', () => {
  it('aller-retour exact sur 500 trames qui se suivent, joueurs qui arrivent, partent, montent en voiture', () => {
    const lit = lecteur();
    let avant = null, memoire = null;
    for (let k = 0; k < 500; k++) {
      const s = tirage(avant), e = entiers(s), t = ecrit(memoire, e);
      // comme le JSON, qui ne distingue pas -0 de 0
      expect(lit(t)).toEqual(JSON.parse(JSON.stringify(s)));
      avant = s; memoire = e;
    }
  });
  it('trame fausse : null, sans exception ni boucle ; puis la suite est refusée tant qu\'aucune trame entière n\'est venue', () => {
    const s = tirage(), e = entiers(s), entiere = ecrit(null, e), suite = ecrit(e, e);
    expect(lecteur()(suite)).toBeNull();
    // coupée à chaque longueur, ou suivie d'un octet de trop
    for (let n = 0; n < entiere.length; n++) expect(lecteur()(entiere.slice(0, n))).toBeNull();
    expect(lecteur()(Uint8Array.from([...entiere, 0]))).toBeNull();
    // 20 000 trames abîmées : jamais d'exception, et ce qui passe reste dans les bornes
    for (let k = 0; k < 20_000; k++) {
      const t = k % 2 ? entiere.slice() : Uint8Array.from({ length: Math.floor(hasard() * 200) }, (_, i) => (i === 0 ? 1 : i === 1 ? 1 : Math.floor(hasard() * 256)));
      if (k % 2) for (let j = 0; j < 3; j++) t[Math.floor(hasard() * t.length)] = Math.floor(hasard() * 256);
      const lu = lecteur()(t);
      if (lu) expect(Math.max(lu.p.length, lu.c.length, lu.a.length, lu.g.length)).toBeLessThanOrEqual(64);
    }
    // annonces démesurées, entier sans fin, trame trop grosse
    for (const t of [[1, 1, 255, 255, 255, 255, 15], [1, 1, ...Array(40).fill(255)], [1, 1, 0, 100, 100], [2, 1], [1, 7]]) expect(lecteur()(Uint8Array.from(t))).toBeNull();
    expect(lecteur()(new Uint8Array(TRAME_MAX + 1))).toBeNull();
    const lit = lecteur();
    expect(lit(entiere)).toEqual(s);
    expect(lit(entiere.slice(0, 9))).toBeNull();
    expect(lit(suite)).toBeNull();
    expect(lit(entiere)).toEqual(s);
  });
});

/** Une page : compacte ou ancienne ; `vus` : ses instantanés tels qu'elle les lit ; `octets` : leur taille sur le fil (sans compression). */
async function page(s, compacte, plus = {}) {
  const ws = new VraiWS(`ws://127.0.0.1:${s.port}/ws`, { perMessageDeflate: false });
  const q = { ws, vus: [], trames: [], octets: [], binaires: 0, textes: 0, m: [] }, lit = lecteur();
  ws.on('message', (d, binaire) => {
    let msg;
    if (binaire) { q.binaires++; q.trames.push(d); msg = lit(d); expect(msg).not.toBeNull(); }
    else { msg = JSON.parse(String(d)); if (msg.t === 's') { q.textes++; delete msg.t; } else { q.m.push(msg); return; } }
    q.vus.push(msg); q.octets.push(d.length + (d.length < 126 ? 2 : 4));
    q.tour?.();
  });
  q.send = o => ws.send(JSON.stringify(o));
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
  prises.push(q);
  q.send({ t: 'hello', v: PROTO, name: 'Zoé', ...(compacte && { c: 1 }), ...plus });
  expect(await jusqua(() => q.m.some(m => m.t === 'welcome'))).toBe(true);
  return q;
}

describe('le serveur et deux âges de page', () => {
  it('l\'ancienne page reçoit le JSON, la nouvelle le binaire, avec les mêmes valeurs tour à tour ; un retour repart d\'une trame entière', async () => {
    const s = await serveur();
    const vieille = await page(s, false), neuve = await page(s, true);
    // à côté de la première voiture, puis au volant : les lignes s'allongent (vitesse)
    for (const q of [vieille, neuve]) q.send(st(CAR_SPAWNS[0][0] + 0.5, CAR_SPAWNS[0][1] + 2));
    neuve.send({ t: 'claim', i: 0 });
    expect(await jusqua(() => neuve.m.some(m => m.t === 'claimed' && m.ok))).toBe(true);
    let k = 0;
    neuve.tour = () => { k++; neuve.send({ t: 'st', m: 1, x: CAR_SPAWNS[0][0] + k / 100, y: CAR_SPAWNS[0][1] + k / 10, h: k / 50, steer: 0.1, vx: k / 7, vy: 3.333 }); };
    expect(await jusqua(() => neuve.vus.length > 40)).toBe(true);
    neuve.tour = null;
    expect([vieille.binaires, neuve.textes]).toEqual([0, 0]);
    const arrondi = l => JSON.stringify({ ...l, p: l.p.map(j => j.map(v => Math.round(v * 100) / 100)) });
    const attendu = vieille.vus.map(arrondi), lus = neuve.vus.map(arrondi);
    expect(await jusqua(() => vieille.vus.map(arrondi).includes(lus.at(-1)))).toBe(true);
    const debut = vieille.vus.map(arrondi).indexOf(lus[0]);
    expect(debut).toBeGreaterThanOrEqual(0);
    expect(vieille.vus.map(arrondi).slice(debut, debut + lus.length)).toEqual(lus);
    expect(attendu.length).toBeGreaterThan(0);
    expect(neuve.vus.some(v => v.p.some(j => j.length === 13 && j[11] > 1))).toBe(true);
    const retour = await page(s, true, { jeton: neuve.m.find(m => m.t === 'welcome').jeton });
    expect(await jusqua(() => retour.trames.length > 2)).toBe(true);
    expect([retour.trames[0][1], retour.trames[1][1]]).toEqual([1, 0]);
  });
  it('taille : un joueur ou quatre qui marchent reçoivent moins que la version compressée de T156 (1242 et 1655 octets/s à 15 par seconde)', async () => {
    for (const [n, maximum] of [[1, 1242 / 15], [4, 1655 / 15]]) {
      const s = await serveur(), joueurs = [];
      for (let k = 0; k < n; k++) joueurs.push(await page(s, true));
      joueurs.forEach((q, i) => { let t = 0; q.tour = () => { t++; q.send(st(+(20 + i * 3 + t * 0.2).toFixed(2), +(t * 0.15).toFixed(2))); }; q.send(st(20 + i * 3, 0)); });
      const q = joueurs[0];
      expect(await jusqua(() => q.vus.length > 50)).toBe(true);
      // trames entières et arrivées écartées
      const o = q.octets.slice(15, 45), moyenne = o.reduce((a, b) => a + b, 0) / o.length;
      expect(q.vus[44].p.length).toBe(n);
      expect(moyenne).toBeLessThan(maximum);
      b0.fermer();
    }
  });
});
