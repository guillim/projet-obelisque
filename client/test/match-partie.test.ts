// T1399 : un match entier dans le vrai jeu, sans navigateur, joué au doigt. Le joueur simulé de match-banc.ts décide ; ses traits passent par de vrais
// événements de doigt sur l'écran du match, à travers la caméra, et non par `jouerTrait`.
import { element } from './faux-page';
import { beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { EV, EV_N, GESTE, ORDRE, PHASE, SITE, type Match, type Trait } from '@shared/match-types';
import type { Options, Resultat } from '../src/jeu/carte-resultat';
import { chargerPaquet } from './banc-tenue';

const faux = vi.hoisted(() => ({ doigt: null as null | ((m: Match, t: Trait) => number), graine: 11, pouce: { x: 0, y: 0 }, cartes: [] as { r: Resultat; o: Options; fermee: boolean }[] }));
vi.mock('@shared/match', async vrai => { const V = await vrai<typeof import('@shared/match')>(); return { ...V, creerMatch: (_g: number, n?: number) => V.creerMatch(faux.graine, n), jouerTrait: (m: Match, t: Trait) => faux.doigt ? faux.doigt(m, t) : V.jouerTrait(m, t) }; });
vi.mock('../src/input', async vrai => ({ ...await vrai<typeof import('../src/input')>(), readStick: () => faux.pouce }));
vi.mock('../src/decor/parc', async vrai => {
  const P = await vrai<typeof import('../src/decor/parc')>(); return { ...P, chargerParc: async () => P.lireParc(readFileSync(new URL(`../public/match/${P.PARC.FICHIER}`, import.meta.url), 'latin1')) };
});
vi.mock('../src/jeu/carte-resultat', async vrai => ({ ...await vrai<typeof import('../src/jeu/carte-resultat')>(), montrerCarte: (r: Resultat, o: Options) => { const c = { r, o, fermee: false }; faux.cartes.push(c); return { el: null, maj() {}, detail() {}, fermer() { c.fermee = true; } }; } }));

// des éléments qui retiennent leurs classes, leur texte et qui les écoute
type El = Record<string, unknown> & { lit: (t: string, e: object) => void; classes: Set<string>; textContent: string; style: Record<string, string> };
const creer = (): El => {
  const o = element() as El, ecoute = new Map<string, ((e: object) => void)[]>(), c = o.classes = new Set<string>();
  o.addEventListener = (t: string, f: (e: object) => void) => { ecoute.set(t, [...ecoute.get(t) ?? [], f]); }; o.lit = (t, e) => { for (const f of ecoute.get(t) ?? []) f({ preventDefault() {}, stopPropagation() {}, ...e }); };
  o.classList = { add: (k: string) => c.add(k), remove: (k: string) => c.delete(k), contains: (k: string) => c.has(k), toggle: (k: string, on = !c.has(k)) => on ? c.add(k) : c.delete(k) }; o.style = { setProperty() {} } as never; return o;
};
document.createElement = creer as never;
const memoire = new Map<string, string>(); Object.assign(localStorage, { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => memoire.set(k, v) });
const debout = { matches: false }; globalThis.matchMedia = ((q: string) => /portrait/.test(q) ? debout : { matches: false, addEventListener() {} }) as never;

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step } = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu'), etat = await import('../src/jeu/etat');
const { hoteMatch, fermerMatch } = await import('../src/jeu/match-entree'), { leMatch, enMatch } = await import('../src/jeu/match-etat'), { P, versEcran } = await import('../src/jeu/match-camera');
const { passerEntree, jouerTrait } = await import('@shared/match'), { joueurMoyen } = await import('./match-banc');
M.renderer.render = () => {};

