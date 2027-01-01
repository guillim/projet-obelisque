// T656, étape 5 : `maubeuge4` raccordé à `maubeuge3`. Chaque paquet dessine sa barrière et la vue lointaine de l'autre, tirée du paquet de
// l'autre ; un immeuble n'est dessiné que par un des deux lieux ; la pile centrale de la passerelle est sur un îlot bordé, le passage libre
// sous les deux arches ; des potelets seulement devant un pied d'immeuble ouvert ; les commerces portent des noms vérifiés.
// Sur les paquets d'avant (maubeuge3 v3, maubeuge4 v2) : ni `loin-maubeuge4-*` ni `repli-*`, les deux lieux dessinaient les fronts de part
// et d'autre de la porte, aucune bordure au milieu de la chaussée, des potelets devant les arcades, aucun commerce (raisonné, non rejoué).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { empreinte, SALIS } from './lieu/empreintes.mjs';
import { charger } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

const texte = f => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const fiche = n => JSON.parse(texte(`tools/lieux/${n}/fiche.json`));
const F3 = fiche('maubeuge3'), F4 = fiche('maubeuge4'), style = F4.paquet.style, [OX, OY, CAP] = style.repere, A = (CAP - 90) * Math.PI / 180, c = Math.cos(A), s = Math.sin(A);
// le repère de `maubeuge4` est celui de la porte : x de côté (vers l'est), y la profondeur au-delà de la porte
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const M3 = await charger('maubeuge3'), M4 = await charger('maubeuge4');
const sommets = (P, garde) => { const V = []; for (const m of P.mailles) { if (m.modele || !garde(m.nom)) continue; const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); } return V; };
const noms = P => P.mailles.map(m => m.nom);

