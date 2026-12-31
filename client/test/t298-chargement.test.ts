// T298 : le chargeur du paquet des personnes (paquet.ts) joué en entier, le réseau, la file d'envoi (hd.ts) et le décodage
// remplacés : ce qui est demandé avant le toucher et dans quel ordre, ce qui est posé derrière l'écran de chargement,
// et les cas où rien ne doit changer (finesse au minimum, économie de données, fichier manquant).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fichierPaquet, nomPaquet } from './paquet-commite';
import MONDE from '../src/jeu/monde.ts?raw';
import PAQUET from '../src/personnages/paquet.ts?raw';

interface M { nom: string; joueurs: number[] }
const TEXTE = fichierPaquet('manifeste'), MAN = JSON.parse(TEXTE) as { version: string; modeles: M[] };
const V = MAN.version, NM = MAN.modeles.length, MOI = MAN.modeles.find(m => m.joueurs.includes(0))!;
const AUTRE = MAN.modeles.find(m => m.joueurs.length > 0 && m.nom[0] !== MOI.nom[0])!;
const ORDRE = [MOI.nom, AUTRE.nom, ...MAN.modeles.map(m => m.nom).filter(n => n !== MOI.nom && n !== AUTRE.nom)];
/** Fichiers d'un modèle : géométrie et trois cartes, plus la tenue en tissu de ceux que portent les joueurs (T1161) et les trois de la tête sculptée de h1 (T1230). */
const nb = (nom: string): number => MAN.modeles.find(m => m.nom === nom)!.joueurs.length ? nom === 'h1' ? 8 : 5 : 4;
const jusque = (k: number): number => 1 + ORDRE.slice(0, k).reduce((n, m) => n + nb(m), 0), TOUS = jusque(NM);
const modeleDe = (fichier: string): string => fichier.split('-')[1];
const vider = async (): Promise<void> => { for (let i = 0; i < 40; i++) await new Promise(f => setTimeout(f, 0)); };

interface Options { retenus?: (nom: string) => boolean; absents?: (nom: string) => boolean; finesse?: string; economie?: boolean }
async function monter(o: Options = {}) {
  vi.resetModules();
  const demandes: { nom: string; basse: boolean }[] = [], poses: { nom: string; tout: boolean; tete: unknown }[] = [], attente: (() => void)[] = [];
  let suite: ((c: { stable: Promise<boolean>; instantane: boolean }) => Promise<void>) | null = null, doublures = 0;
  vi.doMock('../src/hd', () => ({
    deBase64: (b: ArrayBuffer) => b, hdAvance: () => true, hdEnvoyer: () => ({ t: {}, fin: Promise.resolve() }), hdEtat: () => ({ etat: 'charge' }),
    hdLiberer: () => undefined, hdSuite: (f: typeof suite) => { suite = f; }, lireKtx2: () => ({ niveaux: [] }),
  }));
  vi.doMock('../src/personnages/proches', () => ({ lireGeo: () => ({}) }));
  vi.doMock('../src/blob', () => ({ inflateRaw: () => new Uint8Array(1) }));
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { search: '', protocol: 'http:' });
  vi.stubGlobal('document', { baseURI: 'http://essai/' });
  vi.stubGlobal('navigator', { connection: { saveData: !!o.economie } });
  vi.stubGlobal('localStorage', { getItem: (k: string) => k === 'obelisque.finesse' ? o.finesse ?? null : null });
  vi.stubGlobal('fetch', (url: string, init: { priority?: string }) => {
    const nom = url.split('/').pop()!; demandes.push({ nom, basse: init.priority === 'low' });
    const rep = () => o.absents?.(nom) ? { ok: false, status: 404 } : { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(nom.includes('manifeste') ? TEXTE : nom).buffer };
    return nom.includes('manifeste') || !o.retenus?.(nom) ? Promise.resolve(rep()) : new Promise(ok => attente.push(() => ok(rep())));
  });
  const p = await import('../src/personnages/paquet');
  const gens = { modele: (...a: unknown[]) => { poses.push({ nom: MAN.modeles[a[2] as number].nom, tout: a[6] as boolean, tete: a[8] }); }, doublures: () => { doublures++; } };
  return {
    p, demandes, poses, noms: () => demandes.map(d => d.nom), doublures: () => doublures,
    inscrire: () => p.prochesInscrire(gens as never, () => 0),
    lacher: () => { for (const f of attente.splice(0)) f(); },
    /** Ce que `hdDemarrer` lance à côté des photos. */
    paquets: (stable = true) => suite!({ stable: Promise.resolve(stable), instantane: false }),
  };
}
afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('../src/hd'); vi.doUnmock('../src/personnages/proches'); vi.doUnmock('../src/blob'); });

