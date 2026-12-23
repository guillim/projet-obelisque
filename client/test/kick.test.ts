// Coup de pied (T20) : règles partagées, sans rendu.
import { describe, expect, it } from 'vitest';
import { applyKick, countKick, KICK_CD, KICK_HOLD, KICK_IMPACT, KICK_LOCK, KICK_PUSH, KICK_REACH, KICK_STAGGER, KICK_STEP, kickStep, landKick, pickKickTarget } from '@shared/kick';
import { landPunch, punchable, stepStagger, PUNCH_PUSH } from '@shared/punch';
import { acting, stopActing, beginKick, beginPunch, beginTake, canKick, canPunch, lunging, stepLunge, tickActor } from '@shared/actor';
import { A_KICK, A_PUNCH, A_TAKE, makeMind, makeMinds, mindFired, M_HOLD, M_LATER, onPunched, onTaken, P_KICK } from '@shared/npc';
import { makeBody, stepKnocked, stepPeds, makePeds } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeProps, pushFromProps } from '@shared/world';
import { BODY_R } from '@shared/peds';

const DT = 1 / 60;
const body = (x: number, y: number, h = 0) => makeBody(makeWalker(x, y, h));
// Fait tituber jusqu'à l'arrêt ; renvoie la distance parcourue
function reel(p: ReturnType<typeof body>): number { const x0 = p.st.x, y0 = p.st.y; for (let i = 0; i < 600 && stepStagger(p, [], DT); i++); return Math.hypot(p.st.x - x0, p.st.y - y0); }

