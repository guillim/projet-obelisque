// T1435 : l'Assaut ne coupe ni ses joueurs présents ni Paris. Cadence de la présence (« ici ») côté page ; plafond de trafic, salle
// en faute fermée seule et débit compressé, sur `server/assaut.ts` avec des horloges commandées. Rien ici ne lance un processus :
// la présence contre le vrai serveur est dans assaut-serveur.test.mjs.
import { deflateRawSync } from 'node:zlib';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { SIEGES } from '@shared/assaut/enligne';
import { ouvrirAssaut, RAPPORT } from '../../server/assaut';
import { LIMITES, traficAssaut } from '../../server/garde';
import { creerPresence, PERIODE_ICI } from '../src/jeu/presence';

afterAll(() => { vi.useRealTimers(); });

describe('présence : position figée, joueur présent', () => {
  it('une annonce par période, et seulement après un geste', () => {
    const p = creerPresence();
    expect(p.aDire(0)).toBe(false);
    p.toucher(); expect(p.aDire(1000)).toBe(true);
    p.toucher(); expect(p.aDire(1000 + PERIODE_ICI - 1)).toBe(false);
    expect(p.aDire(1000 + PERIODE_ICI)).toBe(true);
    expect(p.aDire(1000 + 3 * PERIODE_ICI)).toBe(false);
    expect(PERIODE_ICI).toBeLessThan(LIMITES.absentMs / 2);
  });
});

/** Un banc de salles : les messages reçus par téléphone, et le plafond commandé par l'essai. */
function salles() {
  const textes = [], etat = { niveau: 0 };
  const serveur = ouvrirAssaut((t, texte) => { t.recu.push(JSON.parse(texte)); if (t.garde) textes.push(texte); }, () => true, () => etat.niveau);
  const tels = [];
  const tel = () => ({ ready: true, actif: 0, cd: {}, recu: [], garde: false });
  const entrer = async () => { const t = tel(); tels.push(t); serveur.message(t, { a: 'entre', p: 1 }, Date.now()); await passer(2); return t; };
  /** `s` secondes ; chacun donne signe de vie (une entrée d'une époque passée suffit). */
  const passer = async s => { for (let k = 0; k < s; k++) { for (const t of tels) serveur.message(t, { a: 'c', g: 0, p: [0, 0, 0], r: [0, 0], f: 0 }, Date.now()); await vi.advanceTimersByTimeAsync(1000); } };
  const dernier = t => t.recu[t.recu.length - 1];
  return { serveur, etat, textes, entrer, passer, dernier };
}

describe('plafond de trafic de l’Assaut', () => {
  it('bien sous celui du relais, dont il se retire avant la coupure', () => {
    expect(LIMITES.assautCoupe).toBeLessThanOrEqual(LIMITES.plein / 2);
    expect(traficAssaut(0, 0)).toBe(0);
    expect(traficAssaut(LIMITES.assautPlein + 1, 0)).toBe(1);
    expect(traficAssaut(LIMITES.assautCoupe + 1, 0)).toBe(2);
    expect(traficAssaut(0, LIMITES.plein - 150e6 + 1)).toBe(1);
    expect(traficAssaut(0, LIMITES.plein - 50e6 + 1)).toBe(2);
  });
  it('atteint : personne n’entre, la partie en cours finit sans revanche ; dépassé : les salles ferment', async () => {
    vi.useFakeTimers();
    const b = salles();
    const a = await b.entrer();
    b.etat.niveau = 1;
    const refuse = await b.entrer();
    expect(refuse.recu).toEqual([{ t: 'as', e: 'non', why: 'quota' }]);
    await b.passer(3);
    expect(b.dernier(a).e).toBe('s');
    b.serveur.etat().parties[0].etat.phase = 'finPartie';
    await b.passer(15);
    expect(b.dernier(a)).toEqual({ t: 'as', e: 'sorti', why: 'quota' });
    expect(b.serveur.etat()).toMatchObject({ salles: 0, horloge: false });
    b.etat.niveau = 0;
    const c = await b.entrer();
    b.etat.niveau = 2;
    await b.passer(1);
    expect(b.dernier(c)).toEqual({ t: 'as', e: 'sorti', why: 'quota' });
    expect(b.serveur.etat().salles).toBe(0);
    b.serveur.arreter();
  }, 30_000);
  it('compte ses octets large, et le débit compressé d’une salle reste sous le tiers de son texte', async () => {
    vi.useFakeTimers();
    const b = salles();
    const a = await b.entrer();
    a.garde = true;
    await b.passer(60);
    const brut = b.textes.join(''), serre = deflateRawSync(Buffer.from(brut), { level: 3, memLevel: 5, windowBits: 12 }).length;
    process.stdout.write(`ASSAUT une place : ${(brut.length / 60e3).toFixed(1)} ko/s de texte, ${(serre / 60e3).toFixed(1)} ko/s compressé (rapport ${(serre / brut.length).toFixed(2)}) ; salle pleine ${(serre * SIEGES * 60 / 1e6).toFixed(0)} Mo/h\n`);
    expect(serre / brut.length).toBeLessThan(RAPPORT);
    expect(b.serveur.etat().octets).toBeGreaterThan(serre);
    b.serveur.arreter();
  }, 60_000);
});

describe('une salle en faute', () => {
  it('ferme seule : l’autre salle et l’horloge continuent', async () => {
    vi.useFakeTimers();
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    const b = salles(), tous = [];
    for (let i = 0; i <= SIEGES; i++) tous.push(await b.entrer());
    expect(b.serveur.etat().salles).toBe(2);
    b.serveur.etat().parties[0].pas = () => { throw new TypeError('faute voulue'); };
    await b.passer(2);
    expect(b.serveur.etat()).toMatchObject({ salles: 1, horloge: true });
    for (const t of tous.slice(0, SIEGES)) expect(b.dernier(t)).toMatchObject({ e: 'sorti' });
    expect(b.dernier(tous[SIEGES]).e).toBe('s');
    expect(erreur).toHaveBeenCalledTimes(1);
    erreur.mockRestore();
    b.serveur.arreter();
  }, 30_000);
});
