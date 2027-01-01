// T664 : la rue d'Amsterdam (`amsterdam`) et sa suite jusqu'à la place de Clichy (`clichy`), au carrefour de la rue de Liège. La porte est
// en biais ; chaque paquet montre de l'autre ses triangles mêmes et son sol même, et s'arrête à la même ligne. Depuis T668 les deux lieux
// sont dans le jeu, derrière `havre` (`t666-raccord.test.mjs`) ; ce raccord-ci se juge encore seul, sur un catalogue d'essai (`defautsChaine`).
import { beforeAll, describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { charger, HORS_JEU, preparer } from './lieu/index.mjs';
import { defautsChaine } from './lieu/chaine.mjs';
import { sol } from './lieu/raccord.mjs';

let A, C, n;
/** Point du jeu à `s` m après la porte et `t` m à droite de l'axe de la rue ; et l'inverse. */
const jeu = (t, s) => [C.cat.x + n[0] * s + n[1] * t, C.cat.y + n[1] * s - n[0] * t];
const local = (x, y) => { const a = x - C.cat.x, b = y - C.cat.y; return [a * n[1] - b * n[0], a * n[0] + b * n[1]]; };
/** Le sol change de paquet 7 m après la porte (`voisin.sol`, `repli.sol` des fiches) : tout le carrefour de Liège est au parent. */
const COUPE = 7;
const lire = (p, noms, t, s, dedans) => sol(p, noms, ...jeu(t, s), dedans);
/** [t, s] de chaque sommet des maillages dont le nom répond à `re`. */
const sommets = (p, re) => p.mailles.filter(m => re.test(m.nom)).flatMap(m => { const P = m.att.position.a, r = []; for (let i = 0; i < P.length; i += 3) r.push([...local(P[i], -P[i + 2]), P[i + 1]]); return r; });
/** Les copies d'un lot du paquet, [t, s]. */
const copies = (p, lot) => { const q = p.inst.find(i => i.nom === lot)?.poses ?? [], r = []; for (let k = 0; k < q.length; k += 5) r.push(local(q[k], -q[k + 2])); return r; };
beforeAll(async () => { [A, C] = await Promise.all(['amsterdam', 'clichy'].map(charger)); n = [C.cat.nx, C.cat.ny]; });

describe('T664 : la rue d’Amsterdam jusqu’à la place de Clichy', () => {
  it('le catalogue : clichy derrière amsterdam, barrière, porte -2, place jamais vue, même niveau de serveur, tous deux dans le jeu (T668)', () => {
    expect(C.cat).toMatchObject({ parent: 'amsterdam', fermeture: 'barriere', porte: -2, sansPlace: 0, proto: 12 }); expect(A.cat).toMatchObject({ parent: 'havre', fermeture: 'barriere', porte: -2, sansPlace: 0, proto: 12 });
    expect(Math.abs(Math.hypot(...n) - 1)).toBeLessThan(1e-4);
    for (const k of [A, C]) { expect(ZONES.map(z => z.nom)).toContain(k.cat.nom); expect(HORS_JEU.map(z => z.nom)).not.toContain(k.cat.nom); }
  });
  it('la chaîne tient les règles des aires dans un catalogue d’essai (témoins : aire de l’enfant commencée à la porte, aire du parent prolongée de 3 m)', () => {
    const essai = (a, c) => defautsChaine([{ ...a, parent: undefined, fermeture: 'grille', porte: -1 }, c], () => true);
    expect(essai(A.cat, C.cat)).toEqual([]);
    const r = C.cat.aire[0][4] * Math.PI / 180, plusTard = [C.cat.aire[0][0] - Math.sin(r) * 1.5, C.cat.aire[0][1] + Math.cos(r) * 1.5, C.cat.aire[0][2], C.cat.aire[0][3] - 1.5, C.cat.aire[0][4]];
    expect(essai(A.cat, { ...C.cat, aire: [plusTard, ...C.cat.aire.slice(1)] }).length).toBeGreaterThan(0);
    const q = A.cat.aire[0], s = q[4] * Math.PI / 180, plusLoin = [q[0] - Math.sin(s) * 1.5, q[1] + Math.cos(s) * 1.5, q[2], q[3] + 1.5, q[4]];
    expect(essai({ ...A.cat, aire: [plusLoin, ...A.cat.aire.slice(1)] }, C.cat).length).toBeGreaterThan(0);
  });
  it('ce que chacun remplace ou replie est dans les paquets, et rien d’autre (témoin : un nom de plus manque)', () => {
    const noms = (p, re) => p.mailles.filter(m => re.test(m.nom)).map(m => m.nom).sort();
    expect(C.cat.remplace.map(q => q.replace('zone-amsterdam-', '')).sort()).toEqual(noms(A.paquet, /^loin-clichy-/));
    expect([...C.cat.repli].sort()).toEqual(noms(C.paquet, /^repli-/));
    expect(noms(A.paquet, /^porte-clichy$/)).toHaveLength(1); expect(noms(C.paquet, /^porte$/)).toHaveLength(1);
    // budget du raccord : au plus 5 appels et 3 000 triangles de chaque côté, barrière comprise ; le feuillage des arbres du carrefour, vu de
    // moins de 60 m seulement, a une portée : il n'est pas dessiné là où le premier bloc de mobilier du parent l'est (63 m et plus de la porte)
    for (const [p, re] of [[A.paquet, /^(loin-clichy-|porte-clichy$)/], [C.paquet, /^(repli-|porte$)/]]) {
      const l = p.mailles.filter(m => re.test(m.nom)); expect(l.filter(m => !m.portee).length, String(re)).toBeLessThanOrEqual(5); for (const m of l) if (m.portee) expect(m.portee, m.nom).toBeLessThanOrEqual(70); expect(l.reduce((s, m) => s + m.idx.length / 3, 0), String(re)).toBeLessThanOrEqual(3000);
    }
  });
  it('une barrière au ras de chaque aire, sur toute sa largeur : 0,45 m après celle du parent, 0,45 m avant celle de l’enfant', () => {
    const boite = v => ({ t0: Math.min(...v.map(q => q[0])), t1: Math.max(...v.map(q => q[0])), s: v.reduce((a, q) => a + q[1], 0) / v.length, haut: Math.max(...v.map(q => q[2])) });
    const pa = boite(sommets(A.paquet, /^porte-clichy$/)), pc = boite(sommets(C.paquet, /^porte$/));
    // l'aire du parent finit 0,2 m après la porte (boîte de 416 m dans son repère), celle de l'enfant commence 3 m avant
    expect(pa.s).toBeGreaterThan(0.2); expect(pa.s).toBeLessThan(1.2); expect(pc.s).toBeGreaterThan(-4); expect(pc.s).toBeLessThan(-3);
    for (const b of [pa, pc]) { expect(b.t0).toBeLessThan(-5.4); expect(b.t1).toBeGreaterThan(5.4); expect(b.t0).toBeGreaterThan(-6.6); expect(b.t1).toBeLessThan(6.6); expect(b.haut).toBeGreaterThan(0.9); expect(b.haut).toBeLessThan(1.3); }
  });
  it('à la ligne de partage, la chaussée a la même hauteur et la même clarté en moyenne, porte ouverte ou fermée (témoin : chaussée contre trottoir)', () => {
    const route = [-3, -2, -1, 0, 1, 2, 3], clarte = (p, noms, s0, T, f) => T.reduce((r, t) => r + [0.3, 0.8, 1.3].reduce((q, d) => q + lire(p, noms, t, s0 + d, f).clarte, 0) / 3, 0) / T.length;
    const vrai = ['amsterdam-sol'], avant = clarte(A.paquet, vrai, COUPE - 1.6, route);
    for (const [p, noms, f] of [[C.paquet, ['clichy-sol'], 'sol'], [A.paquet, ['loin-clichy-sol'], 'loin-clichy-sol']]) {
      // 2 cm : la vue lointaine porte aussi la tranche des bordures de l'enfant, à 1/64 m ; une bordure en fait 10 (témoin plus bas)
      for (const t of route) expect(Math.abs(lire(p, noms, t, COUPE + 0.1, f).h - lire(A.paquet, vrai, t, COUPE - 0.1).h), `${noms} ${t}`).toBeLessThan(0.02);
      expect(Math.abs(clarte(p, noms, COUPE, route, f) / avant - 1), `${noms}`).toBeLessThan(0.08);
    }
    // chaque vue lointaine est le sol même de l'autre paquet : même clarté moyenne (un texel de grain à l'autre, elle change de 40 niveaux)
    for (const s of [40, 120, 300]) expect(Math.abs(clarte(A.paquet, ['loin-clichy-sol'], s, route, 'loin-clichy-sol') / clarte(C.paquet, ['clichy-sol'], s, route) - 1), `loin ${s}`).toBeLessThan(0.03);
    for (const s of [-14, -30, -60]) expect(Math.abs(clarte(C.paquet, ['repli-sol'], s, route, 'repli-sol') / clarte(A.paquet, vrai, s, route) - 1), `repli ${s}`).toBeLessThan(0.03);
    expect(Math.abs(clarte(C.paquet, ['clichy-sol'], 40, [-1, 0, 1]) / clarte(C.paquet, ['clichy-sol'], 40, [-5, 5]) - 1)).toBeGreaterThan(0.1);
    expect(lire(C.paquet, ['clichy-sol'], 5, 40).h - lire(C.paquet, ['clichy-sol'], 0, 40).h).toBeGreaterThan(0.05);
  });
  it('chaque paquet s’arrête à la même ligne, 7 m après la porte : aucun sol de l’un sous celui de l’autre, et pas de vide entre eux', () => {
    for (let t = -9; t <= 9; t++) {
      expect(lire(A.paquet, ['amsterdam-sol'], t, COUPE + 0.2), `${t}`).toBeNull(); expect(lire(C.paquet, ['clichy-sol'], t, COUPE - 0.2), `${t}`).toBeNull();
      expect(lire(A.paquet, ['amsterdam-sol'], t, COUPE - 0.02), `${t}`).toBeTruthy(); expect(lire(C.paquet, ['clichy-sol'], t, COUPE + 0.02), `${t}`).toBeTruthy();
      expect(lire(C.paquet, ['repli-sol'], t, COUPE - 0.2, 'repli-sol'), `${t}`).toBeTruthy(); expect(lire(C.paquet, ['repli-sol'], t, COUPE + 0.2, 'repli-sol'), `${t}`).toBeNull();
    }
  });
  it('les passages du carrefour sont peints par le parent seul (témoin : plus loin, l’enfant peint les siens)', () => {
    const peints = (p, a, b) => { let k = 0; for (const m of p.mailles) if (/-peinture-/.test(m.nom)) { const P = m.att.position.a, I = m.idx.a ?? m.idx; for (let i = 0; i < I.length; i += 3) { const c = [0, 1, 2].map(j => local(P[3 * I[i + j]], -P[3 * I[i + j] + 2])), t = (c[0][0] + c[1][0] + c[2][0]) / 3, s = (c[0][1] + c[1][1] + c[2][1]) / 3; k += Math.abs(t) < 9 && s > a && s < b; } } return k; };
    expect(peints(C.paquet, -20, COUPE)).toBe(0); expect(peints(A.paquet, -20, COUPE)).toBeGreaterThan(0); expect(peints(A.paquet, COUPE, 60)).toBe(0); expect(peints(C.paquet, COUPE, 420)).toBeGreaterThan(5);
  });
  it('les deux vues lointaines sont faites des triangles de l’autre paquet, sommet pour sommet (témoin : décalés de 10 cm, non)', () => {
    const cle = (x, y, z) => `${Math.round(x * 50)} ${Math.round(y * 50)} ${Math.round(z * 50)}`, plan = m => ['z-mur', 'z-mur-dos'].includes(m.mat);
    for (const [ici, prefixe, la, sens] of [[A.paquet, 'loin-clichy-', C.paquet, 1], [C.paquet, 'repli-', A.paquet, -1]]) {
      const vrais = new Set(), hors = m => m.nom.startsWith('loin-') || m.nom.startsWith('repli-') || m.nom.startsWith('porte');
      for (const m of la.mailles) if (!hors(m)) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) vrais.add(cle(P[i], P[i + 1], P[i + 2])); }
      let vus = 0, faux = 0, tous = 0, derriere = 0;
      for (const m of ici.mailles) if (m.nom.startsWith(prefixe) && plan(m)) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) { tous++; vus += vrais.has(cle(P[i], P[i + 1], P[i + 2])); faux += vrais.has(cle(P[i] + 0.1, P[i + 1], P[i + 2] + 0.1)); derriere += local(P[i], -P[i + 2])[1] * sens < -8; } }
      expect(tous, prefixe).toBeGreaterThan(100);
      expect(vus / tous, prefixe).toBeGreaterThan(0.99); expect(faux / tous, prefixe).toBeLessThan(0.1); expect(derriere, prefixe).toBe(0);
    }
  });
  // T1340 : `amsterdam` est sali, `clichy` pas encore : le même dessin, donc le même masque à l'octet près, sous une autre image
  it('l’atlas des façades de clichy est celui d’amsterdam, sali depuis, qui porte en plus le verre de la gare (témoin : les devantures, propres à chacun)', () => {
    const memes = t => { const [a, b] = [A, C].map(k => k.paquet.tex.find(q => q.nom === t)); expect([a.l, a.h], t).toEqual([b.l, b.h]); return Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)) === 0; };
    expect(memes('facade-m')).toBe(true); expect(memes('facade')).toBe(false);
    const [a, b] = [A, C].map(k => k.paquet.tex.find(q => q.nom === 'boutiques')); expect(a.data.length === b.data.length && Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)) === 0).toBe(false);
  });
  it('fronts et potelets du carrefour : chacun dessine son côté de la porte, sans doublon ni manque (témoin : loin de la porte, chacun a les siens)', () => {
    const murs = (p, a, b) => sommets(p, new RegExp(`^${p.nom}-murs`)).filter(([t, s]) => Math.abs(t) < 30 && s > a && s < b).length;
    // 4 m de marge : un front se donne par son milieu, ses bouts passent le plan de la porte au coin d'un immeuble
    expect(murs(C.paquet, -60, -4)).toBe(0); expect(murs(A.paquet, 12, 60)).toBe(0);
    expect(murs(A.paquet, -60, -4)).toBeGreaterThan(50); expect(murs(C.paquet, 12, 60)).toBeGreaterThan(50);
    const pa = copies(A.paquet, 'i-potelet'), pc = copies(C.paquet, 'i-potelet');
    expect(pc.filter(([, s]) => s < 0)).toEqual([]); expect(pa.filter(([t, s]) => s > COUPE && Math.abs(t) < 13)).toEqual([]);
    expect(pa.filter(([, s]) => s > -40 && s < 0).length).toBeGreaterThan(0); expect(pc.filter(([, s]) => s > COUPE && s < 47).length).toBeGreaterThan(0);
    for (const [t, s] of pa) for (const [u, v] of pc) expect(Math.hypot(t - u, s - v), `${t.toFixed(1)} ${s.toFixed(1)}`).toBeGreaterThan(1);
  });
  it('T665 : passé son morceau de feuille, chaque vue lointaine pose de l’enrobé à la clarté de la vraie chaussée, pas une dalle de trottoir (témoin : le trottoir se lit dalle, plus claire)', () => {
    // le fond uni lisait la feuille par un ajustement affine faussé (pieds de mur, feuille repliée) : une dalle, clarté 230 contre 178 pour la chaussée
    const mediane = v => v.sort((a, b) => a - b)[v.length >> 1];
    // la référence est celle de l'outil (`_feuille`, `reel`) : la chaussée du voisin au-delà du morceau, tous les 4 m ; s'il n'y en a pas dans l'axe (la place de Clichy), celle du morceau
    for (const [p, f, fond, q, vrai, sens, au_dela, morceau] of [[C.paquet, 'repli-sol', [-100, -200, -300], A.paquet, 'amsterdam-sol', -1, [82, 440], [1, 79]]]) {
      // non tenu de l'autre côté (`loin-clichy-sol`, passé 420 m) : le fond y lit encore une dalle, l'outil comptant la feuille sous les îlots de la place (docs/lieux/amsterdam.md)
      const releve = ([a, b]) => { const r = []; for (let s = a; s < b; s += 4) for (const t of [-2, 0, 2]) { const v = lire(q, [vrai], t, s * sens); if (v && Math.abs(v.h) < 0.05) r.push(v); } return r; };
      let pts = releve(au_dela); if (!pts.length) pts = releve(morceau);
      // la matière attendue est celle du vrai sol au-delà : de l'enrobé (2) dans la rue d'Amsterdam, le sol de la place de Clichy passé 420 m
      const loin = pts.map(v => v.clarte), genre = [0, 1, 2].sort((a, b) => pts.filter(v => v.matiere === b).length - pts.filter(v => v.matiere === a).length)[0];
      expect(genre).toBe(2);
      // mesuré : 17 points de chaussée dans l'axe passé 420 m côté clichy, bien plus côté amsterdam
      expect(loin.length, f).toBeGreaterThan(10);
      for (const s of fond) { const r = lire(p, [f], 0, s, f); expect(r.h, `${f} ${s}`).toBeCloseTo(-0.15, 2); expect(r.matiere, `${f} ${s}`).toBe(genre); expect(Math.abs(r.clarte / mediane(loin) - 1), `${f} ${s} : ${r.clarte} contre ${mediane(loin)}`).toBeLessThan(0.1); }
      // 0,1 : mesuré 0,072 côté `repli` (178 contre 166 : l'outil compte aussi la feuille sous le plateau pavé d'amsterdam, que cet essai ne voit pas), 0,386 avec l'ancien paquet (230)
    }
    const trottoir = lire(A.paquet, ['amsterdam-sol'], 4.8, -30), route = lire(A.paquet, ['amsterdam-sol'], 0, -30);
    expect(trottoir.matiere).toBe(1); expect(route.matiere).toBe(2); expect(trottoir.clarte / route.clarte).toBeGreaterThan(1.1);
  });
  it('T665 : dans la vue lointaine, un tronc sous les arbres de clichy et sous eux seuls : ni potelet ni monument en poteau de 5,6 m (témoin : les platanes en ont)', () => {
    const V = sommets(A.paquet, /^loin-clichy-volumes$/).filter(v => v[2] > 1.6), pres = ([t, s]) => V.some(v => Math.hypot(v[0] - t, v[1] - s) < 0.26);
    const zone = ([t, s]) => t > -80 && t < 60 && s > 0 && s < 520;
    for (const lot of ['i-potelet', 'i-moncey']) { const l = copies(C.paquet, lot).filter(zone); expect(l.length, lot).toBeGreaterThan(0); expect(l.filter(pres).length, lot).toBe(0); }
    expect(copies(C.paquet, 'platanes').filter(zone).filter(pres).length).toBeGreaterThan(5);
  });
  it('on passe la porte à pied et en voiture sur toute la largeur de l’aire, aucun solide en travers (témoin : derrière un front, non)', () => {
    const a = preparer(A.cat, A.paquet), c = preparer(C.cat, C.paquet), en = (k, t, s) => k.g[k.G.c(...jeu(t, s))];
    for (const t of [-5, -3, 0, 3, 5]) { expect(en(a, t, -1), `parent ${t}`).toBe(2); expect(en(c, t, 1), `enfant ${t}`).toBe(2); }
    for (const s of [30, 120, 300]) expect(en(c, 0, s), `${s}`).toBe(2);
    expect(en(c, 10, 40)).not.toBe(2); expect(en(a, -10, -40)).not.toBe(2);
    for (const k of [A, C]) for (const q of k.paquet.sim.solides) { const [t, s] = local(q.x, q.y); expect(Math.abs(t) < 5.4 && Math.abs(s) < 4 || k === C && s < -0.2, `${k.cat.nom} ${q.tag} ${q.x} ${q.y}`).toBe(false); }
  });
});
