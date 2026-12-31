// L'allure de l'influenceur (T870b) et de la dame aux pigeons (T872b) : un geste par numéro, aucun saut, le doigt sur le trépied, un trépied
// qui glisse et finit dans sa main, l'index qui s'arrête sur vous, des miettes qui tombent et restent, et la volée qui suit sans se téléporter.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Caractere, Caracteres } from '@shared/comportements/caracteres/etat';
import { MARCHE, PIED, PORTEE, POUSSE, RESTE, SUIT, TREPIED } from '@shared/comportements/caracteres/influenceur';
import { COMPTE, DOIGT, INDEX, MANQUE, SEME } from '@shared/comportements/caracteres/pigeons';
import { INFLUENCEUR, PIGEONS } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import type { Ped } from '@shared/peds';
import { suivre } from '@shared/pigeons';
import { groundAt } from '@shared/world';
import { buildStreetLife } from '../src/densite';
import { APPUI, type Atelier } from '../src/personnages/caracteres/allure';
import { pied } from '../src/personnages/caracteres/influenceur';
import { buildObjets, lecteur } from '../src/personnages/caracteres/objets';
import { capIndex, DURE, JET, leve, poignees, STOP } from '../src/personnages/caracteres/pigeons';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { B } from '../src/personnages/squelette';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

let bc: Banc;
const QUI = [INFLUENCEUR, PIGEONS];
beforeAll(async () => { bc = await banc(12); await chargerPaquet(bc, true); for (let i = 0; i < 12; i++) bc.P.habiller(i, ALLURES[QUI[i % 2]].habit); bc.P.commit(0, 0); }, 60000);
const NUMEROS: Record<number, number[]> = {
  [INFLUENCEUR]: [G.REPOS, G.TROIS_PAS, G.NATUREL, G.ECRAN, G.REFAIT, G.TREPIED, G.RESTEZ, G.TREPIED_PORTE],
  [PIGEONS]: [G.REPOS, G.SEME, G.COUPABLE, G.COMPTE_VOL, G.INDEX_PIGEONS, G.MIETTES],
};

/** Joue l'allure entière, comme le jeu (allures.ts) : `fixes`, la pose, puis `objets` ; `mats` : ce qui est posé à la dernière image. */
function scene(qui: number, hz = 60) {
  const mats: (THREE.Matrix4 | null)[] = [], i = 4 + QUI.indexOf(qui), k = lecteur((n, b, o, r) => bc.P.os(n, b, o, r));
  const atelier = { objet() { const n = mats.push(null) - 1; return { poser(m: THREE.Matrix4) { mats[n] = m.clone(); } }; }, vetement() { /* cousu ailleurs */ } } as unknown as Atelier;
  const poseFixe = ALLURES[qui].fixes?.(atelier), fixes = mats.length, maj = ALLURES[qui].objets!(atelier);
  const c = { qui, rang: 3, e: 0, geste: 0, tg: 0, cas: 0, ax: 0, ay: 0, ah: 0, k: 0, note: 0, face: 0 } as Caractere, s = { c: [], t: 900 } as unknown as Caracteres, st = { x: 0, y: 0, h: 0, vx: 0, vy: 0 }, but = { x: 0, y: 0, z: 0 };
  return { c, s, st, mats, fixes, joue(secondes: number, vu?: () => void) {
    for (let n = 0; n < Math.round(secondes * hz); n++) {
      s.t += 1 / hz; mats.fill(null); poseFixe?.(c, 1 / hz); const cas = ALLURES[qui].vise!(c, { st } as Ped, s, but), dx = but.x - st.x, dy = but.y - st.y, co = Math.cos(st.h), si = Math.sin(st.h);
      bc.P.pose(i, { x: st.x, y: st.y, h: st.h, phase: 0, speed: 0, carac: qui, geste: c.geste, gesteT: c.tg, maintien: APPUI, viseX: dx * co + dy * si, viseY: but.z, viseZ: dx * si - dy * co, viseCas: cas }, s.t);
      expect(k.lire(i)).toBe(true); maj(c, k, { st } as Ped, 1 / hz, { s, volume: 0 }); c.tg += 1 / hz; vu?.();
    }
  }, main(): THREE.Vector3 { const p = new THREE.Vector3(); k.main(true, p, new THREE.Vector3()); return p; }, visage: (): THREE.Vector3 => new THREE.Vector3(0, 1.65, 0).applyMatrix4(k.os(B.head)) };
}
const ou = (m: THREE.Matrix4 | null): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(m!);

