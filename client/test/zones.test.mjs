// T190 : zones au-delà de la place, côté simulation (docs/domaines/zones.md). Le vrai paquet de la rue Royale est lu sur le
// disque et décodé par le code de la page ; la zone est ouverte et refermée par les fonctions que le jeu appelle. Chaque essai
// de passage a son témoin zone fermée (ou solide retiré). En .mjs : besoin de node:fs.
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { AIRES, admettre, enVue, horsPlaceEnZone, VUE_M, borner, bornerCorps, horsAire, margeAire, nomPaquet, PLACE, ROYALE_MURS, zoneEn, ZONES } from '@shared/zones';
import { fixesPres, fermerZone, GATE_LIFT, groundAt, LANES, ouvrirZone, PORTE_MIN, SLAB_H, SOLIDS, staticGap, STATICS, stepClosures, surfaceAt, WORLD } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { BALLOON_SPOTS, driftFlight, startFlight, stepAlt } from '@shared/balloon';
import { DEFAULT_CAR, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const DT = 1 / 60, CAT = ZONES[0], FICHIER = path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT));
const texte = fs.readFileSync(FICHIER, 'utf8'), paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const lus = new Map();
for (const z of ZONES) lus.set(z.nom, lirePaquet(await decompresser(deBase64(fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(z)), 'utf8'))), z));
const paquetDe = nom => lus.get(nom);
const porteBaissee = porte => GATE_LIFT[2 * porte] === 0 && GATE_LIFT[2 * porte + 1] === 0;
const N0 = STATICS.length, S0 = SOLIDS.length, avant = STATICS.slice();
function ouvrir() { ouvrirZone(paquet.sim, CAT.porte); for (let i = 0; i < 60; i++) stepClosures([], DT); }
function fermer() { PORTE_MIN[CAT.porte] = 0; for (let i = 0; i < 120 && !porteBaissee(CAT.porte); i++) stepClosures([], DT); fermerZone(CAT.nom, CAT.porte); }
afterEach(fermer);
/** Distance (m) d'un point à l'aire du paquet (0 dedans). */
const horsAireDe = (x, y) => Math.min(...paquet.sim.aire.map(b => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(y - b.y) - b.hh))));
/** Marche tout droit `s` secondes ; renvoie le marcheur et le plus grand déplacement d'un pas. */
function marche(x, y, dx, dy, s) {
  const w = makeWalker(x, y, Math.atan2(dy, dx)); let saut = 0;
  for (let i = 0; i < s * 60; i++) { const x0 = w.x, y0 = w.y; stepWalker(w, dx, dy, DEFAULT_WALKER, [], DT); stepClosures([], DT); saut = Math.max(saut, Math.hypot(w.x - x0, w.y - y0)); }
  return { w, saut };
}
function roule(x, y, h, v, s) {
  const c = makeCar(x, y, h); c.vx = Math.cos(h) * v; c.vy = Math.sin(h) * v; c.vf = v; let saut = 0;
  for (let i = 0; i < s * 60; i++) { const x0 = c.x, y0 = c.y; stepCar(c, { throttle: 1, brake: 0, steer: 0, handbrake: false }, DEFAULT_CAR, DT); stepClosures([], DT); saut = Math.max(saut, Math.hypot(c.x - x0, c.y - y0)); }
  return { c, saut };
}

