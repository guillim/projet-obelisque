// Les limites d'un serveur seul sur internet (T156) : origine, adresses, débit, silence, immobilité. Sans état de jeu.
import type { Server } from 'node:http';
import type { Socket } from 'node:net';
import { hoteLocal, MAX_PLAYERS, PAGE_HOTE } from '../shared/proto';

const n = (nom: string, defaut: number) => Number(process.env[nom] ?? defaut);
const places = n('LIMITE_JOUEURS', MAX_PLAYERS);
export const LIMITES = {
  // joueurs en tout (une seule salle, T180) ; connexions ouvertes en tout, `hello` dit ou non
  // jamais plus de MAX_PLAYERS (les points d'apparition), réglage illisible compris
  joueurs: Number.isFinite(places) ? Math.min(places, MAX_PLAYERS) : MAX_PLAYERS, prises: 128,
  // par adresse : tous les joueurs peuvent être sur un même Wi-Fi ou derrière l'adresse partagée d'un opérateur mobile ; les
  // connexions d'une adresse restent bornées, il en reste toujours autant qu'il y a de places aux autres
  parAdresse: n('LIMITE_PAR_ADRESSE', MAX_PLAYERS), prisesParAdresse: n('LIMITE_PRISES_PAR_ADRESSE', 72),
  // ms : sans `hello` ; sans aucun message ; sans avoir bougé ni agi
  bonjourMs: 10_000, muetMs: n('MUET_MS', 60_000), absentMs: n('ABSENT_MS', 600_000),
  // débit : une rafale (ce qui s'accumule pendant une coupure de 10 s à 15 états par seconde), puis tant par seconde ; au-delà de
  // `exces` messages perdus sans que le seau se remplisse, la connexion est fermée
  rafale: 200, parS: 50, exces: 600,
  // octets : une prise qui ne lit plus est fermée au-delà de ce qui l'attend
  tampon: 256 * 1024,
  // octets sortis en 24 h glissantes (5 Go par mois, partagés avec les autres services gratuits du compte) : au-delà de `plein`, plus
  // de nouveaux joueurs ; au-delà de `coupe`, plus personne
  plein: n('TRAFIC_PLEIN', 400e6), coupe: n('TRAFIC_COUPE', 500e6),
};

/** Une page a le droit de se connecter : la page publique, ou une page servie par la machine ou le réseau privé. Sans en-tête Origin :
 *  pas un navigateur (bots.mjs, tests), accepté en local seulement, refusé sur Render. */
export function origineAdmise(origine: string | undefined, surRender: boolean): boolean {
  if (!origine) return !surRender;
  try {
    const u = new URL(origine);
    return (u.protocol === 'https:' && u.hostname === PAGE_HOTE) || ((u.protocol === 'http:' || u.protocol === 'https:') && hoteLocal(u.hostname));
  } catch { return false; }
}

/** L'adresse du téléphone, pour compter ses connexions (jamais écrite nulle part). Sur Render, seul `cf-connecting-ip` compte : le
 *  frontal l'écrit lui-même, par-dessus ce que le client aurait mis (les autres en-têtes, un client peut les allonger). Sans lui,
 *  rien : mieux vaut ne pas compter que compter tout le monde sous l'adresse du relais. En direct, les en-têtes ne valent rien. */
export function adresse(entetes: Record<string, string | string[] | undefined>, directe: string | undefined, surRender: boolean): string | undefined {
  return surRender ? String(entetes['cf-connecting-ip'] ?? '').trim() || undefined : directe;
}

/** Envoi à une prise ; si elle ne lit plus et que ce qui l'attend déborde, elle est fermée. Vers une page compacte (T162), rien
 *  n'est compressé : la mémoire de compression de la prise n'est alors jamais allouée. */
export function envoyer(ws: { readyState: number; bufferedAmount: number; send(s: string | Uint8Array, o: { compress: boolean }): void; terminate(): void }, s: string | Uint8Array, compact = false): void {
  if (ws.readyState !== 1) return;
  if (ws.bufferedAmount > LIMITES.tampon) ws.terminate(); else ws.send(s, { compress: !compact });
}

/** Les octets sortis sur les dernières 24 h (heure par heure), comptés sur les connexions TCP elles-mêmes, donc après compression.
 *  En mémoire seulement : un redémarrage ou un sommeil du serveur repart de zéro. */
export function compteurTrafic(server: Server): () => number {
  const vus = new Map<Socket, number>(), heures = new Map<number, number>(), heure = () => Math.floor(Date.now() / 3_600_000);
  const note = (s: Socket) => { const h = heure(); heures.set(h, (heures.get(h) ?? 0) + s.bytesWritten - (vus.get(s) ?? 0)); vus.set(s, s.bytesWritten); };
  server.on('connection', (s: Socket) => { vus.set(s, 0); s.once('close', () => { note(s); vus.delete(s); }); });
  return () => {
    for (const s of vus.keys()) note(s);
    let total = 0;
    for (const [h, v] of heures) if (h > heure() - 24) total += v; else heures.delete(h);
    return total;
  };
}

/** Au plus `rafale` d'affilée, puis un par `ms`. */
export function cadence(delais: Record<string, number>, quoi: string, now: number, rafale: number, ms: number): boolean {
  const t = Math.max(delais[quoi] ?? 0, now - (rafale - 1) * ms);
  if (t > now) return false;
  delais[quoi] = t + ms;
  return true;
}

export interface Seau { jetons: number; t: number; perdus: number }
/** Faut-il traiter ce message ? Un téléphone honnête reste loin sous la limite (15 états par seconde et quelques gestes). */
export function debit(s: Seau, now: number): boolean {
  s.jetons = Math.min(LIMITES.rafale, s.jetons + Math.max(0, now - s.t) / 1000 * LIMITES.parS);
  s.t = now;
  if (s.jetons >= LIMITES.rafale - 1) s.perdus = 0;
  if (s.jetons < 1) { s.perdus++; return false; }
  s.jetons--;
  return true;
}

// Messages que seul un joueur présent envoie : ils comptent comme un mouvement (`st`, lui, part tout seul)
export const ACTES = new Set(['claim', 'claimAi', 'release', 'hug', 'punch', 'kick', 'take', 'choke', 'bal', 'emote', 'grimpe', 'batte', 'coup']);
// m : au-delà, il a bougé (un promeneur qui bouscule un téléphone oublié ne le pousse pas si loin d'un coup)
export const BOUGE_M = 3;
