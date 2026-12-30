// La grande tente du bain de gong, côté jeu (shared/tente.ts : place, étapes ; decor/tente.ts : dehors ; decor/tente-dedans.ts : dedans ;
// gong.ts : le son ; shared/gong.ts : la partition). La nuit du festival, devant l'entrée, MONTER devient ENTRER : on soulève la toile,
// on entre, la techno s'étouffe ; l'image fixe de la scène paraît dans un cadre blanc ; un coup de gong, le cadre s'ouvre et tout
// prend vie ; la caméra glisse le long du gong, passe derrière, puis descend sur le matelas libre. Le bain dure autant qu'on veut :
// SORTIR (ou E, Entrée, Échap) ramène devant l'entrée. Calqué sur le passage des cabines (jeu/passage.ts) : table d'étapes pure,
// verrou des gestes, abri une fois le seuil franchi. Propre à chaque téléphone : rien n'est envoyé.
import * as THREE from 'three';
import { flying } from '@shared/balloon';
import { free } from '@shared/actor';
import { groundAt } from '@shared/world';
import { ARRET, capDedans, DEBUT_EVEIL, debutEtape, devantEntree, ENGAGE_TENTE, etapeTente, presEntree, rangTente, SAUTABLE, SCENE, TENTE, versMonde, horsTente, type EtapeTente } from '@shared/festival-tente';
import { WALKER_R } from '@shared/walker';
import { construireDedans, type Dedans } from '../decor/tente-dedans';
import { quandLaTenteArrive } from '../decor/tente';
import { GENS_TENTE } from '../personnages/gens-nuit';
import { majGong } from '../audio-gong';
import { bras } from '@shared/festival-gong';
import { flap } from '../audio';
import { sourdine } from '../audio-sourdine';
import { look, touchesTenues } from '../input';
import type { Pose } from '../people';
import { viserSujet } from '../decor/efface';
import { body, camera, cars, DT, meBody, PED_AMB, PED_N, people, peds, renderer, scene, shown, SLOT_PED, SLOT_REMOTE, SLOT_MAX, walker, wPrev } from './monde';
import { setAbri, setVerrou } from './etat';
import { enEntree, mode, type UsageMonter } from './voiture';
import { lulled } from './calins';
import { busy } from './plaquage';
import { enPassage, monde } from './passage';

// --- Ceux qui se trouvent sous la toile quand la nuit arrive en sortent par le bord, à l'arrêt
const o = { x: 0, y: 0 };
quandLaTenteArrive(() => {
  for (const p of peds) if (horsTente(p.st.x, p.st.y, WALKER_R + 0.05, o)) { p.st.x = o.x; p.st.y = o.y; p.st.vx = p.st.vy = 0; }
  for (const c of cars) if (horsTente(c.s.x, c.s.y, 2.8, o)) { c.s.x = c.px = o.x; c.s.y = c.py = o.y; c.s.vx = c.s.vy = 0; }
  if (horsTente(walker.x, walker.y, WALKER_R + 0.05, o)) { walker.x = o.x; walker.y = o.y; walker.vx = walker.vy = 0; }
});

const etape = { e: 'approche' as EtapeTente, k: 0 };
let t = -1;                 // s depuis le début de la séquence ; −1 : dehors
let pret = false, attendu = 0, sonne = false, dedansVu = false, saut = -1, sortie = -1, calme = 0, tenueS = false;
let depart = { x: 0, y: 0, h: 0 };
/** Ce qui reste de l'étouffement de la techno et du concert après la sortie (s), et sa part (0..1). */
let retour = 0, etouffe = 0;
let dedans: Dedans | null = null, chantier: Generator<void, Dedans> | null = null;
const seuil = devantEntree(ARRET), dedansP = devantEntree(-1.2);
const VERS = TENTE.h + Math.PI;   // cap vers l'intérieur

