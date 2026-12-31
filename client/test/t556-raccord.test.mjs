// T556 (docs/lieux/madeleine.md) : la rue Royale et la place de la Madeleine, un lieu coupé en deux à y = 443. Lu dans les paquets publiés, sans navigateur.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ZONES } from '@shared/zones';
import { EXCEPTIONS } from './lieu/exceptions.mjs';
import { rueEtPlace } from './blocs-zone.mjs';

const { rue, place, paquet } = await rueEtPlace(), PORTE = 443;
const lot = (p, f) => p.mailles.filter(m => !m.modele && f(m.nom));
/** Les triangles de maillages : neuf coordonnées et neuf couleurs, sommets rangés, et le matériau ; `dx` décale en x. */
function triangles(ms, dx = 0) {
  const r = [];
  for (const m of ms) { const P = m.att.position.a, C = m.att.color?.a, s = i => [P[i * 3] + dx, P[i * 3 + 1], P[i * 3 + 2], ...(C ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : [])];
    for (let i = 0; i < m.idx.length; i += 3) r.push({ mat: m.mat, v: [m.idx[i], m.idx[i + 1], m.idx[i + 2]].map(s) }); }
  return r;
}
const milieu = t => [0, 1, 2].map(k => (t.v[0][k] + t.v[1][k] + t.v[2][k]) / 3);
/** À 5 mm et 1,5 % de couleur près (les octets du paquet arrondissent), quel que soit le premier sommet. */
const pareils = (a, b) => a.v[0].length === b.v[0].length && [0, 1, 2].some(d => a.v.every((s, i) => s.every((c, k) => Math.abs(c - b.v[(i + d) % 3][k]) < (k < 3 ? 0.005 : 0.015))));
/** Ceux de `a` sans pareil dans `b`, et leur part. */
const absents = (a, b, mat) => manquants(a, b, mat).length / a.length;
function manquants(a, b, mat = false) {
  const G = new Map(), cle = (x, y, z) => `${x},${y},${z}`; for (const t of b) { const k = cle(...milieu(t).map(c => Math.floor(c * 10))); G.has(k) ? G.get(k).push(t) : G.set(k, [t]); }
  return a.filter(t => { const m = milieu(t); for (let q = 0; q < 8; q++) { const l = G.get(cle(...m.map((c, k) => Math.floor(c * 10 + (q >> k & 1 ? 0.1 : -0.1))))); if (l?.some(u => (!mat || u.mat === t.mat) && pareils(t, u))) return false; } return true; });
}
/** T673 : `t` est recouvert par des triangles de `r` du même matériau, dans son plan à 2 cm : la même surface, taillée autrement. Jugé en 78 points du triangle. */
function pave(t, r) {
  const V = s => new THREE.Vector3(s[0], s[1], s[2]), [a, b, c] = t.v.map(V), plan = new THREE.Plane().setFromCoplanarPoints(a, b, c), o = new THREE.Vector3(), N = 12;
  const ici = r.filter(u => u.mat === t.mat && u.v.every(s => Math.abs(plan.distanceToPoint(V(s))) < 0.02)).map(u => new THREE.Triangle(...u.v.map(V)));
  for (let i = 0; i < N; i++) for (let j = 0; i + j < N; j++) {
    const p = a.clone().addScaledVector(b.clone().sub(a), (i + 1 / 3) / N).addScaledVector(c.clone().sub(a), (j + 1 / 3) / N);
    if (!ici.some(u => u.closestPointToPoint(p, o).distanceTo(p) < 0.02)) return false;
  }
  return true;
}

