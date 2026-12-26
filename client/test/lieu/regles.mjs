// T361 : contrôle d'acceptation d'un lieu, le même pour toute zone de `ZONES`, sans navigateur. Utilisé par `test/lieu.test.mjs`
// (dans `--fast`) et par `node test/lieu.mjs <nom>`. Chaque règle rend { ok, mesure, valeur, points, aide } ; `valeur` se compare aux
// exceptions connues (`exceptions.mjs`), plus grand étant pire.
import { staticGap } from '@shared/world';
import { boiteAire, ZONES } from '@shared/zones';
import { defautsChaine } from './chaine.mjs';
import { garer } from '@shared/comportements/vie-zones';
import { glisseMur, dansBoite, PRES_MIN } from '../../src/zones/camera-mur';
import { niveauModele } from '../../src/zones/inst';
import { MODELES_PLACE } from '../../src/zones/paquet';
import { foot } from '../../src/tuning';
import { BAS, baseDe, CORPS, dessiner, EAUX, GENOU, grille, HORS_JEU, marcher, monter, nomsPlace, OEIL, PAS, place, profondeur } from './monde.mjs';

// `coupe` et `masse` (pour mille des poses de caméra) : la caméra à pied n'a pas de collision (B712), aucun lieu avec un mur n'est à 0 ;
// les plafonds sont ceux des deux zones acceptées (37 ; 19 et 11), arrondis au-dessus
export const PLAFONDS = { triangles: 60_000, appels: 40, textures: 24 * 1024 * 1024, coupe: 40, masse: 20 };
/** Attributs de sommet des géométries de la place par matériau de base : un maillage qui diffère lie un programme de plus. */
const ATTRIBUTS = { sol: 'normal:3 position:3 uv:2', bordure: 'aK:2 normal:3 position:3', peinture: 'aP:4 aQ:4 color:4 normal:3 position:3', 't38-vitres': 'aFen:4 normal:3 position:3 uv:2',
  vcFlat: 'color:3 normal:3 position:3', vcFlatP: 'color:3 normal:3 position:3', 'vcFlat-efface': 'color:3 normal:3 position:3', 'bois-arbre': 'color:3 normal:3 position:3', ajoure: 'color:3 normal:3 position:3 uv:2',
  'eau-bassin': 'normal:3 position:3 uv:2', 'nappe-eau': 'position:3 uv:2',
  vcMetal: 'color:4 normal:3 position:3' };
/** Part de chaque sorte, d'après les noms des maillages et des lots. */
const SORTES = [['façades', /mur/], ['arbres', /platane|arbre|tronc|feuill/], ['monuments', /pierre|eglise|statue|^st-|monument|fontaine/], ['mobilier', /mobilier|lampe|chaise|banc/], ['sol', /sol|bordure|peinture|eau|jet/]];
const sorte = nom => SORTES.find(([, r]) => r.test(nom))?.[0] ?? 'autre';

const arrondi = v => Math.round(v * 10) / 10;
const pt = (x, y, note = '') => ({ x: arrondi(x), y: arrondi(y), ...note && { note } });
/** Amas de cases voisines (diagonales comprises) où `f` est vrai, du plus gros au plus petit : [taille, case]. */
function amas(G, f) {
  const vu = new Uint8Array(G.n), r = [];
  for (let c = 0; c < G.n; c++) { if (vu[c] || !f(c)) continue;
    const file = [c]; vu[c] = 1;
    for (let k = 0; k < file.length; k++) for (const d of [-1, 1, -G.L, G.L, -G.L - 1, -G.L + 1, G.L - 1, G.L + 1]) { const v = file[k] + d; if (v >= 0 && v < G.n && !vu[v] && f(v)) { vu[v] = 1; file.push(v); } }
    r.push([file.length, file[file.length >> 1]]); }
  return r.sort((a, b) => b[0] - a[0]);
}
const enPoints = (G, l, unite = ' cases') => l.slice(0, 5).map(([n, c]) => pt(G.x(c), G.y(c), n + unite));

