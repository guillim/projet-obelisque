// La foire des Tuileries dessinée (docs/lieux/tuileries-foire.md) : montée avec le jardin (zones/zones.ts, `completerZone`), jamais avant.
// Matériaux : la laque et sa planche peinte (tout ce qui est solide), les ampoules (points), une couleur sans lumière (le noir du tunnel,
// les monstres, la gerbe), les lueurs au sol ; le sol des autos prend `vcSmooth`, à la place. Ce qui bouge est posé à chaque image par
// jeu/foire.ts ; une seule silhouette, rangée avec la voie, porte l'ombre de tout (`ombres`, `ombrer`).
import * as THREE from 'three';
import { AUTO, ROUE, TRAIN } from '@shared/foire';
import { Troupe } from './foire-troupe';
import { laVoie } from '@shared/foire-rail';
import { peindrePlanche } from './foire-atlas';
import { bassin, enseigneAutos, entree, gare, gueuleTunnel, guirlandes, lueurs, noir, ombres, piste, plancher, roueFixe, stands, voie } from './foire-fixe';
import { autoGeo, gerbeGeo, mannequin, monstre, MONSTRES, nacelleGeo, roueMobile, wagonGeo } from './foire-mobile';
import { vcSmooth } from './outils';
import { FETE, Lampions, laque, Moule, ombrer, paliers } from './foire-moule';
export { MONSTRES, poserGerbe } from './foire-mobile';
export { enseigneVue } from './foire-fixe';

