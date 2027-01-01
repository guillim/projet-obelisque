// T1420 : un pseudo réservé sur cinq téléphones à la fois, contre le service du serveur (base en mémoire), sans navigateur ; l'ajout sur Postgres
// est dans leaderboard.test.mjs (seul permis d'importer pg). Tous les codes et clés sont inventés ou tirés ici.
import { describe, expect, it } from 'vitest';
import { baseMemoire, empreinte, TELEPHONES_MAX } from '../../server/base';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { courseStade, STADE, tourEnVoiture } from './courses';

const tour = tourEnVoiture(), sprint = courseStade(STADE[0]);
const cle = i => 'telephone-essai-' + String(i).padStart(4, '0');
// chaque essai a son heure, loin des limites d'essais : deux minutes de plus à chaque appel du service
function service(base = baseMemoire()) {
  let t = 1e9;
  const lb = ouvrirLeaderboard(base, () => {}, false, () => (t += 360_000));
  const envoyer = (i, o = {}) => lb.deposer({ e: 'tour', n: 'Léo', s: tour.s, tr: tour.tr, k: cle(i), v: 'essai', ...o });
  const ajouter = (i, code, n = 'Léo') => lb.reprendre({ n, k: cle(i), code });
  const recus = async () => { const l = []; for (let i = 1; i <= 8; i++) if (lb.admis('Léo', cle(i))) l.push(i); return l; };
  return { base, lb, envoyer, ajouter, recus };
}
async function reserve(s) { const [etat, r] = await s.envoyer(1); expect(etat).toBe(200); return r.code; }

describe('cinq téléphones par pseudo', () => {
  it('le bon code ajoute sans retirer : deux, puis cinq, et le sixième retire le plus anciennement ajouté', async () => {
    const s = service(), code = await reserve(s);
    expect(TELEPHONES_MAX).toBe(5);
    expect(await s.ajouter(2, code)).toEqual([200, { n: 'Léo' }]); expect(await s.recus()).toEqual([1, 2]);
    for (const i of [3, 4, 5]) expect((await s.ajouter(i, code))[0]).toBe(200);
    expect(await s.recus()).toEqual([1, 2, 3, 4, 5]);
    // chacun envoie ses temps sous le pseudo, sans code neuf ; le sprint est inconnu du tableau, donc écrit
    for (const i of [1, 3, 5]) { const [etat, r] = await s.envoyer(i, { e: 'sprint', s: sprint.s, tr: sprint.tr }); expect([i, etat, r.code]).toEqual([i, 200, undefined]); }
    expect((await s.ajouter(6, code))[0]).toBe(200); expect(await s.recus()).toEqual([2, 3, 4, 5, 6]);
    expect((await s.envoyer(1, { e: 'sprint', s: sprint.s, tr: sprint.tr }))[0]).toBe(409);
    // le retiré revient avec le même code, et le suivant sort
    expect((await s.ajouter(1, code))[0]).toBe(200); expect(await s.recus()).toEqual([1, 3, 4, 5, 6]);
  });
  it('un téléphone déjà connu qui retape le code ne fait ni doublon ni écriture', async () => {
    let ecrits = 0;
    const vraie = baseMemoire(), s = service(new Proxy(vraie, { get: (b, k) => (...a) => { if (k === 'ajouterTelephone') ecrits++; return b[k](...a); } }));
    const code = await reserve(s);
    for (let i = 0; i < 6; i++) expect((await s.ajouter(2, code))[0]).toBe(200);
    expect((await s.ajouter(1, code))[0]).toBe(200);
    expect((await vraie.pseudo('leo')).empreinte).toBe(`${empreinte(cle(1))} ${empreinte(cle(2))}`); expect(ecrits).toBe(1);
    // la base seule ne double pas non plus (deux serveurs qui ajoutent le même)
    await vraie.ajouterTelephone('leo', empreinte(cle(2)));
    expect((await vraie.pseudo('leo')).empreinte.split(' ').length).toBe(2);
  });
  it('un pseudo réservé avant T1420 (une seule empreinte) continue, et accepte d’autres téléphones', async () => {
    const s = service();
    await s.base.reserver({ cle: 'leo', pseudo: 'Léo', empreinte: empreinte(cle(1)), code: empreinte('ABCDEFGH') });
    expect((await s.envoyer(1))[0]).toBe(200); expect((await s.envoyer(2))[0]).toBe(409);
    expect((await s.ajouter(2, 'abcd-efgh'))[0]).toBe(200); expect(await s.recus()).toEqual([1, 2]);
  });
  it('mauvais code : rien n’est ajouté', async () => {
    const s = service(), code = await reserve(s);
    expect(await s.ajouter(2, code === 'AAAA-AAAA' ? 'BBBB-BBBB' : 'AAAA-AAAA')).toEqual([403, { why: 'code' }]);
    expect(await s.ajouter(2, code, 'Inconnu')).toEqual([403, { why: 'code' }]);
    expect(await s.recus()).toEqual([1]);
  });
  it('deux serveurs sur la même base qui ajoutent en même temps ne s’effacent pas', async () => {
    const un = service(), deux = service(un.base), code = await reserve(un);
    const r = await Promise.all([un.ajouter(2, code), deux.ajouter(3, code)]);
    expect(r.map(x => x[0])).toEqual([200, 200]);
    expect((await un.base.pseudo('leo')).empreinte.split(' ').sort()).toEqual([1, 2, 3].map(i => empreinte(cle(i))).sort());
  });
  it('sans code sur le téléphone : un code neuf quand il est seul, aucun quand le pseudo est partagé (celui des autres reste bon)', async () => {
    const s = service(), premier = await reserve(s);
    const [, r] = await s.envoyer(1, { sc: 1 }); expect(r.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect((await s.ajouter(2, premier))[0]).toBe(403);
    expect((await s.ajouter(2, r.code))[0]).toBe(200);
    for (const i of [1, 2]) { const [etat, x] = await s.envoyer(i, { sc: 1 }); expect([etat, x.code]).toEqual([200, undefined]); }
    expect((await s.ajouter(3, r.code))[0]).toBe(200); expect(await s.recus()).toEqual([1, 2, 3]);
  });
});
