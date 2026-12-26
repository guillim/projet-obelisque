// T444 : l'avancement et les secondes annoncées (jeu/avancement.ts), sur des téléphones simulés avec le vrai barème ; puis le barème
// lui-même (chaque unité du montage y est) et les lots du préchauffage (prechauffe.ts), sans page ni carte graphique.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Avancement, type Unite } from '../src/jeu/avancement';
import PAGE from '../index.html?raw';
import { borner, lignesLots, RAPPORT_MAX } from '../src/jeu/rapport-lignes';
import SCENE from '../src/scene.ts?raw';
import MONDE from '../src/jeu/monde.ts?raw';
import TRACES from './charge-traces.json?raw';
import BOUCLE from '../src/jeu/boucle.ts?raw';

let UNITES: readonly Unite[];
beforeAll(async () => {
  vi.stubGlobal('location', { hash: '#test', search: '' }); vi.stubGlobal('document', { getElementById: () => ({ dataset: {}, style: {}, classList: { add: () => {} } }) });
  UNITES = (await import('../src/jeu/chargement')).UNITES;
  vi.unstubAllGlobals();
});

/** `carte` : ms par millier de caractères de programme dessiné ; `essai` : ce que l'essai en dit, sur le vrai prix (0 : pas de réponse). */
interface Tel { page: number; calcul: number; programmes: number; reseau: number; carte: number; essai?: number }
type Lu = [t: number, part: number, resteS: number | null, plusLong: boolean, etape: string];
/** Joue un chargement ; rend les lectures et la durée réelle. `reseau` : ms des paquets, à côté du reste. */
function charger(tel: Tel, memoire: Record<string, number> | null = null) {
  const a = new Avancement(UNITES, memoire, 15000), l: Lu[] = [];
  let t = tel.page, debutR = -1; const lire = () => { if (debutR < 0) a.reseau(t + tel.reseau); else { a.reseau(debutR + tel.reseau); if (t - debutR >= tel.reseau) a.finit('paquets', t); } const x = a.lire(t); l.push([t, x.part, x.resteS, x.plusLong, x.etape]); };
  for (const u of UNITES) {
    if (u.genre === 'reseau') continue;
    if (u.nom === 'differes') { debutR = t; a.commence('paquets', t); }
    a.commence(u.nom, t);
    const fil = u.ms * (u.genre === 'horloge' ? 1 : u.genre === 'programmes' ? tel.programmes : tel.calcul), duree = u.nom === 'paquets-attente' ? Math.max(0, Math.min(15000, debutR + tel.reseau - t)) : fil + Math.min(u.max ?? Infinity, (u.poids ?? 0) * tel.carte);
    // un calcul bloque le fil : on ne lit qu'après ; le reste se lit au fil de l'eau, avec sa part faite
    const pas = u.genre === 'calcul' ? 1 : u.genre === 'graphique' ? 12 : Math.max(1, Math.ceil(duree / 200)), t0 = t;
    for (let k = 1; k <= pas; k++) {
      const fin = t0 + duree * k / pas; while (t + 200 < fin && u.genre !== 'calcul') { t += 200; lire(); }
      t = fin; if (u.genre === 'programmes') a.fraction(u.nom, k / pas, t); if (u.nom.startsWith('lots')) a.lots(u.nom, k / pas, k / pas, u.poids!, t); lire();
    }
    a.finit(u.nom, t); if (u.nom === 'paquets-attente') a.finit('paquets', t);
    if (u.nom === 'essai-carte' && tel.essai !== 0) a.graphique(tel.carte * (tel.essai ?? 1), tel.programmes * (tel.essai ?? 1));
  }
  return { l, fin: t, memoire: a.memoire() };
}
const TELS: [string, Tel][] = [];
for (const calcul of [0.5, 1, 2, 4]) for (const programmes of [0.3, 1, 3, 8]) for (const carte of [0, 1, 4, 12]) for (const reseau of [500, 6000, 60000]) TELS.push([`calcul ×${calcul}, programmes ×${programmes}, carte ${carte}, paquets ${reseau} ms`, { page: reseau > 500 ? 6000 : 300, calcul, programmes: programmes * calcul, carte, reseau }]);
const derniere = (l: readonly Lu[], t: number): Lu | undefined => { const k = l.filter(x => x[0] <= t); return k[k.length - 1]; };
/** L'annonce lue à `q` de la durée, et le temps qui restait vraiment (s). */
const aPart = (l: readonly Lu[], fin: number, q: number): [number | null, number] => [derniere(l, fin * q)?.[2] ?? null, fin * (1 - q) / 1000];
const tiers = ([dit, vrai]: [number | null, number]): boolean => dit !== null && Math.abs(dit - vrai) <= 0.3 * vrai;
const deuxTiers = ([dit, vrai]: [number | null, number]): boolean => dit !== null && Math.abs(dit - vrai) <= Math.max(2, 0.25 * vrai);

