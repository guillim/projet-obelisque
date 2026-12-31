// T184 — une place pleine reste légère (personnages/charge.ts, personnages/rendu.ts). Sans navigateur : le rendu entier sur le banc
// de pose, avec les modèles du paquet commité ; ce qui est dessiné est lu dans les maillages. T184_MESURE=1 affiche les chiffres.
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { ACT_DUO_A, ACT_DUO_B, GENRE_FOULE, GENRE_JOUEUR } from '../src/people';
import { CRANS, MARGE, SEUILS, VITESSE, cranDe, reglage, suivre, type Reglage } from '../src/personnages/charge';
import { CORPS } from '../src/jeu/rang-joueurs';

const MOI = 0, N = 60, MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T184_MESURE;
let b: Banc, pfH = -1, pfF = -1, t = 1000;
// k-ième autre joueur parmi n : de 3 à 25 m de la caméra (en 0, 0 ; moi à 6 m), écarté de côté par un tirage fixe
const place = (k: number, n: number) => ({ x: 3 + 22 * (k + 0.5) / n, y: ((k * 7919) % 11 - 5) * 0.55 + 0.3 });
/** Une image : moi et les n premiers autres joueurs, les CORPS plus proches de moi seuls hors de Pose.loin (comme jeu/rendu.ts). */
function image(n: number, dt = 1 / 60, geste: (k: number) => object = () => ({})): void {
  t += dt;
  b.P.pose(MOI, { x: 6, y: 0, h: 0, phase: 0, speed: 0, near: true, sobre: true }, t);
  const rang = Array.from({ length: n }, (_, k) => k).sort((p, q) => Math.hypot(place(p, n).x - 6, place(p, n).y) - Math.hypot(place(q, n).x - 6, place(q, n).y));
  for (let k = 0; k < N - 1; k++) {
    if (k >= n) { b.P.hide(1 + k); continue; }
    b.P.pose(1 + k, { ...place(k, n), h: Math.PI, phase: 0, speed: 0, sobre: true, loin: rang.indexOf(k) >= CORPS, ...geste(k) }, t);
  }
  b.P.commit(0, 0);
}
const pose = (n: number, geste?: (k: number) => object) => { image(n, 1, geste); for (let i = 0; i < 4; i++) image(n, 1 / 60, geste); };
/** Triangles estimés des personnes (un corps détaillé porte une ombre réelle : dessiné deux fois) et appels de dessin de leurs maillages. */
function cout(): { tri: number; appels: number; niveaux: number[] } {
  const niveaux = b.P.tris(); let appels = 0;
  b.S.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.count > 0 && /^proche-/.test(m.name)) appels += m.castShadow ? 2 : 1; });
  return { tri: niveaux[0] * 2 + niveaux[1] + niveaux[2], appels, niveaux };
}
const avecEtSans = (n: number) => { b.P.alleger(false); pose(n); const sans = cout(); b.P.alleger(true); pose(n); return { sans, avec: cout(), n: b.P.charge().n, cran: b.P.charge().cran, dessines: b.P.drawn() }; };

describe('T184 : règle de charge (pure)', () => {
  it('cran : on monte au seuil, on redescend MARGE personnes plus bas, un seul changement en oscillant d\'une personne', () => {
    SEUILS.forEach((s, c) => {
      expect(cranDe(s - 1, c)).toBe(c); expect(cranDe(s, c)).toBe(c + 1);
      expect(cranDe(s - MARGE, c + 1)).toBe(c + 1); expect(cranDe(s - MARGE - 1, c + 1)).toBe(c);
      let cran = c, chg = 0;
      for (let i = 0; i < 40; i++) { const v = cranDe(s - (i % 2), cran); if (v !== cran) chg++; cran = v; }
      expect(chg).toBe(1);
      cran = c + 1; chg = 0;
      for (let i = 0; i < 40; i++) { const v = cranDe(s - MARGE - (i % 2), cran); if (v !== cran) chg++; cran = v; }
      expect(chg).toBe(1);
    });
    expect(cranDe(0, 3)).toBe(0); expect(cranDe(200, 0)).toBe(SEUILS.length);
    expect(MARGE).toBeGreaterThanOrEqual(2);
    // une douzaine de personnes proches, plus moi et quelques promeneurs : scène ordinaire
    expect(SEUILS[0]).toBeGreaterThan(16);
  });
  it('réglages : au cran 0 ceux d\'aujourd\'hui, puis un corps détaillé de moins à la fois et des distances qui glissent', () => {
    const o: Reglage = { proches: 0, tiers: 0, moyen: 0, places: 0 };
    expect(reglage(0, o)).toEqual({ proches: 6, tiers: 1, moyen: 1, places: Infinity });
    let niv = 0, avant = { ...reglage(0, o) };
    for (let i = 0; i < 400; i++) {
      const n2 = suivre(niv, 3, 1 / 120); expect(n2 - niv).toBeLessThanOrEqual(VITESSE / 120 + 1e-9); niv = n2;
      const r = reglage(niv, o);
      expect(Math.abs(r.proches - avant.proches)).toBeLessThanOrEqual(1);
      expect(r.tiers).toBeLessThanOrEqual(avant.tiers); expect(avant.tiers - r.tiers).toBeLessThan(0.01);
      expect(r.moyen).toBeLessThanOrEqual(avant.moyen); expect(r.places).toBeLessThanOrEqual(avant.places);
      avant = { ...r };
    }
    expect(niv).toBe(3); expect(avant).toEqual(CRANS[3]);
    // moi et le plus proche gardent toujours le corps détaillé (les partenaires d'un geste passent devant)
    for (const c of CRANS) expect(c.proches).toBeGreaterThanOrEqual(2);
    expect(suivre(3, 0, 0.1)).toBeCloseTo(3 - VITESSE * 0.1, 9);
  });
});

