// T321 — mobilier vu à 2 m : colonne d'affichage ronde, bouche de métro creusée sous le sol, images sur une seule texture.
// Sans navigateur : les géométries sont bâties comme dans le jeu, la texture est peinte sur une toile qui enregistre ses textes.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUS_POLE_LIST, groundAt, METRO, MORRIS_COLS } from '@shared/world';
import { admis, avecTrame, DEVANT_FRAG, inscrire } from '../src/decor/devant';
import { NOEL } from '../src/decor/noel';
import { NUIT } from '../src/decor/nuit';
import { raisedTops } from '../src/marks';
import { ECRAN, MAT, mparts } from '../src/ornements';
import { facteurPierreNuit, PIERRE_NUIT, pierreDeNuit } from '../src/soleil';
import { affichesTex, BOUCHE, boucheMetro, COLONNE, DEVANT_SAUF, fonteColonne, imagesMobilier, LUEUR, materiauImages, ouvertureBouche, ouverturesMetro, PLAFONNIER, profondeurBouche, tambour, ZONES } from '../src/decor/mobilier-pres';

type P3 = [number, number, number];
const points = (g: THREE.BufferGeometry): P3[] => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i): P3 => [p.getX(i), p.getY(i), p.getZ(i)]); };
const L = 3.4, Wd = 1.25;