describe('paquet de la rue Royale', () => {
  it('les murs du lointain de la place et l\'aire de la zone disent les mêmes cotes', () => {
    const rue = CAT.aire[1], nord = CAT.aire[3];
    expect([-(rue[0] - rue[2]), rue[0] + rue[2]]).toEqual([ROYALE_MURS[0][2], ROYALE_MURS[0][3]].map(v => expect.closeTo(v, 2)));
    expect([-(nord[0] - nord[2]), nord[0] + nord[2]]).toEqual([ROYALE_MURS[1][2], ROYALE_MURS[1][3]].map(v => expect.closeTo(v, 2)));
  });
  // T191 : budgets de docs/domaines/zones.md. Chaque maillage est un appel de dessin ; la mémoire des textures est calculée
  // (largeur × hauteur × canaux, mipmaps compris, 4 canaux pour une image décodée).
  it('maillages cuits : au plus 40 appels de dessin et 60 000 triangles, index dans les bornes', () => {
    let tri = 0;
    for (const m of paquet.mailles) {
      const n = m.att.position.a.length / 3;
      for (const k in m.att) expect(m.att[k].a.length, `${m.nom}.${k}`).toBe(n * m.att[k].t);
      let max = 0; for (const i of m.idx) if (i > max) max = i;
      expect(max).toBeLessThan(n); expect(m.idx.length).toBe(m.tri * 3); tri += m.tri;
    }
    expect(paquet.mailles.length).toBeLessThanOrEqual(40); expect(tri).toBeGreaterThan(20000); expect(tri).toBeLessThanOrEqual(60000);
  });
  it('matériaux : ceux de la place ou dérivés d\'eux, et chaque maillage porte exactement les attributs de la géométrie de la place qui a ce matériau (sinon un programme de plus)', () => {
    // attributs des géométries de la place : sol (decor/sol.ts), bordures (kerbGeometry), peinture (peintureGeometry), façades
    // vitrées (texBox), volumes à couleurs de sommet (decor/outils.ts)
    // (fusion de T191 sur main : nombre de composantes compris. La peinture de la place a une couleur à quatre composantes depuis
    // T200 et ses murs vitrés portent `aFen` depuis T255 ; avec une couleur à trois, three.js liait un programme de plus à l'ouverture.)
    const ATT = { sol: 'normal:3 position:3 uv:2', bordure: 'aK:2 normal:3 position:3', peinture: 'aP:4 aQ:4 color:4 normal:3 position:3', 't38-vitres': 'aFen:4 normal:3 position:3 uv:2', vcFlat: 'color:3 normal:3 position:3', vcFlatP: 'color:3 normal:3 position:3',
      // T284 : houppiers sur le matériau ajouré (temporaire.ts), bois des platanes sur le bois de la place (modèles copiés par instances)
      ajoure: 'color:3 normal:3 position:3 uv:2', 'bois-arbre': 'color:3 normal:3 position:3',
      // T566 : la glace des vitrines, sur la nappe d’eau des fontaines (decor/monuments.ts), comme rue Tronchet
      'nappe-eau': 'position:3 uv:2' };
    const base = new Map(Object.keys(ATT).map(k => [k, k])), tex = new Set(paquet.tex.map(t => t.nom));
    for (const d of paquet.mats) { expect(ATT[d.base], d.base).toBeDefined(); base.set(d.nom, d.base); for (const k in d.tex) expect(tex.has(d.tex[k]), d.tex[k]).toBe(true); }
    for (const m of paquet.mailles) { expect(base.has(m.mat), m.mat).toBe(true); expect(Object.keys(m.att).sort().map(k => `${k}:${m.att[k].t}`).join(' '), m.nom).toBe(ATT[base.get(m.mat)]); }
    // les deux attributs qui ont bougé sur main sont relus dans le code de la place : le contrôle tombe s'ils changent encore sans le paquet
    const lire = f => fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor', f), 'utf8');
    expect(lire('peinture.ts')).toMatch(/g\.setAttribute\('color', new THREE\.Float32BufferAttribute\(col, 4\)\)/);
    expect([...lire('fenetres-nuit.ts').matchAll(/attribute (\w+) (\w+);/g)].map(x => x.slice(1).join(' '))).toEqual(['vec4 aFen']);
    expect(lire('palais.ts')).toMatch(/hdMurShader\(sh, true\); fenetreShader\(sh\); \};\s*mat\.customProgramCacheKey = \(\) => 'vitres'; mat\.name = 't38-vitres'/);
    // les murs d'une zone gardent leurs fenêtres noires : `aFen` nul à chaque sommet
    for (const m of paquet.mailles) if (m.att.aFen) expect(m.att.aFen.a.every(v => v === 0), m.nom).toBe(true);
    for (const m of paquet.mailles) if (base.get(m.mat) === 'peinture') for (let i = 3; i < m.att.color.a.length; i += 4) expect(m.att.color.a[i]).toBe(1);
    // les maillages qui lisent la feuille du sol reçoivent l'ombre dynamique, comme ceux de la place
    for (const m of paquet.mailles) expect(m.ombre, m.nom).toBe(['sol', 'bordure', 'peinture'].includes(base.get(m.mat)));
  });
  it('textures : dimensions en puissances de deux ou multiples de 256, au plus 24 Mo en mémoire graphique', () => {
    expect(paquet.tex.length).toBeGreaterThan(0);
    for (const t of paquet.tex) { const juste = n => n % 256 === 0 || (n & (n - 1)) === 0; expect(juste(t.l)).toBe(true); expect(juste(t.h) || t.nom === 'boutiques', t.nom).toBe(true); if (t.c) expect(t.data.length).toBe(t.l * t.h * t.c); else expect(t.type).toBe('image/webp'); }
    expect(paquet.gpu).toBeCloseTo(paquet.tex.reduce((n, t) => n + t.l * t.h * (t.c || 4) * 4 / 3, 0), 0);
  });
  it('emplacements de vie : gens et voitures garées laissés vides (autre tâche), mobilier listé, chaque pièce avec son solide ; crédit OpenStreetMap', () => {
    expect(paquet.vie.gens).toEqual([]); expect(paquet.vie.garees).toEqual([]); expect(paquet.source).toContain('OpenStreetMap');
    expect(paquet.vie.mobilier.length).toBeGreaterThan(20);
    for (const [genre, x, y] of paquet.vie.mobilier) {
      expect(['terrasse', 'corbeille', 'reverbere', 'feu', 'potelet', 'borne', 'jardiniere', 'kiosque', 'banc']).toContain(genre);
      expect(paquet.sim.solides.some(s => s.tag === 'zone-' + genre && Math.hypot(s.x - x, s.y - y) < 0.02), `${genre} ${x} ${y}`).toBe(true);
      expect(horsAireDe(x, y)).toBe(0);
    }
  });
  it('un paquet abîmé, d\'une autre zone ou d\'une autre version est refusé', async () => {
    const brut = await decompresser(deBase64(texte));
    expect(() => lirePaquet(brut.slice(0, 200), CAT)).toThrow(); expect(() => lirePaquet(brut, { ...CAT, version: CAT.version + 1 })).toThrow(); expect(() => lirePaquet(brut, { ...CAT, nom: 'autre' })).toThrow();
    const faux = brut.slice(); faux[1] = 0x58; expect(() => lirePaquet(faux, CAT)).toThrow();
  });
});

