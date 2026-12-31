// T995 : quelles devantures proches l'outil a posées tout seul (`auto` dans la fiche). Leur dehors est celui de la devanture simple, sauf entre les piles : les essais qui
// cherchent une enseigne, une corniche ou une photo dans une HD faite à la main n'y ont rien à lire ; `t995-pose-automatique.test.mjs` les tient.
import fs from 'node:fs';
export const fichePres = nom => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')).paquet.pres ?? [];
export const autos = nom => new Set(fichePres(nom).filter(p => p.auto).map(p => p.cle));
/** T1290 : les `auto` dont la devanture simple est la photo de leur salle, dans les lieux qui le demandent (`pres_coupe.autos`) : toutes, ou aucune. */
export const photographiees = z => { const f = JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${z.nom}/fiche.json`, import.meta.url), 'utf8')).paquet, a = autos(z.nom); return f.pres_coupe?.autos ? (z.pres ?? []).filter(p => a.has(p.cle)) : []; };
export const aLaMain = z => { const a = autos(z.nom); return (z.pres ?? []).filter(p => !a.has(p.cle)); };
/** T1230b (accord du propriétaire, 31 déc.) : une petite façade a moins de 4 m, d'un mur à l'autre, au relevé (`devantures.json`). Seules celles-là ont une borne à elles ; à 4 m et plus, rien ne change. */
export const PETITE = 4, largeur = v => Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]), petite = v => largeur(v) < PETITE;
/** Triangles qu'une boutique posée doit dépasser : 330 par mètre de façade. Ses piles prennent 0,20 m à chaque bout, quelle que soit sa largeur, et rien ne s'y garnit : 5 % d'une façade de 8 m, 12 % d'une de 3,30 m.
 *  Une petite façade compte donc les mêmes 330 par mètre entre ses piles. */
export const plancher = (v, demi) => 330 * (petite(v) ? v.piles[1] - v.piles[0] : 2 * demi);
/** Les paires de boutiques qui se copient, parmi celles d'une rue, d'un métier et d'une garniture : [{ cle, v }]. Une seule maison par garniture (deux façades d'une même maison sont une seule boutique).
 *  Petites façades : le hall d'hôtel n'y a pas la place de son salon, il ne lui reste que deux garnitures (mesuré, variantes 0 à 7). Deux maisons, pas trois, y ont la même si on ne peut pas les voir ensemble :
 *  à plus de deux fois `cache`, la distance où une pièce est ôtée. */
export function copies(l, cache) {
  const milieu = v => [(v.a[0] + v.b[0]) / 2, (v.a[1] + v.b[1]) / 2], loin = (v, w) => { const [p, q] = [milieu(v), milieu(w)]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 2 * cache; };
  const trop = new Set(l.map(e => e.v.boutique)).size > 2, r = [];
  l.forEach((e, i) => { for (const o of l.slice(0, i)) if (o.v.boutique !== e.v.boutique && (trop || !petite(o.v) || !petite(e.v) || !loin(o.v, e.v))) r.push(`${o.cle} et ${e.cle}`); });
  return r;
}
