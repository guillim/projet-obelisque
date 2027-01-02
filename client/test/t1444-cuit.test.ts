// T1444 : la lumière cuite de la rue Royale (`?cuit`) tient sur le paquet de la page : mêmes maillages, mêmes sommets, atlas rempli,
// un sommet sans carte garde la lumière du jeu, et rien ne bouge sans le drapeau.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { convient, crochetCuit, cuire, lireCuit, poserMurs, poserSol, poserSommets, type Cuit } from '../src/cuit';
import { fenetreShader } from '../src/decor/fenetres-nuit';
import { deBase64, decompresser, lirePaquet, type PaquetZone } from '../src/zones/paquet';
import { ZONES } from '@shared/zones';

const lire = (f: string) => decompresser(deBase64(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')));
const cat = ZONES.find(z => z.nom === 'royale')!;
let brut: Uint8Array, c: Cuit;
const paquet = (): PaquetZone => lirePaquet(brut.slice(), cat);
beforeAll(async () => { brut = await lire(`zones/royale-v${cat.version}.txt`); c = lireCuit(await lire('cuit/royale-v1.txt')); });

describe('lumière cuite de la rue Royale (T1444)', () => {
  it('chaque sommet cuit tombe dans sa carte, les autres gardent zéro', () => {
    const p = paquet(); let poses = 0;
    for (const nom in c.plan.murs) {
      const m = p.mailles.find(x => x.nom === nom)!, num = new Uint16Array(c.prendre(c.plan.murs[nom]).buffer), F = m.att.aFen.a;
      poses += poserMurs(m, num, c.plan);
      for (let i = 0; i < num.length; i++) {
        const u = -F[4 * i], v = -F[4 * i + 1];
        if (!num[i]) { expect(Math.abs(u) + Math.abs(v)).toBe(0); continue; }
        if (!(u > 0 && u < 1 && v > 0 && v < 1)) throw new Error(`${nom} ${i} : ${u} ${v}`);
      }
      // un triangle n'a qu'une carte
      for (let t = 0; t < m.idx.length; t += 3) expect(num[m.idx[t + 1]] === num[m.idx[t]] && num[m.idx[t + 2]] === num[m.idx[t]]).toBe(true);
    }
    expect(poses).toBeGreaterThan(6000);
  });
  it('la couleur des sommets bouge, celle d\'un autre paquet est refusée', () => {
    const p = paquet(), m = p.mailles.find(x => x.nom === 'royale-pierre')!, avant = m.att.color.a.slice(), o = c.prendre(c.plan.sommets['royale-pierre']);
    poserSommets(m, o); expect(m.att.color.a.some((v, i) => Math.abs(v - avant[i]) > 0.05)).toBe(true);
    expect(convient(p, c.plan)).toBe(true);
    m.att.position.a = m.att.position.a.slice(3); expect(convient(p, c.plan)).toBe(false);
  });
  it('le sol ne fait que s\'assombrir, au pied des murs plus qu\'au milieu', () => {
    const t = paquet().tex.find(x => x.nom === 'sol')!, avant = t.data.slice(), g = poserSol(t.data, t.l, t.h, c.plan.sol, c.prendre(c.plan.sol.o)); while (!g.next().done);
    const bande = (x0: number, x1: number) => { let s = 0, n = 0; for (let y = 230; y < 320; y += 2) for (let x = x0; x < x1; x += 0.4) { const j = Math.floor((y + 172) / 344 * t.h) % t.h, k = 2 * (j * t.l + Math.floor((x + 106.5) / 213 * t.l)) + 1; s += t.data[k] - avant[k]; n++; } return s / n; };
    for (let k = 0; k < avant.length; k++) if (t.data[k] < avant[k] || (k % 2 === 0 && t.data[k] !== avant[k])) throw new Error(`texel ${k}`);
    expect(bande(-13.7, -12.9)).toBeGreaterThan(bande(-4, 4) + 8);
  });
  it('le crochet trouve ses repères dans le nuanceur des murs', () => {
    const m = new THREE.MeshStandardMaterial(); m.onBeforeCompile = fenetreShader as never;
    crochetCuit(m, { value: new THREE.Texture() }, c.plan.k);
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(s as never, null as never);
    expect(s.vertexShader).toContain('vCuit = aFen.x < 0.0'); expect(s.fragmentShader).toContain('reflectedLight.indirectDiffuse *= cuit'); expect(s.uniforms.cuitCarte).toBeTruthy();
    expect(m.customProgramCacheKey()).toMatch(/-cuit$/);
  });
  it('sans le drapeau, rien ne part', () => { expect(cuire('royale', paquet()).next()).toEqual({ done: true, value: null }); });
});
