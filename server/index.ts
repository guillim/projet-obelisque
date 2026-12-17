// Serveur du Projet Obélisque : sert la page du jeu et relaie les états entre joueurs (WebSocket sur /ws).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { WORLD } from '../shared/world';
import { AI_CARS, CAR_SPAWNS, HUG_RANGE, MAX_PLAYERS, MIN_LAP_S, PUNCH_CD_MS, PUNCH_IMMUNE_S, PUNCH_RANGE, SEND_HZ, STAGGER_S, TAKEDOWN_CD_MS, TAKEDOWN_IMMUNE_S, TAKEDOWN_RANGE, TAKEDOWN_SELF_S } from '../shared/proto';
import { knockUpS, strongPunch, TAKEDOWN_UP_S, takedownUpS, trackSprint } from '../shared/peds';
// Fenêtres au sol : celles de la simulation (shared/peds.ts) plus NET_MS de tolérance réseau, pour que le serveur n'avale pas des coups que les téléphones acceptent.
const NET_MS = 200;
import { makeTraffic, stepTraffic, type AiCar } from '../shared/traffic';

const PORT = Number(process.env.PORT ?? 2567);
const DIST = process.env.CLIENT_DIST ?? path.resolve(process.cwd(), '../client/dist');
const THREE_DIR = process.env.THREE_DIR ?? '';

interface Player { id: number; ws: WebSocket; name: string; color: number; pf: number; m: number; x: number; y: number; h: number; steer: number; car: number; tl: number; z: number; hitCd: number; jumps: number; best: number | null; lastMs: number; ready: boolean; hugCd: number; immune: number; punchCd: number; punchImmune: number; hitUntil: number; downUntil: number; takeCd: number; spd: number; fastSince: number }
// spd : vitesse lissée d'après les instantanés reçus (m/s) ; fastSince : depuis quand elle dépasse le seuil du sprint ; punchImmune : fin de l'immunité
// aux coups de poing et aux prises ; hitUntil : fin du recul ou du renversement encaissé (un joueur qui encaisse ne frappe pas pendant les 0,3 premières secondes) ;
// downUntil : fin du temps au sol (renversé, balayé, ou en train de balayer) : on ne balaie pas quelqu'un au sol, et au sol on ne frappe ni ne balaie ; takeCd : prochaine prise possible.
interface Car { x: number; y: number; h: number; owner: number }
interface Room { id: number; players: Map<number, Player>; cars: Car[]; ai: AiCar[]; it: number; tagCd: number; prevIt: number; noBack: number; down: Map<number, [number, number]> }

const rooms: Room[] = [];
let nextId = 1, nextRoom = 1;
const stats = { bytesOut: 0, msgsIn: 0 };

