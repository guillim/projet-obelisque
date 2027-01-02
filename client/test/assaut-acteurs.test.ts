// Acteurs et sons de l'Assaut (T1434), sans navigateur : budget, pieds qui ne glissent pas, seuils sans clignotement, mémoire, sons.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ArmeId, EtatPartie, Evenement, Soldat } from '@shared/assaut/types';
import { coudre } from '../src/assaut/acteurs/corps';
import { IMAGE, SORTIE_IMAGE } from '../src/assaut/image';
import { creerEffets, PLACES } from '../src/assaut/acteurs/effets';
import { creerMain } from '../src/assaut/acteurs/main';
import { creerObjets } from '../src/assaut/acteurs/objets';
import { Pose } from '../src/assaut/acteurs/pose';
import { creerSoldats, eloigne, MAX } from '../src/assaut/acteurs/soldats';
import { AU_SOL, creerSol } from '../src/assaut/acteurs/sol';
import { Partie } from '@shared/assaut/partie';
import { rangBip, RECETTES } from '../src/assaut/sons-synthese';
import { B } from '../src/personnages/squelette';
import { reguliers } from './jauge-alloc';

const soldat = (id: number, camp: 'attaque' | 'defense', x: number, y: number, yaw: number): Soldat => ({ id, equipe: camp === 'attaque' ? 0 : 1, camp, bot: true, x, y, z: 0, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, accroupi: false, hauteur: 1.8, auSol: true, vivant: true, pv: 100, armure: 0, casque: false, kit: false, argent: 0, enMain: 'assaut', principale: { id: 'assaut', chargeur: 30, reserve: 90 }, secondaire: null, grenades: { explosive: 0, fumigene: 0, aveuglante: 0 }, porteCharge: false, vise: false, recharge: 0, aveugle: 0, tues: 0, morts: 0, reculYaw: 0, reculPitch: 0, dispersion: 0 });
const etat = (soldats: Soldat[]): EtatPartie => ({ pas: 0, phase: 'action', restant: 60, manche: 1, score: [0, 0], attaquants: 0, vainqueur: null, soldats, charge: { etat: 'absente', porteur: null, x: 0, y: 0, z: 0, site: null, restant: 0, progression: 0, duree: 0, desamorceur: null }, grenades: [], fumees: [], armesSol: [] });
/** Glissement le plus grand (m par image) d'un pied posé, mesuré sur l'os dessiné (balle du pied, dans la scène). */
function glisse(v: number, cap: number): { pire: number; appuis: number } {
  const p = new Pose(), s = soldat(0, 'attaque', 0, 0, 0), a = [new THREE.Vector3(), new THREE.Vector3()], b = new THREE.Vector3(), pose = [false, false]; s.vx = Math.cos(cap) * v; s.vy = Math.sin(cap) * v; let pire = 0, appuis = 0;
  for (let i = 0; i < 240; i++) { s.x += s.vx / 60; s.y += s.vy / 60; p.calculer(1 / 60, s, false); for (let k = 0; k < 2; k++) { b.copy(p.os.P[k ? B.ball_r : B.ball_l]).applyMatrix4(p.racine); const au = !p.pieds[k].vole; if (i > 60 && au && pose[k]) { appuis++; pire = Math.max(pire, Math.sqrt((b.x - a[k].x) ** 2 + (b.z - a[k].z) ** 2)); } pose[k] = au; a[k].copy(b); } }
  return { pire, appuis };
}

