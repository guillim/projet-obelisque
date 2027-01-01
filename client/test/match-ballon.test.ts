// T1401 : le ballon du match (match/ballon.ts). Le jeu est chargé sans navigateur (faux-page.ts), puis le ballon compilé sur la même carte.
import { PROGRAMMES } from './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BALLE_R, PAS, SITE, type Match } from '@shared/match-types';

let M: typeof import('../src/jeu/monde'), V: typeof import('../src/match/ballon'), r: THREE.WebGLRenderer, debut = 0;
beforeAll(async () => {
  M = await import('../src/jeu/monde'); V = await import('../src/match/ballon'); const D = await import('../src/decor/devant');
  await import('../src/jeu/crochets'); M.world.hater(); PROGRAMMES.length = 0;
  r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); r.shadowMap.enabled = M.renderer.shadowMap.enabled; r.shadowMap.type = M.renderer.shadowMap.type; r.toneMapping = M.renderer.toneMapping;
  D.inscrire(M.scene); D.avecTrame(true, () => { r.compile(M.scene, M.camera); }); r.compile(M.scene, M.camera); debut = PROGRAMMES.length;
}, 120000);

const monter = () => {
  const bv = V.monterBallon(), balle = { x: 0, y: 0, z: BALLE_R, px: 0, py: 0, pz: BALLE_R, vx: 0, vy: 0, vz: 0, effet: 0, porteur: -1 }, cam = new THREE.PerspectiveCamera(30), m = { balle } as unknown as Match;
  cam.position.set(SITE.x, 14, -(SITE.y - 26));
  const [boule, ombre, trainee] = bv.groupe.children as [THREE.InstancedMesh, THREE.InstancedMesh, THREE.Mesh], mo = new THREE.Matrix4();
  /** un pas du match, puis `par` images */
  const pas = (vx: number, vy = 0, vz = 0, par = 1) => { Object.assign(balle, { px: balle.x, py: balle.y, pz: balle.z, vx, vy, vz }); balle.x += vx * PAS; balle.y += vy * PAS; balle.z = Math.max(BALLE_R, balle.z + vz * PAS); for (let k = 1; k <= par; k++) bv.image(m, k / par, cam); };
  return { bv, balle, cam, m, boule, ombre, trainee, pas, tache: () => { ombre.getMatrixAt(0, mo); return new THREE.Vector3().setFromMatrixPosition(mo); } };
};

