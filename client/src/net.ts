// Réseau côté client : connexion, envoi de son propre état, tampons d'interpolation des autres joueurs.
import { INTERP_MS, CAR_SLOTS } from '@shared/proto';

// fy : hauteur au ballon cœur (T25), bh : 1 s'il tient le ballon
export interface Remote { id: number; m: number; x: number; y: number; h: number; car: number; steer: number; tilt: number; z: number; fy: number; bh: number; vx?: number; vy?: number; cvx?: number; cvy?: number; cz?: number; cp?: number }   // cz, cp : sa voiture dans le looping, hauteur et cabré ; vx, vy : vitesse (m/s) entre les deux états encadrant l'instant rendu ; cvx, cvy : vitesse de sa voiture, portée par ses instantanés (dosage des chocs)
interface Snap { at: number; m: number; x: number; y: number; h: number; car: number; steer: number; tilt: number; z: number; fy: number; bh: number; cvx: number; cvy: number; cz: number; cp: number }

export const net = {
  online: false, id: -1,
  roster: new Map<number, { name: string; color: number; pf: number }>(),
  board: [] as [string, number][],
  carOwner: CAR_SLOTS.map(() => -1),
  carPos: CAR_SLOTS.map(() => null as [number, number, number] | null),
  carSrc: CAR_SLOTS.map(() => -1),   // places de réserve : voiture automatique d'origine (k * 1000 + teinte), -1 sinon
  aiS: null as number[] | null, aiG: null as number[] | null, it: -1,
  onProp: (_i: number, _dx: number, _dy: number) => { /* remplacé par le jeu */ },
  onChange: () => { /* remplacé par le jeu */ },
  onHug: (_from: number, _to: number, _m?: { x: number; y: number; x2: number; y2: number }) => { /* remplacé par le jeu */ },
  onHit: (_vx: number, _vy: number) => { /* remplacé par le jeu */ },
  onPunch: (_from: number, _to: number, _k: number, _dx: number, _dy: number, _c: number) => { /* remplacé par le jeu */ },
  /** Plaquage au sol à deux (T28) : départ relayé par le serveur, avec l'ancrage calculé par l'auteur (même séquence sur tous les téléphones). */
  onTake: (_from: number, _to: number, _a: { ox: number; oy: number; h: number; sx: number; sy: number; dh: number }) => { /* remplacé par le jeu */ },
  /** Mon plaquage est refusé par le serveur : la prise commencée ici s'arrête. */
  onTakeNo: () => { /* remplacé par le jeu */ },
  /** L'auteur d'une prise au sol enchaîne sur l'étranglement (relayé à tous). */
  onChoke: (_from: number) => { /* remplacé par le jeu */ },
  onKick: (_from: number, _to: number, _k: number, _dx: number, _dy: number, _c: number) => { /* remplacé par le jeu */ },
  // Ballons cœur (T25), d'après le serveur : prise accordée (w : joueur, ou -1000 - rang du promeneur, pris en (x, y)), prise refusée
  // (pi : rang du promeneur, -1 pour moi), état des poteaux à l'arrivée (secondes avant réapparition)
  onBalloon: (_i: number, _w: number, _x: number, _y: number) => { /* remplacé par le jeu */ },
  onBalloonNo: (_i: number, _pi: number) => { /* remplacé par le jeu */ },
  onBalloons: (_l: number[]) => { /* remplacé par le jeu */ },
  /** Explosion annoncée par un autre joueur : voitures a et b (indices de la flotte), en (x, y). */
  onBoom: (_a: number, _b: number, _x: number, _y: number, _v: number, _e: number) => { /* remplacé par le jeu */ },
  /** Dégâts des voitures d'après le serveur : [rang, chocs encaissés, ce qui est cassé (shared/dommages.ts)] ; tout : état complet. */
  onDegats: (_l: [number, number, number][], _tout: boolean) => { /* remplacé par le jeu */ },
  /** Un autre joueur donne un coup de batte à une voiture (son geste ; ce qui casse arrive par onDegats). */
  onRoule: (_i: number, _sg: 1 | -1, _v: number) => { /* remplacé par le jeu */ },
  /** Geste d'escalade d'un autre joueur (T56b, shared/escalade.ts). */
  onGrimpe: (_from: number, _m: Record<string, unknown>) => { /* remplacé par le jeu */ },
  onBatte: (_from: number, _i: number, _haut: boolean) => { /* remplacé par le jeu */ },
  onEmote: (_from: number, _e: number) => { /* remplacé par le jeu */ },
  onNpc: (_from: number, _i: number, _k: number, _c: number, _r: number, _x: number, _y: number, _h: number) => { /* remplacé par le jeu */ },
  onGuard: (_from: number, _i: number, _to: number, _k: number, _c: number, _r: number, _dx: number, _dy: number, _x: number, _y: number, _h: number) => { /* remplacé par le jeu */ },
};

