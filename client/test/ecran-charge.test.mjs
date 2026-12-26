// T458 — l'écran de chargement vivant, sans navigateur : le script « place » d'index.html et jeu/ecran-charge.ts tournent sur une page
// factice (juste ce qu'ils touchent). Le dessin et le mouvement se jugent sur captures.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { scriptsCourts } from '../vite.config.ts';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const style = page.slice(page.indexOf('<style>'), page.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
const script = page.match(/<script id="place">([\s\S]*?)<\/script>/)[1];
const TOUR = 3600, ETAPES = ['page', 'sol', 'monuments', 'facades', 'arbres', 'mobilier', 'voitures', 'personnes', 'concert', 'lumiere', 'photos', 'matieres', 'reglage'];

let EC, c, T, minuteries, spans, pieces, noeuds, animees;
const el = () => { const cl = new Set(); return { dataset: {}, style: {}, textContent: '', className: '', classList: { add: x => cl.add(x), contains: x => cl.has(x) } }; };
/** Emplacement visible à l'instant T, comme le montre l'animation CSS. */
const lu = () => spans[Math.floor(T / TOUR) % spans.length].textContent;
/** Laisse passer `ms` de 100 en 100 ; `bloque` : le fil principal ne fait rien tourner. */
const passer = (ms, bloque = false, vus = []) => { for (let i = 0; i < ms; i += 100) { T += 100; if (!bloque) for (const m of minuteries) if (m.actif && T - m.der >= m.ms) { m.der = T; m.f(); } if (vus.at(-1) !== lu()) vus.push(lu()); } return vus; };

