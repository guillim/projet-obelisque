// T1294 : le sommet de l'Arc et Paris vu d'en haut. Le voile doré s'efface là-haut et nulle part ailleurs ; le bloc central est dessiné là où
// la règle arrête le marcheur ; les pointes restent basses et laissent un passage ouvert au milieu de chaque côté ; le tout tient au budget.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ARC, BLOC, ESCALIER, OBSTACLES, SAC, surTerrasse, TERRASSE, tenirTerrasse } from '@shared/arc';
import { AIR, AIR_HAUT, AIR_PARS, airHaut, poserAir } from '../src/decor/air';
import { decalagePanorama } from '../src/lointain';
import { WORLD as PLACE } from '@shared/world';
import { etatHaut, reglerHaut } from '../src/zones/hauteur';
import { paquetArc, placeArc } from './arc-place';

const nu = { ...(THREE.ShaderChunk as unknown as Record<string, string>) };
type V = [number, number, number];
let q: Awaited<ReturnType<typeof paquetArc>>; beforeAll(async () => { q = await paquetArc(); });
const sommet = (): V[] => q.mailles.filter(m => m.nom === 'etoile-sommet').flatMap(m => { const p = (m.att.position as { a: ArrayLike<number> }).a; return Array.from({ length: p.length / 3 }, (_, i): V => [p[i * 3] - ARC.x, -p[i * 3 + 2] - ARC.y, p[i * 3 + 1] - TERRASSE.z]); });
const pointes = (): V[] => q.inst.filter(i => i.modele === 'pointes').flatMap(i => Array.from({ length: i.poses.length / 5 }, (_, k): V => [i.poses[k * 5] - ARC.x, -i.poses[k * 5 + 2] - ARC.y, i.poses[k * 5 + 1] - TERRASSE.z]));
/** Les quatre côtés : normale sortante, demi-cote du monument. */
const COTES = [[1, 0, ARC.demiX], [-1, 0, ARC.demiX], [0, 1, ARC.demiY], [0, -1, ARC.demiY]] as const;

describe('le voile doré, vu d’en haut', () => {
  const ici = (z: number, d = 0) => airHaut(ARC.x + d, z, -ARC.y);
  it('intact au sol et loin de l’Arc, presque effacé sur la terrasse', () => {
    for (const z of [0, 1.7, 5, 12]) expect(ici(z)).toBe(1);
    for (const z of [0, 30, 51, 300]) expect(ici(z, 400)).toBe(1);
    for (const z of [30, 51, 60]) expect(ici(z)).toBeCloseTo(0.12, 9);
  });
  it('sans saut pendant la chute : au plus 1 % par pas de 10 cm, et jamais de retour en arrière', () => {
    for (let z = 55; z > 0; z -= 0.1) { const d = ici(z - 0.1) - ici(z); expect(d).toBeGreaterThanOrEqual(-1e-12); expect(d).toBeLessThan(0.01); }
    for (let d = 290; d < 410; d += 0.1) expect(Math.abs(ici(51, d + 0.1) - ici(51, d))).toBeLessThan(0.002);
  });
  it('le shader lit le même facteur, calculé au sommet et jamais au pixel, une fois pour la densité et une fois pour la couleur', () => {
    const f = (v: number) => v.toFixed(4), H = AIR_HAUT, B = Object.fromEntries(['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment'].map(k => [k, nu[k]])); poserAir(B);
    expect(B.fog_vertex).toContain(`vAir.w = 1.0 - ${f(1 - H.garde)} * smoothstep( ${f(H.bas)}, ${f(H.haut)}, cameraPosition.y ) * ( 1.0 - smoothstep( ${f(H.rayon[0])}, ${f(H.rayon[1])}, distance( cameraPosition.xz, vec2( ${f(H.x)}, ${f(H.z)} ) ) ) );`); expect(AIR_PARS).not.toContain('cameraPosition'); expect(B.fog_pars_vertex + B.fog_pars_fragment).toMatch(/varying vec4 vAir[^]+varying vec4 vAir/);
    expect(AIR_PARS).toContain(`fogFar * ( 1.0 - ${f(AIR.soleil)} * airLobe() )`); expect(AIR_PARS.split('airLobe()')).toHaveLength(4); expect(AIR_PARS).not.toMatch(/uniform|texture/);
  });
});