let ws: WebSocket | null = null, everConnected = false, attempts = 0, hello: (() => object) | null = null;
let stopped = true, onFail: (() => void) | null = null;   // T35 : aucune connexion tant que le joueur n'a pas choisi SE CONNECTER
// Première connexion impossible (aucun serveur ne répond) : on le dit une seule fois à l'écran d'accueil, qui propose le solo.
function fail(): void { const f = onFail; onFail = null; f?.(); }
const buffers = new Map<number, Snap[]>();
let claimCb: ((ok: boolean, i: number) => void) | null = null;
const out: Remote[] = [];

function lerpAngle(a: number, b: number, t: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }

let retry = 0;                           // essai suivant en attente (setTimeout)
function open(): void {
  let sock: WebSocket;
  if (stopped) return;
  try { sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); }
  catch { fail(); return; }
  ws = sock; attempts++;
  sock.onopen = () => { everConnected = true; attempts = 0; sock.send(JSON.stringify({ t: 'hello', ...hello!() })); };
  sock.onmessage = e => {
    const msg = JSON.parse(e.data as string);
    const at = performance.now();
    switch (msg.t) {
      case 'welcome': net.id = msg.id; net.online = true; onFail = null; net.onChange(); break;
      case 'roster': net.roster.clear(); for (const [id, name, color, pf = 0] of msg.l) net.roster.set(id, { name, color, pf }); net.onChange(); break;
      case 'board': net.board = msg.l; net.onChange(); break;
      case 'hug': net.onHug(msg.from, msg.to, msg); break;
      case 'hit': net.onHit(msg.vx, msg.vy); break;
      case 'punch': net.onPunch(msg.from, msg.to, msg.k ?? 0, msg.dx ?? 0, msg.dy ?? 0, msg.c ?? 0); break;
      case 'take': net.onTake(msg.from, msg.to, { ox: msg.ox ?? 0, oy: msg.oy ?? 0, h: msg.h ?? 0, sx: msg.sx ?? 0, sy: msg.sy ?? 0, dh: msg.dh ?? 0 }); break;
      case 'takeno': net.onTakeNo(); break;
      case 'choke': net.onChoke(msg.from); break;
      case 'kick': net.onKick(msg.from, msg.to, msg.k ?? 0, msg.dx ?? 0, msg.dy ?? 0, msg.c ?? 0); break;
      case 'boom': net.onBoom(msg.a, msg.b, msg.x, msg.y, +msg.v || 0, msg.e | 0); break;
      case 'roule': net.onRoule(msg.i | 0, msg.s < 0 ? -1 : 1, +msg.v || 0); break;
      case 'grimpe': net.onGrimpe(msg.from | 0, msg); break;
      case 'batte': net.onBatte(msg.id | 0, msg.i | 0, !!msg.h); break;
      case 'deg': net.onDegats(msg.l, !!msg.tout); break;
      case 'emote': net.onEmote(msg.from, msg.e); break;
      case 'npc': net.onNpc(msg.from, msg.i, msg.k, msg.c ?? 0, msg.r ?? 0, msg.x, msg.y, msg.h); break;
      case 'guard': net.onGuard(msg.from, msg.i, msg.to, msg.k, msg.c ?? 0, msg.r ?? 1, msg.dx, msg.dy, msg.x, msg.y, msg.h); break;
      case 'bal': net.onBalloon(msg.i, msg.w, msg.x, msg.y); break;
      case 'balno': net.onBalloonNo(msg.i, msg.pi ?? -1); break;
      case 'bals': net.onBalloons(msg.l); break;
      case 'tag': net.it = msg.it; net.onChange(); break;
      case 'prop': net.onProp(msg.i, msg.dx, msg.dy); break;
      case 'claimed': claimCb?.(msg.ok, msg.i); claimCb = null; break;
      case 's': {
        const seen = new Set<number>();
        for (const [id, m, x, y, h, car, steer, tilt = 0, z = 0, fy = 0, bh = 0, cvx = 0, cvy = 0, cz = 0, cp = 0] of msg.p as number[][]) {
          if (id === net.id) continue;
          seen.add(id);
          let b = buffers.get(id); if (!b) { b = []; buffers.set(id, b); }
          b.push({ at, m, x, y, h, car, steer, tilt, z, fy, bh, cvx, cvy, cz, cp }); if (b.length > 12) b.shift();
        }
        for (const id of buffers.keys()) if (!seen.has(id)) buffers.delete(id);
        net.aiS = msg.a ?? null; net.aiG = msg.g ?? null;
        (msg.c as number[][]).forEach(([x, y, h, owner, src = -1], i) => { net.carOwner[i] = owner; net.carPos[i] = [x, y, h]; net.carSrc[i] = src; });
        break;
      }
    }
  };
  sock.onclose = () => {
    const was = net.online; net.online = false; net.aiS = null; net.aiG = null; net.it = -1; buffers.clear(); claimCb?.(false, -1); claimCb = null;
    if (was) net.onChange();
    if (stopped || sock !== ws) return;
    // Hors d'un vrai serveur (page d'essai, fichier local) : deux essais, puis on prévient l'écran d'accueil sans insister.
    if (everConnected || attempts < 2) retry = window.setTimeout(open, everConnected ? 1000 + Math.min(4000, attempts * 800) : 1500); else fail();
  };
  sock.onerror = () => { /* suivi par onclose */ };
}