async function monter({ reduites = false, src = script } = {}) {
  T = 0; minuteries = []; animees = !reduites; spans = Array.from({ length: 6 }, el); pieces = [];
  if (animees) spans[0].getAnimations = () => [{ startTime: 0 }];
  noeuds = { '.barre i': el(), '.barre s': el(), '.reste': el(), '#tab': { set innerHTML(h) { pieces = [...h.matchAll(/data-p="([\d.]+)" class="([^"]*)"/g)].map(m => { const e = el(); e.dataset.p = m[1]; e.className = m[2]; return e; }); }, get innerHTML() { return ''; } } };
  c = Object.assign(el(), { querySelector: s => noeuds[s], querySelectorAll: s => (s === '.dits span' ? spans : pieces) });
  vi.stubGlobal('document', { getElementById: id => (id === 'charge' ? c : null) }); vi.stubGlobal('window', globalThis); vi.stubGlobal('location', { hash: '' });
  vi.stubGlobal('performance', { now: () => T });
  new Function('document', 'setInterval', 'clearInterval', 'performance', src)(document, (f, ms) => minuteries.push({ f, ms, der: T, actif: true }), n => { minuteries[n - 1].actif = false; }, performance);
  vi.resetModules(); EC = await import('../src/jeu/ecran-charge.ts');
}
const larg = () => +(noeuds['.barre i'].style.transform ?? 'scaleX(0)').match(/[\d.]+/)[0], reste = () => noeuds['.reste'].textContent, posees = () => pieces.filter(p => p.classList.contains('la')).length;
beforeEach(() => monter());
afterEach(() => { vi.unstubAllGlobals(); });

describe('T458 : phrases', () => {
  it('trois au moins par étape (« page » : celles de la page en plus), toutes différentes, courtes, sans le secret', () => {
    const toutes = [...Object.values(EC.PHRASES).flat(), ...EC.ASTUCES, ...script.match(/fond = \[([\s\S]*?)\];/)[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(x => (Array.isArray(x) ? x[1] : x));
    expect(Object.keys(EC.PHRASES)).toEqual(ETAPES);
    for (const e of ETAPES) expect(EC.PHRASES[e].length, e).toBeGreaterThanOrEqual(e === 'page' ? 2 : 3);
    expect(toutes.length).toBeGreaterThan(45); expect(new Set(toutes).size).toBe(toutes.length);
    for (const x of toutes) { expect(x.length, x).toBeLessThanOrEqual(58); expect(x).not.toMatch(/nuit|passage|cabine|mosaïque|Noël|festival|cube/i); }
  });
  it('60 s de chargement : jamais deux fois la même, 3 à 4 s chacune, et chaque étape longue a la sienne', () => {
    const vus = []; ETAPES.forEach((e, i) => { EC.avancer(i / 13, e, 60 - i * 4.6); passer(4600, false, vus); });
    expect(vus.length).toBeGreaterThanOrEqual(16); expect(new Set(vus).size).toBe(vus.length); expect(vus.every(x => x)).toBe(true);
    for (const e of ETAPES.slice(1)) expect(vus.some(v => EC.PHRASES[e].some(p => v === `On ${p}…`) || v.startsWith('Astuce : ')), e).toBe(true);
    expect(vus.some(v => v.startsWith('Astuce : '))).toBe(true);
  });
  it('fil principal bloqué 15 s : le défilé continue sans répétition ; après, il reprend sur la suite', () => {
    EC.avancer(0.2, 'sol', 40); const vus = passer(15000, true); expect(new Set(vus).size).toBe(vus.length); expect(vus.length).toBe(5);
    passer(12000, false, vus); expect(new Set(vus).size).toBe(vus.length);
  });
  it('jamais le texte affiché, ni celui qui va paraître, n\'est changé par une étape nouvelle', () => {
    passer(3000); const k = [0, 1].map(i => spans[i].textContent); EC.avancer(0.3, 'sol', 20); expect([0, 1].map(i => spans[i].textContent)).toEqual(k);
    expect(EC.PHRASES.sol.map(p => `On ${p}…`)).toContain(spans[2].textContent);
  });
  it('animations réduites : une phrase à la fois, dans le premier emplacement', async () => {
    await monter({ reduites: true }); const a = spans[0].textContent; expect(a).toMatch(/^On /); T = 5000; EC.avancer(0.3, 'sol', 20); expect(spans[0].textContent).not.toBe(a);
  });
});

describe('T458 : avancement', () => {
  it('la barre et la place n\'ont jamais de recul ; valeurs hors bornes et clé inconnue sans effet', () => {
    let b = 0, p = 0;
    for (const x of [0.1, 0.3, 0.2, NaN, -1, 0.55, 0.5, 0.9, 7]) { EC.avancer(x, x === 0.3 ? 'inconnue' : 'sol', null); expect(larg()).toBeGreaterThanOrEqual(b); expect(posees()).toBeGreaterThanOrEqual(p); b = larg(); p = posees(); }
    expect(b).toBe(1); expect(p).toBe(pieces.length); expect(pieces.length).toBeGreaterThan(35);
  });
  it('les pièces se posent tout au long : au moins une par tranche de 10 %', () => {
    let p = posees(); for (let i = 1; i <= 9; i++) { EC.avancer(i / 10, 'sol', null); expect(posees(), `${i * 10} %`).toBeGreaterThan(p); p = posees(); }
  });
  it('temps restant : rien quand on ne sait pas, jamais en hausse, effacé si l\'estimation s\'envole', () => {
    EC.avancer(0.1, 'sol', null); expect(reste()).toBe('');
    EC.avancer(0.2, 'sol', 33.2); expect(reste()).toBe('encore 35 s environ');
    EC.avancer(0.3, 'sol', 11.4); expect(reste()).toBe('encore 12 s environ');
    EC.avancer(0.35, 'sol', 15); expect(reste()).toBe('encore 12 s environ');
    EC.avancer(0.4, 'sol', 30); expect(reste()).toBe('');
    EC.avancer(0.5, 'sol', 9); expect(reste()).toBe('encore 9 s environ');
    EC.avancer(0.9, 'sol', 2); expect(reste()).toBe('encore quelques secondes');
    EC.avancer(0.95, 'sol', null); expect(reste()).toBe('');
  });
  it('T472 : plus long que prévu, l\'écran l\'avoue six secondes avec le nouveau temps, puis le compte reprend', () => {
    passer(1000); EC.avancer(0.2, 'sol', 9); EC.avancer(0.3, 'sol', 18, true); expect(reste()).toBe('On avait vu trop court : encore 18 s environ');
    passer(3000); EC.avancer(0.4, 'sol', 15); expect(reste()).toBe('On avait vu trop court : encore 15 s environ');
    passer(3500); EC.avancer(0.5, 'sol', 12); expect(reste()).toBe('encore 12 s environ'); EC.avancer(0.6, 'sol', 13); expect(reste()).toBe('encore 12 s environ');
  });
  it('page seule : le dessin commence, la barre se tait ; le jeu arrivé, il ne démarre plus seul ; écran retiré, plus rien ne tourne', () => {
    passer(12000); const p = posees(); expect(p).toBeGreaterThan(4); expect(p).toBeLessThan(pieces.length / 2); expect(larg()).toBe(0);
    c.style.display = 'none'; passer(1600); expect(minuteries.some(m => m.actif)).toBe(false);
  });
  it('« le réseau est peut-être coupé » s\'efface quand la page arrive enfin, pas quand le jeu l\'a demandé', () => {
    c.className = 'lent'; EC.avancer(0.1, 'sol', null); expect(c.className).toBe(''); c.className = 'lent'; EC.avancer(0.2, 'sol', null); expect(c.className).toBe('lent');
  });
  it('finir : barre pleine, place entière, fondu', () => { EC.finir(); expect(larg()).toBe(1); expect(posees()).toBe(pieces.length); expect(c.className).toBe('fini'); });
});

describe('T458 : rien ne coûte au fil principal', () => {
  it('toute animation et toute transition ne touchent que transform et opacity', () => {
    const cles = [...style.matchAll(/@keyframes [\w-]+\{((?:[^{}]*\{[^{}]*\})*)\}/g)]; expect(cles.length).toBe([...style.matchAll(/@keyframes/g)].length); expect(cles.length).toBeGreaterThan(10);
    for (const [, corps] of cles) for (const [, bloc] of corps.matchAll(/\{([^}]*)\}/g)) for (const d of bloc.split(';').filter(Boolean)) expect(['transform', 'opacity']).toContain(d.split(':')[0].trim());
    const tr = [...style.matchAll(/[{;]transition:([^;}]+)/g)].flatMap(m => m[1].replace(/\([^)]*\)/g, '').split(',').map(x => x.trim().split(' ')[0])).filter(x => x !== 'none!important');
    expect(tr.length).toBeGreaterThan(8); expect(new Set(tr)).toEqual(new Set(['transform', 'opacity']));
  });
  it('aucune animation à l\'intérieur d\'un dessin, aucun écouteur de fin de tour (une image du fil principal à chaque rafraîchissement)', () => {
    expect(style).not.toMatch(/(path|use|circle|ellipse| g)[^{},]*\{[^}]*(animation|transition)/); expect(script).not.toContain('<animate'); expect(script).not.toMatch(/addEventListener|requestAnimationFrame/);
  });
  it('scripts publiés raccourcis : mêmes effets, commentaires partis, script du jeu intact', async () => {
    const jeu = '<script type="module">// $& a\nx( 1 )</script>', r = scriptsCourts(`<script id="place">${script}</script>${jeu}`), court = r.match(/<script id="place">([\s\S]*?)<\/script>/)[1];
    expect(r.endsWith(jeu)).toBe(true); expect(court.length).toBeLessThan(script.length * 0.85); expect(court).not.toContain('T458');
    await monter({ src: court }); EC.avancer(1, 'sol', null); expect(posees()).toBe(pieces.length); expect(spans[1].textContent).toMatch(/…$|^Astuce/);
  });
});