export interface Foire {
  roue: THREE.Mesh; ampoulesRoue: THREE.Mesh; nacelles: Troupe; train: THREE.InstancedMesh; tete: THREE.Mesh; passagers: Troupe;
  caisses: Troupe; pilotes: Troupe; monstres: THREE.Mesh[]; gerbe: THREE.Mesh; enseigne: THREE.Mesh; ampoules: THREE.Mesh; fixes: number; lueurs: THREE.Mesh; mailles: THREE.Mesh[]; mobiles: THREE.Mesh[];
}
export const TEINTES = [0xe0142a, 0x1262e0, 0xf6b010, 0x14a552, 0xf04aa8, 0xf0620e, 0x6d30e0, 0x0fb0bf, 0xe8e8ec, 0x98d81a];
let toile: THREE.CanvasTexture | null = null, mBase: THREE.MeshBasicMaterial | null = null, mLueur: THREE.MeshBasicMaterial | null = null;
/** La foire se dessine avant le sol, les arbres et la ville : son matériau, né le dernier, passait après eux, et tout ce qu'elle couvre était peint deux fois. */
const AVANT = -1.5;
/** Un exemplaire « en instance » : le même programme que les objets répétés, sinon la laque et le sol en lieraient chacun un de plus. */
const seul = (g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(g, m, 1); o.setMatrixAt(0, new THREE.Matrix4()); if (m !== vcSmooth) o.setColorAt(0, new THREE.Color(0xffffff)); return o; };
/** Construit la foire, une étape par `yield` (tranches du chantier de la zone). */
export function* monterFoire(): Generator<void, Foire, void> {
  toile ??= yield* peindrePlanche(); const mL = laque(toile);
  if (!mBase) { mBase = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); mBase.name = 'foire-lumiere'; mBase.userData.devant = false; }
  if (!mLueur) { mLueur = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }); mLueur.name = 'foire-lueurs'; mLueur.userData.devant = false; }
  const mailles: THREE.Mesh[] = [], mobiles: THREE.Mesh[] = [], L = new Lampions();
  const pose = <T extends THREE.Mesh>(o: T, nom: string, mobile = false): T => { o.name = `zone-tuileries-foire-${nom}`; o.matrixAutoUpdate = false; o.receiveShadow = !mobile && o.material === mL; o.visible = false; if (o.material !== mLueur && !(o as unknown as THREE.Points).isPoints) o.renderOrder = mobile ? AVANT - 0.1 : AVANT; if (mobile) mobiles.push(o); mailles.push(o); return o; };
  const fixe = (t: Moule, nom: string, loin: number, recoit = true): void => { const o = pose(seul(t.geo(), mL), nom); if (nom === 'huit') ombrer(o); o.receiveShadow = recoit; paliers(o, loin, o.geometry.boundingBox!); };
  const troupe = (t: Moule, n: number, nom: string, seuil: number, teinte: (i: number) => number = () => 0xffffff): Troupe => { const o = new Troupe(t, mL, n, seuil, teinte); pose(o.pres, nom, true); pose(o.loin, nom + '-loin', true); return o; };
  laVoie(); yield; let t = new Moule(); yield* voie(t, L); ombres(t); yield; fixe(t, 'huit', 40, false); yield;
  t = new Moule(); piste(t, L); gare(t, L); bassin(t); yield; let l = new Moule(0.45); piste(l, new Lampions()); gare(l, new Lampions()); bassin(l); fixe(t.avecLoin(l), 'piste', 24, false); pose(seul(plancher(), vcSmooth), 'plancher').receiveShadow = false; yield; t = new Moule(); roueFixe(t, L); entree(t, L); yield; l = new Moule(0.45); roueFixe(l, new Lampions()); entree(l, new Lampions()); fixe(t.avecLoin(l), 'pied-roue', 20); yield;
  t = new Moule(); const S = new Moule(); noir(t, S, L); yield; l = new Moule(0.6); noir(l, new Moule(), new Lampions()); fixe(t.avecLoin(l), 'tunnel', 11, false); yield; t = new Moule(); gueuleTunnel(t); l = new Moule(0.6); gueuleTunnel(l); fixe(t.avecLoin(l), 'gueule', 14, false); pose(new THREE.Mesh(S.geo(false), mBase), 'interieur'); yield;
  t = new Moule(); stands(t, L); fixe(t, 'baraques', 30); yield; t = new Moule(); guirlandes(t, L); fixe(t, 'guirlandes', 12, false); yield;
  // l'enseigne des autos, seule à se cacher : sa pièce à part, ses ampoules les dernières de la liste
  const fixes = L.p.length / 3; t = new Moule(); enseigneAutos(t, L); const enseigne = pose(seul(t.geo(), mL), 'enseigne', true), ampoules = pose(L.points() as unknown as THREE.Mesh, 'ampoules'); const halos = pose(new THREE.Mesh(lueurs(), mLueur), 'lueurs', true); yield;
  t = new Moule(); const LR = new Lampions(); roueMobile(t, LR); l = new Moule(0.5); roueMobile(l, new Lampions(), 100); const roue = pose(seul(t.avecLoin(l).geo(), mL), 'roue', true), ampoulesRoue = pose(LR.points() as unknown as THREE.Mesh, 'roue-ampoules', true); yield;
  paliers(roue, 25, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(ROUE.x, ROUE.z, -ROUE.y), new THREE.Vector3(2 * ROUE.r, 2 * ROUE.r, 4)));
  const nacelles = troupe(nacelleGeo().avecLoin(nacelleGeo(0.22)), ROUE.n, 'nacelles', 13, i => [0xc8162c, 0x1a4ab8, 0xe8a010, 0x138a5a][i % 4]); yield;
  // le train : sa sphère le suit (jeu/foire.ts), hors du champ il ne coûte rien
  const train = pose(new THREE.InstancedMesh(wagonGeo(false).geo(), mL, TRAIN.wagons - 1), 'train', true); train.instanceMatrix.setUsage(THREE.DynamicDrawUsage); train.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 14); for (let i = 0; i < TRAIN.wagons - 1; i++) train.setColorAt(i, new THREE.Color(0xffffff)); yield;
  const tete = pose(seul(wagonGeo(true).geo(), mL), 'tete', true), passagers = troupe(mannequin(true, 0.8).avecLoin(mannequin(true, 0.3)), TRAIN.wagons * 2, 'passagers', 9); yield;
  const caisses = troupe(autoGeo().avecLoin(autoGeo(0.22)), AUTO.n, 'caisses', 9, i => TEINTES[i]), pilotes = troupe(mannequin(false).avecLoin(mannequin(false, 0.3)), AUTO.n, 'pilotes', 9); yield;
  const monstres: THREE.Mesh[] = []; for (const n of MONSTRES) { monstres.push(pose(new THREE.Mesh(monstre(n).geo(false), mBase), `monstre-${n}`, true)); yield; }
  const gerbe = pose(new THREE.Mesh(gerbeGeo(), mBase), 'gerbe', true);
  return { roue, ampoulesRoue, nacelles, train, tete, passagers, caisses, pilotes, monstres, gerbe, enseigne, ampoules, fixes, lueurs: halos, mailles, mobiles };
}
/** Les lueurs au sol suivent la nuit ; le jour, rien à dessiner. */
export function eclairerSol(f: Foire): void { const n = FETE.uFete.value.x; f.lueurs.visible = f.lueurs.visible && n > 0.02; mLueur!.color.setScalar(0.3 * n); }
