// T200 : le sol et la lumière de la place, lot du carnet. Un bloc par point (B395, B394, B294, B290, B297, B172 côté voitures).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { kerbGeometry, kerbMaterial, PLAQUE_BORD, PLAQUE_COTES, PLAQUE_JOINT, plaquesFonte } from '../src/marks';

describe('B395 : autour d\'une plaque de fonte, le sol lui-même', () => {
  const g = kerbGeometry(), aK = g.getAttribute('aK'), pos = g.getAttribute('position'), plaques = plaquesFonte();
  const som: number[] = []; for (let i = 0; i < aK.count; i++) if (aK.getY(i) > 9) som.push(i);
  it('le maillage d\'une plaque serre le joint : plus de collerette (le carré d\'avant allait à 2 rayons dans ses angles)', () => {
    expect(plaques.length).toBeGreaterThan(30);
    expect(som.length).toBe(plaques.length * (PLAQUE_COTES - 2) * 3);
    let loin = 0; for (const i of som) loin = Math.max(loin, Math.hypot(aK.getX(i), aK.getY(i) - 11));
    expect(loin).toBeLessThan(PLAQUE_JOINT + 0.06);
    // en mètres : rien du maillage à plus de 2,5 cm du joint, pour la plus grande plaque
    let hors = 0; for (const i of som) { let d = 1e9, r = 0; for (const [x, y, rad] of plaques) { const e = Math.hypot(pos.getX(i) - x, -pos.getZ(i) - y); if (e < d) { d = e; r = rad; } } hors = Math.max(hors, d - PLAQUE_JOINT * r); }
    expect(hors).toBeLessThan(0.025); expect(hors).toBeGreaterThan(0);
  });
  it('le joint entier reste dans le maillage, avec de quoi filtrer son bord, et la plaque est couverte sans trou', () => {
    expect(PLAQUE_BORD).toBeGreaterThan(PLAQUE_JOINT + 0.01);
    // aire des triangles d'une plaque = aire du polygone circonscrit au cercle PLAQUE_BORD
    const n = (PLAQUE_COTES - 2) * 3; let aire = 0;
    for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map(k => [aK.getX(som[t + k]), aK.getY(som[t + k]) - 11]); aire += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; }
    expect(aire).toBeCloseTo(PLAQUE_COTES * PLAQUE_BORD * PLAQUE_BORD * Math.tan(Math.PI / PLAQUE_COTES), 4);
    // tournés vers le ciel, 12 mm au-dessus du sol
    for (let t = 0; t < som.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(pos, som[t + k])); const nz = b.sub(a).cross(c.sub(a)); if (!(nz.y > 0)) expect(nz.y).toBeGreaterThan(0); }
    for (const i of som) { const h = pos.getY(i) - groundAt(pos.getX(i), -pos.getZ(i)); if (!(Math.abs(h - 0.012) < 1e-4)) expect(h).toBeCloseTo(0.012, 4); }
  });
  it('le fragment trace le joint au rayon que la géométrie connaît', () => {
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    kerbMaterial(new THREE.DataTexture(new Uint8Array(4), 1, 1)).onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain(`( ${PLAQUE_JOINT.toFixed(3)} - d ) / w`);
  });
});
