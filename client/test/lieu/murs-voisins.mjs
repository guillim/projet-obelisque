// T715 : les murs d'un lieu restés debout dans la rue d'un autre. Un voisin ferme ses rues de côté, dessine ses fonds et sa vue lointaine là où
// personne n'allait ; quand un lieu s'ouvre à cet endroit, ce dessin barre la rue et on passe au travers. Rien ici ne dépend d'un lieu.
import fs from 'node:fs';
import { GARDE } from '../../src/zones/annexes';
import { ZONES, CARREFOURS, NIVEAU, porteEntre, boiteAire, cleAnnexe, nomPaquet, paquetAnnexe } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../../src/zones/paquet';

/** Un mur : dans un maillage de ce nom, dressé, plus large et plus haut qu'un meuble, à hauteur d'homme. */
const NOMS = /(^|-)(murs?|dos|repli|loin|fond)(-|$)/, DEBOUT = 0.35, LARGE = 0.6, HAUT = 1.8, BAS = 0.6, TETE = 2.0;
/** `BORD` : profondeur dans l'aire (m) à partir de laquelle un mur est dans la rue, pas à son bord ; `PAS` : écart des points sondés le long du mur. */
export const BORD = 0.6, PAS = 0.25;

const lire = async (cat, paq) => { const t = fs.readFileSync(new URL(`../../public/zones/${nomPaquet(paq)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), paq, t.length); };

/** Le lieu et ses annexes : ses solides, et ses murs avec ce qui les ôte (`voisin` : lieu dont l'ouverture les retire). */
export async function mursDe(cat) {
  const p = await lire(cat, cat), T = [];
  const verser = (m, voisin) => {
    if (m.modele || !NOMS.test(m.nom)) return;
    const P = m.att.position.a, I = m.idx, coupes = m.coupes ?? []; let k = 0;
    for (const [cle, n] of [['', I.length / 3 - coupes.reduce((s, c) => s + c[1], 0)], ...coupes]) {
      const parti = voisin ?? (cat.annexes ?? []).find(a => cle === cleAnnexe(a) || cle.startsWith(cleAnnexe(a) + '/'))?.voisin ?? (cle.endsWith(GARDE) ? cle.slice(0, -GARDE.length) : '');
      for (const fin = k + n; k < fin; k++) { const s = coupeHaute([0, 1, 2].map(j => { const i = 3 * I[3 * k + j]; return [P[i], -P[i + 2], P[i + 1]]; })); if (s) T.push({ nom: m.nom, voisin: parti, s }); }
    }
  };
  for (const m of p.mailles) verser(m);
  for (const a of cat.annexes ?? []) for (const m of (await lire(cat, paquetAnnexe(cat.nom, a))).mailles) verser(m, a.voisin);
  return { cat, murs: T, solides: p.sim.solides };
}
/** Le segment [x0, y0, x1, y1] qu'un triangle dressé fait au sol, pour sa part entre BAS et TETE ; null si ce n'est pas un mur. */
function coupeHaute(t) {
  const [a, b, c] = t, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
  if (!l || Math.abs(n[2]) / l > DEBOUT) return null;
  const z = t.map(q => q[2]); if (Math.min(...z) > TETE || Math.max(...z) < Math.max(TETE, HAUT)) return null;
  // la tranche du triangle entre BAS et TETE, projetée sur sa trace au sol
  const S = []; for (let i = 0; i < 3; i++) {
    const p = t[i], q = t[(i + 1) % 3]; if (p[2] >= BAS && p[2] <= TETE) S.push(p);
    for (const h of [BAS, TETE]) if ((p[2] - h) * (q[2] - h) < 0) { const f = (h - p[2]) / (q[2] - p[2]); S.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
  }
  let r = null, L = LARGE; for (const p of S) for (const q of S) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > L) { L = d; r = [p[0], p[1], q[0], q[1]]; } }
  return r;
}
const dans = (b, x, y, m) => { const dx = x - b.x, dy = y - b.y, c = b.ca ?? 1, s = b.sa ?? 0; return Math.abs(dx * c + dy * s) <= b.hw - m && Math.abs(dy * c - dx * s) <= b.hh - m; };
const plein = (s, x, y) => (s.r !== undefined ? Math.hypot(x - s.x, y - s.y) < s.r + 0.3 : dans(s, x, y, -0.3));

/** T1101 : quand le jeu dessine-t-il `a` et `v`, mon joueur dans `v` (zones.ts, `dessiner`) ? null : directement (porte commune, ou deux sorties
 *  de la place) ; sinon les carrefours qui les réunissent, eux-mêmes alors dessinés ; aucun : jamais ensemble. */
export function carrefoursEntre(a, v) {
  const i = ZONES.findIndex(z => z.nom === a), j = ZONES.findIndex(z => z.nom === v);
  if (porteEntre(i, j) >= 0 || (NIVEAU[i] === 1 && NIVEAU[j] === 1)) return null;
  return ZONES.filter((z, h) => [i, j].every(k => k === h || CARREFOURS[h].includes(k))).map(z => z.nom);
}

/** Ce qui reste des murs de `A` chez `V` quand le carrefour `H`, qui les fait dessiner ensemble, est montré lui aussi. */
export const resteAvec = (A, V, H) => mursDansLaRue({ ...A, murs: A.murs.filter(w => w.voisin !== H.cat.nom && !H.cat.remplace.includes(`zone-${A.cat.nom}-${w.nom}`) && !(A.cat.parent === H.cat.nom && A.cat.repli?.includes(w.nom))) }, V);

/** Murs du lieu `A` debout là où l'on marche dans le lieu `V` ouvert, les deux montrés : { maillage: { points, x: [min, max], y: [min, max] } }.
 *  Ce que le jeu ôte alors ne compte pas : pièces que `V` remplace, vue lointaine de `A` vers sa parente, bouts de `A` rendus à `V`. */
export function mursDansLaRue(A, V) {
  const B = V.cat.aire.map(boiteAire), r = {}, x0 = Math.min(...B.map(b => b.x - b.hw - b.hh)), x1 = Math.max(...B.map(b => b.x + b.hw + b.hh)), y0 = Math.min(...B.map(b => b.y - b.hw - b.hh)), y1 = Math.max(...B.map(b => b.y + b.hw + b.hh));
  for (const { nom, voisin, s } of A.murs) {
    if (voisin === V.cat.nom || Math.max(s[0], s[2]) < x0 || Math.min(s[0], s[2]) > x1 || Math.max(s[1], s[3]) < y0 || Math.min(s[1], s[3]) > y1) continue;
    if (V.cat.remplace.includes(`zone-${A.cat.nom}-${nom}`) || (A.cat.parent === V.cat.nom && A.cat.repli?.includes(nom))) continue;
    const n = Math.max(1, Math.round(Math.hypot(s[2] - s[0], s[3] - s[1]) / PAS));
    for (let i = 0; i <= n; i++) {
      const x = s[0] + (s[2] - s[0]) * i / n, y = s[1] + (s[3] - s[1]) * i / n;
      if (!B.some(b => dans(b, x, y, BORD)) || V.solides.some(q => plein(q, x, y)) || A.solides.some(q => plein(q, x, y))) continue;
      const e = r[nom] ??= { points: 0, x: [x, x], y: [y, y] }; e.points++;
      e.x = [Math.min(e.x[0], x), Math.max(e.x[1], x)]; e.y = [Math.min(e.y[0], y), Math.max(e.y[1], y)];
    }
  }
  return r;
}
