// Compositions de docs/marketing/ (T150) à partir des captures et du logo : bannière du README, aperçu GitHub, carré, story, et
// l'icône en PNG. Chaque JPEG prend la meilleure qualité qui tient sous 200 Ko (limite de test/docs.mjs).
// Usage, depuis client/ :  node ../docs/marketing/source/logo.mjs && node ../docs/marketing/source/compose.mjs
// Les textes utilisent la police du système (la même pile que l'interface du jeu) : le rendu change un peu d'une machine à l'autre.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const M = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { lancer } = await import(pathToFileURL(path.resolve('test/navigateur.mjs')).href);
const cap = n => `data:image/jpeg;base64,${fs.readFileSync(path.join(M, 'captures', n + '.jpg')).toString('base64')}`;
const logo = n => `data:image/svg+xml;base64,${fs.readFileSync(path.join(M, 'logo', n + '.svg')).toString('base64')}`;
const ADRESSE = 'guillim.github.io/products/obelisque', OSM = '© OpenStreetMap contributors';
const FR = 'La place de la Concorde en monde ouvert, dans le navigateur de ton téléphone.', EN = 'The Place de la Concorde as a small open world, in your phone’s browser.';
const CSS = `*{box-sizing:border-box;margin:0}body{font:600 20px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f4e7cc;background:#2a2233}
.c{position:relative;overflow:hidden;background:#2a2233}.c img.f{position:absolute;object-fit:cover}
.osm{position:absolute;right:16px;bottom:10px;font-size:13px;font-weight:500;opacity:.85;text-shadow:0 1px 3px #000}
.or{color:#e9b548;letter-spacing:.14em;text-transform:uppercase}.url{display:inline-block;background:#e9b548;color:#2a2233;border-radius:999px;font-weight:700}`;

const SOUS = 'Jeu web · téléphone en paysage · rien à installer';
const PAGES = {
  // bannière du README : la capture entière à droite, le logo et la phrase à gauche
  'banniere': [1280, 480, `<div class="c" style="width:1280px;height:480px">
    <img class="f" src="${cap('01-place')}" style="right:0;top:0;width:853px;height:480px">
    <div style="position:absolute;left:0;top:0;width:720px;height:480px;background:linear-gradient(90deg,#2a2233 60%,#2a2233d0 80%,#2a223300)"></div>
    <img src="${logo('logo-fond-sombre')}" style="position:absolute;left:44px;top:62px;height:150px">
    <p style="position:absolute;left:52px;top:256px;width:520px;font-size:31px;line-height:1.25">${FR}</p>
    <p class="or" style="position:absolute;left:52px;top:392px;font-size:16px">${SOUS}</p>
    <span class="osm" style="left:52px;right:auto;bottom:16px">${OSM}</span></div>`],
  // aperçu des réseaux sociaux pour le dépôt GitHub (Settings → Social preview) : 1280×640, contenu utile à plus de 64 px des bords
  'apercu-github': [1280, 640, `<div class="c" style="width:1280px;height:640px">
    <img class="f" src="${cap('02-conduite')}" style="left:500px;top:0;width:780px;height:640px">
    <div style="position:absolute;left:0;top:0;width:660px;height:640px;background:linear-gradient(90deg,#2a2233 80%,#2a223300)"></div>
    <img src="${logo('logo-fond-sombre')}" style="position:absolute;left:60px;top:84px;height:108px">
    <p style="position:absolute;left:68px;top:238px;width:450px;font-size:34px;line-height:1.22">${FR}</p>
    <p style="position:absolute;left:68px;top:432px;width:450px;font-size:21px;font-weight:500;opacity:.92">${EN}</p>
    <p class="or" style="position:absolute;left:68px;top:546px;font-size:17px">${ADRESSE}</p>
    <span class="osm">${OSM}</span></div>`],
  // carré 1080×1080 : quatre captures entières (16:9), le logo au-dessus, la phrase et l'adresse en dessous
  'carre': [1080, 1080, `<div class="c" style="width:1080px;height:1080px">
    <img src="${logo('logo-fond-sombre')}" style="position:absolute;left:50%;top:34px;height:140px;transform:translateX(-50%)">
    <div style="position:absolute;left:0;top:206px;width:1080px;display:grid;grid-template-columns:1fr 1fr;gap:6px">
      ${['01-place', '02-conduite', '03-looping', '06-nuit'].map(n => `<img src="${cap(n)}" style="width:537px;height:302px;display:block">`).join('')}</div>
    <p style="position:absolute;left:90px;top:838px;width:900px;text-align:center;font-size:33px;line-height:1.22">${FR}</p>
    <p class="or" style="position:absolute;left:0;top:934px;width:1080px;text-align:center;font-size:16px">${SOUS}</p>
    <p style="position:absolute;left:0;top:984px;width:1080px;text-align:center"><span class="url" style="font-size:25px;padding:11px 30px">${ADRESSE}</span></p>
    <span class="osm">${OSM}</span></div>`],
  // story 1080×1920 : rien d'important dans les 250 px du haut et du bas, que les applications recouvrent
  'story': [1080, 1920, `<div class="c" style="width:1080px;height:1920px">
    <img src="${logo('logo-fond-sombre')}" style="position:absolute;left:50%;top:196px;height:144px;transform:translateX(-50%)">
    <div style="position:absolute;left:0;top:372px;width:1080px;display:grid;gap:6px">
      ${[['01-place', 150], ['02-conduite', 165], ['06-nuit', 190]].map(([n, y]) => `<div style="height:350px;overflow:hidden"><img src="${cap(n)}" style="width:1080px;height:608px;display:block;margin-top:${-y}px"></div>`).join('')}</div>
    <p style="position:absolute;left:100px;top:1462px;width:880px;text-align:center;font-size:40px;line-height:1.25">${FR}</p>
    <p class="or" style="position:absolute;left:0;top:1578px;width:1080px;text-align:center;font-size:19px">${SOUS}</p>
    <p style="position:absolute;left:0;top:1626px;width:1080px;text-align:center"><span class="url" style="font-size:30px;padding:12px 36px">${ADRESSE}</span></p>
    <span class="osm" style="right:0;width:1080px;text-align:center;bottom:176px;font-size:17px">${OSM}</span></div>`],
};

const b = await lancer(), ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
for (const [nom, [l, h, corps]] of Object.entries(PAGES)) {
  await p.setViewportSize({ width: l, height: h });
  await p.setContent(`<style>${CSS}</style>${corps}`);
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
  let buf, q = 92; do { buf = await p.screenshot({ type: 'jpeg', quality: q }); q -= 3; } while (buf.length > 198000 && q > 40);
  fs.writeFileSync(path.join(M, nom + '.jpg'), buf);
  console.log(nom, `${l}×${h}`, `${Math.round(buf.length / 1024)} Ko q${q + 3}`);
}
// l'icône en PNG, fond transparent
await p.setViewportSize({ width: 512, height: 512 });
await p.setContent(`<body style="margin:0;background:transparent"><img src="${logo('icone')}" width="512" height="512" style="display:block">`);
await p.evaluate(() => document.images[0].decode());
fs.writeFileSync(path.join(M, 'logo', 'icone-512.png'), await p.screenshot({ type: 'png', omitBackground: true }));
await b.close();