const dansPolygone = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < p[i][0] + (y - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) c = !c; return c; };

// ---------------------------------------------------------------- marche
function arrets(k) {
  const { G, g, d, cat } = k, R = Math.ceil(1.2 / PAS), pres = new Uint8Array(G.n);
  for (let c = 0; c < G.n; c++) if (d[c] & BAS) { const i = c % G.L, j = (c - i) / G.L;
    for (let b = Math.max(0, j - R); b <= Math.min(G.H - 1, j + R); b++) for (let a = Math.max(0, i - R); a <= Math.min(G.L - 1, i + R); a++) if (Math.hypot(a - i, b - j) * PAS <= 1.2) pres[b * G.L + a] = 1; }
  // à moins de 5 m de la porte, c'est la grille ou les lisses de la place
  const l = amas(G, c => g[c] !== 2 && !pres[c] && profondeur(cat, G.x(c), G.y(c)) > 5 && (g[c - 1] === 2 || g[c + 1] === 2 || g[c - G.L] === 2 || g[c + G.L] === 2));
  const v = l.reduce((n, a) => n + a[0], 0);
  return { valeur: v, ok: v === 0, mesure: `${v} cases d'arrêt sans rien de dessiné à 1,2 m`, points: enPoints(G, l), aide: 'dessiner ce qui arrête (mur, haie, clôture) ou reculer le bord de l\'aire jusqu\'au dessin' };
}
function traverse(k, couche, seuil, quoi) {
  const { G, g, d, cat } = k;
  const l = amas(G, c => g[c] === 2 && (d[c] & couche) !== 0 && profondeur(cat, G.x(c), G.y(c)) > 0);
  const v = l[0]?.[0] ?? 0;
  return { valeur: v, ok: v <= seuil, mesure: `plus gros amas traversable à hauteur de ${quoi} : ${v} cases (≤ ${seuil}), ${l.length} amas`, points: enPoints(G, l.filter(a => a[0] > seuil)), aide: 'donner un solide à la pièce dessinée, ou la retirer du passage' };
}
function poches(k) {
  const { G, g, cat } = k;
  const herbe = (x, y) => (k.paquet.vie.pelouses ?? []).some(p => dansPolygone(p, x, y));
  const l = amas(G, c => g[c] === 1 && profondeur(cat, G.x(c), G.y(c)) > 0 && !herbe(G.x(c), G.y(c))).filter(a => a[0] >= 64);
  const v = l.reduce((n, a) => n + a[0], 0) * PAS * PAS;
  return { valeur: arrondi(v), ok: v === 0, mesure: `${l.length} poches fermées de 4 m² ou plus hors des pelouses déclarées, ${arrondi(v)} m²`, points: enPoints(G, l), aide: 'ouvrir un passage, ou remplir la poche d\'un solide' };
}
function solidesNus(k) {
  const { G, g, d, monde } = k, nus = [];
  for (const s of monde.solidesPaquet) {
    // les murs du catalogue sont dessinés par la place, les voitures par la flotte
    if (s.tag === 'zone-mur' || s.tag === 'garee') continue;
    const r = (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + 0.5;
    let vu = false, touche = false;
    G.autour(s.x, s.y, r, c => { if (vu && touche) return; const e = staticGap(s, G.x(c), G.y(c)); if (e > 0.5) return; if (d[c] & (BAS | OEIL)) vu = true; if (g[c] === 2) touche = true; });
    if (touche && !vu && profondeur(k.cat, s.x, s.y) > 5) nus.push(pt(s.x, s.y, s.tag));
  }
  return { valeur: nus.length, ok: !nus.length, mesure: `${nus.length} solides touchables sans dessin sur ${monde.solidesPaquet.length}`, points: nus.slice(0, 5), aide: 'dessiner la pièce ou retirer son solide' };
}
function eau(k) {
  const { G, g, d } = k;
  if (!d.some(v => v & EAUX)) return { valeur: 0, ok: true, mesure: 'aucune eau', points: [] };
  const l = amas(G, c => g[c] === 2 && (d[c] & EAUX) !== 0), v = l.reduce((n, a) => n + a[0], 0);
  return { valeur: v, ok: v === 0, mesure: `${v} cases d'eau où l'on marche`, points: enPoints(G, l), aide: 'border le bassin de solides qui suivent sa margelle' };
}

// ---------------------------------------------------------------- budgets
const part = (v, max) => `${Math.round(100 * v / max)} %, reste ${Math.round(100 - 100 * v / max)} %`;
function poids(k) {
  const { cat, paquet } = k;
  return { valeur: paquet.octets, taux: paquet.octets / cat.octetsMax, ok: paquet.octets <= cat.octetsMax, mesure: `${paquet.octets} octets sur ${cat.octetsMax} (${part(paquet.octets, cat.octetsMax)})`, points: [], aide: 'réduire les textures ou les maillages du paquet' };
}
/** Triangles et appels dessinés au pire endroit : maillages simples, plus les copies à leur niveau de détail vues de là. Les arbres
 *  de la place (`arbre`) ne sont pas comptés dans les triangles ; ils le sont dans les appels (cinq maillages partagés). */
function triangles(k) {
  const { G, g, paquet, cat } = k, modeles = new Map(paquet.mailles.filter(m => m.modele).map(m => [m.nom, m]));
  const fixe = paquet.mailles.filter(m => !m.modele).reduce((n, m) => n + m.tri, 0);
  const lots = paquet.inst.filter(i => modeles.has(i.modele)).map(i => {
    const l = i.niveaux, portee = l.length && l[l.length - 1][0] === '' ? l[l.length - 1][1] : Infinity, etages = portee < Infinity ? l.slice(0, -1) : l;
    return { nom: i.nom, poses: i.poses, portee, seuils: etages.map(v => v[1]), tri: [i.modele, ...etages.map(v => v[0])].map(n => modeles.get(n).tri) };
  });
  const de = (lot, x, y) => { let t = 0; for (let q = 0; q < lot.poses.length; q += 5) { const d = Math.hypot(lot.poses[q] - x, -lot.poses[q + 2] - y); if (d < lot.portee) t += lot.tri[niveauModele(d, lot.seuils.length, lot.seuils)]; } return t; };
  let pire = [fixe, cat.x, cat.y];
  // un point d'essai tous les 10 m de ce qu'on atteint
  for (let j = 20; j < G.H; j += 40) for (let i = 20; i < G.L; i += 40) { const c = j * G.L + i; if (g[c] !== 2) continue;
    const t = lots.reduce((n, l) => n + de(l, G.x(c), G.y(c)), fixe); if (t > pire[0]) pire = [t, G.x(c), G.y(c)]; }
  const parSorte = {};
  for (const m of paquet.mailles) if (!m.modele) parSorte[sorte(m.nom)] = (parSorte[sorte(m.nom)] ?? 0) + m.tri;
  for (const l of lots) parSorte[sorte(l.nom)] = (parSorte[sorte(l.nom)] ?? 0) + de(l, pire[1], pire[2]);
  const parts = Object.entries(parSorte).sort((a, b) => b[1] - a[1]).map(([s, t]) => `${s} ${Math.round(100 * t / pire[0])} %`).join(', ');
  return { valeur: pire[0], taux: pire[0] / PLAFONDS.triangles, ok: pire[0] <= PLAFONDS.triangles, mesure: `${pire[0]} triangles au pire sur ${PLAFONDS.triangles} (${part(pire[0], PLAFONDS.triangles)}) ; ${parts}`,
    points: [pt(pire[1], pire[2], 'le plus chargé')], aide: 'baisser le niveau de détail de la sorte la plus lourde' };
}
function appels(k) {
  const { paquet } = k, etages = i => (i.niveaux.length && i.niveaux[i.niveaux.length - 1][0] === '' ? i.niveaux.length - 1 : i.niveaux.length);
  const arbres = paquet.inst.some(i => MODELES_PLACE.includes(i.modele));
  const n = paquet.mailles.filter(m => !m.modele).length + paquet.inst.reduce((t, i) => t + 1 + etages(i), 0) + (arbres ? 5 : 0);
  return { valeur: n, taux: n / PLAFONDS.appels, ok: n <= PLAFONDS.appels, mesure: `${n} appels de dessin sur ${PLAFONDS.appels} (${part(n, PLAFONDS.appels)})`, points: [], aide: 'fusionner des maillages de même matériau, ou des lots d\'instances' };
}
function textures(k) {
  const { gpu } = k.paquet;
  return { valeur: Math.round(gpu), taux: gpu / PLAFONDS.textures, ok: gpu <= PLAFONDS.textures, mesure: `textures ${(gpu / 1048576).toFixed(1)} Mio sur 24 (${part(gpu, PLAFONDS.textures)})`, points: [], aide: 'réduire une feuille (dimensions, canaux)' };
}
function materiaux(k) {
  const { paquet } = k, faux = [], tex = new Set(paquet.tex.map(t => t.nom));
  for (const m of paquet.mats) { if (!ATTRIBUTS[m.base]) faux.push(`base ${m.base} inconnue`); for (const n of Object.values(m.tex)) if (!tex.has(n)) faux.push(`texture ${n} absente`); }
  for (const m of paquet.mailles) { const a = Object.keys(m.att).sort().map(n => `${n}:${m.att[n].t}`).join(' '), base = baseDe(paquet, m.mat);
    if (a !== ATTRIBUTS[base]) faux.push(`${m.nom} (${base}) : attributs ${a}`); }
  return { valeur: faux.length, ok: !faux.length, mesure: `${paquet.mats.length} matériaux dérivés de ceux de la place, ${faux.length} écart${faux[0] ? ` : ${faux[0]}` : ''}`, points: [], aide: 'donner au maillage les attributs exacts de la géométrie de la place (sinon un programme de plus)' };
}

// ---------------------------------------------------------------- caméra
/** Poses tous les 2 m et huit caps : la caméra à pied du jeu (`jeu/rendu.ts` : `camDist` derrière, `camHeight`) puis `glisseMur`. */
function camera(k) {
  const { G, g, d, cat, monde } = k, z = { aire: monde.sim.aire, cat }, out = [0, 0];
  const dedans = (x, y) => profondeur(cat, x, y) <= 0 || z.aire.some(b => dansBoite(b, x, y)) && !cat.murs?.some(b => dansBoite(b, x, y));
  const blocs = monde.statics.filter(s => s.kind !== 'circle' && (s.z ?? 0) >= foot.camHeight && Math.min(s.hw, s.hh) >= 0.8);
  let poses = 0, dehors = 0, derriere = [], coupe = [], masse = [], pres = [];
  // une pose tous les 3 m
  for (let j = 6; j < G.H; j += 12) for (let i = 6; i < G.L; i += 12) {
    const c = j * G.L + i, x = G.x(c), y = G.y(c);
    if (g[c] !== 2 || profondeur(cat, x, y) <= 0) continue;
    for (let h = 0; h < 8; h++) {
      const cx = Math.cos(h * Math.PI / 4), cy = Math.sin(h * Math.PI / 4);
      let px = x - cx * foot.camDist, py = y - cy * foot.camDist;
      (k.glisse ?? glisseMur)(z, px, py, cx, cy, out); px += out[0]; py += out[1]; poses++;
      if (Math.hypot(px - x, py - y) < PRES_MIN - 1e-6) pres.push(pt(x, y, `cap ${h * 45}, caméra à ${arrondi(Math.hypot(px - x, py - y))} m`));
      // de la place derrière soi (le segment est dans l'aire) : la caméra doit y être aussi
      let libre = true;
      for (let t = 1; t <= 6 && libre; t++) libre = dedans(x - cx * foot.camDist * t / 6, y - cy * foot.camDist * t / 6);
      if (libre && !dedans(px, py)) derriere.push(pt(px, py, `joueur ${arrondi(x)} ${arrondi(y)} cap ${h * 45}`));
      // caméra dans l'aire : le plan proche (0,5 m) ne coupe aucune face à sa hauteur. Hors de l'aire (dos au mur, la caméra à pied n'a
      // pas de collision), c'est le jeu et non le lieu : compté à part, sans juger
      if (!dedans(px, py)) dehors++;
      else { let touche = false;
        G.autour(px, py, 0.5, q => { if (d[q] & OEIL && Math.hypot(G.x(q) - px, G.y(q) - py) <= 0.45) touche = true; });
        if (touche) coupe.push(pt(px, py, `cap ${h * 45}`)); }
      if (blocs.some(b => staticGap(b, px, py) <= 0)) masse.push(pt(px, py, `joueur ${arrondi(x)} ${arrondi(y)}`));
    }
  }
  const regle = (l, quoi, aide, max) => { const v = max ? arrondi(1000 * l.length / Math.max(1, poses)) : l.length;
    return { valeur: v, ok: poses > 0 && v <= (max ?? 0), mesure: `${l.length} poses sur ${poses} ${quoi}${max ? ` (${v} pour mille, ≤ ${max})` : ''}`, points: l.slice(0, 5), aide }; };
  const info = ` ; ${arrondi(1000 * dehors / Math.max(1, poses))} pour mille des poses dos au mur, caméra hors de l'aire`;
  const r = { 'camera-pres': regle(pres, `où la caméra est à moins de ${PRES_MIN} m du joueur (jambes hors du cadre)`, 'borner l\'avance de `glisseMur`'),
    'camera-derriere': regle(derriere, 'hors de l\'aire avec de la place derrière le joueur', 'élargir ou raccorder les boîtes de l\'aire'),
    'camera-coupe': regle(coupe, 'où une face passe à moins de 45 cm de la caméra', 'reculer le mur ou la pièce haute du bord de l\'aire', PLAFONDS.coupe),
    'camera-masse': regle(masse, 'où la caméra est dans un bâtiment ou un kiosque', 'aire trop près d\'un bloc haut : l\'en écarter', PLAFONDS.masse) };
  r['camera-coupe'].mesure += info;
  return r;
}

// ---------------------------------------------------------------- vie
function vie(k) {
  const { G, g, cat, monde } = k;
  let fond = 0;
  for (let c = 0; c < G.n; c++) if (g[c] === 2) fond = Math.max(fond, profondeur(cat, G.x(c), G.y(c)));
  const aires = [0, 0, 0, 0, 0], tranche = p => Math.min(4, Math.max(0, Math.floor(5 * p / fond)));
  for (let c = 0; c < G.n; c += 3) if (g[c] === 2) { const p = profondeur(cat, G.x(c), G.y(c)); if (p > 0) aires[tranche(p)]++; }
  const total = aires.reduce((a, b) => a + b, 0);
  // `cinquiemes` : en plus du plus lointain, aucun cinquième de profondeur vide (les sièges sont où sont les terrasses)
  const etalement = (nom, pts, min, cinquiemes = true) => {
    const nb = [0, 0, 0, 0, 0]; let loin = 0;
    for (const [x, y] of pts) { const p = profondeur(cat, x, y); if (p > 0) { nb[tranche(p)]++; loin = Math.max(loin, p); } }
    const vides = aires.map((a, i) => cinquiemes && a > 0.05 * total && !nb[i] ? i : -1).filter(i => i >= 0), v = vides.length + (loin < min * fond ? 1 : 0);
    return { valeur: v, ok: v === 0, mesure: `${nom} : ${pts.length}, par cinquième de profondeur ${nb.join(' ')}, jusqu'à ${Math.round(loin)} m sur ${Math.round(fond)}`,
      points: vides.map(i => { const p = (i + 0.5) * fond / 5; return pt(cat.x + cat.nx * p, cat.y + cat.ny * p, 'cinquième vide'); }), aide: 'allonger les listes de vie du paquet (ou le peuplement) jusqu\'au fond' };
  };
  const debout = monde.peuple.liste, r = { 'vie-gens': etalement('passants', debout.map(q => [q.x, q.y]), 0.8) };
  if (!cat.pietons) r['vie-autos'] = etalement('voitures garées', monde.garees.map(v => [v.x, v.y]), 0.7);
  if (monde.sieges.length) r['vie-sieges'] = etalement('sièges', monde.sieges.map(s => [s.x, s.y]), 0.5, false);
  // personne dans un solide, debout, arrêté ou tout au long de son trajet
  const dans = [];
  for (const q of debout) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.5) {
    const x = q.x + q.ux * s, y = q.y + q.uy * s;
    if (monde.solidesPaquet.some(o => Math.abs(o.x - x) < 40 && Math.abs(o.y - y) < 40 && staticGap(o, x, y) < 0.15)) { dans.push(pt(x, y)); break; }
  }
  // voiture garée à cheval sur un solide du paquet
  for (const v of monde.garees) if (monde.solidesPaquet.some(o => Math.abs(o.x - v.x) < 40 && Math.abs(o.y - v.y) < 40 && staticGap(o, v.x, v.y) < 0.6)) dans.push(pt(v.x, v.y, 'voiture'));
  r['vie-solides'] = { valeur: dans.length, ok: !dans.length, mesure: `${dans.length} passants ou voitures dans un solide`, points: dans.slice(0, 5), aide: 'déplacer l\'emplacement dans les listes de vie du paquet' };
  return r;
}

