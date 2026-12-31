// T361 : contrôle d'acceptation de chaque lieu de `ZONES` (docs/lieux/controle.md), les mêmes règles que `node test/lieu.mjs <nom>`.
// Les lieux eux-mêmes : lieu-1 à lieu-10 (lieu-banc.mjs). Ici, chaque règle est montrée en défaut sur une copie abîmée : d'un lieu déjà monté, on change une pièce (paquet, solides, dessin).
import { expect } from 'vitest';
import { BAS, charger, controler, EAUX, EXCEPTIONS, HORS_JEU, juger, marcher, OEIL, PAS, preparer, ZONES } from './lieu/index.mjs';
import { CHARGES_MAX } from '@shared/zones';
import { defautsCarrefour, sousCarrefour } from './lieu/chaine.mjs';
import { tranches } from './tranches';

// T1203 : 2 fichiers (`lieu-defauts-1` à `lieu-defauts-2.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 2, COUPES = [2];
const T = tranches(PARTS, COUPES), { describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

// Ici, seulement les lieux abîmés plus bas et ceux des carrefours ; chacun est contrôlé dans lieu-1 à lieu-10 (T768).
const ABIMES = ['royale', 'madeleine', 'tuileries', 'carrousel'], TOUS = [...ZONES, ...HORS_JEU], lieux = new Map();
for (const z of TOUS) if (ABIMES.includes(z.nom) || z.carrefour?.length || TOUS.some(q => q.carrefour?.includes(z.nom))) { const { cat, paquet } = await charger(z.nom); lieux.set(z.nom, preparer(cat, paquet)); }
const resultats = new Map(['royale', 'madeleine'].map(nom => [nom, controler(lieux.get(nom))]));

const K = lieux.get('royale'), R = resultats.get('royale'), M = lieux.get('madeleine'), J = lieux.get('tuileries');
/** La règle `id` sur une copie de `k`, jugée aux exceptions connues : elle doit échouer. */
function echoue(k, id, nom = k.cat.nom) {
  const r = juger(nom, controler(k, [id.startsWith('camera') ? 'camera' : id.startsWith('vie') ? 'vie' : id]), EXCEPTIONS)[id];
  expect(r.ok, `${id} : ${r.mesure}`).toBe(false);
  return r;
}
const paquet = (k, p) => ({ ...k, d: k.d, paquet: { ...k.paquet, ...p } });
const boite = (x, y, hw, hh, tag = 'essai', z = 4) => ({ kind: 'box', x, y, hw, hh, tag, z });
/** Copie avec d'autres solides : ce qu'on atteint est recalculé. */
const solides = (k, statics) => ({ ...k, d: k.d, g: marcher(k.G, k.cat, k.monde.sim, statics), monde: { ...k.monde, statics, solidesPaquet: statics } });
const avec = (k, ...s) => solides(k, [...k.monde.statics, ...s]);
/** Copie où `f(x, y)` s'ajoute au dessin. */
function dessine(k, f) { const d = k.d.slice(); for (let c = 0; c < d.length; c++) d[c] |= f(k.G.x(c), k.G.y(c)); return { ...k, d }; }
/** Un point atteint près de (x, y), sans rien de dessiné à `r` m. */
function vide(k, x0, y0, r = 2) {
  const { G, g, d } = k;
  for (let y = y0; ; y += 1) for (let x = x0 - 8; x <= x0 + 8; x += 0.5) { let libre = g[G.c(x, y)] === 2; G.autour(x, y, r, c => { if (d[c]) libre = false; }); if (libre) return [x, y]; }
}
/** Copie dont les murs dessinés entre `x0` et `x1` sont écartés de l'axe de `d` m. */
const ecarter = (k, x0, x1, d) => paquet(k, { mailles: k.paquet.mailles.map(m => { const a = Float32Array.from(m.att.position.a); for (let i = 0; i < a.length; i += 3) if (a[i] > x0 && a[i] < x1) a[i + 2] += Math.sign(a[i + 2]) * d; return { ...m, att: { ...m.att, position: { ...m.att.position, a } } }; }) });
it('T607 : chaque carrefour du catalogue tient son budget avec les vrais paquets, voisins hors du jeu compris', () => {
  const vus = [];
  for (const z of TOUS.filter(q => q.carrefour?.length)) {
    const v = z.carrefour.filter(n => lieux.has(n));
    // T608 : trois voisines gardées au plus, donc chaque groupe de trois ; un lieu y est mesuré sans ce que les autres remplacent (`sousCarrefour`)
    for (let ote = -1; ote < (v.length >= CHARGES_MAX ? v.length : 0); ote++) {
      if (ote < 0 && v.length >= CHARGES_MAX) continue;
      const groupe = [z.nom, ...v.filter((_, i) => i !== ote)], mesures = {};
      for (const n of groupe) { const k = lieux.get(n), autres = groupe.filter(q => q !== n).map(q => lieux.get(q).cat);
        const r = controler(preparer(k.cat, sousCarrefour(k.cat, k.paquet, autres)), ['budget-appels', 'budget-triangles']), t = controler(k, ['budget-textures']);
        mesures[n] = { appels: r['budget-appels'].valeur, triangles: r['budget-triangles'].valeur, textures: t['budget-textures'].valeur }; }
      expect.soft(defautsCarrefour({ nom: z.nom, carrefour: groupe.slice(1) }, mesures), groupe.join()).toEqual([]);
    }
    vus.push(`${z.nom} ${Math.min(v.length + 1, CHARGES_MAX)}`);
  }
  // celui du bout de la rue Tronchet est bien jugé à quatre lieux, pas ignoré faute de voisins
  expect(vus).toContain('tronchet 4');
});
it('T505 : l\'exception de `carrousel` sur le Louvre lointain ne couvre pas l\'arc', () => {
  const k = lieux.get('carrousel'), seul = q => juger('carrousel', controler(q, ['raccord']), EXCEPTIONS).raccord;
  expect(seul(k).connu).toBeTruthy(); expect(seul(ecarter(k, 930, 990, 3)).ok).toBe(false);
});

describe('chaque règle échoue sur une copie abîmée', () => {
  it('marche : dessin ôté, solides ôtés, enclos, solide sans dessin, eau sans bord, porte barrée', () => {
    echoue({ ...K, d: new Uint8Array(K.G.n) }, 'marche-mur-invisible');
    const nu = solides(K, []); echoue(nu, 'marche-corps'); echoue(nu, 'marche-genou');
    const [x, y] = vide(K, 0, 260);
    echoue(avec(K, boite(x, y - 3, 3.5, 0.5), boite(x, y + 3, 3.5, 0.5), boite(x - 3, y, 0.5, 3.5), boite(x + 3, y, 0.5, 3.5)), 'marche-poches');
    echoue(avec(K, boite(x, y, 0.5, 0.5)), 'solide-sans-dessin');
    echoue(solides(J, J.monde.statics.filter(s => s.tag !== 'zone-bassin')), 'marche-eau');
    expect(J.d.some(v => v & EAUX)).toBe(true);
    echoue(avec(K, boite(0, 172, 30, 0.5)), 'porte');
  });
  it('budgets : poids, triangles, appels, textures, attributs', () => {
    echoue({ ...K, d: K.d, cat: { ...K.cat, octetsMax: 1000 } }, 'budget-octets');
    // un lieu ne s'accorde pas plus que la limite commune, ni sur le fichier ni sur ce qui se télécharge
    echoue({ ...paquet(K, { octets: 2_097_153 }), cat: { ...K.cat, octetsMax: 3_000_000 } }, 'budget-octets');
    echoue(paquet(K, { gzip: 1_600_001 }), 'budget-octets');
    const m = K.paquet.mailles.find(q => q.mat === 'vcFlat');
    echoue(paquet(K, { mailles: [...K.paquet.mailles, { ...m, tri: 60_000 }] }), 'budget-triangles');
    echoue(paquet(K, { mailles: [...K.paquet.mailles, ...Array(20).fill({ ...m, tri: 0 })] }), 'budget-appels');
    echoue(paquet(K, { gpu: 24 * 1048576 + 1 }), 'budget-textures');
    // T706 : une texture vide
    echoue(paquet(K, { tex: K.paquet.tex.map((t, i) => (i ? t : { ...t, h: 0, data: t.data.subarray(0, 0) })) }), 'budget-textures');
    echoue(paquet(K, { annexes: [{ cle: 'x', x: 0, y: 0, portee: 150, octets: 400_001, gpu: 0 }] }), 'budget-annexes');
    echoue(paquet(K, { annexes: [{ cle: 'x', x: 0, y: 0, portee: 150, octets: 0, gpu: 5 * 1048576 }], gpu: K.paquet.gpu + 5 * 1048576 }), 'budget-annexes');
    // T736 : une devanture en haute définition juste dans ses bornes passe ; chaque dépassement, un attribut de plus, une coupe absente échouent
    const hote = [...K.paquet.mailles, { ...m, nom: 'coupe', coupes: [['pres/x', 1]] }], devanture = (o, q = {}, mailles = hote) => paquet(K, { mailles, pres: [{ cle: 'x', octets: 400_000, octetsMax: 400_000, ...o,
      paquet: { inst: [], tex: [{ nom: 't' }], mats: [{ nom: 'v', base: 'vcFlat', tex: { map: 't' } }], gpu: 4 * 1048576, mailles: [{ ...m, mat: 'v', idx: { length: 18_000 } }], ...q } }] });
    const jugee = k => controler(k, ['budget-pres'])['budget-pres'];
    expect(jugee(devanture()).mesure).toContain('6000 triangles'); expect(jugee(devanture()).ok).toBe(true); expect(jugee(K).mesure).toMatch(/aucune|triangles/);
    echoue(devanture({ octets: 400_001 }), 'budget-pres'); echoue(devanture({ absent: 'x.txt' }), 'budget-pres'); echoue(devanture({}, {}, K.paquet.mailles), 'budget-pres');
    for (const q of [{ gpu: 4 * 1048576 + 1 }, { mailles: [{ ...m, idx: { length: 18_003 } }] }, { mailles: [m, m, m] }, { inst: [{}] }, { tex: [] }, { mats: [{ nom: 'v', base: 'inconnu', tex: {} }] }, { mailles: [{ ...m, att: {} }] }]) echoue(devanture({}, q), 'budget-pres');
    const { color, ...att } = m.att; expect(color).toBeTruthy();
    echoue(paquet(K, { mailles: [{ ...m, att }] }), 'budget-materiaux');
  });
  it('raccord et catalogue : murs déplacés de 3 m, version et pièce remplacée fausses', () => {
    const deplacer = m => ({ ...m, att: { ...m.att, position: { t: 3, a: m.att.position.a.map((v, i) => i % 3 === 0 ? v + 3 : v) } } });
    echoue(paquet(K, { mailles: K.paquet.mailles.map(deplacer) }), 'raccord');
    echoue({ ...K, d: K.d, cat: { ...K.cat, version: K.cat.version + 1 } }, 'catalogue');
    echoue({ ...K, d: K.d, cat: { ...K.cat, remplace: ['royale-absent'] } }, 'catalogue');
  });
  it('caméra : glissement aveugle, pans à sa hauteur, blocs hauts', () => {
    // un glissement qui ne regarde pas où il pose la caméra (depuis T160 le vrai vérifie sa place, pas seulement ses deux côtés)
    // T421 : 3 m d'avance sur 4,7 m de recul, la borne d'avant
    echoue({ ...K, d: K.d, glisse: (_z, _x, _y, cx, cy, out) => { out[0] = cx * 3; out[1] = cy * 3; return out; } }, 'camera-pres');
    echoue({ ...K, d: K.d, glisse: (_z, _x, _y, cx, cy, out) => { out[0] = -cy * 1.3; out[1] = cx * 1.3; return out; } }, 'camera-derriere');
    echoue(dessine(K, (_x, py) => (py > 200 && py < 450 && py % 3 < PAS ? OEIL | BAS : 0)), 'camera-coupe');
    const blocs = []; for (let by = 210; by < 450; by += 8) for (let bx = -6; bx <= 6; bx += 6) blocs.push(boite(bx, by, 1.5, 1.5));
    echoue({ ...K, d: K.d, monde: { ...K.monde, statics: [...K.monde.statics, ...blocs] } }, 'camera-masse');
  });
  it('vie : tout le monde près de la porte, un passant dans un solide', () => {
    const pres = l => l.filter(q => q.y < 260), monde = m => ({ ...K, d: K.d, monde: { ...K.monde, ...m } });
    echoue(monde({ peuple: { ...K.monde.peuple, liste: pres(K.monde.peuple.liste) } }), 'vie-gens');
    echoue(monde({ garees: pres(K.monde.garees) }), 'vie-autos');
    // les bancs et les terrasses sont sur la place de la Madeleine depuis T556
    echoue({ ...M, d: M.d, monde: { ...M.monde, sieges: M.monde.sieges.filter(q => q.y < 540) } }, 'vie-sieges');
    const q = K.monde.peuple.liste[0];
    echoue(monde({ solidesPaquet: [...K.monde.solidesPaquet, boite(q.x, q.y, 0.5, 0.5)] }), 'vie-solides');
  });
  it('toutes les règles ont leur copie abîmée', () => {
    const essayees = ['budget-annexes', 'budget-pres', 'marche-mur-invisible', 'marche-corps', 'marche-genou', 'marche-poches', 'solide-sans-dessin', 'marche-eau', 'porte', 'budget-octets', 'budget-triangles', 'budget-appels', 'budget-textures', 'budget-materiaux', 'raccord', 'catalogue', 'camera-pres', 'camera-derriere', 'camera-coupe', 'camera-masse', 'vie-gens', 'vie-autos', 'vie-sieges', 'vie-solides'];
    expect(Object.keys({ ...R, ...resultats.get('madeleine') }).sort()).toEqual(essayees.sort());
  });
});
