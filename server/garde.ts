// Les limites d'un serveur seul sur internet (T156) : origine, adresses, débit, silence, immobilité. Sans état de jeu.
import type { Server } from 'node:http';
import { isIPv6, type Socket } from 'node:net';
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
  // octets sur 24 h sortis par le seul Assaut en ligne : plus d'entrée, puis salles fermées
  assautPlein: n('ASSAUT_PLEIN', 100e6), assautCoupe: n('ASSAUT_COUPE', 200e6),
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

/** Ce qu'on compte pour une adresse (records, T727) : en IPv6 le réseau /64, qu'un abonné possède entier ; une IPv4 écrite en IPv6
 *  (`::ffff:…`) comme l'IPv4 ; le reste tel quel. */
export function reseauDe(ip: string): string {
  const nu = ip.trim().toLowerCase().replace(/%.*$/, '');
  if (!isIPv6(nu)) return nu;
  // la fin en notation IPv4 devient deux groupes, puis `::` est déplié
  const plat = nu.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, a, b, c, d) => (+a * 256 + +b).toString(16) + ':' + (+c * 256 + +d).toString(16));
  const [g, d] = plat.split('::').map(m => (m ? m.split(':') : [])), droite = d ?? [];
  const h = [...g, ...Array<string>(8 - g.length - droite.length).fill('0'), ...droite].map(x => parseInt(x, 16));
  if (h.slice(0, 5).every(x => x === 0) && h[5] === 0xffff) return [h[6] >> 8, h[6] & 255, h[7] >> 8, h[7] & 255].join('.');
  return h.slice(0, 4).map(x => x.toString(16)).join(':') + '::/64';
}

/** Écritures en base par adresse sur 24 h glissantes (T727), en mémoire seulement. Aucun plafond global. */
export const QUOTA = { ecritures: 100, ms: 86_400_000, adresses: 10_000 };
export interface Quota { libre(qui: string, now: number): boolean; compter(qui: string, now: number): void; taille(): number }
/** Seule une écriture faite prend une place. À `max` adresses, la moins chargée cède la sienne : un afflux ne remet pas à zéro celle qui a beaucoup écrit. */
export function quotaEcritures(max = QUOTA.adresses): Quota {
  const vus = new Map<string, number[]>();
  const recents = (l: number[], now: number) => l.filter(t => t > now - QUOTA.ms);
  return {
    libre: (qui, now) => recents(vus.get(qui) ?? [], now).length < QUOTA.ecritures,
    compter(qui, now) {
      if (!vus.has(qui) && vus.size >= max) {
        let moins = '', n = Infinity;
        for (const [k, l] of vus) { const r = recents(l, now); if (!r.length) vus.delete(k); else if (r.length < n) { n = r.length; moins = k; } }
        if (vus.size >= max) vus.delete(moins);
      }
      vus.set(qui, [...recents(vus.get(qui) ?? [], now), now]);
    },
    taille: () => vus.size,
  };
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

/** L'Assaut en ligne (T1435) ne doit jamais faire couper Paris : il a son plafond, et cède aussi quand le relais approche du sien.
 *  0 : libre ; 1 : plus personne n'entre, les parties en cours finissent ; 2 : les salles ferment. */
export function traficAssaut(mode: number, relais: number): number {
  if (mode > LIMITES.assautCoupe || relais > LIMITES.plein - 50e6) return 2;
  return mode > LIMITES.assautPlein || relais > LIMITES.plein - 150e6 ? 1 : 0;
}

// Messages que seul un joueur présent envoie : ils comptent comme un mouvement (`st`, lui, part tout seul)
export const ACTES = new Set(['claim', 'claimAi', 'release', 'hug', 'punch', 'kick', 'take', 'choke', 'bal', 'emote', 'grimpe', 'batte', 'coup',
  // toucher son écran là où la position annoncée est figée (Assaut, courses à plusieurs), `jeu/presence.ts`
  'ici']);
// m : au-delà, il a bougé (un promeneur qui bouscule un téléphone oublié ne le pousse pas si loin d'un coup)
export const BOUGE_M = 3;
