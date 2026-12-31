// Le voiturier du palace (T860a) : ce qu'il fait selon ce qu'on amène, sur les vrais promeneurs, leur vrai pas, le vrai décor et une
// vraie carrosserie (la voiture du joueur arrête les corps).
import { describe, expect, it } from 'vitest';
import { CAR_OFF, CAR_R, makeCar } from '@shared/car';
import { duoTime } from '@shared/duo';
import { lullBody } from '@shared/hug';
import { BODY_R, knockPed, makePeds, stepPeds, type Autre, type PedGo } from '@shared/peds';
import { CALME, type Entree, entreeVide, makeCaracteres, V_COURSE, V_MOTO, V_PIED, V_TROTT, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { POSTES, poser, RANGS, VOITURIER } from '@shared/comportements/caracteres/postes';
import { APAISE, APPROCHE, ARRET, GESTE, RAYON, RAYON_PIED, SORTIE, SUITE, VEILLE } from '@shared/comportements/caracteres/voiturier';
import { G, PHRASES } from '@shared/comportements/caracteres/textes';
import { makeProps, staticGap, STATICS, type StaticShape } from '@shared/world';

const DT = 1 / 60, N = 42, W = POSTES[VOITURIER];
/** Arrêtée sur la chaussée devant lui, cap à l'est. */
const ICI = { x: W.x + 1, y: W.y - 5 };

function banc() {
  const peds = makePeds(N), s = makeCaracteres(), e: Entree = { ...entreeVide(), x: W.x + 40, y: ICI.y }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const dit: { t: number; id: number }[] = [], gestes: number[] = [];
  const c = s.c[VOITURIER], p = peds[RANGS[VOITURIER]], moi: Autre = { x: 0, y: 0, fast: false }, auto = makeCar(0, 0, 0);
  let avant = -1;
  const b = {
    peds, s, e, c, p, dit, gestes,
    /** Distance du centre de son corps à la carrosserie (les deux ronds) : négative, il est dedans. */
    jeu: 9,
    pas(): void {
      go.fill(null); stepCaracteres(s, peds, N, go, e, DT);
      const roule = e.vehicule !== V_PIED && e.vehicule !== V_TROTT;
      moi.x = e.x; moi.y = e.y; moi.fast = roule && e.v > 2; Object.assign(auto, { x: e.x, y: e.y, h: e.h });
      stepPeds(peds, roule ? [] : [moi], DT, go, props, N, roule ? [auto] : []);
      if (roule) for (const o of [CAR_OFF, -CAR_OFF]) b.jeu = Math.min(b.jeu, Math.hypot(p.st.x - e.x - Math.cos(e.h) * o, p.st.y - e.y - Math.sin(e.h) * o) - CAR_R - BODY_R);
      if (c.phrase >= 0 && (c.phrase !== avant || c.tp === 0)) dit.push({ t: s.t, id: c.phrase }); avant = c.phrase;
      if (gestes[gestes.length - 1] !== c.geste) gestes.push(c.geste);
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    attend(ok: () => boolean, max: number): number { let t = 0; while (!ok()) { if (t > max) throw new Error(`rien au bout de ${max} s (étape ${c.e})`); b.pas(); t += DT; } return t; },
    textes: () => dit.map(d => PHRASES[d.id].texte),
    /** Arrive de l'est à 6 m/s et s'arrête à `x, y`. */
    arrive(vehicule: number, voiture = 0, chocs = 0, x = ICI.x, y = ICI.y): void {
      Object.assign(e, { vehicule, voiture: vehicule === V_PIED || vehicule === V_TROTT ? -1 : voiture, chocs, h: Math.PI, v: 6, x: x + 30, y });
      while (e.x > x) { b.pas(); e.x = Math.max(x, e.x - 6 * DT); }
      e.v = 0; b.jeu = 9;
    },
    repart(): void { e.v = 6; for (let k = 0; k < 300; k++) { e.x -= 6 * DT; b.pas(); } e.v = 0; },
    /** La venue entière : arrêt, réaction, retour au poste. */
    venue(vehicule: number, voiture = 0, chocs = 0): number[] { const n = gestes.length; b.arrive(vehicule, voiture, chocs); b.run(16); const g = gestes.slice(n); b.repart(); return g; },
  };
  return b;
}
const chezLui = (b: ReturnType<typeof banc>) => Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y);

describe('seul', () => {
  it('il se tient droit, redresse un tapis, siffle dans le vide, sans un mot', () => {
    const b = banc(); b.e.x = W.x; b.e.y = W.y - 25; b.e.v = 6; b.run(90);
    for (const g of [G.DROIT, G.TAPIS, G.SIFFLET]) expect(b.gestes).toContain(g);
    // redresser le tapis prend trois secondes, pas une image
    let tapis = 0; b.run(90, () => { if (b.c.geste === G.TAPIS) tapis += DT; else if (tapis > 0) { expect(tapis).toBeGreaterThan(2.5); tapis = -1e9; } });
    expect(b.dit).toEqual([]);
  });
});

describe('ce qu\'il juge', () => {
  it('course intacte : sifflet, il vient à la portière sans traverser la tôle, courbette, « Monsieur dame. »', () => {
    const b = banc(); b.arrive(V_COURSE, 2);
    b.attend(() => b.c.geste === G.COURBETTE, 8);
    // à la portière : à côté de la tôle, à sa place, pas au bout du capot
    expect(Math.abs(b.p.st.y - ICI.y)).toBeGreaterThan(1.55); expect(Math.abs(b.p.st.y - ICI.y)).toBeLessThan(1.9);
    b.attend(() => b.c.geste === G.PORTIERE, 4);
    expect(b.gestes.filter(g => [G.SIFFLET, G.COURBETTE, G.PORTIERE].includes(g as 36)).slice(-3)).toEqual([G.SIFFLET, G.COURBETTE, G.PORTIERE]);
    expect(Math.hypot(b.p.st.x - ICI.x, b.p.st.y - ICI.y)).toBeLessThan(2.2); b.run(10);
    expect(b.textes()).toEqual(['Monsieur dame.']); expect(b.jeu).toBeGreaterThan(-0.02); expect(chezLui(b)).toBeLessThan(0.5);
  });
  it('ordinaire intacte : demi-courbette de son poste, la même à chaque fois, sans un mot', () => {
    const b = banc();
    for (const rang of [0, 1, 3]) { const g = b.venue(V_VOITURE, rang); expect(g).toContain(G.DEMI); expect(g).not.toContain(G.COURBETTE); expect(g).not.toContain(G.PORTIERE); }
    expect(b.dit).toEqual([]); expect(b.jeu).toBeGreaterThan(-0.02);
  });
  it('cabossée : doigt ganté, mouchoir, « Derrière. Tout au fond. » ; une course cabossée aussi', () => {
    for (const sorte of [V_VOITURE, V_COURSE, V_MOTO]) {
      const b = banc(), g = b.venue(sorte, 2, 0.125);
      expect(g.indexOf(G.DOIGT_GANT)).toBeGreaterThanOrEqual(0); expect(g.indexOf(G.MOUCHOIR)).toBeGreaterThan(g.indexOf(G.DOIGT_GANT));
      expect(g).not.toContain(G.COURBETTE); expect(b.textes()).toEqual(['Derrière. Tout au fond.']); expect(b.jeu).toBeGreaterThan(-0.02);
    }
  });
  it('la même épave trois fois : chapeau bas, sans un mot, puis deux minutes de calme', () => {
    const b = banc(); expect(b.venue(V_VOITURE, 1, 2)).not.toContain(G.CHAPEAU); b.run(9); expect(b.venue(V_VOITURE, 1, 2)).not.toContain(G.CHAPEAU);
    b.run(9); const n = b.dit.length, g = b.venue(V_VOITURE, 1, 2); expect(g).toContain(G.CHAPEAU); expect(g).not.toContain(G.DOIGT_GANT); expect(b.dit.length).toBe(n);
    expect(b.c.e).toBe(APAISE); expect(b.venue(V_COURSE, 2).filter(x => x !== G.DROIT)).toEqual([]);
    b.run(CALME); expect(b.venue(V_VOITURE, 1, 2)).toContain(G.DOIGT_GANT);
  });
  it('une autre épave ne compte pas, et deux minutes effacent tout', () => {
    const b = banc(); for (const rang of [0, 1, 0, 1]) expect(b.venue(V_VOITURE, rang, 2)).not.toContain(G.CHAPEAU);
    const d = banc(); d.venue(V_VOITURE, 1, 2); d.venue(V_VOITURE, 1, 2); d.run(CALME); expect(d.venue(V_VOITURE, 1, 2)).not.toContain(G.CHAPEAU);
  });
  it('trottinette et deux-roues : il vient les prendre à deux doigts', () => {
    for (const sorte of [V_TROTT, V_MOTO]) {
      const b = banc(), g = b.venue(sorte, 3); expect(g).toContain(G.DEUX_DOIGTS); expect(g).not.toContain(G.DEMI); expect(b.dit).toEqual([]);
    }
  });
  it('à pied : les chaussures, vous, les chaussures, « Livraison ? »', () => {
    const b = banc(); b.arrive(V_PIED, -1, 0, W.x, W.y - 2.5); b.run(10);
    const l = b.gestes.slice(b.gestes.indexOf(G.CHAUSSURES)); expect(l.slice(0, 3)).toEqual([G.CHAUSSURES, G.DROIT, G.CHAUSSURES]);
    expect(b.textes()).toEqual(['Livraison ?']); expect(chezLui(b)).toBeLessThan(0.3);
    // une seule fois tant qu'on reste
    const n = b.gestes.length; b.run(3); expect(b.gestes.slice(n)).not.toContain(G.CHAUSSURES);
  });
  it('une seconde venue à pied, une minute plus tard : « Livraison ? » de nouveau', () => {
    const b = banc(); b.arrive(V_PIED, -1, 0, W.x, W.y - 2.5); b.run(10); b.e.y = W.y - 25; b.run(60);
    b.arrive(V_PIED, -1, 0, W.x, W.y - 2.5); b.run(10); expect(b.textes()).toEqual(['Livraison ?', 'Livraison ?']);
  });
  it('passer sans s\'arrêter, ou s\'arrêter un instant, n\'est pas arriver', () => {
    const b = banc(); Object.assign(b.e, { vehicule: V_COURSE, voiture: 2, x: W.x + 30, y: ICI.y, h: Math.PI, v: 6 });
    b.run(10, () => { b.e.x -= 6 * DT; expect(b.c.e).toBeLessThanOrEqual(VEILLE); });
    Object.assign(b.e, { x: ICI.x, v: 0 }); b.run(ARRET - 0.1); b.e.v = 3; b.run(0.1); b.e.v = 0; b.run(ARRET - 0.1); expect(b.c.e).toBe(VEILLE); b.run(0.2); expect(b.c.e).not.toBe(VEILLE);
  });
  it('les rayons, et pas de nouveau jugement à ±0,2 m de ses seuils', () => {
    for (const [sorte, r] of [[V_VOITURE, RAYON], [V_PIED, RAYON_PIED]]) {
      const dehors = banc(); dehors.arrive(sorte, 0, 0, W.x, W.y - r - 0.2); dehors.run(5); expect(dehors.c.e).toBe(VEILLE);
      const dedans = banc(); dedans.arrive(sorte, 0, 0, W.x, W.y - r + 0.2); dedans.run(1); expect(dedans.c.e).not.toBe(VEILLE);
    }
    const b = banc(); b.venue(V_VOITURE); b.arrive(V_VOITURE); b.run(8); let n = 0, avant = b.c.e;
    for (let k = 0; k < 400; k++) { b.e.y = W.y - SORTIE + (Math.floor(k / 60) % 2 ? 0.2 : -0.2); b.pas(); if (b.c.e !== avant) n++; avant = b.c.e; }
    expect(n).toBe(0);
  });
  it('les mêmes entrées donnent le même monde', () => {
    const joue = () => { const b = banc(); b.venue(V_COURSE, 2); b.venue(V_VOITURE, 1, 2); return JSON.stringify([b.s, b.p.st, b.dit, b.gestes]); };
    expect(joue()).toBe(joue());
  });
});

describe('elle repart', () => {
  for (const [quand, etape] of [['en chemin', APPROCHE], ['à la courbette', GESTE], ['portière ouverte', SUITE]]) it(`${quand} : il s'écarte en sifflant, ne reste pas dessous et rentre`, () => {
    const b = banc(); b.arrive(V_COURSE, 2); b.attend(() => b.c.e === etape, 12); b.run(0.3); b.jeu = 9; const n = b.gestes.length;
    let ecarte = 0; b.e.v = 6; for (let k = 0; k < 120; k++) { b.e.x -= 6 * DT; b.pas(); ecarte = Math.max(ecarte, Math.abs(b.p.st.y - ICI.y)); }
    // de la portière, il recule d'un pas de plus avant de rentrer
    if (etape !== APPROCHE) expect(ecarte).toBeGreaterThan(2.4);
    b.repart(); expect(b.gestes.slice(n)).toContain(G.SIFFLET); expect(b.jeu).toBeGreaterThan(-0.02); b.run(12);
    expect(b.p.down).toBe(0); expect(b.c.e).toBe(VEILLE); expect(chezLui(b)).toBeLessThan(0.5);
  });
  it('à pied, on s\'en va en plein jugement : il n\'insiste pas', () => {
    const b = banc(); b.arrive(V_PIED, -1, 0, W.x, W.y - 2.5); b.attend(() => b.c.geste === G.CHAUSSURES, 3);
    b.e.x = W.x + 8; b.run(0.5); expect(b.c.e).toBe(VEILLE); b.run(4); expect(b.textes()).toEqual([]);
  });
  it('le conducteur descendu, la voiture reste : il finit sa courbette', () => {
    const b = banc(); b.arrive(V_COURSE, 2); b.attend(() => b.c.e === APPROCHE, 5); Object.assign(b.e, { vehicule: V_PIED, voiture: -1, x: ICI.x, y: ICI.y - 2 });
    b.attend(() => b.c.geste === G.PORTIERE, 12);
  });
  it('pas la place d\'approcher : il renonce ou juge de loin, en moins de 20 s, et ne traverse rien', () => {
    // un mur de bornes de chaque côté de la voiture
    const murs: StaticShape[] = [];
    for (const dy of [2, -2]) for (let k = -8; k <= 8; k++) murs.push({ kind: 'circle', x: ICI.x + k * 0.5, y: ICI.y + dy, r: 0.4, tag: 'essai' });
    STATICS.push(...murs);
    try {
      const b = banc(); b.arrive(V_VOITURE, 0, 1); let mini = 9;
      b.attend(() => b.c.e !== VEILLE, 3); b.attend(() => { mini = Math.min(mini, ...murs.map(m => staticGap(m, b.p.st.x, b.p.st.y))); return b.c.e === VEILLE; }, 20);
      expect(mini).toBeGreaterThan(0.3); b.run(15); expect(chezLui(b)).toBeLessThan(0.6);
    } finally { STATICS.splice(STATICS.length - murs.length, murs.length); }
  });
});

describe('interrompu', () => {
  const coups: [string, (b: ReturnType<typeof banc>) => void][] = [
    ['un câlin', b => lullBody(b.p)],
    ['un coup de poing', b => { b.p.stag = 0.6; b.p.st.vx = 3; }],
    ['une voiture', b => knockPed(b.p, 6, 5)],
    ['un plaquage', b => { b.p.duo = 1; b.run(duoTime(2, 99)); b.p.duo = 0; b.p.down = 1.2; b.p.tilt = 1.5; }],
  ];
  for (const [nom, frappe] of coups) for (const [quand, etape] of [['en chemin', APPROCHE], ['au geste', GESTE]]) it(`${nom} ${quand} : il se tait, puis rentre à son poste`, () => {
    const b = banc(); b.arrive(V_VOITURE, 0, 1); b.attend(() => b.c.e === etape, 12); b.run(0.3); const avant = b.gestes.filter(g => g === G.DOIGT_GANT).length; frappe(b); b.pas(); expect(b.c.phrase).toBe(-1); expect(b.c.geste).toBe(G.REPOS);
    b.run(35, () => { expect(b.p.lg.dur).toBe(0); });
    expect(b.c.e).toBe(VEILLE); expect(chezLui(b)).toBeLessThan(0.6);
    // raide après le câlin, et il ne rejuge pas qui n'est pas reparti
    if (nom === 'un câlin') { expect(b.gestes).toContain(G.RAIDE); expect(b.gestes.filter(g => g === G.DOIGT_GANT).length).toBe(avant); }
  });
  it('place perdue en chemin, puis retrouvée : rien ne reste en plan', () => {
    const b = banc(); b.arrive(V_COURSE, 2); b.attend(() => b.c.e === APPROCHE, 5); b.run(0.5); const rang = b.c.rang;
    b.c.rang = -1; b.repart(); b.run(20); b.c.rang = rang; poser(b.p, W); b.c.bx = W.x; b.c.by = W.y; b.c.marche = false; b.e.x = W.x + 20;
    b.run(12); expect(b.c.e).toBe(VEILLE); expect(chezLui(b)).toBeLessThan(0.5);
  });
});
