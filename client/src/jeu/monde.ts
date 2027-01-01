// État du monde et des entités : rendu, caméra, voitures, personnes, promeneurs, foule, pièces, ballons, moi.
import { HAUTS_REPLI } from '../personnages/tenues';
import '../neige';
import { horsDevant } from '../decor/devant';
import * as THREE from 'three';
import { cabre, type Cabre } from '@shared/cabre';
import { derapage, patine, type Derapage, type Patine } from '@shared/drift';
import { makeCar, type CarState } from '@shared/car';
import { makeLap } from '@shared/lap';
import { AI_CARS, CAR_SLOTS, COINS, F1_SLOT, MAX_PLAYERS, MIN_LAP_S, MOTO_SLOT, PLAYER_COLORS, spawnPoint } from '@shared/proto';
import type { PoseTour, Tour } from '@shared/looping';
import { makeWalker } from '@shared/walker';
import { glslTons, TONS } from '../soleil';
import { PELLICULE, preparerPellicule, TONS_NEUTRES } from '../pellicule';
import { poserAir } from '../decor/air';
import { poserNuages } from '../decor/nuages';
import { makeTraffic, type Obstacle } from '@shared/traffic';
import { makeBody, makePeds, type Autre, type PedGo } from '@shared/peds';
import { VENDOR } from '@shared/camion';
import { epingle, RANGS } from '@shared/comportements/caracteres/postes';
import { donnerCaracteres, makeMinds, type Cand } from '@shared/npc';
import { makeBalloons, BALLOON_SPOTS } from '@shared/balloon';
import { buildBalloons } from '../balloons';
import { buildEffects } from '../effects';
import { WORLD } from '@shared/world';
import { buildCoins, buildTagMarker, monterScene } from '../scene';
import { buildFleet, TRAFFIC_COLORS } from '../cars';
import { buildCrepes } from '../crepes';
import { makeGoals, type Mover } from '@shared/but';
import { makeCrepes, seedCrepes } from '@shared/crepes';
import { makeCrowd, SPEC_N } from '@shared/concert';
import { buildConcertView } from '../concert';
import { TACHES_NUIT } from '../decor/public-nuit';
import { addAmbient, AMB_N } from '@shared/ambiance';
import { asseoirPlace } from '@shared/comportements/margelles';
import { reserver, ZGAREES_PAR, ZGENS_N } from '@shared/comportements/vie-zones';
import { PARKED } from '@shared/world';
import { buildStreetLife } from '../densite';
import { buildExplosions } from '../explosion';
import { buildDebris } from '../debris';
import { buildBattes } from '../battes';
import { buildPeople, GENRE_JOUEUR, prochesInscrire } from '../people';
import { PLACES, placeDe } from '../personnages/sosies';
import { cam } from '../tuning';
import { flap, honk } from '../audio';
import { net } from '../net';
import { nowMs } from './etat';
import { derouler, etape, graphique } from './chargement';
import { essayerGraphique } from '../prechauffe';

performance.mark('obelisque:debut');   // T11 : jalons du chargement (test/charge.mjs)
export const TEST = location.hash === '#test';
// T34 : « #boucle » = les crochets de test (window.__game) avec la vraie boucle d'animation et le vrai démarrage (test/demarrage.mjs)
export const BOUCLE = location.hash.startsWith('#boucle'), FIGE = location.hash === '#boucle-fige';   // « -fige » (test) : les constructions différées ne finissent jamais
export const DT = 1 / 60;
export const TOUCH_MS = 1500;      // durée pendant laquelle je simule une voiture libre que je viens de pousser

