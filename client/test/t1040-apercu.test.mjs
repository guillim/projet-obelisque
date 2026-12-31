// T1040 : ce que l'aperçu d'une devanture dit sans bâtir le lieu, sur une petite façade faite à la main : ni Python, ni navigateur, ni paquet.
import { describe, expect, it } from 'vitest';
import { emprise, juger, poids, preparer } from './apercu/regles.ts';

/** Un mur le long de x, rue vers +y ; une boutique de 6 m, de s = 10 à 16, 4 m de haut. */
const BOITE = [0, 0, 1, 0, 0, -1, 10, 16, 4, 0], POSEE = { cle: 'essai', arcade: false, boite: BOITE };
/** Un maillage de rectangles [s0, s1, z0, z1, d, uv ?] face à la rue ; vu de la rue, s croissant va de gauche à droite. */
function maille(nom, R) {
  const P = [], U = [], idx = [];
  R.forEach(([a, b, z0, z1, d, uv = [0, 0, 0, 0]], i) => { P.push(a, z0, d, b, z0, d, b, z1, d, a, z1, d); U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); const k = 4 * i; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  return { nom, modele: false, tri: idx.length / 3, att: { position: { a: new Float32Array(P), t: 3 }, uv: { a: new Float32Array(U), t: 2 } }, idx: new Uint16Array(idx) };
}
// 3 m sur 0,5 m lus dans 384 x 64 texels d'une feuille de 1024 x 1024
const NOM = [11.5, 14.5, 3, 3.5, 0.06, [0, 0, 384 / 1024, 64 / 1024]], GLACE = [10.2, 15.8, 0.4, 2.8, 0], FOND = [10.1, 15.9, 0.2, 2.9, -1.4];
const devanture = ({ nom = NOM, glace = GLACE, fond = FOND, plus = [] } = {}) => ({ tex: [{ nom: 'boutiques', l: 1024, h: 1024 }], mailles: [maille('seule-boutiques-soleil', [nom, fond, ...plus].filter(Boolean)), maille('seule-boutiques-verre', [glace])] });
const defauts = o => juger(devanture(o), [POSEE]);

describe('T1040 : les règles de t553 pour un numéro seul', () => {
  it('une devanture juste ne reçoit aucun reproche ; sans enseigne, elle en reçoit un', () => { expect(defauts()).toEqual([]); expect(defauts({ nom: null })).toEqual([expect.stringContaining('aucune enseigne')]); });
  it('un nom à l’envers, étiré, serré ou qui déborde est nommé ; 15 % d’écart passe', () => {
    const [a, b, z0, z1, d, uv] = NOM, large = (l, c = 13) => [c - l / 2, c + l / 2, z0, z1, d, uv];
    expect(defauts({ nom: [a, b, z0, z1, d, [uv[2], uv[1], uv[0], uv[3]]] })).toEqual([expect.stringContaining('à l’envers')]);
    expect(defauts({ nom: large(3.45) })).toEqual([]); expect(defauts({ nom: large(3.9) })).toEqual([expect.stringContaining('étirée de 30 %')]); expect(defauts({ nom: large(2.1) })).toEqual([expect.stringContaining('serrée de 30 %')]);
    expect(defauts({ nom: large(3, 14.6) })).toEqual([expect.stringContaining('déborde')]);
  });
  it('un fond collé à la glace, manquant, ou coupé en deux se voit ; à 60 cm il passe', () => {
    for (const fond of [[...FOND.slice(0, 4), -0.3], null, [10.1, 13, 0.2, 2.9, -1.4]]) expect(defauts({ fond })).toEqual([expect.stringContaining('collée à la glace')]);
    expect(defauts({ fond: [...FOND.slice(0, 4), -0.6] })).toEqual([]);
  });
  it('une planche devant le nom le cache', () => expect(defauts({ plus: [[10, 16, 2, 4, 0.8]] })).toEqual([expect.stringContaining('cachée')]));
});

describe('T1040 : la place dans le lieu bâti', () => {
  const lieu = { mailles: [maille('x-pierre-a', [[0, 10, 0, 4, 0], [16, 30, 0, 4, 0], [0, 30, 4, 12, 0]]), maille('x-boutiques-soleil', [[10, 16, 0, 4, 0.05]])] };
  const de = (s0, s1, voisins = []) => { const b = [...BOITE.slice(0, 6), s0, s1, 4, 0]; return emprise(lieu, { ...POSEE, boite: b }, [b], voisins); };
  it('même place : rien à dire ; plus large : le mur est fermé sur ce qui dépasse ; plus étroite ou ailleurs : l’ancienne devanture reste, sauf si une voisine la porte', () => {
    expect(de(10, 16)).toEqual({ mur: 0, reste: 0 });
    const large = de(10, 18); expect(large.mur).toBeGreaterThan(1.6); expect(large.mur).toBeLessThan(2.1); expect(large.reste).toBe(0);
    const etroite = de(10, 14); expect(etroite.mur).toBe(0); expect(etroite.reste).toBeGreaterThan(1.7); expect(etroite.reste).toBeLessThan(2.1);
    expect(de(10, 14, [[...BOITE.slice(0, 6), 14, 16, 4, 0]]).reste).toBe(0); expect(de(20, 26).mur).toBeGreaterThan(5);
  });
  it('T1043 : la corniche qui court sur tout le front reste, le relief de l’ancienne devanture part', () => {
    const r = preparer(maille('x-mobilier1', [[0, 30, 3.8, 4.1, 0.3], [9.9, 16.1, 3.6, 3.8, 0.2]]), [BOITE]); expect(r.otes).toBe(2); expect([...r.idx]).toEqual([0, 1, 2, 0, 2, 3]);
  });
  it('l’ancienne devanture part, celle d’à côté et le mur restent ; une place neuve est ouverte au mètre près', () => {
    const b = maille('x-boutiques-soleil', [[10, 16, 0, 4, 0.05], [16.2, 20, 0, 4, 0.05]]), r = preparer(b, [BOITE]); expect(r.otes).toBe(2); expect(r.idx.length).toBe(6); expect(preparer(lieu.mailles[0], [BOITE])).toBeNull();
    const q = preparer(lieu.mailles[0], [BOITE], [[...BOITE.slice(0, 6), 20, 26, 4, 0]]), P = q.att.position.a; let aire = 0, dedans = 0;
    for (let i = 0; i < q.idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(k => [P[3 * q.idx[i + k]], P[3 * q.idx[i + k] + 1]]), a = Math.abs((y[0] - x[0]) * (z[1] - x[1]) - (z[0] - x[0]) * (y[1] - x[1])) / 2, c = [0, 1].map(k => (x[k] + y[k] + z[k]) / 3); aire += a; if (c[0] > 20 && c[0] < 26 && c[1] < 4) dedans += a; }
    expect(aire).toBeCloseTo(40 + 56 + 240 - 24, 2); expect(dedans).toBeCloseTo(0, 6); expect(q.att.uv.a.length / 2).toBe(P.length / 3);
  });
});

it('T1040 : un plafond dépassé est nommé, celui du lieu compris ; la devanture de série donne celui des triangles', () => {
  const r = (tri, octets, texture) => ({ lieu: 'havre', paquet: 'x', octetsMax: 1000, poids: { essai: { ancienne: { tri: 100, octets: 5000, texture: 0 }, nouvelle: { tri, octets, texture } } } }), L = { tri: 59990, octets: 900, texture: 0 };
  expect(poids(r(100, 10000, 0.14 * 1048576), L, 90).fautes).toEqual([]); expect(poids(r(101, 10001, 0.2 * 1048576), L, 101).fautes.length).toBe(3); expect(poids(r(100, 1, 1), L, 80).fautes).toEqual([expect.stringContaining('lieu')]);
});
