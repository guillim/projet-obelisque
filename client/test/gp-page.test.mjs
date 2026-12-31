// T764 : la page (src/net.ts et jeu/gp-salon.ts, avec un écran factice) contre le vrai serveur : la salle d'attente, ses boutons, les
// trames des voitures, une coupure en course, et un serveur d'avant qui ne connaît pas les courses.
import fs from 'node:fs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as S from '@shared/gp-salon';
import { connect, disconnect, net as lien } from '../src/net';
import { aPlusieurs, brancherSalon, entrerSalon, nomPilote, pasSalon, session } from '../src/jeu/gp-salon';
import { banc, jusqua, VraiWS } from './lien-outils.mjs';

const neuf = banc('gp-page'), ancien = banc('gp-page-ancien'), DeNode = globalThis.WebSocket;
const sansGp = { name: 'sans-gp', setup(b) { b.onLoad({ filter: /server\/index\.ts$/ }, a => { const t = fs.readFileSync(a.path, 'utf8'), u = t.replace(', gp: GP_PROTO }', ' }').replace(/case 'gp':.*\n/, '\n'); if (u.length > t.length - 40) throw new Error('rien retiré'); return { contents: u, loader: 'ts' }; }); } };
beforeAll(() => Promise.all([neuf.construire(), ancien.construire([sansGp])]), 60_000);
afterEach(() => { disconnect(); session.sortir(); neuf.fermer(); ancien.fermer(); globalThis.WebSocket = DeNode; for (const k of ['location', 'window', 'document']) delete globalThis[k]; });
afterAll(() => { neuf.ranger(); ancien.ranger(); });

let prises;
const el = () => { const e = { enfants: [], append(...l) { e.enfants.push(...l); }, replaceChildren(...l) { e.enfants = l; }, textContent: '', hidden: false, disabled: false, onclick: null, classes: new Set(), classList: { toggle(c, o) { if (o) e.classes.add(c); else e.classes.delete(c); } } }; return e; };
function page(s) {
  prises = []; globalThis.window = globalThis; globalThis.document = { createElement: el, addEventListener() {}, hidden: false };
  globalThis.location = { protocol: 'http:', hostname: 'localhost', host: 'localhost:' + s.port };
  globalThis.WebSocket = class extends VraiWS { constructor(u) { super(u.replace('localhost', '127.0.0.1')); prises.push(this); } };
  const hote = el(), trames = []; let quitte = 0; brancherSalon(hote, () => { quitte++; session.sortir(); }, t => trames.push(t));
  const [, liste, note, boutons] = hote.enfants[0].enfants, [lancer, seul, partir] = boutons.enfants;
  return { hote, trames, note, lancer, seul, partir, quitte: () => quitte, noms: () => liste.enfants.map(l => l.textContent), voit: f => jusqua(() => { pasSalon(hote); return f(); }) };
}
const entreEnLigne = async () => { connect(() => ({ name: 'Zoe', color: 0 })); expect(await jusqua(() => lien.online)).toBe(true); };