describe('soldats', () => {
  it('tient le budget de triangles', () => { for (const c of ['attaque', 'defense'] as const) { const n = coudre(c, true).index!.count / 3, l = coudre(c, false).index!.count / 3; expect(n).toBeGreaterThan(4000); expect(n).toBeLessThan(6000); expect(l).toBeLessThan(2000); } });
  it('un pied posé reste où il est, de la marche à la course', () => { const pas = []; for (const v of [1.5, 3, 5]) for (const cap of [0, Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 2]) { const g = glisse(v, cap); pas.push([v, +cap.toFixed(2), +(g.pire * 1000).toFixed(1), g.appuis]); expect(g.appuis).toBeGreaterThan(20); } console.log('glissement (mm/image) : ' + JSON.stringify(pas)); for (const [v, , mm] of pas) expect(mm).toBeLessThan(v / 60 * 1000 * 0.16); });
  it('tombe sans se relever ni sauter : bassin qui descend, pied ou corps au sol à chaque image, allongé en 1,2 s', () => {
    const OS = [B.head, B.pelvis, B.hand_l, B.hand_r, B.foot_l, B.foot_r, B.calf_l, B.calf_r], a = OS.map(() => new THREE.Vector3()); let pire = 0, releve = 0, vol = 0;
    for (const ax of [1, -1]) for (const graine of [0, 1]) for (const v of [0, 4]) { const p = new Pose(), s = soldat(0, 'attaque', 0, 0, 0); s.vx = v; for (let i = 0; i < 40; i++) p.calculer(1 / 60, s, false); p.tomber(ax, 0, graine); s.vx = 0; OS.forEach((b, k) => a[k].copy(p.os.P[b])); let bassin = 9;
      for (let i = 0; i < 90; i++) { p.calculer(1 / 60, s, false); OS.forEach((b, k) => { pire = Math.max(pire, a[k].distanceTo(p.os.P[b])); a[k].copy(p.os.P[b]); }); const y = p.os.P[B.pelvis].y; if (i > 12) { releve = Math.max(releve, y - bassin); bassin = Math.min(bassin, y); vol = Math.max(vol, Math.min(...p.os.P.map(q => q.y))); } }
      expect(p.os.P[B.head].y).toBeLessThan(0.35); expect(bassin).toBeLessThan(0.25); }
    console.log(`chute : ${(pire * 100).toFixed(1)} cm par image au plus, bassin relevé de ${(releve * 100).toFixed(1)} cm, point bas à ${(vol * 100).toFixed(1)} cm`); expect(pire).toBeLessThan(0.15); expect(releve).toBeLessThan(0.05); expect(vol).toBeLessThan(0.16);
  });
  it('change de détail avec une marge', () => { for (const d0 of [13, 15]) for (const depart of [true, false]) { let loin = depart, n = 0; for (let i = 0; i < 40; i++) { const l = eloigne(loin, d0 + (i & 1 ? 0.2 : -0.2)); if (l !== loin) n++; loin = l; } expect(n).toBeLessThanOrEqual(1); } });
});

