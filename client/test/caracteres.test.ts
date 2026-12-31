// Les six personnages à caractère (T856a) : pas commun (postes, mémoire, phrases, interruptions) et conduite du serveur, sur les vrais
// promeneurs et leur vrai pas. Le reste du jeu : caracteres-jeu.test.ts.
import { describe, expect, it } from 'vitest';
import { duoTime } from '@shared/duo';
import { E_HEART, E_HELLO } from '@shared/emote';
import { lullBody } from '@shared/hug';
import { absenter, knockPed, makePeds, stepPeds, type Autre, type PedGo } from '@shared/peds';
import { type Entree, entreeVide, LOIN, LOIN_OUT, makeCaracteres, PARLE, PRES, REDITE, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { epingle, POSTES, RANGS, SERVEUR } from '@shared/comportements/caracteres/postes';
import { APRES, G, P, PHRASES } from '@shared/comportements/caracteres/textes';
import { CAFE, FINI, INSISTE, PART, REPOND, REVIENT, SALUE, VEXE } from '@shared/comportements/caracteres/serveur';
import { makeProps } from '@shared/world';
import { FOULE_REDUITE } from '../src/finesse';

/** Les six du départ, ceux des rangs. */
const SIX = POSTES.slice(0, 6);
const DT = 1 / 60, N = 42, W = POSTES[SERVEUR];
const dernier = <T>(l: T[]): T => l[l.length - 1];
const ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Un monde avec le joueur là où on le met ; `dit` : chaque phrase commencée, avec son heure. */
function banc(x = W.x, y = W.y - 60) {
  const peds = makePeds(N), s = makeCaracteres(SIX), e: Entree = { ...entreeVide(), x, y }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const dit: { t: number; qui: number; id: number }[] = [], gestes: number[] = [];
  const c = s.c[SERVEUR], p = peds[RANGS[SERVEUR]], moi: Autre = { x, y, fast: false }, avant = s.c.map(() => -1);
  const b = {
    peds, s, e, go, c, p, dit, gestes,
    pas(emote = -1): void {
      e.emote = emote; go.fill(null); stepCaracteres(s, peds, N, go, e, DT); moi.x = e.x; moi.y = e.y; moi.vx = 0; moi.vy = 0; moi.fast = e.vehicule === V_VOITURE && e.v > 2;
      stepPeds(peds, [moi], DT, go, props, N);
      for (const q of s.c) { if (q.phrase >= 0 && (q.phrase !== avant[q.qui] || q.tp === 0)) dit.push({ t: s.t, qui: q.qui, id: q.phrase }); avant[q.qui] = q.phrase; }
      if (gestes[gestes.length - 1] !== c.geste) gestes.push(c.geste);
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    va(nx: number, ny: number): void { e.x = nx; e.y = ny; },
    /** Attend que `ok` soit vrai ; échoue après `max` secondes. */
    attend(ok: () => boolean, max: number): number { let t = 0; while (!ok()) { if (t > max) throw new Error(`rien au bout de ${max} s`); b.pas(); t += DT; } return t; },
    textes: () => dit.filter(d => d.qui === SERVEUR).map(d => PHRASES[d.id].texte),
  };
  return b;
}
/** Les phrases qui répondent à un 👋. */
const REPONSES: number[] = [P.J_ARRIVE, P.J_ARRIVE_2, P.QUAND_MEME, P.SERA_TOUT];
const loinDe = (b: ReturnType<typeof banc>) => b.va(W.x, W.y - 14), pres = (b: ReturnType<typeof banc>) => b.va(W.x, W.y - 3);
/** Vexé d'un cran : salué, pas répondu. */
function vexe() { const b = banc(); loinDe(b); b.run(1); pres(b); b.attend(() => b.c.e === VEXE, 8); return b; }

describe('tables', () => {
  it('trente signes au plus, une phrase par numéro, chaque numéro a son texte', () => {
    for (const q of PHRASES) { expect(q.texte.length, q.texte).toBeLessThanOrEqual(30); expect(q.qui.length).toBeGreaterThan(0); }
    const ids = Object.values(P); expect(ids).toEqual(PHRASES.map((_, i) => i));
    const g = Object.values(G); expect(g).toEqual(g.map((_, i) => i));
    expect(APRES.length).toBeLessThanOrEqual(POSTES.length); expect(CONDUITES.length).toBe(POSTES.length);
    APRES.forEach((a, q) => { if (a.phrase >= 0) expect(PHRASES[a.phrase].qui).toContain(q); });
  });
  it('un rang par personnage, gardé toute la partie, et affiché quand la foule se réduit', () => {
    expect(new Set(RANGS).size).toBe(POSTES.length);
    for (const i of RANGS) expect(i).toBeLessThan(FOULE_REDUITE);
    expect(makeCaracteres().c.map(c => c.rang)).toEqual(POSTES.map((q, k) => q.lieu === undefined ? RANGS[k] : -1)); expect(epingle(8)).toBe(false);
  });
});

describe('pas commun', () => {
  it('sans joueur, les six tiennent leur poste trois minutes ; rien n\'est joué au-delà de 30 m', () => {
    const b = banc(0, 0); b.va(0, -500);
    // sans les autres promeneurs : deux qui marchent ensemble peuvent pousser quelqu'un loin de son poste, ce n'est pas l'objet ici
    b.peds.forEach((p, i) => { if (!RANGS.slice(0, SIX.length).includes(i)) absenter(p); });
    b.run(180, () => { for (const c of b.s.c) { expect(c.geste).toBe(G.REPOS); expect(c.phrase).toBe(-1); } });
    for (const q of SIX) expect(Math.hypot(b.peds[RANGS[POSTES.indexOf(q)]].st.x - q.x, b.peds[RANGS[POSTES.indexOf(q)]].st.y - q.y)).toBeLessThan(0.6);
  });
  it('30 m : une marge, pas de bascule à ±0,2 m du seuil', () => {
    for (const seuil of [LOIN, LOIN_OUT]) {
      const b = banc(W.x, W.y - 20); b.run(1); if (seuil === LOIN) { b.va(W.x, W.y - 40); b.run(0.1); }
      const vus: boolean[] = [];
      for (let k = 0; k < 40; k++) { b.va(W.x, W.y - seuil + (k % 2 ? 0.2 : -0.2)); b.pas(); vus.push(b.c.loin); }
      let bascules = 0; for (let k = 1; k < vus.length; k++) if (vus[k] !== vus[k - 1]) bascules++;
      expect(bascules).toBeLessThanOrEqual(1);
    }
  });
  it('les mêmes entrées donnent le même monde', () => {
    const joue = () => { const b = vexe(); b.run(3); b.pas(E_HELLO); b.run(20); return JSON.stringify([b.s, b.p.st, b.dit]); };
    expect(joue()).toBe(joue());
  });
  it('projeté sur la chaussée, il revient à son poste de lui-même, en moins de 40 s', () => {
    for (const q of SIX) for (const [ox, oy] of [[2, 6], [2, -6], [-7, 0], [7, 0]]) {
      // le taxi, jeté derrière sa voiture garée, doit en faire le tour : c'est lui qui éprouve le détour
      const b = banc(0, -500), p = b.peds[RANGS[POSTES.indexOf(q)]]; Object.assign(p.st, { x: q.x + ox, y: q.y + oy });
      b.attend(() => Math.hypot(p.st.x - q.x, p.st.y - q.y) < 0.2, 40); b.run(5);
      expect(Math.hypot(p.st.x - q.x, p.st.y - q.y), q.nom).toBeLessThan(0.6);
    }
  });
  it('un joueur collé à lui ne le traverse pas ; il revient ensuite', () => {
    const b = banc(); b.va(W.x - 2, W.y); let mini = 9;
    for (let x = W.x - 2; x < W.x + 2; x += 1.5 * DT) { b.va(x, W.y); b.pas(); mini = Math.min(mini, Math.hypot(b.p.st.x - x, b.p.st.y - W.y)); }
    expect(mini).toBeGreaterThan(0.45); b.va(W.x, W.y - 40); b.run(6); expect(Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)).toBeLessThan(0.5);
  });
});

describe('le serveur', () => {
  it('seul : il essuie la table, attend, regarde ailleurs, sans un mot', () => {
    const b = banc(); b.va(W.x, W.y - 20); b.run(60);
    for (const g of [G.ESSUIE, G.PLATEAU, G.DETOURNE]) expect(b.gestes).toContain(g);
    expect(b.dit).toEqual([]);
  });
  it('il salue le premier, tourné vers le joueur, et laisse quatre secondes', () => {
    const b = banc(); loinDe(b); b.run(1); expect(b.gestes).not.toContain(G.SALUE);
    pres(b); b.attend(() => b.c.geste === G.SALUE, 2);
    expect(ecart(b.p.st.h, Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x))).toBeLessThan(0.25);
    const t = b.attend(() => b.c.e !== SALUE, 8); expect(t).toBeGreaterThan(REPOND - 0.1); expect(t).toBeLessThan(REPOND + 0.1);
  });
  it('on répond 👋 : « Ah. Quand même. », et il ne se vexe pas ; un cœur ne suffit pas', () => {
    const b = banc(); loinDe(b); b.run(1); pres(b); b.attend(() => b.c.geste === G.SALUE, 2); b.pas(E_HELLO); b.run(20);
    expect(b.textes()).toEqual(['Ah. Quand même.']); expect(b.gestes).toContain(G.HOCHE); expect(b.c.temps).toBe(0); expect(b.gestes).not.toContain(G.DOS);
    const h = banc(); loinDe(h); h.run(1); pres(h); h.attend(() => h.c.geste === G.SALUE, 2); h.pas(E_HEART); h.run(6);
    expect(h.textes()).toEqual(['Bonjour, hein.']);
  });
  it('trois passages sans répondre : les trois phrases, un cran chacun, puis il se tait', () => {
    const b = vexe(); expect(b.c.temps).toBe(1);
    for (let k = 2; k <= 5; k++) { loinDe(b); b.run(10); pres(b); b.run(3); expect(b.c.temps).toBe(Math.min(3, k)); }
    expect(b.textes()).toEqual(['Bonjour, hein.', 'Faites comme chez vous.', 'Je suis en pause.']);
  });
  it('rester planté là sans rien dire le vexe aussi, cran par cran', () => {
    const b = vexe(); b.run(INSISTE * 2 + 2); expect(b.c.temps).toBe(3); expect(b.dit.length).toBe(3);
  });
  it('un passage en voiture ne le regarde pas', () => {
    const b = banc(); loinDe(b); b.e.vehicule = V_VOITURE; b.run(1); pres(b); b.run(20); expect(b.dit).toEqual([]); expect(b.c.temps).toBe(0);
  });
  // on lui tourne autour au pas (1,5 m/s) et en courant (6,2 m/s, la course du joueur), dans les deux sens
  for (const [v, r] of [[1.5, 0.9], [1.5, 2.5], [6.2, 1.2], [6.2, 2.5], [6.2, 5]]) for (const sens of [1, -1])
    it(`on ne voit jamais son visage : ${v} m/s à ${r} m, ${sens > 0 ? 'à gauche' : 'à droite'}`, () => {
      const b = vexe(); let a = -Math.PI / 2, pire = Math.PI, saut = 0; b.va(W.x, W.y - r); b.run(1);
      let h = b.p.st.h;
      for (let n = 0; n < 12 * 60; n++) {
        a += sens * v / r * DT; b.va(b.p.st.x + r * Math.cos(a), b.p.st.y + r * Math.sin(a)); b.pas();
        // angle entre son regard et le joueur : π, il lui tourne le dos ; sous π/2, on verrait son visage
        pire = Math.min(pire, ecart(b.p.st.h, Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x))); saut = Math.max(saut, ecart(b.p.st.h, h)); h = b.p.st.h;
      }
      expect(pire).toBeGreaterThan(2.3);
      // il pivote, il ne se retourne pas d'un coup : 9 rad/s au plus
      expect(saut).toBeLessThanOrEqual(9 * DT + 1e-9);
    });
  it('trois 👋 dans son dos : il s\'en va de l\'autre côté, deux fois, puis pose le café et se calme', () => {
    const b = vexe(); b.va(W.x - 2, W.y - 1); b.run(9);
    b.pas(E_HELLO); b.run(4); expect(b.p.st.x).toBeGreaterThan(W.x + 1.5); expect(dernier(b.textes())).toBe('J\'arrive.');
    b.run(5); const x = b.p.st.x; b.va(x + 2, W.y - 1); b.run(1); b.pas(E_HELLO); b.run(4); expect(b.p.st.x).toBeLessThan(x - 1.5); expect(dernier(b.textes())).toBe('J\'arrive !');
    b.run(5); b.pas(E_HELLO); b.attend(() => b.c.geste === G.CAFE, 10); b.run(10);
    expect(b.textes().slice(1)).toEqual(['J\'arrive.', 'J\'arrive !', 'Ça sera tout.']); expect(b.c.e).toBe(FINI); expect(b.c.temps).toBe(0);
    expect(Math.hypot(b.p.st.x - W.x, b.p.st.y - W.y)).toBeLessThan(0.5);
    // calme deux minutes, même si l'on revient ; puis il salue de nouveau
    const n = b.dit.length; for (let k = 0; k < 3; k++) { loinDe(b); b.run(15); pres(b); b.run(15); } expect(b.dit.length).toBe(n);
    loinDe(b); b.run(40); pres(b); b.attend(() => b.c.geste === G.SALUE, 3);
  });
  it('trois 👋 à la suite, d\'une seconde : jamais deux phrases à moins de 8 s, et le café arrive', () => {
    const b = vexe(); b.va(W.x - 2, W.y - 1); for (let k = 0; k < 12 && b.c.e !== CAFE; k++) { b.pas(E_HELLO); b.run(1); }
    expect(b.c.e).toBe(CAFE); b.attend(() => b.c.e === FINI, 25); expect(dernier(b.textes())).toBe('Ça sera tout.');
    // entre deux réponses à vos 👋, seule la bulle d'avant compte
    for (let k = 1; k < b.dit.length; k++) expect(b.dit[k].t - b.dit[k - 1].t).toBeGreaterThanOrEqual((REPONSES.includes(b.dit[k].id) ? PARLE : 8) - 1e-6);
  });
  it('le 👋 juste après « Bonjour, hein. » : il part aussitôt, et « J\'arrive. » sort dès que la bulle est finie', () => {
    const b = vexe(); b.va(W.x - 2, W.y - 1); b.run(0.5); b.pas(E_HELLO); expect(b.c.e).toBe(PART); b.run(PARLE);
    expect(b.textes()).toEqual(['Bonjour, hein.', 'J\'arrive.']); const d = b.dit[1].t - b.dit[0].t; expect(d).toBeGreaterThanOrEqual(PARLE - 1e-6); expect(d).toBeLessThan(PARLE + 0.1);
    // une seule réponse par 👋, même resté là plus d'une minute
    b.run(70); expect(b.textes().filter(t => t === 'J\'arrive.').length).toBe(1);
  });
  it('le troisième 👋 : « Ça sera tout. » dès qu\'il sert le café, sans attendre 8 s', () => {
    const b = vexe(); b.va(W.x - 2, W.y - 1); b.run(9); b.pas(E_HELLO); b.run(9); b.pas(E_HELLO); b.run(9); b.pas(E_HELLO);
    b.attend(() => b.c.geste === G.CAFE, 10); const t = b.attend(() => dernier(b.textes()) === 'Ça sera tout.', 12); expect(t).toBeLessThan(1.6);
  });
  it('👋 pendant qu\'une bulle est en cours : « Ah. Quand même. » vient après elle', () => {
    const b = banc(); loinDe(b); b.run(1); pres(b); b.attend(() => b.c.geste === G.SALUE, 2);
    Object.assign(b.c, { phrase: P.EN_PAUSE, tp: 0 }); b.s.parleur = SERVEUR; b.pas(E_HELLO); b.run(PARLE + 1.5);
    expect(dernier(b.textes())).toBe('Ah. Quand même.'); expect(b.c.e).toBe(FINI);
  });
  it('il vous a répondu et vous restez là : il ne vous salue pas une seconde fois', () => {
    const b = banc(); loinDe(b); b.run(1); pres(b); b.attend(() => b.c.geste === G.SALUE, 2); b.pas(E_HELLO); b.run(5); b.gestes.length = 0;
    b.run(REVIENT * 3, () => expect([FINI]).toContain(b.c.e)); expect(b.gestes).not.toContain(G.SALUE);
  });
  it('vexé et vous restez planté à côté plus de deux minutes, ou café servi et vous restez : il ne vous salue pas de nouveau', () => {
    for (const cafe of [false, true]) {
      const b = vexe(); b.va(W.x - 2, W.y - 1); if (cafe) for (let k = 0; k < 12 && b.c.e !== CAFE; k++) { b.pas(E_HELLO); b.run(1); }
      b.run(30); b.gestes.length = 0; b.run(250, () => b.va(b.p.st.x - 2, b.p.st.y - 1));
      expect(b.c.temps).toBe(0); expect(b.gestes).not.toContain(G.SALUE);
    }
  });
  it('une demi-heure au hasard : 8 s entre deux phrases (une réponse : la bulle finie), la même pas avant 60 s, une seule bulle', () => {
    const b = banc(); let r = 7; const u = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let n = 0; n < 30 * 60; n++) {
      if (u() < 0.15) b.va(W.x + (u() - 0.5) * 26, W.y - 1 - u() * 14);
      b.pas(u() < 0.2 ? E_HELLO : -1); b.run(1, () => expect(b.s.c.filter(c => c.phrase >= 0).length).toBeLessThanOrEqual(1));
    }
    expect(new Set(b.dit.map(d => d.id)).size).toBe(7); expect(b.dit.length).toBeGreaterThan(10);
    for (let k = 1; k < b.dit.length; k++) {
      const d = b.dit[k].t - b.dit[k - 1].t; expect(d).toBeGreaterThanOrEqual((REPONSES.includes(b.dit[k].id) ? PARLE : 8) - 1e-6);
      if (b.dit[k].id === b.dit[k - 1].id) expect(d).toBeGreaterThanOrEqual(REDITE - 1e-6);
    }
  });
  it('vexé, laissé 150 s puis retrouvé en revenant tout droit : il salue de nouveau, et se revexe avec la même phrase', () => {
    const b = vexe(); b.va(W.x, W.y - 40); b.run(150); expect(b.c.temps).toBe(0);
    for (let y = 40; y > 3; y -= 1.5 * DT) { b.va(W.x, W.y - y); b.pas(); }
    b.attend(() => b.c.geste === G.SALUE, 3); b.attend(() => b.c.e === VEXE, 8); expect(b.textes()).toEqual(['Bonjour, hein.', 'Bonjour, hein.']);
  });
  it('café servi puis quitté : il reste calme à votre retour ; laissé en plein service deux minutes, il repart de zéro', () => {
    const b = vexe(); b.va(W.x - 2, W.y - 1); for (let k = 0; k < 12 && b.c.e !== CAFE; k++) { b.pas(E_HELLO); b.run(1); }
    expect(b.c.e).toBe(CAFE); b.va(W.x, W.y - 40); b.run(150);
    for (let y = 40; y > 3; y -= 1.5 * DT) { b.va(W.x, W.y - y); b.pas(); }
    b.attend(() => b.c.geste === G.SALUE, 3);
  });
  it('une phrase s\'éteint au bout de trois secondes, et ne porte pas au-delà de 12 m', () => {
    const b = vexe(); const t = b.attend(() => b.c.phrase < 0, 5); expect(t).toBeLessThan(PARLE + 0.05); expect(t).toBeGreaterThan(PARLE - 0.1);
    const f = banc(); loinDe(f); f.run(1); f.va(W.x, W.y - PRES + 0.5); f.run(1.5); f.va(W.x, W.y - 25); f.run(8); expect(f.dit).toEqual([]); expect(f.c.temps).toBe(1);
  });
});

