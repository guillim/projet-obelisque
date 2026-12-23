// Logo du Projet Obélisque (T150) : écrit les SVG de docs/marketing/logo/. Aucune police : le lettrage est dessiné ici, trait par trait.
// Usage : node docs/marketing/source/logo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const C = { pierre: '#f4e7cc', encre: '#2a2233', or: '#e9b548', sable: '#f0c998', ombre: '#d7ae78', orSombre: '#c58f2a', nuit: '#1c1624' };

// L'aiguille : fût à deux faces (lumière à gauche), pyramidion doré, socle. (cx : axe, y0 : sommet, y1 : pied du socle, k : largeur)
const aiguille = (cx, y0, y1, k = 1, uni = null) => {
  const h = y1 - y0, yp = y0 + h * 0.15, ys = y1 - h * 0.11, a = 21 * k, b = 33 * k, s = 52 * k;
  const f = (d, c) => `<path d="${d}" fill="${uni ?? c}"/>`;
  return f(`M${cx - b},${ys}L${cx - a},${yp}H${cx}V${ys}Z`, C.pierre) + f(`M${cx + b},${ys}L${cx + a},${yp}H${cx}V${ys}Z`, C.ombre)
    + f(`M${cx - a},${yp}L${cx},${y0}V${yp}Z`, C.or) + f(`M${cx + a},${yp}L${cx},${y0}V${yp}Z`, C.orSombre)
    + f(`M${cx - s},${ys}H${cx}V${y1}H${cx - s}Z`, C.pierre) + f(`M${cx + s},${ys}H${cx}V${y1}H${cx + s}Z`, C.ombre);
};

// L'icône, dans un carré de 512 : le plan de la place (un octogone), l'obélisque au centre et l'anneau doré de la chaussée qui en fait
// le tour, celui du tour chronométré. L'anneau passe derrière le fût et devant le socle. Sur fond sombre, un filet clair cerne l'octogone.
const ICONE = (sombre = false) => `<path d="M162,14H350L498,162V350L350,498H162L14,350V162Z" fill="${C.encre}" stroke="${sombre ? C.pierre : C.encre}" stroke-width="${sombre ? 10 : 28}" stroke-linejoin="round"/>`
  + `<path d="M88,372A168,58 0 0 1 424,372" fill="none" stroke="${C.or}" stroke-width="28"/>${aiguille(256, 52, 402, 1.3)}`
  + `<path d="M88,372A168,58 0 0 0 424,372" fill="none" stroke="${C.or}" stroke-width="28"/>`;

// Lettrage : capitales à trait constant, dans une hauteur de 100. [tracé, largeur]
const G = {
  P: ['M0,100V0H38a27,27 0 0 1 0,54H0', 65], R: ['M0,100V0H36a26,26 0 0 1 0,52H0M36,52L64,100', 66], O: ['M48,0a48,50 0 1 0 0.01,0Z', 96],
  J: ['M44,0V76a22,24 0 0 1 -44,0', 44], E: ['M56,0H0V100H56M0,50H46', 56], T: ['M0,0H68M34,0V100', 68],
  B: ['M0,0V100H38a26,26 0 0 0 0,-52H0M34,48a24,24 0 0 0 0,-48H0', 64], 'É': ['M56,0H0V100H56M0,50H46M20,-16L42,-36', 56], L: ['M0,0V100H52', 52],
  I: ['M0,0V100', 0], S: ['M60,22C60,8 48,0 31,0C14,0 2,9 2,25C2,41 14,46 31,50C48,54 62,60 62,75C62,91 48,100 31,100C13,100 1,91 0,77', 62],
  Q: ['M48,0a48,50 0 1 0 0.01,0ZM60,68L90,104', 96], U: ['M0,0V64a35,36 0 0 0 70,0V0', 70],
};
// Un mot : renvoie { svg, l } ; le I de « OBÉLISQUE » devient une petite aiguille dorée.
const mot = (texte, x, y, h, couleur, approche = 30, aiguilleI = false) => {
  const k = h / 100, t = 11.5; let d = '', extra = '', cx = 0;
  for (const c of texte) {
    if (c === 'I' && aiguilleI) { cx -= 9; extra += `<path d="M${cx},100L${cx + 2.5},16L${cx + 11},-14L${cx + 19.5},16L${cx + 22},100Z" fill="${C.or}"/>`; cx += 13 + approche; continue; }
    const [p, l] = G[c]; d += `<path transform="translate(${cx})" d="${p}"/>`; cx += l + approche;
  }
  const l = (cx - approche) * k;
  return { l, svg: `<g transform="translate(${x},${y}) scale(${k})"><g fill="none" stroke="${couleur}" stroke-width="${t}" stroke-linecap="round" stroke-linejoin="round">${d}</g>${extra}</g>` };
};

const svg = (l, h, corps, titre) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${h}" width="${l}" height="${h}" role="img" aria-label="${titre}"><title>${titre}</title>${corps}</svg>\n`;
export const icone = (sombre = false) => svg(512, 512, ICONE(sombre), 'Projet Obélisque');
// Logo horizontal : l'icône, puis « PROJET » en petit au-dessus de « OBÉLISQUE »
export const horizontal = (sombre = false) => {
  const texte = sombre ? C.pierre : C.encre, a = mot('PROJET', 300, 38, 44, sombre ? C.or : C.orSombre, 44), b = mot('OBÉLISQUE', 300, 128, 92, texte, 30, true);
  return svg(Math.ceil(300 + b.l + 12), 256, `<g transform="scale(0.5)">${ICONE(sombre)}</g>${a.svg}${b.svg}`, 'Projet Obélisque');
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'logo');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'icone.svg'), icone());
  fs.writeFileSync(path.join(out, 'icone-fond-sombre.svg'), icone(true));
  fs.writeFileSync(path.join(out, 'logo-fond-clair.svg'), horizontal(false));
  fs.writeFileSync(path.join(out, 'logo-fond-sombre.svg'), horizontal(true));
  console.log('logo écrit dans', out);
}