describe('sans zone ouverte : la place d\'avant', () => {
  it('bornage du marcheur, d\'un corps et d\'une voiture : mêmes nombres que les formules d\'avant T190, au bit près', () => {
    expect(AIRES.length).toBe(0);
    let g = 12345; const r = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 4000; i++) {
      const x = (r() - 0.5) * 260, y = (r() - 0.5) * 420, vx = (r() - 0.5) * 8, vy = (r() - 0.5) * 8, R = 0.42;
      const a = { x, y, vx, vy }, b = { x, y, vx, vy }, mxw = WORLD.halfW - R, myw = WORLD.halfH - R;
      if (b.x > mxw) { b.x = mxw; b.vx = Math.min(0, b.vx); } if (b.x < -mxw) { b.x = -mxw; b.vx = Math.max(0, b.vx); }
      if (b.y > myw) { b.y = myw; b.vy = Math.min(0, b.vy); } if (b.y < -myw) { b.y = -myw; b.vy = Math.max(0, b.vy); }
      borner(a, R); if (a.x !== b.x || a.y !== b.y || a.vx !== b.vx || a.vy !== b.vy) expect(a).toEqual(b);
      const c = { x, y }; bornerCorps(c, 1);
      const cx = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, x)), cy = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, y));
      if (c.x !== cx || c.y !== cy) expect(c).toEqual({ x: cx, y: cy });
      const h = horsAire(x, y, 0.95), h0 = Math.max(Math.abs(x) - WORLD.halfW + 0.95, Math.abs(y) - WORLD.halfH + 0.95); if (h !== h0) expect(h).toBe(h0);
      const m = margeAire(x, y), m0 = Math.min(WORLD.halfW - Math.abs(x), WORLD.halfH - Math.abs(y)); if (m !== m0) expect(m).toBe(m0);
    }
    expect(WORLD).toBe(PLACE);
  });
  it('porte fermée : un marcheur et une voiture à 16 m/s s\'arrêtent à la barrière (témoin des passages ci-dessous)', () => {
    expect(marche(3, 162, 0, 1, 6).w.y).toBeLessThan(170.3);
    expect(roule(3.2, 150, Math.PI / 2, 16, 4).c.y).toBeLessThan(171);
  });
  it('signe de chargement : lisses levées à 0,22 au plus, la porte arrête toujours marcheur et voiture ; tenue à 1 sans zone, c\'est le bord de la place qui arrête', () => {
    PORTE_MIN[CAT.porte] = 0.22;
    try { expect(marche(3, 162, 0, 1, 6).w.y).toBeLessThan(170.6); expect(GATE_LIFT[0]).toBeCloseTo(0.22, 5); expect(roule(3.2, 150, Math.PI / 2, 16, 4).c.y).toBeLessThan(171); }
    finally { PORTE_MIN[CAT.porte] = 0; for (let i = 0; i < 120; i++) stepClosures([], DT); }
    expect(porteBaissee(CAT.porte)).toBe(true);
  });
});

