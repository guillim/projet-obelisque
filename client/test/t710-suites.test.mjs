// T710 (B1018, B1025, B1026) : de l'opéra au viaduc, rien ne coince. Le mobilier d'un trottoir laisse passer un corps entre deux poteaux ;
// un joueur qui longe le mur n'est pas arrêté net là où la rue change de largeur ; aucune voiture garée ne mord sur le trottoir.
import { afterEach, describe, expect, it } from 'vitest';
import { boiteAire, desinscrire, inscrire, ZONES } from '@shared/zones';
import { boxU, boxV } from '@shared/world';
import { WALKER_R } from '@shared/walker';
import { charger, monter } from './lieu/monde.mjs';
import { pousser } from './lieu/passage.mjs';

const RUE = ['fayette', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'], cat = n => ZONES.find(z => z.nom === n);
const ouverts = []; afterEach(() => { for (const f of ouverts.splice(0)) f(); });
const ouvrir = (nom, aire) => { inscrire({ nom, aire, solides: [], trottoirs: [] }); ouverts.push(() => desinscrire(nom)); };
const pt = (x, y) => `(${x.toFixed(1)} ; ${y.toFixed(1)})`;

// --- écarts entre deux boîtes tournées
const coins = b => { const ca = b.ca ?? 1, sa = b.sa ?? 0; return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [b.x + u * b.hw * ca - v * b.hh * sa, b.y + u * b.hw * sa + v * b.hh * ca]); };
const auSegment = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
function ecart(a, b) { const A = coins(a), B = coins(b); let m = 1e9; for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < 4; i++) m = Math.min(m, auSegment(p, Q[i], Q[(i + 1) % 4])); return m; }
const aLaBoite = (s, x, y) => (s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) - s.r : Math.hypot(Math.max(0, Math.abs(boxU(s, x, y)) - s.hw), Math.max(0, Math.abs(boxV(s, x, y)) - s.hh)));

const POTEAU = /^zone-(borne|potelet|corbeille|feu|reverbere|arbre|mat)$/, RANGEE = 0.75;
/** B1049 : un arceau à vélos, étroit et long de 0,8 m ; deux arceaux d'une même rangée (0,8 m entre eux, un vélo au milieu) ne sont pas un piège. */
const arceau = s => /^zone-(borne|potelet)$/.test(s.tag) && Math.abs(Math.max(s.hw, s.hh) - 0.4) < 0.01 && Math.min(s.hw, s.hh) <= 0.1, poteau = s => POTEAU.test(s.tag) && (Math.max(s.hw, s.hh) <= 0.35 || arceau(s)), nomme = s => (arceau(s) ? 'arceau' : s.tag.slice(5));
/** Les pièges d'un lieu : deux poteaux entre lesquels un corps (0,84 m) ne passe pas alors qu'il tient debout de chaque côté. Une chaîne de bornes
 *  ou de potelets posée pour fermer (0,75 m et plus entre deux pièces pareilles) n'en est pas un. */
export function pieges(nom, sim) {
  const aires = [nom, cat(nom).parent, ...ZONES.filter(z => z.parent === nom).map(z => z.nom)].flatMap(n => cat(n)?.aire.map(boiteAire) ?? []);
  const P = sim.solides.filter(s => s.kind !== 'circle' && poteau(s)), r = [];
  const tient = (x, y) => aires.some(b => b.hw - Math.abs(boxU(b, x, y)) >= WALKER_R && b.hh - Math.abs(boxV(b, x, y)) >= WALKER_R) && sim.solides.every(s => aLaBoite(s, x, y) >= WALKER_R);
  P.forEach((a, i) => P.slice(i + 1).forEach(b => {
    const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 2 || d < 0.05) return;
    const e = ecart(a, b); if (e <= 0.02 || e >= 2 * WALKER_R || (arceau(a) && arceau(b)) || (a.tag === b.tag && e >= RANGEE && /borne|potelet/.test(a.tag))) return;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
    const debout = s => { for (let k = 0.5; k < 1.6; k += 0.1) if (tient(x + s * nx * k, y + s * ny * k)) return true; return false; };
    if (debout(1) && debout(-1)) r.push(`${[a, b].map(nomme).sort().join(' et ')} à ${e.toFixed(2)} m en ${pt(x, y)}`);
  }));
  return r;
}