describe('T764 : la page et la salle d\'attente', () => {
  it('serveur d\'avant, ou hors ligne : pas de salle, la course part seule', async () => {
    expect(aPlusieurs()).toBe(false); const s = await ancien.serveur(); page(s); await entreEnLigne(); expect(aPlusieurs()).toBe(false);
  }, 30_000);
  it('seul, LANCER est éteint ; un autre arrive, il s\'allume et la course part ; les voitures de l\'autre arrivent sans couper la liaison', async () => {
    const s = await neuf.serveur(), p = page(s); await entreEnLigne(); expect(aPlusieurs()).toBe(true);
    entrerSalon(); expect(await p.voit(() => p.noms().length === 1)).toBe(true); expect(p.hote.classes.has('salon')).toBe(true); expect([p.lancer.hidden, p.lancer.disabled]).toEqual([false, true]);
    const a = await neuf.phone(s, { hello: null }); a.recu = []; a.ws.onmessage = e => { if (typeof e.data === 'string') a.recu.push(JSON.parse(e.data)); };
    a.send({ t: 'hello', v: 1, name: 'Ada', color: 0 }); a.send({ t: 'gp', a: 'entre' }); expect(await p.voit(() => p.noms().join() === 'Zoe,Ada')).toBe(true); expect(p.lancer.disabled).toBe(false);
    // le premier voit le temps qui lui reste pour faire un geste
    expect(await p.voit(() => /: (4[0-5]) s$/.test(p.note.textContent))).toBe(true);
    p.lancer.onclick(); expect(await p.voit(() => session.ou === 'course')).toBe(true); expect(p.hote.classes.has('salon')).toBe(false);
    expect([nomPilote(0), nomPilote(1), nomPilote(2)]).toEqual(['Vous', 'Ada', 'Pilote 2']);
    const c = session.course(); expect(c.grille[0]).toBe(6);
    session['pret'](); a.send({ t: 'gp', a: 'pret' }); expect(await p.voit(() => session.temps() !== null)).toBe(true); expect(session.temps()).toBeGreaterThan(-S.AVANCE_MS / 1000 - 0.5);
    a.send({ t: 'gp', a: 'v', v: [S.code(1, { t: 0, x: -1300, y: 0, h: 0, vx: 0, vy: 0, w: 0, steer: 0, couru: 0, volet: 0 })] });
    expect(await jusqua(() => p.trames.length > 0)).toBe(true); expect(prises.length).toBe(1);
    // coupée en course : la même place au retour
    const n = session.etat.n; prises[0].close(); expect(await p.voit(() => session.coupe)).toBe(true); expect(await p.voit(() => !session.coupe && session.etat.l[0][0] === lien.id)).toBe(true);
    expect([session.etat.n, session.etat.s, session.etat.l[0][2]]).toEqual([n, 0, 0]); expect(prises.length).toBe(2);
  }, 40_000);
  it('invité : qui décide est dit, pas de LANCER ; COURIR SEUL et QUITTER sortent ; coupé, on peut courir seul', async () => {
    const s = await neuf.serveur(), p = page(s), a = await neuf.phone(s, { hello: { v: 1, name: 'Ada' } }); a.send({ t: 'gp', a: 'entre' }); await a.vu();
    await entreEnLigne(); entrerSalon(); expect(await p.voit(() => p.noms().length === 2)).toBe(true);
    expect(p.lancer.hidden).toBe(true); expect(p.note.textContent).toContain('Ada'); 
    p.seul.onclick(); expect(await p.voit(() => !p.hote.classes.has('salon'))).toBe(true); await jusqua(() => a.l.filter(m => m.e === 'salon').at(-1)?.l.length === 1); expect(a.l.filter(m => m.e === 'salon').at(-1).l.length).toBe(1);
    entrerSalon(); await p.voit(() => p.noms().length === 2); p.partir.onclick(); expect([p.quitte(), session.ou]).toEqual([1, 'dehors']);
    // liaison tombée sans que le serveur le sache (le téléphone a changé de réseau) : COURIR SEUL, et le retour le dit, hors du Grand Prix
    entrerSalon(); await p.voit(() => p.noms().length === 2); const vieille = prises.at(-1), avant = lien.liaisons;
    vieille.onclose({ code: 1006 }); expect(await p.voit(() => session.coupe)).toBe(true); p.seul.onclick(); expect(session.ou).toBe('dehors');
    expect(await jusqua(() => lien.liaisons > avant)).toBe(true); expect(await jusqua(() => a.l.filter(m => m.e === 'salon').at(-1).l.length === 1)).toBe(true); vieille.close();
    entrerSalon(); await p.voit(() => p.noms().length === 2); neuf.fermer(); expect(await p.voit(() => p.note.textContent.startsWith('Connexion perdue'))).toBe(true); p.seul.onclick(); expect(session.ou).toBe('dehors');
  }, 40_000);
});