describe('les deux', () => {
  it('un geste pour chaque numéro de leur conduite', () => { for (const q of QUI) for (const g of NUMEROS[q]) expect(ALLURES[q].gestes[g], `${q} ${g}`).toBeDefined(); });
  it('changer de geste, être coupé, partir : ni main ni pied ne saute (60 et 120 images/s)', () => {
    for (const hz of [60, 120]) for (const q of QUI) {
      const n = hz / 60, m = marcheur(bc, 6 + QUI.indexOf(q), 6 + QUI.indexOf(q), hz), v = { x: 0.6, z: -0.3, cas: 1 };
      const p = (geste: number, k: number) => ({ carac: q, geste, gesteT: k / hz, maintien: APPUI, viseX: v.x, viseY: 0, viseZ: v.z, viseCas: q === PIGEONS ? k / hz : v.cas });
      m.pas('', 60, 0, 4, k => p(G.REPOS, k));
      for (const f of [150, 7, 25]) for (const g of NUMEROS[q]) m.pas('g', f * n, 0, 4, k => p(g, k));
      m.pas('g', 40 * n, 1.2, 4, k => p(NUMEROS[q][1], k)); m.pas('sortie', 60 * n, 0, 4);
      // il perd son rôle d'un coup (jamais en vue) : la main tombe du bord du chapeau au pas de COUPE, 0,092 m par image à 60 Hz
      expect(m.sauts['sortie mains'], `sortie ${q} ${hz}`).toBeLessThan(hz === 60 ? 0.1 : 0.055); const dit = `${q} à ${hz} : ${JSON.stringify(m.sauts)}`; expect(m.sauts['g mains'], dit).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(m.sauts['g pieds'], dit).toBeLessThan(hz === 60 ? 0.08 : 0.045);
    }
  });
});

describe('influenceur : le trépied', () => {
  const pose = (e: number) => { const s = scene(INFLUENCEUR); Object.assign(s.c, { e, ax: PIED.x, ay: PIED.y, ah: Math.PI / 2 }); Object.assign(s.st, { x: PIED.x - 0.62, y: PIED.y, h: 0 }); return s; };
  it('debout au sol, là où dit la conduite, et rien tant qu\'il n\'est pas posé', () => {
    const s = pose(MARCHE); s.joue(0.2); for (let n = 0; n < s.fixes; n++) expect(s.mats[n]).not.toBeNull();
    const p = ou(s.mats[0]); expect(Math.hypot(p.x - PIED.x, p.z + PIED.y)).toBeLessThan(0.001);
    const patin = new THREE.Vector3(0, -1, 0).applyMatrix4(s.mats[0]!); expect(Math.abs(patin.y - groundAt(PIED.x, PIED.y))).toBeLessThan(0.03);
    s.c.ah = 0; s.joue(0.05); for (let n = 0; n < s.fixes; n++) expect(s.mats[n]).toBeNull();
  });
  it('le doigt touche le montant pendant toute la poussée, et le trépied glisse sans saut jusqu\'à sa nouvelle place', () => {
    for (const d of [0.55, 0.62, PORTEE]) {
      const s = pose(TREPIED); s.st.x = PIED.x - d; s.joue(0.5); s.c.geste = G.TREPIED; s.c.tg = 0; let avant = ou(s.mats[0]), saut = 0, ecart = 0;
      const vu = (): void => { const p = ou(s.mats[0]), m = s.main(); saut = Math.max(saut, p.distanceTo(avant)); avant = p; if (s.c.geste === G.TREPIED && s.c.tg > 0.42 && s.c.tg < 0.7) ecart = Math.max(ecart, Math.hypot(p.x - m.x, p.z - m.z)); };
      s.joue(1, vu); s.c.ax = PIED.x + POUSSE; s.c.geste = G.REPOS; s.c.tg = 0; s.joue(1, vu);
      expect(ou(s.mats[0]).x - PIED.x, `${d}`).toBeCloseTo(POUSSE, 2); expect(saut, `${d} saut`).toBeLessThan(0.035); expect(ecart, `${d} doigt`).toBeLessThan(0.3);
    }
  });
  it('pris en main puis reposé, il ne saute pas ; porté, il ne touche pas le sol et l\'écran le regarde', () => {
    const s = pose(SUIT); s.joue(0.5); let avant = ou(s.mats[3]), saut = 0; const vu = (): void => { const p = ou(s.mats[3]); saut = Math.max(saut, p.distanceTo(avant)); avant = p; };
    s.c.cas = 1; s.c.geste = G.TREPIED_PORTE; s.c.ax = s.st.x; s.c.ay = s.st.y; s.joue(1.5, vu);
    expect(ou(s.mats[3]).distanceTo(s.main())).toBeLessThan(0.3); for (let n = 0; n < 3; n++) expect(new THREE.Vector3(0, -1, 0).applyMatrix4(s.mats[n]!).y - groundAt(s.st.x, s.st.y)).toBeGreaterThan(0.02);
    const ecran = new THREE.Vector3(1, 0, 0).transformDirection(s.mats[5]!), t = s.visage().sub(ou(s.mats[5])).normalize(); expect(ecran.dot(t)).toBeGreaterThan(0.7);
    s.c.cas = 0; s.c.ax = PIED.x; s.c.ay = PIED.y; s.c.geste = G.REPOS; s.joue(1.5, vu); expect(saut).toBeLessThan(0.12); expect(pied.x).toBeCloseTo(PIED.x, 2);
  });
  it('« restez » : le téléphone se tourne vers vous, sinon il le suit', () => {
    const s = pose(RESTE); Object.assign(s.c, { k: PIED.x + 3, note: PIED.y, geste: G.ECRAN }); s.joue(1.5); const cap = (): number => new THREE.Vector3(1, 0, 0).transformDirection(s.mats[5]!).x;
    expect(cap()).toBeLessThan(-0.95); s.c.geste = G.RESTEZ; s.c.tg = 0; s.joue(2.5); expect(cap()).toBeGreaterThan(0.95);
  });
});

