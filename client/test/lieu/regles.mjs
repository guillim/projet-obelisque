// T361 : contrôle d'acceptation d'un lieu, le même pour toute zone de `ZONES`, sans navigateur. Utilisé par `test/lieu-banc.mjs`
// (joué par `lieu-1` à `lieu-10.test.mjs`, dans `--fast`) et par `node test/lieu.mjs <nom>`. Chaque règle rend { ok, mesure, valeur, points, aide } ; `valeur` se compare aux
// exceptions connues (`exceptions.mjs`), plus grand étant pire.
import { staticGap } from '@shared/world';
import { ANNEXE, boiteAire, coupePres, PRES, ZONES } from '@shared/zones';
import { refusMetier, refusPres } from '../../src/zones/pres';
import { defautsChaine, liens } from './chaine.mjs';
import { garer } from '@shared/comportements/vie-zones';
import { glisseMur, dansBoite, PRES_MIN, suivi, TAGS_PALAIS, tenirCamera } from '../../src/zones/camera-mur';
import { etatHaut, reglerHaut } from '../../src/zones/hauteur';
import { niveauModele } from '../../src/zones/inst';
import { foot } from '../../src/tuning';
import { BAS, baseDe, CORPS, dessiner, EAUX, GENOU, grille, HORS_JEU, marcher, monter, nomsPlace, OEIL, PAS, place, profondeur, solDe } from './monde.mjs';

// `coupe` et `masse` (pour mille des poses de caméra) : la caméra à pied n'a pas de collision (B712), aucun lieu avec un mur n'est à 0 ;
// les plafonds sont ceux des deux zones acceptées (37 ; 19 et 11), arrondis au-dessus
export const PLAFONDS = { octets: 2_097_152, gzip: 1_600_000, triangles: 60_000, appels: 40, textures: 24 * 1024 * 1024, coupe: 40, masse: 20 };
/** Attributs de sommet des géométries de la place par matériau de base : un maillage qui diffère lie un programme de plus. */
// T822 : l'appareil de la pierre des quais part de `aLocal`, comme sur la place (`decor/fusion.ts`) ; un paquet qui ne l'a pas n'a aucun joint
const JOINTS = { 't111-quai': 'aLocal:3 color:3 normal:3 position:3' };
const ATTRIBUTS = { sol: 'normal:3 position:3 uv:2', bordure: 'aK:2 normal:3 position:3', peinture: 'aP:4 aQ:4 color:4 normal:3 position:3', 't38-vitres': 'aFen:4 normal:3 position:3 uv:2',
  vcFlat: 'color:3 normal:3 position:3', vcFlatP: 'color:3 normal:3 position:3', 'vcFlat-efface': 'color:3 normal:3 position:3', 'bois-arbre': 'color:3 normal:3 position:3', ajoure: 'color:3 normal:3 position:3 uv:2',
  // B886 : grilles et garde-corps, sur la matière de la grille du jardin (decor/bords.ts)
  'grille-fer': 'normal:3 position:3 uv:2',
  'eau-bassin': 'normal:3 position:3 uv:2', 'nappe-eau': 'position:3 uv:2',
  // T503 : pierre des quais et eau de la Seine, matières de la place
  't111-quai': 'color:3 normal:3 position:3', 't38-seine': 'normal:3 position:3 uv:2',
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
// T625 : ce que dessinent les vues `repli-*` d'un paquet, comptées par la règle des arrêts seulement (les vues `loin-*` le sont déjà, avec le reste)
const REPLIS = new WeakMap();
const replis = k => { if (!REPLIS.has(k.paquet)) REPLIS.set(k.paquet, dessiner(k.G, k.cat, k.paquet, k.monde, true)); return REPLIS.get(k.paquet); };
function arrets(k) {
  const { G, g, d, cat } = k, r = cat.repli?.length ? replis(k) : null, R = Math.ceil(1.2 / PAS), pres = new Uint8Array(G.n);
  for (let c = 0; c < G.n; c++) if ((d[c] | (r ? r[c] : 0)) & BAS) { const i = c % G.L, j = (c - i) / G.L;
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
/** Une limite par lieu, aucune pour toute la carte (propriétaire, 26 déc. : les lieux se chargent à l'approche) : le fichier, et ce qui se télécharge en gzip. */
function poids(k) {
  const { cat, paquet } = k, max = Math.min(cat.octetsMax, PLAFONDS.octets), taux = Math.max(paquet.octets / max, paquet.gzip / PLAFONDS.gzip);
  return { valeur: paquet.octets, gzip: paquet.gzip, taux, ok: taux <= 1, mesure: `${paquet.octets} octets sur ${max} (${part(paquet.octets, max)}) ; ${paquet.gzip} téléchargés sur ${PLAFONDS.gzip} (${part(paquet.gzip, PLAFONDS.gzip)})`, points: [], aide: 'réduire les textures ou les maillages du paquet' };
}
/** T624 : un maillage qui a une `portee` n'est dessiné qu'à cette distance de sa boîte (`aPortee`, client/src/zones/zones.ts) ; les règles le comptent de même. */
function enPortee(m) {
  const p = m.att.position.a; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, -p[i + 2]); y1 = Math.max(y1, -p[i + 2]); }
  return (x, y) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) < m.portee;
}
/** T1283 : le paquet tel que le moteur le dessine à la hauteur de caméra `z` (`reglerHaut`, client/src/zones/hauteur.ts) : une pièce qui a un
 *  `haut` n'est comptée que là où elle est dessinée. Les règles jugent la rue ; `t1283-sommet` juge le haut de l'Arc, avec la même fonction. */
