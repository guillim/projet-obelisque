// T1260 : la caméra à pied suit l'allure (src/jeu/allure-vue.ts, `cadrePied` de src/tuning.ts) : plus près à l'arrêt, inchangée en marche, un peu plus loin au sprint.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { REAC_FRAYE, REAC_HEURT, REAC_TREBUCHE } from '@shared/comportements/reaction-genres';
import { ALLURE, AUTOUR, BULLES, contreVoiture, creerAllure, enGeste, oublierAllure, pasAllure, type Allure } from '../src/jeu/allure-vue';
import { creerRegard, poserRegard, REGARD } from '../src/jeu/regard';
import { CAM_LARGE, CAM_PRES, CAM_SPRINT, cadreAuto, cadrePied, cam, foot, reculPied } from '../src/tuning';
import { ECART_MUR, glisseMur, PRES_MIN } from '../src/zones/camera-mur';
import { niveauTete, tailleTete } from '../src/personnages/tete-heros';

const RENDU = Object.values((import.meta as unknown as { glob: (f: string, o: object) => Record<string, string> }).glob('../src/jeu/rendu.ts', { query: '?raw', import: 'default', eager: true }))[0];
/** Chemin (m) fait par le héros de chaque essai, tout droit. */
const chemin = new WeakMap<Allure, number>();
/** `s` secondes à la vitesse `v` ; rend les valeurs de chaque image. */
const jouer = (a: Allure, s: number, v: number, { sprint = 0, libre = true, pose = true, court = false, hz = 60 } = {}) => { const k: number[] = []; let x = chemin.get(a) ?? 0; for (let i = 0; i < Math.round(s * hz); i++) { x += v / hz; k.push(pasAllure(a, x, 0, v, sprint, libre, pose, court, 1 / hz)); } chemin.set(a, x); return k; };
/** L'expression que `rendu.ts` calcule pour `nom` (jusqu'à `fin`), exécutée avec les valeurs données : le branchement réel, pas une copie. */
const branche = (debut: string, fin: string, o: Record<string, unknown>): unknown => {
  const i = RENDU.indexOf(debut); expect(i, debut).toBeGreaterThan(0); expect(RENDU.indexOf(debut, i + 1), debut).toBe(-1);
  const e = RENDU.slice(i + debut.length, RENDU.indexOf(fin, i)); return new Function(...Object.keys(o), `return (${e});`)(...Object.values(o));
};
const pres = () => { const a = creerAllure(); jouer(a, 9, 0); return a; };

describe('T1260 : les états', () => {
  it('arrêté, elle attend 0,8 s puis s\'approche ; elle y est à 90 % en 2,9 s au plus, et s\'y pose exactement', () => {
    const a = creerAllure(), k = jouer(a, 9, 0);
    expect(k[Math.floor(ALLURE.attend * 60) - 2]).toBe(0); expect(k[Math.round((ALLURE.attend + 2.1) * 60)]).toBeLessThan(-0.9); expect(k[60]).toBeGreaterThan(-0.3); expect(a.k).toBe(-1);
  });
  it('en marche, exactement le cadre de T1120', () => {
    const a = creerAllure(); expect(jouer(a, 3, 2.2).every(k => k === 0)).toBe(true);
    expect({ ...cadrePied(0, 0, 0, 1.3, 0, a.k) }).toEqual({ recul: 2.6, haut: 1.92, cote: 0.3, vise: foot.camVise });
  });
  it('au sprint, elle recule jusqu\'à 3 m, puis revient en marche exactement à sa place', () => {
    const a = creerAllure(); jouer(a, 4, 5, { sprint: 1 }); expect(a.k).toBe(1); expect(cadrePied(0, 0, 0, 1.3, 0, a.k).recul).toBe(CAM_SPRINT.dist); jouer(a, 4, 2.2); expect(a.k).toBe(0);
  });
  it('reparti, elle est revenue à 90 % en moins de 1,05 s et à moitié en 0,45 s, bien plus vite qu\'elle ne s\'approche', () => {
    const k = jouer(pres(), 1.1, 2); expect(k[62]).toBeGreaterThan(-0.1); expect(k[26]).toBeGreaterThan(-0.5); expect(k[8]).toBeGreaterThan(-0.95); expect(ALLURE.retour).toBeGreaterThanOrEqual(2 * ALLURE.approche);
  });
  it('un geste, une chute ou une vue à part la renvoient à sa place ; au volant tout est oublié', () => {
    for (const o of [{ pose: false }, { libre: false }]) { const a = pres(); jouer(a, 4, 0, o); expect(a.k).toBe(0); }
    const a = pres(); oublierAllure(a); expect(a).toEqual(creerAllure());
  });
});