describe('T444, T472 : avancement et temps restant', () => {
  it(`${TELS.length} téléphones, deux visites : la part ne recule pas et ne finit pas avant la fin ; le temps ne remonte qu'une fois, et le dit`, () => {
    for (const [nom, tel] of TELS) for (const visite of [1, 2]) {
      const v1 = charger(tel), { l } = visite === 1 ? v1 : charger(tel, v1.memoire);
      let p = 0, s = Infinity, rallonges = 0;
      for (const [t, part, reste, plusLong] of l) {
        expect(part, `${nom} à ${t}`).toBeGreaterThanOrEqual(p); expect(part).toBeLessThan(1); p = part;
        if (reste === null) continue;
        if (plusLong) rallonges++; else expect(reste, `${nom} à ${t}`).toBeLessThanOrEqual(s);
        expect(reste).toBeGreaterThan(0); s = reste;
      }
      expect(rallonges, nom).toBeLessThanOrEqual(1);
    }
  });
  it('rien d\'annoncé avant l\'essai de la carte ; sans réponse de sa part, seulement quand les lots ont parlé', () => {
    const tel = { page: 300, calcul: 1, programmes: 1, carte: 3, reseau: 500 }, avant = (l: readonly Lu[]) => l.findIndex(x => x[2] !== null), iEssai = UNITES.findIndex(u => u.nom === 'essai-carte');
    expect(avant(charger(tel).l)).toBeGreaterThanOrEqual(iEssai);
    const { l, fin } = charger({ ...tel, essai: 0 }), k = avant(l);
    expect(l[k][0]).toBeGreaterThan(300 + UNITES.slice(0, UNITES.findIndex(u => u.nom === 'lots')).reduce((s, u) => s + (u.genre === 'reseau' ? 0 : u.ms), 0));
    expect(Math.abs(l[k][2]! - (fin - l[k][0]) / 1000)).toBeLessThan(0.2 * (fin - l[k][0]) / 1000);
  });
  it('« quelques secondes » (moins de 4 s) n\'est jamais dit quand il en reste plus de 9 (réseau régulier)', () => {
    for (const [nom, tel] of TELS) for (const essai of [0.5, 1, 2]) { const { l, fin } = charger({ ...tel, essai });
      for (const [t, , dit] of l) if (dit !== null && dit < 4) expect((fin - t) / 1000, `${nom}, essai ×${essai}, à ${Math.round(t)}`).toBeLessThan(9); }
  });
  it('un essai deux fois trop court ou trop long : juste aux deux tiers quand même', () => {
    for (const carte of [1, 3, 8]) for (const essai of [0.5, 2]) { const { l, fin } = charger({ page: 300, calcul: 1, programmes: 1, carte, reseau: 500, essai }), x = aPart(l, fin, 0.66); expect(deuxTiers(x), `${carte} ×${essai} : ${x}`).toBe(true); }
  });
  it('la durée d\'une visite ne fausse pas la suivante : carte lente puis rapide, rapide puis lente, téléphone deux fois plus lent', () => {
    const r: Tel = { page: 300, calcul: 1, programmes: 1, carte: 0.05, reseau: 500 }, lent = { ...r, carte: 3.5, essai: 0.7 }, chaud = { ...r, calcul: 2, programmes: 2 };
    for (const [a, b] of [[lent, r], [r, lent], [chaud, r], [r, chaud], [lent, lent]]) { const v = charger(b, charger(a).memoire), x = aPart(v.l, v.fin, 0.33), y = aPart(v.l, v.fin, 0.66); expect(tiers(x), `tiers ${x}`).toBe(true); expect(deuxTiers(y), `deux tiers ${y}`).toBe(true); }
    // et la mémoire sert : l'essai qui se trompait à la première visite ne se trompe plus autant à la seconde
    const v1 = charger(lent), v2 = charger(lent, v1.memoire), ecart = (v: typeof v1) => { const [d, k] = aPart(v.l, v.fin, 0.25); return Math.abs(d! - k); };
    expect(v1.memoire.rapport).toBeCloseTo(1 / 0.7, 1); expect(ecart(v2)).toBeLessThan(ecart(v1));
  });
  // premier retour d'iPhone (26 déc.) : 90 % de l'attente sur une seule phrase, celle des lots
  for (const carte of [6, 9, 12]) it(`les lots prennent presque toute l'attente (carte ${carte}) : barre, thèmes et temps avancent du début à la fin`, () => {
    const lots = UNITES.find(u => u.nom === 'lots')!, { l, fin } = charger({ page: 300, calcul: 0.3, programmes: 0.3, carte, reseau: 500, essai: 0.65 }), dureeLots = lots.poids! * carte;
    expect(fin).toBeGreaterThan(30000); expect(fin).toBeLessThan(70000); expect(dureeLots / fin).toBeGreaterThan(0.7);
    for (let q = 0.2; q < 0.95; q += 0.1) { const a = derniere(l, fin * q)!, b = derniere(l, fin * (q + 0.05))!; expect(b[1] - a[1], `barre de ${q}`).toBeGreaterThan(0.025); expect(b[1] - a[1], `barre de ${q}`).toBeLessThan(0.1); }
    for (const q of [0.33, 0.5, 0.66, 0.9]) { const x = aPart(l, fin, q); expect((q < 0.5 ? tiers : deuxTiers)(x), `à ${q} : ${x}`).toBe(true); }
    // aucun thème ne tient plus d'un huitième de l'attente, et aucun ne revient dans les lots
    const suite: [string, number][] = []; for (const [t, , , , e] of l) if (suite[suite.length - 1]?.[0] !== e) suite.push([e, t]);
    suite.forEach(([e, t], i) => expect((suite[i + 1]?.[1] ?? fin) - t, e).toBeLessThan(fin / 8)); expect(new Set(lots.themes).size).toBe(lots.themes!.length);
  });
  it('paquets et lots attendent ensemble : leur durée n\'est pas comptée deux fois', () => {
    const tel = { page: 300, calcul: 1, programmes: 1, carte: 3, reseau: 500 }, seul = charger(tel), avec = charger({ ...tel, reseau: 9000 });
    expect(avec.fin).toBe(seul.fin); expect(aPart(avec.l, avec.fin, 0.5)[0]).toBe(aPart(seul.l, seul.fin, 0.5)[0]);
  });
});

