// T304 : chacun son allure, sa foulée et son pied de départ ; le pied posé ne glisse pas davantage. Vue du concert construite sans page
// (banc-pose.ts), os lus dans ce qui est dessiné (même méthode que t220-bascule). T304_MESURE=1 affiche sans juger.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, TENUE } from '../src/personnages/foule';
import { PLACES } from '../src/personnages/sosies';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T304_MESURE, juge = (f: () => void) => { if (!MESURE) f(); };
const NEAR = 24, OS = { tete: 5, mains: [9, 13], pieds: [16, 20], avant: [17, 21] }, TOUS = [0, OS.tete, ...OS.mains, ...OS.pieds, ...OS.avant];
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array;
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
beforeAll(async () => {
  b = await banc(1 + NEAR, c.n); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR);
  foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name));
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); os = sh.uniforms.uBones.value.image.data;
});
const LIGNE = () => os.length / (b.S, (foules[0].geometry, texH()));
const texH = () => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); return sh.uniforms.uBones.value.image.height as number; };

type Corps = { complet: boolean; niveau: number; p: THREE.Vector3[] };
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3();
/** Les os dessinés de la personne i (m, dans le monde), par le corps qu'elle porte à cette image. */
function corps(i: number): Corps {
  const k = vue.near.indexOf(i);
  if (k >= 0) return { complet: true, niveau: -1, p: TOUS.map(o => { b.P.os(1 + k, o, M, R); return R.clone().applyMatrix4(M); }) };
  const x = specX(c, i), z = -specY(c, i), L = LIGNE();
  for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - x) > 1e-3 || Math.abs(I.elements[14] - z) > 1e-3) continue;
    const s = +m.name[6], r = Math.round((m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(j));
    return { complet: false, niveau: +m.name[8], p: TOUS.map(o => { const q = r * L + o * 12, J = FOULE[s].joints[o]; M.set(os[q], os[q + 1], os[q + 2], os[q + 3], os[q + 4], os[q + 5], os[q + 6], os[q + 7], os[q + 8], os[q + 9], os[q + 10], os[q + 11], 0, 0, 0, 1);
      return new THREE.Vector3(J[0], J[1], J[2]).applyMatrix4(M).applyMatrix4(I); }) }; }
  throw new Error('personne ' + i + ' pas dessinée');
}
/** Caméra du jeu à d m de la personne i, du côté `cote` (0 : devant elle, le long de sa marche). */
function camera(i: number, d: number, cap: number): void { const x = specX(c, i), y = specY(c, i); cam.position.set(x + d * Math.cos(cap), 2.9, -(y + d * Math.sin(cap))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); }
let t = 100;
const avance = (i: number, d: number, cap: number, pas = 1) => { for (let k = 0; k < pas; k++) { stepAmbient(c, 1 / 60); t += 1 / 60; } camera(i, d, cap); vue.update(t, cam, 0, t); };
const image = (i: number, d: number, cap: number, pas = 1) => { avance(i, d, cap, pas); return corps(i); };

/** Glissement au sol (m) d'une image à l'autre : l'os le plus immobile des deux pieds (cheville ou avant). */
const glisse = (a: Corps, z: Corps) => Math.min(...[4, 5, 6, 7].map(q => Math.hypot(a.p[q].x - z.p[q].x, a.p[q].z - z.p[q].z)));
const moyenne = (l: number[]) => l.reduce((a, z) => a + z, 0) / l.length;
const reste = (i: number) => { const a = c.amb; return a.dir[i] > 0 ? a.len[i] - a.s[i] : a.s[i]; };
const marcheurs = () => { const o: number[] = []; for (let i = c.n0; i < c.n; i++) if (c.amb.kind[i] === 1 && c.amb.lat[i] === 0) o.push(i); return o; };

/** Pied d'appui d'une image à l'autre : le plus bas des os des pieds. Vitesse signée le long de la marche (positive : il patine vers l'avant). */
const appui = (a: Corps, z: Corps, cap: number) => { let q = 4; for (let k = 5; k < 8; k++) if (a.p[k].y + z.p[k].y < a.p[q].y + z.p[q].y) q = k; return ((z.p[q].x - a.p[q].x) * Math.cos(cap) - (z.p[q].z - a.p[q].z) * Math.sin(cap)) * 60; };

describe('pied posé à toute allure (T304)', () => {
  it('le pied d\'appui ne dérive pas davantage à 0,9, 1,15 ou 1,5 m/s, en corps de foule comme en personnage complet', () => {
    const table: string[] = [], derive: number[] = [];
    for (const v of [0.9, 1.15, 1.5]) {
      const g = { complet: [] as number[], foule: [] as number[] }, d = { complet: [] as number[], foule: [] as number[] }; let n = 0;
      for (const i of marcheurs()) {
        if (c.loop[i] !== 5 || reste(i) < 12) continue; if (++n > 8) break;
        const v0 = c.amb.v[i]; c.amb.v[i] = v; const cap = c.h[i] + 1.3;
        for (const [dist, nom] of [[17.5, 'foule'], [12.5, 'complet']] as const) { let av = image(i, dist, cap); for (let k = 0; k < 40; k++) av = image(i, dist, cap);
          for (let k = 0; k < 120; k++) { const h = c.h[i], r = image(i, dist, cap); if (c.loop[i] === 5) { expect(r.complet).toBe(nom === 'complet'); g[nom].push(glisse(av, r) * 60); d[nom].push(appui(av, r, h)); } av = r; } }
        c.amb.v[i] = v0;
      }
      expect(g.foule.length).toBeGreaterThanOrEqual(480);
      table.push(`${v} m/s : corps de foule dérive ${moyenne(d.foule).toFixed(3)} m/s, à-coups ${moyenne(g.foule).toFixed(3)} ; personnage complet dérive ${moyenne(d.complet).toFixed(3)}, à-coups ${moyenne(g.complet).toFixed(3)}`);
      derive.push(Math.abs(moyenne(d.foule)) / v, Math.abs(moyenne(d.complet)) / v);
    }
    console.log('T304 glissement du pied d\'appui (moyennes)\n' + table.join('\n'));
    juge(() => expect(Math.max(...derive)).toBeLessThan(0.1));
  });
});

