// B1091 : un corps au sec près d'un bassin repart toujours de là où il est (serré entre la margelle et une haie, il glisse le long), sans jamais entrer
// dans l'eau ni sauter. Même règle à pied, sur tout engin, relevé d'une chute, descendu de voiture ou retombé d'un saut. Les bords de B1084 : t1084.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_WALKER, ecartBassin, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { makePeds, stepKnocked } from '@shared/peds';
import { fixesPres, fermerZone, ouvrirZone, staticGap, STATICS } from '@shared/world';
import { dansAire, ZONES } from '@shared/zones';
import { GENRES } from '@shared/montures';
import { M_ROULE, makeMonture, pasTrott } from '@shared/trottinette';
import { charger } from './lieu/index.mjs';

const DT = 1 / 60, ouvertes = [], autour = { cars: [], props: [], gens: [], n: 0 }, sprint = { ...DEFAULT_WALKER, speed: 9 };
// m : partir, c'est s'éloigner d'autant en 2 s, au moins dans un des seize caps ; l'ancien blocage n'en faisait pas 0,3
const PARTI = 0.5, CAPS = 16;
const ouvrir = async n => { const { paquet } = await charger(n), Z = ZONES.find(z => z.nom === n); ouvrirZone(paquet.sim, Z.porte); ouvertes.push(Z); return paquet.sim.solides; };
afterEach(() => { for (const Z of ouvertes.splice(0)) fermerZone(Z.nom, Z.porte); });
const trier = (P, n) => P.filter((_, i) => i % Math.ceil(P.length / n) === 0);
const horsObjets = (x, y) => (fixesPres(x, y) ?? []).every(k => STATICS[k].tag === 'zone-bassin' || staticGap(STATICS[k], x, y) > 0);

/** Places tous les 25 cm à moins de 1,6 m de l'eau, ni dedans ni dans un objet. `joint` : au sec, on va de là au large ; sinon c'est un creux entre
 *  les boîtes du bassin, d'où l'on sort en traversant l'eau. */
function bords(solides) {
  const pas = 0.25, sec = new Map(), mouille = new Set(), P = [], file = [];
  for (const s of solides) if (s.tag === 'zone-bassin') {
    const r = Math.hypot(s.hw, s.hh) + 1.6;
    for (let i = Math.ceil((s.x - r) / pas); i * pas <= s.x + r; i++) for (let j = Math.ceil((s.y - r) / pas); j * pas <= s.y + r; j++) {
      const k = `${i} ${j}`, x = i * pas, y = j * pas; if (sec.has(k) || mouille.has(k)) continue;
      const e = ecartBassin(x, y); if (e <= 0) { mouille.add(k); continue; }
      const p = { i, j, x, y, joint: e >= 1.4 }; sec.set(k, p); if (p.joint) file.push(p);
      if (e < 1.6 && dansAire(x, y, WALKER_R) && horsObjets(x, y)) P.push(p);
    }
  }
  for (const p of file) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = sec.get(`${p.i + a} ${p.j + b}`); if (q && !q.joint) { q.joint = true; file.push(q); } }
  return P;
}
/** Un seul calcul par lieu : rouvert, un lieu a les mêmes solides. */
const deja = new Map(), bordsDe = async nom => { const S = await ouvrir(nom); return deja.get(nom) ?? deja.set(nom, bords(S)).get(nom); };
const monture = g => { const m = makeMonture(); m.e = M_ROULE; m.genre = g; return m; };
/** Le corps en (x, y), manche tenu au cap h pendant `n` pas, à pied (g = -1) ou sur l'engin g ; `eau` : il y est entré. */
function aller(g, x, y, h, n, w = makeWalker(x, y, h), m = monture(Math.max(0, g))) {
  const c = Math.cos(h), s = Math.sin(h); let eau = false; w.z ??= 0;
  for (let i = 0; i < n; i++) { if (g < 0) stepWalker(w, c, s, sprint, [], DT); else pasTrott(m, [], w, c, s, autour, DT); if (!m.rel.air && ecartBassin(w.x, w.y) <= 0) eau = true; }
  return { x: w.x, y: w.y, eau };
}
/** Le plus loin où l'un des caps mène en 2 s, et s'il fait passer par l'eau. */
function partir(g, x, y) {
  let d = 0, eau = false;
  for (let k = 0; k < CAPS && d < PARTI; k++) { const r = aller(g, x, y, k * 2 * Math.PI / CAPS + 0.003, 120); d = Math.max(d, Math.hypot(r.x - x, r.y - y)); eau ||= r.eau; }
  return { d, eau };
}
const dit = (g, x, y, r) => [g < 0 ? 'à pied' : GENRES[g].nom, +x.toFixed(2), +y.toFixed(2), +r.d.toFixed(3), r.eau];

