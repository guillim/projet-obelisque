// Pierre gravée (T7) : fût de l'obélisque en granit rose, trois colonnes de signes en creux par face (la centrale plus large et plus
// marquée, comme sur l'original), cartouches, filets, épaufrures, coulures. Signes abstraits inventés, aucun hiéroglyphe recopié.
// Le creux est peint (fond sombre, arête claire décalée côté lumière), sans carte de relief.
// Plus bas : la surface de la pierre de taille (teinte par bloc, joints d'appareil) partagée par les matériaux de pierre.
import * as THREE from 'three';

type G = CanvasRenderingContext2D;
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function rrect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Un signe abstrait de taille s centré en (x, y), en tracé plein (le relief et la couleur utilisent le même chemin). */
function glyph(g: G, k: number, x: number, y: number, s: number, r: () => number): void {
  g.beginPath();
  switch (k) {
    case 0: g.arc(x, y, s * 0.42, 0, 7); break;                                                             // disque
    case 1: g.arc(x, y, s * 0.44, 0, 7); g.arc(x, y, s * 0.24, 0, 7, true); break;                          // anneau
    case 2: g.arc(x, y + s * 0.2, s * 0.46, Math.PI, 0); g.closePath(); break;                               // demi-disque
    case 3: g.rect(x - s * 0.5, y - s * 0.09, s, s * 0.18); break;                                           // barre
    case 4: g.rect(x - s * 0.5, y - s * 0.3, s, s * 0.15); g.rect(x - s * 0.5, y + s * 0.15, s, s * 0.15); break;
    case 5: g.moveTo(x - s * 0.42, y + s * 0.4); g.lineTo(x, y - s * 0.42); g.lineTo(x + s * 0.42, y + s * 0.4); g.closePath(); break;
    case 6: { const n = 4; g.moveTo(x - s * 0.5, y); for (let i = 1; i <= n * 2; i++) g.lineTo(x - s * 0.5 + i * s / (n * 2), y + (i % 2 ? -1 : 1) * s * 0.16);   // ondes
      for (let i = n * 2; i >= 0; i--) g.lineTo(x - s * 0.5 + i * s / (n * 2), y + 0.12 * s + (i % 2 ? -1 : 1) * s * 0.16); g.closePath(); break; }
    case 7: g.rect(x - s * 0.36, y - s * 0.36, s * 0.72, s * 0.72); g.rect(x - s * 0.18, y + s * 0.18, s * 0.36, -s * 0.36); break;   // carré évidé
    case 8: g.ellipse(x, y, s * 0.18, s * 0.46, 0.35, 0, 7); break;                                          // feuille
    case 9: g.rect(x - s * 0.08, y - s * 0.46, s * 0.16, s * 0.92); g.arc(x + s * 0.1, y - s * 0.32, s * 0.2, Math.PI, 0); g.rect(x + s * 0.22, y - s * 0.32, s * 0.08, s * 0.2); break;   // crosse
    case 10: g.ellipse(x - s * 0.08, y + s * 0.08, s * 0.34, s * 0.22, 0, 0, 7); g.moveTo(x + s * 0.2, y); g.lineTo(x + s * 0.5, y - s * 0.24); g.lineTo(x + s * 0.44, y + s * 0.14); g.closePath();
      g.rect(x - s * 0.3, y + s * 0.26, s * 0.08, s * 0.22); g.rect(x - s * 0.02, y + s * 0.26, s * 0.08, s * 0.22); break;   // forme animale stylisée
    default: { const w = s * (0.3 + r() * 0.2); g.rect(x - w / 2, y - s * 0.46, w, s * 0.92); }                 // pilier
  }
  g.fill('evenodd');
}

