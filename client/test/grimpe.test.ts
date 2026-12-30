import { staticGap } from '@shared/world';
/// <reference types="vite/client" />
// T56b : les piétons et les amis franchissent les obstacles ; le geste d'un autre joueur relu depuis son message.
import { describe, expect, it } from 'vitest';
import { entreeVide, makeCaracteres } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { POSTES } from '@shared/comportements/caracteres/postes';
import { ageGrimpe, APPUI, AUCUN, elanGrimpe, GRIMPER, lireGrimpe, makeGrimpe, msgGrimpe, PROFILS, stepEscalade, type Entour } from '../../shared/escalade';
import { conduitGrimpe, enHauteur, makeGrimpeurs, type Grimpeurs } from '../../shared/comportements/grimpe';
import { ordreLaHaut } from '../../shared/comportements/ami';
import { chase, flee, grimpant, makeMind, A_HUG, A_PUNCH, NPC_WALK } from '../../shared/comportements/esprit';
import { knockPed, makePeds, stepPeds, type Ped, type PedGo } from '../../shared/peds';
import { makeProps, PED_ZONES, PK, STATICS, WORLD, type Prop } from '../../shared/world';
import { makeCar, type CarState } from '../../shared/car';
import { STAGE } from '../../shared/concert';
import { stepWalker, WALKER_R } from '../../shared/walker';
import * as det from '../../shared/maths';

const DT = 1 / 60;
const entour = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const cours = (dx: number, dy: number, grimpe = true): PedGo => ({ dx, dy, speed: 3.6, grimpe });
function seul(x: number, y: number): { peds: Ped[]; G: Grimpeurs } {
  const peds = makePeds(1); Object.assign(peds[0].st, { x, y, h: 0, vx: 0, vy: 0 }); peds[0].wait = 0;
  return { peds, G: makeGrimpeurs(1, entour()) };
}
function va(a: { peds: Ped[]; G?: Grimpeurs }, go: PedGo | null, s: number, chaque?: () => void): void {
  for (let i = 0; i < Math.round(s / DT); i++) { stepPeds(a.peds, [], DT, [go], undefined, 1, [], a.G); chaque?.(); }
}
const heras = () => seul(102.8, 90);

