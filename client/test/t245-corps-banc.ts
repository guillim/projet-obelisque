// T245 (B521) : quelqu'un encore dessiné en corps de foule (paquet des personnes absent, ou place de détail refusée par le garde-fou) est
// pris alors qu'il fait un pas. Sa première pose de promeneur est celle que la foule montrait : la marche entière à cet endroit de la foulée.
// Les os du corps de foule sont lus dans sa ligne de la texture des os. T245_MESURE=1 affiche les chiffres sans juger.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { buildConcertView } from '../src/concert';
import { FOULE } from '../src/personnages/foule';
import { telephonesFoule } from '../src/personnages/foule-telephone';
import type { Pose } from '../src/people';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T245_MESURE;
const DT = 1 / 60, OS = [0, 5, 9, 13, 16, 20], GESTES: Record<string, (s: number) => Partial<Pose>> = { 'rien': () => ({}), 'coup de poing': s => ({ act: 2, actT: s }), 'câlin': () => ({ hug: true }) };
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3();

async function mesure(paquet: boolean): Promise<Record<string, number[]>> {
  const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), S = 7, b = await banc(9); if (paquet) await chargerPaquet(b);
  const vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, 6), foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name)); let t = 100;
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); const img = sh.uniforms.uBones.value.image as { data: Float32Array; height: number }, L = img.data.length / img.height;
  vue.quota(0);
  const complet = () => OS.map(o => { b.P.os(S, o, M, R); return R.clone().applyMatrix4(M); });
  const foule = (i: number): THREE.Vector3[] => {
    expect(vue.near.indexOf(i), `${i} en corps de foule`).toBe(-1); const x = specX(c, i), z = -specY(c, i);
    for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - x) > 1e-3 || Math.abs(I.elements[14] - z) > 1e-3) continue;
      const r = Math.round((m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(j)), e = img.data;
      return OS.map(o => { const q = r * L + o * 12, J = FOULE[+m.name[6]].joints[o]; M.set(e[q], e[q + 1], e[q + 2], e[q + 3], e[q + 4], e[q + 5], e[q + 6], e[q + 7], e[q + 8], e[q + 9], e[q + 10], e[q + 11], 0, 0, 0, 1); return new THREE.Vector3(J[0], J[1], J[2]).applyMatrix4(M).applyMatrix4(I); }); }
    throw new Error('personne ' + i + ' pas dessinée');
  };
  const roles = telephonesFoule(c.n, c.hx, c.hy, i => i >= c.n0 && c.amb.kind[i] !== 1 && c.loop[i] === 3).role;
  const seuls: number[] = [], tels: number[] = []; for (let i = c.n0; i < c.n; i++) if (c.amb.kind[i] !== 1 && c.loop[i] === 3) (roles[i] ? tels : seuls).push(i);
  const pires: Record<string, number[]> = {};
  for (const [genre, qui] of [['sans téléphone', seuls.slice(0, 11)], ['téléphone', tels.slice(0, 6)]] as const) for (const [nom, g] of Object.entries(GESTES)) for (const apres of [0, 8, 16, 24, 34, 50, 70]) for (const [k, i] of qui.entries()) {
    const pousse = (n: number) => { for (let q = 0; q < n; q++) { const a = c.h[i] + (k % 4) * Math.PI / 2, u = 0.4 * Math.min(1, q / 24) - 0.62, r = n < 200 && q < 40 ? [{ x: x0 + u * Math.cos(a0 ?? a), y: y0 + u * Math.sin(a0 ?? a), r: 0.35 }] : []; stepCrowd(c, r, DT); stepHumeur(c, r, [], DT); stepAmbient(c, DT); t += DT; vue.update(t, cam, 150, t); } };
    const x0 = c.hx[i], y0 = c.hy[i]; let a0: number | undefined; const a = c.h[i] + 0.5; cam.position.set(x0 + 5 * Math.cos(a), 2.9, -(y0 + 5 * Math.sin(a))); cam.lookAt(x0, 1.2, -y0); cam.updateMatrixWorld();
    pousse(240); a0 = c.h[i] + (k % 4) * Math.PI / 2; pousse(apres); const arrete = c.loop[i] !== 5;
    const av = foule(i), x = specX(c, i), y = specY(c, i);
    b.P.hide(S); vue.look(S, i); b.P.entree(S, vue.pas(i)); c.out[i] = 1; vue.sortir(S, i); t += DT; b.P.pose(S, { x, y, h: c.h[i], phase: 0, speed: 0, ...g(DT) }, t);
    const d = complet().map((p, q) => 100 * p.distanceTo(av[q])), z = pires[`${arrete ? 'arrêté, ' : ''}${genre}, ${nom}`] ??= [0, 0, 0, 0]; z[0] = Math.max(z[0], d[0]); z[1] = Math.max(z[1], d[2], d[3]); z[2] = Math.max(z[2], d[4], d[5]); z[3]++;
    b.P.hide(S); c.out[i] = 0; c.ox[i] = c.oy[i] = 0;
  }
  return pires;
}
export const sortirDeLaFoule = (nom: 'place refusée' | 'sans paquet') => describe('sortir de la foule en plein pas, dessiné en corps de foule (B521)', () => {
  it(`${nom} : ni le bassin, ni une main, ni un pied ne saute`, async () => {
    const paquet = nom === 'place refusée', p = await mesure(paquet);
    if (MESURE) { console.log(Object.entries(p).map(([n, z]) => `${nom}, ${n} : bassin ${z[0].toFixed(1)}, main ${z[1].toFixed(1)}, pied ${z[2].toFixed(1)} cm (${z[3]} cas)`).join('\n')); return; }
    for (const [n, z] of Object.entries(p)) {
      expect(z[3]).toBeGreaterThan(5); if (n.startsWith('arrêté')) continue;
      // sans paquet, le corps de secours n'a pas les os du corps de foule : l'écart qu'on voit déjà sur quelqu'un d'arrêté est déduit
      const w = paquet ? [0, 0, 0] : p[`arrêté, ${n}`];
      expect.soft(z[0] - w[0], `${n} : bassin`).toBeLessThan(5.5); expect.soft(z[1] - w[1], `${n} : main`).toBeLessThan(11); expect.soft(z[2] - w[2], `${n} : pied`).toBeLessThan(9);
    }
  });
});
