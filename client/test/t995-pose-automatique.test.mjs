// T995 (docs/lieux/devantures-hd.md, « Pose automatique ») : l'intérieur du métier posé tout seul derrière une devanture simple. Les faites à la main et les intérieurs à part
// ne bougent jamais, le lieu garde sa feuille et ses photos, et le paquet reste léger.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleAnnexe, nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { boutsCaches, GARDE } from '../src/zones/annexes';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { aLaMain, autos, copies, fichePres, largeur, PETITE, photographiees, plancher } from './pres-auto.mjs';

const texte = f => fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8');
const lire = async f => { const t = texte(f); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
/** Un lieu lu une fois pour tous les essais du fichier : chaque lieu posé regarde les paquets de tous les autres. Ils ne les modifient pas. */
const lus = new Map(), lireLieu = z => lus.get(z.nom) ?? lus.set(z.nom, lire(z)).get(z.nom);
const VERS = [-0.793, 0.507, 0.336], versSoleil = p => p.nx * VERS[0] - p.ny * VERS[2] > 0;
const LIEUX = ZONES.filter(z => autos(z.nom).size), CAS = LIEUX.flatMap(z => fichePres(z.nom).filter(p => p.auto).map(p => [`${z.nom} ${p.cle}`, z, p]));
const vers = (p, x, y) => [(y - p.y) * p.nx - (x - p.x) * p.ny, (x - p.x) * p.nx + (y - p.y) * p.ny];

describe('T995 : pose automatique des intérieurs', () => {
  it('au moins trois boutiques posées toutes seules, de deux métiers', () => { expect(CAS.length).toBeGreaterThanOrEqual(3); expect(new Set(CAS.map(c => c[2].metier)).size).toBeGreaterThanOrEqual(2); });
  it('aucune ne prend la place d\'une devanture faite à la main, ni ne se dit à part', () => {
    for (const [nom, z, p] of CAS) {
      expect(p.aPart, nom).toBeUndefined();
      for (const q of aLaMain(z)) { const [s, d] = vers(p, q.x, q.y); if (q.nx * p.nx + q.ny * p.ny > 0.9 && Math.abs(d) < 1.5) expect(Math.abs(s), `${nom} et ${q.cle}`).toBeGreaterThan(p.demi + q.demi - 0.3); }
    }
  });
  it.each(CAS)('%s : une pièce, un châssis, aucune texture ; le trottoir au soleil est retourné', async (_n, z, p) => {
    const q = await lire(paquetPres(z.nom, p)), m = await lire(paquetMetier(p.metier)); expect(q.tex).toHaveLength(0); expect(q.mats).toHaveLength(0); expect(q.mailles).toHaveLength(2);
    const tri = q.mailles.reduce((n, a) => n + a.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(a => a.nom === nom).idx.length / 3, 0);
    expect(tri).toBeLessThanOrEqual(6000); expect(tri).toBeGreaterThan(plancher(releve(z, p), p.demi)); expect(texte(paquetPres(z.nom, p)).length).toBeLessThan(52100);      // le plus lourd mesuré à blanc, café et restaurant compris : 52 044 (T1048) ; la borne du contrat est 400 000. Était 40 000, d'avant ces métiers (T1063)
    expect(q.pieces.length).toBeGreaterThan(4);
    if (p.metier === 'vetements') expect(q.pieces.some(e => e[0].startsWith('suspension')), 'sa suspension, première à tomber quand le compte de triangles déborde (T1056)').toBe(true);
    const au = versSoleil(p); expect(q.pieces.every(e => (e[5] ?? 1) === (au ? -1 : 1))).toBe(true);
    const n = q.mailles.find(a => a.mat !== 'vcFlat').att.normal.a; let faces = 0; for (let i = 0; i < n.length; i += 3) if (n[i] * VERS[0] + n[i + 1] * VERS[1] + n[i + 2] * VERS[2] > 0) faces++;
    expect(faces / (n.length / 3)).toBeLessThan(0.5);
  });
  /** Jusqu'où peut monter un triangle que le lieu cède à une boutique posée : le décor de sa façade, vitrine peinte comprise, au haut de la boutique ; un mur au nu de la façade, au bas du bandeau ; un mur caché derrière
   *  la glace, au plafond de la salle (2,97 m). T1230b : le mur caché se reconnaît à sa profondeur, plus au nom de sa maille : rue d'Amsterdam, le bâti en range, à plus de 0,60 m de la glace, avec le mobilier des façades.
   *  Il faut le triangle entier derrière la glace : un seul sommet au nu de la façade, et c'est du décor. */
  const plafond = (nom, q, haut, zh) => { const decor = /-boutiques-|-mobilier/.test(nom), cache = q.every(([, d]) => d <= -0.055); return ([, d]) => decor ? (cache ? Math.max(haut + 0.01, 2.97) : haut + 0.01) : d > -0.055 ? zh + 0.01 : 2.97; };
  it('T1230b : un mur caché se juge à sa profondeur ; le décor de la façade garde sa borne, dans la même maille', () => {
    const q = (...d) => d.map((x, i) => [i, x, 2.96]), bornes = (nom, t, haut = 2.93) => t.map(plafond(nom, t, haut, 2.6)).map(x => +x.toFixed(3));
    for (const nom of ['x-mobilier1', 'x-boutiques-soleil', 'x-pierre']) expect(bornes(nom, q(-0.62, -0.62, -0.62)), nom).toEqual([2.97, 2.97, 2.97]);
    for (const nom of ['x-mobilier1', 'x-boutiques-soleil']) {
      for (const d of [[0.02, 0.02, 0.02], [0, -0.62, -0.62], [-0.05, -0.05, -0.05]]) expect(bornes(nom, q(...d)), `${nom} ${d}`).toEqual([2.94, 2.94, 2.94]);
      expect(bornes(nom, q(-0.7, -0.7, -0.7), 3.1), 'la vitrine peinte d\'une boutique haute').toEqual([3.11, 3.11, 3.11]);
    }
    expect(bornes('x-pierre', q(0, -0.62, -0.62))).toEqual([2.61, 2.97, 2.97]);
  });
  it('le lieu cède la carte peinte et le châssis, garde l\'enseigne et la glace ; ses photos sont à part, et seulement si le lieu les demande (T1290, `t758`)', async () => {
    const hauts = [];      // toutes les boutiques d'un coup : l'essai s'arrêtait à la première (T1230b)
    for (const z of LIEUX) {
      const paq = await lireLieu(z), etat = JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${z.nom}/simple.json`, import.meta.url), 'utf8'));
      expect(Object.keys(etat.autos?.hd ?? {}).sort(), z.nom).toEqual(photographiees(z).map(p => p.cle).sort());
      for (const p of fichePres(z.nom).filter(a => a.auto)) {
        expect(etat.hd[p.cle], p.cle).toBeUndefined(); expect([...etat.baies, ...etat.joues].some(b => b.cle === p.cle), p.cle).toBe(false); let cedes = 0, glace = 0;
        for (const m of paq.mailles) {
          let o = m.idx.length - 3 * (m.coupes ?? []).reduce((n, c) => n + c[1], 0); const place = i => [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], P = m.att.position.a; return [...vers(p, P[v], -P[v + 2]), P[v + 1]]; });
          if (/verre/.test(m.nom)) for (let i = 0; i < o; i += 3) if (place(i).every(([s, d, h]) => Math.abs(s) < p.demi && Math.abs(d) < 0.05 && h < p.haut + 0.05)) glace++;
          for (const [cle, n] of m.coupes ?? []) { if (cle === `pres/${p.cle}`) for (let i = o; i < o + 3 * n; i += 3) if (!/-sol$/.test(m.nom)) { cedes++; const q = place(i), borne = plafond(m.nom, q, p.haut, releve(z, p).zh); if (q.some(x => !(x[2] < borne(x)))) hauts.push(`${z.nom} ${p.cle}, ${m.nom} : ${Math.max(...q.map(x => x[2])).toFixed(3)} m de haut, à ${Math.max(...q.map(x => x[1])).toFixed(2)} m de la façade`); } o += 3 * n; }
        }
        expect(cedes, p.cle).toBeGreaterThan(20); expect(glace, p.cle).toBeGreaterThanOrEqual(2);
      }
    }
    expect([...new Set(hauts)]).toEqual([]);
  });
  /** Aire d'un triangle entre des bornes [(axe, bas, haut)], repère (long du mur, rue, haut). */
  const rogner = (q, bornes) => {
    for (const [k, bas, haut] of bornes) for (const [e, b] of [[1, bas], [-1, -haut]]) {
      const l = []; q.forEach((x, i) => { const y = q[(i + 1) % q.length], d = x[k] * e - b, f = y[k] * e - b; if (d >= 0) l.push(x); if (d * f < 0) l.push(x.map((c, n) => c + (y[n] - c) * d / (d - f))); });
      if (l.length < 3) return 0; q = l;
    }
    const N = [0, 0, 0]; for (let i = 2; i < q.length; i++) { const n = croix(moins(q[i - 1], q[0]), moins(q[i], q[0])); for (const k of [0, 1, 2]) N[k] += n[k] / 2; } return Math.hypot(...N);
  };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], moins = (a, b) => a.map((x, i) => x - b[i]);
  const BARRIERE = /^[a-z]+-[a-z]+$/;      // `<lieu>-<porte>` : la barrière d'une rue voisine fermée, posée sur le trottoir devant la pièce, absente quand les deux rues sont montrées
  const releve = (z, p) => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${z.nom}/devantures.json`, import.meta.url), 'utf8'))[p.cle];
  const vitre = paq => new Set(paq.mats.filter(m => m.tex?.map === 'vitrine').map(m => m.nom));
  /** Les triangles d'un lieu près d'une boutique, dans son repère, avec le bout coupé qui les ôte. */
  const pres = function* (paq, p, sauf) {
    for (const m of paq.mailles) {
      if (m.modele || sauf.has(m.mat) || !(m.att.position?.a.length >= 9)) continue;
      const P = m.att.position.a, cles = []; let o = m.idx.length / 3 - (m.coupes ?? []).reduce((k, b) => k + b[1], 0); for (const [k, q] of m.coupes ?? []) { cles.push([o, o + q, k]); o += q; }
      for (let i = 0; i < m.idx.length; i += 3) {
        const q = [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], [s, d] = vers(p, P[v], -P[v + 2]); return [s + p.demi, d, P[v + 1]]; });
        if (q.every(x => x[0] < 0) || q.every(x => x[0] > 2 * p.demi) || q.every(x => x[1] > 0.5) || q.every(x => x[1] < -3)) continue;
        yield [q, m, cles.find(([a, b]) => i / 3 >= a && i / 3 < b)?.[2]];
      }
    }
  };
  /** B1686 : les bouts que le jeu ôte au lieu `z` quand `zp` est ouvert : la vraie règle du moteur (`boutsCaches`), avec ses annexes telles qu'elles sont alors (celle de `zp` remplacée et son voisin montré). */
  const otes = (z, zp) => boutsCaches((z.annexes ?? []).map(x => ({ cle: cleAnnexe(x), coupee: x.voisin === zp.nom, parti: x.voisin === zp.nom })), [zp.nom]);
  /** Ce que le lieu `z` dessine encore quand ces boutiques sont montrées, rogné à leurs pièces : rien ne doit y dépasser, à 6 cm des bouts comme au milieu (des rayons s'arrêtaient à 35 cm : Hôtel Chavanel, Café Bouton). */
  const murs = (z, paq, cas) => {
    const gris = [], rendus = [], sols = paq.mats.filter(m => m.base === 'sol').map(m => m.nom);
    for (const [nom, zp, p] of cas) for (const [q, m, cle] of pres(paq, p, new Set([...sols, ...z === zp ? vitre(paq) : []]))) {
      if (BARRIERE.test(cle)) continue;
      const n = croix(moins(q[1], q[0]), moins(q[2], q[0])); if (n[1] > 0.999 * Math.hypot(...n) || Math.max(...q.map(x => x[2])) < 0.3) continue;      // le dos d'un mur parallèle à la rue n'est pas dessiné
      const [g, h] = releve(zp, p).retrait ?? [0.05, 0.05];                       // où sont ses cloisons : au coin d'une rue, elles passent devant la vitrine du voisin (`retraits`)
      if (rogner(q, [[0, g + 0.02, 2 * p.demi - h - 0.02], [1, -2.95, -0.06], [2, 0.03, 2.89]]) < 0.004) continue;
      (cle === `pres/${p.cle}` || otes(z, zp).has(cle) ? rendus : gris).push(`${nom} : ${m.nom}`);
    }
    return { gris, rendus };
  };
  // T1307 (B1710) : un essai par lieu posé. En un seul, il s'allongeait à chaque rue et dépassait son délai sur une machine chargée.
  it.each(LIEUX.map(z => [z.nom, z]))('B1477, T1053 : %s, aucun mur caché, d\'ici ou d\'un voisin, n\'entre dans une pièce posée, jusqu\'à ses bouts ; le voisin le reprend quand le lieu est fermé', async (lieu, zp) => {
    const gris = [], rendus = [], cas = CAS.filter(c => c[1] === zp); expect(cas.length).toBe(autos(lieu).size);
    for (const z of ZONES) if (fs.existsSync(new URL(`../public/zones/${nomPaquet(z)}`, import.meta.url))) { const r = murs(z, await lireLieu(z), cas); gris.push(...r.gris); rendus.push(...r.rendus); }
    expect([...new Set(gris)]).toEqual([]); if (lieu === 'tronchet') for (const c of ['celadon', 'marechal', 'christelle', 'marionnette', 'cafelin']) expect(rendus.some(r => r.startsWith(`tronchet ${c} `)), c).toBe(true);
  }, 180000);
  it('T1307 : un mur ajouté dans une pièce est vu, que ce soit le lieu ou un voisin qui le dessine', () => {
    for (const zp of LIEUX) {
      const cas = CAS.filter(c => c[1] === zp), [nom, , p] = cas[0], point = (s, d, h) => [p.x - s * p.ny + d * p.nx, h, -(p.y + s * p.nx + d * p.ny)];
      const paq = { mats: [], mailles: [{ nom: 'mur-ajoute', mat: 'x', att: { position: { a: [...point(0, -0.5, 0.5), ...point(0, -1.5, 0.5), ...point(0, -1.5, 2)] } }, idx: [0, 1, 2] }] };
      for (const z of [zp, ZONES.find(a => a !== zp)]) expect(murs(z, paq, cas).gris, nom).toContain(`${nom} : mur-ajoute`);
    }
  });
  it('B1686 : ce que le jeu ôte quand la rue est ouverte n\'est pas un mur debout ; le reste en est un', () => {
    const zp = ZONES.find(z => z.nom === 'pepiniere'), chez = ZONES.find(z => z.nom === 'augustin'), ailleurs = ZONES.find(z => z.nom === 'havre'), cas = CAS.filter(c => c[1] === zp), [nom, , p] = cas[0], point = (s, d, h) => [p.x - s * p.ny + d * p.nx, h, -(p.y + s * p.nx + d * p.ny)];
    const mur = cle => ({ mats: [], mailles: [{ nom: 'mur-ajoute', mat: 'x', coupes: [[cle, 1]], att: { position: { a: [...point(0, -0.5, 0.5), ...point(0, -1.5, 0.5), ...point(0, -1.5, 2)] } }, idx: [0, 1, 2] }] }), vu = (z, cle) => murs(z, mur(cle), [cas[0]]).gris.length;
    // ôtés par le moteur : la vue de cette rue chez son voisin (avec ou sans porte), la part gardée d'un passage, et les siens propres
    for (const cle of ['pepiniere', 'pepiniere-rome/voisin', 'pepiniere/voisin']) expect(vu(chez, cle), cle).toBe(0);
    expect(vu(zp, 'pepiniere/voisin')).toBe(0);
    // toujours là : la part d'une autre rue fermée, la boutique d'à côté, et la même clé chez un lieu sans ce passage
    for (const [z, cle] of [[chez, 'havre/voisin'], [chez, 'mathurins'], [chez, 'pres/autre'], [ailleurs, 'pepiniere-rome/voisin']]) expect(vu(z, cle), `${z.nom} ${cle}`).toBe(1);
    expect(murs(chez, mur('pepiniere'), [cas[0]]).rendus).toEqual([`${nom} : mur-ajoute`]);
  });
  it('T1053 : rien de l\'ancienne devanture ne reste devant la pièce, entre ses piles et sous son bandeau', async () => {
    for (const z of LIEUX) {
      const paq = await lireLieu(z), sauf = new Set([...paq.mats.filter(m => m.base === 'sol').map(m => m.nom), ...vitre(paq)]), reste = [];
      for (const [nom, zp, p] of CAS) if (zp === z) {
        const { baies, porte, zh } = releve(z, p), bords = [...baies, ...porte ? [porte] : []].flatMap(b => [b[0], b[1]]), trou = [[0, Math.min(...bords) + 0.02, Math.max(...bords) - 0.02], [1, -0.06, 0.13], [2, 0.01, zh - 0.02]];      // depuis le sol : à partir de 0,20 m, un pied de mur restait à la porte de Pierrot (T1056)
        for (const [q, m, cle] of pres(paq, p, sauf)) if (cle !== `pres/${p.cle}` && !otes(z, z).has(cle) && !BARRIERE.test(cle) && rogner(q, trou) > 0.001) reste.push(`${nom} : ${m.nom}`);
      }
      expect([...new Set(reste)]).toEqual([]);
    }
  });
  it('T1053, T1056 : le châssis monte de 8 à 10 mm derrière le bandeau tel qu\'il est livré, et une patte de bois ferme la fente derrière chaque pile', async () => {
    const normale = q => { const n = croix(moins(q[1], q[0]), moins(q[2], q[0])), l = Math.hypot(...n) || 1; return n.map(x => x / l); }, dit = {};
    for (const z of LIEUX) {
      const paq = await lireLieu(z), sauf = new Set([...paq.mats.filter(m => m.base === 'sol').map(m => m.nom), ...vitre(paq)]);
      for (const [nom, zp, p] of CAS) if (zp === z) {
        const { zh, piles } = releve(z, p), l = [...pres(await lire(paquetPres(z.nom, p)), p, new Set())].filter(([, m]) => m.mat === 'vcFlat').map(([q]) => q), milieu = (piles[0] + piles[1]) / 2;
        const haut = Math.max(...l.filter(q => q.every(x => x[1] > 0 && x[1] < 0.1) && normale(q)[1] < -0.999).flat().map(x => x[2]));      // le devant du châssis
        // Le bas du bandeau dessiné : ce qui passe au milieu de la vitrine, devant elle, à moins de 3 cm de la hauteur du relevé.
        const bas = Math.min(...[...pres(paq, p, sauf)].filter(([q, , cle]) => !cle && Math.min(...q.map(x => x[0])) < milieu && Math.max(...q.map(x => x[0])) > milieu && Math.max(...q.map(x => x[1])) > 0.1).map(([q]) => Math.min(...q.map(x => x[2]))).filter(h => Math.abs(h - zh) < 0.03));
        const patte = [piles[0] - 0.01, piles[1] + 0.01].every(s => l.some(q => q.every(x => Math.abs(x[1] + 0.02) < 0.004) && Math.min(...q.map(x => x[0])) < s - 0.008 && Math.max(...q.map(x => x[0])) > s + 0.008 && Math.max(...q.map(x => x[2])) > zh));
        if (!(haut - bas > 0.0075 && haut - bas < 0.0115) || !patte) dit[nom] = [haut - bas, patte];
      }
    }
    expect(dit).toEqual({});
  }, 60000);
  it.each(CAS)('T1053 : %s, ses cloisons sont là où le relevé les dit', async (_n, z, p) => {
    const [g, h] = releve(z, p).retrait ?? [0.05, 0.05], murs = [...pres(await lire(paquetPres(z.nom, p)), p, new Set())].map(([q]) => q).filter(q => Math.max(...q.map(x => x[1])) > -0.2 && Math.max(...q.map(x => x[2])) > 2.4 && Math.max(...q.map(x => x[0])) - Math.min(...q.map(x => x[0])) < 0.002 && Math.min(...q.map(x => x[1])) < -0.1).map(q => q[0][0]);     // -0,1 : le mur peint est en lés, le premier ne fait parfois que 13 cm (Chrysalia, T1063) ; le châssis, lui, s'arrête à -0,09
    expect(Math.min(...murs)).toBeCloseTo(g + 0.01, 2); expect(Math.max(...murs)).toBeCloseTo(2 * p.demi - h - 0.01, 2);
  });
  it('dans une rue, deux boutiques posées du même métier ne portent pas la même garniture', async () => {
    // Par rue : la variante est le rang de la boutique dans la sienne (T1063). Les façades d'une même maison sont une seule boutique.
    const vues = new Map(); for (const [nom, z, p] of CAS) { const q = await lire(paquetPres(z.nom, p)), g = `${z.nom} ${p.metier} ${q.pieces.map(e => e[0]).sort()}`; vues.set(g, [...vues.get(g) ?? [], { cle: nom, v: releve(z, p) }]); }
    expect([...vues.values()].flatMap(l => copies(l, PRES.CACHE))).toEqual([]);
  });
  it('T1230b : seules les petites façades ont leurs bornes ; à 4 m et plus, 330 triangles au mètre et une garniture par maison, comme avant', () => {
    for (const [nom, z, p] of CAS) { const v = releve(z, p); expect(largeur(v), nom).toBeCloseTo(2 * p.demi, 2); if (2 * p.demi >= PETITE) expect(plancher(v, p.demi), nom).toBe(330 * 2 * p.demi); }
    const f = (cle, x, l) => ({ cle, v: { boutique: cle, a: [x, 0], b: [x + l, 0], piles: [0.2, l - 0.2] } });
    expect(plancher(f('a', 0, 4).v, 2)).toBe(1320); expect(plancher(f('a', 0, 3.3).v, 1.65)).toBeCloseTo(957, 6);
    expect(copies([f('a', 0, 3.3), f('b', 40, 3.6)], 15)).toEqual([]);
    expect(copies([f('a', 0, 3.3), f('b', 20, 3.6)], 15)).toEqual(['a et b']);                      // visibles ensemble
    expect(copies([f('a', 0, 3.3), f('b', 40, 4)], 15)).toEqual(['a et b']);                        // l'une est de taille normale
    expect(copies([f('a', 0, 3.3), f('b', 40, 3.3), f('c', 80, 3.3)], 15)).toHaveLength(3);         // une troisième
  });
  // le refus de l'outil Python est dans garnitures-metiers.test.mjs
});
