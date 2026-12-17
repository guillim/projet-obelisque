// Serveur du Projet Obélisque : sert la page du jeu et relaie les états entre joueurs (WebSocket sur /ws).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { WORLD, makeProps } from '../shared/world';
import { DUO_DIMS, duoFits } from '../shared/duo';
import { AI_CARS, CAR_SPAWNS, DUO_END_MS, DUO_END_PRESS_MS, DUO_MAX_MS, DUO_PRESS_MAX_MS, DUO_PRESS_MIN_MS, DUO_SAFE_AFTER_MS, HUG_MS, KICK_PUNCH_GAP_MS, KICK_RANGE, MAX_PLAYERS, MIN_LAP_S, PUNCH_RANGE, PUNCH_SAFE_MS, SEND_HZ, TAKE_RANGE, TAKE_SAFE_MS } from '../shared/proto';
import { sightBlocked } from '../shared/walker';
import { makeTraffic, stepTraffic, type AiCar } from '../shared/traffic';

const PORT = Number(process.env.PORT ?? 2567);
const DIST = process.env.CLIENT_DIST ?? path.resolve(process.cwd(), '../client/dist');
const THREE_DIR = process.env.THREE_DIR ?? '';

interface Player { id: number; ws: WebSocket; name: string; color: number; pf: number; m: number; x: number; y: number; h: number; steer: number; car: number; tl: number; z: number; hitCd: number; jumps: number; best: number | null; lastMs: number; ready: boolean; hugCd: number; immune: number; punchCd: number; punchSafe: number; lull: number; takeCd: number; takeSafe: number; duo: DuoS | null }
// Prise au sol à deux en cours (T18) : attaquant, cible, départ (heure du serveur), instant de l'étranglement demandé (0 : pas encore)
interface DuoS { from: Player; to: Player; t0: number; press: number }
interface Car { x: number; y: number; h: number; owner: number }
interface Room { id: number; players: Map<number, Player>; duos: Set<DuoS>; cars: Car[]; ai: AiCar[]; it: number; tagCd: number; prevIt: number; noBack: number; down: Map<number, [number, number]> }

const rooms: Room[] = [];
let nextId = 1, nextRoom = 1;
const stats = { bytesOut: 0, msgsIn: 0 };