/** Chargements enregistrés dans la vraie page (T472, cas a à e, PROGRESS.md) : les appels faits à l'estimateur, à leurs instants. */
type Trace = { cas: string; fin: number; appels: [number, string, ...(string | number)[]][] };
describe('T472 : chargements enregistrés, rejoués', () => {
  const traces = JSON.parse(TRACES) as Trace[];
  const rejouer = (x: Trace, sans: string[] = []) => { const a = new Avancement(UNITES, null, 15000), l: Lu[] = [];
    for (const [t, quoi, ...v] of x.appels) { if (sans.includes(quoi)) continue;
      if (quoi === 'lire') { const r = a.lire(t); l.push([t, r.part, r.resteS, r.plusLong, r.etape]); } else (a as unknown as Record<string, (...v: unknown[]) => void>)[quoi](...v, ...(['commence', 'finit', 'fraction', 'lots'].includes(quoi) ? [t] : [])); }
    return l; };
  it('les cinq cas y sont, rapides et lents', () => { expect(traces.map(x => x.cas)).toEqual(['a', 'b', 'c', 'd', 'e']); });
  for (const x of traces) it(`cas ${x.cas} : au tiers à 30 % près, aux deux tiers à 25 % ou 2 s ; la barre suit le temps`, () => {
    // la barre ne recule jamais : quand l'essai a sous-estimé la carte (c, d : 25 points d'avance au tiers), elle attend le temps réel sans s'arrêter
    const l = rejouer(x), t1 = aPart(l, x.fin, 0.33), t2 = aPart(l, x.fin, 0.66); expect(tiers(t1), `tiers ${t1}`).toBe(true); expect(deuxTiers(t2), `deux tiers ${t2}`).toBe(true);
    for (const q of [0.33, 0.5, 0.66, 0.9]) expect(Math.abs(derniere(l, x.fin * q)![1] - q), `barre à ${q}`).toBeLessThan('cd'.includes(x.cas) ? 0.27 : 0.15);
  });
  it('sans rien mesurer de la carte graphique (ni essai, ni lots), les cas à carte lente échouent', () => {
    for (const x of traces.filter(y => 'cde'.includes(y.cas))) expect(tiers(aPart(rejouer(x, ['graphique', 'lots']), x.fin, 0.33)), x.cas).toBe(false);
  });
});