describe('piétons et escalade', () => {
  it('seuls la fuite en courant et la poursuite pour frapper donnent le droit de grimper', () => {
    const m = makeMind(1);
    expect(grimpant(m)).toBe(false);
    flee(m, 1, 0); expect(grimpant(m)).toBe(true);
    flee(m, 1, 0, NPC_WALK); expect(grimpant(m)).toBe(false);
    chase(m, A_PUNCH, 3); expect(grimpant(m)).toBe(true);
    chase(m, A_HUG, 3); expect(grimpant(m)).toBe(false);
  });
  it('en fuite, il passe la ligne Heras ; calme, ou sans l’escalade, il bute dessus', () => {
    const a = heras(); let haut = 0;
    va(a, cours(1, 0), 3, () => { haut = Math.max(haut, a.peds[0].fly.alt); });
    expect(a.peds[0].st.x).toBeGreaterThan(105);
    expect(haut).toBeGreaterThan(1.9);
    expect(a.peds[0].fly.alt).toBe(0);
    const calme = heras(); va(calme, cours(1, 0, false), 3);
    expect(calme.peds[0].st.x).toBeLessThan(104.3);
    const sans = { peds: heras().peds }; va(sans, cours(1, 0), 3);
    expect(sans.peds[0].st.x).toBeLessThan(104.3);
  });
  it('calme mais de l’autre côté de ce qu’il a franchi, il repasse pour rentrer dans sa zone', () => {
    const a = heras(); va(a, cours(1, 0), 1.5);
    expect(a.G.passe[0]).toBe(true);
    const p = a.peds[0]; p.tx = 100; p.ty = 90; a.G.x[0] = p.st.x;
    const dehors = () => { const z = PED_ZONES[p.zone]; return p.st.x < z[0] - 0.5 || p.st.x > z[1] + 0.5 || p.st.y < z[2] - 0.5 || p.st.y > z[3] + 0.5; };
    expect(dehors()).toBe(true);
    va(a, null, 3);
    expect(p.st.x).toBeLessThan(103);
  });
  it('monté sur la scène en fuyant, il n’y reste pas, même sans consigne', () => {
    const a = seul(STAGE.x - STAGE.hw - 2, STAGE.y); let haut = 0;
    va(a, cours(1, 0), 1.4, () => { haut = Math.max(haut, a.peds[0].fly.alt); });
    expect(haut).toBeCloseTo(STAGE.z, 2);
    va(a, null, 14);
    expect(a.peds[0].z + a.peds[0].fly.alt).toBe(0);
    expect(a.G.g[0].mv).toBe(AUCUN);
  });
  it('un ami monte me rejoindre, attend à côté de moi, puis redescend avec moi', () => {
    const a = seul(STAGE.x - STAGE.hw - 2, STAGE.y), p = a.peds[0];
    const moi = { x: STAGE.x - 1, y: STAGE.y, h: 0, v: 0, car: false, z: STAGE.z };
    const suit = (s: number) => { for (let i = 0; i < s / DT; i++) va(a, p.fly.alt > 0 ? ordreLaHaut(p.st, p.fly.alt, moi) : cours(moi.x > p.st.x ? 1 : -1, 0), DT); };
    suit(12);
    expect(p.fly.alt).toBeCloseTo(STAGE.z, 2);
    expect(Math.abs(p.st.x - moi.x)).toBeLessThan(1.7);
    moi.x = STAGE.x - STAGE.hw - 4; moi.z = 0;
    suit(4);
    expect(p.fly.alt).toBe(0);
    expect(p.st.x).toBeLessThan(STAGE.x - STAGE.hw);
  });
  it('renversé en plein geste : le geste cesse, il retombe hors de l’obstacle', () => {
    const a = heras(), p = a.peds[0]; let n = 0;
    while (a.G.g[0].mv === AUCUN && n++ < 200) va(a, cours(1, 0), DT);
    expect([APPUI, GRIMPER]).toContain(a.G.g[0].mv);
    va(a, cours(1, 0), 0.3);
    knockPed(p, 2, 0); va(a, null, 0.05);
    expect(a.G.g[0].mv).toBe(AUCUN);
    expect(p.fly.alt).toBe(0);
    // sa hauteur est devenue une chute : il descend, il ne reste pas en l'air
    va(a, null, 7);
    expect(p.z + p.fly.alt).toBe(0);
    expect(p.down).toBe(0); expect(p.z).toBe(0);
    expect(enHauteur(a.G, 0, p)).toBe(false);
    expect(conduitGrimpe(a.G, 0, p, null, DT)).toBe(false);
  });
});

