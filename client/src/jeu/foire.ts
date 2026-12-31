// Mes tours de manège à la foire des Tuileries (docs/domaines/zones.md). À bord, mon personnage simulé reste au quai, à l'abri : seuls sa
// pose et la caméra partent avec le manège. Rien n'en passe donc par le réseau (les autres me voient attendre au quai), rien ne
// touche aux limites de hauteur ni de vitesse du serveur, et la zone reste ouverte tant que je suis à bord.
import * as THREE from 'three';
import { angleRoue, AUTO, BASSIN, ecart, M_AUTOS, M_HUIT, M_ROUE, manegeNeuf, nacelle, nacelleBasse, pasManege, pasTrain, PISTE, pointNeuf, QUAIS, quaiProche, ROUE, solidesFoire, surVoie, TRAIN, trainNeuf, tunnel, vols } from '@shared/foire';
import { V_AIR, V_CHAINE, V_EAU } from '@shared/foire-rail';
import { hypot } from '@shared/maths';
import { flying } from '@shared/balloon';
import type { SolidShape } from '@shared/world';
import { cris, catapulte, cliquet, gerbe, orgueForain, rugir, tampon, ventTrain } from '../audio-foire';
import { viserSujet } from '../decor/efface';
import { eclairerSol, enseigneVue, monterFoire, poserGerbe, type Foire } from '../decor/foire';
import { ecranAmpoules, suivreFete } from '../decor/foire-moule';
import { expoBase } from '../decor/nuit';
import { look, readStick, touchesTenues } from '../input';
import type { Pose } from '../people';
import { completerZone } from '../zones/zones';
import { lulled } from './calins';
import { nowMs, setAbri, setShake, setVerrou, shake } from './etat';
import { body, camera, DT, el, meBody, renderer, scene, walker } from './monde';
import { busy } from './plaquage';
import { enEntree, mode, type UsageMonter } from './voiture';
import { LANGUE, t, type Cle } from './langue';

let foire: Foire | null = null, montree = false;
completerZone('tuileries', { solides: () => solidesFoire() as SolidShape[], *mailles() { foire = yield* monterFoire(); return foire; }, montrer(on) { montree = on; if (!on) quitter(); } });

const train = trainNeuf(), autos = manegeNeuf(), [N0, N1] = tunnel(), VOLS = vols();
// D'un manège la place est à plus de 270 m : ses petites pièces (moins de 8 m, une dizaine de pixels) et l'eau de ses fontaines ne sont
// plus tracées, une dizaine d'appels de dessin de moins quand toute la ville entre dans le champ. L'obélisque et son socle restent.
let caches: THREE.Object3D[] = []; const boite = new THREE.Box3(), taille = new THREE.Vector3();
function piecesPlace(on: boolean): void {
  for (const o of caches) o.layers.enable(0); caches = []; if (on) return;
  scene.traverse(o => {
    const m = o as THREE.Mesh, i = o as THREE.InstancedMesh; if (!(m.isMesh || (o as THREE.Points).isPoints) || i.isInstancedMesh || o.name.startsWith('zone-') || !o.layers.isEnabled(0)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); boite.copy(m.geometry.boundingBox!).applyMatrix4(o.matrixWorld).getSize(taille); boite.getCenter(O);
    if (Math.abs(O.x) > 110 || Math.abs(O.z) > 175 || hypot(O.x, O.z) < 12 && !(o as THREE.Points).isPoints && (m.material as THREE.Material).name !== 'nappe-eau') return;
    if (Math.max(taille.x, taille.y, taille.z) < 8 || (m.material as THREE.Material).name === 'nappe-eau' || (o as THREE.Points).isPoints && boite.max.y < 12) { o.layers.disable(0); caches.push(o); }
  });
}
let enseigne = true, abord = -1, quai = -1, nac = 0, vTrain = 0, sAvant = train.s, duree = 0, dedans = 0, yeux = false, tenue = false, change = false;
let lacet = 0, assiette = 0, capAuto = 0, fov = 62, gerbeT = -1, gerbeX = 0, cran = 0;
const vus = [false, false, false, false, false], p = pointNeuf(), q = pointNeuf();
/** Où guettent les monstres (m de voie) : les yeux, l'araignée, le squelette, le gluant, la gueule. */
const GUETS = [N0 + 5, N0 + 17, N0 + 29.5, N0 + 41, N1 - 4];

