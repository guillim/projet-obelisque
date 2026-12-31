// T1247 : la règle des policiers de la Butte, sur une aire nue loin de la place (une haie ou un mur posés à la demande).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as W from '@shared/world';
import * as P from '@shared/comportements/police';
import { AMENDES } from '@shared/comportements/police-butte';
import { makeWalker, stepWalker } from '@shared/walker';
import { boiteAire } from '@shared/zones';
import { objets } from './jauge-alloc';

const X = 3000, Y = 0, DT = 1 / 60;
const haie = (x: number, y: number, hw: number, hh: number) => ({ kind: 'box' as const, x, y, hw, hh, tag: 'zone-muret', z: 1.2 });
const ouvrir = (solides: ReturnType<typeof haie>[] = []) => { W.fermerZone('essai', -2); W.ouvrirZone({ nom: 'essai', aire: [boiteAire([X, Y, 60, 60])], solides, trottoirs: [] }, -2); };
beforeAll(() => ouvrir());
afterAll(() => W.fermerZone('essai', -2));

const lieu: P.LieuPolice = { rondes: [0, 1, 2, 3, 4].map(i => ({ ax: X - 40, ay: Y - 40 + i * 8, bx: X - 30, by: Y - 40 + i * 8 })), amendes: AMENDES.length };
/** Une chasse : les policiers figés là où on les met (tournés vers `cap`), moi à (mx, my). Ceux qu'on ne place pas sont à l'écart, dos tourné. */
function scene(places: [number, number, number][], mx = 0, my = 0, graine = 1) {
  const tirage = { r: graine }, corps = lieu.rondes.map(() => makeWalker(X + 7, Y + 7, 1)), p = P.creerPolice(lieu, corps, tirage);
  p.agents.forEach((a, i) => { const [x, y, h] = places[i] ?? [-50 + i * 3, -55, Math.PI]; a.corps.x = X + x; a.corps.y = Y + y; a.corps.h = h; a.pause = 1e9; a.regard = h; });
  const moi = makeWalker(X + mx, Y + my, 0), q = P.creerEsquive(), journal: [number, P.TypeEvenement, number][] = [];
  const e: P.EntreePolice = { cible: moi, present: true, libre: true, intouchable: false, elance: false, appui: false, tirage, cars: [], props: [] };
  let t = 0;
  const pas = (dt = DT) => { P.pasEsquive(q, moi, [], dt); e.intouchable = P.intouchable(q); P.pasPolice(p, e, dt); t += dt; for (let i = 0; i < p.n; i++) journal.push([t, p.ev[i].type, p.ev[i].agent]); };
  const jusqua = (fin: () => boolean, max = 20, dt = DT) => { for (const t0 = t; t - t0 < max; ) { if (fin()) return true; pas(dt); } return fin(); };
  const eu = (type: P.TypeEvenement) => journal.find(j => j[1] === type);
  return { p, e, moi, q, corps, journal, pas, jusqua, eu, temps: () => t };
}
const enCours = (p: P.Police) => p.agents.filter(a => a.etat === 'ramasse' || a.etat === 'plonge' || a.etat === 'tient').length;