describe('T321 — bouche de métro', () => {
  const trous = ouverturesMetro();
  /** Vrai si un triangle des dessus de dalle couvre le point (x, y) de la simulation. */
  const couvre = (tops: THREE.BufferGeometry[], x: number, y: number) => tops.some(g => { const p = g.attributes.position, ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [p.getX(ix.getX(i + k)), p.getY(ix.getX(i + k))]);
      const s = (u: number[], v: number[]) => (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]), d = [s(a, b), s(b, c), s(c, a)];
      if (d.every(v => v >= 0) || d.every(v => v <= 0)) return true; }
    return false; });

  it('le sol est percé sous chaque trémie, et seulement là', () => {
    const pleins = raisedTops([]), perces = raisedTops(trous);
    expect(trous.length).toBe(METRO.length);
    expect(METRO.some(f => groundAt(f.x, f.y) > 0)).toBe(true);
    trous.forEach((t, i) => { const f = METRO[i], cx = (t[0][0] + t[2][0]) / 2, cy = (t[0][1] + t[2][1]) / 2, sureleve = groundAt(f.x, f.y) > 0;
      // dedans : le centre et les quatre coins rentrés de 5 cm ; dehors : les mêmes coins sortis de 5 cm
      const vers = (k: number, e: number): [number, number] => { const d = Math.hypot(t[k][0] - cx, t[k][1] - cy); return [t[k][0] + (t[k][0] - cx) / d * e, t[k][1] + (t[k][1] - cy) / d * e]; };
      for (const [x, y] of [[cx, cy], ...[0, 1, 2, 3].map(k => vers(k, -0.05))]) { expect(couvre(pleins, x, y)).toBe(sureleve); expect(couvre(perces, x, y)).toBe(false); }
      for (const [x, y] of [0, 1, 2, 3].map(k => vers(k, 0.05))) expect(couvre(perces, x, y)).toBe(couvre(pleins, x, y));
      // l'ouverture tient dans le solide de la bouche, première marche en retrait du bord
      for (const [x, y] of t) { expect(Math.abs(x - f.x)).toBeLessThanOrEqual(f.hw - BOUCHE.entree + 1e-9); expect(Math.abs(y - f.y)).toBeLessThanOrEqual(f.hh - BOUCHE.entree + 1e-9); }
      // même hauteur de sol sous toute l'ouverture : elle ne chevauche pas un bord de dalle
      for (const [x, y] of t) expect(groundAt(x, y)).toBe(groundAt(f.x, f.y)); });
  });

  it('l’escalier descend d’un étage sous le sol, dans l’ouverture', () => {
    const { pierre } = boucheMetro(L, Wd), [x0, x1, w] = ouvertureBouche(L, Wd), P = profondeurBouche(), sous = points(pierre).filter(p => p[1] < -1e-3);
    expect(P).toBeGreaterThanOrEqual(2.4);
    expect(Math.min(...sous.map(p => p[1]))).toBeCloseTo(-P, 6);
    for (const [x, , z] of sous) { expect(x).toBeGreaterThanOrEqual(x0 - 1e-6); expect(x).toBeLessThanOrEqual(x1 + 1e-6); expect(Math.abs(z)).toBeLessThanOrEqual(w + 1e-6); }
    // une marche par niveau : faces tournées vers le haut, à n hauteurs distinctes sous le sol, plus le palier
    const n = pierre.attributes.normal, niveaux = new Set<number>();
    points(pierre).forEach((p, i) => { if (p[1] < -1e-3 && n.getY(i) > 0.99) niveaux.add(Math.round(p[1] * 1000)); });
    expect(niveaux.size).toBe(BOUCHE.n);
    // contremarches : au droit de chaque marche, tournées vers le bas de l'escalier (+x), sinon on voit le ciel entre les marches
    const devant = new Set<number>();
    points(pierre).forEach((p, i) => { const k = Math.round((p[0] - x0) / BOUCHE.giron); if (p[1] < -1e-3 && k < BOUCHE.n && Math.abs(p[0] - x0 - k * BOUCHE.giron) < 1e-6 && Math.abs(n.getX(i)) > 0.99) { expect(n.getX(i)).toBeGreaterThan(0.99); devant.add(k); } });
    expect(devant.size).toBe(BOUCHE.n);
    expect(x0 + BOUCHE.n * BOUCHE.giron).toBeLessThan(x1 - 1);
  });

  it('au-dessus du sol tout tient dans le solide ; seul le mât en sort, comme avant', () => {
    const { pierre, fonte, images } = boucheMetro(L, Wd), mat = (p: P3) => Math.hypot(p[0] - (-L + 0.2), p[2] - (Wd + 0.15)) < 0.6;
    const haut = [...points(pierre).filter(p => p[1] >= 0), ...points(mparts(fonte))];
    expect(haut.filter(mat).length).toBeGreaterThan(0);
    for (const p of haut.filter(p => !mat(p))) { expect(Math.abs(p[0])).toBeLessThanOrEqual(L + 0.022 + 1e-6); expect(Math.abs(p[2])).toBeLessThanOrEqual(Wd + 0.022 + 1e-6); expect(p[1]).toBeLessThanOrEqual(1.3); }
    // (2,2 cm : le débord du quart-de-rond de la margelle, à 25 cm du sol) ; dessus de la margelle à BOUCHE.haut
    expect(Math.max(...points(pierre).map(p => p[1]))).toBeCloseTo(BOUCHE.haut, 6);
    // enseigne et plan (deux faces chacun), puis le couvercle : seul à avoir un alpha de 0, à plat sur toute l'ouverture, au-dessus des calques du sol (5 cm)
    expect(images.length).toBe(5);
    const [x0, x1, w] = ouvertureBouche(L, Wd), lid = images[4], pl = points(lid);
    images.forEach((g, i) => { const c = g.attributes.color; for (let k = 0; k < c.count; k++) expect(c.getW(k)).toBeCloseTo(i === 4 ? 0 : 1 + LUEUR.enseigne, 6); });
    // bas à l'entrée (au-dessus des calques, 5 cm), puis à `plafond` : 20 cm au-dessus d'eux et sous le dessus de la margelle, qui cache ses bords
    for (const p of pl) expect(p[1]).toBeCloseTo(p[0] < x0 + 1e-6 ? BOUCHE.couvercle : BOUCHE.plafond, 6);
    expect(pl.some(p => Math.abs(p[0] - (x0 + BOUCHE.rampe)) < 1e-6)).toBe(true);
    expect(BOUCHE.couvercle).toBeGreaterThan(0.05);
    expect(BOUCHE.plafond - 0.05).toBeGreaterThanOrEqual(0.2);
    expect(BOUCHE.plafond).toBeLessThan(BOUCHE.haut);
    expect([Math.min(...pl.map(p => p[0])), Math.max(...pl.map(p => p[0])), Math.max(...pl.map(p => p[2])), Math.min(...pl.map(p => p[2]))].map(v => +v.toFixed(6))).toEqual([x0, x1, w, -w].map(v => +v.toFixed(6)));
    // un seul modèle sert aux trois bouches
    expect(new Set(METRO.map(f => Math.max(f.hw, f.hh) + '/' + Math.min(f.hw, f.hh))).size).toBe(1);
  });
});