describe('dame aux pigeons', () => {
  it('l\'index part de son vol, ne revient jamais en arrière, et s\'arrête sur vous', () => {
    for (const de of [-1.2, 0.6, 1.2]) { let a = Math.abs(capIndex(0, de)); expect(a).toBeCloseTo(Math.abs(de), 6); for (let t = 0; t < STOP; t += 1 / 120) { const b = Math.abs(capIndex(t, de)); expect(b).toBeLessThanOrEqual(a + 1e-9); expect(a - b).toBeLessThan(0.08); a = b; } expect(a).toBeLessThan(0.02); expect(Math.abs(capIndex(STOP, de))).toBe(0); }
    // le doigt : d'abord du côté du vol (à sa gauche), puis droit devant elle
    const s = scene(PIGEONS); Object.assign(s.c, { e: COMPTE, ax: 1.1, ay: 2.8, geste: G.COMPTE_VOL }); s.joue(1); s.c.e = INDEX; s.c.geste = G.INDEX_PIGEONS; s.c.tg = 0; const cote = (): number => -s.main().z;
    s.joue(0.4); const vol = cote(); s.joue(2.6); expect(vol - cote()).toBeGreaterThan(0.2);
    // B1460 : tendu vers vous, le gant se lit de la caméra du jeu : à hauteur d'épaule, plus grand que nature ; il revient à sa taille d'un mouvement
    const grand = (): number => new THREE.Vector3().setFromMatrixColumn(s.mats[1]!, 1).length();
    expect(s.main().y).toBeGreaterThan(1.3); expect(grand()).toBeCloseTo(1.8, 2);
    s.c.geste = G.COMPTE_VOL; for (let a = grand(); a > 1.001;) { s.joue(1 / 60); expect(a - grand()).toBeLessThan(0.08); expect(grand()).toBeLessThan(a); a = grand(); }
  });
  it('elle compte : la grande main près du visage, tournée vers vous ; un doigt par oiseau, celui de Monique essaie et retombe', () => {
    const s = scene(PIGEONS), leves = (): number => s.mats.slice(4, 9).filter(m => new THREE.Vector3().setFromMatrixColumn(m!, 1).y > 1.4).length;
    Object.assign(s.c, { e: COMPTE, geste: G.COMPTE_VOL });
    for (let n = 0; n <= 4; n++) { s.joue(n ? DOIGT : 0.4); expect(leves(), `${n}`).toBe(n); }
    s.joue(MANQUE + 1 - s.c.tg); expect(leves()).toBe(4);
    const v = s.visage(), q = ou(s.mats[3]); expect(Math.abs(q.y - v.y)).toBeLessThan(0.2); expect(Math.abs(q.z - v.z)).toBeGreaterThan(0.2); expect(q.x).toBeGreaterThan(v.x);
    // d'un tiers de la hauteur de sa tête à la vraie taille, elle passe au double ; coupée, elle se referme sans rester en l'air
    expect(new THREE.Vector3().setFromMatrixColumn(s.mats[3]!, 1).length()).toBeGreaterThan(2);
    s.c.geste = G.REPOS; s.c.tg = 0; let avant = 9; s.joue(0.4, () => { const m = s.mats[3], t = m ? new THREE.Vector3().setFromMatrixColumn(m, 1).length() : 0; expect(t).toBeLessThanOrEqual(avant); if (avant < 9) expect(avant - t).toBeLessThan(0.16); avant = t; });
    expect(s.mats.slice(3, 9)).toEqual([null, null, null, null, null, null]);
    for (let n = 0; n < 5; n++) for (let t = 0; t < 5; t += 1 / 60) expect(Math.abs(leve(n, t + 1 / 60) - leve(n, t))).toBeLessThan(0.15);
  });
  it('les miettes quittent sa main, tombent, restent au sol, puis disparaissent', () => {
    for (const q of poignees) q.age = 1e9;
    const s = scene(PIGEONS); s.s.t = 260; s.c.e = SEME; s.c.geste = G.SEME; const vues = (): number[] => poignees.flatMap((q, n) => q.age < DURE + 0.6 ? [n] : []);
    s.joue(1.2); expect(vues()).toHaveLength(0); let depart: THREE.Vector3 | null = null, main = new THREE.Vector3();
    s.joue(0.3, () => { if (!depart && vues().length) { const q = poignees[vues()[0]]; depart = new THREE.Vector3(q.x, q.z, -q.y); main = s.main(); } }); expect(vues()).toHaveLength(1); expect(depart!.distanceTo(main)).toBeLessThan(0.25);
    s.c.geste = G.COUPABLE; s.joue(1); const q = poignees[vues()[0]]; expect(q.z).toBe(q.sol); expect(Math.hypot(q.x, q.y)).toBeGreaterThan(0.7); expect(Math.hypot(q.x, q.y)).toBeLessThan(2.2);
    s.joue(DURE - 2); expect(vues()).toHaveLength(1); s.joue(2); expect(vues()).toHaveLength(0);
  });
  it('la grande poignée part une seule fois, à vos pieds', () => {
    for (const q of poignees) q.age = 1e9;
    const s = scene(PIGEONS); s.c.e = 5; s.c.geste = G.MIETTES; s.c.tg = 0; s.joue(JET - 0.1); expect(poignees.filter(q => q.age < 100)).toHaveLength(0);
    s.joue(3); const l = poignees.filter(q => q.age < 100); expect(l).toHaveLength(2); for (const q of l) { expect(q.x).toBeGreaterThan(1.3); expect(q.x).toBeLessThan(2.4); }
  });
});

