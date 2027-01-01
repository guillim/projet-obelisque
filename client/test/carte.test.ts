// Carte du joueur (T471) : positions justes, lieux du catalogue tous dessinés et nommés, rien de secret, et rien ne tourne une fois fermée.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZONES, type ZoneCat } from '@shared/zones';
import * as Lieux from '@shared/lieux';
import { ARRET, CABINES, devantPorte, GIVREE, SECRETE } from '@shared/passage';
import { BORDS, cadrer, champLibre, coins, corps, dansChamp, decoder, ecarter, entre, FLECHE, lieux, ouvrir, PASTILLE, placer, ROND, serrer, SIGNES, surLieu, TEINTES, versAngle, versNord, nomsCarte, PARC, type Choix, type Nom, type Pose, type Pt, type Vue } from '../src/jeu/carte-plan';
import { REPERES } from '../src/jeu/carte-data';
import { entreeSous } from '../src/jeu/teleport-plan';

// T455 : le catalogue n'écrit cette liste que si un lieu attend encore ; aucun depuis l'ouverture d'`augustin`
const HORS_JEU = (Lieux as { HORS_JEU?: ZoneCat[] }).HORS_JEU ?? [];
const page = Object.values(import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
const passage = Object.values(import.meta.glob('../src/jeu/passage.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
const dedans = (p: Pt[], [e, n]: Pt): boolean => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > n) !== (p[j][1] > n) && e < p[i][0] + (n - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) c = !c;
  return c;
};
// largeur d'un texte, un peu large (police système : 0,58 em de moyenne en gras)
const large = (n: Nom) => n.t.length * corps(n) * 0.58;
const tri = (L: ReturnType<typeof lieux>) => [...L.flatMap(l => l.noms.filter((n, i) => !n.signe && i === 0)), ...L.flatMap(l => l.noms.filter((n, i) => !n.signe && i > 0)), ...L.flatMap(l => l.noms.filter(n => n.signe))];
// l'ouverture du jeu (T694) : `moi`, ma position sur le plan
const ouverture = (zones: ZoneCat[], w: number, h: number, moi: Pt = [0, 0]) => { const L = lieux(zones); return { L, v: ouvrir(L.flatMap(l => l.boites.flatMap(coins)), tri(L), moi, w, h, large, (e, n) => surLieu(L, e, n)) }; };
const boite = (p: { nom: Nom; x: number; y: number; w: number }) => [p.x, p.y - corps(p.nom) * 0.62, p.x + p.w, p.y + corps(p.nom) * 0.62];
const ECRANS = [[568, 320], [667, 311], [667, 375], [844, 390], [932, 430]];

describe('le fond et le jeu se superposent', () => {
  // les îlots viennent de la Ville de Paris, le jeu d'OpenStreetMap : deux relevés indépendants, trois lieux connus
  const ilots = [...decoder('ilots'), ...decoder('loin')], sur = (x: number, y: number) => ilots.some(p => dedans(p, versNord(x, y)));
  it.each([['rue Royale', 0, 275, 45, 0], ['rue Tronchet', 0, 760, 28, 0], ['boulevard Haussmann', 229, 1080, -9, 37]])('%s : le milieu est une voie, les deux côtés sont bâtis', (_n, x, y, dx, dy) => {
    expect([sur(x, y), sur(x + dx, y + dy), sur(x - dx, y - dy)]).toEqual([false, true, true]);
  });
  it('l\'obélisque est dans Paris, au nord de la Seine ; le nord est en haut', () => {
    expect(dedans(decoder('contour')[0], [0, 0])).toBe(true);
    const eau = decoder('eau'); expect(eau.some(p => dedans(p, [0, 0]))).toBe(false);
    expect(eau.some(p => [-250, -300, -350].some(n => dedans(p, [0, n])))).toBe(true);
    // la rue Royale part à 25,8° à l'est du nord : la flèche de qui la remonte aussi
    expect(versAngle(Math.PI / 2)).toBeCloseTo(25.83, 2); const [e, n] = versNord(0, 100); expect(Math.atan2(e, n) * 180 / Math.PI).toBeCloseTo(25.83, 2);
  });
});

describe('les lieux viennent du catalogue', () => {
  // T694 : le cadre d'ouverture suit le joueur ; les règles d'avant valent pour tout nom dont le point est à l'écran
  const centres = () => [versNord(0, 0), ...ZONES.flatMap(z => z.carte.noms.map(([, x, y]) => versNord(x, y))), versNord(-1890, 0)];
  it.each(ECRANS)('à l\'ouverture (%i × %i), où que je sois : je me vois, les noms du cadre et ceux d\'à côté tiennent, sans se toucher ni passer sous un bouton', (w, h) => {
    const boutons = [[56, 4, 104, 52], [w - 54, 6, w - 10, 50], [w - 142, h - 52, w - 10, h - 8]], tolere = h < 340 ? 1 : 0;
    for (const moi of centres()) {
      const { L, v } = ouverture(ZONES, w, h, moi), noms = tri(L).filter(n => !n.signe), champ = champLibre(v, w, h), ici = `en ${moi.map(Math.round)}`;
      const pos = ([e, n]: Pt): Pt => [w / 2 + (e - v.e) * v.k, h / 2 - (n - v.n) * v.k], [mx, my] = pos(moi);
      expect(mx >= 0 && mx <= w && my >= 0 && my <= h && !boutons.some(o => mx > o[0] && mx < o[2] && my > o[1] && my < o[3]), ici).toBe(true);
      const P = placer(noms, v, large, new Map(), (e, n) => surLieu(L, e, n), [[moi[0] * v.k, -moi[1] * v.k, FLECHE]], false, champ);
      const vus = noms.filter(n => dansChamp(champ, n.p)), poses = P.filter(p => vus.includes(p.nom));
      // les noms autour de moi (300 m) sont dans le cadre montré
      for (const n of noms) if (Math.hypot(n.p[0] - moi[0], n.p[1] - moi[1]) < 300) expect(vus, `${n.t} ${ici}`).toContain(n);
      const absents = vus.filter(n => !poses.some(p => p.nom === n)); expect(absents.length, `${absents.map(n => n.t)} ${ici}`).toBeLessThanOrEqual(tolere);
      const ecran = P.map(boite).map(([a, b, c, d]) => [a + w / 2 - v.e * v.k, b + h / 2 + v.n * v.k, c + w / 2 - v.e * v.k, d + h / 2 + v.n * v.k]);
      ecran.forEach((b, i) => {
        if (vus.includes(P[i].nom)) {
          expect(b[0] >= 0 && b[1] >= 0 && b[2] <= w && b[3] <= h, `${P[i].nom.t} ${ici}`).toBe(true);
          expect(boutons.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3])), `${P[i].nom.t} ${ici}`).toBe(false);
        }
        for (const o of ecran.slice(i + 1)) expect(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3], `${P[i].nom.t} ${ici}`).toBe(true);
      });
      // chaque nom s'atteint en faisant glisser à l'échelle d'ouverture : il est posé sur le plan (la place ne dépend pas du centre)
      // T651 (B989) : « Rue La Fayette » (`fayette`, et second nom de `peletier`) attend qu'on agrandisse la carte (essai suivant) ; fusion du 27 déc. :
      // six lieux de plus, deux noms hors de l'écran au lieu d'un attendent de même sous 340 px de haut (vu à 568 × 320, depuis la rue de Maubeuge)
      const hors = noms.filter(n => n.t !== 'Rue La Fayette' && !P.some(p => p.nom === n)); expect(hors.length, `${hors.map(n => n.t)} ${ici}`).toBeLessThanOrEqual(tolere * 2);
    }
  });
  it.each(ECRANS)('T651 (%i × %i) : « Rue La Fayette » s\'écrit au plus tard quand la carte est agrandie deux fois', (w, h) => {
    const { L, v } = ouverture(ZONES, w, h), noms = tri(L).filter(n => !n.signe);
    expect(placer(noms, { ...v, k: v.k * 2 }, large, new Map(), (e, n) => surLieu(L, e, n)).some(p => p.nom.t === 'Rue La Fayette')).toBe(true);
  });
  it('le cadre ne serre que s\'il le faut : peu de lieux tiennent tous, en entier ; sinon je suis au milieu', () => {
    const peu = ZONES.slice(0, 3), pts = lieux(peu).flatMap(l => l.boites.flatMap(coins));
    for (const [w, h] of ECRANS.slice(2)) expect(ouverture(peu, w, h).v, `${w}`).toEqual(cadrer(pts, w, h, BORDS));
    const ouest = versNord(-1890, 0), a = ouverture(ZONES, 667, 375, [0, 0]).v, b = ouverture(ZONES, 667, 375, ouest).v; expect(b.e).toBeLessThan(a.e - 500);
  });
  it('chaque nom et chaque repère est sur son lieu, chaque signe existe', () => {
    for (const z of ZONES) {
      const L = lieux([z]).slice(1);
      for (const n of L[0].noms) { expect(surLieu(L, n.p[0], n.p[1]), `${z.nom} : ${n.t}`).toBe(true); if (n.signe) expect(SIGNES[n.signe]).toBeTruthy(); }
    }
  });
  it('un lieu ajouté apparaît seul : dessiné, nommé, et dans le cadre d\'ouverture', () => {
    // T688 : au sud de la Seine ; à (-500 ; 300) l'avenue des Champs-Élysées passe maintenant, et les noms du Rond-Point et de l'avenue prenaient ses quatre côtés
    const neuf = { ...ZONES[0], nom: 'essai', aire: [[-500, -400, 80, 40, 30]], carte: { noms: [['Place d\'essai', -500, -400]] } } as ZoneCat, p = versNord(-500, -400);
    const avant = ouverture(ZONES, 667, 375), apres = ouverture([...ZONES, neuf], 667, 375);
    const ex = (v: Vue) => Math.abs((p[0] - v.e) * v.k) < 667 / 2 - 40 && Math.abs((p[1] - v.n) * v.k) < 375 / 2 - 20;
    expect([surLieu(avant.L, ...p), surLieu(apres.L, ...p)]).toEqual([false, true]);
    const P = placer(tri(apres.L), apres.v, large, new Map(), () => false); expect(P.some(q => q.nom.t === 'Place d\'essai')).toBe(true);
    expect(ex(apres.v)).toBe(true); expect(apres.v.k).toBeLessThanOrEqual(avant.v.k);
  });
  it('les lieux bâtis mais pas encore ouverts entreront sans retouche : tous nommés à l\'ouverture', () => {
    const { L, v } = ouverture([...ZONES, ...HORS_JEU], 667, 375), P = placer(tri(L), v, large, new Map(), (e, n) => surLieu(L, e, n)).map(p => p.nom.t);
    for (const z of [...HORS_JEU, ...ZONES.filter(q => q.nom === 'augustin')]) for (const n of z.carte.noms) expect(P).toContain(n[0]);
    expect(surLieu(lieux(ZONES), ...versNord(-588, 930))).toBe(ZONES.some(z => z.nom === 'augustin'));
  });
  it('une zone que le serveur ne connaît pas encore reste fermée', () => {
    expect(lieux(ZONES, z => z.proto <= 2).map(l => l.ouvert)).toEqual([true, ...ZONES.map(z => z.proto <= 2)]);
  });
  // T721 (owner, 28 déc.) : les deux entrées secrètes sont montrées exprès ; le reste du secret reste hors de la carte
  it('du secret, seules les deux entrées : chacune devant sa porte, rien des autres mondes', () => {
    const L = lieux(ZONES), noms = L.flatMap(l => l.noms), entrees = noms.filter(n => ['Concorde Playa', 'Concorde on Ice'].includes(n.t));
    expect(entrees.map(n => [n.t, n.signe])).toEqual([['Concorde Playa', 'playa'], ['Concorde on Ice', 'patin']]);
    expect(SIGNES.playa).not.toBe(SIGNES.patin); expect(TEINTES.playa).not.toBe(TEINTES.patin);
    const tout = [...noms.filter(n => !entrees.includes(n)).map(n => n.t), ...REPERES.map(r => r[0])].join(' ');
    expect(tout).not.toMatch(/cabine|toilette|passage|secret|nuit|no[ëe]l|festival|mosa[ïi]que|cube|glace|playa|on ice/i);
    const portes = [SECRETE, GIVREE].map(i => versNord(devantPorte(CABINES[i], ARRET).x, devantPorte(CABINES[i], ARRET).y));
    entrees.forEach((n, i) => expect(Math.hypot(n.p[0] - portes[i][0], n.p[1] - portes[i][1]), n.t).toBeLessThan(0.01));
    for (const n of noms) if (!entrees.includes(n)) for (const c of CABINES) { const q = versNord(c.x, c.y); expect(Math.hypot(n.p[0] - q[0], n.p[1] - q[1]), n.t).toBeGreaterThan(8); }
  });
  it.each(ECRANS)('les deux entrées se lisent à l\'ouverture (%i × %i) : un rond et un nom chacune, sans se toucher', (w, h) => {
    const { L, v } = ouverture(ZONES, w, h), P = placer(tri(L), v, large, new Map(), (e, n) => surLieu(L, e, n), [[0, 0, FLECHE]], false, champLibre(v, w, h));
    const [a, b] = ['playa', 'patin'].map(s => P.find(p => p.nom.signe === s)!);
    expect(a.r && b.r).toBeTruthy(); expect(a.c).toBeGreaterThanOrEqual(0); expect(b.c).toBeGreaterThanOrEqual(0);
    expect(Math.hypot(a.r![0] - b.r![0], a.r![1] - b.r![1])).toBeGreaterThanOrEqual(2 * ROND);
    const [x, y] = [boite(a), boite(b)]; expect(x[2] <= y[0] || y[2] <= x[0] || x[3] <= y[1] || y[3] <= x[1]).toBe(true);
    // au loin (les colonnes), aucun repère, ceux-là non plus
    expect(placer(tri(L), cadrer(decoder('contour')[0], w, h, [12, 12, 12, 12]), large, new Map(), () => false, [], true).filter(p => p.r)).toEqual([]);
  });
});