describe('T710 (B1026) : entre deux poteaux du trottoir, on passe', () => {
  it.each(RUE)('%s : aucun couple de poteaux où un corps se coince', async nom => {
    const { cat: c, paquet } = await charger(nom); expect(pieges(nom, monter(c, paquet).sim)).toEqual([]);
  });

  it.each(RUE)('%s : une corbeille garde 0,95 m avec toute borne', async nom => {
    const { cat: c, paquet } = await charger(nom), S = monter(c, paquet).sim.solides, de = t => S.filter(s => s.tag === t && Math.max(s.hw, s.hh) <= 0.35), C = de('zone-corbeille'), B = de('zone-borne');
    expect(C.length).toBeGreaterThan(0); expect(B.length).toBeGreaterThan(0);
    expect(C.flatMap(a => B.filter(b => ecart(a, b) < 0.95).map(b => `${pt(a.x, a.y)} : ${ecart(a, b).toFixed(2)} m`))).toEqual([]);
  });

  it('témoin : une borne ajoutée à 0,7 m d\'une corbeille est vue', async () => {
    const { cat: c, paquet } = await charger('maubeuge1'), { sim } = monter(c, paquet), k = sim.solides.find(s => s.tag === 'zone-corbeille'), ca = k.ca ?? 1, sa = k.sa ?? 0, d = 0.26 + 0.2 + 0.7;
    const avec = [1, -1].flatMap(q => pieges('maubeuge1', { ...sim, solides: [...sim.solides, { ...k, tag: 'zone-borne', hw: 0.2, hh: 0.2, x: k.x - sa * d * q, y: k.y + ca * d * q }] }));
    expect(avec.length).toBeGreaterThan(0);
  });
});

/** B1049, B1050 : ce que la règle des 0,95 m avait ôté à tort, là où c'était dans les paquets d'avant T710. Une pièce a pu glisser le long du trottoir, de
 *  2 m (feu), 6,4 m (réverbère, corbeille) ou pas du tout (arceau du relevé) ; ses voisines du même côté sont à 26 et 48 m. */
const REMIS = [
  ['fayette', 'reverbere', 554.46, 1271.22], ['peletier', 'reverbere', 650.97, 1396.42], ['peletier', 'corbeille', 706.26, 1435.93],
  ['maubeuge1', 'reverbere', 845.09, 1839.05], ['maubeuge1', 'corbeille', 845.23, 1837.85], ['maubeuge2', 'corbeille', 993.14, 2087.78],
  ['maubeuge3', 'feu', 1272.24, 2420.08], ['maubeuge3', 'reverbere', 1130.12, 2255.24], ['maubeuge3', 'reverbere', 1324.24, 2486.58],
  ...[[1203.26, 2358.67], [1234.22, 2395.36], [1249.02, 2392.73], [1218.16, 2355.96], [1274.26, 2443.35], [1305.11, 2480.12]].map(p => ['maubeuge3', 'corbeille', ...p]),
  ['maubeuge4', 'arceau', 1398.06, 2749.29],
], GLISSE = { feu: 2.01, reverbere: 6.41, corbeille: 6.41, arceau: 0.3 };
describe('B1049, B1050 : le mobilier ôté à tort est revenu', () => {
  it.each(REMIS)('%s : %s de (%f ; %f)', async (nom, quoi, x, y) => {
    const { cat: c, paquet } = await charger(nom), P = monter(c, paquet).sim.solides.filter(s => s.kind !== 'circle' && poteau(s) && nomme(s) === quoi);
    expect(Math.min(...P.map(s => Math.hypot(s.x - x, s.y - y)))).toBeLessThan(GLISSE[quoi]);
  });
  it('maubeuge4 : trois vélos à prendre à la rangée d\'arceaux de (1398 ; 2748)', async () => {
    const { cat: c } = await charger('maubeuge4'); expect(c.velos.filter(([x, y]) => Math.hypot(x - 1398, y - 2752) < 12).length).toBe(3);
  });
});

