// Le couloir d'une course dégagé dans un lieu (T735) : ce qui se démonte (arbres, bancs, lampadaires, feux, potelets, bornes,
// corbeilles, voitures garées) quitte le paquet fraîchement lu, avant son chantier. Rien n'est ajouté, donc rien de plus à dessiner ;
// le lieu ordinaire, lui, se recharge entier une fois la course finie (zones.ts : `garderZones`). Pur, testé sur les vrais paquets.
import { POSE, type MailleZone, type PaquetZone } from './paquet';

/** Ce qu'une ville démonte pour une course ; façades, kiosques, terrasses, bassins et monuments n'y sont pas. */
export const DEMONTABLES = new Set(['potelet', 'arbre', 'borne', 'reverbere', 'feu', 'corbeille', 'banc'].map(t => `zone-${t}`));
/** Autour d'un objet retiré : ses pièces fondues dans un maillage commun (m) ; sous BAS m, un feuillage est un massif ; un houppier de jardin tient dans COURONNE m. */
const PIECE = 1.1, GRANDE = 8, BAS = 2, COURONNE = 5;
/** Un rideau d'arbres taillés (tools/lieux/commun/rideau_taille.py) : hauteur d'une face, et pas d'un rang au plus (m). */
const FACE = 8, RANG = 14;