describe('avant le toucher', () => {
  it('le manifeste, les fichiers du joueur, puis un modèle à la fois dans l\'ordre, en priorité basse', async () => {
    const j = await monter({ retenus: () => true });
    j.inscrire(); await vider();
    expect(j.noms()[0]).toBe(`${V}-manifeste.txt`);
    expect(j.noms().slice(1).map(modeleDe)).toEqual(Array(nb(MOI.nom)).fill(MOI.nom));
    for (let k = 1; k < NM; k++) {
      j.lacher(); await vider();
      expect(j.noms().length, `après le modèle ${k}`).toBe(jusque(k + 1));
      expect(j.noms().slice(jusque(k)).map(modeleDe)).toEqual(Array(nb(ORDRE[k])).fill(ORDRE[k]));
    }
    expect(j.demandes.every(d => d.basse)).toBe(true);
    expect(new Set(j.noms()).size).toBe(TOUS);
    expect(j.poses).toEqual([]);
    j.lacher();
  });
  it('le jeu monté : le joueur posé le premier, les autres ensuite, tous d\'un coup sur tout le monde (T444)', async () => {
    const j = await monter({ retenus: n => modeleDe(n) !== MOI.nom });
    j.inscrire(); await vider();
    j.p.prochesAvance({} as never); const fin = j.paquets();
    await vider();
    expect(j.poses).toEqual([{ nom: MOI.nom, tout: true }]);
    // un modèle retenu à la fois : autant de lâchers que de modèles après celui du joueur
    for (let k = 1; k < NM; k++) { j.lacher(); await vider(); }
    await fin;
    expect(j.poses).toEqual(ORDRE.map(nom => ({ nom, tout: true })));
    expect(j.doublures()).toBe(NM);
    expect(j.p.prochesEtat().modeles).toEqual(ORDRE);
    // le toucher ensuite ne redemande et ne repose rien
    j.p.prochesPartie(); await vider();
    expect(j.noms().length).toBe(TOUS); expect(new Set(j.noms()).size).toBe(TOUS);
    expect(j.poses.length).toBe(NM);
    expect(j.p.prochesEtat().etat).toBe('actif'); expect(j.p.prochesEtat().raison).toBe('');
  });
  it('toucher au milieu : ce qui est posé avant l\'est sur tous d\'un coup, la suite personne par personne, rien demandé deux fois', async () => {
    const j = await monter({ retenus: n => ORDRE.indexOf(modeleDe(n)) >= 2 });
    j.inscrire(); await vider();
    j.p.prochesAvance({} as never); const fin = j.paquets(); await vider();
    expect(j.poses).toEqual([{ nom: ORDRE[0], tout: true }, { nom: ORDRE[1], tout: true }]);
    // l'attente du réseau est bornée (boucle.ts) : la partie part avec ces deux-là
    j.p.prochesPartie();
    for (let k = 2; k < NM; k++) { j.lacher(); await vider(); }
    await fin;
    expect(j.poses).toEqual(ORDRE.map((nom, k) => ({ nom, tout: k < 2 })));
    expect(new Set(j.noms()).size).toBe(j.noms().length); expect(j.noms().length).toBe(TOUS);
  });
});

describe('copie locale', () => {
  it('copie locale lente : rendue à qui a la patience d\'un fichier demandé d\'avance, pas dans le délai ordinaire', async () => {
    const { cacheProches, empreinte } = await import('../src/personnages/paquet-cache');
    const buf = new TextEncoder().encode('contenu du fichier').buffer as ArrayBuffer, e = await empreinte(buf, crypto.subtle);
    const lent = <T>(v: T): Promise<T> => new Promise(ok => setTimeout(() => ok(v), 25));
    const depot = { has: () => lent(true), keys: () => lent([]), delete: () => lent(true), open: () => lent({ match: () => lent(new Response(buf)) }) };
    const c = cacheProches('essai', () => depot as never, 30);
    expect(await c.lire('http://essai/a', e)).toBeNull();
    expect(new Uint8Array((await c.lire('http://essai/a', e, 2000))!)).toEqual(new Uint8Array(buf));
    // le chargeur ne donne cette patience qu'aux modèles demandés d'avance à la suite de celui du joueur
    expect(PAQUET).toContain('demander(n, true, true, false, suivants)');
    expect(PAQUET.match(/PATIENCE_MS/g)!.length).toBe(2);
  });
});

