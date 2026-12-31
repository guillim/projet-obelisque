// T653, étape 3 : les commerces de `maubeuge1` (fin de la rue Le Peletier, carrefour de Châteaudun, début de la rue de Maubeuge) viennent
// de sa fiche (`style.boutiques`) : ceux du tableau « Maubeuge sud » de `docs/lieux/commerces.md`, près de leur point du relevé, jamais
// sous leur vrai nom, chacun dans une seule maison ; devantures creusées, nom en avant du mur ; deux commerces ou deux maisons qui se
// touchent ne sont jamais pareils ; chaque nom propre du lieu a été cherché sur le web (marque ✓ du tableau).
// Échoue sur `maubeuge1` v2 (aucun commerce, maisons voisines au même dessin, noms sans marque).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { cite, fauteLigne, MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const style = JSON.parse(lire('../../tools/lieux/maubeuge1/fiche.json')).paquet.style, B = style.boutiques ?? {};
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const bas = t => t.toLocaleLowerCase('fr').replace(/’/g, '\'');
// la clef commune n'a pas son texte dans la fiche
const COMMUNES = { pharmacie: 'Pharmacie' };
// le point du relevé est dans l'immeuble, jusqu'à 8,4 m derrière la façade (n° 5) : 10 m au plus du milieu de la devanture
const PRES = 10;
// fin de l'aire le long de la rue (porte de `maubeuge2`) : au-delà, les commerces sont ceux du lieu suivant
const FIN = Math.max(...style.aire.map(q => q[3]));

/** Les murs du lieu, dans son repère : bouts, longueur, direction, normale vers la rue, maisons. */
const MURS = JSON.parse(lire('../../tools/lieux/maubeuge1/rangees.json')).rangees.map(r => {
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
  const [[x, y], l, cle] = q, nom = B[cle]?.nom ?? COMMUNES[cle], f = murDe(x, y, 0.5);
  return f ? { cle, nom, m: f.m, u0: f.u - l / 2, u1: f.u + l / 2, milieu: [x, y] } : { cle, nom };
});

/** Les lignes du tableau du relevé dans l'aire de ce lieu : { p (repère du lieu), reel, jeu, marque }. */
function tableau() {
  const md = lire('../../docs/lieux/commerces.md'), sec = md.slice(md.indexOf('### `maubeuge1`')), fin = sec.indexOf('\n#', 5);
  return (fin < 0 ? sec : sec.slice(0, fin)).split('\n').filter(l => /^\| \d/.test(l) && !/doublon/.test(l)).map(l => l.split('|').slice(1, -1).map(t => t.trim())).map(([pos, , reel, jeu]) => {
    const m = pos.match(/\((\d+),\s*(\d+)\)/), marque = jeu.match(MARQUE)?.[1] ?? '';
    return m && { p: lieu(+m[1], +m[2]), reel: reel.replace(/[()]/g, ''), jeu: jeu.replace(MARQUE, ''), brut: jeu, marque };
  // le kiosque est un édicule de la place, pas une devanture
  }).filter(l => l && l.p[1] < FIN && l.jeu !== 'Kiosque');
}

describe('T653 : commerces du début de la rue de Maubeuge', () => {
  it('chaque commerce de la fiche tient sur un mur du lieu, dans une seule maison', () => {
    expect(POSES.length).toBeGreaterThan(40);
    for (const p of POSES) {
      expect(p.m, `mur de ${p.cle}`).toBeDefined();
      expect(p.m.maisons.some(q => q[0] - 0.06 <= p.u0 && p.u1 <= q[1] + 0.06), `${p.cle} à cheval sur deux maisons`).toBe(true);
    }
  });

  it('chaque commerce du relevé dans l’aire est posé près de son point, sous son nom du jeu', () => {
    const T = tableau(); expect(T.length).toBeGreaterThan(40);
    for (const l of T) expect(POSES.some(p => p.nom && p.milieu && bas(p.nom) === bas(l.jeu) && Math.hypot(p.milieu[0] - l.p[0], p.milieu[1] - l.p[1]) <= PRES), l.jeu).toBe(true);
  });

  it('chaque nom propre du lieu porte sa marque (cherché, repris, réel) ; aucune marque sous son vrai nom, règle de T722', () => {
    const texte = JSON.stringify(style), T = tableau(); expect(T.length).toBeGreaterThan(40);
    for (const l of T) {
      expect(l.marque, `${l.jeu} : pas cherché`).not.toBe('');
      // un nom de métier (« Serrurerie ») est le même des deux côtés : rien à cacher
      if (l.marque === '(métier)' && bas(l.jeu) === bas(l.reel)) continue;
      if (l.marque !== '(réel)') expect(cite(texte, l.reel), l.reel).toBe(false);
      expect(fauteLigne(l.reel, l.brut), `${l.reel} / ${l.brut}`).toBeNull();
    }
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
    expect(n).toBeGreaterThan(12);
  });

  it('deux maisons qui se touchent n’ont jamais le même dessin', () => {
    let n = 0;
    for (const m of MURS) for (let k = 1; k < m.maisons.length; k++) { n++; expect(m.maisons[k][3], `rangée ${m.graine}, maison ${k}`).not.toBe(m.maisons[k - 1][3]); }
    expect(n).toBeGreaterThan(40);
  });

  it('chaque devanture est creusée de 0,3 m au moins derrière le mur, et son nom est en avant du mur', async () => {
    const { paquet: P } = await charger('maubeuge1'), V = [];
    for (const m of P.mailles.filter(q => /-boutiques-(ombre|soleil)$/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }
    expect(V.length).toBeGreaterThan(1000); expect(POSES.length).toBeGreaterThan(40);
    for (const p of POSES) {
      // les sommets de la devanture : entre ses deux bouts, à moins de 1,6 m du mur (la plus profonde fait 1,3 m ; au-delà, c’est le mur d’un angle voisin)
      const ici = V.map(v => [...dansMur(p.m, v[0], v[1]), v[2]]).filter(v => v[0] > p.u0 + 0.1 && v[0] < p.u1 - 0.1 && Math.abs(v[1]) < 1.6);
      const fond = Math.max(...ici.filter(v => v[0] > p.u0 + 0.3 && v[0] < p.u1 - 0.3 && v[2] < 3.0).map(v => -v[1]));
      expect(fond, `fond de ${p.cle}`).toBeGreaterThanOrEqual(0.3); expect(fond, `fond de ${p.cle}`).toBeLessThan(1.5);
      expect(ici.filter(v => v[2] > 2.6 && v[2] < 3.85 && v[1] > 0.1).length, `nom de ${p.cle}`).toBeGreaterThanOrEqual(4);
    }
  }, 30000);
});
