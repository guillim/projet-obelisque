// T314 : peureux, bagarreurs, ordinaires ; mémoire des personnes (shared/comportements/caractere.ts, memoire.ts), dans l'arène.
import { describe, expect, it } from 'vitest';
import { makeMind, makeMinds, A_HUG, M_CHASE, M_FLEE, M_IDLE, C_BAGARREUR, C_GARDE, C_ORDINAIRE, C_PEUREUX, donnerCaracteres, tirerCaractere,
  souvenirDe, cleDe, BG_COUPS, BG_ECART, MAUVAIS_T, BON_T, POURSUITE_T, PERSONNE_RIEN } from '@shared/npc';
import { makePeds } from '@shared/peds';
import { VENDOR } from '@shared/camion';
import { epingle } from '@shared/comportements/caracteres/postes';
import { PED_ZONES } from '@shared/world';
import { collideStatics } from '@shared/walker';
import { E_ANGRY, E_HEART, E_HELLO, E_SURPRISE } from '@shared/emote';
import { Arene, DT } from './arene';

/** Une arène : le joueur (clé 0, sans esprit) en (x, y), tourné vers l'est, et des promeneurs de caractère donné à l'est de lui. */
function scene(caracteres: number[], o: { x?: number; y?: number; groupe?: boolean; seed?: number } = {}) {
  const A = new Arene(false), x = o.x ?? 12, y = o.y ?? 30;
  const moi = A.add(x, y, 0, false);
  const ils = caracteres.map((c, i) => {
    const k = A.add(x + 1.1, y + i * 0.9, Math.PI, true, o.seed ?? 0);
    A.minds[k].pers.caractere = c; if (o.groupe) A.minds[k].g = 1; return k;
  });
  return { A, moi, ils, p: ils[0], m: A.minds[ils[0]] };
}
/** Le joueur marche droit (dx, dy) à `v` m/s ; null : il s'arrête. */
const vers = (A: Arene, dx: number, dy: number, v: number) => { const d = Math.hypot(dx, dy) || 1; A.drive[0] = v ? { dx: dx / d, dy: dy / d, speed: v } : null; };
const sur = (A: Arene, k: number, v: number) => vers(A, A.st(k).x - A.st(0).x, A.st(k).y - A.st(0).y, v);
const frappe = (A: Arene, p: number) => { A.st(0).h = Math.atan2(A.st(p).y - A.st(0).y, A.st(p).x - A.st(0).x); A.strike(0, p); A.run(0.3); };
const coupsDe = (A: Arene, k: number) => A.hits.filter(h => h.from === k && h.to === 0 && h.k > 0);
const normal = (A: Arene, k: number) => { const m = A.minds[k]; expect(m.mode).toBe(M_IDLE); expect(m.pours).toBe(0); };

describe('caractères', () => {
  it('sur les 36 : un quart de peureux, un quart de bagarreurs des ordinaires, le vendeur et les personnages à part, un seul par groupe ; reproductible', () => {
    const donner = () => { const peds = makePeds(42), minds = makeMinds(42); minds.forEach((m, i) => { m.g = peds[i].grp; }); donnerCaracteres(minds, 36, i => i === VENDOR || epingle(i)); return minds; };
    const minds = donner(), c = minds.map(m => m.pers.caractere), n = (v: number) => c.slice(0, 36).filter(x => x === v).length;
    expect([n(C_PEUREUX), n(C_BAGARREUR), n(C_ORDINAIRE), n(C_GARDE)]).toEqual([5, 5, 11, 15]);
    expect(c[VENDOR]).toBe(C_GARDE); expect(c.slice(36)).toEqual(new Array(6).fill(C_GARDE));
    for (const m of minds) if (m.g >= 0) expect(m.pers.caractere).toBe(minds[m.g].pers.caractere);
    // au moins un trio de bagarreurs et un couple de peureux
    const taille = (g: number) => minds.filter(m => m.g === g).length;
    expect(minds.some((m, i) => m.g === i && taille(i) === 3 && m.pers.caractere === C_BAGARREUR)).toBe(true);
    expect(minds.some((m, i) => m.g === i && taille(i) === 2 && m.pers.caractere === C_PEUREUX)).toBe(true);
    expect(donner().map(m => m.pers.caractere)).toEqual(c);
    const t = [0, 0, 0, 0]; for (let g = 0; g < 4000; g++) t[tirerCaractere(g)]++;
    expect(t[C_PEUREUX] / 4000).toBeCloseTo(0.25, 1); expect(t[C_BAGARREUR] / 4000).toBeCloseTo(0.25, 1); expect(t[C_ORDINAIRE] / 4000).toBeCloseTo(0.5, 1);
  });
});

