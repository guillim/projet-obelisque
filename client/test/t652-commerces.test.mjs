// T652, étape 3 : les commerces de `peletier` (fin de la rue La Fayette, rue Le Peletier) viennent de sa fiche (`style.boutiques`) :
// ceux du tableau de `docs/lieux/commerces.md`, près de leur point du relevé, jamais sous leur vrai nom ; devantures creusées, nom en
// avant du mur ; deux commerces ou deux maisons qui se touchent ne sont jamais pareils ; les deux immeubles de B950 suivent la hauteur
// du relevé de l'IGN. Échoue sur `peletier` v2 (aucun commerce, maisons voisines au même dessin, deux fronts un étage trop bas).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { cite, fauteLigne, MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const style = JSON.parse(lire('../../tools/lieux/peletier/fiche.json')).paquet.style, B = style.boutiques ?? {}, DEBUT = 311;
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const bas = t => t.toLocaleLowerCase('fr').replace(/’/g, '\'');
// les clefs communes n'ont pas leur texte dans la fiche
const COMMUNES = { banque: 'Banque', ferme2: 'vide' };
// un demi-étage du dessin des maisons : une hauteur ne s'approche pas plus du relevé
const DEMI_ETAGE = 1.55;

/** Les murs du lieu, dans son repère : bouts, longueur, direction, normale vers la rue, maisons. */
const MURS = JSON.parse(lire('../../tools/lieux/peletier/rangees.json')).rangees.map(r => {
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
/** Chaque commerce de la fiche sur son mur : { cle, nom, m, u0, u1, milieu }. */
const POSES = (style.commerces ?? []).map(q => {
  const cle = q[q.length - 1], nom = B[cle]?.nom ?? COMMUNES[cle];
  if (q.length === 4) {
    const [g, y0, y1] = q, ym = (y0 + y1) / 2, m = MURS.find(w => Math.abs(w.t[0]) < 0.02 && w.a[0] * g > 0 && Math.abs(w.a[0]) < 32 && w.n[0] * g < -0.9 && Math.min(w.a[1], w.a[1] + w.t[1] * w.L) < ym && ym < Math.max(w.a[1], w.a[1] + w.t[1] * w.L));
    if (!m) return { cle, nom };
    const [u0, u1] = [dansMur(m, m.a[0], y0)[0], dansMur(m, m.a[0], y1)[0]].sort((p, r) => p - r);
    return { cle, nom, m, u0, u1, milieu: [m.a[0], ym] };
  }
  const [[x, y], l] = q, f = murDe(x, y, 2.0);
  return f ? { cle, nom, m: f.m, u0: f.u - l / 2, u1: f.u + l / 2, milieu: [x, y] } : { cle, nom };
});

/** Les lignes du tableau du relevé pour ce lieu : { s0, s1, p (repère du lieu), reels, jeux [{ nom, metier }] }. */
function tableau() {
  const md = lire('../../docs/lieux/commerces.md'), sec = md.slice(md.indexOf('## La Fayette et Le Peletier'));
  return sec.split('\n').filter(l => /^\| \d/.test(l)).map(l => l.split('|').slice(1, -1).map(t => t.trim())).map(([pos, , , reel, jeu]) => {
    const m = pos.match(/^(\d+)(?:-(\d+))?\s*[GD]?\s*\((\d+),\s*(\d+)/);
    return m && { s0: +m[1], s1: +(m[2] ?? m[1]), p: lieu(+m[3], +m[4]), reels: reel.split(' ; ').map(t => t.replace(/[()]/g, '').replace(/^ex /, '')), jeux: jeu.split(' ; ').map(t => ({ nom: t.replace(MARQUE, ''), brut: t, metier: / \(métier\)$/.test(t) })) };
  }).filter(l => l && l.s0 >= DEBUT);
}

describe('T652 : commerces de la rue La Fayette (fin) et de la rue Le Peletier', () => {
  it('chaque commerce de la fiche tient sur un mur du lieu', () => {
    expect(POSES.length).toBeGreaterThan(20);
    for (const p of POSES) { expect(p.m, `mur de ${p.cle}`).toBeDefined(); expect(p.u0, p.cle).toBeGreaterThanOrEqual(0); expect(p.u1, p.cle).toBeLessThanOrEqual(p.m.L); }
  });

  it('chaque commerce du relevé dans le cadre est posé près de son point, sous son nom du jeu', () => {
    const [x0, x1, y0, y1] = style.cadre, T = tableau().filter(l => l.p[0] > x0 && l.p[0] < x1 && l.p[1] > y0 && l.p[1] < y1); let n = 0;
    expect(T.length).toBeGreaterThan(15);
    // une administration garde sa plaque lisse : aucun commerce à poser
    // T653, étape 5 : passé la porte de `maubeuge1`, le mur et ses quatre commerces sont à ce lieu (`t653-raccord.test.mjs`)
    for (const l of T) for (const j of l.jeux.filter(q => q.nom !== 'plaque lisse' && !/copy-stop|billes en tête|goutu|kriss/i.test(q.nom))) {
      // le point du relevé est le milieu de l'immeuble : 8 m, plus la longueur que la ligne couvre
      n++; expect(POSES.some(p => p.nom && p.milieu && bas(p.nom) === bas(j.nom) && Math.hypot(p.milieu[0] - l.p[0], p.milieu[1] - l.p[1]) <= 8 + l.s1 - l.s0), `${j.nom}, s ${l.s0}`).toBe(true);
    }
    expect(n).toBeGreaterThan(20);
  });

  it('aucune marque sous son vrai nom dans la fiche, et chaque nom du jeu suit la règle de T722', () => {
    const texte = JSON.stringify(style), T = tableau(); expect(T.length).toBeGreaterThan(15);
    for (const l of T) l.reels.forEach((r, i) => {
      // un nom de métier (« Cordonnier ») est le même des deux côtés : rien à cacher
      const j = l.reels.length === l.jeux.length ? l.jeux[i] : null;
      if (j?.metier && bas(j.nom) === bas(r)) return;
      if (!/ \(réel\)$/.test(j?.brut ?? '')) expect(cite(texte, r), r).toBe(false);
      if (j) expect(fauteLigne(r, j.brut), `${r} / ${j.brut}`).toBeNull();
    });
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

  it('B950 : les deux immeubles relevés trop bas sont à moins d’un demi-étage de la hauteur de l’IGN', () => {
    // point dans l'immeuble (repère du lieu), hauteur à la gouttière de la BD TOPO (`docs/lieux/peletier.md`, étape 2)
    // T653, étape 5 : le second, (-93, 257, 19,0 m), est passé la porte de `maubeuge1`, qui le dessine à 19,9 m
    for (const [x, y, ign] of [[-15, 72, 25.0]]) {
      const f = murDe(x, y, 8.0); expect(f, `mur de (${x}, ${y})`).not.toBeNull();
      const h = f.m.maisons.find(q => q[0] <= f.u && f.u <= q[1])[2];
      expect(Math.abs(h - ign), `(${x}, ${y}) : ${h} m pour ${ign}`).toBeLessThanOrEqual(DEMI_ETAGE);
    }
  });

  it('chaque devanture est creusée de 0,3 m au moins derrière le mur, et son nom est en avant du mur', async () => {
    const { paquet: P } = await charger('peletier'), V = [];
    for (const m of P.mailles.filter(q => /-boutiques-(ombre|soleil)$/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }
    expect(V.length).toBeGreaterThan(1000);
    for (const p of POSES) {
      // les sommets de la devanture : entre ses deux bouts, à moins de 1,6 m du mur (la plus profonde fait 1,3 m ; au-delà, c’est le mur d’un angle voisin)
      const ici = V.map(v => [...dansMur(p.m, v[0], v[1]), v[2]]).filter(v => v[0] > p.u0 + 0.1 && v[0] < p.u1 - 0.1 && Math.abs(v[1]) < 1.6);
      const fond = Math.max(...ici.filter(v => v[0] > p.u0 + 0.3 && v[0] < p.u1 - 0.3 && v[2] < 3.0).map(v => -v[1]));
      expect(fond, `fond de ${p.cle}`).toBeGreaterThanOrEqual(0.3); expect(fond, `fond de ${p.cle}`).toBeLessThan(1.5);
      if (p.cle !== 'ferme2') expect(ici.filter(v => v[2] > 2.6 && v[2] < 3.85 && v[1] > 0.1).length, `nom de ${p.cle}`).toBeGreaterThanOrEqual(4);
    }
  }, 30000);
});
