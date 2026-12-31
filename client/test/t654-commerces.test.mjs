// T654, étape 3 : les commerces de `maubeuge2` viennent de sa fiche (`style.boutiques`) : ceux du relevé (`docs/lieux/commerces.md`,
// « Maubeuge sud »), près de leur point, jamais sous leur vrai nom ; devantures creusées, nom en avant du mur ; deux commerces qui se
// touchent ne sont jamais pareils ; le square de Maubeuge est une impasse à chaîne, voitures et pignon blanc. Échoue sur `maubeuge2` v2
// (aucun commerce, barrière de ville devant l'impasse).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { fauteLigne, MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const style = JSON.parse(lire('../../tools/lieux/maubeuge2/fiche.json')).paquet.style, B = style.boutiques ?? {}, AXE = style.profil.axe;
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const bas = t => t.toLocaleLowerCase('fr').replace(/’/g, '\'');
// s de l'axe à la porte du lieu, et à celle de `maubeuge3` moins les 3 m de recouvrement, qui sont à lui
const S_PORTE = 304.4, Y_FIN = 364;
// les clefs communes n'ont pas leur texte dans la fiche
const COMMUNES = { pharmacie: 'Pharmacie', ferme2: '(devanture sans enseigne)' };
const nomDe = cle => B[cle]?.nom ?? COMMUNES[B[cle]?.ens ?? cle];
/** Décalage de l'axe de la rue ([y, x]) : nul jusqu'au coude. */
function axe(y) {
  for (let i = 1; i < AXE.length; i++) if (y <= AXE[i][0] || i === AXE.length - 1) { const [y0, x0] = AXE[i - 1], [y1, x1] = AXE[i]; return x0 + (x1 - x0) * (Math.max(y0, y) - y0) / (y1 - y0); }
  return 0;
}

