// Le bain de gong (shared/gong.ts, src/gong.ts) : la partition est la même partout et pour l'image et le son ; le contact de la
// mailloche tombe sur le coup sonore ; des voix tenues (aucun nœud par coup), des automations dans l'ordre du temps, tout arrêté
// et débranché à la sortie ; assez d'énergie au-dessus de 200 Hz pour un haut-parleur de téléphone. Contexte audio factice.
import { describe, expect, it, vi } from 'vitest';
import { bras, carillonsEntre, coupsEntre, CYCLE_GONG, GONGS, PARTIELS, PARTITION, BOURDON, dernierCoup } from '@shared/festival-gong';
import { bainJoue, majGong } from '../src/audio-gong';

function faux() {
  const n = { noeuds: 0, departs: 0, arrets: 0, debranches: 0, evts: 0, desordre: 0, mauvais: 0 };
  const param = () => { let dernier = -1; const ev = (v: number, t: number) => { if (t < dernier - 1e-9) n.desordre++; if (!Number.isFinite(v) || !Number.isFinite(t)) n.mauvais++; dernier = t; n.evts++; };
    return { value: 0, setValueAtTime: ev, linearRampToValueAtTime: ev, exponentialRampToValueAtTime: ev, setTargetAtTime: ev }; };
  const tous: { onended: null | (() => void) }[] = [];
  const noeud = (o: object = {}) => { n.noeuds++; const x = { connect: (d: unknown) => d, disconnect: () => { n.debranches++; }, start: () => { n.departs++; }, stop: () => { n.arrets++; }, onended: null as null | (() => void), ...o }; tous.push(x); return x; };
  const ctx = { currentTime: 0, destination: {}, createGain: () => noeud({ gain: param() }), createOscillator: () => noeud({ type: 'sine', frequency: param() }), createStereoPanner: () => noeud({ pan: param() }) };
  return { n, ctx, son: { ctx: ctx as unknown as BaseAudioContext, bruit: {} as AudioBuffer }, fins: () => { for (const x of tous) { const f = x.onended; x.onended = null; f?.(); } } };
}
function jouer(f: ReturnType<typeof faux>, t0: number, s: number, actif: boolean): number {
  for (let i = 0; i < Math.round(s * 60); i++) { const t = t0 + i / 60; f.ctx.currentTime = 500 + t; majGong(actif, t, 1, f.son); }
  return t0 + s;
}

describe('bain de gong : la partition', () => {
  it('même temps, mêmes coups ; dix coups et trois carillons par cycle de 96 s ; rien avant 0', () => {
    const a: number[] = [], b: number[] = [];
    coupsEntre(-10, 3 * CYCLE_GONG, t => a.push(t)); coupsEntre(-10, 3 * CYCLE_GONG, t => b.push(t));
    expect(a).toEqual(b); expect(a.length).toBe(3 * PARTITION.length); expect(a[0]).toBe(0);
    let c = 0; carillonsEntre(0, CYCLE_GONG, () => c++); expect(c).toBe(3);
    // découpé en petits morceaux, la même liste
    const d: number[] = []; for (let k = -60; k < 3 * CYCLE_GONG * 60; k++) coupsEntre(k / 60, (k + 1) / 60, x => d.push(x));
    expect(d).toEqual(a);
  });
  it('le contact de la mailloche tombe à moins d\'un pas du coup sonore, et le bras est au repos loin des coups', () => {
    for (let t = 0; t < 2 * CYCLE_GONG; t += 1 / 60) {
      const b = bras(t, 0), d = dernierCoup(t, 0);
      if (d.t >= 0 && t - d.t < 1 / 60) expect(b).toBeLessThan(-0.97);
      expect(b).toBeGreaterThanOrEqual(-1); expect(b).toBeLessThanOrEqual(1);
    }
    expect(bras(60, 0)).toBe(0);
  });
  it('au moins 45 % de l\'énergie au-dessus de 200 Hz (coups de force moyenne et bourdon)', () => {
    let haut = 0, tout = 0; const fMoy = PARTITION.reduce((s, c) => s + c.f, 0) / PARTITION.length;
    for (const G of GONGS) PARTIELS.rapport.forEach((r, i) => {
      const a = PARTIELS.niveau[i] * fMoy ** (1 + 0.25 * (r - 1)), e = a * a * 1.25 * PARTIELS.declin[i] / 2 * PARTITION.length / 2;   // deux sinus (1 et 0,5²), déclin exponentiel
      tout += e; if (G.f * r > 200) haut += e;
    });
    BOURDON.f.forEach((f, i) => { const a = BOURDON.niveau * BOURDON.poids[i], e = a * a / 2 * CYCLE_GONG; tout += e; if (f > 200) haut += e; });
    expect(haut / tout).toBeGreaterThan(0.45);
  });
});

describe('bain de gong : le son', () => {
  it('voix créées à l\'entrée, aucune ensuite ; automations dans l\'ordre ; tout s\'arrête et se débranche à la sortie, deux fois de suite', () => {
    vi.useFakeTimers();
    const f = faux(); let t = -3;
    t = jouer(f, t, 2, false); expect(f.n.noeuds).toBe(0); expect(bainJoue()).toBe(false);
    for (let tour = 0; tour < 2; tour++) {
      const avant = { ...f.n };
      t = jouer(f, t, 1, true); expect(bainJoue()).toBe(true);
      const n1 = f.n.noeuds - avant.noeuds, d1 = f.n.departs - avant.departs; expect(n1).toBeGreaterThan(50); expect(n1).toBeLessThan(120);
      t = jouer(f, t, CYCLE_GONG + 5, true);
      expect(f.n.noeuds - avant.noeuds).toBe(n1); expect(f.n.desordre).toBe(0); expect(f.n.mauvais).toBe(0);
      t = jouer(f, t, 0.1, false); expect(bainJoue()).toBe(false); expect(f.n.arrets - avant.arrets).toBe(d1);
      const e = f.n.evts; t = jouer(f, t, 5, false); expect(f.n.evts).toBe(e);
      f.fins(); vi.advanceTimersByTime(1100);
      expect(f.n.debranches - avant.debranches).toBe(n1);   // les voix et le bus
    }
    vi.useRealTimers();
  });
});