describe('vues et noms', () => {
  it('le trajet entre les deux échelles part et arrive juste, sans à-coup', () => {
    const a = { e: 300, n: 400, k: 0.2 }, b = { e: 1900, n: -700, k: 0.035 };
    for (const [s, v] of [[0, a], [1, b]] as const) { const q = entre(a, b, s); expect(q.e).toBeCloseTo(v.e, 6); expect(q.n).toBeCloseTo(v.n, 6); expect(q.k).toBeCloseTo(v.k, 9); }
    for (let i = 0; i < 100; i++) { const p = entre(a, b, i / 100), q = entre(a, b, (i + 1) / 100); expect(Math.hypot(q.e - p.e, q.n - p.n) * q.k).toBeLessThan(6); }
  });
  it('un doigt qui tremble (±0,5 %) ne fait changer aucun nom de côté', () => {
    const { L } = ouverture(ZONES, 667, 375), noms = tri(L), cotes: Choix = new Map(), gene = (e: number, n: number) => surLieu(L, e, n);
    // plus loin, ce sont les colonnes
    const bas = Math.min(...ECRANS.map(([w, h]) => Math.sqrt(ouverture(ZONES, w, h).v.k * cadrer(decoder('contour')[0], w, h, [12, 12, 12, 12]).k)));
    for (let k = bas * 0.96; k < 2.4; k *= 1.03) {
      placer(noms, { e: 0, n: 0, k }, large, cotes, gene); const n = new Map<Nom, number>();
      // un nom dont la place disparaît en change une fois, et n'y revient pas
      for (const d of [1.005, 1, 0.995, 1, 1.005, 1, 0.995, 1]) { const avant = new Map(cotes); placer(noms, { e: 0, n: 0, k: k * d }, large, cotes, gene); for (const q of noms) { const [x, y] = [avant.get(q), cotes.get(q)]; if (x?.c !== y?.c || x?.s !== y?.s) n.set(q, (n.get(q) ?? 0) + 1); } }
      for (const [q, c] of n) expect(c, `${q.t} à ${k.toFixed(3)}`).toBeLessThan(2);
    }
  });
  // T788 : un nom effacé par un rond revenait à chaque appel ; l'échelle de l'essai précédent tombait à côté tant que le pont n'était pas nommé
  it('un doigt qui continue de trembler : plus aucun nom ne bouge au second aller-retour', () => {
    const { L } = ouverture(ZONES, 667, 375), noms = tri(L), gene = (e: number, n: number) => surLieu(L, e, n), cotes: Choix = new Map();
    for (let k = 0.088; k < 0.2; k *= 1.03) {
      const bouge: string[] = [];
      [1, 1.005, 1, 0.995, 1, 1.005, 1, 0.995, 1].forEach((d, i) => { const avant = new Map(cotes); placer(noms, { e: 0, n: 0, k: k * d }, large, cotes, gene); if (i > 4) for (const q of noms) if (avant.get(q)?.c !== cotes.get(q)?.c || avant.get(q)?.s !== cotes.get(q)?.s) bouge.push(q.t); });
      expect(bouge, k.toFixed(3)).toEqual([]);
    }
  });
  it('un doigt qui tremble au seuil des colonnes n\'y bascule qu\'une fois', () => {
    for (let k = 0.05; k < 0.12; k *= 1.002) { let s = serrer(k, 0.2, 0.035, true), n = 0; for (const d of [1.005, 0.995, 1.01, 0.99, 1]) { const t = serrer(k * d, 0.2, 0.035, s); if (t !== s) n++; s = t; } expect(n, `${k}`).toBeLessThan(2); }
  });
  const place = lieux([])[0].noms.filter(n => n.signe).map(n => n.t).sort();
  it.each(ECRANS)('à l\'ouverture (%i × %i), où que je sois sur la place : chaque repère a son rond, hors de ma flèche et des autres', (w, h) => {
    const { L, v } = ouverture(ZONES, w, h), noms = tri(L), gene = (e: number, n: number) => surLieu(L, e, n), cotes: Choix = new Map();
    expect(place.length).toBeGreaterThanOrEqual(3);
    for (let x = -100; x <= 100; x += 10) for (let y = -165; y <= 165; y += 10) {
      const px = (a: number, b: number): Pt => { const [e, n] = versNord(a, b); return [e * v.k, -n * v.k]; }, moi = px(x, y), [lui] = ecarter(moi, [px(x + 2, y)]);
      const P = placer(noms, v, large, cotes, gene, [[...moi, FLECHE], [...lui, PASTILLE]]), R = P.filter(p => p.r), ici = `${x}, ${y}`;
      expect(R.map(p => p.nom.t).sort(), ici).toEqual(L.flatMap(l => l.noms.filter(n => n.signe).map(n => n.t)).sort());
      R.forEach((p, i) => {
        const [a, b] = p.r!; expect(Math.hypot(a - moi[0], b - moi[1]), ici).toBeGreaterThanOrEqual(ROND + FLECHE); expect(Math.hypot(a - lui[0], b - lui[1]), ici).toBeGreaterThanOrEqual(ROND + PASTILLE);
        for (const q of R.slice(i + 1)) expect(Math.hypot(a - q.r![0], b - q.r![1]), ici).toBeGreaterThanOrEqual(2 * ROND);
      });
    }
  });
  it('ma flèche ne cache aucun autre joueur, même au même endroit ; qui est loin ne bouge pas', () => {
    const R = FLECHE + PASTILLE, Q = ecarter([100, 100], [[100, 100], [100, 100], [103, 98], [160, 100]]);
    expect(Q[3]).toEqual([160, 100]);
    Q.forEach((q, i) => { expect(Math.hypot(q[0] - 100, q[1] - 100)).toBeGreaterThanOrEqual(R); for (const o of Q.slice(i + 1)) expect(Math.hypot(q[0] - o[0], q[1] - o[1])).toBeGreaterThan(2 * PASTILLE); });
  });
  it.each([[667, 311], [932, 430]])('tout Paris (%i × %i) : chaque lieu ouvert garde son nom, sans en toucher un autre', (w, h) => {
    const L = lieux(ZONES), v = cadrer(decoder('contour')[0], w, h, [12, 12, 12, 12]), noms = [...tri(L), ...REPERES.map(([t, x, y]): Nom => ({ t, p: [x, y], demi: 0, gris: true }))];
    const [e, n] = versNord(27.8, -58), P = placer(noms, v, large, new Map(), (a, b) => surLieu(L, a, b), [[e * v.k, -n * v.k, FLECHE]], true).filter(p => p.c >= 0), B = P.map(boite);
    for (const l of L) expect(P.map(p => p.nom.t)).toContain(l.noms[0].t);
    B.forEach((b, i) => { for (const o of B.slice(i + 1)) expect(b[2] < o[0] || b[0] > o[2] || b[3] <= o[1] || b[1] >= o[3], P[i].nom.t).toBe(true); });
  });
});