describe('T184 : triangles et appels de dessin estimés, banc de pose avec le paquet', () => {
  let un = 0, unF = 0, tiers = 0;
  beforeAll(async () => {
    b = await banc(N); await chargerPaquet(b);
    const mj = b.P.modelesJoueurs();
    pfH = 0; pfF = mj.findIndex(r => r >= 0 && r !== mj[0]);
    expect(mj[0]).toBeGreaterThanOrEqual(0); expect(pfF).toBeGreaterThan(0);
    for (let i = 0; i < N; i++) b.P.look(i, pfH, 0x7040c0, GENRE_JOUEUR);
    // mesures de la scène : un corps détaillé seul, le même au troisième niveau (une personne tenue loin, à 12 m)
    pose(0); pose(0); un = b.P.tris()[0];
    b.P.look(MOI, pfF, 0x7040c0, GENRE_JOUEUR); pose(0); pose(0); unF = b.P.tris()[0]; b.P.look(MOI, pfH, 0x7040c0, GENRE_JOUEUR); pose(0); pose(0);
    pose(1, () => ({ x: 12, y: 2, loin: true })); tiers = b.P.tris()[2];
    expect(b.P.tris()[0]).toBe(un); expect(un).toBeGreaterThan(5000); expect(unF).not.toBe(un); expect(tiers).toBeGreaterThan(500); expect(tiers).toBeLessThan(un / 3);
  });
  it('12 personnes en vue : exactement les corps d\'aujourd\'hui ; 24 : moins ; 48 : moi et le plus proche détaillés, tous les autres au troisième niveau, personne ne disparaît', () => {
    const d = avecEtSans(12), v = avecEtSans(24), q = avecEtSans(47);
    if (MESURE) console.log('T184', JSON.stringify({ un, unF, tiers, d, v, q }));
    expect(d.cran).toBe(0); expect(d.n).toBe(13); expect(d.avec).toEqual(d.sans); expect(d.dessines).toBe(13);
    expect(v.cran).toBeGreaterThanOrEqual(1); expect(v.dessines).toBe(25); expect(v.avec.tri).toBeLessThan(v.sans.tri * 0.9); expect(v.avec.appels).toBeLessThanOrEqual(v.sans.appels);
    expect(q.cran).toBe(3); expect(q.n).toBe(48); expect(q.dessines).toBe(48);
    expect(q.avec.niveaux).toEqual([2 * un, 0, 46 * tiers]);
    expect(q.avec.tri).toBeLessThan(q.sans.tri * 0.8); expect(q.avec.appels).toBeLessThan(q.sans.appels);
    // sans l'allègement, la même scène garde ses six corps détaillés
    expect(q.sans.niveaux[0]).toBe(6 * un);
  });
  it('passage : le nombre de corps détaillés change d\'un à la fois, en 1,5 s ; une personne qui entre et sort au seuil ne fait rien clignoter', () => {
    pose(12); expect(b.P.tris()[0]).toBe(6 * un);
    let avant = 6, images = 0;
    for (let i = 0; i < 240; i++) { image(47, 1 / 120); const p = b.P.tris()[0] / un; expect(Math.abs(p - avant)).toBeLessThanOrEqual(1); expect(p).toBeLessThanOrEqual(avant); if (p !== 2) images = i + 1; avant = p; }
    expect(avant).toBe(2); expect(images).toBeGreaterThan(60); expect(images).toBeLessThanOrEqual(181);
    // la même image redessinée ne fait pas avancer le passage
    pose(12); image(47, 1 / 60); const niv = b.P.charge().niv; for (let i = 0; i < 30; i++) image(47, 0); expect(b.P.charge().niv).toBe(niv);
    // au seuil du cran 2 (moi compris) : une personne de plus ou de moins à chaque image, 2 s
    const s = SEUILS[1] - 1; pose(s); expect(b.P.charge().cran).toBe(2);
    for (let i = 0; i < 60; i++) image(s, 1 / 60);
    const fixe = b.P.tris()[0];
    for (let i = 0; i < 120; i++) { image(s - (i % 2), 1 / 60); expect(b.P.charge().cran).toBe(2); expect(b.P.charge().niv).toBe(2); expect(b.P.tris()[0]).toBe(fixe); }
    for (let n = s; n > s - MARGE - 3; n--) { for (let i = 0; i < 4; i++) image(n, 1 / 60); expect(b.P.charge().cran).toBe(n + 1 >= SEUILS[1] - MARGE ? 2 : 1); }
  });
  it('mêlée : quand tout le monde frappe, jamais plus de six corps détaillés, moi compris', () => {
    // toutes à moins de 13 m de la caméra, la moitié plus près d'elle que moi (6 m)
    const mele = (geste: (k: number) => object) => { for (let k = 1; k < N; k++) b.P.look(k, pfF, 0x7040c0, GENRE_JOUEUR); pose(24, k => ({ x: 2 + 0.4 * k, y: (k % 5 - 2) * 0.6, loin: false, ...geste(k) })); const r = b.P.tris()[0]; for (let k = 1; k < N; k++) b.P.look(k, pfH, 0x7040c0, GENRE_JOUEUR); return r; };
    b.P.alleger(false);
    try { expect(mele(() => ({}))).toBe(un + 5 * unF); expect(mele(() => ({ act: 0, actT: 0.1 }))).toBe(un + 5 * unF); } finally { b.P.alleger(true); }
  });
  it('place pleine : le partenaire d\'un geste garde le corps détaillé, même loin dans le rang ; les gens des foules ne comptent pas', () => {
    // le 30e joueur, à plus de 12 m de moi, porte un autre modèle : on le reconnaît à ses triangles
    const k0 = 30, loinDeMoi = Math.hypot(place(k0, 47).x - 6, place(k0, 47).y);
    expect(loinDeMoi).toBeGreaterThan(8);
    b.P.look(1 + k0, pfF, 0x7040c0, GENRE_JOUEUR); pose(47); pose(47);
    expect(b.P.tris()[0]).toBe(2 * un);
    // le rang le tient loin (image() pose Pose.loin, comme jeu/rendu.ts) : sans geste il reste simplifié, à 11 m de la caméra
    const pres = { x: 11, y: 3 }, ici = (o: object) => (k: number) => k === k0 ? { ...pres, ...o } : {};
    pose(47, ici({})); pose(47, ici({}));
    expect(b.P.tris()[0]).toBe(2 * un);
    // T211 : prise à deux (duoPose ne pose que le geste), coup, câlin, bercement : le corps détaillé malgré le rang
    for (const o of [{ act: ACT_DUO_B, actT: 1, ax: 11, ay: 3, ah: 0 }, { act: ACT_DUO_A, actT: 1, ax: 11, ay: 3, ah: 0 }, { act: 0, actT: 0.1 }, { hug: true }, { lull: true }]) {
      pose(47, ici(o)); pose(47, ici(o));
      expect(b.P.tris()[0], JSON.stringify(o)).toBe(un + unF); expect(b.P.drawn()).toBe(48);
      pose(47, ici({})); pose(47, ici({}));
      expect(b.P.tris()[0]).toBe(2 * un);
    }
    b.P.look(1 + k0, pfH, 0x7040c0, GENRE_JOUEUR);
    // 47 personnes des foules (concert : 24 places) autour de moi : charge nulle, corps d'aujourd'hui
    for (let i = 1; i < N; i++) b.P.look(i, pfH, 0x7040c0, GENRE_FOULE);
    b.P.alleger(false); pose(47); const sans = cout(); b.P.alleger(true); pose(47);
    expect(b.P.charge().n).toBe(1); expect(b.P.charge().cran).toBe(0); expect(b.P.charge().places).toBe(Infinity); expect(cout()).toEqual(sans);
    expect((readFileSync(new URL('../src/concert.ts', import.meta.url), 'utf8') as string)).toContain('Math.min(quota, people.charge().places)');
  });
});
