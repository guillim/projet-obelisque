// T625 : le tour de l'Opéra Garnier relié au boulevard. La promenade réelle, jamais faite jusque-là : du boulevard, passer la porte de la rue
// Scribe, faire toute la boucle dans les deux sens, revenir. Vrai moteur, vrai catalogue, vraies aires et vrais solides (`lieu/chaine-reelle.mjs`),
// `stepWalker` ; pas d'écran. Et ce que les deux paquets se partagent le long de leur ligne (`tools/lieux/commun/limite.py`).
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { SPRINT } from '@shared/sprint';
import { ZONES_PROTO } from '@shared/proto';
import { boiteAire, dansZone, rangEn, ZONES } from '@shared/zones';
import { viserZones } from '../src/zones/zones';
import { aller, B, DT, E, paquetDe, pas, rang, rester, souffler, toutes, vues } from './lieu/chaine-reelle.mjs';

const fiche = n => JSON.parse(readFileSync(new URL(`../../tools/lieux/${n}/fiche.json`, import.meta.url), 'utf8'));
const G = ZONES[rang('garnier')], O = ZONES[rang('opera')], PG = paquetDe('garnier'), PO = paquetDe('opera'), L = fiche('garnier').paquet.style.limite;
// la ligne des deux fiches, dans son repère : x à droite du cap, y le long
const cap = (L.repere[2] - 90) * Math.PI / 180, lieu = (x, y) => [(x - L.repere[0]) * Math.cos(cap) + (y - L.repere[1]) * Math.sin(cap), (y - L.repere[1]) * Math.cos(cap) - (x - L.repere[0]) * Math.sin(cap)];
const ligne = y => { const k = Math.max(1, L.ligne.findIndex(p => p[0] >= y)), [a, b] = [L.ligne[k - 1], L.ligne[k]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); };
const auSud = (x, y) => { const [u, v] = lieu(x, y); return u > ligne(v); };
// profondeur derrière la porte de `garnier`, et travers
const prof = s => (s.x - G.x) * G.nx + (s.y - G.y) * G.ny, travers = s => (s.x - G.x) * G.ny - (s.y - G.y) * G.nx;

