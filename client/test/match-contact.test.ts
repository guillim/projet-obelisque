// T1396 : le ballon part quand le corps dessiné le touche. Des matchs entiers, et à chaque contact d'un geste : de combien de pas la règle
// devance ou suit le geste dessiné, et quel vide reste entre le membre et le ballon (match-contact-banc.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { VOLEE } from '@shared/match-regles';
import { CONTACT, CONTACT_TOUCHE } from '@shared/match-trait';
import { PAS } from '@shared/match-types';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { contacts, type Contact } from './match-contact-banc';

// @ts-expect-error module Node, absent des types du client
import process from 'node:process';

/** Instant du contact dans le geste dessiné, s : en dur, lu sur les courbes des gestes, pour que retirer l'élan (DEVANCE) fasse échouer
 *  l'essai. Le plongeon n'en a pas : ses mains suivent le ballon. */
const dessine = (c: Contact) => c.nom === 'tête' || c.nom === 'capte' ? 8 * PAS : c.nom === 'contrôle' ? 7 * PAS : (c.nom === 'touche' ? CONTACT_TOUCHE : CONTACT) * c.D;
const rang = (v: number[], k: number) => [...v].sort((a, b) => a - b)[Math.floor(k * (v.length - 1))];
/** Vide toléré au 9e contact sur 10, m (mesuré : passe, frappe, dégagement 0,00, volée et contrôle 0,15, touche 0,13, tête 0,17, prise 0,18,
 *  plongeon 0,36 : ballons surgis trop tard pour l'élan, ou que les bras du gardien n'atteignent pas). */
const VIDE_9: Record<string, number> = { passe: 0.05, frappe: 0.05, 'dégagement': 0.05, 'volée du gardien': 0.2, touche: 0.15, 'contrôle': 0.2, 'tête': 0.36, capte: 0.36, plongeon: 0.4 };

let b: Banc, liste: Contact[];
// T1490 : les graines 1 à N, consécutives, jamais choisies. Avec N = 24 (moins d'une minute), environ 33 captes et 76 plongeons. Dispersion du 9e vide
// sur 10 entre lots de 24 graines (1-24, 25-48, 49-72) : prise (avant la pose plus basse) 0,24 / 0,27 / 0,34 m, plongeon 0,36 / 0,41 / 0,35 m
const N = 24;
beforeAll(async () => { b = await banc(23); await chargerPaquet(b); liste = contacts(b, Array.from({ length: N }, (_, i) => i + 1), !!process.env.SANS); }, 300000);

describe('contacts du match : le geste dessiné et la règle au même instant', () => {
  for (const nom of Object.keys(VIDE_9)) it(nom, () => {
    const l = liste.filter(c => c.nom === nom); expect(l.length, 'geste jamais vu').toBeGreaterThan(0);
    const pas = l.map(c => Math.abs(c.t - dessine(c)) / PAS), vide = l.map(c => c.vide);
    if (process.env.MESURE) console.log(nom, l.length, 'pas', rang(pas, 0.5).toFixed(1), rang(pas, 0.9).toFixed(1), 'vide', rang(vide, 0.5).toFixed(2), rang(vide, 0.9).toFixed(2), 'z', rang(l.map(c => c.z), 0.5).toFixed(2), 'saut', Math.max(...l.map(c => c.saut)).toFixed(2));
    if (nom !== 'plongeon') expect(rang(pas, 0.5), 'pas d\'écart').toBeLessThanOrEqual(2);
    expect(rang(vide, 0.5), 'vide médian').toBeLessThanOrEqual(0.17);
    expect(rang(vide, 0.9), 'vide au 9e contact sur 10').toBeLessThanOrEqual(VIDE_9[nom]);
    // aller au ballon ne fait sauter ni main ni pied (mesuré : 0,38 au plus ; sans écart vers le ballon, 0,30 ; avant correction du relâchement des jambes, 0,72).
    // Passe : défaut connu, B1891, cible 0,40 m (une passe sur 4 000 saute de 0,45 ; 0,70 vu sur les graines 25 à 48)
    expect(Math.max(...l.map(c => c.saut)), 'saut par image').toBeLessThan(nom === 'passe' ? 0.46 : 0.4);
  });
  it('à la volée, le ballon quitte les mains et tombe jusqu\'au pied', () => {
    const z = liste.filter(c => c.nom === 'volée du gardien').map(c => c.z);
    expect(rang(z, 0.5)).toBeLessThan(VOLEE.pied + 0.16);
  });
});