describe('la terrasse', () => {
  it('le bloc central est dessiné là où la règle arrête le marcheur, coupole comprise, sous l’œil de la caméra', () => {
    const P = sommet().filter(p => Math.abs(p[0]) < BLOC.hw + 0.5 && Math.abs(p[1]) < BLOC.hh + 0.5 && p[2] > 0.3), m = (i: number) => Math.max(...P.map(p => Math.abs(p[i])));
    expect(m(0)).toBeGreaterThan(BLOC.hw - 0.1); expect(m(0)).toBeLessThan(BLOC.hw + 0.1); expect(m(1)).toBeGreaterThan(BLOC.hh - 0.1); expect(m(1)).toBeLessThan(BLOC.hh + 0.1);
    expect(m(2)).toBeGreaterThan(1.8); expect(m(2)).toBeLessThanOrEqual(BLOC.z + 0.01); expect(BLOC.z).toBeLessThan(2);
    expect(surTerrasse(ARC.x + BLOC.hw - 0.2, ARC.y)).toBe(false); expect(surTerrasse(ARC.x + BLOC.hw + 0.5, ARC.y)).toBe(true);
  });
  it('les pointes : au genou (62 cm), sur le parapet, et aucune dans les 4,5 m du milieu de chaque côté', () => {
    const m = q.mailles.find(a => a.nom === 'pointes')!, p = (m.att.position as { a: ArrayLike<number> }).a, L = pointes(); let haut = 0, large = 0;
    for (let i = 0; i < p.length; i += 3) { haut = Math.max(haut, p[i + 1]); large = Math.max(large, Math.abs(p[i])); }
    expect(L.length).toBeGreaterThan(90); const z = Math.max(...L.map(a => a[2])) + haut; expect(z).toBeGreaterThan(0.5); expect(z).toBeLessThanOrEqual(0.62 + 0.005);
    for (const [x, y] of L) expect(Math.abs(x) > TERRASSE.hw || Math.abs(y) > TERRASSE.hh, `${x} ${y}`).toBe(true);
    for (const [nx, ny, d] of COTES) {
      const bord = L.filter(a => Math.abs(nx ? a[0] - nx * d : a[1] - ny * d) < 0.6).map(a => Math.abs(nx ? a[1] : a[0])); expect(bord.length).toBeGreaterThan(8); expect(Math.min(...bord) - large).toBeGreaterThan(2.2);
    }
  });
  it('quatre mètres d’élan droits et libres devant chaque bord ; le parachute et l’escalier se rejoignent à pied depuis les quatre côtés', () => {
    for (const [nx, ny, d] of COTES) for (let k = 0.5; k <= 4.5; k += 0.1) expect(surTerrasse(ARC.x + nx * (d - k), ARC.y + ny * (d - k)), `${nx} ${ny} ${k}`).toBe(true);
    // inondation de la terrasse, maille de 25 cm, un corps de 30 cm de rayon : tout ce qui est libre se tient
    const libre = (x: number, y: number) => { const p = { x, y }; tenirTerrasse(p, 0.3); return Math.hypot(p.x - x, p.y - y) < 1e-9; }, N = 0.25, cle = (i: number, j: number) => `${i},${j}`, vu = new Set<string>(), file: [number, number][] = [[0, -75]];
    while (file.length) { const [i, j] = file.pop()!; if (vu.has(cle(i, j)) || !libre(ARC.x + i * N, ARC.y + j * N)) continue; vu.add(cle(i, j)); file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    const P = [...vu].map(c => c.split(',').map(v => +v * N)), pres = (x: number, y: number) => Math.min(...P.map(p => Math.hypot(ARC.x + p[0] - x, ARC.y + p[1] - y)));
    expect(pres(SAC.x, SAC.y)).toBeLessThan(SAC.portee - 1); expect(pres(ESCALIER.px, ESCALIER.py)).toBeLessThan(0.3); for (const [nx, ny, d] of COTES) expect(pres(ARC.x + nx * (d - 1), ARC.y + ny * (d - 1))).toBeLessThan(0.3);
    expect(OBSTACLES).toHaveLength(3); expect(pres(ARC.x, ARC.y)).toBeGreaterThan(BLOC.hw);
  });
});

describe('les lointains de l’ouest', () => {
  const H = () => q.mailles.filter(m => m.nom.startsWith('etoile-horizon-ouest')), P = (m: { att: Record<string, { a: ArrayLike<number> }> }) => m.att.position.a;
  it('devant l’anneau peint de la page, d’où qu’on regarde sur la terrasse : sinon ses immeubles pâles flottent devant le Bois', () => {
    expect(H()).toHaveLength(1);
    for (const ex of [-22, 0, 13]) { const [dx, dz] = decalagePanorama(ARC.x + ex, -ARC.y, PLACE.halfW, PLACE.halfH); let loin = 0;
      for (const m of H()) { const p = P(m as never); for (let i = 0; i < p.length; i += 3) loin = Math.max(loin, Math.hypot(p[i] - dx, p[i + 2] - dz)); }
      // l'anneau : 36 panneaux plats à 640 m, dont le milieu passe à 637,5 m
      expect(loin, `caméra à ${ex} m de l’axe`).toBeLessThan(640 * Math.cos(Math.PI / 36)); expect(loin).toBeGreaterThan(560); }
  });
  it('les rideaux ne se recouvrent pas : chaque point de l’image n’est peint qu’une fois (empilés, ils coûtaient 10 % de l’image)', () => {
    const g = new THREE.BufferGeometry(), m = H()[0]; g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P(m as never)), 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), r = new THREE.Raycaster(new THREE.Vector3(ARC.x, 51.8, -ARC.y)); let touches = 0, rayons = 0;
    for (let a = -0.95; a <= 0.95; a += 0.0131) for (let t = -0.14; t < 0.01; t += 0.0053) { r.ray.direction.set(-Math.cos(a), t, Math.sin(a)).normalize(); const n = r.intersectObject(o).length; if (n) { rayons++; touches += n; } }
    expect(rayons).toBeGreaterThan(2500); expect(touches / rayons).toBeLessThan(1.15);
  });
  it('dessinés après la ville, et la terrasse avant elle : ce qui est caché ne se calcule pas', () => {
    const ordre = (n: string) => q.mailles.filter(m => m.nom.startsWith(n)).map(m => m.ordre); expect(ordre('etoile-horizon')).toEqual([1, 1]); expect(new Set(ordre('etoile-sommet'))).toEqual(new Set([-1]));
  });
});