describe('T1260 : les transitions', () => {
  it('même trajet à 30, 60 et 120 images par seconde', () => {
    const fin = (hz: number) => { const a = creerAllure(), r: number[] = []; for (const [s, v, sprint] of [[2, 0, 0], [0.3, 2, 0], [0.5, 5, 1], [1.5, 0, 0]] as const) { jouer(a, s, v, { hz, sprint }); r.push(a.k); } return r; };
    // l'attente se compte en images entières : une image à 30 par seconde de décalage au plus
    const b = fin(120); for (const hz of [30, 60]) fin(hz).forEach((k, i) => expect(Math.abs(k - b[i]), `${hz} ${i}`).toBeLessThan(0.035));
  });
  it('à chaque image, le recul bouge de moins de 3,3 cm à 60 et 1,7 cm à 120 images par seconde, même coupé au milieu ou parti droit au sprint', () => {
    for (const hz of [60, 120]) { const a = creerAllure(); let av = foot.camDist, max = 0; const suivre = (k: number[]) => { for (const q of k) { const d = reculPied(q); max = Math.max(max, Math.abs(d - av)); av = d; } };
      suivre(jouer(a, 1.4, 0, { hz })); suivre(jouer(a, 0.1, 2, { hz })); suivre(jouer(a, 3, 0, { hz })); suivre(jouer(a, 0.4, 2, { hz })); suivre(jouer(a, 1.5, 5, { hz, sprint: 1 })); suivre(jouer(a, 9, 0, { hz })); expect(a.k).toBe(-1); suivre(jouer(a, 4, 5, { hz, sprint: 1 })); expect(a.k).toBe(1);
      expect(max, `${hz}`).toBeLessThan(1.98 / hz); expect(max).toBeGreaterThan(0.2 / hz); }
  });
  it('sans pompage : des arrêts de 0,7 s répétés ne la font jamais approcher ; témoin : 1,5 s, si', () => {
    const cycle = (s: number) => { const a = creerAllure(); let bas = 0; for (let i = 0; i < 8; i++) bas = Math.min(bas, ...jouer(a, s, 0), ...jouer(a, 0.4, 2)); return bas; };
    expect(cycle(0.7)).toBe(0); expect(cycle(1.5)).toBeLessThan(-0.3);
  });
  it('autour de chaque seuil, une vitesse qui tremble ne la fait pas changer d\'avis', () => {
    for (const s of [ALLURE.immobile, ALLURE.part - 0.06]) { const a = pres(); for (let i = 0; i < 240; i++) expect(pasAllure(a, 0, 0, s + 0.05 * Math.sin(i / 3), 0, true, true, false, 1 / 60)).toBe(-1); }
    // en marche très lente (entre les deux seuils), elle ne s'approche pas d'elle-même
    expect(jouer(creerAllure(), 5, 0.4).every(k => k === 0)).toBe(true);
  });
  it('un mur ou une voiture la renvoie une seule fois : elle ne revient pas avant le prochain pas du héros', () => {
    const a = pres(); jouer(a, 0.1, 0, { court: true }); const k = jouer(a, 5, 0); for (let i = 1; i < k.length; i++) expect(k[i]).toBeGreaterThanOrEqual(k[i - 1]); expect(a.k).toBe(0);
    jouer(a, 0.3, 2); jouer(a, 9, 0); expect(a.k).toBe(-1);
  });
});

