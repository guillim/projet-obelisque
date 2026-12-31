// T1202 : les recherches qui ne regardent que le voisinage rendent ce que rend le parcours complet : les objets fixes d'un piéton
// (`fixeContre`, la grille) et ceux d'un front (`decor/tranches.ts`). Les deux rougissent si la recherche rapide oublie un voisin.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desinscrire, inscrire, ZONES } from '@shared/zones';
import { fixeContre, staticGap, STATICS } from '@shared/world';
import { WALKER_R } from '@shared/walker';
import { BODY_R } from '@shared/peds';
import { charger } from './lieu/index.mjs';
import { envahit, obstrue, pilierDevant } from '../src/decor/devant';
import { ranger, TRANCHE, tranchesDe } from '../src/decor/tranches';

const sims = [];
beforeAll(async () => { for (const z of ZONES) { const { paquet } = await charger(z.nom); sims.push(paquet.sim); } });
let graine = 7;
const alea = () => (graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0) / 4294967296;
const autour = (s, d) => ({ x: s.x + (alea() - 0.5) * 2 * d, y: s.y + (alea() - 0.5) * 2 * d });

describe('un objet fixe contre un point : la grille rend ce que rend STATICS.some', () => {
  const plein = (x, y, r) => STATICS.some(o => Math.abs(o.x - x) < 8 && Math.abs(o.y - y) < 8 && staticGap(o, x, y) < r);
  /** Points autour d'objets tirés au sort ; rend le nombre de « oui ». */
  function comparer(n) {
    let oui = 0;
    for (let k = 0; k < n; k++) {
      const s = STATICS[Math.floor(alea() * STATICS.length)], p = autour(s, k % 2 ? 1.5 : 12), r = k % 3 ? WALKER_R : BODY_R, attendu = plein(p.x, p.y, r);
      expect(fixeContre(p.x, p.y, r), `${p.x} ${p.y} ${r}`).toBe(attendu); if (attendu) oui++;
    }
    return oui;
  }
  it('sur la place, et avec tous les lieux ouverts', () => {
    expect(comparer(3000)).toBeGreaterThan(300);
    for (const s of sims) inscrire(s);
    const avant = STATICS.length; for (const s of sims) STATICS.push(...s.solides);
    expect(comparer(1500)).toBeGreaterThan(150);
    STATICS.length = avant; for (const s of sims) desinscrire(s.nom);
  });
  it('un objet retiré et un autre posé, la longueur gardée : la grille suit', () => {
    const rond = { kind: 'circle', x: 3, y: 4, r: 0.5, tag: 'essai' }, autre = { ...rond, x: -30, y: -40 };
    STATICS.push(rond); expect(fixeContre(3, 4, WALKER_R)).toBe(true);
    STATICS.splice(STATICS.indexOf(rond), 1); STATICS.push(autre);
    expect(fixeContre(-30, -40, WALKER_R)).toBe(true); STATICS.pop(); expect(fixeContre(-30, -40, WALKER_R)).toBe(plein(-30, -40, WALKER_R));
  });
});

describe('devant la caméra : les tranches rendent ce que rend la liste entière', () => {
  afterAll(() => { for (const s of sims) desinscrire(s.nom); });
  it('obstrue, envahit et pilierDevant, sur les solides de tous les lieux', () => {
    for (const s of sims) inscrire(s);
    // la copie n'est pas rangée : elle se parcourt en entier
    const rangees = sims.map(s => ranger(s.solides)), pleines = sims.map(s => [...s.solides]), tous = pleines.flat(), piliers = tous.filter(s => s.tag === 'zone-pilier');
    expect(rangees.every(l => tranchesDe(l)) && !pleines.some(l => tranchesDe(l))).toBe(true);
    const vu = { obstrue: 0, envahit: 0, pilier: 0 };
    for (let k = 0; k < 900; k++) {
      const l = k % 3 ? tous : piliers, s = l[Math.floor(alea() * l.length)], sujet = { ...autour(s, 5), z: 0 }, cap = alea() * 2 * Math.PI, d = 1 + alea() * 6;
      const cam = { x: sujet.x - Math.cos(cap) * d, y: sujet.y - Math.sin(cap) * d, z: 1.2 + alea() * 3 }, tenu = k % 2 === 0;
      const vue = { f: { x: Math.cos(cap), y: Math.sin(cap), z: -0.2 }, r: { x: Math.sin(cap), y: -Math.cos(cap), z: 0 }, u: { x: 0, y: 0, z: 1 }, tx: 1.3, ty: 0.6 };
      const o = obstrue(cam, sujet, [0.3, 0.3], pleines, tenu), e = envahit(cam, vue, d, pleines, tenu, sujet), p = pilierDevant(cam, sujet, pleines, null);
      const ici = `${k} : ${cam.x} ${cam.y} vers ${sujet.x} ${sujet.y}`;
      expect(obstrue(cam, sujet, [0.3, 0.3], rangees, tenu), ici).toBe(o); expect(envahit(cam, vue, d, rangees, tenu, sujet), ici).toBe(e); expect(pilierDevant(cam, sujet, rangees, null), ici).toEqual(p);
      vu.obstrue += o; vu.envahit += e; vu.pilier += !!p;
    }
    expect(Math.min(...Object.values(vu)), JSON.stringify(vu)).toBeGreaterThan(20);
  });
  it('une liste qui s\'allonge est rangée à nouveau', () => {
    const l = ranger(Array.from({ length: TRANCHE + 1 }, (_, i) => ({ kind: 'box', x: i, y: 0, hw: 1, hh: 1, z: 3, tag: 'essai' })));
    l.push({ kind: 'box', x: 500, y: 500, hw: 1, hh: 1, z: 3, tag: 'essai' });
    expect(tranchesDe(l)).toBeUndefined(); expect(obstrue({ x: 495, y: 500, z: 1.5 }, { x: 505, y: 500, z: 0 }, [0.3, 0.3], [ranger(l)], false)).toBe(true);
    expect(tranchesDe(l)?.n).toBe(l.length);
  });
});
