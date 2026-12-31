// T618 : le lointain de l'ouest découpé pour le lieu `rondpoint`, et l'Arc de l'horizon peint, qui gagne sa vraie place à l'ouest de la place.
// Le jeu entier est chargé sans navigateur (faux-page.ts) : chaque contrôle lit la scène construite.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LIEUX } from '@shared/lieux';
import { PLACE } from '@shared/zones';
import { ARC_LOIN } from '../src/decor/notables-loin';
import { CARTE_N } from '../src/decor/arbres-loin';

let S: THREE.Scene, L: typeof import('../src/lointain');
const mesh = (nom: string) => S.getObjectByName(nom) as THREE.InstancedMesh;
const rendre = () => S.onBeforeRender(null as never, S, new THREE.PerspectiveCamera(), null as never, null as never, null as never);
const ROND = LIEUX.find(z => z.nom === 'rondpoint')!;
/** Dans l'aire du lieu `rondpoint` (boîtes droites [x, y, demi-largeur, demi-hauteur]), à `m` m près. */
const dansRond = (x: number, y: number, m = 0) => ROND.aire.some(b => Math.abs(x - b[0]) <= b[2] + m && Math.abs(y - b[1]) <= b[3] + m);
/** Sommets d'un maillage de la ville lointaine dans l'aire du lieu. */
const dedans = (nom: string) => { const p = mesh(nom).geometry.attributes.position; let n = 0; for (let k = 0; k < p.count; k++) if (dansRond(p.getX(k), -p.getZ(k))) n++; return n; };

beforeAll(async () => {
  await import('../src/jeu/crochets'); const M = await import('../src/jeu/monde'); await import('../src/jeu/rendu'); S = M.scene; L = await import('../src/lointain');
});

