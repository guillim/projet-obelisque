// T555 : chaque lieu en jeu a sa liste d'édifices notables (docs/lieux/notables.md), et chaque rang 1 ou 2 son état.
// `candidats.json` : écrit par `lieu.py <nom> --notables` ; `notables.json` : tenu à la main. Ni relevé brut ni navigateur ici.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const TOP = path.resolve(import.meta.dirname, '../..'), LIEUX = path.join(TOP, 'tools/lieux');
const json = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
const PLANS = ['PLAN.md', 'PLAN-archive.md'].map(f => fs.readFileSync(path.join(TOP, f), 'utf8')).join('\n');
const ETATS = ['fait', 'à faire', 'pas visible', 'rien de particulier'];

/** Emprise [x0, y0, x1, y1] de l'aire, boîtes tournées comprises. */
export function emprise(aire) {
  const e = [1e9, 1e9, -1e9, -1e9];
  for (const [x, y, a, b, deg = 0] of aire) {
    const c = Math.abs(Math.cos(deg * Math.PI / 180)), s = Math.abs(Math.sin(deg * Math.PI / 180)), w = a * c + b * s, h = a * s + b * c;
    e[0] = Math.min(e[0], x - w); e[1] = Math.min(e[1], y - h); e[2] = Math.max(e[2], x + w); e[3] = Math.max(e[3], y + h);
  }
  return e;
}

/** « fichier nom » : le fichier existe et contient le nom. */
function piece(p) {
  const [f, ...mots] = String(p ?? '').split(' '), abs = path.join(TOP, f);
  return !!f && mots.length > 0 && fs.existsSync(abs) && fs.statSync(abs).isFile() && fs.readFileSync(abs, 'utf8').includes(mots.join(' '));
}

/** Défauts des deux listes d'un lieu, en clair ; vide si tout est bon. */
export function defauts(candidats, notables, aire) {
  if (!candidats) return ['candidats.json absent : lieu.py <nom> --notables'];
  if (!notables) return ['notables.json absent : lieu.py <nom> --notables, puis le remplir'];
  const out = [], refs = new Set(notables.liste.map(o => o.osm));
  for (const c of candidats.liste) if (!refs.has(c.osm)) out.push(`${c.nom} (${c.osm}) : candidat absent de notables.json`);
  if (aire) { const e = emprise(aire), d = Math.max(candidats.emprise[0] - e[0], candidats.emprise[1] - e[1], e[2] - candidats.emprise[2], e[3] - candidats.emprise[3]);
    if (d > 30) out.push(`le lieu a grandi de ${Math.round(d)} m : refaire lieu.py <nom> --notables`); }
  for (const o of notables.liste) {
    const non = m => out.push(`${o.nom} : ${m}`);
    if (![1, 2, 3].includes(o.rang)) non('rang attendu : 1, 2 ou 3');
    if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) non('position absente');
    if (!ETATS.includes(o.etat)) { non(`état attendu : ${ETATS.join(', ')}`); continue; }
    if (o.etat === 'fait' && !piece(o.piece)) non(`pièce introuvable « ${o.piece} » (chemin, espace, nom qu'on y lit)`);
    if (o.etat === 'à faire' && !(/^[TB]\d+$/.test(o.tache ?? '') && new RegExp(`\\b${o.tache}\\b`).test(PLANS))) non(`tâche introuvable dans PLAN.md « ${o.tache} »`);
    if ((o.etat === 'pas visible' || o.etat === 'rien de particulier') && !((o.raison ?? '').length >= 12)) non('raison absente');
    if (o.rang < 3) {
      if (o.etat !== 'fait' && o.etat !== 'à faire') non(`un rang ${o.rang} est « fait » ou « à faire » ; « ${o.etat} » est un rang 3`);
      if ((o.traits ?? []).length !== 3 || o.traits.some(t => t.length < 5)) non('trois traits attendus');
      if (!(o.sources ?? []).length) non('source absente');
    }
  }
  return out;
}

const enJeu = fs.readdirSync(LIEUX).filter(n => { const f = json(path.join(LIEUX, n, 'fiche.json')); return f && !f.horsJeu; });
const aire = n => n === 'concorde' ? null : json(path.join(LIEUX, n, 'fiche.json')).catalogue.aire;
const lire = n => ['candidats', 'notables'].map(f => json(path.join(LIEUX, n, f + '.json')));

describe('édifices notables (T555)', () => {
  it('les lieux en jeu sont ceux du catalogue', () => {
    const cat = fs.readFileSync(path.join(TOP, 'shared/lieux/index.ts'), 'utf8');
    expect(enJeu.length).toBeGreaterThan(5);
    for (const n of enJeu) expect(cat).toContain(`'./${n}'`);
  });
  for (const n of ['concorde', ...enJeu]) it(`${n} : liste complète, chaque rang 1 ou 2 fait ou à faire`, () => { expect(defauts(...lire(n), aire(n))).toEqual([]); });

  it('le contrôle échoue sur chaque oubli', () => {
    const [c, n] = lire('augustin'), a = aire('augustin'), copie = () => structuredClone(n);
    const avec = f => { const m = copie(); f(m.liste.find(o => o.rang === 1 && o.etat === 'fait'), m); return defauts(c, m, a); };
    expect(defauts(null, n, a)).toHaveLength(1);
    expect(defauts(c, null, a)).toHaveLength(1);
    expect(avec((o, m) => { m.liste.splice(m.liste.findIndex(q => q.osm === c.liste[0].osm), 1); })).toHaveLength(1);
    expect(avec(o => { o.etat = ''; })).toHaveLength(1);
    expect(avec(o => { o.piece = 'tools/lieux/lieu.py piece_qui_n_existe_pas'; })).toHaveLength(1);
    expect(avec(o => { o.etat = 'à faire'; o.tache = 'B99999'; })).toHaveLength(1);
    expect(avec(o => { o.etat = 'rien de particulier'; o.raison = 'immeuble courant'; })).toHaveLength(1);
    expect(avec(o => { o.traits.pop(); })).toHaveLength(1);
    expect(defauts(c, n, [...a, [-900, 1100, 60, 60]])).toHaveLength(1);
  });
});
