import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// T1288 : la page entière s'effaçait pendant le saut de l'Arc. Le code posait sur <body> la classe « vol », que l'écran de chargement
// (client/index.html) anime pour ses dessins. Aucune classe posée sur <body> ne doit être une classe qu'index.html vise sans dire « body ».

/** Les classes que le code pose sur <body> : classList.add ou toggle (aussi par un alias de la liste) et className. */
function classesPosees(code: string, fichier: string): string[] {
  const source = ts.createSourceFile(fichier, code, ts.ScriptTarget.Latest, true), posees: string[] = [], listes = new Set<string>();
  const estBody = (n: ts.Node) => /^(document\.)?body$/.test(n.getText(source));
  const estListe = (n: ts.Node) => listes.has(n.getText(source)) || (ts.isPropertyAccessExpression(n) && n.name.text === 'classList' && estBody(n.expression));
  const lire = (n: ts.Expression): void => {
    if (ts.isStringLiteralLike(n)) posees.push(...n.text.split(/\s+/).filter(Boolean));
    else if (ts.isConditionalExpression(n)) { lire(n.whenTrue); lire(n.whenFalse); }
    // un nom calculé échapperait au contrôle : il fait échouer l'essai
    else posees.push(`(non lu : ${fichier} ${n.getText(source)})`);
  };
  const voir = (n: ts.Node): void => {
    if (ts.isVariableDeclaration(n) && n.initializer && estListe(n.initializer)) listes.add(n.name.getText(source));
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && estListe(n.expression.expression)) {
      const f = n.expression.name.text;
      if (f === 'add') n.arguments.forEach(lire);
      if (f === 'toggle') lire(n.arguments[0]);
      if (f === 'replace') lire(n.arguments[1]);
    }
    if (ts.isBinaryExpression(n) && ts.isPropertyAccessExpression(n.left) && n.left.name.text === 'className' && estBody(n.left.expression)) lire(n.right);
    ts.forEachChild(n, voir);
  };
  voir(source);
  return posees;
}

/** Les sélecteurs de toutes les feuilles <style> de la page, sans les étapes des @keyframes. */
function selecteurs(page: string): string[] {
  const rendus: string[] = [];
  for (const [, css] of page.matchAll(/<style>([\s\S]*?)<\/style>/g)) {
    const pile: string[] = [];
    let debut = 0;
    const net = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (let i = 0; i < net.length; i++) {
      const c = net[i];
      if (c !== '{' && c !== '}' && c !== ';') continue;
      const tete = net.slice(debut, i).trim();
      debut = i + 1;
      if (c === '}') pile.pop();
      else if (c === '{') {
        if (tete && !tete.startsWith('@') && !pile.some(p => p.includes('keyframes'))) rendus.push(...tete.split(',').map(s => s.trim()));
        pile.push(tete);
      }
    }
  }
  return rendus;
}

/** Le premier maillon d'un sélecteur est le seul qui peut désigner <body> : rien d'autre que <html> ne le contient. */
function vise(selecteur: string, classe: string): boolean {
  const maillons = selecteur.replace(/\s*([>+~])\s*/g, ' ').split(/\s+/);
  while (maillons.length && /^(html\b|:root)/.test(maillons[0])) maillons.shift();
  const premier = (maillons[0] ?? '').replace(/:{1,2}[\w-]+(\([^)]*\))?/g, '');
  // un identifiant ou une autre balise ne désigne pas <body> ; « body.x » le nomme et c'est donc voulu
  return /^\*?(\.[\w-]+)+$/.test(premier) && premier.split('.').includes(classe);
}

function collisions(page: string, classes: Iterable<string>): string[] {
  const tous = selecteurs(page);
  return [...classes].flatMap(c => tous.filter(s => vise(s, c)).map(s => `${c} : ${s}`));
}

// le texte des fichiers, sans les grandes tables de données
const sources = import.meta.glob(['../src/**/*.ts', '!../src/**/*-data.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const posees = new Set(Object.entries(sources).flatMap(([f, code]) => classesPosees(code, f)));
const page = Object.values(import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];

describe('classes posées sur <body>', () => {
  it('le relevé voit les façons dont le code les pose', () => {
    // toggle par document.body, add par l'alias « body », toggle par un alias de la liste
    for (const c of ['arc', 'gp', 'noel']) expect(posees).toContain(c);
    expect(classesPosees("document.body.className = a ? 'x y' : 'z'; body.classList.add('u', 'v')", 'f.ts')).toEqual(['x', 'y', 'z', 'u', 'v']);
  });

  it('une classe nue de la page est prise, une classe réservée à un autre élément ne l’est pas', () => {
    const faux = '<style>.vol{animation:a 1s}@media (x){.vol svg,.envol svg{color:red}}.la>.saut{top:0}body.car #x{top:0}@keyframes a{to{opacity:0}}</style>';
    expect(collisions(faux, ['vol', 'saut', 'car', 'to'])).toEqual(['vol : .vol', 'vol : .vol svg']);
  });

  it('aucune n’est aussi une classe nue de client/index.html', () => {
    expect(collisions(page, posees)).toEqual([]);
  });
});