const el = (id: string) => document.getElementById(id) as unknown as El;
let now = 10_000; const pas = (n = 1) => { for (let i = 0; i < n; i++) { etat.setNowMs(now += 1000 / 60); step(); } }, image = () => render(1, 1 / 60);
globalThis.requestAnimationFrame = ((f: () => void) => setTimeout(() => { pas(); image(); f(); }, 0)) as never;
const HOTE = { refuse: () => false, noir: async () => {}, geler: (on: boolean) => { etat.setVerrou(on); etat.setAbri(on); }, ici: () => ({ x: 0, y: 0, h: 0 }), depart: () => ({ x: 0, y: 0, h: 0 }), descendre() {}, charger: async () => {}, arrivee: () => null, poser() {}, annuler() {} };
const entrer = async () => { const h = hoteMatch(HOTE as never, () => {}), ou = { x: SITE.x, y: SITE.y, h: 0 }; h.geler(true); expect(await h.charger(ou as never, ou as never)).toBe(null); h.poser(ou as never); h.geler(false); };
/** Le doigt `id` trace sur l'écran, à partir de (x, y), par `n` points, en `ms`. */
function tracer(points: readonly (readonly [number, number])[], ms = 150, id = 5, fin = 'pointerup'): void {
  const z = el('match-traits'), e = (i: number) => ({ pointerId: id, clientX: points[i][0], clientY: points[i][1], timeStamp: now + ms * i / (points.length - 1) });
  z.lit('pointerdown', e(0)); for (let i = 1; i < points.length; i++) z.lit('pointermove', e(i)); z.lit(fin, e(points.length - 1));
}
/** Faux : si court que c'est un toucher. Le même trait que `t`, tracé du doigt ailleurs sur l'écran : même dessin, même vitesse que sa force. */
function auDoigt(m: Match, t: Trait): boolean {
  const pts: [number, number][] = [], b = m.balle, px = () => [(P.x + 1) * 422, (1 - P.y) * 195] as [number, number]; let long = 0;
  for (let i = 0; i < t.n; i++) { versEcran(M.camera, b.x + t.p[2 * i], b.y + t.p[2 * i + 1], 0); pts.push(px()); if (i) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
  const [x0, y0] = pts[0]; tracer(pts.map(([x, y]) => [x - x0 + 640, y - y0 + 210] as const), long / 390 / (0.8 + 4.2 * t.force) * 1000); return long >= 15;
}

beforeAll(async () => { M.world.hater(); await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true); pas(); image(); }, 120_000);

