// T825, raccord (ii) `pontneuf`–`orfevres` : du quai d'`arts` au bout est d'`orfevres` et retour, à pied et en voiture, le long des bords, à la porte et au bout,
// avec le vrai moteur, les vrais paquets, le vrai marcheur et la vraie voiture (chemins : `lieu/route.mjs`).
import { expect, vi } from 'vitest';
import { DEFAULT_WALKER, stepWalker, makeWalker } from '@shared/walker';
import { SPRINT } from '@shared/sprint';
import { ouvrirZone, staticGap, stepClosures } from '@shared/world';
import { DEFAULT_CAR, ecartV, makeCar, rayonV, stepCar } from '@shared/car';
import { charger } from './lieu/index.mjs';
import { allures, libre, monterDuo, versPorte } from './lieu/passage.mjs';
import { chaine, route } from './lieu/route.mjs';
import { cat, depuis, passer } from './porte-voiture.mjs';
import { brancher, H, pas, poser, rouler } from './t550-conduite.mjs';
import { tranches } from './tranches';

// T1203 : 6 fichiers (`t825-traversees-1` à `t825-traversees-6.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 6, COUPES = [3, 6, 8, 11, 18];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

// les copies et la décompression ne jouent aucun rôle dans un trajet (comme t824)
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });

const Q = cat('orfevres'), N = cat('notredame'), packs = [], DT = 1 / 60;
let sims, amont, aval;
// pour `poser` : la chaîne, puis 26 s dans le lieu d'où l'on part, le temps que le précédent se ferme
const haltes = (de, x, y) => [...chaine(de).slice(0, -1), [...depuis(de, 20, 0), de], [x, y, de, 26]];
beforeAll(async () => { brancher(vi); H.etapes = 2700; packs.push(await charger('pontneuf'), await charger('orfevres')); sims = monterDuo(...packs); amont = monterDuo(await charger('arts'), packs[0])[0]; aval = monterDuo(packs[1], await charger('notredame'))[1]; }, 120_000);
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); H.etapes = 0; });

// de la fin d'`arts` à la porte d'`orfevres`, par la tête du Pont Neuf
const APPROCHE = [[1420, -84], [1500, -63.6], [1580, -46], [1660, -33], [1736, -22], [1746.5, -45], [1743, -130], [1741.5, -182], [1739.5, -212], [1768, -228], [1809, -250], [1850, -271]];
const DEPART = [1746.5, -45];
// trottoir nord (côté Palais), chaussée, trottoir sud (côté Seine) ; le bout est à 8 m de la porte vers `notredame`
const TROTTOIRS = {
  'le trottoir nord': [[1875, -276], [1900, -290], [1950, -313], [2000, -331], [2030, -344], [2060, -343], [2092, -349], [2130, -350], [2200, -353], [2262, -355]],
  'la chaussée': [[1900, -296], [1950, -322.5], [2000, -342], [2060, -350], [2095, -354], [2140, -356], [2200, -358], [2262, -360]],
  'le trottoir sud': [[1875, -285], [1900, -301], [1950, -327.5], [2000, -345], [2060, -353], [2092, -359], [2130, -364.5], [2200, -367.5], [2262, -369]],
};
// deux voies de part et d'autre de l'axe (sens unique au quai des Orfèvres : on y roule aussi à deux sens)
const VOIES = {
  'la voie nord': [[1900, -296], [1950, -321], [2000, -339.5], [2060, -348.5], [2095, -353.5], [2140, -354], [2200, -355.5], [2250, -357.5]],
  'la voie sud': [[1900, -298], [1950, -323], [2000, -341.5], [2060, -350], [2095, -354], [2140, -358], [2200, -360], [2250, -361.5]],
};
// la place du parvis, jusqu'à son bout
const PARVIS = [[2300, -357], [2360, -345], [2420, -330]];
const PIED = [['à pied', { pied: true, v: 6, allure: DEFAULT_WALKER.speed }], ['en sprint', { pied: true, v: 6, allure: SPRINT.v }]];
const VOITURE = [['à 8 m/s', { v: 8 }], ['à 14 m/s', { v: 14 }]];
const long = P => P.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0);