describe('ce qui ne change pas', () => {
  it('finesse au minimum : rien posé avant le toucher ; puis tout le paquet une fois la finesse tenue, personne par personne', async () => {
    const j = await monter({ retenus: () => true, finesse: '0.75' });
    j.inscrire(); await vider();
    j.lacher(); await vider();
    expect(j.noms().length).toBe(jusque(1)); expect(j.poses).toEqual([]);
    j.p.prochesPartie(); const fin = j.paquets(); await vider();
    for (let k = 1; k < NM; k++) { j.lacher(); await vider(); }
    await fin;
    expect(j.poses).toEqual(ORDRE.map(nom => ({ nom, tout: false })));
    expect(new Set(j.noms()).size).toBe(j.noms().length); expect(j.noms().length).toBe(TOUS);
  });
  it('finesse au minimum à la dernière visite : seul le modèle du joueur est demandé d\'avance (la clé et le seuil sont ceux du jeu)', async () => {
    const j = await monter({ finesse: '0.75' });
    j.inscrire(); await vider();
    expect(j.noms().length).toBe(jusque(1));
    const haut = await monter({ finesse: '1.5' });
    haut.inscrire(); await vider();
    expect(haut.noms().length).toBe(TOUS);
    expect(MONDE).toContain("FINESSE_CLE = 'obelisque.finesse'"); expect(MONDE).toMatch(/PR_MIN = 0\.75\b/);
  });
  it.each(['tete.txt', 'tete-c.ktx2.txt', 'tete-n.ktx2.txt'])('tête sculptée sans %s (T1230) : tous les modèles sont posés, le héros garde sa tête d\'origine', async f => {
    const j = await monter({ absents: n => n.endsWith(f) });
    j.inscrire(); await vider(); j.p.prochesAvance({} as never); await j.paquets(); await vider();
    expect(j.noms().some(n => n.endsWith(f))).toBe(true); expect(j.poses.map(x => x.nom)).toEqual(ORDRE); expect(j.poses.every(x => x.tete === undefined)).toBe(true); expect(j.p.prochesEtat().raison).toBe('');
  });
  it('tenue en tissu manquante (T1161) : tous les modèles sont posés quand même, le joueur garde sa tenue peinte', async () => {
    const j = await monter({ absents: n => n.endsWith('-tenue.txt') });
    j.inscrire(); await vider(); j.p.prochesAvance({} as never); await j.paquets(); await vider();
    expect(j.noms().some(n => n.endsWith('-tenue.txt'))).toBe(true); expect(j.poses.map(x => x.nom)).toEqual(ORDRE); expect(j.p.prochesEtat().raison).toBe('');
  });
  it('économie de données : rien n\'est demandé, ni avant ni après le toucher', async () => {
    const j = await monter({ economie: true });
    j.inscrire(); await vider();
    j.p.prochesAvance({} as never); await j.paquets(); await vider();
    expect(j.noms()).toEqual([]); expect(j.poses).toEqual([]);
    expect(j.p.prochesEtat().etat).toBe('ignore');
  });
  it('un fichier manquant au troisième modèle : les deux premiers restent, le paquet s\'arrête sans boucle', async () => {
    // T303 : chaque modèle garde le préfixe de sa version (`v` du manifeste), lu par `nomPaquet`
    const MANQUE = `${nomPaquet(`${ORDRE[2]}-geo`)}.txt`, j = await monter({ absents: n => n === MANQUE });
    j.inscrire(); await vider();
    j.p.prochesAvance({} as never); await j.paquets(); await vider();
    expect(j.poses.map(x => x.nom)).toEqual(ORDRE.slice(0, 2));
    expect(j.noms().filter(x => x === MANQUE).length).toBeLessThanOrEqual(2);
    // le fichier a bien été demandé : sans cela « manquant » ne dirait rien (l'essai passait à côté avec un seul préfixe)
    expect(j.noms()).toContain(MANQUE);
    expect(j.p.prochesEtat().raison).toMatch(/^incomplet : HTTP 404/);
  });
});
