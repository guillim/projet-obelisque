// T1370 : ce que la carte de fin du pigeon et de l'Arc compare, selon le serveur : d'avant, à jour et vide, avec un record, hors ligne.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EPREUVE_PIGEON, EPREUVE_SAUT, RECENTES, type EpreuveRec } from '@shared/records';
import { lire } from '../src/jeu/carte-resultat';

const fiche = await vi.hoisted(async () => ({ demandes: 0 }));
vi.mock('../src/jeu/fiche-pseudo', () => ({ demanderPseudo: () => { fiche.demandes++; }, montrerCode: () => {} }));

/** La page neuve devant ce serveur : `null`, il ne répond pas ; `ev`, les épreuves qu'il annonce. `garde` : le tableau d'une autre visite. */
async function page(serveur: { l: unknown[]; ev: readonly string[] } | null, garde: unknown[] = []) {
  vi.resetModules(); fiche.demandes = 0;
  const m = new Map<string, string>([['obelisque.leaderboard', JSON.stringify(garde)]]), postes: string[] = [];
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) });
  vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', host: 'localhost:1' });
  vi.stubGlobal('fetch', async (_u: string, o: { body?: string }) => {
    if (!serveur) throw new Error('hors ligne');
    if (o.body) postes.push(o.body);
    return { ok: true, status: 200, json: async () => serveur };
  });
  const R = await import('../src/jeu/records');
  await R.envois.ouvrir();
  const carte = (id: EpreuveRec, t: number | null, trace: string | null = 'x') => {
    const absolu = R.noterJeu(id, t, trace), pigeon = id === EPREUVE_PIGEON;
    return { absolu, etat: lire({ jeu: '', lieu: '', mesure: pigeon ? 'points' : 'hauteur', sens: pigeon ? 'haut' : 'bas', legende: '', score: t, absolu, perso: null }).etat };
  };
  return { R, carte, postes, file: () => Object.keys(JSON.parse(m.get('obelisque.envois') ?? '{}') as object) };
}
afterEach(() => { vi.unstubAllGlobals(); });

const TABLEAU = [[EPREUVE_PIGEON, 'Max', 1000], [EPREUVE_SAUT, 'Max', 8]];
describe('carte de fin du pigeon et de l’Arc', () => {
  it('serveur d’avant, ou hors ligne même avec un tableau gardé : mon record, nommé comme tel, et pas de carte du pseudo', async () => {
    for (const serveur of [{ l: TABLEAU, ev: RECENTES.filter(e => e !== EPREUVE_PIGEON && e !== EPREUVE_SAUT) }, null]) {
      const p = await page(serveur, TABLEAU);
      expect([p.carte(EPREUVE_PIGEON, 2000).absolu, p.carte(EPREUVE_SAUT, 5).absolu, p.carte(EPREUVE_SAUT, null).absolu]).toEqual(['perso', 'perso', 'perso']);
      p.R.envois.relancer();
      // le résultat attend le serveur à jour, sans rien demander ni envoyer
      expect([p.file(), fiche.demandes, p.postes]).toEqual([[EPREUVE_PIGEON, EPREUVE_SAUT], 0, []]);
    }
  });
  it('serveur à jour et vide : premier record ; ni un score nul ni un saut sans trace n’en annoncent un', async () => {
    const p = await page({ l: [], ev: RECENTES });
    expect(p.carte(EPREUVE_PIGEON, 0).absolu).toBe('perso');
    expect(p.carte(EPREUVE_SAUT, 9, null).absolu).toBe('inconnu');
    expect(p.carte(EPREUVE_SAUT, null).absolu).toBe('aucun');
    expect(p.carte(EPREUVE_PIGEON, 500)).toEqual({ absolu: 'aucun', etat: 'premier' });
    // la carte du pseudo n'attend que la fermeture de la carte de résultat
    expect(fiche.demandes).toBe(0); p.R.envois.relancer(); expect(fiche.demandes).toBe(1);
  });
  it('serveur à jour : record battu, égalé, non battu, le plus grand au pigeon et le plus bas à l’Arc', async () => {
    for (const [id, battu, egal, manque] of [[EPREUVE_PIGEON, 1200, 1000, 700], [EPREUVE_SAUT, 6, 8, 12]] as const) {
      for (const [t, etat] of [[battu, 'absolu'], [egal, 'egal'], [manque, 'loin']] as const) {
        const p = await page({ l: TABLEAU, ev: RECENTES });
        // le record d'avant, même quand cette manche le remplace
        expect(p.carte(id, t)).toEqual({ absolu: { v: id === EPREUVE_PIGEON ? 1000 : 8, nom: 'Max' }, etat });
      }
      const p = await page({ l: TABLEAU, ev: RECENTES });
      expect([p.carte(id, battu, null).absolu, p.file()]).toEqual(['inconnu', []]);
      expect(typeof p.carte(id, manque, null).absolu).toBe('object');
    }
  });
});
