// Les deux boulistes (T859a), sur les vrais promeneurs et leur vrai pas.
import { describe, expect, it } from 'vitest';
import { makeCar } from '@shared/car';
import { duoTime } from '@shared/duo';
import { lullBody } from '@shared/hug';
import { knockPed, makePeds, stepPeds, type Autre, type PedGo } from '@shared/peds';
import { type Entree, entreeVide, makeCaracteres } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { COCHONNET, POINTEUR, RANGS, TIREUR } from '@shared/comportements/caracteres/postes';
import { ACCORD, COUPABLE, deplace, DISPUTE, FIGE, JEU, MESURE, MOI, partie, PERSONNE, RAYON, REMET, stepBoules, TOUCHE, VOIT, VOITURE, type Moi } from '@shared/comportements/caracteres/boulistes';
import { G, P, PHRASES } from '@shared/comportements/caracteres/textes';
import { makeProps, staticGap, STATICS } from '@shared/world';

const DT = 1 / 60, N = 42;
const ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Où le joueur regarde jouer : à 7 m, hors du terrain. */
const BORD = { x: COCHONNET.x - 6, y: COCHONNET.y - 4 };

function banc() {
  const peds = makePeds(N), s = makeCaracteres(), e: Entree = { ...entreeVide(), x: BORD.x, y: BORD.y }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const a = s.c[TIREUR], b2 = s.c[POINTEUR], pa = peds[RANGS[TIREUR]], pb = peds[RANGS[POINTEUR]], q = partie(s), autre: Autre = { x: 0, y: 0, fast: false };
  const moi: Moi = { x: BORD.x, y: BORD.y, h: 0, vx: 0, vy: 0, frappe: false }, autos = [makeCar(0, 0, 0)];
  // les autres promeneurs, au loin : l'allée est dans une zone de promenade, un passant qui touche le cochonnet le pousserait
  peds.forEach((p, i) => { if (!RANGS.includes(i)) { p.st.x = p.tx = -70; p.st.y = p.ty = 40; p.wait = 1e9; p.zone = 2; } });
  const dit: { t: number; qui: number; id: number }[] = [], gestes: number[] = [], phases: number[] = [], avant = [-1, -1];
  const b = {
    peds, s, e, a, b: b2, pa, pb, q, moi, autos, dit, gestes, phases,
    pas(): void {
      e.x = moi.x; e.y = moi.y; go.fill(null); stepCaracteres(s, peds, N, go, e, DT); stepBoules(s, peds, N, moi, autos, DT);
      autre.x = moi.x; autre.y = moi.y; autre.vx = moi.vx; autre.vy = moi.vy; stepPeds(peds, [autre], DT, go, props, N);
      [a, b2].forEach((c, k) => { if (c.phrase >= 0 && c.phrase !== avant[k]) dit.push({ t: s.t, qui: k, id: c.phrase }); avant[k] = c.phrase; if (!gestes.includes(c.geste)) gestes.push(c.geste); });
      // « jamais les deux à la fois »
      expect(a.phrase >= 0 && b2.phrase >= 0).toBe(false);
      if (phases[phases.length - 1] !== q.ph) phases.push(q.ph);
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    va(x: number, y: number): void { moi.x = x; moi.y = y; moi.vx = moi.vy = 0; },
    attend(ok: () => boolean, max: number): number { let t = 0; while (!ok()) { if (t > max) throw new Error(`rien au bout de ${max} s (phase ${q.ph}, étape ${q.et})`); b.pas(); t += DT; } return t; },
    /** Traverse le cochonnet d'ouest en est à `v` m/s, puis revient à sa place. */
    traverse(v = 1.5): void { b.va(q.x - 1, q.y); for (let x = q.x - 1; x < q.x + 0.2; x += v * DT) { moi.x = x; moi.vx = v; b.pas(); } b.va(BORD.x, BORD.y); },
    /** Le cochonnet est de nouveau à sa place et la partie reprend. */
    reprend(): void { b.attend(() => q.ph === JEU && !deplace(q), 60); },
  };
  return b;
}
const lance = () => { const b = banc(); b.run(3); return b; };

describe('la partie', () => {
  it('va toute seule : on pointe, on tire, on s\'accroupit, on mesure, on n\'est pas d\'accord, on recommence', () => {
    const b = banc(); let vol = 0, sol = 0;
    b.run(120, () => { for (const o of b.q.boules) if (o.la) { vol = Math.max(vol, o.z); sol = Math.max(sol, Math.hypot(o.x - COCHONNET.x, o.y - COCHONNET.y) * +(o.z === 0 && o.t >= 1)); } });
    for (const g of [G.POINTE, G.TIRE, G.ACCROUPI, G.MESURE]) expect(b.gestes).toContain(g);
    expect(b.q.manche).toBeGreaterThanOrEqual(3); expect(vol).toBeGreaterThan(1); expect(sol).toBeGreaterThan(0.1); expect(sol).toBeLessThanOrEqual(RAYON);
    expect(new Set(b.dit.map(d => PHRASES[d.id].texte))).toEqual(new Set(['Elle est bonne.', 'Elle est pas bonne.']));
    for (let k = 1; k < b.dit.length; k++) if (b.dit[k].qui === b.dit[k - 1].qui) expect(b.dit[k].t - b.dit[k - 1].t).toBeGreaterThanOrEqual(8);
    for (const d of b.dit.filter(d => d.qui === 0)) expect(b.dit.some(o => o.qui === 1 && Math.abs(o.t - d.t) < 12)).toBe(true);
  });
  it('au-delà de 30 m, rien n\'est calculé : ni geste, ni boule, ni cochonnet poussé', () => {
    const b = banc(); b.va(0, -500); b.run(60); expect(b.q.boules.some(o => o.la)).toBe(false); expect(b.gestes).toEqual([G.REPOS]);
    b.q.vx = 1; b.run(1); expect(b.q.x).toBe(COCHONNET.x);
  });
  it('les mêmes entrées donnent le même monde', () => {
    const joue = () => { const b = lance(); b.traverse(); b.run(20); return JSON.stringify([b.s, b.q, b.pa.st, b.pb.st, b.dit]); };
    expect(joue()).toBe(joue());
  });
});

describe('qui pousse le cochonnet', () => {
  const pousseurs: [string, number, (b: ReturnType<typeof banc>) => void][] = [
    ['le joueur au pas', MOI, b => b.traverse(1.5)],
    ['le joueur en courant', MOI, b => b.traverse(6)],
    ['un coup de pied à 70 cm', MOI, b => { b.va(b.q.x - 0.7, b.q.y); b.moi.frappe = true; b.run(0.2); b.moi.frappe = false; }],
    ['une voiture', VOITURE, b => { const c = b.autos[0]; Object.assign(c, { x: b.q.x - 3, y: b.q.y, h: 0, vx: 4, vy: 0 }); b.run(0.4, () => { c.x += 4 * DT; }); Object.assign(c, { x: 0, y: 0, vx: 0 }); }],
  ];
  for (const [nom, qui, pousse] of pousseurs) it(`${nom} : il roule, ils se figent, regardent le cochonnet puis le coupable, le remettent`, () => {
    const b = lance(); b.phases.length = 0; pousse(b); expect(b.q.ph).toBe(FIGE); expect(b.q.qui).toBe(qui); expect(b.a.temps).toBe(1); expect(b.b.temps).toBe(1);
    expect(deplace(b.q)).toBe(true); const x = b.pa.st.x, y = b.pa.st.y;
    b.attend(() => b.q.ph === VOIT, 5); b.run(1.2); expect(b.a.geste).toBe(G.FIGE); expect(Math.hypot(b.pa.st.x - x, b.pa.st.y - y)).toBeLessThan(0.3);
    for (const p of [b.pa, b.pb]) expect(ecart(p.st.h, Math.atan2(b.q.y - p.st.y, b.q.x - p.st.x))).toBeLessThan(0.3);
    b.attend(() => b.q.ph === COUPABLE, 3); b.run(1.5);
    for (const p of [b.pa, b.pb]) expect(ecart(p.st.h, Math.atan2(b.q.qy - p.st.y, b.q.qx - p.st.x))).toBeLessThan(0.3);
    let porte = -1, haut = 0; b.attend(() => { porte = Math.max(porte, b.q.porte); haut = Math.max(haut, b.q.z); return b.q.ph === REMET && b.q.et === 2; }, 30);
    expect(porte).toBeGreaterThanOrEqual(0); expect(haut).toBeGreaterThan(0.5); expect(deplace(b.q)).toBe(false);
    b.reprend(); expect(b.q.z).toBe(0);
    // il l'a mesuré, puis décalé d'un rien
    const d = Math.hypot(b.q.x - COCHONNET.x, b.q.y - COCHONNET.y); expect(d).toBeGreaterThan(0.01); expect(d).toBeLessThan(0.05);
  });
  it('un promeneur le pousse aussi, mais ce n\'est pas une gêne : la partie continue, puis le remet en place (B1233)', () => {
    const b = lance(); b.phases.length = 0; const st = b.peds[20].st; st.x = b.q.x - 0.3; st.y = b.q.y; st.vx = 1.3; b.peds[20].wait = 9; b.pas(); st.x = 0;
    expect(b.q.ph).toBe(JEU); expect(b.q.qui).toBe(PERSONNE); expect(deplace(b.q)).toBe(true); expect(b.a.temps).toBe(0); expect(b.b.temps).toBe(0);
    b.attend(() => b.q.ph === REMET, 40); b.reprend(); expect(b.phases).not.toContain(FIGE); expect(b.a.temps).toBe(0);
  });
  it('à côté, personne ne bronche : un corps à 45 cm, une voiture à 1,5 m, un joueur planté dessus sans bouger', () => {
    const b = lance(); b.va(b.q.x - TOUCHE - 0.05, b.q.y - 1); b.moi.vy = 1.5; for (let n = 0; n < 80; n++) { b.moi.y += 1.5 * DT; b.pas(); }
    Object.assign(b.autos[0], { x: b.q.x, y: b.q.y - 1.5, h: 0, vx: 4 }); b.run(0.3); Object.assign(b.autos[0], { x: 0, y: 0, vx: 0 });
    expect(deplace(b.q)).toBe(false);
    b.va(b.q.x - 0.2, b.q.y); b.run(1); expect(Math.hypot(b.q.x - b.moi.x, b.q.y - b.moi.y)).toBeGreaterThan(TOUCHE - 1e-6); expect(b.a.temps).toBe(0);
  });
  it('le mur arrête le cochonnet, et le terrain ne le laisse pas partir', () => {
    const b = lance(); for (let k = 0; k < 40; k++) { b.va(b.q.x - 0.3, b.q.y); b.moi.vx = 6; b.pas(); expect(Math.hypot(b.q.x - COCHONNET.x, b.q.y - COCHONNET.y)).toBeLessThanOrEqual(RAYON); for (const o of STATICS) expect(staticGap(o, b.q.x, b.q.y)).toBeGreaterThanOrEqual(0.03); }
    expect(b.q.x - COCHONNET.x).toBeGreaterThan(1);
  });
  it('un joueur planté dessus : ils renoncent, le regardent de nouveau, et le remettent quand il s\'en va', () => {
    const b = lance(); b.traverse(); b.attend(() => b.q.ph === REMET, 10); b.va(b.q.x, b.q.y); b.phases.length = 0; b.run(30);
    expect(b.phases).toContain(COUPABLE); expect(b.a.temps).toBe(1); b.va(BORD.x, BORD.y); b.reprend();
  });
  it('troisième fois : épaule contre épaule, bras croisés, face à vous, « Là, elle était bonne. », puis la dispute', () => {
    const b = lance();
    for (let k = 1; k <= 3; k++) { b.traverse(); expect(b.a.temps).toBe(k); if (k < 3) { b.reprend(); b.run(4); expect(b.phases).not.toContain(ACCORD); } }
    b.attend(() => b.q.ph === ACCORD, 15); b.attend(() => b.dit[b.dit.length - 1]?.id === P.ETAIT_BONNE, 14);
    const d = Math.hypot(b.pa.st.x - b.pb.st.x, b.pa.st.y - b.pb.st.y); expect(d).toBeGreaterThan(0.5); expect(d).toBeLessThan(1.1);
    b.run(1);
    for (const [c, p] of [[b.a, b.pa], [b.b, b.pb]] as const) { expect(c.geste).toBe(G.BRAS_CROISES); expect(ecart(p.st.h, Math.atan2(b.moi.y - p.st.y, b.moi.x - p.st.x))).toBeLessThan(0.3); }
    b.attend(() => b.q.ph === DISPUTE, 25); const n = b.dit.length; b.attend(() => b.q.ph === REMET, 15);
    expect(b.dit.slice(n).map(d => d.id).sort()).toEqual([P.BONNE, P.PAS_BONNE]); b.reprend();
    // calmés deux minutes : on pousse, ils ne se figent plus, mais le remettent en fin de manche
    b.run(3); b.phases.length = 0; b.traverse(); expect(deplace(b.q)).toBe(true); b.run(40); expect(b.phases).not.toContain(FIGE); expect(deplace(b.q)).toBe(false);
    b.run(90); expect(b.a.temps).toBe(0); b.reprend(); b.traverse(); expect(b.q.ph).toBe(FIGE);
  });
  it('un incident puis deux minutes : tout est oublié', () => {
    const b = lance(); b.traverse(); b.reprend(); b.run(85); expect(b.a.temps).toBe(1); b.run(25); expect(b.a.temps).toBe(0); expect(b.b.temps).toBe(0);
  });
  it('un câlin désarme les deux : l\'incident est abandonné', () => {
    const b = lance(); b.traverse(); b.run(0.5); lullBody(b.pa); b.pas(); b.attend(() => b.pa.lull <= 0, 10); b.run(3);
    expect(b.a.temps).toBe(0); expect(b.b.temps).toBe(0); expect([JEU, MESURE]).toContain(b.q.ph);
  });
  it('leur place perdue en route et retrouvée : la partie et la mémoire reprennent', () => {
    const b = lance(); b.traverse(); b.attend(() => b.q.porte === POINTEUR, 20);
    b.a.rang = b.b.rang = -1; const pt = b.q.pt; b.run(5); expect(b.q.pt).toBe(pt);
    b.a.rang = RANGS[TIREUR]; b.b.rang = RANGS[POINTEUR]; expect(b.a.temps).toBe(1); b.reprend();
  });
  const coups: [string, (b: ReturnType<typeof banc>) => void][] = [
    ['un coup de poing', b => { b.pb.stag = 0.6; b.pb.st.vx = 3; }],
    ['une voiture', b => knockPed(b.pb, -6, -5)],
    ['un plaquage', b => { b.pb.duo = 1; b.run(duoTime(2, 99)); b.pb.duo = 0; b.pb.down = 1.2; b.pb.tilt = 1.5; }],
  ];
  for (const [nom, frappe] of coups) for (const quand of ['jeu', 'mesure', 'porte'] as const) it(`${nom} sur le pointeur pendant : ${quand}. Il lâche, se relève et la partie reprend`, () => {
    const b = lance();
    if (quand === 'mesure') b.attend(() => b.q.ph === MESURE && b.b.geste === G.ACCROUPI, 30);
    if (quand === 'porte') { b.traverse(); b.attend(() => b.q.porte === POINTEUR, 20); }
    const manche = b.q.manche; frappe(b); b.pas(); expect(b.b.phrase).toBe(-1); expect(b.q.porte).toBe(-1); expect(b.q.z).toBe(0);
    b.attend(() => b.q.manche > manche && b.q.ph === JEU && !deplace(b.q), 90); expect(b.pb.down).toBe(0);
  });
});