describe('T618 : le lointain de l\'ouest est une pièce que le lieu `rondpoint` remplace', () => {
  it('plus rien de la ville lointaine dans l\'aire du lieu : chaussée qui monte, trottoirs, îlots et massifs sont dans `rondpoint-loin` et `rondpoint-massifs`', () => {
    expect(ROND.aire.every(b => b.length === 4)).toBe(true);
    expect(dedans('lointain-ville')).toBe(0);
    // témoin : la pièce découpée y est bien, et monte toujours de 8 m vers l'Arc
    const p = mesh('rondpoint-loin').geometry.attributes.position; let haut = 0, ouest = 0;
    for (let k = 0; k < p.count; k++) { ouest = Math.min(ouest, p.getX(k)); if (Math.abs(p.getZ(k)) < 13.3) haut = Math.max(haut, p.getY(k)); }
    expect(dedans('rondpoint-loin')).toBeGreaterThan(100); expect(haut).toBe(8); expect(ouest).toBeCloseTo(-905, 0);
    const im = (l: readonly number[]) => { let n = 0; for (let k = 0; k < l.length; k += CARTE_N) if (dansRond(l[k], l[k + 1])) n++; return n; };
    expect(im(L.CARTES_MASSIFS)).toBe(0); expect(im(L.MASSIFS_CHAMPS)).toBe(0);
    expect(L.MASSIFS_ROND_POINT.length / CARTE_N).toBeGreaterThan(20); expect(im(L.MASSIFS_ROND_POINT)).toBeGreaterThan(20);
    for (let k = 0; k < L.MASSIFS_ROND_POINT.length; k += CARTE_N) expect(L.MASSIFS_ROND_POINT[k]).toBeLessThan(L.CHAMPS_ZONE + 10);
  });

  it('images des massifs : un seul maillage dessiné pour `champs` et `rondpoint`, dont les témoins règlent le nombre de copies et l\'ordre', () => {
    const wm = mesh('ouest-massifs'), tb = S.getObjectByName('champs-massifs')!, th = S.getObjectByName('rondpoint-massifs')!, nb = L.MASSIFS_CHAMPS.length / CARTE_N, nh = L.MASSIFS_ROND_POINT.length / CARTE_N;
    expect(wm.isInstancedMesh).toBe(true); expect((tb as THREE.Mesh).isMesh).toBeUndefined(); expect((th as THREE.Mesh).isMesh).toBeUndefined();
    const x0 = () => wm.instanceMatrix.array[12], tout = wm.instanceMatrix.array.slice(), v0 = wm.instanceMatrix.version;
    rendre(); expect(wm.count).toBe(nb + nh); expect(x0()).toBeGreaterThan(L.CHAMPS_ZONE - 8);
    tb.visible = false; rendre(); expect(wm.count).toBe(nh); expect(x0()).toBe(tout[nb * 16 + 12]); expect(x0()).toBeLessThan(L.CHAMPS_ZONE + 10);
    th.visible = false; rendre(); expect(wm.count).toBe(0);
    tb.visible = true; rendre(); expect(wm.count).toBe(nb); expect(Array.from(wm.instanceMatrix.array)).toEqual(Array.from(tout));
    th.visible = true; rendre(); expect(wm.count).toBe(nb + nh);
    // deux envois en tout (le haut seul, puis le retour) ; rien tant qu'aucun témoin ne change
    const v1 = wm.instanceMatrix.version; rendre(); rendre(); expect(wm.instanceMatrix.version).toBe(v1); expect(v1 - v0).toBe(2);
  });

  it('chaussée de l\'avenue : la suite (x -706 à -606) reste dans la feuille des aplats ; son témoin la replie sur un point et la repose, au sommet près', () => {
    const f = mesh('aplats'), t = S.getObjectByName('rondpoint-chaussee')!, p = f.geometry.attributes.position as THREE.BufferAttribute, loin = -PLACE.halfW - 600;
    expect((t as THREE.Mesh).isMesh).toBeUndefined(); expect(mesh('champs-chaussee').isMesh).toBe(true);
    /** Sommets de la feuille sur la chaussée de la suite, au sol. */
    const suite = () => { const l: number[] = []; for (let k = 0; k < p.count; k++) if (Math.abs(p.getY(k)) < 1e-9 && Math.abs(p.getZ(k)) <= 13.5 && p.getX(k) >= loin && p.getX(k) <= L.CHAMPS_ZONE) l.push(k); return l; };
    const avant = (p.array as Float32Array).slice(), l0 = suite(), v0 = p.version; rendre(); expect(p.version).toBe(v0);
    expect(l0.length).toBe(6); expect(l0.map(k => p.getX(k)).sort((a, b) => a - b)).toEqual([loin, loin, loin, L.CHAMPS_ZONE, L.CHAMPS_ZONE, L.CHAMPS_ZONE]);
    t.visible = false; rendre(); expect(suite().length).toBe(0); expect(new Set(l0.map(k => `${p.getX(k)},${p.getY(k)},${p.getZ(k)}`)).size).toBe(1);
    // seul son bloc a bougé
    for (let k = 0; k < p.count; k++) if (!l0.includes(k)) expect(p.getX(k)).toBe(avant[3 * k]);
    const v1 = p.version; rendre(); expect(p.version).toBe(v1);
    t.visible = true; rendre(); expect(Array.from(p.array as Float32Array)).toEqual(Array.from(avant));
  });
});

