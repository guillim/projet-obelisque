// T1432 : vingt parties entières entre bots, sans dessin : personne ne reste bloqué, les deux sites servent, ni l'attaque ni la
// défense n'écrase l'autre, les manches finissent de plusieurs façons ; coût moyen et pire d'un pas affichés.
import { describe, expect, it } from 'vitest';
import { Partie } from '../../shared/assaut/partie';
import type { Niveau } from '../../shared/assaut/types';

const PARTIES = 20;
const rien = new Map();

export function jouer(graine: number, niveau: Niveau, mesure?: number[]) {
  const p = new Partie({ graine, niveau, parEquipe: 4, humains: [] });
  const ancre = p.etat.soldats.map(s => ({ x: s.x, y: s.y, pas: 0 }));
  const r = { pas: 0, bloque: 0, ou: '', attaque: 0, defense: 0, raisons: {} as Record<string, number>, sites: { A: 0, B: 0 }, causes: {} as Record<string, number>, tirs: 0, grenades: 0 };
  while (p.etat.phase !== 'finPartie' && r.pas < 60 * 60 * 30) {
    const t = performance.now();
    p.pas(rien);
    mesure?.push(performance.now() - t);
    r.pas++;
    for (const e of p.evenements) {
      if (e.type === 'finManche') { r[e.camp]++; r.raisons[e.raison] = (r.raisons[e.raison] ?? 0) + 1; }
      else if (e.type === 'poseFin') r.sites[e.site]++;
      else if (e.type === 'mort') r.causes[e.cause] = (r.causes[e.cause] ?? 0) + 1;
      else if (e.type === 'tir') r.tirs++;
      else if (e.type === 'grenade' && e.phase === 'eclat') r.grenades++;
    }
    for (const s of p.etat.soldats) {
      const a = ancre[s.id], dx = s.x - a.x, dy = s.y - a.y;
      if (!p.enRoute(s.id) || p.etat.phase === 'achat' || dx * dx + dy * dy > 0.25) { a.x = s.x; a.y = s.y; a.pas = r.pas; }
      else if (r.pas - a.pas > r.bloque) { r.bloque = r.pas - a.pas; r.ou = `graine ${graine} soldat ${s.id} en ${s.x.toFixed(1)}, ${s.y.toFixed(1)}`; }
    }
  }
  return { p, r };
}

describe('bots de l\'Assaut', () => {
  it('vingt parties : personne ne reste bloqué, deux sites, équilibre, fins variées', () => {
    const mesure: number[] = [];
    const total = { attaque: 0, defense: 0, A: 0, B: 0, bloque: 0, ou: '', manches: 0, duree: 0, tirs: 0, grenades: 0, raisons: {} as Record<string, number>, causes: {} as Record<string, number> };
    for (let g = 1; g <= PARTIES; g++) {
      const { p, r } = jouer(g * 7919, (['facile', 'normal', 'difficile'] as const)[g % 3], mesure);
      expect(p.etat.phase).toBe('finPartie');
      total.attaque += r.attaque; total.defense += r.defense; total.A += r.sites.A; total.B += r.sites.B;
      total.duree += r.pas / 60; total.tirs += r.tirs; total.grenades += r.grenades;
      if (r.bloque > total.bloque) { total.bloque = r.bloque; total.ou = r.ou; }
      for (const [k, v] of Object.entries(r.raisons)) total.raisons[k] = (total.raisons[k] ?? 0) + v;
      for (const [k, v] of Object.entries(r.causes)) total.causes[k] = (total.causes[k] ?? 0) + v;
    }
    total.manches = total.attaque + total.defense;
    // Les premiers pas paient la mise en route du moteur : écartés du pire.
    const apres = mesure.slice(600).sort((a, b) => a - b);
    const moyenne = apres.reduce((s, v) => s + v, 0) / apres.length;
    const cout = { pas: mesure.length, moyenne: +moyenne.toFixed(4), p999: +apres[Math.floor(apres.length * 0.999)].toFixed(3), pire: +apres[apres.length - 1].toFixed(2) };
    console.log(JSON.stringify(total), JSON.stringify(cout));
    expect(total.bloque, total.ou).toBeLessThan(300);
    const part = total.attaque / total.manches;
    expect(part).toBeGreaterThan(0.35);
    expect(part).toBeLessThan(0.65);
    expect(total.A).toBeGreaterThan(total.manches * 0.05);
    expect(total.B).toBeGreaterThan(total.manches * 0.05);
    // Le temps écoulé est rare entre bots (vérifié dans les règles) : trois fins au moins doivent se voir ici.
    for (const raison of ['elimination', 'explosion', 'desamorcage']) expect(total.raisons[raison] ?? 0, raison).toBeGreaterThan(0);
    // Large marge sur la cible (0,15 ms) : la mesure partage la machine avec les autres essais.
    expect(moyenne).toBeLessThan(0.5);
  });
});
