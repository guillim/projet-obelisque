// T361 : contrôle d'acceptation de chaque lieu de `ZONES` (docs/lieux/controle.md), les mêmes règles que `node test/lieu.mjs <nom>`.
// Puis chaque règle est montrée en défaut sur une copie abîmée : d'un lieu déjà monté, on change une pièce (paquet, solides, dessin).
import { describe, expect, it } from 'vitest';
import { BAS, charger, controler, EAUX, EXCEPTIONS, HORS_JEU, juger, marcher, OEIL, PAS, preparer, ZONES } from './lieu/index.mjs';

const lieux = new Map();
for (const z of [...ZONES, ...HORS_JEU]) { const { cat, paquet } = await charger(z.nom); lieux.set(z.nom, preparer(cat, paquet)); }
const resultats = new Map([...lieux].map(([nom, k]) => [nom, controler(k)]));

describe('lieux', () => {
  for (const { nom } of [...ZONES, ...HORS_JEU]) it(`${nom} : toutes les règles passent, aux exceptions connues près`, () => {
    const r = juger(nom, structuredClone(resultats.get(nom)), EXCEPTIONS);
    expect(Object.entries(r).filter(([, v]) => !v.ok).map(([id, v]) => `${id} : ${v.mesure} ${JSON.stringify(v.points)}`)).toEqual([]);
    // une exception devenue inutile est une ligne à retirer
    for (const e of EXCEPTIONS.filter(e => e.zone === nom)) { expect(resultats.get(nom)[e.regle].ok, `${e.zone} ${e.regle}`).toBe(false); expect(r[e.regle].connu).toBeTruthy(); }
  });
});

const K = lieux.get('royale'), R = resultats.get('royale'), J = lieux.get('tuileries');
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
    const m = K.paquet.mailles.find(q => q.mat === 'vcFlat');
    echoue(paquet(K, { mailles: [...K.paquet.mailles, { ...m, tri: 60_000 }] }), 'budget-triangles');
    echoue(paquet(K, { mailles: [...K.paquet.mailles, ...Array(20).fill({ ...m, tri: 0 })] }), 'budget-appels');
    echoue(paquet(K, { gpu: K.paquet.gpu * 1.1 }), 'budget-textures');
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
    echoue(monde({ sieges: pres(K.monde.sieges.concat({ x: 0, y: 200 })) }), 'vie-sieges');
    const q = K.monde.peuple.liste[0];
    echoue(monde({ solidesPaquet: [...K.monde.solidesPaquet, boite(q.x, q.y, 0.5, 0.5)] }), 'vie-solides');
  });
  it('toutes les règles ont leur copie abîmée', () => {
    const essayees = ['marche-mur-invisible', 'marche-corps', 'marche-genou', 'marche-poches', 'solide-sans-dessin', 'marche-eau', 'porte', 'budget-octets', 'budget-triangles', 'budget-appels', 'budget-textures', 'budget-materiaux', 'raccord', 'catalogue', 'camera-pres', 'camera-derriere', 'camera-coupe', 'camera-masse', 'vie-gens', 'vie-autos', 'vie-sieges', 'vie-solides'];
    expect(Object.keys(R).sort()).toEqual(essayees.sort());
  });
});
