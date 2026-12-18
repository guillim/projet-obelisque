// Réseau côté client : connexion, envoi de son propre état, tampons d'interpolation des autres joueurs.
import { INTERP_MS, CAR_SPAWNS } from '@shared/proto';

export interface Remote { id: number; m: number; x: number; y: number; h: number; car: number; steer: number; tilt: number; z: number }
interface Snap { at: number; m: number; x: number; y: number; h: number; car: number; steer: number; tilt: number; z: number }

export const net = {
  online: false, id: -1,
  roster: new Map<number, { name: string; color: number; pf: number }>(),
  board: [] as [string, number][],
  carOwner: CAR_SPAWNS.map(() => -1),
  carPos: CAR_SPAWNS.map(() => null as [number, number, number] | null),
  aiS: null as number[] | null, it: -1,
  onProp: (_i: number, _dx: number, _dy: number) => { /* remplacé par le jeu */ },
  onChange: () => { /* remplacé par le jeu */ },
  onHug: (_from: number, _to: number) => { /* remplacé par le jeu */ },
  onHit: (_vx: number, _vy: number) => { /* remplacé par le jeu */ },
  onPunch: (_from: number, _to: number, _k: number) => { /* remplacé par le jeu */ },
  onTake: (_from: number, _to: number) => { /* remplacé par le jeu */ },
  onKick: (_from: number, _to: number) => { /* remplacé par le jeu */ },
  // Prise au sol à deux (T18) : départ relayé (ancrage et heure du serveur), étranglement, fin (why : 'done' | 'hit' | 'left' | 'car' | 'timeout'), refus (à l'attaquant seul)
  onDuo: (_m: DuoMsg) => { /* remplacé par le jeu */ },
  onChoke: (_from: number, _T: number) => { /* remplacé par le jeu */ },
  onDuoEnd: (_from: number, _to: number, _why: string, _vx: number, _vy: number) => { /* remplacé par le jeu */ },
  onDuoNo: () => { /* remplacé par le jeu */ },
  onReset: () => { /* remplacé par le jeu : coupure ou nouvelle connexion, fin propre de toute prise */ },
  /** Heure du serveur (ms, Date.now() côté serveur) convertie en horloge de ce téléphone (performance.now()) ; sans mesure encore, l'instant présent. */
  local: (T: number): number => (srvOff === null ? performance.now() : T + srvOff),
};
export interface DuoMsg { from: number; to: number; ox: number; oy: number; h: number; sx: number; sy: number; dh: number; T: number; P?: number; L?: number; LP?: number }
// Décalage entre l'horloge du serveur et la nôtre : le plus petit écart (arrivée − heure d'envoi) observé sur les états à 15 Hz, soit le décalage d'horloges plus le trajet le plus court ;
// il remonte lentement (0,05 ms par message) pour suivre une dérive. Deux téléphones convertissent donc la même heure du serveur à moins de la gigue près.
let srvOff: number | null = null;

let ws: WebSocket | null = null, everConnected = false, attempts = 0, hello: (() => object) | null = null;
const buffers = new Map<number, Snap[]>();
let claimCb: ((ok: boolean) => void) | null = null;
const out: Remote[] = [];

function lerpAngle(a: number, b: number, t: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }

