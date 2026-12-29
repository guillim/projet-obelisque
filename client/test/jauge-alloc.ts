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