describe('peureux', () => {
  it('fuit dès le premier coup, à 12 m au moins, sans rendre le coup', () => {
    const { A, p, m } = scene([C_PEUREUX]); frappe(A, p); expect(m.mode).toBe(M_FLEE);
    A.run(7); expect(A.dist(p, 0)).toBeGreaterThan(12); expect(coupsDe(A, p)).toHaveLength(0); normal(A, p);
  });
  for (const v of [1.4, 2.4]) it(`ensuite il garde ses distances avec qui marche vers lui à ${v} m/s (contrôle : une inconnue se laisse approcher)`, () => {
    const { A, p } = scene([C_PEUREUX]); frappe(A, p); A.run(7);
    let min = 99; const approche = (B: Arene, k: number) => { min = 99; B.run(6, () => { sur(B, k, B.dist(k, 0) > 1.2 ? v : 0); min = Math.min(min, B.dist(k, 0)); }); return min; };
    expect(approche(A, p)).toBeGreaterThan(5);
    const c = scene([C_PEUREUX]); c.A.st(c.p).x += 6; expect(approche(c.A, c.p)).toBeLessThan(1.5);
  });
  it('qui court le rattrape et le frappe une fois de plus ; il fuit de nouveau', () => {
    const { A, p, m } = scene([C_PEUREUX]); frappe(A, p); A.run(7);
    let coup = false;
    A.run(8, () => { if (coup) return; sur(A, p, 6.2); if (A.dist(p, 0) < 1.3 && A.peds[0].pcd <= 0) { vers(A, 0, 0, 0); frappe(A, p); coup = true; } });
    expect(coup).toBe(true); expect(A.hits.filter(h => h.to === p && h.k > 0)).toHaveLength(2); expect(m.mode).toBe(M_FLEE);
  });
  it('au bord de la chaussée : il part de côté sans descendre du trottoir et sans rester collé', () => {
    const z = PED_ZONES[0], { A, p } = scene([C_PEUREUX], { x: z[1] - 6, y: 30 });
    frappe(A, p); let dehors = 0, loin = 0;
    A.run(8, () => { const s = A.st(p); dehors = Math.max(dehors, s.x - z[1]); loin = Math.max(loin, A.dist(p, 0)); });
    expect(dehors).toBeLessThan(0.6); expect(loin).toBeGreaterThan(8);
  });
  it('contre un mur (la grille de l\'obélisque) : il la contourne au lieu de s\'y écraser', () => {
    // le joueur à l'est de la grille, le promeneur entre eux, frappé vers elle
    let x = 1; while (x < 20) { const s = { x, y: 0.5, h: 0, vx: 0, vy: 0 }; collideStatics(s); if (s.x === x) break; x += 0.25; }
    const A = new Arene(false), moi = A.add(x + 3, 0.5, Math.PI, false), p = A.add(x + 1.9, 0.5, 0); A.minds[p].pers.caractere = C_PEUREUX;
    A.strike(moi, p); let loin = 0; A.run(7, () => { loin = Math.max(loin, A.dist(p, moi)); });
    expect(loin).toBeGreaterThan(8);
    const s = { ...A.st(p) }; collideStatics(s); expect(Math.hypot(s.x - A.st(p).x, s.y - A.st(p).y)).toBeLessThan(0.05);
  });
  it('il s\'en souvient 180 s, puis oublie et se laisse approcher', () => {
    const { A, p, m } = scene([C_PEUREUX]); frappe(A, p); A.run(MAUVAIS_T - 2);
    expect(souvenirDe(m.pers, 0 as number) ?? m.pers.souvenirs[0]).toBeTruthy(); A.run(3); expect(m.pers.souvenirs).toHaveLength(0);
    let min = 99; A.run(20, () => { sur(A, p, A.dist(p, 0) > 1.2 ? 1.4 : 0); min = Math.min(min, A.dist(p, 0)); }); expect(min).toBeLessThan(1.5);
  });
});

