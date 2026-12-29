// B1144 : ce que voit le téléphone que le salon a sorti, ce qui est quitté pendant une coupure, le premier qui ne fait rien et les
// refus, avec la session de la page (shared/gp-enligne.ts) contre le vrai serveur. Horloge du serveur figée puis avancée à la main.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LONGUEUR, TOURS } from '@shared/gp';
import { SessionGp } from '@shared/gp-enligne';
import * as S from '@shared/gp-salon';
import { banc, jusqua } from './lien-outils.mjs';

const b = banc('gp-salon-retour'); let s, ici = 0;
beforeAll(() => b.construire(), 60_000); afterAll(() => b.ranger()); afterEach(() => b.fermer());
beforeEach(async () => { s = await b.serveur({ MUET_MS: '9000000', ABSENT_MS: '90000' }); await s.fige(); });

/** Un téléphone et sa session ; `relie` : le retour par jeton sur une liaison neuve, l'ancienne restée ouverte côté serveur. */
async function tel(name) {
  const q = { s: null, ws: null, l: [] };
  q.relie = async jeton => {
    const t = await b.phone(s, { hello: null }); q.ws = t; t.ws.binaryType = 'arraybuffer';
    t.ws.onmessage = e => { if (typeof e.data !== 'string') return; const m = JSON.parse(e.data); t.l.push(m); if (m.t === 'gp') { q.l.push(m); q.s.recevoir(m); } };
    t.send({ t: 'hello', v: 1, name, color: 0, ...(jeton && { jeton }) }); await jusqua(() => t.a('welcome'));
  };
  q.s = new SessionGp(m => q.ws.send(m), () => ici);
  await q.relie(); q.id = q.ws.a('welcome').id;
  q.gp = (a, o = {}) => q.ws.send({ t: 'gp', a, ...o }); q.vu = () => q.ws.vu();
  q.dernier = e => q.l.filter(m => m.e === e).at(-1);
  q.salon = () => q.dernier('salon')?.l.map(l => l[0]);
  return q;
}
const tous = async (...l) => { for (const q of l) await q.vu(); for (const q of l) await q.vu(); };
const deux = async () => { const a = await tel('Anna'), b2 = await tel('Bruno'); a.s.entrer(); await a.vu(); b2.s.entrer(); await tous(a, b2); return [a, b2]; };
/** `ms` qui passent, ceux de `l` disant qu'ils sont là toutes les cinq secondes. */
async function passe(ms, ...l) { for (let t = 0; t < ms; t += 5000) { for (const q of l) q.gp('heure', { c: 0 }); await tous(...l); await s.avance(Math.min(5000, ms - t)); } await tous(...l); }
const course = async () => { const [x, y] = await deux(); x.s.lancer(); await tous(x, y); return [x, y]; };

describe('B1144 : sorti du salon, ou parti pendant une coupure', () => {
  it('muet 9 s, liaison ouverte : son écran se vide, puis il revient dans le salon', async () => {
    const [x, y] = await deux(); await passe(S.SALON_MUET_MS + 1000, y);
    expect(y.salon()).toEqual([y.id]); await x.vu(); expect(x.s.salon).toEqual([]);
    for (let k = 0; k < 2; k++) { ici += 5000; x.s.sonder(); await tous(x, y); }
    expect(x.s.salon.map(l => l[0])).toEqual([y.id, x.id]);
  }, 30_000);
  for (const [nom, vue] of [['que le serveur n’a pas vue', false], ['que le serveur a vue', true]]) {
    it(`Quitter pendant une coupure ${nom}, au salon : au retour, il n’y est plus`, async () => {
      const [x, y] = await deux(), jeton = x.ws.a('welcome').jeton; if (vue) { x.ws.ws.close(); await jusqua(() => y.salon()?.length === 1); }
      x.s.coupee(); x.s.sortir(); await x.relie(jeton); x.s.reliee(); await tous(x, y);
      expect(y.salon()).toEqual([y.id]); expect(x.s.ou).toBe('dehors');
    }, 30_000);
    it(`Quitter pendant une coupure ${nom}, en course : au retour, sa voiture est retirée`, async () => {
      const [x, y] = await course(), jeton = x.ws.a('welcome').jeton; if (vue) { x.ws.ws.close(); await jusqua(() => y.dernier('course').ia === 1); }
      x.s.coupee(); x.s.sortir(); await x.relie(jeton); x.s.reliee(); await tous(x, y);
      expect(y.dernier('course').l[0][2]).toBe(1); expect(y.dernier('course').ia).toBe(1); expect(x.s.ou).toBe('dehors');
    }, 30_000);
  }
});

