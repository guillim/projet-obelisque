// T113 (B223, B224) : le câblage du garde-fou vers les places du public (jeu/boucle.ts). La vraie boucle tourne avec des images
// d'une durée simulée, le jeu autour d'elle remplacé par des doublures.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ now: 1000, ratio: 2, parti: false, places: 24, test: true, paquets: 0, pose: true, accueil: 0, masques: 0, file: [] as ((t: number) => void)[], banc: null as null | { image(now: number): void; lancer(): string | null } }));
vi.mock('../src/jeu/rendu', () => ({ render: () => {}, imposerVue: () => {} }));
// l'écran de chargement et sa mémoire : la page n'existe pas ici
vi.mock('../src/hd', () => ({ HD_N: 2, hdMonu: (m: unknown) => m, hdActif: () => false, hdCouper: () => {}, hdMasquer: () => { m.masques++; }, hdAccueil: () => {}, hdRetenirPose: () => {}, hdPose: () => m.pose, hdDemarrer: async () => { m.paquets++; }, hdEtat: () => ({ etat: 'repos', poses: [], fichiers: [], ciel: false }), hdTick: () => {}, hdEnvoie: () => false, hdFini: () => true, hdAttendFinesse: () => false }));
vi.mock('../src/people', () => ({ prochesAvance: () => {}, prochesPartie: () => {}, prochesEtat: () => ({ etat: 'repos', modeles: [] }) }));
// ce que le banc (jeu/banc.ts) lit en plus de la boucle
vi.mock('@shared/balloon', () => ({ flying: () => false }));
vi.mock('../src/tuning', () => ({ foot: {} }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/passage', () => ({ enPassage: () => false, monde: 'jour' }));
vi.mock('../src/prechauffe', () => ({ indicateur: () => ({ fondre: () => { m.accueil++; } }), aPreparer: () => [], lierProgrammes: async () => {}, envoyerTextures: async () => {}, chaufferEnLots: async () => ({ ms: 0 }), graphiqueFini: async () => {} }));
vi.mock('../src/jeu/rapport', () => ({ brancherRapport: () => {}, noterFinesseChange: () => {}, noterImage: (now: number) => { m.banc?.image(now); }, brancherBanc: (b: typeof m.banc) => { m.banc = b; }, ouvrirRapport: () => {}, rapportOuvert: () => false }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ throttle: 0 }) }));
vi.mock('../src/audio', () => ({ updateAmbience: () => {}, updateAudio: () => {}, updateConcert: () => {}, unlockAudio: () => {} }));
vi.mock('../src/jeu/monde', () => ({
  camera: {}, cars: [], DT: 1 / 60, FINESSE_CLE: 'f', me: {}, NIVEAU_0: 0, NIVEAUX: [2, 1.375, 0.75], get pixelRatio() { return m.ratio; }, setPixelRatio: (r: number) => { m.ratio = r; },
  PR_MAX: 2, PR_MIN: 0.75, refreshPedOn: () => {}, renderer: { setPixelRatio: () => {}, getContext: () => ({ finish: () => {} }), info: { render: { calls: 0 }, programs: [] } }, resize: () => {}, scene: { userData: {}, children: [] }, get TEST() { return m.test; },
  walker: { x: 0, y: 0 }, wPrev: {}, meBody: { down: 0, stag: 0, fly: {} }, world: { setShadows: () => {}, avancer: () => 1 },  dessines: new Set(), people: { ready: Promise.resolve() }, FIGE: false, crowdShown: 36, setCrowdShown: () => {}, setSpecShown: () => {}, setAmbShown: () => {}, startEl: { style: {} },
  concertView: { quota: (n: number) => { m.places = n; } }, NEAR_SPEC: 24,
}));
vi.mock('../src/jeu/voiture', () => ({ driving: -1, mode: 'foot' }));
vi.mock('../src/jeu/pas', () => ({ netSend: () => {}, step: () => {} }));
vi.mock('../src/jeu/hud', () => ({ fpsEl: {}, hud: () => {}, setHudTick: () => {} }));
vi.mock('../src/jeu/etat', () => ({ get started() { return m.parti; }, setStarted: (v: boolean) => { m.parti = v; }, setNowMs: () => {}, nowMs: 0, abri: false, footYaw: 0, setFootYaw: () => {}, setAbri: () => {}, setVerrou: () => {} }));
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
  vi.stubGlobal('document', { hidden: false, getElementById: () => null, createElement: element, body: element(), addEventListener: () => {} });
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

