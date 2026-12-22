// Crochets de test (window.__game) et lancement.
import { helloMsg } from './accueil';
import { type CarState } from '@shared/car';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE } from '@shared/npc';
import { surfaceAt } from '@shared/world';
import { cleanName } from '@shared/names';
import { CLOSURE_BOXES } from '@shared/world';
import { HD_N, hdCouper, hdDemarrer, hdEtat, hdTick, hdU } from '../hd';
import { PEDX } from '@shared/but';
import { SPEC_N } from '@shared/concert';
import { AMB_N } from '@shared/ambiance';
import { PARKED } from '@shared/world';
import { duoTime } from '@shared/duo';
import { heldKeys } from '../input';
import { foot } from '../tuning';
import { connect, net, sendRaw } from '../net';
import { ai, balloonFx, balloons, body, BOUCLE, camera, cars, carStates, concertView, crepes, crowd, DT, el, FIGE, fleet, fx, goals, lap, me, meBody, minds, myProfile, npcTrace, PED_AMB, peds, pedSt, people, pixelRatio, promo, renderer, scene, setMyProfile, SLOT_ME, SLOT_SINGER, SLOT_SPEC, specPos, TEST, vie, walker, world, wPrev } from './monde';
import { driving, enterCar, exitCar, mode } from './voiture';
import { endHug, grabBalloon, hug, hugged, hugPair, lulled, onHug, pedTakeBalloon, posing, RK } from './calins';
import { acts, K_ME, kick, pedAct, punch, safeUntil } from './coups';
import { busy, chokeMine, duoCamK, duoEl, duoOf, duos, findTake, holdPed, npcDuo, pedDo, takedown } from './plaquage';
import { concertClock, emo, emote, emoWheel, promote, remotes, someoneNear, syncNet } from './pnj';
import { nearBal, nearCar, nearPlayer, netSend, step } from './pas';
import { hud, setHudTick } from './hud';
import { etatPassage } from './passage';
import { basculerNuit, etatNuit, NUIT, preparerNuit } from '../decor/nuit';
import { prechauffer } from '../prechauffe';
import { LASERS, rayon } from '@shared/nuit';
import { CABINES, devantPorte, SECRETE } from '@shared/passage';
import { fovCible, render, setCamH, setFootYaw, setFovNow, setShake, shake } from './rendu';
import { advance, ambShown, begin, calibFait, chauffe, chauffer, crowdShown, departs, frame, monte, nowMs, pret, setAcc, setAmbShown, setNowMs, setSpecShown, setStarted, shadowsOn, specShown, started } from './boucle';

