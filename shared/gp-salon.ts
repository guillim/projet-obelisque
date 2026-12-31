// Le Grand Prix à plusieurs (T764) : ce que les téléphones et le serveur se disent. Un salon d'attente (le premier entré décide du
// départ, à huit il se donne seul), puis une course de huit places : les humains d'abord, des concurrents automatiques ensuite. Chaque
// téléphone fait autorité sur sa voiture ; un seul (`ia`) conduit les concurrents automatiques, et le serveur en change s'il se tait.
//
// Client → serveur, { t:'gp', a, … } :
//   entre   je suis dans la cabine, j'attends           sort    je quitte le salon ou la course
//   lance   départ à n (le premier du salon seulement)  pret    mes lieux du circuit sont là
//   la      je suis là, je garde la main (le premier du salon, au toucher de l'écran)
//   heure   { c } mon horloge, pour connaître la sienne  revient { n, k } après une coupure, ma place dans la course n
//   v       { v: [ligne…] } mes voitures (`LIGNE`), SEND_HZ fois par seconde
//   choc    { s, d, x, y } ma voiture d a touché la voiture s : ce que s en reçoit (m/s)
//   fin     { s, f } la voiture s a fini en f secondes
// Serveur → client, { t:'gp', e, … } :
//   salon   { l: [[id, nom]…], r? } le premier décide ; r : ms avant que la main passe au suivant s'il ne fait rien ; liste vide :
//           le serveur m'en a sorti (muet), j'y reviens
//   heure   { c, s }     choc (relais)
//   course  { n, s, k, l: [place…], ia, d, cl? } tout l'état d'une course, renvoyé à chaque changement : ma place s et son secret k,
//           l'instant d du vert (horloge du serveur, 0 : pas encore), le classement cl quand elle est finie
//   perdue  la course demandée par `revient` n'existe plus
// et la trame binaire des voitures des autres (`ecritTrame`), aux seuls pilotes de la course.

/** Annoncé dans `welcome` (champ `gp`) : sans lui (serveur d'avant), la page court seule. */
export const GP_PROTO = 1;
/** Voitures en course (shared/gp.ts, PILOTES) ; humains qu'il faut pour partir à plusieurs. */
export const SIEGES = 8, HUMAINS_MIN = 2;
/** ms : temps laissé aux lieux du circuit avant de partir sans les retardataires ; du signal au vert (le décompte et une marge pour le réseau). */
export const PREPA_MS = 25_000, AVANCE_MS = 7_500;
/** ms : silence qui fait perdre sa place dans le salon ; silence de qui conduit les concurrents avant d'en changer. */
export const SALON_MUET_MS = 8_000, RELEVE_MS = 1_500;
/** ms : à deux ou plus, le premier du salon qui ne fait aucun geste laisse la main au suivant (il passe en dernier). */
export const MAIN_MS = 45_000;
/** ms : place gardée après une coupure ; du premier humain arrivé à la clôture ; la course relayée après sa clôture ; sa durée au plus. */
export const RETOUR_MS = 120_000, CLOTURE_MS = 60_000, RESTE_MS = 60_000, COURSE_MAX_MS = 900_000;
/** m : au-delà, deux voitures ne se sont pas touchées (leurs dernières positions connues datent d'instants différents) ; ce qui peut
 *  manquer aux mètres courus d'une voiture annoncée arrivée. */
export const CHOC_M = 80, FIN_M = 500;
/** Une course plus courte est refusée (s) : les trois tours, volet ouvert et à fond de bout en bout, en prennent davantage. */
export const TEMPS_MIN_S = 150;

/** Une place de la course : [id du joueur (−1 : concurrent automatique), nom, 1 s'il a quitté la course, temps à l'arrivée (s, 0 : aucun)]. */
export type Place = [id: number, nom: string, parti: number, fin: number];
export interface EtatCourse { n: number; s: number; k: string; l: Place[]; ia: number; d: number; cl?: number[] }

/** Rang de grille de la place s quand n humains courent : les concurrents devant, puis les humains dans l'ordre du salon. */
export const rangDe = (s: number, n: number): number => s < n ? SIEGES - n + s : s - n;
/** L'ordre final : les arrivés par leur temps, puis les autres par mètres courus, ceux qui ont quitté la course en dernier. */
export function classer(l: readonly Place[], couru: ArrayLike<number>): number[] {
  const cle = (s: number): number => l[s][3] > 0 ? 0 : l[s][2] ? 2 : 1;
  return l.map((_, s) => s).sort((a, b) => cle(a) - cle(b) || (cle(a) === 0 ? l[a][3] - l[b][3] : couru[b] - couru[a]) || a - b);
}

