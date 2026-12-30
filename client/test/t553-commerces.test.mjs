// T553, T557, T570 : les commerces de la rue Tronchet, de la rue du Havre, du boulevard Haussmann et de la place Saint-Augustin, lus dans le paquet du lieu, sa fiche et ses rangées ; sans eux (tronchet v9, havre v7, haussmann v13, augustin v7), aucun des quatre premiers essais ne passe.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { cite, faute, fauteLigne, lignes, marqueDe, marques, nu, marquesPeintes } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
/** Commerces sans enseigne : un rideau de fer baissé (T571 : les autres locaux vides annoncent leur ouverture). */
const MUETS = ['ferme2',
  // T696 : `trouville` est à cheval sur la porte x -1465 ; la coupe de T686 n'en garde que 4,2 m de devanture, sans enseigne : en jeu, une petite boutique sans nom (à réécrire, `champs-reste.md`)
  'trouville'];
/** Lieu : [commerces, dont ceux à enseigne]. */
const LIEUX = { tronchet: [50, 49], havre: [34, 34], haussmann: [25, 25], augustin: [36, 36], georgev: [42, 41] };
/** Un mur à commerces hors de `rangees.json`, repère du lieu [x0, y0, x1, y1] : le pied des maisons du grand magasin de l'est du boulevard. */
const AUSSI = { haussmann: [[-15.2, 207.3, -15.4, 296]] };
const FICHES = Object.fromEntries(Object.keys(LIEUX).map(nom => [nom, JSON.parse(lire(`tools/lieux/${nom}/fiche.json`)).paquet.style]));

/** B1455 : les façades qu'un numéro ajoute lui-même (sa table `LIGNES`), que la fiche ne connaît pas : sans elles, une affiche collée à la glace passait. Lues dans le texte des fichiers : GitHub n'a pas numpy. */
function ajoutees(nom) {
  const dir = new URL('../../tools/lieux/commun/numeros/', import.meta.url), r = [];
  for (const f of fs.readdirSync(dir).filter(q => q.endsWith('.py')).sort()) {
    const s = fs.readFileSync(new URL(f, dir), 'utf8'), lieu = /^LIEU = (.+)$/m.exec(s)?.[1] ?? '', table = /^LIGNES = \{[^]*?\}$/m.exec(s)?.[0]; if (!table || !lieu.includes(`'${nom}'`)) continue;
    const L = [...table.matchAll(/'([\w-]+)': dict\(place=\[\[(-?[\d.]+), (-?[\d.]+)\], ([\d.]+)\]/g)].map(m => [[+m[2], +m[3]], +m[4], m[1]]);
    if (L.length !== table.split('dict(').length - 1) throw Error(`${f} : une ligne de LIGNES n'est pas lue`);
    const siens = lieu.startsWith('{') ? new RegExp(`'${nom}': \\(([^)]*)\\)`).exec(lieu)[1] : null; r.push(...L.filter(q => !siens || siens.includes(`'${q[2]}'`)));
  }
  return r;
}

/** Les commerces d'un lieu, chacun dans le repère de son mur : `m` son milieu, `t` le long du mur, `n` vers la rue (repère du jeu), `l` sa longueur. */
function commerces(nom) {
  const st = FICHES[nom], [ox, oy, cap] = st.repere ?? [0, 0, 90], a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const jeu = (x, y) => [ox + x * c - y * s, oy + x * s + y * c], lieu = (x, y) => [(x - ox) * c + (y - oy) * s, (y - oy) * c - (x - ox) * s];
  const murs = JSON.parse(lire(`tools/lieux/${nom}/rangees.json`)).rangees.map(r => ({ a: r.slice(0, 2), b: r.slice(2, 4), n: r.slice(4, 6), A: lieu(...r.slice(0, 2)), B: lieu(...r.slice(2, 4)), N: [r[4] * c + r[5] * s, r[5] * c - r[4] * s] }));
  for (const [x0, y0, x1, y1] of AUSSI[nom] ?? []) murs.push({ a: jeu(x0, y0), b: jeu(x1, y1), n: [c, s], A: [x0, y0], B: [x1, y1], N: [1, 0] });
  // une ligne déjà dans la fiche y est seulement déplacée par son numéro : la sienne l'emporte
  const plus = ajoutees(nom); return [...st.commerces.filter(q => !plus.some(r => r.at(-1) === q.at(-1))), ...plus].map(q => {
    const cle = q.at(-1); let mur, p, l;
    if (q.length === 4) {
      const [g, y0, y1] = q, y = (y0 + y1) / 2, x = w => w.A[0] + (w.B[0] - w.A[0]) * (y - w.A[1]) / (w.B[1] - w.A[1]);
      mur = murs.filter(w => g * w.N[0] < -0.9 && Math.min(w.A[1], w.B[1]) < y && y < Math.max(w.A[1], w.B[1]) && g * x(w) > 0).sort((u, v) => Math.abs(x(u)) - Math.abs(x(v)))[0]; p = jeu(x(mur), y); l = y1 - y0;
    } else {
      p = jeu(...q[0]); l = q[1]; const d = w => Math.abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]), k = w => ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) ** 2;
      mur = murs.filter(w => d(w) < 2 && k(w) > 0 && k(w) < 1).sort((u, v) => d(u) - d(v))[0];
    }
    const L = Math.hypot(mur.b[0] - mur.a[0], mur.b[1] - mur.a[1]), t = [(mur.b[0] - mur.a[0]) / L, (mur.b[1] - mur.a[1]) / L], e = (p[0] - mur.a[0]) * mur.n[0] + (p[1] - mur.a[1]) * mur.n[1];
    return { cle, l, t, n: mur.n, m: [p[0] - mur.n[0] * e, p[1] - mur.n[1] * e], cote: q.length === 4 ? q[0] : 0, y: q[1] };
  });
}

