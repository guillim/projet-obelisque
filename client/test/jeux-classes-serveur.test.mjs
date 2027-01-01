// T1370 : le serveur et la base des tableaux du pigeon et de l'Arc, en mémoire, avec des lignes déjà là. En `.mjs` comme t727.
import { describe, expect, it } from 'vitest';
import { EPREUVE_PIGEON, EPREUVE_SAUT, lignes, tableau } from '../../shared/records';
import { baseMemoire } from '../../server/base';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { jouer, sauter } from './jeux-robots';

describe('le tableau du pigeon et de l’Arc côté serveur', () => {
  it('serveur et base : le meilleur gardé est le bon, les traces hors du tableau seules sont effacées, les lignes d’avant ne bougent pas', async () => {
    const vieux = (epreuve, cle, secondes) => ({ epreuve, pseudo: cle, cle, secondes, trace: 't' + epreuve + cle + secondes, version: '', empreinte: epreuve + cle + secondes, annule: false });
    const lignesBase = [vieux('etoiles', 'un', 31.27), vieux('etoiles', 'un', 44), vieux('etoiles', 'deux', 29.5)];
    const base = baseMemoire(lignesBase), srv = ouvrirLeaderboard(base, () => {}, false);
    await srv.charger();
    expect(srv.lignes()).toEqual([['etoiles', 'deux', 29.5], ['etoiles', 'un', 31.27]]);
    const envoyer = (e, n, s, tr) => srv.deposer({ e, n, s, tr, k: n.repeat(16).slice(0, 32), v: 'essai' });
    const m1 = jouer(1315), m2 = jouer(4);
    expect(m1.p.score).not.toBe(m2.p.score);
    const [bas, haut] = m1.p.score < m2.p.score ? [m1, m2] : [m2, m1];
    for (const m of [haut, bas]) expect((await envoyer(EPREUVE_PIGEON, 'Lea', m.p.score, m.preuve))[0]).toBe(200);
    // le moins bon, envoyé après, n'est pas ajouté
    expect(lignesBase.filter(l => l.epreuve === EPREUVE_PIGEON).map(l => l.secondes)).toEqual([haut.p.score]);
    expect((await envoyer(EPREUVE_PIGEON, 'Max', bas.p.score + 5, jouer(9).preuve))).toEqual([422, { why: 'score' }]);
    const a = sauter(30), b = sauter(6), h = x => Math.round(x * 100) / 100;
    for (const m of [a, b]) expect((await envoyer(EPREUVE_SAUT, 'Lea', h(m.hauteur), m.preuve))[0]).toBe(200);
    expect(await base.meilleur(EPREUVE_SAUT, 'lea')).toBe(h(b.hauteur));
    expect(srv.lignes().filter(l => l[0] === EPREUVE_SAUT)).toEqual([[EPREUVE_SAUT, 'Lea', h(b.hauteur)]]);
    // redémarré sur la même base : le même tableau
    const apres = ouvrirLeaderboard(base, () => {}, false); await apres.charger();
    expect(apres.lignes()).toEqual(srv.lignes());
    expect(lignesBase.find(l => l.epreuve === EPREUVE_PIGEON)?.trace).toBe(haut.preuve);
    expect(lignesBase.filter(l => l.epreuve === EPREUVE_SAUT).map(l => l.trace !== '')).toEqual([false, true]);
    expect(lignesBase.filter(l => l.epreuve === 'etoiles').map(l => [l.secondes, l.trace !== ''])).toEqual([[31.27, true], [44, false], [29.5, true]]);
    expect(lignes(tableau())).toEqual([]);
  });
});