describe('T147 : mêmes règles pour un promeneur', () => {
  // Mesuré le 24 déc. : les cercles de la voiture arrêtent un promeneur à 0,65 m de l'emprise du capot, au-delà de NEZ (0,6 m) :
  // la règle du nez n'agit pas pour lui, il glisse autour du nez et monte de côté. Ce test passe aussi avec NEZ à 0.
  it('en fuite droit sur le nez d’une citadine, il finit sur le capot', () => {
    const st = makeCar(60, 40, 0), a = seul(63.6, 40); let haut = 0, loin = 9;
    // haut : le premier dessus où il se tient (le manche tenu mène ensuite au toit, puis derrière la voiture avant les 4 s depuis T246)
    a.G = makeGrimpeurs(1, entour({ voitures: [{ st, model: 1 }], cars: [st] }));
    for (let n = 0; n < 4 / DT; n++) {
      stepPeds(a.peds, [], DT, [cours(-1, 0)], undefined, 1, [st], a.G);
      if (!haut && a.peds[0].fly.alt === 0 && a.G.g[0].mv === AUCUN) loin = Math.min(loin, a.peds[0].st.x - 60 - PROFILS[1][0][1]);
      if (!haut && a.G.g[0].mv === AUCUN) haut = a.peds[0].fly.alt;
    }
    expect(loin).toBeGreaterThan(0.3);
    expect(haut).toBeCloseTo(PROFILS[1][0][2], 6);
  });
  it('ce qui prend le corps remet son compte à zéro : l’élan ne reste pas figé (titube, à terre, plaqué, au ballon, son propre geste)', () => {
    const pris: [string, (p: Ped) => void][] = [
      ['titube', p => { p.stag = 0.5; }], ['à terre', p => { p.down = 1; p.tilt = 1.5; }], ['plaqué à deux', p => { p.duo = 1; }],
      ['au ballon', p => { p.fly.ph = 1; }], ['son propre geste', p => { p.lock = 0.4; }], ['son pas vers une cible', p => { Object.assign(p.lg, { x0: p.st.x, y0: p.st.y, x1: p.st.x, y1: p.st.y, t: 0, dur: 0.3 }); }],
    ];
    for (const [nom, prend] of pris) {
      const a = heras(), g = a.G.g[0]; let n = 0;
      // il court sur la ligne Heras : le compte tourne, l'élan est demandé
      while (elanGrimpe(g) < 0.5 && n++ < 3 / DT) va(a, cours(1, 0), DT);
      expect(elanGrimpe(g), nom).toBeGreaterThanOrEqual(0.5);
      expect(g.mv).toBe(AUCUN);
      prend(a.peds[0]);
      va(a, cours(1, 0), DT);
      expect(g.pousse, nom).toBe(0);
      expect(elanGrimpe(g), nom).toBe(0);
    }
  });
});

describe('personne ne flotte après avoir quitté un dessus sans en tomber', () => {
  const hauteur = (p: Ped) => p.z + p.fly.alt;
  for (const [quoi, apres] of [
    ['la voiture repart au pas', (st: CarState) => { st.vx = st.vf = 1; }],
    ['la voiture devient une épave', (_: CarState, e: Entour) => { (e.voitures as (null)[])[0] = null; }],
  ] as const) it(quoi, () => {
    const st = makeCar(60, 40, 0), e = entour({ voitures: [{ st, model: 0 }], cars: [st] }), p = seul(60, 43).peds[0], G = makeGrimpeurs(1, e);
    const pas = (go: PedGo | null) => { st.x += st.vx * DT; stepPeds([p], [], DT, [go], undefined, 1, [st], G); };
    for (let n = 0; n < 600 && !(p.fly.alt > 1 && G.g[0].mv === AUCUN); n++) pas(cours(0, -1));
    expect(hauteur(p)).toBeGreaterThan(1);
    apres(st, e);
    for (let n = 0; n < 20 / DT; n++) pas(null);
    expect(hauteur(p)).toBe(0);
  });
  it('monté sur la scène par le nord puis laissé là (LASSE)', () => {
    const a = seul(STAGE.x, STAGE.y + STAGE.hh + 2);
    // T56c : monter sur la scène dure 0,93 s (0,55 avant)
    va(a, cours(0, -1), 1.6); expect(hauteur(a.peds[0])).toBeGreaterThan(1);
    va(a, null, 45);
    expect(hauteur(a.peds[0])).toBe(0);
  });
  it('un ami laissé sur la scène, sans plus de consigne', () => {
    const a = seul(STAGE.x - STAGE.hw - 2, STAGE.y), p = a.peds[0], moi = { x: STAGE.x - 1, y: STAGE.y, h: 0, v: 0, car: false, z: STAGE.z };
    for (let i = 0; i < 12 / DT; i++) va(a, p.fly.alt > 0 ? ordreLaHaut(p.st, p.fly.alt, moi) : cours(1, 0), DT);
    expect(hauteur(p)).toBeCloseTo(STAGE.z, 2);
    va(a, null, 20);
    expect(hauteur(p)).toBe(0);
  });
});