describe('ballon', () => {
  it('aucun programme de plus, traînée comprise ; une matière inédite en lierait un', () => {
    const b = monter(); expect(debut).toBeGreaterThan(90); b.trainee.visible = true; M.scene.add(b.bv.groupe); r.compile(b.bv.groupe, M.camera, M.scene); r.compile(M.scene, M.camera); M.scene.remove(b.bv.groupe);
    expect(PROGRAMMES.slice(debut).length).toBe(0);
    const t = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ flatShading: true, wireframe: true, clearcoat: 1 } as THREE.MeshStandardMaterialParameters)); M.scene.add(t); r.compile(t, M.camera, M.scene); M.scene.remove(t);
    expect(PROGRAMMES.length - debut).toBe(1); b.bv.liberer();
  });
  it('douze pentagones sombres, le reste blanc ; moins de 800 triangles', () => {
    const { boule } = monter(), c = boule.geometry.attributes.color; let noirs = 0; for (let i = 0; i < c.count; i += 3) if (c.getX(i) < 0.3) noirs++;
    expect(noirs).toBe(12 * 5 * 4); expect(c.count / 3).toBeLessThan(800);
  });
  it('roule de ce qu\'il a avancé, à 60 comme à 120 images par seconde', () => {
    for (const par of [1, 2]) {
      const b = monter(); b.cam.position.set(SITE.x, 1, -SITE.y + 3); b.bv.image(b.m, 1, b.cam); const q0 = b.boule.quaternion.clone(); let tour = 0, q = q0;
      for (let k = 0; k < 20; k++) { b.pas(2, 0, 0, par); tour += b.boule.quaternion.angleTo(q); q = b.boule.quaternion.clone(); }
      expect(tour).toBeCloseTo(20 * 2 * PAS / BALLE_R, 2);
      // vers +x, le dessus du ballon part vers +x
      const haut = new THREE.Vector3(0, 1, 0), n = monter(); n.cam.position.copy(b.cam.position); n.bv.image(n.m, 1, n.cam); n.pas(2); expect(haut.applyQuaternion(n.boule.quaternion).x).toBeGreaterThan(0.1);
    }
  });
  it('tenu en mains ou reposé ailleurs, il ne roule pas et ne laisse pas de traînée', () => {
    const b = monter(); b.pas(0); const q = b.boule.quaternion.clone(); Object.assign(b.balle, { z: 1.15, porteur: 0 }); b.pas(5); expect(b.boule.quaternion.angleTo(q)).toBeLessThan(1e-3);
    const c = monter(); for (let k = 0; k < 10; k++) c.pas(28); expect(c.trainee.visible).toBe(true); const t = c.boule.quaternion.clone(); Object.assign(c.balle, { px: c.balle.x, x: 30, y: 20, vx: 0 }); c.bv.image(c.m, 0.5, c.cam);
    expect(c.boule.position.x).toBeCloseTo(SITE.x + 30, 3); expect(c.trainee.visible).toBe(false); expect(c.boule.quaternion.angleTo(t)).toBe(0);
  });
  it('grossit jusqu\'à 1,6 fois avec la distance, sans palier, et reste posé sur l\'herbe', () => {
    const b = monter(); let avant = 0, pas = 0;
    for (let z = 3; z < 40; z += 0.2) { b.cam.position.set(SITE.x, 0.11, -SITE.y + z); b.bv.image(b.m, 1, b.cam); const s = b.boule.scale.x; if (avant) { pas = Math.max(pas, s - avant); expect(s).toBeGreaterThanOrEqual(avant); } avant = s; expect(b.boule.position.y - BALLE_R * s).toBeCloseTo(0, 6); if (z < 7) expect(s).toBe(1); }
    expect(avant).toBeCloseTo(1.6, 6); expect(pas).toBeLessThan(0.012);
  });
  it('l\'ombre reste au sol et s\'écarte quand il monte', () => {
    const b = monter(); b.pas(0); const sol = b.tache(); expect(Math.hypot(sol.x - b.boule.position.x, sol.z - b.boule.position.z)).toBeLessThan(1e-3);
    let e0 = 0; for (let k = 0; k < 40; k++) { b.pas(0, 0, 6); const o = b.tache(), e = Math.hypot(o.x - b.boule.position.x, o.z - b.boule.position.z); expect(o.y).toBe(0); expect(e).toBeGreaterThan(e0); e0 = e; } expect(e0).toBeGreaterThan(2);
  });
  it('courte traînée sur une frappe seulement', () => {
    const b = monter(); for (let k = 0; k < 12; k++) b.pas(12); expect(b.trainee.visible).toBe(false);
    for (let k = 0; k < 20; k++) b.pas(28, 0, 0, 2); expect(b.trainee.visible).toBe(true);
    const p = b.trainee.geometry.attributes.position, n = b.trainee.geometry.drawRange.count / 12; let x = Infinity; for (let i = 0; i <= 3 * n + 2; i++) x = Math.min(x, p.getX(i));
    expect(b.boule.position.x - x).toBeGreaterThan(1.2); expect(b.boule.position.x - x).toBeLessThanOrEqual(2.75);
    // ses triangles font face à la caméra (matière à une face)
    const t = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, b.trainee.geometry.index!.getX(k))), nor = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])); expect(nor.dot(b.cam.position.clone().sub(t[0]))).toBeGreaterThan(0);
    for (let k = 0; k < 3; k++) b.pas(8); expect(b.trainee.visible).toBe(false);
  });
});
