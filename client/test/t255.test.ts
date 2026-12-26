// T255 — fenêtres éclairées la nuit (palais : lueur propre du matériau vitré, par travée ; immeubles lointains et rue Royale :
// quads additifs) et lumière des réverbères sur la pierre voisine (triangles recopiés dans le maillage des flaques). Sans
// navigateur : le vrai crochet sur le vrai shader de Three.js, les vraies bascules de monde, les vraies géométries.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const { allumees, BANDE, FEN, FEN_LOIN, FEN_NOEL, FEN_REGLAGE, FENETRES, fenetreShader, gainLoin, fenetresDeNuit, fenetresLoin, LOIN, lueurFenetre, lueurMasque, NOIRE, poserFenPavillon, TRAVEES } = await import('../src/decor/fenetres-nuit');
const { DECALQUES, decalquesLampes, LAMPE_PIERRE, lueurPierre } = await import('../src/decor/lampes-pierre');
const { loggiaMur, loggiaPlan } = await import('../src/facades');
const { eclairer, flaquesMesh, NUIT } = await import('../src/decor/nuit');
const { NOEL } = await import('../src/decor/noel');
const { FACADES_LOIN } = await import('../src/lointain');
const { PIERRE_NUIT_REGLAGE } = await import('../src/soleil');