export function aHauteur(paquet, z = 3) {
  const reste = q => { if (!q.haut) return q; const e = etatHaut(); if (!reglerHaut({ ...q.haut, hors: undefined }, e, new Array(16).fill(0), 0, 0, z)) return null; return { ...q, haut: undefined, ...e.peu && { tri: (q.haut.fin ?? q.haut.suite)[0] / 3 } }; };
  return { ...paquet, mailles: paquet.mailles.map(reste).filter(Boolean), inst: paquet.inst.map(reste).filter(Boolean) };
}
/** Triangles et appels dessinés au pire endroit : maillages simples, plus les copies à leur niveau de détail vues de là. Les arbres
 *  de la place (`arbre`) ne sont pas comptés dans les triangles ; ils le sont dans les appels (cinq maillages partagés). */
function triangles(k) {
  const { G, g, cat } = k, paquet = aHauteur(k.paquet), modeles = new Map(paquet.mailles.filter(m => m.modele).map(m => [m.nom, m]));
  const bornes = paquet.mailles.filter(m => !m.modele && !m.annexe && m.portee).map(m => ({ m, la: enPortee(m) })), deMailles = (x, y) => bornes.reduce((n, b) => n + (b.la(x, y) ? b.m.tri : 0), 0);
  const fixe = paquet.mailles.filter(m => !m.modele && !m.annexe && !m.portee).reduce((n, m) => n + m.tri, 0);
  const lots = paquet.inst.filter(i => modeles.has(i.modele)).map(i => {
    const l = i.niveaux, portee = l.length && l[l.length - 1][0] === '' ? l[l.length - 1][1] : Infinity, etages = portee < Infinity ? l.slice(0, -1) : l;
    return { nom: i.nom, poses: i.poses, portee, seuils: etages.map(v => v[1]), tri: [i.modele, ...etages.map(v => v[0])].map(n => modeles.get(n).tri) };
  });
  const de = (lot, x, y) => { let t = 0; for (let q = 0; q < lot.poses.length; q += 5) { const d = Math.hypot(lot.poses[q] - x, -lot.poses[q + 2] - y); if (d < lot.portee) t += lot.tri[niveauModele(d, lot.seuils.length, lot.seuils)]; } return t; };
  // T600 : à la portée d'une porte, son annexe s'ajoute et le bout fermé qu'elle remplace s'en va
  const annexes = (paquet.annexes ?? []).map(a => ({ ...a, tri: paquet.mailles.filter(m => m.annexe === a.cle).reduce((n, m) => n + m.tri, 0) }));
  // T624 : un bloc à portée ôté par une annexe ne se retire que là où il est compté
  const vu = paquet.mailles.filter(m => m.otes).map(m => ({ m, la: m.portee ? enPortee(m) : () => true }));
  const passage = (x, y) => annexes.reduce((n, a) => n + (aPortee(a, x, y) ? a.tri - vu.reduce((t, q) => t + (q.la(x, y) ? q.m.otes[a.cle] ?? 0 : 0), 0) : 0), 0);
  let pire = [fixe + deMailles(cat.x, cat.y) + passage(cat.x, cat.y), cat.x, cat.y];
  // un point d'essai tous les 10 m de ce qu'on atteint
  for (let j = 20; j < G.H; j += 40) for (let i = 20; i < G.L; i += 40) { const c = j * G.L + i; if (g[c] !== 2) continue;
    const t = lots.reduce((n, l) => n + de(l, G.x(c), G.y(c)), fixe + deMailles(G.x(c), G.y(c)) + passage(G.x(c), G.y(c))); if (t > pire[0]) pire = [t, G.x(c), G.y(c)]; }
  const parSorte = {};
  for (const m of paquet.mailles) if (!m.modele && (!m.annexe || aPortee(annexes.find(a => a.cle === m.annexe), pire[1], pire[2])) && (!m.portee || enPortee(m)(pire[1], pire[2]))) parSorte[sorte(m.nom)] = (parSorte[sorte(m.nom)] ?? 0) + m.tri;
  for (const l of lots) parSorte[sorte(l.nom)] = (parSorte[sorte(l.nom)] ?? 0) + de(l, pire[1], pire[2]);
  const parts = Object.entries(parSorte).sort((a, b) => b[1] - a[1]).map(([s, t]) => `${s} ${Math.round(100 * t / pire[0])} %`).join(', ');
  return { valeur: pire[0], taux: pire[0] / PLAFONDS.triangles, ok: pire[0] <= PLAFONDS.triangles, mesure: `${pire[0]} triangles au pire sur ${PLAFONDS.triangles} (${part(pire[0], PLAFONDS.triangles)}) ; ${parts}`,
    points: [pt(pire[1], pire[2], 'le plus chargé')], aide: 'baisser le niveau de détail de la sorte la plus lourde' };
}
const aPortee = (a, x, y) => Math.hypot(a.x - x, a.y - y) < a.portee + ANNEXE.MARGE;
function appels(k) {
  const { G, g } = k, paquet = aHauteur(k.paquet), etages = i => (i.niveaux.length && i.niveaux[i.niveaux.length - 1][0] === '' ? i.niveaux.length - 1 : i.niveaux.length);
  // les familles proches (bois, voûte, images) ne naissent que d'un lot d'`arbre` ; `arbre-loin` n'a que ses images (T499)
  const arbres = paquet.inst.some(i => i.modele === 'arbre');
  // un lot qui a une portée ne se dessine qu'à sa portée (`count` 0 : aucun appel) : compté au pire endroit, un point tous les 2 m
  const portee = i => etages(i) < i.niveaux.length ? i.niveaux[i.niveaux.length - 1][1] : Infinity, lots = paquet.inst.filter(i => portee(i) < Infinity);
  const la = (i, x, y) => { for (let q = 0; q < i.poses.length; q += 5) if (Math.hypot(i.poses[q] - x, -i.poses[q + 2] - y) < portee(i)) return 1 + etages(i); return 0; };
  // T600 : les maillages d'une annexe ne comptent qu'à sa portée
  const annexes = paquet.annexes ?? [], passage = (x, y) => annexes.reduce((n, a) => n + (aPortee(a, x, y) ? paquet.mailles.filter(m => m.annexe === a.cle).length : 0), 0);
  const bornes = paquet.mailles.filter(m => !m.modele && !m.annexe && m.portee).map(enPortee), blocs = (x, y) => bornes.reduce((n, b) => n + (b(x, y) ? 1 : 0), 0);
  let pire = [passage(k.cat.x, k.cat.y) + blocs(k.cat.x, k.cat.y), k.cat.x, k.cat.y];
  if (lots.length || annexes.length || bornes.length) for (let j = 4; j < G.H; j += 8) for (let c = j * G.L + 4, i = 4; i < G.L; i += 8, c += 8) if (g[c] === 2) { const t = lots.reduce((n, l) => n + la(l, G.x(c), G.y(c)), passage(G.x(c), G.y(c)) + blocs(G.x(c), G.y(c))); if (t > pire[0]) pire = [t, G.x(c), G.y(c)]; }
  const n = paquet.mailles.filter(m => !m.modele && !m.annexe && !m.portee).length + paquet.inst.reduce((t, i) => t + (portee(i) < Infinity ? 0 : 1 + etages(i)), 0) + pire[0] + (arbres ? 5 : 0);
  return { valeur: n, taux: n / PLAFONDS.appels, ok: n <= PLAFONDS.appels, mesure: `${n} appels de dessin sur ${PLAFONDS.appels} (${part(n, PLAFONDS.appels)})`, points: lots.length || annexes.length || bornes.length ? [pt(pire[1], pire[2], 'le plus de copies à portée')] : [], aide: 'fusionner des maillages de même matériau, ou des lots d\'instances' };
}
/** T600 : les annexes d'un lieu, toutes ensemble, en plus de son paquet. */
function annexes(k) {
  const l = k.paquet.annexes ?? [], o = l.reduce((n, a) => n + a.octets, 0), g = l.reduce((n, a) => n + a.gpu, 0), taux = Math.max(o / ANNEXE.OCTETS, g / ANNEXE.TEXTURES);
  return { valeur: o, taux, ok: taux <= 1, mesure: l.length ? `${l.map(a => a.cle).join(', ')} : ${o} octets sur ${ANNEXE.OCTETS} (${part(o, ANNEXE.OCTETS)}), textures ${(g / 1048576).toFixed(2)} Mio sur 4 (${part(g, ANNEXE.TEXTURES)})` : 'aucune annexe', points: [], aide: 'alléger la vue lointaine : `pixels` plus haut, `sol` plus court, `demi`' };
}
/** T741 : les triangles d'une devanture montée, pièces de son métier comprises. */
const trianglesPres = (q, metier) => [...q.mailles, ...(q.pieces ?? []).map(p => metier?.mailles.find(m => m.nom === p[0])).filter(Boolean)].reduce((n, m) => n + m.idx.length / 3, 0);
/** T736 (docs/lieux/devantures-hd.md) : chaque devanture en haute définition tient dans ses bornes, à part de celles du lieu, ne demande aucun
 *  programme de plus (bases et attributs de la place), ne nomme que des matériaux et textures connus, et sa devanture simple est coupée du lieu. */