/** À bord : numéro du manège, 9 au traîneau de Noël (jeu/traineau.ts), -1 à pied. */
let ailleurs = false; export const setAilleurs = (o: boolean): void => { ailleurs = o; };
export const enManege = (): number => ailleurs ? 9 : abord;
export const etatFoire = () => ({ abord, train, autos, vTrain, montree, foire, vus, quai, monter, quitter, vue: () => { yeux = !yeux; } });
let voile: HTMLElement | null = null; const fondu = (f: () => void): void => { if (change) return; change = true; voile ??= el('fade'); voile.classList.add('on'); setTimeout(() => { f(); change = false; voile!.classList.remove('on'); }, 160); };

/** Monte dans le manège n (tests : sans fondu). */
export function monter(n: number): void {
  if (!foire || !montree || abord >= 0) return;
  piecesPlace(false); abord = n; duree = 0; lacet = assiette = 0; yeux = false; walker.vx = walker.vy = 0; walker.h = QUAIS[n].h; fov = camera.fov;
  if (n === M_HUIT) { train.s = TRAIN.gare; train.arret = 1.6; sAvant = train.s; train.tours = 0; vus.fill(false); }
  if (n === M_ROUE) { nac = nacelleBasse(angleRoue(nowMs / 1000)); lacet = 0; }
  if (n === M_AUTOS) { const a = autos.autos[0]; a.vx = a.vy = 0; capAuto = a.h; }
  setAbri(true); setVerrou(true); body.classList.add('manege'); body.dataset.manege = String(n);
}
export function quitter(): void {
  if (abord < 0) return; piecesPlace(true); abord = -1; dedans = 0; setAbri(false); setVerrou(false); body.classList.remove('manege'); delete body.dataset.manege; gouttes(0);
  renderer.toneMappingExposure = expoBase(); camera.up.set(0, 1, 0); ventTrain(0, 0);
}
/** Le nom de chaque quai, dans l'ordre de QUAIS. */
const NOMS_QUAIS: Cle[] = ['roue', 'tamponneuses', 'huit'];
/** Le bouton MONTER devant un quai (inscrit par jeu/actions/foire.ts). */
export const usageFoire: UsageMonter = {
  pret: () => quai >= 0,
  prend: () => { if (quai < 0) return false; const n = quai; fondu(() => monter(n)); return true; },
  libelle: () => t(NOMS_QUAIS[Math.max(0, quai)]), aria: () => { const nom = t(NOMS_QUAIS[Math.max(0, quai)]); return t('manegeMonter', { nom: LANGUE === 'de' ? nom : nom.toLowerCase() }); }, icone: 'monter',
};
export const descendre = (): void => { if (abord >= 0) fondu(quitter); };

/** Un pas de simulation. */
export function pasFoire(): void {
  quai = -1; if (!montree || !foire) return;
  if (abord < 0) { if (mode === 'foot' && !change && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly)) quai = quaiProche(walker.x, walker.y); if (walker.x < 250) return; }
  else if (mode !== 'foot') { quitter(); return; }
  duree += DT;
  // vol : l'horloge ralentit au milieu
  let r = 1; if (abord === M_HUIT) for (const [a, b] of VOLS) { const u = (train.s - a) / (b - a); if (u > 0 && u < 1) r = 1 - 0.5 * Math.sin(Math.PI * u) ** 2; }
  sAvant = train.s; vTrain = pasTrain(train, DT * r); if (train.s < sAvant - 50) vus.fill(false);
  surVoie(train.s, p);
  const st = abord === M_AUTOS ? readStick() : null; pasManege(autos, st ? 0 : -1, st ? -st.x : 0, st ? st.y : 0, DT);
  const moi = abord === M_HUIT, ouie = moi ? 1 : Math.max(0, 1 - hypot(p.x - walker.x, p.y - walker.y) / 70) * 0.45, passe = (s: number) => sAvant < s && train.s >= s && train.s - sAvant < 5;
  if (p.genre === V_CHAINE && (cran += vTrain * DT) > 1.1) { cran = 0; cliquet(ouie * 0.7); }
  for (const [a, b] of VOLS) { if (passe(a)) cris(ouie); if (passe(b) && moi) { tampon(0.7); setShake(Math.max(shake, 0.6)); } }
  if (passe(68)) cris(ouie);
  for (let k = 0; k < GUETS.length; k++) if (!vus[k] && train.s > GUETS[k] - 8 && train.s < GUETS[k]) { vus[k] = true; rugir(k, ouie); if (moi) setShake(Math.max(shake, 0.35)); }
  if (passe(N1 - 13)) catapulte(ouie);
  if (gerbeT >= 0) gerbeT += DT; if (p.genre === V_EAU && gerbeT < 0) { gerbeT = 0; gerbeX = p.x; gerbe(ouie); if (moi) { gouttes(1); setShake(1); } } else if (gerbeT > 3.2) gerbeT = -1;
  if (moi) { const noir = train.s > N0 - 2 && train.s < N1 + 1; dedans += ((noir ? 1 : 0) - dedans) * Math.min(1, DT * (noir ? 7 : 5)); ventTrain(vTrain, p.genre === V_AIR ? 0 : 1); if (train.tours > 0) { train.tours = 0; descendre(); } }
  if (abord === M_AUTOS) { const c = autos.autos[0].choc; if (c > 0.8) { tampon(Math.min(1, c / 7)); setShake(Math.max(shake, Math.min(0.8, c / 9))); } }
  if (abord >= 0) { const k = touchesTenues(['KeyE', 'Enter', 'Escape']); if (k && !tenue && duree > 0.5) descendre(); tenue = k; }
}

