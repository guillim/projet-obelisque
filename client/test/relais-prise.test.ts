// B131 (revue T62a) : le délai du plaquage entre joueurs, vu par le vrai serveur. Une prise cassée par une voiture (le téléphone envoie
// « duoend ») : le serveur recompte le délai de l'auteur depuis la casse ; refusé avant TAKE_CD_NET, accepté après. Contrôle : une prise
// non cassée garde le délai compté depuis sa fin normale.
// T223 : l'heure du serveur est figée et n'avance que par sauts, et un aller-retour remplace chaque attente : les délais se jugent au
// dixième près, quelle que soit la machine.
import { afterAll, describe, expect, it } from 'vitest';
import { TAKE_CD_NET } from '@shared/takedown';

interface Tel { l: Record<string, unknown>[]; send(o: object): void; vu(): Promise<void>; a(t: string): Record<string, unknown> | undefined }
const { banc, jusqua } = await import('./lien-outils.mjs' as string), B = banc('relais-prise-test');
afterAll(() => { B.ranger(); });

describe('plaquage entre joueurs, prise cassée par une voiture (B131)', () => {
  it('délai compté depuis la casse : refusé à casse + 4,2 s, accepté à casse + 4,8 s ; sans casse, encore refusé à 5,6 s', async () => {
    await B.construire();
    const s = await B.serveur();
    await s.fige();
    const tous: Tel[] = [];
    for (let k = 0; k < 6; k++) tous.push(await B.phone(s));
    const [a, b, c, e, f, g] = tous;
    const id = (q: Tel) => q.a('welcome')!.id;
    const at = async (q: Tel, x: number, y: number) => { q.send({ t: 'st', x, y, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, m: 0 }); await q.vu(); };
    /** Plaquage de `q` sur `cible`, et la réponse du serveur : 'take' (relayé, de lui) ou 'takeno'. */
    const prise = async (q: Tel, cible: Tel, x: number, y: number) => {
      const avant = q.l.length;
      q.send({ t: 'take', to: id(cible), ox: x + 1, oy: y, h: 0, sx: x, sy: y, dh: 0 });
      const reponse = () => q.l.slice(avant).find(m => m.t === 'takeno' || (m.t === 'take' && m.from === id(q)));
      await jusqua(reponse);
      return reponse()?.t;
    };
    await at(a, -70, 40); await at(b, -69, 40); await at(e, -70, 20); await at(f, -69, 20);
    expect(await prise(a, b, -70, 40)).toBe('take'); expect(await prise(e, f, -70, 20)).toBe('take');
    await s.avance(300); a.send({ t: 'duoend' }); await a.vu();
    // deuxième cible, à côté (5 m plus loin, pas de saut pour le serveur)
    await at(a, -70, 45); await at(c, -69, 45); await at(e, -70, 25); await at(g, -69, 25);
    await s.avance((TAKE_CD_NET - 0.4) * 1000);
    expect(await prise(a, c, -70, 45)).toBe('takeno');
    await s.avance(600);
    expect(await prise(a, c, -70, 45)).toBe('take');
    await s.avance(5600 - 300 - (TAKE_CD_NET + 0.2) * 1000);
    expect(await prise(e, g, -70, 25)).toBe('takeno');
  });
});
