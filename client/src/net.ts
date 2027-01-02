// Réseau côté client : connexion, envoi de son propre état, tampons d'interpolation des autres joueurs.
import { retard, RETARD_DESCEND, RETARD_MONTE } from '@shared/diffusion';
import { lecteur, type Lu } from '@shared/instantane';
import { CAR_SLOTS, hoteLocal, niveauZones, PAGE_HOTE, PROTO, VOIES, SERVEUR_PUBLIC, serveurSaitZones } from '@shared/proto';
import { hypot } from '@shared/maths';
import { TRAME } from '@shared/gp-salon';
import { TRAME_AS } from '@shared/assaut/trame';

// fy : hauteur au ballon cœur (T25), bh : 1 s'il tient le ballon
export interface Remote { id: number; m: number; x: number; y: number; h: number; car: number; steer: number; tilt: number; z: number; fy: number; bh: number; vx?: number; vy?: number; cvx?: number; cvy?: number; cz?: number; cp?: number }   // cz, cp : sa voiture dans le looping, hauteur et cabré ; vx, vy : vitesse (m/s) entre les deux états encadrant l'instant rendu ; cvx, cvy : vitesse de sa voiture, portée par ses instantanés (dosage des chocs)
interface Snap { at: number; m: number; x: number; y: number; h: number; car: number; steer: number; tilt: number; z: number; fy: number; bh: number; cvx: number; cvy: number; cz: number; cp: number }

export const net = {
  online: false, id: -1,
  gp: false, assaut: 0, liaisons: 0,   // T764 : le serveur joint tient des courses à plusieurs (champ `gp` de son `welcome`) ; connexions réussies
  zones: false, niveauZones: 0, voies: 0,   // T190 : le serveur joint connaît les zones (champ `z` de son `welcome`)
  roster: new Map<number, { name: string; color: number; pf: number }>(),
  board: [] as [string, number][],
  carOwner: CAR_SLOTS.map(() => -1),
  carPos: CAR_SLOTS.map(() => null as [number, number, number] | null),
  carSrc: CAR_SLOTS.map(() => -1),   // places de réserve : voiture automatique d'origine (k * 1000 + teinte), -1 sinon
  aiS: null as number[] | null, aiG: null as number[] | null, it: -1,
  onProp: (_i: number, _dx: number, _dy: number) => { /* remplacé par le jeu */ },
  onChange: () => { /* remplacé par le jeu */ },
  /** Ce que devient la liaison en cours de partie (T156). */
  onAvis: (_a: Avis) => { /* remplacé par le jeu */ },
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
  /** Le tableau des records absolus, reçu du serveur en direct (jeu/records.ts). */
  onRecords: (_l: unknown) => { /* remplacé par le jeu */ },
  /** Grand Prix à plusieurs (T764, jeu/gp-salon.ts) : un message, ou les voitures des autres. */
  onGp: (_m: Record<string, unknown>) => { /* remplacé par le jeu */ },
  onGpTrame: (_t: Uint8Array) => { /* remplacé par le jeu */ },
  onGpLiaison: () => { /* remplacé par le jeu */ },
  /** L'Assaut en ligne (T1436, jeu/assaut/enligne.ts) ; `assaut` : niveau annoncé par le serveur (0 : aucun). */
  onAs: (_m: Record<string, unknown>) => { /* remplacé par le jeu */ },
  /** Son état en trame binaire (T1463, shared/assaut/trame.ts). */
  onAsTrame: (_t: Uint8Array) => { /* remplacé par le jeu */ },
  onEmote: (_from: number, _e: number) => { /* remplacé par le jeu */ },
  onNpc: (_from: number, _i: number, _k: number, _c: number, _r: number, _x: number, _y: number, _h: number) => { /* remplacé par le jeu */ },
  onRixe: (_from: number, _i: number, _j: number, _s: number, _x: number, _y: number, _u: number, _v: number) => { /* remplacé par le jeu */ },
  onGuard: (_from: number, _i: number, _to: number, _k: number, _c: number, _r: number, _dx: number, _dy: number, _x: number, _y: number, _h: number) => { /* remplacé par le jeu */ },
};