describe('T618 : l\'Arc de l\'horizon peint', () => {
  const H = 2.4;
  let pano: THREE.Mesh, pos: THREE.BufferAttribute, s: number, ouest: THREE.Object3D, temoin: THREE.Object3D;
  const poser = (x: number, y: number, h = H) => { const cam = new THREE.PerspectiveCamera(); cam.position.set(x, h, -y); (pano.onBeforeRender as unknown as (r: null, s: null, c: THREE.Camera) => void)(null, null, cam); };
  const coins = () => [0, 1, 2, 3].map(k => new THREE.Vector3().fromBufferAttribute(pos, s + k).add(pano.position));
  /** Ce que la caméra en (x, y, h) voit de la carte : cap de son milieu, élévation du pied et du haut, largeur (degrés), distance (m). */
  const vue = (x: number, y: number, h = H) => { poser(x, y, h); const c = coins().map(q => q.sub(new THREE.Vector3(x, h, -y))), bas = c[0].clone().add(c[1]).multiplyScalar(0.5), haut = c[2].clone().add(c[3]).multiplyScalar(0.5), d = Math.hypot(bas.x, bas.z), deg = 180 / Math.PI;
    return { cap: Math.atan2(-bas.z, bas.x) * deg, pied: Math.atan2(bas.y, d) * deg, haut: Math.atan2(haut.y, Math.hypot(haut.x, haut.z)) * deg, large: 2 * Math.atan(c[0].distanceTo(c[1]) / 2 / d) * deg, dist: d }; };
  /** La même, calculée du relevé : l'Arc en (x, y) de `ARC_LOIN`, pied à `pied` m. */
  const vraie = (x: number, y: number, pied = 0, h = H) => { const d = Math.hypot(ARC_LOIN.x - x, ARC_LOIN.y - y), deg = 180 / Math.PI;
    return { cap: Math.atan2(ARC_LOIN.y - y, ARC_LOIN.x - x) * deg, pied: Math.atan2(pied - h, d) * deg, haut: Math.atan2(pied + ARC_LOIN.h - h, d) * deg, large: 2 * Math.atan(ARC_LOIN.l / 2 / d) * deg, dist: d }; };
  const ecart = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180);
  beforeAll(() => { pano = mesh('lointain-panorama'); pos = pano.geometry.attributes.position as THREE.BufferAttribute; s = (pano.geometry.userData.arc as { s: number }).s; ouest = S.getObjectByName('rondpoint-loin')!; temoin = S.getObjectByName('arc-loin')!; });

  it('la carte a les cotes du relevé : l\'Arc peint y occupe 92 % (44,8 m de large, 50 m de haut)', () => {
    expect(ARC_LOIN.l * 0.923).toBeCloseTo(44.82, 0); expect(ARC_LOIN.h * 0.92).toBeCloseTo(50, 0); expect([ARC_LOIN.x, ARC_LOIN.y]).toEqual([-2124.7, -3.5]);
  });

  it('sur la place rien ne change : la carte de toujours, au sommet près, d\'où qu\'on regarde', () => {
    for (const [x, y, h] of [[0, 0, 2.4], [-PLACE.halfW, 0, 2.4], [PLACE.halfW, 150, 2.4], [-60, -170, 30], [-PLACE.halfW, PLACE.halfH, 8]]) { poser(x, y, h);
      expect(pano.position.toArray()).toEqual([0, 0, 0]);
      expect(coins().map(c => c.toArray())).toEqual([[-906, 7.5, -10], [-906, 7.5, 10], [-906, 28.5, 10], [-906, 28.5, -10]]); }
    // ailleurs qu'à l'ouest (rue Royale, jardin) elle suit l'horizon comme avant
    poser(0, 500); expect(coins()[0].toArray()).toEqual([-906, 7.5, -10 - (500 - PLACE.halfH)]);
    poser(400, 0); expect(coins()[0].toArray()).toEqual([-906 + 400 - PLACE.halfW, 7.5, -10]);
  });

  it('à l\'ouest, sa vraie place et sa vraie taille jusqu\'à la porte de l\'Étoile (x -1890), lieu plat : cap, pied au sol, haut et largeur', () => {
    ouest.visible = false;
    for (const x of [-PLACE.halfW - ARC_LOIN.fondu, -450, -700, -1000, -1235, -1465, -1700, -1889]) for (const y of [-3, 12]) { const v = vue(x, y), w = vraie(x, y);
      expect(ecart(v.cap, w.cap)).toBeLessThan(0.02); expect(Math.abs(v.pied - w.pied)).toBeLessThan(0.02); expect(Math.abs(v.haut - w.haut)).toBeLessThan(0.02); expect(Math.abs(v.large - w.large)).toBeLessThan(0.02);
      // devant le plan lointain de la caméra ; à moins de 890 m, à sa vraie distance (les façades des lieux la cachent comme elles cacheraient l'Arc)
      expect(v.dist).toBeLessThan(900); if (w.dist < 890) expect(Math.abs(v.dist - w.dist)).toBeLessThan(0.01); }
    // de x -1889 l'Arc tient 12° de haut : la carte fixe d'avant en montrait 1,5
    expect(vue(-1889, -3).haut).toBeGreaterThan(12);
    ouest.visible = true;
  });

  it('tant que la chaussée qui monte est dessinée, il est posé sur la butte ; plus à l\'ouest que sa crête, au sol', () => {
    for (const x of [-320, -450, -600, -700]) { const v = vue(x, -3), w = vraie(x, -3, ARC_LOIN.butte); expect(Math.abs(v.pied - w.pied)).toBeLessThan(0.02); expect(Math.abs(v.haut - w.haut)).toBeLessThan(0.02); }
    for (const x of [-710, -900]) expect(Math.abs(vue(x, -3).pied - vraie(x, -3).pied)).toBeLessThan(0.02);
    // la pièce cachée par un lieu (`remplace`) ou retirée avec la place (`zc`) : au sol, dans la même image
    const butte = vue(-450, -3).pied; ouest.visible = false; const sol = vue(-450, -3).pied; ouest.visible = true; ouest.userData.zc = 4; const sol2 = vue(-450, -3).pied; ouest.userData.zc = 0;
    expect(sol).toBeLessThan(0); expect(sol2).toBe(sol); expect(butte - sol).toBeGreaterThan(0.4); expect(butte - sol).toBeLessThan(0.6);
  });

  it('il ne saute pas : de la place à x -1890, par pas de 0,2 m, ni son cap, ni son pied, ni son haut, ni sa largeur ne bougent de plus de 0,02°', () => {
    for (const pente of [true, false]) { ouest.visible = pente; let avant = vue(-PLACE.halfW + 20, -3), pire = 0;
      // la butte quitte la carte à sa crête : jamais atteinte, pièce dessinée, en jeu (on est alors dans le lieu, qui la remplace) ; on la saute ici
      for (let x = -PLACE.halfW + 20; x > -1890; x -= 0.2) { if (pente && x < ARC_LOIN.crete + 0.3) break; const v = vue(x, -3);
        pire = Math.max(pire, ecart(v.cap, avant.cap), Math.abs(v.pied - avant.pied), Math.abs(v.haut - avant.haut), Math.abs(v.large - avant.large)); avant = v; }
      expect(pire).toBeLessThan(0.02); expect(pire).toBeGreaterThan(0); }
    ouest.visible = true;
    // et la largeur ne passe jamais par zéro dans le fondu (coins appariés du bon côté)
    for (let x = -PLACE.halfW; x > -PLACE.halfW - ARC_LOIN.fondu; x -= 5) expect(vue(x, -3).large).toBeGreaterThan(1.1);
  });

  it('il se replie quand un lieu remplace `arc-loin` et revient ; caméra fixe, rien n\'est renvoyé', () => {
    const aire = () => { const c = coins(); return c[0].distanceTo(c[1]) * c[0].distanceTo(c[3]); };
    for (const x of [0, -800, -1750]) { poser(x, -3); expect(aire()).toBeGreaterThan(400);
      temoin.visible = false; poser(x, -3); expect(aire()).toBe(0);
      const v = pos.version; poser(x, -3); expect(pos.version).toBe(v);
      temoin.visible = true; poser(x, -3); expect(aire()).toBeGreaterThan(400); const w = pos.version; poser(x, -3); expect(pos.version).toBe(w); }
    poser(0, 0);
  });
});