describe('T472 : rapport iPhone', () => {
  it('les lots : une ligne, puis les dix plus lents, chacun court', () => {
    const lent = (k: number) => ({ ms: 900 - k, filMs: 20.4, carteMs: 880 - k, etats: 3, matieres: k ? ['MeshLambertMaterial de sol', 'MeshLambertMaterial de sol', 'MeshLambertMaterial de sans nom', ''] : Array.from({ length: 12 }, (_, i) => `matiere-${i}`) });
    const l = lignesLots({ lots: 108, etats: 148, dessins: 160, omis: 400, ms: 32000.4, filMs: 1200, carteMs: 30000, questionsMs: 300, lents: Array.from({ length: 10 }, (_, k) => lent(k)) });
    expect(l).toHaveLength(12); expect(l[0]).toBe('lots : 108 en 32000 ms (fil 1200, attente de la carte 30000, questions aux programmes 300), 148 états, 160 dessins, 400 omis');
    expect(l[3]).toBe('  899 : 20+879, 3, Lambert de sol+Lambert+sans nom'); for (const x of l.slice(2)) expect(x.length).toBeLessThan(100); expect(lignesLots({ lots: 0, etats: 0, dessins: 0, omis: 0, ms: 0, filMs: 0, carteMs: 0, questionsMs: 0, lents: [] })).toHaveLength(1);
  });
  it('trop long : les changements du milieu partent, le premier, le dernier et tout le reste restent', () => {
    const c = Array.from({ length: 40 }, (_, k) => `changement ${k} ${'x'.repeat(60)}`), court = borner(['tête'], c.slice(0, 5), ['fin']); expect(court).toContain('changement 2 ');
    const t = borner(['tête'], c, ['m'.repeat(2500), 'fin']); expect(t.length).toBeLessThanOrEqual(RAPPORT_MAX); for (const x of ['tête', 'changement 0 ', 'changement 39 ', 'retirés)', 'fin']) expect(t).toContain(x); expect(t).not.toContain('changement 20 ');
  });
});