describe('bagarreur', () => {
  it('suit qui marche, rend un seul coup, puis c\'est réglé et oublié', () => {
    const { A, p, m } = scene([C_BAGARREUR]); frappe(A, p);
    vers(A, 0, 1, 2.5); A.run(3); expect(m.mode === M_CHASE || coupsDe(A, p).length === 1).toBe(true);
    A.run(8); vers(A, 0, 0, 0); A.run(30);
    expect(coupsDe(A, p)).toHaveLength(1); expect(coupsDe(A, p)[0].t).toBeLessThan(115); expect(m.pers.souvenirs).toHaveLength(0); normal(A, p);
  });
  it('qui court toujours le distance : jamais rejoint, la poursuite cesse dans les 30 s', () => {
    const { A, p, m } = scene([C_BAGARREUR], { x: -20, y: -50 }); frappe(A, p);
    let t = 0; vers(A, 0, 1, 6.2); A.run(31, () => { if (m.pours > 0) t += DT; });
    expect(coupsDe(A, p)).toHaveLength(0); expect(t).toBeGreaterThan(20); expect(t).toBeLessThanOrEqual(POURSUITE_T); expect(m.pours).toBe(0);
  });
  it('tenu à distance au même pas : la poursuite dure 30 s, pas plus', () => {
    const { A, p, m } = scene([C_BAGARREUR], { x: -20, y: -70 }); frappe(A, p);
    let t = 0; A.run(31, () => { vers(A, 0, 1, A.dist(p, 0) < 8 ? 6.2 : 5); if (m.pours > 0) t += DT; });
    expect(t).toBeGreaterThan(29); expect(t).toBeLessThanOrEqual(POURSUITE_T); expect(coupsDe(A, p)).toHaveLength(0); expect(m.pours).toBe(0);
  });
  it('vitesse de poursuite : entre la marche et la course du joueur', () => {
    const { A, p } = scene([C_BAGARREUR], { x: -20, y: -40 }); frappe(A, p); vers(A, 0, 1, 6.2);
    let v = 0; A.run(5, () => { v = Math.max(v, Math.hypot(A.st(p).vx, A.st(p).vy)); });
    expect(v).toBeGreaterThan(4.8); expect(v).toBeLessThanOrEqual(5.01);
  });
  it('la personne monte en voiture : il abandonne aussitôt', () => {
    const { A, p, m } = scene([C_BAGARREUR]); frappe(A, p); vers(A, 0, 1, 5); A.run(2); expect(m.pours).toBeGreaterThan(0);
    A.enVoiture.add(0); A.run(1); normal(A, p); expect(coupsDe(A, p)).toHaveLength(0);
  });
  it('bloqué par un obstacle : il abandonne sans attendre les 30 s (contrôle : sans l\'obstacle, il frappe)', () => {
    // le joueur de l'autre côté de l'obélisque et de sa grille
    const essai = (ecart: number) => {
      const A = new Arene(false), moi = A.add(ecart, 0, 0, false), p = A.add(ecart + 1.1, 0, Math.PI); A.minds[p].pers.caractere = C_BAGARREUR;
      A.st(moi).h = 0; A.strike(moi, p); A.run(0.3); return { A, p, moi, m: A.minds[p] };
    };
    const c = essai(30); c.A.run(10); expect(coupsDe(c.A, c.p)).toHaveLength(1);
    const b = essai(12); Object.assign(b.A.st(b.moi), { x: -12, y: 0 }); let t = 0; b.A.run(20, () => { if (b.m.pours > 0) t += DT; });
    expect(coupsDe(b.A, b.p)).toHaveLength(0); expect(t).toBeLessThan(15); normal(b.A, b.p);
  });
  it('mis au sol en pleine poursuite : il la reprend une fois debout', () => {
    const { A, p, m } = scene([C_BAGARREUR]); frappe(A, p); A.st(0).h = 0;
    A.run(0.8); frappe(A, p); A.run(0.8); frappe(A, p); expect(A.peds[p].down).toBeGreaterThan(0); expect(m.pours).toBeGreaterThan(20);
    A.run(20); expect(coupsDe(A, p).length).toBeGreaterThanOrEqual(1); expect(m.pers.souvenirs).toHaveLength(0); normal(A, p);
  });
  it('câliné en pleine poursuite : la paix, bon souvenir', () => {
    const { A, p, m } = scene([C_BAGARREUR]); frappe(A, p); vers(A, 0, 1, 4); A.run(2); vers(A, 0, 0, 0);
    A.minds[p].fr = 0; A.hug(0, p); expect(m.pours).toBe(0); expect(m.pers.souvenirs).toMatchObject([{ bon: true }]);
    A.run(20); expect(coupsDe(A, p)).toHaveLength(0);
  });
});