// T1400 : le Parc des Princes n'est le lieu d'aucune zone ; il se voit et se lit toujours, ce que le doigt touche est son rond ou son nom
describe('le Parc des Princes', () => {
  const N = (trouve: boolean) => nomsCarte(lieux(ZONES), () => trouve), du = (P: Pose[]) => P.filter(p => p.nom.signe === 'parc');
  it('dernier placé, nommé dès le premier jour, à sa vraie place dans le contour de Paris', () => {
    for (const t of [false, true]) expect(N(t).filter(n => !n.gris).pop()).toMatchObject({ t: 'Parc des Princes', signe: 'parc', p: PARC.p });
    expect(dedans(decoder('contour')[0], PARC.p)).toBe(true); expect([SIGNES.parc, TEINTES.parc].every(Boolean)).toBe(true);
  });
  // T1399 : sans les bords de l'écran, le nom sortait à gauche de 32 px sur 568 × 320 et de 25 px sur 667 × 375
  it.each(ECRANS)('tout Paris (%i × %i), comme le jeu l\'ouvre : le rond et le nom entiers dans l\'écran', (w, h) => {
    const v = cadrer(decoder('contour')[0], w, h, [12, 12, 12, 12]), L = lieux(ZONES);
    for (const marge of [[0, 0, 0, 0], [0, 47, 21, 47]]) {
      const [p] = du(placer(N(true), v, large, new Map(), (e, n) => surLieu(L, e, n), [], true, champLibre(v, w, h, marge))), b = boite(p), r = p.r!;
      expect(Math.min(b[0], r[0] - ROND) - v.e * v.k + w / 2, 'à gauche').toBeGreaterThan(0); expect(Math.max(b[3], r[1] + ROND) + v.n * v.k, 'en bas').toBeLessThan(h / 2); expect(Math.hypot(r[0] - PARC.p[0] * v.k, r[1] + PARC.p[1] * v.k)).toBeLessThan(110);
    }
  });
  it.each(ECRANS)('tout Paris puis en s\'approchant (%i × %i) : un rond et un nom entiers, sans toucher un autre nom, et le doigt y trouve le Parc', (w, h) => {
    const tout = cadrer(decoder('contour')[0], w, h, [12, 12, 12, 12]), L = lieux(ZONES);
    for (const [v, serre] of [[tout, true], [{ ...tout, k: tout.k * 0.9 }, true], [{ e: PARC.p[0], n: PARC.p[1], k: 0.2 }, false], [{ e: PARC.p[0], n: PARC.p[1], k: 2 }, false]] as const) {
      const P = placer(N(true), v, large, new Map(), (e, n) => surLieu(L, e, n), [], serre), [p, ...reste] = du(P); expect(reste).toEqual([]);
      const b = boite(p), r = p.r!, rond = [r[0] - ROND, r[1] - ROND, r[0] + ROND, r[1] + ROND];
      expect(p.c).toBeGreaterThanOrEqual(0); expect(Math.hypot(r[0] - PARC.p[0] * v.k, r[1] + PARC.p[1] * v.k)).toBeLessThan(63);
      for (const q of P) if (q !== p && q.c >= 0) { const c = boite(q); for (const z of [b, rond]) expect(z[2] <= c[0] || z[0] >= c[2] || z[3] <= c[1] || z[1] >= c[3], q.nom.t).toBe(true); }
      // tout Paris : le rond entier dans l'écran sans glisser la carte ; le nom n'en sort pas plus que le plus long de la colonne, à 30 px près
      if (v === tout) { const long = Math.min(...P.filter(q => q !== p).map(q => q.x)); expect(rond[0] - v.e * v.k, 'à gauche').toBeGreaterThan(-w / 2); expect(b[0]).toBeGreaterThan(Math.min(long, v.e * v.k - w / 2) - 30); expect(Math.max(b[3], rond[3]) + v.n * v.k, 'en bas').toBeLessThan(h / 2); }
      expect(entreeSous(P, r[0], r[1])).toBe('parc'); expect(entreeSous(P, b[0] + p.w / 2, p.y)).toBe('parc');
    }
  });
});