/** Les équipes de marcheurs : personnes à la suite qui vont dans la même direction. */
const equipes = () => { const o: number[][] = []; for (let i = c.n0; i < c.n; i++) { if (c.amb.kind[i] !== 1) continue;
  if (c.amb.kind[i - 1] === 1 && i > c.n0 && c.amb.ux[i] === c.amb.ux[i - 1] && c.amb.uy[i] === c.amb.uy[i - 1]) o[o.length - 1].push(i); else o.push([i]); } return o; };
const ecartPhase = (a: number, z: number) => { const d = Math.abs(a - z) % 1; return Math.min(d, 1 - d); };

describe('chacun son pas (T304)', () => {
  it('les allures vont de 0,9 à 1,5 m/s, chaque équipe a la sienne et les places ne bougent pas avec elle', () => {
    const v = equipes().map(e => c.amb.v[e[0]]), autre = addAmbient(makeCrowd(), makeProps());
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0.9); expect(Math.max(...v)).toBeLessThanOrEqual(1.5);
    expect(Math.min(...v)).toBeLessThan(1.02); expect(Math.max(...v)).toBeGreaterThan(1.33);
    expect(v.filter(x => Math.abs(x - 1.15) < 0.05).length).toBeLessThan(v.length / 3);
    for (const e of equipes()) for (const i of e) expect(c.amb.v[i]).toBe(c.amb.v[e[0]]);
    expect(Array.from(autre.amb.v)).toEqual(Array.from(addAmbient(makeCrowd(), makeProps()).amb.v));
  });
  it('à deux ou à trois : côte à côte, à des foulées différentes, pas le même pied au même instant', () => {
    const groupes = equipes().filter(e => e.length > 1);
    expect(groupes.length).toBeGreaterThan(8);
    const tn = vue.tenues.t;
    let ensemble = 0, total = 0;
    for (let k = 0; k < 90; k++) image(groupes[0][0], 30, 0);
    for (let k = 0; k < 1200; k++) { image(groupes[0][0], 30, 0);
      for (const e of groupes) { for (let a = 0; a < e.length; a++) { const i = e[a];

        for (let z = a + 1; z < e.length; z++) if (c.loop[i] === 5 && c.loop[e[z]] === 5) { total++; if (ecartPhase(vue.pas(i), vue.pas(e[z])) < 0.08) ensemble++; } } } }
    console.log(`T304 : ${groupes.length} équipes, même pied au même instant ${(100 * ensemble / total).toFixed(1)} % du temps`);
    let memes = 0;
    for (const e of groupes) for (let a = 0; a < e.length; a++) for (let z = a + 1; z < e.length; z++) if (Math.abs(tn[e[a] * TENUE + 11] - tn[e[z] * TENUE + 11]) < 0.03) memes++;
    expect(memes).toBe(0);
    // au hasard, 16 % du temps à moins de 0,08 cycle l'un de l'autre ; au pas, 100 %
    expect(ensemble / total).toBeLessThan(0.25);
    // une simulation neuve, deux minutes : même vitesse, donc toujours côte à côte
    const d = addAmbient(makeCrowd(), makeProps()); for (let k = 0; k < 7200; k++) stepAmbient(d, 1 / 60);
    for (const e of groupes) for (const i of e) expect(Math.abs(d.amb.s[i] - d.amb.s[e[0]]), `n° ${i} reste à sa hauteur`).toBeLessThan(0.05);
  });
});

describe('promeneurs : chacun son pas (T304)', () => {
  it('deux personnes d\'un même groupe ne posent pas la même longueur de pas, avec les corps de leurs places', async () => {
    // groupes de shared/peds.ts : sur neuf promeneurs, un trio (0, 1, 2) et un couple (4, 5)
    const B = await banc(36, 1); await chargerPaquet(B);
    const { P } = B, paires = [0, 9, 18, 27].flatMap(g => [[g, g + 1], [g + 1, g + 2], [g + 4, g + 5]]);
    P.places(PLACES);
    const L = new Map([...new Set(paires.flat())].map(k => { P.look(k, 0, 0x808080); P.entree(k, 0); let t = 50, tours = 0, av = 0;
      for (let n = 0; n < 600; n++, t += 1 / 60) { P.pose(k, { x: k * 3, y: n * 1.2 / 60, h: Math.PI / 2, phase: 0, speed: 1.2 }, t); let d = P.foulee(k) - av; d -= Math.round(d); tours += d; av = P.foulee(k); }
      return [k, 599 * 1.2 / 60 / tours] as const; }));
    console.log('T304 foulées par place : ' + [...L].map(([k, l]) => `${k} ${l.toFixed(3)}`).join(', '));
    for (const [i, j] of paires) expect(Math.abs(L.get(i)! / L.get(j)! - 1), `places ${i} et ${j}`).toBeGreaterThan(0.03);
  });
});
