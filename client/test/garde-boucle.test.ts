// T113 (B223, B224) : le câblage du garde-fou vers les places du public (jeu/boucle.ts). La vraie boucle tourne avec des images
// d'une durée simulée, le jeu autour d'elle remplacé par des doublures.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ now: 1000, ratio: 2, parti: false, places: 24, test: true, paquets: 0, degrade: false, file: [] as ((t: number) => void)[], banc: null as null | { image(now: number): void; lancer(): string | null } }));
vi.mock('../src/jeu/rendu', () => ({ render: () => {}, imposerVue: () => {} }));
vi.mock('../src/hd', () => ({ HD_N: 2, hdActif: () => false, hdCouper: () => {}, hdDemarrer: async () => { m.paquets++; }, hdEtat: () => ({ etat: 'repos', poses: [] }), hdTick: () => {}, hdEnvoie: () => false, hdFini: () => true, hdAttendFinesse: () => false }));
vi.mock('../src/people', () => ({ prochesAvance: (_: unknown, degrade: () => boolean) => { m.degrade = degrade(); return null; }, prochesEtat: () => ({ etat: 'repos', modeles: [] }) }));
// ce que le banc (jeu/banc.ts) lit en plus de la boucle
vi.mock('@shared/balloon', () => ({ flying: () => false }));
vi.mock('../src/tuning', () => ({ foot: {} }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/passage', () => ({ enPassage: () => false, monde: 'jour' }));
vi.mock('../src/prechauffe', () => ({ indicateur: () => ({ montrer: () => {}, cacher: () => {} }), prechauffer: () => null }));
vi.mock('../src/jeu/rapport', () => ({ brancherRapport: () => {}, noterFinesseChange: () => {}, noterImage: (now: number) => { m.banc?.image(now); }, brancherBanc: (b: typeof m.banc) => { m.banc = b; }, ouvrirRapport: () => {}, rapportOuvert: () => false }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ throttle: 0 }) }));
vi.mock('../src/audio', () => ({ updateAmbience: () => {}, updateAudio: () => {}, updateConcert: () => {}, unlockAudio: () => {} }));
vi.mock('../src/jeu/monde', () => ({
  camera: {}, cars: [], DT: 1 / 60, FINESSE_CLE: 'f', me: {}, NIVEAU_0: 0, NIVEAUX: [2, 1.375, 0.75], get pixelRatio() { return m.ratio; }, setPixelRatio: (r: number) => { m.ratio = r; },
  PR_MAX: 2, PR_MIN: 0.75, refreshPedOn: () => {}, renderer: { setPixelRatio: () => {}, compileAsync: async () => {}, getContext: () => ({ finish: () => {} }), info: { render: { calls: 0 } } }, resize: () => {}, scene: {}, get TEST() { return m.test; },
  walker: { x: 0, y: 0 }, wPrev: {}, meBody: { down: 0, stag: 0, fly: {} }, world: { setShadows: () => {} }, crowdShown: 36, setCrowdShown: () => {}, setSpecShown: () => {}, setAmbShown: () => {}, startEl: { style: {} },
  concertView: { quota: (n: number) => { m.places = n; } }, NEAR_SPEC: 24,
}));
vi.mock('../src/jeu/voiture', () => ({ driving: -1, mode: 'foot' }));
vi.mock('../src/jeu/pas', () => ({ netSend: () => {}, step: () => {} }));
vi.mock('../src/jeu/hud', () => ({ fpsEl: {}, hud: () => {}, setHudTick: () => {} }));
vi.mock('../src/jeu/etat', () => ({ get started() { return m.parti; }, setStarted: (v: boolean) => { m.parti = v; }, setNowMs: () => {}, nowMs: 0, footYaw: 0, setFootYaw: () => {}, setAbri: () => {}, setVerrou: () => {} }));
vi.mock('../src/jeu/reseau', () => ({ syncNet: () => {} }));
vi.mock('../src/jeu/foule', () => ({ concertClock: () => 0 }));
// comme le rendu et l'interface : les sons des corps (T116) montent, dès l'import, des domaines qui construisent leurs objets dans la scène
vi.mock('../src/jeu/sons', () => ({ sonner: () => {} }));
vi.mock('../src/jeu/trottinette', () => ({ regimeMonture: () => [0, 0, 0] }));
vi.mock('../src/jeu/cube', () => ({ imageCube: () => {} }));

