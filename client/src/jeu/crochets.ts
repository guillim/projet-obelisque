// Crochets de test (window.__game) et lancement.
import { avecTrame, etatDevant, inscrire } from '../decor/devant';
import { tracer } from '../pellicule';
import { basculerCompile, compiler, decompiler } from '../compile';
import { elephantsEtat } from './elephants';
import { attenteZones, etatZones, placeLoin, presZones, zoneVeille, paquetsArrives } from './zones';
import { ecranZones } from '../zones/zones';
import { inscrits } from './place-loin';
import { VUE } from '../zones/recul';
import { FOULE } from '../personnages/foule';
import { OMBRE_U } from '../decor/sol-texture';
import { WORLD } from '@shared/world';
import { helloMsg } from './accueil';
import './actions/index';
import { crochetsActions } from './actions';
import { etatSaut } from './teleport';
import { type CarState } from '@shared/car';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE } from '@shared/npc';
import { GATE_LIFT, surfaceAt } from '@shared/world';
import { cleanName } from '@shared/names';
import { CLOSURE_BOXES } from '@shared/world';
import { HD_N, hdCouper, hdDemarrer, hdEtat, hdTick, hdU } from '../hd';
import { cielPhotoEtat, cielPhotoTick, poserCielPhoto } from '../decor/ciel-photo';
import { PEDX } from '@shared/but';
import { SPEC_N } from '@shared/concert';
import { AMB_N } from '@shared/ambiance';
import { PARKED, STATICS } from '@shared/world';
import { garees } from './garees';
import { heldKeys } from '../input';
import { foot } from '../tuning';
import { connect, net, sendRaw } from '../net';
import { GENRE_JOUEUR, prochesEtat } from '../people';
import { setPedVus, ai, BOUCLE, camera, cars, carStates, concertView, crepes, crowd, DT, el, fleet, fx, goals, lap, me, meBody, minds, myProfile, npcTrace, PED_AMB, peds, pedSt, people, pixelRatio, promo, renderer, scene, setMyProfile, SLOT_ME, SLOT_SINGER, SLOT_SPEC, specPos, TEST, vie, walker, world, wPrev, specShown, ambShown, crowdShown, setSpecShown, setAmbShown, setCrowdShown } from './monde';
import { driving, mode } from './voiture';
import { RK } from './calins';
import { tels } from './telephone';
import { partSprint } from './sprint';
import { acts, K_ME, pedAct } from './coups';
import { netSend, step } from './pas';
import { hud, setHudTick } from './hud';
import { boomEtat, boomRaz, chocFx, poseDegats } from './explosions';
import { cadrerZones } from '../zones/zones';
import { fovCible, render, setFovNow } from './rendu';
import { annonces, durees, essai, rallonge } from './chargement';
import { advance, begin, calibFait, chauffe, chauffer, departs, frame, monte, monteFini, pret, setAcc, shadowsOn, setHdSansGarde, setGardeOn, forcerFinesse } from './boucle';
import { started, nearCar, setNowMs, nowMs, setCamH, setShake, shake, setFootYaw, setStarted } from './etat';
import { remotes, syncNet } from './reseau';
import { epingle } from '@shared/comportements/caracteres/postes';
import { caracteres } from './caracteres';
import { concertClock, someoneNear, promote } from './foule';