/** Les murs du lieu, dans son repère : bout, longueur, direction, normale vers la rue. */
const MURS = JSON.parse(lire('../../tools/lieux/maubeuge2/rangees.json')).rangees.map(r => {
  const a = lieu(r[0], r[1]), b = lieu(r[2], r[3]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { a, L, t: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: [r[4] * c + r[5] * s, r[5] * c - r[4] * s] };
});
/** Un point dans le repère d'un mur : abscisse le long du mur, écart vers la rue. */
const dansMur = (m, x, y) => [(x - m.a[0]) * m.t[0] + (y - m.a[1]) * m.t[1], (x - m.a[0]) * m.n[0] + (y - m.a[1]) * m.n[1]];
/** Chaque commerce de la fiche sur son mur : { cle, nom, m, u0, u1, milieu }. */
const POSES = (style.commerces ?? []).map(([[x, y], l, cle]) => {
  let f = null;
  for (const m of MURS) { const [u, d] = dansMur(m, x, y); if (u > 0 && u < m.L && Math.abs(d) < 2.0 && (!f || Math.abs(d) < Math.abs(f.d))) f = { m, u, d }; }
  return f ? { cle, nom: nomDe(cle), m: f.m, u0: f.u - l / 2, u1: f.u + l / 2, milieu: [x, y] } : { cle, nom: nomDe(cle) };
});
const SECTION = (() => { const md = lire('../../docs/lieux/commerces.md'), t = md.slice(md.indexOf('## Maubeuge sud')); return t.slice(0, t.indexOf('\n## ', 4) < 0 ? undefined : t.indexOf('\n## ', 4)); })();
const propre = t => t.replace(MARQUE, '').trim();
/** Les lignes du relevé le long de ce lieu : { p (repère du lieu), reel, jeu }. */
function tableau() {
  return SECTION.split('\n').map(l => l.match(/^\| \S+ \((\d+),\s*(\d+)\)[^|]*\|[^|]*\|([^|]*)\|([^|]*)\|/)).filter(Boolean)
    .map(m => ({ p: lieu(+m[1], +m[2]), reel: m[3].trim(), jeu: propre(m[4].trim()), brut: m[4].trim() })).filter(l => l.p[1] >= 0 && l.p[1] <= Y_FIN && Math.abs(l.p[0] - axe(l.p[1])) < 16);
}
/** Les commerces vus sur photo, placés par leur s : { y, pair, noms }. */
function vus() {
  return SECTION.split('\n').map(l => l.match(/^\| (-?\d+), (pair|impair|rue[^|]*?)\s*\|[^|]*\|[^|]*\|([^|]*)\|/)).filter(Boolean)
    .map(m => ({ y: +m[1] - S_PORTE, pair: m[2].trim() !== 'impair', noms: propre(m[3].trim()).split(', ').map(t => t.trim()) })).filter(l => l.y >= 0 && l.y <= Y_FIN);
}

describe('T654 : commerces de la rue de Maubeuge dans `maubeuge2`', () => {
  it('chaque commerce de la fiche tient sur un mur du lieu', () => {
    expect(POSES.length).toBeGreaterThan(40);
    for (const p of POSES) { expect(p.m, `mur de ${p.cle}`).toBeDefined(); expect(p.u0, p.cle).toBeGreaterThanOrEqual(0); expect(p.u1, p.cle).toBeLessThanOrEqual(p.m.L); expect(p.nom, `nom de ${p.cle}`).toBeTruthy(); }
  });

  it('chaque commerce du relevé est posé près de son point, sous son nom du jeu', () => {
    const T = tableau(); let n = 0;
    expect(T.length).toBeGreaterThan(30);
    // un bureau garde sa plaque : aucun commerce à poser
    for (const l of T.filter(q => q.jeu !== '(plaque discrète)')) {
      // le point du relevé est le milieu de l'immeuble
      n++; expect(POSES.some(p => p.milieu && bas(p.nom) === bas(l.jeu) && Math.hypot(p.milieu[0] - l.p[0], p.milieu[1] - l.p[1]) <= 8), `${l.jeu} (${l.p.map(v => v.toFixed(0))})`).toBe(true);
    }
    expect(n).toBeGreaterThan(30);
  });

  it('chaque commerce vu sur photo est posé de son côté, à 25 m au plus de son s', () => {
    // « Lunettes » est l'opticien du n° 15, avant la porte ; résidence et gymnase sont le rez-de-chaussée de l'immeuble récent
    const HORS = ['Lunettes', 'Résidence', 'Gymnase'], V = vus(); let n = 0;
    expect(V.length).toBeGreaterThanOrEqual(8);
    for (const l of V) for (const nom of l.noms.filter(t => !HORS.includes(t))) {
      n++; expect(POSES.some(p => p.milieu && bas(p.nom) === bas(nom) && Math.abs(p.milieu[1] - l.y) <= 25 && (p.milieu[0] > axe(p.milieu[1])) === l.pair), nom).toBe(true);
    }
    expect(n).toBeGreaterThanOrEqual(8);
    expect((style.recents ?? []).some(([, y]) => Math.abs(y - (395 - S_PORTE)) < 15), 'immeuble récent vers s 395').toBe(true);
  });

  it('aucune marque sous son vrai nom dans la fiche, et chaque nom du jeu suit la règle de T722', () => {
    const texte = bas(JSON.stringify(style)), T = tableau().filter(l => !/^[(—]/.test(l.reel)); expect(T.length).toBeGreaterThan(25);
    for (const l of T) {
      expect(fauteLigne(l.reel, l.brut), `${l.reel} / ${l.brut}`).toBeNull();
      if (/ \(réel\)$/.test(l.brut)) continue;
      expect(texte.includes(`"${bas(l.reel)}"`), l.reel).toBe(false);
      expect(POSES.some(p => bas(p.nom ?? '') === bas(l.reel)), l.reel).toBe(false);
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

  it('chaque devanture est creusée de 0,3 m au moins derrière le mur, et son nom est en avant du mur', async () => {
    const { paquet: P } = await charger('maubeuge2'), V = [];
    for (const m of P.mailles.filter(q => /-boutiques-(ombre|soleil)$/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }
    expect(V.length).toBeGreaterThan(1000);
    for (const p of POSES) {
      // les sommets de la devanture : entre ses deux bouts, à moins de 1,6 m du mur (la plus profonde fait 1,3 m)
      const ici = V.map(v => [...dansMur(p.m, v[0], v[1]), v[2]]).filter(v => v[0] > p.u0 + 0.1 && v[0] < p.u1 - 0.1 && Math.abs(v[1]) < 1.6);
      const fond = Math.max(...ici.filter(v => v[2] < 3.0).map(v => -v[1]));
      expect(fond, `fond de ${p.cle}`).toBeGreaterThanOrEqual(0.3); expect(fond, `fond de ${p.cle}`).toBeLessThan(1.5);
      if (p.cle !== 'ferme2') expect(ici.filter(v => v[2] > 2.6 && v[2] < 3.85 && v[1] > 0.1).length, `nom de ${p.cle}`).toBeGreaterThanOrEqual(4);
    }
  }, 30000);

  it('B971 : l’impasse du square de Maubeuge a sa chaîne, ses voitures et son pignon blanc', async () => {
    const [cx, cy, demi] = (style.chaines ?? [[]])[0], I = (style.pieces ?? []).find(q => q.genre === 'impasse');
    expect(cx, 'chaîne dans la fiche').toBeDefined(); expect(I, 'pièce `impasse`').toBeDefined(); expect(I.autos.length).toBeGreaterThanOrEqual(3);
    const { paquet: P } = await charger('maubeuge2'), V = [];
    // un seul solide bas tient toute la chaîne, là où la barrière de ville en posait un par travée
    const S = P.sim.solides.filter(q => q.tag === 'zone-borne').map(q => ({ p: lieu(q.x, q.y), l: Math.max(q.hw, q.hh) })).filter(q => Math.hypot(q.p[0] - cx, q.p[1] - cy) < 3);
    expect(S.length, 'solide de la chaîne').toBe(1); expect(S[0].l).toBeGreaterThan(demi - 2); expect(S[0].l).toBeLessThanOrEqual(demi);
    for (const m of P.mailles.filter(q => /-mobilier\d*$/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }
    // le toit de chaque voiture, à 1,46 m ; le haut du pignon, entre ses deux bouts
    for (const [x, y] of I.autos) expect(V.filter(v => Math.hypot(v[0] - x, v[1] - y) < 1.2 && Math.abs(v[2] - 1.46) < 0.02).length, `voiture (${x}, ${y})`).toBeGreaterThanOrEqual(4);
    const { a, b, haut } = I.pignon, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const G = V.filter(v => Math.abs(v[2] - haut) < 0.02 && Math.abs((v[0] - a[0]) * (b[1] - a[1]) - (v[1] - a[1]) * (b[0] - a[0])) / L < 0.1);
    expect(G.length, 'haut du pignon').toBeGreaterThanOrEqual(2); expect(haut).toBeGreaterThan(15);
  }, 30000);
});