export const canvas = document.getElementById('gl') as HTMLCanvasElement;
// B208 : toile opaque. Three.js 0.187 demande toujours un contexte « alpha: true » : les matériaux à alpha vers couverture (cartes
// de feuilles, cheveux du paquet) écrivent alors un alpha < 1 sur leurs bords et le fond clair de la page transparaît, en liserés
// de points (0,97 % des pixels au bord des jardins). Le contexte est donc créé ici, sans alpha ; le fond noir de la toile
// (index.html) donne le même résultat si un navigateur ne respecte pas l'attribut.
const OPTIONS_GL = { antialias: !PELLICULE, powerPreference: 'high-performance' } as const;
const contexte = canvas.getContext('webgl2', { ...OPTIONS_GL, alpha: false, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
export const renderer = new THREE.WebGLRenderer({ canvas, ...OPTIONS_GL, ...(contexte ? { context: contexte } : {}) });
// T444 : hors des pages de test, Three.js n'interroge plus chaque programme (trois appels bloquants) ; prechauffe.ts et le rapport le font
renderer.debug.checkShaderErrors = location.hash === '#test';
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Étalonnage (T37 : courbe Neutre, choisie à l'œil sur planches ; T91 : contraste et teinte chaud/froid ajoutés dans la même
// fonction, `glslTons`, donc dans chaque matériau et sans passe plein écran). Posé avant la compilation du premier shader.
const TONS_VIDE = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes(TONS_VIDE)) throw new Error('fonction de tons : le bloc de Three.js a changé');
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(TONS_VIDE, PELLICULE ? TONS_NEUTRES : glslTons());
poserAir(); poserNuages();
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = TONS.expo;
export const PR_MAX = Math.min(window.devicePixelRatio || 1, 2), PR_MIN = 0.75;
// Niveaux de finesse, du plus fin au plus grossier (un cran = 0,125). Le calibrage (T34, plus bas) part du niveau retenu à la dernière
// partie (NIVEAU_0) et cherche toujours jusqu'au plus fin : le cliquet de T34 (« d » : jamais plus fin que le niveau où le garde-fou
// était descendu en jeu) est retiré (flou, 20 déc.) ; un mauvais moment passager ne fixe plus la finesse, et le jeu remonte (perf).
export const NIVEAUX: number[] = []; for (let r = PR_MAX; r > PR_MIN + 1e-6; r -= 0.125) NIVEAUX.push(r); NIVEAUX.push(PR_MIN);
export const FINESSE_CLE = 'obelisque.finesse';
export const NIVEAU_0 = ((): number => {
  if (TEST) return 0;
  try {
    const m = localStorage.getItem(FINESSE_CLE), r = m ? parseFloat(m) : NaN;   // un ancien « d » final est ignoré
    return r >= PR_MIN ? NIVEAUX.findIndex(v => v <= r + 1e-6) : 0;
  } catch { return 0; }
})();
export let pixelRatio = NIVEAUX[NIVEAU_0];
export function setPixelRatio(v: number): void { pixelRatio = v; }
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
if (PELLICULE) preparerPellicule(renderer);   // T1441 : expérience, éteinte par défaut

/** T472 : programmes déjà dessinés une fois (l'essai de la carte graphique, puis les lots de boucle.ts). */
export const dessines = new Set<unknown>();
// T444 : le montage rend la main entre deux unités (`await` au premier niveau du module : les modules suivants attendent celui-ci)
export const world = await derouler(monterScene(renderer, TEST ? undefined : s => new Promise(tot => { renderer.setSize(innerWidth, innerHeight, false); essayerGraphique(renderer, s, dessines, tot).then(graphique).catch(e => console.error(e)).finally(tot); }))), scene = world.scene;
performance.mark('obelisque:scene');
// T191 : plan lointain à 1 600 m (1 200 avant) : du fond d'une zone (jusqu'à 610 m de l'obélisque), la voûte du ciel (rayon 900) et l'horizon
// du côté opposé sortaient du champ et laissaient un trou noir au-dessus de la place
export const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 1600);

export function resize(): void {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

export const el2 = (id: string) => document.getElementById(id)!;
export const startEl = el2('start');
// --- État de jeu ---
interface CarEntity { s: CarState; px: number; py: number; ph: number; roll: number; pitch: number; yawRate: number; accel: number; remote: boolean; touched: number; rvx: number; rvy: number; tour: Tour | null; pose: PoseTour; drift: Derapage; patine: Patine; cabre: Cabre }   // tour, pose : dans le looping (jeu/looping.ts) ; drift : charge du dérapage et tonneau (shared/drift.ts) ; rvx, rvy : vitesse d'une voiture tenue par un autre joueur (m/s), pour doser les chocs seulement
export const cars: CarEntity[] = CAR_SLOTS.map(([x, y, h], i) => ({ s: makeCar(x, y, h, i === MOTO_SLOT), px: x, py: y, ph: h, roll: 0, pitch: 0, yawRate: 0, accel: 0, remote: false, touched: 0, rvx: 0, rvy: 0, tour: null, pose: { z: 0, p: 0, l: 0 }, drift: derapage(), patine: patine(), cabre: cabre() }));
export const carStates = cars.map(c => c.s);
// Circulation automatique (locale à chaque téléphone pour l'instant) et effets de dérapage
await etape('effets');
export const AI_N = AI_CARS, parked = PARKED, ai = makeTraffic(AI_N), fx = buildEffects(scene), boomFx = buildExplosions(scene), debris = buildDebris(scene), battes = buildBattes(scene);
// Rendu de toutes les voitures (joueurs puis circulation) : deux modèles en alternance, instanciés
// (T21 : modèle et teinte modifiables — une place de réserve prend ceux de la voiture automatique prise ; une remplaçante change de teinte)
export const aiModel = (k: number) => (k + 1) % 2, aiColor = (k: number, gen: number) => TRAFFIC_COLORS[(k + 3 * gen) % TRAFFIC_COLORS.length];
// T39 : les voitures garées (shared/world.ts PARKED) sont les dernières de la flotte : mêmes maillages et niveaux de détail, aucun appel de dessin de plus
export const fleetModels = [...cars.map((_, i) => (i === F1_SLOT ? 2 : i === MOTO_SLOT ? 3 : i % 2)), ...ai.map((_, i) => aiModel(i)), ...parked.map(c => c.model),
  // T270 : places de réserve des voitures garées d'une zone (jeu/vie-zones.ts), les dernières de la flotte
  ...Array.from({ length: 2 * ZGAREES_PAR }, (_, k) => (k < ZGAREES_PAR ? 0 : 1))], fleetColors = [...CAR_SLOTS.map(c => c[3]), ...ai.map((_, i) => aiColor(i, 0)), ...parked.map(c => TRAFFIC_COLORS[c.color % TRAFFIC_COLORS.length]), ...Array.from({ length: 2 * ZGAREES_PAR }, () => TRAFFIC_COLORS[0])];
await etape('flotte');
// T263 : on ne voit jamais à travers les voitures ni les personnes (decor/devant.ts)
export const fleet = horsDevant(scene, s => buildFleet(s, fleetModels, fleetColors, cars.length + AI_N, cars.length));
export const carSrc = cars.map(() => -1);   // places de réserve : voiture automatique d'origine (k * 1000 + teinte), -1 sinon (hors ligne ; en ligne, net.carSrc)
export const allCarStates = [...carStates, ...ai.map(c => c.st)];
export const obstacles: Obstacle[] = [], folk: Obstacle[] = [];
// Tous les humains passent par le même rendu instancié
// Promeneurs : PED_AMB d'ambiance, puis PROMO_N places de réserve pour les spectateurs du concert qui sortent de la foule le temps
// d'une action (T24) ; puis moi, les autres joueurs, la chanteuse et les spectateurs tout proches de la caméra (concert.ts)
export const PED_AMB = 36, PROMO_N = 6, PED_N = PED_AMB + PROMO_N, SLOT_PED = 0, SLOT_ME = PED_N, SLOT_REMOTE = PED_N + 1, SLOT_MAX = PED_N + MAX_PLAYERS;
// places de détail de la foule (T83) : NEAR_SPEC personnes des foules proches de la caméra en personnage complet, le plus proche d'abord (concert.ts)
export const SLOT_SINGER = SLOT_MAX, NEAR_SPEC = 24, SLOT_SPEC = SLOT_MAX + 1;
await etape('personnes');
export const people = horsDevant(scene, s => buildPeople(s, SLOT_MAX + 1 + NEAR_SPEC, SPEC_N + AMB_N + ZGENS_N + TACHES_NUIT));
performance.mark('obelisque:personnes');
await etape('crepes');
// Trace pour les tests (multi.mjs) : pose du dernier promeneur annoncé (out : envoyé par moi au moment du coup, in : reçu)
export const npcTrace: { out: { i: number; x: number; y: number; t: number } | null; in: { i: number; x: number; y: number; t: number } | null } = { out: null, in: null };
// Promeneurs d'ambiance (locaux à chaque téléphone)
export const peds = makePeds(PED_N);
export const pedSt = peds.map(p => p.st);
// Places de réserve du concert : ni groupe ni zone, rangées hors de la place tant qu'aucun spectateur ne les occupe
export const PARK = [-WORLD.halfW + 2, -WORLD.halfH + 2];
for (let i = PED_AMB; i < PED_N; i++) Object.assign(peds[i], { lead: -1, grp: -1, slot: 0, zone: 3 }), Object.assign(peds[i].st, { x: PARK[0], y: PARK[1], vx: 0, vy: 0 });
// Leurs décisions (shared/npc.ts) : réagir aux gestes reçus, rarement en prendre l'initiative
export const minds = makeMinds(PED_N);
minds.forEach((m, i) => { m.g = peds[i].grp; });                                  // petits groupes (peds.ts) : ils ripostent ensemble
donnerCaracteres(minds, PED_AMB, i => i === VENDOR || epingle(i));   // T314 : peureux, bagarreurs, ordinaires
for (const i of RANGS) minds[i].calm = true;   // T856 : conduite à part, ils ne frappent ni ne ripostent, et ne suivent personne
export const pedGo: (PedGo | null)[] = new Array(PED_N).fill(null), spontRng = { r: 977, me: 0 }, cands: Cand[] = [];
export const avoid: Autre[] = [];
// Camion à crêpes (T26) : file d'attente (shared/crepes.ts, locale comme les promeneurs) et son rendu
export const goals = makeGoals(PED_AMB), movers: Mover[] = [], pedCars: CarState[] = [];   // T51 : traverser au passage, regarder un monument ou le concert
export const crepes = makeCrepes(PED_AMB), crepeView = buildCrepes(scene);   // la file ne prend que les promeneurs d'ambiance (le joueur : rang PED_AMB)
seedCrepes(crepes, peds, PED_AMB);
// Qui porte quoi (T171, B181, personnages/sosies.ts) : chaque promeneur a sa place dans la garde-robe, choisie d'après ceux qu'il
// côtoie, une fois pour toutes ; le profil de secours et sa chemise suivent la même place
people.places(PLACES);
for (let i = 0; i < PED_N; i++) { const p = placeDe(i); people.look(SLOT_PED + i, (p * 7 + 3) % 10, HAUTS_REPLI[(p * 5) % HAUTS_REPLI.length]); }
// Concert (T24, shared/concert.ts) : 150 spectateurs déterministes, dessinés à part (concert.ts) ; promo[k] : spectateur porté par la
// place de réserve PED_AMB + k (-1 libre). pedOn[i] : le promeneur i est affiché et simulé (les pedVus premiers et les places occupées).
await etape('concert');
export const crowd = reserver(asseoirPlace(addAmbient(makeCrowd(), world.props)));
await etape('foule-corps');
const corpsFoule = people.crowd(crowd.n + TACHES_NUIT);
await etape('concert-vue');
export const concertView = buildConcertView(people, crowd, corpsFoule, SLOT_SINGER, SLOT_SPEC, NEAR_SPEC);
goals.public = crowd;   // T311 : des promeneurs vont se joindre au public
export const promo = new Int16Array(PROMO_N).fill(-1), promoCalm = new Float32Array(PROMO_N), pedOn = new Uint8Array(PED_N);
export const shown = (i: number) => pedOn[i] === 1 && !peds[i].absent;
export function refreshPedOn(): void { for (let i = 0; i < PED_N; i++) pedOn[i] = i < PED_AMB ? (i < pedVus ? 1 : 0) : promo[i - PED_AMB] >= 0 ? 1 : 0; }
export const specPos = Array.from({ length: crowd.n }, (_, i) => ({ x: crowd.hx[i], y: crowd.hy[i] }));
// Promeneurs, spectateurs et personnes d'ambiance affichés (le garde-fou de fluidité les réduit à 12, 60 et un tiers ; boucle.ts)
export let crowdShown = PED_AMB;
export function setCrowdShown(v: number): void { crowdShown = v; }
/** Promeneurs encore dessinés et simulés (les premiers rangs) : suit crowdShown quelques-uns à la fois (T220, B391, foule.ts `eclaircirPromeneurs`). */
export let pedVus = PED_AMB;
export function setPedVus(v: number): void { pedVus = v; refreshPedOn(); }
export let ambShown = crowd.amb.fin - SPEC_N;
export function setAmbShown(v: number): void { ambShown = v; }
await etape('rue');
export const vie = buildStreetLife(scene);                   // trottinettes, pigeons (T39)
vie.onTakeoff = d => flap(1 - d / 30);              // bruit d'ailes, éteint à 30 m
export let specShown = SPEC_N;
export function setSpecShown(v: number): void { specShown = v; }
export const honkAt = new Float64Array(AI_N);
// Défi des pièces d'or : les ramasser toutes le plus vite possible (à pied ou en voiture)
export const coins = buildCoins(scene, COINS), coinGot = COINS.map(() => false);
// Ballons cœur (T25) : poteaux, réapparition, vols (règles dans shared/balloon.ts) ; un seul appel de dessin pour tous
export const balloons = makeBalloons(), balloonFx = buildBalloons(scene, BALLOON_SPOTS, BALLOON_SPOTS.length + 20);

export const pedFlyIn = new Map<number, number>();   // promeneur → secondes avant son envol (il rejoint d'abord le poteau, voir net.onBalloon)


export const tagMarker = buildTagMarker(); scene.add(tagMarker);
net.onProp = (i, dx, dy) => world.knockProp(i, dx, dy, nowMs);
el2('horn').addEventListener('pointerdown', () => honk(1, 0.92));
export const me = { name: '', color: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)] };
export const [sx0, sy0, sh0] = spawnPoint(0);
export const walker = makeWalker(sx0, sy0, sh0);
// T594 : je monte sur les pentes (les promeneurs en font le tour)
walker.z = 0;
export const wPrev = { x: walker.x, y: walker.y, h: walker.h };
export let myProfile = Math.floor(Math.random() * 10);
export function setMyProfile(v: number): void { myProfile = v; }
people.look(SLOT_ME, myProfile, me.color, GENRE_JOUEUR);
prochesInscrire(people, () => myProfile);
export const lap = makeLap();
/** Mon meilleur tour en voiture, gardé d'une visite à l'autre. */
export const TOUR_CLE = 'obelisque.tour';
try { const t = parseFloat(localStorage.getItem(TOUR_CLE) ?? ''); if (t >= MIN_LAP_S) lap.best = t; } catch { /* ignoré */ }
// Corps « renversables » : moi et les promeneurs (les autres joueurs se projettent eux-mêmes et diffusent leur pose)
export const meBody = makeBody(walker);





await etape('branchement');
export const body = document.body, el = (id: string) => document.getElementById(id)!;
if (/[?&]debug\b/.test(location.search)) body.classList.add('debug');   // relevés de test (T54)
export const fade = el('fade'), exitBtn = el('exit');