/** `distance` : au bord du couloir, négative dedans (T737b : sa largeur change le long du tour) ; `bande` : en deçà, rien de fondu ne reste ; `large` : en deçà, un objet gêne (m). */
export function deblayer(p: PaquetZone, distance: (x: number, y: number) => number, bande: number, large: number): void {
  const pris = (x: number, y: number) => distance(x, y) < large;
  const tous = p.sim.solides, otes = new Set(tous.filter(s => DEMONTABLES.has(s.tag) && pris(s.x, s.y)));
  if (otes.size) p.sim.solides = tous.filter(s => !otes.has(s));
  for (const i of p.inst) {
    const q: number[] = [];
    for (let k = 0; k < i.poses.length; k += POSE) if (!pris(i.poses[k], -i.poses[k + 2])) for (let j = 0; j < POSE; j++) q.push(i.poses[k + j]);
    if (q.length < i.poses.length) i.poses = new Float32Array(q);
  }
  p.inst = p.inst.filter(i => i.poses.length > 0);
  p.vie.garees = p.vie.garees.filter(g => !pris(g[0], g[1]));
  p.vie.mobilier = p.vie.mobilier.filter(m => !pris(m[1] as number, m[2] as number));
  const arbres = tous.filter(s => s.tag === 'zone-arbre'), pieces = [...otes].filter(s => s.tag !== 'zone-arbre');
  for (const m of p.mailles) {
    if (m.modele || !m.nom.startsWith(`${p.nom}-`)) continue;
    if (m.mat === 'vcFlat') tailler(m, (x, y) => distance(x, y) >= bande && pieces.every(s => (x - s.x) ** 2 + (y - s.y) ** 2 >= PIECE * PIECE));
    // T737b : les houppiers des jardins restaient suspendus à 4 m au-dessus de la piste, leurs troncs partis
    else if (m.mat === 'z-ajoure') tailler(m, (x, y) => { const s = proche(arbres, x, y); return distance(x, y) >= bande && !(s && otes.has(s) && (x - s.x) ** 2 + (y - s.y) ** 2 < COURONNE * COURONNE); }, null, Infinity);
    else if (m.mat === 'z-feuilles') {
      const c = carres(m), retire = (x: number, y: number) => otes.has(proche(arbres, x, y)!); fermerRangs(m, c, arbres, s => otes.has(s));
      tailler(m, (x, y, z) => (z < BAS ? distance(x, y) >= bande : !retire(x, y)), c);
    }
  }
}
/** L'arbre le plus proche : un feuillage taillé en rideau est d'un seul tenant, chacun a sa part. */
function proche<T extends { x: number; y: number }>(l: readonly T[], x: number, y: number): T | null {
  let r: T | null = null, m = Infinity; for (const s of l) { const d = (x - s.x) ** 2 + (y - s.y) ** 2; if (d < m) { m = d; r = s; } } return r;
}
/** Le centre (x, y, z de la simulation) de la nappe de chaque triangle : une carte de feuilles part entière ou reste entière. */
function carres(m: MailleZone): Float32Array {
  const a = m.att.position.a, idx = m.idx, par = Int32Array.from({ length: a.length / 3 }, (_, i) => i), somme = new Float64Array(par.length * 4), r = new Float32Array(idx.length);
  const tete = (i: number): number => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let k = 0; k < idx.length; k += 3) { par[tete(idx[k])] = tete(idx[k + 1]); par[tete(idx[k + 2])] = tete(idx[k + 1]); }
  for (let i = 0; i < par.length; i++) { const j = tete(i) * 4; somme[j] += a[i * 3]; somme[j + 1] -= a[i * 3 + 2]; somme[j + 2] += a[i * 3 + 1]; somme[j + 3]++; }
  for (let k = 0; k < idx.length; k += 3) { const j = tete(idx[k]) * 4, n = somme[j + 3]; r[k] = somme[j] / n; r[k + 1] = somme[j + 1] / n; r[k + 2] = somme[j + 2] / n; }
  return r;
}
/** Un rang taillé coupé par la piste montrait son dedans, ouvert : une face de l'arbre retiré est tournée en travers de chaque bout. Rien de plus à dessiner. */
function fermerRangs<T extends { x: number; y: number }>(m: MailleZone, c: Float32Array, arbres: readonly T[], retire: (s: T) => boolean): void {
  const a = m.att.position.a, idx = m.idx, faits = new Map<T, number[]>();
  for (let k = 0; k + 5 < idx.length; k += 6) {
    // une face : deux triangles d'une même nappe, plus haute que les cartes d'un arbre rond
    if (c[k + 2] < BAS || c[k] !== c[k + 3] || c[k + 1] !== c[k + 4]) continue;
    const s = [...new Set(idx.subarray(k, k + 6))]; if (s.length !== 4) continue;
    const h = s.map(i => a[i * 3 + 1]); if (Math.max(...h) - Math.min(...h) < FACE) continue;
    const r = proche(arbres, c[k], c[k + 1])!; if (!retire(r)) continue;
    const bas = s.filter((_, i) => h[i] < c[k + 2]); if (bas.length !== 2) continue;
    // le sens du rang (tx, ty) : le bas de la face ; son côté : de quel bord de l'arbre elle est
    let tx = a[bas[1] * 3] - a[bas[0] * 3], ty = a[bas[0] * 3 + 2] - a[bas[1] * 3 + 2]; const n = Math.sqrt(tx * tx + ty * ty); if (n < 1) continue; tx /= n; ty /= n;
    const deja = faits.get(r) ?? []; faits.set(r, deja);
    for (const sens of [1, -1]) {
      // l'arbre suivant du rang : s'il reste, son bloc s'arrête à mi-chemin
      let v: T | null = null, d = RANG;
      for (const o of arbres) { const u = ((o.x - r.x) * tx + (o.y - r.y) * ty) * sens, w = Math.abs((o.y - r.y) * tx - (o.x - r.x) * ty); if (u > 0.5 && u < d && w < 2.5) { d = u; v = o; } }
      const cap = Math.sign(tx * sens) || 1; if (!v || retire(v) || deja.includes(cap)) continue;
      const bord = (c[k + 1] - r.y) * tx - (c[k] - r.x) * ty, tour = Math.sign(bord) === sens ? 1 : -1, l = 2 * Math.abs(bord) / n, mx = (r.x + v.x) / 2, my = (r.y + v.y) / 2;
      for (const i of s) { const u = ((a[i * 3] - c[k]) * tx + (-a[i * 3 + 2] - c[k + 1]) * ty) * l * tour; a[i * 3] = mx - ty * u; a[i * 3 + 2] = -(my + tx * u); }
      for (const q of [k, k + 3]) { c[q] = v.x; c[q + 1] = v.y; }
      deja.push(cap); break;
    }
  }
}
/** Retire d'un maillage les triangles que `reste` refuse, d'après leur centre (ou celui de leur nappe) ; un triangle plus long que `grande` m reste. */
function tailler(m: MailleZone, reste: (x: number, y: number, z: number) => boolean, centres: Float32Array | null = null, grande = GRANDE): void {
  const a = m.att.position.a, idx = m.idx;
  const garde = (k: number): boolean => {
    if (centres) return reste(centres[k], centres[k + 1], centres[k + 2]);
    const i = idx[k] * 3, j = idx[k + 1] * 3, l = idx[k + 2] * 3;
    if (Math.max(a[i], a[j], a[l]) - Math.min(a[i], a[j], a[l]) > grande || Math.max(a[i + 2], a[j + 2], a[l + 2]) - Math.min(a[i + 2], a[j + 2], a[l + 2]) > grande) return true;
    return reste((a[i] + a[j] + a[l]) / 3, -(a[i + 2] + a[j + 2] + a[l + 2]) / 3, 0);
  };
  const suite = (de: number, a2: number): number[] => { const q: number[] = []; for (let k = de; k < a2; k += 3) if (garde(k)) q.push(idx[k], idx[k + 1], idx[k + 2]); return q; };
  // les bouts qu'une annexe remplace (`coupes`) sont rangés à la fin : chacun garde son compte
  let de = idx.length - (m.coupes ?? []).reduce((n, c) => n + c[1] * 3, 0);
  const tout = suite(0, de);
  if (m.coupes) m.coupes = m.coupes.map(([cle, n]): [string, number] => { const q = suite(de, de += n * 3); tout.push(...q); return [cle, q.length / 3]; });
  if (tout.length === idx.length) return;
  m.idx = idx instanceof Uint32Array ? new Uint32Array(tout) : new Uint16Array(tout); m.tri = tout.length / 3;
}