describe('T1247 : voir, entendre, soupçonner', () => {
  it('vu à 12 m dans le cône ; pas derrière une haie, pas dans le dos ni au-delà de 18 m', () => {
    const vu = () => { const s = scene([[-12, 0, 0]]); s.jusqua(() => !!s.eu('soupcon'), 0.5); return !!s.eu('soupcon'); };
    expect(vu()).toBe(true);
    ouvrir([haie(X - 6, Y, 0.4, 3)]); expect(vu()).toBe(false); ouvrir();
    for (const place of [[-12, 0, Math.PI], [-12, 0, 0.95], [-19, 0, 0]] as [number, number, number][]) { const s = scene([place]); s.jusqua(() => false, 0.5); expect(s.journal).toEqual([]); }
    const bord = scene([[-12, 0, 0.8]]); bord.jusqua(() => false, 0.1); expect(bord.eu('soupcon')).toBeDefined();
  });
  it('il m\'entend courir à 7 m dans son dos, pas marcher ni à 9 m', () => {
    for (const [d, v, attendu] of [[7, 6, true], [7, 1.5, false], [9, 6, false]] as const) {
      const s = scene([[-d, 0, Math.PI]]); s.moi.vy = v; s.pas(); expect(!!s.eu('soupcon'), `${d} m à ${v} m/s`).toBe(attendu);
    }
  });
  it('« ? » pendant 0,8 s puis « ! » ; caché entre-temps, il reprend sa ronde', () => {
    const s = scene([[-12, 0, 0]]); s.jusqua(() => !!s.eu('alerte'), 2);
    expect(s.eu('alerte')![0] - s.eu('soupcon')![0]).toBeCloseTo(0.8, 1);
    const c = scene([[-12, 0, 0]]); c.jusqua(() => false, 0.4); ouvrir([haie(X - 6, Y, 0.4, 3)]); c.jusqua(() => false, 1); ouvrir();
    expect(c.eu('alerte')).toBeUndefined(); expect(c.p.agents[0].etat).toBe('ronde');
  });
  it('les collègues à moins de 25 m viennent, pas les autres', () => {
    const s = scene([[-12, 0, 0], [-12, 24, Math.PI], [-12, -27, Math.PI]]); s.jusqua(() => !!s.eu('alerte'), 2);
    expect(s.p.agents[1].etat).toBe('poursuite'); expect(s.p.agents[2].etat).toBe('ronde');
  });
  it('abandon : plus vu pendant 6 s, ou à plus de 30 m ; puis chacun rentre à sa ronde', () => {
    const s = scene([[-12, 0, 0]]); s.jusqua(() => !!s.eu('alerte'), 2);
    ouvrir([haie(X - 3, Y, 0.4, 50)]); const t0 = s.temps(); s.jusqua(() => !!s.eu('abandon'), 10);
    expect(s.temps() - t0).toBeGreaterThan(5.9); expect(s.temps() - t0).toBeLessThan(6.2);
    expect(s.jusqua(() => s.p.agents[0].etat === 'ronde', 40)).toBe(true); ouvrir();
    const l = scene([[-12, 0, 0]]); l.jusqua(() => !!l.eu('alerte'), 2); l.moi.x = X + 25; l.pas(); expect(l.eu('abandon')).toBeDefined();
  });
  it('il ne traverse pas un mur en poursuivant ; sans le mur, il passe', () => {
    const course = () => { const s = scene([[-12, 0, 0]]); s.jusqua(() => !!s.eu('alerte'), 2); s.e.libre = false; ouvrir(mur); s.jusqua(() => false, 3); ouvrir(); return s.p.agents[0].corps.x - X; };
    let mur = [haie(X - 5, Y, 0.3, 50)]; expect(course()).toBeLessThan(-5.6);
    mur = []; expect(course()).toBeGreaterThan(-3);
  });
});

