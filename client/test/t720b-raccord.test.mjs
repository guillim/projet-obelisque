// T720b : l'outil de raccord (`npm run raccord`, docs/lieux/controle.md) voit chaque sorte de défaut. Sur la porte `maubeuge2`/`maubeuge3`, bonne
// telle quelle, un défaut posé à la fois (façade en travers, porte décalée, rue resserrée ou barrée, redan de l'aire, trajet gâté, budget dépassé)
// fait échouer son contrôle, et lui seul quand rien d'autre n'en dépend.
import { describe, expect, it } from 'vitest';
import { charger, controler, juger, preparer } from './lieu/index.mjs';
import { allures, chemin, controlerPorte, dejaLa, depuisPorte, ecartsPaquet, enTravers, jugerTrajet, monterDuo, pochesPorte, portesEntre } from './lieu/passage.mjs';

const [P] = portesEntre('maubeuge3', 'maubeuge2'), A = await charger(P.a), B = await charger(P.b), sims = monterDuo(A, B), BON = controlerPorte(P, A, B, sims);
const rouges = r => Object.entries(r).filter(([, q]) => q.ok === false).map(([k]) => k);
const maille = (nom, pts, idx) => ({ nom, mat: 'mur-royale', att: { position: { a: new Float32Array(pts.flatMap(([s, d, z]) => { const [x, y] = depuisPorte(P, s, d); return [x, z, -y]; })) } }, idx });
const avec = (q, m) => ({ ...q, paquet: { ...q.paquet, mailles: [...q.paquet.mailles, m] } });