const f32 = Math.fround;
describe('T255 : fenêtres des palais', () => {
  const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  const lectures = (s: string) => s.split('texture2D').length;
  const avant = lectures(sh.fragmentShader);
  fenetreShader(sh);
  it('la ligne est posée une fois après la lueur propre, sans lecture de texture ni boucle, sur le canal rouge du masque déjà lu', () => {
    const ligne = sh.fragmentShader.split('\n').filter(l => l.includes('vFenC *'));
    expect(ligne).toHaveLength(1);
    expect(ligne[0]).toContain('totalEmissiveRadiance += vFenC * ( texelMetalness.r * step( vMapUv.y * vFenB.y, vFenB.x ) );');
    expect(sh.fragmentShader.indexOf('vFenC *')).toBeGreaterThan(sh.fragmentShader.indexOf('#include <emissivemap_fragment>'));
    expect(lectures(sh.fragmentShader)).toBe(avant); expect(ligne[0]).not.toMatch(/for|while|texture/);
    // le masque de métal de Three.js déclare bien ce texel (sinon le shader ne compilerait pas)
    expect(THREE.ShaderChunk.metalnessmap_fragment).toContain('vec4 texelMetalness = texture2D( metalnessMap');
    expect(sh.vertexShader).toContain('attribute vec4 aFen;'); expect(sh.vertexShader).toContain(`vFenC = aFen.x * mix( fenChaud, fenFroid, aFen.y ) * ( 1.0 + ${FEN_LOIN.gain.toFixed(2)} * clamp( ( - mvPosition.z - ${FEN_LOIN.debut.toFixed(1)} ) / ${FEN_LOIN.etendue.toFixed(1)}, 0.0, 1.0 ) ); vFenB = aFen.zw;`);
    expect(sh.vertexShader.indexOf('vFenC = ')).toBeGreaterThan(sh.vertexShader.indexOf('#include <project_vertex>'));
    expect(sh.uniforms.fenChaud).toBe(FEN.chaud); expect(sh.uniforms.fenFroid).toBe(FEN.froid);
  });
  it('allumées à la nuit du festival et à Noël (T435), plus orangées et plus faibles : le jour la lueur vaut exactement zéro pour tout état', () => {
    const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer;
    scene.fog = new THREE.Fog(0xffffff, 1, 100); scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
    const etats = [...Object.values(FENETRES.ouest.loggia), ...Object.values(FENETRES.est.loggia)];
    eclairer(scene, rendu, NOEL); expect(FEN.chaud.value).toEqual(FEN_NOEL.chaud); expect(FEN_NOEL.chaud[0]).toBeLessThan(FEN_REGLAGE.chaud[0]); expect(FEN_NOEL.chaud[0] / FEN_NOEL.chaud[2]).toBeGreaterThan(FEN_REGLAGE.chaud[0] / FEN_REGLAGE.chaud[2]);
    for (const monde of [NUIT, NOEL]) { eclairer(scene, rendu, monde); eclairer(scene, rendu, null);
      expect(FEN.chaud.value).toEqual([0, 0, 0]); expect(FEN.froid.value).toEqual([0, 0, 0]);
      for (const e of etats) for (const v of [0.05, 0.3, 0.5, 0.7, 0.95]) for (const c of lueurFenetre(e, 1, v)) expect(f32(c)).toBe(0); }
    eclairer(scene, rendu, NUIT); expect(FEN.chaud.value).toEqual(FEN_REGLAGE.chaud);
    // chaude (rouge > vert > bleu) pour une travée chaude, plus bleue que rouge pour la travée froide
    const chaude = lueurFenetre(FENETRES.ouest.loggia[1], 1, 0.3), froide = lueurFenetre(FENETRES.ouest.loggia[10], 1, 0.3);
    expect(chaude[0]).toBeGreaterThan(chaude[1] * 1.6); expect(chaude[1]).toBeGreaterThan(chaude[2] * 2); expect(froide[2]).toBeGreaterThan(froide[0]);
    eclairer(scene, rendu, null);
  });
  it('tenue au loin : la lueur monte avec la distance, sans seuil, bornée', () => {
    expect(gainLoin(5)).toBe(1); expect(gainLoin(FEN_LOIN.debut)).toBe(1); expect(gainLoin(400)).toBe(1 + FEN_LOIN.gain); expect(gainLoin(FEN_LOIN.debut + FEN_LOIN.etendue / 2)).toBeCloseTo(1 + FEN_LOIN.gain / 2, 9);
    // en marchant (0,2 m par pas) : jamais plus de 1 % d'écart d'une image à l'autre
    for (let d = 0; d < 200; d += 0.2) { expect(gainLoin(d + 0.2)).toBeGreaterThanOrEqual(gainLoin(d)); expect(gainLoin(d + 0.2) / gainLoin(d)).toBeLessThan(1.01); }
  });
  it('bandes : baie entière, bas de la baie sous le store, mezzanine seule, tout', () => {
    fenetresDeNuit(true);
    const allume = (b: keyof typeof BANDE, v: number) => lueurFenetre([1, 0, BANDE[b][0], BANDE[b][1]], 1, v)[0] > 0;
    // v : mezzanine 0,648 à 0,863 ; grande baie 0,102 à 0,512 (pixels 70–180 et 250–460 d'une texture de 512)
    expect([allume('baie', 0.2), allume('baie', 0.5), allume('baie', 0.7)]).toEqual([true, true, false]);
    expect([allume('bas', 0.2), allume('bas', 0.4), allume('bas', 0.7)]).toEqual([true, false, false]);
    expect([allume('mezz', 0.2), allume('mezz', 0.5), allume('mezz', 0.7)]).toEqual([false, false, true]);
    expect([allume('tout', 0.2), allume('tout', 0.7)]).toEqual([true, true]);
    // le store s'arrête sur un petit-bois de la grande baie (y = 355 px), pas au milieu d'un carreau
    expect((1 - BANDE.bas[0]) * 512).toBeCloseTo(250 + 210 / 2, 0);
    fenetresDeNuit(false);
  });
  it('choix par travée : environ une sur cinq, jamais un motif, jamais la même suite sur les deux palais', () => {
    expect(allumees() / TRAVEES).toBeGreaterThan(0.2); expect(allumees() / TRAVEES).toBeLessThan(0.3);
    const pasDe = (r: number[]) => r.slice(1).map((v, i) => v - r[i]);
    const rangs = (p: 'ouest' | 'est') => Object.keys(FENETRES[p].loggia).map(Number).sort((a, b) => a - b), o = rangs('ouest'), e = rangs('est');
    for (const r of [o, e]) {
      const pas = r.slice(1).map((v, i) => v - r[i]);
      // pas tous égaux (un motif), ni symétriques autour de la travée du milieu
      expect(new Set(pas).size).toBeGreaterThan(1); expect(r.map(v => 12 - v).sort((a, b) => a - b)).not.toEqual(r);
      // des voisines groupées (une même pièce : même état), deux ou trois, jamais quatre de suite
      const suites: number[][] = []; for (const v of r) { const d = suites[suites.length - 1]; if (d && v === d[d.length - 1] + 1) d.push(v); else suites.push([v]); }
      expect(Math.max(...suites.map(q => q.length))).toBeGreaterThanOrEqual(2); expect(Math.max(...suites.map(q => q.length))).toBeLessThanOrEqual(3);
      for (const q of suites) for (const v of q) expect(FENETRES[r === o ? 'ouest' : 'est'].loggia[v]).toEqual(FENETRES[r === o ? 'ouest' : 'est'].loggia[q[0]]);
      expect(suites.filter(q => q.length === 1).length).toBeGreaterThanOrEqual(2);
    }
    // les deux palais ne groupent pas de la même façon
    expect(pasDe(o)).not.toEqual(pasDe(e));
    // ni la même suite, ni la même décalée ou retournée
    for (let d = -12; d <= 12; d++) { expect(e.map(v => v + d)).not.toEqual(o); expect(e.map(v => 12 - v + d).sort((a, b) => a - b)).not.toEqual(o); }
    expect(FENETRES.ouest.pavillons).not.toEqual(FENETRES.est.pavillons); expect(FENETRES.ouest.pavillons[0]).not.toEqual(FENETRES.ouest.pavillons[1]);
    const tous = [...Object.values(FENETRES.ouest.loggia), ...Object.values(FENETRES.est.loggia), ...FENETRES.ouest.pavillons.flatMap(p => Object.values(p)), ...FENETRES.est.pavillons.flatMap(p => Object.values(p))];
    // des stores à mi-hauteur, des mezzanines seules, une fenêtre froide au moins, des forces différentes
    expect(tous.filter(t => t[2] === BANDE.bas[0]).length).toBeGreaterThanOrEqual(2); expect(tous.filter(t => t[3] < 0).length).toBeGreaterThanOrEqual(2);
    expect(tous.filter(t => t[1] > 0.8).length).toBeGreaterThanOrEqual(1); expect(tous.filter(t => t[1] > 0.8).length).toBeLessThan(tous.length / 3);
    expect(new Set(tous.map(t => t[0])).size).toBeGreaterThan(tous.length / 2);
  });
  it('chaque travée de la loggia porte son état sur tous ses sommets, aux deux niveaux de détail', () => {
    for (const geo of [loggiaPlan(0, FENETRES.est.loggia), loggiaMur(0, FENETRES.est.loggia)]) {
      const a = geo.getAttribute('aFen'), p = geo.getAttribute('position'), parX = new Map<number, Set<string>>();
      expect(a.itemSize).toBe(4); expect(a.count).toBe(p.count);
      let allumes = 0;
      for (let i = 0; i < a.count; i++) { const k = Math.round(p.getX(i) / 5.5), s = parX.get(k) ?? new Set<string>(); s.add([a.getX(i), a.getY(i), a.getZ(i), a.getW(i)].join()); parX.set(k, s); if (a.getX(i) > 0) allumes++; }
      expect(allumes).toBeGreaterThan(0); expect(allumes).toBeLessThan(a.count / 2);
      expect(new Set([...parX.values()].flatMap(s => [...s])).size).toBe(new Set(Object.values(FENETRES.est.loggia).map(String)).size + 1);
    }
    // sans état, tout est noir : la géométrie porte quand même l'attribut (jamais de valeur par défaut du contexte)
    const nu = loggiaPlan(0).getAttribute('aFen'); for (let i = 0; i < nu.count; i++) expect(nu.getX(i)).toBe(0);
    // pavillon : 7 quads, la face d'abord, puis flanc est et flanc ouest en alternance
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(42 * 3), 3));
    const pa = poserFenPavillon(g, { 0: [1, 0, 0.58, 1], 4: [0.5, 0, 0.58, 1] }).getAttribute('aFen'), forces = [0, 6, 12, 18, 24, 30, 36].map(i => pa.getX(i));
    expect(forces).toEqual([1, 0, 0.5, 0, 0, 0, 0]); expect(NOIRE[0]).toBe(0);
  });
  it('masque : petits-bois noirs devant la lumière, plafond plus clair que le bas, voilages plus clairs que la vitre, plis visibles', () => {
    const vitre: [number, number, number, number] = [84, 250, 88, 210], voile: [number, number, number, number] = [84, 250, 37, 210];
    const rouge = (x: number, y: number, mats = [voile]) => Math.min(255, lueurMasque([vitre], mats).reduce((s, [rx, ry, rw, rh, r]) => s + (x >= rx && x < rx + rw && y >= ry && y < ry + rh ? r : 0), 0));
    // petits-bois : l'axe vertical (x = 128) et les trois traverses (y = 302,5 ; 355 ; 407,5)
    for (const y of [270, 330, 380, 440]) expect(rouge(128, y)).toBe(0); for (const x of [90, 110, 150, 165]) for (const y of [302.5, 355, 407.5]) expect(rouge(x, y)).toBe(0);
    // autour de la vitre : un liseré faible sur la pierre du cadre (moins du quart du carreau le plus sombre), rien au-delà
    expect(rouge(80, 300)).toBeGreaterThan(0); expect(rouge(80, 300)).toBeLessThan(rouge(150, 440, []) / 4); expect(rouge(70, 300)).toBe(0); expect(rouge(128, 240)).toBe(0);
    // vitre nue (côté droit) : plus claire en haut qu'en bas
    expect(rouge(150, 270, [])).toBeGreaterThan(rouge(150, 440, []) * 1.8);
    // voilage : plus clair que la vitre nue à la même hauteur, et ses plis (une colonne sur sept) restent au niveau de la vitre
    const colonnes = Array.from({ length: 30 }, (_, i) => rouge(86 + i, 330));
    expect(Math.max(...colonnes)).toBeGreaterThan(rouge(150, 330, []) + 80); expect(Math.min(...colonnes)).toBeLessThan(Math.max(...colonnes) - 80);
    expect(colonnes.filter(c => c === Math.min(...colonnes)).length).toBeGreaterThanOrEqual(6);
    // l'abat-jour : un point plus clair que son carreau
    expect(rouge(84 + 88 * 0.62 + 4, 250 + 210 * 0.56 + 5, [])).toBeGreaterThan(rouge(160, 250 + 210 * 0.56 + 5, []) + 60);
  });
});