/** Chemin à pied de a à b dans les deux aires, à 0,7 m des solides et 0,6 m des bords : la promenade contourne le mobilier comme un joueur. */
const PAS = 0.5, X0 = 190, Y0 = 830, NX = 680, NY = 640, AIRES = [...O.aire, ...G.aire].map(boiteAire);
const libre = (() => {
  const g = new Uint8Array(NX * NY), d = 0.6;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * PAS, y = Y0 + j * PAS; g[j * NX + i] = dansZone(x - d, y, 0, AIRES) && dansZone(x + d, y, 0, AIRES) && dansZone(x, y - d, 0, AIRES) && dansZone(x, y + d, 0, AIRES) ? 1 : 0; }
  for (const s of [...PO.sim.solides, ...PG.sim.solides]) {
    const r = (s.r ?? Math.hypot(s.hw, s.hh)) + 0.7, ca = s.ca ?? 1, sa = s.sa ?? 0;
    for (let j = Math.max(0, Math.floor((s.y - r - Y0) / PAS)); j <= Math.min(NY - 1, Math.ceil((s.y + r - Y0) / PAS)); j++) for (let i = Math.max(0, Math.floor((s.x - r - X0) / PAS)); i <= Math.min(NX - 1, Math.ceil((s.x + r - X0) / PAS)); i++) {
      const dx = X0 + i * PAS - s.x, dy = Y0 + j * PAS - s.y;
      if (s.r !== undefined ? Math.hypot(dx, dy) < r : Math.abs(dx * ca + dy * sa) < s.hw + 0.7 && Math.abs(dy * ca - dx * sa) < s.hh + 0.7) g[j * NX + i] = 0;
    }
  }
  return g;
})();
function chemin(a, b) {
  const c = ([x, y]) => { let m = -1, dm = 1e9; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (libre[j * NX + i]) { const d = Math.hypot(X0 + i * PAS - x, Y0 + j * PAS - y); if (d < dm) { dm = d; m = j * NX + i; } } expect(dm, `point (${x}, ${y}) loin de toute case libre`).toBeLessThan(3); return m; };
  const de = c(a), vers = c(b), d = new Int32Array(NX * NY).fill(-1), file = [de]; d[de] = de;
  for (let k = 0; k < file.length && d[vers] < 0; k++) { const q = file[k], i = q % NX, j = (q - i) / NX; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = (j + v) * NX + i + u; if (i + u >= 0 && i + u < NX && j + v >= 0 && j + v < NY && libre[m] && d[m] < 0) { d[m] = q; file.push(m); } } }
  expect(d[vers], `aucun chemin à pied de (${a}) à (${b})`).toBeGreaterThanOrEqual(0);
  const r = []; for (let q = vers; q !== de; q = d[q]) r.push([X0 + (q % NX) * PAS, Y0 + Math.floor(q / NX) * PAS]); r.reverse();
  // le fil tendu : on vise le point le plus lointain qu'on voit en ligne droite dans les cases libres, comme un joueur, pas l'escalier des cases
  const droit = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.25); for (let k = 0; k <= n; k++) if (!libre[Math.round((p[1] + (q[1] - p[1]) * k / n - Y0) / PAS) * NX + Math.round((p[0] + (q[0] - p[0]) * k / n - X0) / PAS)]) return false; return true; };
  const fil = []; for (let k = 0, p = r[0] ?? b; k < r.length - 1;) { let m = k + 1; for (let j = Math.min(r.length - 1, k + 400); j > k + 1; j--) if (droit(p, r[j])) { m = j; break; } fil.push(r[m]); p = r[m]; k = m; }
  return fil.length ? fil : r;
}
// le boulevard devant la rue Scribe ; puis, dans le tour : derrière la porte, rue Scribe, place de l'Opéra (ouest, est), rue Halévy (milieu, nord), rue Gluck (est, ouest)
const BOULEVARD = [287.4, 1095.1], SEUIL = [300, 1048.8], TOUR = [[314.8, 987.3], [337.4, 922.1], [449.2, 912.7], [453.9, 987.7], [440, 1090], [391.2, 1060], [353.3, 1073.1]];
// comme une partie reprise sur le boulevard : le lieu où est le joueur charge sans règle d'approche (`viserZones`), puis il ne fait que marcher
const boulevard = async () => { const s = makeWalker(240, 1083, 0); viserZones(rang('opera'), -1); await rester(s, 4); viserZones(-1, -1); expect(vues(), 'le boulevard ouvert autour du joueur').toContain('opera'); await aller(s, chemin([s.x, s.y], BOULEVARD), 12); return s; };

