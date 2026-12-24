// Les connexions (T156) : qui entre (origine, adresse, protocole, place), à quel débit, qui sort (muet, immobile), et l'arrêt propre.
// L'état du jeu reste dans index.ts, qui fournit `Jeu`.
import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTO } from '../shared/proto';
import { adresse, debit, LIMITES, origineAdmise, type Seau } from './garde';

/** Ce que les prises savent d'un joueur : son dernier message et la dernière fois qu'il a bougé ou agi (ms). */
export interface Present { vu: number; actif: number }
export interface Jeu<J extends Present> {
  /** Un joueur de plus (après `hello`) ; rien s'il n'y a plus de place. */
  entre(ws: WebSocket): J | undefined;
  message(j: J, msg: Record<string, unknown>): void;
  quitte(j: J): void;
}

// Une connexion : sans joueur tant qu'elle n'a pas dit `hello`
interface Prise<J> { ws: WebSocket; depuis: number; seau: Seau; j?: J; parti?: boolean }

export function ouvrirPrises<J extends Present>(server: Server, jeu: Jeu<J>): { arreter(): void } {
  const prises = new Set<Prise<J>>(), parAdresse = new Map<string, number>();
  // Compressé avec la mémoire d'un message à l'autre : ce qui n'a pas bougé ne coûte presque rien. Fenêtre et mémoire réduites (512 Mo).
  const wss = new WebSocketServer({
    server, path: '/ws', maxPayload: 4096,
    perMessageDeflate: { serverMaxWindowBits: 12, clientMaxWindowBits: 10, zlibDeflateOptions: { level: 3, memLevel: 5 }, threshold: 64 },
    verifyClient: (info: { origin: string }, fin: (ok: boolean, code?: number) => void) => {
      if (!origineAdmise(info.origin)) fin(false, 403); else if (prises.size >= LIMITES.prises) fin(false, 503); else fin(true);
    },
  });

  const sorti = (c: Prise<J>) => { if (c.j && !c.parti) jeu.quitte(c.j); c.parti = true; };
  /** Refus ou renvoi : la raison, puis on ferme. */
  function refuse(c: Prise<J>, why: 'version' | 'complet' | 'muet' | 'absent'): void {
    if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ t: 'non', why, v: PROTO }));
    sorti(c);
    c.ws.close(4000, why);
    // un téléphone disparu ne répond pas à la fermeture
    setTimeout(() => c.ws.terminate(), 2000).unref();
  }

  let signale = false;
  wss.on('connection', (ws, req) => {
    const ip = adresse(req.headers, req.socket.remoteAddress, !!process.env.RENDER), now = Date.now();
    const c: Prise<J> = { ws, depuis: now, seau: { jetons: LIMITES.rafale, t: now, perdus: 0 } };
    const n = (parAdresse.get(ip) ?? 0) + 1;
    prises.add(c); parAdresse.set(ip, n);
    ws.on('close', () => {
      sorti(c); prises.delete(c);
      const reste = (parAdresse.get(ip) ?? 1) - 1;
      if (reste > 0) parAdresse.set(ip, reste); else parAdresse.delete(ip);
    });
    ws.on('error', () => ws.close());
    if (n > LIMITES.parAdresse) { refuse(c, 'complet'); return; }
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
        else if (msg.t === 'hello') {
          if (msg.v !== PROTO) { refuse(c, 'version'); return; }
          c.j = jeu.entre(ws);
          if (c.j) jeu.message(c.j, msg); else refuse(c, 'complet');
        }
      } catch (e) { if (!signale) { signale = true; console.error('message refusé :', (e as Error).name); } }
    });
  });

  // Sans `hello`, muet ou immobile : dehors
  setInterval(() => {
    const now = Date.now();
    for (const c of prises) {
      if (c.parti || c.ws.readyState !== 1) continue;
      if (!c.j) { if (now - c.depuis > LIMITES.bonjourMs) c.ws.terminate(); }
      else if (now - c.j.vu > LIMITES.muetMs) refuse(c, 'muet');
      else if (now - c.j.actif > LIMITES.absentMs) refuse(c, 'absent');
    }
  }, 500).unref();

  return {
    // Render redémarre quand il veut (SIGTERM, puis 30 s) : les téléphones sont prévenus, fermés proprement, et reviendront
    arreter(): void {
      for (const c of prises) { if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ t: 'bye' })); c.ws.close(1001, 'arret'); }
    },
  };
}
