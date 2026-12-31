// T474 : la préparation de la carte graphique (prechauffe.ts, chaufferEnLots). Le jeu entier est chargé sans navigateur (faux-page.ts) :
// un seul petit dessin par état de rendu, et aucun état neuf ensuite, vrais corps du paquet compris.
import { PROGRAMMES } from './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { inflateRaw } from '../src/blob';
import { fichierPaquet } from './paquet-commite';

type P = typeof import('../src/prechauffe');
let pre: P, M: typeof import('../src/jeu/monde'), D: typeof import('../src/decor/devant'); const dessins: [string, number, number][] = [], vus = new Map<THREE.Object3D, string>(), dessines = new Set<unknown>(), parts: number[][] = [];
const tramee = <T>(f: () => T): T => D.avecTrame(true, f), rien = async (): Promise<void> => {};
const lots = () => pre.chaufferEnLots(M.renderer, M.scene, M.camera, pre.aPreparer(M.scene, vus), tramee, rien, dessines, (o, p) => { parts.push([o, p]); });
beforeAll(async () => {
  pre = await import('../src/prechauffe'); M = await import('../src/jeu/monde'); D = await import('../src/decor/devant'); await import('../src/jeu/crochets');
  M.world.hater(); D.inscrire(M.scene);
  const gl = M.renderer.getContext() as unknown as Record<string, unknown>;
  for (const [n, i] of [['drawArrays', -1], ['drawElements', -1], ['drawArraysInstanced', 3], ['drawElementsInstanced', 4]] as const) { const g = gl[n] as (...a: number[]) => void; gl[n] = (...a: number[]) => { dessins.push([n, n.startsWith('drawArrays') ? a[2] : a[1], i < 0 ? 1 : a[i]]); g.apply(gl, a); }; }
}, 120000);

describe('T474 : un dessin par état', () => {
  it('chaque état une fois, d\'un triangle et d\'une instance au plus ; tous les programmes demandés pour le décor sont dessinés', async () => {
    const objets = pre.aPreparer(M.scene, new Map()); M.renderer.compile(M.scene, M.camera); tramee(() => { M.renderer.compile(M.scene, M.camera); });
    // l'image du départ, scène cachée (boucle.ts) : aucun programme sans lumière
    expect(D.etatDevant().file).toBeGreaterThan(20); const lies = PROGRAMMES.length; M.scene.visible = false; D.jumeler(M.renderer, M.camera, M.scene, Infinity); M.scene.visible = true; expect(PROGRAMMES.length).toBe(lies);
    await lots(); const r = pre.releveLots();
    expect(objets.length).toBeGreaterThan(200); expect(r.etats).toBeGreaterThan(100); expect(dessins.length).toBe(r.dessins); expect(r.dessins - r.etats).toBeLessThan(40);
    expect(dessins.filter(([, n, i]) => n > 3 || i > 1)).toEqual([]); expect(r.omis).toBeGreaterThan(r.dessins);
    expect(r.lents.length).toBe(10); expect(r.lents.some(l => l.matieres.length > 0)).toBe(true);
    // l'avancement ne recule pas et finit à 1
    for (let i = 1; i < parts.length; i++) for (const k of [0, 1]) expect(parts[i][k]).toBeGreaterThanOrEqual(parts[i - 1][k] - 1e-9);
    expect(parts[parts.length - 1]).toEqual([1, 1]);
  }, 60000);
  it('les fonctions de dessin sont rendues ; tout refaire ne crée aucun état', () => {
    const n = dessins.length; expect(pre.dessinsReduits(M.renderer, () => { pre.prechauffer(M.renderer, M.scene, M.camera); })).toBe(0); expect(dessins.length).toBe(n);
    pre.prechauffer(M.renderer, M.scene, M.camera); expect(dessins.length).toBeGreaterThan(n + 100); expect(dessins.some(([, k]) => k > 1000)).toBe(true);
  }, 60000);
  it('les corps du paquet retrouvent les états de leurs gabarits, fondus compris', async () => {
    const { lireGeo, cartesAttente } = await import('../src/personnages/proches'), { tetesDe } = await import('./tete-commitee');
    const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; joueurs: number[]; fichiers: { geo: { taille: number } } }[] };
    man.modeles.forEach((m, k) => { const o = Uint8Array.from(atob(fichierPaquet(m.nom + '-geo').trim()), c => c.charCodeAt(0)); M.people.modele(lireGeo(inflateRaw(o, m.fichiers.geo.taille).buffer as ArrayBuffer), cartesAttente(), k, man.modeles.length, m.joueurs, [[null, 1]], true, undefined, tetesDe(m.nom, m.joueurs.length > 0)); });
    const n0 = PROGRAMMES.length, avant = pre.releveLots().etats, fondus: THREE.Mesh[] = []; M.scene.traverse(o => { if (/^lot-proche-\d/.test(o.name)) fondus.push(o as THREE.Mesh); });
    expect(fondus.length).toBeGreaterThan(8);
    // T1231 : les vraies têtes sont là aussi (héros et passants, trois niveaux et deux tailles de brins), et n'apportent ni programme ni état
    const tetes: string[] = []; M.scene.traverse(o => { if (/^(tete|brins)-\d-\d$/.test(o.name)) tetes.push(o.name); }); expect(tetes.filter(x => x.startsWith('tete')).sort()).toEqual(['tete-0-0', 'tete-0-1', 'tete-0-2', 'tete-1-0', 'tete-1-1', 'tete-1-2']);
    await lots(); expect(pre.releveLots().etats - avant).toBe(0); expect(PROGRAMMES.length).toBe(n0);
    // le même corps sous le matériau de fondu de son gabarit : ce que le jeu dessine pendant un changement de corps
    const g = (nom: string) => { let m: THREE.Mesh | null = null; M.scene.traverse(o => { if (o.name === nom) m = o as THREE.Mesh; }); return m!; };
    const coupe = fondus.find(o => o.name.endsWith('-coupe'))!, plein = fondus.find(o => !o.name.endsWith('-coupe'))!;
    for (const [o, nom] of [[plein, 'gabarit-proche-loin-fondu'], [coupe, 'gabarit-proche-loin-coupe-fondu']] as const) { const m = o.material; o.material = g(nom).material; expect(pre.dessinsReduits(M.renderer, () => { pre.prechauffer(M.renderer, M.scene, M.camera, new Set([o])); }), nom).toBe(0); o.material = m; }
  }, 60000);
});
