// T692 : la place Vendôme raccordée à la rue de Rivoli par la rue de Castiglione. Vrai moteur, vrai catalogue, vraies aires et vrais solides
// (`lieu/chaine-reelle.mjs`). Pas d'écran.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { makeCar, stepCar } from '@shared/car';
import { DEFAULT_WALKER, makeWalker } from '@shared/walker';
import { SPRINT } from '@shared/sprint';
import { boiteAire, dansZone, PARENT, ZONES } from '@shared/zones';
import { ZONES_PROTO } from '@shared/proto';
import { car as REGLAGE } from '../src/tuning';
import { aller, B, DT, NOMS, paquetDe, pas, rang, rester, souffler, toutes, vues } from './lieu/chaine-reelle.mjs';

const V = ZONES[rang('vendome')], R = ZONES[rang('rivoli')], G = (d, l) => [V.x + V.nx * d + V.ny * l, V.y + V.ny * d - V.nx * l];
const MONTEE = [[104, 165], [140, 179], [404, 180], [412, 185], G(-44, 0), G(0, 0), G(79, 0), G(158, 0), [449, 448]], DESCENTE = [...MONTEE].reverse();
const place = async () => { const s = makeWalker(60, 150, 0); await rester(s, 1); return s; };
const dans = (z, sauf = []) => { const A = z.aire.filter((_, i) => !sauf.includes(i)).map(boiteAire); return (x, y) => dansZone(x, y, 0, A); };

async function conduire(c, points, vmax) {
  let long = 0;
  for (const [x, y] of points) {
    let fixe = 0, x0 = c.x, y0 = c.y;
    for (let i = 1; Math.hypot(x - c.x, y - c.y) > 4; i++) {
      let e = Math.atan2(y - c.y, x - c.x) - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); const v = Math.hypot(c.vx, c.vy);
      stepCar(c, { steer: Math.max(-1, Math.min(1, e * 2)), throttle: v < vmax ? 1 : 0, brake: v > vmax * 1.2 ? 0.5 : 0, handbrake: false }, REGLAGE, DT); pas(c); if (i % 4 === 0) await souffler();
      if (i % 60 === 0) { fixe = Math.hypot(c.x - x0, c.y - y0) < 0.5 ? fixe + 1 : 0; long = Math.max(long, fixe); x0 = c.x; y0 = c.y; if (fixe > 8) return { fin: `arrêtée en (${c.x.toFixed(1)}, ${c.y.toFixed(1)}), ${NOMS[B.ici] ?? 'place'}`, long }; }
    }
  }
  return { fin: '', long };
}

