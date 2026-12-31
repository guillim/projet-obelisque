// B610 : un solide en hauteur seulement (toile de parasol, `z0`) n'est pas une colonne depuis le sol pour la règle de caméra.
import { describe, expect, it } from 'vitest';
import { envahit, obstrue } from '../src/decor/devant';
import type { SolidShape } from '../../shared/world';

const toile: SolidShape = { kind: 'box', x: 4, y: 0, hw: 1.2, hh: 1.2, tag: 'zone-dessus', z: 2.55, z0: 2.1 };
const colonne: SolidShape = { ...toile, z0: undefined };
const CAM = { x: 0, y: 0, z: 2.35 }, SUJ = { x: 4.7, y: 0, z: 0 };

describe('B610 : sous le parasol', () => {
  it('la ligne de visée passée sous la toile ne l’ouvre pas ; une colonne, si', () => {
    expect(obstrue(CAM, SUJ, [0.3, 0.3], [[colonne]], false)).toBe(true);
    expect(obstrue(CAM, SUJ, [0.3, 0.3], [[toile]], false)).toBe(false);
    expect(obstrue(CAM, SUJ, [0.3, 0.3], [[toile]], true)).toBe(false);
  });
  it('une toile près de la caméra, que la ligne traverse, l’ouvre toujours', () => {
    expect(obstrue(CAM, SUJ, [0.3, 0.3], [[{ ...toile, x: 1.3 }]], false)).toBe(true);
  });
  it('les rayons du cadre passent aussi dessous', () => {
    const cam = { x: 0, y: 0, z: 1.2 }, vue = { f: { x: 1, y: 0, z: 0 }, r: { x: 0, y: -1, z: 0 }, u: { x: 0, y: 0, z: 1 }, tx: 0.2, ty: 0.2 };
    const large = (s: SolidShape): SolidShape => ({ ...s, x: 3, hw: 1, hh: 4 }) as SolidShape;
    expect(envahit(cam, vue, 6, [[large(colonne)]], false)).toBe(true);
    expect(envahit(cam, vue, 6, [[large(toile)]], false)).toBe(false);
  });
});
