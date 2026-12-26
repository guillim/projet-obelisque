// T444 : l'avancement et les secondes annoncées (jeu/avancement.ts), sur des téléphones simulés avec le vrai barème ; puis le barème
// lui-même (chaque unité du montage y est) et les lots du préchauffage (prechauffe.ts), sans page ni carte graphique.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Avancement, type Unite } from '../src/jeu/avancement';
import SCENE from '../src/scene.ts?raw';
import MONDE from '../src/jeu/monde.ts?raw';
import BOUCLE from '../src/jeu/boucle.ts?raw';

let UNITES: readonly Unite[];
beforeAll(async () => {
  vi.stubGlobal('location', { hash: '#test', search: '' }); vi.stubGlobal('document', { getElementById: () => ({ dataset: {}, style: {}, classList: { add: () => {} } }) });
  UNITES = (await import('../src/jeu/chargement')).UNITES;
  vi.unstubAllGlobals();
});

interface Tel { page: number; calcul: number; programmes: number; reseau: number }
/** Joue un chargement ; rend les lectures [t, part, secondes ou null] et la durée réelle. `reseau` : ms des paquets, à côté du reste. */
function charger(tel: Tel, memoire: Record<string, number> | null = null) {
  const a = new Avancement(UNITES, memoire, 15000), l: [number, number, number | null][] = [];
  if (tel.page > 5000) a.prevoir('paquets', tel.reseau);
  let t = tel.page, debutR = -1; const lire = () => { if (debutR >= 0) { const f = (t - debutR) / tel.reseau; if (f < 1) a.fraction('paquets', f); else a.finit('paquets', t); } const x = a.lire(t); l.push([t, x.part, x.resteS]); };
  for (const u of UNITES) {
    if (u.genre === 'reseau') continue;
    if (u.nom === 'differes') { debutR = t; a.commence('paquets', t); }
    a.commence(u.nom, t);
    const duree = u.nom === 'paquets-attente' ? Math.max(0, Math.min(15000, debutR + tel.reseau - t)) : u.ms * (u.genre === 'horloge' ? 1 : tel[u.genre]);
    // un calcul bloque le fil : on ne lit qu'après ; le reste se lit au fil de l'eau, avec sa part faite
    const pas = u.genre === 'calcul' ? 1 : Math.max(1, Math.ceil(duree / 200));
    for (let k = 1; k <= pas; k++) { t += duree / pas; if (u.genre === 'programmes') a.fraction(u.nom, k / pas); lire(); }
    a.finit(u.nom, t); if (u.nom === 'paquets-attente') a.finit('paquets', t);
  }
  return { l, fin: t, durees: a.durees() };
}
const TELS: [string, Tel][] = [];
for (const calcul of [0.5, 1, 2, 4]) for (const programmes of [0.3, 1, 3, 8]) for (const reseau of [500, 6000, 60000]) for (const page of [300, 11000]) TELS.push([`calcul ×${calcul}, programmes ×${programmes}, paquets ${reseau} ms, page ${page} ms`, { page, calcul, programmes: programmes * calcul, reseau }]);

describe('T444 : avancement et temps restant', () => {
  it(`${TELS.length} téléphones : la part et les secondes ne reculent jamais, et rien ne finit avant la fin`, () => {
    for (const [nom, tel] of TELS) for (const visite of [1, 2]) {
      const v1 = charger(tel), { l } = visite === 1 ? v1 : charger(tel, v1.durees);
      let p = 0, s = Infinity;
      for (const [t, part, reste] of l) {
        expect(part, `${nom} à ${t}`).toBeGreaterThanOrEqual(p); expect(part).toBeLessThan(1); p = part;
        if (reste === null) continue;
        expect(reste, `${nom} à ${t}`).toBeLessThanOrEqual(s); expect(reste).toBeGreaterThan(0); s = reste;
      }
    }
  });
  it('première visite : rien d\'annoncé avant de connaître la vitesse ; deuxième visite : annoncé tout de suite, juste', () => {
    for (const [nom, tel] of TELS) {
      const v1 = charger(tel); expect(v1.l[0][2], nom).toBeNull(); expect(v1.l.some(x => x[2] !== null), nom).toBe(true);
      if (tel.reseau > 500) continue;
      const v2 = charger(tel, v1.durees), [t, , dit] = v2.l[0], vrai = (v2.fin - t) / 1000;
      expect(dit! / vrai, nom).toBeGreaterThan(0.95); expect(dit!, nom).toBeLessThan(vrai * 1.15 + 2);
    }
  });
  it('une annonce n\'est jamais nettement trop courte : au pire la moitié du vrai temps, à 5 s près (réseau aussi lent que la page l\'a dit)', () => {
    for (const [nom, tel] of TELS) { const { l, fin } = charger(tel);
      for (const [t, , dit] of l) if (dit !== null && (tel.reseau < 20000 || tel.page > 5000) && t > tel.page + 1500 * tel.calcul && tel.programmes <= 3 * tel.calcul) expect(dit * 2 + 5, `${nom} à ${Math.round(t)}`).toBeGreaterThan((fin - t) / 1000); }
  });
  it('téléphone au barème, réseau rapide : l\'annonce tient à 2 s près une fois faite', () => {
    const { l, fin } = charger({ page: 300, calcul: 1, programmes: 1, reseau: 500 });
    for (const [t, , dit] of l) if (dit !== null) expect(Math.abs(dit - (fin - t) / 1000), `à ${t}`).toBeLessThan(2);
  });
});

describe('T444 : le barème couvre le montage', () => {
  it('chaque pièce du décor et chaque étape annoncée a son temps, et rien de plus', () => {
    const pieces = [...SCENE.slice(SCENE.indexOf('const PIECES'), SCENE.indexOf('\n];')).matchAll(/\['([a-z0-9-]+)', /g)].map(m => m[1]);
    const etapes = [...(MONDE + BOUCLE).matchAll(/etape\('([a-z0-9-]+)'( \+ suffixe)?\)/g)].flatMap(m => m[2] ? [m[1], m[1] + '-2'] : [m[1]]);
    expect(pieces.length).toBeGreaterThan(25); expect(etapes.length).toBeGreaterThan(12);
    expect(UNITES.map(u => u.nom).sort()).toEqual([...new Set(['modules', 'paquets', ...pieces, ...etapes])].sort());
    expect(UNITES.every(u => u.ms >= 0)).toBe(true);
  });
});

describe('T444 : préchauffage en lots', () => {
  const monde = () => { const s = new THREE.Scene(), g = new THREE.Group(); s.add(g, new THREE.DirectionalLight());
    for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 1 + i % 7), new THREE.MeshBasicMaterial()); m.name = 'm' + i; m.visible = i % 3 > 0; (i % 2 ? g : s).add(m); }
    const fiche = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); fiche.layers.mask = 0; fiche.name = 'fiche'; s.add(fiche); g.visible = false; return s; };
  it('programme refusé : écrit dans la console à la liaison, et retrouvé par le rapport s\'il naît en jeu', async () => {
    const { lierProgrammes, programmesEnEchec } = await import('../src/prechauffe');
    const prog = (name: string, ok: boolean) => ({ name, program: { ok }, isReady: () => true, getUniforms: () => ({}) }), programs = [prog('mur', true), prog('eau', false)];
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
