// T580 (B818) : personne ne reste debout dans un bassin. Sur les vrais paquets, un corps posé n'importe où dans l'eau en sort seul, à pied, par un
// bord, en un temps borné ; même règle pour le joueur qui pousse vers le milieu, un passant et un corps à terre. Le bord, lui, ne laisse toujours rien entrer.
import { expect } from 'vitest';
import { collideStatics, DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { boxU, boxV, fermerZone, ouvrirZone, staticGap } from '@shared/world';
import { dansAire, ZONES } from '@shared/zones';
import { G_VELO } from '@shared/montures';
import { M_ROULE, makeMonture, pasTrott } from '@shared/trottinette';
import { charger } from './lieu/index.mjs';
import { tranches } from './tranches';

// T1203 : 3 fichiers (`t580-bassins-1` à `t580-bassins-3.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 3, COUPES = [2, 4];
const T = tranches(PARTS, COUPES), { afterEach, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

const DT = 1 / 60, LIEUX = ['tuileries', 'carrousel', 'rondpoint', 'louvre'], ouvertes = [];
const ouvrir = async n => { const { paquet } = await charger(n), Z = ZONES.find(z => z.nom === n); ouvrirZone(paquet.sim, Z.porte); ouvertes.push(Z); return paquet.sim.solides.filter(s => s.tag === 'zone-bassin'); };
afterEach(() => { for (const Z of ouvertes.splice(0)) fermerZone(Z.nom, Z.porte); });
const dedans = (B, x, y) => B.some(s => Math.abs(boxU(s, x, y)) < s.hw && Math.abs(boxV(s, x, y)) < s.hh), profond = (B, x, y) => Math.min(...B.map(s => staticGap(s, x, y)));
/** Points de l'eau, tous les `pas` m, dans l'aire du lieu. */
function points(B, pas) {
  const vus = new Set(), P = [];
  for (const s of B) { const r = Math.hypot(s.hw, s.hh); for (let x = Math.ceil((s.x - r) / pas) * pas; x <= s.x + r; x += pas) for (let y = Math.ceil((s.y - r) / pas) * pas; y <= s.y + r; y += pas) { const k = `${x.toFixed(2)} ${y.toFixed(2)}`; if (!vus.has(k) && dedans(B, x, y) && dansAire(x, y)) { vus.add(k); P.push([x, y]); } } }
  return P;
}
/** Pas de jeu jusqu'à ce que le corps soit hors de l'eau, et son plus grand déplacement en un pas ; `pas(s)` : ce qui le fait avancer. */
function sortir(B, x, y, pas, max = 600) {
  const s = makeWalker(x, y, 0); let bond = 0;
  for (let n = 1; n <= max; n++) { const a = s.x, b = s.y; pas(s); bond = Math.max(bond, Math.hypot(s.x - a, s.y - b)); if (profond(B, s.x, s.y) > WALKER_R - 0.02) return { n, bond, s }; }
  return { n: Infinity, bond, s };
}

it('un deux-roues retombé dans l\'eau du grand bassin des Tuileries rebondit dehors', async () => {
  const B = await ouvrir('tuileries'), autour = { cars: [], props: [], gens: [], n: 0 };
  for (const [x, y] of points(B, 6).filter(p => Math.hypot(p[0] - 245, p[1]) < 28)) for (const genre of [0, G_VELO]) {
    // au ras de l'eau, au bout d'un envol : le pas suivant le pose
    const m = makeMonture(), w = makeWalker(x, y, 1); w.z = 0.05; m.e = M_ROULE; m.genre = genre; m.v = 6; m.rel.air = true; m.rel.z = 0.05; m.rel.vz = -4;
    let n = 0; for (; n < 420 && (n < 3 || m.rel.air || profond(B, w.x, w.y) < WALKER_R - 0.1); n++) pasTrott(m, [], w, 0, 0, autour, DT);
    expect(n, `(${x} ; ${y})`).toBeLessThan(360); expect(profond(B, w.x, w.y)).toBeGreaterThan(WALKER_R - 0.1);
  }
});

describe.each(LIEUX)('bassins de %s', nom => {
  it('de tout point de l\'eau, on ressort seul en moins de 4 s, sans saut d\'un bord à l\'autre', { timeout: 60_000 }, async () => {
    const B = await ouvrir(nom), P = points(B, 2); expect(P.length).toBeGreaterThan(40);
    const R = P.map(([x, y]) => ({ x, y, ...sortir(B, x, y, s => stepWalker(s, 0, 0, DEFAULT_WALKER, [], DT)) }));
    expect(R.filter(r => r.n > 240).map(r => [r.x, r.y])).toEqual([]);
    expect(Math.max(...R.map(r => r.bond))).toBeLessThan(1.2);
    // dehors pour de bon : une seconde plus tard il n'a plus bougé
    for (const { s } of R) { const a = s.x, b = s.y; for (let i = 0; i < 60; i++) stepWalker(s, 0, 0, DEFAULT_WALKER, [], DT); expect(Math.hypot(s.x - a, s.y - b)).toBeLessThan(1.5); expect(profond(B, s.x, s.y)).toBeGreaterThan(WALKER_R - 0.02); }
  });
  it('en poussant vers le milieu, ou à terre, on sort aussi ; du bord, on n\'entre pas', { timeout: 60_000 }, async () => {
    const B = await ouvrir(nom), P = points(B, 4), sprint = { ...DEFAULT_WALKER, speed: 9 };
    for (const [x, y] of P) {
      expect(sortir(B, x, y, s => { const d = Math.hypot(x - s.x, y - s.y) || 1; stepWalker(s, (x - s.x) / d, (y - s.y) / d, sprint, [], DT); }).n).toBeLessThan(300);
      expect(sortir(B, x, y, s => collideStatics(s)).n).toBeLessThan(400);
    }
    for (const [x, y] of P.filter((_, i) => i % 5 === 0)) for (let k = 0; k < 8; k++) {
      // de dehors, 6 m après le dernier point d'eau dans cette direction, droit vers le point à 9 m/s
      const c = Math.cos(k * Math.PI / 4), n = Math.sin(k * Math.PI / 4); let d = 0; while (d < 80 && profond(B, x + c * d, y + n * d) < 6) d += 0.5;
      const s = makeWalker(x + c * d, y + n * d, 0); for (let i = 0; i < 300; i++) { stepWalker(s, -c, -n, sprint, [], DT); expect(dedans(B, s.x, s.y)).toBe(false); }
    }
  });
});