describe('la place Vendôme derrière la rue de Rivoli', () => {
  it('le lieu est en jeu, enfant de `rivoli`, fermé d\'une barrière, au niveau serveur du jour', () => {
    expect(V.horsJeu).toBeUndefined(); expect(NOMS[PARENT[rang('vendome')]]).toBe('rivoli'); expect([V.fermeture, V.porte, V.pietons]).toEqual(['barriere', -2, undefined]);
    expect(V.proto).toBe(10); expect(V.proto).toBeLessThanOrEqual(ZONES_PROTO); expect(V.proto).toBeGreaterThan(R.proto); expect(V.ecran).toBeUndefined(); expect(V.sansPlace).toBe(0);
  });
  it('à la porte : l\'aire de `rivoli` finit à 1 m au plus passé elle, celle de `vendome` commence 2,5 m avant, et la rue se suit sans trou', () => {
    const r = dans(R), v = dans(V), trous = [];
    expect(r(...G(0.8, 0))).toBe(true); expect(r(...G(1.1, 0))).toBe(false); expect(v(...G(-2.6, 0))).toBe(true); expect(v(...G(-3.2, 0))).toBe(false);
    // de la rue de Rivoli à la place, tous les 25 cm, sur la largeur que les deux lieux ont en commun (le rang ouest de `rivoli` avance d'un mètre)
    for (let d = -48; d <= 150; d += 0.25) for (let l = -9; l <= 10.5; l += 0.5) if (!r(...G(d, l)) && !v(...G(d, l))) trous.push(`${d} ${l}`);
    expect(trous).toEqual([]);
    // côté est, les deux aires ont le même bord à la porte : aucun ressaut n'arrête qui longe le mur (à l'ouest, le rang dessiné de `rivoli` avance)
    for (const l of [11.2, 11.55]) expect([r(...G(0.5, l)), v(...G(0.5, l)), v(...G(3, l))], `à ${l} m de l'axe`).toEqual([true, true, true]);
    expect(r(...G(0.5, 11.9)) || v(...G(0.5, 11.9))).toBe(false);
    // témoin : sans les deux boîtes de la rue de Castiglione, la rue de Rivoli ne monte pas jusqu'à la porte
    const sans = dans(R, [R.aire.length - 2, R.aire.length - 1]); expect(sans(...G(-10, 0)) || sans(...G(0.5, 0))).toBe(false); expect(sans(...G(-52, 0))).toBe(true);
  });
  it('les deux paquets portent la barrière et l\'image de l\'autre, que le catalogue remplace ou replie', () => {
    const noms = n => paquetDe(n).mailles.map(m => m.nom).concat((paquetDe(n).inst ?? []).map(i => i.nom)), r = noms('rivoli'), v = noms('vendome');
    expect(r).toContain('porte-vendome'); expect(v).toContain('porte');
    expect(r.filter(n => n.startsWith('loin-vendome')).map(n => `zone-rivoli-${n}`).sort()).toEqual(V.remplace.filter(n => n.startsWith('zone-rivoli-')).sort());
    expect(v.filter(n => n.startsWith('repli')).sort()).toEqual([...V.repli].sort()); expect(V.repli.length).toBeGreaterThan(3);
    expect(V.remplace).toContain('rivoli-loin'); expect(V.remplace).toContain('vendome-loin');
    // porte fermée, la colonne se voit de la rue de Rivoli : `rivoli` replie lui aussi les îlots du lointain qui tenaient la rue de Castiglione
    expect(R.remplace).toContain('vendome-loin');
  });
  for (const [nom, v] of [['en marchant', DEFAULT_WALKER.speed], ['en sprint', SPRINT.v]]) it(`${nom}, de la place de la Concorde à la colonne et retour : aucun saut, aucun arrêt, deux lieux au plus, rien ne part en vue`, async () => {
    const s = await place(); let max = 0; const ordre = [];
    B.voir = () => { max = Math.max(max, vues().length); if (B.ici !== ordre.at(-1)) ordre.push(B.ici); };
    for (const [P, T] of [[MONTEE, ['rivoli', 'vendome']], [DESCENTE, ['vendome', 'rivoli']]]) {
      ordre.length = 0; const r = await aller(s, P, v); expect(r.saut).toBeLessThan(v * DT * 1.05 + 0.01); expect(r.retenu * DT, r.ou).toBeLessThan(2.5); expect(ordre.filter(k => k >= 0).map(k => NOMS[k])).toEqual(T);
    }
    expect(Math.hypot(s.x - 104, s.y - 165)).toBeLessThan(1); expect(max).toBe(2); expect(B.retraits).toEqual([]);
  }, 120000);
  it('à chaque image, derrière la porte, la vraie place ou son image : jamais les deux, jamais aucune', async () => {
    const s = await place(), faux = new Set(); let vu = 0;
    B.voir = () => { const L = vues(); vu++; if (L.includes('rivoli') && toutes('rivoli', 'loin-vendome') !== +!L.includes('vendome')) faux.add(`y ${Math.round(s.y / 10) * 10}`); };
    await aller(s, MONTEE, 12); await aller(s, DESCENTE, 12); expect(vu).toBeGreaterThan(3000); expect([...faux]).toEqual([]);
  }, 60000);
  // autour de la colonne : les points du tour de `t692-vendome`, chaussée est à l'aller, chaussée ouest au retour
  for (const v of [6, 8]) it(`en voiture à ${v} m/s, de la place de la Concorde au tour de la colonne et retour`, async () => {
    const c = makeCar(60, 150, 0.2), route = [[104, 165], [140, 176], [396, 177], [411, 186], G(-44, 1), G(0, 1), G(79, 1), G(150, -1.2), G(178, -4.6), G(196, -4.6)];
    let r = await conduire(c, route, v); expect(r.fin).toBe(''); expect(r.long).toBeLessThan(4); expect(NOMS[B.ici]).toBe('vendome');
    r = await conduire(c, [G(208, 7.5), G(225, 10.6), G(246, 7.5), G(258, 6.2), G(270, 6), G(287, 0.5), G(272, -4.5), G(258, -5.5), G(246, -9), G(225, -12), G(208, -9), ...[...route].reverse(), [70, 150]], v); expect(r.fin).toBe(''); expect(r.long).toBeLessThan(4); expect(B.ici).toBe(-1);
  }, 120000);
});
