// T458 — l'écran de chargement vivant, sans navigateur : le script « place » d'index.html et jeu/ecran-charge.ts tournent sur une page
// factice (juste ce qu'ils touchent). Le dessin et le mouvement se jugent sur captures.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { scriptsCourts } from '../vite.config.ts';
import { PAGE } from '../src/jeu/textes.ts';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const style = page.slice(page.indexOf('<style>'), page.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
const script = page.match(/<script id="place">([\s\S]*?)<\/script>/)[1];
const ETAPES = ['page', 'sol', 'monuments', 'facades', 'arbres', 'mobilier', 'voitures', 'personnes', 'concert', 'lumiere', 'photos', 'matieres', 'reglage'];
/** Phrases écrites dans la page, par étape ; les astuces sous « astuce ». */
const PHRASES = Object.fromEntries(script.match(/`(page:[\s\S]*?)`/)[1].split('\n').map(l => { const [k, v] = l.split(':'); return [k, v.split('|').map(x => (k === 'astuce' ? `Astuce : ${x}.` : `On ${x}…`))]; }));

let EC, c, T, minuteries, lignes, defile, pieces, noeuds, dessin;
const el = () => { const cl = new Set(); return { dataset: {}, style: { setProperty(k, v) { this[k] = v; } }, textContent: '', className: '', classList: { add: x => cl.add(x), contains: x => cl.has(x) } }; };
/** Ligne dans la fenêtre à l'instant T, comme la montrent les poses données au compositeur (pendant le changement, éteint : la ligne quittée). */
const rang = () => { const u = (T % defile.duree) / defile.duree; let k = 0; defile.poses.forEach((q, i) => { if (q.offset <= u) k = i; }); return Math.round(-parseFloat(defile.poses[k].transform.slice(11)) * lignes.length / 100); };
const lu = () => lignes[rang()].textContent;
/** Laisse passer `ms` de 100 en 100 ; `bloque` : le fil principal ne fait rien tourner. `vus` : [texte, durée]. */
const passer = (ms, bloque = false, vus = []) => { for (let i = 0; i < ms; i += 100) { T += 100; if (!bloque) for (const m of minuteries) if (m.actif && T - m.der >= m.ms) { m.der = T; m.f(); } if (vus.at(-1)?.[0] !== lu()) vus.push([lu(), 0]); vus.at(-1)[1] += 100; } return vus; };
const textes = vus => vus.map(v => v[0]);

async function monter({ reduites = false, src = script, graine = 458 } = {}) {
  T = 0; minuteries = []; lignes = []; pieces = []; defile = null;
  const bande = { set innerHTML(h) { lignes = [...h.matchAll(/<span>/g)].map(el); }, get children() { return lignes; }, animate(poses, o) { defile = { poses, duree: o.duration, tours: o.iterations }; return { startTime: 0 }; } };
  noeuds = { '.dits p': bande, '.rue': el(), '.reste': el(), '#tab': { set innerHTML(h) { dessin = h; pieces = [...h.matchAll(/data-o="([\d.]+)" class="([^"]*)"/g)].map(m => { const e = el(); e.dataset.o = m[1]; e.className = m[2]; return e; }); }, get innerHTML() { return ''; } } };
  c = Object.assign(el(), { querySelector: s => noeuds[s], querySelectorAll: () => pieces });
  let g = graine; vi.spyOn(Math, 'random').mockImplementation(() => (g = (g * 16807) % 2147483647) / 2147483647);
  vi.stubGlobal('document', { getElementById: id => (id === 'charge' ? c : null) }); vi.stubGlobal('window', globalThis); vi.stubGlobal('location', { hash: '' });
  vi.stubGlobal('performance', { now: () => T }); vi.stubGlobal('matchMedia', () => ({ matches: reduites }));
  new Function('document', 'setInterval', 'clearInterval', 'performance', src)(document, (f, ms) => minuteries.push({ f, ms, der: T, actif: true }), n => { minuteries[n - 1].actif = false; }, performance);
  vi.resetModules(); EC = await import('../src/jeu/ecran-charge.ts');
}
const larg = () => +(noeuds['.rue'].style['--p'] ?? 0), reste = () => noeuds['.reste'].textContent, posees = () => pieces.filter(p => p.classList.contains('la')).length;
/** Étape unique : 60 s de 20 à 90 %, puis la suite sans avancer ; `bloc` : le fil principal ne rend la main que tous les `bloc` ms. */
const longue = (s, bloc = 0) => { const vus = []; for (let t = 0; t < s * 1000; t += bloc || 200) { EC.avancer(0.2 + 0.7 * Math.min(1, t / 60000), 'lumiere', 30); if (bloc) { passer(bloc, true, vus); passer(100, false, vus); } else passer(200, false, vus); } return vus; };
beforeEach(() => monter());
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('T458, T473 : phrases', () => {
  it('trois au moins par étape, toutes différentes, courtes (lues en 2 s), astuces à part, sans le secret', () => {
    const toutes = Object.values(PHRASES).flat(); expect(Object.keys(PHRASES)).toEqual([...ETAPES, 'astuce']);
    for (const e of ETAPES) expect(PHRASES[e].length, e).toBeGreaterThanOrEqual(3);
    expect(new Set(toutes).size).toBe(toutes.length);
    for (const e in PHRASES) for (const x of PHRASES[e]) { expect(x.length, x).toBeLessThanOrEqual(e === 'astuce' ? 58 : 38); expect(x).not.toMatch(/nuit|passage|cabine|mosaïque|Noël|festival|cube/i); }
  });
  it('une seule étape pendant 90 s : une phrase neuve toutes les 2 s (3,2 s pour une astuce), aucune deux fois (20 tirages)', async () => {
    for (let g = 1; g < 20; g++) { await monter({ graine: g * 977 }); const x = textes(longue(90)); expect(new Set(x).size, `tirage ${g}`).toBe(x.length); }
    await monter(); const vus = longue(90), t = textes(vus); expect(new Set(t).size).toBe(t.length); expect(t.length).toBeGreaterThan(38);
    for (const [x, d] of vus.slice(1, -1)) { const n = x.startsWith('Astuce') ? 3200 : 2000; expect(d, x).toBeGreaterThanOrEqual(n - 100); expect(d, x).toBeLessThanOrEqual(n + 100); }
  });
  it('fil principal bloqué par tranches de 3 s : même rythme, aucune répétition en 90 s', () => {
    const vus = longue(90, 3000), t = textes(vus); expect(new Set(t).size).toBe(t.length); for (const [x, d] of vus.slice(1, -1)) expect(d, x).toBeLessThanOrEqual(3300);
  });
  it('bloqué 20 s d\'un coup : dix phrases différentes ou presque ; après, la suite', () => {
    EC.avancer(0.2, 'sol', 40); passer(5000); const vus = passer(20000, true); expect(new Set(textes(vus)).size).toBe(vus.length); expect(vus.length).toBeGreaterThanOrEqual(8);
    passer(12000, false, vus); expect(new Set(textes(vus)).size).toBe(vus.length);
  });
  it('chaque étape longue de 9 s montre une de ses phrases ; une clé qui revient ou inconnue ne répète rien et n\'arrête rien', () => {
    const vus = [], e = ['sol', 'monuments', 'facades', 'arbres', 'sol', 'inconnue', 'monuments', 'sol'];
    e.forEach((k, i) => { EC.avancer(i / 10, k, 40); const ici = textes(passer(9000, false, vus)).slice(-5); if (i < 4) expect(ici.some(x => PHRASES[k].includes(x)), k).toBe(true); });
    expect(new Set(textes(vus)).size).toBe(vus.length); expect(vus.length).toBeGreaterThan(20);
  });
  it('jamais la ligne affichée, ni une ligne à moins de 3 s de paraître, n\'est changée par une étape nouvelle', () => {
    for (let i = 0; i < 40; i++) { passer(700); const k = rang(), avant = lignes.map(x => x.textContent); EC.avancer(0.3, ETAPES[i % 13], 20); for (const j of [k, (k + 1) % 12]) expect(lignes[j].textContent).toBe(avant[j]); }
  });
  it('animations réduites : les phrases continuent, par les mêmes fondus (T473 : elles s\'arrêtaient sur la première de l\'étape)', async () => {
    await monter({ reduites: true }); const t = textes(longue(60)); expect(new Set(t).size).toBe(t.length); expect(t.length).toBeGreaterThan(24); expect(defile.tours).toBe(Infinity);
  });
  it('T760 : jamais deux phrases ni une lettre tranchée : la bande ne bouge qu\'éteinte, tour complet compris', () => {
    const { poses, duree } = defile, y = p => +p.transform.match(/^translateY\((-?[\d.]+)%\)$/)[1]; let sauts = 0;
    for (let i = 1; i < poses.length; i++) {
      const [a, b] = [poses[i - 1], poses[i]]; expect(b.offset).toBeGreaterThan(a.offset);
      // un écran à 60 Hz montre au moins une image éteinte : 17 ms au moins, et pas un trou visible
      if (y(a) !== y(b)) { sauts++; expect([a.opacity, b.opacity]).toEqual([0, 0]); const ms = (b.offset - a.offset) * duree; expect(ms).toBeGreaterThan(17); expect(ms).toBeLessThan(80); }
    }
    expect(sauts).toBe(12); expect(poses[0].offset).toBe(0); expect(poses.at(-1)).toMatchObject({ ...poses[0], offset: 1 }); expect(lignes.length).toBe(12);
    // chaque arrêt tombe sur une ligne entière, et la phrase reste pleinement lisible au moins 1,5 s
    for (const p of poses) { const k = y(p) * lignes.length / 100; expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-9); }
    for (let i = 1; i < poses.length; i++) if (poses[i].opacity && poses[i - 1].opacity) expect((poses[i].offset - poses[i - 1].offset) * duree).toBeGreaterThanOrEqual(1500);
  });
});

/** Largeur en em, estimée large : chaque sorte de lettre au-dessus de sa largeur en gras (mesures : PROGRESS.md, T760), et 10 % de plus pour une autre police. */
const largeur = t => [...t].reduce((s, x) => s + (/[\u2e80-\uffef]/.test(x) ? 1.05 : /[mwMW@%жшщюыфмШЩЖЮМ…]/.test(x) ? 0.98 : /[iljtfrI.,:;'’ ]/.test(x) ? 0.42 : /[A-ZÀ-ÞА-Я]/.test(x) ? 0.8 : 0.65), 0) * 1.1;
/** Nombre de lignes, coupées aux espaces (à chaque signe en chinois), dans `max` em. */
const nbLignes = (t, max) => { let n = 1, l = 0; for (const m of t.match(/[\u2e80-\uffef]|[^\s\u2e80-\uffef]+\s*|\s+/g)) { const w = largeur(m); if (l && l + largeur(m.trimEnd()) > max) { n++; l = 0; } l += w; } return n; };
describe('T760 : toutes les phrases tiennent dans la fenêtre, dans les dix langues', () => {
  const regle = s => style.match(new RegExp(`\\n${s}\\{([^}]*)\\}`))[1], corps = +style.match(/#charge\{[^}]*font-size:(\d+)px/)[1];
  const place = { '320 px en portrait': [320, +style.match(/orientation:portrait\)\{\.dits\{--l:(\d)\}/)?.[1]], '568 px en paysage': [568, +regle('\\.dits').match(/--l:(\d)/)?.[1]] };
  const cotes = [...regle('\\.bas').match(/padding:(.*)/)[1].matchAll(/calc\((\d+)px \+ var\(--s[lr]\)\)/g)].reduce((s, m) => s + +m[1], 0);
  it('la fenêtre et chaque ligne de la bande ont la hauteur de --l lignes de texte', () => {
    expect(cotes).toBe(28); for (const s of ['\\.dits', '\\.dits span']) expect(regle(s)).toContain('height:calc(var(--l)*1.25em + .3em)'); expect(regle('\\.dits')).toContain('line-height:1.25;');
  });
  for (const [nom, [px, l]] of Object.entries(place)) for (const langue of Object.keys(PAGE.phrases)) it(`${nom}, ${langue} : ${l} lignes au plus`, () => {
    const toutes = PAGE.phrases[langue].split('\n').flatMap(x => { const [k, v] = x.split(':'); return v.split('|').map(y => (k === 'astuce' ? PAGE.astuce[langue].replace('{x}', y) : `${langue === 'fr' ? 'On ' : ''}${y}…`)); });
    expect(toutes.length).toBe(63); const trop = toutes.filter(x => !(nbLignes(x, (px - cotes) / corps) <= l)); expect(trop).toEqual([]);
  });
});

describe('T458 : avancement', () => {
  it('la barre et la place n\'ont jamais de recul ; valeurs hors bornes et clé inconnue sans effet', () => {
    let b = 0, p = 0;
    for (const x of [0.1, 0.3, 0.2, NaN, -1, 0.55, 0.5, 0.9, 7]) { EC.avancer(x, x === 0.3 ? 'inconnue' : 'sol', null); expect(larg()).toBeGreaterThanOrEqual(b); expect(posees()).toBeGreaterThanOrEqual(p); b = larg(); p = posees(); }
    expect(b).toBe(1); expect(p).toBe(pieces.length); expect(pieces.length).toBeGreaterThan(90);
  });
  it('T760 : une seule barre, la rue du dessin : bitume et voiture avancent du même pas, drapeau au bout, départ et arrivée comptés depuis les bords', () => {
    expect(page.slice(page.indexOf('<div id="charge"'), page.indexOf('<canvas id="gl"'))).not.toMatch(/class="barre|\.barre/); expect(style).not.toMatch(/\.barre\b/);
    expect(dessin.match(/class="rue"/g).length).toBe(1); expect(dessin).toMatch(/<div class="rue"><i><\/i>.*class="but".*#q-dra.*<s><div>.*#q-car.*<\/s><\/div>$/);
    expect(style).toMatch(/\.rue i,\.rue s\{left:var\(--d\);right:var\(--f\);transform:translateX\(calc\(var\(--p,0\)\*100%\)\)/); expect(style).toMatch(/\.rue\{[^}]*left:0;right:0;[^}]*--d:calc\(var\(--sl\)[^}]*--f:calc\(var\(--sr\)/);
    // la chaussée prend la lumière du soir : posée dans le dessin avant le voile, et .rue par-dessus n'a pas de fond à elle
    expect(script.indexOf(' chau\n')).toBeGreaterThan(0); expect(script.indexOf(' chau\n')).toBeLessThan(script.indexOf(' soir\n')); expect(style.match(/\n\.rue\{([^}]*)\}/)[1]).not.toContain('background');
    // aucune autre voiture sur la chaussée (dessus à 6 unités) : celle du looping mise à part, plus aucune ne roule
    const autos = script.match(/^[\d.]+ -?\d+ -?\d+ \d+ \w{3} .*\bauto\b.*$/gm); expect(autos.length).toBeGreaterThan(0); for (const l of autos) { expect(l).not.toContain(' car '); expect(+l.split(' ')[2]).toBeGreaterThan(6); }
  });
  it('les pièces se posent tout au long : au moins une par tranche de 10 %', () => {
    let p = posees(); for (let i = 1; i <= 9; i++) { EC.avancer(i / 10, 'sol', null); expect(posees(), `${i * 10} %`).toBeGreaterThan(p); p = posees(); }
  });
  it('T473 : étape unique de 60 s, de 20 à 90 % : du nouveau au moins toutes les 2 s', () => {
    EC.avancer(0.2, 'lumiere', 60); passer(3000); let p = posees();
    for (let s = 2; s <= 60; s += 2) { EC.avancer(0.2 + 0.7 * s / 60, 'lumiere', 60 - s); passer(2000); expect(posees(), `${s} s`).toBeGreaterThan(p); p = posees(); }
  });
  it('T473 : les dessins de référence sont dans <defs> (WebKit les montrait en tas en haut à gauche)', () => { expect(script).toMatch(/<svg id="q"><defs>' \+ defs \+ '<\/defs>/); });
  it('T473 : une voiture va l\'avant en tête : phare à droite, feu à gauche, et le dessin est retourné pour qui roule vers la gauche', () => {
    const car = script.match(/^car .*$/m)[0], x = c => +car.match(new RegExp(`#${c}M([\\d.]+)`))[1]; expect(x('fdf3da')).toBeGreaterThan(50); expect(x('8e1b22')).toBeLessThan(5);
    expect(script).toMatch(/ - auto .*animation-direction:reverse/); expect(style).toContain('.auto[style*=reverse] svg{transform:scaleX(-1)}');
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
    await monter({ src: court }); EC.avancer(1, 'sol', null); expect(posees()).toBe(pieces.length); expect(lignes[1].textContent).toMatch(/^On .*…$/);
  });
});
