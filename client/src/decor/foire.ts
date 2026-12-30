// La foire des Tuileries dessinée (docs/lieux/tuileries-foire.md) : montée avec le jardin (zones/zones.ts, `completerZone`), jamais avant.
// Trois matériaux en tout : la laque et sa planche peinte (tout ce qui est solide), les ampoules (points), une couleur sans lumière (le
// noir du tunnel, les monstres, la gerbe, les lueurs au sol). Ce qui bouge est posé à chaque image par jeu/foire.ts.
import * as THREE from 'three';
import { AUTO, PISTE, ROUE, TRAIN } from '@shared/foire';
import { laVoie } from '@shared/foire-rail';
import { peindrePlanche } from './foire-atlas';
import { bassin, entree, gare, guirlandes, lueurs, noir, piste, roueFixe, stands, voie } from './foire-fixe';
import { autoGeo, gerbeGeo, mannequin, monstre, MONSTRES, nacelleGeo, roueMobile, wagonGeo } from './foire-mobile';
import { FETE, Lampions, laque, Moule, paliers } from './foire-moule';
export { MONSTRES, poserGerbe } from './foire-mobile';

export interface Foire {
  roue: THREE.Mesh; ampoulesRoue: THREE.Mesh; nacelles: THREE.InstancedMesh; train: THREE.InstancedMesh; tete: THREE.Mesh; passagers: THREE.InstancedMesh;
  caisses: THREE.InstancedMesh; pilotes: THREE.InstancedMesh; monstres: THREE.Mesh[]; gerbe: THREE.Mesh; lueurs: THREE.Mesh; mailles: THREE.Mesh[]; mobiles: THREE.Mesh[];
}
export const TEINTES = [0xe0142a, 0x1262e0, 0xf6b010, 0x14a552, 0xf04aa8, 0xf0620e, 0x6d30e0, 0x0fb0bf, 0xe8e8ec, 0x98d81a];
let toile: THREE.CanvasTexture | null = null, mBase: THREE.MeshBasicMaterial | null = null, mLueur: THREE.MeshBasicMaterial | null = null;
const boite = (x: number, y: number, a: number, b: number, h: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x - a, 0, -y - b), new THREE.Vector3(x + a, h, -y + b)), auPiste = boite(PISTE.x, PISTE.y, PISTE.hw, PISTE.hh, 3), SANS = boite(0, 0, 1e4, 1e4, 1e3);
/** Construit la foire, une étape par `yield` (tranches du chantier de la zone). */
export function* monterFoire(): Generator<void, Foire, void> {
  toile ??= yield* peindrePlanche(); const mL = laque(toile);
  if (!mBase) { mBase = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); mBase.name = 'foire-lumiere'; mBase.userData.devant = false; }
  if (!mLueur) { mLueur = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); mLueur.name = 'foire-lueurs'; mLueur.userData.devant = false; }
  const mailles: THREE.Mesh[] = [], mobiles: THREE.Mesh[] = [], L = new Lampions();
  const pose = <T extends THREE.Mesh>(o: T, nom: string, mobile = false): T => { o.name = `zone-tuileries-foire-${nom}`; o.matrixAutoUpdate = false; o.receiveShadow = !mobile && o.material === mL; o.visible = false; if (mobile) mobiles.push(o); mailles.push(o); return o; };
  const fixe = (t: Moule, nom: string, loin = 40): void => { const o = pose(new THREE.Mesh(t.geo(), mL), nom); o.castShadow = true; paliers(o, loin, o.geometry.boundingBox!); };
  // sphère englobante fixe (la piste, la roue) ou suivie (le train) : hors du champ, un manège ne coûte aucun appel de dessin
  const des = (t: Moule, n: number, nom: string, x: number, z: number, r: number, zone?: THREE.Box3): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(t.geo(), mL, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, r > 14 ? r * 0.5 : 0, z), r); paliers(o, 22, zone ?? SANS); return pose(o, nom, true); };
  laVoie(); yield; let t = new Moule(); yield* voie(t, L); yield; gare(t, L); bassin(t); yield; fixe(t, 'huit'); yield;
  t = new Moule(); piste(t, L); fixe(t, 'piste'); yield; t = new Moule(); roueFixe(t, L); entree(t, L); yield; fixe(t, 'pied-roue'); yield;
  t = new Moule(); const S = new Moule(); noir(t, S, L); yield; fixe(t, 'tunnel'); pose(new THREE.Mesh(S.geo(false), mBase), 'interieur'); yield;
  t = new Moule(); stands(t, L); fixe(t, 'baraques', 30); yield; t = new Moule(); guirlandes(t, L); fixe(t, 'guirlandes', 12); yield;
  pose(L.points() as unknown as THREE.Mesh, 'ampoules'); const halos = pose(new THREE.Mesh(lueurs(), mLueur), 'lueurs', true); yield;
  t = new Moule(); const LR = new Lampions(); roueMobile(t, LR); const roue = pose(new THREE.Mesh(t.geo(), mL), 'roue', true), ampoulesRoue = pose(LR.points() as unknown as THREE.Mesh, 'roue-ampoules', true); yield;
  const nacelles = des(nacelleGeo().avecLoin(nacelleGeo(0.38)), ROUE.n, 'nacelles', ROUE.x, -ROUE.y, 50, boite(ROUE.x, ROUE.y, ROUE.r, 2, 44)), train = des(wagonGeo(false), TRAIN.wagons - 1, 'train', 0, 0, 14); yield;
  const tete = pose(new THREE.Mesh(wagonGeo(true).geo(), mL), 'tete', true), passagers = des(mannequin(true, 0.6), TRAIN.wagons * 2, 'passagers', 0, 0, 14); yield;
  const caisses = des(autoGeo().avecLoin(autoGeo(0.36)), AUTO.n, 'caisses', PISTE.x, -PISTE.y, 17, auPiste), pilotes = des(mannequin(false).avecLoin(mannequin(false, 0.55)), AUTO.n, 'pilotes', PISTE.x, -PISTE.y, 17, auPiste); yield;
  { const c = new THREE.Color(); for (let i = 0; i < AUTO.n; i++) caisses.setColorAt(i, c.setHex(TEINTES[i])); for (let i = 0; i < ROUE.n; i++) nacelles.setColorAt(i, c.setHex([0xc8162c, 0x1a4ab8, 0xe8a010, 0x138a5a][i % 4])); c.setHex(0xffffff); for (const o of [train, passagers, pilotes]) for (let i = 0; i < o.instanceMatrix.count; i++) o.setColorAt(i, c); }
  const monstres: THREE.Mesh[] = []; for (const n of MONSTRES) { monstres.push(pose(new THREE.Mesh(monstre(n).geo(false), mBase), `monstre-${n}`, true)); yield; }
  const gerbe = pose(new THREE.Mesh(gerbeGeo(), mBase), 'gerbe', true);
  return { roue, ampoulesRoue, nacelles, train, tete, passagers, caisses, pilotes, monstres, gerbe, lueurs: halos, mailles, mobiles };
}
/** Les lueurs au sol suivent la nuit ; le jour, rien à dessiner. */
export function eclairerSol(f: Foire): void { const n = FETE.uFete.value.x; f.lueurs.visible = f.lueurs.visible && n > 0.02; mLueur!.color.setScalar(0.3 * n); }