/** Une partie neuve à la finesse `depart` ; `ips(r)` : cadence du téléphone à la finesse r. Rend, seconde après seconde, les places
 *  données au concert et la finesse posée. */
async function partie(ips: (r: number) => number, secondes: number, depart = 2, banc = false) {
  vi.resetModules();
  Object.assign(m, { now: 1000, ratio: depart, parti: false, places: 24, banc: null, test: true });
  const { begin, frame } = await import('../src/jeu/boucle');
  begin(null);
  if (banc) expect((await import('../src/jeu/banc')).lancerBanc()).toBeNull();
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
  vi.stubGlobal('location', { search: '' });
  const element = () => ({ style: {}, append: () => {}, appendChild: () => {}, addEventListener: () => {} });
  vi.stubGlobal('document', { hidden: false, createElement: element, body: element(), addEventListener: () => {} });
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
  it('banc : le garde-fou figé avant le délai de hausse, les places prennent quand même ce que permet la finesse tenue', async () => {
    const p = await partie(() => 60, 20, 1.25, true);
    // parti à x1,25, x2 en 3 s, figé 4 s plus tard : la hausse par le garde-fou seul (6 s) n'aurait pas eu lieu
    expect(p[2].r).toBe(2);
    expect(p[5].places).toBe(12);
    expect(p[19].places).toBe(24);
  });
});

// T140 dans la vraie boucle : calibrage à 30 i/s à toutes les finesses (cadence bridée), puis départ. Le pari retient les paquets.
describe('T140 : le pari du départ retient les paquets', () => {
  /** Rend les paquets demandés au départ, puis après chaque seconde de jeu, et la finesse. */
  async function depart(ips: (r: number, s: number) => number, secondes: number, banc = false) {
    vi.resetModules();
    Object.assign(m, { now: 1000, ratio: 2, parti: false, places: 24, banc: null, test: false, paquets: 0, degrade: false, file: [] });
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { m.file.push(f); return 0; });
    const { begin, frame, chauffer, calibFait } = await import('../src/jeu/boucle');
    expect(calibFait).toBeNull();
    const lancer = banc ? (await import('../src/jeu/banc')).lancerBanc : null;
    chauffer();
    // deux tâches du préchauffage, entre lesquelles les promesses se dénouent
    for (let k = 0; k < 4; k++) { await new Promise(ok => setTimeout(ok, 0)); for (const f of m.file.splice(0)) f(m.now); }
    for (let k = 0; k < 200 && !(await import('../src/jeu/boucle')).pret; k++) { m.now += 1000 / 30; frame(m.now); }
    expect((await import('../src/jeu/boucle')).calibFait).toMatchObject({ bride: true, finesse: 2, force: false });
    expect(m.degrade).toBe(true);
    if (lancer) expect(lancer()).toBeNull(); else begin(null);
    const out = [{ paquets: m.paquets, r: m.ratio }];
    for (let s = 0; s < secondes; s++) {
      const n = ips(m.ratio, s);
      for (let k = 0; k < n; k++) { m.now += 1000 / n + 1e-9; frame(m.now); }
      out.push({ paquets: m.paquets, r: m.ratio });
    }
    return out;
  }
  it('rien au départ ni à 52 i/s ; demandés une seule fois après la première seconde à 60', async () => {
    const p = await depart((_, s) => (s < 3 ? 52 : 60), 8);
    expect(p.map(x => x.paquets)).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1]);
    expect(p.every(x => x.r === 2)).toBe(true);
  });
  it('pari perdu en deux secondes : x0,75, et les paquets (qui attendent alors la finesse) sont demandés', async () => {
    const p = await depart(() => 30, 4);
    expect(p.map(x => x.r)).toEqual([2, 2, 0.75, 0.75, 0.75]);
    expect(p.map(x => x.paquets)).toEqual([0, 0, 0, 1, 1]);
    expect(m.places).toBe(6);
  });
  it('banc à 52 i/s : le garde-fou figé ne lâche pas les paquets pendant les mesures', async () => {
    const p = await depart(() => 52, 60, true);
    expect(p.map(x => x.paquets).every(n => n === 0)).toBe(true);
  });
});