export const enTente = () => t >= 0;
export const presDeLaTente = () => pret;
/** Part (0..1) dont la techno et le concert sont étouffés (jeu/cube.ts). */
/** Temps de la partition (s depuis le début d'`eveil`). */
const partition = () => t - DEBUT_EVEIL;

// --- Construction de l'intérieur, par tranches de 4 ms à partir de l'approche
function construire(budget: number): boolean {
  if (dedans) return true;
  chantier ??= construireDedans();
  const fin = performance.now() + budget;
  for (;;) { const r = chantier.next(); if (r.done) { dedans = r.value; scene.add(dedans.groupe); chantier = null; return true; } if (performance.now() > fin) return false; }
}

// --- Tout le reste de la scène est caché pendant qu'on est dedans, puis rendu à l'identique
const caches: THREE.Object3D[] = [], visibles: boolean[] = [];
function montrerDedans(on: boolean): void {
  if (on === dedansVu || !dedans) return;
  dedansVu = on; dedans.groupe.visible = on;
  if (on) {
    caches.length = visibles.length = 0;
    for (const x of scene.children) { if (x === dedans.groupe || x.userData.devant === false || (x as THREE.Light).isLight || x === camera) continue; caches.push(x); visibles.push(x.visible); x.visible = false; }
  } else { for (let i = 0; i < caches.length; i++) caches[i].visible = visibles[i]; caches.length = visibles.length = 0; }
  lumiereTente(on);
}
/** Lumière des corps dedans : exposition, la lune chaude (venue du hublot), l'ambiance dorée des personnes ; la brume repoussée.
 *  Tout est noté à l'entrée et rendu tel quel à la sortie (le réglage NUIT n'est jamais passé par eclairer, qui le prendrait pour Noël). */
