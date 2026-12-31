// T1261 : l'aperçu d'un lien du jeu dans une messagerie. Elle lit la page brute, sans exécuter son script : balises écrites en dur, dans
// la page du jeu et dans la page légère à partager (public/jouer.html), image à une adresse complète.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { poserTextes } from '../src/jeu/vite-textes';

const lire = f => fs.readFileSync(new URL(`../${f}`, import.meta.url));
const ADRESSE = 'https://guillim.github.io/projet-obelisque/';
const PAGES = { 'index.html': ADRESSE, 'public/jouer.html': `${ADRESSE}jouer` };
const balises = html => Object.fromEntries([...html.matchAll(/<meta (?:name|property)="((?:og|twitter):[\w:]+|description)" content="([^"]*)">/g)].map(m => [m[1], m[2]]));
const ATTENDUES = ['description', 'og:type', 'og:locale', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card'];

// largeur et hauteur d'un JPEG : premier segment de trame (SOF0 à SOF2)
const taille = b => {
  for (let i = 2; i < b.length;) { const s = b[i + 1]; if (s >= 0xc0 && s <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); }
  return null;
};

describe('aperçu du lien partagé', () => {
  it.each(Object.entries(PAGES))('%s porte toutes les balises, non vides, avant le premier script', (f, adresse) => {
    // la construction ajoute à la page du jeu le script des langues : il doit rester après les balises
    const html = f === 'index.html' ? poserTextes(lire(f).toString()) : lire(f).toString(), b = balises(html.slice(0, html.indexOf('<script')));
    expect(Object.keys(b).sort()).toEqual([...ATTENDUES].sort());
    for (const n of ATTENDUES) expect(b[n], n).not.toBe('');
    expect(b['og:url']).toBe(adresse);
    expect(b['og:description']).toBe(b.description);
    expect(b['twitter:card']).toBe('summary_large_image');
  });
  it('les deux pages disent la même chose, à leur adresse près', () => {
    const [jeu, jouer] = Object.keys(PAGES).map(f => ({ ...balises(lire(f).toString()), 'og:url': '' }));
    expect(jouer).toEqual(jeu);
  });
  it('l\'image existe, aux dimensions dites, sous 200 Ko, et part avec la page', () => {
    const b = balises(lire('index.html').toString()), image = b['og:image'];
    // un numéro dans le nom : les messageries gardent l'image par son adresse
    expect(image).toMatch(/^https:\/\/guillim\.github\.io\/projet-obelisque\/partage-v\d+\.jpg$/);
    const nom = image.slice(ADRESSE.length), jpg = lire(`public/${nom}`);
    expect(taille(jpg)).toEqual([1200, 630]);
    expect([b['og:image:width'], b['og:image:height'], b['og:image:type']]).toEqual(['1200', '630', 'image/jpeg']);
    expect(jpg.length).toBeLessThan(200 * 1024);
    const liste = lire('../deploy/publication.mjs').toString().match(/^const liste = \[(.*)\];$/m)[1];
    expect(liste).toContain(`'${nom}'`);
    expect(liste).toContain('\'jouer.html\'');
  });
  it('jouer.html reste légère et mène au jeu en gardant paramètres et ancre', () => {
    const brut = lire('public/jouer.html'), html = brut.toString();
    // certaines messageries renoncent au-delà de 2 Mio
    expect(brut.length).toBeLessThan(8 * 1024);
    expect(html).not.toMatch(/http-equiv/i);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]), allees = [];
    expect(scripts).toHaveLength(1);
    const location = { search: '?graine=3', hash: '#boucle', replace: u => allees.push(new URL(u, `${ADRESSE}jouer?graine=3#boucle`).href) };
    new Function('location', scripts[0])(location);
    expect(allees).toEqual([`${ADRESSE}?graine=3#boucle`]);
    // le lien de secours aussi, au moment où on le touche ; sans script il ouvre le jeu tout court
    const [, href, geste] = html.match(/<a href="([^"]*)" onclick="([^"]*)">Jouer<\/a>/), lien = new URL(href, `${ADRESSE}jouer`);
    expect(lien.href).toBe(ADRESSE);
    new Function('location', geste).call(lien, location);
    expect(lien.href).toBe(`${ADRESSE}?graine=3#boucle`);
  });
});