describe('B1144 : le premier qui ne fait rien', () => {
  it('à deux, après MAIN_MS sans geste la main passe ; un geste la garde ; seul, personne ne la perd', async () => {
    const [x, y] = await deux(); expect(x.s.mainFin - ici).toBe(S.MAIN_MS);
    await passe(S.MAIN_MS - 5000, x, y); expect(y.salon()).toEqual([x.id, y.id]);
    // un geste du second ne compte pas
    y.s.present(); x.s.present(); await tous(y, x); await passe(S.MAIN_MS - 5000, x, y); expect(y.salon()).toEqual([x.id, y.id]);
    await passe(6000, x, y); expect(x.salon()).toEqual([y.id, x.id]); y.s.lancer(); await tous(y, x); expect(x.s.ou).toBe('course');
  }, 40_000);
  it('qui attend page ouverte n’est pas renvoyé pour absence (témoin : hors du salon, il l’est)', async () => {
    const [x, y] = await deux(), z = await tel('Zoe'); await passe(100_000, x, y, z);
    expect(z.ws.a('non')?.why).toBe('absent'); expect(x.ws.a('non')).toBeUndefined(); expect(y.ws.a('non')).toBeUndefined(); expect(x.salon()).toHaveLength(2);
    await passe(1000, x, y); const w = await tel('Walid'); w.s.entrer(); await tous(w, x); expect(x.salon()).toHaveLength(3);
  }, 60_000);
});

describe('B1144 : page neuve, serveur d’avant', () => {
  it('sans « r » dans le salon, pas de compte à rebours ni de « la »', () => {
    const envoyes = [], q = new SessionGp(m => envoyes.push(m), () => 0); q.entrer(); envoyes.length = 0;
    q.recevoir({ t: 'gp', e: 'salon', l: [[1, 'Anna']] }); q.present(); expect([q.mainFin, envoyes]).toEqual([0, []]);
  });
});

describe('B1144 : les demandes répétées et les messages impossibles', () => {
  it('« entre » et « revient » répétés ne font pas répondre le serveur à chaque fois', async () => {
    const [x, y] = await deux(); let avant = x.l.length + y.l.length;
    for (let k = 0; k < 50; k++) x.gp('entre'); await tous(x, y); expect(x.l.length + y.l.length - avant).toBeLessThanOrEqual(8);
    await s.avance(5000); y.s.lancer(); x.s.lancer(); await tous(x, y); const c = x.dernier('course'); await s.avance(5000);
    avant = x.l.length; for (let k = 0; k < 50; k++) x.gp('entre', { r: 1 }); await x.vu(); expect(x.l.length - avant).toBeLessThanOrEqual(4);
    avant = x.l.length + y.l.length; for (let k = 0; k < 50; k++) x.gp('revient', { n: c.n, k: c.k }); await tous(x, y); expect(x.l.length + y.l.length - avant).toBeLessThanOrEqual(8);
  }, 30_000);
  it('un choc entre deux voitures éloignées n’est pas relayé ; une arrivée sans les mètres est refusée', async () => {
    b.fermer(); s = await b.serveur({ MUET_MS: '9000000', ABSENT_MS: '9000000' }); await s.fige();
    const [x, y] = await course(); x.gp('pret'); y.gp('pret'); await tous(x, y); await s.avance(0); await s.avance(S.AVANCE_MS + 200_000); await tous(x, y);
    const ligne = (p, px, couru) => S.code(p, { t: 200, x: px, y: 0, h: 0, vx: 0, vy: 0, w: 0, steer: 0, couru, volet: 0 });
    x.gp('v', { v: [ligne(0, -1300, 100), ligne(2, -1300 + S.CHOC_M + 5, 0), ligne(3, -1295, 0)] }); y.gp('v', { v: [ligne(1, -1300, 100)] }); await tous(x, y);
    y.gp('choc', { s: 2, d: 1, x: 1, y: 1 }); await tous(y, x); expect(x.dernier('choc')).toBeUndefined();
    await s.avance(200); y.gp('choc', { s: 3, d: 1, x: 1, y: 1 }); await tous(y, x); console.log(JSON.stringify([x.dernier("course"), x.l.map(m => m.e), y.ws.ferme, x.ws.ferme])); expect(x.dernier('choc').s).toBe(3);
    y.gp('fin', { s: 1, f: 190 }); await tous(y); expect(y.dernier('course').l[1][3]).toBe(0);
    await s.avance(5000); y.gp('v', { v: [ligne(1, -1300, TOURS * LONGUEUR)] }); for (let k = 0; k < 5; k++) { await s.avance(70); y.gp('v', { v: [ligne(1, -1300, TOURS * LONGUEUR)] }); }
    y.gp('fin', { s: 1, f: 190 }); await tous(y); expect(y.dernier('course').l[1][3]).toBe(190);
  }, 30_000);
});