describe('effets', () => {
  const objets = creerObjets(MAX + PLACES), soldats = creerSoldats(objets), main = creerMain(), effets = creerEffets(soldats, objets, main), cam = new THREE.PerspectiveCamera(70, 2, 0.05, 200), vide: Evenement[] = [];
  const ss = Array.from({ length: 8 }, (_, i) => soldat(i, i < 4 ? 'attaque' : 'defense', -8 + (i % 4) * 2, 36 + (i < 4 ? 0 : 8), i < 4 ? 1.57 : -1.57)), e = etat(ss); cam.position.set(-8, 1.65, -30); cam.updateMatrixWorld(true);
  const pas = (ev: readonly Evenement[]) => { soldats.pas(1 / 60, e, ev, 0, cam); main.pas(1 / 60, ss[0], e, ev, cam, 1); effets.pas(1 / 60, e, ev, 0, cam); };
  it('tient chaque arme, chaque matière, chaque mort sans valeur folle', () => {
    for (const arme of ['couteau', 'pistolet', 'pistolet_lourd', 'pm', 'pompe', 'assaut', 'carabine', 'precision'] as ArmeId[]) { for (const s of ss) s.enMain = arme; pas(vide); pas(ss.map(s => ({ type: 'tir', tireur: s.id, arme, x: s.x, y: s.y, z: 1.6, dx: 0, dy: s.id < 4 ? 1 : -1, dz: 0 }))); }
    for (const matiere of ['pierre', 'bois', 'metal', 'sable', 'toile', 'bronze'] as const) pas([{ type: 'impact', x: -8, y: 40, z: 0, nx: 0, ny: 0, nz: 1, matiere, boite: -1 }]);
    ss[6].vivant = false; pas([{ type: 'touche', tireur: 1, cible: 6, zone: 'tete', degats: 90, x: -4, y: 44, z: 1.6 }, { type: 'mort', tueur: 1, victime: 6, cause: 'assaut', tete: true }, { type: 'explosion', source: 'charge', x: -8, y: 40, z: 0 }]);
    for (let i = 0; i < 120; i++) pas(vide);
    for (const m of effets.meshes) for (const a of Object.values(m.geometry.attributes)) expect((a as THREE.BufferAttribute).array.every(Number.isFinite)).toBe(true); for (const m of objets.M) expect(m.elements.every(Number.isFinite)).toBe(true);
  });
  it('tient les triangles : arme en main et bras sous 14 000, arme au sol allégée', () => {
    const l: string[] = []; for (const arme of ['couteau', 'pistolet', 'pistolet_lourd', 'pm', 'pompe', 'assaut', 'carabine', 'precision'] as ArmeId[]) { const s = soldat(0, 'attaque', 0, 0, 0), un = etat([s]); s.enMain = arme; for (let i = 0; i < 60; i++) main.pas(1 / 60, s, un, vide, cam, 1); let n = 0; main.groupe.traverseVisible(m => { if (m instanceof THREE.Mesh) { const i = m.geometry.index ?? m.geometry.attributes.position; n += Math.min(i.count, m.geometry.drawRange.count) / 3; } }); const o = creerObjets(1); o.poser(0, arme); const main3 = o.triangles(); o.poser(0, arme, true); const sol = o.triangles(); o.liberer(); l.push(`${arme} ${n}/${main3}/${sol}`); expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(14000); if (arme !== 'couteau') expect(sol).toBeLessThan(main3 * 0.75); expect(sol).toBeLessThan(700); } console.log('triangles (en main avec les bras / sur un soldat / au sol) : ' + l.join(', '));
  });
  it("en sprint l'arme s'abaisse, et revient en place en 0,3 s quand on tire", () => {
    const s = soldat(0, 'attaque', 0, 0, 0), un = etat([s]), repos = new THREE.Vector3(), va = (n: number, ev: readonly Evenement[] = vide) => { for (let i = 0; i < n; i++) main.pas(1 / 60, s, un, i ? vide : ev, cam, 1); }; main.vider(); va(90); repos.copy(main.bouche); s.vx = 5; va(60); const bas = main.bouche.distanceTo(repos);
    va(18, [{ type: 'tir', tireur: 0, arme: 'assaut', x: 0, y: 0, z: 1.6, dx: 1, dy: 0, dz: 0 }]); const retour = main.bouche.distanceTo(repos); console.log(`sprint : bouche à ${(bas * 100).toFixed(1)} cm du repos, ${(retour * 100).toFixed(1)} cm 0,3 s après le coup`); expect(bas).toBeGreaterThan(0.08); expect(retour).toBeLessThan(bas * 0.5);
  });
  it('une seule courbe : chaque matière finit par celle du décor, jamais par celle de Three.js ; les trous de balle passent devant les peintures au pochoir (rang 2)', () => {
    const l: THREE.Mesh[] = []; for (const g of [main.groupe, soldats.groupe, objets.mesh, ...effets.meshes]) g.traverse(o => { if (o instanceof THREE.Mesh) l.push(o); }); expect(l.length).toBeGreaterThan(15);
    for (const m of l) { const s = m.material as THREE.ShaderMaterial; expect(s.fragmentShader).not.toMatch(/tonemapping_fragment|colorspace_fragment/); if (s.fragmentShader.includes('uCouleurSoleil') || s.fragmentShader.includes('uAtlas')) { expect(s.fragmentShader.split(SORTIE_IMAGE).length).toBe(2); expect(s.uniforms.uExpoAs).toBe(IMAGE.uExpoAs); } }
    expect(effets.meshes.filter(m => (m.material as THREE.ShaderMaterial).vertexShader.includes('aBord')).map(m => m.renderOrder > 2)).toEqual([true]);
  });
  it('un nuage de 420 particules ne grossit jamais', () => { const n = effets.meshes.map(m => m.geometry.attributes.position.count); for (let i = 0; i < 20; i++) pas([{ type: 'explosion', source: 'charge', x: -8, y: 40, z: 0 }]); expect(effets.meshes.map(m => m.geometry.attributes.position.count)).toEqual(n); });
  it("n'alloue rien par image, huit soldats qui courent", () => { for (const s of ss) s.vx = 1; const r = reguliers(() => pas(vide), 100, 1500); expect(r.parAppel).toBeLessThan(0.5); }, 60000);
});