// ---------------------------------------------------------------- porte, raccord, catalogue
function porte(k) {
  const { G, g, cat, monde } = k;
  let loin = 0, atteintes = 0, libres = 0;
  for (let c = 0; c < G.n; c++) { if (!g[c] || profondeur(cat, G.x(c), G.y(c)) <= 0) continue; libres++; if (g[c] === 2) { atteintes++; loin = Math.max(loin, profondeur(cat, G.x(c), G.y(c))); } }
  const fond = Math.max(...monde.sim.aire.flatMap(b => [-1, 1].flatMap(sx => [-1, 1].map(sy => profondeur(cat, b.x + sx * b.hw * (b.ca ?? 1) - sy * b.hh * (b.sa ?? 0), b.y + sx * b.hw * (b.sa ?? 0) + sy * b.hh * (b.ca ?? 1))))));
  const v = loin < 5 || atteintes < libres / 2 ? 1 : 0;
  return { valeur: v, ok: !v, mesure: `depuis la place : ${Math.round(atteintes * PAS * PAS)} m² atteints, jusqu'à ${Math.round(loin)} m de la porte (aire : ${Math.round(fond)} m)`,
    points: v ? [pt(cat.x, cat.y, 'porte')] : [], aide: 'raccorder la première boîte de l\'aire au bord de la place, sans solide en travers' };
}
/** Les murs d'un ensemble de triangles, par tronçon de 8 m et par côté de l'axe : plan (écart à l'axe, pondéré par la surface) et faîte. */
function murs(cat, listes) {
  const t = new Map();
  for (const [P, I] of listes) for (let k = 0; k < (I ? I.length : P.length / 3); k += 3) {
    const s = [0, 1, 2].map(q => (I ? I[k + q] : k + q) * 3), h = s.map(o => P[o + 1]);
    const haut = Math.max(...h), bas = Math.min(...h);
    if (haut < 3 || haut - bas < 2.5) continue;
    const q = s.map(o => [P[o], -P[o + 2]]), pr = q.map(([x, y]) => profondeur(cat, x, y)), tr = q.map(([x, y]) => (x - cat.x) * cat.ny - (y - cat.y) * cat.nx);
    const large = Math.max(...pr) - Math.min(...pr), e = Math.max(...tr) - Math.min(...tr);
    const travers = (tr[0] + tr[1] + tr[2]) / 3;
    // un pan qui longe l'axe, à moins de 40 m de lui
    if (e > 0.5 || large < 1 || Math.abs(travers) > 40 || Math.abs(travers) < 3) continue;
    for (let n = Math.floor(Math.min(...pr) / 8); n * 8 < Math.max(...pr) - 1; n++) {
      if (n < 0) continue;
      const cle = `${n} ${Math.sign(travers)}`, c = t.get(cle) ?? t.set(cle, { plans: new Map(), faites: new Map(), n, cote: Math.sign(travers) }).get(cle);
      const p = Math.round(Math.abs(travers) * 4) / 4; c.plans.set(p, (c.plans.get(p) ?? 0) + large * (haut - bas)); c.faites.set(p, Math.max(c.faites.get(p) ?? 0, haut));
    }
  }
  for (const c of t.values()) { c.plan = [...c.plans].sort((a, b) => b[1] - a[1])[0][0]; c.faite = c.faites.get(c.plan); }
  return t;
}
/** Là où le paquet remplace des murs du lointain, les siens sont dans le même plan et à la même hauteur. */
function raccord(k) {
  const { cat, paquet } = k;
  const hub = murs(cat, place().filter(p => cat.remplace.includes(p.nom)).map(p => [p.geo.attributes.position.array, p.geo.index?.array]));
  const zone = murs(cat, paquet.mailles.filter(m => !m.modele).map(m => [m.att.position.a, m.idx]));
  const ecarts = [];
  for (const [cle, a] of hub) {
    const b = zone.get(cle); if (!b) continue;
    // le mur du paquet le plus proche de celui de la place
    const plan = [...b.plans.keys()].reduce((m, p) => Math.abs(p - a.plan) < Math.abs(m - a.plan) ? p : m, Infinity);
    const faite = Math.max(...[...b.faites].filter(([p]) => Math.abs(p - plan) <= 0.75).map(v => v[1]));
    ecarts.push({ n: a.n, cote: a.cote, plan: Math.abs(plan - a.plan), faite: Math.abs(faite - a.faite), h: [a.faite, faite] });
  }
  if (!ecarts.length) return { valeur: 0, ok: true, mesure: `aucun mur en commun avec le lointain remplacé (${cat.remplace.length} pièces)`, points: [] };
  const med = q => ecarts.map(e => e[q]).sort((a, b) => a - b)[ecarts.length >> 1];
  const faux = ecarts.filter(e => e.plan > 0.75 || e.faite > 4).sort((a, b) => b.plan + b.faite / 4 - a.plan - a.faite / 4);
  const v = Math.round(1000 * faux.length / ecarts.length) / 10;
  return { valeur: v, ok: v <= 10, mesure: `murs remplacés : écart médian ${med('plan').toFixed(2)} m en plan, ${med('faite').toFixed(1)} m au faîte ; ${faux.length} tronçons sur ${ecarts.length} au-delà de 0,75 m ou 4 m (${v} %, ≤ 10)`,
    points: faux.slice(0, 5).map(e => { const p = e.n * 8 + 4; return pt(cat.x + cat.nx * p, cat.y + cat.ny * p, `côté ${e.cote} : ${e.plan.toFixed(2)} m, faîte ${e.h[0].toFixed(1)} / ${e.h[1].toFixed(1)}`); }),
    aide: 'reprendre les cotes du lointain (shared/zones.ts, decor/palais.ts, lointain.ts) ou les corriger des deux côtés' };
}
function catalogue(k) {
  const { cat, paquet } = k, faux = [];
  if (paquet.nom !== cat.nom || paquet.version !== cat.version) faux.push(`paquet ${paquet.nom} v${paquet.version}, catalogue ${cat.nom} v${cat.version}`);
  if (JSON.stringify(paquet.sim.aire) !== JSON.stringify(cat.aire.map(boiteAire))) faux.push('aire différente');
  if (!paquet.source.includes('OpenStreetMap')) faux.push('crédit OpenStreetMap absent');
  const noms = nomsPlace();
  // T381 : une zone d'une chaîne (les pièces du paquet parent, `zone-<parent>-…`, se voient dans le jeu), ses maillages convenus
  // T387 : un lieu hors du jeu se juge avec ceux de ses parents qui le sont aussi
  const suite = [cat]; for (let p; (p = HORS_JEU.find(z => z.nom === suite[0].parent));) suite.unshift(p);
  // T494 : les voitures garées de ce paquet-ci (une copie des solides : `garer` y ajoute les leurs)
  const garees = nom => nom === cat.nom && garer({ ...paquet.sim, solides: [...paquet.sim.solides] }, paquet.vie, cat).length > 0;
  faux.push(...defautsChaine(ZONES.some(z => z.nom === cat.nom) ? ZONES : [...ZONES, ...suite], garees).filter(t => t.startsWith(`${cat.nom} :`)));
  if (cat.parent) for (const n of ['porte', ...cat.repli ?? []]) if (!paquet.mailles.some(m => m.nom === n)) faux.push(`maillage ${n} absent du paquet`);
  for (const e of ZONES) if (e.parent === cat.nom && !paquet.mailles.some(m => m.nom === `porte-${e.nom}`)) faux.push(`barrière porte-${e.nom} absente du paquet`);
  for (const n of cat.remplace) if (!n.startsWith('zone-') && !noms.has(n)) faux.push(`pièce remplacée ${n} introuvable sur la place`);
  return { valeur: faux.length, ok: !faux.length, mesure: faux.join(' ; ') || `${cat.nom} v${cat.version}, aire identique (${cat.aire.length} boîtes), ${cat.remplace.length} pièces remplacées vues`, points: [], aide: 'recopier l\'aire et la version affichées par tools/map/zones.py dans ZONES' };
}