// B1025 : [lieu, point de l'arrêt relevé, cap] ; on longe le mur du côté du redan sur 14 m avant lui
const REDANS = [
  ['maubeuge1', 843.72, 1829.08, 61.6], ['opera', 389.04, 1107.6, 194.2], ['opera', 374.35, 1104.32, 14.2], ['opera', 329.17, 1091.29, 14.2], ['opera', 274.43, 1107.21, 194.2],
  ['maubeuge2', 949.96, 2056.94, 61.93], ['maubeuge1', 728.24, 1644.99, 241.6], ['peletier', 765.74, 1497.64, 279.9],
];
/** Où finit, et à quelle allure, celui qui arrive sur (x ; y) au cap `h`, décalé de `lat` vers le milieu de la rue, puis pousse 6 s. */
function longer(x, y, h, lat, vers) { const w = pousser(x - Math.cos(h) * 14 - Math.sin(h) * lat * vers, y - Math.sin(h) * 14 + Math.cos(h) * lat * vers, h, 6); return { loin: (w.x - x) * Math.cos(h) + (w.y - y) * Math.sin(h), v: Math.hypot(w.vx, w.vy), w }; }
const ANCIENNES = {
  maubeuge1: [[785.983, 1737.037, 7.45, 108.85, -28.4], [851.913, 1861.265, 7.1, 50.75, -28.4]],
};

describe('T710 (B1025) : longer le mur là où la rue change de largeur', () => {
  it.each(REDANS)('%s (%f ; %f) : on passe, dans les deux sens, contre le mur ou à côté', (nom, x, y, cap) => {
    for (const z of ZONES.filter(q => [nom, cat(nom).parent].includes(q.nom) || q.parent === nom)) ouvrir(z.nom, z.aire.map(boiteAire));
    const r = [];
    for (const h of [cap, cap + 180].map(d => d * Math.PI / 180)) for (const vers of [1, -1]) for (let lat = 0; lat <= 1.6; lat += 0.1) {
      const q = longer(x, y, h, lat, vers); if (q.loin < 4 || q.v < 1.5) r.push(`cap ${(h * 180 / Math.PI).toFixed(0)}, à ${(lat * vers).toFixed(1)} m : arrêt en ${pt(q.w.x, q.w.y)}`);
    }
    expect(r).toEqual([]);
  });

  it('témoin : les boîtes d\'avant arrêtent net en (844 ; 1829)', () => {
    ouvrir('maubeuge1', ANCIENNES.maubeuge1.map(boiteAire)); const q = longer(843.72, 1829.08, 61.6 * Math.PI / 180, 0, 1); expect(q.v).toBeLessThan(0.3); expect(q.loin).toBeLessThan(0.5);
  });
});

const dedans = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < p[i][0] + (y - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) d = !d; return d; };
/** De combien le flanc d'une voiture garée (0,9 m de l'axe, 1,9 m devant et derrière) passe la bordure, en mètres, et de quel côté d'elle (1 : sa gauche). */
export function debord(sim, g) {
  const c = Math.cos(g.h), s = Math.sin(g.h); let pire = [0, 0];
  for (const cote of [1, -1]) for (const u of [-1.9, -1, 0, 1, 1.9]) for (let v = 0; v <= 0.9; v += 0.02) {
    const x = g.x + c * u - s * v * cote, y = g.y + s * u + c * v * cote;
    if (0.9 - v > pire[0] && sim.trottoirs.some(p => dedans(p, x, y))) { pire = [0.9 - v, cote]; break; }
  }
  return pire;
}
describe('T710 (B1018) : les voitures garées restent dans la chaussée', () => {
  it.each(['opera', ...RUE])('%s : aucune ne passe la bordure de plus de 5 cm', async nom => {
    const { cat: c, paquet } = await charger(nom), { sim, garees } = monter(c, paquet); expect(garees.length).toBeGreaterThan(0); expect(sim.trottoirs.length).toBeGreaterThan(0);
    expect(garees.map(g => [g, debord(sim, g)]).filter(([, [m]]) => m > 0.05).map(([g, [m, k]]) => `${pt(g.x, g.y)} : ${m.toFixed(2)} m à sa ${k > 0 ? 'gauche' : 'droite'}`)).toEqual([]);
  });
  it('témoin : la même voiture poussée de 0,3 m vers le trottoir est vue', async () => {
    const { cat: c, paquet } = await charger('maubeuge3'), { sim, garees } = monter(c, paquet);
    const vues = garees.filter(g => [1, -1].some(k => debord(sim, { ...g, x: g.x - Math.sin(g.h) * 0.3 * k, y: g.y + Math.cos(g.h) * 0.3 * k })[0] > 0.05));
    expect(vues.length).toBeGreaterThan(garees.length / 2);
  });
});
