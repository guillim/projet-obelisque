// T602 : la rue des Mathurins est dans l'axe du soleil du jeu (normale · soleil = ± 0,05) : ses deux rives tournent le dos au soleil et
// reçoivent le même retour chaud (`style.rasant`, docs/lieux/mathurins.md). Sur le paquet v3 la rive nord comptait comme « au soleil » : ses murs
// sans retour, et un tiers d'entre eux dans la teinte d'ombre portée d'un mur plein ouest, la pierre presque noire.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

/** Mètres carrés de façade peinte, debout, par rive (`nord`, `sud`) et par matériau : les faces dont la normale suit le travers de l'axe à 3° près. */
async function rives(nom) {
  // T710 : le paquet principal seul ; la vue lointaine du square garde la lumière d'`augustin`
  const { cat, paquet: P } = await charger(nom, false), r = { nord: {}, sud: {} }, nord = [cat.ny, -cat.nx];
  for (const m of P.mailles) {
    if (!/^z-mur/.test(m.mat) || !m.att.normal) continue;
    const p = m.att.position.a, n = m.att.normal.a, V = i => [p[3 * i], -p[3 * i + 2], p[3 * i + 1]];
    for (let i = 0; i + 2 < m.idx.length; i += 3) {
      const [a, b, c] = [V(m.idx[i]), V(m.idx[i + 1]), V(m.idx[i + 2])], k = 3 * m.idx[i], l = Math.hypot(n[k], n[k + 1], n[k + 2]);
      // la normale du jeu : (x, -z) du rendu ; la rive nord regarde le sud
      const t = (n[k] * nord[0] - n[k + 2] * nord[1]) / l; if (Math.abs(t) < Math.cos(3 * Math.PI / 180)) continue;
      // T710 : la rue seule, sans la brasserie ni les fronts de la rue Pasquier au-delà
      if ((a[0] - cat.x) * cat.nx + (a[1] - cat.y) * cat.ny > 204) continue;
      const h = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
      const rive = t < 0 ? r.nord : r.sud; rive[m.mat] = (rive[m.mat] ?? 0) + Math.hypot(...h) / 2;
    }
  }
  return r;
}

describe('T602 : rue dans l\'axe du soleil, les deux rives à la même lumière', () => {
  it('mathurins : aucun mur de la rive nord au soleil rasant ni dans l\'ombre portée, tous sur le matériau du retour chaud', async () => {
    const { nord, sud } = await rives('mathurins');
    expect(sud['z-mur-dos'], 'la rive sud sert de témoin').toBeGreaterThan(500);
    expect(nord['z-mur-ombre'] ?? 0, 'm² de la rive nord dans l\'ombre portée').toBe(0);
    expect(nord['z-mur'] ?? 0, 'm² de la rive nord au soleil rasant').toBe(0);
    // la rive nord est aussi longue que l'autre (191 m de fronts contre 174) : au moins autant de mur, à un quart près
    expect(nord['z-mur-dos'] ?? 0, 'm² de la rive nord sur le retour chaud').toBeGreaterThan(0.75 * sud['z-mur-dos']);
  });
});