describe('sons', () => {
  it('chaque bruit est fini, audible et se termine sans claquement', () => { let n = 0; for (const [nom, f] of Object.entries(RECETTES)) { const d = f(32000); n += d.length; let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); expect(m, nom).toBeGreaterThan(0.1); expect(m, nom).toBeLessThanOrEqual(1.001); expect(Math.abs(d[d.length - 1]), nom).toBeLessThan(0.002); } console.log(`${Object.keys(RECETTES).length} sons, ${(n * 4 / 1048576).toFixed(2)} Mio`); expect(n * 4).toBeLessThan(10 * 1048576); });
  it('chaque arme a son coup : durée et couleur distinctes', () => {
    const t = Object.keys(RECETTES).filter(n => n.startsWith('tir_')).map(nom => { const d = RECETTES[nom](32000); let e = 0, h = 0, c = 0; for (let i = 1; i < 6400; i++) { e += d[i] * d[i]; h += (d[i] - d[i - 1]) ** 2; } const tot = d.reduce((s, v) => s + v * v, 0); let k = 0; for (let s = 0; k < d.length && s < tot * 0.95; k++) s += d[k] * d[k]; c = Math.sqrt(h / e) * 32000 / (Math.PI * 2); return { nom, hz: Math.round(c), ms: Math.round(k / 32) }; });
    console.log(t.map(x => `${x.nom} ${x.hz} Hz ${x.ms} ms`).join(', ')); expect(t).toHaveLength(7); for (const a of t) for (const b of t) if (a !== b) expect(Math.abs(Math.log(a.hz / b.hz)) + Math.abs(Math.log(a.ms / b.ms)), a.nom + '/' + b.nom).toBeGreaterThan(0.15);
  });
  it("les bips de la charge s'accélèrent de 1 s à 0,14 s", () => { const t: number[] = []; let b = rangBip(40); for (let r = 40; r > 0; r -= 1 / 60) { const n = rangBip(r); if (n !== b) { expect(n).toBe(b + 1); t.push(r); b = n; } } expect(t[0] - t[1]).toBeGreaterThan(0.9); expect(t[t.length - 2] - t[t.length - 1]).toBeLessThan(0.2); });
});

describe('vraie partie de bots', () => {
  it('chaque arme tombée va de la main à la place du jeu, sans valeur folle', () => {
    const P = new Partie({ graine: 3, niveau: 'normal', parEquipe: 4, humains: [] }), objets = creerObjets(MAX + PLACES + AU_SOL), soldats = creerSoldats(objets), main = creerMain(), effets = creerEffets(soldats, objets, main), sol = creerSol(objets, soldats, MAX + PLACES), cam = new THREE.PerspectiveCamera(70, 2, 0.05, 200), rien = new Map();
    const la = new THREE.Vector3(), ici = new THREE.Vector3(), age = new Map<number, number>(); let posees = 0, tris = 0;
    for (let i = 0; i < 60 * 150; i++) {
      P.pas(rien); const e = P.etat, s = e.soldats[0], ev = P.evenements; cam.position.set(s.x, s.z + 1.6, -s.y); cam.updateMatrixWorld(true);
      if (ev.some(a => a.type === 'debutManche')) { soldats.vider(); main.vider(); effets.vider(); sol.vider(); age.clear(); }
      soldats.pas(1 / 60, e, ev, 0, cam); main.pas(1 / 60, s, e, ev, cam, 1); effets.pas(1 / 60, e, ev, 0, cam); sol.pas(1 / 60, e, ev); tris = Math.max(tris, objets.triangles());
      for (const m of objets.M) if (!m.elements.every(Number.isFinite)) throw new Error(`valeur folle au pas ${i}`);
      // une arme tombée depuis plus d'une demi-seconde est dessinée exactement là où on la ramasse
      for (const a of e.armesSol.slice(-AU_SOL)) { const n = (age.get(a.num) ?? 0) + 1; age.set(a.num, n); if (n < 30) continue; let d = 9; for (let k = 0; k < AU_SOL; k++) { ici.setFromMatrixPosition(objets.M[MAX + PLACES + k]); d = Math.min(d, ici.distanceTo(la.set(a.x, a.z + 0.035, -a.y))); } expect(d).toBeLessThan(0.001); posees++; }
    }
    console.log(`armes au sol : ${age.size} en fin d'essai, objets ${tris} triangles au plus`); expect(posees).toBeGreaterThan(500);
  }, 60000);
});