const SIMPLES = { 'marche-mur-invisible': arrets, 'marche-corps': k => traverse(k, CORPS, 0, 'corps'), 'marche-genou': k => traverse(k, GENOU, 4, 'genou'), 'marche-poches': poches, 'solide-sans-dessin': solidesNus, 'marche-eau': eau,
  'budget-octets': poids, 'budget-triangles': triangles, 'budget-appels': appels, 'budget-textures': textures, 'budget-materiaux': materiaux, porte, raccord, catalogue };

/** Prépare ce que les règles lisent. `casse` (essais) : { paquet, cat } modifiés. */
export function preparer(cat, paquet) {
  const monde = monter(cat, paquet), G = grille(cat, monde.sim), g = marcher(G, cat, monde.sim, monde.statics);
  let d = null;
  return { cat, paquet, monde, G, g, get d() { return d ??= dessiner(G, cat, paquet, monde); } };
}
/** Passe les règles (toutes, ou celles de `ids` ; 'camera' et 'vie' valent pour leurs sous-règles). */
export function controler(k, ids) {
  const veut = id => !ids || ids.includes(id), r = {};
  for (const [id, f] of Object.entries(SIMPLES)) if (veut(id)) r[id] = f(k);
  if (veut('camera')) Object.assign(r, camera(k));
  if (veut('vie')) Object.assign(r, vie(k));
  return r;
}
/** Applique les exceptions connues : une règle en échec dont la valeur ne dépasse pas le plafond noté devient « connue ». */
export function juger(nom, resultats, exceptions) {
  for (const [id, r] of Object.entries(resultats)) {
    const e = exceptions.find(q => q.zone === nom && q.regle === id);
    if (!r.ok && e && r.valeur <= e.max) { r.ok = true; r.connu = e; }
    else if (!r.ok && e) r.mesure += ` ; PIRE que l'exception connue (max ${e.max})`;
  }
  return resultats;
}