describe('T255 : fenêtres des immeubles lointains et de la rue Royale', () => {
  it('une fenêtre allumée par quad, sur des façades tournées vers la place, alignée sur la tuile, lucarnes comprises, part bornée', () => {
    FACADES_LOIN.length = 0;
    try {
      // façades de 24 m (2 répétitions de la tuile : 8 travées, 5 étages, mansarde de 21 à 25 m en retrait de 1,5 m) : une
      // qui regarde la place (z = −200), une qui lui tourne le dos (z = −230), puis 14 autres côte à côte (z = −260), toutes à portée
      const facade = (x: number, z: number, sens: 1 | -1): (typeof FACADES_LOIN)[number] => { const a = x - 12 * sens, b = x + 12 * sens; return [[a, 0, z], [b, 0, z], 21, 2, [a, 25, z - 1.5 * sens], [b, 25, z - 1.5 * sens]]; };
      FACADES_LOIN.push(facade(-100, -200, 1), facade(-100, -230, -1));
      for (let k = 0; k < 14; k++) FACADES_LOIN.push(facade(-100 + k * 30, -260, 1));
      for (const q of FACADES_LOIN) expect(Math.hypot((q[0][0] + q[1][0]) / 2, q[0][2])).toBeLessThan(LOIN.portee);
      const pos: number[] = [], col: number[] = [], idx: number[] = [], n = fenetresLoin(null, pos, col, idx);
      expect(n).toBe(pos.length / 12); expect(idx.length).toBe(n * 6); expect(col.length).toBe(n * 16);
      let etages = 0, combles = 0;
      for (let q = 0; q < n; q++) {
        const x0 = pos[q * 12], y0 = pos[q * 12 + 1], z = pos[q * 12 + 2], x1 = pos[q * 12 + 3], y1 = pos[q * 12 + 7], z1 = pos[q * 12 + 8];
        // jamais sur la façade qui tourne le dos
        expect(Math.abs(z + 230)).toBeGreaterThan(2); expect(Math.min(Math.abs(z + 200), Math.abs(z + 260))).toBeLessThan(2);
        if (y0 < 21) { etages++;
          // devant son mur ; large de 3/8 de travée (3 m), calée au milieu de sa travée ; haute d'un étage de la tuile
          expect([-200 + LOIN.devant, -260 + LOIN.devant].some(v => Math.abs(z - v) < 1e-6)).toBe(true);
          expect(x1 - x0).toBeCloseTo(3 * 0.375, 5); expect((((x0 + 112) % 3) + 3) % 3).toBeCloseTo(3 * 0.3125, 4);
          expect(y1 - y0).toBeCloseTo(21 * 36 / 317.5, 5); expect(y0).toBeGreaterThan(21 * 0.2); expect(y1).toBeLessThan(21 * 0.95);
        } else { combles++;
          // lucarne : dans la pente de la mansarde (entre 21 et 25 m, en retrait), plus étroite que les fenêtres
          expect(y0).toBeGreaterThan(21); expect(y1).toBeLessThan(25); expect(z1).toBeLessThan(z); expect(x1 - x0).toBeCloseTo(3 * 0.28, 5);
        }
        // opacité : plus faible en bas, bornée
        expect(col[q * 16 + 3]).toBeCloseTo(col[q * 16 + 11] * 0.6, 6); expect(col[q * 16 + 11]).toBeLessThanOrEqual(LOIN.a[1]);
      }
      // une dispersion nette : entre une fenêtre sur dix et une sur quatre aux étages, des lucarnes mais moins
      expect(etages / (15 * 8 * 5)).toBeGreaterThan(0.1); expect(etages / (15 * 8 * 5)).toBeLessThan(0.25);
      expect(combles).toBeGreaterThan(15 * 8 * 0.04); expect(combles / (15 * 8)).toBeLessThan(etages / (15 * 8 * 5));
      // pas un motif : les étages et les travées allumés ne se répètent pas d'une façade à l'autre
      const cle = (k: number) => { const t: string[] = []; for (let q = 0; q < n; q++) { const x = pos[q * 12], z = pos[q * 12 + 2]; if (Math.abs(z + 260 - LOIN.devant) < 1e-6 && x > -112 + k * 30 && x < -88 + k * 30) t.push(Math.round(x + 112 - k * 30) + ':' + Math.round(pos[q * 12 + 1])); } return t.join(); };
      expect(new Set(Array.from({ length: 12 }, (_, k) => cle(k))).size).toBeGreaterThanOrEqual(10);
      // plafond : la part baisse pour toutes les façades quand il y en a trop (jamais « les premières servies »)
      for (let k = 0; k < 400; k++) FACADES_LOIN.push(facade(-100 + (k % 10) * 30, -290 - Math.floor(k / 10) * 3, 1));
      const p2: number[] = [], n2 = fenetresLoin(null, p2, [], []);
      expect(n2).toBeGreaterThan(LOIN.max * 0.8); expect(n2).toBeLessThan(LOIN.max * 1.2);
      let pres = 0; for (let q = 0; q < n2; q++) if (p2[q * 12 + 2] > -262) pres++;
      expect(pres).toBeGreaterThan(n * 0.1); expect(pres).toBeLessThan(n * 0.5);
    } finally { FACADES_LOIN.length = 0; }
  });
  // T191 : la place dessine les murs de la rue en deux maillages (le bas des façades de l'est, à l'ombre des immeubles de l'ouest,
  // est à part) que la zone remplace ; la vraie pièce `palais` est construite ici et ses fenêtres de nuit relues
  it('rue Royale : sur les deux maillages de la place, chaque fenêtre allumée tombe sur une fenêtre peinte, rangée basse des façades à l\'ombre comprise ; un mur de zone du même nom ne compte pas', async () => {
    const { Decor } = await import('../src/decor/contexte'), { materiauxPalais, palais, ROYALE_OMBRE, ROYALE_SAUT } = await import('../src/decor/palais'), { ROYALE_MURS } = await import('@shared/zones');
    const d = new Decor(new THREE.Scene(), null as never), ciel = { width: 64, height: 16, getContext: () => contexte() };
    d.skyTex = new THREE.CanvasTexture(ciel as never); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize();
    materiauxPalais(d); palais(d);
    const murs: THREE.Mesh[] = []; d.scene.traverse(o => { if (o.name.startsWith(LOIN.rue)) murs.push(o as THREE.Mesh); });
    expect(murs.map(m => m.name).sort()).toEqual(['royale-murs', 'royale-murs-dos', 'royale-murs-ombre']);
    for (const m of murs) { expect(m.geometry.attributes.aFen.count).toBe(m.geometry.attributes.position.count); expect((m.material as THREE.Material).customProgramCacheKey()).toBe((murs[0].material as THREE.Material).customProgramCacheKey()); }
    expect((murs[0].material as THREE.Material).customProgramCacheKey().split('|')[0]).toBe('vitres');
    // le maillage à l'ombre ne monte pas plus haut que la ligne d'ombre, et seulement à l'est
    const bas = murs.find(m => m.name === 'royale-murs-ombre')!; bas.geometry.computeBoundingBox();
    expect(bas.geometry.boundingBox!.max.y).toBeCloseTo(ROYALE_OMBRE, 6); expect(bas.geometry.boundingBox!.min.x).toBeGreaterThan(0);
    const garde = FACADES_LOIN.splice(0);
    try {
      const pos: number[] = [], n = fenetresLoin(d.scene, pos, [], []);
      // les quatre rangées peintes de la tuile de la rue, en mètres sur un mur de 24 m
      const rangs = [0, 1, 2, 3].map(j => [24 * (1 - (154 + 82 * j) / 512), 24 * (1 - (96 + 82 * j) / 512)]), parRang = [[0, 0, 0, 0], [0, 0, 0, 0]];
      let basEst = 0;
      for (let q = 0; q < n; q++) {
        const x = pos[q * 12], y0 = pos[q * 12 + 1], z = pos[q * 12 + 2], y1 = pos[q * 12 + 7];
        // T260 : au sud du carrefour le mur de 16 m saute le deuxième étage de la tuile : au-dessus de la coupe, les rangées sont plus basses d'un étage
        const saut = -z > ROYALE_MURS[0][0] && -z < ROYALE_MURS[0][1] && y0 > 8.5 ? ROYALE_SAUT : 0;
        const j = rangs.findIndex(r => Math.abs(r[0] - saut - y0) < 1e-3 && Math.abs(r[1] - saut - y1) < 1e-3);
        if (saut) { expect(j).toBeLessThan(2); expect(y1).toBeLessThan(16); }
        expect([q, y0, y1, j >= 0]).toEqual([q, y0, y1, true]);
        parRang[x > 0 ? 1 : 0][j]++;
        // rangée basse (5,2 à 8 m) d'une façade de l'est avant le carrefour : elle est dans le maillage à l'ombre
        if (x > 0 && j === 3 && -z < ROYALE_MURS[0][1]) { basEst++; expect(y1).toBeLessThan(ROYALE_OMBRE); }
      }
      expect(n).toBeGreaterThan(40); expect(basEst).toBeGreaterThan(0);
      for (const cote of parRang) for (const c of cote) expect(c).toBeGreaterThan(0);
      expect(ROYALE_SAUT).toBeCloseTo(rangs[1][0] - rangs[2][0], 6);
      // un mur de zone porte le même nom, sans `aFen` : il n'ajoute rien
      const zone = new THREE.Mesh(murs[0].geometry.clone(), murs[0].material); zone.geometry.deleteAttribute('aFen'); zone.name = 'royale-murs'; d.scene.add(zone);
      expect(fenetresLoin(d.scene, [], [], [])).toBe(n);
    } finally { FACADES_LOIN.push(...garde); }
  });
});