describe('page', () => {
  it('le bouton jouxte celui des émoticônes sans le toucher ; caché pendant le passage et dans les autres mondes ; crédit écrit', () => {
    expect(page).toMatch(/#emote,#plan\{[^}]*left:calc\(6px[^}]*width:48px;height:48px/); expect(page).toContain('#plan{left:calc(56px + var(--sl))}');
    expect(page).toContain('body.passage #plan,body.ailleurs #plan{display:none}'); expect(passage).toContain("classList.toggle('ailleurs', m !== 'jour')");
    expect(page).toMatch(/id="carte"[\s\S]{0,300}© OpenStreetMap contributors ; Ville de Paris \(ODbL\)/);
  });
});

describe('ouverte et fermée (page factice)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const monter = async (reduit = false) => {
    const classe = () => { const s = new Set<string>(); return { add: (c: string) => s.add(c), remove: (c: string) => s.delete(c), contains: (c: string) => s.has(c) }; };
    const elem = (): Record<string, unknown> => { const ec: Record<string, (e: unknown) => void> = {}; return { ec, classList: classe(), style: {}, clientWidth: 667, clientHeight: 375, textContent: '', childElementCount: 0,
      addEventListener: (n: string, f: (e: unknown) => void) => { ec[n] = f; }, append: () => {}, prepend: () => {}, replaceChildren: () => {}, setPointerCapture: () => {}, querySelector: () => toile }; };
    const ecrits: string[] = [];
    const g = new Proxy({}, { get: (_t, c) => (c === 'measureText' ? (t: string) => ({ width: t.length * 7 }) : c === 'fillText' || c === 'strokeText' ? (t: string) => { ecrits.push(t); } : () => {}), set: () => true });
    const toile = { width: 1, height: 1, getContext: () => g }, els: Record<string, ReturnType<typeof elem>> = {}, el = (id: string) => (els[id] ??= elem());
    let images: ((t: number) => void)[] = [], rang = 0; const body = elem();
    vi.stubGlobal('document', { body, createElement: elem }); const fen: Record<string, () => void> = {}; vi.stubGlobal('addEventListener', (n: string, f: () => void) => { fen[n] = f; }); vi.stubGlobal('matchMedia', () => ({ matches: reduit })); vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'x', paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px' }));
    vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} }); vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { images.push(f); return ++rang; }); vi.stubGlobal('cancelAnimationFrame', (n: number) => { if (n === rang) images.pop(); });
    vi.doMock('../src/jeu/monde', () => ({ el, walker: { x: 0, y: 0, h: 0 }, cars: [] })); vi.doMock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1 }));
    vi.doMock('../src/jeu/reseau', () => ({ remotes: [] })); vi.doMock('../src/net', () => ({ net: { online: false, roster: new Map(), niveauZones: 0 } }));
    const m = await import('../src/jeu/carte');
    const tourner = (t: number) => { const f = images; images = []; f.forEach(q => q(t)); return images.length; };
    const doigt = (type: string, id: number, x: number, y: number) => (el('carte').ec as Record<string, (e: unknown) => void>)[type]({ pointerId: id, clientX: x, clientY: y, preventDefault: () => {}, target: { closest: () => null } });
    const taille = (w: number, h: number) => { for (const e of [el('carte'), toile]) Object.assign(e, { clientWidth: w, clientHeight: h }); fen.resize(); };
    const bouton = (id: string) => (el(id).ec as Record<string, (e: unknown) => void>).pointerdown({ preventDefault: () => {}, stopPropagation: () => {} });
    return { m, ecrits, taille, bouton, tourner, doigt, toile, body: body.classList as ReturnType<typeof classe>, enAttente: () => images.length };
  };
  it('fermée, elle ne demande aucune image et rend son canevas ; ouverte, une par image', async () => {
    const { m, tourner, toile, enAttente } = await monter();
    expect(enAttente()).toBe(0); m.basculerCarte(); expect(enAttente()).toBe(1); expect(tourner(16)).toBe(1); expect(toile.width).toBe(1334);
    m.basculerCarte(); expect(tourner(32)).toBe(0); expect([toile.width, toile.height]).toEqual([1, 1]);
  });
  it('T1289 : aucun nom d\'activité pas trouvée n\'est écrit ; trouvée carte ouverte, elle prend le sien à l\'image suivante', async () => {
    const { m, tourner, ecrits } = await monter(), A = await import('../src/jeu/activites'), noms = /Playa|on Ice|Grand Prix|Base jump/;
    m.basculerCarte(); tourner(16);
    expect(ecrits).toContain('Place de la Concorde'); expect(ecrits.filter(t => noms.test(t))).toEqual([]);
    A.trouver('patin'); ecrits.length = 0; tourner(32);
    expect([...new Set(ecrits.filter(t => noms.test(t)))]).toEqual(['Concorde on Ice']);
  });
  it('un doigt déplace, deux pincent ; un doigt encore posé à la fermeture ne reste pas coincé', async () => {
    const { m, doigt } = await monter(); m.basculerCarte(); const v = m.etatCarte().vue;
    doigt('pointerdown', 1, 300, 200); doigt('pointermove', 1, 340, 200); const a = m.etatCarte().vue; expect((v.e - a.e) * v.k).toBeCloseTo(40, 6); expect(a.k).toBe(v.k);
    doigt('pointerdown', 2, 440, 200); doigt('pointermove', 2, 540, 200); expect(m.etatCarte().vue.k / v.k).toBeCloseTo(2, 6);
    m.basculerCarte(); m.basculerCarte(); const n = m.etatCarte().vue; expect(n).toEqual(v);
    doigt('pointermove', 1, 100, 100); expect(m.etatCarte().vue).toEqual(n);
  });
  it('un écran tourné garde le centre et l\'échelle choisis au doigt', async () => {
    const { m, doigt, taille } = await monter(); m.basculerCarte(); const k = m.etatCarte().vue.k;
    doigt('pointerdown', 1, 300, 200); doigt('pointerdown', 2, 340, 200); doigt('pointermove', 2, 420, 200); doigt('pointerup', 1, 300, 200); doigt('pointerup', 2, 420, 200);
    const v = m.etatCarte().vue; expect(v.k / k).toBeGreaterThan(1.5);
    taille(375, 667); taille(667, 375); expect(m.etatCarte().vue).toEqual(v);
  });
  it.each([[true, 0], [false, 1]])('« Réduire les animations » (%s) : tout Paris d\'un coup, sinon en volant', async (reduit, vole) => {
    const { m, bouton, tourner } = await monter(reduit); m.basculerCarte(); tourner(16); const k = m.etatCarte().vue.k;
    bouton('carteVille'); tourner(32); const un = m.etatCarte().vue.k; for (let t = 48; t < 1200; t += 16) tourner(t); const fin = m.etatCarte().vue.k;
    expect(fin).toBeLessThan(k * 0.6); expect(un === fin ? 0 : 1).toBe(vole);
  });
  it('fermée et rouverte dans la même image : une seule boucle', async () => {
    const { m, tourner, enAttente } = await monter(); m.basculerCarte(); m.basculerCarte(); m.basculerCarte();
    expect(enAttente()).toBe(1); expect(tourner(16)).toBe(1); expect(tourner(32)).toBe(1);
  });
  it('un autre monde ou le passage la ferme, et elle ne s\'y ouvre pas', async () => {
    const { m, tourner, body } = await monter();
    for (const c of ['ailleurs', 'passage', 'manege']) { m.basculerCarte(); expect(m.etatCarte().ouverte).toBe(true); body.add(c); expect(tourner(16)).toBe(0); expect(m.etatCarte().ouverte).toBe(false); m.basculerCarte(); expect(m.etatCarte().ouverte).toBe(false); body.remove(c); }
  });
});