describe('T1260 : murs, voitures, sol', () => {
  it('contre une façade elle n\'avance jamais en deçà de PRES_MIN ; à l\'arrêt, déjà plus près, elle n\'avance pas ; sans le recul réel, si (témoin)', () => {
    // une façade dont l'aire libre s'arrête à x = 0 : la caméra derrière un héros qui regarde vers +x y entrerait
    const z = { aire: [{ x: 50, y: 0, hw: 50, hh: 50 }], cat: { murs: [], x: -99, y: 0, nx: 1, ny: 0 } } as unknown as Parameters<typeof glisseMur>[0];
    let touche = 0, temoin = Infinity;
    for (const k of [-1, -0.5, 0, 0.5, 1]) for (let x = 0.2; x < 3; x += 0.05) { const r = reculPied(k), g = glisseMur(z, x - r, 0, 1, 0, [0, 0], r); if (g[0] > 0) touche++; expect(r - g[0], `${k} ${x}`).toBeGreaterThanOrEqual(Math.min(r, PRES_MIN) - 1e-6); temoin = Math.min(temoin, r - glisseMur(z, x - r, 0, 1, 0, [0, 0])[0]); }
    expect(touche).toBeGreaterThan(20); expect(temoin).toBeLessThan(PRES_MIN - 0.3);
  });
  it('T1280 : à l\'arrêt, plus près que PRES_MIN, elle glisse encore de côté le long d\'une façade ; au large, non', () => {
    // le bord de l'aire est à 0,3 m à gauche de la caméra, qui regarde le long de la façade
    const z = { aire: [{ x: 0, y: 0, hw: 50, hh: 5 }], cat: { murs: [], x: -99, y: 0, nx: 1, ny: 0 } } as unknown as Parameters<typeof glisseMur>[0], r = reculPied(-1);
    expect(r).toBeLessThan(PRES_MIN); const g = glisseMur(z, 0, 4.7, 1, 0, [0, 0], r); expect(g[0]).toBeCloseTo(0, 9); expect(g[1]).toBeCloseTo(ECART_MUR * -1 + 0.3, 1); expect(glisseMur(z, 0, 0, 1, 0, [0, 0], r)).toEqual([0, 0]);
  });
  it('contre une voiture, selon son cap ; ±0,2 m autour du bord', () => {
    for (const h of [0, 0.7, Math.PI / 2]) { const c = { x: 10, y: 5, h }, en = (l: number, w: number) => contreVoiture(10 + l * Math.cos(h) - w * Math.sin(h), 5 + l * Math.sin(h) + w * Math.cos(h), c);
      expect(en(0, 0)).toBe(true); expect(en(0, AUTOUR.w - 0.2)).toBe(true); expect(en(0, AUTOUR.w + 0.2)).toBe(false); expect(en(AUTOUR.l - 0.2, 0)).toBe(true); expect(en(AUTOUR.l + 0.2, 0)).toBe(false); }
  });
  it('de près, regard levé ou baissé, elle reste au-dessus du sol et hors du héros ; l\'inclinaison est celle de la marche', () => {
    const incl = (k: number) => { const c = cadrePied(0, 0, 0, 1.3, 0, k); return Math.atan2(c.haut - c.vise, c.recul + 2) * 180 / Math.PI; };
    for (const k of [-1, -0.5, 0.5, 1]) expect(Math.abs(incl(k) - incl(0)), `${k}`).toBeLessThan(0.3);
    const p = new THREE.Vector3(), v = new THREE.Vector3(); let loin = 9;
    for (const sol of [0, 0.4]) for (let a = -foot.lookBas; a <= foot.lookHaut; a += 0.02) { const r = creerRegard(), c = cadrePied(0, 0, 0, 1.3, 0, -1); r.a = a; p.set(-c.recul, c.haut, c.cote); v.set(2, c.vise, c.cote); poserRegard(r, p, v, 0, 0, sol, false, 1 / 60);
      expect(p.y).toBeGreaterThanOrEqual(sol + REGARD.sol - 1e-9); loin = Math.min(loin, Math.hypot(p.x, p.z)); }
    expect(loin).toBeGreaterThan(0.85);
  });
  it('T1280 : à toute hauteur du regard, rien du héros (cheveux, sac, objet en main : 0,45 m autour de lui) n\'atteint le plan proche', () => {
    // profondeur du point le plus proche ; témoin : la même mesure à 0,85 m le traverse
    const proche = (dist: number) => { const cam3 = new THREE.PerspectiveCamera(cam.fov, 844 / 390, 0.5, 1600), v = new THREE.Vector3(), q = new THREE.Vector3(), c = cadrePied(0, 0, 0, 1.3, 0, -1); let min = 9;
      for (let a = -foot.lookBas; a <= foot.lookHaut; a += 0.04) { const r = creerRegard(); r.a = a; cam3.position.set(-dist, c.haut, c.cote); v.set(2, c.vise, c.cote); poserRegard(r, cam3.position, v, 0, 0, 0, false, 1 / 60); cam3.lookAt(v); cam3.updateMatrixWorld();
        for (let z = 0; z <= 2; z += 0.1) for (let t = 0; t < 6.28; t += 0.2) { q.set(0.45 * Math.cos(t), z, 0.45 * Math.sin(t)).applyMatrix4(cam3.matrixWorldInverse); const y = -q.y / q.z / Math.tan(cam.fov * Math.PI / 360); if (Math.abs(y) < 1) min = Math.min(min, -q.z); } }
      return min; };
    expect(proche(CAM_PRES.dist)).toBeGreaterThan(0.5); expect(proche(0.85)).toBeLessThan(0.5);
  });
});

