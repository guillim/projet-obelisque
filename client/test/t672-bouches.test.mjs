// T672 : bouche de la rue Vignon sur la rue Tronchet (docs/lieux/rues-liaison.md, « T672 ») : le même dessin, `vignon` fermé ou ouvert.
// Lit les paquets livrés et les fiches. Avec les paquets d'avant (tronchet v18, vignon v6) les trois cas qui lisent les paquets échouent.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const json = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const fiche = n => json(`../../tools/lieux/${n}/fiche.json`);
async function paquet(n) {
  const version = fiche(n).paquet.version, t = fs.readFileSync(new URL(`../public/zones/${n}-v${version}.txt`, import.meta.url), 'utf8');
  return lirePaquet(await decompresser(deBase64(t)), { nom: n, version }, t.length);
}
/** Centres [x, y du jeu, hauteur] des triangles de mur encore dessinés quand `voisin` est montré. */
function mursGardes(p, voisin) {
  const r = [];
  for (const m of p.mailles) {
    if (!/^(tronchet|vignon)-murs(-ombre)?$/.test(m.nom)) continue;
    const P = m.att.position.a, I = m.idx, nb = I.length / 3, cache = new Uint8Array(nb); let fin = nb;
    for (const [cle, n] of [...(m.coupes ?? [])].reverse()) { if (cle.startsWith(voisin)) cache.fill(1, fin - n, fin); fin -= n; }
    for (let t = 0; t < nb; t++) {
      if (cache[t]) continue;
      const s = k => (P[3 * I[3 * t] + k] + P[3 * I[3 * t + 1] + k] + P[3 * I[3 * t + 2] + k]) / 3;
      r.push([s(0), -s(2), s(1)]);
    }
  }
  return r;
}
const tronchet = fiche('tronchet'), fixes = tronchet.paquet.style.maisons_fixes[0][2];
// le front est de la rue Vignon tel que `tronchet` le dessine, du coin nord de la placette vers le sud
const front = json('../../tools/lieux/tronchet/rangees.json').rangees.find(g => Math.hypot(g[0] - 14.04, g[1] - 920.08) < 0.5);
const SEUIL = fixes[1][1], PAS = 3, LONG = 60;

describe('T672 : bouche de la rue Vignon', () => {
  it('le long du front de la placette, un mur et un seul : celui de tronchet au nord de la couture, celui de vignon au sud', async () => {
    const [x0, y0, x1, y1] = front, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    const tranches = async (n, voisin) => {
      const r = new Array(LONG / PAS).fill(0);
      for (const [x, y, h] of mursGardes(await paquet(n), voisin)) {
        const t = (x - x0) * ux + (y - y0) * uy, d = Math.abs((y - y0) * ux - (x - x0) * uy);
        if (d < 0.6 && h > 4.5 && h < 18 && t >= 0 && t < LONG) r[Math.floor(t / PAS)]++;
      }
      return r;
    };
    const T = await tranches('tronchet', 'vignon'), V = await tranches('vignon', 'tronchet');
    expect(SEUIL).toBeGreaterThan(30); expect(SEUIL).toBeLessThan(45);
    for (let i = 0; i < LONG / PAS; i++) {
      if ((i + 1) * PAS <= SEUIL) { expect(T[i], `tronchet, ${i * PAS} m`).toBeGreaterThan(0); expect(V[i], `vignon, ${i * PAS} m`).toBe(0); }
      else if (i * PAS >= SEUIL) { expect(V[i], `vignon, ${i * PAS} m`).toBeGreaterThan(0); expect(T[i], `tronchet, ${i * PAS} m`).toBe(0); }
      else expect(T[i] + V[i], `couture, ${i * PAS} m`).toBeGreaterThan(0);
    }
  });

  it('les devantures de tronchet restent quand vignon est montré ; seules partent les copies de celles de vignon, au sud de la couture (T711)', async () => {
    const p = await paquet('tronchet'), devantures = p.mailles.filter(m => m.nom.startsWith('tronchet-boutiques-'));
    expect(devantures.length).toBe(3);
    const [x0, y0, x1, y1] = front, couture = y0 + (y1 - y0) / Math.hypot(x1 - x0, y1 - y0) * SEUIL; let copies = 0;
    for (const m of devantures) {
      const P = m.att.position.a; let fin = m.idx.length / 3;
      for (const [cle, n] of [...(m.coupes ?? [])].reverse()) { if (cle.startsWith('vignon-vignon')) for (let k = 3 * (fin - n); k < 3 * fin; k++) { copies++; expect(-P[3 * m.idx[k] + 2], m.nom).toBeLessThan(couture); } fin -= n; }
    }
    expect(copies).toBeGreaterThan(0);
  });

  it('au sud de la couture, les maisons que tronchet montre vignon fermé sont celles de MAISONS', () => {
    const source = fs.readFileSync(new URL('../../tools/lieux/commun/boutiques_vignon.py', import.meta.url), 'utf8');
    const VE = [...source.slice(source.indexOf("'VE': ("), source.indexOf("'GE': (")).matchAll(/\((\d+), '([bpg])', (\d)\)/g)].map(q => [+q[1], q[2], +q[3]]);
    // 48,0 m sur le front de tronchet = s 207,58 le long de la rue Vignon (jointure des deux fronts de `vignon`) ; s décroît vers le sud
    const sud = fixes.filter(q => q[0] >= SEUIL);
    expect(sud.length).toBeGreaterThanOrEqual(4);
    for (const [a, b, haut, dessin] of sud) {
      const s = 207.58 + 48.0 - (a + b) / 2, [, code, etages] = VE.find(q => s < q[0]);
      expect(dessin, `dessin à ${a} m`).toBe('bpg'.indexOf(code));
      expect(haut, `corniche à ${a} m`).toBeCloseTo(4.3 + 3.1 * etages + 0.1, 1);
    }
  });

  it('vignon ne porte plus le matériau ni la texture du lot de platanes vidé', async () => {
    const p = await paquet('vignon');
    expect(p.inst.some(i => i.nom === 'platanes')).toBe(false);
    expect(p.mats.some(m => m.nom === 'z-platane')).toBe(false);
    expect(p.tex.some(t => t.nom === 'ecorce-platane')).toBe(false);
  });
});