const avant = { expo: 1, lune: new THREE.Color(), luneI: 0, pres: 0, loin: 0 };
function lumiereTente(on: boolean): void {
  const sun = scene.children.find(x => (x as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight | undefined, fog = scene.fog as THREE.Fog | null;
  GENS_TENTE.on = on;
  if (on) {
    avant.expo = renderer.toneMappingExposure; if (sun) { avant.lune.copy(sun.color); avant.luneI = sun.intensity; } if (fog) { avant.pres = fog.near; avant.loin = fog.far; }
    renderer.toneMappingExposure = 1.05; if (sun) { sun.color.setRGB(1, 0.78, 0.5); sun.intensity = 1.3; } if (fog) { fog.near = 900; fog.far = 1600; }
  } else {
    renderer.toneMappingExposure = avant.expo; if (sun) { sun.color.copy(avant.lune); sun.intensity = avant.luneI; } if (fog) { fog.near = avant.pres; fog.far = avant.loin; }
  }
}

// --- Les corps : quatre promeneurs prêtés (le joueur du gong, trois dormeurs), tenus à chaque pas et rendus à leur place
const corps: number[] = [], places: { x: number; y: number; h: number }[] = [], role = new Int8Array(PED_N).fill(-1);
function engager(): void {
  liberer();
  for (let i = 0; i < PED_AMB && corps.length < 1 + SCENE.dormeurs.length; i++) {
    const p = peds[i]; if (!shown(i) || !free(p) || flying(p.fly) || p.fly.alt > 0 || p.lull > 0) continue;
    role[i] = corps.length; corps.push(i); places[i] = { x: p.st.x, y: p.st.y, h: p.st.h };
  }
}
function liberer(): void { for (const i of corps) { const p = peds[i], q = places[i]; p.st.x = q.x; p.st.y = q.y; p.st.h = q.h; p.st.vx = p.st.vy = 0; } corps.length = 0; role.fill(-1); }
const ICI = { x: 0, y: 0 };
/** Place de chacun dans la scène : le joueur sur son coussin, de profil vers le gong ; les dormeurs sur le dos, têtes à gauche. */
function placeDe(k: number, out: { x: number; y: number; h: number }): { x: number; y: number; h: number } {
  if (k === 0) { versMonde(SCENE.joueur.a - 0.12, SCENE.joueur.b, ICI); out.h = capDedans(-Math.PI / 2); }
  else { const [a, b] = SCENE.dormeurs[k - 1]; versMonde(a + 0.25, b, ICI); out.h = capDedans(-Math.PI / 2); }
  out.x = ICI.x; out.y = ICI.y; return out;
}
const PL = { x: 0, y: 0, h: 0 };
function tenir(): void { for (let k = 0; k < corps.length; k++) { const p = peds[corps[k]]; placeDe(k, PL); p.st.x = PL.x; p.st.y = PL.y; p.st.h = PL.h; p.st.vx = p.st.vy = 0; } }
/** Pose d'un promeneur (rendu.ts) : celle de son rôle dans la tente, s'il en a un. */
export function poseTente(i: number, q: Pose): Pose {
  const k = i < PED_N ? role[i] : -1; if (k < 0 || !dedansVu) return q;
  placeDe(k, PL); q.x = PL.x; q.y = PL.y; q.h = PL.h; q.speed = 0; q.tel = undefined; q.selfie = undefined; q.hold = false; q.loop = undefined; q.act = undefined;
  if (k === 0) { q.assise = 1; q.gong = vie() > 0 ? brasJoueur() : 0; q.floor = (q.floor ?? 0) - 0.33; q.tilt = 0; }
  else { q.tilt = Math.PI / 2; q.avant = false; q.floor = (q.floor ?? 0) + 0.14; }
  return q;
}
let brasJ = 0; const brasJoueur = () => brasJ;

// --- L'usage MONTER : ENTRER devant l'entrée
export const usageTente: UsageMonter = {
  pret: () => pret, prend: () => { if (t >= 0) return true; if (!pret) return false; commencer(); return true; },
  libelle: () => 'ENTRER', aria: () => 'Entrer dans la grande tente, pour un bain de gong', icone: 'porte',
};
function commencer(): void {
  t = 0; attendu = 0; sonne = false; saut = -1; sortie = -1; calme = 0; pret = false; depart = { x: walker.x, y: walker.y, h: walker.h };
  body.classList.add('tente'); setVerrou(true);
}
/** Fin propre : tout ce qui a été posé est retiré, le joueur est devant l'entrée, dos à la tente. */
export function sortirTente(): void {
  if (t < 0) return;
  const dedansDeja = rangTente(etapeTente(t, etape).e) >= rangTente(ENGAGE_TENTE);
  t = -1; montrerDedans(false); liberer(); setAbri(false); setVerrou(false); body.classList.remove('tente', 'tente-noir', 'tente-photo', 'tente-cadre', 'tente-bain', 'tente-calme'); fondu(0);
  if (dedansDeja) { const p = devantEntree(ARRET + 0.4); place(p.x, p.y, TENTE.h); wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h; walker.vx = walker.vy = 0; meBody.safe = Math.max(meBody.safe, 3); retour = 8; }
  camera.up.set(0, 1, 0);
}
/** Un appui pendant le film : on saute au matelas (en fondu de 0,4 s). */
export function sauterTente(): void { if (t < 0 || saut >= 0) return; const e = etapeTente(t, etape).e; if (rangTente(e) >= rangTente(SAUTABLE) && rangTente(e) < rangTente('couche')) saut = 0; }
/** SORTIR : fondu de 0,6 s, puis dehors. */
export function demanderSortie(): void { if (t >= 0 && sortie < 0 && rangTente(etapeTente(t, etape).e) >= rangTente('photo')) sortie = 0; }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const doux = (k: number) => k * k * (3 - 2 * k);
function place(x: number, y: number, h: number): void {
  walker.vx = (x - walker.x) / DT; walker.vy = (y - walker.y) / DT; wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h; walker.x = x; walker.y = y; walker.h = h;
}
function lerpCap(a: number, b: number, k: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }

// le voile, le cadre blanc et le noir : créés à la première entrée (les essais sans page chargent pas.ts, donc ce module)
let noirEl: HTMLElement | null = null, cadreEl: HTMLElement | null = null;
function ecran(): void {
  if (noirEl) return;
  const e = document.createElement('div'); e.id = 'tente'; e.innerHTML = '<div class="voile"></div><div class="cadre"></div><div class="noir"></div>'; document.body.append(e);
  noirEl = e.lastElementChild as HTMLElement; cadreEl = e.children[1] as HTMLElement;
}
let noirV = -1, cadreV = -1;
function fondu(v: number): void { const r = Math.round(v * 50) / 50; if (r !== noirV) { noirV = r; ecran(); noirEl!.style.opacity = String(r); } }
function cadre(k: number): void { const r = Math.round(k * 100) / 100; if (r !== cadreV) { cadreV = r; ecran(); cadreEl!.style.transform = `scale(${1 + 0.5 * r})`; cadreEl!.style.opacity = String(1 - r); } }
/** La scène vit (0 : figée, l'image fixe) : l'horloge passe de 0 à 1 en 0,8 s au début d'`eveil`. */
const vie = () => (t < 0 ? 0 : Math.max(0, Math.min(1, partition() / 0.8)));

/** Un pas de simulation. Vrai si la tente conduit le joueur : la marche, les gestes et les commandes attendent. */
export function stepTente(): boolean {
  const conduit = pasTente();
  sourdine.k = etouffe;   // le concert (audio.ts) et la techno (techno.ts) la lisent
  return conduit;
}
function pasTente(): boolean {
  if (retour > 0) retour = Math.max(0, retour - DT);
  if (t < 0) {
    etouffe = retour / 8;
    // la place d'abord : loin de l'entrée, rien d'autre n'est lu (les essais qui simulent `passage` n'ont pas `monde`)
    pret = presEntree(walker.x, walker.y) && monde === 'nuit' && mode === 'foot' && !enPassage() && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly);
    return false;
  }
  if (monde !== 'nuit' || mode !== 'foot') { sortirTente(); return false; }
  const e0 = etapeTente(t, etape).e;
  if (rangTente(e0) < rangTente(ENGAGE_TENTE) && (meBody.down > 0 || meBody.stag > 0 || meBody.duo > 0 || flying(meBody.fly))) { sortirTente(); return false; }   // dérangé avant le seuil
  // l'intérieur se construit par tranches dès l'approche ; s'il n'est pas prêt à la fin du noir, le noir tient (6 s au plus)
  const pretDedans = construire(4);
  if (e0 === 'noir' && etape.k > 0.99 && !pretDedans) { if ((attendu += DT) > 6) { sortirTente(); return false; } } else t += DT;
  const s = etapeTente(t, etape), r = rangTente(s.e), k = doux(Math.min(1, s.k));
  setAbri(r >= rangTente(ENGAGE_TENTE));
  switch (s.e) {
    case 'approche': place(lerp(depart.x, seuil.x, k), lerp(depart.y, seuil.y, k), lerpCap(depart.h, VERS, k)); break;
    case 'ouvre': place(seuil.x, seuil.y, VERS); if (!sonne) { sonne = true; flap(0.8); } break;
    case 'entre': place(lerp(seuil.x, dedansP.x, k), lerp(seuil.y, dedansP.y, k), VERS); break;
    default: place(dedansP.x, dedansP.y, VERS); walker.vx = walker.vy = 0;
  }
  etouffe = r < rangTente('entre') ? 0 : s.e === 'entre' ? 0.6 * k : 1;
  // à la fin du noir, on bascule dedans : les corps sont prêtés, l'intérieur paraît, le reste disparaît
  if (r >= rangTente('photo') && !dedansVu) { engager(); montrerDedans(true); }
  if (dedansVu) tenir();
  brasJ = 0;
  // saut au matelas, sortie : fondus
  if (saut >= 0) { saut += DT; if (saut >= 0.4) { t = debutEtape('couche'); saut = -1; } }
  if (sortie >= 0) { sortie += DT; if (sortie >= 0.6) { sortirTente(); return false; } }
  // SORTIR s'efface à moitié après 8 s sans toucher
  calme = look.active ? 0 : calme + DT; body.classList.toggle('tente-calme', calme > 8);
  const touche = touchesTenues(['KeyE', 'Enter', 'Escape']); if (touche && !tenueS && s.e === 'bain') demanderSortie(); tenueS = touche;
  return true;
}

// --- Image : son, cadre, fondus, caméra
const Pc = new THREE.Vector3(), Lc = new THREE.Vector3(), P0 = new THREE.Vector3(), L0 = new THREE.Vector3(), P1 = new THREE.Vector3(), L1 = new THREE.Vector3();
const reduit = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Point (a, b, z) de la scène, dans le repère du rendu. */
function pt(v: THREE.Vector3, a: number, b: number, z: number): THREE.Vector3 { versMonde(a, b, ICI); return v.set(ICI.x, groundAt(TENTE.x, TENTE.y) + z, -ICI.y); }
let lacet = 0, tangage = 0;
/** Plans de caméra : [position (a, b, z), visée (a, b, z)] au début de chaque étape à partir de `photo`, puis le bain. */
const G = SCENE.gong, M = SCENE.matelas;
const PLANS: Record<string, [number[], number[]]> = {
  photo: [[0, 0, 0.62], [0, 10, 0.62]],
  frappe: [[0.12, 1.02, 0.8], [G.a, G.b, G.z]],
  glisse: [[1.05, 2.95, 1.5], [-1.3, 5.3, 1.6]],
  bain: [[M.a - 0.6, M.b, 0.8], [0.45, 2.0, 0.42]],   // au-dessus de la tête, 0,55 m au-dessus du matelas : les pieds en bas de l'image
};
const PLAN_DE: Record<string, [string, string]> = { photo: ['photo', 'photo'], eveil: ['photo', 'photo'], frappe: ['photo', 'frappe'], glisse: ['frappe', 'glisse'], couche: ['glisse', 'bain'], bain: ['bain', 'bain'] };
/** Champ vertical (degrés) qui garde toute la largeur de la photo (champ vertical 36° sur 2038 × 1114). */
const champPhoto = () => 2 * Math.atan(Math.tan(18 * Math.PI / 180) * (2038 / 1114) / Math.max(1, camera.aspect)) * 180 / Math.PI;

/** Une fois par image, après la caméra du jeu (rendu.ts). Vrai : on ne dessine pas mon corps. */
export function vueTente(dt: number): boolean {
  majGong(t >= 0 && rangTente(etapeTente(Math.max(0, t), etape).e) >= rangTente('noir'), partition(), sortie >= 0 ? 1 - sortie / 0.6 : 1);
  if (t < 0) { cacherGens(false); return false; }
  const s = etapeTente(t, etape), r = rangTente(s.e);
  // le noir : fondu à la fin d'`entre` et pendant `noir`, levé au début de `photo` ; saut et sortie
  let noir = s.e === 'noir' ? 1 : s.e === 'entre' ? Math.max(0, (s.k - 0.6) / 0.4) : s.e === 'photo' ? Math.max(0, 1 - s.k * 8) : 0;
  if (saut >= 0) noir = Math.max(noir, saut / 0.4); if (sortie >= 0) noir = Math.max(noir, sortie / 0.6);
  if (s.e === 'couche' && saut < 0 && t - debutEtape('couche') < 0.4) noir = Math.max(noir, 1 - (t - debutEtape('couche')) / 0.4);
  fondu(noir);
  body.classList.toggle('tente-photo', s.e === 'photo' || s.e === 'eveil');
  cadre(s.e === 'photo' ? 0 : s.e === 'eveil' ? Math.min(1, s.k * 2.4 / 0.9) : 1);
  body.classList.toggle('tente-bain', s.e === 'bain');
  if (!dedansVu) return false;
  cacherGens(true);
  const tp = partition(); dedans!.maj(tp, vie()); brasJ = vie() > 0 ? bras(tp) : 0;
  // caméra : plans du film, puis le bain (le pouce tourne la vue, retour lent)
  const [de, a] = PLAN_DE[s.e] ?? ['photo', 'photo'], kk = reduit ? (s.k < 0.5 ? 0 : 1) : doux(Math.min(1, s.k));
  pt(P0, PLANS[de][0][0], PLANS[de][0][1], PLANS[de][0][2]); pt(L0, PLANS[de][1][0], PLANS[de][1][1], PLANS[de][1][2]);
  pt(P1, PLANS[a][0][0], PLANS[a][0][1], PLANS[a][0][2]); pt(L1, PLANS[a][1][0], PLANS[a][1][1], PLANS[a][1][2]);
  // dans `glisse`, la caméra passe derrière le gong par un arc
  Pc.lerpVectors(P0, P1, kk); Lc.lerpVectors(L0, L1, kk);
  if (s.e === 'glisse' && !reduit) { pt(P0, 1.35, 1.7, 1.05); const b = 4 * kk * (1 - kk); Pc.lerp(P0, b * 0.6); }
  viserSujet(0, 0, 0, 0, 0, false);
  if (s.e === 'bain') {
    lacet = Math.max(-1.22, Math.min(1.22, lacet - look.dx * 0.004)); tangage = Math.max(-0.3, Math.min(1.1, tangage - look.dy * 0.004)); look.dx = look.dy = 0;
    if (!look.active) { lacet -= lacet * Math.min(1, dt * 0.4); tangage -= tangage * Math.min(1, dt * 0.4); }
    Lc.sub(Pc); const l = Lc.length(), c0 = Math.atan2(-Lc.z, Lc.x) + lacet, e0 = Math.asin(Math.max(-1, Math.min(1, Lc.y / l))) + tangage;
    Lc.set(Math.cos(c0) * Math.cos(e0), Math.sin(e0), -Math.sin(c0) * Math.cos(e0)).multiplyScalar(l).add(Pc);
  } else { lacet = tangage = 0; look.dx = look.dy = 0; }
  camera.position.copy(Pc); camera.up.set(0, 1, 0); camera.lookAt(Lc);
  const champ = r <= rangTente('eveil') ? champPhoto() : r === rangTente('frappe') ? lerp(champPhoto(), 55, kk) : 55;
  if (Math.abs(camera.fov - champ) > 0.01) { camera.fov = champ; camera.updateProjectionMatrix(); }
  return r < rangTente('couche') || (s.e === 'couche' && s.k < 0.5);   // le matelas est vide sur la photo : on s'y couche ensuite
}
/** Les autres promeneurs et les joueurs distants ne sont pas dessinés dedans. */
function cacherGens(on: boolean): void {
  if (!on) return;
  for (let i = 0; i < PED_N; i++) if (role[i] < 0) people.hide(SLOT_PED + i);
  for (let s = SLOT_REMOTE; s < SLOT_MAX; s++) people.hide(s);
}
/** Ma pose dans le bain : couché sur le dos sur le matelas libre, la tête à gauche, les pieds vers les gongs. */
export function poseMoi(p: Pose): void {
  if (t < 0 || !dedansVu) return;
  versMonde(M.a + 0.15, M.b, ICI); p.x = ICI.x; p.y = ICI.y; p.h = capDedans(-Math.PI / 2); p.tilt = Math.PI / 2; p.avant = false; p.speed = 0;
  p.floor = (p.floor ?? 0) + 0.14; p.emo = undefined; p.selfie = undefined; p.hold = false; p.tel = undefined;
}

/** Pour les tests et les crochets. */
export const etatTente = () => ({ t: +t.toFixed(3), e: t >= 0 ? etapeTente(t, { e: 'approche', k: 0 }).e : null, pret, dedans: dedansVu, construit: !!dedans, corps: corps.length, etouffe: +etouffe.toFixed(3), cache: caches.length });