describe('T556 : la rue Royale et la Madeleine', () => {
  it('chaîne : place, rue, Madeleine, Tronchet ; la page garde le protocole du serveur en place', () => {
    const z = n => ZONES.find(q => q.nom === n);
    expect([z('madeleine').parent, z('tronchet').parent, z('madeleine').y, z('madeleine').proto]).toEqual(['royale', 'madeleine', PORTE, 1]);
    expect(Math.min(z('tronchet').y - PORTE, PORTE - z('royale').y)).toBeGreaterThanOrEqual(210);
  });
  it('l\'église vue de la rue est la vraie : mêmes triangles, mêmes couleurs, même matériau (témoin décalé de 5 cm)', () => {
    const loin = lot(rue.paquet, n => n.startsWith('loin-madeleine-eglise')), vraie = triangles(lot(place.paquet, n => n.startsWith('madeleine-eglise')));
    expect(triangles(loin).length).toBeGreaterThan(1200); expect(absents(triangles(loin), vraie, true)).toBe(0); expect(absents(triangles(loin, 0.05), vraie, true)).toBeGreaterThan(0.9);
    for (const n of ['z-eglise', 'z-eglise-dos']) { const m = p => p.mats.find(q => q.nom === n); expect(m(rue.paquet).coul).toEqual(m(place.paquet).coul); }
  });
  it('sa silhouette et sa profondeur sont les mêmes de la Concorde et de toute la rue', () => {
    const scene = ms => { const g = new THREE.Group(); for (const m of ms) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.att.position.a), 3)); b.setIndex([...m.idx]); g.add(new THREE.Mesh(b, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); } g.updateMatrixWorld(true); return g; };
    const loin = scene(lot(rue.paquet, n => n.startsWith('loin-madeleine-eglise'))), vraie = scene(lot(place.paquet, n => n.startsWith('madeleine-eglise'))), r = new THREE.Raycaster(), d = new THREE.Vector3();
    /** Sur 496 rayons : ceux qui touchent l'une et pas l'autre, ceux dont la touche diffère de plus de 5 cm, ceux qui touchent la vraie. */
    const ecart = (x, y, sans) => { let trous = 0, loins = 0, touches = 0; const o = new THREE.Vector3(x, 2.9, -y);
      for (let i = -15; i <= 15; i++) for (let j = 0; j <= 15; j++) { r.set(o, d.set(i * 1.6 - x, 1 + j * 2.1 - 2.9, -503 + y).normalize()); const a = sans ? undefined : r.intersectObject(loin, true)[0], b = r.intersectObject(vraie, true)[0];
        if (b) touches++; if (!a !== !b) trous++; else if (a && Math.abs(a.distance - b.distance) > 0.05) loins++; }
      return [trous, loins, touches]; };
    for (const [x, y] of [[0, 15], [3, 104], [0, 210], [-10, 375], [12, 425], [-18, 435]]) { const [trous, loins, t] = ecart(x, y); expect(t, `${x} ; ${y}`).toBeGreaterThan(200); expect(trous, `${x} ; ${y}`).toBeLessThanOrEqual(2); expect(loins, `${x} ; ${y}`).toBeLessThanOrEqual(5); }
    expect(ecart(0, 210, true)[0]).toBeGreaterThan(200);
  }, 60000);
  it('chaque vue lointaine ne montre que de vrais triangles de l\'autre lieu, les siens passé la porte', () => {
    // les bordures et le sol se rejoignent dans un même maillage ; les façades de la place ont leur atlas : positions et couleurs seules
    const rRue = triangles(lot(rue.paquet, n => n.startsWith('royale-'))), rPlace = triangles(lot(place.paquet, n => n.startsWith('madeleine-')));
    const vPlace = triangles(lot(rue.paquet, n => n.startsWith('loin-madeleine-'))), vRue = triangles(lot(place.paquet, n => n.startsWith('repli-royale-')));
    expect(vPlace.length).toBeGreaterThan(5000); expect(vRue.length).toBeGreaterThan(3500);
    // seuls ajouts : les troncs de loin, un prisme au pied de chaque arbre de l'autre lieu
    const poses = paquet.inst[0].poses, auTronc = t => { const [x, , z] = milieu(t); for (let i = 0; i < poses.length; i += 5) if (Math.hypot(poses[i] - x, poses[i + 2] - z) < 0.4) return true; return false; };
    // T566 : un commerce de l'autre lieu y tient en deux aplats, une glace de 0 à 3 m et un bandeau de 3 à 3,6 m
    const aplat = t => t.v.every(s => [0, 3, 3.6].some(z => Math.abs(s[1] - z) < 0.005));
    // T601 : la place range dans la coupe de son annexe ce qui passe la porte du boulevard Malesherbes et taille son sol au plan de la porte (x -64,3) ; la vue de la rue,
    // bâtie avant, garde ces triangles entiers. T673 : admis là où les morceaux de la place recouvrent le triangle entier, pas plus (un sol perdu ne passe pas), où qu'il soit :
    // la coupe prend aussi, au nord du débouché, ce qui est à l'ouest de x -79,6
    // T678 : le pignon au nord du débouché du boulevard (plan y 563, x de -76,8 à -64,8). `degager` (T571) le taille dans la place autour de la façade de `malesherbes`
    // qui s'y adosse (19,9 m dans son paquet v6 ; 12 m quand `madeleine` v6 fut bâti) ; la vue de la rue, tirée du brouillon sans voisin, le garde entier depuis 12 m.
    // Admis dans ce plan seulement, et tant que la place en garde le haut
    const pignonNord = t => t.v.every(s => Math.abs(s[2] + 563) < 0.02 && s[0] > -76.85 && s[0] < -64.75 && s[1] > 11.95);
    expect(rPlace.filter(t => pignonNord(t) && t.v.every(s => s[1] > 19.85)).length).toBeGreaterThan(0);
    for (const [v, r] of [[vPlace, rPlace], [vRue, rRue]]) { const m = manquants(v, r); expect(m.length).toBeLessThan(v.length * 0.15); expect(m.filter(t => !pave(t, r) && !(v === vPlace && pignonNord(t)) && (t.mat !== 'vcFlat' || !(auTronc(t) || aplat(t))))).toEqual([]); }
    expect(manquants(vPlace, rPlace).filter(pignonNord).length).toBe(2);
    // témoin : sans le bout coupé du sol de la place, ce recouvrement manque
    const entier = manquants(vPlace, rPlace).filter(t => pave(t, rPlace)), coupe = new Set(triangles(lot(place.paquet, n => n === 'madeleine-sol').map(m => ({ ...m, idx: m.idx.slice(m.idx.length - 3 * m.coupes.reduce((s, c) => s + c[1], 0)) }))).map(t => JSON.stringify(t.v)));
    expect(coupe.size).toBeGreaterThan(0); expect(entier.filter(t => !pave(t, rPlace.filter(u => !coupe.has(JSON.stringify(u.v))))).length).toBeGreaterThan(0);
    expect(absents(vPlace, rRue)).toBeGreaterThan(0.9);
  });
  it('le sol est la même feuille des deux côtés de la porte : rien n\'y change en passant', () => {
    for (const n of ['sol', 'sol-c', 'sol-m', 'feuilles']) { const t = p => p.tex.find(q => q.nom === n); expect([t(rue.paquet).l, t(rue.paquet).h]).toEqual([t(place.paquet).l, t(place.paquet).h]); expect(Buffer.compare(Buffer.from(t(rue.paquet).data), Buffer.from(t(place.paquet).data)), n).toBe(0); }
    for (const n of ['z-sol', 'z-peinture', 'z-bordure', 'z-mur', 'z-mur-dos']) { const m = p => p.mats.find(q => q.nom === n); expect(m(rue.paquet), n).toEqual(m(place.paquet)); }
  });
  it('rien de perdu : solides, arbres et mobilier du lieu d\'avant (v22), chacun d\'un seul côté', () => {
    expect([paquet.sim.solides.length, paquet.inst[0].poses.length / 5, paquet.vie.mobilier.length]).toEqual([276, 86, 146]);   // T709 : deux potelets de plus à la traversée de la rue de Sèze, ôtés par T726 : la voiture les accrochait ; T601 : les six boîtes des chaînes en travers du boulevard Malesherbes parties avec la coupe de l'annexe (-6)
    //   // T563 : six boîtes d'arceau au lieu d'une (+5), plus de boîte des scooters (-1)
    const compte = tag => paquet.sim.solides.filter(s => s.tag === tag).length;
    expect(['zone-banc', 'zone-kiosque', 'zone-terrasse', 'zone-reverbere', 'zone-feu', 'zone-arbre'].map(compte)).toEqual([7, 12, 3, 38, 10, 86]);
    // T566 : une terrasse de moins, deux haies devant chacun de trois commerces, six longueurs de chaîne au boulevard Malesherbes
    expect(compte('zone-haie')).toBe(6);
    // T601, T673 : ce débouché est une porte ; ces six solides la barraient, elle ouverte. Les chaînes restent dessinées dans le bout fermé (`coupes`), et rien ne se tient plus en travers
    expect(paquet.sim.solides.filter(s => s.x < -64 && s.y > 493 && s.y < 563)).toEqual([]);
    expect(place.paquet.mailles.filter(m => m.coupes?.some(c => c[0] === 'malesherbes')).map(m => m.nom)).toContain('madeleine-mobilier');
    expect(rue.paquet.sim.solides.length + place.paquet.sim.solides.length).toBe(276);
  });
  it('boutiques et dôme posés (T566), chaque lieu tient sous ses plafonds', () => {
    for (const z of [rue, place]) {
      const p = z.paquet, tri = p.mailles.reduce((t, m) => t + (m.modele ? 0 : m.tri), 0), appels = p.mailles.filter(m => !m.modele).length;
      expect(tri).toBeLessThan(60000); expect(appels).toBeLessThanOrEqual(40); expect(p.gpu / 1048576).toBeLessThan(24); expect(p.octets).toBeLessThan(2097152);
    }
    // T609 (`rues-liaison.md`, « Décision après T601 ») : la place, lieu à plusieurs portes, a une exception d'appels, 55 au plus ; aucune autre exception de budget
    const budgets = EXCEPTIONS.filter(e => /^budget/.test(e.regle) && ['royale', 'madeleine'].includes(e.zone));
    expect(budgets.map(e => [e.zone, e.regle])).toEqual([['madeleine', 'budget-appels']]); expect(budgets[0].max).toBeLessThanOrEqual(55);
  });
});
