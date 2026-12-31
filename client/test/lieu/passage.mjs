// T720b : le passage d'un lieu à son voisin, lu du catalogue et des paquets, sans rien savoir du lieu (`npm run raccord`, docs/lieux/controle.md).
// Partagé avec t652-raccord (`enTravers`) et t711-poches (`pousser`, `libre`, `plageLibre`). Un point « [s, d] » est en mètres depuis la
// porte : s le long de sa normale (du premier lieu vers le second), d à droite.
import { staticGap, boxU, boxV } from '@shared/world';
import { boiteAire, desinscrire, empriseBoite, inscrire, PORTES, ZONES } from '@shared/zones';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { HORS_JEU, monter } from './monde.mjs';

/** Deux niveaux : sous (ou à) `barre` un défaut bloque, jusqu'à `avis` il se dit seulement. */
export const SEUILS = { largeur: { barre: 3.5, avis: 4.9 }, loin: { barre: 15, avis: 35 } };
const DEG = 180 / Math.PI, m1 = v => v.toFixed(1), ecartCap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** `points` bloquent, `avis` se disent ; `valeur` : plus grande, pire (pour dire si un défaut déjà là s'aggrave). */
const verdict = (points, mesure, aide, avis = [], valeur = points.length) => ({ ok: !points.length, mesure, points, aide, avis, valeur });

/** Les portes entre deux lieux, dans un sens ou dans l'autre : celle de l'enfant (`parent`) et celles des `liens`. `loin` : les noms, dans la scène, des façades de leurs
 *  vues lointaines. */
export function portesEntre(un, autre) {
  for (const n of [un, autre]) if (!ZONES.some(z => z.nom === n)) throw new Error(HORS_JEU.some(z => z.nom === n) ? `${n} est \`horsJeu\` : retirer ce champ de sa fiche, puis lieu.py --catalogue` : `lieu inconnu : ${n}`);
  const nom = k => ZONES[k]?.nom, P = PORTES.map((p, i) => ({ ...p, lien: i >= ZONES.length, a: nom(p.a), b: nom(p.b) })), duo = P.filter(p => (p.a === un && p.b === autre) || (p.a === autre && p.b === un));
  if (!duo.length) throw new Error(`aucune porte entre ${un} et ${autre} ; voisins de ${un} : ${[...new Set(P.flatMap(p => (p.a === un ? [p.b] : p.b === un ? [p.a ?? 'la place'] : [])))].join(', ')}`);
  const facades = '(?!sol|feuill|arbre|tronc|peinture|bordure)[\\w-]+$';
  return duo.map(p => ({ ...p, cle: `${p.a}-${p.b}${p.nom ? `-${p.nom}` : ''}`, voiture: ![p.a, p.b].some(n => ZONES.find(z => z.nom === n).pietons), nom: p.b, parent: p.a, suffixe: p.nom ? `-${p.nom}` : '',
    loin: new RegExp(`^zone-(${p.a}-loin-${p.b}|${p.b}-loin-${p.a}${p.lien ? '' : `|${p.b}-repli`})-${facades}`) }));
}
export const versPorte = (p, x, y) => [(x - p.x) * p.nx + (y - p.y) * p.ny, (x - p.x) * p.ny - (y - p.y) * p.nx];
export const depuisPorte = (p, s, d) => [p.x + p.nx * s + p.ny * d, p.y + p.ny * s - p.nx * d];
const dansPoly = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < p[i][0] + (y - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) d = !d; return d; };
// B1397 : `staticGap` d'une boîte vaut 0 dedans, jamais moins ; et une boîte longue dépasse tout filtre fixe
const dedansSolide = (s, x, y) => { const r = s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh); return Math.abs(s.x - x) <= r && Math.abs(s.y - y) <= r && staticGap(s, x, y) <= 0; };
/** Libre à la voiture (ou, `pied`, au marcheur) en (x, y) : dans une aire de `sims`, hors des trottoirs, dans aucun solide ni voiture garée. */
export const libre = (sims, pied = false) => (x, y) => sims.some(s => s.aire.some(b => Math.abs(boxU(b, x, y)) <= b.hw && Math.abs(boxV(b, x, y)) <= b.hh))
  && (pied || !sims.some(s => s.trottoirs.some(p => dansPoly(p, x, y)))) && !sims.some(q => q.solides.some(s => dedansSolide(s, x, y)));