/** Les rectangles d'un maillage (deux triangles à la suite, quatre sommets), avec leurs lectures de texture. */
function rectangles(m) {
  const p = m.att.position.a, u = m.att.uv?.a, r = [];
  for (let i = 0; i + 5 < m.idx.length; i += 3) {
    const a = m.idx[i], v = [0, 1, 2, 3].map(k => a + k);
    if (new Set(Array.from(m.idx.slice(i, i + 6))).size !== 4 || Math.max(...m.idx.slice(i, i + 6)) !== a + 3) continue;
    r.push({ m: m.nom, P: v.map(k => [p[3 * k], -p[3 * k + 2], p[3 * k + 1]]), U: u ? v.map(k => [u[2 * k], u[2 * k + 1]]) : [] }); i += 3;
  }
  return r;
}
const bornes = (Q, k) => [Math.min(...Q.map(q => q[k])), Math.max(...Q.map(q => q[k]))];
/** Les points dans le repère du mur : le long, vers la rue, hauteur. */
const mur = (c, Q) => Q.map(([x, y, z]) => [(x - c.m[0]) * c.t[0] + (y - c.m[1]) * c.t[1], (x - c.m[0]) * c.n[0] + (y - c.m[1]) * c.n[1], z]);
const du = (c, Q) => { const M = mur(c, Q), s = bornes(M, 0), d = bornes(M, 1); return d[0] > -3 && d[1] < 4 && s[0] > -c.l / 2 - 0.6 && s[1] < c.l / 2 + 0.6; };
const long = Q => Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]);

/** Un triangle opaque de `relief` coupe-t-il le segment A-B ? */
function coupe(relief, A, B) {
  const d = B.map((v, k) => v - A[k]);
  for (const m of relief) {
    const p = m.att.position.a;
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => { const v = m.idx[i + k]; return [p[3 * v], -p[3 * v + 2], p[3 * v + 1]]; });
      if ([0, 1].some(k => Math.min(a[k], b[k], c[k]) > Math.max(A[k], B[k]) || Math.max(a[k], b[k], c[k]) < Math.min(A[k], B[k]))) continue;
      const e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], D = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
      if (Math.abs(D) < 1e-9) continue;
      const s = A.map((v, k) => v - a[k]), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / D, q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / D, t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / D;
      if (u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1) return true;
    }
  }
  return false;
}

const triangles = m => { const p = m.att.position.a, r = []; for (let i = 0; i < m.idx.length; i += 3) r.push([0, 1, 2].map(k => { const v = m.idx[i + k]; return [p[3 * v], -p[3 * v + 2], p[3 * v + 1]]; })); return r; };