describe('T321 — colonne d’affichage', () => {
  const angles = (ps: P3[]) => new Set(ps.map(p => Math.round(Math.atan2(p[0], p[2]) * 1e4))).size;
  it('silhouette ronde : la flèche du plus grand cercle est sous 6 mm, moins de la moitié de celle d’avant', () => {
    const ps = points(mparts(fonteColonne(0))), rmax = Math.max(...ps.map(p => Math.hypot(p[0], p[2]))), bord = ps.filter(p => Math.hypot(p[0], p[2]) > rmax - 1e-4);
    const fleche = rmax * (1 - Math.cos(Math.PI / angles(bord))), avant = 0.74 * (1 - Math.cos(Math.PI / 16));
    expect(angles(bord)).toBe(COLONNE.seg);
    expect(fleche).toBeLessThan(0.006);
    expect(fleche).toBeLessThan(avant / 2);
    // sous 2 m rien ne dépasse le socle d'avant (0,72 m) : le solide de 0,68 m n'a pas bougé
    expect(Math.max(...ps.filter(p => p[1] < 2).map(p => Math.hypot(p[0], p[2])))).toBeCloseTo(COLONNE.pied, 6);
    expect(COLONNE.pied).toBe(0.72);
    expect(MORRIS_COLS.every(f => f.hw === 0.68)).toBe(true);
    // dôme et épi : au-dessus de la marquise, jusqu'à la pointe
    expect(Math.max(...ps.map(p => p[1]))).toBeCloseTo(COLONNE.y1 + 1.2, 6);
  });

  it('tambour lisse à trois rangs, ombre de la marquise cuite en haut', () => {
    const g = tambour(0.7), ps = points(g), n = g.attributes.normal, c = g.attributes.color, ys = [...new Set(ps.map(p => Math.round(p[1] * 1000)))].sort((a, b) => a - b);
    expect(ys).toEqual([COLONNE.y0, COLONNE.y1 - COLONNE.ombre.h, COLONNE.y1].map(v => Math.round(v * 1000)));
    ps.forEach((p, i) => { const r = Math.hypot(p[0], p[2]); expect(r).toBeCloseTo(COLONNE.r, 6);
      expect((n.getX(i) * p[0] + n.getZ(i) * p[2]) / r).toBeGreaterThan(0.9999);
      expect(c.getX(i)).toBeCloseTo(p[1] > COLONNE.y1 - 1e-3 ? COLONNE.ombre.k : 1, 6); });
    expect(angles(ps)).toBe(COLONNE.seg);
  });
});

