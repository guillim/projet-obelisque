// B234 (T118) : le festival de nuit et le dragon de drones n'allouent rien à chaque image. Mesure du tas de V8 autour d'une
// série d'appels ; la jauge est d'abord vérifiée sur une fonction qui alloue (le test peut échouer).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { drones, DRONES, SPECTACLE } from '@shared/drones';
import { ondule, posVelo, surBoucle, VELOS, BOUCLES, longueurBoucle } from '@shared/festival';
import { construireFestival } from '../src/decor/festival';

// Jauge : le profileur d'allocations de V8, réglé pour relever chaque allocation (intervalle d'un octet), objets déjà ramassés
// compris. On compte les objets de plus de 16 octets : tableaux, objets, fermetures. Les 16 octets sont ceux d'un nombre que
// V8 met en boîte quand il traverse un appel non fondu dans l'appelant : cela dépend de son compilateur, pas du code du jeu,
// et le moteur de Safari ne met pas les nombres en boîte.
type Profil = { head: Noeud; samples: { size: number; nodeId: number }[] };
type Noeud = { id: number; callFrame: { functionName: string }; children: Noeud[] };
type Session = { connect(): void; post(m: string, p?: object, f?: (e: unknown, r: { profile: Profil }) => void): void };
const { Session } = await import(/* @vite-ignore */ 'node:inspector' as string) as { Session: new () => Session };
const session = new Session(); session.connect();
/** Objets alloués par appel (hors nombres en boîte), sur `n` appels après échauffement, et les fonctions qui en créent le plus. */
function objets(f: () => void, n = 100): { parAppel: number; ou: string } {
  for (let i = 0; i < 1500; i++) f();   // le temps que V8 compile : ses propres objets ne comptent pas
  let profil: Profil | undefined;
  session.post('HeapProfiler.startSampling', { samplingInterval: 1, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < n; i++) f();
  session.post('HeapProfiler.stopSampling', {}, (_e, r) => { profil = r.profile; });
  const noms = new Map<number, string>(), voir = (x: Noeud) => { noms.set(x.id, x.callFrame.functionName || '(anonyme)'); x.children.forEach(voir); };
  voir(profil!.head);
  const par = new Map<string, number>(); let total = 0;
  for (const e of profil!.samples) if (e.size > 16) { total++; const k = noms.get(e.nodeId) ?? '?'; par.set(k, (par.get(k) ?? 0) + 1); }
  return { parAppel: total / n, ou: [...par].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ') };
}
// Seuil : moins d'un objet par image en moyenne (le profileur et le banc en créent quelques-uns par série, pas par appel).
const SEUIL = 1;
const puits: unknown[] = [];

describe('aucune allocation par image (B234)', () => {
  it('la jauge voit une fonction qui alloue', () => {
    const o = objets(() => { for (let i = 0; i < 100; i++) puits[i] = [i, i + 1.5, i + 2]; });
    console.log(`témoin : ${o.parAppel.toFixed(1)} objets par appel pour 100 tableaux de trois nombres (${o.ou})`);
    expect(o.parAppel).toBeGreaterThan(95); expect(o.parAppel).toBeLessThan(210);
  });
  it('le dragon de drones pendant le spectacle', () => {
    const pos = new Float32Array(DRONES * 3), col = new Float32Array(DRONES * 3); let t = SPECTACLE.debut + SPECTACLE.assemble + 3;
    expect(drones(t, pos, col)).toBe(true);
    const o = objets(() => { t += 1 / 60; drones(t, pos, col); });
    console.log(`drones : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
  });
  it('bras, feu, vélos et drones du festival, près de la pieuvre', () => {
    const lanternes = new THREE.BufferGeometry();
    lanternes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DRONES * 3), 3)); lanternes.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DRONES * 3), 3));
    const gen = construireFestival(lanternes, 0); let r = gen.next(); while (!r.done) r = gen.next();
    const f = r.value, cam = new THREE.Vector3(30, 3, 78); let t = SPECTACLE.debut + SPECTACLE.assemble + 3;
    const o = objets(() => { t += 1 / 60; f.maj(t, cam); });
    console.log(`festival : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
  });
  it('les résultats réutilisés valent les résultats neufs', () => {
    const p = { x: 0, y: 0, h: 0 }, q = { cap: 0, el: 0 };
    for (let b = 0; b < BOUCLES.length; b++) for (let s = -30; s < longueurBoucle(b) + 30; s += 0.73) expect(surBoucle(b, s, p)).toEqual(surBoucle(b, s));
    for (const v of VELOS) for (const t of [0, 7.3, 191]) { expect(posVelo(v, t, p)).toEqual(posVelo(v, t)); expect(posVelo(v, t, p)).toBe(p); }
    expect(ondule(3, 0.6, 12.5, q)).toEqual(ondule(3, 0.6, 12.5)); expect(q.cap).not.toBe(0);
  });
});
