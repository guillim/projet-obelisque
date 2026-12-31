// T652, étape 2 : la rue La Fayette garde dans `peletier` le profil de `fayette` (piste cyclable derrière sa bordurette, files en
// tirets, plus de couloir de bus), la rue Le Peletier a la ligne de son double sens cyclable, et les fronts recalés sur la BD TOPO
// ont la hauteur que demande la fiche. Le paquet v1 n'avait aucun de ces objets.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/peletier/${f}.json`, import.meta.url), 'utf8'));
const st = lire('fiche').paquet.style, [OX, OY] = st.repere, CAP = (st.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
// le repère de la rue La Fayette (fiche `style.repere`) : x en travers, vers le sud-est ; y le long, depuis la porte
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
// l'axe de la rue Le Peletier (fiche `style.contresens`) : u le long, dans le sens des vélos ; v à leur droite
const Q = st.contresens[0], L = Math.hypot(Q.a[0] - Q.de[0], Q.a[1] - Q.de[1]), T = [(Q.a[0] - Q.de[0]) / L, (Q.a[1] - Q.de[1]) / L];
const axe = (x, y) => { const [a, b] = lieu(x, y); return [(a - Q.de[0]) * T[0] + (b - Q.de[1]) * T[1], (a - Q.de[0]) * T[1] - (b - Q.de[1]) * T[0]]; };
const [PISTE, BORDURETTE] = st.profil.piste, [V0, V1] = Q.bande, TIRET = 3.0, PAS = 6.5, DEMI_AUTO = 0.9;
// un ruban déborde de MARGE tout autour de son trait (demi-largeur 0,06 m) ; le plan du lieu est posé à 0,27 m près dans ce repère
// (mesuré sur les files : 3,1 m lus pour 2,8 m construits), d'où ECART sur toute position absolue
const MARGE = 0.2, LARGE = 0.12 + 2 * MARGE, LONG = TIRET + 2 * MARGE, ECART = 0.3;
const tiret = r => !r.raye && !r.jaune && Math.abs(r.x1 - r.x0 - LARGE) < 0.05 && Math.abs(r.s1 - r.s0 - LONG) < 0.1;

/** Les rubans peints du paquet dans le repère `vers` : { x0, x1, s0, s1, jaune, raye } (quatre sommets par ruban). */
function rubans(P, vers) {
  const R = [];
  for (const m of P.mailles.filter(q => /-peinture/.test(q.nom))) {
    const p = m.att.position.a, k = m.att.color.a, w = m.att.aP.a;
    for (let i = 0; i < p.length / 3; i += 4) {
      const K = [0, 1, 2, 3].map(j => vers(p[3 * (i + j)], -p[3 * (i + j) + 2]));
      R.push({ x0: Math.min(...K.map(q => q[0])), x1: Math.max(...K.map(q => q[0])), s0: Math.min(...K.map(q => q[1])), s1: Math.max(...K.map(q => q[1])), jaune: k[4 * i] > 3 * k[4 * i + 2], raye: Math.round(w[4 * i + 3]) % 2 === 1 });
    }
  }
  return R;
}

describe('T652 : profil des rues La Fayette et Le Peletier', () => {
  it('la bordurette de la piste longe la rue La Fayette à gauche, à 7 cm, et ne tourne pas dans la rue Le Peletier', async () => {
    const { paquet: P } = await charger('peletier'), V = [];
    // T653, étape 5 : le dessus de la bordurette seul (trois sommets à 7 cm) ; la coupe du sol à la porte de `maubeuge1` laisse sur les tranches des bordures des sommets à toute hauteur
    for (const m of P.mailles.filter(q => /-bordures/.test(q.nom))) { const p = m.att.position.a, haut = i => Math.abs(p[3 * i + 1] - 0.07) < 0.002;
      for (let k = 0; k < m.idx.length; k += 3) { const t = [m.idx[k], m.idx[k + 1], m.idx[k + 2]]; if (t.every(haut)) for (const i of t) V.push(lieu(p[3 * i], -p[3 * i + 2])); } }
    expect(V.length).toBeGreaterThan(0);
    const xs = V.map(q => q[0]), ys = V.map(q => q[1]), large = Math.max(...xs) - Math.min(...xs);
    // la rive bouge de 0,5 m d'un tronçon à l'autre (mesuré : -6,25 à -5,75) : la bordurette tient dans sa largeur plus cet écart
    expect(large).toBeGreaterThan(BORDURETTE - 0.05); expect(large).toBeLessThan(BORDURETTE + 0.5 + 0.05);
    expect(Math.max(...xs)).toBeLessThan(0); expect(Math.min(...ys)).toBeGreaterThan(st.profil.de); expect(Math.max(...ys)).toBeLessThan(st.profil.a);
    // à gauche de la bordurette, la piste : sa largeur d'enrobé libre jusqu'au trottoir, sans autre bordure basse
    expect(Math.min(...xs)).toBeGreaterThan(-st.gorge + PISTE);
  });

  it('rue La Fayette : des files en tirets blancs de 3 m à droite de la piste, et plus un trait jaune', async () => {
    const { paquet: P } = await charger('peletier'), R = rubans(P, lieu).filter(r => r.s0 > st.profil.de - 1 && r.s1 < st.profil.a + 1 && Math.abs(r.x0) < st.gorge && !r.raye);
    const tirets = R.filter(tiret);
    expect(R.filter(r => r.jaune).length).toBe(0);
    // deux lignes au moins (entre les deux files, et celle qui prolonge le couloir de `fayette`), à plus d'une largeur de file l'une de l'autre
    const colonnes = tirets.map(r => (r.x0 + r.x1) / 2); expect(tirets.length).toBeGreaterThan(0);
    expect(Math.max(...colonnes) - Math.min(...colonnes)).toBeGreaterThan(st.profil.file);
  });

  it('rue Le Peletier : la ligne de tirets du double sens cyclable à droite de l’axe, les voitures garées au-delà de la bande', async () => {
    const { paquet: P } = await charger('peletier'), R = rubans(P, (x, y) => { const [u, v] = axe(x, y); return [v, u]; });
    const tirets = R.filter(r => tiret(r) && Math.abs((r.x0 + r.x1) / 2 - V0) < ECART).sort((a, b) => a.s0 - b.s0);
    // les passages piétons en retirent une part (4,5 m de chaque côté), jamais les deux tiers
    expect(tirets.length).toBeGreaterThan(L / PAS / 3); expect(tirets.length).toBeLessThanOrEqual(Math.floor(L / PAS) + 1);
    expect(tirets[0].s0).toBeGreaterThan(-MARGE - ECART); expect(tirets[tirets.length - 1].s1).toBeLessThan(L + MARGE + ECART);
    for (let i = 1; i < tirets.length; i++) expect(tirets[i].s0 - tirets[i - 1].s0).toBeGreaterThan(PAS - 0.05);
    const G = P.vie.garees.map(g => axe(g[0], g[1])).filter(([u, v]) => u > 0 && u < L && Math.abs(v) < st.gorge);
    expect(G.length).toBeGreaterThan(0);
    for (const [, v] of G) expect(v - DEMI_AUTO).toBeGreaterThan(V1);
  });

  it('chaque immeuble recalé (`etages`) a son front à la hauteur de ses étages', () => {
    const M = [];
    for (const [x0, y0, x1, y1, , , , maisons] of lire('rangees').rangees) {
      const l = Math.hypot(x1 - x0, y1 - y0);
      for (const [a, b, h] of maisons) M.push({ p: lieu(x0 + (x1 - x0) * (a + b) / 2 / l, y0 + (y1 - y0) * (a + b) / 2 / l), h });
    }
    expect(st.etages.length).toBeGreaterThan(0);
    for (const [x, y, n] of st.etages) {
      const m = M.map(q => ({ ...q, d: Math.hypot(q.p[0] - x, q.p[1] - y) })).sort((a, b) => a.d - b.d)[0];
      // le point de la fiche est pris 3 à 8 m derrière le milieu d'une façade ; 4,4 m de rez-de-chaussée, 3,1 m par étage
      expect(m.d, `${x}, ${y}`).toBeLessThan(8.5); expect(m.h, `${x}, ${y}`).toBeCloseTo(4.4 + 3.1 * (n - 1), 1);
    }
  });

  it('Notre-Dame-de-Lorette est dessinée au bout de la rue Laffitte, et l’enrobé va du cadre à son portail', async () => {
    const { paquet: P } = await charger('peletier'), [ex, ey, cap] = st.volumes[0].axe, [demi, long] = st.volumes[0].rue, k = cap * Math.PI / 180;
    // dans le repère de l'église : w le long de la nef depuis le portail, u en travers
    const eglise = (x, y) => [(x - ex) * Math.sin(k) - (y - ey) * Math.cos(k), (x - ex) * Math.cos(k) + (y - ey) * Math.sin(k)];
    let murs = 0, sol = 0, faite = 0;
    for (const m of P.mailles.filter(q => /^peletier-/.test(q.nom))) {
      const p = m.att.position.a;
      for (let i = 0; i < p.length; i += 3) {
        const [u, w] = eglise(p[i], -p[i + 2]), h = p[i + 1];
        if (Math.abs(u) < 20 && w > -1 && w < 64 && h > 10) { murs++; faite = Math.max(faite, h); }
        if (Math.abs(u) < demi + 0.1 && w > -long - 0.1 && w < 0.1 && h < -0.02 && h > -0.09) sol++;
      }
    }
    // faîte de la nef à 20 m, campanile au-dessus (`v_eglise_loin`) ; hors du cadre, rien d'autre n'est dessiné là ni sous le sol
    expect(murs).toBeGreaterThan(0); expect(faite).toBeGreaterThan(19.9); expect(sol).toBeGreaterThanOrEqual(4);
  });
});
