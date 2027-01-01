// T1371 : ce que la carte dit du record absolu (jeu/records.ts) sur deux visites. Le tableau gardé d'une autre visite peut être dépassé : il
// montre un record que je ne bats pas, jamais un record battu ni un « premier record ». `fetch` et le stockage sont simulés.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { lire } from '../src/jeu/carte-resultat';
import type { EpreuveRec } from '@shared/records';

vi.mock('../src/jeu/fiche-pseudo', () => ({ demanderPseudo() {}, montrerCode() {}, apresSaisie: (f: () => void) => f() }));
const range = new Map<string, string>();
let coupe = false, tableau: unknown[] = [];
beforeEach(() => {
  range.clear(); coupe = false; tableau = [['tour', 'Léa', 60]];
  vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', host: 'localhost' });
  vi.stubGlobal('localStorage', { getItem: (k: string) => range.get(k) ?? null, setItem: (k: string, v: string) => { range.set(k, v); }, removeItem: (k: string) => { range.delete(k); } });
  vi.stubGlobal('fetch', async () => { if (coupe) throw new Error('hors ligne'); return new Response(JSON.stringify({ l: tableau }), { status: 200 }); });
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** La page s'ouvre : modules neufs, même téléphone. */
async function visite() { vi.resetModules(); const R = await import('../src/jeu/records'); await R.envois.ouvrir(); return R; }
type R = Awaited<ReturnType<typeof visite>>;
/** L'état que la carte montrera, avec une trace valable. */
const etat = (r: R, id: EpreuveRec, t: number) => lire({ jeu: 'x', mesure: 'temps', sens: 'bas', score: t, perso: null, absolu: r.faceA(id, t, 'trace') }).etat;

it('visite 1, en ligne : battu, égalé, manqué, et premier record d’une épreuve vide', async () => {
  const r = await visite(); expect(r.envois.connu()).toBe(true);
  expect(r.faceA('tour', 59.99, 'trace')).toEqual({ v: 60, nom: 'Léa' }); expect(etat(r, 'tour', 59.99)).toBe('absolu');
  expect(etat(r, 'tour', 60)).not.toBe('absolu'); expect(etat(r, 'tour', 70)).not.toBe('absolu');
  expect(r.faceA('etoiles', 50, 'trace')).toBe('aucun');
  // sans trace, la course ne compte pas
  expect([r.faceA('tour', 59, null), r.faceA('etoiles', 50, null)]).toEqual(['inconnu', 'inconnu']);
});
it('visite 2, hors ligne : le tableau gardé montre le record qui tient, et n’annonce rien', async () => {
  await visite(); coupe = true; const r = await visite(); expect(r.envois.connu()).toBe(false);
  // le tableau gardé est bien là
  expect(r.absolu('tour')).toEqual({ nom: 'Léa', t: 60 });
  expect(r.faceA('tour', 59.99, 'trace')).toBe('inconnu'); expect(etat(r, 'tour', 59.99)).not.toBe('absolu');
  // au centième, comme au tableau : 59,997 est une égalité
  for (const t of [59.997, 60, 70]) expect(r.faceA('tour', t, 'trace'), String(t)).toEqual({ v: 60, nom: 'Léa' });
  expect([r.avant('etoiles'), r.faceA('etoiles', 50, 'trace')]).toEqual(['inconnu', 'inconnu']);
  // le réseau revient pendant la visite : le record peut de nouveau être annoncé battu
  coupe = false; await r.envois.ouvrir(); expect(etat(r, 'tour', 59.99)).toBe('absolu'); expect(r.faceA('etoiles', 50, 'trace')).toBe('aucun');
});
it('visite 2, hors ligne : ce qui part ne change pas', async () => {
  await visite(); coupe = true; const r = await visite(), file = () => Object.keys(JSON.parse(range.get('obelisque.envois') ?? '{}') as object);
  r.noter('tour', 59, 'trace', true); r.noter('etoiles', 50, 'trace', true); expect(file().sort()).toEqual(['etoiles', 'tour']);
});