const r2 = (v: number) => Math.round(v * 100) / 100;
// Câliné (en léthargie HUG_MS, les 5 premières secondes de `immune`) : on ne frappe ni ne balaie quelqu'un qui ne peut pas réagir
const lulled = (p: Player, now: number) => now < p.immune - 5000;
const num = (v: unknown, lo: number, hi: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

function pickRoom(): Room {
  let room = rooms.find(r => r.players.size < MAX_PLAYERS);
  if (!room) { room = { id: nextRoom++, players: new Map(), cars: CAR_SPAWNS.map(([x, y, h]) => ({ x, y, h, owner: -1 })), ai: makeTraffic(AI_CARS), it: -1, tagCd: 0, prevIt: -1, noBack: 0, down: new Map() }; rooms.push(room); }
  return room;
}
function send(p: Player, o: unknown): void { if (p.ws.readyState === 1) { const s = JSON.stringify(o); stats.bytesOut += s.length; p.ws.send(s); } }
function broadcast(room: Room, o: unknown): void {
  const s = JSON.stringify(o);
  for (const p of room.players.values()) if (p.ws.readyState === 1) { stats.bytesOut += s.length; p.ws.send(s); }
}
const roster = (room: Room) => ({ t: 'roster', l: [...room.players.values()].filter(p => p.ready).map(p => [p.id, p.name, p.color, p.pf]) });
const board = (room: Room) => ({ t: 'board', l: [...room.players.values()].filter(p => p.best !== null).sort((a, b) => a.best! - b.best!).slice(0, 5).map(p => [p.name, r2(p.best!)]) });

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
      break;
    }
    case 'st': {
      if (!p.ready) return;
      const now = Date.now(), x = num(msg.x, -WORLD.halfW, WORLD.halfW), y = num(msg.y, -WORLD.halfH, WORLD.halfH);
      // Bon sens : pas de téléportation (80 m/s max, avec marge pour les à-coups réseau).
      const dt = Math.max(0.03, (now - p.lastMs) / 1000);
      // Un saut isolé est ignoré ; s'il persiste (reprise après une coupure, par exemple), la nouvelle position est acceptée.
      if (p.lastMs && Math.hypot(x - p.x, y - p.y) > 80 * dt + 6) { if (++p.jumps < 5) { p.lastMs = now; return; } p.spd = 0; p.fastSince = 0; }
      p.jumps = 0;
      // Vitesse connue du serveur (lissée : les instantanés arrivent avec de la gigue), pour décider seul de la force d'un coup de poing
      // (échantillon plafonné à 12 m/s : un saut accepté après une coupure, ou une sortie de voiture, ne doit pas passer pour un sprint)
      if (p.lastMs) { p.spd += (Math.min(12, Math.hypot(x - p.x, y - p.y) / dt) - p.spd) * 0.35; p.fastSince = p.m === 0 ? trackSprint(p.fastSince, p.spd, now) : 0; }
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
      const ok = !!c && p.ready && p.car === -1 && c.owner === -1 && (msg.re === true || Math.hypot(c.x - p.x, c.y - p.y) < 9);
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
      // Câlin : les deux joueurs à pied et proches ; 5 s de léthargie pour la cible, puis 5 s d'immunité.
      const to = room.players.get(num(msg.to, 0, 1e9, -1) | 0), now = Date.now();
      if (!to || to === p || !p.ready || p.m !== 0 || to.m !== 0 || now < p.hugCd || now < to.immune || now < p.immune - 5000 || Math.hypot(to.x - p.x, to.y - p.y) > HUG_RANGE + 0.9) return;   // marge : gigue des instantanés ; le couple se rapproche ensuite de lui-même (B20)
      p.hugCd = now + 8000; to.immune = now + 10000;
      broadcast(room, { t: 'hug', from: p.id, to: to.id });
      break;
    }
    case 'punch': {
      // Coup de poing : les deux à pied et à portée (marge réseau comme le câlin) ; un coup par seconde, un peu de marge pour la gigue ;
      // la cible n'est ni immunisée (coup ou renversement récent) ni déjà en train d'encaisser ; un frappeur qui encaisse attend 0,3 s.
      // La force du coup (k = 1 : renverse) vient de la vitesse que le serveur connaît du frappeur, jamais du client.
      const to = room.players.get(num(msg.to, 0, 1e9, -1) | 0), now = Date.now();
      if (!to || to === p || !p.ready || !to.ready || p.m !== 0 || to.m !== 0 || now < p.punchCd || now < to.punchImmune || now < p.hitUntil - 300 || Math.hypot(to.x - p.x, to.y - p.y) > PUNCH_RANGE + 1.3) return;
      const k = strongPunch(p.fastSince, now) ? 1 : 0;
      if (now < p.downUntil || now < to.downUntil || lulled(to, now)) return;   // personne au sol ni câlinée ne se fait frapper
      p.punchCd = now + PUNCH_CD_MS - 150; to.hitUntil = now + (k ? knockUpS(5.5) * 1000 + NET_MS : STAGGER_S * 1000); if (k) to.downUntil = to.hitUntil; to.punchImmune = to.hitUntil + PUNCH_IMMUNE_S * 1000 - (k ? 0 : STAGGER_S * 1000);
      let dx = num(msg.dx, -1, 1, 0), dy = num(msg.dy, -1, 1, 0); const l = Math.hypot(dx, dy); if (l < 0.01) { dx = to.x - p.x; dy = to.y - p.y; } const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
      broadcast(room, { t: 'punch', from: p.id, to: to.id, dx: r2(dx), dy: r2(dy), k });
      break;
    }
    case 'take': {
      // Prise (T14) : mêmes garde-fous que le coup de poing (les deux à pied et prêts, portée + marge réseau, cadence), personne au sol ni en train
      // de balayer ; la cible n'est pas immunisée, sauf si elle est en train de reculer d'un coup (enchaînement permis). Le serveur relaie à tous :
      // chaque téléphone couche son propre corps ; celui qui balaie glisse au sol TAKEDOWN_SELF_S + TAKEDOWN_UP_S et ne peut pas être frappé pendant ce temps.
      const to = room.players.get(num(msg.to, 0, 1e9, -1) | 0), now = Date.now();
      if (!to || to === p || !p.ready || !to.ready || p.m !== 0 || to.m !== 0 || now < p.takeCd || now < p.downUntil || now < p.hitUntil - 300 || now < to.downUntil || lulled(to, now) || Math.hypot(to.x - p.x, to.y - p.y) > TAKEDOWN_RANGE + 1.3) return;
      const staggering = now < to.hitUntil; if (!staggering && now < to.punchImmune) return;
      p.takeCd = now + TAKEDOWN_CD_MS - 150; p.downUntil = now + (TAKEDOWN_SELF_S + TAKEDOWN_UP_S) * 1000; p.punchImmune = Math.max(p.punchImmune, p.downUntil);
      to.downUntil = now + takedownUpS() * 1000 + NET_MS; to.hitUntil = to.downUntil; to.punchImmune = to.downUntil + TAKEDOWN_IMMUNE_S * 1000;
      let dx = num(msg.dx, -1, 1, 0), dy = num(msg.dy, -1, 1, 0); const l = Math.hypot(dx, dy); if (l < 0.01) { dx = to.x - p.x; dy = to.y - p.y; } const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
      broadcast(room, { t: 'take', from: p.id, to: to.id, dx: r2(dx), dy: r2(dy) });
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
      p.hitCd = now + 800; const vx = num(msg.vx, -45, 45), vy = num(msg.vy, -45, 45);
      // Le renversé est au sol pour la durée que simule son téléphone (plus la tolérance) : ni coup ni prise sur lui, puis immunité aux coups
      to.downUntil = Math.max(to.downUntil, now + knockUpS(Math.hypot(vx, vy)) * 1000 + NET_MS); to.hitUntil = to.downUntil; to.punchImmune = Math.max(to.punchImmune, to.downUntil + PUNCH_IMMUNE_S * 1000);
      send(to, { t: 'hit', vx, vy });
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
      else if (now > room.tagCd) for (const o of ready) {
        if (o === it || (o.id === room.prevIt && now < room.noBack)) continue;   // pas de « retour à l'envoyeur » pendant 6 s
        if (Math.hypot(o.x - it.x, o.y - it.y) < (it.m === 0 && o.m === 0 ? 1.4 : 3.4)) { room.prevIt = it.id; room.noBack = now + 6000; room.it = o.id; room.tagCd = now + 3000; broadcast(room, { t: 'tag', it: o.id }); break; }
      }
    }
    const ps: number[][] = [];
    for (const p of room.players.values()) if (p.ready && p.lastMs) ps.push([p.id, p.m, r2(p.x), r2(p.y), r2(p.h), p.car, r2(p.steer), r2(p.tl), r2(p.z)]);
    // Circulation : mêmes règles que sur les téléphones, obstacles = voitures et joueurs à pied
    const obs: { x: number; y: number }[] = [...room.cars]; for (const p of room.players.values()) if (p.ready && p.lastMs && p.m === 0) obs.push(p);
    stepTraffic(room.ai, obs, 1 / SEND_HZ);
    broadcast(room, { t: 's', p: ps, c: room.cars.map(c => [r2(c.x), r2(c.y), r2(c.h), c.owner]), a: room.ai.map(c => Math.round(c.s * 10) / 10) });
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
  const p: Player = { id: nextId++, ws, name: '', color: 0, pf: 0, m: 0, x: 0, y: 0, h: 0, steer: 0, car: -1, tl: 0, z: 0, hitCd: 0, jumps: 0, best: null, lastMs: 0, ready: false, hugCd: 0, immune: 0, punchCd: 0, punchImmune: 0, hitUntil: 0, downUntil: 0, takeCd: 0, spd: 0, fastSince: 0 };
  room.players.set(p.id, p);
  ws.on('message', d => onMessage(room, p, d.toString()));
  ws.on('close', () => {
    if (p.car >= 0) room.cars[p.car].owner = -1;
    room.players.delete(p.id);
    if (!room.players.size) { room.down.clear(); room.it = -1; }
    broadcast(room, roster(room));
    if (!room.players.size && rooms.length > 1) rooms.splice(rooms.indexOf(room), 1);
  });
  ws.on('error', () => ws.close());
});

setInterval(tick, 1000 / SEND_HZ);
server.listen(PORT, () => console.log(`Projet Obélisque : http://localhost:${PORT}`));
