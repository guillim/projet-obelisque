// T1464 : les toilettes publiques des Invalides, entrée de l'Assaut, dans le vrai lieu : solides au ras du dessin, abord libre, porche et allée
// dégagés, et la cabine de rang 0 de la Concorde redevenue ordinaire.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ARRET, ASSAUT, CABINE_DEMI, CABINE_R, CABINES, devantPorte, presPorte, RUE, solidesCabine, TOUTES_CABINES } from '@shared/passage';
import { fermerZone, groundAt, inWorld, ouvrirZone, SLAB_H, staticGap, STATICS, stepClosures } from '@shared/world';
import { ZONES } from '@shared/zones';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { Decor } from '../src/decor/contexte';
import { cabines } from '../src/decor/cabines';
import { porteDe } from '../src/jeu/carte-plan';
import { charger, monter } from './lieu/monde.mjs';

const c = TOUTES_CABINES[ASSAUT], DT = 1 / 60, cat = ZONES.find(z => z.nom === 'invalides'); let sim;
// repère de la fiche (docs/details-invalides.md) : x vers l'ouest, y vers le sud, le porche dans l'axe x = 0
const monde = (x, y) => [-200 - 0.931056 * x + 0.364877 * y, -965 - 0.364877 * x - 0.931056 * y];
const fiche = (X, Y) => { const a = X + 200, b = Y + 965; return [-0.931056 * a - 0.364877 * b, 0.364877 * a - 0.931056 * b]; };
beforeAll(async () => { const q = await charger('invalides'); sim = monter(q.cat, q.paquet).sim; }, 60_000);
const les = () => sim.solides.filter(s => s.tag === 'cabine'), autres = () => sim.solides.filter(s => s.tag !== 'cabine');
const ecart = (x, y) => Math.min(...solidesCabine(c).map(s => staticGap(s, x, y)));
/** Marche du jeu vers un point, dans le lieu ouvert avec ou sans les toilettes ; rend le marcheur, et le plus près qu'il en est passé. */
function aller(de, vers, sans = false, s = 30) {
  const garde = sim.solides; if (sans) sim.solides = autres();
  ouvrirZone(sim, cat.porte); for (let i = 0; i < 300; i++) stepClosures([], DT);
  const w = makeWalker(...de, 0); let pres = Infinity;
  for (let i = 0; i < s * 60; i++) { const d = Math.hypot(vers[0] - w.x, vers[1] - w.y); if (d < 0.3) break; stepWalker(w, (vers[0] - w.x) / d, (vers[1] - w.y) / d, DEFAULT_WALKER, [], DT); pres = Math.min(pres, ecart(w.x, w.y)); }
  fermerZone('invalides', cat.porte); sim.solides = garde;
  return { w, pres, reste: Math.hypot(vers[0] - w.x, vers[1] - w.y) };
}

