// T1226 : le dessin des pigeons (src/pigeons-dessin.ts). Forme et budget des deux maillages, bec qui touche le sol, bascule de détail avec
// marge, et un envol suivi image par image à 120 Hz : rien ne saute, le corps ne s'étire plus, les pattes sont au sol une fois posé.
import './faux-page';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildStreetLife } from '../src/densite';
import { BEC, matOiseau, oiseauGeo, VUE_PIGEON } from '../src/pigeons-dessin';
import { TACHE } from '../src/contact';

const boite = (g: THREE.BufferGeometry, nom: string): THREE.Box3 => { const a = g.getAttribute(nom), b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) b.expandByPoint(v.set(a.getX(i), a.getY(i), a.getZ(i))); return b; };
const tris = (g: THREE.BufferGeometry): number => g.index!.count / 3;

function scene() {
  const sc = new THREE.Scene(), vie = buildStreetLife(sc), m = (n: string) => sc.getObjectByName(n) as THREE.InstancedMesh;
  return { sc, vie, leger: m('pigeons'), pres: m('pigeons-pres'), ombre: m('ombres-pigeons'), cam: new THREE.PerspectiveCamera(30, 2, 0.1, 400), loin: { x: 900, y: 900 } };
}
type S = ReturnType<typeof scene>;
const viser = (s: S, x: number, h: number, y: number, tx: number, ty: number): void => { s.cam.position.set(x, h, -y); s.cam.lookAt(tx, 0, -ty); s.cam.updateMatrixWorld(); };

describe('la forme', () => {
  const fin = oiseauGeo(true), leger = oiseauGeo(false);
  it('budget : 306 triangles de près, 82 au loin, faces et normales saines', () => {
    expect(tris(fin)).toBeLessThanOrEqual(306); expect(tris(leger)).toBeLessThanOrEqual(82);
    for (const g of [fin, leger]) { const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 3); }
  });
  it('pattes au sol, taille d’un pigeon, et la même silhouette dans les deux maillages', () => {
    const a = boite(fin, 'position'), b = boite(leger, 'position');
    for (const q of [a, b]) { expect(q.min.y).toBeGreaterThanOrEqual(0); expect(q.min.y).toBeLessThan(0.004); expect(q.max.x - q.min.x).toBeGreaterThan(0.33); expect(q.max.x - q.min.x).toBeLessThan(0.38); }
    for (const k of ['x', 'y', 'z'] as const) { expect(Math.abs(a.min[k] - b.min[k])).toBeLessThan(0.012); expect(Math.abs(a.max[k] - b.max[k])).toBeLessThan(0.012); }
  });
  it('en vol les ailes s’ouvrent, pas le corps', () => {
    for (const g of [fin, leger]) {
      const p = g.getAttribute('position'), v = g.getAttribute('aVol'), a = g.getAttribute('aPart'); let corps = 0, vole = 0;
      for (let i = 0; i < p.count; i++) if (!a.getX(i) && p.getX(i) > -0.1) { corps = Math.max(corps, Math.abs(p.getZ(i))); vole = Math.max(vole, Math.abs(v.getZ(i))); }
      expect(vole).toBeCloseTo(corps, 3); const b = boite(g, 'aVol'); expect(b.max.z - b.min.z).toBeGreaterThan(0.6); expect(b.max.z - b.min.z).toBeLessThan(0.72);
    }
  });
  it('au coup de bec, le bec arrive au sol sans s’y enfoncer', () => {
    const p = fin.getAttribute('position'), a = fin.getAttribute('aPart'); let bas = 1;
    const tour = (x: number, y: number, o: number[], r: number): [number, number] => { const s = Math.sin(r), c = Math.cos(r); return [c * (x - o[0]) - s * (y - o[1]) + o[0], s * (x - o[0]) + c * (y - o[1]) + o[1]]; };
    for (let i = 0; i < p.count; i++) { if (a.getZ(i) || a.getX(i)) continue; const q = tour(p.getX(i), p.getY(i), BEC.base, -BEC.cou * a.getY(i)); bas = Math.min(bas, tour(q[0], q[1], BEC.hanche, -BEC.corps)[1]); }
    expect(bas).toBeGreaterThan(-0.006); expect(bas).toBeLessThan(0.02);
  });
  it('le nuanceur trouve ses points d’accroche ; ni neige, ni trame', () => {
    const m = matOiseau(), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(sh as never, null as never); expect(sh.vertexShader).toContain('objectNormal = n;'); expect(sh.vertexShader).toContain('transformed = p;'); expect(sh.fragmentShader).toContain('fwidth(vP.x)');
    expect(m.userData.nue).toBe(true); expect(m.userData.devant).toBe(false); expect(m.transparent).toBe(false);
  });
});