function open(): void {
  let sock: WebSocket;
  try { sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); }
  catch { return; }
  ws = sock; attempts++;
  sock.onopen = () => { everConnected = true; attempts = 0; sock.send(JSON.stringify({ t: 'hello', ...hello!() })); };
  sock.onmessage = e => {
    const msg = JSON.parse(e.data as string);
    const at = performance.now();
    switch (msg.t) {
      case 'welcome': net.onReset(); net.id = msg.id; net.online = true; net.onChange(); break;
      case 'roster': net.roster.clear(); for (const [id, name, color, pf = 0] of msg.l) net.roster.set(id, { name, color, pf }); net.onChange(); break;
      case 'board': net.board = msg.l; net.onChange(); break;
      case 'hug': net.onHug(msg.from, msg.to); break;
      case 'hit': net.onHit(msg.vx, msg.vy); break;
      case 'punch': net.onPunch(msg.from, msg.to, msg.k); break;
      case 'take': net.onTake(msg.from, msg.to); break;
      case 'kick': net.onKick(msg.from, msg.to); break;
      case 'duo': net.onDuo(msg); break;
      case 'choke': net.onChoke(msg.from, msg.T); break;
      case 'duoend': net.onDuoEnd(msg.from, msg.to, msg.why, msg.vx ?? 0, msg.vy ?? 0); break;
      case 'duono': net.onDuoNo(); break;
      case 'tag': net.it = msg.it; net.onChange(); break;
      case 'prop': net.onProp(msg.i, msg.dx, msg.dy); break;
      case 'claimed': claimCb?.(msg.ok); claimCb = null; break;
      case 's': {
        if (typeof msg.T === 'number') { const o = at - msg.T; srvOff = srvOff === null || o < srvOff ? o : srvOff + 0.05; }
        const seen = new Set<number>();
        for (const [id, m, x, y, h, car, steer, tilt = 0, z = 0] of msg.p as number[][]) {
          if (id === net.id) continue;
          seen.add(id);
          let b = buffers.get(id); if (!b) { b = []; buffers.set(id, b); }
          b.push({ at, m, x, y, h, car, steer, tilt, z }); if (b.length > 12) b.shift();
        }
        for (const id of buffers.keys()) if (!seen.has(id)) buffers.delete(id);
        net.aiS = msg.a ?? null;
        (msg.c as number[][]).forEach(([x, y, h, owner], i) => { net.carOwner[i] = owner; net.carPos[i] = [x, y, h]; });
        break;
      }
    }
  };
  sock.onclose = () => {
    net.onReset(); const was = net.online; net.online = false; net.aiS = null; net.it = -1; buffers.clear(); claimCb?.(false); claimCb = null;
    if (was) net.onChange();
    // Hors d'un vrai serveur (page d'essai, fichier local) : on reste en solo sans insister.
    if (everConnected || attempts < 2) setTimeout(open, everConnected ? 1000 + Math.min(4000, attempts * 800) : 1500);
  };
  sock.onerror = () => { /* suivi par onclose */ };
}

export function connect(getHello: () => object): void {
  if (!location.protocol.startsWith('http')) return;
  hello = getHello; open();
}

function tx(o: object): void { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
export const sendState = (o: object) => tx({ t: 'st', ...o });
export const sendRelease = (i: number, x: number, y: number, h: number) => tx({ t: 'release', i, x, y, h });
export const sendHit = (to: number, vx: number, vy: number) => tx({ t: 'hit', to, vx, vy });
export const sendProp = (i: number, dx: number, dy: number) => tx({ t: 'prop', i, dx: +dx.toFixed(2), dy: +dy.toFixed(2) });
export const sendHug = (to: number) => tx({ t: 'hug', to });
export const sendPunch = (to: number, k: number) => tx({ t: 'punch', to, k });
export const sendKick = (to: number) => tx({ t: 'kick', to });
export const sendTake = () => tx({ t: 'take', to: -1 });
export const sendDuo = (o: object) => tx({ t: 'duo', ...o });
export const sendChoke = () => tx({ t: 'choke' });
export const sendDuoEnd = (vx: number, vy: number, hit: boolean) => tx({ t: 'duoend', hit, vx: +vx.toFixed(2), vy: +vy.toFixed(2) });
export const sendLap = (time: number) => tx({ t: 'lap', time });
export function claim(i: number, re = false): Promise<boolean> {
  if (!net.online) return Promise.resolve(true);
  return new Promise(res => {
    claimCb = res; tx({ t: 'claim', i, re });
    setTimeout(() => { if (claimCb === res) { claimCb = null; res(false); } }, 1500);
  });
}

// États interpolés des autres joueurs, avec un léger retard pour lisser le réseau.
export function sampleRemotes(nowMs: number): Remote[] {
  out.length = 0;
  const t = nowMs - INTERP_MS;
  for (const [id, b] of buffers) {
    if (!b.length) continue;
    let i = b.length - 1; while (i > 0 && b[i].at > t) i--;
    const a = b[i], c = b[Math.min(i + 1, b.length - 1)];
    const k = c.at > a.at ? Math.max(0, Math.min(1.25, (t - a.at) / (c.at - a.at))) : 0;
    const jump = Math.hypot(c.x - a.x, c.y - a.y) > 12;   // montée / sortie de voiture : pas d'interpolation
    out.push({ id, m: c.m, car: c.car, steer: c.steer, tilt: a.tilt + (c.tilt - a.tilt) * Math.min(1, k), z: a.z + (c.z - a.z) * Math.min(1, k), x: jump ? c.x : a.x + (c.x - a.x) * k, y: jump ? c.y : a.y + (c.y - a.y) * k, h: jump ? c.h : lerpAngle(a.h, c.h, k) });
  }
  return out;
}
