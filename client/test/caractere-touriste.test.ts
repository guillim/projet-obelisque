// Le touriste perdu (T857a), sur les vrais promeneurs et leur vrai pas.
import { describe, expect, it } from 'vitest';
import { duoTime } from '@shared/duo';
import { lullBody } from '@shared/hug';
import { knockPed, makePeds, stepPeds, type Autre, type PedGo } from '@shared/peds';
import { type Entree, entreeVide, makeCaracteres, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { POSTES, RANGS, TOURISTE } from '@shared/comportements/caracteres/postes';
import { CHERCHE, cible, DEMANDE, FLANE, OBELISQUE, PLACES_TOURISTE, SUIT, TOUR_EIFFEL, TROUVE, VOIT } from '@shared/comportements/caracteres/touriste';
import { G, P, PHRASES } from '@shared/comportements/caracteres/textes';
import { spawnPoint } from '@shared/proto';
import { laneDist, LANES, makeProps, PED_ZONES, staticGap, STATICS, surfaceAt } from '@shared/world';
import { VRAIS } from '../src/decor/notables-loin';

const DT = 1 / 60, N = 42, W = POSTES[TOURISTE];
const dernier = <T>(l: T[]): T => l[l.length - 1];
const ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function banc() {
  const peds = makePeds(N), s = makeCaracteres(), e: Entree = { ...entreeVide(), x: W.x, y: W.y - 20 }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const c = s.c[TOURISTE], p = peds[RANGS[TOURISTE]], moi: Autre = { x: 0, y: 0, fast: false }, dit: { t: number; id: number }[] = [], gestes: number[] = [];
  let avant = -1;
  const b = {
    peds, s, e, c, p, dit, gestes,
    pas(): void {
      // la caméra suit le joueur, 5 m derrière, vers le nord
      e.cx = e.x; e.cy = e.y - 5 * e.cdy; e.cdx = 0;
      go.fill(null); stepCaracteres(s, peds, N, go, e, DT); moi.x = e.x; moi.y = e.y;
      stepPeds(peds, [moi], DT, go, props, N);
      if (c.phrase >= 0 && c.phrase !== avant) dit.push({ t: s.t, id: c.phrase });
      avant = c.phrase;
      if (gestes[gestes.length - 1] !== c.geste) gestes.push(c.geste);
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    va(x: number, y: number): void { e.x = x; e.y = y; },
    attend(ok: () => boolean, max: number): number { let t = 0; while (!ok()) { if (t > max) throw new Error(`rien au bout de ${max} s (étape ${c.e})`); b.pas(); t += DT; } return t; },
    /** Se met à `r` m de lui, dans la direction `a`. */
    autour(a: number, r = 3): void { b.va(p.st.x + r * Math.cos(a), p.st.y + r * Math.sin(a)); },
    versCible: () => Math.atan2(cible(c).y - p.st.y, cible(c).x - p.st.x),
    textes: () => dit.map(d => PHRASES[d.id].texte),
  };
  return b;
}
/** Abordé du côté opposé à ce qu'il cherche : il a demandé. */
function demande(b = banc()) {
  b.run(1); b.autour(b.versCible() + Math.PI); b.attend(() => b.c.e === DEMANDE && b.dit.length > 0, 5); b.run(2.5);
  return b;
}
/** Le joueur passe en marchant (1,5 m/s) du côté de ce qu'il cherche. */
function contourne(b: ReturnType<typeof banc>, max = 20): void {
  const h = b.versCible();
  let a = Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x);
  for (let t = 0; t < max && b.c.e === DEMANDE; t += DT) { const d = Math.atan2(Math.sin(h - a), Math.cos(h - a)); a += Math.max(-0.5 * DT, Math.min(0.5 * DT, d)); b.autour(a); b.pas(); }
}
const trouve = () => { const b = demande(); contourne(b); expect(b.c.e).toBe(VOIT); return b; };

describe('le touriste perdu', () => {
  it('la tour est à sa vraie place, et il lui tourne le dos ; à chaque autre place, à l\'obélisque', () => {
    expect(TOUR_EIFFEL).toEqual({ x: VRAIS.tour.x, y: VRAIS.tour.y });
    PLACES_TOURISTE.forEach((q, i) => {
      const but = i === 0 ? TOUR_EIFFEL : OBELISQUE, h = i === 0 ? W.h : Math.atan2(q.y - but.y, q.x - but.x);
      expect(ecart(h, Math.atan2(but.y - q.y, but.x - q.x)), `place ${i}`).toBeGreaterThan(3);
    });
  });
  it('les places sont libres, va-et-vient compris : décor, mobilier, voies, zone de promenade', () => {
    const props = makeProps();
    PLACES_TOURISTE.forEach((q, i) => {
      const h = i === 0 ? W.h : Math.atan2(q.y, q.x), z = PED_ZONES[q.zone];
      expect(Math.max(z[0] - q.x, q.x - z[1], z[2] - q.y, q.y - z[3]), `place ${i}, zone`).toBeLessThan(1.2);
      for (let k = -1.4; k <= 1.41; k += 0.2) {
        const x = q.x - Math.sin(h) * k, y = q.y + Math.cos(h) * k, ou = `place ${i} à ${k.toFixed(1)}`;
        expect(['walk', 'plaza', 'island', 'block'], ou).toContain(surfaceAt(x, y));
        for (const o of STATICS) expect(staticGap(o, x, y), ou).toBeGreaterThan(0.8);
        for (const o of props) expect(Math.hypot(o.x - x, o.y - y), ou).toBeGreaterThan(0.9);
        for (const l of LANES) expect(laneDist(l, x, y), ou).toBeGreaterThan(5);
      }
    });
  });
  it('seul : il tourne le plan d\'un quart, encore, repart et revient, sans un mot', () => {
    const b = banc(); b.va(W.x, W.y - 20); let loin = 0, quarts = 0, avant = -1; const cotes = new Set<number>();
    b.run(40, () => { loin = Math.max(loin, Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)); if (b.c.geste === G.PLAN_QUART && avant !== G.PLAN_QUART) quarts++; avant = b.c.geste; if (Math.abs(b.p.st.x - W.x) > 0.6) cotes.add(Math.sign(b.p.st.x - W.x)); });
    expect(quarts).toBeGreaterThanOrEqual(6); expect(loin).toBeGreaterThan(0.9); expect(loin).toBeLessThan(2); expect(cotes.size).toBe(2); expect(b.dit).toEqual([]);
  });
  it('il s\'arrête, se tourne, demande, et vous suit des yeux sans dépasser sa vitesse', () => {
    const b = demande();
    expect(b.textes()).toEqual(['Excusez-moi… la tour Eiffel ?']); expect(b.c.temps).toBe(1); expect(b.gestes).toContain(G.DEMANDE);
    expect(ecart(b.p.st.h, Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x))).toBeLessThan(0.3);
    let h = b.p.st.h, saut = 0; b.autour(Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x) + 1.5);
    b.run(0.5, () => { saut = Math.max(saut, ecart(b.p.st.h, h)); h = b.p.st.h; });
    expect(saut).toBeGreaterThan(0.01); expect(saut).toBeLessThanOrEqual(SUIT * DT + 1e-9);
  });
  it('abordé du côté de la tour : il demande le nez dans son plan, puis le baisse et la voit, « OH ! », la photo', () => {
    const b = banc(); b.run(1); b.autour(b.versCible()); b.attend(() => b.dit.length === 1, 4);
    expect(b.c.geste).toBe(G.PLAN); const t = b.attend(() => b.c.e === VOIT, 4); expect(t).toBeGreaterThan(CHERCHE - 0.1);
    b.attend(() => b.c.e === TROUVE, 8); expect(b.textes()).toEqual(['Excusez-moi… la tour Eiffel ?', 'OH !']); expect(b.gestes).toContain(G.PHOTO);
  });
  it('le gag va au bout depuis chacun des départs et par les quatre côtés, à chacune de ses places', () => {
    const departs = Array.from({ length: 8 }, (_, id) => spawnPoint(id));
    let devant = 0, dos = 0;
    PLACES_TOURISTE.forEach((q, i) => {
      const but = i === 0 ? TOUR_EIFFEL : OBELISQUE;
      const origines = [...departs.map(d => [d[0], d[1]]), ...[0, 1, 2, 3].map(k => [q.x + 14 * Math.cos(k * Math.PI / 2), q.y + 14 * Math.sin(k * Math.PI / 2)])];
      origines.forEach(([ox, oy], n) => {
        const b = banc(), ou = `place ${i}, origine ${n}`;
        const h = i === 0 ? W.h : Math.atan2(q.y - but.y, q.x - but.x);
        Object.assign(b.c, { poste: { ...W, x: q.x, y: q.y, h, zone: q.zone }, bx: q.x, by: q.y, face: h });
        Object.assign(b.p, { zone: q.zone, tx: q.x, ty: q.y }); Object.assign(b.p.st, { x: q.x, y: q.y, h });
        b.va(ox, oy); b.run(1);
        for (let k = 0; k < 40000 && Math.hypot(b.e.x - b.p.st.x, b.e.y - b.p.st.y) > 3; k++) {
          const dx = b.p.st.x - b.e.x, dy = b.p.st.y - b.e.y, d = Math.hypot(dx, dy), v = Math.min(3 * DT, d); b.va(b.e.x + dx / d * v, b.e.y + dy / d * v); b.pas();
        }
        b.run(5);
        if (b.c.e === DEMANDE) { dos++; contourne(b); } else devant++;
        b.attend(() => b.c.e === TROUVE, 12); expect(b.textes().slice(-1), ou).toEqual(['OH !']); expect(b.gestes, ou).toContain(G.PHOTO);
      });
    });
    // les deux chemins ont servi
    expect(devant).toBeGreaterThan(10); expect(dos).toBeGreaterThan(10);
  });
  it('en passant derrière lui : il la voit, « OH ! », les bras puis la photo, puis il relit son plan', () => {
    const b = trouve(); expect(ecart(b.p.st.h, b.versCible())).toBeLessThan(0.7);
    b.attend(() => b.c.e === TROUVE, 8);
    expect(b.textes()).toEqual(['Excusez-moi… la tour Eiffel ?', 'OH !']); expect(b.gestes).toContain(G.OH); expect(b.gestes).toContain(G.PHOTO);
    expect(b.dit[1].t - b.dit[0].t).toBeGreaterThanOrEqual(8 - 1e-6);
    b.run(20); expect(b.c.geste).toBe(G.PLAN); expect(b.dit.length).toBe(2);
    expect(Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)).toBeLessThan(2);
  });
  it('il ne change de place que hors de vue, puis cherche l\'obélisque, toujours dans son dos', () => {
    const b = trouve(); b.run(12);
    // à 25 m, puis à 50 m dans son dos : on peut le voir
    b.va(W.x, W.y - 25); b.run(5); expect(Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)).toBeLessThan(2);
    b.va(W.x, W.y + 50); b.e.cdy = -1; b.run(5); expect(Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)).toBeLessThan(2);
    b.va(W.x, W.y - 90); b.e.cdy = -1; b.run(1);
    const q = PLACES_TOURISTE[1]; expect([b.p.st.x, b.p.st.y]).toEqual([q.x, q.y]); expect(b.c.e).toBe(FLANE);
    // la table des postes n'a pas bougé
    expect(POSTES[TOURISTE].x).toBe(34); expect(makeCaracteres().c[TOURISTE].poste.x).toBe(34);
    expect(cible(b.c)).toBe(OBELISQUE);
    // il n'en bouge plus
    b.run(20); expect(Math.hypot(b.p.st.x - q.x, b.p.st.y - q.y)).toBeLessThan(2);
    demande(b); expect(dernier(b.textes())).toBe('Excusez-moi… l\'obélisque ?');
    contourne(b); expect(b.c.e).toBe(VOIT); b.run(8); b.va(q.x, q.y + 90); b.e.cdy = 1; b.run(1); expect([b.p.st.x, b.p.st.y]).toEqual([PLACES_TOURISTE[2].x, PLACES_TOURISTE[2].y]);
  });
  it('reparti sans avoir trouvé : la question change, jamais deux fois de suite la même, 8 s au moins', () => {
    const b = banc();
    for (let k = 0; k < 4; k++) { b.va(W.x, W.y - 20); b.run(9); b.autour(b.versCible() + Math.PI); b.run(5); }
    expect(b.dit.map(d => d.id)).toEqual([P.TOUR_EIFFEL, P.TOUR_OU, P.TOUR_EIFFEL, P.TOUR_OU]);
    for (let k = 1; k < b.dit.length; k++) expect(b.dit[k].t - b.dit[k - 1].t).toBeGreaterThanOrEqual(8);
    expect(b.c.temps).toBe(3); b.va(W.x, W.y - 20); b.run(121); expect(b.c.temps).toBe(0);
  });
  it('en voiture, on ne lui demande rien ; au-delà de 30 m, rien n\'est joué', () => {
    const b = banc(); b.e.vehicule = V_VOITURE; b.run(1); b.autour(0); b.run(10); expect(b.dit).toEqual([]);
    b.va(0, -500); b.run(60, () => { expect(b.c.geste).toBe(G.REPOS); expect(b.c.phrase).toBe(-1); });
    // itinérant (déjà trouvé), sa conduite garde la main au loin : regardé de 50 m, il reste là sans rien jouer
    const t = trouve(); t.run(12); t.va(W.x, W.y + 50); t.run(1); t.run(30, () => expect(t.c.geste).toBe(G.REPOS));
  });
  it('les mêmes entrées donnent le même monde', () => {
    const joue = () => { const b = trouve(); b.run(10); b.va(W.x, W.y - 90); b.e.cdy = -1; b.run(5); return JSON.stringify([b.s, b.p.st, b.dit]); };
    expect(joue()).toBe(joue());
  });
  it('sa place prise à un autre et retrouvée : il est là où il avait déménagé, avec sa mémoire', () => {
    const b = trouve(); b.run(10); b.va(W.x, W.y - 90); b.e.cdy = -1; b.run(1);
    const q = PLACES_TOURISTE[1]; Object.assign(b.c, { rang: -1 }); b.run(1); b.c.rang = RANGS[TOURISTE];
    expect(b.c.poste.x).toBe(q.x); expect(b.c.temps).toBe(1); b.run(3); expect(cible(b.c)).toBe(OBELISQUE);
  });
  const coups: [string, (b: ReturnType<typeof banc>) => void][] = [
    ['un coup de poing', b => { b.p.stag = 0.6; b.p.st.vx = 3; }],
    ['une voiture', b => knockPed(b.p, 6, -5)],
    ['un plaquage', b => { b.p.duo = 1; b.run(duoTime(2, 99)); b.p.duo = 0; b.p.down = 1.2; b.p.tilt = 1.5; }],
  ];
  for (const [nom, frappe] of coups) for (const quand of ['manège', 'question', 'photo'] as const) it(`${nom} pendant : ${quand}. Il se tait, se relève et reprend`, () => {
    const b = quand === 'manège' ? banc() : quand === 'question' ? demande() : trouve();
    if (quand === 'manège') b.run(8);
    if (quand === 'photo') b.run(3);
    b.gestes.length = 0; frappe(b); b.pas(); expect(b.c.phrase).toBe(-1); expect(b.c.geste).toBe(G.REPOS);
    b.va(W.x, W.y - 20); b.run(30);
    expect(b.p.down).toBe(0); expect(b.p.tilt).toBe(0); expect(b.gestes.includes(G.PLAN_ENVERS)).toBe(nom !== 'un coup de poing');
    // le contrôle revient : de nouveau à son manège ou content, et à sa place
    expect([FLANE, TROUVE]).toContain(b.c.e); expect(Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)).toBeLessThan(2);
  });
  it('un câlin désarme : il oublie la question, sans un mot de plus', () => {
    const b = demande(); lullBody(b.p); b.pas(); expect(b.c.geste).toBe(G.REPOS); b.attend(() => b.p.lull <= 0, 10); b.va(W.x, W.y - 20); b.run(5);
    expect(b.c.temps).toBe(0); expect(b.c.e).toBe(FLANE); expect(b.dit.length).toBe(1);
  });
});