export let hdSansGarde = false;
export let gardeOn = true;
let testClock: number | null = null;
if (TEST || BOUCLE) {
  // Mode test : pas de boucle ; les tests pilotent la simulation et demandent des images.
  (window as unknown as Record<string, unknown>).__game = {
    cars: carStates, walker, lap, net, npcTrace, keys: heldKeys, renderer, scene, started: () => started, perfEtat: () => ({ plafond: monte.plafond, pixelRatio, shadowsOn, crowdShown, specShown, ambShown, calib: calibFait, departs }), hd: { n: HD_N, etat: hdEtat, couper: hdCouper, U: hdU, tick: hdTick, sansGarde: (on: boolean) => { hdSansGarde = on; } }, pret: () => pret, chauffe: () => chauffe, garde: (on: boolean) => { gardeOn = on; }, mode: () => mode, carLod: (i: number) => fleet.lod(i), near: () => nearCar, driving: () => driving, remotes: () => remotes,
    // sans nom : solo ; avec un nom : connexion directe (sans passer par l'écran d'accueil)
    begin: (name?: string, color?: number) => { if (color !== undefined) { me.color = color; people.look(SLOT_ME, myProfile, color); } const n = name === undefined ? null : cleanName(name); begin(n); if (n !== null) connect(helloMsg); },
    setColor: (color: number) => { me.color = color; people.look(SLOT_ME, myProfile, color); },
    setProfile: (pf: number) => { setMyProfile(pf); people.look(SLOT_ME, pf, me.color); }, people,
    // Avance le jeu de n pas de simulation, réseau compris.
    run: (n: number) => { for (let i = 0; i < n; i++) { setAcc(0); advance(performance.now(), DT); } },
    step: (n: number) => { for (let i = 0; i < n; i++) step(); },
    // Horloge des tests : une fois fixée (ms), les états pilotés par le temps réel (geste du câlin, relevé, léthargie) se capturent de façon reproductible ; null rend l'horloge réelle.
    clock: (ms: number | null) => { testClock = ms; },
    render: (libre = false) => { setNowMs(testClock ?? performance.now()); syncNet(nowMs); if (!libre) { if (mode === 'car') setCamH(cars[driving].s.h); setFovNow(fovCible()); } render(1, 1 / 60); setHudTick(2); hud(nowMs); return renderer.info.render; },
    ai, fx, peds, world, meBody, closures: CLOSURE_BOXES,
    shot: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 35) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); world.update(nowMs / 1000, px, -pz);
      concertView.update(concertClock(), camera, specShown, nowMs / 1000, ambShown); vie.update(nowMs / 1000, camera, mode === 'car' ? cars[driving].s : walker, ai, someoneNear, mode === 'car');
      // niveaux de détail du décor choisis autour de la caméra, comme pour un joueur qui s'y tiendrait (revue T7) ; niveau de détail
      // et tri hors champ des personnes refaits pour cette caméra (sinon elles restent triées pour la caméra du jeu)
      camera.updateMatrixWorld(); people.commit(px, pz, camera); renderer.render(scene, camera); return people.drawn(); },
    setCar: (i: number, o: Partial<CarState>) => Object.assign(cars[i].s, o),
    // T49 : état de la caméra (champ, secousse en cours, roulis) et choc posé à la main
    camEtat: () => ({ fov: camera.fov, shake, x: camera.position.x, y: camera.position.y, z: camera.position.z, roulis: Math.asin(camera.matrixWorld.elements[1]) }), choc: (k: number) => { setShake(Math.max(shake, k)); }, sol: surfaceAt,
    setWalker: (o: object, yaw?: number) => { Object.assign(walker, o); Object.assign(wPrev, { x: walker.x, y: walker.y, h: walker.h }); if (yaw !== undefined) setFootYaw(yaw); },
    sync: () => { setNowMs(testClock ?? performance.now()); if (!net.online) syncNet(nowMs); }, hugPair, posing, endHug, enter: enterCar, exit: exitCar, send: netSend, hug, onHug, nearPlayer: () => nearPlayer, lulled, hugged,
    punch, acts, pedAct, myAct: () => acts.get(net.id)?.[0] ?? -1, punchReady: () => meBody.pcd <= 0,
    kick, kickReady: () => meBody.kcd <= 0,
    minds, crowd: () => crowdShown, A_PUNCH, A_TAKE, A_HUG, A_KICK,
    // T22 : amis (rang de l'esprit : promeneur), fin d'amitié en s ; clé d'un autre joueur comme cible
    friends: () => minds.map((m, j) => m.fr > 0 ? { j, fl: m.fl, fr: m.fr, fw: m.fw } : null).filter(Boolean), RK, K_ME, foot, wire: sendRaw,
    // Force un personnage (promeneur i) à aller faire un geste à une cible (clé : promeneur ≥ 0, -2 moi)
    npcAct: (i: number, act: number, to: number) => { const m = minds[i]; Object.assign(m, { mode: 1, act, to, t: 5, n: 1, cd: 0, speed: act === A_HUG ? 1.4 : 2.6 }); },
    crepes, goals, pedx: PEDX,
    // Concert (T24) : foule, places de réserve (spectateur porté, -1), sortie forcée d'un spectateur, spectateurs affichés (garde-fou)
    concertCrowd: crowd, pedSt, promo, promote, concertView, specShown: (n?: number) => { if (n !== undefined) setSpecShown(n); return specShown; }, ambShown: (n?: number) => { if (n !== undefined) setAmbShown(n); return ambShown; }, AMB0: SPEC_N, AMB_N, PARKED, vie, specPos, PED_AMB, SLOT_SINGER, SLOT_SPEC,
    npcCalm: (on: boolean) => { for (const m of minds) { m.calm = on; if (on) Object.assign(m, { mode: 0, act: 0, cd: 0 }); } },
    balloons, grabBalloon, nearBal: () => nearBal, balloonFx, pedFly: pedTakeBalloon,
    emote, emo, emoWheel, camera, emotes: () => emo.live(nowMs), takedown, findTake, takeReady: () => meBody.tcd <= 0, busy, chokeMine,
    duo: () => { const d = duoOf(K_ME); if (!d) return null; const el = duoEl(d); return { from: d.from === K_ME, to: d.to, t: +duoTime(el, d.pe).toFixed(3), el: +el.toFixed(3), choke: d.pe >= 0, taps: d.taps, freed: d.freed }; },
    duoAll: () => duos.map(d => ({ from: d.from, to: d.to, ox: d.ox, oy: d.oy, h: d.h, el: +duoEl(d).toFixed(3), t: +duoTime(duoEl(d), d.pe).toFixed(3), choke: d.pe >= 0, taps: d.taps, freed: d.freed })),
    // T64a : passage secret (état, cabines, point d'arrêt devant une porte)
    passage: etatPassage, cabines: CABINES, secrete: SECRETE, devantPorte,
    // T64b : nuit du passage (ce qui est construit, réglages, lasers)
    nuit: etatNuit, reglagesNuit: NUIT, lasers: LASERS, rayon, basculerNuit: (n: boolean) => basculerNuit(scene, renderer, n), preparerNuit: (budget = 12) => preparerNuit(budget),
    // le préchauffage du jeu (T34), que le mode test saute : pour compter ce qu'un passage ajoute vraiment en jeu
    prechauffer: () => prechauffer(renderer, scene, camera),
    duoCam: () => +duoCamK().toFixed(4), pedDuo: (i: number) => peds[i].duo, meDuo: () => meBody.duo, npcDuo, canTake: () => body.classList.contains('cantake'), safeUntil, pedDo, holdPed,
  };
}
if (TEST) {
  el('start').style.display = 'none'; setStarted(true);
  // T52, tests seulement : ?hd=1 charge le paquet tout de suite, sans fondu (pas de boucle d'animation ici)
  if (new URLSearchParams(location.search).get('hd') === '1') void hdDemarrer(renderer, scene, camera, () => false, true);
  render(1, 1 / 60);
} else {
  requestAnimationFrame(frame);
  // une construction différée ou une texture en échec n'empêche pas le départ (erreur notée, préchauffage fait avec ce qui existe)
  void (FIGE ? new Promise<void>(() => {}) : Promise.all([world.ready, people.ready]).catch(e => console.error(e))).then(chauffer);
}