// --- Une voiture, en entiers : place, ms depuis le vert (modulo 65 536), x, y, cap, vx, vy, lacet, braquage, mètres courus, volet ---
export const LIGNE = 11, OCTETS = 17, TRAME = 3;
const MIN = [0, 0, -32768, -32768, 0, -24576, -24576, -127, -127, 0, 0], MAX = [SIEGES - 1, 65535, 32767, 32767, 65535, 24576, 24576, 127, 127, 65535, 1];
/** Le circuit tient dans ±1 024 m de ce x, au trente-deuxième de mètre ; mètres courus par quarts, depuis `RECUL` m derrière la ligne. */
const CENTRE_X = -1350, M = 32, V = 256, W = 32, B = 100, C = 4, RECUL = 2000, TOUR = 2 * Math.PI;
export interface Vue { t: number; x: number; y: number; h: number; vx: number; vy: number; w: number; steer: number; couru: number; volet: number }
const borne = (v: number, i: number): number => Math.max(MIN[i], Math.min(MAX[i], Math.round(v)));
export function code(s: number, v: Vue): number[] {
  return [s, Math.round(v.t * 1000) & 65535, borne((v.x - CENTRE_X) * M, 2), borne(v.y * M, 3), Math.round((v.h / TOUR - Math.floor(v.h / TOUR)) * 65536) & 65535,
    borne(v.vx * V, 5), borne(v.vy * V, 6), borne(v.w * W, 7), borne(v.steer * B, 8), borne((v.couru + RECUL) * C, 9), v.volet];
}
/** Ce que le serveur accepte : des entiers dans leurs bornes. */
export const ligneValide = (l: unknown): l is number[] => Array.isArray(l) && l.length === LIGNE && l.every((v, i) => Number.isInteger(v) && v >= MIN[i] && v <= MAX[i]);
export const metres = (l: readonly number[]): number => l[9] / C - RECUL;
/** Distance entre deux lignes (m). */
export const ecartLignes = (a: readonly number[], b: readonly number[]): number => Math.sqrt((a[2] - b[2]) ** 2 + (a[3] - b[3]) ** 2) / M;

export function ecritTrame(lignes: readonly (readonly number[])[]): Uint8Array {
  const t = new Uint8Array(1 + lignes.length * OCTETS), d = new DataView(t.buffer); t[0] = TRAME;
  for (let k = 0; k < lignes.length; k++) {
    const l = lignes[k], o = 1 + k * OCTETS;
    d.setUint8(o, l[0] | l[10] << 3); d.setUint16(o + 1, l[1]); d.setInt16(o + 3, l[2]); d.setInt16(o + 5, l[3]); d.setUint16(o + 7, l[4]);
    d.setInt16(o + 9, l[5]); d.setInt16(o + 11, l[6]); d.setInt8(o + 13, l[7]); d.setInt8(o + 14, l[8]); d.setUint16(o + 15, l[9]);
  }
  return t;
}
/** Lit une trame ; `maintenant` : secondes depuis le vert ici, qui rend son tour au compteur de ms. Rend faux si elle est mal formée. */
export function litTrame(t: Uint8Array, maintenant: number, recu: (s: number, v: Vue) => void): boolean {
  if (t[0] !== TRAME || (t.length - 1) % OCTETS) return false;
  const d = new DataView(t.buffer, t.byteOffset, t.byteLength), ici = Math.round(maintenant * 1000);
  for (let o = 1; o < t.length; o += OCTETS) {
    const q = d.getUint8(o), retard = ((ici - d.getUint16(o + 1)) << 16) >> 16;
    recu(q & 7, { t: (ici - retard) / 1000, x: d.getInt16(o + 3) / M + CENTRE_X, y: d.getInt16(o + 5) / M, h: d.getUint16(o + 7) / 65536 * TOUR, vx: d.getInt16(o + 9) / V, vy: d.getInt16(o + 11) / V, w: d.getInt8(o + 13) / W, steer: d.getInt8(o + 14) / B, couru: d.getUint16(o + 15) / C - RECUL, volet: q >> 3 & 1 });
  }
  return true;
}

/** L'heure du serveur, d'après des allers-retours : on garde celui des huit derniers qui a duré le moins, le moins faussé par le réseau. */
export class Horloge {
  private rtt = new Float64Array(8).fill(Infinity); private dec = new Float64Array(8); private i = 0; private ecart = 0;
  connue = false;
  ajoute(envoi: number, serveur: number, recu: number): void {
    this.rtt[this.i] = recu - envoi; this.dec[this.i] = serveur - (envoi + recu) / 2; this.i = (this.i + 1) % 8; this.connue = true;
    let m = 0; for (let k = 1; k < 8; k++) if (this.rtt[k] < this.rtt[m]) m = k;
    this.ecart = this.dec[m];
  }
  heure(ici: number): number { return ici + this.ecart; }
}