async function faire(points, o) {
  const V = o.pied ? null : allures(points, o.v), lieu = x => (x < cat('pontneuf').x ? 'arts' : x < Q.x ? 'pontneuf' : x < N.x ? 'orfevres' : 'notredame');
  const porte = cat('pontneuf'), t = await passer({ nom: 'pontneuf', vers: lieu(points.at(-1)[0]), chaine: chaine(lieu(points[0][0])), points: points.map(([x, y], i) => [...versPorte(porte, x, y), V?.[i] ?? o.v]), duree: 300, ...o });
  expect(t.chocs.map(c => [Math.round(c.x), Math.round(c.y)])).toEqual([]);
  expect(t.arrive, `arrêt en ${t.fin.map(Math.round)}`).toBe(true);
  expect([t.frein, t.trop]).toEqual([1, '']);
}
// le chemin trouvé ne doit pas être bien plus long que le trait des repères : sinon un obstacle, dessiné ou non, coupe le passage
function chemin(reperes, pied, plus = []) {
  const R = route([amont, ...sims, ...plus], reperes, pied);
  expect(long(R)).toBeLessThan(long(reperes) * 1.06);
  return R;
}

describe('pontneuf – orfevres : traversées longues (T825)', () => {
  for (const [quoi, reperes] of Object.entries(TROTTOIRS)) for (const [comment, o] of PIED) {
    it(`du quai d'\`arts\` au bout est par ${quoi}, ${comment}, aller et retour`, async () => {
      const R = chemin([...APPROCHE, ...reperes], true);
      await faire(R, o); await faire([...R].reverse(), o);
    }, 600_000);
  }
  for (const [comment, o] of PIED) it(`du quai d'\`arts\` au bout du parvis de \`notredame\`, ${comment}, aller et retour`, async () => {
    const R = chemin([...APPROCHE, ...TROTTOIRS['la chaussée'], ...PARVIS], true, [aval]);
    await faire(R, o); await faire([...R].reverse(), o);
  }, 600_000);
  for (const [quoi, reperes] of Object.entries(VOIES)) for (const [comment, o] of VOITURE) {
    it(`de \`pontneuf\` au bout est par ${quoi}, en voiture ${comment}, dans les deux sens`, async () => {
      const R = chemin([DEPART, ...APPROCHE.slice(6), ...reperes], false);
      await faire(R, o); await faire([...R].reverse(), o);
    }, 600_000);
  }
});

/** Les deux lieux ouverts dans le monde de la simulation, comme le jeu les ouvre. */
async function ouverts() {
  await poser(1746.5, -45, 0, 0, haltes('pontneuf', 1746.5, -45));
  sims.forEach((s, i) => ouvrirZone(s, packs[i].cat.porte));
  for (let i = 0; i < 300; i++) stepClosures([], DT);
}
const dedans = () => libre(sims.map(s => ({ ...s, solides: [] })), true);
/** Le centre ne sort pas des aires et n'entre dans aucun solide. */
function libreIci(aire, solides, x, y) {
  // T1201 : appelé à chaque pas, `expect` et son message ne sont montés que si la condition est fausse
  const dedans = aire(x, y); if (dedans !== true) expect(dedans, `hors des aires en (${x.toFixed(1)} ; ${y.toFixed(1)})`).toBe(true);
  const q = solides.find(q => Math.abs(q.x - x) < 40 && Math.abs(q.y - y) < 40 && staticGap(q, x, y) < -0.05);
  if (q?.tag !== undefined) expect(q.tag, `dans un solide en (${x.toFixed(1)} ; ${y.toFixed(1)})`).toBeUndefined();
}
// vide devant un arrêt : les baies en retrait font jusqu'à 1,85 m ici, les trous trouvés dans la v9 de 4 à 17 m
const SEUIL = 2.5;
/** Arrêté par un solide : c'est à lui d'être dessiné (contrôle du lieu) ; sinon on est au bord de l'aire. */
const porte = (solides, x, y) => solides.some(q => Math.abs(q.x - x) < 40 && Math.abs(q.y - y) < 40 && staticGap(q, x, y) < 0.8);
/** La distance de (x, y) au plus proche triangle dessiné qui a de la hauteur entre 0,2 et 1,8 m : ce qu'on voit là où l'on est arrêté. */
let murs;
function vu(x, y) {
  murs ??= packs.flatMap(p => p.paquet.mailles).filter(m => !/(loin-|repli|^porte-orfevres)/.test(m.nom)).flatMap(m => {
    const p = m.att.position.a, L = [];
    for (let i = 0; i < m.idx.length; i += 3) {
      const t = [0, 1, 2].map(k => { const j = m.idx[i + k] * 3; return [p[j], -p[j + 2], p[j + 1]]; });
      if (Math.max(...t.map(s => s[2])) > 0.2 && Math.min(...t.map(s => s[2])) < 1.8 && Math.max(...t.map(s => s[2])) - Math.min(...t.map(s => s[2])) > 0.1) L.push(t);
    }
    return L;
  });
  const bord = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); };
  return murs.reduce((m, [a, b, c]) => Math.min(m, bord(a, b), bord(b, c), bord(c, a)), Infinity);
}

