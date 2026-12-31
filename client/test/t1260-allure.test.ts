// T1260 : la caméra à pied suit l'allure (src/jeu/allure-vue.ts, `cadrePied` de src/tuning.ts) : plus près à l'arrêt, inchangée en marche, un peu plus loin au sprint.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ALLURE, AUTOUR, contreVoiture, creerAllure, oublierAllure, pasAllure, type Allure } from '../src/jeu/allure-vue';
import { creerRegard, poserRegard, REGARD } from '../src/jeu/regard';
import { CAM_LARGE, CAM_PRES, CAM_SPRINT, cadreAuto, cadrePied, cam, foot, reculPied } from '../src/tuning';
import { glisseMur, PRES_MIN } from '../src/zones/camera-mur';

const RENDU = Object.values((import.meta as unknown as { glob: (f: string, o: object) => Record<string, string> }).glob('../src/jeu/rendu.ts', { query: '?raw', import: 'default', eager: true }))[0];
/** `s` secondes à la vitesse `v` ; rend les valeurs de chaque image. */
const jouer = (a: Allure, s: number, v: number, { sprint = 0, libre = true, pose = true, court = false, hz = 60 } = {}) => { const k: number[] = []; for (let i = 0; i < Math.round(s * hz); i++) k.push(pasAllure(a, v, sprint, libre, pose, court, 1 / hz)); return k; };
const pres = () => { const a = creerAllure(); jouer(a, 6, 0); return a; };

describe('T1260 : les états', () => {
  it('arrêté, elle attend 0,8 s puis s\'approche ; elle y est à 90 % en 2,5 s au plus, et s\'y pose exactement', () => {
    const a = creerAllure(), k = jouer(a, 6, 0);
    expect(k[Math.floor(ALLURE.attend * 60) - 2]).toBe(0); expect(k[Math.round((ALLURE.attend + 1.6) * 60)]).toBeLessThan(-0.9); expect(k[60]).toBeGreaterThan(-0.3); expect(a.k).toBe(-1);
  });
  it('en marche, exactement le cadre de T1120', () => {
    const a = creerAllure(); expect(jouer(a, 3, 2.2).every(k => k === 0)).toBe(true);
    expect({ ...cadrePied(0, 0, 0, 1.3, 0, a.k) }).toEqual({ recul: 2.6, haut: 1.92, cote: 0.3, vise: foot.camVise });
  });
  it('au sprint, elle recule jusqu\'à 3 m, puis revient en marche exactement à sa place', () => {
    const a = creerAllure(); jouer(a, 4, 5, { sprint: 1 }); expect(a.k).toBe(1); expect(cadrePied(0, 0, 0, 1.3, 0, a.k).recul).toBe(CAM_SPRINT.dist); jouer(a, 4, 2.2); expect(a.k).toBe(0);
  });
  it('reparti, elle est revenue à 90 % en moins de 0,6 s, bien plus vite qu\'elle ne s\'approche', () => {
    const k = jouer(pres(), 1, 2); expect(k[35]).toBeGreaterThan(-0.1); expect(k[5]).toBeGreaterThan(-0.95); expect(ALLURE.retour).toBeGreaterThan(2 * ALLURE.approche);
  });
  it('un geste, une chute ou une vue à part la renvoient à sa place ; au volant tout est oublié', () => {
    for (const o of [{ pose: false }, { libre: false }]) { const a = pres(); jouer(a, 2, 0, o); expect(a.k).toBe(0); }
    const a = pres(); oublierAllure(a); expect(a).toEqual(creerAllure());
  });
});

describe('T1260 : les transitions', () => {
  it('même trajet à 30, 60 et 120 images par seconde', () => {
    const fin = (hz: number) => { const a = creerAllure(), r: number[] = []; for (const [s, v, sprint] of [[2, 0, 0], [0.3, 2, 0], [0.5, 5, 1], [1.5, 0, 0]] as const) { jouer(a, s, v, { hz, sprint }); r.push(a.k); } return r; };
    // l'attente se compte en images entières : une image à 30 par seconde de décalage au plus
    const b = fin(120); for (const hz of [30, 60]) fin(hz).forEach((k, i) => expect(Math.abs(k - b[i]), `${hz} ${i}`).toBeLessThan(0.035));
  });
  it('à chaque image, le recul bouge de moins de 3,3 cm à 60 et 1,7 cm à 120 images par seconde, même coupé au milieu', () => {
    for (const hz of [60, 120]) { const a = creerAllure(); let av = foot.camDist, max = 0; const suivre = (k: number[]) => { for (const q of k) { const d = reculPied(q); max = Math.max(max, Math.abs(d - av)); av = d; } };
      suivre(jouer(a, 1.4, 0, { hz })); suivre(jouer(a, 0.1, 2, { hz })); suivre(jouer(a, 3, 0, { hz })); suivre(jouer(a, 0.4, 2, { hz })); suivre(jouer(a, 1.5, 5, { hz, sprint: 1 })); suivre(jouer(a, 4, 0, { hz }));
      expect(max, `${hz}`).toBeLessThan(1.95 / hz); expect(max).toBeGreaterThan(0.2 / hz); }
  });
  it('sans pompage : des arrêts de 0,7 s répétés ne la font jamais approcher ; témoin : 1,5 s, si', () => {
    const cycle = (s: number) => { const a = creerAllure(); let bas = 0; for (let i = 0; i < 8; i++) bas = Math.min(bas, ...jouer(a, s, 0), ...jouer(a, 0.4, 2)); return bas; };
    expect(cycle(0.7)).toBe(0); expect(cycle(1.5)).toBeLessThan(-0.3);
  });
  it('autour de chaque seuil, une vitesse qui tremble ne la fait pas changer d\'avis', () => {
    for (const s of [ALLURE.immobile, ALLURE.part - 0.06]) { const a = pres(); for (let i = 0; i < 240; i++) expect(pasAllure(a, s + 0.05 * Math.sin(i / 3), 0, true, true, false, 1 / 60)).toBe(-1); }
    // en marche très lente (entre les deux seuils), elle ne s'approche pas d'elle-même
    expect(jouer(creerAllure(), 5, 0.4).every(k => k === 0)).toBe(true);
  });
  it('un mur ou une voiture la renvoie une seule fois : elle ne revient pas avant le prochain pas du héros', () => {
    const a = pres(); jouer(a, 0.1, 0, { court: true }); const k = jouer(a, 5, 0); for (let i = 1; i < k.length; i++) expect(k[i]).toBeGreaterThanOrEqual(k[i - 1]); expect(a.k).toBe(0);
    jouer(a, 0.2, 2); jouer(a, 6, 0); expect(a.k).toBe(-1);
  });
});

