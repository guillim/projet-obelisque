// T655, étape 3 : les commerces de `maubeuge3` viennent de sa fiche (`style.boutiques`) : ceux des tableaux de `docs/lieux/commerces.md`
// (« Maubeuge nord » et la fin de `maubeuge2`), devant leur point du relevé, jamais sous leur vrai nom ; deux commerces ou deux maisons
// qui se touchent ne sont jamais pareils ; les trois fronts bas du nord-est du carrefour (B966) suivent la hauteur de l'IGN.
// Échoue sur la fiche et les rangées du paquet v2 (aucun commerce, maisons voisines au même dessin, trois fronts à 7,5 m).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cite, fauteLigne, MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const style = JSON.parse(lire('../../tools/lieux/maubeuge3/fiche.json')).paquet.style, B = style.boutiques ?? {};
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const bas = t => t.toLocaleLowerCase('fr').replace(/’/g, '\'');
// les clefs communes n'ont pas leur texte dans la fiche
const COMMUNES = { banque: 'Banque', pharmacie: 'Pharmacie', 'pharma-m3': 'Pharmacie' };
// un demi-étage du dessin des maisons : une hauteur ne s'approche pas plus du relevé
const DEMI_ETAGE = 1.55;
// le point du relevé est le milieu de l'immeuble : 8 m le long du mur en plus de la demi-devanture, 18 m en profondeur (immeubles d'angle)
const LONG = 8, FOND = 18;