// ---- Images
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), VX = new THREE.Vector3(), VY = new THREE.Vector3(), VZ = new THREE.Vector3(), O = new THREE.Vector3(), vise = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0), W = new THREE.Matrix4(), S = new THREE.Vector3(), cam3 = new THREE.Vector3();
/** Repère du rendu posé au point de voie o, relevé de `dz` le long de son haut. */
function repere(o: typeof p, m: THREE.Matrix4, dz = 0): THREE.Matrix4 {
  VX.set(o.f[0], o.f[2], -o.f[1]).normalize(); VY.set(o.u[0], o.u[2], -o.u[1]); VZ.crossVectors(VX, VY).normalize(); VY.crossVectors(VZ, VX);
  return m.makeBasis(VX, VY, VZ).setPosition(o.x + VY.x * dz, o.z + VY.y * dz, -o.y + VY.z * dz);
}
const poser = (o: THREE.Mesh, m: THREE.Matrix4): void => { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; }, lisse = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const na: [number, number] = [0, 0];
/** À chaque image, avant le tracé : ce qui bouge. `t` : horloge du jeu (s). */
export function imageFoire(t: number): void {
  const f = foire; if (!f) return; const vu = montree && camera.position.x > 90;
  for (const o of f.mobiles) o.visible = vu; if (!vu) { if (!montree) orgueForain(0); return; }
  // dans le noir, rien de la foire dehors ne se voit : autant d'appels de dessin en moins
  if (abord === M_HUIT && dedans > 0.9) f.roue.visible = f.ampoulesRoue.visible = f.nacelles.pres.visible = f.caisses.pres.visible = f.pilotes.pres.visible = false;
  suivreFete(t); ecranAmpoules(renderer.domElement.height); eclairerSol(f);
  // la roue
  const a = angleRoue(t); M.makeRotationZ(a).setPosition(ROUE.x, ROUE.z, -ROUE.y); poser(f.roue, M); poser(f.ampoulesRoue, M);
  for (let k = 0; k < ROUE.n; k++) { nacelle(k, a, na); const b = 0.035 * Math.sin(t * 1.3 + k * 1.7); f.nacelles.poser(k, M.makeRotationZ(b).setPosition(na[0], na[1] + ROUE.pend, -ROUE.y)); }
  // le train et ses passagers (ma place reste vide sans moi dans le wagon de tête)
  let n = 0; for (let k = 0; k < TRAIN.wagons; k++) { surVoie(train.s - k * TRAIN.pas, q); repere(q, M); if (k === 1) f.train.boundingSphere!.center.set(q.x, q.z, -q.y); if (k === 0) poser(f.tete, M); else f.train.setMatrixAt(k - 1, M); for (const s of [-0.32, 0.32]) { if (k === 0 && abord === M_HUIT) continue; if ((k * 2 + (s > 0 ? 1 : 0)) % 5 === 3) continue; f.passagers.poser(n++, I.makeTranslation(0, 0, s).premultiply(M)); } }
  f.passagers.n = n; f.train.instanceMatrix.needsUpdate = true;
  // les autos
  n = 0; for (let i = 0; i < AUTO.n; i++) { const c = autos.autos[i]; M.makeRotationY(c.h).setPosition(c.x, 0.18, -c.y); f.caisses.poser(i, M); if (i !== 0 || abord !== M_AUTOS) f.pilotes.poser(n++, I.makeTranslation(0.05, 0.02, 0).premultiply(M)); }
  f.pilotes.n = n;
  // les monstres : seulement quand le train approche
  for (let k = 0; k < f.monstres.length; k++) {
    const o = f.monstres[k], d = GUETS[k] - train.s; o.visible = d < (k === 4 ? 60 : 34) && d > (k === 0 ? -30 : -5); if (!o.visible) continue;
    surVoie(GUETS[k], q); let cote = 0, z = 0, ech = 1, tour = 0;
    if (k === 0) { ech = lisse(15, 9, d); z = 0; }
    else if (k === 1) z = d > 3.4 ? 8.6 - 4.4 * lisse(11, 5, d) : 4.2 + 2.3 * lisse(3.4, 0.5, d);
    else if (k === 2) { cote = 6 - 3.7 * lisse(9, 4, d); z = 0.35 * Math.sin(t * 9); tour = 0.35 * Math.sin(t * 7); ech = 0.95; }
    else if (k === 3) { cote = -6 + 3.5 * lisse(8, 3.5, d); z = 0.5 * Math.abs(Math.sin(t * 6)); tour = -0.2; }
    else { ech = 0.25 + 0.75 * lisse(20, 8, d); z = q.z + 1.2 - 2.6 * ech; }
    const fl = hypot(q.f[0], q.f[1]) || 1, fx = q.f[0] / fl, fy = q.f[1] / fl;
    M.makeRotationY(Math.atan2(-fy, -fx) + tour).scale(S.set(ech, k === 0 ? Math.max(0.001, ech) : ech, ech)).setPosition(q.x - fy * cote, Math.max(0, z), -(q.y + fx * cote)); poser(o, M);
  }
  const dx = Math.max(0, QUAIS[0].x - 20 - camera.position.x, camera.position.x - 420), dy = Math.max(0, 130 + camera.position.z); orgueForain(Math.max(0, 1 - hypot(dx, dy) / 70) * (abord === M_HUIT ? 0.25 * (1 - dedans) : 1));
}
/** La gerbe se règle sur la caméra de cette image-ci : posée avant elle, les filets les plus proches barraient l'écran. */
function gerbeVue(cam: THREE.Camera): void {
  const f = foire; if (!f) return; f.gerbe.visible = montree && gerbeT >= 0 && cam.position.x > 90; if (!f.gerbe.visible) return;
  poser(f.gerbe, M.identity()); f.gerbe.visible = poserGerbe(f.gerbe, gerbeT, gerbeX, Math.max(BASSIN.x0 + 2, Math.min(gerbeX, p.x + 1)), (BASSIN.y0 + BASSIN.y1) / 2, cam.position);
}
/** Caméra posée, juste avant le tracé : ce qui est dans le champ, de près ou de loin. */
export function trierFoire(cam: THREE.PerspectiveCamera): void { gerbeVue(cam);
  if (!foire || !montree) return; for (const t of [foire.nacelles, foire.passagers, foire.caisses, foire.pilotes]) t.trier(cam);
  enseigne = enseigneVue(-cam.position.z, enseigne, abord === M_AUTOS); foire.enseigne.visible &&= enseigne; foire.ampoules.geometry.setDrawRange(0, enseigne ? Infinity : foire.fixes);
}
/** Mon personnage, assis dans son manège : la racine de son corps est celle du siège. */
export function poseFoire(o: Pose): void {
  if (abord < 0 || !foire) return; let leve = 0;
  if (abord === M_ROUE) { nacelle(nac, angleRoue(nowMs / 1000), na); W.makeRotationY(Math.PI).setPosition(na[0] + 0.32, na[1] + 0.05, -ROUE.y); }
  else if (abord === M_AUTOS) { const c = autos.autos[0]; W.makeRotationY(c.h).setPosition(c.x + Math.cos(c.h) * 0.05, 0.2, -(c.y + Math.sin(c.h) * 0.05)); }
  else { surVoie(train.s, q); repere(q, W, 0.06); W.multiply(I.makeTranslation(-0.42, 0, 0)); leve = train.arret > 0 || q.genre === V_CHAINE ? 0 : 1; bras += (leve - bras) * 0.12; }
  o.wagon = W; o.assise = 1; o.speed = 0; o.tilt = 0; o.near = true; o.bras = abord === M_HUIT ? bras : 0; o.volant = abord === M_AUTOS ? 1 : 0; o.x = W.elements[12]; o.y = -W.elements[14]; o.lift = W.elements[13]; o.floor = 0;
}
let bras = 0;
/** La caméra du manège, après celle du jeu ; rend vrai quand elle a la main (mon corps est caché en vue « yeux »). */
export function vueFoire(dt: number): boolean {
  if (abord < 0) return false;
  viserSujet(0, 0, 0, 0, 0, false);
  lacet -= look.dx * 0.005; assiette = Math.max(-0.7, Math.min(0.9, assiette + look.dy * 0.004)); look.dx = look.dy = 0;
  if (look.tapes > 0) { look.tapes = 0; if (duree > 0.6) yeux = !yeux; }
  haut.set(0, 1, 0); let but = 64; const sk = shake * shake * 0.12, tx = Math.sin(nowMs * 0.05) * sk, ty = Math.sin(nowMs * 0.063 + 1) * sk;
  if (abord === M_ROUE) {
    // elle tourne autour de la nacelle ; au départ, face à la place et à l'obélisque
    nacelle(nac, angleRoue(nowMs / 1000), na); const c = Math.PI + 0.12 + lacet, d = yeux ? 0 : 4.6; O.set(na[0], na[1] + (yeux ? 1.35 : 1.5), -ROUE.y);
    camera.position.set(O.x - Math.cos(c) * d, O.y + (yeux ? 0 : 0.7 + assiette * 2), O.z + Math.sin(c) * d); vise.set(O.x + Math.cos(c) * 8, O.y - 0.6 - assiette * 5, O.z - Math.sin(c) * 8);
  } else if (abord === M_AUTOS) {
    const c = autos.autos[0]; capAuto += ecart(c.h, capAuto) * Math.min(1, dt * 3.4); if (!look.active) lacet += -lacet * Math.min(1, dt * 1.5); const h = capAuto + lacet, d = yeux ? -0.1 : 4.4; but = 62 + hypot(c.vx, c.vy);
    camera.position.set(c.x - Math.cos(h) * d, (yeux ? 1.5 : 2.75) + ty, -(c.y - Math.sin(h) * d) + tx); camera.position.x = Math.max(PISTE.x - PISTE.hw - 1.6, Math.min(PISTE.x + PISTE.hw + 1.6, camera.position.x)); camera.position.z = -Math.max(PISTE.y - PISTE.hh - 1.6, Math.min(PISTE.y + PISTE.hh + 1.6, -camera.position.z)); vise.set(c.x + Math.cos(h) * 3, 0.95, -(c.y + Math.sin(h) * 3));
  } else {
    if (!look.active) { lacet += -lacet * Math.min(1, dt * 1.2); assiette += -assiette * Math.min(1, dt * 1.2); }
    const v = Math.min(1, vTrain / 27), sr = v * 0.02; but = 66 + 24 * v;
    if (yeux) { surVoie(train.s, q); repere(q, M); cam3.set(-0.38, 1.36, 0); vise.set(6 * Math.cos(lacet), 1.1 - assiette * 5, -6 * Math.sin(lacet)); }
    else { surVoie(train.s - 2.5, q); repere(q, M); cam3.set(0, 2.3 + assiette, 0); vise.set(9 * Math.cos(lacet), 0.95 - assiette * 3, -9 * Math.sin(lacet)); }
    cam3.x += (Math.sin(nowMs * 0.071) * sr + tx); cam3.y += Math.sin(nowMs * 0.093) * sr + ty; camera.position.copy(cam3.applyMatrix4(M)); vise.applyMatrix4(M); haut.set(M.elements[4], M.elements[5], M.elements[6]);
    renderer.toneMappingExposure = expoBase() * (1 - 0.72 * dedans);
  }
  camera.up.copy(haut); camera.lookAt(vise); camera.up.set(0, 1, 0);
  fov += (but - fov) * Math.min(1, dt * 4); camera.fov = fov; camera.updateProjectionMatrix(); return yeux;
}
/** Gouttes sur l'objectif après la chute d'eau (feuille de style de la page). */
let eau: HTMLElement | null = null;
function gouttes(on: number): void {
  if (!eau) { if (!on) return; eau = document.createElement('div'); eau.id = 'gouttes'; for (let i = 0; i < 26; i++) { const g = document.createElement('i'), r = 8 + (i * 37 % 23); g.style.cssText = `left:${(i * 61.8) % 100}%;top:${(i * 38.2 + 7) % 92}%;width:${r}px;height:${r * 1.15}px;animation-delay:${(i % 7) * 0.09}s`; eau.append(g); } document.body.append(eau); }
  eau.classList.remove('on'); if (on) { void eau.offsetWidth; eau.classList.add('on'); }
}
