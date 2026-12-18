// Émoticônes (T23) : on communique par émoji au-dessus de la tête, jamais par texte libre (pas de modération à faire).
// Huit émoji fixes, désignés par leur rang ; le serveur vérifie le rang et limite la cadence. Mêmes règles pour tout le monde :
// joueurs, mannequin et promeneurs affichent leurs émoji de la même façon ; les personnages non joueurs répondent parfois.
// Déterministe, sans rendu (client et serveur).

export const EMOTES = ['bonjour', 'cœur', 'rire', 'pouce', 'surprise', 'colère', 'tristesse', 'danse'] as const;
export const E_HELLO = 0, E_HEART = 1, E_LAUGH = 2, E_THUMB = 3, E_SURPRISE = 4, E_ANGRY = 5, E_SAD = 6, E_DANCE = 7;
export const EMOTE_N = EMOTES.length;
export const EMOTE_MS = 3000;            // durée d'affichage au-dessus de la tête
export const EMOTE_GAP_MS = 1000;        // au plus un émoji par seconde et par personne (client et serveur)

// Rang d'émoji valable : entier de 0 à EMOTE_N - 1 ; sinon -1.
export function emoteId(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < EMOTE_N ? v : -1;
}

// Limite de cadence : `last` est l'heure (ms) du dernier émoji accepté pour cette personne. Renvoie true et met à jour si accepté.
export function emoteAllowed(s: { last: number }, now: number): boolean {
  if (now - s.last < EMOTE_GAP_MS) return false;
  s.last = now; return true;
}

// Réponses des personnages non joueurs (mannequin, promeneurs) : légères, tirées au sort.
//  - câliné : un cœur (toujours) ;  frappé : colère (souvent) ;  plaqué : tristesse ou colère ;
//  - quelqu'un fait un émoji près de lui (moins de EMOTE_NEAR m) : il répond parfois (rire, cœur, pouce, bonjour, ou il imite).
export const EV_HUGGED = 0, EV_PUNCHED = 1, EV_TAKEN = 2, EV_SAW = 3;
export const EMOTE_NEAR = 6;
export const P_ANSWER = 0.35;            // chance de répondre à un émoji vu de près
export function npcEmote(ev: number, rnd: () => number, seen = -1): number {
  if (ev === EV_HUGGED) return E_HEART;
  if (ev === EV_PUNCHED) return rnd() < 0.6 ? E_ANGRY : -1;
  if (ev === EV_TAKEN) return rnd() < 0.5 ? E_SAD : E_ANGRY;
  if (ev === EV_SAW) {
    if (rnd() >= P_ANSWER) return -1;
    if (seen === E_ANGRY || seen === E_SAD) return E_SURPRISE;
    if (seen === E_HELLO || seen === E_HEART || seen === E_DANCE) return seen;   // il imite
    return rnd() < 0.5 ? E_LAUGH : E_THUMB;
  }
  return -1;
}
