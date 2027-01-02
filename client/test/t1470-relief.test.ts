// T1470 : le relief proche de la rue Royale (`?relief`) part exactement de la façade d'aujourd'hui, n'apparaît ni ne disparaît d'un coup,
// et rien ne bouge sans le drapeau. Sur le paquet de la page.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PORTEE, choisir, crochetRelief, enRelief, geometrie } from '../src/cuit-relief';
import { COTES, PAS, RETRAIT, S0, S1, TRAVEES, batir, clesDe, detacher, pleins, type Ancien, type Cote, type Lot } from '../src/cuit-relief-facade';
import { HAUTE, LARGE, ombrer, relever } from '../src/cuit-relief-ombre';
import { deBase64, decompresser, lirePaquet, type MailleZone, type PaquetZone } from '../src/zones/paquet';
import { ZONES } from '@shared/zones';

const cat = ZONES.find(z => z.nom === 'royale')!;
let brut: Uint8Array;
const paquet = (): PaquetZone => lirePaquet(brut.slice(), cat);
const finir = <T>(g: Generator<void, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const murDe = (c: Cote): MailleZone => paquet().mailles.find(m => m.nom === c.maille)!;
/** Aire des triangles [de, à) d'un maillage dans le plan du mur, mètres carrés. */
const aire = (P: ArrayLike<number>, I: ArrayLike<number>, de = 0, a = I.length): number => {
  let s = 0; for (let t = de; t < a; t += 3) { const [i, j, k] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]]; s += Math.abs((P[j + 2] - P[i + 2]) * (P[k + 1] - P[i + 1]) - (P[k + 2] - P[i + 2]) * (P[j + 1] - P[i + 1])) / 2; } return s;
};
const facades = new Map<string, { ancien: Ancien; plein: { mur: Lot; taille: Lot }; leger: { mur: Lot; taille: Lot } }>();
beforeAll(async () => {
  brut = await decompresser(deBase64(readFileSync(new URL(`../public/zones/royale-v${cat.version}.txt`, import.meta.url), 'utf8')));
  for (const c of COTES) { const ancien = detacher(murDe(c), c); facades.set(c.nom, { ancien, plein: finir(batir(c, ancien, { leger: false })), leger: finir(batir(c, ancien, { leger: true })) }); }
});
afterEach(() => vi.unstubAllGlobals());

