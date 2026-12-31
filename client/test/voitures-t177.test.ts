// T177 — voitures, lot 1 du carnet (B311, B320, B321, B314, B303), sans navigateur : géométrie des modèles, règles pures, flotte réelle.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas (halos des feux, taches d'ombre) : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { beltAt, buildFleet, buildModel, CAR_MODELS, makeBody, moyeu, RESTE } from '../src/cars';
import { visible } from '../../shared/dommages';
import { buildF1 } from '../src/cars-f1';
import { allure, allureJoueur, lireAllure, PEAUX, PIECE_CONDUCTEUR, PROFILS_ALLURE, sommetConducteur, TEINTES_CHEVEUX, FIXE, HAUT } from '../src/cars-conducteur';
import { PLAYER_COLORS } from '../../shared/proto';
import { BOUT_FONDU, fonduBout } from '../src/cars-bouts';
import { BOUT_COIN } from '@shared/traffic';
import { LANES, LANE_END, lanePoint, WORLD } from '../../shared/world';
import { hypot } from '../../shared/maths';

interface Som { p: number[]; n: number[]; c: number[] }
const sommets = (g: THREE.BufferGeometry): Som[] => { const P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal;
  return Array.from({ length: P.count }, (_, i) => ({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: [N.getX(i), N.getY(i), N.getZ(i)], c: C ? [C.getX(i), C.getY(i), C.getZ(i)] : [1, 1, 1] })); };
const G = [0, 1].map(buildModel);
const blanc = (q: Som) => Math.min(...q.c) > 0.99;

describe('B311 — le flanc renvoie le soleil au même endroit aux niveaux proche et intermédiaire', () => {
  // Inclinaison de la normale du flanc vers le haut (degrés) selon la hauteur, à une station commune aux niveaux (premier montant) :
  // c'est elle qui place le reflet du soleil (30° de haut : il brille là où elle vaut une quinzaine de degrés).
  const profil = (v: Som[], x: number, hw: number) => { const m = new Map<number, number>();
    for (const q of v) if (Math.abs(q.p[0] - x) < 1e-4 && q.p[2] > 0.6 * hw && Math.abs(q.n[0]) < 0.5) m.set(Math.round(q.p[1] * 1e4), Math.atan2(q.n[1], q.n[2]) * 180 / Math.PI);
    const pts = [...m].sort((a, b) => a[0] - b[0]).map(([y, a]) => [y / 1e4, a]);
    return (y: number) => { const j = Math.max(1, pts.findIndex(q => q[0] >= y)); const [a, b] = [pts[j - 1], pts[j]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); }; };
  for (const k of [0, 1]) it(`modèle ${k} : entre le milieu du flanc et la ceinture, l'écart d'inclinaison reste sous 4°`, () => {
    const s = CAR_MODELS[k], B = makeBody(s), x = s.pillars[0][0], c = B.sec(x), yb = beltAt(B, x)[0];
    const pr = profil(sommets(G[k].paint), x, c.hw), ecart = (g: THREE.BufferGeometry) => { const pm = profil(sommets(g).filter(blanc), x, c.hw);
      let e = 0; for (let i = 0; i <= 20; i++) { const y = c.yc + (yb - 0.002 - c.yc) * i / 20; e = Math.max(e, Math.abs(pm(y) - pr(y))); } return e; };
    // mesuré : moins de 0,02° aux deux niveaux et sur les deux modèles ; 10,3° avant T177 (points tous les 30°, corde de ±30°)
    const em = ecart(G[k].mid), ef = ecart(G[k].far); expect(em).toBeLessThan(1); expect(ef).toBeLessThan(1);
  });
});

