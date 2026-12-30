// T499 : la vraie chaîne du jardin à la cour Carrée (tuileries → carrousel → louvre → carree), jouée avec le vrai moteur, le vrai
// catalogue et les vraies aires et solides des paquets ; leurs maillages gardent leur nom, réduits à un triangle. Pas d'écran.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { makeCar, stepCar } from '@shared/car';
import { stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { AIRES_V, CARREFOURS, CHARGES_MAX, LOIN_M, porteEnVue, PORTES, porteVers, rangEn, versAire, VUE_M, ZONES } from '@shared/zones';
import { car as REGLAGE } from '../src/tuning';
import { SPRINT } from '@shared/sprint';
import { brancherZones, etatZones, gareesOuvertes, imageZones, pasZones } from '../src/zones/zones';
import { zoneOccupee } from '../src/jeu/zones-mobiles';
import { REGLES } from '../src/zones/cycle';
import { aller, B, dessine, DT, E, jardin, paquetDe, pas, rang, rester, souffler, toutes, vues } from './lieu/chaine-reelle.mjs';

const CHAINE = ['tuileries', 'carrousel', 'louvre', 'carree'], [T, C, L, K] = CHAINE.map(rang);
// l'axe : grande allée, tour du bassin rond, rampe de la terrasse, sous l’arc, tour du rond-point, au sud de la pyramide, passage de l'Horloge, cour
const TRAJET = [[560, 0], [620, 0], [642, 26], [690, 26], [706, 0], [778, 0], [800, 0], [930, 0.8], [975, 0.8], [1008, 3], [1016, -20], [1072, -20], [1100, 0], [1140, -10], [1160, -31.6], [1205, -31], [1250, -8], [1296, 33.2], [1322, 36.3], [1345, 39], [1385, 58]];
// T823 : au carrefour, le moteur ouvre en plus les voisines déclarées (`carrefour` des fiches, lu par `CARREFOURS`). Deux lieux de la chaîne au
// plus ; tout autre lieu ouvert doit être d'un carrefour du lieu où l'on est (son centre ou l'une de ses voisines) ; CHARGES_MAX en tout.
// Et un seul carrefour à la fois : hors de lui, deux lieux au plus, le mien et un voisin.
const carrefoursDe = ici => CARREFOURS.flatMap((l, h) => (l.length && (h === ici || l.includes(ici)) ? [[h, ...l].map(k => ZONES[k].nom)] : []));
/** Les lieux de la chaîne parmi les lieux ouverts `V`, et ce que la règle refuse quand le joueur est dans la zone `ici`. */
function ouverts(V, ici) {
  const C = carrefoursDe(ici), D = new Set(C.flat()), chaine = V.filter(n => CHAINE.includes(n)), trop = V.filter(n => !CHAINE.includes(n) && !D.has(n)).map(n => `${n} hors carrefour`);
  if (chaine.length > 2) trop.push(`chaîne ${chaine}`);
  if (V.length > CHARGES_MAX) trop.push(`${V.length} lieux`);
  const seul = c => new Set([ZONES[ici]?.nom, ...V.filter(n => !c.includes(n))].filter(Boolean)).size <= 2;
  if (![[], ...C].some(seul)) trop.push(`plus d'un carrefour : ${V}`);
  return { chaine, trop };
}
/** À chaque image, une seule vue de chaque chose, la vraie zone ou son image : ce qui manque ou se double, à l'aller et au retour. */
async function doublons(s) {
  const faux = new Set(); let vu = 0;
  B.voir = () => { if (B.ici < 0) return; vu++; const V = vues(), dire = m => faux.add(`${m} (x ${Math.round(s.x / 10) * 10})`);
    if (V.includes('tuileries') && !V.includes('carrousel') && toutes('tuileries', 'loin-carrousel') !== 1) dire('jardin B.sans suite');
    if (V.includes('tuileries') && V.includes('carrousel') && toutes('tuileries', 'loin-carrousel')) dire('suite du jardin en double');
    if (V.includes('carrousel') && toutes('carrousel', 'loin-louvre') !== +!V.includes('louvre')) dire('palais');
    if (V.includes('carrousel') && toutes('carrousel', 'repli') !== +!V.includes('tuileries')) dire('obélisque');
    if (V.includes('louvre') && toutes('louvre', 'repli') !== +!V.includes('carrousel')) dire('arc');
    if (V.includes('louvre') && (toutes('louvre', 'loin-carree') !== +!V.includes('carree') || toutes('louvre', 'louvre-horloge') !== +!V.includes('carree'))) dire('cour Carrée');
    if (V.includes('carree') && toutes('carree', 'repli') !== +!V.includes('louvre')) dire('cour Napoléon');
    // la place et le jardin partent ensemble ; la ville et le jardin de loin restent, sauf dans la cour fermée
    const place = V.includes('tuileries') || B.ici === T; if (dessine('banc-de-la-place') !== place) dire('place'); if (dessine('tuileries-loin') !== (!place && B.ici !== K)) dire('jardin de loin'); if (dessine('lointain-ville') !== (B.ici !== K)) dire('ville'); if (V.includes('carrousel') === dessine('louvre-loin')) if (place) dire('Louvre de la place'); };
  await aller(s, TRAJET, 12); await aller(s, [...TRAJET].reverse(), 12); expect(vu).toBeGreaterThan(5000); return faux;
}

describe('du jardin à la cour Carrée', () => {
  for (const [nom, v] of [['en marchant', DEFAULT_WALKER.speed], ['en sprint', SPRINT.v]]) it(`${nom}, aller et retour : jamais arrêté, jamais déplacé, deux lieux de la chaîne dessinés au plus, rien ne part en vue`, async () => {
    const s = await jardin(), rangs = new Set(), trop = new Set(); let max = 0; B.retraits = []; B.voir = () => { rangs.add(B.ici); const o = ouverts(vues(), B.ici); max = Math.max(max, o.chaine.length); for (const t of o.trop) trop.add(`${t} (x ${Math.round(s.x / 10) * 10})`); };
    for (const P of [TRAJET, [...TRAJET].reverse()]) { rangs.clear(); const r = await aller(s, P, v); expect(r.saut).toBeLessThan(v * DT * 1.05 + 0.01); expect(r.retenu, r.ou).toBeLessThan(5); expect([...rangs].sort((a, b) => a - b)).toEqual([T, C, L, K].sort((a, b) => a - b)); }
    expect([...trop]).toEqual([]); expect(max).toBe(2); expect(B.retraits).toEqual([]);
  }, 60000);
  it('à chaque porte, tout droit et de biais, d\'un bord à l\'autre de la gorge : rien n\'arrête, le bord fait glisser', async () => {
    const s = await jardin(), pris = [], P = [[C, 5, [560, 0], []], [L, 8, [975, 0.8], TRAJET.slice(1, 8)], [K, 1.3, [1296, 33.2], TRAJET.slice(9, 16)]];
    for (const [k, demi, avant, chemin] of P) {
      await aller(s, [...chemin, avant], 12); const z = ZONES[k], a = Math.atan2(z.ny, z.nx), en = (d, l) => [z.x + z.nx * d - z.ny * l, z.y + z.ny * d + z.nx * l]; await aller(s, [en(-8, 0)], 6); await rester(s, 3);
      for (const l of [-1, -0.6, 0, 0.6, 1].map(q => q * demi)) for (const biais of [-0.35, 0, 0.35]) for (const sens of [1, -1]) {
        const h = a + biais + (sens < 0 ? Math.PI : 0); [s.x, s.y] = en(sens * (k === K ? -4 : -3), l); s.vx = s.vy = 0;
        for (let i = 0; i < 90; i++) { stepWalker(s, Math.cos(h), Math.sin(h), { ...DEFAULT_WALKER, speed: 7 }, [], DT); pas(s); }
        const d = ((s.x - z.x) * z.nx + (s.y - z.y) * z.ny) * sens; if (d < 3) pris.push(`${z.nom} ${l.toFixed(1)} m, biais ${biais}, sens ${sens} : ${d.toFixed(1)} m`);
      }
      await aller(s, [en(2, 0)], 6);
    }
    expect(pris).toEqual([]);
  }, 60000);
  it('demi-tour à chaque porte, trois fois : rien ne recharge, les deux lieux restent', async () => {
    const s = await jardin(); let k = 0;
    for (const [fin, a, b, deux] of [[1, [598, 0], [582, 0], ['tuileries', 'carrousel']], [10, [1008, 3], [992, 3], ['carrousel', 'louvre']], [15, [1326, 36.8], [1314, 35.4], ['louvre', 'carree']]]) {
      await aller(s, [...TRAJET.slice(k, fin).filter(p => p[0] < a[0] - 12), b, a], 9); k = fin; await rester(s, 2);
      let n = 0; const etats = () => deux.map(z => E(rang(z)).etat).join(); B.voir = () => { const o = ouverts(vues(), B.ici); if (o.chaine.join() !== deux.join() || o.trop.length || /repos|charge|chantier/.test(etats())) n++; };
      for (let i = 0; i < 3; i++) await aller(s, [b, a], 7); B.voir = null; expect(n, deux.join()).toBe(0);
    }
  }, 60000);
  it('témoin : un lieu hors du carrefour, une troisième zone de la chaîne, un lieu de trop ou deux carrefours à la fois sont refusés', () => {
    expect(ouverts(['louvre', 'carree', 'colonnade'], K).trop).toEqual([]);
    expect(ouverts(['tuileries', 'carrousel', 'colonnade'], T).trop).toContain('colonnade hors carrefour');
    expect(ouverts(['carrousel', 'louvre', 'carree'], L).trop).toEqual(['chaîne carrousel,louvre,carree']);
    expect(ouverts(['carrousel', 'louvre', 'carree', 'colonnade', 'carree'], K).trop).toContain('5 lieux');
    expect(ouverts(['carrousel', 'louvre', 'galerie', 'colonnade'], L).trop).toEqual(['plus d\'un carrefour : carrousel,louvre,galerie,colonnade']);
  });
  it('à chaque image, une seule vue de chaque chose : la vraie zone, ou son image, jamais les deux ni aucune', async () => { expect([...await doublons(await jardin())]).toEqual([]); }, 60000);
  it('les deux rues tirées de la ville lointaine paraissent et partent avec elle, du jardin au Louvre, sauf là où leur vrai lieu est dessiné (T501, T502, T504)', async () => {
    const s = await jardin(), f = new Set(), vu = new Set(); B.voir = () => { const v = dessine('lointain-ville'); vu.add(v); for (const n of ['rivoli-loin', 'quai-loin']) if (dessine(n) !== (v && !vues().some(z => ZONES[rang(z)].remplace?.includes(n)))) f.add(`${n} à x = ${Math.round(s.x)}`); };
    await aller(s, TRAJET, 12); B.voir = null; expect([...f].slice(0, 3)).toEqual([]); expect(vu.size).toBe(2);
  }, 60000);
  it('témoin : B.sans `horizon`, la ville et le jardin de loin manquent derrière la place du Carrousel', async () => {
    const z = ZONES[C], h = z.horizon; delete z.horizon;
    try { const f = [...await doublons(await jardin())].join(); expect(f).toContain('jardin de loin'); expect(f).toContain('ville'); expect(f).not.toContain('arc'); } finally { z.horizon = h; }
  }, 60000);
  it(`frontière des ${LOIN_M} m, image par image, dans un sens et dans l'autre : une bascule à l'aller, une au retour, B.sans battement`, async () => {
    const s = await jardin(); await aller(s, [...TRAJET.slice(1, 5), [760, 0]], 12); const h = []; let av = null; B.voir = () => { const n = +vues().includes('tuileries') + 2 * +dessine('banc-de-la-place') + 4 * +dessine('tuileries-loin') + 8 * toutes('carrousel', 'repli'); if (n !== av) h.push([Math.round(s.x * 10) / 10, n]); av = n; };
    await aller(s, [[768, 0], [772, 0]], 3); for (let i = 0; i < 6; i++) await aller(s, [[i % 2 ? 771 : 768.5, 0]], 2); await aller(s, [[706, 0], [690, -26]], 3);
    expect(h.map(v => v[1])).toEqual([3, 12, 3]); expect(h[1][0]).toBeGreaterThan(769.8); expect(h[1][0]).toBeLessThan(770.3); expect(h[2][0]).toBeLessThan(740.1); expect(h[2][0]).toBeGreaterThan(715);
  }, 60000);
  it('un paquet qui manque : la barrière tient, l\'image du palais reste, et l\'on revient au jardin', async () => {
    const s = await jardin(); B.bloque = 'louvre'; await aller(s, TRAJET.slice(1, 9), 12);
    for (let i = 0; i < 60 * 8; i++) { stepWalker(s, 1, Math.sign(3 - s.y) * 0.3, { ...DEFAULT_WALKER, speed: 7 }, [], DT); pas(s); if (i % 4 === 0) await souffler(); }
    expect(s.x).toBeLessThan(1000.1); if (!vues().includes('louvre')) expect(toutes('carrousel', 'loin-louvre')).toBe(1);
    await aller(s, TRAJET.slice(0, 9).reverse(), 12); expect(B.ici).toBe(T);
  }, 60000);
});

/** Chaque voiture garée, conduite au hasard une minute et demie : jusqu'où elles vont [ouest, est, sud, nord], et aucune ne reste coincée vingt secondes. */
// T626 : la règle de T625 (un lieu à pied longé en voiture ne se charge pas) ne joue que derrière des murs. Dans la chaîne ouverte du Louvre, le
// voisin prend la place de son image en pleine vue : il se demande au même endroit, qu'on conduise ou non. Sans `!e.large` dans `approche`,
// la cour Carrée n'était demandée qu'à moins de 60 m de sa porte.
it('T626 : lancé à 8 m/s dans la cour Napoléon, la cour Carrée se demande au même endroit qu\'on conduise ou non, bien avant PRES', async () => {
  const demande = async roule => {
    B.roule = false; const s = await jardin(); await aller(s, TRAJET.slice(1, 13), 14); let d = -1;
    B.roule = roule; B.voir = () => { if (d < 0 && E(K).etat !== 'repos') d = Math.hypot(s.x - ZONES[K].x, s.y - ZONES[K].y); };
    try { await aller(s, TRAJET.slice(13), 8); } finally { B.roule = false; B.voir = null; }
    return d;
  };
  const pied = await demande(false), auto = await demande(true);
  expect(pied).toBeGreaterThan(REGLES.PRES + 20); expect(auto).toBe(pied);
}, 60000);

async function rouler() {
  const s = await jardin(); await aller(s, TRAJET.slice(1, 13), 14); const P = gareesOuvertes(); expect(P.length).toBe(6);
  let r = 1; const alea = () => (r = (r * 16807) % 2147483647) / 2147483647; const bornes = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of P) {
    const c = makeCar(p.x, p.y, p.h); let gaz = 1, vire = 0, lent = 0, loin = 0, ancre = [p.x, p.y, 0];
    for (let i = 0; i < 60 * 90; i++) {
      if (i % 50 === 0) { vire = alea() * 2 - 1; if (alea() < 0.2) gaz = -gaz; }
      // arrêtée une demi-seconde : le joueur change de sens et braque
      lent = Math.hypot(c.vx, c.vy) < 0.4 ? lent + 1 : 0; if (lent > 30) { gaz = -gaz; vire = alea() * 2 - 1; lent = 0; }
      stepCar(c, { steer: vire, throttle: Math.max(0, gaz), brake: Math.max(0, -gaz), handbrake: false }, REGLAGE, DT); loin = Math.max(loin, Math.hypot(c.x - p.x, c.y - p.y));
      for (const [k, q] of [[0, c.x], [2, c.y]]) { bornes[k] = Math.min(bornes[k], q); bornes[k + 1] = Math.max(bornes[k + 1], q); }
      if (Math.hypot(c.x - ancre[0], c.y - ancre[1]) > 6) ancre = [c.x, c.y, i];
      if (i - ancre[2] > 60 * 20) throw new Error(`coincée en (${c.x.toFixed(1)}, ${c.y.toFixed(1)}), cap ${c.h.toFixed(1)}`);
    }
    expect(loin, `sortie de sa place (${p.x}, ${p.y})`).toBeGreaterThan(40);
  }
  return bornes;
}

it('la pyramide est entière dans son image, vue du jardin du Carrousel : verre et châssis au même plan, aucun ne cache l\'autre au tri', () => {
  const tri = (nom, m) => paquetDe(nom).mailles.find(q => q.nom === m)?.tri; for (const m of ['verre', 'chassis']) { expect(tri('louvre', `louvre-${m}`)).toBeGreaterThan(20); expect(tri('carrousel', `loin-louvre-${m}`), m).toBe(tri('louvre', `louvre-${m}`)); }
});

describe('une voiture garée sur la place du Carrousel', () => {
  it('se prend, roule sur la place, n\'entre ni au jardin, ni dans la cour, ni sous les guichets, et repart toujours', async () => {
    // ni le jardin (la porte est à x = 1000), ni la cour derrière ses bornes, ni les rues au bout des guichets
    const [o, e, su, n] = await rouler(); expect(o).toBeGreaterThan(996); expect(e).toBeLessThan(1114); expect(su).toBeGreaterThan(-135); expect(n).toBeLessThan(160);
  }, 60000);
  it('témoin : les bornes ôtées du paquet, une voiture entre dans la cour Napoléon', async () => { B.sans = 'zone-borne'; expect((await rouler())[1]).toBeGreaterThan(1130); }, 60000);
});
