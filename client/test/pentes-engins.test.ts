// T594 : sur une pente ou en vol, l'engin et son pilote restent ensemble : même place, même hauteur, même penché (jeu/assiette.ts, les
// couches selle.ts et trottinette.ts) ; un deux-roues pris sur la place reste dessiné en hauteur.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { NB } from '../src/personnages/squelette';
import { SELLES } from '../src/personnages/selle';
import { enginSur, pencher, surPente } from '../src/jeu/assiette';
import { batirDeuxRoues } from '../src/decor/deux-roues';
import { appui, assiette, DEMI_AUTO, DEMI_ENGIN, hauteurPente, PENTES } from '@shared/pentes';
import { aDeuxRoues } from '@shared/trottinette';
import { DEUX_ROUES, DR_MOTO } from '@shared/deux-roues';
import { makeProps } from '@shared/world';
import { G_MOTO, G_QUAD, G_SCOOTER, GENRES } from '@shared/montures';

const P = PENTES[0], lieu = (u: number, v: number): [number, number] => [P.x + u * P.ca - v * P.sa, P.y + u * P.sa + v * P.ca];
// sur la face ouest, près de la pointe, en travers de la face sud
// et à cheval sur le pied de la face ouest
const PLACES: [number, number][] = [lieu(-10, 6), lieu(-2, 1), lieu(3, -9), lieu(-17.9, 8)];
const CAPS = [0.0873, 1.6, -2.4, 3.1];

describe('le pilote reste sur son engin', () => {
  let b: Banc; beforeAll(async () => { b = await banc(1); });
  // genre 0 : la trottinette, dont le pilote est debout ; 1 à 6 : assis
  it.each([0, 1, 2, 3, 4, G_SCOOTER, G_MOTO])('genre %i, au sol et en vol : bassin à moins de 4 cm de la selle de l\'engin', genre => {
    let pire = 0, essais = 0;
    b.P.hide(0); b.P.look(0, 0, 0x808080);
    for (const [x, y] of PLACES) for (const h of CAPS) for (const vol of [0, 26]) {
      const tenue = assiette(x, y, h, aDeuxRoues(genre), { p: 0, r: 0 }), virage = 0.1;
      const engin = enginSur(genre, x, y, h, vol, tenue) ?? { sol: 0, tangage: 0, roulis: 0 };
      const q = { x, y, h, phase: 0, speed: 0, sobre: true, trott: 1, trottGenre: genre, trottPhase: 0 } as Parameters<typeof b.P.pose>[1];
      surPente(q, x, y, vol || hauteurPente(x, y)); pencher(q, virage, tenue);
      for (let i = 0; i < 40; i++) { b.P.probe(0); b.P.pose(0, { ...q }, 100 + essais * 2 + i / 60); }
      const lean = b.J[NB * 7 + 1], pitch = b.J[NB * 7 + 2], bassin = new THREE.Vector3(b.J[0], b.J[1], b.J[2]);
      // la racine du personnage (personnages/rendu.ts) et le maillage de l'engin (trottinettes.ts : YXZ)
      const corps = new THREE.Matrix4().makeRotationY(h).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-lean, 0, -pitch, 'YXZ'))).setPosition(x, (q.floor ?? 0) + (q.lift ?? 0), -y);
      const maillage = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-virage + engin.roulis, h, engin.tangage, 'YXZ')).setPosition(x, engin.sol, -y);
      const s = SELLES[genre], repere = s ? new THREE.Vector3(s.bassin[0], s.bassin[1], s.cote) : bassin;
      pire = Math.max(pire, bassin.clone().applyMatrix4(corps).distanceTo(repere.clone().applyMatrix4(maillage)));
      expect(Math.abs((q.floor ?? 0) + (q.lift ?? 0) - engin.sol)).toBeLessThan(1e-6);
      expect(q.pente).toBeUndefined();
      essais++;
    }
    expect(essais).toBe(32);
    expect(pire).toBeLessThan(0.04);
  });
  it('un deux-roues reste d\'aplomb en travers d\'une face, un quad en épouse le dévers', () => {
    const [x, y] = lieu(3, -9), h = 0.0873;
    expect(GENRES.length).toBe(7);
    expect(Math.abs(enginSur(G_MOTO, x, y, h, 0)!.roulis)).toBe(0);
    expect(Math.abs(enginSur(G_QUAD, x, y, h, 0)!.roulis)).toBeGreaterThan(0.7);
    expect(enginSur(G_MOTO, ...lieu(-24, 8), h, 0)).toBeNull();
  });
  it.each([[DEMI_ENGIN, 'un deux-roues'], [DEMI_AUTO, 'une voiture']])('au pied d\'une face aucune roue n\'entre dans le pavé ni le verre (%s m, %s)', demi => {
    const h = Math.atan2(P.sa, P.ca); let pire = 0, naif = 0;
    for (let u = -P.demi - 2; u <= -P.demi + 3; u += 0.1) {
      const [x, y] = lieu(u, 8), a = assiette(x, y, h, true, { p: 0, r: 0 }, demi), sol = appui(x, y, h, demi);
      for (const k of [-1, 1]) {
        const d = k * demi * Math.cos(a.p), wx = x + Math.cos(h) * d, wy = y + Math.sin(h) * d;
        pire = Math.max(pire, hauteurPente(wx, wy) - (sol + k * demi * Math.sin(a.p)));
        naif = Math.max(naif, hauteurPente(x + Math.cos(h) * k * demi, y + Math.sin(h) * k * demi) - hauteurPente(x, y));
      }
    }
    // témoin : posé à plat sur la seule hauteur sous son milieu, le train avant entrerait de `naif`
    expect(naif).toBeGreaterThan(demi);
    expect(pire).toBeLessThan(0.3 * demi);
  });
  it('la moto de la place emmenée va dans le maillage que les zones n\'effacent pas, posée où on la demande', () => {
    const R = batirDeuxRoues(makeProps(), () => 0), i = DEUX_ROUES.findIndex(d => d.modele === DR_MOTO), d = DEUX_ROUES[i], [x, y] = lieu(-2, 1);
    R.maj(0, x, y);
    expect([R.emmenes.visible, R.emmenes.userData.mobile]).toEqual([false, true]);
    R.placer(i, x, y, 0.3, 0, hauteurPente(x, y), 0.8);
    const g = R.emmenes.geometry, pos = g.attributes.position, s = g.boundingSphere!, idx = g.index!.array, n = g.drawRange.count;
    const v = new THREE.Vector3(); let pire = 0, bas = Infinity, dehors = 0;
    for (let k = 0; k < n; k++) {
      v.fromBufferAttribute(pos, idx[k]); pire = Math.max(pire, Math.hypot(v.x - x, v.z + y)); bas = Math.min(bas, v.y); if (v.distanceTo(s.center) > s.radius) dehors++;
    }
    expect(R.emmenes.visible).toBe(true); expect(n).toBeGreaterThan(300); expect(pire).toBeLessThan(2); expect(bas).toBeGreaterThan(hauteurPente(x, y) - 1.2); expect(dehors).toBe(0);
    // la marge : à 7 m de sa place elle reste emmenée, à 5 m elle est rentrée, et à 7 m en repartant elle n'est pas encore emmenée
    const a = (m: number) => { R.placer(i, d.x + m, d.y, d.h, 0); return R.emmenes.visible; };
    expect([a(7), a(5), a(7), a(8.2)]).toEqual([true, false, false, true]);
  });
});