// Un calme qui rentre : passé par-dessus quelque chose (passe), hors de sa zone, sans consigne
function rentre(x: number, y: number, zone: number, o: Partial<Entour> = {}) {
  const p = seul(x, y).peds[0], z = PED_ZONES[zone], e = entour(o), G = makeGrimpeurs(1, e);
  p.zone = zone; p.tx = Math.max(z[0] + 1, Math.min(z[1] - 1, x)); p.ty = Math.max(z[2] + 1, Math.min(z[3] - 1, y)); G.passe[0] = true;
  let gestes = 0, haut = 0;
  const dedans = () => p.st.x > z[0] - 0.5 && p.st.x < z[1] + 0.5 && p.st.y > z[2] - 0.5 && p.st.y < z[3] + 0.5;
  for (let n = 0; n < 60 / DT && !dedans(); n++) {
    const avant = G.g[0].mv;
    stepPeds([p], [], DT, [null], e.props as Prop[], 1, [], G);
    if (G.g[0].mv !== AUCUN && avant === AUCUN) gestes++;
    haut = Math.max(haut, p.fly.alt);
  }
  return { dedans: dedans(), gestes, haut };
}
const barriere = (x: number, y: number): Prop => ({ kind: PK.VAUBAN, x, y, r: 0.1, l: 1.1, h: Math.PI / 2, down: false, dx: 0, dy: 0, t0: 0 });
describe('un calme qui rentre', () => {
  it('contourne une barrière seule au lieu de l’enjamber', () => {
    expect(rentre(54, 40, 1, { props: [barriere(55.5, 40)] })).toEqual({ dedans: true, gestes: 0, haut: 0 });
  });
  it('ne monte pas sur une voiture garée : il en fait le tour', () => {
    const r = rentre(50.1, 157.5, 9);
    expect(r.dedans).toBe(true);
    expect(r.haut).toBe(0);
  });
  it('collé à une voiture, il ne la grimpe pas ; en fuite, si', () => {
    for (const calme of [true, false]) {
      const st = makeCar(60, 40, 0), e = entour({ voitures: [{ st, model: 0 }], cars: [st] }), p = seul(60, 42.5).peds[0], g = makeGrimpe();
      g.calme = calme;
      let geste = false;
      for (let n = 0; n < 2 / DT; n++) geste = stepEscalade(g, p, 0, -1, { speed: 1.4, accel: 7 }, e, false, DT) || (stepWalker(p.st, 0, -1, { speed: 1.4, accel: 7 }, [st], DT), geste);
      expect(geste, `calme = ${calme}`).toBe(!calme);
    }
  });
  it('n’est pas enfermé derrière la ligne Heras : il la repasse', () => {
    for (const y of [70, 90, 110]) {
      const r = rentre(106.5, y, 1);
      expect(r.dedans, `y = ${y}`).toBe(true);
      expect(r.gestes, `y = ${y}`).toBeGreaterThan(0);
    }
  });
});