let testClock: number | null = null;
if (TEST || BOUCLE) {
  // Mode test : pas de boucle ; les tests pilotent la simulation et demandent des images.
  const jeu: Record<string, unknown> = {
    cars: carStates,
    walker,
    lap,
    net,
    npcTrace,
    keys: heldKeys,
    renderer,
    scene,
    started: () => started,
    perfEtat: () => ({ plafond: monte().plafond, pixelRatio, shadowsOn, crowdShown, specShown, ambShown, calib: calibFait, departs }),
    proches: { etat: prochesEtat, vus: (i?: number) => people.proches(i), fondu: () => people.enFondu(), corps: (i: number) => people.corps(i) },
    hd: { n: HD_N, etat: hdEtat, couper: hdCouper, U: hdU, tick: hdTick, sansGarde: (on: boolean) => { setHdSansGarde(on); } },
    // T80 : le ciel photo posé depuis un test sur une page ouverte en fichier (JPEG en base64 ; sans `secondes`, envoi par bandes et fondu par `tick`)
    ciel: { poser: (b64: string, instantane = true) => poserCielPhoto(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]), instantane), etat: cielPhotoEtat, tick: cielPhotoTick },
    pret: () => pret,
    chargement: () => ({ annonces, durees: durees(), essai, rallonge }),   // T444
    chauffe: () => chauffe,
    garde: (on: boolean) => { setGardeOn(on); },
    finesse: (r: number) => { forcerFinesse(r); },
    mode: () => mode,
    carLod: (i: number) => fleet.lod(i),
    near: () => nearCar,
    driving: () => driving,
    elephants: elephantsEtat,
    patine: (i: number) => ({ ...cars[i].patine }),
    drift: (i: number) => ({ ...cars[i].drift }),   // charge du dérapage, tonneau en cours
    cabre: (i: number) => cars[i].cabre.a,   // moto sur une roue
    tour: (i: number) => ({ dedans: !!cars[i].tour, n: cars[i].tour?.n ?? 0, ...cars[i].pose }), degats: (i: number) => boomEtat().degats.find(d => d[0] === i)?.[1] ?? 0,   // looping
    remotes: () => remotes,
    // sans nom : solo ; avec un nom : connexion directe (sans passer par l'écran d'accueil)
    begin: (name?: string, color?: number) => { if (color !== undefined) { me.color = color; people.look(SLOT_ME, myProfile, color, GENRE_JOUEUR); } const n = name === undefined ? null : cleanName(name); begin(n); if (n !== null) connect(helloMsg); },
    setColor: (color: number) => { me.color = color; people.look(SLOT_ME, myProfile, color, GENRE_JOUEUR); },
    setProfile: (pf: number) => { setMyProfile(pf); people.look(SLOT_ME, pf, me.color, GENRE_JOUEUR); },
    people,
    // Avance le jeu de n pas de simulation, réseau compris.
    run: (n: number) => { for (let i = 0; i < n; i++) { setAcc(0); advance(performance.now(), DT); } },
    step: (n: number) => { for (let i = 0; i < n; i++) step(); },
    // Horloge des tests : une fois fixée (ms), les états pilotés par le temps réel (geste du câlin, relevé, léthargie) se capturent de façon reproductible ; null rend l'horloge réelle.
    clock: (ms: number | null) => { testClock = ms; },
    render: (libre = false) => { setNowMs(testClock ?? performance.now()); syncNet(nowMs); if (!libre) { if (mode === 'car') setCamH(cars[driving].s.h); setFovNow(fovCible()); } render(1, 1 / 60); setHudTick(2); hud(nowMs); return renderer.info.render; },
    ai,
    fx,
    boom: boomEtat, poseDegats,
    boomRaz,
    chocFx,
    statics: STATICS,
    peds,
    world,
    meBody,
    sprint: () => ({ k: partSprint() }),
    closures: CLOSURE_BOXES,
    // niveaux de détail du décor choisis autour de la caméra, comme pour un joueur qui s'y tiendrait (revue T7) ; niveau de détail
    // et tri hors champ des personnes refaits pour cette caméra (sinon elles restent triées pour la caméra du jeu)
    shot: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 35) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); world.update(nowMs / 1000, px, -pz); concertView.update(concertClock(), camera, specShown, nowMs / 1000, ambShown); vie.update(nowMs / 1000, camera, mode === 'car' ? cars[driving].s : walker, ai, someoneNear, mode === 'car'); cadrerZones(); camera.updateMatrixWorld(); people.commit(px, pz, camera); tracer(renderer, scene, camera); return people.drawn(); },
    setCar: (i: number, o: Partial<CarState>) => Object.assign(cars[i].s, o),
    // T49 : état de la caméra (champ, secousse en cours, roulis) et choc posé à la main
    camEtat: () => ({ fov: camera.fov, shake, x: camera.position.x, y: camera.position.y, z: camera.position.z, roulis: Math.asin(camera.matrixWorld.elements[1]) }),
    choc: (k: number) => { setShake(Math.max(shake, k)); },
    sol: surfaceAt,
    setWalker: (o: object, yaw?: number) => { Object.assign(walker, o); Object.assign(wPrev, { x: walker.x, y: walker.y, h: walker.h }); if (yaw !== undefined) setFootYaw(yaw); },
    sync: () => { setNowMs(testClock ?? performance.now()); if (!net.online) syncNet(nowMs); },
    send: netSend,
    acts,
    pedAct,
    minds, caracteres,
    crowd: (n?: number) => { if (n !== undefined) { setCrowdShown(n); setPedVus(n); } return crowdShown; },
    A_PUNCH,
    A_TAKE,
    A_HUG,
    A_KICK,
    // T22 : amis (rang de l'esprit : promeneur), fin d'amitié en s ; clé d'un autre joueur comme cible
    friends: () => minds.map((m, j) => m.fr > 0 ? { j, fl: m.fl, fr: m.fr, fw: m.fw } : null).filter(Boolean),
    RK,
    K_ME,
    foot,
    wire: sendRaw,
    // Force un personnage (promeneur i) à aller faire un geste à une cible (clé : promeneur ≥ 0, -2 moi)
    npcAct: (i: number, act: number, to: number) => { const m = minds[i]; Object.assign(m, { mode: 1, act, to, t: 5, n: 1, cd: 0, speed: act === A_HUG ? 1.4 : 2.6 }); },
    crepes,
    goals,
    tels,
    pedx: PEDX,
    // T1443 : l'essai de lieu compilé, allumé ou éteint dans la même page (même image figée pour compter les pixels qui diffèrent)
    compile: (on: boolean, z = false) => basculerCompile(renderer, on, z),
    // l'état fondu tenu hors de la boucle, pour un outil qui appelle `renderer.render` lui-même
    compilePose: (on: boolean) => (on ? compiler(renderer, scene) : decompiler()),
    // T190 : état des zones au-delà de la place (cycle, mesures du dernier chargement), ce qui les retient, veille
    zones: () => ({ zones: etatZones(), attente: attenteZones(), paquets: paquetsArrives(), veille: zoneVeille(), lisses: Array.from(GATE_LIFT), recul: VUE.recul, loin: inscrits() }),
    placeLoin,
    // T736 : `presZones(false)` retire les devantures en haute définition sans les rendre ; leur état : `zones().zones[k].pres`
    presZones,
    ecranZones,
    // Concert (T24) : foule, places de réserve (spectateur porté, -1), sortie forcée d'un spectateur, spectateurs affichés (garde-fou)
    concertCrowd: crowd,
    foule: { tenues: concertView.tenues, etat: () => concertView.etat(), pres: () => Array.from(concertView.near),
      // ombre cuite de la place au point (x, y) du sol, 0 soleil à 1 ombre : la lecture que fait le nuanceur de la foule
      ombre: (x: number, y: number) => { const im = OMBRE_U.value.image as { data: Uint8Array; width: number; height: number }, u = Math.min(im.width - 1, Math.max(0, Math.floor((0.5 + x * 0.5 / WORLD.halfW) * im.width))), v = Math.min(im.height - 1, Math.max(0, Math.floor((0.5 - y * 0.5 / WORLD.halfH) * im.height))); return im.data[v * im.width + u] / 255; }, modeles: FOULE.map(m => ({ rang: m.rang, repli: m.repli, haut: m.haut })) },
    pedSt,
    promo,
    promote,
    concertView,
    specShown: (n?: number) => { if (n !== undefined) setSpecShown(n); return specShown; },
    ambShown: (n?: number) => { if (n !== undefined) setAmbShown(n); return ambShown; },
    AMB0: SPEC_N,
    AMB_N,
    PARKED, garees,
    vie,
    specPos,
    PED_AMB,
    SLOT_SINGER,
    SLOT_SPEC,
    devant: etatDevant,
    saut: etatSaut,
    npcCalm: (on: boolean) => { for (let i = 0; i < minds.length; i++) { const m = minds[i]; m.calm = on || epingle(i); if (on) Object.assign(m, { mode: 0, act: 0, cd: 0 }); } },
    camera,
  };
  // crochets des actions (jeu/actions/) : un nom déjà pris ici fait échouer le chargement
  for (const [n, v] of Object.entries(crochetsActions())) {
    if (n in jeu) throw new Error(`__game : crochet « ${n} » déclaré deux fois`);
    jeu[n] = v;
  }
  (window as unknown as Record<string, unknown>).__game = jeu;
}
if (TEST) {
  el('start').style.display = 'none'; setStarted(true);
  // T52, tests seulement : ?hd=1 charge le paquet tout de suite, sans fondu (pas de boucle d'animation ici)
  if (new URLSearchParams(location.search).get('hd') === '1') void hdDemarrer(renderer, scene, camera, () => false, true);
  // T263 : la page de test ne passe pas par le préchauffage ; le décor y prend quand même sa variante tramée, liée d'avance
  world.enFond();
  inscrire(scene); avecTrame(true, () => renderer.compile(scene, camera));
  render(1, 1 / 60);
} else {
  requestAnimationFrame(frame);
  void chauffer();
}
// T94 : tout est branché ; sur une page de test, l'écran de chargement s'en va. Dernière instruction de ce module : une erreur avant elle
// laisse le message d'échec de la page s'afficher (main.ts n'importe ensuite que jeu/remise et jeu/banc, crochets des bancs)
monteFini();
