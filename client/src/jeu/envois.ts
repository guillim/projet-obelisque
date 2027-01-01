// Les temps qui partent au leaderboard (T706), sans DOM ni jeu : en attente sur le téléphone jusqu'à ce que le serveur les confirme (hors ligne,
// serveur endormi), tableau reçu qui remplace celui du téléphone, pseudo réservé et son code. Le jeu n'attend jamais.
import { cleanName } from '@shared/names';
import { cleNom, entrerait, EPREUVE_PIGEON, EPREUVE_SAUT, IDS, lignes, rang, RECENTES, rangerTout, tableau, type EpreuveRec, type Tableau } from '@shared/records';

export interface Memoire { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface Monde {
  /** Adresse HTTP du serveur, ou null : aucune (artefact, fichier local). */
  api: string | null;
  memoire: Memoire;
  aller: typeof fetch;
  version: string;
  /** Octets tirés au sort, de source cryptographique. */
  alea(n: number): Uint8Array;
  plusTard(f: () => void, ms: number): void;
  /** Un temps attend un pseudo ; `pris` : celui qu'on avait est réservé par un autre téléphone. */
  demander(pris: string | null): void;
  /** Le pseudo vient d'être réservé à ce téléphone : son code, à noter. */
  reserve(nom: string, code: string): void;
  /** Le serveur refuse un temps pour de bon : il ne repartira pas. */
  refuse(): void;
}
interface Attente { s: number; tr: string; v: string }
const VIDE: [string, number][] = [];
const PSEUDO = 'obelisque.name', CLE = 'obelisque.cle', CODE = 'obelisque.code', FILE = 'obelisque.envois', TABLEAU = 'obelisque.leaderboard';
// B1820 : les lettres cyrilliques qui s'écrivent comme une lettre du code, et les chiffres arabes, persans et devanagari
const JUMELLES: Record<string, string> = { А: 'A', В: 'B', Е: 'E', Ѕ: 'S', Ј: 'J', К: 'K', М: 'M', Н: 'H', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X' };
const signe = (c: string): string => { const n = c.charCodeAt(0), zero = [0x660, 0x6f0, 0x966].find(z => n >= z && n < z + 10); return zero === undefined ? JUMELLES[c] ?? c : String(n - zero); };
/** Un code collé (espaces, retour à la ligne, minuscules, tiret d'une autre forme ou absent) tel que le serveur le donne : ABCD-EFGH. Une lettre
 *  ou un chiffre inconnu reste en place : le code n'est alors pas complet, plutôt qu'amputé. */
export function lireCode(s: string): string {
  const c = Array.from(s.normalize('NFKC').toUpperCase(), signe).join('').replace(/[^\p{L}\p{N}]/gu, ''); return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}
/** Huit signes de ceux que le serveur tire (ni O, ni I, ni 0, ni 1) : sinon rien ne part, et aucun essai n'est usé. */
export const codeComplet = (s: string): boolean => /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(lireCode(s));
export const RETOUR_MS = 30_000, RETOUR_MAX_MS = 300_000;

export function creerEnvois(m: Monde) {
  const lire = (k: string): unknown => { try { return JSON.parse(texte(k) ?? 'null') as unknown; } catch { return null; } };
  // ce que le téléphone n'a pas voulu garder (stockage bloqué ou plein) : tenu ici, le temps de la page
  const tenu = new Map<string, string>();
  const texte = (k: string): string | null => { const v = tenu.get(k); if (v !== undefined) return v; try { return m.memoire.getItem(k); } catch { return null; } };
  const ecrire = (k: string, v: string): void => {
    tenu.delete(k); try { m.memoire.setItem(k, v); } catch { /* ignoré */ }
    if (texte(k) !== v) tenu.set(k, v);
  };
  // T706, départ à zéro : les records gardés par la version d'avant ne sont ni montrés ni envoyés
  try { m.memoire.removeItem('obelisque.absolus'); } catch { /* ignoré */ }
  let T: Tableau = tableau(), recu = false, repondu = false, enCours = false, encore = false, delai = RETOUR_MS, prevu = false, lu = false, cleGardee = '';
  const garde = m.api ? lire(TABLEAU) : null;
  if (Array.isArray(garde)) { rangerTout(T, garde); recu = true; }
  const file: Partial<Record<EpreuveRec, Attente>> = (lire(FILE) as Partial<Record<EpreuveRec, Attente>> | null) ?? {};
  const garder = () => ecrire(FILE, JSON.stringify(file));
  const pseudo = (): string | null => cleanName(texte(PSEUDO));

  // T1410 : un code par pseudo réservé (`tous`, rangé par `cleNom` comme au serveur). `n` et `code`, seuls avant, restent le dernier reçu.
  const codes = (): Record<string, unknown> => {
    const g = lire(CODE) as { n?: unknown; code?: unknown; tous?: Record<string, unknown> } | null;
    return { ...g?.tous, ...(typeof g?.n === 'string' && { [cleNom(g.n)]: g.code }) };
  };
  const code = (nom: string): string | null => { const c = codes()[cleNom(nom)]; return typeof c === 'string' && lireCode(c) || null; };
  const garderCode = (nom: string, c: string) => ecrire(CODE, JSON.stringify({ n: nom, code: c, tous: { ...codes(), [cleNom(nom)]: c } }));
  let change = (): void => {};

  /** La carte ne s'ouvre qu'une fois par question : « Plus tard » tient jusqu'à la prochaine ouverture de la page, le temps reste en attente. */
  let posee: string | null | undefined;
  function demander(pris: string | null): void { if (posee === pris) return; posee = pris; m.demander(pris); }

  // les épreuves que le serveur dit connaître : une récente qu'il n'annonce pas attend (un serveur d'avant la refuserait pour de bon)
  const connues = new Set<EpreuveRec>();
  const annonce = (ev: unknown) => { if (Array.isArray(ev)) for (const id of RECENTES) if (ev.includes(id)) connues.add(id); };

  /** La clé secrète de ce téléphone, tirée au premier besoin. */
  function cle(): string {
    cleGardee ||= texte(CLE) ?? '';
    if (!/^[0-9a-f]{32}$/.test(cleGardee)) { cleGardee = [...m.alea(16)].map(o => o.toString(16).padStart(2, '0')).join(''); ecrire(CLE, cleGardee); }
    return cleGardee;
  }
  /** Le tableau du serveur remplace celui du téléphone, sans mélange : un temps annulé disparaît. */
  function recevoir(l: unknown): void {
    if (!Array.isArray(l)) return;
    T = tableau(); rangerTout(T, l); recu = repondu = true; ecrire(TABLEAU, JSON.stringify(lignes(T)));
  }
  // tableau pas encore reçu : un tableau vide juge au moins les bornes de l'épreuve (une manche à 0 point n'ouvre rien)
  const VIDE_TOUT = tableau(), entre = (id: EpreuveRec, s: number) => entrerait(recu ? T : VIDE_TOUT, id, pseudo() ?? 'zz', s);
  const attend = () => IDS.some(id => file[id]);
  // pas de carte du pseudo pour le pigeon ou l'Arc seuls tant que le serveur n'annonce pas leur tableau : leur carte n'en montre aucun
  const sansNom = () => !pseudo() && IDS.some(id => file[id] && (connues.has(id) || (id !== EPREUVE_PIGEON && id !== EPREUVE_SAUT)));
  function revenir(): void {
    if (prevu || (!attend() && lu)) return;
    prevu = true; m.plusTard(() => { prevu = false; void (lu ? envoyer() : ouvrir()); }, delai);
    delai = Math.min(RETOUR_MAX_MS, delai * 2);
  }
  /** Une requête sans réponse est abandonnée, sinon elle bloquerait la file ; `AbortSignal.timeout` manque aux vieux iOS. */
  function limite(ms: number): AbortSignal {
    if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
    const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal;
  }
  const appeler = (chemin: string, corps?: unknown) => m.aller(m.api + chemin, {
    cache: 'no-store', signal: limite(100_000),
    ...(corps !== undefined && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }),
  });

  /** À l'ouverture de la page : réveille le serveur et rapporte le tableau, puis envoie ce qui attend. */
  async function ouvrir(): Promise<void> {
    if (!m.api) return;
    try {
      const r = await appeler('/leaderboard');
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { l?: unknown; ev?: unknown };
      annonce(d.ev); recevoir(d.l); lu = true; delai = RETOUR_MS;
    } catch { revenir(); return; }
    // un temps resté sans pseudo (« plus tard », page rechargée) : redemandé
    if (sansNom()) demander(null);
    await envoyer();
  }
  async function envoyer(): Promise<void> {
    if (!m.api) return;
    if (enCours) { encore = true; return; }
    enCours = true; let plusTard = false;
    try {
      for (const id of IDS) {
        const a = file[id]; if (!a || (RECENTES.includes(id) && !connues.has(id))) continue;
        if (!entre(id, a.s)) { delete file[id]; garder(); continue; }
        const nom = pseudo(); if (!nom) break;
        const r = await appeler('/leaderboard', { e: id, n: nom, s: a.s, k: cle(), tr: a.tr, v: a.v, ...(!code(nom) && { sc: 1 }) });
        if (r.status === 409) { demander(nom); break; }
        // refusé pour de bon : il ne repartira pas, et le joueur le sait
        if (r.status === 422) { if (file[id] === a) { delete file[id]; garder(); m.refuse(); } continue; }
        // trop d'envois depuis cette adresse (cadence, ou 100 écritures en 24 h) : il attend, les autres essaient
        if (r.status === 429) { plusTard = true; continue; }
        if (!r.ok) throw new Error(String(r.status));
        const rep = (await r.json()) as { l?: unknown; ev?: unknown; code?: string };
        annonce(rep.ev); recevoir(rep.l); delai = RETOUR_MS;
        if (file[id] === a) { delete file[id]; garder(); }
        if (rep.code) { garderCode(nom, rep.code); change(); m.reserve(nom, rep.code); }
      }
    } catch { plusTard = true; }
    if (plusTard) revenir();
    enCours = false;
    if (encore) { encore = false; await envoyer(); }
  }

  return {
    ouvrir, envoyer, recevoir, cle, pseudo,
    /** Le code de ce pseudo gardé sur ce téléphone, ou null. C'est un secret du joueur : il ne part que vers `/pseudo`. */
    code,
    /** Un serveur tient-il un tableau pour cette page ? (ni artefact, ni fichier local) */
    possible: m.api !== null,
    /** `f` est appelé quand le pseudo ou son code vient de changer. */
    surChangement(f: () => void): void { change = f; },
    /** Les trois meilleurs du tableau (vide tant qu'on n'en sait rien) ; la même liste tant que le tableau n'est pas remplacé. */
    meilleurs(id: EpreuveRec): [string, number][] { return recu ? T[id] : VIDE; },
    /** Le serveur a répondu pendant cette visite : un tableau vide veut alors dire « personne ». Celui gardé d'une autre visite peut être
     *  dépassé : il montre un record, il ne prouve ni qu'il est battu, ni qu'il n'y en a pas. */
    connu(): boolean { return repondu; },
    /** Des temps attendent sans pseudo (notés `muet`) : la carte le demande. */
    relancer(): void { if (m.api && sansNom()) demander(null); },
    /** Le serveur de cette visite a annoncé ce tableau (épreuves récentes seulement). */
    tient(id: EpreuveRec): boolean { return connues.has(id); },
    /** Le meilleur du tableau (temps, points ou hauteur), et de qui ; null tant qu'on n'en sait rien. */
    absolu(id: EpreuveRec): { nom: string; t: number } | null { const q = recu ? T[id][0] : undefined; return q ? { nom: q[0], t: q[1] } : null; },
    /** Je viens de finir (`t` : temps, points ou hauteur), `trace` à l'appui (null : cela ne compte pas) : vrai si c'est mieux que le record absolu connu.
     *  `muet` : pas de carte maintenant (on roule), `relancer` la demandera. */
    noter(id: EpreuveRec, t: number, trace: string | null, muet = false): boolean {
      if (!m.api || !trace) return false;
      const s = Math.round(t * 100) / 100, a = this.absolu(id), vieux = file[id];
      if ((vieux && rang(id, vieux.s) <= rang(id, s)) || !entre(id, s)) return false;
      file[id] = { s, tr: trace, v: m.version }; garder();
      if (pseudo()) void envoyer(); else if (!muet) demander(null);
      return !!a && rang(id, s) < rang(id, a.t);
    },
    /** Le pseudo choisi sur la carte : les temps en attente partent sous ce nom. */
    nommer(nom: string): void { posee = undefined; ecrire(PSEUDO, nom); change(); void envoyer(); },
    /** Reprendre un pseudo réservé avec son code ; « essais » : trop d'essais ; « panne » : pas de réponse. */
    async reprendre(nom: string, tape: string): Promise<'ok' | 'code' | 'essais' | 'panne'> {
      if (!m.api) return 'panne';
      if (!codeComplet(tape)) return 'code';
      const code = lireCode(tape);
      try {
        const r = await appeler('/pseudo', { n: nom, code, k: cle() });
        if (r.status === 403) return 'code';
        if (r.status === 429) return 'essais';
        if (!r.ok) return 'panne';
        posee = undefined; ecrire(PSEUDO, nom); garderCode(nom, code); change(); void envoyer();
        return 'ok';
      } catch { return 'panne'; }
    },
  };
}