describe('relief proche de la rue Royale (T1470)', () => {
  it('sans le drapeau, le code sort à sa première ligne et le paquet reste le même', () => {
    for (const search of ['', '?zones=1', '?cuit', '?reliefs', '?relief=0']) {
      vi.stubGlobal('location', { search }); const p = paquet(); expect(enRelief('royale', p).next()).toEqual({ done: true, value: null }); expect(p).toEqual(paquet());
    }
    // avec lui, le paquet est bien touché ; ailleurs que rue Royale, non
    vi.stubGlobal('location', { search: '?zones=1&relief' }); const p = paquet();
    expect(enRelief('madeleine', p).next()).toEqual({ done: true, value: null }); expect(p).toEqual(paquet());
    expect(enRelief('royale', p).next().done).toBe(false); expect(p).not.toEqual(paquet());
  });
  it('le tronçon couvre les 40 m demandés en travées entières', () => {
    expect(S0).toBeCloseTo(243.817, 2); expect(S1).toBeCloseTo(285.983, 2); expect(S1 - S0).toBeCloseTo(TRAVEES * PAS, 9);
  });
  it('le mur mis à part se dessine pareil : même aire, un bout par travée, rien du bout hors de sa travée', () => {
    for (const c of COTES) {
      const a = murDe(c), b = murDe(c); detacher(b, c); const P = b.att.position.a;
      expect(aire(P, b.idx)).toBeCloseTo(aire(a.att.position.a, a.idx), 2);
      const coupes = (b.coupes ?? []).slice(-TRAVEES); expect(coupes.map(q => q[0])).toEqual(clesDe(c));
      let o = b.idx.length - 3 * coupes.reduce((s, q) => s + q[1], 0);
      for (const [i, [, n]] of coupes.entries()) { expect(n).toBeGreaterThan(20); for (const v of b.idx.subarray(o, o + 3 * n)) { const s = -P[3 * v + 2]; if (s < S0 + i * PAS - 0.35 || s > S0 + (i + 1) * PAS + 0.35) throw new Error(`${c.nom} travée ${i} : ${s}`); } o += 3 * n; }
    }
  });
  it('au départ, aucune pièce du mur ne dépasse la pierre du paquet, et le mur plat est recouvert', () => {
    for (const c of COTES) { const { ancien, plein } = facades.get(c.nom)!;
      {
        const l = plein.mur, D = l.pos.map((v, i) => v + l.dep[i]); let face = 0;
        // à plat sur le mur ou derrière (1 cm pour le tableau des arcades, caché par l'archivolte), sinon dans l'épaisseur même des encadrements du paquet (9 et 12 cm)
        for (let i = 2; i < D.length; i += 3) if (D[i] > 0.0101 && Math.abs(D[i] - 0.09) > 5e-4 && Math.abs(D[i] - 0.12) > 5e-4) throw new Error(`${c.nom} ${l.pos[i - 2].toFixed(3)} ${l.pos[i - 1].toFixed(3)} : départ à ${D[i]}`);
        for (let t = 0; t < l.idx.length; t += 3) { const [a, b, d] = [0, 1, 2].map(k => 3 * l.idx[t + k]); if (Math.max(Math.abs(D[a + 2]), Math.abs(D[b + 2]), Math.abs(D[d + 2])) < 1e-4) face += ((D[b] - D[a]) * (D[d + 1] - D[a + 1]) - (D[d] - D[a]) * (D[b + 1] - D[a + 1])) / 2; }
        const plan = ancien.plan.flat().reduce((s, p) => { let q = 0; for (let i = 2; i < p.length; i++) q += Math.abs((p[i - 1][0] - p[0][0]) * (p[i][1] - p[0][1]) - (p[i][0] - p[0][0]) * (p[i - 1][1] - p[0][1])) / 2; return s + q; }, 0);
        expect(Math.abs(face) / plan).toBeGreaterThan(0.97);
      }
      expect(pleins(ancien.plan[1], 9).length).toBeGreaterThan(0);
    }
  });
  it('dix fois les triangles du mur au moins, le tiers environ dans la version légère', () => {
    for (const c of COTES) { const { ancien, plein, leger } = facades.get(c.nom)!, n = (f: { mur: Lot; taille: Lot }) => (f.mur.idx.length + f.taille.idx.length) / 3, avant = ancien.plan.flat().reduce((s, p) => s + p.length - 2, 0);
      expect(n(plein) / avant).toBeGreaterThan(10); expect(n(leger) / n(plein)).toBeLessThan(0.4);
      for (const f of [plein, leger]) for (const l of [f.mur, f.taille]) { expect(l.bornes).toHaveLength(TRAVEES + 1); expect(l.pos.every(Number.isFinite) && l.dep.every(Number.isFinite) && l.nor.every(Number.isFinite)).toBe(true); expect(Math.min(...l.bornes.slice(1).map((b, i) => b - l.bornes[i]))).toBeGreaterThan(0); }
    }
  });
  it('les tampons gardent la place de départ à un dixième de millimètre', () => {
    for (const c of COTES) { const { ancien, plein } = facades.get(c.nom)!, l = plein.mur, g = geometrie(l, c, ancien), P = g.attributes.position, D = g.attributes.aDepart; let e = 0;
      for (let i = 0; i < P.count; i++) e = Math.max(e, Math.abs(P.getX(i) + 2 * D.getX(i) - (c.x + c.sens * (l.pos[3 * i + 2] + l.dep[3 * i + 2]))), Math.abs(P.getY(i) + 2 * D.getY(i) - l.pos[3 * i + 1] - l.dep[3 * i + 1]), Math.abs(P.getZ(i) + 2 * D.getZ(i) + l.pos[3 * i] + l.dep[3 * i]));
      expect(e).toBeLessThan(1e-4);
    }
  });
  it('une travée se prend et se rend une seule fois autour de chaque seuil, et là le relief est encore nul', () => {
    const k = (d: number) => 1 - THREE.MathUtils.smoothstep(d, PORTEE.plein, PORTEE.nul), mur = COTES[1].x, seule = (d: number, etat: boolean[]) => { choisir(etat, mur - d, S0 + PAS / 2, mur); return etat[0]; };
    for (const [seuil, avant] of [[PORTEE.prise, false], [PORTEE.rendue, true]] as const) {
      const e = [avant]; let changes = 0, prec: boolean = avant;
      for (let n = 0; n < 40; n++) { const on = seule(seuil + (n % 2 ? 0.2 : -0.2), e); if (on !== prec) { changes++; prec = on; } }
      expect(changes).toBe(1); expect(k(seuil - 0.2)).toBe(0);
    }
    expect(k(PORTEE.plein)).toBe(1);
  });
  it('les crochets trouvent leurs repères dans le nuanceur de la page', () => {
    for (const mur of [true, false]) {
      const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }, o = { value: null };
      crochetRelief(s, o, mur); expect(s.uniforms.reliefOmbre).toBe(o);
      for (const r of ['attribute vec4 aDepart', 'float rlf', 'vRelief = vec3', 'transformed += aDepart']) expect(s.vertexShader.split(r)).toHaveLength(2);
      expect(s.vertexShader.includes('objectNormal = normalize( mix(')).toBe(mur); expect(s.vertexShader.includes('vMapUv += ')).toBe(mur); expect(s.fragmentShader).toContain('reflectedLight.directDiffuse *= rlo.g');
      // la place finale de l'image et celle du sommet sont posées avant d'être lues
      expect(s.vertexShader.indexOf('float rlf')).toBeLessThan(s.vertexShader.indexOf('transformed += aDepart'));
    }
  });
  it('l\'ombre : pleine au fond des embrasures, nulle sur le mur nu ; la façade dos au soleil n\'en reçoit pas', () => {
    const c = COTES[1], { plein } = facades.get(c.nom)!, g = finir(relever([plein.mur, plein.taille])), px = new Uint8Array(2 * LARGE * HAUTE), dos = new Uint8Array(2 * LARGE * HAUTE);
    finir(ombrer(g, [-0.663, 1.564], px, 0)); finir(ombrer(g, null, dos, 0));
    const en = (s: number, z: number) => 2 * (Math.floor(z / 0.04) * LARGE + Math.floor((s - S0) / 0.04)), m = S0 + PAS * 1.5;
    expect(g[en(m, 9) / 2]).toBeLessThan(-0.2); expect(px[en(m, 10.4)]).toBeLessThan(px[en(S0 + PAS + 0.35, 8.8)] - 30); expect(px[en(m, 10.4) + 1]).toBeLessThan(30);
    expect(px[en(S0 + PAS + 0.35, 8.8)]).toBeGreaterThan(225); expect(px[en(S0 + PAS + 0.35, 8.8) + 1]).toBeGreaterThan(225);
    expect(dos.every((v, i) => i % 2 === 0 || v === 0)).toBe(true); expect(g.every(d => d >= -RETRAIT - 0.01)).toBe(true);
  });
});
