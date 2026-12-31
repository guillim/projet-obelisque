// Combien d'objets une fonction crée-t-elle à chaque appel ? Commun à alloc-nuit, alloc-noel, alloc-festival et aux autres essais de mémoire.
// Jauge : le profileur d'allocations de V8, réglé pour relever chaque allocation (intervalle d'un octet), objets déjà ramassés
// compris. On compte les objets de plus de 16 octets : tableaux, objets, fermetures. Les 16 octets sont ceux d'un nombre que
// V8 met en boîte quand il traverse un appel non fondu dans l'appelant : cela dépend de son compilateur, pas du code du jeu,
// et le moteur de Safari ne met pas les nombres en boîte.
type Profil = { head: Noeud; samples: { size: number; nodeId: number }[] };
type Noeud = { id: number; callFrame: { functionName: string }; children: Noeud[] };
type Session = { connect(): void; post(m: string, p?: object, f?: (e: unknown, r: { profile: Profil }) => void): void };
const { Session } = await import(/* @vite-ignore */ 'node:inspector' as string) as { Session: new () => Session };
const session = new Session(); session.connect();
/** Objets alloués par appel (hors nombres en boîte), sur `n` appels après échauffement, et les fonctions qui en créent le plus. */
export function objets(f: () => void, n = 100, chauffe = 1500): { parAppel: number; ou: string; par: Map<string, number> } {
  for (let i = 0; i < chauffe; i++) f();   // le temps que V8 compile : ses propres objets ne comptent pas
  let profil: Profil | undefined;
  session.post('HeapProfiler.startSampling', { samplingInterval: 1, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < n; i++) f();
  session.post('HeapProfiler.stopSampling', {}, (_e, r) => { profil = r.profile; });
  const noms = new Map<number, string>(), voir = (x: Noeud) => { noms.set(x.id, x.callFrame.functionName || '(anonyme)'); x.children.forEach(voir); };
  voir(profil!.head);
  const par = new Map<string, number>(); let total = 0;
  for (const e of profil!.samples) if (e.size > 16) { total++; const k = noms.get(e.nodeId) ?? '?'; par.set(k, (par.get(k) ?? 0) + 1); }
  return { parAppel: total / n, par: new Map([...par].map(([k, v]) => [k, v / n])), ou: [...par].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ') };
}
/** Ce qui revient à chaque fenêtre : le moindre compte, par fonction et en tout, sur `fenetres` mesures de suite (B1672). Quand V8 installe
 *  un code compilé en arrière-plan pendant une mesure (plus tard sur une machine chargée), ses objets, parfois de dizaines de ko, sont
 *  comptés à la fonction en cours, qui n'alloue rien : cela ne se répète pas d'une fenêtre à l'autre, une allocation du jeu si.
 *  Chaque fenêtre a son échauffement : sans lui, la reprise du profileur fait compter un objet de 32 octets par étape. `n` doit
 *  couvrir au moins un cycle de ce que `f` rejoue, pour que chaque fenêtre passe par toutes ses phases. */
export function reguliers(f: () => void, n: number, chauffe: number, fenetres = 5): { parAppel: number; par: (nom: string) => number } {
  const l = Array.from({ length: fenetres }, (_, i) => objets(f, n, i ? n : chauffe));
  return { parAppel: Math.min(...l.map(o => o.parAppel)), par: nom => Math.min(...l.map(o => o.par.get(nom) ?? 0)) };
}