describe('B320 — pas de marche au pied de la lunette', () => {
  // Sur l'axe de la voiture, de la base de la lunette au haut de la lunette, rien du pavillon (tôle ou vitrage) n'est sous le faîte
  // de la malle. Les deux parois verticales qui ferment la caisse (normale le long de x) ne comptent pas.
  for (const k of [0, 1]) for (const niveau of ['proche', 'mid', 'far'] as const) it(`modèle ${k}, niveau ${niveau}`, () => {
    const s = CAR_MODELS[k], B = makeBody(s), g = G[k];
    const v = niveau === 'proche' ? [...sommets(g.paint), ...sommets(g.glass)] : sommets(g[niveau]);
    const axe = v.filter(q => Math.abs(q.p[2]) < 1e-3 && q.p[0] >= s.gR - 1e-4 && q.p[0] <= s.rTop && Math.abs(q.n[0]) < 0.999 && q.p[1] > beltAt(B, q.p[0])[0] - 0.02);
    expect(axe.length).toBeGreaterThan(2);
    const marche = Math.max(...axe.map(q => B.sec(q.p[0]).top - q.p[1]));
    // avant T177 : 13,7 cm (SUV) et 10,9 cm (citadine) au pied de la lunette
    expect(marche).toBeLessThan(0.002);
  });
});

describe('B321 — le conducteur a les cheveux et la peau de son profil ; le pilote de la monoplace au niveau intermédiaire', () => {
  const ecart = (a: number, b: number) => [16, 8, 0].reduce((d, s) => d + (((a >> s) & 255) - ((b >> s) & 255)) ** 2, 0);
  it('la table des profils est celle de tools/humans/profiles.json', async () => {
    const P = JSON.parse((await import('../../tools/humans/profiles.json?raw')).default as string) as { hair: string; skin: string; long: boolean; len?: number }[];
    expect(PROFILS_ALLURE).toEqual(P.map(p => [parseInt(p.hair, 16), parseInt(p.skin, 16), p.long && (p.len ?? 1) >= 0.5]));
  });
  it('chaque profil : la teinte de cheveux et de peau la plus proche des siennes, sa longueur de cheveux, le haut à la couleur du joueur', () => {
    const vus = new Set<string>();
    PROFILS_ALLURE.forEach(([cheveux, peau, longs], pf) => { const a = lireAllure(allureJoueur(PLAYER_COLORS[pf % 8], pf));
      for (const t of TEINTES_CHEVEUX) expect(ecart(TEINTES_CHEVEUX[a.cheveux], cheveux)).toBeLessThanOrEqual(ecart(t, cheveux));
      for (const t of PEAUX) expect(ecart(PEAUX[a.peau], peau)).toBeLessThanOrEqual(ecart(t, peau));
      expect(a.longs).toBe(longs); expect(a.haut).toBe(pf % 8); vus.add(`${a.cheveux}/${a.peau}/${a.longs}`);
      // le même profil sous une autre couleur : même tête
      const b = lireAllure(allureJoueur(PLAYER_COLORS[(pf + 3) % 8], pf)); expect([b.cheveux, b.peau, b.longs]).toEqual([a.cheveux, a.peau, a.longs]);
    });
    // les dix profils ne se réduisent pas à deux ou trois têtes (mesuré : 8 têtes différentes)
    expect(vus.size).toBeGreaterThanOrEqual(7);
    // profil 5 : peau la plus foncée, cheveux noirs ; profil 6 : peau la plus claire, blonde aux cheveux longs
    expect(lireAllure(allureJoueur(PLAYER_COLORS[0], 5))).toMatchObject({ cheveux: 0, peau: 4, longs: false });
    expect(lireAllure(allureJoueur(PLAYER_COLORS[0], 6))).toMatchObject({ cheveux: 3, peau: 0, longs: true });
    // numéro hors des profils : quelqu'un quand même
    expect(allureJoueur(PLAYER_COLORS[0], 57)).toBeGreaterThan(0);
  });
  it('monoplace : le même buste aux niveaux proche et intermédiaire, rien au lointain ni dans les autres modèles', () => {
    const F = buildF1(), buste = (g: THREE.BufferGeometry) => { const K = g.attributes.aPiece, P = g.attributes.position; const v: string[] = [];
      for (let i = 0; i < K.count; i++) if (K.getX(i) === PIECE_CONDUCTEUR) v.push([P.getX(i), P.getY(i), P.getZ(i), K.getY(i)].map(n => n.toFixed(4)).join(' ')); return v.sort(); };
    const proche = buste(F.trim); expect(proche.length).toBeGreaterThan(200); expect(buste(F.mid)).toEqual(proche); expect(buste(F.far).length).toBe(0);
    for (const g of G) { expect(buste(g.mid).length).toBe(0); expect(buste(g.far).length).toBe(0); }
  });
  it('le programme des niveaux d\'un seul tenant replie le buste sans conducteur et le colore sinon, sans vernis', () => {
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]);
    const m = (scene.children as THREE.Mesh[]).map(o => o.material as THREE.Material).find(q => q.name === 'f1-loin')!;
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(sh as never, null as never);
    const v = sh.vertexShader, i = v.indexOf(`if ( aPiece.x > ${PIECE_CONDUCTEUR - 0.5} ) { vVernis = vec2( 0.0 );`);
    expect(i).toBeGreaterThan(v.indexOf('void main')); expect(v).toContain('const vec3 C_HAUTS[ 16 ]'); expect(v.indexOf('float cQ', i)).toBeGreaterThan(i);
    // le pli de la roue perdue ne s'applique plus au buste (marque 7, après les roues 5 et 6)
    expect(v.indexOf('} else if ( aPiece.x > 4.5 ) {', i)).toBeGreaterThan(i);
    // même règle que les garnitures : replié sans conducteur ou dans une épave, casque à sa couleur, combinaison à celle du joueur
    const qui = allure({ haut: 2, cheveux: 0, peau: 0, longs: false, courtes: false });
    expect(sommetConducteur(FIXE, 0, false)).toBeNull(); expect(sommetConducteur(FIXE, qui, true)).toBeNull(); expect(sommetConducteur(FIXE, qui, false)).toBe(-1); expect(sommetConducteur(HAUT, qui, false)).toBe(PLAYER_COLORS[2]);
  });
});