/** Sur la coupe de (x, y) dirigée par (ux, uy), de `de` à `a` m : la plus large plage libre d'un seul tenant, et celle qui contient (x, y). */
export function plageLibre(bon, x, y, ux, uy, de, a) {
  let l = 0, max = 0, ici = 0, contient = false;
  for (let u = de; u <= a; u += 0.1) { const ok = bon(x + u * ux, y + u * uy); l = ok ? l + 0.1 : 0; if (!ok) contient = false; if (ok && Math.abs(u) < 0.06) contient = true; if (contient) ici = l; max = Math.max(max, l); }
  return { max, ici };
}

/** Les deux paquets montés comme le jeu les monte (voitures garées comprises). `A`, `B` : ce que rend `charger`. */
export const monterDuo = (A, B) => [A, B].map(q => monter(q.cat, q.paquet).sim);

/** D'où partir (m de la porte) pour que l'autre lieu soit refermé : au-delà de `FERME_D`, et de `retourA` d'où le parent se redemande. */
export const recul = p => Math.max(158, 12 + (ZONES.find(z => z.nom === p.b).retourA ?? 0));
/** Le chemin que l'on suit, trouvé sur une grille d'un demi-mètre : du premier lieu au second, au milieu de la partie libre, jusqu'à `loin` m de la porte à vol d'oiseau si le lieu va
 *  jusque-là. Points tous les 2 m, [x, y] ; `porte` : le rang de celui de la porte ; null si un côté ne se rejoint pas. */
