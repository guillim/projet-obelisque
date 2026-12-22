// Planche-contact et recadrage : un agent ouvre UNE petite image au lieu de plusieurs grandes.
//   node test/sheet.mjs qa/a.jpg qa/b.jpg [--width 1400] [--cols 2]     planche étiquetée (largeur totale plafonnée)
//   node test/sheet.mjs qa/a.jpg --crop x,y,w,h [--zoom 2]              zone en pixels de la source, agrandie
//   node test/sheet.mjs --diff <rév> qa/a.jpg [qa/b.jpg ...]            avant (git show <rév>) | après (copie de travail) ; captures suivies jusqu'au 22 déc. seulement (T70)
// --crop s'applique aussi à --diff. Sortie : qa/.sheets/*.jpg (ignoré par git), JPEG qualité 80 ; chemin et taille sont affichés.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2), files = [], o = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); o[k] = v ?? argv[++i]; } else files.push(a);
}
if (!files.length) { console.error('usage : node test/sheet.mjs <images...> [--width N] [--cols N] [--crop x,y,w,h] [--zoom Z] | --diff <rév> <images...>'); process.exit(2); }
const W = Math.max(200, +o.width || 1400), zoom = +o.zoom || 1;
const crop = o.crop ? o.crop.split(',').map(Number) : null;
if (crop && (crop.length !== 4 || crop.some(Number.isNaN))) { console.error('--crop attend x,y,w,h'); process.exit(2); }
const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const outDir = path.join(top, 'qa', '.sheets'); fs.mkdirSync(outDir, { recursive: true });
const uri = buf => 'data:image/jpeg;base64,' + buf.toString('base64');   // le contenu réel peut être PNG : Chrome détecte le type
const read = f => fs.readFileSync(f);

const cells = [];   // { label, src }
if (o.diff) {
  for (const f of files) {
    let before;
    try { before = execFileSync('git', ['show', `${o.diff}:./${f}`], { maxBuffer: 1 << 28 }); } catch { before = null; }
    if (!before) console.error(`${f} : absente de ${o.diff} (captures hors de Git depuis T70) ; pour comparer, donner les deux fichiers : sheet.mjs avant.jpg après.jpg`);
    cells.push({ label: `avant ${o.diff} — ${f}`, src: before && uri(before) }, { label: `après — ${f}`, src: uri(read(f)) });
  }
} else for (const f of files) cells.push({ label: f, src: uri(read(f)) });
const cols = o.diff ? 2 : Math.max(1, Math.min(+o.cols || (cells.length > 1 ? 2 : 1), cells.length));
const gap = 6, cellW = Math.floor((W - gap * (cols + 1)) / cols);

const html = `<body style="margin:0;background:#1b1b1b;font:13px/1.2 sans-serif;color:#eee">
<div id="g" style="display:grid;grid-template-columns:repeat(${cols},max-content);gap:${gap}px;padding:${gap}px;width:max-content">
${cells.map(c => `<figure style="margin:0;min-width:120px"><div style="padding:2px 4px;background:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.label.replace(/</g, '&lt;')}</div>${c.src ? `<div class="v" style="overflow:hidden;position:relative"><img src="${c.src}"></div>` : '<div style="padding:30px;background:#522">absent à cette révision</div>'}</figure>`).join('')}
</div></body>`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: W, height: 400 }, deviceScaleFactor: 1 });
await p.setContent(html);
await p.evaluate(async ([cellW, crop, zoom]) => {
  for (const v of document.querySelectorAll('.v')) {
    const img = v.firstChild; await img.decode();
    const [x, y, w, h] = crop || [0, 0, img.naturalWidth, img.naturalHeight];
    const k = Math.min(zoom, cellW / w) * (crop ? 1 : 1), s = crop ? k : cellW / img.naturalWidth;   // sans recadrage : on ajuste à la cellule
    v.style.width = Math.round(w * s) + 'px'; v.style.height = Math.round(h * s) + 'px';
    img.style.cssText = `position:absolute;left:${-x * s}px;top:${-y * s}px;width:${img.naturalWidth * s}px;height:${img.naturalHeight * s}px;max-width:none`;
  }
}, [cellW, crop, zoom]);
const size = await p.evaluate(() => { const g = document.getElementById('g').getBoundingClientRect(); return [Math.ceil(g.right), Math.ceil(g.bottom)]; });
await p.setViewportSize({ width: size[0], height: size[1] });
const name = 'sheet-' + (o.diff ? 'diff-' : crop ? 'crop-' : '') + files.map(f => path.basename(f).replace(/\.\w+$/, '')).join('+').slice(0, 60) + '.jpg';
const out = path.join(outDir, name);
await p.screenshot({ path: out, type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: size[0], height: size[1] } });
await b.close();
console.log(`${path.relative(process.cwd(), out)}  ${size[0]}x${size[1]} px  ${Math.round(fs.statSync(out).size / 1024)} Ko`);