describe('T625 : le tour de l\'Opéra relié au boulevard', () => {
  it('le catalogue ouvre `garnier` derrière `opera`, à pied et en voiture, et chaque paquet nomme les vues de l\'autre', () => {
    expect(G, 'garnier dans le jeu').toBeTruthy(); expect(G.parent).toBe('opera'); expect(G.pietons).toBeUndefined();
    // le niveau d'un lieu est le sien (15, celui de son ouverture aux voitures), jamais au-dessus de celui du serveur, qui monte à chaque lieu suivant
    expect(G.proto).toBe(15); expect(G.proto).toBeLessThanOrEqual(ZONES_PROTO);
    const loin = PO.mailles.map(m => m.nom).filter(n => n.startsWith('loin-garnier-')), repli = PG.mailles.map(m => m.nom).filter(n => n.startsWith('repli-'));
    expect(loin.length).toBeGreaterThan(3); expect(repli.length).toBeGreaterThan(3);
    // l'arrière du palais reste entier sous son nom dans `opera` (`limite.entiers`) : le tour, qui a le sien, le cache en entier
    expect([...G.remplace].sort()).toEqual([...loin.map(n => 'zone-opera-' + n), 'zone-opera-opera-opera'].sort()); expect([...G.repli].sort()).toEqual(repli.sort());
    expect(PO.mailles.some(m => m.nom === 'porte-garnier'), 'la barrière du parent').toBe(true); expect(PG.mailles.some(m => m.nom === 'porte'), 'celle de l\'enfant').toBe(true);
  });

  it('T729 : `retourA` dépasse le point du tour le plus loin de sa porte, sans quoi le boulevard se fermerait en route', () => {
    const loin = Math.max(...G.aire.map(boiteAire).flatMap(b => [-1, 1].flatMap(u => [-1, 1].map(v => Math.hypot(b.x + u * b.hw * (b.ca ?? 1) - v * b.hh * (b.sa ?? 0) - G.x, b.y + u * b.hw * (b.sa ?? 0) + v * b.hh * (b.ca ?? 1) - G.y)))));
    expect(loin).toBeGreaterThan(200); expect(G.retourA).toBeGreaterThan(loin);
  });

  it('la porte : l\'aire d\'`opera` s\'arrête à elle, celle de `garnier` commence 3 m avant, sur la même largeur', () => {
    const A = O.aire.map(boiteAire), C = G.aire.map(boiteAire), bord = (aires, t, de, a, pas) => { let p = de; while (Math.abs(p - a) > 0.01 && dansZone(G.x + G.nx * p + G.ny * t, G.y + G.ny * p - G.nx * t, 0, aires)) p += pas; return p; };
    for (const t of [-4.2, 0, 4, 8.8]) {
      expect(bord(A, t, -10, 5, 0.05), `fin de l'aire d'opera, travers ${t}`).toBeGreaterThan(-0.2); expect(bord(A, t, -10, 5, 0.05)).toBeLessThan(1.0);
      expect(bord(C, t, 6, -12, -0.05), `début de l'aire de garnier, travers ${t}`).toBeCloseTo(-3, 0);
    }
    // de part et d'autre de la barrière, personne ne passe : 1 m à l'ouest de son bout, 2 m avant la porte ; 1 m à l'est, 9 m avant (plus près, c'est le trottoir du tour, fermé par ses bornes)
    for (const [t, p] of [[10.3, -2], [-5.7, -9]]) expect(dansZone(G.x + G.nx * p + G.ny * t, G.y + G.ny * p - G.nx * t, 0, [...A, ...C]), `travers ${t}`).toBe(false);
  });

  it('la ligne : aucun solide d\'un paquet du côté de l\'autre, les platanes du boulevard à `opera` seul', () => {
    expect(PG.sim.solides.filter(s => !auSud(s.x, s.y)).length, 'solides de garnier au nord').toBe(0);
    expect(PO.sim.solides.filter(s => auSud(s.x, s.y)).length, 'solides d\'opera au sud').toBe(0);
    expect(PG.mailles.some(m => m.nom === 'garnier-platanes'), 'houppiers du boulevard sous le nom de garnier').toBe(false);
    expect(PG.mailles.some(m => m.nom === 'repli-feuilles')).toBe(true); expect(PG.mailles.some(m => m.nom === 'garnier-opera'), 'l\'arrière du palais, à garnier').toBe(true);
    expect(PO.mailles.filter(m => m.mat === 'z-mur-opera').map(m => m.nom), 'celui d\'opera, un seul maillage que le tour remplace').toEqual(['opera-opera']);
  });

  for (const [nom, v, sens] of [['en marchant, par la rue Scribe', DEFAULT_WALKER.speed, 1], ['en sprint, par la rue Gluck', SPRINT.v, -1]]) it(`la promenade ${nom} : la porte passée, toute la boucle, retour au boulevard`, async () => {
    const s = await boulevard(), coince = [], ordre = []; let max = 0, attente = 0, pire = 0, av = null, n = 0, deux = 0, double = 0, seul = 0, trou = 0, fige = 0, revient = Infinity, la = true;
    // presque immobile : contre la barrière de la porte, une attente, bornée ; ailleurs, un piège s'il dure une demi-seconde (un demi-tour au bout d'une rue n'en est pas un)
    B.voir = () => {
      const vu = vues(), o = vu.includes('opera'); if (o && !la) revient = Math.min(revient, Math.hypot(s.x - G.x, s.y - G.y)); la = o; max = Math.max(max, vu.length); if (B.ici !== ordre.at(-1)) ordre.push(B.ici);
      if (vu.includes('garnier') && vu.includes('opera')) { deux++; if (toutes('opera', 'loin-garnier') !== 0 || toutes('garnier', 'repli') !== 0) double++; }
      if (vu.includes('garnier') && !vu.includes('opera')) { seul++; if (toutes('garnier', 'repli') !== 1) trou++; }
      if (vu.includes('opera') && !vu.includes('garnier') && toutes('opera', 'loin-garnier') !== 1) trou++;
      if (av && n++ > 60 && Math.hypot(s.x - av[0], s.y - av[1]) < 0.3 * v * DT) { if (Math.abs(prof(s) + 1.5) < 3 && Math.abs(travers(s) - 2.3) < 9) attente++; else if (++fige === 30) coince.push([Math.round(s.x), Math.round(s.y)].join()); } else { pire = Math.max(pire, attente); attente = fige = 0; }
      av = [s.x, s.y];
    };
    const tour = sens > 0 ? TOUR : [...TOUR].reverse(), etapes = [SEUIL, ...tour, SEUIL, BOULEVARD]; let saut = 0, de = [s.x, s.y];
    for (const p of etapes) { const r = await aller(s, chemin(de, p), v); saut = Math.max(saut, r.saut); de = p; }
    expect(saut, 'plus grand pas : trois pas de course au plus (le bord en biais d\'une boîte rend la vitesse qu\'il a prise), jamais un saut').toBeLessThan(v * DT * 3); expect([...new Set(coince)], 'arrêts hors de la porte').toEqual([]);
    expect(Math.max(pire, attente) * DT, 'attente à la barrière, s').toBeLessThan(2.5); expect(max, 'lieux montrés à la fois').toBeLessThanOrEqual(2);
    expect(ordre.map(k => ZONES[k]?.nom), 'lieux traversés').toEqual(['opera', 'garnier', 'opera']);
    expect(deux, 'images avec les deux lieux').toBeGreaterThan(60); expect(double, 'images où une vue de l\'autre reste dessinée sur lui').toBe(0); expect(trou, 'images où la vue de l\'autre manque').toBe(0);
    expect(seul, 'images dans le tour seul, le boulevard hors de l\'image').toBeGreaterThan(60);
    // T729 (B934) : resté chargé (`retourA` de `garnier`), le boulevard revient à l'image à 150 m de la porte ; redemandé, il revenait à 53 m à pied, 73 m en sprint, et la banque de la rue Gluck changeait sous les yeux
    expect(revient, 'distance de la porte où le boulevard revient à l\'image').toBeGreaterThan(145); expect(revient).toBeLessThan(Infinity);
    expect(ZONES[rangEn(s.x, s.y, B.ici)].nom).toBe('opera'); expect(B.retraits, 'lieux partis en pleine vue').toEqual([]);
  }, 240000);

  it('témoin : le paquet de `garnier` refusé, la barrière tient, on reste sur le bras d\'`opera`', async () => {
    B.bloque = 'garnier'; const s = await boulevard(); let loin = -99;
    for (let i = 0; i < 20 * 60; i++) { const d = Math.hypot(SEUIL[0] - s.x, SEUIL[1] - s.y); s.vx = (SEUIL[0] - s.x) / d * 4; s.vy = (SEUIL[1] - s.y) / d * 4; stepWalker(s, (SEUIL[0] - s.x) / d, (SEUIL[1] - s.y) / d, { ...DEFAULT_WALKER, speed: 4 }, [], DT); pas(s); loin = Math.max(loin, prof(s)); if (i % 4 === 0) await souffler(); }
    expect(E(rang('garnier')).vue, 'garnier fermé').toBeFalsy(); expect(loin, 'profondeur atteinte derrière la porte').toBeLessThan(0.5); expect(loin, 'le bras mène bien à la porte').toBeGreaterThan(-1.5);
  }, 60000);
});