describe('T1280 : le cadre à l\'arrêt', () => {
  const p = new THREE.Vector3();
  /** Place à l'écran (0 à 1, depuis la gauche et depuis le bas) d'un point à `x` m devant le héros, à `y` m sur sa droite, à `z` m du sol. */
  const voir = (k: number, x: number, z: number, y = 0, [W, H] = [844, 390]) => { const c = cadrePied(0, 0, 0, 1.3, 0, k), camera = new THREE.PerspectiveCamera(cam.fov, W / H, 0.5, 1600); camera.position.set(-c.recul, c.haut, c.cote); camera.lookAt(2, c.vise, c.cote); camera.updateMatrixWorld(); p.set(x, z, y).project(camera); return { x: p.x / 2 + 0.5, y: p.y / 2 + 0.5 }; };
  const ECRANS: [number, number][] = [[844, 390], [667, 297]];
  it('la tête est entière avec une marge, même grande (1,9 m) et coiffée (+ 0,1 m) ; le bas de l\'image coupe au-dessus du genou, pas à la taille', () => {
    for (const e of ECRANS) { expect(voir(-1, 0, 2, 0, e).y).toBeLessThan(0.97); expect(voir(-1, 0, 1.75, 0, e).y).toBeLessThan(0.8); expect(voir(-1, 0, 0.5, 0, e).y).toBeLessThan(0); expect(voir(-1, 0, 0.7, 0, e).y).toBeGreaterThan(0); }
  });
  it('nettement plus près : à 1,75 m il remplit les trois quarts de la hauteur, visage moitié plus grand qu\'à 2 m', () => {
    // la tête (de 1,5 à 1,75 m) prend 8,3 % de la hauteur en marche, 18,7 % à l'arrêt ; à 2 m elle en prenait 11,4 %
    const tete = (k: number) => voir(k, 0, 1.75).y - voir(k, 0, 1.5).y;
    expect(voir(-1, 0, 1.75).y).toBeGreaterThan(0.72); expect(tete(-1)).toBeGreaterThan(0.17); expect(tete(-1) / tete(0)).toBeGreaterThan(1.9);
  });
  it('il reste à droite du repère du manche et à gauche du milieu', () => {
    // le repère finit à 144 px du bord gauche (#joyhint)
    for (const e of ECRANS) { expect(voir(-1, 0, 1.2, -0.28, e).x * e[0]).toBeGreaterThan(144); expect(voir(-1, 0, 1.2, 0.28, e).x).toBeLessThan(0.45); }
  });
  it('le visage de qui est de 0,8 à 2 m devant est à découvert à côté de sa tête, au-dessus de son épaule ; en marche, non (témoin)', () => {
    const marge = (k: number, d: number, e: [number, number]) => voir(k, d, 1.6, -0.09, e).x - voir(k, 0, 1.65, 0.1, e).x;
    for (const e of ECRANS) { for (const d of [0.8, 1.2, 1.5, 2]) { expect(marge(-1, d, e), `${d}`).toBeGreaterThan(0.02); expect(voir(-1, d, 1.5, 0, e).y).toBeGreaterThan(voir(-1, 0, 1.45, 0.2, e).y); } expect(marge(0, 1.2, e)).toBeLessThan(0); }
  });
  it('la tête du joueur est au niveau le plus fin à l\'arrêt, au deuxième en marche, sans hésiter', () => {
    const p5 = 1 / Math.tan(cam.fov * Math.PI / 360), niv = (d: number, avant: number) => niveauTete(tailleTete(d, p5), avant), d = Math.hypot(CAM_PRES.dist, CAM_PRES.cote);
    for (const e of [-0.2, 0, 0.2]) { expect(niv(d + e, 0)).toBe(0); expect(niv(d + e, 1)).toBe(0); for (const avant of [0, 1]) expect(niv(foot.camDist + e, avant)).toBe(1); }
  });
});