describe('T321 — images', () => {
  it('un maillage : chaque triangle lit une seule zone de la texture, sans déborder', () => {
    const g = imagesMobilier(), uv = g.attributes.uv, ix = g.index!, zones = Object.values(ZONES), pierreMetro = boucheMetro(L, Wd).pierre.index!.count / 3;
    expect(ix.count / 3).toBe(MORRIS_COLS.length * COLONNE.seg * 4 + METRO.length * (12 + pierreMetro) + BUS_POLE_LIST.length * 4);
    const vues = new Set<number>();
    for (let i = 0; i < ix.count; i += 3) { const px = [0, 1, 2].map(k => [uv.getX(ix.getX(i + k)) * 512, (1 - uv.getY(ix.getX(i + k))) * 512]);
      const z = zones.findIndex(([x, y, w, h]) => px.every(([u, v]) => u >= x - 0.01 && u <= x + w + 0.01 && v >= y - 0.01 && v <= y + h + 0.01));
      expect(z).toBeGreaterThanOrEqual(0); vues.add(z); }
    expect(vues.size).toBe(zones.length);
    // les zones ne se chevauchent pas et tiennent dans 512 × 512
    zones.forEach(([x, y, w, h], i) => { expect(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 512).toBe(true);
      zones.forEach(([x2, y2, w2, h2], j) => { if (j > i) expect(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y).toBe(true); }); });
    expect(['position', 'normal', 'uv', 'color'].every(a => !!g.attributes[a])).toBe(true);
  });

  it('texture de 512 peinte une fois ; polices valides, titres inventés, largeur bornée', () => {
    const textes: { s: string; police: string; large: unknown }[] = [], toiles: { width: number; height: number }[] = [];
    (globalThis as Record<string, unknown>).document = { createElement: () => { const etat = { font: '' };
      const g = new Proxy(etat as Record<string, unknown>, { get: (t, k: string) => k === 'font' ? t.font : k === 'fillText' ? (s: string, _x: number, _y: number, l: unknown) => { textes.push({ s, police: String(t.font), large: l }); } : () => ({ addColorStop: () => {} }),
        set: (t, k: string, v) => { t[k] = v; return true; } });
      const toile = { width: 0, height: 0, getContext: () => g }; toiles.push(toile); return toile; } };
    const t = affichesTex();
    expect(affichesTex()).toBe(t);
    expect(toiles.length).toBe(1);
    expect([toiles[0].width, toiles[0].height]).toEqual([512, 512]);
    expect(t.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(t.generateMipmaps).toBe(true);
    expect(t.anisotropy).toBe(4);
    // CSS exige le style avant la taille : sinon la police est ignorée et le texte garde la précédente
    for (const x of textes) { expect(x.police).toMatch(/^(bold|italic) \d+(\.\d+)?px \S/); expect(typeof x.large === 'number' && x.large > 0).toBe(true); }
    const dits = textes.map(x => x.s);
    for (const s of ['LES NUITS', 'BLEUES', 'CIRQUE', 'EXPOSITION', 'TRAMWAY', 'DES COMÈTES', 'BAL DES', 'MÉTRO', 'BUS', 'PLAN DU QUARTIER']) expect(dits).toContain(s);
    // la plus grande lettre fait au moins 25 cm sur la colonne (lisible à 3 m) : la bande de 512 px fait le tour, 2π r
    const pxParM = 512 / (2 * Math.PI * COLONNE.r), grande = Math.max(...textes.filter(x => x.s !== 'MÉTRO').map(x => parseFloat(x.police.split(' ')[1])));
    expect(grande / pxParM).toBeGreaterThan(0.25);
  });

  it('matériau : la texture, les couleurs de sommets, une lueur nulle de jour qui suit l’uniforme de nuit partagé', () => {
    const m = materiauImages(), sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(m.map).toBe(affichesTex());
    expect(m.vertexColors).toBe(true);
    // transparent pour le seul couvercle ; il demande à suivre la règle du décor tramé, sinon le tambour cacherait le joueur
    expect(m.transparent).toBe(true);
    expect(m.depthWrite).toBe(true);
    expect(m.userData.devant).toBe(true);
    expect(admis(m)).toBe(true);
    expect(sh.uniforms.uEcran).toBe(ECRAN);
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += diffuseColor.rgb * max( uEcran - 0.30, 0.0 ) * max( vColor.a - 1.0, 0.0 );');
    expect(sh.fragmentShader).toContain('uniform float uEcran;');
    expect(m.customProgramCacheKey()).toContain('t321-images');
  });

  it('la fonte est confiée aux ornements avant leur fusion', async () => {
    const tout: string = (await import('../src/scene.ts?raw')).default, src = tout.slice(tout.indexOf('const PIECES')), a = src.indexOf(' mobilierMetal]'), b = src.indexOf(' reverberes]', a);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(src.indexOf(' reverberes]')).toBe(b);
  });
});

describe('T321 — la trémie la nuit (reprise B668)', () => {
  const g = imagesMobilier(), ix = g.index!, p = g.attributes.position, c = g.attributes.color;
  const alpha = (i: number) => c.getW(ix.getX(i)), y = (i: number) => p.getY(ix.getX(i));
  /** La condition de `DEVANT_SAUF`, lue comme du JavaScript. */
  const plein = new Function('a', `const vColor = { a }; return ${DEVANT_SAUF};`) as (a: number) => boolean;

  it('murs et marches : la lumière qu’ils renvoient n’est plus rouge, et s’éteint vers le bas ; rien ne change le jour ni à Noël', () => {
    const ciel = new THREE.Color(NUIT.hemi.ciel).toArray(), sol = new THREE.Color(NUIT.hemi.sol).toArray();
    /** Lumière renvoyée par une surface blanche sous le sol, hors lune : `haut` = 1 pour une marche, 0,5 pour un mur (part de ciel). */
    const renvoi = (haut: number, classe: boolean) => { const f = classe ? facteurPierreNuit('bouche', 0) : [1, 1, 1], b = PIERRE_NUIT.bouche.b.value;
      return [0, 1, 2].map(k => (ciel[k] * haut + sol[k] * (1 - haut)) * NUIT.hemi.i / Math.PI * f[k] - (classe ? b[k] * PLAFONNIER : 0)); };
    pierreDeNuit('nuit');
    // sans la classe, le défaut d'origine : un mur plus de deux fois plus rouge que vert et que bleu
    const avant = renvoi(0.5, false); expect(avant[0]).toBeGreaterThan(2 * Math.max(avant[1], avant[2]));
    for (const haut of [0.5, 1]) { const [r, v, b] = renvoi(haut, true); expect(Math.max(r, v, b) / Math.min(r, v, b)).toBeLessThan(1.5); expect(r + v + b).toBeGreaterThan(0.6); }
    // les affiches (hauteur 9 dans le shader) gardent exactement leur lumière, la nuit aussi
    expect(facteurPierreNuit('bouche', 9)).toEqual([1, 1, 1]);
    pierreDeNuit('jour'); expect(facteurPierreNuit('bouche', 0)).toEqual([1, 1, 1]); expect(PIERRE_NUIT.bouche.b.value.slice(0, 3)).toEqual([0, 0, 0]);
    expect(NOEL.hemi.sol).not.toBe(NUIT.hemi.sol);
    // le matériau lit bien cette classe, et ajoute la lueur à partir des mêmes uniformes
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    materiauImages().onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(sh.uniforms.pierreNuitA).toBe(PIERRE_NUIT.bouche.a); expect(sh.uniforms.pierreNuitB).toBe(PIERRE_NUIT.bouche.b);
    expect(sh.fragmentShader).toContain(`totalEmissiveRadiance -= diffuseColor.rgb * pierreNuitB.rgb * ( boF * boF * ${PLAFONNIER.toFixed(2)} );`);
    // pierre (margelle comprise) au pied de la classe, images au-dessus, d'après l'alpha ; écrit après le calcul de la hauteur
    const hauteur = /vPnY = vColor\.a < ([\d.]+) \? 0\.0 : 9\.0;/.exec(sh.vertexShader)!;
    expect(hauteur.index).toBeGreaterThan(sh.vertexShader.indexOf('vPnY = ( modelMatrix * pnP ).y;')); expect(1 + LUEUR.margelle).toBeLessThan(+hauteur[1]); expect(1 + LUEUR.image).toBeGreaterThan(+hauteur[1]);
    // teinte cuite des murs : le bas renvoie moins du quart du haut (la baie noire est plus sombre encore)
    const { pierre } = boucheMetro(L, Wd), q = pierre.attributes, w = ouvertureBouche(L, Wd)[2], mur = points(pierre).map((s, i) => ({ s, i })).filter(({ s, i }) => Math.abs(Math.abs(s[2]) - w) < 1e-6 && Math.abs(q.normal.getZ(i)) > 0.99);
    const ton = (h: number) => mur.filter(({ s }) => Math.abs(s[1] - h) < 1e-6).map(({ i }) => q.color.getY(i));
    expect(ton(0).length).toBeGreaterThan(0); expect(Math.max(...ton(-profondeurBouche()))).toBeLessThan(Math.min(...ton(0)) / 4);
  });

  it('chaque trémie est dans le maillage des images, dessinée avant son couvercle', () => {
    let sous = 0; const couvercles: number[] = [], pierres: number[] = [];
    for (let i = 0; i < ix.count; i++) { if (y(i) < -1) { sous++; pierres.push(i); } if (alpha(i) === 0) couvercles.push(i); }
    expect(sous).toBeGreaterThan(0); expect(couvercles.length).toBe(METRO.length * 12);
    for (const f of METRO) { const la = (i: number) => Math.hypot(p.getX(ix.getX(i)) - f.x, p.getZ(ix.getX(i)) + f.y) < 6, a = pierres.filter(la), b = couvercles.filter(la);
      expect(a.length).toBe(sous / METRO.length); expect(b.length).toBe(12); expect(a[a.length - 1]).toBeLessThan(b[0]); }
  });

  it('le couvercle et la trémie ne se trament jamais ; affiches, enseignes, plaques et margelle toujours', () => {
    const m = materiauImages(), scene = new THREE.Scene(); scene.add(new THREE.Mesh(g, m));
    expect(inscrire(scene)).toBe(1);
    const frag = (on: boolean) => avecTrame(on, () => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
      m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer); return sh.fragmentShader; });
    const t = frag(true); expect(frag(false)).not.toContain('uDevantP');
    // la même règle que tout le décor, avec la seule exception ; `vColor` est déclaré avant `main`
    expect(t).not.toContain(DEVANT_FRAG); expect(t).toContain(DEVANT_FRAG.replace('dvP > 0.0', `dvP > 0.0 && !( ${DEVANT_SAUF} )`));
    expect(t.indexOf('#include <color_pars_fragment>')).toBeLessThan(t.indexOf('void main() {'));
    for (let i = 0; i < ix.count; i++) { const a = alpha(i), h = y(i), creux = h < -0.05 && a > 0;
      if (a === 0 || creux) expect(plein(a)).toBe(true); else if (h > 0.6) expect(plein(a)).toBe(false); }
    // margelle : au-dessus de 20 cm (les mains courantes de la trémie montent à 19 cm)
    const { pierre } = boucheMetro(L, Wd); points(pierre).forEach((s, i) => { if (s[1] > 0.2) expect(plein(pierre.attributes.color.getW(i))).toBe(false); });
  });

  it('le globe et l’enseigne s’allument la nuit, plus que les affiches', () => {
    const { fonte, images } = boucheMetro(L, Wd), globe = fonte[fonte.length - 1];
    globe[0].computeBoundingBox(); expect(globe[0].boundingBox!.max.y).toBeGreaterThan(3.2); expect(globe[2]).toBe(MAT.ecran);
    expect(images[0].attributes.color.getW(0) - 1).toBeGreaterThan(3 * LUEUR.image);
  });
});