describe('coup de pied (T20)', () => {
  it('portée 1,6 m devant soi (+ un pas de 0,5 m), même cône que le poing', () => {
    const list = [{ x: 2.0, y: 0 }, { x: 1.55, y: 0.1 }, { x: 0, y: 1.2 }];
    expect(pickKickTarget(0, 0, 0, list, undefined, false)).toBe(1);         // 1,55 m devant ; la troisième est sur le côté (hors du cône)
    expect(pickKickTarget(0, 0, 0, [list[0]], undefined, false)).toBe(-1);   // 2,0 m : hors de portée sans le pas
    expect(pickKickTarget(0, 0, 0, [list[0]])).toBe(0);                       // avec le pas (jusqu'à 2,1 m)
    expect(pickKickTarget(0, 0, 0, [{ x: 2.3, y: 0 }])).toBe(-1);
  });
  it('le pas vers la cible s\'arrête à KICK_HOLD', () => {
    const g = kickStep(0, 0, 2, 0); expect(g.x).toBeCloseTo(2 - KICK_HOLD, 6);
    const h = kickStep(0, 0, KICK_HOLD, 0); expect(h.x).toBe(0);
    expect(KICK_REACH).toBe(1.6); expect(KICK_HOLD + 0.01).toBeLessThan(KICK_REACH); expect(KICK_STEP).toBeGreaterThan(0);
  });
  it('recul de 1,8 m (plus long que le coup de poing), sans traverser le décor', () => {
    const p = body(-70, 40); applyKick(p, 1, 1, 0); expect(p.stag).toBeCloseTo(KICK_STAGGER, 6);
    expect(reel(p)).toBeCloseTo(KICK_PUSH, 1);
    const q = body(-70, 40); landPunch(q, 1, 0, 0); expect(reel(q)).toBeCloseTo(PUNCH_PUSH, 1);
    const o = body(-3.2, 0); applyKick(o, 1, 1, 0); reel(o); expect(o.st.x).toBeLessThan(-1);   // l'obélisque arrête le recul
  });
  it('fait tomber une cible qui titube déjà (après un coup de poing ou un coup de pied)', () => {
    const p = body(-70, 40); landPunch(p, 1, 0, 10); for (let i = 0; i < 20; i++) stepStagger(p, [], DT);
    expect(p.stag).toBeGreaterThan(0); expect(landKick(p, 1, 0, 10.4)).toBe(2); expect(p.down).toBeGreaterThan(0);
    const q = body(-70, 40); expect(landKick(q, 1, 0, 20)).toBe(1); for (let i = 0; i < 30; i++) stepStagger(q, [], DT);
    expect(landKick(q, 1, 0, 20.5)).toBe(2);
    // debout et remis : un coup de pied isolé ne fait que tituber ; il compte dans la série des coups de poing (3e coup en 3 s)
    const r = body(-70, 40); expect(countKick(r.pc, false, 30)).toBe(1); expect(countKick(r.pc, false, 31.5)).toBe(1); expect(countKick(r.pc, false, 32.5)).toBe(2);
  });
  it('une chute du coup de pied se relève toujours', () => {
    const p = body(-70, 40); applyKick(p, 2, 1, 0); let t = 0; while (stepKnocked(p, DT) && t < 10) t += DT;
    expect(p.down).toBe(0); expect(t).toBeLessThan(5);
  });
  it('même effet sur tout corps (joueur ou promeneur)', () => {
    const me = body(-70, 40), ped = makePeds(1)[0]; Object.assign(ped.st, { x: -70, y: 40, vx: 0, vy: 0 }); ped.wait = 9;
    expect(landKick(me, 0, 1, 5)).toBe(landKick(ped, 0, 1, 5));
    for (let i = 0; i < 90; i++) { stepStagger(me, [], DT); stepPeds([ped], [], DT); }
    expect(me.st.y).toBeCloseTo(ped.st.y, 3); expect(punchable(me)).toBe(punchable(ped));
  });
  it('côté attaquant : délai 1,2 s, appui sur une jambe, pas vers la cible ; délais du poing et du pied indépendants', () => {
    const a = body(0, 30);
    beginKick(a, 2, 30); expect(canKick(a)).toBe(false); expect(canPunch(a)).toBe(false);   // sur une jambe : pas d'autre geste
    let t = 0; while (t < KICK_LOCK + 0.02) { tickActor(a, DT); stepLunge(a, DT); t += DT; }
    expect(a.st.x).toBeCloseTo(2 - KICK_HOLD, 2); expect(canPunch(a)).toBe(true); expect(canKick(a)).toBe(false);
    while (t < KICK_CD + 0.02) { tickActor(a, DT); t += DT; } expect(canKick(a)).toBe(true);
    beginPunch(a); expect(canKick(a)).toBe(true);                            // le poing a son propre délai
    expect(KICK_IMPACT).toBeLessThan(KICK_LOCK); expect(KICK_CD).toBe(1.2);
  });
  it('les promeneurs rendent parfois un coup de pied, seulement après provocation', () => {
    const minds = makeMinds(400, 7); let kicks = 0, punches = 0;
    for (const m of minds) { onPunched(m, minds, -2, 1, 0, false); if (m.mode === M_HOLD && m.act === A_KICK) kicks++; if (m.mode === M_HOLD && m.act === A_PUNCH) punches++; m.mode = 0; m.act = 0; m.to = 0; }
    expect(kicks).toBeGreaterThan(0); expect(punches).toBeGreaterThan(kicks);
    expect(kicks / (kicks + punches)).toBeCloseTo(P_KICK, 1);
    const m = makeMind(5); m.act = A_KICK; m.n = 1; mindFired(m); expect(m.cd).toBeGreaterThanOrEqual(10);   // délai ≥ 10 s comme les autres gestes
    let tk = 0; const mm = makeMinds(400, 3);
    for (const x of mm) { onTaken(x, mm, -2, 1, 0); if (x.mode === M_LATER && x.act === A_KICK) tk++; if (x.act === A_TAKE) x.act = 0; x.mode = 0; x.act = 0; }
    expect(tk).toBeGreaterThan(0);
  });
  it('rien ne traverse le mobilier : un corps poussé dans une borne s\'y arrête, qu\'il titube, tombe ou soit au sol (joueur comme promeneur)', () => {
    const props = makeProps(), b = props.find(p => p.kind === 2)!;
    for (const k of [1, 2] as const) {
      // promeneur, poussé vers la borne depuis 1 m (stepPeds avec le mobilier)
      const ped = makePeds(1)[0]; Object.assign(ped.st, { x: b.x - 1.0, y: b.y + 0.05, vx: 0, vy: 0 }); ped.wait = 9;
      applyKick(ped, k, 1, 0); let minD = 9;
      let crossed = false;
      for (let i = 0; i < 300; i++) { stepPeds([ped], [], DT, undefined, props); if ((ped.stag > 0 || ped.down > 0) && ped.st.x > b.x) crossed = true; if (ped.stag > 0 || ped.down > 0) minD = Math.min(minD, Math.hypot(ped.st.x - b.x, ped.st.y - b.y)); }
      expect(minD).toBeGreaterThan(b.r + BODY_R - 0.06); expect(crossed).toBe(false);   // poussé : jamais au travers, il reste de son côté (ensuite il la contourne)
      // joueur : mêmes pas que dans le jeu (titube ou au sol), puis le mobilier
      const me = body(b.x - 1.0, b.y + 0.05); applyKick(me, k, 1, 0); minD = 9;
      for (let i = 0; i < 300; i++) { if (me.down > 0) stepKnocked(me, DT); else stepStagger(me, [], DT); pushFromProps(props, me.st, 0.42); minD = Math.min(minD, Math.hypot(me.st.x - b.x, me.st.y - b.y)); }
      expect(minD).toBeGreaterThan(b.r + 0.42 - 0.06); expect(me.st.x).toBeLessThan(b.x);
    }
  });
  it('B85 : cible trop près, l\'attaquant recule d\'abord jusqu\'à KICK_HOLD (KICK_STEP au plus), sans seuil ni saut, pour tout corps', () => {
    const dist = (d: number) => { const g = kickStep(0, 0, d, 0); return d - g.x; };
    expect(dist(0.8)).toBeCloseTo(KICK_HOLD, 9); expect(dist(0.93)).toBeCloseTo(KICK_HOLD, 9); expect(dist(0.3)).toBeCloseTo(0.3 + KICK_STEP, 9);   // au plus près : recul borné
    expect(kickStep(0, 0, 0, 0)).toEqual({ x: 0, y: 0 });                                              // confondus : pas de direction, pas de pas
    // de part et d'autre de KICK_HOLD et de la borne du recul, par pas de 1 cm sur ±0,2 m : la distance au contact ne saute jamais (continue en d)
    for (const seuil of [KICK_HOLD, KICK_HOLD - KICK_STEP]) for (let d = seuil - 0.2; d < seuil + 0.2; d += 0.01) expect(Math.abs(dist(d + 0.01) - dist(d))).toBeLessThan(0.0101);
    for (let d = KICK_HOLD - KICK_STEP; d <= KICK_REACH + KICK_STEP; d += 0.02) expect(dist(d)).toBeCloseTo(KICK_HOLD, 9);   // de 0,6 à 2,1 m : toujours jambe tendue
    // en biais : le recul suit l'axe des deux corps
    const o = kickStep(1, 1, 1.3, 1.4); expect(Math.hypot(1.3 - o.x, 1.4 - o.y)).toBeCloseTo(KICK_HOLD - 0.1, 9); expect((o.x - 1) * 0.4 - (o.y - 1) * 0.3).toBeCloseTo(0, 9);
    // le geste entier, joueur (stepLunge), depuis l'écart ordinaire entre deux personnes : au contact il est à KICK_HOLD, à portée, et n'avance plus ensuite
    const a = body(0, 30); beginKick(a, 0.8, 30); let t = 0, auContact = NaN;
    while (t < KICK_LOCK + 0.02) { tickActor(a, DT); stepLunge(a, DT); t += DT; if (Number.isNaN(auContact) && t >= KICK_IMPACT) auContact = 0.8 - a.st.x; }
    expect(auContact).toBeCloseTo(KICK_HOLD, 2); expect(0.8 - a.st.x).toBeCloseTo(KICK_HOLD, 6); expect(a.st.h).toBe(0);   // il recule face à la cible
    expect(pickKickTarget(a.st.x, a.st.y, 0, [{ x: 0.8, y: 30 }], undefined, false)).toBe(0);                 // la cible reste à portée sans le pas
    // interrompu à mi-recul (frappé) : le pas s'arrête où il est, plus de geste en cours
    const c = body(0, 30); beginKick(c, 0.6, 30); for (let i = 0; i < 5; i++) { tickActor(c, DT); stepLunge(c, DT); }
    const xc = c.st.x; expect(xc).toBeLessThan(0); expect(xc).toBeGreaterThan(-KICK_STEP); stopActing(c);
    for (let i = 0; i < 30; i++) { tickActor(c, DT); expect(stepLunge(c, DT)).toBe(false); } expect(c.st.x).toBe(xc); expect(acting(c)).toBe(false);
  });
  it('B85 : le recul ne traverse pas le mobilier (promeneur, borne dans le dos), cas témoin sans la borne', () => {
    const props = makeProps(), b = props.find(p => p.kind === 2)!;
    const joue = (avec: boolean) => {
      const ped = makePeds(1)[0]; Object.assign(ped.st, { x: b.x + b.r + BODY_R + 0.12, y: b.y + 0.03, vx: 0, vy: 0, h: 0 }); ped.wait = 9;
      const tx = ped.st.x + 0.5; beginKick(ped, tx, b.y + 0.03); let minD = 9;
      for (let i = 0; i < 60; i++) { stepPeds([ped], [], DT, undefined, avec ? props : undefined); minD = Math.min(minD, Math.hypot(ped.st.x - b.x, ped.st.y - b.y)); }
      return { minD, d: Math.hypot(tx - ped.st.x, b.y + 0.03 - ped.st.y) };
    };
    const temoin = joue(false), mur = joue(true);
    expect(temoin.d).toBeCloseTo(KICK_HOLD - 0.1, 2); expect(temoin.minD).toBeLessThan(b.r + BODY_R - 0.2);   // sans la borne : il recule à sa place (au travers de l'endroit où elle serait)
    expect(mur.minD).toBeGreaterThan(b.r + BODY_R - 0.06);                                             // avec : il ne la traverse pas
  });
  it('B40 : le pas vers la cible terminé, plus aucun geste en cours (poing, pied, plaquage), pour tout corps', () => {
    for (const begin of [(a: ReturnType<typeof makeBody>) => beginPunch(a, 2, 0), (a: ReturnType<typeof makeBody>) => beginKick(a, 2.2, 0), (a: ReturnType<typeof makeBody>) => { beginTake(a, 2, 0); }]) {
      const a = makeBody(makeWalker(0, 0, 0));
      begin(a); expect(lunging(a)).toBe(true); expect(a.lg.dur).toBeGreaterThan(0);
      for (let s = 0; s < 180; s++) { tickActor(a, DT); stepLunge(a, DT); }
      expect(lunging(a)).toBe(false); expect(acting(a)).toBe(false);
      expect(a.lg.dur).toBe(0);                                                   // lu par le bouton ballon et la file à crêpes
      expect(a.st.x).toBeGreaterThan(0.3);                                         // il s'est bien avancé
    }
  });
});
