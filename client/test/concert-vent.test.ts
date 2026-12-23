// T127 : la toile de fond du concert bouge dans le vent (client/src/concert-fond.ts). On vérifie que toutes les couches
// bougent d'un bloc (chaque triangle tient dans une facette de la grille, donc le déplacement interpolé par le GPU est la
// même fonction du point pour toutes), que l'amplitude est bornée, que les bords ne bougent pas, que rien de la scène n'est
// à portée de la toile en mouvement, et que le crochet est bien posé sur le matériau partagé, à l'horloge du vent des arbres.
import { describe, expect, it } from 'vitest';
import { ShaderLib } from 'three';
import { PORTIQUE, SINGER, STAGE } from '@shared/concert';
import { groundAt } from '@shared/world';
import { ONDE, TOILE, TOILE_REPERE, glslToile, glslToilePars, ondeNoeud, ondeToile, rafaleToile, surFacette, tenueNoeud, toileDeFond } from '../src/concert-fond';
import { MAT, vcMetal } from '../src/ornements';
import { VENT, ventBloc } from '../src/saison';
import { stageGeo } from '../src/concert';

const X0 = 66.5, Y = -78.15, Z0 = 1.2;
const g = toileDeFond(X0, Y, Z0), P = g.attributes.position.array as Float32Array, NT = P.length / 9;
const PHASE = TOILE_REPERE.value.z;
// coordonnées de toile (m) du sommet s du triangle t, et sa profondeur (m, vers le public)
const uv = (t: number, s: number): [number, number] => [P[t * 9 + s * 3] - X0, P[t * 9 + s * 3 + 1] - Z0];
const prof = (t: number) => -P[t * 9 + 2] - Y;
// instants : un pas qui ne tombe sur aucune période, dix minutes de jeu
const INSTANTS = Array.from({ length: 240 }, (_, k) => k * 2.537);

