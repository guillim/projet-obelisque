// T381 : ce qu'un lieu doit déclarer pour s'ouvrir derrière un autre (docs/domaines/zones.md, « Chained zones »). Lu par la règle
// `catalogue` du contrôle des lieux et par zones-chaine.test.mjs.
import { boiteAire, CARREFOUR_MAX, CHARGES_MAX, deBiais, LOIN_M, PLACE, sansMurs, VUE_M } from '@shared/zones';

/** Distance entre deux portes d'une même zone au-delà de laquelle l'une part sans qu'on le voie quand l'autre charge (VUE_M +
 *  REGLES.PRES). Plus près, elles doivent se cacher l'une à l'autre, à SEPAREES m au moins (sinon aucune des deux zones ne cède). */
export const ENTRE_PORTES = 210, SEPAREES = 70;
/** Vrai si un joueur à la porte de a voit celle de b (celle-ci sur 8 m de part et d'autre), les bords des aires étant des murs ; comme le
 *  moteur (T608), rien n'est en vue à VUE_M ou plus. */
export function enVue(zones, a, b) {
  const px = a.x - a.nx * 1.5, py = a.y - a.ny * 1.5; if (deBiais(px, py, b)) return false;
  return [0, 8, -8].some(k => { const dx = b.x - b.ny * k - px, dy = b.y + b.nx * k - py, n = Math.ceil(Math.hypot(dx, dy) / 2); if (Math.hypot(dx, dy) >= VUE_M) return false;
    for (let i = 1; i < n; i++) if (!zones.some(z => dans(z, px + dx * i / n, py + dy * i / n, 0))) return false; return true; });
}
/** T725 : `boiteAire` gardée par boîte (le contrôle la demandait des millions de fois : 98 % de lieu.test.mjs). Les cinq nombres sont relus à
 *  chaque fois : un essai peut abîmer une boîte sur place. */
const BOITES = new WeakMap();
const boite = b => { const g = BOITES.get(b); if (g && g.x === b[0] && g.y === b[1] && g.w === b[2] && g.h === b[3] && g.a === b[4]) return g.b;
  const n = { x: b[0], y: b[1], w: b[2], h: b[3], a: b[4], b: boiteAire(b) }; BOITES.set(b, n); return n.b; };
const dans = (z, x, y, m = 1) => z.aire.some(q => { const b = boite(q), dx = x - b.x, dy = y - b.y, c = b.ca ?? 1, s = b.sa ?? 0; return Math.abs(dx * c + dy * s) <= b.hw - m && Math.abs(dy * c - dx * s) <= b.hh - m; });
/** Les liens (T500) d'un catalogue : { a, b, x, y, nx, ny }, de la zone `a` vers la zone `b`, qui le déclare. */
export const liens = zones => zones.flatMap(b => (b.liens ?? []).map(l => ({ ...l, a: zones.find(z => z.nom === l.avec), b })));
/** Deux boîtes d'aire ont-elles un point commun (à 2 m près, par points) ? */
const recouvre = (z, q) => q.aire.some(([x, y, hw, hh, a = 0]) => {
  // T725 : hors de portée de toutes les boîtes de z (cercles autour des boîtes), aucun point à essayer
  if (!z.aire.some(b => Math.hypot(b[0] - x, b[1] - y) <= Math.hypot(b[2], b[3]) + Math.hypot(hw, hh) + 1)) return false;
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), n = Math.ceil(hw), m = Math.ceil(hh);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = hw * (2 * i / n - 1), v = hh * (2 * j / m - 1); if (dans(z, x + u * c - v * s, y + u * s + v * c, 0)) return true; } return false; });
/** T582 : ce qu'un carrefour (sa zone et les CHARGES_MAX - 1 voisines gardées) dessine au plus, somme des pires endroits de chaque paquet
 *  (bornes prudentes : la vue n'en voit jamais autant). Restent 20 appels et 110 000 triangles de la vue pour les gens, les voitures et le
 *  ciel. T608 : 92 Mio de textures (88 avant), la borne écrite dans rues-liaison.md, pour les paquets réels. */
export const CARREFOUR = { appels: 130, triangles: 240_000, textures: 92 * 1024 * 1024 };
/** Ce que le paquet du lieu `cat` dessine quand les lieux `charges` sont montrés avec lui (la règle de `accorder` et `reglerAnnexes`,
 *  zones.ts) : ni ses barrières (enfoncées), ni ce qu'ils remplacent, ni son `repli` sous son parent, ni ses annexes vers eux. */