function pres(k) {
  const l = k.paquet.pres ?? [], faux = []; let taux = 0;
  for (const { cle, absent, octets, octetsMax, paquet: q, metier } of l) {
    if (absent) { faux.push(`${cle} : ${absent} absent`); continue; }
    const tri = trianglesPres(q, metier), refus = refusPres(q, metier) || (metier && refusMetier(metier)), tex = new Set([...q.tex, ...(metier?.tex ?? []), ...k.paquet.tex].map(t => t.nom)), siens = [...q.mats, ...(metier?.mats ?? [])], mats = [...siens, ...k.paquet.mats];
    taux = Math.max(taux, octets / octetsMax, tri / PRES.TRIANGLES, q.mailles.length / (PRES.APPELS + +!!metier), (q.gpu + (metier?.gpu ?? 0)) / PRES.TEXTURES);
    if (octets > octetsMax) faux.push(`${cle} : ${octets} octets sur ${octetsMax}`);
    if (refus) faux.push(`${cle} : ${refus}`);
    for (const m of siens) for (const n of Object.values(m.tex)) if (!tex.has(n)) faux.push(`${cle} : texture ${n} absente`);
    for (const d of materiauxFaux({ mats: siens.map(m => ({ ...m, tex: {} })), tex: [], mailles: [] })) faux.push(`${cle} : ${d}`);
    for (const m of [...q.mailles, ...(metier?.mailles ?? [])]) for (const d of materiauxFaux({ mats: [], tex: [], mailles: [{ ...m, mat: baseDe({ mats }, m.mat) }] })) faux.push(`${cle} : ${d}`);
    if (!k.paquet.mailles.some(m => m.coupes?.some(c => c[0] === coupePres(cle)))) faux.push(`${cle} : aucun bout ${coupePres(cle)} dans le paquet du lieu`);
  }
  const dits = l.filter(p => !p.absent).map(p => `${p.cle} ${p.octets} octets, ${trianglesPres(p.paquet, p.metier)} triangles, ${p.paquet.mailles.length} appels, ${(p.paquet.gpu / 1048576).toFixed(2)} Mio${p.metier ? ` et ${p.metier.nom} (${p.metier.octets} octets, ${(p.metier.gpu / 1048576).toFixed(2)} Mio)` : ''}`);
  return { valeur: faux.length, taux, ok: !faux.length, mesure: l.length ? `${[...dits, ...faux].join(' ; ')}` : 'aucune devanture en haute définition', points: [], aide: `bornes d'une devanture (PRES, shared/zones.ts) : ${PRES.OCTETS} octets, ${PRES.TRIANGLES} triangles, ${PRES.APPELS} appels, ${PRES.TEXTURES / 1048576} Mio ; sa coupe se bâtit avec le paquet du lieu` };
}
function textures(k) {
  const gpu = k.paquet.gpu - (k.paquet.annexes ?? []).reduce((n, a) => n + a.gpu, 0);
  // T706 : une texture sans un point (coupe à côté de la feuille) peint son maillage d'une couleur au hasard, sans erreur
  const vides = k.paquet.tex.filter(t => !(t.l > 0 && t.h > 0 && t.data.byteLength > 0)).map(t => t.nom);
  return { valeur: Math.round(gpu), taux: gpu / PLAFONDS.textures, ok: gpu <= PLAFONDS.textures && !vides.length, mesure: `textures ${(gpu / 1048576).toFixed(1)} Mio sur 24 (${part(gpu, PLAFONDS.textures)})${vides.length ? ` ; vides : ${vides.join(', ')}` : ''}`, points: [], aide: vides.length ? 'refaire la coupe de ces textures (`voisin._feuille`, `_demi`)' : 'réduire une feuille (dimensions, canaux)' };
}
function materiauxFaux(paquet) {
  const faux = [], tex = new Set(paquet.tex.map(t => t.nom));
  for (const m of paquet.mats) { if (!ATTRIBUTS[m.base]) faux.push(`base ${m.base} inconnue`); for (const n of Object.values(m.tex)) if (!tex.has(n)) faux.push(`texture ${n} absente`); }
  for (const m of paquet.mailles) { const a = Object.keys(m.att).sort().map(n => `${n}:${m.att[n].t}`).join(' '), base = baseDe(paquet, m.mat);
    if (a !== ATTRIBUTS[base] && a !== JOINTS[base]) faux.push(`${m.nom} (${base}) : attributs ${a}`); }
  return faux;
}
function materiaux(k) {
  const { paquet } = k, faux = materiauxFaux(paquet);
  return { valeur: faux.length, ok: !faux.length, mesure: `${paquet.mats.length} matériaux dérivés de ceux de la place, ${faux.length} écart${faux[0] ? ` : ${faux[0]}` : ''}`, points: [], aide: 'donner au maillage les attributs exacts de la géométrie de la place (sinon un programme de plus)' };
}