describe('T1260 : les vues qui ne changent pas', () => {
  it('vue large et moto ne dépendent pas de l\'allure', () => {
    for (const k of [-1, 0, 1]) expect({ ...cadrePied(0, 0, 0, 1.3, 1, k) }).toEqual({ recul: CAM_LARGE.dist, haut: CAM_LARGE.height, cote: 0, vise: CAM_LARGE.vise });
    expect({ ...cadreAuto(0, true) }).toMatchObject({ recul: 5.16, haut: 2.44, vise: 1.1 });
  });
  it('au rendu, l\'allure n\'agit que dans la vue à pied ordinaire', () => {
    const o = { seul: true, engin: 0, camBal: 0, duoCamK: () => 0 }, v = (p: object) => branche('const ordinaire = ', ';', { ...o, ...p });
    expect(v({})).toBe(true); for (const p of [{ seul: false }, { engin: 0.1 }, { camBal: 0.06 }, { duoCamK: () => 0.01 }]) expect(v(p)).toBe(false);
  });
});

describe('T1260 : le branchement au rendu, exécuté', () => {
  const base = { x: 0, y: 0, rb: BULLES.entre, q: {}, enGeste, emo: { pres: () => false }, coeursPres: () => false, meBody: { down: 0, stag: 0, z: 0, fly: { alt: 0 } }, jeSuisAssis: () => false, maPente: () => 0, truckFloor: () => 0 };
  const pose = (p: object) => branche(', pose = ', ';', { ...base, ...p });
  const gene = (p: object) => branche(', gene = ', ';', { x: 0, y: 0, cx: 1, cy: 0, CAM_PRES, yeux: { cote: 1 }, reculCourt: () => false, voitureContre: () => false, allureVue: { arret: 1, bloque: false }, ...p });
  // les arguments de `pasAllure` tels que le rendu les passe
  const al = (p: object) => branche('const al = ', ';\n', { pasAllure, x: 0, y: 0, speed: 0, partSprint: () => 0, ordinaire: true, pose: true, gene: false, dt: 1 / 60, ...p }) as number;
  it('debout sans rien : proche ; un geste, une bulle, un cœur, une chute, un siège, une pente, en l\'air : non', () => {
    expect(pose({})).toBe(true);
    for (const p of [{ q: { hug: true } }, { emo: { pres: () => true } }, { coeursPres: () => true }, { meBody: { ...base.meBody, down: 1 } }, { meBody: { ...base.meBody, stag: 1 } }, { meBody: { ...base.meBody, z: 1 } }, { jeSuisAssis: () => true }, { maPente: () => 1 }, { truckFloor: () => 1 }]) expect(pose(p), JSON.stringify(p)).toBe(false);
  });
  it('un mur ou une voiture à la place de la caméra proche gênent ; une voiture ne se cherche qu\'à l\'arrêt', () => {
    let ou = [NaN, NaN]; const contre = (x: number, y: number) => { ou = [x, y]; return true; };
    expect(gene({})).toBe(false); expect(gene({ reculCourt: () => true })).toBe(true); expect(gene({ voitureContre: contre })).toBe(true); expect(ou).toEqual([-CAM_PRES.dist, -CAM_PRES.cote]);
    expect(gene({ voitureContre: contre, allureVue: { arret: 0, bloque: false } })).toBe(false);
  });
  it('la pose et la gêne arrivent à la règle : elles seules retiennent la caméra', () => {
    const fin = (p: object) => { const allureVue = creerAllure(); let k = 0; for (let i = 0; i < 540; i++) k = al({ allureVue, ...p }); return k; };
    expect(fin({})).toBe(-1); expect(fin({ pose: false })).toBe(0); expect(fin({ gene: true })).toBe(0); expect(fin({ ordinaire: false })).toBe(0); expect(fin({ speed: 5, partSprint: () => 1 })).toBe(1);
  });
  it('le recul du mur est celui de l\'allure', () => {
    for (const k of [-1, 0, 1]) { let recu = NaN; branche('const tenue = ', ', kx =', { camera: {}, tmp: 0, x: 0, y: 0, cx: 1, cy: 0, dt: 0.016, vise: 1, al: k, reculPied, ecarterDuMur: (...a: unknown[]) => { recu = a[a.length - 1] as number; } }); expect(recu).toBe(cadrePied(0, 0, 0, 1.3, 0, k).recul); }
  });
});

