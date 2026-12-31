// T654, étape 2 : dans `maubeuge2`, le couloir de bus garde sa ligne de tirets après le coude, les voitures garées tiennent dans
// des baies creusées dans le trottoir de droite et ne mordent plus la file, et chaque immeuble recalé a son front à sa hauteur.
// Le paquet v1 n'avait aucun trait après le coude, des voitures à 1,7 m de l'axe et des fronts de 23 m d'un seul tenant.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/maubeuge2/${f}.json`, import.meta.url), 'utf8'));
const st = lire('fiche').paquet.style, Q = st.profil, [OX, OY] = st.repere, CAP = (st.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
/** Décalage de l'axe de la rue (fiche `profil.axe`, [y, x]) : nul jusqu'au coude. */
function ecart(y) {
  for (let i = 1; i < Q.axe.length; i++) if (y <= Q.axe[i][0] || i === Q.axe.length - 1) { const [y0, x0] = Q.axe[i - 1], [y1, x1] = Q.axe[i]; return x0 + (x1 - x0) * (Math.max(y0, y) - y0) / (y1 - y0); }
  return 0;
}
// rue redressée : x en travers depuis l'axe (à droite vers le sud-est), y le long depuis la porte
const droit = (x, y) => { const [a, b] = lieu(x, y); return [a - ecart(b), b]; };
const COUDE = Q.axe[1][0], DEMI_AUTO = 0.9, TIRET = 3.0, MARGE = 0.2;

/** Les rubans peints du paquet, rue redressée : { x0, x1, s0, s1, jaune, raye } (quatre sommets par ruban). */
function rubans(P) {
  const R = [];
  for (const m of P.mailles.filter(q => /-peinture/.test(q.nom))) {
    const p = m.att.position.a, k = m.att.color.a, w = m.att.aP.a;
    for (let i = 0; i < p.length / 3; i += 4) {
      const K = [0, 1, 2, 3].map(j => droit(p[3 * (i + j)], -p[3 * (i + j) + 2]));
      R.push({ x0: Math.min(...K.map(q => q[0])), x1: Math.max(...K.map(q => q[0])), s0: Math.min(...K.map(q => q[1])), s1: Math.max(...K.map(q => q[1])), jaune: k[4 * i] > 3 * k[4 * i + 2], raye: Math.round(w[4 * i + 3]) % 2 === 1 });
    }
  }
  return R;
}

describe('T654 : profil de la rue de Maubeuge dans `maubeuge2`', () => {
  it('la ligne de tirets du couloir de bus continue après le coude, aussi serrée qu’avant', async () => {
    const { paquet: P } = await charger('maubeuge2');
    // tirets de 3 m à `piste` de la rive gauche (rive mesurée à la construction : -4,0 à -3,7 m de l'axe)
    const T = rubans(P).filter(r => !r.raye && !r.jaune && Math.abs(r.s1 - r.s0 - TIRET - 2 * MARGE) < 0.25 && (r.x0 + r.x1) / 2 > -4.0 + Q.piste[0] - 0.4 && (r.x0 + r.x1) / 2 < -3.7 + Q.piste[0] + 0.4);
    const avant = T.filter(r => r.s1 < COUDE).length / (COUDE - Q.de), apres = T.filter(r => r.s0 > COUDE + 20).length / (Q.a - COUDE - 20);
    expect(avant).toBeGreaterThan(0);
    // trois passages piétons et deux rues de côté coupent la ligne après le coude, un seul avant : au moins la moitié de sa densité
    expect(apres).toBeGreaterThan(avant / 2);
  });

  it('les voitures garées sont dans les baies : flanc à moins de 0,35 m dans la file, rien contre le fond', async () => {
    const { paquet: P } = await charger('maubeuge2'), G = P.vie.garees.map(g => droit(g[0], g[1]));
    expect(G.length).toBeGreaterThanOrEqual(Q.baies.length);
    for (const [x, y] of G) {
      expect(x - DEMI_AUTO, `voiture à y ${y.toFixed(1)}`).toBeGreaterThan(Q.droite - 0.35); expect(x + DEMI_AUTO, `voiture à y ${y.toFixed(1)}`).toBeLessThan(Q.fond + 0.05);
      // la Ville borde elle-même une baie avant celle de y 201 : 1,5 m de marge en long
      expect(Q.baies.some(([a, b]) => y > a - 1.5 && y < b), `voiture à y ${y.toFixed(1)}`).toBe(true);
    }
  });

  it('chaque baie a ses places : deux traits en travers au moins, du bord de la file au fond', async () => {
    const { paquet: P } = await charger('maubeuge2'), large = Q.fond - 0.25 - (Q.droite + 0.05);
    const T = rubans(P).filter(r => !r.raye && !r.jaune && r.s1 - r.s0 < 0.1 + 2 * MARGE + 0.15 && Math.abs(r.x1 - r.x0 - large - 2 * MARGE) < 0.3 && r.x0 > Q.droite - 0.5);
    for (const [a, b] of Q.baies) expect(T.filter(r => r.s0 > a && r.s1 < b).length, `baie ${a}`).toBeGreaterThanOrEqual(2);
  });

  it('chaque immeuble recalé (`etages`) le long de la rue a son front à la hauteur de ses étages', () => {
    const M = [];
    for (const [x0, y0, x1, y1, , , , maisons] of lire('rangees').rangees) {
      const l = Math.hypot(x1 - x0, y1 - y0);
      for (const [a, b, h] of maisons) M.push({ p: lieu(x0 + (x1 - x0) * (a + b) / 2 / l, y0 + (y1 - y0) * (a + b) / 2 / l), h });
    }
    const E = st.etages.filter(([x, y]) => y > 0 && y < Q.a && Math.abs(x - ecart(y)) < 13);
    let vus = 0;
    for (const [x, y, n] of E) {
      const m = M.map(q => ({ ...q, d: Math.hypot(q.p[0] - x, q.p[1] - y) })).sort((a, b) => a.d - b.d)[0];
      // le point de la fiche est pris 3 à 8 m derrière le milieu d'une façade ; 4,4 m de rez-de-chaussée, 3,1 m par étage
      if (m.d < 8.5) { vus++; expect(m.h, `${x}, ${y}`).toBeCloseTo(4.4 + 3.1 * (n - 1), 1); }
    }
    expect(vus).toBeGreaterThan(E.length * 0.8);
  });
});