// perdu : la liaison est tombée, la partie continue seule et on rappelle ; retrouve ; abandon : introuvable depuis DELAIS.retour ;
// les autres : le serveur ne veut plus de nous
// quota : le serveur a atteint sa limite de trafic du jour ; pseudo : réservé par un autre téléphone (T706)
export type Avis = 'perdu' | 'retrouve' | 'abandon' | 'temps' | Refus;
// complet ; recharge : la page est plus ancienne que le serveur ; ancien : l'inverse ; absent : pas bougé depuis 10 min
export type Refus = 'complet' | 'recharge' | 'ancien' | 'absent' | 'quota' | 'pseudo';
// ms. rejoindre : première connexion, le temps qu'un serveur endormi se réveille (local : il est là ou pas) ; reveil : au-delà, on dit
// qu'il se réveille ; retour : après une coupure ; essai : une tentative restée sans réponse ; silence : liaison morte sans le dire
export const DELAIS = { rejoindre: 90_000, local: 5_000, reveil: 4_000, retour: 120_000, essai: 40_000, silence: 12_000 };

let compacte = true;   // T162 : instantanés binaires, abandonnés (JSON) si une trame arrive fausse
let ws: WebSocket | null = null, everConnected = false, attempts = 0, hello: (() => object) | null = null;
let stopped = true, onFail: ((r?: Refus) => void) | null = null;   // T35 : aucune connexion tant que le joueur n'a pas choisi SE CONNECTER
let url = '', limite = 0, recu = 0, veille = 0, essai = 0, jeton = '';   // jeton : donné par le serveur, il rend sa place au retour   // limite : fin des rappels après une coupure ; recu : dernier message du serveur
// Première connexion impossible (aucun serveur ne répond, ou il refuse) : on le dit une seule fois à l'écran d'accueil, qui propose le solo.
function fail(r?: Refus): void { const f = onFail; onFail = null; f?.(r); }
// ce qui est reçu d'un autre joueur : ses derniers états, le rythme annoncé par le serveur (T180) et le retard d'interpolation qui
// le rejoint ; `vu` : l'objet rendu, réécrit à chaque image
interface Piste { b: Snap[]; periode: number; retard: number; vu: Remote }
const buffers = new Map<number, Piste>();
let echantillon = 0;
let claimCb: ((ok: boolean, i: number) => void) | null = null;
const out: Remote[] = [];

function lerpAngle(a: number, b: number, t: number): number { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }

let retry = 0;                           // essai suivant en attente (setTimeout)
function open(): void {
  let sock: WebSocket;
  if (stopped) return;
  clearTimeout(retry); retry = 0;
  try { sock = new WebSocket(url); }
  catch { fail(); return; }
  ws = sock; attempts++;
  sock.binaryType = 'arraybuffer';
  const lit = lecteur();
  clearTimeout(essai); essai = window.setTimeout(() => couper(), DELAIS.essai);
  sock.onopen = () => { clearTimeout(essai); recu = performance.now(); sock.send(JSON.stringify({ t: 'hello', ...hello!(), v: PROTO, vo: VOIES, ...(compacte && { c: 1, r: 1, g: 1 }), ...(jeton && { jeton }) })); };
  sock.onmessage = e => {
    if (sock !== ws) return;
    recu = performance.now();
    let msg;
    if (typeof e.data === 'string') msg = JSON.parse(e.data);
    else {
      const octets = new Uint8Array(e.data as ArrayBuffer);
      if (octets[0] === TRAME) { net.onGpTrame(octets); return; }
      if (octets[0] === TRAME_AS) { net.onAsTrame(octets); return; }
      const s = lit(octets);
      // trame fausse : la suite ne se lirait plus, on reprend la liaison sans la forme compacte
      if (!s) { compacte = false; couper(); return; }
      msg = { t: 's', ...s };
    }
    const at = performance.now();
    // les gestes joints à un instantané (T211) suivent, traités comme les messages qu'ils remplacent
    const file = [msg];
    for (let n = 0; n < file.length; n++) switch ((msg = file[n]).t) {
      case 'welcome': {
        if ((msg.v ?? 0) !== PROTO) { refuser((msg.v ?? 0) > PROTO ? 'recharge' : 'ancien'); break; }
        const revenu = everConnected;
        jeton = msg.jeton ?? '';
        net.zones = serveurSaitZones(msg); net.niveauZones = niveauZones(msg); net.voies = Number(msg.vo) || 0; net.gp = Number(msg.gp) >= 1; net.assaut = Number(msg.as) || 0; net.liaisons++;
        net.id = msg.id; net.online = true; everConnected = true; attempts = 0; limite = 0; onFail = null; net.onChange();
        if (revenu) net.onAvis('retrouve');
        if (net.gp) net.onGpLiaison();
        break;
      }
      // 'muet' n'est qu'une coupure : la page revenue rappelle
      case 'non': if (msg.why !== 'muet') refuser(msg.why === 'version' ? (msg.v > PROTO ? 'recharge' : 'ancien') : msg.why === 'absent' || msg.why === 'quota' || msg.why === 'pseudo' ? msg.why : 'complet'); break;
      case 'roster': net.roster.clear(); for (const [id, name, color, pf = 0] of msg.l) net.roster.set(id, { name, color, pf }); net.onChange(); break;
      case 'board': net.board = msg.l; net.onChange(); break;
      case 'rec': net.onRecords(msg.l); break;
      case 'gp': net.onGp(msg); break;
      case 'as': net.onAs(msg); break;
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
      case 'rixe': net.onRixe(msg.from, msg.i, msg.j, msg.s, msg.x, msg.y, msg.u, msg.v); break;
      case 'guard': net.onGuard(msg.from, msg.i, msg.to, msg.k, msg.c ?? 0, msg.r ?? 1, msg.dx, msg.dy, msg.x, msg.y, msg.h); break;
      case 'bal': net.onBalloon(msg.i, msg.w, msg.x, msg.y); break;
      case 'balno': net.onBalloonNo(msg.i, msg.pi ?? -1); break;
      case 'bals': net.onBalloons(msg.l); break;
      case 'tag': net.it = msg.it; net.onChange(); break;
      case 'prop': net.onProp(msg.i, msg.dx, msg.dy); break;
      case 'claimed': claimCb?.(msg.ok, msg.i); claimCb = null; break;
      case 's': {
        const { periodes, partis, entiere, gestes } = msg as Lu, seen = new Set<number>();
        (msg.p as number[][]).forEach(([id, m, x, y, h, car, steer, tilt = 0, z = 0, fy = 0, bh = 0, cvx = 0, cvy = 0, cz = 0, cp = 0], k) => {
          if (id === net.id) return;
          seen.add(id);
          const periode = periodes?.[k] ?? 1;
          let q = buffers.get(id); if (!q) { q = { b: [], periode, retard: retard(periode), vu: { id, m, x, y, h, car, steer, tilt, z, fy, bh } }; buffers.set(id, q); }
          q.periode = periode;
          q.b.push({ at, m, x, y, h, car, steer, tilt, z, fy, bh, cvx, cvy, cz, cp }); if (q.b.length > 12) q.b.shift();
        });
        // trame à rythme réduit (T180) : un joueur absent est seulement en attente, sauf s'il est dit parti (ou trame entière)
        if (partis && !entiere) for (const id of partis) buffers.delete(id);
        else for (const id of buffers.keys()) if (!seen.has(id)) buffers.delete(id);
        net.aiS = msg.a ?? null; net.aiG = msg.g ?? null;
        (msg.c as number[][]).forEach(([x, y, h, owner, src = -1], i) => { net.carOwner[i] = owner; net.carPos[i] = [x, y, h]; net.carSrc[i] = src; });
        if (gestes) file.push(...gestes);
        break;
      }
    }
  };
  sock.onclose = () => { if (sock === ws) ferme(); };
  sock.onerror = () => { /* suivi par onclose */ };
}

