// Serveur du Projet Obélisque : relaie les états entre joueurs (WebSocket sur /ws). En local il sert aussi la page ; sur Render (T156),
// non : `/` renvoie à la page GitHub Pages. Les limites d'un serveur seul sur internet sont dans garde.ts.
import type { WebSocket } from 'ws';
import { PARKED, abscisseAvant } from '../shared/world';
import { admettre, enVue, zoneEn, BORNE_M } from '../shared/zones';
import { batte, BATTE_CD_NET, BATTE_R_NET, carrosserie, CAISSE_L, CAISSE_l, FIXE, ROULE, heurte, MOBILIER, OBST_CD, VOITURE } from '../shared/dommages';
import { BOOM_CD, BOOM_CD_NET, BOOM_HOLD, BOOM_RAFALE, BOOM_VOLANT, boomDoublon, CHOC_FORT_V, CHOC_HOLD, estHS, gravite, suitDegats, type Degats } from '../shared/explosion';
import { AUCUN, H_PIEDS_MAX, lireGrimpe, makeGrimpe, msgGrimpe } from '../shared/escalade';
import { histoire, tourDiffusion, type Histoire, type Suivi } from './diffusion';
import { AI_CARS, CAR_SLOTS, CAR_SPAWNS, HUG_MS, MAX_PLAYERS, MIN_LAP_S, pickSpare, PROTO, SEND_HZ, ST_FRAIS_MS, VOIES, ZONES_PROTO } from '../shared/proto';
import { randomBytes } from 'node:crypto';
import { baseMemoire, basePostgres } from './base';
import { ouvrirLeaderboard } from './leaderboard';
import { ouvrirStats } from './stats';
import { ACTES, BOUGE_M, cadence, envoyer, LIMITES, traficAssaut } from './garde';
import { serveurHttp } from './page';
import { ouvrirPrises } from './prises';
import { ouvrirGp } from './gp';
import { GP_PROTO } from '../shared/gp-salon';
import { ouvrirAssaut } from './assaut';
import { ASSAUT_PROTO } from '../shared/assaut/enligne';
import { AI_TAKE_R, AI_TAKE_V, makeTraffic, replaceDelay, retireAi, stepTraffic, surPont, type AiCar } from '../shared/traffic';
import { emoteAllowed, emoteId } from '../shared/emote';
import { nameOr } from '../shared/names';
import { EN_AIR, ETAPE_ARC, etapeAdmise, H_ARC } from '../shared/arc';
import { avecGestes, ecrit, entiers, geste, GESTES_MAX, type Entiers, type Instantane } from '../shared/instantane';
import { PERIODES } from '../shared/diffusion';
import { CONE_NET, countPunch, inCone, PUNCH_CD_NET, PUNCH_REACH_NET, type PunchCount } from '../shared/punch';
import { LOOP } from '../shared/looping';
import { FRIEND_MAX, FRIEND_PROVOKED } from '../shared/friend';
import { recordHoldEnd, recordTake, takeAllowed, TAKE_IMMUNE, TAKE_REACH_NET, TAKE_RISE, TAKE_SAFE_NET } from '../shared/takedown';
import { CHOKE_WAIT_S, DUO_CTRL, DUO_SOL, duoEndAt, duoFreeAt } from '../shared/duo';
import { countKick, KICK_CD_NET, KICK_REACH_NET, stagNet } from '../shared/kick';
import { variant, versSol } from '../shared/coups';
import { BAL_PED_CD, BAL_REACH_Z, BAL_RESPAWN, BALLOON_SPOTS } from '../shared/balloon';

const PORT = Number(process.env.PORT ?? 2567);

// jeton : secret donné au premier `welcome`, qui rend sa place au téléphone revenu (jamais relayé ni écrit) ; cd : cadences des relais
// avant : sa page ne connaît que les voies d'avant T194 ; compact : sa page lit les instantanés binaires (T162) ; rythme : et les trames sans les joueurs lointains (T180) ; entier : le prochain doit être une trame entière
// gestes : et les gestes des autres au bout de la trame (T211) ; file : ceux qui attendent la prochaine
interface Player { avant: boolean; gestes: boolean; file: number[][]; compact: boolean; rythme: boolean; suivi: Map<number, Suivi>; entier: boolean; jeton: string; cd: Record<string, number>; room: Room; cz: number; cp: number; vu: number; actif: number; ax: number; ay: number; id: number; ws: WebSocket; name: string; color: number; pf: number; m: number; x: number; y: number; h: number; steer: number; car: number; tl: number; z: number; fy: number; ar: number; arT: number; bh: number; balCd: number; balT: number; grCd: number; hitCd: number; boomCd: number; batCd: number; batG: number; vol: number; vx: number; vy: number; jumps: number; best: number | null; lastMs: number; ready: boolean; hugCd: number; immune: number; punchCd: number; pc: PunchCount; takeCd: number; safe: number; npcCd: number; guardCd: number; kickCd: number; stagT: number; emo: { last: number }; duoTo: number; duoT0: number; duoPe: number; duoUntil: number; fr: Map<number, Friend>; hitBy: Map<number, HitMark>; hits: Map<number, number> }
// T22 : un ami (promeneur i) de ce joueur, d'après le relais du câlin (npc k 5) : dernière position relayée (st.fp), ses délais à lui (s), comme tout attaquant
interface Friend { x: number; y: number; ms: number; pcd: number; kcd: number; takeCd: number; safe: number; on: number; onT: number }
// Qui a frappé ce joueur (id → instant en ms, et s'il l'avait provoqué : lui-même avait frappé l'agresseur dans les FRIEND_PROVOKED s)
interface HitMark { ms: number; prov: boolean }
interface Car { x: number; y: number; h: number; owner: number; src: number; hors?: number }   // src : voiture automatique d'origine d'une place de réserve (k * 1000 + teinte), -1 sinon
// Ballons cœur (T25), tenus par le serveur : bal[i] = instant (ms) où le poteau i aura de nouveau un ballon (0 : présent) ;
// balBy[i] = qui tient le dernier ballon pris (id de joueur, -1000 - rang d'un promeneur, 0 personne) ; pedBal : prochaine prise permise à un promeneur
interface Room { histoire: Histoire; players: Map<number, Player>; cars: Car[]; ai: AiCar[]; it: number; tagCd: number; prevIt: number; noBack: number; down: Map<number, [number, number]>; bal: number[]; balBy: number[]; pedBal: number; deg: Degats; boomFin: Map<number, number>; obstFin: Map<number, number>; envoye: Entiers | null }   // envoye : le dernier instantané, dont part la trame suivante ; histoire : lignes des derniers tours (diffusion.ts) ; deg, boomFin : dégâts des voitures et délai entre deux explosions (rangs de la flotte)

let nextId = 1;