describe('les distances', () => {
  it('deux maillages, un seul matériau, l’ombre réunie aux autres taches', () => {
    const s = scene(); expect(s.leger.material).toBe(s.pres.material); expect(s.ombre.userData.taches.array.every((t: number) => t === TACHE.OMBRE)).toBe(true);
    expect(s.sc.children.length).toBe(3);
  });
  it('à ± 0,2 m d’un seuil, le maillage d’un oiseau ne bascule pas', () => {
    const s = scene(), f = s.vie.vols[0]; let t = 100;
    const compte = (d: number): number => { viser(s, f.a[0], d, f.a[1] + 0.01, f.a[0], f.a[1]); s.vie.update(t += 1 / 60, s.cam, s.loin, []); expect(s.leger.count + s.pres.count).toBe(f.n); return s.pres.count; };
    // un oiseau est à 3 m du centre au plus : la distance à la caméra dépasse la hauteur de moins de 0,4 m
    expect(compte(25)).toBe(0); expect(compte(VUE_PIGEON.pres + 0.3)).toBe(0); expect(compte(10)).toBe(f.n); expect(compte(VUE_PIGEON.loin - 0.6)).toBe(f.n);
    for (const seuil of [VUE_PIGEON.pres, VUE_PIGEON.loin]) { compte(seuil); compte(seuil + 0.2); const n = compte(seuil - 0.2); for (let k = 0; k < 20; k++) expect(compte(seuil + (k % 2 ? 0.2 : -0.2))).toBe(n); }
    expect(compte(20)).toBe(0);
  });
  it('au loin il rapetisse jusqu’à rien, sans marche, puis n’est plus envoyé', () => {
    const s = scene(), f = s.vie.vols[0], M = new THREE.Matrix4(); let avant = -1, t = 100;
    for (let d = 38; d < 53; d += 0.1) {
      viser(s, f.a[0], d, f.a[1] + 0.01, f.a[0], f.a[1]); s.vie.update(t, s.cam, s.loin, []); if (d < 48) expect(s.leger.count).toBeGreaterThanOrEqual(f.n);
      let e = 0; for (let i = 0; i < s.leger.count; i++) { s.leger.getMatrixAt(i, M); const g = M.getMaxScaleOnAxis(); expect(g).toBeGreaterThanOrEqual(0.01); e = Math.max(e, g); }
      if (avant >= 0) expect(Math.abs(e - avant)).toBeLessThan(0.02); avant = e;
    }
    expect(avant).toBe(0); expect(s.leger.count).toBe(0); expect(s.leger.visible).toBe(false);
  });
});

describe('un envol, à 120 images par seconde', () => {
  it('place, cap, taille, ailes : aucun saut du départ à la pose ; les pattes au sol à la fin', () => {
    const s = scene(), f = s.vie.vols[0], M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Vector3(), V = new THREE.Vector3(), pas = 1 / 120;
    const mx = (f.a[0] + f.b[0]) / 2, my = (f.a[1] + f.b[1]) / 2, avant: { p: THREE.Vector3; c: THREE.Vector3; o: number; b: number }[] = [], foc = { x: 900, y: 900 };
    let t = 100, dp = 0, dc = 0, dO = 0, dB = 0, haut = 0, ouvert = 0;
    const image = (juge: boolean): void => {
      t += pas; s.cam.fov = 60; s.cam.updateProjectionMatrix(); viser(s, mx, 30, my + 0.01, mx, my); s.vie.update(t, s.cam, foc, []);
      const v = s.leger.geometry.getAttribute('aVie');
      for (let i = 0; i < f.n; i++) {
        s.leger.getMatrixAt(i, M); M.decompose(P, Q, E); expect(Math.max(E.x, E.y, E.z) - Math.min(E.x, E.y, E.z)).toBeLessThan(1e-4); V.set(1, 0, 0).applyQuaternion(Q);
        const a = avant[i], o = v.getX(i), b = v.getZ(i); haut = Math.max(haut, P.y); ouvert = Math.max(ouvert, o);
        if (juge && a) { dp = Math.max(dp, P.distanceTo(a.p)); dc = Math.max(dc, V.angleTo(a.c)); dO = Math.max(dO, Math.abs(o - a.o)); dB = Math.max(dB, Math.abs(b - a.b)); }
        avant[i] = { p: P.clone(), c: V.clone(), o, b };
      }
    };
    image(false); expect(s.leger.count).toBeGreaterThanOrEqual(f.n); expect(s.pres.count).toBe(0);
    for (let k = 0; k < 240; k++) image(true); expect(f.envols).toBe(0); expect(ouvert).toBe(0); expect(dp).toBeLessThan(0.006);
    foc.x = f.a[0] + 1; foc.y = f.a[1]; for (let k = 0; k < 620; k++) image(true);
    expect(f.envols).toBe(1); expect(f.live).toBe(false); expect(ouvert).toBe(1); expect(haut).toBeGreaterThan(4);
    // mesuré le 31 déc. : 0,077 m et 0,104 rad au plus d’une image à l’autre (9 m/s)
    expect(dp).toBeLessThan(0.09); expect(dc).toBeLessThan(0.115); expect(dO).toBeLessThan(0.12); expect(dB).toBeLessThan(0.12);
    const v = s.leger.geometry.getAttribute('aVie'); for (let i = 0; i < f.n; i++) { expect(avant[i].p.y).toBeCloseTo(f.at ? f.gb : f.ga, 5); expect(v.getX(i)).toBe(0); }
  });
});