describe('le maillage commun', () => {
  it('posé mais hors de la vue, il ne part pas à la carte graphique', () => {
    const o = buildObjets(new THREE.Scene(), [a => { const b = a.objet(new THREE.BoxGeometry(1, 1, 1)); b.poser(new THREE.Matrix4()); }]);
    o.fin(true); expect(o.mesh.visible).toBe(true); o.lots[0].vider(); o.fin(true); expect(o.mesh.visible).toBe(false);
    const q = buildObjets(new THREE.Scene(), [a => { a.objet(new THREE.BoxGeometry(1, 1, 1)).poser(new THREE.Matrix4()); }]); q.fin(false); expect(q.mesh.visible).toBe(false);
  });
});

describe('la volée qui suit', () => {
  it('aucun oiseau ne se téléporte, ni en suivant, ni en repartant ; ils restent près de vous, jamais dans vos jambes', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const sc = new THREE.Scene(), vie = buildStreetLife(sc), im = sc.children.find(o => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count === vie.birds) as THREE.InstancedMesh, f = vie.vols[0];
    const cam = new THREE.PerspectiveCamera(70, 2, 0.1, 400), foc = { x: f.a[0] + 8, y: f.a[1] }, M = new THREE.Matrix4(), P = new THREE.Vector3(); let t = 100, avant: THREE.Vector3[] = [], saut = 0, pres = 9, loin = 0;
    const image = (juge: boolean): void => {
      // à 30 m : au-delà de 50 m un oiseau n'est plus envoyé (T1226)
      t += 1 / 60; cam.position.set(foc.x, 30, -foc.y); cam.lookAt(foc.x, 0, -foc.y); cam.updateMatrixWorld(); vie.update(t, cam, foc as never, [], undefined as never);
      expect(im.count, 'la volée est dessinée').toBeGreaterThanOrEqual(f.n);
      const l: THREE.Vector3[] = []; for (let n = 0; n < f.n; n++) { im.getMatrixAt(n, M); l.push(P.setFromMatrixPosition(M).clone()); }
      if (juge) l.forEach((p, n) => { saut = Math.max(saut, p.distanceTo(avant[n])); }); avant = l;
    };
    for (let n = 0; n < 60; n++) image(false);
    suivre(f, 6); for (let n = 0; n < 340; n++) { if (n > 60) foc.x += 1.4 / 60; image(true); if (n > 240) for (const p of avant) { const d = Math.hypot(p.x - foc.x, p.z + foc.y); pres = Math.min(pres, d); loin = Math.max(loin, d); } }
    expect(f.suit).toBeGreaterThan(0); expect(pres).toBeGreaterThan(0.6); expect(loin).toBeLessThan(7); for (let n = 0; n < 400; n++) image(true); expect(f.suit).toBeLessThanOrEqual(0); expect(saut).toBeLessThan(0.6);
    vi.restoreAllMocks();
  });
  it('fin de la suite en courant à 5 m/s : ceux qui voletaient montent de là où ils sont, sans tomber ni fermer les ailes d’un coup', () => {
    for (const hz of [60, 120]) {
      const sc = new THREE.Scene(), vie = buildStreetLife(sc), im = sc.getObjectByName('pigeons') as THREE.InstancedMesh, f = vie.vols[0], vies = im.geometry.getAttribute('aVie');
      const cam = new THREE.PerspectiveCamera(70, 2, 0.1, 400), foc = { x: f.a[0] + 8, y: f.a[1], vx: 0, vy: 0 }, M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3();
      let t = 100, avant: { p: THREE.Vector3; c: THREE.Vector3; o: number; b: number }[] = [], dz = 0, dp = 0, dc = 0, dO = 0, dB = 0, chute = 0, ouverts = 0, haut = 0;
      const image = (juge: boolean): void => {
        t += 1 / hz; cam.position.set(foc.x, 30, -foc.y); cam.lookAt(foc.x, 0, -foc.y); cam.updateMatrixWorld(); vie.update(t, cam, foc as never, [], undefined as never);
        expect(im.count, 'la volée est dessinée').toBeGreaterThanOrEqual(f.n);
        const l: typeof avant = []; for (let n = 0; n < f.n; n++) { im.getMatrixAt(n, M); M.decompose(P, Q, S); l.push({ p: P.clone(), c: V.set(1, 0, 0).applyQuaternion(Q).clone(), o: vies.getX(n), b: vies.getX(n) * vies.getY(n) }); }
        if (juge) l.forEach((q, n) => { const a = avant[n]; dz = Math.max(dz, Math.abs(q.p.y - a.p.y)); dp = Math.max(dp, q.p.distanceTo(a.p)); dc = Math.max(dc, q.c.angleTo(a.c)); dO = Math.max(dO, Math.abs(q.o - a.o)); dB = Math.max(dB, Math.abs(q.b - a.b)); });
        avant = l;
      };
      for (let n = 0; n < hz; n++) image(false);
      suivre(f, 3); for (let n = 0; n < hz * 2; n++) image(false);
      const sens = f.a[0] > 0 ? -1 : 1; let n = 0; for (; f.suit > 0 && n < hz * 4; n++) { foc.x += sens * 5 / hz; foc.vx = sens * 5; if (f.suit > 1.5 / hz) image(false); else break; }
      ouverts = avant.filter(q => q.o > 0.5).length; expect(ouverts, 'des oiseaux volettent').toBeGreaterThan(3); const z0 = avant.map(q => q.p.y), o0 = avant.map(q => q.o);
      const envols = f.envols; for (n = 0; n < hz * 0.6; n++) { foc.x += sens * 5 / hz; image(true); avant.forEach((q, k) => { if (o0[k] > 0.5) chute = Math.max(chute, z0[k] - q.p.y); }); if (n === 3) expect(f.envols).toBe(envols + 1); }
      for (; n < hz * 5; n++) { image(true); haut = Math.max(haut, ...avant.map(q => q.p.y)); }
      console.log(`fin de suite à 5 m/s, ${hz} Hz : ${ouverts} ailes ouvertes, hauteur ${dz.toFixed(3)} m, place ${dp.toFixed(3)} m, cap ${dc.toFixed(3)} rad, ailes ${dO.toFixed(3)}, battement ${dB.toFixed(3)}, chute ${chute.toFixed(3)} m`);
      const k = 60 / hz; expect(haut).toBeGreaterThan(3);
      // dérangée dès la pose par qui court encore, elle repart d'où elle vient de se poser, pas d'à côté de lui
      expect(f.envols).toBe(envols + 2); expect(dp).toBeLessThan(0.25 * k);
      expect(dz).toBeLessThan(0.18 * k); expect(dO).toBeLessThan(0.24 * k); expect(chute).toBeLessThan(0.1);
    }
  });
});