describe('T1247 : le plaquage, les menottes, la reprise', () => {
  it('signal de 0,35 s puis plongeon ; saisie, menottes 2,5 s, carton, reprise en 8 s au plus', () => {
    const s = scene([[-6, 0, 0]]); expect(s.jusqua(() => !!s.eu('reprise'), 20)).toBe(true);
    const t = (x: P.TypeEvenement) => s.eu(x)![0];
    expect(t('plonge') - t('ramasse')).toBeCloseTo(P.RAMASSE_S, 1); expect(t('saisie') - t('plonge')).toBeLessThanOrEqual(P.PLONGE_S + DT);
    expect(t('menottes') - t('saisie')).toBeCloseTo(P.SAISIE_S, 1); expect(t('carton') - t('menottes')).toBeCloseTo(P.MENOTTES_S, 1);
    expect(t('reprise') - t('saisie')).toBeLessThanOrEqual(8); expect(s.p.verrou).toBe(false); expect(s.p.arrestations).toBe(1);
    expect(s.p.prise.amende).toBeGreaterThanOrEqual(0); expect(s.p.prise.amende).toBeLessThan(AMENDES.length);
  });
  it('la commande est coupée de la saisie à la reprise ; un appui saute le carton', () => {
    const s = scene([[-6, 0, 0]]); s.jusqua(() => !!s.eu('saisie'), 10); expect(s.p.verrou).toBe(true); expect(s.p.prise.debout).toBe(false);
    s.jusqua(() => !!s.eu('carton'), 10); s.e.appui = true; const t0 = s.temps(); s.jusqua(() => !!s.eu('reprise'), 10); expect(s.temps() - t0).toBeLessThan(P.FONDU_S + 0.1);
  });
  it('sans place pour aller au sol, il me saisit debout', () => {
    ouvrir([haie(X, Y + 1, 3, 0.45), haie(X, Y - 1, 3, 0.45), haie(X + 1.3, Y, 0.3, 1)]);
    const s = scene([[-2.5, 0, 0]]); expect(s.jusqua(() => !!s.eu('saisie'), 5)).toBe(true); expect(s.p.prise.debout).toBe(true); ouvrir();
  });
  it('le plongeon ne passe pas un mur dressé pendant le signal', () => {
    const s = scene([[-6, 0, 0]]); s.jusqua(() => !!s.eu('ramasse'), 5); const x = s.p.agents[0].corps.x; ouvrir([haie(x + 0.8, Y, 0.1, 3)]); s.jusqua(() => !!s.eu('rate'), 2);
    expect(s.p.agents[0].corps.x).toBeLessThan(x + 0.8 - 0.4); expect(s.eu('saisie')).toBeUndefined(); ouvrir();
  });
  /** Esquive commandée `d` s après le signal (négatif : avant, à la distance où il va se ramasser). */
  const essai = (d: number, dt = DT, depart = -6) => {
    const s = scene([[depart, 0, 0]]); let fait = false;
    s.jusqua(() => !!s.eu('alerte'), 3, dt);
    for (let t = 0; t < 4 && !s.eu('saisie') && !s.eu('rate'); t += dt) {
      const r = s.eu('ramasse'), a = s.p.agents[0].corps, loin = Math.hypot(a.x - s.moi.x, a.y - s.moi.y);
      if (!fait && (d < 0 ? !r && loin < P.PLAQUE_M + P.POURSUITE_V * -d : r && s.temps() - r[0] >= d - 1e-9)) fait = P.esquiver(s.q, s.moi, 0, -1);
      s.pas(dt);
    }
    return s.eu('saisie') ? 'pris' : s.eu('rate') ? 'sauvé' : 'rien';
  };
  it('l\'esquive au bon moment sauve ; trop tôt ou trop tard, non', () => {
    for (const dt of [1 / 30, DT, 1 / 120]) for (const depart of [-5.4, -6, -6.13]) {
      expect(essai(-0.25, dt, depart), `trop tôt, ${dt}`).toBe('pris');
      for (const d of [0.22, 0.28, 0.34]) expect(essai(d, dt, depart), `${d} s, ${dt}`).toBe('sauvé');
      expect(essai(0.55, dt, depart), `trop tard, ${dt}`).toBe('pris');
    }
  });
  it('raté, il reste étalé 1,5 s', () => {
    const s = scene([[-6, 0, 0]]); s.jusqua(() => !!s.eu('ramasse'), 5); s.jusqua(() => false, 0.25); P.esquiver(s.q, s.moi, 0, -1);
    s.jusqua(() => !!s.eu('rate'), 2); const t0 = s.temps(); s.jusqua(() => s.p.agents[0].etat !== 'etale', 3); expect(s.temps() - t0).toBeCloseTo(P.ETALE_S, 1);
  });
  it('jamais deux plaquages à la fois, cinq policiers autour, quarante graines', () => {
    for (let g = 1; g <= 40; g++) {
      const s = scene([0, 1, 2, 3, 4].map(i => { const a = i * 1.2566; return [Math.cos(a) * 5, Math.sin(a) * 5, a + Math.PI] as [number, number, number]; }), 0, 0, g); let max = 0;
      for (let t = 0; t < 14; t += DT) { s.pas(); max = Math.max(max, enCours(s.p)); if (P.tirer(s.e.tirage) < 0.05) P.esquiver(s.q, s.moi, 0, 0, s.p.agents[0].corps); }
      expect(max, `graine ${g}`).toBe(1);
    }
  });
  it('jamais plaqué une fois élancé, même pendant le signal ; ils regardent', () => {
    const s = scene([[-6, 0, 0], [6, 0, Math.PI]]); s.jusqua(() => !!s.eu('ramasse'), 5); s.e.elance = true; s.jusqua(() => false, 8);
    expect(s.eu('saisie')).toBeUndefined(); expect(s.p.agents.slice(0, 2).map(a => a.etat)).toEqual(['regarde', 'regarde']);
  });
  it('pas prenable (au sol, dans un autre geste) : aucun plaquage', () => {
    const s = scene([[-6, 0, 0]]); s.e.libre = false; s.jusqua(() => false, 6); expect(s.eu('ramasse')).toBeUndefined(); s.e.libre = true; expect(s.jusqua(() => !!s.eu('saisie'), 3)).toBe(true);
  });
  it('cible partie en pleine arrestation : la commande est rendue, ils rentrent', () => {
    const s = scene([[-6, 0, 0]]); s.jusqua(() => !!s.eu('menottes'), 10); s.e.present = false; s.pas();
    expect(s.p.verrou).toBe(false); expect(s.p.prise.phase).toBe('aucune'); expect(s.eu('annule')).toBeDefined(); expect(s.p.agents[0].etat).toBe('retour');
  });
  it('frappé, il reste à terre 4 s puis se relève, et tous les autres accourent, même de loin', () => {
    const s = scene([[-6, 0, 0], [45, 45, 0], [-45, 45, 0]]); P.frapper(s.p, 0, s.moi);
    expect(s.p.agents.map(a => a.etat)).toEqual(['terre', 'poursuite', 'poursuite', 'poursuite', 'poursuite']);
    const avant = Math.hypot(s.p.agents[1].corps.x - X, s.p.agents[1].corps.y - Y); s.e.libre = false; s.jusqua(() => false, 3.9); expect(s.p.agents[0].etat).toBe('terre');
    expect(Math.hypot(s.p.agents[1].corps.x - X, s.p.agents[1].corps.y - Y)).toBeLessThan(avant - 15); s.jusqua(() => false, 0.2); expect(s.p.agents[0].etat).not.toBe('terre');
  });
  it('celui qui me tient est frappé : la prise est rompue', () => {
    const s = scene([[-6, 0, 0]]); s.jusqua(() => !!s.eu('saisie'), 10); P.frapper(s.p, 0, s.moi); expect(s.p.verrou).toBe(false); expect(s.p.prise.phase).toBe('aucune');
  });
  it('après trois arrestations de suite ils ne sont plus que trois ; les corps sont rendus à leur place', () => {
    const s = scene([]);
    for (let n = 1; n <= 3; n++) {
      s.p.agents.slice(0, s.p.effectif).forEach(a => { a.etat = 'ronde'; }); const a = s.p.agents[0]; a.corps.x = X - 6; a.corps.y = Y; a.corps.h = 0; a.pause = 1e9; a.regard = 0; s.moi.x = X; s.moi.y = Y;
      const n0 = s.journal.length; expect(s.jusqua(() => s.journal.slice(n0).some(j => j[1] === 'reprise'), 20)).toBe(true); expect(s.p.effectif).toBe(n < 3 ? 5 : 3);
    }
    for (const i of [3, 4]) expect([s.corps[i].x, s.corps[i].y]).toEqual([X + 7, Y + 7]);
    P.rendrePolice(s.p); for (const c of s.corps) expect([c.x, c.y, c.h, c.vx, c.vy]).toEqual([X + 7, Y + 7, 1, 0, 0]);
    expect(P.creerPolice(lieu, s.corps, { r: 1 }, s.p.arrestations).effectif).toBe(3);
  });
  it('mêmes entrées, même chasse ; la ronde va et vient', () => {
    const jouer = () => { const tirage = { r: 9 }, corps = lieu.rondes.map(() => makeWalker(0, 0, 0)), p = P.creerPolice(lieu, corps, tirage), e: P.EntreePolice = { cible: makeWalker(X + 40, Y + 40, 0), present: true, libre: true, intouchable: false, elance: false, appui: false, tirage, cars: [], props: [] }, xs: number[] = [];
      for (let t = 0; t < 1800; t++) { P.pasPolice(p, e, DT); xs.push(corps[0].x - X); } return xs; };
    const a = jouer(); expect(jouer()).toEqual(a); expect(Math.min(...a)).toBeGreaterThan(-40.5); expect(Math.min(...a)).toBeLessThan(-39); expect(Math.max(...a)).toBeGreaterThan(-31);
  });
});