/** Les murs du lieu, dans son repère : bout, longueur, direction, normale vers la rue, maisons. */
const MURS = JSON.parse(lire('../../tools/lieux/maubeuge3/rangees.json')).rangees.map(r => {
  const a = lieu(r[0], r[1]), b = lieu(r[2], r[3]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { a, L, t: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: [r[4] * c + r[5] * s, r[5] * c - r[4] * s], maisons: r[7], graine: r[6] };
});
/** Un point dans le repère d'un mur : abscisse le long du mur, écart vers la rue. */
const dansMur = (m, x, y) => [(x - m.a[0]) * m.t[0] + (y - m.a[1]) * m.t[1], (x - m.a[0]) * m.n[0] + (y - m.a[1]) * m.n[1]];
/** Le mur qui passe le plus près d'un point, et l'abscisse du point le long de ce mur. */
function murDe(x, y, tol) {
  let mieux = null;
  for (const m of MURS) { const [u, d] = dansMur(m, x, y); if (u > 0 && u < m.L && Math.abs(d) < tol && (!mieux || Math.abs(d) < Math.abs(mieux.d))) mieux = { m, u, d }; }
  return mieux;
}
/** Chaque commerce de la fiche sur son mur : { cle, nom, m, u0, u1 }. */
const POSES = (style.commerces ?? []).map(q => {
  const cle = q[q.length - 1], nom = B[cle]?.nom ?? COMMUNES[cle];
  if (q.length === 4) {
    const [g, y0, y1] = q, ym = (y0 + y1) / 2, xm = w => w.a[0] + w.t[0] * (ym - w.a[1]) / w.t[1];
    // comme `Boutiques.sur` : un front tourné vers l'axe, qui couvre le milieu du commerce ; ici le plus proche de l'axe
    const m = MURS.filter(w => w.n[0] * g < -0.9 && Math.min(w.a[1], w.a[1] + w.t[1] * w.L) < ym && ym < Math.max(w.a[1], w.a[1] + w.t[1] * w.L) && xm(w) * g > 0 && xm(w) * g < 32).sort((p, r) => xm(p) * g - xm(r) * g)[0];
    if (!m) return { cle, nom };
    const [u0, u1] = [(y0 - m.a[1]) / m.t[1], (y1 - m.a[1]) / m.t[1]].sort((p, r) => p - r);
    return { cle, nom, m, u0, u1 };
  }
  const [[x, y], l] = q, f = murDe(x, y, 2.0);
  return f ? { cle, nom, m: f.m, u0: f.u - l / 2, u1: f.u + l / 2 } : { cle, nom };
});

/** Les lignes des deux tableaux du relevé : { p (repère du lieu), reel, jeu, metier }. */
function tableau() {
  const md = lire('../../docs/lieux/commerces.md'), coupe = t => { const a = md.indexOf(t), b = md.indexOf('\n#', a + 1); return md.slice(a, b < 0 ? md.length : b); };
  return [coupe('## Maubeuge nord'), coupe('### `maubeuge2`')].flatMap(sec => sec.split('\n').filter(l => /^\| \d/.test(l)).map(l => l.split('|').slice(1, -1).map(t => t.trim()))).map(k => {
    const m = `${k[0]} ${k[1]}`.match(/\((\d+),\s*(\d+)\)/), [reel, jeu] = k.length > 4 ? [k[3], k[4]] : [k[2], k[3]];
    return m && { p: lieu(+m[1], +m[2]), reel, jeu: jeu.replace(MARQUE, ''), brut: jeu, metier: / \(métier\)$/.test(jeu) };
  }).filter(Boolean);
}

describe('T655 : commerces et façades de maubeuge3', () => {
  it('chaque commerce de la fiche tient sur un mur du lieu', () => {
    expect(POSES.length).toBeGreaterThan(35);
    for (const p of POSES) { expect(p.m, `mur de ${p.cle}`).toBeDefined(); expect(p.u0, p.cle).toBeGreaterThanOrEqual(0); expect(p.u1, p.cle).toBeLessThanOrEqual(p.m.L); }
  });

  it('chaque commerce posé porte un nom du jeu du relevé, devant son point', () => {
    const T = tableau(); expect(T.length).toBeGreaterThan(80);
    for (const p of POSES) {
      expect(p.nom, p.cle).toBeDefined();
      const pres = T.filter(l => bas(l.jeu) === bas(p.nom)).some(l => { const [u, d] = dansMur(p.m, ...l.p); return Math.abs(u - (p.u0 + p.u1) / 2) <= LONG + (p.u1 - p.u0) / 2 && Math.abs(d) <= FOND; });
      expect(pres, `${p.nom} (${p.cle})`).toBe(true);
    }
  });

  it('aucune marque sous son vrai nom dans la fiche, et chaque nom du jeu suit la règle de T722', () => {
    const texte = JSON.stringify(style), T = tableau(); let n = 0;
    for (const l of T) {
      // ni nom entre parenthèses (pas d'enseigne), ni nom trop court pour ne pas tomber sur un nombre ou une syllabe
      if (/^[(—]/.test(l.reel) || l.reel.length < 5 || (l.metier && bas(l.jeu) === bas(l.reel))) continue;
      n++; if (!/ \(réel\)$/.test(l.brut)) expect(cite(texte, l.reel), l.reel).toBe(false);
      expect(fauteLigne(l.reel, l.brut), `${l.reel} / ${l.brut}`).toBeNull();
    }
    expect(n).toBeGreaterThan(60);
  });

  it('deux commerces qui se touchent n’ont ni la même clef, ni le même métier sous le même bois', () => {
    let n = 0;
    for (const m of MURS) {
      const ici = POSES.filter(p => p.m === m).sort((p, q) => p.u0 - q.u0);
      for (let i = 1; i < ici.length; i++) {
        const p = ici[i - 1], q = ici[i];
        expect(q.u0, `${p.cle} et ${q.cle} se chevauchent`).toBeGreaterThanOrEqual(p.u1);
        if (q.u0 - p.u1 > 1.5) continue;
        n++; expect(p.cle, `${p.cle} deux fois de suite`).not.toBe(q.cle);
        if (B[p.cle] && B[q.cle]) expect(B[p.cle].metier + B[p.cle].c, `${p.cle}, ${q.cle}`).not.toBe(B[q.cle].metier + B[q.cle].c);
      }
    }
    expect(n).toBeGreaterThan(5);
  });

  it('deux maisons qui se touchent n’ont jamais le même dessin', () => {
    let n = 0;
    for (const m of MURS) for (let k = 1; k < m.maisons.length; k++) { n++; expect(m.maisons[k][3], `rangée ${m.graine}, maison ${k}`).not.toBe(m.maisons[k - 1][3]); }
    expect(n).toBeGreaterThan(20);
  });

  it('B966 : les trois fronts du nord-est du carrefour sont à moins d’un demi-étage des 23,3 m de l’IGN', () => {
    // milieu de chaque front (repère du lieu) ; hauteur à la gouttière de la BD TOPO lue derrière eux (`docs/lieux/maubeuge3.md`, étape 2)
    for (const [x, y] of [[35.7, 392.8], [33.85, 384.6], [38.9, 381.75]]) {
      const f = murDe(x, y, 3.0); expect(f, `mur de (${x}, ${y})`).not.toBeNull();
      const h = f.m.maisons.find(q => q[0] <= f.u && f.u <= q[1])[2];
      expect(Math.abs(h - 23.3), `(${x}, ${y}) : ${h} m`).toBeLessThanOrEqual(DEMI_ETAGE);
    }
  });
});