describe('interrompu', () => {
  it('un second câlin, une minute après : « On se connaît ? » de nouveau', () => {
    const b = banc(); loinDe(b); b.run(1); b.va(W.x, W.y - 2);
    for (let k = 0; k < 2; k++) { lullBody(b.p); b.attend(() => b.p.lull <= 0, 10); b.run(65); }
    expect(b.textes().filter(t => t === 'On se connaît ?').length).toBe(2);
  });
  it('un câlin désarme, même vexé trois fois : « On se connaît ? », et tout est oublié', () => {
    const b = vexe(); b.run(INSISTE * 2 + 10); expect(b.c.temps).toBe(3); lullBody(b.p); b.pas(); expect(b.c.geste).toBe(G.REPOS);
    b.attend(() => b.p.lull <= 0, 10); b.run(1); expect(dernier(b.textes())).toBe('On se connaît ?'); expect(b.c.geste).toBe(G.RAIDE);
    expect(b.c.temps).toBe(0); b.run(20); expect(dernier(b.gestes)).not.toBe(G.DOS); expect(b.dit.length).toBe(4);
  });
  const coups: [string, (b: ReturnType<typeof banc>) => void][] = [
    ['un coup de poing', b => { b.p.stag = 0.6; b.p.st.vx = 3; }],
    ['une voiture', b => knockPed(b.p, 6, -5)],
    // pris à deux : conduit par le jeu, puis couché, puis il se relève
    ['un plaquage', b => { b.p.duo = 1; b.run(duoTime(2, 99)); b.p.duo = 0; b.p.down = 1.2; b.p.tilt = 1.5; }],
  ];
  for (const [nom, frappe] of coups) for (const quand of ['salut', 'dos', 'départ', 'café'] as const) it(`${nom} pendant : ${quand}. Il se tait, revient, et ne rend rien`, () => {
    const b = quand === 'salut' ? banc() : vexe();
    if (quand === 'salut') { loinDe(b); b.run(1); pres(b); b.attend(() => b.c.geste === G.SALUE, 2); }
    if (quand === 'départ' || quand === 'café') { b.va(W.x - 2, W.y - 1); b.run(9); b.pas(E_HELLO); b.run(0.8); }
    if (quand === 'café') { b.run(9); b.pas(E_HELLO); b.run(9); b.pas(E_HELLO); b.attend(() => b.c.geste === G.CAFE, 10); }
    const chute = nom !== 'un coup de poing'; b.gestes.length = 0; frappe(b); b.pas(); expect(b.c.phrase).toBe(-1); expect(b.c.geste).toBe(G.REPOS);
    // le contrôle revient : debout, de retour à sa place, dans un temps borné ; il n'a lancé aucun geste contre personne
    b.run(chute ? 25 : 8, () => { expect(b.p.lg.dur).toBe(0); });
    expect(b.p.down).toBe(0); expect(b.p.tilt).toBe(0); expect(b.gestes.includes(G.RAMASSE)).toBe(chute);
    expect(Math.hypot(b.p.st.x - b.c.bx, b.p.st.y - b.c.by)).toBeLessThan(0.5);
    // il reprend : le 👋 marche encore
    if (quand === 'dos') { const n = b.c.n; b.pas(E_HELLO); expect(b.c.n).toBe(n + 1); }
  });
});