describe('T1247 : l\'esquive', () => {
  it('2 m en 0,35 s du côté du stick, intouchable, puis 1,5 s de repos', () => {
    const c = makeWalker(X, Y, 0), q = P.creerEsquive(); expect(P.esquiver(q, c, 0, 1)).toBe(true);
    let t = 0; while (P.intouchable(q)) { P.pasEsquive(q, c, [], DT); t += DT; }
    expect(c.y - Y).toBeCloseTo(2, 2); expect(c.x - X).toBeCloseTo(0, 6); expect(t).toBeCloseTo(0.35, 1);
    for (let k = 0; k < 85; k++) P.pasEsquive(q, c, [], DT);
    expect(P.esquiver(q, c, 0, 1)).toBe(false); for (let k = 0; k < 8; k++) P.pasEsquive(q, c, [], DT); expect(P.esquiver(q, c, 0, 1)).toBe(true);
  });
  it('un mur l\'arrête ; sans mur, elle va au bout', () => {
    const aller = () => { const c = makeWalker(X, Y, 0), q = P.creerEsquive(); P.esquiver(q, c, 0, 1); while (P.intouchable(q)) P.pasEsquive(q, c, [], 0.1); stepWalker(c, 0, 0, { speed: 6, accel: 30 }, [], DT); return c.y - Y; };
    ouvrir([haie(X, Y + 1, 3, 0.05)]); expect(aller()).toBeLessThan(0.6); ouvrir(); expect(aller()).toBeCloseTo(2, 2);
  });
});

describe('T1247 : aucune allocation par pas pendant la poursuite', () => {
  it('cinq policiers en chasse', () => {
    const s = scene([[-10, 0, 0], [-10, 4, 0], [-10, -4, 0], [-12, 8, 0], [-12, -8, 0]]); s.jusqua(() => !!s.eu('alerte'), 3); s.e.libre = false;
    let k = 0; const r = objets(() => { k += DT; s.moi.x = X + Math.sin(k) * 8; s.moi.y = Y + Math.cos(k) * 8; s.moi.vx = 6; P.pasPolice(s.p, s.e, DT); });
    expect(r.parAppel, r.ou).toBeLessThan(1); expect(s.p.agents.some(a => a.etat === 'poursuite')).toBe(true);
  });
});
