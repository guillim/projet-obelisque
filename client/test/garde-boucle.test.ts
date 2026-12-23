// T113 (B223, B224) : le câblage du garde-fou vers les places du public (jeu/boucle.ts). La vraie boucle tourne avec des images
// d'une durée simulée, le jeu autour d'elle remplacé par des doublures.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ now: 1000, ratio: 2, parti: false, places: 24, ambiance: 0 }));
vi.mock('../src/jeu/rendu', () => ({ render: () => {} }));
vi.mock('../src/hd', () => ({ HD_N: 2, hdActif: () => false, hdCouper: () => {}, hdDemarrer: async () => {}, hdEtat: () => ({ etat: 'repos', poses: [] }), hdTick: () => {} }));
vi.mock('../src/people', () => ({ prochesAvance: () => null }));
vi.mock('../src/prechauffe', () => ({ indicateur: () => ({ montrer: () => {}, cacher: () => {} }), prechauffer: () => null }));
vi.mock('../src/jeu/rapport', () => ({ brancherRapport: () => {}, noterFinesseChange: () => {}, noterImage: () => {}, rapportOuvert: () => false }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ throttle: 0 }) }));
vi.mock('../src/audio', () => ({ updateAmbience: () => {}, updateAudio: () => {}, updateConcert: () => {} }));
vi.mock('../src/jeu/monde', () => ({
  camera: {}, cars: [], DT: 1 / 60, FINESSE_CLE: 'f', me: {}, NIVEAU_0: 0, NIVEAUX: [2], get pixelRatio() { return m.ratio; }, setPixelRatio: (r: number) => { m.ratio = r; },
  PR_MAX: 2, PR_MIN: 0.75, refreshPedOn: () => {}, renderer: { setPixelRatio: () => {}, info: { render: { calls: 0 } } }, resize: () => {}, scene: {}, TEST: true,
  walker: { x: 0, y: 0 }, world: { setShadows: () => {} }, crowdShown: 36, setCrowdShown: () => {}, setSpecShown: () => {}, setAmbShown: () => {}, startEl: { style: {} },
  concertView: { quota: (n: number) => { m.places = n; } }, NEAR_SPEC: 24,
}));
vi.mock('../src/jeu/voiture', () => ({ driving: -1, mode: 'foot' }));
vi.mock('../src/jeu/pas', () => ({ netSend: () => {}, step: () => {} }));
vi.mock('../src/jeu/hud', () => ({ fpsEl: {}, hud: () => {}, setHudTick: () => {} }));
vi.mock('../src/jeu/etat', () => ({ get started() { return m.parti; }, setStarted: (v: boolean) => { m.parti = v; }, setNowMs: () => {}, nowMs: 0 }));
vi.mock('../src/jeu/reseau', () => ({ syncNet: () => {} }));
vi.mock('../src/jeu/foule', () => ({ concertClock: () => 0 }));

/** Une partie neuve à la finesse maximale ; `ips(r)` : cadence du téléphone à la finesse r. Rend, seconde après seconde, les places
 *  données au concert et la finesse posée. */
async function partie(ips: (r: number) => number, secondes: number) {
  vi.resetModules();
  Object.assign(m, { now: 1000, ratio: 2, parti: false, places: 24 });
  const { begin, frame } = await import('../src/jeu/boucle');
  begin(null);
  const out: { places: number; r: number }[] = [];
  for (let s = 0; s < secondes; s++) {
    const n = ips(m.ratio);
    for (let k = 0; k < n; k++) { m.now += 1000 / n + 1e-9; frame(m.now); }
    out.push({ places: m.places, r: m.ratio });
  }
  return out;
}
const changements = (v: number[]) => v.filter((x, i) => x !== (i ? v[i - 1] : 24));

beforeEach(() => {
  vi.spyOn(performance, 'now').mockImplementation(() => m.now);
  vi.stubGlobal('requestAnimationFrame', () => 0);
});

describe('T113 : garde-fou et places du public', () => {
  it('téléphone vraiment lent : les places suivent la finesse à la seconde même (12 à 6 s, 6 à 12 s)', async () => {
    const p = await partie(() => 20, 20);
    expect(p.map(x => x.places).indexOf(12)).toBe(5);
    expect(p.map(x => x.places).indexOf(6)).toBe(11);
    expect(p[5].r).toBe(1.625);
    expect(p[11].r).toBe(1.25);
    expect(changements(p.map(x => x.places))).toEqual([12, 6]);
  });
  it('téléphone qui tient x1,625 : la remontée rapide annulée ne fait pas aller les places 24, 12, 24, 12', async () => {
    const p = await partie(r => (r > 1.7 ? 30 : 60), 30);
    // le cas est bien joué : la finesse monte à 1,875 après être descendue à 1,625, puis y retombe
    expect(p.map(x => x.r).join(' ')).toContain('1.625 1.875 1.625');
    expect(changements(p.map(x => x.places))).toEqual([12]);
  });
});