// La liaison courante est perdue : la partie continue seule, et on rappelle (sauf page cachée : on attend son retour).
function ferme(): void {
  ws = null; clearTimeout(essai);
  const was = net.online; net.online = false; net.aiS = null; net.aiG = null; net.it = -1; buffers.clear(); claimCb?.(false, -1); claimCb = null;
  if (was) net.onChange();
  if (stopped) return;
  if (was) { limite = performance.now() + DELAIS.retour; attempts = 0; net.onAvis('perdu'); }
  rappeler();
}
function rappeler(): void {
  clearTimeout(retry); retry = 0;
  if (everConnected) {
    if (cachee()) return;
    if (performance.now() > limite) { disconnect(); net.onAvis('abandon'); return; }
  } else if (url.includes('//' + SERVEUR_PUBLIC)) {
    // serveur endormi : on insiste, l'écran d'accueil tient le délai (DELAIS.rejoindre)
  } else if (attempts >= 2) { fail(); return; }   // hors d'un vrai serveur (page d'essai) : deux essais, puis on le dit sans insister
  // après une coupure (redéploiement compris), un délai tiré au sort : tous les téléphones ne reviennent pas au même instant
  const delai = everConnected ? (attempts ? Math.min(5000, 500 + attempts * 800) * (0.75 + Math.random() / 2) : 300 + Math.random() * 3000) : url.includes('//' + SERVEUR_PUBLIC) ? 3000 : 1500;
  retry = window.setTimeout(open, delai);
}
// Fermer sans attendre le navigateur (liaison morte : la fermeture pourrait ne jamais revenir).
function couper(): void {
  const s = ws; if (!s) return;
  ferme();
  try { s.close(); } catch { /* ignoré */ }
}
/** Le serveur ne veut pas (ou plus) de nous : on n'insiste pas. */
function refuser(r: Refus): void {
  const enPartie = everConnected, f = onFail;
  disconnect();
  if (enPartie) net.onAvis(r); else f?.(r);
}