describe('les toilettes des Invalides', () => {
  it('trois solides, dans ce lieu seul, jamais dans ceux que le serveur partage', () => {
    expect(c.hote.lieu).toBe('invalides'); expect(les().map(s => s.kind)).toEqual(['box', 'circle', 'circle']);
    expect(STATICS.filter(s => s.tag === 'cabine')).toHaveLength(CABINES.length); expect(inWorld(c.x, c.y)).toBe(false);
  });
  it('à 14,5 m de l\'axe du porche, devant la façade, sur un sol plat et libre : au moins 2 m autour', () => {
    const [x, y] = fiche(c.x, c.y); expect([x, y].map(v => +v.toFixed(1))).toEqual([-14.5, 146.5]);
    expect(groundAt(c.x, c.y)).toBeCloseTo(groundAt(...monde(0, 140)), 6);
    for (const s of les()) for (const o of autres()) for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, q = s.kind === 'circle' ? s.r : 0; expect(staticGap(o, s.x + q * Math.cos(a), s.y + q * Math.sin(a)), o.tag).toBeGreaterThan(1.7); }
  });
  it('visiteurs, bancs et canons gardent leur place', () => {
    for (const s of sim.sieges ?? []) expect(ecart(s.x, s.y)).toBeGreaterThan(3);
    for (const [x, y] of [[-6.9, 131.8], [-6, 131], [7, 137]]) expect(ecart(...monde(x, y))).toBeGreaterThan(8);
  });
  it('on y va à pied depuis l\'allée, puis au porche, sans rien toucher ; la porte se prend, aucune autre à portée', () => {
    const p = devantPorte(c, ARRET), a = aller(monde(0, 100), [p.x, p.y]); expect(a.reste).toBeLessThan(0.3);
    expect(presPorte(p.x, p.y, ASSAUT)).toBe(true); for (let i = 0; i < ASSAUT; i++) expect(presPorte(p.x, p.y, i)).toBe(false);
    // en contournant les colonnes du porche
    const b = aller([p.x, p.y], monde(-2, 142)); expect([b.reste < 0.3, aller([b.w.x, b.w.y], monde(0, 147)).reste < 0.3]).toEqual([true, true]);
  });
  it('tout droit dans l\'allée, d\'un bord à l\'autre du porche, elles n\'arrêtent personne', () => {
    for (let x = -6; x <= 6; x += 1) expect(aller(monde(x, 110), monde(x, 145)).pres, `x ${x}`).toBeGreaterThan(5);
  });
  it('on ne les traverse pas, de dix-huit côtés ; sans leurs solides, on passe', () => {
    for (let k = 0; k < 18; k++) {
      const a = k * Math.PI / 9, de = [c.x + 2.1 * Math.cos(a), c.y + 2.1 * Math.sin(a)], but = [c.x, c.y];
      expect(aller(de, but, false, 4).pres, `côté ${k * 20}`).toBeGreaterThan(WALKER_R - 0.02);
    }
    expect(aller([c.x + 2.1, c.y], [c.x, c.y], true, 4).reste).toBeLessThan(0.3);
  });
  it('la carte mène devant leur porte, face à elle', () => {
    const p = porteDe('assaut'); expect(presPorte(p.x, p.y, ASSAUT)).toBe(true); expect(Math.cos(p.h - Math.atan2(c.y - p.y, c.x - p.x))).toBeGreaterThan(0.99);
  });
  it('la cabine de rang 0 reste à sa place, solide, et n\'est plus une entrée', () => {
    expect([CABINES[0].x, CABINES[0].y, CABINES[0].h, CABINES[0].direct]).toEqual([80.76, -97.21, -1.966, undefined]);
    expect(STATICS.filter(s => s.tag === 'cabine')[0]).toMatchObject({ kind: 'circle', x: 80.76, y: -97.21, r: CABINE_R });
  });
});

describe('leur dessin', () => {
  const S = new THREE.Scene(); let corps, porte;
  beforeAll(() => { const D = new Decor(S); cabines(D); corps = S.getObjectByName('assaut-cabine'); porte = S.getObjectByName('assaut-porte-cabine'); });
  it('tient dans le solide, au ras : ni mur invisible, ni paroi traversée', () => {
    const p = corps.geometry.attributes.position; let loin = 0, lx = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 1.9) {
      const x = p.getX(i), z = p.getZ(i), ca = Math.cos(c.h), sa = Math.sin(c.h);
      loin = Math.max(loin, ecart(c.x + x * ca - z * sa, c.y + x * sa + z * ca)); lx = Math.max(lx, Math.abs(z));
    }
    expect(loin).toBeLessThan(0.05); expect(lx).toBeGreaterThan(RUE.r + RUE.cote - 0.01); expect(CABINE_DEMI).toBeCloseTo(RUE.r - RUE.recul, 2);
  });
  it('chaque face regarde du côté de sa normale, et le corps reste léger', () => {
    for (const o of [corps, porte]) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(); let faux = 0;
      for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); if (B.cross(C).dot(N.fromBufferAttribute(n, i)) <= 0) faux++; }
      expect(faux, o.name).toBe(0);
    }
    const tri = o => (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    expect([tri(corps), tri(porte)]).toEqual([322, 180]);
  });
  it('posé au sol du lieu, à la place de ses solides', () => {
    S.updateMatrixWorld(true); const q = new THREE.Vector3().setFromMatrixPosition(corps.matrixWorld);
    expect([q.x, q.y, -q.z].map(v => +v.toFixed(2))).toEqual([c.x, +SLAB_H.toFixed(2), c.y]);
  });
});
