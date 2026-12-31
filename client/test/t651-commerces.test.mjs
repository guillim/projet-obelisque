// T651, étape 3 : les commerces de la rue La Fayette viennent de la fiche du lieu (`style.boutiques`, `tools/lieux/commun/commerces_fiche.py`) :
// ceux du tableau de `docs/lieux/commerces.md`, à leur place, jamais sous leur vrai nom ; devantures creusées, nom en avant du mur ;
// deux commerces ou deux maisons qui se touchent ne sont jamais pareils. Échoue sur `fayette` v2 (aucun commerce, maisons voisines au même dessin).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { cite, fauteLigne, MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const style = JSON.parse(lire('../../tools/lieux/fayette/fiche.json')).paquet.style, B = style.boutiques ?? {}, FIN = 311;
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const bas = t => t.toLocaleLowerCase('fr');
// les clefs communes n'ont pas leur texte dans la fiche
const COMMUNES = { pharmacie: 'Pharmacie', ferme2: 'rideau baissé' };
const POSES = (style.commerces ?? []).filter(q => q.length === 4).map(([g, a, b, cle]) => ({ g, a, b, cle, nom: B[cle]?.nom ?? COMMUNES[cle] })).sort((p, q) => p.g - q.g || p.a - q.a);

// T651, étape 5 : les fronts du carrefour restent à `opera` (docs/lieux/fayette.md) ; ses commerces de l'est (`commerces_est`, au repère du boulevard, celui
// de `haussmann`) sont ramenés ici au repère de la rue. Leurs noms sont ceux de `boutiques_est.py` ; son local à louer est le « rideau baissé » du relevé.
const OP = JSON.parse(lire('../../tools/lieux/opera/fiche.json')).paquet.style, BD = JSON.parse(lire('../../tools/lieux/haussmann/fiche.json')).paquet.style.repere, AB = BD[2] * Math.PI / 180;
const NOMS_OP = Object.fromEntries([...lire('../../tools/lieux/commun/boutiques_est.py').matchAll(/'([\w-]+)': E\((['"])(.+?)\2/g)].map(m => [m[1], m[3]]));
const POSES_OP = (OP.commerces_est ?? []).filter(q => Array.isArray(q[0])).map(([[x, u], w, cle]) => {
  const [t, m] = lieu(BD[0] + u * Math.cos(AB) + x * Math.sin(AB), BD[1] + u * Math.sin(AB) - x * Math.cos(AB));
  return { g: Math.sign(t), t, a: m - w / 2, b: m + w / 2, cle, nom: NOMS_OP[cle] ?? (cle === 'a-louer' ? COMMUNES.ferme2 : undefined) };
}).filter(p => p.b > 0 && Math.abs(p.t) < 20);
/** Commerces du relevé posés nulle part : l'essai échoue dès que l'un d'eux manque (T710 : les deux derniers, à 83 et 92 m, sont sur le premier immeuble de `fayette`). */
const NON_POSES = [];

/** Les lignes du tableau du relevé pour ce lieu : { s0, s1, liste, cote, reels, jeux }. */
function tableau() {
  const md = lire('../../docs/lieux/commerces.md'), sec = md.slice(md.indexOf('## La Fayette et Le Peletier')).split('\n## ')[0];
  return sec.split('\n').filter(l => /^\| \d/.test(l)).map(l => l.split('|').slice(1, -1).map(t => t.trim())).map(([pos, , , reel, jeu]) => {
    const m = pos.match(/^(\d+)(?:\s*([-,])\s*(\d+))?\s*([GD])?/), s0 = +m[1], s1 = m[3] ? +m[3] : s0;
    return { s0, s1, liste: m[2] === ',', cote: m[4] ? (m[4] === 'D' ? 1 : -1) : 0, reels: reel.split(' ; ').map(t => t.replace(/[()]/g, '').replace(/^ex /, '')), jeux: jeu.split(' ; ').map(t => t.replace(MARQUE, '')), bruts: jeu.split(' ; ') };
  }).filter(l => l.s0 > 0 && l.s0 < FIN);
}

describe('T651 : commerces de la rue La Fayette', () => {
  it('chaque commerce du relevé est posé dans un seul lieu, `fayette` ou `opera` (qui garde les fronts du carrefour), de son côté, à moins de 6 m de sa place, sous son nom du jeu', () => {
    const T = tableau(); expect(T.length).toBeGreaterThan(20); const manquent = [], chez = { fayette: [], opera: [] };
    for (const l of T) for (const n of l.jeux) for (const [u, v] of l.liste ? [[l.s0, l.s0], [l.s1, l.s1]] : [[l.s0, l.s1]]) {
      const la = P => P.filter(p => p.nom && bas(p.nom) === bas(n) && (!l.cote || p.g === l.cote) && p.a - 6 <= v && p.b + 6 >= u).length, f = la(POSES), o = la(POSES_OP);
      expect(f > 0 && o > 0, `${n}, s ${u} : posé dans les deux lieux`).toBe(false);
      if (f + o === 0) manquent.push(n); else chez[f ? 'fayette' : 'opera'].push(n);
    }
    expect(manquent).toEqual(NON_POSES); expect(chez.opera).toEqual(['H&N', 'rideau baissé']); expect(chez.fayette.length).toBeGreaterThan(20);
  });

  it('aucune marque sous son vrai nom dans la fiche ni dans l’outil, et chaque nom du jeu suit la règle de T722', () => {
    const textes = [JSON.stringify(style), lire('../../tools/lieux/commun/commerces_fiche.py')];
    for (const l of tableau()) {
      // un commerce sans nom propre (« Pharmacie ») : son vrai nom, souvent un mot courant, n'est cherché que comme enseigne entière
      l.reels.forEach((r, i) => { const b = l.bruts[i] ?? ''; if (!/ \(réel\)$/.test(b)) for (const t of textes) expect(/ \(métier\)$/.test(b) ? t.includes(`"${r}"`) : cite(t, r), r).toBe(false); });
      if (l.reels.length === l.jeux.length) l.reels.forEach((r, i) => expect(fauteLigne(r, l.bruts[i]), `${r} / ${l.bruts[i]}`).toBeNull());
    }
  });

  it('deux commerces qui se touchent n’ont ni la même clef, ni le même métier sous le même bois', () => {
    let n = 0;
    for (let i = 1; i < POSES.length; i++) {
      const p = POSES[i - 1], q = POSES[i];
      if (p.g !== q.g || q.a - p.b > 1.5) continue;
      n++; expect(q.a, `${p.cle} et ${q.cle} se chevauchent`).toBeGreaterThanOrEqual(p.b);
      expect(p.cle, `${p.cle} deux fois de suite à s ${q.a}`).not.toBe(q.cle);
      if (B[p.cle] && B[q.cle]) expect(B[p.cle].metier + B[p.cle].c, `${p.cle}, ${q.cle}`).not.toBe(B[q.cle].metier + B[q.cle].c);
    }
    expect(n).toBeGreaterThan(10);
  });

  it('deux maisons qui se touchent n’ont jamais le même dessin', () => {
    const R = JSON.parse(lire('../../tools/lieux/fayette/rangees.json')).rangees; let n = 0;
    for (const r of R) for (let k = 1; k < r[7].length; k++) { n++; expect(r[7][k][3], `rangée ${r[6]}, maison ${k}`).not.toBe(r[7][k - 1][3]); }
    expect(n).toBeGreaterThan(20);
  });

  it('chaque devanture est creusée de 0,3 m au moins derrière le mur, et son nom est en avant du mur', async () => {
    const { paquet: P } = await charger('fayette'), V = [];
    for (const m of P.mailles.filter(q => /-boutiques-(ombre|soleil)$/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }
    expect(POSES.length).toBeGreaterThan(25);
    // le mur de chaque commerce : la rangée du paquet qui longe la rue de son côté, à son abscisse
    const R = JSON.parse(lire('../../tools/lieux/fayette/rangees.json')).rangees.map(r => [lieu(r[0], r[1]), lieu(r[2], r[3])]).filter(([a, b]) => Math.abs(a[0] - b[0]) < 0.5);
    for (const p of POSES) {
      const m = (p.a + p.b) / 2, r = R.find(([a, b]) => a[0] * p.g > 0 && Math.min(a[1], b[1]) < m && m < Math.max(a[1], b[1])); expect(r, `mur de ${p.cle}`).toBeDefined();
      const MUR = Math.abs(r[0][0] + (r[1][0] - r[0][0]) * (m - r[0][1]) / (r[1][1] - r[0][1])), ici = V.filter(v => v[0] * p.g > 0 && v[1] > p.a + 0.3 && v[1] < p.b - 0.3), fond = Math.max(...ici.filter(v => v[2] < 3.0).map(v => v[0] * p.g - MUR));
      expect(fond, `fond de ${p.cle}, s ${p.a}`).toBeGreaterThanOrEqual(0.3); expect(fond, `fond de ${p.cle}, s ${p.a}`).toBeLessThan(1.5);
      if (p.nom && p.cle !== 'ferme2') expect(V.filter(v => v[0] * p.g > 0 && v[1] > p.a + 0.1 && v[1] < p.b - 0.1 && v[2] > 2.6 && v[2] < 3.85 && v[0] * p.g < MUR - 0.1).length, `nom de ${p.cle}, s ${p.a}`).toBeGreaterThanOrEqual(4);
    }
  }, 30000);
});