const r2 = (v: number) => Math.round(v * 100) / 100;
const num = (v: unknown, lo: number, hi: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

function pickRoom(): Room {
  let room = rooms.find(r => r.players.size < MAX_PLAYERS);
  if (!room) { room = { id: nextRoom++, players: new Map(), duos: new Set(), cars: CAR_SPAWNS.map(([x, y, h]) => ({ x, y, h, owner: -1 })), ai: makeTraffic(AI_CARS), it: -1, tagCd: 0, prevIt: -1, noBack: 0, down: new Map() }; rooms.push(room); }
  return room;
}
function send(p: Player, o: unknown): void { if (p.ws.readyState === 1) { const s = JSON.stringify(o); stats.bytesOut += s.length; p.ws.send(s); } }
function broadcast(room: Room, o: unknown): void {
  const s = JSON.stringify(o);
  for (const p of room.players.values()) if (p.ws.readyState === 1) { stats.bytesOut += s.length; p.ws.send(s); }
}
const roster = (room: Room) => ({ t: 'roster', l: [...room.players.values()].filter(p => p.ready).map(p => [p.id, p.name, p.color, p.pf]) });
const board = (room: Room) => ({ t: 'board', l: [...room.players.values()].filter(p => p.best !== null).sort((a, b) => a.best! - b.best!).slice(0, 5).map(p => [p.name, r2(p.best!)]) });

const PROPS = makeProps();
const duoProps = (room: Room) => PROPS.filter((_, i) => !room.down.has(i));
const duoAnchor = new WeakMap<DuoS, { ox: number; oy: number; h: number; sx: number; sy: number; dh: number }>();
// Message de départ d'une prise (aussi renvoyé à qui arrive en cours de prise) : ancrage, heure du serveur du départ, étranglement déjà demandé
const duoMsg = (d: DuoS) => ({ t: 'duo', from: d.from.id, to: d.to.id, ...duoAnchor.get(d), T: d.t0, P: d.press || undefined });
// Fin d'une prise (terminée, interrompue, ou bornée par le délai) : les deux sont libérés, la personne tenue reste protégée DUO_SAFE_AFTER_MS, l'attaquant attend 1,4 s de plus
function endDuo(room: Room, d: DuoS, why: string, vx = 0, vy = 0): void {
  if (!room.duos.delete(d)) return;
  const now = Date.now(); d.from.duo = d.to.duo = null;
  d.from.takeCd = Math.max(d.from.takeCd, now + 1400); d.to.takeSafe = Math.max(d.to.takeSafe, now + DUO_SAFE_AFTER_MS); d.to.punchSafe = Math.max(d.to.punchSafe, now + DUO_SAFE_AFTER_MS);
  broadcast(room, { t: 'duoend', from: d.from.id, to: d.to.id, why, vx, vy });
}

function onMessage(room: Room, p: Player, raw: string): void {
  if (raw.length > 2000) return;
  let msg: Record<string, unknown>;
  try { msg = JSON.parse(raw); } catch { return; }
  stats.msgsIn++;
  switch (msg.t) {
    case 'hello': {
      p.name = String(msg.name ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 14) || `Pilote-${p.id}`;
      p.color = num(msg.color, 0, 0xffffff, 0xe9b548) | 0; p.pf = num(msg.pf, 0, 9, 0) | 0;
      p.ready = true;
      send(p, { t: 'welcome', id: p.id, room: room.id });
      broadcast(room, roster(room)); send(p, board(room)); send(p, { t: 'tag', it: room.it });
      for (const [i, [dx, dy]] of room.down) send(p, { t: 'prop', i, dx, dy });
      for (const d of room.duos) send(p, { ...duoMsg(d), L: Date.now() - d.t0, LP: d.press ? Date.now() - d.press : undefined });   // arrivée en cours de prise : âge de la prise (L) et de l'étranglement (LP), sans dépendre des horloges ; jouée depuis l'instant écoulé
      break;
    }
    case 'st': {
      if (!p.ready) return;
      const now = Date.now(), x = num(msg.x, -WORLD.halfW, WORLD.halfW), y = num(msg.y, -WORLD.halfH, WORLD.halfH);
      // Bon sens : pas de téléportation (80 m/s max, avec marge pour les à-coups réseau).
      const dt = Math.max(0.03, (now - p.lastMs) / 1000);
      // Un saut isolé est ignoré ; s'il persiste (reprise après une coupure, par exemple), la nouvelle position est acceptée.
      if (p.lastMs && Math.hypot(x - p.x, y - p.y) > 80 * dt + 6 && ++p.jumps < 5) { p.lastMs = now; return; }
      p.jumps = 0;
      p.lastMs = now; p.x = x; p.y = y; p.h = num(msg.h, -1e4, 1e4); p.steer = num(msg.steer, -1.2, 1.2); p.tl = num(msg.tl, 0, 1.6); p.z = num(msg.z, 0, 8);
      p.m = msg.m === 1 && p.car >= 0 ? 1 : 0;
      if (p.m === 1) { const c = room.cars[p.car]; c.x = x; c.y = y; c.h = p.h; }
      if (Array.isArray(msg.cs)) for (const e of msg.cs.slice(0, 4)) {
        if (!Array.isArray(e)) continue;
        const c = room.cars[num(e[0], 0, room.cars.length - 1, -1) | 0];
        if (!c || c.owner !== -1) continue;
        const cx = num(e[1], -WORLD.halfW, WORLD.halfW), cy = num(e[2], -WORLD.halfH, WORLD.halfH);
        if (Math.hypot(cx - p.x, cy - p.y) > 14 || Math.hypot(cx - c.x, cy - c.y) > 12) continue;
        c.x = cx; c.y = cy; c.h = num(e[3], -1e4, 1e4);
      }
      break;
    }
    case 'claim': {
      const i = num(msg.i, 0, room.cars.length - 1, -1) | 0, c = room.cars[i];
      // re : reprise après une coupure — la voiture est replacée là où le joueur la conduisait.
      const ok = !!c && p.ready && !p.duo && p.car === -1 && c.owner === -1 && (msg.re === true || Math.hypot(c.x - p.x, c.y - p.y) < 9);
      if (ok) { c.owner = p.id; p.car = i; if (msg.re === true) { c.x = p.x; c.y = p.y; c.h = p.h; } }
      send(p, { t: 'claimed', i, ok });
      break;
    }
    case 'release': {
      if (p.car < 0) return;
      const c = room.cars[p.car];
      c.owner = -1; c.x = num(msg.x, -WORLD.halfW, WORLD.halfW, c.x); c.y = num(msg.y, -WORLD.halfH, WORLD.halfH, c.y); c.h = num(msg.h, -1e4, 1e4, c.h);
      p.car = -1; p.m = 0;
      break;
    }
    case 'hug': {
      // Câlin : les deux joueurs à pied, debout et proches ; 5 s de léthargie pour la cible, puis 5 s d'immunité.
      const now = Date.now();
      if (msg.to === -1) {   // câlin à un promeneur (simulé par chaque téléphone) : le serveur ne garde que le droit de câliner (à pied, debout, pas en léthargie, délai) et diffuse le geste
        if (!p.ready || p.m !== 0 || p.tl > 0.3 || now < p.hugCd || now < p.lull || p.duo) return;
        p.hugCd = now + 8000; broadcast(room, { t: 'hug', from: p.id, to: -1 }); break;
      }
      const to = room.players.get(num(msg.to, 0, 1e9, -1) | 0);
      if (!to || to === p || !p.ready || p.duo || to.duo || p.m !== 0 || to.m !== 0 || p.tl > 0.3 || to.tl > 0.3 || now < p.hugCd || now < to.immune || now < p.immune - 5000 || Math.hypot(to.x - p.x, to.y - p.y) > 3.2) return;
      p.hugCd = now + 8000; to.immune = now + 10000; to.lull = now + HUG_MS;
      broadcast(room, { t: 'hug', from: p.id, to: to.id });
      break;
    }
    case 'punch': {
      // Coup de poing : le geste est relayé à tous. L'auteur doit être à pied, debout, pas en léthargie, 700 ms après son coup précédent.
      // La cible n'est retenue que si elle est à pied, debout, à portée (marge pour le retard réseau et le pas en avant), en vue,
      // et n'a pas été touchée depuis PUNCH_SAFE_MS : on ne peut ni l'immobiliser ni la pousser à répétition. Sinon le coup part dans le vide.
      const now = Date.now(); if (!p.ready || p.duo || p.m !== 0 || p.tl > 0.3 || now < p.punchCd || now < p.lull) return;
      p.punchCd = now + 700;
      let to = room.players.get(num(msg.to, -1, 1e9, -1) | 0);
      if (to && (to === p || !to.ready || to.duo || to.m !== 0 || to.tl > 0.3 || now < to.punchSafe || Math.hypot(to.x - p.x, to.y - p.y) > PUNCH_RANGE + 1.2 || sightBlocked(p.x, p.y, to.x, to.y))) to = undefined;
      if (to) to.punchSafe = now + PUNCH_SAFE_MS;
      broadcast(room, { t: 'punch', from: p.id, to: to ? to.id : -1, k: msg.k === 1 ? 1 : 0 });
      break;
    }
    case 'kick': {
      // Coup de pied : mêmes règles et même protection de la cible que le coup de poing (punchSafe, PUNCH_SAFE_MS), portée KICK_RANGE, KICK_PUNCH_GAP_MS entre un coup de pied et tout autre coup (le délai du poing est partagé) ; le serveur ne vérifie la portée qu'au départ du geste, le contact (portée et cône) est jugé sur les téléphones.
      const now = Date.now(); if (!p.ready || p.duo || p.m !== 0 || p.tl > 0.3 || now < p.punchCd || now < p.lull) return;
      p.punchCd = now + KICK_PUNCH_GAP_MS;
      let to = room.players.get(num(msg.to, -1, 1e9, -1) | 0);
      if (to && (to === p || !to.ready || to.duo || to.m !== 0 || to.tl > 0.3 || now < to.punchSafe || Math.hypot(to.x - p.x, to.y - p.y) > KICK_RANGE + 1.2 || sightBlocked(p.x, p.y, to.x, to.y))) to = undefined;
      if (to) to.punchSafe = now + PUNCH_SAFE_MS;
      broadcast(room, { t: 'kick', from: p.id, to: to ? to.id : -1 });
      break;
    }
    case 'take': {
      // Geste de plaquage dans le vide ou sur un promeneur (simulé par chaque téléphone) : le serveur ne garde que le droit de plaquer (à pied, debout, pas en léthargie, pas dans une prise, délai) et diffuse le geste.
      // Contre un autre joueur, le plaquage est la prise au sol à deux : voir « duo ».
      const now = Date.now(); if (!p.ready || p.duo || p.m !== 0 || p.tl > 0.3 || now < p.takeCd || now < p.lull) return;
      p.takeCd = now + 1200; p.punchCd = Math.max(p.punchCd, now + 700);
      broadcast(room, { t: 'take', from: p.id, to: -1 });
      break;
    }
    case 'duo': {
      // Prise au sol à deux (T18) : même droit que l'ancien plaquage (à pied, debout, pas en léthargie, délai de 5,5 s, pas de voiture réclamée), cible à pied, debout, à portée (+1,2 m de marge réseau, comme le poing),
      // en vue, ni câlinée, ni protégée (8 s), ni déjà dans une prise. L'ancrage n'est pas cru sur parole : le serveur le recalcule depuis SES positions des deux joueurs (la cible court : la sienne,
      // vue à l'arrivée du message, est en retard de l'aller-retour, alors qu'une exigence de 1,6 m près de la position connue refusait toute cible en mouvement). Il garde le cap proposé s'il reste
      // à moins de 1,2 rad de la direction attaquant → cible et la position de départ de l'attaquant si elle est à 1,6 m de la sienne, puis rejoue le test de place sur l'ancrage corrigé
      // (autres caps : de part et d'autre, comme le client). Refus : « duono » à l'attaquant seul, rien ne se joue, ni délai consommé ni protection donnée.
      const now = Date.now(), to = room.players.get(num(msg.to, 0, 1e9, -1) | 0);
      const ok0 = !!to && to !== p && p.ready && to.ready && !p.duo && !to.duo && p.m === 0 && to.m === 0 && p.car === -1 && to.car === -1 && p.tl <= 0.3 && to.tl <= 0.3 && now >= p.takeCd && now >= p.lull && now >= to.takeSafe && now >= to.lull
        && !!to && Math.hypot(to.x - p.x, to.y - p.y) <= TAKE_RANGE + 1.2 && !sightBlocked(p.x, p.y, to.x, to.y);
      let fit: { h: number; dh: number; sx: number; sy: number } | null = null;
      if (ok0 && to) {
        const px = num(msg.sx, -WORLD.halfW, WORLD.halfW), py = num(msg.sy, -WORLD.halfH, WORLD.halfH), hp = num(msg.h, -10, 10);
        const sx = Math.hypot(px - p.x, py - p.y) <= 1.6 ? px : p.x, sy = sx === px ? py : p.y;
        const a0 = Math.atan2(to.y - sy, to.x - sx), wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
        const cands = Math.abs(wrap(hp - a0)) <= 1.2 ? [hp] : [];
        for (const da of [0, 0.5, -0.5, 1, -1]) cands.push(a0 + da);
        const blockers = [...room.cars, ...room.ai.map(a => a.st)], props = duoProps(room);
        for (const h of cands) if (duoFits(to.x, to.y, Math.cos(h), Math.sin(h), sx, sy, DUO_DIMS, blockers, props)) { fit = { h, dh: wrap(to.h - (h + Math.PI)), sx, sy }; break; }
      }
      if (!fit || !to) { send(p, { t: 'duono' }); break; }
      p.takeCd = now + 5500; p.punchCd = Math.max(p.punchCd, now + 700); to.takeSafe = now + TAKE_SAFE_MS; to.punchSafe = Math.max(to.punchSafe, now + TAKE_SAFE_MS);
      const d: DuoS = { from: p, to, t0: now, press: 0 }; p.duo = to.duo = d; room.duos.add(d);
      duoAnchor.set(d, { ox: r2(to.x), oy: r2(to.y), h: +fit.h.toFixed(3), sx: r2(fit.sx), sy: r2(fit.sy), dh: +fit.dh.toFixed(3) });
      broadcast(room, duoMsg(d));
      break;
    }
    case 'choke': {
      // Étranglement demandé par l'attaquant d'une prise en cours, une fois, dans la fenêtre : relayé à tous (la cible n'a rien à faire, elle tape toute seule)
      const d = p.duo, now = Date.now(); if (!d || d.from !== p || d.press) return;
      const el = now - d.t0; if (el < DUO_PRESS_MIN_MS || el > DUO_PRESS_MAX_MS) return;
      d.press = now; broadcast(room, { t: 'choke', from: p.id, T: now });
      break;
    }
    case 'duoend': {
      // Seul le serveur termine une prise (fin théorique, départ, voiture, délai). Un membre ne peut que signaler ce que le serveur peut recouper : une voiture de la circulation (ou conduite par un joueur)
      // à moins de 8 m de lui (« hit » : les deux sont projetés), ou lui-même monté en voiture (abandon). Tout autre « duoend » (forgé par la cible, une tierce personne) est ignoré.
      const d = p.duo; if (!d) return;
      if (msg.hit === true) {
        const near = room.ai.some(a => Math.hypot(a.st.x - p.x, a.st.y - p.y) < 8) || [...room.players.values()].some(o => o !== p && o.m === 1 && Math.hypot(o.x - p.x, o.y - p.y) < 8);
        if (near) endDuo(room, d, 'hit', num(msg.vx, -45, 45), num(msg.vy, -45, 45));
      } else if (p.m !== 0 || p.car >= 0) endDuo(room, d, 'abort');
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
      if (!to || to === p || p.m !== 1 || to.m !== 0 || now < p.hitCd || Math.hypot(to.x - p.x, to.y - p.y) > 8) return;
      p.hitCd = now + 800;
      if (to.duo) { endDuo(room, to.duo, 'hit', num(msg.vx, -45, 45), num(msg.vy, -45, 45)); break; }   // une personne tenue percutée par un conducteur : la prise s'arrête, les deux sont projetés
      send(to, { t: 'hit', vx: num(msg.vx, -45, 45), vy: num(msg.vy, -45, 45) });
      break;
    }
    case 'lap': {
      const time = num(msg.time, 0, 3600, 0);
      if (p.m !== 1 || time < MIN_LAP_S) return;
      if (p.best === null || time < p.best) { p.best = time; broadcast(room, board(room)); }
      break;
    }
  }
}

function tick(): void {
  for (const room of rooms) {
    if (!room.players.size) continue;
    // Jeu du chat : dès deux joueurs, l'un est le chat ; il passe le rôle en touchant quelqu'un
    const ready = [...room.players.values()].filter(q => q.ready && q.lastMs), now = Date.now();
    let it = room.players.get(room.it);
    if (ready.length < 2) { if (room.it !== -1) { room.it = -1; broadcast(room, { t: 'tag', it: -1 }); } }
    else {
      if (!it || !it.ready) { it = ready[Math.floor(Math.random() * ready.length)]; room.it = it.id; room.tagCd = now + 3000; broadcast(room, { t: 'tag', it: it.id }); }
      else if (now > room.tagCd && !it.duo) for (const o of ready) {
        if (o === it || o.duo || (o.id === room.prevIt && now < room.noBack)) continue;   // pas de « retour à l'envoyeur » pendant 6 s
        if (Math.hypot(o.x - it.x, o.y - it.y) < (it.m === 0 && o.m === 0 ? 1.4 : 3.4)) { room.prevIt = it.id; room.noBack = now + 6000; room.it = o.id; room.tagCd = now + 3000; broadcast(room, { t: 'tag', it: o.id }); break; }
      }
    }
    // Prises au sol : fin théorique, délai absolu, ou l'un des deux a quitté la salle, est monté dans une voiture ou n'est plus à pied
    for (const d of [...room.duos]) {
      const gone = !room.players.has(d.from.id) || !room.players.has(d.to.id), car = d.from.m !== 0 || d.to.m !== 0 || d.from.car >= 0 || d.to.car >= 0;
      const end = Math.min(d.t0 + DUO_MAX_MS, d.press ? d.press + DUO_END_PRESS_MS : d.t0 + DUO_END_MS);
      if (gone) endDuo(room, d, 'left'); else if (car) endDuo(room, d, 'car'); else if (now >= end) endDuo(room, d, now >= d.t0 + DUO_MAX_MS ? 'timeout' : 'done');
    }
    const ps: number[][] = [];
    for (const p of room.players.values()) if (p.ready && p.lastMs) ps.push([p.id, p.m, r2(p.x), r2(p.y), r2(p.h), p.car, r2(p.steer), r2(p.tl), r2(p.z)]);
    // Circulation : mêmes règles que sur les téléphones, obstacles = voitures et joueurs à pied
    const obs: { x: number; y: number }[] = [...room.cars]; for (const p of room.players.values()) if (p.ready && p.lastMs && p.m === 0) obs.push(p);
    stepTraffic(room.ai, obs, 1 / SEND_HZ);
    broadcast(room, { t: 's', T: now, p: ps, c: room.cars.map(c => [r2(c.x), r2(c.y), r2(c.h), c.owner]), a: room.ai.map(c => Math.round(c.s * 10) / 10) });
  }
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0];
  if (url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.length, players: rooms.reduce((n, r) => n + r.players.size, 0), ...stats }));
    return;
  }
  // Three.js servi depuis le paquet npm installé sur le serveur (variante légère du client).
  if (THREE_DIR && /^\/vendor\/three\/(build|examples\/jsm)\/[\w./-]+\.js$/.test(url) && !url.includes('..')) {
    fs.readFile(path.join(THREE_DIR, url.slice('/vendor/three/'.length)), (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'public, max-age=31536000, immutable' }); res.end(data);
    });
    return;
  }
  const file = path.join(DIST, path.normalize(url === '/' ? '/index.html' : url));
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Introuvable'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', ws => {
  const room = pickRoom();
  const p: Player = { id: nextId++, ws, name: '', color: 0, pf: 0, m: 0, x: 0, y: 0, h: 0, steer: 0, car: -1, tl: 0, z: 0, hitCd: 0, jumps: 0, best: null, lastMs: 0, ready: false, hugCd: 0, immune: 0, punchCd: 0, punchSafe: 0, lull: 0, takeCd: 0, takeSafe: 0, duo: null };
  room.players.set(p.id, p);
  ws.on('message', d => onMessage(room, p, d.toString()));
  ws.on('close', () => {
    if (p.car >= 0) room.cars[p.car].owner = -1;
    room.players.delete(p.id);
    if (p.duo) endDuo(room, p.duo, 'left');
    if (!room.players.size) { room.down.clear(); room.it = -1; room.duos.clear(); }
    broadcast(room, roster(room));
    if (!room.players.size && rooms.length > 1) rooms.splice(rooms.indexOf(room), 1);
  });
  ws.on('error', () => ws.close());
});

setInterval(tick, 1000 / SEND_HZ);
server.listen(PORT, () => console.log(`Projet Obélisque : http://localhost:${PORT}`));
