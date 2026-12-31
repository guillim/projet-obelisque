// La foire dessinée (T930, decor/foire*.ts) : ce qu'on voit à hauteur d'homme arrête vraiment, le budget tient, et les paliers ne battent pas.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { ARCHE, AUTO, BASSIN, NOIR, PISTE, POTEAUX, QUAIS, ROUE, solidesFoire, STANDS, TRAIN } from '@shared/foire';
import { nomPaquet, ZONES } from '@shared/zones';
import { staticGap } from '@shared/world';
import type { Foire } from '../src/decor/foire';
import { enseigneVue } from '../src/decor/foire-fixe';
import { mot } from '../src/decor/foire-lettres';
import { gerbeGeo, poserGerbe } from '../src/decor/foire-mobile';
import { Moule, paliers } from '../src/decor/foire-moule';
import { Troupe } from '../src/decor/foire-troupe';
import { chauffer } from '../src/zones/chauffe';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

/** Plafonds en triangles, 5 % au-dessus du compte du 30 déc. */
const BUDGET = { reste: 41000, tout: 60000, ombre: 2000, loin: 15000 };
let f: Foire; const parts = (o: THREE.Mesh) => (o.geometry.userData.parts as number[]).map(k => k / 3), piece = (n: string) => f.mailles.find(o => o.name === `zone-tuileries-foire-${n}`)!;
beforeAll(async () => { const { monterFoire } = await import('../src/decor/foire'), g = monterFoire(); let r = g.next(); while (!r.done) r = g.next(); f = r.value; });
/** (les marches de la gare, qu'on monte, mises à part) Sommets fixes à hauteur de corps (0,35 à 1,7 m) à plus de `m` d'un solide de la liste. */
const nus = (l: ReturnType<typeof solidesFoire>, m: number): string[] => {
  const o = new Set<string>(); for (const n of ['pied-roue', 'piste', 'baraques', 'guirlandes', 'tunnel', 'gueule', 'huit', 'plancher', 'enseigne']) { const g = piece(n).geometry, a = g.attributes.position.array, vus = new Set(Array.from(g.index!.array as Uint16Array).slice((g.userData.parts as number[] | undefined)?.[3] ?? 0)); for (let k = 0; k < a.length; k += 3) { if (!vus.has(k / 3)) continue; const x = a[k], y = -a[k + 2]; if (n === 'piste' && x > 403.6 && x < 407.4 && y < 135.6) continue; if (a[k + 1] > 0.35 && a[k + 1] < 1.7 && !l.some(s => staticGap(s as never, x, y) <= m)) o.add(`${n} ${x.toFixed(0)},${y.toFixed(0)}`); } } return [...o];
};
describe('foire dessinée', () => {
  it('rien de fixe à hauteur de corps qu’on traverserait, et chaque baraque, mât ou arche compte', () => {
    const l = solidesFoire(); expect(nus(l, 0.65)).toEqual([]);
    for (const s of [...STANDS.map(q => [q.x, q.y]), ...POTEAUX.slice(0, 2), [ARCHE.x, ARCHE.y0], [ARCHE.x, ARCHE.y1]]) expect(nus(l.filter(q => q.x !== s[0] || q.y !== s[1]), 0.65).length, `solide ${s}`).toBeGreaterThan(0);
  });
  it('l’habillage ne touche ni un arbre ni un banc du jardin, et laisse les quais libres', async () => {
    const cat = ZONES.find(z => z.nom === 'tuileries')!, txt = readFileSync(new URL('../public/zones/' + nomPaquet(cat), import.meta.url), 'utf8') as string, jardin = lirePaquet(await decompresser(deBase64(txt)), cat, txt.length).sim.solides;
    // tout ce que la foire pose et heurte (gare, bassin, tunnel, gueule compris), et les rochers du bassin un à un
    const pose = solidesFoire().map((q): [number, number, number, number] => q.kind === 'circle' ? [q.x, q.y, q.r, q.r] : [q.x, q.y, (q as { hw: number }).hw, (q as { hh: number }).hh]); for (let k = 0; k < 13; k++) pose.push([BASSIN.x0 + 0.8 + k * 1.8, BASSIN.y1 + 0.9 + (k % 2) * 0.35, 1.15, 1.15]);
    const chocs = (dy: number): number => pose.filter(([x, y, a, b]) => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (jardin.some(s => staticGap(s, x + a * i / 4, y + dy + b * j / 4) < 0.3)) return true; return false; }).length;
    expect(chocs(0)).toBe(0); expect(chocs(-15)).toBeGreaterThan(0);
    const habits = [...STANDS.map(s => [s.x, s.y, s.l / 2, s.p / 2]), ...POTEAUX.map(q => [q[0], q[1], 0.2, 0.2]), ...[ARCHE.y0, ARCHE.y1].map(y => [ARCHE.x, y, ARCHE.r, ARCHE.r])];
    for (const q of QUAIS) for (const [x, y, a, b] of habits) expect(Math.hypot(Math.max(0, Math.abs(q.x - x) - a), Math.max(0, Math.abs(q.y - y) - b)), `${q.nom} et ${x},${y}`).toBeGreaterThan(1.5);
  });
  it('rien ne dépasse de la façade dans le noir du tunnel', () => {
    const o = new Set<string>(); for (const a of ['tunnel', 'gueule'].map(n => piece(n).geometry.attributes.position.array)) for (let k = 0; k < a.length; k += 3) { const x = a[k], z = a[k + 1], y = -a[k + 2]; if (x > NOIR.x0 + 0.3 && x < NOIR.x1 - 0.3 && z < NOIR.z - 0.2 && y > NOIR.y0 + 0.16 && y < NOIR.y1 - 0.16) o.add(`${x.toFixed(0)},${y.toFixed(0)},${z.toFixed(0)}`); } expect([...o]).toEqual([]);
  });
  it('les enseignes ont toutes leurs lettres', () => { for (const m of ['GRAND HUIT', 'GRANDE ROUE', 'TUNNEL DE LA PEUR', 'AUTOS TAMPONNEUSES', 'BARBE À PAPA', 'PÊCHE AUX CANARDS', 'LOTERIE', 'CAISSE', 'GAUFRES']) for (const c of m.replace(/ /g, '')) expect(mot(c).larg, `${c} de ${m}`).toBeGreaterThan(0.2); });
  it('budget : triangles de près, de loin et dans l’ombre ; une seule pièce porte l’ombre', () => {
    const fixes = ['huit', 'piste', 'pied-roue', 'tunnel', 'gueule', 'baraques', 'guirlandes'].map(n => parts(piece(n))), som = (k: number) => fixes.reduce((s, q) => s + q[k], 0);
    expect(som(0)).toBeLessThan(BUDGET.reste); expect(som(1)).toBeLessThan(BUDGET.tout); expect(som(3)).toBeGreaterThan(1000); expect(som(3)).toBeLessThan(BUDGET.ombre); expect(f.mailles.filter(o => o.castShadow).map(o => o.name)).toEqual(['zone-tuileries-foire-huit']);
    const loin = (t: Troupe) => parts(t.pres)[2]; expect(loin(f.nacelles) * ROUE.n + (loin(f.caisses) + loin(f.pilotes)) * AUTO.n).toBeLessThan(BUDGET.loin); expect(parts(f.passagers.pres)[1] * TRAIN.wagons * 2).toBeLessThan(8000);
    expect(new Set(f.mailles.map(o => (o.material as THREE.Material))).size).toBe(5); expect(f.mailles.length).toBeLessThan(31);
  });
  it('aucun programme en double : la laque et le sol toujours en instance, l’ombre sans planche ni teinte, rendues après', () => {
    for (const o of f.mailles) if (/laque/.test((o.material as THREE.Material).name) || o.name.endsWith('plancher')) expect((o as THREE.InstancedMesh).isInstancedMesh, o.name).toBe(true);
    const o = piece('huit') as THREE.InstancedMesh, c = o.instanceColor, m = o.customDepthMaterial as THREE.MeshDepthMaterial, joue = (k: 'onBeforeShadow' | 'onAfterShadow') => (o[k] as unknown as () => void)(); expect(c).not.toBeNull();
    m.map = new THREE.Texture(); expect(m.map).toBeNull(); joue('onBeforeShadow'); expect(o.instanceColor).toBeNull(); expect(o.geometry.drawRange).toEqual({ start: 0, count: (o.geometry.userData.parts as number[])[3] }); joue('onAfterShadow'); expect(o.instanceColor).toBe(c); expect(o.geometry.drawRange.start).toBeGreaterThan(0);
  });
  it('l’ombre couvre le toit des autos, le tunnel et la gare', () => {
    const g = piece('huit').geometry, a = g.attributes.position.array, ix = Array.from(g.index!.array as Uint16Array).slice(0, (g.userData.parts as number[])[3]), pres = (x: number, y: number, z: number) => ix.some(k => Math.hypot(a[3 * k] - x, a[3 * k + 2] + y, a[3 * k + 1] - z) < 1.2);
    for (const [x, y, z] of [[PISTE.x - PISTE.hw - 0.7, PISTE.y - PISTE.hh - 0.7, 5.2], [NOIR.x1, NOIR.y1, NOIR.z], [NOIR.x0, NOIR.y0, NOIR.z], [ARCHE.x, ARCHE.y0, 4.6], [ROUE.x + 9, ROUE.y - 3, 0], ...STANDS.filter(s => s.nom !== 'caisse').map(s => [s.x - s.l / 2, s.y - s.p / 2, 3.3])]) expect(pres(x, y, z), `${x},${y},${z}`).toBe(true); expect(pres(480, 100, 5)).toBe(false);
  });
  it('refermée puis rouverte : mêmes matériaux et même planche, géométries neuves', async () => {
    const { monterFoire } = await import('../src/decor/foire'), g = monterFoire(); let r = g.next(); while (!r.done) r = g.next();
    r.value.mailles.forEach((o, k) => { expect(o.material, o.name).toBe(f.mailles[k].material); expect(o.geometry, o.name).not.toBe(f.mailles[k].geometry); });
  });
  it('le palier d’un objet ne bat pas : ±0,2 m autour des deux seuils', () => {
    const t = new Moule(); t.boite([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); t.fin(() => t.boule([0, 0, 0], 1)); const g = t.geo(), o = new THREE.Mesh(g), cam = new THREE.PerspectiveCamera(); paliers(o, 40, new THREE.Box3().setFromPoints([new THREE.Vector3()]));
    const vu = (d: number): number => { cam.matrixWorld.makeTranslation(d, 0, 0); (o.onBeforeRender as unknown as (r: unknown, s: unknown, c: THREE.Camera) => void)(null, null, cam); return g.drawRange.count; };
    const plein = vu(30), court = vu(50); expect(court).toBe(36); expect(plein).toBeGreaterThan(court);
    for (const seuil of [38.75, 40, 41.25]) for (const depart of [30, 50]) { vu(depart); const l = Array.from({ length: 12 }, (_, k) => vu(seuil + (k % 2 ? 0.2 : -0.2))); expect(l.filter((q, k) => k > 0 && q !== l[k - 1]).length, `seuil ${seuil} depuis ${depart}`).toBeLessThan(2); }
  });
  it('nacelles et autos : tout ce qui est dans le champ part à la carte, rien d’autre, et le palier ne bat pas à ±0,2 m', () => {
    const t = new Moule(); t.boite([0, 0, 0], [0.5, 0, 0], [0, 0.5, 0], [0, 0, 0.5]); const l = new Moule(); l.pan([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]); const T = new Troupe(t.avecLoin(l), new THREE.MeshBasicMaterial(), 24, 10, () => 0xffffff), cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; T.poser(i, new THREE.Matrix4().makeTranslation(Math.sin(a) * (i % 2 ? 5 : 30), 0, -Math.cos(a) * (i % 2 ? 5 : 30))); }
    let mini = 24; const v = new THREE.Vector3(), m = new THREE.Matrix4();
    for (let c = 0; c < 48; c++) {
      cam.rotation.y = c / 48 * Math.PI * 2; T.pres.visible = true; T.trier(cam); const sortis = new Set<string>(); for (const o of [T.pres, T.loin]) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); v.setFromMatrixPosition(m); sortis.add(v.toArray().map(q => q.toFixed(2)).join()); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, p = v.set(Math.sin(a) * (i % 2 ? 5 : 30), 0, -Math.cos(a) * (i % 2 ? 5 : 30)), cle = p.toArray().map(q => q.toFixed(2)).join(); p.project(cam); if (Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1) expect(sortis.has(cle), `cap ${c}, objet ${i}`).toBe(true); }
      mini = Math.min(mini, sortis.size); expect(sortis.size).toBeLessThan(14);
    }
    expect(mini).toBeGreaterThan(3); cam.rotation.y = 0; T.n = 1;
    const pres = (d: number): number => { T.poser(0, new THREE.Matrix4().makeTranslation(0, 0, -d)); T.pres.visible = true; T.trier(cam); return T.pres.count; }; expect(pres(5)).toBe(1); expect(pres(20)).toBe(0);
    for (const seuil of [8.75, 10, 11.25]) for (const depart of [5, 20]) { pres(depart); const q = Array.from({ length: 12 }, (_, k) => pres(seuil + (k % 2 ? 0.2 : -0.2))); expect(q.filter((x, k) => k > 0 && x !== q[k - 1]).length, `seuil ${seuil} depuis ${depart}`).toBeLessThan(2); }
  });
  it('au-delà du seuil, la version de loin remplace tout le reste, sinon les menus détails se taisent', () => {
    for (const loin of [true, false]) {
      const t = new Moule(), l = new Moule(0.5); for (const m of [t, l]) m.boule([0, 0, 0], 1, 1, 1, 12, 8); t.fin(() => t.boule([0, 2, 0], 0.1, 0.1, 0.1, 6, 4));
      const g = (loin ? t.avecLoin(l) : t).geo(), o = new THREE.Mesh(g), cam = new THREE.PerspectiveCamera(), [reste, tout, n, s] = parts(o); paliers(o, 40, g.boundingBox!);
      const vu = (x: number): number[] => { cam.position.set(x, 0, 0); cam.updateMatrixWorld(); (o.onBeforeRender as unknown as (r: null, s: null, c: THREE.Camera) => void)(null, null, cam); return [g.drawRange.start, g.drawRange.count]; };
      expect(vu(10)).toEqual([3 * s, 3 * tout]); expect(vu(80)).toEqual(loin ? [3 * (s + tout), 3 * n] : [3 * s, 3 * reste]); expect(n > 0).toBe(loin); expect(n).toBeLessThan(reste);
    }
  });
  it('la gerbe : près de la caméra un filet n’est qu’un trait, réglé sur la caméra de l’image', () => {
    const o = new THREE.Mesh(gerbeGeo()), a = o.geometry.getAttribute('position').array, x = (BASSIN.x0 + BASSIN.x1) / 2, y = (BASSIN.y0 + BASSIN.y1) / 2, oeil = new THREE.Vector3(x, 2, -y - 2);
    let pire = 0, proches = 0; const large = (e: THREE.Vector3): number => { let m = 0; expect(poserGerbe(o, 0.9, x, x, y, e)).toBe(true); for (let k = 0; k < a.length; k += 15) { if (a[k + 1] < 0) continue; const d = Math.hypot(a[k + 3] - oeil.x, a[k + 4] - oeil.y, a[k + 5] - oeil.z), l = Math.hypot(a[k + 3] - a[k + 6], a[k + 4] - a[k + 7], a[k + 5] - a[k + 8]); if (d < 3) proches++; m = Math.max(m, l / d); } return m; };
    pire = large(oeil); expect(proches).toBeGreaterThan(20); expect(pire).toBeLessThan(0.012); expect(large(oeil.clone().setX(x - 20))).toBeGreaterThan(0.02);
    const src = readFileSync(new URL('../src/jeu/foire.ts', import.meta.url), 'utf8') as string, corps = src.slice(src.indexOf('export function imageFoire'), src.indexOf('export function trierFoire')); expect(corps.slice(0, corps.indexOf('\n}'))).not.toContain('poserGerbe'); expect(src.slice(src.indexOf('export function trierFoire')).slice(0, 200)).toContain('gerbeVue(cam)');
  });
  it('l’enseigne des autos : vue de l’allée, jamais au volant ni de derrière, sans battre à ±0,2 m', () => {
    const y = PISTE.y - PISTE.hh - 0.95; expect(enseigneVue(122, false, false)).toBe(true); expect(enseigneVue(122, true, true)).toBe(false); expect(enseigneVue(PISTE.y, true, false)).toBe(false);
    for (const seuil of [y, y + 0.5]) for (let v of [true, false]) { const q = Array.from({ length: 12 }, (_, k) => v = enseigneVue(seuil + (k % 2 ? 0.2 : -0.2), v, false)); expect(q.filter((x, k) => k > 0 && x !== q[k - 1]).length).toBeLessThan(2); }
    // ses ampoules ferment la liste : `fixes` les coupe avec elle
    const n = (f.ampoules.geometry.attributes.position as THREE.BufferAttribute).count; expect(n - f.fixes).toBeGreaterThan(20); const p = f.ampoules.geometry.attributes.position; for (let k = f.fixes; k < n; k++) expect(Math.abs(-p.getZ(k) - y)).toBeLessThan(0.5);
  });
  it('la chauffe rend à chaque maillage son tri par le champ : les manèges hors de vue ne se dessinent pas, la rame garde le sien coupé', () => {
    const scene = new THREE.Scene(), manege = f.train, rame = new THREE.Mesh(); rame.userData.mobile = manege.userData.mobile = true; rame.frustumCulled = false; expect(manege.frustumCulled).toBe(true);
    let n = 0; const c = chauffer([manege, rame], scene, () => n); while (!c.next().done) { expect(manege.frustumCulled).toBe(false); expect(manege.visible).toBe(true); n++; } expect(n).toBe(2);
    expect(manege.frustumCulled).toBe(true); expect(rame.frustumCulled).toBe(false); expect(manege.visible).toBe(false); scene.clear();
    for (const o of f.mobiles) if (![f.nacelles, f.passagers, f.caisses, f.pilotes].some(t => t.pres === o || t.loin === o)) expect(o.frustumCulled, o.name).toBe(true);
  });
});