describe('T255 : lumière des réverbères sur la pierre', () => {
  const lampe = { x: 0, y: 4.85, z: 0, r: 7.5 };
  it('éclairement : face tournée vers la lanterne et proche, rien de dos, rien au-delà de la portée, rien au-dessus du toit, jamais plus que le plafond', () => {
    const I = (x: number, y: number, nx = -1, portee = 1.15) => lueurPierre(x, y, 0, nx, 0, 0, [lampe], portee);
    expect(I(1, 4)).toBe(LAMPE_PIERRE.max);
    expect(I(6, 3)).toBeGreaterThan(I(8, 3) * 1.8); expect(I(8, 3)).toBeGreaterThan(0.02); expect(I(6, 3)).toBeLessThan(LAMPE_PIERRE.max);
    expect(I(3, 3, 1)).toBe(0); expect(I(7.5 * 1.15 + 0.01, 3)).toBe(0); expect(I(3, 4.85 + LAMPE_PIERRE.capot + 0.01)).toBe(0);
    expect(I(3, 3, -1, 0.4)).toBeLessThan(I(3, 3) * 0.05 + 1e-9);
    // une lanterne sans flaque (les deux bras des candélabres) n'éclaire rien
    expect(lueurPierre(1, 4, 0, -1, 0, 0, [{ ...lampe, r: 0 }])).toBe(0);
    // continu : pas de marche de plus de 0,07 par 10 cm (un sixième du plafond ; mesuré : 0,054 au-dessus de la lanterne, 0,015
    // en distance), en hauteur comme en distance
    for (let y = 0; y < 7; y += 0.1) expect(Math.abs(I(4, y + 0.1) - I(4, y))).toBeLessThan(0.07);
    for (let x = 0.5; x < 9; x += 0.1) expect(Math.abs(I(x + 0.1, 3) - I(x, 3))).toBeLessThan(0.07);
  });
  const mur = (x: number, nom: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 12), new THREE.MeshBasicMaterial()); m.position.set(x, 3, 0); m.name = nom; return m; };
  const construire = (scene: THREE.Scene, ls = [lampe]) => { const pos: number[] = [], col: number[] = [], idx: number[] = [], g = decalquesLampes(scene, ls, [1, 0.7, 0.4], pos, col, idx); let r = g.next(); while (!r.done) r = g.next(); return { n: r.value, pos, col, idx }; };
  it('un mur près d\'une lampe est recopié sur sa face éclairée seulement, 2 cm devant, redécoupé ; sans lampe ou sans nom : rien', () => {
    const scene = new THREE.Scene(); scene.add(mur(3, 't48-arcades'), mur(40, 't48-arcades'), mur(-3, 'autre'));
    const { n, pos, col, idx } = construire(scene);
    expect(n).toBeGreaterThan(12); expect(n).toBeLessThan(400); expect(idx.length).toBe(n * 3); expect(DECALQUES['t48-arcades']).toBe(n);
    let face = 0;
    for (let i = 0; i < pos.length / 3; i++) {
      const x = pos[i * 3], a = col[i * 4 + 3];
      // jamais sur le mur lointain, ni sur le maillage qui n'est pas de la liste (x < 0)
      expect(x).toBeGreaterThan(2.7); expect(x).toBeLessThan(3.3); expect(a).toBeLessThanOrEqual(LAMPE_PIERRE.max);
      if (Math.abs(x - (2.75 - LAMPE_PIERRE.recul)) < 1e-5) face++;
      // la face de dos (x = 3,25) ne reçoit rien
      expect(Math.abs(x - 3.25 - LAMPE_PIERRE.recul)).toBeGreaterThan(1e-3);
    }
    expect(face).toBeGreaterThan(pos.length / 3 * 0.6);
    // la face tournée vers la lampe (2 triangles de 12 × 6 m) a été redécoupée : aucune arête de plus de `arete`
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = idx[t * 3 + k] * 3, b = idx[t * 3 + (k + 1) % 3] * 3;
      expect(Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2])).toBeLessThanOrEqual(LAMPE_PIERRE.arete + 1e-6); }
    // témoin : la même scène sans lampe à flaque
    expect(construire(scene, [{ ...lampe, r: 0 }]).n).toBe(0);
  });
  it('maillage instancié, hauteur bornée par maillage, plafond de triangles ; le maillage des flaques les porte quand il reçoit la scène', () => {
    const scene = new THREE.Scene(), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 6.9, 0.5).translate(0, 3.45, 0), new THREE.MeshBasicMaterial(), 2);
    im.name = 't255-piles'; im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(2, 0, 2)); im.setMatrixAt(1, new THREE.Matrix4().makeTranslation(60, 0, 0)); scene.add(im);
    const r = construire(scene);
    expect(r.n).toBeGreaterThan(4);
    // seule l'instance voisine de la lampe, et rien au-dessus de la hauteur donnée pour ce maillage
    for (let i = 0; i < r.pos.length / 3; i++) { expect(r.pos[i * 3]).toBeLessThan(3); expect(r.pos[i * 3 + 1]).toBeLessThanOrEqual(6.9 + 0.03); }
    const cheval = mur(3, 't230-marly'); cheval.geometry.translate(0, 6, 0); const s2 = new THREE.Scene(); s2.add(cheval);
    // tout le maillage est au-dessus de 5,9 m sauf rien : ses triangles commencent à 6 m
    expect(construire(s2).n).toBe(0);
    const construireFlaques = (sc: THREE.Scene | null) => { const g = flaquesMesh([lampe], NUIT.flaque, sc); let q = g.next(); while (!q.done) q = g.next(); return q.value; };
    const sans = construireFlaques(null), avec = construireFlaques(scene);
    // T395 : avec la scène (la nuit du festival), la flaque au sol d'une lampe de la place n'est plus un éventail : le sol la compte
    expect(sans.geometry.index!.count / 3).toBe(48); expect(avec.geometry.index!.count / 3).toBe(r.n); expect(avec.userData.t255.pierre).toBe(r.n);
    expect(LAMPE_PIERRE.triangles).toBeLessThanOrEqual(6000);
  });
  it('obélisque : le fût est sombre et bleuté en haut, clair et rosé au pied (plus de vert et de bleu que la lumière orange seule)', () => {
    const a = PIERRE_NUIT_REGLAGE.aiguille;
    expect(a.haut[0] + a.haut[1] + a.haut[2]).toBeLessThan((a.pied[0] + a.pied[1] + a.pied[2]) / 4);
    expect(a.pied[1]).toBeGreaterThan(a.pied[0] * 1.5); expect(a.pied[2]).toBeGreaterThan(a.pied[0] * 1.2); expect(a.haut[2]).toBeGreaterThan(a.haut[0] * 3);
    // lisible de loin : le pied reçoit plus de dix fois la lumière de la pointe
    expect(a.pied[0] + a.pied[1] + a.pied[2]).toBeGreaterThan((a.haut[0] + a.haut[1] + a.haut[2]) * 10);
  });
});
