// T64d — la techno de la nuit : des voix tenues (aucun nœud par note), rien de créé ni de programmé hors de portée, de jour ou en
// sourdine, tout arrêté au retour. Contexte audio factice : il compte les nœuds, les départs, les arrêts, et vérifie que chaque
// paramètre reçoit ses automations dans l'ordre du temps (sinon le navigateur lève une erreur ou joue faux).
import { describe, expect, it, vi } from 'vitest';
import { majTechno, REPOS, SEUIL_ARRET, SEUIL_MARCHE, technoJoue } from '../src/techno';
import { CYCLE, DOUBLE } from '../../shared/cube';
import { BAR } from '../../shared/concert';

function faux() {
  const n = { noeuds: 0, departs: 0, arrets: 0, debranches: 0, evts: 0, desordre: 0, mauvais: 0, journal: 0, coups: 0 };
  const param = (nom = '') => { let dernier = -1; const ev = (v: number, t: number, exp = false) => { if (t < dernier - 1e-9) n.desordre++; if (!Number.isFinite(v) || !Number.isFinite(t) || (exp && !(v > 0))) n.mauvais++; dernier = t; n.evts++; n.journal = (n.journal * 31 + Math.round(t * 1e4) + Math.round(v * 1e3)) % 2147483647; if (nom === 'grave' && v === 230) n.coups++; };
    return { value: 0, setValueAtTime: (v: number, t: number) => ev(v, t), linearRampToValueAtTime: (v: number, t: number) => ev(v, t), exponentialRampToValueAtTime: (v: number, t: number) => ev(v, t, true), setTargetAtTime: (v: number, t: number) => ev(v, t) }; };
  const tous: { onended: null | (() => void) }[] = [];
  const noeud = (o: object = {}) => { n.noeuds++; const x = { connect: (d: unknown) => d, disconnect: () => { n.debranches++; }, start: () => { n.departs++; }, stop: () => { n.arrets++; }, onended: null as null | (() => void), ...o }; tous.push(x); return x; };
  let premier = true;
  const ctx = { currentTime: 0, destination: {}, createGain: () => noeud({ gain: param() }), createOscillator: () => { const g = premier; premier = false; return noeud({ type: 'sine', frequency: param(g ? 'grave' : '') }); },
    createBiquadFilter: () => noeud({ type: 'lowpass', frequency: param(), Q: param() }), createBufferSource: () => noeud({ buffer: null, loop: false }), createDelay: () => noeud({ delayTime: param() }), createWaveShaper: () => noeud({ curve: null }) };
  return { n, ctx, son: { ctx: ctx as unknown as BaseAudioContext, bruit: {} as AudioBuffer }, raz: () => { premier = true; },
    // ce que fait le navigateur quand une source arrêtée s'est tue
    fins: () => { for (const x of tous) { const f = x.onended; x.onended = null; f?.(); } } };
}
// joue `s` secondes à 60 images par seconde ; niveau(t) : le niveau du son à chaque image
function jouer(f: ReturnType<typeof faux>, t0: number, s: number, niveau: (t: number) => number): number {
  for (let i = 0; i < Math.round(s * 60); i++) { const t = t0 + i / 60; f.ctx.currentTime = t - 1000; majTechno(niveau(t), t, f.son); }
  return t0 + s;
}

const NOEUDS = 28;
describe('techno de la nuit', () => {
  it('28 nœuds à l\'entrée, aucun ensuite ; automations dans l\'ordre ; tout s\'arrête au retour de jour, deux fois de suite', () => {
    vi.useFakeTimers();
    const f = faux(); let t = 5000 * CYCLE * BAR + 1000;
    // de jour ou hors de portée : rien
    t = jouer(f, t, 5, () => 0); t = jouer(f, t, 5, () => SEUIL_MARCHE * 0.9);
    expect(f.n.noeuds).toBe(0); expect(f.n.evts).toBe(0); expect(technoJoue()).toBe(false);
    for (let tour = 0; tour < 2; tour++) {
      const avant = { ...f.n }; f.raz();
      t = jouer(f, t, 1, () => 1);
      expect(f.n.noeuds - avant.noeuds).toBe(NOEUDS); expect(f.n.departs - avant.departs).toBe(7); expect(technoJoue()).toBe(true);
      const n1 = f.n.noeuds, e1 = f.n.evts;
      t = jouer(f, t, CYCLE * BAR, () => 1);
      // un cycle entier : aucun nœud de plus, un nombre borné d'automations par seconde
      expect(f.n.noeuds).toBe(n1);
      const parSeconde = (f.n.evts - e1) / (CYCLE * BAR);
      expect(parSeconde).toBeGreaterThan(30); expect(parSeconde).toBeLessThan(250);
      expect(f.n.desordre).toBe(0); expect(f.n.mauvais).toBe(0);
      // retour de jour : arrêté, puis plus rien n'est programmé
      t = jouer(f, t, 0.1, () => 0);
      expect(technoJoue()).toBe(false); expect(f.n.arrets - avant.arrets).toBe(7); expect(f.n.departs - avant.departs).toBe(7);
      const e2 = f.n.evts; t = jouer(f, t, 10, () => 0);
      expect(f.n.evts).toBe(e2); expect(f.n.noeuds).toBe(n1);
      // tout est débranché quand la dernière source s'est tue (le navigateur appelle onended), bus compris après 0,6 s
      f.fins(); vi.advanceTimersByTime(700);
      expect(f.n.debranches - avant.debranches).toBe(NOEUDS);
    }
    vi.useRealTimers();
    console.log(`techno : ${f.n.noeuds / 2} nœuds par entrée, ${(f.n.evts / (2 * (CYCLE * BAR + 1))).toFixed(0)} automations/s`);
  });
  it('au bord de la portée : les voix ne sont pas recréées plus d\'une fois toutes les 2 s', () => {
    const f = faux(); let t = 7000 * CYCLE * BAR + 500, i = 0;
    t = jouer(f, t, 20, () => (i++ % 2 ? SEUIL_MARCHE * 1.1 : SEUIL_ARRET * 0.9));
    // 20 s à cheval sur le seuil : une création toutes les REPOS s au plus (2 s, écrit ici : un REPOS nul ferait échouer)
    expect(REPOS).toBe(2);
    expect(f.n.noeuds).toBeGreaterThanOrEqual(2 * NOEUDS); expect(f.n.noeuds).toBeLessThanOrEqual(NOEUDS * (20 / 2 + 1));
    jouer(f, t, 0.1, () => 0); expect(f.n.arrets).toBe(f.n.departs);
  });
  it('la même musique à chaque fois, la grosse caisse sur tous les temps sauf pause et montée', () => {
    const run = () => { const f = faux(); let t = 9000 * CYCLE * BAR; t = jouer(f, t, CYCLE * BAR - 0.4, () => 1); jouer(f, t, 3, () => 0); return f.n; };
    const a = run(), b = run();
    expect(a.journal).toBe(b.journal); expect(a.evts).toBe(b.evts);
    // un cycle exactement : 24 mesures battues × 4 temps, moins les deux temps de silence avant la pause
    expect(a.coups).toBe(24 * 4 - 2);
    expect(DOUBLE).toBe(0.125);
  });
});