/** Atlas du fût : 4 faces côte à côte (u de 0 à 1 autour de la pyramide tronquée), v le long des 22 m. */
export function obeliskTexture(): THREE.CanvasTexture {
  const W = 1024, H = 2048, F = W / 4;
  const cc = document.createElement('canvas'); cc.width = W; cc.height = H; const g = cc.getContext('2d')!;
  const r = rng(21);
  // granit rose-gris : grain, cristaux sombres et clairs, nuances par plaques
  g.fillStyle = '#c29685'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, r() > 0.5 ? 'rgba(150,100,90,0.18)' : 'rgba(220,180,160,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(r() * W, r() * H); g.scale(40 + r() * 90, 60 + r() * 200); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); }
  for (let i = 0; i < 60000; i++) { const v = r(); g.fillStyle = v > 0.6 ? 'rgba(255,228,210,0.12)' : v > 0.3 ? 'rgba(90,40,30,0.12)' : 'rgba(30,24,26,0.12)'; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  // colonnes : filets verticaux, signes en creux, cartouches ; la centrale plus large et plus profonde
  const cols: [number, number, number][] = [[0.2, 0.17, 0.55], [0.5, 0.24, 0.85], [0.8, 0.17, 0.55]];   // position, largeur (fractions de face), profondeur
  for (let f = 0; f < 4; f++) for (const [cx0, cw, deep] of cols) {
    const cx = f * F + cx0 * F, w = cw * F, top = 70, bot = H - 60;
    for (const sx of [-1, 1]) { g.fillStyle = 'rgba(70,32,24,0.45)'; g.fillRect(cx + sx * w / 2 - 1, top, 2.5, bot - top); }
    let y = top + 14;
    while (y < bot - 40) {
      const s = w * (0.62 + r() * 0.2);
      if (r() < 0.06 && y < bot - 4 * s) {                                                               // cartouche : cadre arrondi, petits signes dedans
        const ch2 = s * 2.6;
        g.strokeStyle = 'rgba(255,225,205,0.3)'; g.lineWidth = 3; rrect(g, cx - s * 0.48 + 1.5, y + 1.5, s * 0.96, ch2, s * 0.4); g.stroke();
        g.strokeStyle = g.fillStyle = `rgba(70,32,24,${0.4 + deep * 0.3})`; g.lineWidth = 3.5; rrect(g, cx - s * 0.48, y, s * 0.96, ch2, s * 0.4); g.stroke(); g.fillRect(cx - s * 0.5, y + ch2 + 3, s, 4);
        for (let k = 0; k < 3; k++) { const kk = Math.floor(r() * 11), yy = y + s * 0.5 + k * s * 0.72;
          // relief : ombre portée du bord haut-gauche dans le creux, puis le creux ; couleur : creux plus sombre, arête basse claire
          g.fillStyle = 'rgba(255,225,205,0.35)'; glyph(g, kk, cx + 1.5, yy + 1.5, s * 0.52, r); g.fillStyle = 'rgba(66,30,22,0.62)'; glyph(g, kk, cx, yy, s * 0.52, r); }
        y += ch2 + 22; continue;
      }
      const kk = Math.floor(r() * 12);
      if (r() < 0.25) {                                                                                     // deux petits signes côte à côte
        for (const dx of [-0.24, 0.24]) { const k2 = Math.floor(r() * 9);
          g.fillStyle = 'rgba(255,225,205,0.35)'; glyph(g, k2, cx + dx * w + 1.5, y + s * 0.3 + 1.5, s * 0.42, r); g.fillStyle = 'rgba(66,30,22,0.6)'; glyph(g, k2, cx + dx * w, y + s * 0.3, s * 0.42, r); }
        y += s * 0.7 + 8; continue;
      }
      g.fillStyle = 'rgba(255,225,205,0.35)'; glyph(g, kk, cx + 1.5, y + s / 2 + 1.5, s, r); g.fillStyle = `rgba(66,30,22,${0.45 + deep * 0.2})`; glyph(g, kk, cx, y + s / 2, s, r);
      y += s + 10 + r() * 8;
    }
  }
  // éclats et épaufrures sur les arêtes, coulures de pluie, base plus sombre
  for (let f = 0; f <= 4; f++) for (let i = 0; i < 26; i++) { const x = f * F + (r() - 0.5) * 10, y = r() * H, s = 3 + r() * 8;
    g.fillStyle = 'rgba(120,80,70,0.5)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H * 0.9, l = 60 + r() * 300, gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, 'rgba(70,55,55,0)'); gr.addColorStop(0.3, 'rgba(70,55,55,0.12)'); gr.addColorStop(1, 'rgba(70,55,55,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, l); }
  const ao = g.createLinearGradient(0, H - 240, 0, H); ao.addColorStop(0, 'rgba(40,20,30,0)'); ao.addColorStop(1, 'rgba(40,20,30,0.3)'); g.fillStyle = ao; g.fillRect(0, H - 240, W, 240);
  // dessiné à 1024 × 2048 (tracés nets), servi à 512 × 1024 comme l'ancienne texture : même coût de lecture, tracés plus propres
  const out = document.createElement('canvas'); out.width = 512; out.height = 1024; out.getContext('2d')!.drawImage(cc, 0, 0, 512, 1024);
  const map = new THREE.CanvasTexture(out); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

// ---------- Pierre de taille (T7, revue) ----------
// Les murs de bassin, guérites, balustrades, socles et plinthes étaient des aplats crème. Sans texture : appareil calculé dans le
// shader (assises de 50 cm, blocs de 1 m à joints décalés d'un demi-bloc, joint fin adouci selon la taille du pixel), teinte et
// nuance chaude ou froide par bloc (hachage sans sinus). Une lecture de la texture de détail du sol pour le grain a été essayée :
// +3 à +5 % de temps d'image sur les gros plans en émulation (filtrage trilinéaire), retirée. Aucun draw call.

/** GLSL : `stoneSurf( q, joints )` → facteur de couleur, q coordonnées projetées en mètres, joints de 0 (teinte seule) à 1 (appareil) ;
 *  `stoneBoxUv( p, n )` projette selon l'axe dominant de la normale. */
export const STONE_FN = `
vec3 stoneSurf( vec2 q, float joints ) {
	vec2 b = q * vec2( 1.0, 2.0 ); b.x += 0.5 * mod( floor( b.y ), 2.0 );
	vec2 f = ( 0.5 - abs( fract( b ) - 0.5 ) ) * vec2( 1.0, 0.5 ), w = fwidth( q );
	float jn = joints * ( 1.0 - smoothstep( 0.003, 0.008 + max( w.x, w.y ) * 1.5, min( f.x, f.y ) ) );
	vec3 h = fract( floor( b ).xyx * 0.1031 ); h += dot( h, h.yzx + 33.33 );
	float tn = fract( ( h.x + h.y ) * h.z ) - 0.5, tw = fract( h.x * h.z * 7.0 ) - 0.5;
	return ( 1.0 + tn * 0.14 - jn * 0.38 ) * vec3( 1.0 + tw * 0.06, 1.0, 1.0 - tw * 0.08 );
}
vec2 stoneBoxUv( vec3 p, vec3 n ) { vec3 a = abs( n ); return a.y > max( a.x, a.z ) ? p.xz : ( a.x > a.z ? p.zy : p.xy ); }`;

/** GLSL : `stoneLibre( q )` dérègle l'appareil (T111, B199 : sur un long mur, des blocs tous de 1 m sur 50 cm, décalés d'un demi-bloc
 *  une assise sur deux, se lisaient comme un damier). Hauteur d'assise de 43 à 59 cm (une ondulation lente de q.y), puis, par assise,
 *  une longueur de bloc de 0,82 à 1,39 m et un décalage propres (deux suites à pas irrationnel). Un sinus et deux `fract` par pixel. */
const STONE_LIBRE = `
vec2 stoneLibre( vec2 q ) {
	q.y += 0.09 * sin( q.y * 1.7 );
	vec2 h = fract( floor( q.y * 2.0 ) * vec2( 0.6180, 0.7549 ) + 0.31 );
	return vec2( q.x * ( 0.72 + 0.5 * h.y ) + 9.0 * h.x, q.y );
}`;
/** Teintes du quai et du pont (T111, B235) : la famille pâle et grise de T95 (mur des Tuileries `0xc4c3bc`), à la place du sable
 *  d'avant ; `lointain.ts` prolonge le quai avec les mêmes. */
export const QUAI = { mur: 0xc8c4b8, pont: 0xcfcbbf, parapet: 0xdbd7cb };

/**
 * Branche la surface de pierre dans un matériau Lambert ou Standard (dans `onBeforeCompile`, avant ou après d'autres retouches) :
 * `mode` « box » (projection par axe dominant) ou « cyl » (autour de l'axe y local : la géométrie porte `aArc`, angle en tours de
 * 0 à 1 calculé sur le CPU, sans couture ; `k` mètres d'arc par tour, multiple de la longueur d'un bloc pour que l'appareil se referme).
 * `joints` : expression GLSL, 0 (teinte par bloc seule) à 1 ; `cond` : expression GLSL qui limite l'effet (matières de pierre) ;
 * `o.libre` : appareil déréglé (`stoneLibre`) et `o.echelle` : blocs de 1 / `echelle` m (projection « box » seulement : en cylindre
 * l'appareil ne se refermerait plus) ; `o.dessus` : part de l'effet gardée sur les faces tournées vers le ciel (un dallage vu de
 * haut, où la teinte tirée au sort par bloc se lit vite comme un damier) ; `o.local` (T390) : pièces réunies par `decor/fusion.ts`,
 * dont l'appareil part de leur position d'origine (`aLocal`, posé pour une matière marquée `userData.local`).
 */
export function stoneShader(sh: { vertexShader: string; fragmentShader: string }, joints: string, mode: 'box' | 'cyl' = 'box', k = 0, cond = '',
  o: { libre?: boolean; echelle?: number; dessus?: number; local?: boolean } = {}): void {
  const pos = o.local ? 'aLocal' : 'position', libre = !!o.libre && mode === 'box', echelle = o.echelle ?? 1, dessus = o.dessus ?? 1;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;\nvarying vec3 vSN;' + (mode === 'cyl' ? '\nattribute float aArc;' : '') + (o.local ? '\nattribute vec3 aLocal;' : ''))
    .replace('#include <begin_vertex>', `#include <begin_vertex>
	vSP = ${mode === 'cyl' ? `vec3( aArc * ${k.toFixed(3)}, ${pos}.y, length( ${pos}.xz ) )` : pos}; vSN = normal;
	#ifdef USE_INSTANCING
	vSP.xz += instanceMatrix[ 3 ].xz * 0.37;                                    // décalage par instance : appareils différents
	#endif`);
  const uv0 = mode === 'cyl' ? 'vec2( vSP.x, abs( vSN.y ) > 0.7 ? vSP.z : vSP.y )' : 'stoneBoxUv( vSP, vSN )';
  const uv = libre ? `stoneLibre( ${uv0}${echelle === 1 ? '' : ' * ' + echelle.toFixed(3)} )` : uv0;
  const surf = dessus === 1 ? `stoneSurf( ${uv}, ${joints} )` : `mix( vec3( 1.0 ), stoneSurf( ${uv}, ${joints} ), abs( vSN.y ) > 0.5 ? ${dessus.toFixed(2)} : 1.0 )`;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;\nvarying vec3 vSN;' + STONE_FN + (libre ? STONE_LIBRE : ''))
    .replace('#include <color_fragment>', `#include <color_fragment>
	${cond ? `if ( ${cond} )` : ''} diffuseColor.rgb *= ${surf};`);
}