describe('zone ouverte puis refermée', () => {
  it('on entre par la chaussée, à pied et en voiture, sans saut ; refermée, on ne passe plus et tout est comme avant', () => {
    ouvrir();
    expect(GATE_LIFT[0]).toBe(1); expect(GATE_LIFT[1]).toBe(1); expect(STATICS.length).toBe(N0 + paquet.sim.solides.length);
    const a = marche(3, 162, 0, 1, 12); expect(a.w.y).toBeGreaterThan(190); expect(a.saut).toBeLessThan(0.25);
    const b = roule(3.2, 150, Math.PI / 2, 16, 4); expect(b.c.y).toBeGreaterThan(200); expect(b.saut).toBeLessThan(62 * DT + 0.05);
    // l'emprise de chantier du trottoir barre toujours le trottoir : on entre par la chaussée
    expect(marche(9, 162, 0, 1, 6).w.y).toBeLessThan(170.3);
    fermer();
    expect(AIRES.length).toBe(0); expect(STATICS.length).toBe(N0); expect(SOLIDS.length).toBe(S0); expect(STATICS.every((s, i) => s === avant[i])).toBe(true);
    expect(marche(3, 162, 0, 1, 6).w.y).toBeLessThan(170.3);
    expect(roule(3.2, 150, Math.PI / 2, 16, 4).c.y).toBeLessThan(171);
  });
  it('toute la rue à pied : de la porte à la place de la Madeleine sans un pas de plus de 0,25 m, puis arrêt au pied des marches de l\'église', () => {
    ouvrir(); const place = paquetDe('madeleine'), P = ZONES.find(z => z.nom === 'madeleine').porte;
    // T556 : témoin, la barrière de la Madeleine fermée arrête au bout de la rue
    const bout = marche(3, 400, 0, 1, 20).w.y; expect(bout).toBeGreaterThan(441); expect(bout).toBeLessThan(443);
    ouvrirZone(place.sim, P); onTestFinished(() => fermerZone('madeleine', P));
    const a = marche(3, 168, 0, 1, 80); expect(a.saut).toBeLessThan(0.25); expect(a.w.y).toBeGreaterThan(460);
    const egl = place.sim.solides.find(s => s.tag === 'zone-marches'), face = egl.y - egl.hh, mur = place.sim.solides.find(s => s.tag === 'zone-eglise');
    const b = marche(0, 470, 0, 1, 12); expect(b.w.y).toBeLessThan(face - WALKER_R + 0.02); expect(b.w.y).toBeGreaterThan(face - WALKER_R - 0.1);
    // témoin : sans le solide des marches, le même marcheur les traverse et s'arrête au mur de l'église
    const i = STATICS.indexOf(egl); STATICS.splice(i, 1);
    try { const c = marche(0, 470, 0, 1, 12).w.y; expect(c).toBeGreaterThan(face + 5); expect(c).toBeCloseTo(mur.y - mur.hh - WALKER_R, 1); } finally { STATICS.splice(i, 0, egl); }
  });
  it('les murs de la rue arrêtent marcheur et voiture au plan de façade du relevé ; au carrefour on va plus loin, jusqu\'aux séparateurs', () => {
    ouvrir();
    const [, , xo, xe] = ROYALE_MURS[0];
    // (T260 : à y = 304,5, entre deux bornes de pierre du bord des trottoirs, qui arrêtent aussi)
    const e = marche(0, 304.5, 1, 0, 8), o = marche(0, 304.5, -1, 0, 8);
    expect(e.w.x).toBeCloseTo(xe - WALKER_R, 2); expect(o.w.x).toBeCloseTo(-xo + WALKER_R, 2);
    const v = roule(0, 304.5, 0, 12, 3); expect(horsAire(v.c.x, v.c.y, 0.5)).toBeLessThan(1.6); expect(v.c.x).toBeLessThan(xe); expect(v.c.x).toBeGreaterThan(xe - 4);
    const c = marche(0, 356, 1, 0, 10); expect(c.w.x).toBeGreaterThan(xe + 8); expect(c.w.x).toBeLessThan(xe + 12);
    // fond de la place de la Madeleine : le bord nord de la dernière boîte de l'aire, au pied de la façade qui la ferme
    const fond = CAT.aire[CAT.aire.length - 1], nord = fond[1] + fond[3], n = marche(56, nord - 20, 0, 1, 8); expect(n.w.y).toBeLessThan(nord); expect(n.w.y).toBeGreaterThan(nord - 0.6);
    // le décrochement des façades (199,5 m) ne retient personne : en biais le long du mur, on continue
    expect(marche(10.5, 190, 0.3, 1, 10).w.y).toBeGreaterThan(215);
  });
  it('sol : trottoirs surélevés et chaussée dans la zone ouverte ; sur la place rien ne change', () => {
    const pts = []; for (let x = -100; x <= 100; x += 7) for (let y = -170; y <= 170; y += 7) pts.push([x, y]);
    const s0 = pts.map(([x, y]) => surfaceAt(x, y));
    expect(surfaceAt(11, 300)).toBe('road');
    ouvrir();
    expect(surfaceAt(11, 300)).toBe('walk'); expect(groundAt(11, 300)).toBe(SLAB_H); expect(surfaceAt(0, 300)).toBe('road'); expect(groundAt(0, 300)).toBe(0);
    expect(surfaceAt(0, 356)).toBe('road'); expect(surfaceAt(-18, 420)).toBe('walk');
    expect(pts.map(([x, y]) => surfaceAt(x, y))).toEqual(s0);
  });
  it('les files des voitures automatiques restent dans l\'aire, à 1,2 m des murs au moins, hors de tout solide de la zone', () => {
    ouvrir(); let n = 0;
    for (const l of LANES) for (let i = 0; i < l.n; i++) {
      if (l.y[i] <= WORLD.halfH + 0.5) continue; n++;
      if (!(margeAire(l.x[i], l.y[i]) >= 1.2)) expect(margeAire(l.x[i], l.y[i])).toBeGreaterThanOrEqual(1.2);
      for (const s of paquet.sim.solides) if (!(staticGap(s, l.x[i], l.y[i]) > 1.2)) expect(staticGap(s, l.x[i], l.y[i])).toBeGreaterThan(1.2);
    }
    expect(n).toBeGreaterThan(20);
  });
});