describe('réglages tenus', () => {
  // Compte les fois où la règle d'escalade regarde autour (elle lit le mobilier de l'entour)
  function compte(props: Prop[], allure = 3.6) {
    let n = 0;
    const e: Entour = { voitures: [], cars: [], gens: [], get props() { n++; return props; } };
    const p = seul(70, 40).peds[0], G = makeGrimpeurs(1, e);
    for (let i = 0; i < 3 / DT; i++) stepPeds([p], [], DT, [{ ...cours(1, 0), speed: allure }], props, 1, [], G);
    return n;
  }
  it('qui avance librement ne jette qu’un coup d’œil tous les huit pas (T246) ; au trot, rien', () => {
    expect(compte([])).toBeLessThanOrEqual(3 / DT / 8 + 1);
    expect(compte([], 3)).toBeLessThanOrEqual(1);
  });
  it('après un refus, elle se tait un moment', () => {
    const feu: Prop = { kind: PK.SIGNAL, x: 71.5, y: 40, r: 0.2, l: 0, h: 0, down: false, dx: 0, dy: 0, t0: 0 };
    const n = compte([feu]);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(30);
  });
  it('en plein geste, le mobilier ne repousse pas le corps', () => {
    const props = [barriere(72, 40)], p = seul(70, 40).peds[0], G = makeGrimpeurs(1, entour({ props }));
    let dessus = 0;
    for (let i = 0; i < 3 / DT; i++) { stepPeds([p], [], DT, [cours(1, 0)], props, 1, [], G); if (Math.abs(p.st.x - 72) < 0.3) dessus++; }
    expect(p.st.x).toBeGreaterThan(73);
    // le corps passe au-dessus du segment pas après pas ; repoussé, il serait rejeté à 0,46 m à chacun
    expect(dessus).toBeGreaterThan(3);
  });
});

// Le câblage dans le jeu, lu dans les sources (comme jeu-domaines.test.ts) : sans lui, tout ce qui précède reste vert
describe('l’escalade est branchée dans le jeu', () => {
  const lire = (p: Record<string, unknown>) => Object.values(p)[0] as string;
  const pas = lire(import.meta.glob('../src/jeu/pas.ts', { query: '?raw', import: 'default', eager: true }));
  const pnj = lire(import.meta.glob('../src/jeu/pnj.ts', { query: '?raw', import: 'default', eager: true }));
  it('le pas donne les grimpeurs aux promeneurs', () => {
    expect(pas).toMatch(/^\s*stepPeds\(.*\bgrimpeurs\);/m);
    expect(pas).toMatch(/^\s*majEntour\(/m);
  });
  it('fuite, poursuite et amis qui suivent ont le droit de grimper ; l’ami là-haut a sa consigne', () => {
    expect(pnj).toMatch(/return \{[^}]*speed: FOLLOW\.speed[^}]*grimpe: k < PED_AMB \}/);
    expect(pnj).toMatch(/return \{[^}]*NPC_GO\.speed[^}]*grimpe: k < PED_AMB && \(laHaut \|\| grimpant\(m\)\) \}/);
    expect(pnj).toMatch(/^\s*if \(f && laHaut && lead\) return ordreLaHaut\(/m);
    expect(pnj).toMatch(/laHaut = self\.fly\.ph === 0 && self\.fly\.alt > 0/);
  });
});