describe('toile de fond du concert dans le vent (T127)', () => {
  it('chaque triangle, affiche et dos, tient dans une seule facette de la grille', () => {
    const cu = TOILE.l / ONDE.nx, cv = TOILE.h / ONDE.ny, TOL = 2e-5;
    let hors = 0;
    for (let t = 0; t < NT; t++) {
      const s = [0, 1, 2].map(k => uv(t, k)), mu = (s[0][0] + s[1][0] + s[2][0]) / 3, mv = (s[0][1] + s[1][1] + s[2][1]) / 3;
      const i = Math.min(Math.floor(mu / cu), ONDE.nx - 1), j = Math.min(Math.floor(mv / cv), ONDE.ny - 1), bas = mu / cu - i + mv / cv - j <= 1 ? 1 : -1;
      for (const [u, v] of s) { const fx = u / cu - i, fy = v / cv - j;
        if (fx < -TOL || fx > 1 + TOL || fy < -TOL || fy > 1 + TOL || bas * (1 - fx - fy) < -TOL) hors++; }
    }
    expect(hors).toBe(0);
    // la grille sert : des facettes sont partagées par plusieurs couches
    expect(NT).toBeGreaterThan(2 * ONDE.nx * ONDE.ny * 3);
  });

  it('en un même point, toutes les couches se déplacent de la même distance, à tout instant', () => {
    // points tirés d'une suite fixe ; pour chacun, le triangle de chaque couche qui le contient
    let gr = 11; const alea = () => { gr = (gr * 16807) % 2147483647; return gr / 2147483647; };
    const pts = Array.from({ length: 300 }, () => [alea() * TOILE.l, alea() * TOILE.h] as [number, number]);
    let pire = 0, couchesMax = 0, bouge = 0;
    for (const [pu, pv] of pts) {
      const dessus: { k: number; w: number[]; t: number }[] = [];
      for (let t = 0; t < NT; t++) {
        const [ax, ay] = uv(t, 0), [bx, by] = uv(t, 1), [cx, cy] = uv(t, 2), d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        const w0 = ((bx - pu) * (cy - pv) - (by - pv) * (cx - pu)) / d, w1 = ((cx - pu) * (ay - pv) - (cy - pv) * (ax - pu)) / d;
        if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) dessus.push({ k: Math.round(prof(t) / TOILE.pas * 100), w: [w0, w1, 1 - w0 - w1], t });
      }
      const couches = new Set(dessus.map(c => c.k));
      // l'affiche (couche 0) et le dos couvrent tout
      expect(couches.size).toBeGreaterThanOrEqual(2);
      couchesMax = Math.max(couchesMax, couches.size);
      for (const t of [0.4, 3.1, 7.77, 12.3, 55.5, 301.2]) {
        // ce que dessine le GPU : le déplacement de chaque sommet, interpolé dans le triangle
        const d = dessus.map(c => ONDE.ampl * c.w.reduce((s, w, k) => s + w * ondeToile(...uv(c.t, k), t, PHASE), 0));
        const vrai = ONDE.ampl * ondeToile(pu, pv, t, PHASE);
        for (const x of d) pire = Math.max(pire, Math.abs(x - vrai));
        bouge = Math.max(bouge, Math.abs(vrai));
      }
    }
    // 0,05 mm : 280 fois moins que l'écart entre deux couches
    expect(pire).toBeLessThan(5e-5);
    expect(TOILE.pas / 5e-5).toBeGreaterThan(200);
    expect(couchesMax).toBeGreaterThanOrEqual(4);
    // et ça bouge : plus de 2 cm quelque part
    expect(bouge).toBeGreaterThan(0.02);
    expect(pire).toBeLessThan(bouge / 1000);
  });

  it('amplitude bornée, bords immobiles, mouvement lent', () => {
    let max = 0, vite = 0;
    for (const t of INSTANTS) for (let i = 0; i <= ONDE.nx; i++) for (let j = 0; j <= ONDE.ny; j++) {
      const o = ondeNoeud(i, j, t, PHASE);
      max = Math.max(max, Math.abs(o));
      vite = Math.max(vite, Math.abs(ondeNoeud(i, j, t + 0.01, PHASE) - o) / 0.01 * ONDE.ampl);
      if (i === 0 || j === 0 || i === ONDE.nx || j === ONDE.ny) expect(Math.abs(o)).toBe(0);
    }
    expect(max).toBeLessThanOrEqual(1); expect(max).toBeGreaterThan(0.6);
    // le long des bords, entre deux nœuds aussi
    for (const t of INSTANTS.slice(0, 20)) for (let k = 0; k <= 40; k++) {
      const a = k / 40;
      for (const [u, v] of [[a * TOILE.l, 0], [a * TOILE.l, TOILE.h], [0, a * TOILE.h], [TOILE.l, a * TOILE.h]]) expect(Math.abs(ondeToile(u, v, t, PHASE))).toBeLessThan(1e-12);
    }
    // « doucement » : 16 cm de déplacement au plus au fort d'une rafale, et aucun point ne va plus vite que 30 cm/s
    expect(ONDE.ampl).toBeLessThanOrEqual(0.16);
    expect(vite).toBeLessThan(0.3); expect(vite).toBeGreaterThan(0.02);
    console.log('T127 vitesse :', vite.toFixed(3));
    // la rafale reste entre le calme et 1
    for (const t of INSTANTS) { const r = rafaleToile(t, PHASE); expect(r).toBeGreaterThanOrEqual(ONDE.calme - 1e-12); expect(r).toBeLessThanOrEqual(1 + 1e-12); }
    // la clarté suit l'onde, autant en plus sur les crêtes qu'en moins dans les creux (au repos : les couleurs de T92), de 15 % au plus
    expect(ONDE.teinte).toBeLessThanOrEqual(0.15); expect(ONDE.teinte).toBeGreaterThan(0.1);
    expect(glslToile()).toContain(`vColor.rgb *= 1.0 + ${ONDE.teinte.toFixed(5)} * to;`);
  });

  it('rien de la scène n\'est à portée de la toile en mouvement : portique, projecteurs, tubes, bande de pied, chanteuse', () => {
    const S = STAGE, x0 = S.x - TOILE.l / 2, ty = S.y - S.hh + PORTIQUE.recul, z0 = groundAt(S.x, S.y) + S.z;
    const sg = stageGeo().geo, p = sg.attributes.position.array as Float32Array, c = sg.attributes.color.array as Float32Array;
    expect(TOILE_REPERE.value.x).toBeCloseTo(x0, 5); expect(TOILE_REPERE.value.y).toBeCloseTo(z0, 5);
    // précision du tampon de profondeur au point de la place le plus éloigné de la scène (m)
    const FIN = 305 ** 2 / (0.5 * 2 ** 24);
    // la part de ONDE.ampl qu'un point de la toile peut atteindre (borne : la tenue de ses nœuds, interpolée)
    const portee = (u: number, v: number) => surFacette(u, v, tenueNoeud);
    let toile = 0, devant = 0, tubes = 0, fixes = 0, amplMax = Infinity;
    const K = 12, nt = p.length / 9;
    for (let t = 0; t < nt; t++) {
      if (c[t * 12 + 3] === MAT.toile) { toile++; continue; }
      // points du triangle : une grille barycentrique (un tube de 9,4 m n'a de sommets qu'à ses bouts, hors de la toile)
      for (let a = 0; a <= K; a++) for (let b = 0; a + b <= K; b++) {
        const w = [a / K, b / K, 1 - (a + b) / K], q = [0, 1, 2].map(k => w[0] * p[t * 9 + k] + w[1] * p[t * 9 + 3 + k] + w[2] * p[t * 9 + 6 + k]);
        const u = q[0] - x0, v = q[1] - z0, d = -q[2] - ty;
        if (u < -1e-4 || u > TOILE.l + 1e-4 || v < -1e-4 || v > TOILE.h + 1e-4) continue;
        const m = portee(u, v);
        // là où la toile bouge de moins de 2 mm (ses coins, que les platines des tours traversent depuis T92 : 1,4 mm au plus), rien ne change
        if (ONDE.ampl * m < 2e-3) { fixes++; continue; }
        if (d > 0) {
          // devant l'affiche : au-delà de la dernière couche, du déplacement et de la précision de profondeur
          devant++;
          if (m > 0) amplMax = Math.min(amplMax, (d - 8 * TOILE.pas - FIN) / m);
          expect(d - 8 * TOILE.pas - ONDE.ampl * m).toBeGreaterThan(FIN);
        } else {
          // derrière : seuls les deux tubes (la toile y est enfilée) touchent le molleton, à moins de 7 cm d'un bord, là où presque rien ne bouge
          if (d > -ONDE.dos - ONDE.ampl * m - FIN) { tubes++; expect(Math.min(v, TOILE.h - v)).toBeLessThan(0.07); }
          if (m > 0) amplMax = Math.min(amplMax, (-d - FIN) / m);
          expect(-d - ONDE.ampl * m).toBeGreaterThan(FIN);
        }
      }
    }
    expect(toile).toBeGreaterThan(900);
    expect(devant).toBeGreaterThan(0); expect(tubes).toBeGreaterThan(0);
    // marge tirée de la scène : le plus proche voisin (la bande de lumière au pied) permettrait 25 cm ; l'amplitude en garde un quart
    expect(amplMax).toBeGreaterThan(0.2); expect(amplMax).toBeLessThan(0.3);
    expect(ONDE.ampl).toBeLessThan(amplMax * 0.75);
    console.log('T127 marge :', amplMax.toFixed(4));
    // la chanteuse est à plus de 3 m devant
    expect(SINGER.y - ty - 8 * TOILE.pas - ONDE.ampl).toBeGreaterThan(3);
    // la poutre des projecteurs passe au-dessus de la toile
    expect(PORTIQUE.h - 0.3 - 0.024).toBeGreaterThan(TOILE.h);
  });

  it('le crochet est posé sur vcMetal : horloge du vent des arbres, repère de la toile, mêmes rafales', () => {
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    vcMetal.onBeforeCompile(sh as never, null as never);
    expect(sh.uniforms.uVent).toBe(VENT); expect(sh.uniforms.uToile).toBe(TOILE_REPERE);
    expect(sh.vertexShader).toContain('#include <begin_vertex>' + glslToile());
    expect(sh.vertexShader).toContain('#include <common>' + glslToilePars());
    // le déplacement est posé après la couleur de sommet (la classe y est lue) et avant la projection
    const v = sh.vertexShader;
    expect(v.indexOf('#include <color_vertex>')).toBeLessThan(v.indexOf('vColor.a >'));
    expect(v.indexOf('transformed.z -=')).toBeLessThan(v.indexOf('#include <project_vertex>'));
    // la classe de l'écran (lueur de nuit) tient toujours pour la toile, classe au-dessus
    expect(sh.fragmentShader).toContain('vcA > 2.5 ? uEcran'); expect(MAT.toile).toBeGreaterThan(2.5); expect(MAT.toile - 0.5).toBeGreaterThan(MAT.ecran);
    // mêmes rafales que les arbres : cadence et pente lues dans le bloc du vent des feuillages
    const [w, kx, kz] = ONDE.rafale;
    expect(ventBloc(0, 1, 0, 0)).toContain(`sin( uVent * ${w} - wp.x * ${kx} + wp.y * ${kz} )`);
    expect(PHASE).toBeCloseTo(-(X0 + TOILE.l / 2) * kx + -Y * kz, 9);
  });
});
