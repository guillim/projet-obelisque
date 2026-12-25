// T288 : ce que les murs d'une zone cachent de la place (docs/domaines/zones.md). La règle (zones/ecran.ts) est confrontée à un
// lancer de rayons écrit à part : aucune boîte dite cachée n'est atteinte par une ligne de vue qui passe par toutes les baies.
import { describe, expect, it } from 'vitest';
import { ZONES, type ZoneCat } from '@shared/zones';
import { dansBoite } from '../src/zones/camera-mur';
import { AVANT, cachee, MARGE_HAUT, MARGE_OEIL, profondeurDe, traversDe, type Boite } from '../src/zones/ecran';

const R = ZONES.find(z => z.nom === 'royale')!, E = R.ecran!;
const aire = R.aire.map(([x, y, hw, hh]) => ({ x, y, hw, hh }));
const dedans = (x: number, y: number) => aire.some(b => dansBoite(b, x, y)) && !R.murs!.some(b => dansBoite(b, x, y));
/** Témoin indépendant : le segment de l'œil au point passe-t-il dans chaque baie qu'il traverse ? */
function vu(z: ZoneCat, se: number, te: number, sp: number, tp: number): boolean {
  for (const [sb, demi] of z.ecran!.baies) if (sp < sb && sb < se && Math.abs(te + (tp - te) * (se - sb) / (se - sp)) <= demi) continue; else if (sp < sb && sb < se) return false;
  return true;
}
/** Suite pseudo-aléatoire fixe. */
function alea(graine: number) { let s = graine; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

describe('T288 : murs de la rue Royale', () => {
  it('le catalogue : des baies dans l’ordre, chacune au moins aussi large que l’aire à sa profondeur', () => {
    expect(E.baies.length).toBeGreaterThanOrEqual(2);
    E.baies.forEach(([sb, demi], k) => {
      if (k) expect(sb).toBeGreaterThan(E.baies[k - 1][0]);
      // sur le plan de la baie, tout point de l'aire est dans la baie : un œil dans l'aire ne voit la place qu'au travers
      for (let t = -80; t <= 80; t += 0.05) { const x = R.x + sb * R.nx - t * R.ny, y = R.y + sb * R.ny + t * R.nx; expect(traversDe(R, x, y)).toBeCloseTo(t, 6); expect(profondeurDe(R, x, y)).toBeCloseTo(sb, 6); if (dedans(x, y)) expect(Math.abs(traversDe(R, x, y)), `baie ${k} à ${x.toFixed(2)}`).toBeLessThanOrEqual(demi); }
    });
    // témoin : une baie posée dans le carrefour, où l'aire est plus large qu'elle, échouerait
    expect(dedans(20, R.y + 180)).toBe(true); expect(20).toBeGreaterThan(E.baies[2][1]);
  });

  it('rien de caché n’est atteint par une ligne de vue, pour tout œil à MARGE_OEIL de la caméra (4 000 boîtes, témoin sans marge)', () => {
    const r = alea(288); let cachees = 0, sansMarge = 0;
    for (let n = 0; n < 4000; n++) {
      // caméra dans l'aire, boîte sur la place ou au sud, plus basse que les murs
      let x = 0, y = 0; do { x = -66 + 132 * r(); y = 175 + 487 * r(); } while (!dedans(x, y));
      const s = profondeurDe(R, x, y), t = traversDe(R, x, y), cx = -220 + 440 * r(), cy = -300 + 470 * r(), hw = 0.5 + 30 * r() * r(), hh = 0.5 + 30 * r() * r();
      const b: Boite = [cy - hh - R.y, Math.min(cy + hh - R.y, 1.6), -cx - hw, -cx + hw];
      if (b[1] <= b[0]) continue;
      // le témoin : coins et points intérieurs de la boîte, œil sur le disque
      const atteinte = (marge: number) => { for (let k = 0; k < 40; k++) { const a = 2 * Math.PI * r(), d = marge * (k < 20 ? 1 : r()), sp = b[0] + (b[1] - b[0]) * (k % 4 === 0 ? 0 : k % 4 === 1 ? 1 : r()), tp = b[2] + (b[3] - b[2]) * (k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : r()); if (vu(R, s + d * Math.cos(a), t + d * Math.sin(a), sp, tp)) return true; } return false; };
      if (cachee(R, s, t, 2.9, b, 3)) { cachees++; expect(atteinte(MARGE_OEIL), `caméra (${x.toFixed(1)}, ${y.toFixed(1)}), boîte ${b.map(v => v.toFixed(1))}`).toBe(false); }
      // la même règle sans la marge de l'œil laisserait passer des boîtes vues d'un œil décalé
      else if (!atteinte(0) && atteinte(MARGE_OEIL)) sansMarge++;
    }
    expect(cachees).toBeGreaterThan(1500); expect(sansMarge).toBeGreaterThan(5);
  });

  it('témoins : sur l’axe rien n’est caché ; trop haut, trop près de la baie ou caméra trop haute, rien non plus', () => {
    const s = 300 - R.y, loin: Boite = [-120, -110, 70, 80], axe: Boite = [-120, -110, -3, 3];
    expect(cachee(R, s, 0, 2.9, loin, 3)).toBe(true);
    expect(cachee(R, s, 0, 2.9, axe, 3)).toBe(false);
    expect(cachee(R, s, 0, 2.9, loin, E.haut)).toBe(false); expect(cachee(R, s, 0, 2.9, loin, E.haut - 0.01)).toBe(true);
    expect(cachee(R, s, 0, E.haut - MARGE_HAUT, loin, 3)).toBe(false); expect(cachee(R, s, 0, E.haut - MARGE_HAUT - 0.01, loin, 3)).toBe(true);
    // une boîte qui dépasse la première baie vers la zone n'est jamais cachée par elle
    expect(cachee(R, E.baies[0][0] + AVANT + MARGE_OEIL + 0.1, 0, 2.9, [-120, E.baies[0][0] + 0.1, 70, 80], 3)).toBe(false);
    // à moins de AVANT derrière la première baie, marge comprise, la règle ne joue pas ; juste au-delà, une boîte collée au mur de la place l'est
    const pres: Boite = [-3, -1, 60, 70];
    expect(cachee(R, E.baies[0][0] + AVANT + MARGE_OEIL - 0.01, 0, 2.9, pres, 3)).toBe(false);
    expect(cachee(R, E.baies[0][0] + AVANT + MARGE_OEIL + 0.01, 0, 2.9, pres, 3)).toBe(true);
    // une zone sans murs déclarés (le jardin : sa grille laisse voir la place) ne cache rien
    const J = ZONES.find(z => z.nom === 'tuileries')!; expect(J.ecran).toBeUndefined(); expect(cachee(J, 200, 0, 2.9, loin, 3)).toBe(false);
  });

  it('aucun clignotement : un pas de 0,2 m de la caméra ne cache rien qui soit en vue du pas d’avant, et inversement', () => {
    const r = alea(7); let bascules = 0;
    for (let n = 0; n < 60000; n++) {
      let x = 0, y = 0; do { x = -66 + 132 * r(); y = 185 + 470 * r(); } while (!dedans(x, y));
      const a = 2 * Math.PI * r(), s = profondeurDe(R, x, y), t = traversDe(R, x, y), s2 = s + 0.2 * Math.cos(a), t2 = t + 0.2 * Math.sin(a), cx = -200 + 400 * r(), cy = -170 + 340 * r();
      const b: Boite = [cy - 2 - R.y, cy + 2 - R.y, -cx - 2, -cx + 2], h1 = cachee(R, s, t, 2.9, b, 3), h2 = cachee(R, s2, t2, 2.9, b, 3);
      if (h1 !== h2) { bascules++; for (let k = 0; k < 30; k++) expect(vu(R, k % 2 ? s : s2, k % 2 ? t : t2, b[0] + 4 * r(), b[2] + 4 * r())).toBe(false); }
    }
    expect(bascules).toBeGreaterThan(20);
  });
});