// Longue simulation : 36 promeneurs qui fuient dans des directions tirées au sort, puis se calment.
const enfonce = (x: number, y: number) => STATICS.some(o => staticGap(o, x, y) < WALKER_R - 0.08);
function longue(graine: number, escalade: boolean) {
  const N = 36, peds = makePeds(N, 77 + graine), props = makeProps(), G = escalade ? makeGrimpeurs(N, entour({ props, gens: peds.map(p => p.st) })) : undefined;
  let r = graine * 977 + 1; const tire = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
  const go: (PedGo | null)[] = new Array(N).fill(null);
  const tous = makeCaracteres(), seuls = entreeVide(); seuls.y = -1e3;
  let gestes = 0, hors = 0, long = 0; const avant = new Array(N).fill(AUCUN), duree = new Array(N).fill(0);
  // empreinte FNV-1a des positions et hauteurs, toutes les 10 s
  let trace = 2166136261; const octets = new Uint8Array(new Float64Array(1).buffer), nombre = new Float64Array(octets.buffer);
  const note = (v: number) => { nombre[0] = v; for (const o of octets) trace = Math.imul(trace ^ o, 16777619) >>> 0; };
  for (let n = 0; n < 300 / DT; n++) {
    if (n % 180 === 0) for (let i = 0; i < N; i++) { const a = tire() * 2 * Math.PI; go[i] = n < 120 / DT && tire() < 0.6 ? cours(det.cos(a), det.sin(a)) : null; }
    // les personnages tiennent leur poste, comme dans le jeu (T856a)
    stepCaracteres(tous, peds, N, go, seuls, DT, MUETS); stepPeds(peds, [], DT, go, props, N, [], G);
    if (n % 600 === 0) for (const p of peds) { note(p.st.x); note(p.st.y); note(p.z + p.fly.alt); }
    if (!G) continue;
    for (let i = 0; i < N; i++) {
      // T932 : un personnage de zone fermée est rangé hors du monde, il n'y est pas
      if (peds[i].absent) continue;
      const mv = G.g[i].mv; if (mv !== AUCUN && avant[i] === AUCUN) gestes++; avant[i] = mv;
      duree[i] = enHauteur(G, i, peds[i]) ? duree[i] + DT : 0; long = Math.max(long, duree[i]);
      if (Math.abs(peds[i].st.x) > WORLD.halfW || Math.abs(peds[i].st.y) > WORLD.halfH) hors++;
    }
  }
  const la = peds.filter(p => !p.absent), absents = N - la.length;
  const coinces = la.filter(p => enfonce(p.st.x, p.st.y)).length;
  const loin = la.filter(p => { const z = PED_ZONES[p.zone]; return p.st.x < z[0] - 1 || p.st.x > z[1] + 1 || p.st.y < z[2] - 1 || p.st.y > z[3] + 1; }).length;
  return { absents, gestes, hors, long, coinces, loin, trace: trace.toString(16), enLAir: G ? peds.filter((p, i) => !p.absent && (enHauteur(G, i, p) || p.z + p.fly.alt > 0)).length : 0 };
}
// réenregistrées avec T56c (durées de montée et courbes du saut en bas et du passage à deux mains)
// T123 : graines 1 et 2 réenregistrées pour deux nouveaux solides, les paquets de barrières Vauban rangées contre la clôture des
// Tuileries (`VAUBAN_PILES`, shared/world.ts ; classe « fin » de shared/escalade.ts).
//  - graine 1 : un promeneur en fuite en rencontre un (sonde : il vient à 0,42 m, son rayon) et le franchit. Sans les paquets,
//    l'ancienne trace 'dd68a14b' revient ; les cinq mâts de projecteurs seuls ne changent aucune trace.
//  - graine 2 : personne n'approche un paquet (sonde : 3,28 m au plus près). Sa trace ne change que parce qu'elle dépend des
//    simulations lancées avant elle dans le processus : `flane` tire dans un compteur de module (`seedCounter`,
//    shared/comportements/groupe.ts, B324). Lancée seule (`-t "graine 2"`), elle donne '4b7362dd', avec ou sans la classe
//    des paquets, et ce test échoue ; remis à 1 entre deux lancers, le compteur redonne la même trace (vérifié le 23 déc.).
// (relevées exprès le 23 déc. pour T129 : le promeneur 24 vit sur la moitié ouest du trottoir sud, et le côté du fleuve est un lieu à regarder)
// puis avec T117 : l'emprise des pavillons est tournée comme leur maillage (avec l'emprise droite, les anciennes reviennent)
// et avec T114 (B125 : meneur et suiveur quittent la chaussée). T132 : relevées une fois les lots de la nuit réunis ; fusion par
// fusion, seuls T123, T129, T114 et T117 les déplacent.
// T145 (B319) : un calme coincé hors de chez lui reçoit un chemin (shared/comportements/chemin.ts), sa course change ensuite ; sans
// l'appel à `surveille`, les traces d'avant ('6af4133b', '2c82d7ff', '6da0b957') reviennent (vérifié).
// Retouches de revue (24 déc.) : un but efface l'attente d'un coincé, le temps d'un chemin se compte à l'allure de calme, un échec
// espace les recherches ; les chemins partent donc à d'autres instants. Avec `grimpe.ts` et `peds.ts` d'avant, les traces d'avant
// ('fcef6532', 'cd2126aa', '22a4ed07') reviennent (vérifié).
// T147 : avant la fusion de T145, graines 1 et 2 relevées (2c82d7ff → 1b65f121, 6da0b957 → 81c0d30b), graine 0 inchangée. Séparé le 24 déc. en remettant
// une valeur à la fois : la hauteur de la clôture Heras (2,16 → 2,0) déplace les graines 1 et 2 ; les places des capots (citadine
// 1,15 à 1,45, crossover 1,3 à 1,9) déplacent les graines 1 et 2 ; NEZ à 0 n'en déplace aucune (un promeneur s'arrête à 0,65 m du
// capot, hors de sa portée). L'essai à blanc de l'élan et le compte remis à zéro de stepPeds (2e passe) n'en déplacent aucune.
// Fusion de T145 et de T147 (24 déc.) : relevées sur le code réuni, deux lancers identiques.
// T178 (24 déc.) : graines 1 et 2 relevées, deux lancers identiques : le compteur de flânerie est celui de la simulation (B324, une graine ne
// dépend plus des précédentes), puis B410, B257 et B245.
// T186 (24 déc.) : les trois relevées exprès, deux lancers identiques : la trémie du métro de l'est écartée de 28 cm du candélabre, le seuil
// du camion à crêpes (un promeneur n'y entre plus à pied), et qui piétine dans sa zone change de destination ou rejoint son meneur (B319).
// T202 : relevées exprès, deux lancers identiques : retenu au bord d'une zone, on n'y marche plus sur place.
// Seconde passe de T202, deux lancers identiques : freinage avant le bord d'une zone, suiveur à l'allure de son meneur.
// T242, dernière passe : relevées exprès, deux lancers identiques : dans la marge de sa zone, on y rentre à pied (`auBord`) ; sans elle, les traces
// d'avant ('21d67769', '9e14e7ab', 'eb147593') reviennent (vérifié).
// T246 (B364) : relevées exprès, deux lancers identiques. Chaque changement de la règle les déplace, retiré un à un : le premier pas d'un
// geste avance (le corps s'arrêtait un pas), durée en nombre entier de pas, vitesse de la course gardée au départ et rendue à l'arrivée,
// pieds levés selon la place et non le temps. Partir et retomber plus loin ne les déplace pas. Tous retirés, les anciennes reviennent
// ('eb072c48', '2fd0d98', '3c07d00a', vérifié). Puis qui court à 3,5 m/s ou plus (fuite, ami qui suit ; une poursuite va à 2,6) regarde devant lui tous les huit pas et prend
// l'obstacle dans son élan au lieu de s'y arrêter ; sans ce coup d'œil : 'a97d2518', '2d51dcb2', 'c7ad6544' (vérifié).
// Seconde passe : la graine 0 seule, un franchissement large y dure plus que 0,55 s ; ce plafond remis, '47f47af9' revient (vérifié).
// T280 : la graine 1 relevée exprès, deux lancers identiques : les quatre bornes en travers du portail des Tuileries ; retirées,
// 'e3ded38c' revient (vérifié).
// T325 : graines 1 et 2 refaites pour les deux-roues garés. Seconde passe, sonde pas à pas : ce sont des frôlements pendant une course
// imposée par cet essai (`cours`, 3,6 m/s dans une direction tirée au sort), jamais une promenade. Graine 1 : le promeneur 10 longe
// le bout de la rangée du bord ouest (rangs 3 et 4, vers (-21,1, -61,9)) à 92,5 s, 48 et 32 pas au contact ; le promeneur 2 le rang 5
// à 105,3 s, 84 pas. Graine 2 : le promeneur 2 frôle le rang 0 en (-23,9, 6,4) à 18,4 s, 19 pas. Personne n'entre dans un
// deux-roues (au plus près 0,36 m du segment épaissi, leur rayon). Deux-roues couchés dès le départ, les traces d'avant
// ('dcc20287', '3167dcc9') reviennent (vérifié).
// T532 : graine 0 refaite pour les solides du plateau (SUR_SCENE) ; retirés, '33322506' revient (vérifié). Graines 1 et 2 inchangées.
// les personnages (T856a) sans conduite propre : en changer une conduite ne touche pas TRACES
const MUETS = POSTES.map(() => () => {});
// T856a : les trois refaites exprès, deux lancers identiques : six promeneurs tiennent leur poste (rangs 3 à 7 et 11).
// T856b : relevées de même, le serveur recule de 0,4 m ; à son ancienne place, table et chaise gardées, les trois d'avant reviennent (vérifié).
// T858b (29 Dec) : relevées de même, poste du taxi déplacé de (54,5 ; 164,45) à (55,17 ; 164,31) ; à l'ancien poste les trois d'avant reviennent (vérifié).
// T932 : les trois refaites exprès, deux lancers identiques : chaque personnage a son rang, les rangs 30 et 26 changent de zone et les
// promeneurs contournent les personnages ; ces trois changements retirés, les trois d'avant reviennent (vérifié le 30 déc.). Tous les
// personnages sont aussi conduits (muets), plus six : sans conduite, ceux de la place restaient hors de leur zone et faussaient `loin`.
// T1026 (B697, 30 déc.) : les trois refaites exprès, deux lancers identiques : un suiveur ne reste plus collé à son meneur (groupe.ts) ; cette
// règle retirée, les trois d'avant reviennent (vérifié). Les contournements de file et de bagarre (B780, B771) ne les changent pas.
const TRACES = ['47b096c', 'b7d6b227', '30fbe4b0'];
describe('longue simulation', () => {
  for (const graine of [0, 1, 2]) it(`graine ${graine} : personne dans le décor, hors carte, resté là-haut ou enfermé`, () => {
    const a = longue(graine, true);
    expect(a.gestes).toBeGreaterThan(5);
    // les absents sont les personnages des zones, fermées ici, et eux seuls
    expect(a.absents).toBe(POSTES.filter(q => q.lieu !== undefined).length);
    expect(a.hors).toBe(0);
    // B330 : bornes fixes, plus de comparaison à une seconde simulation chaotique sans escalade (12 graines mesurées : coincés 0, loin 2 au plus)
    expect(a.coinces).toBe(0);
    expect(a.enLAir).toBe(0);
    expect(a.long).toBeLessThan(13);
    expect(a.loin).toBeLessThanOrEqual(3);
    // trace figée, escalade comprise (les empreintes dorées de comportements.test.ts la coupent) : à réenregistrer exprès
    expect(a.trace).toBe(TRACES[graine]);
  });
});

describe('geste d’un autre joueur', () => {
  it('le message se relit à l’identique, avance, finit ; les valeurs hors bornes sont refusées', () => {
    const g = makeGrimpe(); Object.assign(g, { mv: GRIMPER, dur: 1, h: 1.7, z1: 1.7, ex: 12.34, ey: -5, dx: 1, dy: 0 });
    const lu = makeGrimpe();
    expect(lireGrimpe(lu, msgGrimpe(g))).toBe(true);
    expect(lu.z1).toBe(1.7);
    expect([lu.mv, lu.dur, lu.h, lu.ex, lu.ey, lu.dx, lu.dy, lu.t]).toEqual([GRIMPER, 1, 1.7, 12.34, -5, 1, 0, 0]);
    ageGrimpe(lu, 0.25); expect(lu.t).toBe(0.25);
    ageGrimpe(lu, 1); expect(lu.mv).toBe(AUCUN);
    for (const faux of [{ mv: 9 }, { mv: 1.5 }, { h: 6 }, { d: 0 }, { x: 'a' }, { dx: 4 }]) expect(lireGrimpe(makeGrimpe(), { ...msgGrimpe(g), ...faux }), JSON.stringify(faux)).toBe(false);
  });
});