const cachee = () => typeof document !== 'undefined' && document.hidden;
// iOS gèle une page cachée (appel, autre application) : au retour, la liaison a pu mourir sans rien dire.
function retour(): void {
  if (stopped || cachee()) return;
  if (net.online) recu = performance.now() - DELAIS.silence + 3000;   // trois secondes pour donner signe de vie
  else if (everConnected) { limite = performance.now() + DELAIS.retour; attempts = 0; if (!ws) open(); }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', retour);
/** Chaque seconde : plus rien du serveur depuis DELAIS.silence, la liaison est morte. Un tour en retard (page chargée) ne juge pas. */
let tour = 0;
function surveiller(): void {
  const now = performance.now(), retard = now - tour > 3000; tour = now;
  if (!retard && net.online && !cachee() && now - recu > DELAIS.silence) couper();
}

/** Où est le serveur de cette page ? Elle-même sur la machine ou le réseau privé ; SERVEUR_PUBLIC pour la page GitHub Pages ;
 *  ailleurs (artefact, qui bloque WebSocket ; autre site) : nulle part. */
export function adresseServeur(protocole: string, hote: string, port: string): string | null {
  if (protocole !== 'http:' && protocole !== 'https:') return null;
  if (hote === PAGE_HOTE) return `wss://${SERVEUR_PUBLIC}/ws`;
  return hoteLocal(hote) ? (protocole === 'https:' ? 'wss://' : 'ws://') + port + '/ws' : null;
}
/** Un serveur de jeu peut-il répondre à cette page (T131) ? Sinon SE CONNECTER reste grisé. Un fichier local ne vaut que pour les
 *  scripts d'essai : aucune connexion n'en part. */
export const serveurPossible = (protocole: string, hote: string) => protocole === 'file:' || adresseServeur(protocole, hote, hote) !== null;
/** Temps laissé à la première connexion. */
export const patience = (hote: string) => (hote === PAGE_HOTE ? DELAIS.rejoindre : DELAIS.local);
/** La même machine en HTTP (leaderboard, T706), ou null là où aucun serveur ne répond. */
export const apiServeur = (protocole: string, hote: string, hoteAvecPort: string): string | null =>
  adresseServeur(protocole, hote, hoteAvecPort)?.replace(/^ws/, 'http').replace(/\/ws$/, '') ?? null;

// Connexion demandée par le joueur (SE CONNECTER). `failed` est appelé une fois, de façon asynchrone, si aucun serveur ne répond ou
// s'il refuse.
export function connect(getHello: () => object, failed?: (r?: Refus) => void): void {
  disconnect(); stopped = false; everConnected = false; attempts = 0; limite = 0; jeton = ''; hello = getHello; onFail = failed ?? null;
  const adresse = adresseServeur(location.protocol, location.hostname, location.host);
  if (!adresse) { setTimeout(fail, 0); return; }
  url = adresse; tour = performance.now(); veille = window.setInterval(surveiller, 1000);
  open();
}
/** Après un renvoi pour immobilité : le joueur revient d'un geste, avec les mêmes essais qu'après une coupure. */
export function revenir(): void {
  if (!stopped || !hello || !url) return;
  stopped = false; everConnected = true; attempts = 0; jeton = ''; limite = performance.now() + DELAIS.retour;
  tour = performance.now(); veille = window.setInterval(surveiller, 1000);
  open();
}
// Abandon (solo après un échec, retour à l'accueil) : la connexion en cours est fermée et plus aucun essai n'est fait.
export function disconnect(): void {
  stopped = true; onFail = null; clearTimeout(retry); clearTimeout(essai); clearInterval(veille); const s = ws; ws = null;   // l'essai en attente est annulé : il ne doit pas rouvrir une connexion après un nouveau connect()
  if (s) { try { s.close(); } catch { /* ignoré */ } }
  if (net.online) { net.online = false; net.aiS = null; net.aiG = null; net.it = -1; buffers.clear(); net.onChange(); }
}

function tx(o: object): void { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
export const sendGrimpe = (m: object) => tx(m);
export const sendState = (o: object) => tx({ t: 'st', ...o });
/** « Je suis là » : un toucher récent, quand la position annoncée est figée (`jeu/presence.ts`). */
export const sendIci = () => tx({ t: 'ici' });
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
export const sendRixe = (i: number, j: number, s: number, x: number, y: number, u: number, v: number) => tx({ t: 'rixe', i, j, s, x: +x.toFixed(2), y: +y.toFixed(2), u: +u.toFixed(2), v: +v.toFixed(2) });
// T1254 : l'hiver de la Butte n'existe que sur ce téléphone ; ce que j'y fais aux promeneurs ne part pas chez les autres
let npcMuet = false; export const setNpcMuet = (on: boolean): void => { npcMuet = on; };
export const sendNpc = (i: number, k: number, c: number, r: number, x: number, y: number, h: number) => npcMuet ? undefined : tx({ t: 'npc', i, k, c, r, x: +x.toFixed(2), y: +y.toFixed(2), h: +h.toFixed(2) });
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
export const sendGp = (o: object) => tx(o);
export const sendAs = (o: object) => tx(o);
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
  const dt = Math.max(0, Math.min(250, nowMs - echantillon));
  echantillon = nowMs;
  for (const q of buffers.values()) {
    const b = q.b;
    if (!b.length) continue;
    const cible = retard(q.periode);
    q.retard = cible > q.retard ? Math.min(cible, q.retard + dt * RETARD_MONTE) : Math.max(cible, q.retard - dt * RETARD_DESCEND);
    const t = nowMs - q.retard;
    let i = b.length - 1; while (i > 0 && b[i].at > t) i--;
    const a = b[i], c = b[Math.min(i + 1, b.length - 1)], r = q.vu;
    const k = c.at > a.at ? Math.max(0, Math.min(1.25, (t - a.at) / (c.at - a.at))) : 0, k1 = Math.min(1, k);
    const jump = hypot(c.x - a.x, c.y - a.y) > 12;   // montée / sortie de voiture : pas d'interpolation
    r.m = c.m; r.car = c.car; r.steer = c.steer; r.cvx = c.cvx; r.cvy = c.cvy; r.bh = c.bh;
    r.cz = jump ? c.cz : a.cz + (c.cz - a.cz) * k1; r.cp = jump || c.m !== 1 ? c.cp : lerpAngle(a.cp, c.cp, k1);   // à pied : l'étape sur l'Arc (ETAPE_ARC), jamais mélangée
    r.tilt = a.tilt + (c.tilt - a.tilt) * k1; r.z = a.z + (c.z - a.z) * k1; r.fy = a.fy + (c.fy - a.fy) * k1;
    r.vx = !jump && c.at > a.at ? (c.x - a.x) / (c.at - a.at) * 1000 : 0; r.vy = !jump && c.at > a.at ? (c.y - a.y) / (c.at - a.at) * 1000 : 0;
    r.x = jump ? c.x : a.x + (c.x - a.x) * k; r.y = jump ? c.y : a.y + (c.y - a.y) * k; r.h = jump ? c.h : lerpAngle(a.h, c.h, k);
    out.push(r);
  }
  return out;
}
