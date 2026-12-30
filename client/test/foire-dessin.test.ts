// La foire dessinée (T930, decor/foire*.ts) : ce qu'on voit à hauteur d'homme arrête vraiment, le budget tient, et les paliers ne battent pas.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { ARCHE, AUTO, NOIR, POTEAUX, QUAIS, ROUE, solidesFoire, STANDS, TRAIN } from '@shared/foire';
import { nomPaquet, ZONES } from '@shared/zones';
import { staticGap } from '@shared/world';
import type { Foire } from '../src/decor/foire';
import { mot } from '../src/decor/foire-lettres';
import { Moule, paliers } from '../src/decor/foire-moule';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

let f: Foire; const parts = (o: THREE.Mesh) => (o.geometry.userData.parts as number[]).map(k => k / 3), piece = (n: string) => f.mailles.find(o => o.name === `zone-tuileries-foire-${n}`)!;
beforeAll(async () => { const { monterFoire } = await import('../src/decor/foire'), g = monterFoire(); let r = g.next(); while (!r.done) r = g.next(); f = r.value; });
/** (les marches de la gare, qu'on monte, mises à part) Sommets fixes à hauteur de corps (0,35 à 1,7 m) à plus de `m` d'un solide de la liste. */
const nus = (l: ReturnType<typeof solidesFoire>, m: number): string[] => {
  const o = new Set<string>(); for (const n of ['pied-roue', 'piste', 'baraques', 'guirlandes', 'tunnel', 'huit']) { const a = piece(n).geometry.attributes.position.array; for (let k = 0; k < a.length; k += 3) { const x = a[k], y = -a[k + 2]; if (n === 'huit' && x > 403.6 && x < 407.4 && y < 135.6) continue; if (a[k + 1] > 0.35 && a[k + 1] < 1.7 && !l.some(s => staticGap(s as never, x, y) <= m)) o.add(`${n} ${x.toFixed(0)},${y.toFixed(0)}`); } } return [...o];
};
describe('foire dessinée', () => {
  it('rien de fixe à hauteur de corps qu’on traverserait, et chaque baraque, mât ou arche compte', () => {
    const l = solidesFoire(); expect(nus(l, 0.65)).toEqual([]);
    for (const s of [...STANDS.map(q => [q.x, q.y]), ...POTEAUX.slice(0, 2)]) expect(nus(l.filter(q => q.x !== s[0] || q.y !== s[1]), 0.65).length, `solide ${s}`).toBeGreaterThan(0);
  });
  it('l’habillage ne touche ni un arbre ni un banc du jardin, et laisse les quais libres', async () => {
    const cat = ZONES.find(z => z.nom === 'tuileries')!, txt = readFileSync(new URL('../public/zones/' + nomPaquet(cat), import.meta.url), 'utf8') as string, jardin = lirePaquet(await decompresser(deBase64(txt)), cat, txt.length).sim.solides;
    const pose: [number, number, number, number][] = [...STANDS.map(s => [s.x, s.y, s.l / 2, s.p / 2] as [number, number, number, number]), ...POTEAUX.map(q => [q[0], q[1], 0.2, 0.2] as [number, number, number, number]), ...[ARCHE.y0, ARCHE.y1].map(y => [ARCHE.x, y, ARCHE.r, ARCHE.r] as [number, number, number, number])];
    const chocs = (dy: number): number => pose.filter(([x, y, a, b]) => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (jardin.some(s => staticGap(s, x + a * i / 4, y + dy + b * j / 4) < 0.3)) return true; return false; }).length;
    expect(chocs(0)).toBe(0); expect(chocs(-15)).toBeGreaterThan(0);
    for (const q of QUAIS) for (const [x, y, a, b] of pose) expect(Math.hypot(Math.max(0, Math.abs(q.x - x) - a), Math.max(0, Math.abs(q.y - y) - b)), `${q.nom} et ${x},${y}`).toBeGreaterThan(1.5);
  });
  it('rien ne dépasse de la façade dans le noir du tunnel', () => {
    const a = piece('tunnel').geometry.attributes.position.array, o = new Set<string>(); for (let k = 0; k < a.length; k += 3) { const x = a[k], z = a[k + 1], y = -a[k + 2]; if (x > NOIR.x0 + 0.3 && x < NOIR.x1 - 0.3 && z < NOIR.z - 0.2 && y > NOIR.y0 + 0.16 && y < NOIR.y1 - 0.16) o.add(`${x.toFixed(0)},${y.toFixed(0)},${z.toFixed(0)}`); } expect([...o]).toEqual([]);
  });
  it('les enseignes ont toutes leurs lettres', () => { for (const m of ['GRAND HUIT', 'GRANDE ROUE', 'TUNNEL DE LA PEUR', 'AUTOS TAMPONNEUSES', 'BARBE À PAPA', 'PÊCHE AUX CANARDS', 'LOTERIE', 'CAISSE', 'GAUFRES']) for (const c of m.replace(/ /g, '')) expect(mot(c).larg, `${c} de ${m}`).toBeGreaterThan(0.2); });
  it('budget : triangles de près, de loin et dans l’ombre, un seul matériau pour le solide', () => {
    const fixes = ['huit', 'piste', 'pied-roue', 'tunnel', 'baraques', 'guirlandes'].map(n => parts(piece(n))), som = (k: number) => fixes.reduce((s, q) => s + q[k], 0);
    expect(som(0)).toBeLessThan(28000); expect(som(1)).toBeLessThan(54000); expect(som(2)).toBeLessThan(74000);
    const loin = parts(f.nacelles)[3] * ROUE.n + (parts(f.caisses)[3] + parts(f.pilotes)[3]) * AUTO.n; expect(loin).toBeGreaterThan(5000); expect(loin).toBeLessThan(29000); expect(parts(f.passagers)[2] * TRAIN.wagons * 2).toBeLessThan(8000);
    expect(new Set(f.mailles.map(o => (o.material as THREE.Material).name)).size).toBe(4); expect(f.mailles.length).toBeLessThan(26);
  });
  it('refermée puis rouverte : mêmes matériaux et même planche, géométries neuves', async () => {
    const { monterFoire } = await import('../src/decor/foire'), g = monterFoire(); let r = g.next(); while (!r.done) r = g.next();
    r.value.mailles.forEach((o, k) => { expect(o.material, o.name).toBe(f.mailles[k].material); expect(o.geometry, o.name).not.toBe(f.mailles[k].geometry); });
  });
  it('le palier d’un objet ne bat pas : ±0,2 m autour des deux seuils', () => {
    const t = new Moule(); t.boite([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); t.fin(() => t.boule([0, 0, 0], 1)); const g = t.geo(), o = new THREE.Mesh(g), cam = new THREE.PerspectiveCamera(); paliers(o, 40, new THREE.Box3().setFromPoints([new THREE.Vector3()]));
    const vu = (d: number): number => { cam.matrixWorld.makeTranslation(d, 0, 0); (o.onBeforeRender as unknown as (r: unknown, s: unknown, c: THREE.Camera) => void)(null, null, cam); return g.drawRange.count; };
    const plein = vu(30), court = vu(50); expect(court).toBe(36); expect(plein).toBeGreaterThan(court);
    for (const seuil of [38.75, 41.25]) for (const depart of [30, 50]) { vu(depart); const l = Array.from({ length: 12 }, (_, k) => vu(seuil + (k % 2 ? 0.2 : -0.2))); expect(l.filter((q, k) => k > 0 && q !== l[k - 1]).length, `seuil ${seuil} depuis ${depart}`).toBeLessThan(2); }
  });
});