describe('T1260 : murs, voitures, sol', () => {
  it('jamais plus près que PRES_MIN contre une façade, à toute allure ; sans le recul réel, si (témoin)', () => {
    // une façade dont l'aire libre s'arrête à x = 0 : la caméra derrière un héros qui regarde vers +x y entrerait
    const z = { aire: [{ x: 50, y: 0, hw: 50, hh: 50 }], cat: { murs: [], x: -99, y: 0, nx: 1, ny: 0 } } as unknown as Parameters<typeof glisseMur>[0];
    let touche = 0;
    for (const k of [-1, -0.5, 0, 0.5, 1]) for (let x = 0.2; x < 3; x += 0.05) { const r = reculPied(k), g = glisseMur(z, x - r, 0, 1, 0, [0, 0], r); if (g[0] > 0) touche++; expect(r - g[0], `${k} ${x}`).toBeGreaterThanOrEqual(PRES_MIN - 1e-6); }
    expect(touche).toBeGreaterThan(20); expect(CAM_PRES.dist).toBeGreaterThan(PRES_MIN);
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
});

describe('T1260 : le cadre à l\'arrêt', () => {
  const camera = new THREE.PerspectiveCamera(cam.fov, 844 / 390, 0.5, 1600), p = new THREE.Vector3();
  const voir = (k: number, x: number, z: number, y = 0) => { const c = cadrePied(0, 0, 0, 1.3, 0, k); camera.position.set(-c.recul, c.haut, c.cote); camera.lookAt(2, c.vise, c.cote); camera.updateMatrixWorld(); return p.set(x, z, -y).project(camera); };
  it('les pieds restent dans l\'image et la tête (1,9 m au plus) sous le haut', () => { expect(voir(-1, 0, 0).y / 2 + 0.5).toBeGreaterThan(0.04); expect(voir(-1, 0, 1.9).y / 2 + 0.5).toBeLessThan(0.85); });
  it('le visage de qui est à 1,2 ou 1,5 m devant sort de derrière sa tête ; en marche, non (témoin)', () => {
    // écart à l'écran entre les deux têtes, en demi-largeurs de tête (0,1 m) du héros : au-delà de 1, l'axe du visage est à découvert
    const ecart = (k: number, d: number) => { const moi = voir(k, 0, 1.65).x, tete = voir(k, 0, 1.65, -0.1).x - moi; return (voir(k, d, 1.65).x - moi) / tete; };
    for (const d of [1.2, 1.5]) { expect(ecart(-1, d), `${d}`).toBeGreaterThan(2); expect(ecart(0, d)).toBeLessThan(1.3); }
  });
});

describe('T1260 : les vues qui ne changent pas', () => {
  it('vue large et moto ne dépendent pas de l\'allure', () => {
    for (const k of [-1, 0, 1]) expect({ ...cadrePied(0, 0, 0, 1.3, 1, k) }).toEqual({ recul: CAM_LARGE.dist, haut: CAM_LARGE.height, cote: 0, vise: CAM_LARGE.vise });
    expect({ ...cadreAuto(0, true) }).toMatchObject({ recul: 5.16, haut: 2.44, vise: 1.1 });
  });
  it('au rendu, l\'allure n\'agit que dans la vue à pied ordinaire, sur la caméra seule', () => {
    expect(RENDU).toMatch(/const ordinaire = seul && engin === 0 && camBal < 0\.05 && duoCamK\(\) <= 0\.001;/); expect(RENDU).toMatch(/pasAllure\(allureVue, speed, partSprint\(\), ordinaire, /);
    expect(RENDU.match(/\bal\b/g)!.filter(Boolean).length).toBe((RENDU.match(/const al = |camLarge, al\)|reculPied\(al\)/g) ?? []).length);
  });
});
