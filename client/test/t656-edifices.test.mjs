// T656, étape 2 : fin de la rue de Maubeuge. Les édifices sont en relief, pas en aplats : arcades de l'annexe de la gare creusées de
// 0,5 m derrière le nu du mur, une par travée ; mur-pont à trois piles et deux arches ouvertes sur la chaussée ; grille à lances devant
// la cour des taxis ; un style par immeuble récent. Sur le paquet v1 : aucun sommet derrière le nu du mur (baies posées 5 cm devant),
// aucune pile (pont plein de 6 à 13 m), aucune lance (potelets de 1,05 m) : les trois premiers essais y échouent (raisonné, non rejoué).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const texte = f => fs.readFileSync(new URL(`../../tools/lieux/${f}`, import.meta.url), 'utf8');
const style = JSON.parse(texte('maubeuge4/fiche.json')).paquet.style, [OX, OY, CAP] = style.repere, A = (CAP - 90) * Math.PI / 180, c = Math.cos(A), s = Math.sin(A);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
// tous les sommets du paquet dans le repère du dessin : [x, y, hauteur]
const P = (await charger('maubeuge4')).paquet, V = [];
for (const m of P.mailles) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }

describe('T656 : édifices de la fin de la rue de Maubeuge', () => {
  it('chaque arcade de l’annexe de la gare est creusée de 0,5 m, vitrage au fond', () => {
    // le front ouest de l'annexe (relevé) : de (8,4 ; 96,0) à (8,7 ; -1,0), la rue à l'ouest ; une arcade par travée de `pas` mètres
    const a = [8.4, 96.0], b = [8.7, -1.0], L = Math.hypot(b[0] - a[0], b[1] - a[1]), v = style.volumes.find(q => q.genre === 'arcades'), nb = Math.round(L / v.pas), w = L / nb;
    const nu = y => a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]);
    const fond = V.filter(([x, y, z]) => z > 0.7 && z < v.rdc - 1 && x - nu(y) > 0.44 && x - nu(y) < 0.52);
    for (let j = 0; j < nb; j++) {
      const yc = a[1] - (j + 0.5) * w, n = fond.filter(q => Math.abs(q[1] - yc) < 1.7).length;
      expect(n, `travée ${j} (y ${yc.toFixed(1)})`).toBeGreaterThanOrEqual(8);
    }
  });

  it('le mur-pont a trois piles et deux arches ouvertes sur la chaussée', () => {
    const q = style.pieces.find(p => p.genre === 'pont'), y0 = q.a[1], w = q.large / 2, xm = (q.a[0] + q.b[0]) / 2;
    const bas = V.filter(([x, y, z]) => Math.abs(y - y0) <= w + 0.05 && z > 0.5 && z < 3.0);
    // la pile du milieu (1,7 m), et celles des rives
    expect(bas.filter(([x]) => Math.abs(x - xm) < 0.9).length).toBeGreaterThan(0);
    expect(bas.filter(([x]) => x < q.a[0] + 0.8).length).toBeGreaterThan(0);
    expect(bas.filter(([x]) => x > q.b[0] - 0.8).length).toBeGreaterThan(0);
    // sous chaque arche, sur la chaussée, rien sous la naissance du cintre (3,3 m), à 0,2 m près des faces
    const sous = V.filter(([x, y, z]) => Math.abs(y - y0) < w - 0.2 && z > 0.3 && z < 3.2 && Math.abs(x - xm) > 1.4 && Math.abs(x - xm) < 4.4);
    expect(sous.length).toBe(0);
    // le sommet est à la hauteur de la fiche
    // son parapet arrive à la hauteur de la fiche (coin de la rive ouest), et rien ne dépasse entre les rives
    expect(V.filter(([x, y, z]) => Math.abs(x - q.a[0]) < 0.05 && Math.abs(y - y0) <= w + 0.15 && Math.abs(z - q.haut) < 0.05).length).toBeGreaterThan(0);
    expect(Math.max(...V.filter(([x, y]) => Math.abs(y - y0) <= w + 0.15 && x > q.a[0] + 1.5 && x < q.b[0] - 1.5).map(p => p[2]))).toBeLessThanOrEqual(q.haut + 0.05);
  });

  it('une grille à lances ferme la cour des taxis', () => {
    // la première boîte `grilles` : le bord est de l'aire le long de la cour ; un barreau tous les 0,35 m, pointe à 2,62 m
    const [, y0, , y1] = style.grilles[0], bord = style.aire[0][2] + 0.6, pointes = V.filter(([x, y, z]) => Math.abs(x - bord) < 0.25 && y > y0 + 6 && y < y1 - 2 && z > 2.55 && z < 2.7);
    expect(pointes.length).toBeGreaterThanOrEqual(Math.floor((y1 - y0 - 8) / 0.35 * 0.9));
  });

  it('chaque immeuble récent a son style, et la fiche ne nomme que des styles du constructeur', () => {
    const code = texte('commun/chapelle.py'), noms = style.volumes.filter(q => q.genre === 'immeuble').flatMap(q => [q.facade, ...(q.tranches || []).map(t => t[2])]);
    expect(noms.length).toBeGreaterThanOrEqual(7);
    expect(new Set(noms).size).toBe(noms.length);
    for (const n of noms) expect(code, n).toContain(`'${n}': {'outil': `);
  });
});
