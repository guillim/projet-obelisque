// Les limites d'un serveur seul sur internet (T156) : origine, adresses, débit, silence, immobilité. Sans état de jeu.
import { hoteLocal, PAGE_HOTE } from '../shared/proto';

const n = (nom: string, defaut: number) => Number(process.env[nom] ?? defaut);
export const LIMITES = {
  // salles de MAX_PLAYERS ; joueurs en tout ; connexions ouvertes en tout, `hello` dit ou non
  salles: n('LIMITE_SALLES', 3), joueurs: n('LIMITE_JOUEURS', 24), prises: 64,
  // par adresse : quatre amis sur un même Wi-Fi, ou les clients d'un opérateur mobile derrière une adresse partagée
  parAdresse: n('LIMITE_PAR_ADRESSE', 16),
  // ms : sans `hello` ; sans aucun message ; sans avoir bougé ni agi
  bonjourMs: 10_000, muetMs: n('MUET_MS', 60_000), absentMs: n('ABSENT_MS', 600_000),
  // débit : une rafale (ce qui s'accumule pendant une coupure de 10 s à 15 états par seconde), puis tant par seconde ; au-delà de
  // `exces` messages perdus sans que le seau se remplisse, la connexion est fermée
  rafale: 200, parS: 50, exces: 600,
};

/** Une page a le droit de se connecter : la page publique, ou une page servie par la machine ou le réseau privé. Sans en-tête Origin :
 *  pas un navigateur (bots.mjs, tests), qui pourrait de toute façon l'écrire à sa guise. */
export function origineAdmise(origine: string | undefined): boolean {
  if (!origine) return true;
  try {
    const u = new URL(origine);
    return (u.protocol === 'https:' && u.hostname === PAGE_HOTE) || ((u.protocol === 'http:' || u.protocol === 'https:') && hoteLocal(u.hostname));
  } catch { return false; }
}

/** L'adresse du téléphone, pour compter ses connexions (jamais écrite nulle part). Derrière le relais de Render, elle est dans ses
 *  en-têtes ; en direct, ils ne valent rien. */
export function adresse(entetes: Record<string, string | string[] | undefined>, directe: string | undefined, relais: boolean): string {
  const h = (k: string) => String(entetes[k] ?? '').split(',')[0].trim();
  return (relais && (h('cf-connecting-ip') || h('true-client-ip') || h('x-forwarded-for'))) || directe || '?';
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