describe('ce que l’image coûte', () => {
  it('pointes et chemin de ronde : dessinés d’en haut seulement, un seul changement quand la caméra oscille de 20 cm autour du seuil', () => {
    const pieces = [...q.inst.filter(i => i.modele === 'pointes'), ...q.mailles.filter(m => m.nom === 'etoile-sommet')]; expect(pieces.length).toBeGreaterThan(1);
    for (const o of pieces) { const h = o.haut!, s = h.dessus!, e = etatHaut(), m = new THREE.Matrix4().elements; expect(s).toBeGreaterThanOrEqual(12);
      const r = Array.from({ length: 30 }, (_, i) => reglerHaut(h, e, m, ARC.x + 30, ARC.y, s + (i % 2 ? 0.2 : -0.2))); expect(r.filter((v, i) => i && v !== r[i - 1])).toHaveLength(1); }
  });
  it('dans les huit directions, sur la terrasse et pendant la chute : 60 000 triangles et 60 appels au plus (150 permis)', async () => {
    const cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 5000), p = await placeArc(cam); vi.unstubAllGlobals(); vi.restoreAllMocks(); const lignes: string[] = [];
    const voir = (nom: string, X: [number, number, number][], pente: number) => { let t = 0, n = 0; for (const [x, y, z] of X) for (let a = 0; a < 8; a++) {
      const c = a * Math.PI / 4; cam.position.set(ARC.x + x, z, -(ARC.y + y)); cam.lookAt(ARC.x + x + Math.cos(c), z + pente, -(ARC.y + y + Math.sin(c))); cam.updateMatrixWorld(true); const v = p.compter(); t = Math.max(t, v.triangles); n = Math.max(n, v.appels); }
      lignes.push(`${nom} : ${t} triangles et ${n} appels`); expect(t, nom).toBeLessThanOrEqual(60_000); expect(n, nom).toBeLessThanOrEqual(60); return t; };
    const loin = voir('terrasse, à l’œil', [[8, 0, 51.8], [-8, 0, 51.8], [0, 18, 51.8], [0, -18, 51.8]], -0.1); voir('terrasse, vers le bas', [[10.5, 0, 51.8], [-10.5, 0, 51.8], [0, 21.5, 51.8], [0, -21.5, 51.8]], -0.6);
    for (const z of [45, 35, 25, 15]) voir(`chute, ${z} m`, [[18, 0, z], [-18, 0, z], [0, 29, z], [0, -29, z]], -0.4);
    console.info(lignes.join('\n')); expect(loin).toBeGreaterThan(30_000);
  }, 60_000);
});