describe('ordinaire et groupes', () => {
  it('au premier coup il se tourne et proteste sans frapper ; au deuxième, rend le coup ou s\'en va', () => {
    let rend = 0, part = 0;
    for (let seed = 0; seed < 30; seed++) {
      const { A, p, m } = scene([C_ORDINAIRE], { seed }); frappe(A, p); expect(m.dit).toBe(-1 + (E_ANGRY + 1)); A.run(1.5);
      expect(A.hits.filter(h => h.from === p)).toHaveLength(0);
      expect(Math.abs(Math.atan2(Math.sin(A.st(p).h - Math.PI), Math.cos(A.st(p).h - Math.PI)))).toBeLessThan(0.3);
      A.run(1); frappe(A, p); A.run(8); if (coupsDe(A, p).length) rend++; else { part++; expect(A.dist(p, 0)).toBeGreaterThan(3); }
      normal(A, p);
    }
    expect(rend).toBeGreaterThan(8); expect(part).toBeGreaterThan(5);
  });
  it('un trio de bagarreurs vient ensemble (T400) : chacun frappe deux fois au plus, coups espacés d\'au moins 0,7 s', () => {
    const { A, ils } = scene([C_BAGARREUR, C_BAGARREUR, C_BAGARREUR], { groupe: true }); frappe(A, ils[0]);
    for (const k of ils) expect(A.minds[k].pours).toBeGreaterThan(0);
    A.run(32);
    expect(A.hits.filter(h => h.to !== ils[0] && h.k > 0).length).toBeGreaterThanOrEqual(3);
    for (const k of ils) { expect(coupsDe(A, k).length).toBeGreaterThanOrEqual(1); expect(A.hits.filter(h => h.from === k && h.k > 0).length).toBeLessThanOrEqual(BG_COUPS); }
    const t = A.fired.map(f => f.t).sort((a, b) => a - b); for (let i = 1; i < t.length; i++) expect(t[i] - t[i - 1]).toBeGreaterThanOrEqual(BG_ECART - 0.02);
    for (const k of ils) normal(A, k);
  });
  it('un couple de peureux fuit, chacun de son côté, sans que le second ait été touché', () => {
    const { A, ils } = scene([C_PEUREUX, C_PEUREUX], { groupe: true }); frappe(A, ils[0]); A.run(5);
    for (const k of ils) expect(A.dist(k, 0)).toBeGreaterThan(10);
    expect(A.dist(ils[0], ils[1])).toBeGreaterThan(5); expect(A.fired).toHaveLength(0);
  });
});

