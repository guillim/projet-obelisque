// Acteurs et sons de l'Assaut (T1434), sans navigateur : budget, pieds qui ne glissent pas, seuils sans clignotement, mémoire, sons.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ArmeId, EtatPartie, Evenement, Soldat } from '@shared/assaut/types';
import { coudre } from '../src/assaut/acteurs/corps';
import { creerEffets, PLACES } from '../src/assaut/acteurs/effets';
import { creerMain } from '../src/assaut/acteurs/main';
import { creerObjets } from '../src/assaut/acteurs/objets';
import { Pose } from '../src/assaut/acteurs/pose';
import { creerSoldats, eloigne, MAX } from '../src/assaut/acteurs/soldats';
import { rangBip, RECETTES } from '../src/assaut/sons-synthese';
import { B } from '../src/personnages/squelette';
import { reguliers } from './jauge-alloc';

const soldat = (id: number, camp: 'attaque' | 'defense', x: number, y: number, yaw: number): Soldat => ({ id, equipe: camp === 'attaque' ? 0 : 1, camp, bot: true, x, y, z: 0, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, accroupi: false, hauteur: 1.8, auSol: true, vivant: true, pv: 100, armure: 0, casque: false, kit: false, argent: 0, enMain: 'assaut', principale: { id: 'assaut', chargeur: 30, reserve: 90 }, secondaire: null, grenades: { explosive: 0, fumigene: 0, aveuglante: 0 }, porteCharge: false, vise: false, recharge: 0, aveugle: 0, tues: 0, morts: 0 });
const etat = (soldats: Soldat[]): EtatPartie => ({ pas: 0, phase: 'action', restant: 60, manche: 1, score: [0, 0], attaquants: 0, vainqueur: null, soldats, charge: { etat: 'absente', porteur: null, x: 0, y: 0, z: 0, site: null, restant: 0, progression: 0, duree: 0, desamorceur: null }, grenades: [], fumees: [] });
/** Glissement le plus grand (m par image) d'un pied posé, mesuré sur l'os dessiné (balle du pied, dans la scène). */
function glisse(v: number, cap: number): { pire: number; appuis: number } {
  const p = new Pose(), s = soldat(0, 'attaque', 0, 0, 0), a = [new THREE.Vector3(), new THREE.Vector3()], b = new THREE.Vector3(), pose = [false, false]; s.vx = Math.cos(cap) * v; s.vy = Math.sin(cap) * v; let pire = 0, appuis = 0;
  for (let i = 0; i < 240; i++) { s.x += s.vx / 60; s.y += s.vy / 60; p.calculer(1 / 60, s, false); for (let k = 0; k < 2; k++) { b.copy(p.os.P[k ? B.ball_r : B.ball_l]).applyMatrix4(p.racine); const au = !p.pieds[k].vole; if (i > 60 && au && pose[k]) { appuis++; pire = Math.max(pire, Math.sqrt((b.x - a[k].x) ** 2 + (b.z - a[k].z) ** 2)); } pose[k] = au; a[k].copy(b); } }
  return { pire, appuis };
}

describe('soldats', () => {
  it('tient le budget de triangles', () => { for (const c of ['attaque', 'defense'] as const) { const n = coudre(c, true).index!.count / 3, l = coudre(c, false).index!.count / 3; expect(n).toBeGreaterThan(4000); expect(n).toBeLessThan(6000); expect(l).toBeLessThan(2000); } });
  it('un pied posé reste où il est, de la marche à la course', () => { const pas = []; for (const v of [1.5, 3, 5]) for (const cap of [0, Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 2]) { const g = glisse(v, cap); pas.push([v, +cap.toFixed(2), +(g.pire * 1000).toFixed(1), g.appuis]); expect(g.appuis).toBeGreaterThan(20); } console.log('glissement (mm/image) : ' + JSON.stringify(pas)); for (const [v, , mm] of pas) expect(mm).toBeLessThan(v / 60 * 1000 * 0.16); });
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