export function chemin(p, sims, pied = false, loin = 158) {
  const PAS = 0.5, R = loin + 25, N = Math.ceil(2 * R / PAS), X0 = p.x - R, Y0 = p.y - R, px = c => X0 + (c % N + 0.5) * PAS, py = c => Y0 + (Math.floor(c / N) + 0.5) * PAS, serre = pied ? 0.7 : 1.1, aise = pied ? 1.5 : 3;
  const cotes = sims.map(sim => {
    const large = new Float32Array(N * N);
    // T1201 : chaque boîte n'est essayée que sur les cases de son emprise ; `r` : de combien on la rétrécit
    const dansAires = (r, marque) => { for (const b of sim.aire) { const [x0, x1, y0, y1] = empriseBoite(b); for (let j = Math.max(0, Math.floor((y0 - Y0) / PAS) - 1); j <= Math.min(N - 1, Math.ceil((y1 - Y0) / PAS)); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / PAS) - 1); i <= Math.min(N - 1, Math.ceil((x1 - X0) / PAS)); i++) { const c = j * N + i; if (Math.abs(boxU(b, px(c), py(c))) <= b.hw - r && Math.abs(boxV(b, px(c), py(c))) <= b.hh - r) marque(c); } } };
    dansAires(0, c => { large[c] = 99; });
    // les trottoirs et les solides des deux lieux, chacun sur son emprise
    const barrer = (x0, y0, x1, y1, f) => { for (let j = Math.max(0, Math.floor((y0 - Y0) / PAS)); j <= Math.min(N - 1, (y1 - Y0) / PAS); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / PAS)); i <= Math.min(N - 1, (x1 - X0) / PAS); i++) if (large[j * N + i] && f(px(i), py(j * N))) large[j * N + i] = 0; };
    for (const s of sims.flatMap(q => q.solides)) { const r = s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh); barrer(s.x - r - 0.3, s.y - r - 0.3, s.x + r + 0.3, s.y + r + 0.3, (x, y) => staticGap(s, x, y) < 0.25); }
    if (!pied) for (const t of sims.flatMap(q => q.trottoirs)) { const xs = t.map(q => q[0]), ys = t.map(q => q[1]); barrer(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => dansPoly(t, x, y)); }
    // distance au premier obstacle, en deux passes
    const D = PAS * Math.SQRT2, voir = (c, v, d) => { if (v >= 0 && v < N * N) large[c] = Math.min(large[c], large[v] + d); };
    for (let c = 0; c < N * N; c++) { voir(c, c - 1, PAS); voir(c, c - N, PAS); voir(c, c - N - 1, D); voir(c, c - N + 1, D); }
    for (let c = N * N - 1; c >= 0; c--) { voir(c, c + 1, PAS); voir(c, c + N, PAS); voir(c, c + N + 1, D); voir(c, c + N - 1, D); }
    // un corps se tient dans une boîte rétrécie de son rayon : deux boîtes qui se recouvrent moins ne se passent pas
    const tient = new Uint8Array(N * N); dansAires(pied ? WALKER_R : 0.85, c => { tient[c] = 1; });
    for (let c = 0; c < N * N; c++) if (!tient[c]) large[c] = 0;
    return large;
  });
  // le départ : au seuil, la case la plus au large, commune aux deux lieux
  let depart = -1, mieux = -Infinity;
  for (let c = 0; c < N * N; c++) { const l = Math.min(cotes[0][c], cotes[1][c]); if (l < serre) continue; const [s, d] = versPorte(p, px(c), py(c)); if (Math.abs(s) > 3.5 || Math.abs(d) > 14) continue; const note = Math.min(l, aise) - 0.1 * Math.abs(d) - 0.05 * Math.abs(s); if (note > mieux) { mieux = note; depart = c; } }
  if (depart < 0) return null;
  const autour = [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, 1.42], [N - 1, 1.42], [1 - N, 1.42], [-N - 1, 1.42]];
  const vers = cotes.map(large => {
    const cout = new Float32Array(N * N).fill(Infinity), de = new Int32Array(N * N).fill(-1), seaux = [[depart]]; cout[depart] = 0; let but = depart, note = -Infinity;
    // Dijkstra par seaux d'un demi-mètre : on longe le milieu, une case serrée coûte jusqu'à cinq fois plus
    for (let k = 0; k < seaux.length; k++) for (const c of seaux[k] ?? []) {
      if (Math.floor(cout[c] / PAS) !== k) continue;
      const v = Math.hypot(px(c) - p.x, py(c) - p.y), n = Math.min(v, loin) - cout[c] / 1000; if (n > note) { note = n; but = c; }
      if (v >= loin) { seaux.length = 0; break; }
      for (const [q, d] of autour) { const w = c + q; if (w < 0 || w >= N * N || !(large[w] >= serre)) continue; const e = cout[c] + d * PAS * (1 + 4 * Math.max(0, 1 - large[w] / aise)); if (e < cout[w] - 1e-4) { cout[w] = e; de[w] = c; (seaux[Math.floor(e / PAS)] ??= []).push(w); } }
    }
    const r = []; for (let c = but; c >= 0; c = de[c]) r.push([px(c), py(c)]); return r.reverse();
  });
  const brut = [...vers[0].slice(1).reverse(), ...vers[1]], iP = vers[0].length - 1;
  // lissé sur 3 m de part et d'autre, un point tous les 2 m
  const lisse = brut.map((_, i) => { const k = Math.min(6, i, brut.length - 1 - i), q = brut.slice(i - k, i + k + 1); return [q.reduce((t, v) => t + v[0], 0) / q.length, q.reduce((t, v) => t + v[1], 0) / q.length]; });
  const points = lisse.filter((_, i) => (i - iP) % 4 === 0 || i === 0 || i === lisse.length - 1);
  return Object.assign(points, { porte: points.indexOf(lisse[iP]) });
}
/** Le cap de `C` au point `i`, sur 3 points de part et d'autre. */
export const cap = (C, i) => { const a = C[Math.max(0, i - 3)], b = C[Math.min(C.length - 1, i + 3)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
/** Une allure tenable en chaque point : 14 m/s en ligne droite, moins dans les virages (3 m/s² de côté), en freinant à temps (3 m/s²). */
export function allures(C, v) {
  const r = C.map((_, i) => { const l = Math.hypot(C[Math.min(C.length - 1, i + 3)][0] - C[Math.max(0, i - 3)][0], C[Math.min(C.length - 1, i + 3)][1] - C[Math.max(0, i - 3)][1]), d = Math.abs(ecartCap(cap(C, Math.max(0, i - 2)), cap(C, Math.min(C.length - 1, i + 2)))); return Math.min(v, Math.max(4.5, Math.sqrt(3 * l * 0.67 / Math.max(d, 0.01)))); });
  for (let i = r.length - 2; i >= 0; i--) r[i] = Math.min(r[i], Math.sqrt(r[i + 1] ** 2 + 6 * Math.hypot(C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1])));
  return r;
}

const cote = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
/** T652 : les maillages dont un triangle coupe la ligne `axe` à `h` m de haut : « maille (x;y) ». `garde` : ceux que le jeu dessine quand on y est. */
export function enTravers(P, axe, h, garde = nom => !/(loin-.*|repli)-volumes$/.test(nom)) {
  const vus = new Set();
  for (const m of P.mailles.filter(q => garde(q.nom))) {
    const p = m.att.position.a;
    for (let k = 0; k < m.idx.length; k += 3) {
      const X = []; for (let j = 0; j < 3; j++) { const a = 3 * m.idx[k + j], b = 3 * m.idx[k + (j + 1) % 3]; if ((p[a + 1] - h) * (p[b + 1] - h) < 0) { const t = (h - p[a + 1]) / (p[b + 1] - p[a + 1]); X.push([p[a] + (p[b] - p[a]) * t, -(p[a + 2] + (p[b + 2] - p[a + 2]) * t)]); } }
      if (X.length < 2) continue;
      for (let i = 1; i < axe.length; i++) { const a = axe[i - 1], b = axe[i], u = cote(X[0], X[1], a), v = cote(X[0], X[1], b); if (u * v < 0 && cote(a, b, X[0]) * cote(a, b, X[1]) < 0) vus.add(`${m.nom} (${Math.round(a[0] + (b[0] - a[0]) * u / (u - v))};${Math.round(a[1] + (b[1] - a[1]) * u / (u - v))})`); }
    }
  }
  return [...vus];
}

/** Marche `s` secondes au cap `h` sans lâcher, dans ce qui est inscrit, et rend l'état. */
export function pousser(x, y, h, s) { const w = makeWalker(x, y, h); for (let i = 0; i < s * 60; i++) stepWalker(w, Math.cos(h), Math.sin(h), DEFAULT_WALKER, [], 1 / 60); return w; }
/** Les contrôles sans moteur d'une porte : { id: { ok (null : non jugé), mesure, points, aide } }. `A`, `B` : `charger` des deux lieux, dans l'ordre de la porte. */
export function controlerPorte(p, A, B, sims = monterDuo(A, B)) {
  const r = {}, duo = [A, B], C = chemin(p, sims, !p.voiture);
  // T701b : à plus de 5 m de la porte, ce n'est plus la barrière (`rondpoint` range dans `porte` les cloisons de ses haies)
  // la barrière que chaque paquet dessine se tient à la porte du catalogue : celle du premier lieu juste après, celle du second avant son aire
  const loinDe = [], centres = [];
  const mesures = [[A, `porte-${p.b}${p.suffixe}`], [B, p.lien ? `porte-${p.a}${p.suffixe}` : 'porte']].map(([q, nom], rang) => {
    const m = q.paquet.mailles.find(v => v.nom === nom); if (!m) { loinDe.push(`${q.cat.nom} ne dessine pas ${nom}`); return '-'; }
    const a = m.att.position.a; let s0 = 1e9, s1 = -1e9, d0 = 1e9, d1 = -1e9; for (let i = 0; i < a.length; i += 3) { const [s, d] = versPorte(p, a[i], -a[i + 2]); if (Math.abs(s) > 5) continue; s0 = Math.min(s0, s); s1 = Math.max(s1, s); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
    if (s1 < s0) { loinDe.push(`${nom} de ${q.cat.nom} n'a rien à moins de 5 m de la porte`); return '-'; }
    // une barrière droite tient dans son créneau, une barrière en arc le touche
    const [c0, c1] = rang ? [-4.5, -2.2] : [-1, 2]; centres.push((d0 + d1) / 2);
    if (s1 - s0 < 1.5 ? s0 < c0 || s1 > c1 : s0 > c1 || s1 < c0) loinDe.push(`${nom} de ${q.cat.nom} est de ${m1(s0)} à ${m1(s1)} m le long de la porte, attendu entre ${c0} et ${c1}`);
    return `${nom} de ${m1(s0)} à ${m1(s1)} m, centre ${m1((d0 + d1) / 2)}`;
  });
  if (Math.abs(centres[0] - centres[1]) > 2.5) loinDe.push(`les deux barrières sont décalées de ${m1(Math.abs(centres[0] - centres[1]))} m en travers`);
  r.porte = verdict(loinDe, `(${p.x} ; ${p.y}), ${mesures.join(', ')}`, 'même x, y, nx, ny dans le `catalogue` de l\'enfant, le `style.voisin` du parent et le `style.repli` de l\'enfant ; puis rebâtir les deux');
  if (!C) { r.passage = verdict([`(${p.x} ; ${p.y})`], 'aucun passage commun aux deux aires au seuil', 'faire se recouvrir les deux aires de 3 m à la porte, dégager trottoirs et solides'); return { r, C }; }
  const [aA, aB] = [C[0], C.at(-1)].map(q => Math.hypot(q[0] - p.x, q[1] - p.y)), bouts = [[A, aA], [B, aB]].filter(([, d]) => d < 40).map(([q, d]) => `${q.cat.nom} : arrêté à ${m1(d)} m de la porte`);
  r.passage = verdict(bouts, `chemin suivi de ${m1(aA)} m dans ${p.a} à ${m1(aB)} m dans ${p.b}`, 'un trottoir, un solide ou un trou de l\'aire ferme la rue : le déplacer dans la fiche du lieu nommé');
  // ce que le jeu dessine quand les deux sont montrés : ni vues lointaines remplacées, ni repli
  const remplaces = new Set([...A.cat.remplace, ...B.cat.remplace, ...(B.cat.repli ?? []).map(n => `zone-${p.b}-${n}`)]), modeles = q => new Set(q.paquet.mailles.filter(m => m.modele).map(m => m.nom));
  // la ligne va d'un bout à l'autre du chemin, et en voiture à 1 m de chaque côté aussi ; un mur se coupe à 3 m comme à 1,5 m de haut (pas une verrière, une enseigne ni la barrière)
  const lignes = (p.voiture ? [0, -1, 1] : [0]).map(d => C.map((q, i) => { const h = cap(C, i); return [q[0] + Math.sin(h) * d, q[1] - Math.cos(h) * d]; }));
  const murs = duo.flatMap(q => { const M = modeles(q); const coupe = h => lignes.flatMap(l => enTravers(q.paquet, l, h, n => !M.has(n) && !remplaces.has(`zone-${q.cat.nom}-${n}`))), lieu = t => t.match(/^(.*) \((-?\d+);(-?\d+)\)$/), bas = coupe(1.5).map(lieu); return [...new Set(coupe(3).filter(t => { const [, n, x, y] = lieu(t); return bas.some(b => b[1] === n && Math.hypot(b[2] - x, b[3] - y) < 2.5); }))]; });
  r.facade = verdict(murs, murs.length ? `${murs.length} croisements à 3 m de haut` : 'aucun maillage en travers à 3 m de haut', 'maillage nommé par lieu : `style.ouverts` si c\'est un bout de rue fermé (`bouts`), `remplace` ou `repli` si c\'est une vue lointaine');
  if (p.voiture) {
    const bon = libre(sims), serres = [], justes = []; let mini = [99, 0, 0];
    for (let i = 1; i < C.length - 1; i++) { if (Math.hypot(C[i][0] - p.x, C[i][1] - p.y) > 60) continue; const h = cap(C, i), l = plageLibre(bon, ...C[i], -Math.sin(h), Math.cos(h), -15, 15).ici; if (l < mini[0]) mini = [l, ...C[i]]; if (l < SEUILS.largeur.avis) (l < SEUILS.largeur.barre ? serres : justes).push(`(${m1(C[i][0])} ; ${m1(C[i][1])}) ${m1(l)} m`); }
    r.largeur = verdict(serres, `au moins ${m1(mini[0])} m, en (${m1(mini[1])} ; ${m1(mini[2])}), à 60 m de part et d'autre (bloque sous ${m1(SEUILS.largeur.barre)}, avis sous ${m1(SEUILS.largeur.avis)})`, 'reculer voitures garées (`sans_garees`), potelets ou bordures à cet endroit', justes, -mini[0]);
  } else r.largeur = { ok: null, mesure: 'sans objet, porte à pied', points: [] };
  r.poches = pochesPorte(p, A.cat, B.cat, C);
  return { r, C };
}
/** Les poches de part et d'autre de la porte, les aires seules inscrites : départs 8 et 15 m avant elle, sur la largeur de l'ouverture et un mètre de plus de chaque côté (un redan
 *  arrête net, un vrai pan de rue plus large se voit), en poussant droit sans lâcher, au cap de la rue avant, après et entre les deux. Un arrêt : 9 s plus tard on n'a pas passé
 *  la porte. Il ne bloque que si un écart de deux secondes, d'un côté ou de l'autre, ne la fait pas passer non plus ; sinon c'est un redan, un avis. */
export function pochesPorte(p, catA, catB, C) {
  const duo = [catA, catB].map(c => ({ nom: c.nom, aire: c.aire.map(boiteAire), solides: [], trottoirs: [] })), P = [], avis = [], bon = duo.map(z => libre([z], true)); let nb = 0;
  for (const z of duo) inscrire(z);
  try {
    const ecarte = (w, h, sens) => [-1, 1].some(c => { const a = pousser(w.x, w.y, h + c * 0.9, 2), b = pousser(a.x, a.y, h, 5); return sens * versPorte(p, b.x, b.y)[0] > 1; });
    for (const sens of [1, -1]) {
      const [de, vers] = sens > 0 ? bon : [bon[1], bon[0]], noms = sens > 0 ? [catA.nom, catB.nom] : [catB.nom, catA.nom], q = m => C[Math.max(0, Math.min(C.length - 1, C.porte + sens * Math.round(m / 2)))], t = (m, l) => { const a = q(m - 4), b = q(m + 4); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
      const h1 = t(8), bord = (f, m, h) => { let g = 0, d = 0; const [x, y] = q(m); while (g < 40 && f(x - Math.sin(h) * (g + 0.1), y + Math.cos(h) * (g + 0.1))) g += 0.1; while (d < 40 && f(x + Math.sin(h) * (d + 0.1), y - Math.cos(h) * (d + 0.1))) d += 0.1; return [g, d]; };
      // l'ouverture : la coupe la plus étroite, de 3 m avant à 4 m après
      const [g1, d1] = [bord(vers, 4, h1), ...[-3, -1, 1, 3].map(m => bord((x, y) => bon.some(f => f(x, y)), m, h1))].reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1])]);
      for (const recule of [8, 15]) {
        const h0 = t(-recule), [g0, d0] = bord(de, -recule, h0), g = Math.min(g0, g1 + 1) - WALKER_R - 0.05, d = Math.min(d0, d1 + 1) - WALKER_R - 0.05, [x0, y0] = q(-recule);
        for (const f of [0, 0.25, 0.5, 0.75, 1]) for (const k of Math.abs(ecartCap(h0, h1)) < 0.03 ? [0] : [0, 0.5, 1]) {
          const l = g - f * (g + d), h = h0 + k * ecartCap(h0, h1); if (Math.cos(h) * p.nx * sens + Math.sin(h) * p.ny * sens < 0.65) continue;
          const x = x0 - Math.sin(h0) * l, y = y0 + Math.cos(h0) * l, w = pousser(x, y, h, 9); nb++;
          const [s, e] = versPorte(p, w.x, w.y), e0 = versPorte(p, ...C[C.porte])[1];
          if (Math.hypot(w.vx, w.vy) < 0.3 && sens * s < 1 && sens * s > -12 && e < e0 + d1 + 1.5 && e > e0 - g1 - 1.5) (ecarte(w, h, sens) ? avis : P).push(`${noms.join(' → ')}, de (${m1(x)} ; ${m1(y)}) au cap ${(h * DEG).toFixed(0)} : arrêt en (${m1(w.x)} ; ${m1(w.y)})`);
        }
      }
    }
  } finally { for (const z of duo) desinscrire(z.nom); }
  return verdict(P, `${P.length} arrêts sans issue et ${avis.length} redans sur ${nb} départs, dans les deux sens`, 'au point d\'arrêt : élargir ou allonger la boîte d\'`aire` d\'arrivée, ou poser un pan coupé (boîte de 8 m au plus)', avis);
}