describe('T472 : arrivée des paquets', () => {
  const f = (startTime: number, responseEnd: number, encodedBodySize: number) => ({ startTime, responseEnd, encodedBodySize });
  let fin: typeof import('../src/jeu/chargement').finReseau;
  beforeAll(async () => { vi.stubGlobal('location', { hash: '#test', search: '' }); vi.stubGlobal('document', { getElementById: () => ({ dataset: {}, style: {}, classList: { add: () => {} } }) }); fin = (await import('../src/jeu/chargement')).finReseau; vi.unstubAllGlobals(); });
  it('d\'après la page avant le premier fichier, puis d\'après les fichiers reçus ; tout reçu : rien à attendre', () => {
    expect(fin(3000, [], 0, false)).toBe(-1); expect(fin(3000, [], 1000, false)).toBeCloseTo(3000 + 6800 / 0.7, 0);
    expect(fin(5000, [f(3000, 4000, 1e6), f(4000, 5000, 1e6)], 1e9, false)).toBeCloseTo(5000 + (6.8e6 * 0.98 - 2e6) / 1000, 0);
    expect(fin(9000, [f(3000, 9000, 6.8e6)], 1000, false)).toBe(9000);
  });
  it('le réseau s\'arrête : la fin recule au lieu de rester à portée ; fichiers gardés par le téléphone : rien à attendre', () => {
    const l = [f(3000, 5000, 4e6)]; expect(fin(5500, l, 0, false)).toBeLessThan(7000); expect(fin(20000, l, 0, false)).toBeGreaterThan(30000);
    expect(fin(3000, [f(1000, 1100, 1000)], 0, true)).toBe(3000);
  });
});

describe('T444 : le barème couvre le montage', () => {
  it('chaque étape et chaque thème a ses phrases', () => { for (const u of UNITES) for (const e of [u.etape, ...u.themes ?? []]) expect(PAGE.includes(`\n${e}:`) || PAGE.includes('`' + `${e}:`), `${u.nom} ${e}`).toBe(true); });
  it('chaque pièce du décor et chaque étape annoncée a son temps, et rien de plus', () => {
    const pieces = [...SCENE.slice(SCENE.indexOf('const PIECES'), SCENE.indexOf('\n];')).matchAll(/\['([a-z0-9-]+)', /g)].map(m => m[1]);
    const etapes = [...(MONDE + BOUCLE).matchAll(/etape\('([a-z0-9-]+)'( \+ suffixe)?\)/g)].flatMap(m => m[2] ? [m[1], m[1] + '-2'] : [m[1]]);
    expect(pieces.length).toBeGreaterThan(25); expect(etapes.length).toBeGreaterThan(12);
    expect(UNITES.map(u => u.nom).sort()).toEqual([...new Set(['modules', 'essai-carte', 'paquets', ...pieces, ...etapes])].sort());
    expect(UNITES.every(u => u.ms >= 0)).toBe(true);
  });
});

describe('T444 : préchauffage en lots', () => {
  const monde = () => { const s = new THREE.Scene(), g = new THREE.Group(); s.add(g, new THREE.DirectionalLight());
    for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 1 + i % 7), new THREE.MeshBasicMaterial()); m.name = 'm' + i; m.visible = i % 3 > 0; (i % 2 ? g : s).add(m); }
    const fiche = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); fiche.layers.mask = 0; fiche.name = 'fiche'; s.add(fiche); g.visible = false; return s; };
  it('programme refusé : écrit dans la console à la liaison, et retrouvé par le rapport s\'il naît en jeu', async () => {
    const { lierProgrammes, programmesEnEchec } = await import('../src/prechauffe');
    const prog = (name: string, ok: boolean) => ({ name, program: { ok }, isReady: () => true, getUniforms: () => ({}), getAttributes: () => ({}) }), programs = [prog('mur', true), prog('eau', false)];
    const gl = { LINK_STATUS: 1, isContextLost: () => false, getProgramParameter: (p: { ok: boolean }) => p.ok, getProgramInfoLog: () => 'trop de varyings' };
    const rendu = { info: { programs }, compile: () => {}, getContext: () => gl } as unknown as THREE.WebGLRenderer, dit = vi.spyOn(console, 'error').mockImplementation(() => {});
    await lierProgrammes(rendu, new THREE.Scene(), new THREE.PerspectiveCamera(), [new THREE.Mesh()], [f => f()], new Set(), async () => {}, () => {});
    expect(dit.mock.calls.map(c => c[0])).toEqual(['programme refusé (eau) : trop de varyings']); dit.mockRestore();
    programs.push(prog('né en jeu', false)); expect(programmesEnEchec(rendu)).toHaveLength(2);
  });
  it('les lots font ensemble l\'image entière, chaque objet une fois, et tout est remis en place', async () => {
    const { aPreparer, enLots, prechauffer } = await import('../src/prechauffe');
    const s = monde(), cam = new THREE.PerspectiveCamera(), vus = new Map<THREE.Object3D, string>();
    let dessines: string[] = [];
    const rendu = { info: { programs: [], memory: { textures: 0, geometries: 0 } }, render: () => { const v = (o: THREE.Object3D) => { if (!o.visible) return; if ((o as THREE.Mesh).isMesh && o.layers.test(cam.layers)) dessines.push(o.name); o.children.forEach(v); }; v(s); } } as unknown as THREE.WebGLRenderer;
    const etat = () => { const e: string[] = []; s.traverse(o => e.push(`${o.name}${o.visible}${o.layers.mask}${o.frustumCulled}`)); return e; }, avant = etat();
    prechauffer(rendu, s, cam); const entier = dessines.sort(); dessines = [];
    const objets = aPreparer(s, vus), lots = enLots(objets);
    expect(lots.length).toBeGreaterThan(2); for (const l of lots) prechauffer(rendu, s, cam, l);
    expect(entier.length).toBe(60); expect(dessines.sort()).toEqual(entier); expect(etat()).toEqual(avant);
    // second passage : seulement ce que les paquets ont changé
    expect(aPreparer(s, vus)).toEqual([]);
    const m = s.getObjectByName('m4') as THREE.Mesh; m.material = new THREE.MeshBasicMaterial();
    expect(aPreparer(s, vus)).toEqual([m]);
  });
});