export const casReleve = () => it('le cas relevé aux Tuileries : entre la margelle et la haie, à pied et sur tout engin, on repart', async () => {
  await ouvrir('tuileries');
  for (let g = -1; g < GENRES.length; g++) { const r = partir(g, 557.13, 36.53); expect(r.d, dit(g, 557.13, 36.53, r).join(' ')).toBeGreaterThanOrEqual(PARTI); expect(r.eau).toBe(false); }
  // la trottinette partie de (547 ; 46) vers l'est
  const f = aller(0, 547, 46, 0, 600); expect(f.eau).toBe(false);
  for (const g of [-1, 0]) { const r = partir(g, f.x, f.y); expect(r.d, dit(g, f.x, f.y, r).join(' ')).toBeGreaterThanOrEqual(PARTI); }
});

export const bassins = lieux => describe.each(lieux)('bassins de %s', nom => {
  it('de tout le bord, à pied, sur tout engin, on repart ; là où une course s\'arrête aussi', async () => {
    const P = await bordsDe(nom), fautes = []; let n = 0;
    for (let g = -1; g < GENRES.length; g++) {
      const fins = new Map();
      for (const p of trier(P, g < 0 ? 500 : 90)) {
        const r = partir(g, p.x, p.y); n++; if (r.d < PARTI || (r.eau && p.joint)) fautes.push(['départ', ...dit(g, p.x, p.y, r)]);
        for (let k = 0; k < 4; k++) { const f = aller(g, p.x, p.y, k * Math.PI / 2 + p.i % 4 * Math.PI / 8 + 0.005, 90); if (f.eau && p.joint) fautes.push(['course', g, p.x, p.y, k]); if (ecartBassin(f.x, f.y) < 0.6) fins.set(`${f.x.toFixed(1)} ${f.y.toFixed(1)}`, f); }
      }
      for (const f of trier([...fins.values()], g < 0 ? 200 : 40)) { const r = partir(g, f.x, f.y); n++; if (r.d < PARTI) fautes.push(['arrivée', ...dit(g, f.x, f.y, r)]); }
    }
    expect(n).toBeGreaterThan(500); expect(fautes).toEqual([]);
  });
  it('relevé d\'une chute, retombé d\'un saut en engin ou descendu de voiture, on repart', async () => {
    const P = await bordsDe(nom), fautes = [];
    for (const p of trier(P, 100)) for (let k = 0; k < 4; k++) {
      const h = k * Math.PI / 2 + p.i % 4 * Math.PI / 8 + 0.005, c = Math.cos(h), s = Math.sin(h);
      const corps = makePeds(1, 1)[0]; corps.st = makeWalker(p.x, p.y, 0); corps.st.vx = 9 * c; corps.st.vy = 9 * s; corps.down = 2;
      for (let i = 0; i < 180; i++) { stepKnocked(corps, DT); if (p.joint && ecartBassin(corps.st.x, corps.st.y) <= 0) { fautes.push(['chute dans l\'eau', p.x, p.y, k]); break; } }
      let r = partir(-1, corps.st.x, corps.st.y); if (r.d < PARTI) fautes.push(['chute', ...dit(-1, corps.st.x, corps.st.y, r)]);
      // en l'air vers le bassin, à 1 m de haut : il retombe où il peut, puis 5 s pour s'en tirer
      const g = (p.i + p.j + 1000 * GENRES.length) % GENRES.length, w = makeWalker(p.x - 4 * c, p.y - 4 * s, h), m = monture(g); w.z = 1; m.v = 9; Object.assign(m.rel, { air: true, z: 1, vz: 2 });
      for (let i = 0; i < 300; i++) pasTrott(m, [], w, 0, 0, autour, DT);
      if (m.rel.air || ecartBassin(w.x, w.y) <= 0) fautes.push(['saut', g, p.x, p.y, k]); r = partir(g, w.x, w.y); if (r.d < PARTI) fautes.push(['après le saut', ...dit(g, w.x, w.y, r)]);
      // la portière donne à 1,9 m de l'axe (`poserACote`), même quand rien n'y est libre
      const v = makeWalker(p.x - 1.9 * s, p.y + 1.9 * c, h); if (dansAire(v.x, v.y, 1)) { let d = 0; for (let q = 0; q < CAPS && d < PARTI; q++) { const f = aller(-1, v.x, v.y, q * Math.PI / 8 + 0.003, 300); if (ecartBassin(f.x, f.y) > 0) d = Math.max(d, Math.hypot(f.x - v.x, f.y - v.y)); } if (d < PARTI) fautes.push(['voiture', v.x, v.y, d]); }
    }
    expect(fautes).toEqual([]);
  });
});