describe('T656 : raccord de maubeuge4 à maubeuge3', () => {
  it('B1047 : au-delà de la porte, la chaussée garde l’ombre de l’immeuble que `maubeuge3` dessine', () => {
    // l'immeuble de l'ouest est chez le voisin : sans `ombre_voisin`, une bande de soleil barrait la rue (ombre 0 à 10 sur 255 de 7 à 11 m)
    const jeu = (x, y) => [OX + x * c - y * s, OY + x * s + y * c], ombre = (x, y) => sol(M4.paquet, ['maubeuge4-sol'], ...jeu(x, y)).ombre;
    for (const x of [-3, 0, 3, 6]) for (let y = 7; y <= 13; y++) expect(Math.abs(ombre(x, y) - ombre(x, 24)), `${x} ; ${y}`).toBeLessThanOrEqual(10);
  });
  it('chaque paquet dessine sa barrière et la vue lointaine de l’autre, que le catalogue nomme', () => {
    const loin = noms(M3.paquet).filter(n => n.startsWith('loin-maubeuge4-')), repli = noms(M4.paquet).filter(n => n.startsWith('repli-'));
    expect(noms(M3.paquet)).toContain('porte-maubeuge4'); expect(noms(M4.paquet)).toContain('porte');
    expect(loin).toEqual(expect.arrayContaining(['loin-maubeuge4-sol', 'loin-maubeuge4-volumes', 'loin-maubeuge4-mur']));
    expect(repli).toEqual(expect.arrayContaining(['repli-sol', 'repli-volumes', 'repli-mur']));
    expect([...M4.cat.remplace].sort()).toEqual(loin.map(n => 'zone-maubeuge3-' + n).sort());
    expect([...M4.cat.repli].sort()).toEqual([...repli].sort());
    expect(M4.cat.parent).toBe('maubeuge3');
  });

  it('la barrière du parent est à moins de 1 m au-delà de la porte, celle de l’enfant avant son aire', () => {
    const y3 = sommets(M3.paquet, n => n === 'porte-maubeuge4').map(q => q[1]), y4 = sommets(M4.paquet, n => n === 'porte').map(q => q[1]);
    expect(Math.min(...y3)).toBeGreaterThan(0); expect(Math.max(...y3)).toBeLessThan(1.0);
    expect(Math.max(...y4)).toBeLessThan(-3.0); expect(Math.min(...y4)).toBeGreaterThan(-4.0);
  });

  it('de part et d’autre de la porte, un front n’est dessiné que par un des deux lieux', () => {
    const haut = (P, pre) => sommets(P, n => pre.some(q => n.startsWith(q))).filter(([x, y, z]) => z > 3 && Math.abs(y) < 24 && Math.abs(x) > 6 && Math.abs(x) < 16);
    const a = haut(M3.paquet, ['maubeuge3-murs']), b = haut(M4.paquet, ['maubeuge4-murs', 'maubeuge4-volumes']);
    expect(a.length).toBeGreaterThan(50); expect(b.length).toBeGreaterThan(50);
    for (const cote of [-1, 1]) {
      const cases = V => new Set(V.filter(q => Math.sign(q[0]) === cote).map(q => Math.floor(q[1] / 2)));
      const A3 = cases(a), A4 = cases(b), communs = [...A3].filter(k => A4.has(k));
      // un mitoyen peut tomber dans une case de 2 m commune ; pas plus
      expect(communs.length, `côté ${cote} : tranches de 2 m dessinées deux fois ${communs.map(k => k * 2).join(' ')}`).toBeLessThanOrEqual(2);
    }
  });

  it('la pile centrale de la passerelle est sur un îlot bordé, annoncé par des zébras, et les deux arches sont libres', () => {
    const q = style.pieces.find(p => p.genre === 'pont'), y0 = q.a[1], L = q.b[0] - q.a[0];
    const piles = M4.paquet.sim.solides.filter(o => o.tag === 'zone-pavillon').map(o => [...lieu(o.x, o.y), o.hw]).sort((u, v) => u[0] - v[0]);
    expect(piles.length).toBe(3);
    const [g, m, d] = piles;
    expect(Math.abs(m[0] - (q.a[0] + L / 2))).toBeLessThan(0.05); expect(Math.abs(m[1] - y0)).toBeLessThan(0.05);
    // 6 m au moins entre deux piles, des deux côtés
    expect(m[0] - m[2] - (g[0] + g[2])).toBeGreaterThan(6); expect(d[0] - d[2] - (m[0] + m[2])).toBeGreaterThan(6);
    // la bordure de l'îlot entoure la pile, au milieu de la chaussée
    const bord = sommets(M4.paquet, n => n.startsWith('maubeuge4-bordures')).filter(([x, y]) => Math.abs(x - m[0]) < 1.6 && Math.abs(y - y0) < 8.5);
    expect(bord.length).toBeGreaterThanOrEqual(12);
    expect(Math.min(...bord.map(p => p[1]))).toBeLessThan(y0 - 6); expect(Math.max(...bord.map(p => p[1]))).toBeGreaterThan(y0 + 6);
    // des zébras peints avant et après l'îlot
    const peint = sommets(M4.paquet, n => n.startsWith('maubeuge4-peinture')).filter(([x]) => Math.abs(x - m[0]) < 2.1);
    expect(peint.filter(p => p[1] > y0 - 20 && p[1] < y0 - 8).length).toBeGreaterThanOrEqual(24);
    expect(peint.filter(p => p[1] > y0 + 8 && p[1] < y0 + 20).length).toBeGreaterThanOrEqual(24);
    // rien de solide ni de garé dans les deux couloirs de 2,6 m sous les arches, 14 m avant et après
    const dans = (x, y, r) => Math.abs(y - y0) < 14 + r && [-2.6, 3.6].some(xc => Math.abs(x - xc) < 1.3 + r);
    const genants = M4.paquet.sim.solides.filter(o => { const [x, y] = lieu(o.x, o.y); return o.tag !== 'zone-pavillon' && dans(x, y, Math.max(o.hw ?? 0, o.hh ?? 0)); });
    expect(genants.map(o => o.tag)).toEqual([]);
    const garees = (M4.paquet.vie.garees ?? []).filter(v => { const [x, y] = lieu(v[0], v[1]); return dans(x, y, 2.4); });
    expect(garees.length).toBe(0);
  });

  it('des potelets seulement devant un pied d’immeuble ouvert : aucun le long des arcades de l’annexe', () => {
    const pot = M4.paquet.sim.solides.filter(o => o.tag === 'zone-potelet').map(o => lieu(o.x, o.y));
    expect(pot.length).toBeGreaterThan(20);
    // le front ouest de l'annexe (relevé) : de (8,7 ; -1,0) à (8,4 ; 96,0)
    // jusqu'à la passerelle ; au-delà le bord de l'aire s'écarte de 0,6 m du mur et 14 potelets restent
    expect(pot.filter(([x, y]) => y > 0 && y < 70 && Math.abs(x - 8.55) < 1.6).length).toBe(0);
  });

  it('les commerces des deux lieux portent un nom marqué au tableau : cherché, repris de la table des marques, réel ou de métier', () => {
    const releve = texte('docs/lieux/commerces.md');
    for (const [F, attendus] of [[F4, ['triangle', 'herisson']], [F3, ['renoncule', 'orvia', 'interim', 'technique']]]) {
      const B = F.paquet.style.boutiques, poses = new Set(F.paquet.style.commerces.map(q => q.at(-1)));
      for (const k of attendus) {
        expect(poses.has(k), k).toBe(true);
        const nom = B[k].nom.replace('\'', '’');
        expect(['✓', '(métier)', '(repris)', '(réel)'].some(m => releve.includes(`${nom} ${m}`)), nom).toBe(true);
      }
    }
    // B980 : les métiers de quartier remplacent les pièces d'emprunt
    const B3 = F3.paquet.style.boutiques;
    expect(['croisette', 'sylvestria', 'lucioles', 'wombat', 'cadence', 'siphon', 'faubourgs'].map(k => B3[k].metier)).toEqual(['epicerie', 'epicerie', 'cave', 'laverie', 'laverie', 'outils', 'agence']);
    expect(B3.renoncule.metier).toBe('fleurs'); expect(B3.orvia.metier).toBe('emploi');
  });

  // T1310 : `maubeuge3` montre des murs de `maubeuge4` avec son propre atlas, et l'inverse : sali d'un seul côté, le mur changeait de lumière à la porte
  it('les deux paquets portent la même image de façade, salie', () => {
    const image = p => empreinte(p.tex.find(q => q.nom === 'facade')); expect([image(M3.paquet), image(M4.paquet)]).toEqual([SALIS.maubeuge3.facade, SALIS.maubeuge4.facade]); expect(image(M3.paquet)).toBe(image(M4.paquet));
  });
});