describe('T444 : garde contre un vrai blocage', () => {
  const monter = async () => {
    vi.resetModules(); const classes = new Set<string>(), erreurs: ((e: unknown) => void)[] = [];
    const el = { dataset: {}, style: {}, classList: { add: (c: string) => classes.add(c), remove: () => {} }, querySelector: () => null };
    vi.stubGlobal('location', { hash: '', search: '' }); vi.stubGlobal('document', { getElementById: () => el, hidden: false });
    vi.stubGlobal('addEventListener', (n: string, f: (e: unknown) => void) => { if (n === 'error' || n === 'unhandledrejection') erreurs.push(f); });
    vi.stubGlobal('setInterval', () => 0); vi.stubGlobal('requestAnimationFrame', (f: () => void) => { f(); return 0; });
    const c = await import('../src/jeu/chargement'); return { c, classes, erreurs, t0: performance.now() };
  };
  it('rien de fini depuis une minute : RECHARGER proposé, pas avant, et jamais pour un onglet caché', async () => {
    const { c, classes, t0 } = await monter();
    c.veiller(t0 + 50000, false); expect([...classes]).toEqual([]);
    c.veiller(t0 + 300000, true); c.veiller(t0 + 350000, false); expect([...classes]).toEqual([]);
    c.veiller(t0 + 361000, false); expect([...classes]).toEqual(['lent']); vi.unstubAllGlobals();
  });
  it('contexte graphique perdu pendant le chargement : RECHARGER tout de suite ; plus après « prêt »', async () => {
    const a = await monter(); a.c.contextePerdu(); expect([...a.classes]).toEqual(['lent']);
    const b = await monter(); vi.stubGlobal('window', globalThis); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} }); b.c.termine(); b.classes.clear(); b.c.contextePerdu(); expect([...b.classes]).toEqual([]); vi.unstubAllGlobals();
  });
  it('une erreur qui arrête le montage : écran de panne au bout de 8 s', async () => {
    const { c, classes, erreurs } = await monter(); expect(erreurs.length).toBeGreaterThan(0);
    erreurs.forEach(f => f({})); const t = performance.now();
    c.veiller(t + 7000, false); expect([...classes]).toEqual([]); c.veiller(t + 9000, false); expect([...classes]).toEqual(['panne']); vi.unstubAllGlobals();
  });
});