// Hôtes publics où un serveur de jeu répond. Vide tant qu'aucun n'est déployé (T9) : le déploiement y ajoute son nom d'hôte.
export const HOTES_JEU: readonly string[] = [];
/** Un serveur de jeu peut-il répondre à cette page (T131) ? Fichier local, machine ou réseau privé, ou hôte de la liste ; sinon SE CONNECTER reste grisé. */
export function serveurPossible(protocole: string, hote: string, hotes: readonly string[] = HOTES_JEU): boolean {
  if (protocole === 'file:') return true;
  if (protocole !== 'http:' && protocole !== 'https:') return false;
  if (hote === 'localhost' || hote === '[::1]' || hote.endsWith('.local') || hotes.includes(hote)) return true;
  const ip = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(hote);
  if (!ip) return false;
  const a = +ip[1], b = +ip[2];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

// Connexion demandée par le joueur (SE CONNECTER). `failed` est appelé une fois, de façon asynchrone, si aucun serveur ne répond.
export function connect(getHello: () => object, failed?: () => void): void {
  disconnect(); stopped = false; everConnected = false; attempts = 0; hello = getHello; onFail = failed ?? null;
  if (!location.protocol.startsWith('http') || !serveurPossible(location.protocol, location.hostname)) { setTimeout(fail, 0); return; }
  open();
}
// Abandon (solo après un échec, retour à l'accueil) : la connexion en cours est fermée et plus aucun essai n'est fait.
export function disconnect(): void {
  stopped = true; onFail = null; clearTimeout(retry); const s = ws; ws = null;   // l'essai en attente est annulé : il ne doit pas rouvrir une connexion après un nouveau connect()
  if (s) { try { s.close(); } catch { /* ignoré */ } }
  if (net.online) { net.online = false; net.aiS = null; net.aiG = null; net.it = -1; buffers.clear(); net.onChange(); }
}

function tx(o: object): void { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
export const sendGrimpe = (m: object) => tx(m);
export const sendState = (o: object) => tx({ t: 'st', ...o });
// Tests seulement (window.__game.wire) : message brut, pour vérifier que le serveur refuse les messages forgés
export const sendRaw = (o: object) => tx(o);
export const sendRelease = (i: number, x: number, y: number, h: number) => tx({ t: 'release', i, x, y, h });
export const sendHit = (to: number, vx: number, vy: number) => tx({ t: 'hit', to, vx, vy });
export const sendProp = (i: number, dx: number, dy: number) => tx({ t: 'prop', i, dx: +dx.toFixed(2), dy: +dy.toFixed(2) });
export const sendHug = (to: number) => tx({ t: 'hug', to });
export const sendPunch = (to: number, c: number) => tx({ t: 'punch', to, c });
const r2 = (v: number) => Math.round(v * 100) / 100, r3 = (v: number) => Math.round(v * 1000) / 1000;
export const sendTake = (to: number, a: { ox: number; oy: number; h: number; sx: number; sy: number; dh: number }) => tx({ t: 'take', to, ox: r2(a.ox), oy: r2(a.oy), h: r3(a.h), sx: r2(a.sx), sy: r2(a.sy), dh: r3(a.dh) });
export const sendChoke = () => tx({ t: 'choke' });
export const sendDuoEnd = () => tx({ t: 'duoend' });   // une voiture a cassé ma prise (B131 : le serveur recompte le délai depuis là)
export const sendKick = (to: number, c: number) => tx({ t: 'kick', to, c });
export const sendNpc = (i: number, k: number, c: number, r: number, x: number, y: number, h: number) => tx({ t: 'npc', i, k, c, r, x: +x.toFixed(2), y: +y.toFixed(2), h: +h.toFixed(2) });
// Un ami (promeneur i, T22) me défend contre le joueur `to` : geste k (1 poing, 2 plaquage, 4 pied) depuis la pose (x, y, h)
export const sendGuard = (i: number, to: number, k: number, c: number, x: number, y: number, h: number) => tx({ t: 'guard', i, to, k, c, x: +x.toFixed(2), y: +y.toFixed(2), h: +h.toFixed(2) });
// Demande de prise du ballon i : par moi, ou par le promeneur pi vu en (x, y)
export const sendBalloon = (i: number, pi?: number, x?: number, y?: number) => tx(pi === undefined ? { t: 'bal', i } : { t: 'bal', i, pi, x: +x!.toFixed(2), y: +y!.toFixed(2) });
export const sendBoom = (a: number, b: number, x: number, y: number, v: number, c: number[]) => tx({ t: 'boom', a, b, x: +x.toFixed(2), y: +y.toFixed(2), v: +v.toFixed(1), c });
/** Ma voiture i a heurté un obstacle : genre (FIXE, MOBILIER, ou ROULE : partie en tonneau), côté touché dans son repère, vitesse. */
export const sendObstacle = (i: number, g: number, lx: number, ly: number, v: number) => tx({ t: 'obst', i, g, lx, ly, v });
/** Je lève la batte sur la voiture i (haut : coup de haut en bas) : le geste, que les autres voient. */
export const sendBatte = (i: number, haut: boolean) => tx({ t: 'batte', i, h: haut ? 1 : 0 });
/** La batte porte sur la voiture i, au point (x, y) de sa carrosserie. */
export const sendCoup = (i: number, x: number, y: number) => tx({ t: 'coup', i, x, y });
export const sendEmote = (e: number) => tx({ t: 'emote', e });
export const sendLap = (time: number) => tx({ t: 'lap', time });
export function claim(i: number, re = false): Promise<boolean> {
  if (!net.online) return Promise.resolve(true);
  return new Promise(res => {
    const cb = (ok: boolean) => res(ok);
    claimCb = cb; tx({ t: 'claim', i, re });
    setTimeout(() => { if (claimCb === cb) { claimCb = null; res(false); } }, 1500);
  });
}
// Prendre la voiture automatique k (T21) : le serveur répond par la place de réserve où elle devient une voiture partagée, -1 si refus.
export function claimAi(k: number): Promise<number> {
  if (!net.online) return Promise.resolve(-1);
  return new Promise(res => {
    const cb = (ok: boolean, i: number) => res(ok ? i : -1);
    claimCb = cb; tx({ t: 'claimAi', k });
    setTimeout(() => { if (claimCb === cb) { claimCb = null; res(-1); } }, 1500);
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
    out.push({ id, m: c.m, car: c.car, steer: c.steer, cvx: c.cvx, cvy: c.cvy, cz: jump ? c.cz : a.cz + (c.cz - a.cz) * Math.min(1, k), cp: jump ? c.cp : lerpAngle(a.cp, c.cp, Math.min(1, k)), tilt: a.tilt + (c.tilt - a.tilt) * Math.min(1, k), z: a.z + (c.z - a.z) * Math.min(1, k), fy: a.fy + (c.fy - a.fy) * Math.min(1, k), bh: c.bh, vx: !jump && c.at > a.at ? (c.x - a.x) / (c.at - a.at) * 1000 : 0, vy: !jump && c.at > a.at ? (c.y - a.y) / (c.at - a.at) * 1000 : 0, x: jump ? c.x : a.x + (c.x - a.x) * k, y: jump ? c.y : a.y + (c.y - a.y) * k, h: jump ? c.h : lerpAngle(a.h, c.h, k) });
  }
  return out;
}