describe('le match, du doigt à la carte de fin', () => {
  it('de l\'entrée au dernier sifflet : chaque trait est compris, le score s\'affiche, les leçons s\'apprennent, la carte sort une fois', async () => {
    await entrer(); let m = leMatch()!; pas(); image(); expect(el('match-passer').classes.has('on')).toBe(true); expect(el('match-traits').classes.has('plein')).toBe(true);
    // un toucher n'importe où passe l'entrée
    pas(3); expect(m.phase).toBe(PHASE.entree); tracer([[200, 200], [202, 201]]); pas(); image(); expect(m.phase).toBe(PHASE.engagement); expect(el('match-passer').classes.has('on')).toBe(false);
    const q = joueurMoyen(faux.graine * 7919 + 13), recu = [0, 0, 0, 0, 0, 0], faits = { n: 0 }, lus = new Set<string>(); let n = 0, buts = 0, filets = 0;
    const vraiTrait = (mm: Match, t: Trait) => { const d = faux.doigt; faux.doigt = null; const o = jouerTrait(mm, t); faux.doigt = d; recu[o]++; return o; };
    while (!faux.cartes.length && n++ < 60 * 900) {
      let trace: Trait | null = null; faux.doigt = (_m, t) => { trace = t; return 0; }; q.jouer(m); faux.doigt = vraiTrait;
      if (trace && !el('match-traits').classes.has('plein')) { if (auDoigt(m, trace)) faits.n++; }
      faux.pouce.x = q.manche.x; faux.pouce.y = q.manche.y; pas(); if (n % 3 === 0) { image(); lus.add(el('match-actif').textContent); }
      for (let i = 0; i < m.nEv; i++) { const e = m.ev[i * EV_N]; if (e === EV.but) buts++; if (e === EV.filet) filets++; }
    }
    faux.doigt = null; faux.pouce.x = faux.pouce.y = 0; image();
    console.log(`match au doigt : ${m.score.join(' - ')} en ${(n / 60).toFixed(0)} s, ${faits.n} traits, compris ${recu}, filets ${filets}`);
    expect(m.phase).toBe(PHASE.fin); expect(faits.n).toBeGreaterThan(30); expect(recu.reduce((a, b) => a + b)).toBe(faits.n); expect(recu[ORDRE.rien] / faits.n).toBeLessThan(0.15);
    for (const o of [ORDRE.passe, ORDRE.tir, ORDRE.tacle]) expect(recu[o], `ordre ${o}`).toBeGreaterThan(0);
    expect(buts).toBe(m.score[0] + m.score[1]); expect(filets).toBeGreaterThanOrEqual(buts); expect(lus.size).toBeGreaterThan(5);
    expect(JSON.parse(memoire.get('obelisque.match')!).vus).toBe(7);
    // la carte : le score, l'écart, quatre chiffres, rejouer et rentrer
    const [{ r, o }] = faux.cartes; expect(r.score).toBe(m.score[0] - m.score[1]); expect(r.sceau!.texte).toContain(`${m.score[0]} - ${m.score[1]}`); expect(r.details).toHaveLength(4); expect(o.boutons).toHaveLength(2);
    expect(!!r.echec).toBe(r.score! < 0); pas(300); expect(faux.cartes).toHaveLength(1);
    // rejouer : carte fermée, un autre match, à l'entrée des équipes, score à zéro
    o.boutons![0].fait(); expect(faux.cartes[0].fermee).toBe(true); expect(leMatch()).not.toBe(m); m = leMatch()!; pas(); image(); expect([m.phase, ...m.score]).toEqual([PHASE.entree, 0, 0]);
    fermerMatch(); expect(enMatch()).toBe(false);
  }, 300_000);

  it('le record : le meilleur écart d\'un match gagné ou nul ; une défaite ne l\'écrit jamais', async () => {
    const finir = async (a: number, b: number) => { await entrer(); const m = leMatch()!; m.score[0] = a; m.score[1] = b; m.phase = PHASE.fin; m.phaseT = 0; pas(200); const r = faux.cartes[faux.cartes.length - 1].r; fermerMatch(); return r; };
    memoire.clear(); expect((await finir(0, 2)).echec).toBeTruthy(); expect(memoire.has('obelisque.match')).toBe(false);
    expect((await finir(3, 1)).perso).toBe(null); expect(JSON.parse(memoire.get('obelisque.match')!).ecart).toBe(2);
    expect((await finir(1, 1)).perso).toBe(2); expect(JSON.parse(memoire.get('obelisque.match')!).ecart).toBe(2);
    memoire.set('obelisque.match', 'abîmé'); expect((await finir(1, 1)).perso).toBe(null);
  });

  describe('les doigts', () => {
    const jouer = async () => { await entrer(); const m = leMatch()!; passerEntree(m); pas(2); image(); return m; };
    /** Ordres que le match reçoit pendant `f`, pas compris. */
    const ordres = (f: () => void) => { const l: number[] = []; faux.doigt = (m, t) => { const d = faux.doigt; faux.doigt = null; l.push(jouerTrait(m, t)); faux.doigt = d; return l[l.length - 1]; }; f(); pas(2); faux.doigt = null; return l.length; };
    const TRAIT = [[600, 200], [640, 190], [700, 180]] as const;
    it('un deuxième doigt ne coupe pas le trait, un trait annulé ou capturé ne joue pas, un toucher non plus', async () => {
      await jouer(); const z = el('match-traits'), e = (id: number, x: number, y: number) => ({ pointerId: id, clientX: x, clientY: y, timeStamp: now });
      expect(ordres(() => tracer(TRAIT))).toBe(1);
      expect(ordres(() => { z.lit('pointerdown', e(1, 600, 200)); z.lit('pointerdown', e(2, 800, 300)); z.lit('pointermove', e(2, 500, 20)); z.lit('pointermove', e(1, 680, 190)); z.lit('pointerup', e(2, 500, 20)); z.lit('pointerup', e(1, 700, 180)); })).toBe(1);
      for (const fin of ['pointercancel', 'lostpointercapture']) { expect(ordres(() => tracer(TRAIT, 150, 5, fin)), fin).toBe(0); expect(ordres(() => tracer(TRAIT)), `après ${fin}`).toBe(1); }
      expect(ordres(() => tracer([[600, 200], [604, 203]]))).toBe(0); fermerMatch();
    });
    it('la trace paraît dans l\'événement même du doigt, et prend la couleur de l\'ordre', async () => {
      await jouer(); const t = el('match-toile'); expect(t.style.display).not.toBe('block');
      el('match-traits').lit('pointerdown', { pointerId: 3, clientX: 600, clientY: 200, timeStamp: now }); expect(t.style.display).toBe('block');
      el('match-traits').lit('pointerup', { pointerId: 3, clientX: 700, clientY: 200, timeStamp: now + 100 }); pas(); image(); expect(t.style.display).toBe('block');
      for (let i = 0; i < 20; i++) image(); expect(t.style.display).toBe('none'); fermerMatch();
    });
    it('téléphone debout : le match attend, le trait en cours est oublié, et tout repart', async () => {
      const m = await jouer(); pas(30); el('match-traits').lit('pointerdown', { pointerId: 1, clientX: 600, clientY: 200, timeStamp: now });
      const t = m.phaseT; debout.matches = true; pas(120); image(); expect(m.phaseT).toBe(t);
      debout.matches = false; expect(ordres(() => el('match-traits').lit('pointerup', { pointerId: 1, clientX: 700, clientY: 180, timeStamp: now }))).toBe(0); expect(m.phaseT).toBeGreaterThan(t); fermerMatch();
    });
    it('la touche qui attend : le ballon se tient à deux mains à l\'écran, et la règle n\'en garde rien', async () => {
      const m = await jouer(), vus: number[][] = [], vrai = M.people.pose.bind(M.people), suivi = vi.spyOn(M.people, 'pose').mockImplementation(((s: number, p: { foot: number; footT: number; footD: number }, t: number) => { vus[s - M.SLOT_SPEC] = [p.foot, p.footT, p.footD]; vrai(s, p as never, t); }) as never);
      const i = m.balle.porteur = m.actif; m.geste[i] = 0; m.balle.z = 1.2; image(); expect(vus[i]).toEqual([GESTE.capte, 0.5, 0.5]); expect(m.geste[i]).toBe(0);
      m.balle.z = 0.11; image(); expect(vus[i][0]).toBe(0); suivi.mockRestore(); fermerMatch();
    });
    it('une leçon montrée s\'efface au pas même du but', async () => {
      memoire.clear(); const m = await jouer(), i = m.actif, l = el('match-lecon').classes;
      for (let k = 0; k < 60; k++) { m.balle.porteur = i; m.phase = PHASE.jeu; m.balle.x = m.x[i]; m.balle.y = m.y[i]; pas(); } expect(l.has('on')).toBe(true);
      m.phase = PHASE.but; m.phaseT = 0; m.nButs = 1; m.buts[0] = 9; m.butsCamp[0] = 0; pas(); expect(l.has('on')).toBe(false); fermerMatch();
    });
    it('le buteur de près : aucun coéquipier entre la caméra et lui, même s\'il accourt derrière', async () => {
      const m = await jouer(); m.phase = PHASE.but; m.phaseT = 1.3; m.nButs = 1; m.buts[0] = 9; m.butsCamp[0] = 0; for (let k = 0; k < 23; k++) if (k !== 9) m.x[k] = m.px[k] = -40;
      m.x[9] = m.px[9] = 30; m.y[9] = m.py[9] = 5; m.h[9] = 0; image(); const c = M.camera.position, recul = () => Math.hypot(c.x - SITE.x - 30, -c.z - SITE.y - 5), loin = recul(); expect(loin).toBeCloseTo(4.4, 1);
      const ux = (c.x - SITE.x - 30) / loin, uy = (-c.z - SITE.y - 5) / loin; m.x[8] = m.px[8] = 30 + ux * 3.6; m.y[8] = m.py[8] = 5 + uy * 3.6; for (let i = 0; i < 60; i++) image(); expect(recul()).toBeLessThan(3); expect(recul()).toBeGreaterThan(2); fermerMatch();
    });
    it('après un but, un toucher rend la main en un pas ; sans lui, six secondes', async () => {
      const m = await jouer(); const but = () => { m.phase = PHASE.but; m.phaseT = 1.2; m.nButs = 1; m.buts[0] = 9; m.butsCamp[0] = 0; m.remise.camp = 1; }; but();
      pas(60); image(); expect(m.phase).toBe(PHASE.but); tracer([[200, 200], [201, 201]]); pas(); expect(m.phase).not.toBe(PHASE.but); fermerMatch();
    });
  });
});
