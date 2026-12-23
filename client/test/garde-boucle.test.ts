// T113 (B223, B224) : le câblage du garde-fou vers les places du public (jeu/boucle.ts). La vraie boucle tourne avec des images
// d'une durée simulée, le jeu autour d'elle remplacé par des doublures.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ now: 1000, ratio: 2, parti: false, places: 24, banc: null as null | { image(now: number): void; lancer(): string | null } }));
vi.mock('../src/jeu/rendu', () => ({ render: () => {}, imposerVue: () => {} }));
vi.mock('../src/hd', () => ({ HD_N: 2, hdActif: () => false, hdCouper: () => {}, hdDemarrer: async () => {}, hdEtat: () => ({ etat: 'repos', poses: [] }), hdTick: () => {}, hdFini: () => true, hdAttendFinesse: () => false }));
vi.mock('../src/people', () => ({ prochesAvance: () => null, prochesEtat: () => ({ etat: 'repos', modeles: [] }) }));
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
  camera: {}, cars: [], DT: 1 / 60, FINESSE_CLE: 'f', me: {}, NIVEAU_0: 0, NIVEAUX: [2], get pixelRatio() { return m.ratio; }, setPixelRatio: (r: number) => { m.ratio = r; },
  PR_MAX: 2, PR_MIN: 0.75, refreshPedOn: () => {}, renderer: { setPixelRatio: () => {}, info: { render: { calls: 0 } } }, resize: () => {}, scene: {}, TEST: true,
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

/** Une partie neuve à la finesse `depart` ; `ips(r)` : cadence du téléphone à la finesse r. Rend, seconde après seconde, les places
 *  données au concert et la finesse posée. */
async function partie(ips: (r: number) => number, secondes: number, depart = 2, banc = false) {
  vi.resetModules();
  Object.assign(m, { now: 1000, ratio: depart, parti: false, places: 24, banc: null });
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