// ---------------------------------------------------------------- caméra
/** Poses tous les 2 m et huit caps : la caméra à pied du jeu (`jeu/rendu.ts` : `camDist` derrière, `camHeight` ; sans le décalage d'épaule de T1120, 0,3 m, qu'un mur annule) puis `glisseMur`. */
function camera(k) {
  const { G, g, d, cat, monde } = k, z = { aire: monde.sim.aire, cat }, out = [0, 0];
  const dedans = (x, y) => profondeur(cat, x, y) <= 0 || z.aire.some(b => dansBoite(b, x, y)) && !cat.murs?.some(b => dansBoite(b, x, y));
  const sol = solDe(monde.sim), blocs = monde.statics.filter(s => s.kind !== 'circle' && (s.z ?? 0) - sol(s.x, s.y) >= foot.camHeight && Math.min(s.hw, s.hh) >= 0.8);
  let poses = 0, dehors = 0, derriere = [], coupe = [], masse = [], pres = [];
  // une pose tous les 3 m
  for (let j = 6; j < G.H; j += 12) for (let i = 6; i < G.L; i += 12) {
    const c = j * G.L + i, x = G.x(c), y = G.y(c);
    if (g[c] !== 2 || profondeur(cat, x, y) <= 0) continue;
    for (let h = 0; h < 8; h++) {
      const cx = Math.cos(h * Math.PI / 4), cy = Math.sin(h * Math.PI / 4);
      let px = x - cx * foot.camDist, py = y - cy * foot.camDist;
      (k.glisse ?? glisseMur)(z, px, py, cx, cy, out); px += out[0]; py += out[1]; poses++;
      // T572, T573 : contre un palais au milieu du lieu, elle longe le mur et monte (`jeu/camera-mur.ts`)
      const cam = { x: px, y: foot.camHeight, z: -py }, court = !cat.pietons && tenirCamera(suivi(), monde.statics, TAGS_PALAIS, z.aire, false, cam, { x: x + cx * 2, y: foot.camVise, z: -(y + cy * 2) }, x, y, cx, cy, 1, foot.camVise);
      px = cam.x; py = -cam.z;
      if (!court && Math.hypot(px - x, py - y) < PRES_MIN - 1e-6) pres.push(pt(x, y, `cap ${h * 45}, caméra à ${arrondi(Math.hypot(px - x, py - y))} m`));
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
  // T701b : un rideau d'arbres taillés (`z-feuilles`, `z-loin-…-feuilles`) est haut, droit et long comme un mur, sans en être un
  const zone = murs(cat, paquet.mailles.filter(m => !m.modele && !/feuilles/.test(m.mat)).map(m => [m.att.position.a, m.idx]));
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
  return { valeur: v, ok: v <= 10, troncons: ecarts.map(e => [e.n * 8, faux.includes(e)]), mesure: `murs remplacés : écart médian ${med('plan').toFixed(2)} m en plan, ${med('faite').toFixed(1)} m au faîte ; ${faux.length} tronçons sur ${ecarts.length} au-delà de 0,75 m ou 4 m (${v} %, ≤ 10)`,
    points: faux.slice(0, 5).map(e => { const p = e.n * 8 + 4; return pt(cat.x + cat.nx * p, cat.y + cat.ny * p, `côté ${e.cote} : ${e.plan.toFixed(2)} m, faîte ${e.h[0].toFixed(1)} / ${e.h[1].toFixed(1)}`); }),
    aide: 'reprendre les cotes du lointain (shared/zones.ts, decor/palais.ts, lointain.ts) ou les corriger des deux côtés' };
}
/** Ordre du catalogue : un parent avant ses enfants. */
const RANG = z => { const n = HORS_JEU.indexOf(z); return n < 0 ? HORS_JEU.length : n; };
function catalogue(k) {
  const { cat, paquet } = k, faux = [];
  if (paquet.nom !== cat.nom || paquet.version !== cat.version) faux.push(`paquet ${paquet.nom} v${paquet.version}, catalogue ${cat.nom} v${cat.version}`);
  if (JSON.stringify(paquet.sim.aire) !== JSON.stringify(cat.aire.map(boiteAire))) faux.push('aire différente');
  if (!paquet.source.includes('OpenStreetMap')) faux.push('crédit OpenStreetMap absent');
  const noms = nomsPlace();
  // T381 : une zone d'une chaîne (les pièces du paquet parent, `zone-<parent>-…`, se voient dans le jeu), ses maillages convenus
  // T387 : un lieu hors du jeu se juge avec ceux de ses parents qui le sont aussi
  // T500 : et avec ceux que ses liens nomment, leurs parents compris
  const suite = []; for (const file = [cat.nom]; file.length;) { const z = [cat, ...HORS_JEU].find(q => q.nom === file[0]); file.shift(); if (!z || suite.includes(z)) continue; suite.push(z); file.push(z.parent, ...(z.liens ?? []).map(l => l.avec)); }
  const tous = [...ZONES.filter(z => !suite.includes(z)), ...suite.sort((a, b) => RANG(a) - RANG(b))];
  // T494 : les voitures garées de ce paquet-ci (une copie des solides : `garer` y ajoute les leurs)
  const garees = nom => nom === cat.nom && garer({ ...paquet.sim, solides: [...paquet.sim.solides] }, paquet.vie, cat).length > 0;
  faux.push(...defautsChaine(ZONES.some(z => z.nom === cat.nom) ? ZONES : tous, garees).filter(t => t.startsWith(`${cat.nom} :`)));
  if (cat.parent) for (const n of ['porte', ...cat.repli ?? []]) if (!paquet.mailles.some(m => m.nom === n) && !paquet.inst.some(i => i.nom === n)) faux.push(`maillage ${n} absent du paquet`);
  for (const e of ZONES) if (e.parent === cat.nom && !paquet.mailles.some(m => m.nom === `porte-${e.nom}`)) faux.push(`barrière porte-${e.nom} absente du paquet`);
  // T500 : à la porte d'un lien, chacun des deux paquets dessine sa barrière au nom de l'autre
  for (const { a, b, nom } of liens(tous)) if (a && (a.nom === cat.nom || b.nom === cat.nom)) { const n = `porte-${(a.nom === cat.nom ? b : a).nom}${nom ? `-${nom}` : ''}`; if (!paquet.mailles.some(m => m.nom === n)) faux.push(`barrière ${n} absente du paquet`); }
  for (const n of cat.remplace) if (!n.startsWith('zone-') && !noms.has(n)) faux.push(`pièce remplacée ${n} introuvable sur la place`);
  for (const n of cat.horizon ?? []) if (!noms.has(n)) faux.push(`pièce d'horizon ${n} introuvable sur la place`);
  return { valeur: faux.length, ok: !faux.length, mesure: faux.join(' ; ') || `${cat.nom} v${cat.version}, aire identique (${cat.aire.length} boîtes), ${cat.remplace.length} pièces remplacées vues`, points: [], aide: 'recopier l\'aire et la version affichées par tools/map/zones.py dans ZONES' };
}

const SIMPLES = { 'marche-mur-invisible': arrets, 'marche-corps': k => traverse(k, CORPS, 0, 'corps'), 'marche-genou': k => traverse(k, GENOU, 4, 'genou'), 'marche-poches': poches, 'solide-sans-dessin': solidesNus, 'marche-eau': eau,
  'budget-octets': poids, 'budget-triangles': triangles, 'budget-appels': appels, 'budget-textures': textures, 'budget-annexes': annexes, 'budget-pres': pres, 'budget-materiaux': materiaux, porte, raccord, catalogue };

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
/** T505 : part (%) des tronçons faux à moins de `d` m de la porte. */
const avant = (r, d) => { const q = r.troncons.filter(t => t[0] < d); return q.length ? Math.round(1000 * q.filter(t => t[1]).length / q.length) / 10 : Infinity; };
/** Applique les exceptions connues : une règle en échec dont la valeur ne dépasse pas le plafond noté devient « connue ». `des`, `maxAvant` (T505) : en deçà de
 *  `des` m de la porte, le plafond est `maxAvant`. */
export function juger(nom, resultats, exceptions) {
  for (const [id, r] of Object.entries(resultats)) {
    const e = exceptions.find(q => q.zone === nom && q.regle === id);
    if (!r.ok && e && r.valeur <= e.max && (e.des === undefined || avant(r, e.des) <= e.maxAvant)) { r.ok = true; r.connu = e; }
    else if (!r.ok && e) r.mesure += ` ; PIRE que l'exception connue (max ${e.max}${e.des === undefined ? '' : `, ${e.maxAvant} avant ${e.des} m, mesuré ${avant(r, e.des)}`})`;
  }
  return resultats;
}