export function sousCarrefour(cat, paquet, charges) {
  const cache = new Set(charges.flatMap(z => z.remplace)), parent = charges.some(z => z.nom === cat.parent);
  const parties = new Set((paquet.annexes ?? []).filter(a => charges.some(z => z.nom === a.voisin)).map(a => a.cle));
  return { ...paquet, annexes: (paquet.annexes ?? []).filter(a => !parties.has(a.cle)), mailles: paquet.mailles.filter(m => m.modele || !(
    parties.has(m.annexe) || cache.has(`zone-${cat.nom}-${m.nom}`) || (parent && cat.repli?.includes(m.nom)) || m.nom === 'porte' || m.nom.startsWith('porte-')))
    .map(m => (m.otes ? { ...m, tri: m.tri - [...parties].reduce((n, c) => n + (m.otes[c] ?? 0), 0), otes: Object.fromEntries(Object.entries(m.otes).filter(([c]) => !parties.has(c))) } : m)) };
}
/** `mesures` : { nom: { appels, triangles, textures } }, les valeurs des règles `budget-*` des lieux du groupe. À quatre voisines, les trois
 *  plus chères de chaque mesure. */
export function defautsCarrefour(zone, mesures) {
  const voisines = (zone.carrefour ?? []).filter(n => mesures[n]), noms = [zone.nom, ...voisines].filter(n => mesures[n]);
  return Object.entries(CARREFOUR).flatMap(([cle, max]) => { const s = [...voisines].sort((a, b) => mesures[b][cle] - mesures[a][cle]).slice(0, CHARGES_MAX - 1).reduce((t, n) => t + mesures[n][cle], mesures[zone.nom]?.[cle] ?? 0);
    return s > max ? [`${zone.nom} : carrefour ${noms.join(', ')} : ${cle} ${Math.round(s)} au-delà de ${max}`] : []; });
}
/** T1241 : ce qui n'a de sens que pour un lieu relié ; un lieu sans rue n'en déclare rien (`verifier_chaine`, commun/fiches.py, garde la même liste). */
const RELIE = ['parent', 'liens', 'carrefour', 'repli', 'sansPlace', 'retourA', 'cedeA', 'prendA', 'rasante', 'aCote'];
/** T1241 : un lieu sans rue se tient seul : rien ne le relie, rien ne le touche, et son point de référence est dans son aire (la marche du
 *  contrôle, monde.mjs, part 3 m derrière). */