describe('T1260 : gestes, bulles, cœurs', () => {
  it('chaque geste compte ; debout, en marche ou une crêpe en main, non', () => {
    expect(enGeste({ x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: 0, tilt: 0, near: true, sobre: true, hug: false, lull: false, hang: 0, hold: true, maintien: 0 })).toBe(false);
    for (const q of [{ hug: true }, { lull: true }, { act: 0 }, { emo: 0 }, { batte: true }, { reac: 3 }, { selfie: 1 }, { elan: 0.4 }, { appui: 0.5 }]) expect(enGeste(q), JSON.stringify(q)).toBe(true);
  });
  it('T1332 : écarter les gens avec les bras n\'est pas un geste, un choc si : elle s\'approche après 0,8 s, pas 3,5 s', () => {
    expect(enGeste({ reac: REAC_FRAYE })).toBe(false);
    for (const reac of [REAC_HEURT, REAC_TREBUCHE]) expect(enGeste({ reac })).toBe(true);
    // trois secondes de marche dans les gens, puis arrêté : instant (s) où elle commence à s'approcher
    const delai = (reac: number) => { const a = pres(); jouer(a, 3, 1.5, { pose: !enGeste({ reac }) }); const k = jouer(a, 6, 0); return k.findIndex(v => v < -0.01) / k.length * 6; };
    expect(delai(REAC_FRAYE)).toBeLessThan(ALLURE.attend + 0.2); expect(delai(REAC_HEURT)).toBeGreaterThan(ALLURE.repos - 0.1);
  });
  it('un coup isolé toutes les 3 s : elle reste à sa place, sans aller-retour ; un seul : elle revient 3,5 s après', () => {
    const a = pres(); let k: number[] = []; for (let i = 0; i < 6; i++) k = k.concat(jouer(a, 0.5, 0, { pose: false }), jouer(a, 2.5, 0));
    for (let i = 1; i < k.length; i++) expect(k[i]).toBeGreaterThanOrEqual(k[i - 1]); expect(a.k).toBe(0);
    // dernier coup fini depuis 2,5 s
    expect(Math.min(...jouer(a, ALLURE.repos - 2.5 - 0.05, 0))).toBe(0); jouer(a, 9, 0); expect(a.k).toBe(-1);
  });
  it('à 0,5 m/s, une gêne passée est levée après un pas, puis il s\'arrête : elle s\'approche ; sur place, jamais', () => {
    const a = pres(); jouer(a, 0.1, 0, { court: true }); jouer(a, 1.3, 0.5); expect(a.bloque).toBe(false); expect(Math.min(...jouer(a, 3, 0.5))).toBeGreaterThan(-0.04); jouer(a, 9, 0); expect(a.k).toBe(-1);
    const b = pres(); jouer(b, 0.1, 0, { court: true }); jouer(b, 20, 0); expect(b.bloque).toBe(true); expect(b.k).toBe(0);
  });
  // hauteur à l'écran (1 : bord haut) d'un point à `f` m devant le héros, à `z` m, et `s` m plus haut dans le plan de l'image ; l'ouverture verticale (60°) ne dépend pas de l'écran
  const haut = (k: number, f: number, z: number, s = 0, W = 844, H = 390) => { const c = cadrePied(0, 0, 0, 1.3, 0, k), p = new THREE.PerspectiveCamera(cam.fov, W / H, 0.1, 100); p.position.set(0, c.haut, c.recul); p.lookAt(0, c.vise, -2); p.updateMatrixWorld(); const v = new THREE.Vector3(0, z, -f).applyMatrix4(p.matrixWorldInverse); v.y += s; return v.applyMatrix4(p.projectionMatrix).y; };
  it('à 1,2 m une bulle sort du cadre, à 2,6 m elle y tient, selfie compris ; au-delà de la portée elle tient aussi à 1,2 m', () => {
    for (const [W, H] of [[844, 390], [667, 297]]) {
      expect(haut(-1, 0, 1.82, 0.5, W, H)).toBeGreaterThan(1);
      for (const taille of [1.62, 1.75, 1.9]) { expect(haut(0, 0, taille + 0.07, 0.5, W, H)).toBeLessThan(0.75); expect(haut(0, 0, taille + 0.47, 0.5, W, H)).toBeLessThan(1); expect(haut(-1, BULLES.entre, taille + 0.07, 0.5, W, H)).toBeLessThan(0.85); }
      expect(haut(-1, 0, 2.35, 0.12, W, H)).toBeGreaterThan(1); expect(haut(0, 0, 2.35, 0.12, W, H)).toBeLessThan(0.75);
      // cœurs de câlin (2,6 à 4,1 m) : à 2,6 m ils naissent dans le cadre et en sortent en montant ; à 1,2 m ils naissent dehors
      expect(haut(0, 0, 2.6, 0, W, H)).toBeLessThan(1); expect(haut(0, 0, 4.1, 0, W, H)).toBeGreaterThan(1); expect(haut(-1, 0, 2.6, 0, W, H)).toBeGreaterThan(1);
    }
  });
});