describe('B314 — une roue perdue laisse son frein et son moyeu, pas une roue minuscule', () => {
  const marque = Math.round(RESTE * 255) / 255;
  for (const k of [0, 1]) for (const cle of ['wheel', 'wheelHD'] as const) it(`modèle ${k}, ${cle} : ce qui reste tient dans le disque de frein, pneu et jante partent`, () => {
    const g = G[k][cle], P = g.attributes.position, R = g.attributes.rm, s = CAR_MODELS[k], disque = s.wr * moyeu(k);
    const reste: number[] = [], part: number[] = [], etrier: number[] = [];
    for (let i = 0; i < P.count; i++) { const z = R.getZ(i), r = Math.hypot(P.getX(i), P.getY(i)); (z < 0.5 ? etrier : Math.abs(z - marque) < 0.01 ? reste : part).push(r); expect(z < 0.01 || Math.abs(z - marque) < 0.01 || z > 0.99).toBe(true); }
    // le disque va jusqu'à son rayon et pas au-delà ; le moyeu est au centre ; l'étrier tient dans le disque
    expect(Math.max(...reste)).toBeCloseTo(disque, 3); expect(Math.min(...reste)).toBeLessThan(0.02); expect(reste.length).toBeGreaterThan(40);
    expect(Math.max(...etrier)).toBeLessThan(disque); expect(etrier.length).toBeGreaterThan(0);
    // le pneu (rayon de la roue) et la jante partent ; le disque est bien plus petit que la roue et plus gros qu'un simple axe
    expect(Math.max(...part)).toBeCloseTo(s.wr, 2); expect(moyeu(k)).toBeGreaterThan(0.5); expect(moyeu(k)).toBeLessThan(0.7);
  });
  it('flotte réelle : la roue perdue garde sa taille, marquée 3, son axe à la hauteur du disque ; le shader replie le reste', () => {
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 0, 1], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 2, 2), s = CAR_MODELS[0];
    const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 0.8, 0); cam.lookAt(1, 0.8, 0); cam.updateMatrixWorld(true);
    const roues = (scene.children as THREE.InstancedMesh[]).find(o => o.isInstancedMesh && (o.material as THREE.Material).name === 't47-roues')!, m4 = new THREE.Matrix4();
    const image = () => { [[8, 0], [-300, 0], [-300, 0], [-300, 0]].forEach(([x, y], i) => flotte.set(i, x, y, 0, 0)); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); };
    const lire = () => [0, 1, 2, 3].map(w => { roues.getMatrixAt(w, m4); const e = m4.elements; return { ech: Math.hypot(e[0], e[1], e[2]), y: e[13], marque: Math.abs((roues.geometry.attributes.aTour as THREE.InstancedBufferAttribute).getY(w)) }; });
    image(); const sol = lire()[3].y - s.wr;
    flotte.boum(0, null, 2); flotte.degats(0, visible(0, true), 2); image();
    const r = lire(); expect(r.map(q => q.marque)).toEqual([2, 2, 2, 3]); expect(r.map(q => +q.ech.toFixed(4))).toEqual([1, 1, 1, 1]); expect(r[3].y - sol).toBeCloseTo(s.wr * moyeu(0), 3);
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    (roues.material as THREE.Material).onBeforeCompile(sh as never, null as never);
    expect(sh.vertexShader).toContain('if ( abs( aTour.y ) > 2.5 && rm.z > 0.9 ) transformed = vec3( 0.0 );'); expect(sh.vertexShader).toContain('aTour.x * step( 0.5, rm.z )');
  });
});

