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
  // l'œil du décor a le temps de s'habituer à la vue
  placer(v, 0); for (let i = 0; i < 12; i++) D.pas(0.5, cam);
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
  /** Contraste de chaque soldat de la vue sur ce qu'il cache (écart de clarté sur la plus forte des deux), un par un : [soldat, corps, fond, contraste, part de soleil]. */
  contraste(v: Vue) { const gl = r.getContext(), L = gl.drawingBufferWidth, H = gl.drawingBufferHeight, lire = (): Uint8Array => { r.render(scene, cam); const p = new Uint8Array(L * H * 4); gl.readPixels(0, 0, L, H, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; }, clair = (p: Uint8Array, i: number) => (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
    return v.qui.map((q, k) => { jouer({ ...v, qui: [q] }); const avec = lire(), vus = A.groupe.children.map(c => c.visible); A.groupe.children.forEach((c, i) => { if (i > 1) c.visible = false; }); D.groupe.visible = false; const ciel = scene.background; scene.background = new THREE.Color(1, 0, 0); const a = lire(); scene.background = new THREE.Color(0, 0, 1); const b = lire(); scene.background = ciel; D.groupe.visible = true; A.groupe.visible = false; const sans = lire(); A.groupe.visible = true; A.groupe.children.forEach((c, i) => { c.visible = vus[i]; });
      let n = 0, c = 0, f = 0; for (let i = 0; i < a.length; i += 4) if (a[i] === b[i] && a[i + 2] === b[i + 2] && (avec[i] !== sans[i] || avec[i + 1] !== sans[i + 1] || avec[i + 2] !== sans[i + 2])) { n++; c += clair(avec, i); f += clair(sans, i); } c /= n; f /= n;
      const so = (D.groupe.userData.soleil as (x: number, y: number, z: number) => number)(q.x!, q.y!, 1.2); return { k, camp: q.camp, n, corps: +c.toFixed(3), fond: +f.toFixed(3), contraste: +(Math.abs(f - c) / Math.max(f, c)).toFixed(3), soleil: +so.toFixed(2) }; }); },
  pret: true,
});
