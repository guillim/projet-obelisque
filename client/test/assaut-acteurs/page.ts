// Page d'essai des acteurs de l'Assaut (T1462) : décor, soldats, arme en main et effets, états fabriqués. Servie par `npx vite`, jamais construite. Pilotée par vues.mjs.
import * as THREE from 'three';
import type { Evenement, EtatPartie, Soldat } from '@shared/assaut/types';
import { mondeAssaut } from '@shared/assaut/collision';
import { ARMES } from '@shared/assaut/armes';
import { creerActeurs } from '../../src/assaut/acteurs/index';
import { creerDecor } from '../../src/assaut/decor/index';
import { TONS, glslTons } from '../../src/soleil';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', glslTons());
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = TONS.expo; r.setSize(innerWidth, innerHeight); r.info.autoReset = false; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 400), D = await creerDecor(r); D.installer(scene);
const A = await creerActeurs(r); A.groupe.userData.soleil = D.groupe.userData.soleil; scene.add(A.groupe, cam); cam.add(A.enMain);

/** Boîte du jeu qui porte ce point. */
const sousLe = (x: number, y: number, z: number): number => mondeAssaut().boites.findIndex(b => x > b.x0 - 0.02 && x < b.x1 + 0.02 && y > b.y0 - 0.02 && y < b.y1 + 0.02 && z > b.z0 - 0.02 && z < b.z1 + 0.02);
/** Un soldat de la vue ; `mort` : secondes depuis sa mort ; `tir` : secondes depuis son dernier coup. */
interface Qui extends Partial<Soldat> { mort?: number; tir?: number; rafale?: number }
interface Vue { cam: [number, number, number, number, number]; champ?: number; qui: Qui[]; moi?: number; duree?: number; impacts?: [number, number, number, number, number, number, string, number][]; explosion?: [number, number, number, number, ('charge' | 'grenade')?]; sol?: [string, number, number][]; tourne?: number; fumee?: [number, number, number, number] }
const fait = (q: Qui, id: number): Soldat => ({ id, equipe: q.camp === 'defense' ? 1 : 0, camp: 'attaque', bot: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, accroupi: false, hauteur: q.accroupi ? 1.3 : 1.8, auSol: true, vivant: true, pv: 100, armure: 100, casque: true, kit: false, argent: 800, enMain: 'assaut', principale: null, secondaire: null, grenades: { explosive: 1, fumigene: 1, eclair: 0 } as never, porteCharge: false, vise: false, recharge: 0, aveugle: 0, tues: 0, morts: 0, reculYaw: 0, reculPitch: 0, dispersion: 0.01, ...q } as Soldat);
const placer = (v: Vue, dt: number): void => { const [x, y, z, cap, site] = v.cam, a = (cap + (v.tourne ?? 0) * dt) * Math.PI / 180, s = site * Math.PI / 180; cam.fov = v.champ ?? 58; cam.updateProjectionMatrix(); cam.position.set(x, z, -y); cam.lookAt(x + Math.cos(a) * Math.cos(s), z + Math.sin(s), -y - Math.sin(a) * Math.cos(s)); };
/** Rejoue `duree` secondes au pas de 1/60 puis rend l'image finale ; les âges comptent à rebours depuis cette image. */
function jouer(v: Vue): EtatPartie {
  const duree = v.duree ?? 1.2, qui = v.qui.map(fait), fin = qui.map(s => ({ x: s.x, y: s.y, recharge: s.recharge })), e = { pas: 0, phase: 'action', restant: 90, manche: 1, score: [0, 0], attaquants: 0, vainqueur: null, soldats: qui, charge: { etat: 'absente', porteur: null, x: 0, y: 0, z: 0, site: null, restant: 0, progression: 0, duree: 0, desamorceur: null }, grenades: [], fumees: [], armesSol: [] } as unknown as EtatPartie;
  for (const [id, x, y] of v.sol ?? []) e.armesSol.push({ num: e.armesSol.length + 1, arme: { id, chargeur: 1, reserve: 1 }, x, y, z: 0 } as never);
  A.vider(); const n = Math.round(duree * 60);
  for (let i = 0; i <= n; i++) {
    const t = (i - n) / 60, ev: Evenement[] = [], a = (age: number | undefined): boolean => age !== undefined && -age > t - 1 / 60 && -age <= t;
    qui.forEach((s, k) => { const q = v.qui[k]; s.x = fin[k].x + s.vx * t; s.y = fin[k].y + s.vy * t; if (fin[k].recharge) { const r0 = fin[k].recharge - t; s.recharge = r0 > ARMES[s.enMain as 'assaut'].recharge ? 0 : r0; } if (q.mort !== undefined) { if (a(q.mort)) { s.vivant = false; ev.push({ type: 'touche', tireur: 1, cible: k, zone: 'torse', degats: 100, x: s.x, y: s.y, z: 1.3 }, { type: 'mort', tueur: k ? 0 : 1, victime: k, cause: 'assaut', tete: false }); } }
      const c = q.rafale ?? 1e9; if (q.tir !== undefined && t <= 1 / 60 - q.tir && (a(q.tir) || Math.floor((-t - q.tir) / c) !== Math.floor((-t - q.tir + 1 / 60) / c) && -t < 0.9)) { const cy = Math.cos(s.yaw) * Math.cos(s.pitch), sy = Math.sin(s.yaw) * Math.cos(s.pitch); ev.push({ type: 'tir', tireur: k, arme: s.enMain as never, x: s.x, y: s.y, z: s.z + 1.62, dx: cy, dy: sy, dz: Math.sin(s.pitch) }); } });
    for (const [x, y, z, nx, ny, nz, m, age] of v.impacts ?? []) if (a(age)) ev.push({ type: 'impact', x, y, z, nx, ny, nz, matiere: m as never, boite: sousLe(x, y, z) });
    if (v.explosion && a(v.explosion[3])) ev.push({ type: 'explosion', source: v.explosion[4] ?? 'grenade', x: v.explosion[0], y: v.explosion[1], z: v.explosion[2] });
    if (v.fumee && a(v.fumee[3])) e.fumees.push({ num: 1, x: v.fumee[0], y: v.fumee[1], z: v.fumee[2], restant: 15 } as never);
    placer(v, t); D.pas(1 / 60, cam); if (i === n) r.info.reset(); A.pas(1 / 60, e, ev, v.moi ?? -1, cam);
  }
  return e;
}
Object.assign(window, {
  voir(v: Vue) { A.enMain.visible = v.moi !== undefined; const e = jouer(v); r.render(scene, cam); const g = A.groupe.visible; void e; const tout = [r.info.render.calls, r.info.render.triangles]; r.info.reset(); D.groupe.visible = false; r.render(scene, cam); const acteurs = [r.info.render.calls, r.info.render.triangles]; D.groupe.visible = true; r.render(scene, cam); A.groupe.visible = g; return { tout, acteurs, programmes: r.info.programs!.length, textures: r.info.memory.textures }; },
  /** Durée (ms) de n images de la dernière vue, GPU vidé. */
  chrono(n: number) { const gl = r.getContext(), p = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { r.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); } return (performance.now() - t) / n; },
  pret: true,
});