// T444, T140 : la vraie préparation (boucle.ts, chauffer), réseau, dessin et programmes remplacés ; le calibrage et le départ sont vrais.
describe('T444 : tout est prêt avant l\'accueil, le départ est immédiat', () => {
  const tour = (): Promise<void> => new Promise(ok => setTimeout(ok, 0));
  /** Prépare jusqu'à `prêt` à la cadence `ips(finesse)` ; `avant` : appelé à chaque image tant que ce n'est pas prêt. */
  async function preparer(ips: (r: number) => number, o: Partial<typeof m> = {}, avant: (b: typeof import('../src/jeu/boucle'), t: number) => void = () => {}) {
    vi.resetModules();
    Object.assign(m, { now: 1000, ratio: 2, parti: false, places: 24, banc: null, test: false, paquets: 0, pose: true, accueil: 0, masques: 0, file: [], ...o });
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { m.file.push(f); return 0; });
    const b = await import('../src/jeu/boucle'), t0 = m.now;
    void b.chauffer(); b.frame(m.now);
    for (let k = 0; k < 6000 && !b.pret; k++) { await tour(); avant(b, m.now - t0); m.now += 1000 / ips(m.ratio); for (const f of m.file.splice(0)) f(m.now); }
    await tour();
    return { b, ms: m.now - t0 };
  }
  const secondes = (b: typeof import('../src/jeu/boucle'), ips: (r: number) => number, n: number): number[] => Array.from({ length: n }, () => {
    const k = ips(m.ratio); for (let i = 0; i < k; i++) { m.now += 1000 / k + 1e-9; b.frame(m.now); } return m.ratio; });

  it('les paquets sont demandés une fois ; l\'écran reste tant qu\'ils ne sont pas posés, puis le toucher part dans la même image', async () => {
    let tot = 0;
    const { b } = await preparer(() => 60, { pose: false }, (_, t) => { if (t > 3000) m.pose = true; else tot = Math.max(tot, m.accueil); });
    expect(tot).toBe(0);
    expect([b.pret, m.accueil, m.paquets, m.parti]).toEqual([true, 1, 1, false]);
    b.begin(null);
    expect(m.parti).toBe(true); expect(b.departs).toBe(1);
    secondes(b, () => 60, 3); expect(m.paquets).toBe(1);
  });
  it('réseau lent : l\'attente ajoutée est bornée à 15 s, puis le jeu part sans les paquets', async () => {
    const vif = await preparer(() => 60), lent = await preparer(() => 60, { pose: false });
    expect(lent.b.pret).toBe(true);
    expect(lent.ms - vif.ms).toBeGreaterThan(14500); expect(lent.ms - vif.ms).toBeLessThan(17000);
  });
  it('un départ demandé trop tôt (crochet de test) est retenu, puis donné une seule fois', async () => {
    let demande = false;
    const { b } = await preparer(() => 60, {}, x => { if (!demande) { demande = true; x.begin(null); expect(m.parti).toBe(false); } });
    expect([m.parti, b.departs]).toEqual([true, 1]);
  });
  it('finesse au minimum à la dernière visite : réglée d\'abord ; les paquets viennent si elle en sort, sinon le jeu part sans eux', async () => {
    let avantReglage = 0;
    const sorti = await preparer(() => 60, { ratio: 0.75 }, x => { if (!x.calibFait) avantReglage = m.paquets; });
    expect(avantReglage).toBe(0); expect([m.paquets, sorti.b.pret]).toEqual([1, true]);
    const reste = await preparer(r => (r > 0.75 ? 20 : 60), { ratio: 0.75 });
    expect([m.paquets, reste.b.pret, m.ratio]).toEqual([0, true, 0.75]);
    // en jeu, hd.ts les fait attendre une finesse tenue
    reste.b.begin(null); expect(m.paquets).toBe(1);
  });
  it('T140 : cadence bridée au calibrage, le pari est réglé en deux secondes ; les paquets étaient déjà là', async () => {
    const { b } = await preparer(() => 30);
    expect(b.calibFait).toMatchObject({ bride: true, finesse: 2, force: false }); expect(m.paquets).toBe(1);
    b.begin(null);
    expect(secondes(b, () => 30, 4)).toEqual([2, 0.75, 0.75, 0.75]);
    expect(m.places).toBe(6); expect([m.paquets, m.masques]).toEqual([1, 1]);
  });
});