describe('T195 : rien de mobile ne saute à la fermeture, ballon, grille des marcheurs, vue', () => {
  it('témoin du défaut : fermée sous une voiture ou un marcheur, la zone les rend au bornage de la place (un saut de plus de 80 m)', () => {
    ouvrir();
    const c = makeCar(3, 300, Math.PI / 2), w = makeWalker(3, 260, 0);
    stepCar(c, IDLE_INPUT, DEFAULT_CAR, DT); stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT);
    expect(c.y).toBeCloseTo(300, 1); expect(w.y).toBeCloseTo(260, 3); expect(horsPlaceEnZone(c.x, c.y)).toBe(true); expect(horsPlaceEnZone(w.x, w.y)).toBe(true);
    fermer(); expect(horsPlaceEnZone(3, 300)).toBe(false);
    stepCar(c, IDLE_INPUT, DEFAULT_CAR, DT); stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT);
    expect(300 - c.y).toBeGreaterThan(80); expect(260 - w.y).toBeGreaterThan(80);
  });
  it('ballon : un vol part d\'un poteau, tous sur la place, et la dérive ne passe jamais le bord de la place, zone ouverte, plein nord pendant 3 minutes depuis la porte', () => {
    for (const [x, y] of BALLOON_SPOTS) expect(horsPlaceEnZone(x, y) || Math.abs(x) > PLACE.halfW - 30 || Math.abs(y) > PLACE.halfH - 30).toBe(false);
    ouvrir();
    const w = makeWalker(0, 160, Math.PI / 2), f = { ph: 0, alt: 0, t: 0 }; startFlight(f); let haut = 0;
    for (let i = 0; i < 180 * 60; i++) { stepAlt(f, DT); driftFlight(f, w, 0, 1, DT); haut = Math.max(haut, w.y); }
    expect(haut).toBeLessThanOrEqual(PLACE.halfH - 2); expect(haut).toBeGreaterThan(PLACE.halfH - 14);
  });
  it('la grille des objets fixes couvre la zone ouverte : mêmes voisins qu\'un balayage de tous les objets, en 600 points de la rue ; sans zone, hors grille au-delà de y = 212', () => {
    expect(fixesPres(0, 300)).toBe(null); expect(fixesPres(0, 100)).not.toBe(null);
    ouvrir();
    let s = 7, pleines = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 600; k++) {
      const b = CAT.aire[k % CAT.aire.length], x = b[0] + (rnd() * 2 - 1) * b[2], y = b[1] + (rnd() * 2 - 1) * b[3], l = fixesPres(x, y);
      expect(l).not.toBe(null);
      const pres = STATICS.map((sh, i) => i).filter(i => staticGap(STATICS[i], x, y) < WALKER_R + 1.9);
      for (const i of pres) expect(l).toContain(i);
      if (pres.length) pleines++;
      expect(l.length).toBeLessThan(40);
    }
    expect(pleines).toBeGreaterThan(5);
    fermer(); expect(fixesPres(0, 300)).toBe(null);
  });
  it('couplages à la place : chaque maillage qu\'une zone remplace et chaque matériau que son paquet nomme est nommé dans le code de la place (témoin : un nom voisin n\'y est pas)', () => {
    const dossier = path.resolve(import.meta.dirname, '../src/decor'), lire = f => fs.readFileSync(f, 'utf8');
    const source = [...fs.readdirSync(dossier).filter(f => f.endsWith('.ts')).map(f => lire(path.join(dossier, f))), lire(path.resolve(dossier, '../lointain.ts')), lire(path.resolve(dossier, '../temporaire.ts'))].join('\n');
    const nommes = new Set([...source.matchAll(/\.name = '([^']+)'/g)].map(m => m[1])), materiaux = new Set([...lire(path.join(dossier, 'outils.ts')).matchAll(/^(\w+)\.name = '([^']+)';/gm)].map(m => m[2]));
    for (const z of ZONES) { expect(z.remplace.length).toBeGreaterThanOrEqual(z.porte < 0 ? 0 : 1); for (const n of z.remplace) if (!n.startsWith('zone-')) expect([n, nommes.has(n)]).toEqual([n, true]); }
    // T715 : ou celle d'un lieu plus loin, qui fermait sa rue de côté dans son aire (`t715-murs`)
    // T383 : une zone en chaîne remplace la vue lointaine que le paquet de sa parente donne d'elle ; témoin : un maillage qui n'y est pas
    const duPaquet = (p, n) => [...paquetDe(p).mailles, ...paquetDe(p).inst.filter(i => i.modele === 'arbre-loin')].some(m => `zone-${p}-${m.nom}` === n);
    for (const z of ZONES) for (const n of z.remplace) if (n.startsWith('zone-')) { const p = [z.parent, ...(z.liens ?? []).map(l => l.avec), ...ZONES.filter(q => q.liens?.some(l => l.avec === z.nom)).map(q => q.nom)].find(q => q && n.startsWith(`zone-${q}-`)) ?? ZONES.find(q => n.startsWith(`zone-${q.nom}-`))?.nom ?? z.parent; expect([n, duPaquet(p, n)]).toEqual([n, true]); }
    expect(duPaquet('royale', 'zone-royale-loin-ailleurs')).toBe(false);
    // T191 : un matériau dérivé (`mats`) se ramène à sa base, nommée dans le code de la place (sol, bordures, peinture, façades vitrées)
    const bases = new Map(paquet.mats.map(d => [d.nom, d.base]));
    for (const m of paquet.mailles) { const b = bases.get(m.mat); expect([m.mat, b ? nommes.has(b) : materiaux.has(m.mat) || (m.modele && nommes.has(m.mat))]).toEqual([m.mat, true]); }
    expect(bases.size).toBeGreaterThan(0); expect(nommes.has('sol-x')).toBe(false);
    expect(nommes.has('royale-chaussee-x')).toBe(false); expect(materiaux.has('vcFlatX')).toBe(false); expect(materiaux.size).toBeGreaterThan(0);
  });
  it('vue : dans l\'axe de la rue depuis la porte, pas derrière le coin des immeubles, pas au-delà de 150 m (±0,2 m)', () => {
    expect(enVue(0, 168, 2, 300)).toBe(true); expect(enVue(-90, 150, 2, 300)).toBe(false); expect(enVue(-40, 160, 2, 200)).toBe(false);
    expect(enVue(0, 0, 0, VUE_M - 0.2)).toBe(true); expect(enVue(0, 0, 0, VUE_M + 0.2)).toBe(false);
    expect(enVue(0, 170, 0, 170 + VUE_M - 0.2)).toBe(true); expect(enVue(0, 170, 0, 170 + VUE_M + 0.2)).toBe(false);
  });
});

describe('catalogue lu par le serveur', () => {
  it('une position dans une zone est admise telle quelle, zone ouverte ou non ; ailleurs elle est ramenée sur la place', () => {
    const o = { x: 0, y: 0 };
    expect(zoneEn(0, 300)?.nom).toBe('royale'); expect(zoneEn(40, 300)).toBeNull(); expect(zoneEn(0, 100)).toBeNull();
    admettre(2, 300, o); expect(o).toEqual({ x: 2, y: 300 });
    admettre(40, 300, o); expect(o).toEqual({ x: 40, y: 172 });
    admettre(0, 1500, o); expect(o).toEqual({ x: 0, y: 172 });
    admettre(-300, -20, o); expect(o).toEqual({ x: -300, y: -20 }); // T490 : les Champs-Élysées, jusqu'à x -606
    // T680, T685 : le Rond-Point puis l'avenue sont dans le jeu, on y est admis ; passé la place de l'Étoile (x -2267), plus aucune zone
    admettre(-700, -20, o); expect(o).toEqual({ x: -700, y: -20 });
    admettre(-1100, -20, o); expect(o).toEqual({ x: -1100, y: -20 });
    admettre(-2400, -20, o); expect(o).toEqual({ x: -106.5, y: -20 });
  });
});
