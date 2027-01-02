// Les connexions (T156) : qui entre (origine, adresse, protocole, place), à quel débit, qui sort (muet, immobile), et l'arrêt propre.
// L'état du jeu reste dans index.ts, qui fournit `Jeu`.
import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTO } from '../shared/proto';
import { adresse, compteurTrafic, debit, LIMITES, origineAdmise, type Seau } from './garde';

/** Ce que les prises savent d'un joueur : son dernier message et la dernière fois qu'il a bougé ou agi (ms). */
export interface Present { vu: number; actif: number }
export interface Jeu<J extends Present> {
  /** Un joueur de plus (après `hello`) ; rien s'il n'y a plus de place. */
  entre(ws: WebSocket): J | undefined;
  /** Le joueur dont c'est le jeton, rebranché sur cette connexion (retour après une coupure) ; rien si le jeton est inconnu. */
  reprend(ws: WebSocket, jeton: unknown): J | undefined;
  message(j: J, msg: Record<string, unknown>): void;
  quitte(j: J): void;
  /** T706 : un nouveau venu qui demande le pseudo réservé d'un autre. */
  pseudoPris(msg: Record<string, unknown>): boolean;
}

// Une connexion : sans joueur tant qu'elle n'a pas dit `hello`
interface Prise<J> { ws: WebSocket; depuis: number; seau: Seau; ip?: string; j?: J; parti?: boolean }

export function ouvrirPrises<J extends Present>(server: Server, jeu: Jeu<J>): { arreter(): void; sortis(): number } {
  const prises = new Set<Prise<J>>(), parAdresse = new Map<string, number>(), sortis = compteurTrafic(server), surRender = !!process.env.RENDER;
  // `ws` répond 400 à une offre de compression qu'il ne peut pas tenir (fenêtre du serveur réduite) : aucun navigateur n'est refusé
  // pour son offre, elle est alors ignorée et la liaison n'est pas compressée
  server.prependListener('upgrade', req => { if (/server_max_window_bits/.test(req.headers['sec-websocket-extensions'] ?? '')) delete req.headers['sec-websocket-extensions']; });
  // Compressé avec la mémoire d'un message à l'autre : ce qui n'a pas bougé ne coûte presque rien. Fenêtre et mémoire réduites (512 Mo).
  const wss = new WebSocketServer({
    server, path: '/ws', maxPayload: 4096,
    perMessageDeflate: { serverMaxWindowBits: 12, zlibDeflateOptions: { level: 3, memLevel: 5 }, threshold: 64 },
    verifyClient: (info: { origin: string; req: IncomingMessage }, fin: (ok: boolean, code?: number) => void) => {
      const ip = adresse(info.req.headers, info.req.socket.remoteAddress, surRender);
      if (!origineAdmise(info.origin, surRender)) fin(false, 403);
      else if (ip !== undefined && (parAdresse.get(ip) ?? 0) >= LIMITES.prisesParAdresse) fin(false, 429);
      else if (prises.size >= LIMITES.prises) fin(false, 503); else fin(true);
    },
  });

  const sorti = (c: Prise<J>) => { if (c.j && !c.parti) jeu.quitte(c.j); c.parti = true; };
  /** Refus ou renvoi : la raison, puis on ferme. */
  function refuse(c: Prise<J>, why: 'version' | 'complet' | 'muet' | 'absent' | 'quota' | 'pseudo'): void {
    if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ t: 'non', why, v: PROTO }));
    sorti(c);
    c.ws.close(4000, why);
    // un téléphone disparu ne répond pas à la fermeture
    setTimeout(() => c.ws.terminate(), 2000).unref();
  }

  /** Le premier message : un retour (jeton connu) reprend sa place, sinon il faut qu'il en reste une. */
  function bonjour(c: Prise<J>, msg: Record<string, unknown>): void {
    if (msg.v !== PROTO) { refuse(c, 'version'); return; }
    const octets = sortis();
    if (octets > LIMITES.coupe) { refuse(c, 'quota'); return; }
    let j = jeu.reprend(c.ws, msg.jeton);
    if (j) {
      // le fantôme part aussitôt, sans que son joueur quitte la partie
      for (const o of prises) if (o.j === j) { o.j = undefined; o.parti = true; o.ws.terminate(); }
    } else {
      if (octets > LIMITES.plein) { refuse(c, 'quota'); return; }
      if (jeu.pseudoPris(msg)) { refuse(c, 'pseudo'); return; }
      // par adresse, ce sont les joueurs entrés qui comptent, pas les connexions qui attendent leur tour
      j = c.ip !== undefined && [...prises].filter(o => o.j && o.ip === c.ip).length >= LIMITES.parAdresse ? undefined : jeu.entre(c.ws);
      if (!j) { refuse(c, 'complet'); return; }
    }
    c.j = j;
    jeu.message(j, msg);
  }

  let signale = false;
  wss.on('connection', (ws, req) => {
    const ip = adresse(req.headers, req.socket.remoteAddress, surRender), now = Date.now();
    const c: Prise<J> = { ws, ip, depuis: now, seau: { jetons: LIMITES.rafale, t: now, perdus: 0 } };
    const n = ip === undefined ? 0 : (parAdresse.get(ip) ?? 0) + 1;
    prises.add(c); if (ip !== undefined) parAdresse.set(ip, n);
    ws.on('close', () => {
      sorti(c); prises.delete(c);
      if (ip === undefined) return;
      const reste = (parAdresse.get(ip) ?? 1) - 1;
      if (reste > 0) parAdresse.set(ip, reste); else parAdresse.delete(ip);
    });
    ws.on('error', () => ws.close());
    // la place par adresse se juge au `hello` (un retour n'en prend pas de nouvelle) ; ses connexions sont bornées à l'entrée
    ws.on('message', d => {
      const t = Date.now();
      if (ws.readyState !== 1 || c.parti) return;
      if (!debit(c.seau, t)) { if (c.seau.perdus > LIMITES.exces) ws.close(1008, 'debit'); return; }
      if (c.j) c.j.vu = t;
      // un message mal formé ne doit ni arrêter le serveur ni finir dans les journaux
      try {
        const raw = d.toString();
        if (raw.length > 2000) return;
        const msg = JSON.parse(raw) as Record<string, unknown> | null;
        if (!msg || typeof msg !== 'object') return;
        if (c.j) jeu.message(c.j, msg);
        else if (msg.t === 'hello') bonjour(c, msg);
      } catch (e) { if (!signale) { signale = true; console.error('message refusé :', (e as Error).name); } }
    });
  });

  // Sans `hello`, muet ou immobile : dehors
  setInterval(() => {
    const now = Date.now(), coupe = sortis() > LIMITES.coupe;
    for (const c of prises) {
      if (c.parti || c.ws.readyState !== 1) continue;
      if (!c.j) { if (now - c.depuis > LIMITES.bonjourMs) c.ws.terminate(); }
      else if (coupe) refuse(c, 'quota');
      else if (now - c.j.vu > LIMITES.muetMs) refuse(c, 'muet');
      else if (now - c.j.actif > LIMITES.absentMs) refuse(c, 'absent');
    }
  }, 500).unref();

  return {
    sortis,
    // Render redémarre quand il veut (SIGTERM, puis 30 s) : les téléphones sont prévenus, fermés proprement, et reviendront
    arreter(): void {
      for (const c of prises) { if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ t: 'bye' })); c.ws.close(1001, 'arret'); }
    },
  };
}