describe.each(Object.entries(LIEUX))('T553, T557, T570 : commerces du lieu %s', (nom, [nombre, avecNom]) => {
  let P, faces, moities, relief, verre; const COMMERCES = commerces(nom), NOMMES = COMMERCES.filter(c => !MUETS.includes(c.cle));
  /** Les noms d'un commerce : grands rectangles debout, à hauteur de bandeau, dont la lecture est plus longue que haute (le fond tiré à côté lit un texel) ;
   *  sur la façade ou devant elle : à 60 cm derrière la glace, un morceau de la photo du dedans (T758) a la même forme. */
  const noms = c => faces.filter(f => { const z = bornes(f.P, 2); return du(c, f.P) && bornes(mur(c, f.P), 1)[0] > -0.25 && z[0] > 2.2 && z[1] - z[0] > 0.3 && z[1] - z[0] < 0.75 && long(f.P) > 1.2 && Math.abs(f.U[1][0] - f.U[0][0]) * 1024 > 30 && Math.abs(mur(c, f.P)[1][0] - mur(c, f.P)[0][0]) > 0.99 * long(f.P); });
  beforeAll(async () => {
    P = (await charger(nom, false)).paquet;
    faces = P.mailles.filter(m => /-boutiques-(ombre|soleil)$/.test(m.nom)).flatMap(rectangles);
    // un fond peut n'avoir gardé que celle de ses deux moitiés qu'on voit (T570, caches.py)
    moities = P.mailles.filter(m => /-boutiques-(ombre|soleil)$/.test(m.nom)).flatMap(triangles);
    relief = P.mailles.filter(m => /-(mobilier\d?|volumes|boutiques-(ombre|soleil|relief))$/.test(m.nom));
    verre = P.mailles.filter(m => /^(\w+-boutiques|haussmann)-verre$/.test(m.nom)).flatMap(rectangles);
  });
  it('chaque commerce a son enseigne, entière entre ses piles, à l’endroit et sans étirement', () => {
    expect(COMMERCES.length).toBe(nombre); expect(NOMMES.length).toBe(avecNom);
    for (const c of NOMMES) {
      const N = noms(c); expect(N.length, c.cle).toBeGreaterThan(0);
      for (const { P: Q, U } of N) {
        const M = mur(c, Q), y = bornes(M, 0), tex = P.tex.find(t => t.nom === 'boutiques'); expect(y[0], c.cle).toBeGreaterThan(-c.l / 2 - 0.03); expect(y[1], c.cle).toBeLessThan(c.l / 2 + 0.03);
        // vu de la rue, le nom se lit de gauche à droite et de bas en haut
        const droite = [-c.n[1], c.n[0]]; expect((Q[1][0] - Q[0][0]) * droite[0] + (Q[1][1] - Q[0][1]) * droite[1], c.cle).toBeGreaterThan(0); expect(U[1][0] - U[0][0], c.cle).toBeGreaterThan(0); expect(U[3][1] - U[0][1], c.cle).toBeGreaterThan(0);
        const forme = long(Q) / (Q[3][2] - Q[0][2]), lue = (U[1][0] - U[0][0]) * tex.l / ((U[3][1] - U[0][1]) * tex.h); expect(Math.abs(forme / lue - 1), c.cle).toBeLessThan(0.2);
      }
    }
  });
  it('aucun store, drapeau ni corniche ne passe devant le nom, vu de 8 m à hauteur de caméra, à moins de 1,5 m du mur (témoin : une planche posée devant se voit)', () => {
    const cache = c => noms(c).reduce((n, { P: Q }) => { for (let k = 0.05; k < 1; k += 0.1) for (const z of [0.2, 0.5, 0.8]) { const B = [0, 1, 2].map(i => Q[0][i] + (Q[1][i] - Q[0][i]) * k + (Q[3][i] - Q[0][i]) * z), o = d => [B[0] + c.n[0] * d, B[1] + c.n[1] * d]; n += coupe(relief, [...o(1.52), B[2] + (2.4 - B[2]) * 1.5 / 8], [...o(0.02), B[2]]); } return n; }, 0);
    for (const c of NOMMES) expect(cache(c), c.cle).toBe(0);
    const c = NOMMES[0], [{ P: Q }] = noms(c), o = s => [0, 1].map(k => Q[0][k] + c.n[k] * 0.5 + c.t[k] * s); relief.push({ nom: 'planche', att: { position: { a: [[...o(-20), 0], [...o(20), 0], [...o(20), 9], [...o(-20), 9]].flatMap(([a, b, z]) => [a, z, -b]) } }, idx: [0, 1, 2, 0, 2, 3] });
    expect(cache(c)).toBeGreaterThan(0); relief.pop();
  });
  /** Le dedans d'un commerce, par tranches de 10 cm de sa largeur : combien ont une glace, et lesquelles n'ont pas derrière elle 1,50 m de fond d'un seul tenant.
   *  Le fond est à 50 cm au moins de la glace de la façade, ou collé à celle d'une porte en retrait ; il peut être rangé dans la maille des glaces (salle éclairée) et en morceaux (T962), ou uni, de teinte de sommet, donc dans la maille du mobilier (gare Saint-Lazare). */
  const sansFond = (c, T) => {
    const coupes = (L, s) => L.flatMap(M => { const z = []; M.forEach((a, k) => { const b = M[(k + 1) % M.length]; if ((a[0] - s) * (b[0] - s) < 0) { const q = (s - a[0]) / (b[0] - a[0]); z.push([a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]); } }); return z.length === 2 ? [[Math.max(z[0][0], z[1][0]), Math.min(z[0][1], z[1][1]), Math.max(z[0][1], z[1][1])]] : []; });
    const V = verre.filter(f => du(c, f.P)).map(f => mur(c, f.P)), F = T.map(t => mur(c, t)).filter(M => { const s = bornes(M, 0), d = bornes(M, 1); return d[1] < 0 && d[0] > -4 && d[1] - d[0] < 0.05 && s[1] > -c.l / 2 && s[0] < c.l / 2; }); let n = 0; const vides = [];
    for (let s = -c.l / 2 + 0.05; s < c.l / 2; s += 0.1) {
      const G = coupes(V, s).filter(x => x[2] - x[1] > 1.2); if (!G.length) continue; n++;
      const d = Math.max(...G.map(x => x[0])); const recul = d < -0.2 ? 0.005 : 0.5; let h = 0, bas = 0, haut = -1;
      for (const [, a, b] of coupes(F, s).filter(x => x[0] < d - recul).sort((x, y) => x[1] - y[1])) { if (a > haut + 0.03) bas = a; haut = Math.max(haut, b); h = Math.max(h, haut - bas); }
      if (h < 1.5) vides.push(+s.toFixed(2));
    }
    return { n, vides };
  };
  it('chaque commerce a une glace et, derrière elle, un fond de 50 cm au moins, sur toute la largeur (témoins : un fond coupé en deux, puis réduit à une lame, se voit)', () => {
    const T = [...moities, ...P.mailles.filter(m => /-(boutiques-verre|mobilier\d?)$/.test(m.nom)).flatMap(triangles)];
    for (const c of COMMERCES) { const { n, vides } = sansFond(c, T); expect(n, `glace de ${c.cle}`).toBeGreaterThan(5); expect(vides.length / n, `${c.cle} sans fond en ${vides.join(' ')}`).toBeLessThan(0.1); }
    const c = COMMERCES[0], dans = (t, a) => { const s = bornes(mur(c, t), 0); return !du(c, t) || s[1] < a; };
    for (const a of [0, -c.l / 2 + 0.3]) { const { n, vides } = sansFond(c, T.filter(t => dans(t, a))); expect(vides.length / n).toBeGreaterThan(0.3); }
  });
  it('deux voisins ne montrent jamais la même vitrine, et aucune matière de plus', () => {
    const vu = c => { const r = new Set(); for (const m of P.mailles.filter(k => /-boutiques-(ombre|soleil)$/.test(k.nom))) { const p = m.att.position.a, u = m.att.uv.a; for (let v = 0; v < p.length / 3; v++) { const [[s, d, z]] = mur(c, [[p[3 * v], -p[3 * v + 2], p[3 * v + 1]]]); if (Math.abs(s) < c.l / 2 && d > -3 && d < 0.05 && z < 3.2) r.add(`${u[2 * v].toFixed(3)} ${u[2 * v + 1].toFixed(3)}`); } } return r; };
    // voisins : sur le même mur, moins de 12 m entre leurs bouts ; une maison à cheval sur un angle (`frenac`, `frenac2`) peut se répéter
    const S = COMMERCES.map(vu); let paires = 0;
    COMMERCES.forEach((a, i) => COMMERCES.forEach((b, j) => { if (j <= i || a.cle.replace(/\d$/, '') === b.cle.replace(/\d$/, '') || a.n[0] * b.n[0] + a.n[1] * b.n[1] < 0.99 || Math.abs(mur(a, [[...b.m, 0]])[0][1]) > 1 || Math.hypot(a.m[0] - b.m[0], a.m[1] - b.m[1]) - (a.l + b.l) / 2 > 12) return; paires++; expect(S[i].size, a.cle).toBeGreaterThan(3); const neuf = [...S[j]].filter(k => !S[i].has(k)).length; expect(neuf / S[j].size, `${a.cle} / ${b.cle}`).toBeGreaterThan(0.2); }));
    expect(paires).toBeGreaterThan(nombre / 2);
    for (const m of P.mats.filter(k => /boutique|vitrine/.test(k.nom))) expect(['t38-vitres', 'nappe-eau']).toContain(m.base);
  });
});