function defautsSansRue(z, zones, LIENS) {
  const faux = RELIE.filter(c => z[c] !== undefined).map(c => `lieu sans rue : ${c} à retirer`);
  if (z.fermeture !== 'aucune' || z.porte !== -2) faux.push('lieu sans rue : fermeture aucune et porte -2 attendues');
  if (Math.abs(Math.hypot(z.nx, z.ny) - 1) > 1e-4) faux.push('direction de porte non normée');
  if (!dans(z, z.x, z.y) || !dans(z, z.x - z.nx * 3, z.y - z.ny * 3)) faux.push("lieu sans rue : son point (x, y) et 3 m derrière doivent être dans son aire");
  if (recouvre(z, { aire: [[0, 0, PLACE.halfW, PLACE.halfH]] })) faux.push('lieu sans rue : son aire touche la place');
  for (const q of zones) if (q !== z) {
    if (q.parent === z.nom || LIENS.some(l => l.b === q && l.a === z)) faux.push(`lieu sans rue : ${q.nom} y a une porte`);
    if (recouvre(z, q) || recouvre(q, z)) faux.push(`lieu sans rue : son aire touche celle de ${q.nom}`);
  }
  return faux;
}
/** `garees(nom)` : vrai si le lieu a des voitures garées prenables. */
export function defautsChaine(zones, garees = () => false) {
  const faux = [], dire = (z, t) => faux.push(`${z.nom} : ${t}`), LIENS = liens(zones);
  const parente = z => zones.find(q => q.nom === z.parent), portesDe = z => [...LIENS.filter(l => l.a && (l.a === z || l.b === z)), ...zones.filter(q => q.parent !== undefined && (q === z || q.parent === z.nom))];
  /** T582 : deux portes d'une même paire, ou d'un même carrefour, n'ont pas à être loin : leurs lieux se chargent ensemble. */
  const bouts = d => (d.nom !== undefined && d.aire ? [d.nom, d.parent] : [d.a.nom, d.b.nom]);
  const ensemble = (d, q) => { const [a, b] = bouts(d), [c, e] = bouts(q);
    return (a === c && b === e) || (a === e && b === c) || zones.some(h => [[a, b], [c, e]].every(p => p.includes(h.nom) && h.carrefour?.includes(p[0] === h.nom ? p[1] : p[0]))); };
  /** La porte `d`, de la zone p vers la zone z. */
  const porte = (z, p, d) => {
    if (Math.abs(Math.hypot(d.nx, d.ny) - 1) > 1e-4) dire(z, 'direction de porte non normée');
    // une voiture (1 m de rayon) tient des deux côtés de la porte dans l'aire qu'elle quitte et dans celle où elle entre
    if (!dans(p, d.x - d.nx * 1.5, d.y - d.ny * 1.5)) dire(z, `porte hors de l'aire de ${p.nom}`);
    if (dans(p, d.x, d.y)) dire(z, `l'aire de ${p.nom} dépasse sa porte de plus d'un mètre : on y entrerait la barrière dressée`);
    if (!dans(z, d.x - d.nx * 1.5, d.y - d.ny * 1.5) || !dans(z, d.x + d.nx * 2, d.y + d.ny * 2)) dire(z, 'porte hors de son aire (3 m de recouvrement en deçà de la porte)');
  };
  const ecart = (z, d, q, nom) => { if (ensemble(d, q)) return; const e = Math.hypot(q.x - d.x, q.y - d.y);
    if (e < SEPAREES || (e < ENTRE_PORTES && (enVue(zones, d, q) || enVue(zones, q, d)))) dire(z, `porte à ${Math.round(e)} m de celle de ${nom} : ${ENTRE_PORTES} m, ou ${SEPAREES} m et cachées l'une à l'autre`); };
  zones.forEach((z, k) => {
    const c = z.carrefour ?? [];
    if (c.length > CARREFOUR_MAX) dire(z, `carrefour de ${c.length} voisines : ${CARREFOUR_MAX} au plus`);
    for (const n of c) { const q = zones.find(y => y.nom === n); if (q && !(q.parent === z.nom || z.parent === n || LIENS.some(l => l.a && ((l.a === z && l.b === q) || (l.a === q && l.b === z))))) dire(z, `carrefour : ${n} n'a pas de porte vers elle`); }
    if (sansMurs(z) && !z.repli?.length) dire(z, `sansPlace ${z.sansPlace} (${LOIN_M} ou plus : aucun mur) sans repli : la place et ${z.parent} partiraient sans rien à leur place`);
    if (z.sansRue) { for (const t of defautsSansRue(z, zones, LIENS)) dire(z, t); return; }
    if (z.fermeture === 'aucune') dire(z, 'fermeture aucune : seulement pour un lieu sans rue (sansRue)');
    if (z.parent === undefined) { if (z.fermeture === 'barriere') dire(z, 'fermeture barriere sans parent'); return; }
    const p = parente(z);
    if (!p || zones.indexOf(p) >= k) { dire(z, `parent ${z.parent} absent ou rangé après elle (rang)`); return; }
    if (z.fermeture !== 'barriere' || z.porte !== -2) dire(z, 'fermeture barriere et porte -2 attendues');
    if (z.proto < p.proto) dire(z, `proto ${z.proto} sous celui de ${p.nom} (${p.proto})`);
    // T494 : derrière un lieu à pied, une voiture ne vient pas du parent : il lui faut des voitures garées ou une autre porte carrossable (T500 : un lien aussi)
    if (p.pietons && !z.pietons && !garees(z.nom) && !zones.some(q => q.parent === z.nom && !q.pietons) && !LIENS.some(l => l.a && ((l.a === z && !l.b.pietons) || (l.b === z && !l.a.pietons)))) dire(z, `ouverte aux voitures derrière ${p.nom}, à pied, sans voiture garée ni autre porte carrossable`);
    porte(z, p, z);
    const autres = [...(p.parent === undefined ? [] : [p]), ...zones.filter(q => q !== z && q.parent === z.parent)];
    for (const q of autres) ecart(z, z, q, q.nom);
    let dite = z; while (dite && dite.sansPlace === undefined) dite = zones.find(q => q.nom === dite.parent);
    if (!dite) dire(z, 'sansPlace à déclarer : profondeur d\'où la place ne se voit plus');
  });
  // T500 : les liens. À la porte d'un lien, la place ne se voit d'aucun des deux côtés : elle ne peut pas y apparaître d'un pas à l'autre
  const sansPlaceA = (z, d) => { for (let q = z; q; q = parente(q)) if (q.sansPlace !== undefined && (q !== z || (d.x - q.x) * q.nx + (d.y - q.y) * q.ny > q.sansPlace + 5)) return true; return false; };
  LIENS.forEach((l, i) => {
    const { a, b } = l;
    if (!a) { dire(b, `lien vers ${l.avec}, absent du catalogue`); return; }
    if (a === b) { dire(b, 'lien vers elle-même'); return; }
    const avant = LIENS.filter((q, j) => j < i && ((q.a === a && q.b === b) || (q.a === b && q.b === a)));
    const deja = a.parent === b.nom || b.parent === a.nom || avant.some(q => !q.nom);
    if (l.nom === undefined ? deja || avant.length : avant.some(q => q.nom === l.nom)) { dire(b, `plus d'une porte avec ${a.nom} : la première sans \`nom\`, chacune des autres avec le sien`); return; }
    porte(b, a, l);
    for (const z of [a, b]) {
      for (const q of portesDe(z)) if (q !== l) ecart(b, l, q, q.aire ? q.nom : `${q.a.nom} et ${q.b.nom}`);
      if (!sansPlaceA(z, l)) dire(b, `sansPlace de ${z.nom} : la place doit être sortie du dessin à la porte du lien`);
      for (const q of zones) if (q !== z && !portesDe(z).some(d => (d.aire ? [d, parente(d)] : [d.a, d.b]).includes(q)) && recouvre(z, q)) dire(b, `les aires de ${z.nom} et de ${q.nom} se recouvrent sans porte : on y passerait`);
    }
  });
  return faux;
}