// les axes dont on longe les deux bords : [départ, arrivée]
const AXES = {
  'le quai des Orfèvres, parapet et façades': TROTTOIRS['la chaussée'].slice(0, 5),
  'le Marché-Neuf, parapet et façades': [[2130, -356], [2200, -358], [2262, -360]],
  'le boulevard du Palais': [[2113, -343], [2118, -300], [2124, -250], [2125, -191]],
  'le pont Saint-Michel': [[2110, -370], [2106, -395], [2103.3, -411]],
};

describe('pontneuf – orfevres : les bords, la porte et le bout est (T825)', () => {
  for (const [quoi, axe] of Object.entries(AXES)) it(`${quoi} : en poussant contre chaque bord, au pas de course, on ne traverse rien et l'on ne reste pas coincé ; chaque arrêt se voit`, async () => {
    await ouverts();
    const aire = dedans(), solides = sims.flatMap(s => s.solides), invisibles = [];
    for (let n = 1; n < axe.length; n++) {
      const [a, b] = [axe[n - 1], axe[n]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L;
      for (let u = 0; u < L; u += 3) for (const cote of [1, -1]) for (const biais of [0, 1]) {
        const x0 = a[0] + u * tx, y0 = a[1] + u * ty;
        if (solides.some(q => staticGap(q, x0, y0) < 0.5 && Math.abs(q.x - x0) < 40 && Math.abs(q.y - y0) < 40)) continue;
        const w = makeWalker(x0, y0, 0), dx = -ty * cote + tx * biais, dy = tx * cote + ty * biais, l = Math.hypot(dx, dy);
        for (let i = 0; i < 180; i++) { stepWalker(w, dx / l, dy / l, { ...DEFAULT_WALKER, speed: SPRINT.v }, [], DT); libreIci(aire, solides, w.x, w.y); }
        if (!biais && Math.hypot(w.vx, w.vy) < 0.5 && !porte(solides, w.x, w.y) && vu(w.x, w.y) > SEUIL) invisibles.push([Math.round(w.x), Math.round(w.y), +vu(w.x, w.y).toFixed(2)]);
        // il n'est pas coincé : une direction au moins le remmène à plus de 3 m
        const [x1, y1] = [w.x, w.y], part = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].some(k => {
          const m = makeWalker(x1, y1, 0);
          for (let i = 0; i < 120; i++) { stepWalker(m, Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8), DEFAULT_WALKER, [], DT); libreIci(aire, solides, m.x, m.y); }
          return Math.hypot(m.x - x1, m.y - y1) > 3;
        });
        expect(part, `coincé en (${x1.toFixed(1)} ; ${y1.toFixed(1)}), parti de (${x0.toFixed(1)} ; ${y0.toFixed(1)})`).toBe(true);
      }
    }
    expect(invisibles).toEqual([]);
  }, 300_000);

  it('la terrasse des Deux Palais, au coin de la rue de Lutèce : contre la barrière, on glisse vers le boulevard à chaque cap', async () => {
    await ouverts();
    const aire = dedans(), solides = sims.flatMap(s => s.solides), colle = [];
    for (const [x, y] of [[2140.2, -234], [2141, -234], [2139.6, -234.2], [2140.6, -234.6], [2141.4, -235]]) for (let cap = 100; cap <= 250; cap += 5) {
      const w = makeWalker(x, y, 0), h = cap * Math.PI / 180;
      for (let i = 0; i < 240; i++) { stepWalker(w, Math.cos(h), Math.sin(h), DEFAULT_WALKER, [], DT); libreIci(aire, solides, w.x, w.y); }
      if (Math.hypot(w.x - x, w.y - y) < 2.5) colle.push([x, y, cap, +w.x.toFixed(1), +w.y.toFixed(1)]);
    }
    expect(colle.map(q => q.join(' '))).toEqual([]);
  }, 60_000);

  it('en voiture, lancé contre un bord à 8 et 14 m/s : rien de traversé, et l\'on s\'en dégage', async () => {
    await ouverts();
    const aire = dedans(), solides = sims.flatMap(s => s.solides);
    // quai, parapet puis façades ; Marché-Neuf, façades puis parapet derrière les voitures garées
    for (const [x, y, h] of [[1960, -327, -27], [2000, -342, -13], [2040, -346.5, -9], [2170, -357, -3]]) for (const cote of [1, -1]) for (const v of [8, 14]) {
      const cap = (h + 35 * cote) * Math.PI / 180, s = Object.assign(makeCar(x, y, cap), { vx: v * Math.cos(cap), vy: v * Math.sin(cap), vf: v });
      let choc = 0;
      const pousse = (c, n) => { for (let i = 0; i < n; i++) { stepCar(s, { steer: 0, handbrake: false, throttle: 0, brake: 0, ...c }, DEFAULT_CAR, DT); choc = Math.max(choc, s.hit); libreIci(aire, solides, s.x, s.y); } };
      pousse({ throttle: 1 }, 150);
      expect(choc, `aucun choc de (${x} ; ${y}) côté ${cote}`).toBeGreaterThan(0);
      const [x1, y1] = [s.x, s.y];
      pousse({ brake: 1 }, 180);
      expect(Math.hypot(s.x - x1, s.y - y1), `coincé en (${x1.toFixed(1)} ; ${y1.toFixed(1)})`).toBeGreaterThan(3);
    }
  }, 120_000);

  it('à la porte, le paquet pas encore reçu : arrêté à la barrière, puis, sans repartir de loin, on passe dès qu\'il arrive', async () => {
    const reseau = globalThis.fetch;
    for (const [comment, o] of [...PIED, ...VOITURE]) {
      let livrer; const recu = new Promise(r => { livrer = r; });
      vi.stubGlobal('fetch', u => (String(u).includes('orfevres-v') ? recu.then(() => reseau(u)) : reseau(u)));
      try {
        const s = await poser(...depuis('orfevres', -40, 0), Math.atan2(Q.ny, Q.nx), 0, haltes('pontneuf', ...depuis('orfevres', -40, 0))), but = depuis('orfevres', 25, 0);
        const u = () => (s.x - Q.x) * Q.nx + (s.y - Q.y) * Q.ny;
        const aller = async () => {
          if (!o.pied) return (await rouler(s, [but], o.v, { porte: [Q.x, Q.y], duree: 30 })).arrive;
          for (let i = 0; i < 1800; i++) { const d = Math.hypot(but[0] - s.x, but[1] - s.y); if (d < 2) return true; stepWalker(s, (but[0] - s.x) / d, (but[1] - s.y) / d, { ...DEFAULT_WALKER, speed: o.allure }, [], DT); await pas(s); }
          return false;
        };
        expect(await aller(), `fermée, ${comment}`).toBe(false);
        expect(u() + (o.pied ? 0 : ecartV(s) + rayonV(s)), comment).toBeLessThan(1.6);
        expect(u(), comment).toBeGreaterThan(-6);
        livrer();
        expect(await aller(), `paquet reçu, ${comment}`).toBe(true);
      } finally { vi.stubGlobal('fetch', reseau); }
    }
  }, 300_000);

  it('au bout est, sur toute la largeur, le piéton attend `notredame` à une barrière visible puis passe ; la voiture s\'arrête aux bornes et fait demi-tour', async () => {
    const reseau = globalThis.fetch;
    for (const y of [-357.5, -359, -361, -365, -371]) {
      let livrer; const recu = new Promise(r => { livrer = r; });
      vi.stubGlobal('fetch', u => (String(u).includes('notredame-v') ? recu.then(() => reseau(u)) : reseau(u)));
      try {
        const s = await poser(2255, y, 0, 0, haltes('orfevres', 2255, y));
        // à pied : les zones ne doivent pas croire qu'on roule ; on vise (x, y), le marcheur fait le tour de ce qu'il frôle
        const aller = async x => { H.roule = false; for (let i = 0; i < 900 && Math.hypot(x - s.x, y - s.y) > 1; i++) { const d = Math.hypot(x - s.x, y - s.y); stepWalker(s, (x - s.x) / d, (y - s.y) / d, DEFAULT_WALKER, [], DT); await pas(s); } H.roule = true; return s.x; };
        expect(await aller(2278), `fermée, y ${y}`).toBeLessThan(N.x + 1.6);
        expect(s.x, `fermée, y ${y}`).toBeGreaterThan(2266);
        expect(vu(s.x, s.y), `rien devant (${s.x.toFixed(1)} ; ${y})`).toBeLessThan(SEUIL);
        livrer();
        // on recule d'abord hors de l'angle où la barrière a pu faire glisser
        await aller(2262);
        expect(await aller(2278), `paquet reçu, y ${y}`).toBeGreaterThan(2276);
      } finally { vi.stubGlobal('fetch', reseau); }
    }
    for (const v of [8, 14]) {
      const s = await poser(2225, -357.5, -0.034, v, haltes('orfevres', 2225, -357.5));
      await rouler(s, [[2290, -360]], v, { porte: [Q.x, Q.y], duree: 8 });
      expect(s.x + rayonV(s) + ecartV(s)).toBeLessThan(N.x + 0.5);
      expect(s.x).toBeGreaterThan(2262);
      const t = await rouler(s, [[2250, -361], [2225, -358], [2210, -357.5]], 6, { porte: [Q.x, Q.y], duree: 30 });
      expect(t.arrive, `demi-tour, ${v} m/s, arrêt ${Math.round(s.x)} ${Math.round(s.y)}`).toBe(true);
    }
  }, 300_000);

  // jusqu'à quatre temps de 0,7 s (avant ou arrière, volant à fond ou droit), sans heurt de 2 m/s, jusqu'à 7 m de sa place
  function sortie(x, y, h, aire, solides, s = makeCar(x, y, h), temps = 4) {
    for (const sens of [1, -1]) for (const volant of [0, 1, -1]) {
      const c = { ...s };
      let choc = 0;
      for (let i = 0; i < 42 && choc < 2; i++) { stepCar(c, { steer: volant, throttle: sens > 0 ? 0.6 : 0, brake: sens < 0 ? 0.6 : 0, handbrake: false }, DEFAULT_CAR, DT); choc = Math.max(choc, c.hit); }
      if (choc >= 2) continue;
      if (Math.hypot(c.x - x, c.y - y) > 7) { libreIci(aire, solides, c.x, c.y); return true; }
      if (temps > 1 && sortie(x, y, h, aire, solides, c, temps - 1)) return true;
    }
    return false;
  }

  it('une voiture garée s\'emprunte : elle sort de sa place et gagne la chaussée', async () => {
    await ouverts();
    const aire = dedans(), O = sims[1], garees = packs[1].paquet.vie.garees, bloquees = [];
    for (const [x, y, h] of garees) {
      // ses propres cercles ôtés : c'est elle qu'on conduit
      const autres = sims.flatMap(s => s.solides).filter(q => !(q.tag === 'garee' && Math.hypot(q.x - x, q.y - y) < 2.5));
      sims.forEach((s, i) => ouvrirZone({ ...s, solides: s.solides.filter(q => autres.includes(q)) }, packs[i].cat.porte));
      if (!sortie(x, y, h, aire, autres)) bloquees.push([Math.round(x), Math.round(y)]);
    }
    sims.forEach((s, i) => ouvrirZone(s, packs[i].cat.porte));
    expect(garees.length).toBeGreaterThan(10);
    expect(O.solides.some(q => q.tag === 'garee')).toBe(true);
    expect(bloquees).toEqual([]);
  }, 120_000);
});
