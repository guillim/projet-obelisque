// T1386 : sur la terrasse de l'Arc, le pavillon de l'escalier s'ouvre quand il est entre la caméra et le joueur (29 % du corps visible avant
// T1385, 14 % après), et les dalles de la terrasse restent : la même règle que tout le décor (decor/devant.ts).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ARC, ESCALIER, surTerrasse } from '@shared/arc';
import { AIRES } from '@shared/zones';
import { etatDevant, partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';

const L = 844, H = 390, camera = new THREE.PerspectiveCamera(60, L / H, 0.5, 2000);
/** La vue de la terrasse au repos, cap `cap` : 4,2 m derrière lui, l'œil à `oeil` m (3,15 sur le toit), pieds à `pieds`. */
function voir(x: number, y: number, cap: number, oeil: number, pieds: number = ARC.haut): void {
  const c = Math.cos(cap), i = Math.sin(cap);
  camera.position.set(x - c * 4.2, pieds + oeil, -(y - i * 4.2)); camera.lookAt(x + c * 2, pieds + 1.25, -(y + i * 2)); camera.updateMatrixWorld();
  viserSujet(x, pieds, -y, 0.3, 0.3); for (let k = 0; k < 90; k++) regarderDevant(camera, 1 / 60, L, H);
}
/** Part rejetée au point (x, y), à `z` m au-dessus de la terrasse. */
function part(x: number, y: number, z: number): number {
  const p = new THREE.Vector3(x, ARC.haut + z, -y), prof = -p.clone().applyMatrix4(camera.matrixWorldInverse).z; p.project(camera);
  return partDevant((p.x + 1) / 2 * L, (p.y + 1) / 2 * H, prof);
}
// la pose relevée : à 5 m à l'ouest et 16,8 m au sud du centre, vue vers le sud, le pavillon dans le dos
const X = ARC.x - 5, Y = ARC.y - 16.8, CAP = 3 * Math.PI / 2;
// l'aire de jeu de l'Étoile couvre l'Arc (shared/lieux/etoile.ts) : sans elle, la caméra compterait comme sortie de la carte
beforeAll(() => { AIRES.push({ kind: 'box', tag: 'aire', x: ARC.x, y: ARC.y, hw: 35.4, hh: 127.5 }); });
describe('T1386 : le pavillon de l’escalier s’efface devant le joueur, sur la terrasse', () => {
  it('derrière le pavillon : son toit s’ouvre devant le corps, les dalles restent', () => {
    expect(surTerrasse(X, Y)).toBe(true); voir(X, Y, CAP, 3.15);
    expect(etatDevant().bouche).toBe(true);
    // le point du toit sur la ligne de l'œil à sa taille
    const toit = ESCALIER.y - 0.24 - 1.74, t = (toit - camera.position.z * -1) / (Y + camera.position.z);
    const z = 3.15 + (1 - 3.15) * t;
    expect(z).toBeLessThan(2.6); expect(part(X, toit, z)).toBeGreaterThan(0.9);
    // les dalles, devant ses pieds et dans l'ellipse
    for (const d of [0.3, 0.8, 1.5]) expect(part(X, Y + d, 0), `dalle à ${d} m`).toBe(0);
  });
  it('à côté du pavillon, ou en dessous de la terrasse : rien ne s’ouvre', () => {
    voir(ARC.x + 8, ARC.y - 16.8, CAP, 2.3); expect(etatDevant().bouche).toBe(false);
    voir(X, Y, CAP, 3.15, 0); expect(etatDevant().bouche).toBe(false);
  });
  // T1387 : la garde de hauteur de `surArc`, à 10 cm sous la terrasse : de part et d'autre du seuil
  it('le pavillon ne compte que pieds à moins de 10 cm sous la terrasse', () => {
    voir(X, Y, CAP, 3.15, ARC.haut - 0.15); expect(etatDevant().bouche).toBe(false);
    voir(X, Y, CAP, 3.15, ARC.haut - 0.05); expect(etatDevant().bouche).toBe(true);
  });
  it('de la terrasse au saut : les dalles ne se trament à aucune image du fondu', () => {
    voir(X, Y, CAP, 3.15);
    // il a passé le bord ouest, un mètre sous la terrasse ; la caméra est encore au-dessus, le fondu court
    const x = ARC.x - ARC.demiX - 1, pieds = ARC.haut - 1;
    camera.position.set(x + 2.6, ARC.haut + 3.6, -Y); camera.lookAt(x - 1.7, pieds - 3.2, -Y); camera.updateMatrixWorld(); viserSujet(x, pieds, -Y, 0.3, 0.3);
    let pire = 0, images = 0;
    for (let k = 0; k < 40; k++) {
      regarderDevant(camera, 1 / 60, L, H); if (etatDevant().force > 0) images++;
      for (let u = 0.2; u <= 2.4; u += 0.2) for (let v = -2; v <= 2; v += 0.5) pire = Math.max(pire, part(ARC.x - ARC.demiX + u, Y + v, 0));
    }
    expect(images).toBeGreaterThan(5); expect(pire).toBe(0);
  });
  // T1388 : le maintien lâche dès que l'œil n'est plus à l'aplomb de la terrasse, même plus haut qu'elle et la vue encore bouchée
  it('la terrasse quittée d’un bond loin de l’Arc : les dalles ne restent pas tenues', () => {
    const x = X + 2000, pieds = ARC.haut - 0.5;
    // `avant` : ce qu'il a fait juste avant d'arriver là-bas ; ce que la trame ôte alors au sol devant lui
    const loin = (avant: () => void) => {
      avant();
      camera.position.set(x, pieds + 3.15, -(Y + 4.2)); camera.lookAt(x, pieds + 1.25, -(Y - 2)); camera.updateMatrixWorld(); viserSujet(x, pieds, -Y, 0.3, 0.3);
      for (let k = 0; k < 40; k++) regarderDevant(camera, 1 / 60, L, H);
      expect(etatDevant().bouche).toBe(true);
      let pire = 0; for (let u = 0.3; u <= 1.5; u += 0.3) pire = Math.max(pire, part(x, Y + u, pieds - ARC.haut));
      return pire;
    };
    const neuf = loin(() => voir(ARC.x + 8, ARC.y - 16.8, CAP, 2.3, 0));
    expect(neuf).toBeGreaterThan(0.9); expect(loin(() => voir(X, Y, CAP, 3.15))).toBe(neuf);
  });
});