const r2 = (v: number) => Math.round(v * 100) / 100;
const RIXE_LOIN = 60;                  // m : du joueur à la bagarre qu'il annonce (le jeu la choisit à 45 m au plus)
const num = (v: unknown, lo: number, hi: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
// T190 : une position est admise telle quelle sur la place ou dans l'aire d'une zone du catalogue (shared/zones.ts : le serveur ne
// charge aucun paquet et ne sait pas quelles zones sont ouvertes chez qui), sinon ramenée sur la place comme avant.
const LIEU = { x: 0, y: 0 };
const lieu = (vx: unknown, vy: unknown, dx = 0, dy = 0, voiture = false) => { admettre(num(vx, -BORNE_M, BORNE_M, dx), num(vy, -BORNE_M, BORNE_M, dy), LIEU, voiture); return LIEU; };
/** Une voiture libre laissée dans une zone revient à sa place au bout de ce délai, compté tant que personne n'est dans cette zone. */
const RAPPEL_MS = Number(process.env.RAPPEL_MS) || 60000;

const noBalloons = () => ({ bal: BALLOON_SPOTS.map(() => 0), balBy: BALLOON_SPOTS.map(() => 0), pedBal: 0 });
const balState = (room: Room, now: number) => ({ t: 'bals', l: room.bal.map(t => Math.max(0, Math.round((t - now) / 100) / 10)) });
function send(p: Player, o: unknown): void { envoyer(p.ws, JSON.stringify(o), p.compact); }
function broadcast(room: Room, o: unknown): void {
  const s = JSON.stringify(o);
  for (const p of room.players.values()) envoyer(p.ws, s, p.compact);
}
// T211 : un geste d'un autre ne change chez moi qu'une animation (ce qu'il cause voyage dans les instantanés). En JSON et tout de
// suite à ceux qu'il concerne (`concernes`) ; aux autres dans leur trame du tour, en quelques octets ; à qui ne reçoit plus son
// auteur qu'à la plus longue période (au-delà de LOIN, diffusion.ts), rien, sauf `tous` (qui tient qui).
function relayer(room: Room, auteur: Player, o: Record<string, unknown>, concernes: readonly number[] = [], tous = false): void {
  let texte: string | undefined, court: number[] | null | undefined;
  // un coup revient aussi à son auteur, comme depuis toujours (en quelques octets s'il n'a touché personne) ; le reste non
  const echo = o.t === 'punch' || o.t === 'kick' || o.t === 'guard';
  for (const q of room.players.values()) {
    if (!concernes.includes(q.id)) {
      if ((q === auteur && !echo) || (!tous && q.suivi.get(auteur.id)?.annonce === PERIODES[PERIODES.length - 1])) continue;
      if (q.gestes && q.file.length < GESTES_MAX && (court === undefined ? court = geste(o) : court)) { q.file.push(court); continue; }
    }
    envoyer(q.ws, texte ??= JSON.stringify(o), q.compact);
  }
}
const roster = (room: Room) => ({ t: 'roster', l: [...room.players.values()].filter(p => p.ready).map(p => [p.id, p.name, p.color, p.pf]) });
const board = (room: Room) => ({ t: 'board', l: [...room.players.values()].filter(p => p.best !== null).sort((a, b) => a.best! - b.best!).slice(0, 5).map(p => [p.name, r2(p.best!)]) });

// Coup de poing et plaquage : la cible est à pied, debout, ni engourdie par un câlin ni sous l'immunité d'après plaquage, et devant l'attaquant (±80°)
const lulled = (q: Player, now: number) => now < q.immune - HUG_MS;
// Au ballon (T25), au-dessus de BAL_REACH_Z : hors de portée des coups, plaquages et voitures
const VOL_MS = 40000;   // ms : un ballon (montée, dérive, redescente) est fini bien avant
// Sur l'Arc (T1281 : paroi, terrasse, chute, voile), dès la première prise : personne ne le touche, et lui ne touche personne
const low = (q: Player) => q.fy <= BAL_REACH_Z && q.ar === ETAPE_ARC.rien;
/** Le chat ne passe pas de la paroi au sol ; sur la terrasse, il se joue à deux. */
const chatSepare = (a: Player, b: Player) => a.ar !== b.ar && (a.ar !== ETAPE_ARC.rien || b.ar !== ETAPE_ARC.rien) || a.ar !== ETAPE_ARC.rien && a.ar !== ETAPE_ARC.terrasse;
const shieldAt = (x: number, y: number, h: number, to: Player, now: number) => to.m === 0 && now >= to.duoUntil && to.tl <= 0.3 && low(to) && !lulled(to, now) && now / 1000 >= to.safe && inCone(x, y, h, to.x, to.y, CONE_NET);
const shieldOk = (p: Player, to: Player, now: number) => shieldAt(p.x, p.y, p.h, to, now);
// Cible au sol d'un coup vers le bas : allongée, à pied, hors prise et hors immunité, devant et à portée ; il ne compte dans aucune série (k 3)
const solOk = (p: Player, to: Player, now: number) => to.m === 0 && now >= to.duoUntil && to.tl > 0.9 && low(to) && now / 1000 >= to.safe && inCone(p.x, p.y, p.h, to.x, to.y, CONE_NET) && Math.hypot(to.x - p.x, to.y - p.y) <= KICK_REACH_NET;
// Un coup de joueur a porté : la cible s'en souvient (son ami pourra la défendre, guard) ; l'attaquant aussi (il a provoqué : pas de défense pour lui)
function landed(p: Player, to: Player, now: number): void {
  p.hits.set(to.id, now);
  to.hitBy.set(p.id, { ms: now, prov: now - (to.hits.get(p.id) ?? -1e12) < FRIEND_PROVOKED * 1000 });
}
export const GUARD_WINDOW = 8000;        // ms : un ami défend contre qui a frappé son joueur depuis moins longtemps
export const GUARD_POSE = 3;             // m : la pose annoncée du geste est à moins de ça de la dernière position relayée de l'ami (course + pas vers la cible)
export const GUARD_GANG = 4000;          // ms : un seul ami d'un joueur sur une même cible dans ce délai (avec le joueur, jamais plus de deux contre un)
/** Dégâts de la voiture i, tels qu'ils partent aux téléphones : [rang, chocs, ce qui est cassé]. */
const etat = (room: Room, i: number): [number, number, number] => { const e = room.deg.get(i); return [i, e?.n ?? 0, e?.m ?? 0]; };
/** La voiture i vient de devenir une épave : plus personne au volant. */
function ejecte(room: Room, i: number): void {
  const c = room.cars[i]; if (!c || c.owner === -1) return;
  const q = room.players.get(c.owner); c.owner = -1; if (q) { q.car = -1; q.m = 0; }
}
function onMessage(room: Room, p: Player, msg: Record<string, unknown>): void {
  if (ACTES.has(msg.t as string)) p.actif = p.vu;
  switch (msg.t) {
    case 'hello': {
      // une seule fois par connexion : répété, il rejouerait la liste des joueurs et le mobilier à toute la salle
      if (p.ready) break;
      p.name = nameOr(msg.name, p.id);
      // T706 : une page d'avant ne sait pas montrer sa clé ; sur un pseudo réservé, elle entre sous un nom tiré (une page à jour a été refusée)
      if (!lb.admis(p.name, msg.k)) p.name = nameOr(null, p.id);   // T35 : pseudo tapé, nettoyé par cleanName (shared/names.ts, même règle que le client) ; refusé → un nom du générateur tiré du numéro
      p.color = num(msg.color, 0, 0xffffff, 0xe9b548) | 0; p.pf = num(msg.pf, 0, 9, 0) | 0;
      p.ready = true;
      p.compact = msg.c === 1; p.rythme = p.compact && msg.r === 1; p.gestes = p.rythme && msg.g === 1; p.file.length = 0; p.entier = true; p.avant = !(msg.vo >= 2);
      send(p, { t: 'welcome', v: PROTO, id: p.id, jeton: p.jeton, z: ZONES_PROTO, vo: VOIES, as: ASSAUT_PROTO, gp: GP_PROTO });
      broadcast(room, roster(room)); send(p, board(room)); { const l = lb.lignes(); if (l) send(p, { t: 'rec', l }); } send(p, { t: 'tag', it: room.it });
      for (const [i, [dx, dy]] of room.down) send(p, { t: 'prop', i, dx, dy });
      send(p, { t: 'deg', l: [...room.deg.keys()].map(i => etat(room, i)), tout: 1 });   // voitures abîmées et épaves
      send(p, balState(room, Date.now()));                                         // poteaux vides ou garnis, pour qui arrive en cours de partie
      break;
    }
    case 'gp': gp.message(p, msg, Date.now()); break;   // T764 : server/gp.ts
    case 'as': assaut.message(p, msg, Date.now()); break;   // T1436 : server/assaut.ts
    case 'grimpe': {   // T56b : relayé aux autres, après un contrôle de bon sens (à pied, près de sa position, au plus un début par 0,2 s)
      const g = makeGrimpe(), now = Date.now();
      if (!p.ready || p.m !== 0 || !lireGrimpe(g, msg)) return;
      if (g.mv !== AUCUN) { if (now < p.grCd || Math.hypot(g.ex - p.x, g.ey - p.y) > 5) return; p.grCd = now + 200; }
      else if (!cadence(p.cd, 'finEscalade', now, 2, 200)) return;
      relayer(room, p, { ...msgGrimpe(g), from: p.id });
      break;
    }
    case 'st': {
      if (!p.ready) return;
      const now = Date.now(), x = lieu(msg.x, msg.y, 0, 0, !!msg.m).x, y = LIEU.y;
      // Bon sens : pas de téléportation (80 m/s max, avec marge pour les à-coups réseau).
      const dt = Math.max(0.03, (now - p.lastMs) / 1000);
      // Un saut isolé est ignoré ; s'il persiste (reprise après une coupure, par exemple), la nouvelle position est acceptée.
      if (p.lastMs && Math.hypot(x - p.x, y - p.y) > 80 * dt + 6 && ++p.jumps < 5) { p.lastMs = now; return; }
      p.jumps = 0;
      if (Math.hypot(x - p.ax, y - p.ay) > BOUGE_M) { p.ax = x; p.ay = y; p.actif = now; }
      p.lastMs = now; p.x = x; p.y = y; p.h = num(msg.h, -1e4, 1e4); p.steer = num(msg.steer, -1.2, 1.2); p.tl = num(msg.tl, 0, 1.6); p.z = num(msg.z, 0, 8); p.cz = msg.m === 1 ? num(msg.cz, 0, 2 * LOOP.r + 1) : 0; p.cp = msg.m === 1 ? num(msg.cp, -7, 7) : 0; // sans ballon accordé récemment par le serveur, à pied on ne monte pas plus haut que les gestes d'escalade
      // T1281, T1285 : l'étape de l'Arc (`ar`) ne vaut que là où elle est possible ; elle seule permet de monter jusqu'à la terrasse et protège des coups
      p.ar = 0; if (msg.m !== 1) { const z = num(msg.fy, 0, H_ARC); p.ar = etapeAdmise(num(msg.ar, 0, ETAPE_ARC.boule, 0) | 0, x, y, z, now - p.arT); if (p.ar && z > EN_AIR) p.arT = now; }
      p.fy = num(msg.fy, 0, p.ar ? H_ARC : now - p.balT < VOL_MS ? 12 : H_PIEDS_MAX); p.bh = msg.bh === 1 ? 1 : 0;
      if (!p.bh && p.fy === 0) { const k = room.balBy.indexOf(p.id); if (k >= 0 && now > room.bal[k] - (BAL_RESPAWN - 2) * 1000) room.balBy[k] = 0; }   // posé : il ne tient plus de ballon
      p.m = msg.m === 1 && p.car >= 0 ? 1 : 0; if (p.m === 1) p.vol = now;
      p.vx = p.m === 1 ? num(msg.vx, -90, 90) : 0; p.vy = p.m === 1 ? num(msg.vy, -90, 90) : 0;
      if (Array.isArray(msg.fp)) for (const e of msg.fp.slice(0, FRIEND_MAX)) {   // T22 : position de ses amis (seulement ceux que le serveur connaît, sans saut)
        if (!Array.isArray(e)) continue;
        const f = p.fr.get(num(e[0], 0, 63, -1) | 0); if (!f) continue;
        const fx = lieu(e[1], e[2]).x, fy = LIEU.y;
        if (now - f.ms < 2000 && Math.hypot(fx - f.x, fy - f.y) > 8 * Math.max(0.05, (now - f.ms) / 1000) + 2) continue;   // un promeneur court à 6,4 m/s au plus (sans nouvelles depuis 2 s : position reprise)
        f.x = fx; f.y = fy; f.ms = now;
      }
      if (p.m === 1) { const c = room.cars[p.car]; c.x = x; c.y = y; c.h = p.h; }
      if (Array.isArray(msg.cs)) for (const e of msg.cs.slice(0, 4)) {
        if (!Array.isArray(e)) continue;
        const c = room.cars[num(e[0], 0, room.cars.length - 1, -1) | 0];
        if (!c || c.owner !== -1) continue;
        const cx = lieu(e[1], e[2]).x, cy = LIEU.y;
        if (Math.hypot(cx - p.x, cy - p.y) > 14 || Math.hypot(cx - c.x, cy - c.y) > 12) continue;
        c.x = cx; c.y = cy; c.h = num(e[3], -1e4, 1e4);
      }
      break;
    }
    case 'claim': {
      const i = num(msg.i, 0, room.cars.length - 1, -1) | 0, c = room.cars[i];
      // re : reprise après une coupure — la voiture est replacée là où le joueur la conduisait.
      const ok = !!c && !estHS(room.deg, i) && p.ready && p.car === -1 && c.owner === -1 && (msg.re === true || Math.hypot(c.x - p.x, c.y - p.y) < 9);
      if (ok) { c.owner = p.id; p.car = i; if (msg.re === true) { c.x = p.x; c.y = p.y; c.h = p.h; } }
      send(p, { t: 'claimed', i, ok });
      break;
    }
    case 'claimAi': {
      // Prendre une voiture de la circulation (T21) : à pied, debout, à portée de portière (marge pour le retard réseau), la voiture
      // arrêtée ; elle devient une voiture partagée sur une place de réserve, et une remplaçante reviendra par la rue Royale.
      const k = num(msg.k, 0, room.ai.length - 1, -1) | 0, a = room.ai[k];
      let i = -1;
      if (a && p.ready && p.car === -1 && p.m === 0 && p.tl <= 0.3 && a.gone === 0 && !surPont(a) && !estHS(room.deg, room.cars.length + k) && a.v < AI_TAKE_V + 0.6 && Math.hypot(a.st.x - p.x, a.st.y - p.y) < AI_TAKE_R + 1.8) {
        i = pickSpare(room.cars, [...room.players.values()].filter(q => q.ready && q.lastMs));
        if (i >= 0) {
          Object.assign(room.cars[i], { x: a.st.x, y: a.st.y, h: a.st.h, owner: p.id, src: k * 1000 + a.gen });
          suitDegats(room.deg, room.cars.length + k, i); broadcast(room, { t: 'deg', l: [room.cars.length + k, i].map(j => etat(room, j)) });
          p.car = i; retireAi(room.ai, k, replaceDelay(k, a.gen));
        }
      }
      send(p, { t: 'claimed', i, ok: i >= 0, k });
      break;
    }
    case 'release': {
      if (p.car < 0) return;
      const c = room.cars[p.car];
      c.owner = -1; c.x = lieu(msg.x, msg.y, c.x, c.y, true).x; c.y = LIEU.y; c.h = num(msg.h, -1e4, 1e4, c.h);
      p.car = -1; p.m = 0;
      break;
    }
    case 'hug': {
      // Câlin : les deux joueurs à pied et proches ; 5 s de léthargie pour la cible, puis 5 s d'immunité.
      const to = room.players.get(num(msg.to, 0, 1e9, -1) | 0), now = Date.now();
      if (!to || to === p || !p.ready || p.m !== 0 || to.m !== 0 || !low(p) || !low(to) || now < p.hugCd || now < to.immune || now < p.immune - 5000 || Math.hypot(to.x - p.x, to.y - p.y) > 3.2) return;
      p.hugCd = now + 8000; to.immune = now + 10000;
      broadcast(room, { t: 'hug', from: p.id, to: to.id, x: p.x, y: p.y, x2: to.x, y2: to.y });   // T76 : une seule place pour tous les téléphones (shared/hug.ts, hugGoalNet)
      break;
    }
    case 'punch': {
      // Coup de poing : à pied, debout, délai respecté ; la cible (voir shieldOk, à portée) titube ou tombe au troisième coup en 3 s.
      // Portée et délai un peu plus larges que dans le jeu (1,4 m + un pas de 0,8 m, 0,8 s) pour le retard des positions relayées.
      const now = Date.now(), c = variant(msg.c, false), toId = num(msg.to, -1, 1e9, -1) | 0;   // variante du geste (T44), relayée telle quelle
      if (!p.ready || p.m !== 0 || p.tl > 0.3 || p.ar || lulled(p, now) || now < p.punchCd) return;
      const to = room.players.get(toId);
      p.punchCd = now + PUNCH_CD_NET * 1000;
      if (to && to !== p && versSol(false, c) && solOk(p, to, now)) { const l = Math.hypot(to.x - p.x, to.y - p.y) || 1; relayer(room, p, { t: 'punch', from: p.id, to: to.id, c, k: 3, dx: r2((to.x - p.x) / l), dy: r2((to.y - p.y) / l) }, [p.id, to.id]); return; }
      if (!to || to === p || versSol(false, c) || !shieldOk(p, to, now) || Math.hypot(to.x - p.x, to.y - p.y) > PUNCH_REACH_NET) { relayer(room, p, { t: 'punch', from: p.id, to: -1, c, k: 0, dx: 0, dy: 0 }); return; }
      const d = Math.hypot(to.x - p.x, to.y - p.y) || 1, k = countPunch(to.pc, now / 1000);
      to.stagT = k === 1 ? now / 1000 + stagNet(false) : 0; landed(p, to, now);
      relayer(room, p, { t: 'punch', from: p.id, to: to.id, c, k, dx: r2((to.x - p.x) / d), dy: r2((to.y - p.y) / d) }, [p.id, to.id]);
      break;
    }
    case 'kick': {
      // Coup de pied (T20) : mêmes vérifications que le coup de poing (à pied, debout, délai, cible à pied, debout, ni engourdie ni immunisée,
      // dans le cône, à portée). La cible recule de 1,8 m, ou tombe si elle titubait encore (d'après le dernier coup relayé), ou au troisième coup en 3 s.
      const now = Date.now(), c = variant(msg.c, true), toId = num(msg.to, -1, 1e9, -1) | 0;
      if (!p.ready || p.m !== 0 || p.tl > 0.3 || p.ar || lulled(p, now) || now < p.kickCd) return;
      const to = room.players.get(toId);
      p.kickCd = now + KICK_CD_NET * 1000;
      if (to && to !== p && versSol(true, c) && solOk(p, to, now)) { const l = Math.hypot(to.x - p.x, to.y - p.y) || 1; relayer(room, p, { t: 'kick', from: p.id, to: to.id, c, k: 3, dx: r2((to.x - p.x) / l), dy: r2((to.y - p.y) / l) }, [p.id, to.id]); return; }
      if (!to || to === p || versSol(true, c) || !shieldOk(p, to, now) || Math.hypot(to.x - p.x, to.y - p.y) > KICK_REACH_NET) { relayer(room, p, { t: 'kick', from: p.id, to: -1, c, k: 0, dx: 0, dy: 0 }); return; }
      const d = Math.hypot(to.x - p.x, to.y - p.y) || 1, k = countKick(to.pc, now / 1000 < to.stagT, now / 1000);
      to.stagT = k === 1 ? now / 1000 + stagNet(true) : 0; landed(p, to, now);
      relayer(room, p, { t: 'kick', from: p.id, to: to.id, c, k, dx: r2((to.x - p.x) / d), dy: r2((to.y - p.y) / d) }, [p.id, to.id]);
      break;
    }
    case 'take': {
      // Plaquage au sol à deux (T28, prise de main) : à pied, debout, délai de 5 s ; la cible (à pied, debout, hors immunité et hors ballon, à portée, dans le cône).
      // L'auteur a calculé l'ancrage (place libre vérifiée chez lui) ; le serveur vérifie qu'il colle aux deux positions et le relaie à tous.
      // Les deux sont intouchables jusqu'à la fin de la séquence ; la cible, encore TAKE_RISE + TAKE_IMMUNE s après avoir été lâchée.
      const t = Date.now() / 1000, to = room.players.get(num(msg.to, -1, 1e9, -1) | 0);
      const ox = num(msg.ox, -1e4, 1e4), oy = num(msg.oy, -1e4, 1e4), sx = num(msg.sx, -1e4, 1e4), sy = num(msg.sy, -1e4, 1e4);
      const ok = p.ready && p.m === 0 && p.tl <= 0.3 && !p.ar && !lulled(p, t * 1000) && t * 1000 >= p.duoUntil && !!to && to !== p && t * 1000 >= to.duoUntil && shieldOk(p, to, t * 1000) && takeAllowed(p, to, t)
        && Math.hypot(ox - to.x, oy - to.y) < 1.6 && Math.hypot(sx - p.x, sy - p.y) < 1.6;
      if (!ok || !to) { send(p, { t: 'takeno' }); return; }
      recordTake(p, to, t); landed(p, to, t * 1000);
      p.duoTo = to.id; p.duoT0 = t; p.duoPe = -1;
      p.duoUntil = (t + duoEndAt(-1)) * 1000; to.duoUntil = (t + duoFreeAt(-1)) * 1000; to.safe = t + duoFreeAt(-1) + TAKE_RISE + TAKE_IMMUNE;
      broadcast(room, { t: 'take', from: p.id, to: to.id, ox: r2(ox), oy: r2(oy), h: num(msg.h, -1e4, 1e4), sx: r2(sx), sy: r2(sy), dh: num(msg.dh, -4, 4) });
      break;
    }
    case 'duoend': {
      // B131 : une voiture de la circulation a cassé une prise entre joueurs (chaque téléphone l'arrête de son côté) ; l'auteur ou la cible le dit.
      // La prise finit maintenant : le délai de l'auteur compte depuis là (jamais plus tard qu'avant), la cible n'est plus tenue ni immunisée
      // (renversée par la voiture, comme dans le jeu). Pas vérifié contre la circulation : client de confiance, comme le reste du relais.
      const now = Date.now(), a = p.duoTo >= 0 && now < p.duoUntil ? p : [...room.players.values()].find(q => q.duoTo === p.id && now < q.duoUntil);
      if (!a) return;
      const to = room.players.get(a.duoTo);
      recordHoldEnd(a, now / 1000); a.duoUntil = now; a.duoTo = -1;
      if (to) { to.duoUntil = Math.min(to.duoUntil, now); to.safe = Math.min(to.safe, now / 1000); }
      break;
    }
    case 'choke': {
      // Étranglement : seulement l'auteur d'une prise en cours, pendant l'attente au sol (marge de 0,3 s pour le retard réseau) ; durées prolongées d'autant
      const t = Date.now() / 1000, el = t - p.duoT0, to = room.players.get(p.duoTo);
      if (p.duoTo < 0 || p.duoPe >= 0 || !to || t * 1000 >= p.duoUntil || el < DUO_SOL - 0.3 || el > DUO_CTRL + CHOKE_WAIT_S + 0.3) return;
      p.duoPe = el; p.duoUntil = (p.duoT0 + duoEndAt(el)) * 1000; to.duoUntil = (p.duoT0 + duoFreeAt(el)) * 1000; to.safe = p.duoT0 + duoFreeAt(el) + TAKE_RISE + TAKE_IMMUNE;
      broadcast(room, { t: 'choke', from: p.id });
      break;
    }
    case 'bal': {
      // Ballon cœur (T25) : le serveur tient les poteaux. Une prise n'est accordée que si le poteau a un ballon ; sinon refus
      // (le demandeur annule son envol). Joueur : à pied, près du poteau, sans autre ballon accordé encore en main (balBy). Promeneur (pi : son rang, décidé
      // par le téléphone qui le voit) : au plus un toutes les BAL_PED_CD s dans la salle. Accordée, la prise est diffusée à tous.
      const i = num(msg.i, 0, BALLOON_SPOTS.length - 1, -1) | 0, now = Date.now(), ped = msg.pi === undefined ? -1 : num(msg.pi, 0, 63, -1) | 0;
      if (!p.ready || i < 0 || now < p.balCd) return;
      p.balCd = now + 500;
      const [bx, by] = BALLOON_SPOTS[i];
      const ok = now >= room.bal[i] && (msg.pi === undefined
        ? p.m === 0 && !room.balBy.includes(p.id) && Math.hypot(bx - p.x, by - p.y) <= 4
        : ped >= 0 && now >= room.pedBal && !room.balBy.includes(-1000 - ped));
      if (!ok) { send(p, { t: 'balno', i, pi: ped }); return; }
      room.bal[i] = now + BAL_RESPAWN * 1000; room.balBy[i] = ped >= 0 ? -1000 - ped : p.id;
      if (ped < 0) p.balT = now;
      if (ped >= 0) room.pedBal = now + BAL_PED_CD * 1000;
      broadcast(room, { t: 'bal', i, w: room.balBy[i], x: r2(num(msg.x, bx - 3, bx + 3, bx)), y: r2(num(msg.y, by - 3, by + 3, by)) });
      break;
    }
    case 'rixe': {
      // T401 : une bagarre spontanée entre son promeneur i et j (promeneur, ou passant de sa foule à partir de 1000) : simple relais aux autres, qui la jouent avec les leurs. Aucun effet sur
      // un joueur. Une au plus par minute (le jeu en lance bien moins), et près de lui.
      const i = num(msg.i, -1, 63, -1) | 0, j = num(msg.j, -1, 4999, -1) | 0, s = num(msg.s, 0, 4294967295, 0) >>> 0;
      const x = num(msg.x, -1e4, 1e4), y = num(msg.y, -1e4, 1e4), u = num(msg.u, -1e4, 1e4), v = num(msg.v, -1e4, 1e4);
      if (!p.ready || i < 0 || j < 0 || i === j || Math.hypot(x - p.x, y - p.y) > RIXE_LOIN || Math.hypot(u - x, v - y) > 10 || !cadence(p.cd, 'rixe', Date.now(), 1, 60_000)) return;
      for (const q of room.players.values()) if (q !== p) send(q, { t: 'rixe', from: p.id, i, j, s, x, y, u, v });
      break;
    }
    case 'npc': {
      // Un promeneur a agi sur ce joueur (chaque téléphone décide pour son propre joueur) : le serveur en tient compte
      // (léthargie d'un câlin, immunité d'un plaquage) et relaie aux autres pour qu'ils voient le même geste au même endroit.
      // k 5 (T22) : le promeneur i devient l'ami de ce joueur (c 0) ou le quitte (c 1) ; simple relais.
      const now = Date.now(), i = num(msg.i, 0, 63, -1) | 0, k = num(msg.k, 1, 5, 0) | 0;
      if (!p.ready || i < 0 || !k || (k !== 5 && (p.m !== 0 || now < p.npcCd))) return;
      if (k === 5) {
        // quitter un ami et en prendre un autre part d'un coup : une petite rafale, puis deux par seconde
        if (!cadence(p.cd, 'ami', now, 4, 500)) return;
        const x = lieu(msg.x, msg.y).x, y = LIEU.y;
        // Amis connus du serveur (pour vérifier leurs défenses) : au plus FRIEND_MAX. Pas de test de distance ici (juste après un saut du joueur,
        // le serveur garde quelques instants son ancienne position) : guard exige de toute façon l'ami près du joueur et près de sa position relayée.
        if (msg.c === 1) p.fr.delete(i);
        else {
          const old = p.fr.get(i);
          p.fr.delete(i); p.fr.set(i, old ? { ...old, x, y, ms: now } : { x, y, ms: now, pcd: 0, kcd: 0, takeCd: 0, safe: 0, on: -1, onT: 0 });
          while (p.fr.size > FRIEND_MAX) p.fr.delete(p.fr.keys().next().value!);
        }
        for (const q of room.players.values()) if (q !== p) send(q, { t: 'npc', from: p.id, i, k, c: msg.c === 1 ? 1 : 0, r: 1, x, y, h: num(msg.h, -1e4, 1e4) });
        break;
      }
      p.npcCd = now + 250;
      if (k === 3) p.immune = now + 2 * HUG_MS; else if (k === 2) p.safe = now / 1000 + TAKE_SAFE_NET;
      else p.stagT = msg.r === 2 ? 0 : now / 1000 + stagNet(k === 4);                  // coup de poing ou de pied d'un promeneur : il titube (ou tombe)
      const o = { t: 'npc', from: p.id, i, k, c: k === 1 || k === 4 ? variant(msg.c, k === 4) : msg.c === 1 ? 1 : 0, r: msg.r === 2 ? 2 : 1, x: lieu(msg.x, msg.y).x, y: LIEU.y, h: num(msg.h, -1e4, 1e4) };
      relayer(room, p, o, [], k === 2 || k === 3);
      break;
    }
    case 'guard': {
      // T22 : un ami de ce joueur (promeneur i, simulé sur son téléphone) le défend contre le joueur `to`. Rien n'est cru sur parole :
      //  - i est un ami connu de ce joueur (relais du câlin, npc k 5) ;
      //  - `to` a frappé ce joueur il y a moins de GUARD_WINDOW, sans avoir été frappé par lui juste avant (défense d'une victime seulement) ;
      //  - la pose annoncée est à moins de GUARD_POSE de la dernière position relayée de l'ami, lui-même à moins de 25 m du joueur ;
      //  - les délais de l'ami sont ceux de tout le monde (poing, pied, plaquage) ; un seul ami du joueur sur une même cible à la fois ;
      //  - la cible peut recevoir le coup (shieldAt : à pied, debout, au sol pas en l'air au ballon, ni engourdie ni immunisée, dans le cône) et est à portée.
      // Refusé : rien n'est compté (ni coups reçus, ni titubement). Accepté : la cible titube ou tombe (comptes du serveur) ; envoyé à tous.
      const now = Date.now(), t = now / 1000, i = num(msg.i, 0, 63, -1) | 0, k = num(msg.k, 1, 4, 0) | 0, to = room.players.get(num(msg.to, -1, 1e9, -1) | 0);
      if (!p.ready || i < 0 || (k !== 1 && k !== 2 && k !== 4) || now < p.guardCd || !to || to === p) return;
      p.guardCd = now + 400;
      const f = p.fr.get(i), hb = p.hitBy.get(to.id);
      if (!f || !hb || hb.prov || now - hb.ms > GUARD_WINDOW || now - f.ms > 2000) return;
      for (const [j, o] of p.fr) if (j !== i && o.on === to.id && now - o.onT < GUARD_GANG) return;
      const x = lieu(msg.x, msg.y).x, y = LIEU.y, h = num(msg.h, -1e4, 1e4), c = k === 1 || k === 4 ? variant(msg.c, k === 4) : 0;
      if (Math.hypot(x - f.x, y - f.y) > GUARD_POSE || Math.hypot(f.x - p.x, f.y - p.y) > 25) return;
      if (k === 1 ? t < f.pcd : k === 4 ? t < f.kcd : !takeAllowed({ x, y, takeCd: f.takeCd, safe: 0 }, to, t, TAKE_REACH_NET)) return;
      const reach = k === 1 ? PUNCH_REACH_NET : k === 4 ? KICK_REACH_NET : TAKE_REACH_NET, d = Math.hypot(to.x - x, to.y - y) || 1;
      if (!shieldAt(x, y, h, to, now) || d > reach) return;
      f.on = to.id; f.onT = now;
      let r = 1;
      if (k === 2) recordTake(f, to, t);
      else { if (k === 1) f.pcd = t + PUNCH_CD_NET; else f.kcd = t + KICK_CD_NET; r = k === 4 ? countKick(to.pc, t < to.stagT, t) : countPunch(to.pc, t); to.stagT = r === 1 ? t + stagNet(k === 4) : 0; }
      relayer(room, p, { t: 'guard', from: p.id, i, to: to.id, k, c, r, dx: r2((to.x - x) / d), dy: r2((to.y - y) / d), x, y, h }, [p.id, to.id], k === 2);
      break;
    }
    case 'emote': {
      // Émoticône (T23) : rang d'émoji fixe vérifié (jamais de texte), au plus un par seconde ; relayé aux autres joueurs de la salle
      const e = emoteId(msg.e);
      if (!p.ready || e < 0 || !emoteAllowed(p.emo, Date.now())) return;
      relayer(room, p, { t: 'emote', from: p.id, e });
      break;
    }
    case 'prop': {
      // Mobilier renversé par ce joueur : mémorisé pour la salle et relayé aux autres
      const i = num(msg.i, 0, 400, -1) | 0; if (i < 0 || room.down.has(i) || p.m !== 1) return;
      const dx = num(msg.dx, -1, 1), dy = num(msg.dy, -1, 1); room.down.set(i, [dx, dy]);
      for (const o of room.players.values()) if (o !== p) send(o, { t: 'prop', i, dx, dy });
      break;
    }
    case 'hit': {
      // Un conducteur a percuté un joueur à pied : le choc est transmis à la victime, qui se projette elle-même.
      const to = room.players.get(num(msg.to, 0, 1e9, -1) | 0), now = Date.now();
      if (!to || to === p || p.m !== 1 || to.m !== 0 || !low(to) || now < p.hitCd || Math.hypot(to.x - p.x, to.y - p.y) > 8) return;
      p.hitCd = now + 800;
      send(to, { t: 'hit', vx: num(msg.vx, -45, 45), vy: num(msg.vy, -45, 45) });
      break;
    }
    case 'boom': {
      // Une voiture en a heurté une autre (détecté par le téléphone du conducteur) : relayé aux autres, près de lui seulement et à cadence bornée,
      // avec la vitesse de rapprochement v (bornée ici : elle dose le choc sur tous les téléphones) et e, les voitures devenues des épaves
      // (bit 0 : a, bit 1 : b), que seul le serveur décide. Une voiture automatique touchée s'arrête aussi ici, la circulation des téléphones suivant celle du serveur.
      const now = Date.now(), nc = room.cars.length, na = room.ai.length, max = nc + na + PARKED.length - 1;
      const a = num(msg.a, 0, max, -1) | 0, b = num(msg.b, 0, max, -1) | 0, x = lieu(msg.x, msg.y).x, y = LIEU.y, v = num(msg.v, 0, 120);
      if (!gravite(v) || !p.ready || a < 0 || b < 0 || a === b) return;
      // Annonce refusée : son auteur a déjà compté le choc sur son téléphone, je lui rends les dégâts que je tiens.
      const refus = () => send(p, { t: 'deg', l: [a, b].map(i => etat(room, i)) });
      // Qui annonce : un conducteur, ou celui qui l'était à l'instant (éjecté de son épave, la voiture qu'il a poussée en heurte une autre) ;
      // cadence : une rafale de BOOM_RAFALE annonces, puis une par BOOM_CD_NET ; toute annonce compte, acceptée ou non. Un téléphone
      // honnête n'y arrive pas : chaque paire attend BOOM_CD chez lui (8 chocs d'un coup, 4 par seconde ensuite : un gros carambolage).
      const cd = BOOM_CD_NET * 1000, tb = Math.max(p.boomCd, now - (BOOM_RAFALE - 1) * cd), t = now / 1000;
      if (tb > now) { refus(); return; }
      p.boomCd = tb + cd;
      if ((p.m !== 1 && now > p.vol + BOOM_VOLANT * 1000) || Math.hypot(x - p.x, y - p.y) > 14) { refus(); return; }
      // Même paire annoncée deux fois de suite : le même choc vu par deux téléphones, compté une fois. Au-delà de BOOM_DOUBLON c'est un
      // nouveau choc : le délai de paire (BOOM_CD) est tenu par le téléphone qui annonce, pas ici (ses messages n'arrivent pas à cadence fixe).
      if (boomDoublon(room.boomFin, a, b, t)) { refus(); return; }
      room.boomFin.set(a, t + BOOM_CD); room.boomFin.set(b, t + BOOM_CD);
      for (const i of [a, b]) { const c = room.ai[i - nc]; if (c && c.gone === 0 && Math.hypot(c.st.x - x, c.st.y - y) < 14) { const fort = v >= CHOC_FORT_V; if (fort) c.v = 0; c.hold = Math.max(c.hold, fort ? BOOM_HOLD : CHOC_HOLD); } }
      let e = 0; const cotes = Array.isArray(msg.c) ? msg.c : [];
      [a, b].forEach((i, k) => {
        if (!heurte(room.deg, i, num(cotes[k * 2], -1, 1, 1), num(cotes[k * 2 + 1], -1, 1, 0), v, VOITURE, now / 1000)) return;
        e |= 1 << k; ejecte(room, i);
      });
      for (const q of room.players.values()) if (q !== p) send(q, { t: 'boom', a, b, x, y, v, e });
      broadcast(room, { t: 'deg', l: [a, b].map(i => etat(room, i)) });
      break;
    }
    case 'obst': {
      // Une voiture a heurté un obstacle (détecté par le téléphone qui la conduit ou la pousse) : mêmes garanties que `boom`, un choc par
      // voiture et par OBST_CD (marge comprise) ; refusé, l'auteur reçoit les dégâts que je tiens
      const now = Date.now(), t = now / 1000, i = num(msg.i, 0, room.cars.length - 1, -1) | 0, v = num(msg.v, 0, 60), g = num(msg.g, 0, 3, 0) | 0;
      if (!p.ready || i < 0 || !gravite(v) || (g !== FIXE && g !== MOBILIER && g !== ROULE)) return;
      const c = room.cars[i], cd = BOOM_CD_NET * 1000, tb = Math.max(p.boomCd, now - (BOOM_RAFALE - 1) * cd);
      const ok = tb <= now && (p.m === 1 || now <= p.vol + BOOM_VOLANT * 1000) && (c.owner === -1 || c.owner === p.id) && Math.hypot(c.x - p.x, c.y - p.y) < 20 && t >= (room.obstFin.get(i) ?? 0) && !estHS(room.deg, i);
      if (tb <= now) p.boomCd = tb + cd;
      if (!ok) { send(p, { t: 'deg', l: [etat(room, i)] }); return; }
      room.obstFin.set(i, t + OBST_CD * 0.7);
      if (heurte(room.deg, i, num(msg.lx, -1, 1, 1), num(msg.ly, -1, 1, 0), v, g, t)) ejecte(room, i);
      if (g === ROULE) for (const q of room.players.values()) if (q !== p) send(q, { t: 'roule', i, s: num(msg.ly, -1, 1, 1) < 0 ? -1 : 1, v });   // le mouvement, que les dégâts seuls ne disent pas
      broadcast(room, { t: 'deg', l: [etat(room, i)] });
      break;
    }
    case 'batte': {
      // Geste seul, relayé ; les dégâts viennent avec `coup`
      const now = Date.now() / 1000; if (!p.ready || p.m !== 0 || now < p.batG) return;
      p.batG = now + BATTE_CD_NET; const i = num(msg.i, 0, room.cars.length + room.ai.length + PARKED.length - 1, -1) | 0; if (i < 0) return;
      for (const q of room.players.values()) if (q !== p) send(q, { t: 'batte', id: p.id, i, h: msg.h ? 1 : 0 });
      break;
    }
    case 'coup': {
      // Coup de batte sur une voiture : à pied, debout, à portée de sa carrosserie, à cadence bornée, et jamais sur une voiture conduite
      // qui roule. Le serveur compte les dégâts et les envoie à tous.
      const t = Date.now() / 1000, nc = room.cars.length, na = room.ai.length, i = num(msg.i, 0, nc + na + PARKED.length - 1, -1) | 0;
      if (!p.ready || i < 0) return;
      const c = room.cars[i], a = room.ai[i - nc], q = c ?? a?.st ?? PARKED[i - nc - na];
      const roule = c ? c.owner !== -1 && Math.hypot(room.players.get(c.owner)?.vx ?? 0, room.players.get(c.owner)?.vy ?? 0) > 4 : !!a && (a.gone !== 0 || a.v > 5);
      if (p.m !== 0 || p.tl > 0.3 || t < p.batCd || roule || estHS(room.deg, i) || carrosserie(q, p.x, p.y, { x: 0, y: 0 }) > BATTE_R_NET) { send(p, { t: 'deg', l: [etat(room, i)] }); return; }
      p.batCd = t + BATTE_CD_NET;
      if (a) { a.v = 0; a.hold = Math.max(a.hold, 1.5); }
      if (batte(room.deg, i, num(msg.x, -CAISSE_L, CAISSE_L), num(msg.y, -CAISSE_l, CAISSE_l), t)) ejecte(room, i);
      broadcast(room, { t: 'deg', l: [etat(room, i)] });
      break;
    }
    case 'lap': {
      const time = num(msg.time, 0, 3600, 0);
      // un tour dure MIN_LAP_S au moins : pas deux annonces plus rapprochées
      if (p.m !== 1 || time < MIN_LAP_S || !cadence(p.cd, 'tour', Date.now(), 1, (MIN_LAP_S - 1) * 1000)) return;
      if (p.best === null || time < p.best) { p.best = time; broadcast(room, board(room)); }
      break;
    }
  }
}

function tick(): void {
  const room = salle;
  if (!room.players.size) return;
  gp.tour(Date.now());
    // Jeu du chat : dès deux joueurs, l'un est le chat ; il passe le rôle en touchant quelqu'un
    const ready = [...room.players.values()].filter(q => q.ready && q.lastMs), now = Date.now();
    let it = room.players.get(room.it);
    if (ready.length < 2) { if (room.it !== -1) { room.it = -1; broadcast(room, { t: 'tag', it: -1 }); } }
    else {
      if (!it || !it.ready) { it = ready[Math.floor(Math.random() * ready.length)]; room.it = it.id; room.tagCd = now + 3000; broadcast(room, { t: 'tag', it: it.id }); }
      else if (now > room.tagCd) for (const o of ready) {
        if (o === it || (o.id === room.prevIt && now < room.noBack)) continue;   // pas de « retour à l'envoyeur » pendant 6 s
        if (!chatSepare(o, it) && Math.hypot(o.x - it.x, o.y - it.y) < (it.m === 0 && o.m === 0 ? 1.4 : 3.4)) { room.prevIt = it.id; room.noBack = now + 6000; room.it = o.id; room.tagCd = now + 3000; broadcast(room, { t: 'tag', it: o.id }); break; }
      }
    }
    for (let k = 0; k < room.bal.length; k++) if (room.balBy[k] && now >= room.bal[k]) room.balBy[k] = 0;   // poteau regarni : le vol de l'ancien ballon est fini depuis longtemps
    const ps: number[][] = [];
    // prise finie : mon partenaire n'est plus envoyé à plein rythme pour elle
    for (const p of room.players.values()) if (p.duoTo >= 0 && now >= p.duoUntil) p.duoTo = -1;
    for (const p of room.players.values()) if (p.ready && p.lastMs) { const r = [p.id, p.m, r2(p.x), r2(p.y), r2(p.h), p.car, r2(p.steer), r2(p.tl), r2(p.z), r2(p.fy), p.bh]; if (p.m === 1 && now - p.lastMs <= ST_FRAIS_MS) r.push(p.vx, p.vy); if (p.m === 1 && (p.cz || p.cp)) { while (r.length < 13) r.push(0); r.push(r2(p.cz), r2(p.cp)); } if (p.m === 0 && p.ar) { while (r.length < 14) r.push(0); r.push(p.ar); } ps.push(r); }   // `ar` prend la place de `cp`, que personne ne lit à pied
    stepEpaves(room, now);
    rappelerVoitures(room, now);
    // Circulation : mêmes règles que sur les téléphones, obstacles = voitures et joueurs à pied
    // (T21 : les joueurs à pied, debout ou au sol, comptent comme personnes sur la trajectoire ; les promeneurs, locaux à chaque téléphone, non)
    const foot: { x: number; y: number }[] = []; for (const p of room.players.values()) if (p.ready && p.lastMs && p.m === 0 && low(p)) foot.push(p);
    stepTraffic(room.ai, room.cars, 1 / SEND_HZ, foot, true, true);
    instantane(room, { p: ps, c: room.cars.map((c, i) => i < CAR_SPAWNS.length ? [r2(c.x), r2(c.y), r2(c.h), c.owner] : [r2(c.x), r2(c.y), r2(c.h), c.owner, c.src]),
      a: room.ai.map(c => c.gone > 0 ? -1 : Math.round(c.s * 10) / 10), g: room.ai.map(c => c.gen) });
}

// L'instantané, sous la forme que chaque page sait lire ; chaque forme n'est écrite qu'une fois par tour
function instantane(room: Room, s: Instantane): void {
  const apres = entiers(s);
  // T194 : à une page d'avant, les mêmes voitures comptées le long de ses voies ; -1 (parties) au-delà de y = 302
  // (abscisses en dixièmes dans les trames binaires, en mètres dans le JSON)
  const enAvant = (a: number[], un: number) => a.map((v, i) => { const t = v < 0 ? -1 : abscisseAvant(room.ai[i].lane, v / un); return t < 0 ? -1 : Math.round(t * 10) / (10 / un); });
  const vieux = (e: Entiers): Entiers => ({ ...e, a: enAvant(e.a, 10).map(v => v < 0 ? -10 : v) });
  let texte: string | undefined, suite: Uint8Array | undefined, entiere: Uint8Array | undefined, choisie: ((p: Player) => Uint8Array) | undefined;
  let texteVieux: string | undefined, suiteVieux: Uint8Array | undefined, entiereVieux: Uint8Array | undefined;
  for (const p of room.players.values()) {
    if (!p.compact) { envoyer(p.ws, p.avant ? texteVieux ??= JSON.stringify({ t: 's', ...s, a: enAvant(s.a, 1) }) : texte ??= JSON.stringify({ t: 's', ...s }), false); continue; }
    if (p.rythme) {
      const trame = (choisie ??= tourDiffusion(room.histoire, room.envoye, apres, room.it, vieux))(p);
      envoyer(p.ws, p.file.length ? avecGestes(trame, p.file) : trame, true); p.file.length = 0;
    }
    else if (p.entier || !room.envoye) envoyer(p.ws, p.avant ? entiereVieux ??= ecrit(null, vieux(apres)) : entiere ??= ecrit(null, apres), true);
    else envoyer(p.ws, p.avant ? suiteVieux ??= ecrit(vieux(room.envoye), vieux(apres)) : suite ??= ecrit(room.envoye, apres), true);
    p.entier = false;
  }
  room.envoye = apres;
}

// Épaves : une voiture automatique reste arrêtée ; au bout du délai, chacune est remplacée par une neuve (la partagée à sa place
// de départ dès que celle-ci est libre, la place de réserve rendue, l'automatique revient par la rue Royale).
// T190 : une voiture partagée laissée libre dans une zone serait hors d'atteinte d'un joueur dont la zone ne se charge pas. Elle
// revient à sa place RAPPEL_MS après y être restée libre sans qu'aucun joueur ne soit dans l'aire de cette zone ; `hors` : instant
// (ms) depuis lequel c'est le cas, 0 sinon. Sa place doit être libre, comme pour une épave. T195 : et seulement à un instant où
// aucun joueur ne peut voir ni la voiture ni sa place (`enVue`, shared/zones.ts : un joueur à la porte la voyait disparaître à 5 m).
function rappelerVoitures(room: Room, now: number): void {
  for (let i = 0; i < room.cars.length; i++) {
    const c = room.cars[i], z = c.owner < 0 ? zoneEn(c.x, c.y, true) : null;
    if (!z) { c.hors = 0; continue; }
    const [x, y, h] = CAR_SLOTS[i];
    let dans = false, vue = false;
    for (const q of room.players.values()) if (q.ready) { if (zoneEn(q.x, q.y, true) === z) dans = true; else if (enVue(q.x, q.y, c.x, c.y) || enVue(q.x, q.y, x, y)) vue = true; }
    if (dans) { c.hors = 0; continue; }
    if (!c.hors) { c.hors = now; continue; }
    if (now - c.hors < RAPPEL_MS || vue) continue;
    if (room.cars.some((o, j) => j !== i && Math.hypot(o.x - x, o.y - y) < 5) || [...room.players.values()].some(q => Math.hypot(q.x - x, q.y - y) < 4)) continue;
    Object.assign(c, { x, y, h, src: -1, hors: 0 });
  }
}
function stepEpaves(room: Room, now: number): void {
  const nc = room.cars.length;
  for (const [i, e] of room.deg) {
    if (!estHS(room.deg, i)) continue;
    const c = room.ai[i - nc]; if (c && c.gone === 0) c.hold = Math.max(c.hold, 1);
    if (now / 1000 < e.fin) continue;
    if (i < nc) {
      const [x, y, h] = CAR_SLOTS[i];
      if (room.cars.some((o, j) => j !== i && Math.hypot(o.x - x, o.y - y) < 5) || [...room.players.values()].some(q => Math.hypot(q.x - x, q.y - y) < 4)) continue;
      Object.assign(room.cars[i], { x, y, h, src: -1 });
    } else if (c && c.gone === 0) retireAi(room.ai, i - nc, replaceDelay(i - nc, c.gen));
    room.deg.delete(i); broadcast(room, { t: 'deg', l: [[i, 0, 0]] });
  }
}

const jetons = new Map<string, Player>();
// la seule place (T180) : MAX_PLAYERS joueurs, au-delà « complet »
const salle: Room = { players: new Map(), cars: CAR_SLOTS.map(([x, y, h]) => ({ x, y, h, owner: -1, src: -1 })), ai: makeTraffic(AI_CARS), it: -1, tagCd: 0, prevIt: -1, noBack: 0, down: new Map(), deg: new Map(), boomFin: new Map(), obstFin: new Map(), envoye: null, histoire: histoire(), ...noBalloons() };
/** Un joueur de plus, après son `hello`, s'il reste une place. */
function entre(ws: WebSocket): Player | undefined {
  const room = salle;
  if (room.players.size >= LIMITES.joueurs) return;
  // deux joueurs présents n'ont jamais le même point d'apparition (spawnPoint) ; LIMITES.joueurs ne dépasse pas MAX_PLAYERS, il en
  // reste donc un de libre, à moins de MAX_PLAYERS numéros d'ici
  for (let k = 0; k < MAX_PLAYERS && [...room.players.keys()].some(id => id % MAX_PLAYERS === nextId % MAX_PLAYERS); k++) nextId++;
  const now = Date.now();
  const p: Player = { avant: false, gestes: false, file: [], compact: false, rythme: false, suivi: new Map(), entier: true, jeton: randomBytes(16).toString('hex'), cd: {}, room, cz: 0, cp: 0, vu: now, actif: now, ax: 0, ay: 0, id: nextId++, ws, name: '', color: 0, pf: 0, m: 0, x: 0, y: 0, h: 0, steer: 0, car: -1, tl: 0, z: 0, fy: 0, ar: 0, arT: -1e12, bh: 0, balCd: 0, balT: -1e12, grCd: 0, hitCd: 0, boomCd: 0, batCd: 0, batG: 0, vol: -1e12, vx: 0, vy: 0, jumps: 0, best: null, lastMs: 0, ready: false, hugCd: 0, immune: 0, punchCd: 0, pc: { n: 0, t: -1e9 }, takeCd: 0, safe: 0, npcCd: 0, guardCd: 0, kickCd: 0, stagT: 0, emo: { last: -1e9 }, duoTo: -1, duoT0: 0, duoPe: -1, duoUntil: 0, fr: new Map(), hitBy: new Map(), hits: new Map() };
  room.players.set(p.id, p);
  jetons.set(p.jeton, p);
  return p;
}
/** Retour après une coupure que le serveur n'a pas vue : même joueur (numéro, place, chat, tour) sur la nouvelle connexion. Sa
 *  voiture est libérée, le téléphone la redemande (`claim` re), comme après un redémarrage. */
function reprend(ws: WebSocket, jeton: unknown): Player | undefined {
  const p = typeof jeton === 'string' ? jetons.get(jeton) : undefined;
  if (!p) return;
  if (p.car >= 0) { p.room.cars[p.car].owner = -1; p.car = -1; p.m = 0; }
  // la coupure n'est pas gardée dans l'Assaut : son téléphone a repris la partie seul
  assaut.quitte(p);
  p.ws = ws; p.ready = false; p.vu = p.actif = Date.now();
  return p;
}
function quitte(p: Player): void {
  const room = p.room;
  jetons.delete(p.jeton); gp.quitte(p, Date.now()); assaut.quitte(p);
  if (p.car >= 0) room.cars[p.car].owner = -1;
  room.players.delete(p.id);
  for (const q of room.players.values()) { q.hitBy.delete(p.id); q.hits.delete(p.id); }
  for (let k = 0; k < room.balBy.length; k++) if (room.balBy[k] === p.id) room.balBy[k] = 0;
  if (!room.players.size) { room.down.clear(); room.deg.clear(); room.boomFin.clear(); room.obstFin.clear(); room.it = -1; Object.assign(room, noBalloons()); }
  broadcast(room, roster(room));
}

// T706 : sans DATABASE_URL, le tableau reste en mémoire (local, essais)
const base = process.env.DATABASE_URL ? basePostgres(process.env.DATABASE_URL) : baseMemoire();
const lb = ouvrirLeaderboard(base, l => broadcast(salle, { t: 'rec', l }));
void lb.charger();
const gp = ouvrirGp<Player>({ texte: send, trame: (p, t) => envoyer(p.ws, t, p.compact) });
// l'Assaut : son état part en trames binaires, jamais compressées ; ses messages en texte le sont si la liaison le négocie
const assaut = ouvrirAssaut<Player>((p, m) => envoyer(p.ws, m, typeof m !== 'string'), cadence, mode => traficAssaut(mode, prises.sortis()));
// T970 : joueurs comptés ; sans STATS_CLE, la page des chiffres n'existe pas
const stats = ouvrirStats(base, process.env.STATS_CLE);
const server = serveurHttp((req, res) => lb.http(req, res) || stats.http(req, res));
const prises = ouvrirPrises<Player>(server, { entre, reprend, quitte, message: (p, msg) => onMessage(p.room, p, msg), pseudoPris: msg => msg.lb === 1 && !lb.admis(msg.name, msg.k) });
const battement = setInterval(tick, 1000 / SEND_HZ);
server.listen(PORT, () => console.log(`Projet Obélisque : port ${PORT} (http://localhost:${PORT})`));

function arret(): void {
  clearInterval(battement);
  assaut.arreter();
  server.close();
  prises.arreter();
  // une écriture en cours se termine ; 10 s au plus, Render en laisse 30
  // les compteurs d'abord : lb.finir ferme la base
  const ecrit = Promise.race([stats.finir().then(() => lb.finir()), new Promise(r => setTimeout(r, 10_000))]);
  void Promise.all([ecrit, new Promise(r => setTimeout(r, 500))]).then(() => process.exit(0));
}
process.once('SIGTERM', arret);
process.once('SIGINT', arret);