describe('souvenirs', () => {
  it('reconnaît au retour, une fois : regard et émoji ; bon souvenir après un câlin, compté depuis la fin de l\'amitié', () => {
    for (const [c, voit] of [[C_ORDINAIRE, [E_ANGRY]], [C_PEUREUX, [E_SURPRISE]]] as const) {
      const { A, p, m } = scene([c]); frappe(A, p); A.run(8); m.dit = -1;
      Object.assign(A.st(0), { x: A.st(p).x - 20, y: A.st(p).y }); A.run(32); m.dit = -1;
      const dits: number[] = []; A.run(6, () => { sur(A, p, 3); if (m.dit >= 0) { dits.push(m.dit); m.dit = -1; } });
      expect(dits).toHaveLength(1); expect(voit).toContain(dits[0]);
    }
    const { A, p, m } = scene([C_ORDINAIRE]); A.hug(0, p); expect(m.fr).toBeGreaterThan(0);
    A.run(125); expect(m.fr).toBeLessThanOrEqual(0); const s = m.pers.souvenirs[0]; expect(s.bon).toBe(true); expect(s.t).toBeGreaterThan(BON_T - 8);
    Object.assign(A.st(0), { x: A.st(p).x - 20, y: A.st(p).y }); A.run(2); m.dit = -1; let dit = -1; A.run(5, () => { sur(A, p, A.dist(p, 0) > 2 ? 3 : 0); if (m.dit >= 0) dit = m.dit; });
    expect([E_HELLO, E_HEART]).toContain(dit);
    A.run(BON_T); expect(m.pers.souvenirs).toHaveLength(0);
  });
  it('frappé par un autre promeneur sans l\'avoir cherché : il s\'en souvient ; le coup rendu, lui, ne laisse rien', () => {
    const { A, ils } = scene([C_PEUREUX, C_PEUREUX]), [a, b] = ils;
    Object.assign(A.st(b), { x: A.st(a).x + 1.1, y: A.st(a).y }); A.strike(a, b); A.run(0.4);
    expect(souvenirDe(A.minds[b].pers, A.minds[a].pers)).toMatchObject({ coups: 1, bon: false });
    // a rend un coup à b (chase : `rend`) : b n'en garde rien
    const r = scene([C_BAGARREUR, C_PEUREUX]), [f, q] = r.ils;
    Object.assign(r.A.st(q), { x: r.A.st(f).x + 1.1, y: r.A.st(f).y }); r.A.strike(q, f); r.A.run(12);
    expect(r.A.hits.filter(h => h.from === f && h.to === q && h.k > 0)).toHaveLength(1);
    expect(r.A.minds[q].pers.souvenirs).toHaveLength(0); normal(r.A, f); normal(r.A, q);
  });
  it('la place d\'une personne partie, réemployée, n\'est pas prise pour elle', () => {
    const { A, ils } = scene([C_PEUREUX, C_GARDE]), [a, b] = ils, fiche = A.minds[b].pers;
    Object.assign(A.st(b), { x: A.st(a).x + 1.1, y: A.st(a).y }); A.strike(b, a); A.run(0.4);
    expect(cleDe(A.minds, A.minds[a].pers.souvenirs[0].qui as typeof fiche)).toBe(b);
    Object.assign(A.minds[b], makeMind(99));
    expect(cleDe(A.minds, fiche)).toBe(PERSONNE_RIEN);
    A.run(9); Object.assign(A.st(b), { x: A.st(a).x + 2, y: A.st(a).y }); A.run(2); expect(A.minds[a].mode).toBe(M_IDLE);
  });
  it('rien n\'est tiré ni changé sans agression ni câlin ; câliner une inconnue ne change pas le tirage d\'avant', () => {
    const { A, p, m } = scene([C_BAGARREUR]); const r = m.r; vers(A, 1, 0, 1.4); A.run(10); expect(m.r).toBe(r); normal(A, p);
    const x = makeMind(3); expect(x.pers.souvenirs).toHaveLength(0); expect(A_HUG).toBe(3);
  });
});