describe('T720b : les contrôles du raccord', () => {
  it('la porte bonne passe tout, et se trouve quel que soit l\'ordre des noms', () => {
    expect([P.a, P.b]).toEqual(['maubeuge2', 'maubeuge3']); expect(rouges(BON.r)).toEqual([]);
    expect(Math.hypot(BON.C[0][0] - P.x, BON.C[0][1] - P.y)).toBeGreaterThan(150);
  });
  it('deux lieux sans porte commune : le message nomme les voisins', () => { expect(() => portesEntre('haussmann', 'pepiniere')).toThrow(/aucune porte .* voisins de haussmann : .*augustin/); expect(() => portesEntre('opera', 'nulle')).toThrow(/lieu inconnu : nulle/); });
  it('une façade en travers, 40 m après la porte, dans l\'un ou l\'autre paquet : `facade` seul', () => {
    const mur = maille('essai-mur', [[40, -9, 0], [40, 9, 0], [40, 9, 12], [40, -9, 12]], new Uint16Array([0, 1, 2, 0, 2, 3]));
    for (const [a, b] of [[avec(A, mur), B], [A, avec(B, mur)]]) { const { r } = controlerPorte(P, a, b, sims); expect(rouges(r)).toEqual(['facade']); expect(r.facade.points[0]).toMatch(/^essai-mur \(\d+;\d+\)$/); }
    // une verrière au-dessus de la rue ne la ferme pas ; une vue lointaine que le voisin remplace non plus
    expect(rouges(controlerPorte(P, avec(A, maille('essai-verre', [[40, -9, 2.8], [40, 9, 2.8], [40, 9, 12], [40, -9, 12]], mur.idx)), B, sims).r)).toEqual([]);
    const loin = B.cat.remplace.find(n => n.startsWith('zone-maubeuge2-')).slice('zone-maubeuge2-'.length); expect(rouges(controlerPorte(P, avec(A, { ...mur, nom: loin }), B, sims).r)).toEqual([]);
    expect(enTravers({ mailles: [mur] }, [depuisPorte(P, 0, 0), depuisPorte(P, 39, 0)], 3)).toEqual([]);
  });
  it('la porte décalée de 2 m d\'un côté, le long ou en travers, ou sans barrière : `porte`', () => {
    const bouge = (s, d) => ({ ...A, paquet: { ...A.paquet, mailles: A.paquet.mailles.map(m => { if (m.nom !== 'porte-maubeuge3') return m; const a = m.att.position.a.slice(); for (let i = 0; i < a.length; i += 3) { a[i] += P.nx * s + P.ny * d; a[i + 2] -= P.ny * s - P.nx * d; } return { ...m, att: { ...m.att, position: { ...m.att.position, a } } }; }) } });
    expect(rouges(controlerPorte(P, bouge(0.3, 0.3), B, sims).r)).toEqual([]);
    for (const q of [[2, 0], [-2, 0], [0, 3], [0, -3]]) expect(rouges(controlerPorte(P, bouge(...q), B, sims).r), `${q}`).toEqual(['porte']);
    expect(controlerPorte(P, { ...A, paquet: { ...A.paquet, mailles: A.paquet.mailles.filter(m => m.nom !== 'porte-maubeuge3') } }, B, sims).r.porte.points).toEqual(['maubeuge2 ne dessine pas porte-maubeuge3']);
  });
  it('la chaussée resserrée fait échouer `largeur`, barrée `passage`, au bon endroit', () => {
    const poteau = (s, d, hw) => { const [x, y] = depuisPorte(P, s, d); return { kind: 'circle', x, y, r: hw, tag: 'essai' }; }, plus = q => [sims[0], { ...sims[1], solides: [...sims[1].solides, ...q] }];
    const i = BON.C.findIndex((q, k) => k > BON.C.porte && Math.hypot(q[0] - P.x, q[1] - P.y) > 30), [x, y] = BON.C[i], s = (x - P.x) * P.nx + (y - P.y) * P.ny, d = (x - P.x) * P.ny - (y - P.y) * P.nx;
    const serre = controlerPorte(P, A, B, plus([poteau(s, d - 2, 0.4), poteau(s, d + 2, 0.4)])).r; expect(rouges(serre)).toEqual(['largeur']); expect(serre.largeur.points.length).toBeLessThan(4);
    // 3,6 à 4,2 m : un avis, le contrôle reste vert
    const juste = controlerPorte(P, A, B, plus([poteau(s, d - 2.4, 0.4), poteau(s, d + 2.4, 0.4)])).r; expect(rouges(juste)).toEqual([]); expect(juste.largeur.avis.length).toBeGreaterThan(0); expect(BON.r.largeur.avis).toEqual([]);
    const barre = controlerPorte(P, A, B, plus(Array.from({ length: 24 }, (_, k) => poteau(s, d - 12 + k, 0.6)))).r; expect(rouges(barre)).toContain('passage'); expect(barre.passage.points[0]).toMatch(/^maubeuge3 : arrêté à (2\d|30)/);
  });
  it('un redan de 40 cm à la porte est un avis dans le sens où on le rencontre ; une aire qui ne rejoint pas la porte bloque', () => {
    const [x, y, hw, hh, a] = B.cat.aire[0], change = b => pochesPorte(P, A.cat, { ...B.cat, aire: [b, ...B.cat.aire.slice(1)] }, BON.C);
    const r = change([x, y, hw - 0.4, hh, a]); expect(r.ok).toBe(true); expect(r.avis.length).toBeGreaterThan(0); expect(r.avis.every(q => q.startsWith('maubeuge2 → maubeuge3'))).toBe(true);
    expect(BON.r.poches.avis).toEqual([]);
    const [dx, dy] = [P.nx * 3.5, P.ny * 3.5], trou = change([x + dx, y + dy, hw, hh, a]); expect(trou.ok).toBe(false); expect(trou.points.length).toBeGreaterThan(0);
  });
  it('un trajet gâté est dit en clair, au bon niveau ; un bon ne dit rien', () => {
    const bon = { chocs: [], arrive: true, frein: 1, attente: 0, trop: '', deja: false, ouverte: 60, pres: 50, presDe: '', fin: [1, 2] }, juge = (q, v = 14) => { const j = jugerTrajet({ ...bon, ...q }, v); return [j.points, j.avis]; };
    expect(juge({})).toEqual([[], []]); expect(juge({ deja: true, ouverte: 0 })).toEqual([[], []]);
    for (const [q, mot, v] of [[{ chocs: [{ v: 3, x: 1, y: 2 }] }, /1 choc, .* 3 m\/s en \(1 ; 2\)/], [{ arrive: false }, /arrêt en \(1.0 ; 2.0\)/], [{ frein: 0.9 }, /encore fermée/, 8], [{ attente: 0.5 }, /encore fermée/, 6], [{ trop: 'a, b, c' }, /trop de lieux/], [{ ouverte: null }, /jamais ouvert/], [{ pres: 15 }, /façade lointaine à 15 m/]]) { const [p, a] = juge(q, v); expect([p.length, a]).toEqual([1, []]); expect(p[0]).toMatch(mot); }
    for (const [q, mot] of [[{ frein: 0.9 }, /encore fermée/], [{ ouverte: 14 }, /ouvert à 14 m/], [{ pres: 35 }, /façade lointaine à 35 m/], [{ pres: 15.5 }, /façade lointaine/]]) { const [p, a] = juge(q); expect([p, a.length]).toEqual([[], 1]); expect(a[0]).toMatch(mot); }
  });
  it('un défaut déjà sur la branche de référence ne bloque pas, sauf s\'il empire, se multiplie ou change de sorte', () => {
    const r = (points, valeur = 1) => ({ ok: !points.length, points, valeur });
    expect(dejaLa(r(['arrêt en (1.0 ; 2.0)']), r(['arrêt en (1.4 ; -2.0)']))).toBe(true);
    for (const [ici, la] of [[r(['a 1']), undefined], [r(['a 1']), r([])], [r(['a 1'], 2), r(['a 1'], 1)], [r(['a 1', 'a 2']), r(['a 1'])], [r(['b 1']), r(['a 1'])]]) expect(dejaLa(ici, la)).toBe(false);
  });
  it('un budget dépassé fait échouer la règle du lieu, avec les vues lointaines du voisin dedans', () => {
    const juge = q => Object.entries(juger('maubeuge3', controler(preparer(q.cat, q.paquet), ['budget-octets', 'budget-triangles']), [])).filter(([, r]) => !r.ok).map(([k]) => k);
    expect(juge(B)).toEqual([]);
    const n = 3 * 60000, lourd = { ...B, paquet: { ...B.paquet, octets: B.cat.octetsMax + 1, mailles: B.paquet.mailles.map(m => (m.nom === 'loin-maubeuge4-volumes' ? { ...m, idx: new Uint32Array(n), tri: n / 3 } : m)) } };
    expect(juge(lourd)).toEqual(['budget-octets', 'budget-triangles']);
  });
  it('l\'allure baisse avant un virage et jamais plus vite qu\'on ne freine ; deux lectures d\'un paquet ne diffèrent que par ce qui a changé', () => {
    const C = [...Array.from({ length: 30 }, (_, i) => [2 * i, 0]), ...Array.from({ length: 30 }, (_, i) => [58, 2 * (i + 1)])], v = allures(C, 14);
    expect(v[0]).toBe(14); expect(Math.min(...v)).toBeLessThan(8); for (let i = 1; i < v.length; i++) expect(v[i - 1] ** 2 - v[i] ** 2).toBeLessThan(12.001);
    expect(ecartsPaquet(A.paquet, A.paquet)).toEqual([]); expect(ecartsPaquet(A.paquet, avec(A, { nom: 'neuf' }).paquet)).toEqual(['neuf']);
    expect(chemin(P, sims, true).length).toBeGreaterThan(100);
  });
});