describe('B303 — la circulation s\'efface au bout de ses rues, le saut ne se voit plus', () => {
  const PAS = 0.25;
  for (const k of LANES.keys()) it(`file ${k} : taille nulle des deux côtés de chaque saut, entière partout ailleurs, sans à-coup`, () => {
    const l = LANES[k], ds = l.L / l.n, a = { x: 0, y: 0, h: 0 }, b = { x: 0, y: 0, h: 0 };
    let sauts = 0, dehors = Infinity, cran = 0, coin = 0;
    for (let s = 0; s < l.L; s += PAS) {
      lanePoint(l, s, a); lanePoint(l, s + PAS, b);
      const f = fonduBout(k, s), g = fonduBout(k, s + PAS);
      // un saut : deux points consécutifs à plus de 3 m (une voiture y fait au plus PAS + un pas de file)
      if (hypot(b.x - a.x, b.y - a.y) > 3) { sauts++; expect(f).toBe(0); expect(g).toBe(0); }
      // derrière le coin Saint-Honoré (T194) la rampe est courte
      if (a.y > 345) coin = Math.max(coin, Math.abs(g - f)); else cran = Math.max(cran, Math.abs(g - f));
      // une voiture qui n'est pas entière est loin hors de l'aire de jeu
      if (f < 1) dehors = Math.min(dehors, Math.max(Math.abs(a.x) - WORLD.halfW, Math.abs(a.y) - WORLD.halfH));
    }
    expect(sauts).toBeGreaterThanOrEqual(1);
    // la rampe commence à BOUT_FONDU m et un pas de file du bout, lui-même à LANE_END m de l'aire de jeu (mesuré : 114,7 m au plus près sur les deux files)
    expect(dehors).toBeGreaterThan(LANE_END - BOUT_FONDU - 2 * ds - 1); expect(dehors).toBeGreaterThan(100);
    // pas de saut de taille : au plus 3 % par quart de mètre
    expect(cran).toBeLessThan(0.03); expect(coin).toBeGreaterThan(0); expect(coin).toBeLessThan(1.5 * PAS / BOUT_COIN * 1.02);
    // l'abscisse d'une file est fermée : même valeur un tour plus loin et un tour avant
    expect(fonduBout(k, l.L * 1.5)).toBeCloseTo(fonduBout(k, l.L * 0.5), 6); expect(fonduBout(k, -3)).toBeCloseTo(fonduBout(k, l.L - 3), 6);
  });
  it('flotte réelle : la voiture est dessinée à cette taille, tache au sol comprise, et pas du tout à zéro', () => {
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 0, 1], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 4, 2);
    const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 0.8, 0); cam.lookAt(1, 0.8, 0); cam.updateMatrixWorld(true);
    const tous = scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[], m4 = new THREE.Matrix4();
    const loin = tous.find(o => (o.geometry.index ?? o.geometry.attributes.position).count === G[0].far.attributes.position.count)!, taches = tous.find(o => o.name === 'ombres-voitures')!;
    const image = () => { [[-300, 0], [-300, 0], [90, 0], [-300, 0]].forEach(([x, y], i) => flotte.set(i, x, y, 0, 0)); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); };
    const taille = (im: THREE.InstancedMesh) => { im.getMatrixAt(0, m4); const e = m4.elements; return Math.hypot(e[0], e[1], e[2]); };
    image(); expect(loin.count).toBe(1); expect(taille(loin)).toBeCloseTo(1, 5); const n1 = taches.count, t1 = taille(taches); expect(n1).toBeGreaterThan(0);
    flotte.fond(2, 0.5); image(); expect(loin.count).toBe(1); expect(taille(loin)).toBeCloseTo(0.5, 5); expect(taches.count).toBe(n1); expect(taille(taches)).toBeCloseTo(t1 * 0.5, 4);
    flotte.fond(2, 0); image(); expect(loin.count).toBe(0); expect(taches.count).toBe(0); expect(flotte.lod(2)).toBe(0);
    flotte.fond(2, 1); image(); expect(loin.count).toBe(1); expect(taille(loin)).toBeCloseTo(1, 5);
  });
  it('flotte réelle : les halos des feux se resserrent et s\'éteignent avec la voiture, ceux des autres ne bougent pas', () => {
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 0, 1], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 4, 4);
    const halos = scene.children.find(o => (o as THREE.Points).isPoints) as THREE.Points, P = halos.geometry.attributes.position, C = halos.geometry.attributes.color;
    const X = 90, Y = 12, VOIT = 2, TEMOIN = 1;
    // les quatre halos d'une voiture : écart au centre de la voiture (x, hauteur, z) et couleur
    const lire = (i: number) => [0, 1, 2, 3].map(k => { const o = i * 4 + k; return { d: [P.getX(o) - (i === VOIT ? X : -40), P.getY(o), P.getZ(o) + (i === VOIT ? Y : 0)], c: [C.getX(o), C.getY(o), C.getZ(o)] }; });
    const image = () => { flotte.set(TEMOIN, -40, 0, 0, 0); flotte.set(VOIT, X, Y, 0.6, 0); flotte.commit(1 / 60); return [lire(VOIT), lire(TEMOIN)]; };
    const [plein, temoin] = image();
    // la scène de référence a bien des halos allumés à leur place (phares à plus de 1,5 m du centre)
    for (const h of plein) { expect(Math.hypot(h.d[0], h.d[2])).toBeGreaterThan(1.5); expect(h.d[1]).toBeGreaterThan(0.5); expect(Math.max(...h.c)).toBeGreaterThan(0.04); }
    for (const k of [0.5, 0.2]) {
      flotte.fond(VOIT, k); const [fondu, t] = image();
      fondu.forEach((h, q) => { for (let a = 0; a < 3; a++) { expect(h.d[a], `halo ${q} à ${k}`).toBeCloseTo(plein[q].d[a] * k, 4); expect(h.c[a]).toBeCloseTo(plein[q].c[a] * k, 5); } });
      expect(t).toEqual(temoin);
    }
    // à zéro : éteints (mélange additif : rien n'est ajouté à l'image), et de retour à 1 comme avant
    flotte.fond(VOIT, 0); for (const h of image()[0]) expect(Math.max(...h.c)).toBe(0);
    flotte.fond(VOIT, 1); expect(image()[0]).toEqual(plein);
  });
  it('jeu/rendu.ts donne à chaque voiture de la circulation, à chaque image, la taille de son abscisse sur sa file', async () => {
    const src = (await import('../src/jeu/rendu.ts?raw')).default as string;
    const boucle = src.split('\n').filter(l => l.includes('for (let i = 0; i < AI_N; i++)') && l.includes('fleet.set(cars.length + i, ai[i].st.x'));
    expect(boucle).toHaveLength(1);
    expect(boucle[0]).toContain('fleet.fond(cars.length + i, fonduBout(ai[i].lane, ai[i].s, ai[i].wait < COIN_MAX_S ? ai[i].v : Infinity, voieDe(ai[i])) *');
  });
});