/** Juge ce que `passer` (porte-voiture.mjs) a mesuré d'un trajet à `v` m/s : { points (bloquants), avis, valeur }, en clair. Une ouverture tardive ne bloque que si elle retient un marcheur
 *  ou une voiture à 8 m/s : à 14 m/s la barrière la freine sans choc. */
export function jugerTrajet(t, v) {
  const points = [], avis = [], loin = `façade lointaine à ${t.pres.toFixed(0)} m : ${t.presDe}`, tard = v > 8 ? avis : points;
  if (t.chocs.length) points.push(`${t.chocs.length} choc${t.chocs.length > 1 ? 's' : ''}, le premier à ${t.chocs[0].v} m/s en (${t.chocs[0].x} ; ${t.chocs[0].y})`);
  if (!t.arrive) points.push(`arrêt en (${m1(t.fin[0])} ; ${m1(t.fin[1])})`);
  if (t.trop) points.push(`trop de lieux chargés à la fois : ${t.trop}`);
  if (t.ouverte === null) points.push('lieu d\'arrivée jamais ouvert');
  if (t.frein < 1 || t.attente > 0.3) tard.push(`barrière encore fermée devant soi, ${m1(t.attente)} s à l'arrêt`);
  else if (t.ouverte !== null && !t.deja && t.ouverte <= v) avis.push(`lieu d'arrivée ouvert à ${t.ouverte.toFixed(0)} m de la porte seulement`);
  if (t.pres <= SEUILS.loin.barre) points.push(loin); else if (t.pres <= SEUILS.loin.avis) avis.push(loin);
  return { points, avis, valeur: Math.max(0, ...t.chocs.map(c => c.v)) + Math.max(0, SEUILS.loin.barre - t.pres) + Math.min(10, t.attente) };
}
/** Un contrôle bloqué l'était-il déjà, autant, dans `avant` (le même sur la branche de référence) ? Mêmes sortes de défauts, pas plus nombreux ni pires. */
export function dejaLa(r, avant) {
  const sorte = q => new Set(q.points.map(t => t.replace(/-?\d+([.,]\d+)?/g, '#').replace(/chocs/, 'choc')));
  if (r.ok !== false || avant?.ok !== false) return false;
  const la = sorte(avant); return [...sorte(r)].every(t => la.has(t)) && r.points.length <= avant.points.length && (r.valeur ?? 0) <= (avant.valeur ?? 0) + 0.3;
}

/** Les maillages, lots et champs qui diffèrent entre deux lectures d'un paquet. */
export function ecartsPaquet(a, b) {
  const J = o => JSON.stringify(o, (_, v) => (ArrayBuffer.isView(v) ? Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64') : v)), r = [];
  for (const k of Object.keys(b)) { if (J(a[k]) === J(b[k])) continue; if (!Array.isArray(b[k]) || b[k][0]?.nom === undefined) { r.push(k); continue; } const A = new Map(a[k].map(q => [q.nom, J(q)])), B = new Map(b[k].map(q => [q.nom, J(q)])); for (const n of new Set([...A.keys(), ...B.keys()])) if (A.get(n) !== B.get(n)) r.push(n); }
  return r;
}