describe('T722 : les noms', () => {
  const M = marques(), L = lignes();
  it('chaque marque de la table unique est à une ou deux lettres du vrai nom, ou un jeu de mots accepté ; deux marques ne partagent pas un nom', () => {
    expect(M.length).toBeGreaterThan(300); expect(M.filter(m => faute(m)).map(m => `${m.vrai} / ${m.jeu} : ${faute(m)}`)).toEqual([]);
    // les jeux de mots plus éloignés : choisis par le propriétaire, liste fermée
    expect(M.filter(m => m.pun).map(m => m.jeu)).toEqual(['Carrouf City', 'Carrouf Market', 'Carrouf Express', 'Leroy Mage']);
    const jeux = M.map(m => nu(m.jeu)), vrais = new Set(M.map(m => nu(m.vrai))); expect(jeux.filter((j, i) => jeux.indexOf(j) !== i)).toEqual([]); expect(M.filter(m => vrais.has(nu(m.jeu))).map(m => m.jeu)).toEqual([]);
    // les noms fixés par le propriétaire (28 déc.)
    for (const [v, j] of [['Decathlon', 'Décathlan'], ['Burger King', 'Burger Kinq'], ['Quick', 'Quik'], ['Orange', 'Oranje']]) expect(marqueDe(v).jeu).toBe(j);
  });
  it('dans tous les tableaux : une marque porte le nom de la table, un petit indépendant son vrai nom, le reste un nom inventé', () => {
    expect(L.length).toBeGreaterThan(900); expect(L.filter(l => / \(réel\)$/.test(l.jeu)).length).toBeGreaterThan(300);
    expect(L.map(l => [l, fauteLigne(l.vrai, l.jeu, l.ligne)]).filter(([, f]) => f).map(([l, f]) => `${l.fichier} : ${l.vrai} / ${l.jeu} : ${f}`)).toEqual([]);
  });
  it('la règle refuse un nom identique, trop éloigné, un second nom pour la même marque, une marque sous son vrai nom', () => {
    expect(faute({ vrai: 'Fnac', jeu: 'FNAC' })).not.toBeNull(); expect(faute({ vrai: 'Fnac', jeu: 'Frénacle' })).not.toBeNull(); expect(faute({ vrai: 'Fnac', jeu: 'Fnak' })).toBeNull();
    for (const [v, j] of [['Fnac', 'Frénac (repris)'], ['Fnac', 'Fnac (réel)'], ['Monoprix', 'Monoprune'], ['Café Madeleine', 'Café Madelaine'], ['Café Madeleine', 'Café Mirandole (réel)']]) expect(fauteLigne(v, j), `${v} / ${j}`).not.toBeNull();
    for (const [v, j] of [['Fnac', 'Fnak'], ['Fnac Café', 'Café Fnak (repris)'], ['Café Madeleine', 'Café Madeleine (réel)'], ['Café Madeleine', 'Café Mirandole']]) expect(fauteLigne(v, j), `${v} / ${j}`).toBeNull();
  });
  it('la règle refuse « (réel) » sur une ligne qui parle de chaîne, et une marque cachée parmi plusieurs noms', () => {
    expect(fauteLigne('Lavomatic Duval', 'Lavomatic Duval (réel)', '| 2 | pressing | Lavomatic Duval | Lavomatic Duval (réel) |')).toBeNull();
    for (const mot of ['chaîne', 'franchise', 'réseau']) expect(fauteLigne('Lavomatic Duval', 'Lavomatic Duval (réel)', `| 2 | pressing, ${mot} | Lavomatic Duval | Lavomatic Duval (réel) |`)).toMatch(/chaîne/);
    // un nom inventé peut se dire d'une chaîne : seule la marque « (réel) » est refusée
    expect(fauteLigne('Lavomatic Duval', 'Bulle et Fer', '| 2 | pressing, chaîne |')).toBeNull();
    expect(fauteLigne('Éphèse, ERA', 'Éphèse, ERA (réel)')).toMatch(/ÈRE/); expect(fauteLigne('ERA ; Éphèse', 'Éphèse')).toMatch(/ÈRE/); expect(fauteLigne('Éphèse', 'Éphèse (réel)') ?? fauteLigne('ERA', 'ÈRE')).toBeNull();
    // chaque ligne lue dans un document apporte sa ligne entière, sinon la règle ne verrait jamais le mot
    expect(L.filter(l => !l.ligne?.includes('|'))).toEqual([]);
  });
  it('le vrai nom d’une marque n’est écrit ni sur une enseigne, ni dans les outils, ni dans une fiche', () => {
    const dir = new URL('../../tools/lieux/commun/', import.meta.url), code = fs.readdirSync(dir).filter(f => f.endsWith('.py')).map(f => lire(`tools/lieux/commun/${f}`)).join('\n');
    const fiches = fs.readdirSync(new URL('../../tools/lieux/', import.meta.url), { withFileTypes: true }).filter(d => fs.existsSync(new URL(`../../tools/lieux/${d.name}/fiche.json`, import.meta.url))).map(d => lire(`tools/lieux/${d.name}/fiche.json`)).join('\n');
    // les mots courants (« Orange », « Paul ») ne sont cherchés que comme texte d'enseigne
    const enseignes = new Set([...[...code.matchAll(/\bE\((['"])(.+?)\1, /g)].map(m => m[2]), ...[...fiches.matchAll(/"nom": "(.+?)"/g)].map(m => m[1])].map(nu)); expect(enseignes.size).toBeGreaterThan(500);
    expect(cite('chez FAUCHON.', 'Fauchon')).toBe(true); expect(cite("L'Éclusette", "L'Écluse")).toBe(false);
    expect(M.filter(m => enseignes.has(nu(m.vrai))).map(m => m.vrai)).toEqual([]);
    expect(M.filter(m => m.vrai.length > 6 && (cite(code, m.vrai) || cite(fiches, m.vrai))).map(m => m.vrai)).toEqual([]);
  });
  it('T1041 : ni sur la devanture d’un numéro de rue (`numeros/`), où les lettres sont peintes une à une', () => {
    const dir = new URL('../../tools/lieux/commun/numeros/', import.meta.url), F = fs.readdirSync(dir).filter(f => /^[^_].*\.py$/.test(f)), source = f => fs.readFileSync(new URL(f, dir), 'utf8');
    expect(F.length).toBeGreaterThan(50); expect(F.flatMap(f => marquesPeintes(source(f), M).map(v => `${f} : ${v}`))).toEqual([]);
    // témoins : le vrai nom posé dans un vrai numéro, en capitales, seul ou parmi d'autres mots, puis un nom courant ; en documentation ou en clef, il passe
    const vrai = source(F[0]), long = M.find(m => m.vrai.length > 6).vrai, court = M.find(m => m.vrai === 'Orange').vrai, avec = ligne => marquesPeintes(`${vrai}\n${ligne}\n`, M);
    expect(avec(`ecrire(d, 0, 0, 20, '${long.toUpperCase()}', C)`)).toEqual([long]); expect(avec(`ecrire(d, 0, 0, 20, "AU ${long} DE PARIS", C)`)).toEqual([long]); expect(avec(`ecrire(d, 0, 0, 20, '${court.toUpperCase()}', C)`)).toEqual([court]);
    expect(avec(`"""Vu sur la rue : ${long}."""  # ${long}\nk = '${court.toLowerCase()}'`)).toEqual([]);
  });
});

it('T623 : aucun commerce de l’avenue ne récrit celui d’un autre lieu', () => {
  const dir = new URL('../../tools/lieux/commun/', import.meta.url), clefs = s => [...s.matchAll(/'([\w-]+)': (?:[EB]\(|\(None, dict|\(\()/g)].map(m => m[1]);
  const ici = new Set(clefs(lire('tools/lieux/commun/boutiques_avenue.py')));
  const autres = fs.readdirSync(dir).filter(f => /^(boutiques|enseignes|galerie).*\.py$/.test(f) && f !== 'boutiques_avenue.py').flatMap(f => clefs(lire('tools/lieux/commun/' + f)));
  expect(ici.size).toBeGreaterThan(30);
  expect(autres.filter(k => ici.has(k))).toEqual([]);
});
