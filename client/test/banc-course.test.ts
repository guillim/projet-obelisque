/// <reference types="vite/client" />
// T60 : le déroulement du banc (jeu/banc.ts), le jeu autour de lui remplacé par des doublures.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  ratio: 2, garde: true, fini: true, hd: { etat: 'actif', poses: ['a', 'b'], ciel: true }, proches: { etat: 'actif', modeles: ['h1'] },
  attend: false, ombre: true, foule: 36, arreter: () => {}, texte: '', walker: { x: 1, y: 2, h: 0.5, vx: 0, vy: 0 }, cap: 0.25, verrou: false, abri: false, monde: 'jour', parti: false, rapport: '',
  banc: null as null | { image(now: number): void; lancer(): string | null; enCours(): boolean }, ecoute: () => {}, son: 0,
}));
vi.mock('@shared/balloon', () => ({ flying: () => false }));
vi.mock('../src/audio', () => ({ unlockAudio: () => { m.son++; } }));
vi.mock('../src/hd', () => ({ HD_N: 2, hdEtat: () => m.hd, hdFini: () => m.fini, hdAttendFinesse: () => m.attend }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('../src/people', () => ({ prochesEtat: () => m.proches }));
vi.mock('../src/tuning', () => ({ foot: { camDist: 4.7, camHeight: 2.35 } }));
vi.mock('../src/jeu/monde', () => ({
  camera: { fov: 60, position: { set: () => {} }, lookAt: () => {}, updateProjectionMatrix: () => {} }, get crowdShown() { return m.foule; }, meBody: { down: 0, stag: 0, fly: {} },
  PR_MAX: 2, PR_MIN: 0.75, get pixelRatio() { return m.ratio; }, renderer: { info: { render: { calls: 100, triangles: 1000 } } }, scene: {}, walker: m.walker, wPrev: {},
}));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot' }));
vi.mock('../src/jeu/etat', () => ({ get footYaw() { return m.cap; }, setFootYaw: (v: number) => { m.cap = v; }, setAbri: (v: boolean) => { m.abri = v; }, setVerrou: (v: boolean) => { m.verrou = v; }, get started() { return m.parti; } }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/passage', () => ({ enPassage: () => false, get monde() { return m.monde; } }));
vi.mock('../src/jeu/rendu', () => ({ imposerVue: () => {} }));
vi.mock('../src/jeu/rapport', () => ({ brancherBanc: (b: typeof m.banc) => { m.banc = b; }, ouvrirRapport: (t: string) => { m.rapport = t; } }));
vi.mock('../src/jeu/boucle', () => ({ begin: () => { m.parti = true; }, calerPlaces: () => {}, setGardeOn: (v: boolean) => { m.garde = v; }, get shadowsOn() { return m.ombre; } }));

// le seul texte posé par le banc est son titre, le seul clic écouté celui d'ARRÊTER
const element = () => ({ style: {} as Record<string, string>, set textContent(t: string) { m.texte = t; }, append: () => {}, appendChild: () => {}, addEventListener: (_: string, f: () => void) => { m.arreter = f; } });
vi.stubGlobal('location', { search: '' });
vi.stubGlobal('document', { hidden: false, createElement: element, body: element(), addEventListener: (_: string, f: () => void) => { m.ecoute = f; } });
await import('../src/jeu/banc');
const source = (await import('../src/jeu/banc.ts?raw')).default + (await import('../src/jeu/banc-parcours.ts?raw')).default;

let now = 0;
/** Joue `s` secondes d'images espacées de `pas` ms. */
const jouer = (s: number, pas = 20) => { for (let i = 0; i < s * 1000 / pas; i++) m.banc!.image(now += pas); };
const lignes = () => m.rapport.split('\n').map(l => l.trim());

describe('déroulement du banc (T60)', () => {
  beforeEach(() => {
    // le banc d'un essai précédent est mené à son terme
    Object.assign(m, { fini: true, ratio: 2, attend: false, ombre: true, foule: 36 }); jouer(120);
    Object.assign(m, { rapport: '', garde: true, parti: false, hd: { etat: 'actif', poses: ['a', 'b'], ciel: true }, cap: 0.25 });
    Object.assign(m.walker, { x: 1, y: 2, h: 0.5 });
  });

  it('part avec le son, tient la finesse puis rend la place, la main et le garde-fou', () => {
    m.son = 0;
    expect(m.banc!.lancer()).toBeNull();
    expect(m.son).toBe(1);
    jouer(3);
    expect([m.garde, m.verrou, m.abri]).toEqual([true, true, true]);
    jouer(2);
    expect(m.garde).toBe(false);
    jouer(40);
    expect(m.banc!.enCours()).toBe(false);
    expect([m.garde, m.verrou, m.abri, m.walker.x, m.walker.y, m.cap]).toEqual([true, false, false, 1, 2, 0.25]);
    expect(lignes().filter(l => l.includes('i/s en moyenne'))).toHaveLength(5);
    expect(m.rapport).not.toContain('maximale');
  });

  it('exclut l\'installation, en images comme en durée', () => {
    m.banc!.lancer(); jouer(4.5);
    // un à-coup de 2 s pendant l'installation de la première vue ne l'épuise pas et n'est pas mesuré
    jouer(4, 2000); jouer(40);
    expect(lignes()[1]).toContain('50 i/s en moyenne (251 images en 5.0 s), médiane 20 ms, 1 % lent 20 ms');
  });

  it('attend une finesse qui ne change plus, et dit quand l\'attente maximale est atteinte', () => {
    m.ratio = 0.75; m.banc!.lancer();
    jouer(5); m.ratio = 1; jouer(5); m.ratio = 1.25; jouer(7);
    expect(m.garde).toBe(true);
    jouer(2);
    expect(m.garde).toBe(false);
    jouer(40);
    expect(m.rapport).toContain('finesse x1.250');
    expect(m.rapport).not.toContain('maximale');
    m.rapport = ''; m.banc!.lancer();
    for (let i = 0; i < 16; i++) { m.ratio = i % 2 ? 1 : 1.25; jouer(3); }
    expect(m.garde).toBe(false);
    jouer(40);
    expect(m.rapport).toContain('attente maximale atteinte (45 s)');
  });

  it('attend les paquets complets et marque la vue où quelque chose arrive', () => {
    m.fini = false; m.banc!.lancer(); jouer(20);
    expect(m.garde).toBe(true);
    m.fini = true; jouer(5);
    expect(m.garde).toBe(false);
    jouer(3); m.hd = { ...m.hd, ciel: false }; jouer(40);
    const marques = lignes().filter(l => l.startsWith('finesse')).map(l => l.includes('arrivé pendant la vue'));
    expect(marques).toEqual([true, false, false, false, false]);
  });

  it('refuse hors de la place de jour, sans rien toucher ni rien nommer', () => {
    Object.assign(m, { parti: true, monde: 'nuit' });
    expect(m.banc!.lancer()).toBe('PAS DISPONIBLE ICI');
    jouer(60);
    expect([m.banc!.enCours(), m.rapport, m.garde, m.verrou, m.abri, m.walker.x, m.cap]).toEqual([false, '', true, false, false, 1, 0.25]);
    m.monde = 'jour';
  });

  it('ne charge ni ne nomme la fête', () => {
    expect(source).not.toMatch(/decor\/nuit|preparerNuit|basculerNuit|festival|Playa|Fête/i);
  });

  it('reprend la vue après un passage en arrière-plan', () => {
    m.banc!.lancer(); jouer(8);
    m.ecoute(); now += 60000; jouer(45);
    expect(m.rapport).toContain('1 passage(s) en arrière-plan');
    expect(lignes()[1]).toContain('(251 images en 5.0 s)');
  });

  it('montre l\'avancement pendant l\'attente', () => {
    m.fini = false; m.banc!.lancer(); jouer(1);
    expect(m.texte).toContain('0 s (45 s au plus)');
    jouer(12);
    expect(m.texte).toContain('12 s (45 s au plus)');
  });

  it('ARRÊTER pendant l\'attente rend la place, la main et le garde-fou, et ouvre le rapport', () => {
    m.fini = false; m.banc!.lancer(); jouer(3);
    expect([m.verrou, m.abri]).toEqual([true, true]);
    Object.assign(m.walker, { x: 9, y: 9 }); m.arreter();
    expect(m.banc!.enCours()).toBe(false);
    expect([m.garde, m.verrou, m.abri, m.walker.x, m.walker.y]).toEqual([true, false, false, 1, 2]);
    expect(m.rapport).toContain('arrêté avant la fin');
    jouer(60);
    expect(m.rapport).not.toContain('i/s en moyenne');
  });

  it('n\'attend pas 45 s des paquets retenus par la finesse au minimum, photos écartées', () => {
    Object.assign(m, { fini: false, attend: true, ratio: 0.75, hd: { etat: 'ignore', poses: [], ciel: false } });
    m.banc!.lancer(); jouer(10);
    expect(m.garde).toBe(false);
    jouer(40);
    expect(m.rapport).not.toContain('maximale');
    expect(m.rapport).not.toContain('encore en route');
  });

  it('dit sur chaque vue que l\'ombre ou la foule est coupée, et rien sinon', () => {
    m.banc!.lancer(); jouer(50);
    expect(m.rapport).not.toMatch(/coupée|réduite/);
    m.rapport = ''; Object.assign(m, { ombre: false, foule: 12 }); m.banc!.lancer(); jouer(50);
    expect(lignes().filter(l => l.startsWith('finesse') && l.includes(', ombre coupée, foule réduite'))).toHaveLength(5);
  });
});
