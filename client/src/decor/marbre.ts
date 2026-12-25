// T397 — le marbre des chevaux de la place et de leurs piédestaux.
// À la caméra rapprochée, les quatre groupes se lisaient comme du plâtre neuf : une seule teinte, sans matière ni ombre portée. Un
// matériau à eux (même éclairage, même pierre de nuit, même neige que `vcSmoothP`), sans dessin ni triangle de plus :
//  - la matière : une texture de 256 × 256 calculée au chargement (veines, nuages de patine, coulures de pluie, piqûres), lue trois fois
//    par pixel de marbre ; les quatre groupes couvrent peu d'écran, et rien d'autre ne porte ce matériau ;
//  - les creux et les ombres : tirés du champ de distance de la figure, sommet par sommet, au chargement (`cuireMarbre`) ;
//  - le piédestal : joints d'assises, moulure du panneau, ombre de la corniche, coulures, pied moussu et inscription gravée, calculés
//    dans le repère de chaque face (`PIEDESTAL`), donc nets à toute distance et filtrés par `fwidth`.
import * as THREE from 'three';
import type { Sculpt } from '../sculpture';
import { aoSol } from '../contact';
import { hdMonu } from '../hd';
import { SH, suivreRenvois, type Monde } from '../soleil';
import { canvasTex } from './outils';
import { PIEDESTAL, SOCLE } from './chevaux';

type V = [number, number, number];
const f = (x: number) => x.toFixed(4), pente = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Creux et ombres des figures ----------
/** Vers le soleil, en repère du monde. */
export const SOLEIL_MARBRE: V = (() => { const v = [-SH.dx, 1 / SH.k, SH.dy], l = Math.hypot(v[0], v[1], v[2]); return v.map(c => c / l) as V; })();
/** Le même dans le repère d'une figure posée au lacet `ry` (±π/2), et dans celui de son pendant (miroir en x). */
export const soleilFigure = (ry: number, pendant: boolean): V => { const [x, y, z] = SOLEIL_MARBRE, c = Math.cos(ry), s = Math.sin(ry); return [(x * c - z * s) * (pendant ? -1 : 1), y, x * s + z * c]; };
/** Portée (m, avant l'échelle) des creux et des ombres d'une figure sur elle-même ; plus grand nombre de pas vers le soleil. */
const CREUX = [0.16, 0.38], PORTEE = 3.2, PAS = 12;
/** Attribut `marbre` d'un morceau de figure : creux (0 à l'air libre, 1 au fond), ombre du soleil sur la figure posée telle quelle, puis
 *  sur son pendant. Un pas vers le soleil ne regarde que les volumes que ce rayon peut toucher. */
export function cuireMarbre(s: Sculpt, g: THREE.BufferGeometry, ry: number): THREE.BufferGeometry {
  const P = g.attributes.position, N = g.attributes.normal, a = new Float32Array(P.count * 4), prims = s.prims.filter(p => !p.sub), L = [soleilFigure(ry, false), soleilFigure(ry, true)];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    let creux = 0;
    for (const e of CREUX) { const X = x + nx * e, Y = y + ny * e, Z = z + nz * e; let d = Y;
      for (const p of prims) if (X > p.lo[0] - e && Y > p.lo[1] - e && Z > p.lo[2] - e && X < p.hi[0] + e && Y < p.hi[1] + e && Z < p.hi[2] + e) d = Math.min(d, p.d(X, Y, Z));
      creux += 0.5 * (1 - Math.min(1, Math.max(0, d / e))); }
    a[i * 4] = creux;
    for (let k = 0; k < 2; k++) { const [lx, ly, lz] = L[k]; if (nx * lx + ny * ly + nz * lz <= 0) continue;
      const ox = x + nx * 0.12, oy = y + ny * 0.12, oz = z + nz * 0.12, vus = prims.filter(p => { let t0 = 0, t1 = PORTEE;
        for (const [o, l, lo, hi] of [[ox, lx, p.lo[0], p.hi[0]], [oy, ly, p.lo[1], p.hi[1]], [oz, lz, p.lo[2], p.hi[2]]]) { const u = (lo - 0.1 - o) / l, v = (hi + 0.1 - o) / l; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
        return t0 < t1; });
      if (!vus.length) continue;
      let clair = 1;
      for (let t = 0.03, n = 0; t < PORTEE && n < PAS && clair > 0; n++) { let d = 1e9; for (const p of vus) d = Math.min(d, p.d(ox + lx * t, oy + ly * t, oz + lz * t)); clair = Math.min(clair, Math.max(0, d / (0.03 + 0.1 * t))); t += Math.max(0.07, d); }
      a[i * 4 + 1 + k] = 1 - clair; } }
  g.setAttribute('marbre', new THREE.BufferAttribute(a, 4)); return g;
}

// ---------- Textures ----------
/** Bruit de valeur qui se répète tous les `per` carreaux. */
function bruit(graine: number): (x: number, y: number, px: number, py: number) => number {
  const v = Float32Array.from({ length: 4096 }, (_, i) => { const t = Math.sin((i + 1) * 12.9898 + graine * 78.233) * 43758.5453; return t - Math.floor(t); });
  return (x, y, px, py) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, w = y - j; u *= u * (3 - 2 * u); w *= w * (3 - 2 * w);
    const m = (a: number, n: number) => ((a % n) + n) % n, h = (a: number, b: number) => v[m(a, px) + 64 * m(b, py)], a = h(i, j), b = h(i, j + 1);
    const c = a + (h(i + 1, j) - a) * u, d = b + (h(i + 1, j + 1) - b) * u; return c + (d - c) * w; };
}
export const COTE_MARBRE = 256;
/** Veines (r), nuages de patine (v), coulures (b, étirées en hauteur), piqûres (a) ; se répète sans couture. */
export function carteMarbre(): Uint8Array {
  const W = COTE_MARBRE, d = new Uint8Array(W * W * 4), n = bruit(397), m = bruit(12), o = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)));
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = i / W, y = j / W, k = (j * W + i) * 4;
    const nu = 0.55 * n(x * 4, y * 4, 4, 4) + 0.28 * n(x * 9, y * 9, 9, 9) + 0.17 * n(x * 22, y * 22, 22, 22), g = n(x * 5 + 0.5, y * 5, 5, 5) - 0.5;
    // veines : la crête d'un bruit tordu par un autre, étirée en biais ; une famille large, une fine
    const v1 = 1 - Math.abs(2 * m(x * 3 + y * 3 + g * 1.1, y * 3 - x * 3 + nu * 1.4, 3, 3) - 1), v2 = 1 - Math.abs(2 * m(x * 7 + g * 1.6, y * 7 + x * 7 + nu * 2, 7, 7) - 1);
    d[k] = o(Math.pow(v1, 9) * (0.35 + 0.9 * nu) + 0.55 * Math.pow(v2, 14) * nu);
    d[k + 1] = o(pente(0.22, 0.78, nu));
    d[k + 2] = o(pente(0.38, 0.8, 0.6 * n(x * 24, y * 2, 24, 2) + 0.4 * n(x * 55, y * 4, 55, 4)) * (0.45 + 0.75 * m(x * 6, y * 3, 6, 3)));
    d[k + 3] = o(pente(0.62, 0.95, m(x * 60, y * 60, 60, 60))); }
  return d;
}
/** Inscriptions des faces tournées vers la place, de gauche à droite dans la texture, et le socle de chacune (sens de x et de y du jeu ;
 *  y 0 : les deux). Titres et dates des œuvres, XVIIe et XVIIIe siècles, domaine public ; Renommée au sud et Mercure au nord de la grille du
 *  jardin, d'après le relevé `tools/map/data-details/osm_points_in.csv`. */
export const INSCRIPTIONS = [
  { x: -1, y: 0, titre: ['CHEVAL', 'RETENU PAR UN', 'PALEFRENIER'], signe: ['G. COUSTOU', 'MDCCXLV'] },
  { x: 1, y: -1, titre: ['LA RENOMMÉE', 'MONTÉE', 'SUR PÉGASE'], signe: ['A. COYSEVOX', 'MDCCII'] },
  { x: 1, y: 1, titre: ['MERCURE', 'MONTÉ', 'SUR PÉGASE'], signe: ['A. COYSEVOX', 'MDCCII'] },
] as const;
/** Colonne de la texture lue par un socle : la même règle que le shader. */
export const inscriptionDe = (x: number, y: number): number => x < 0 ? 0 : y < 0 ? 1 : 2;
const U = { marbreMap: { value: null as THREE.Texture | null }, marbreTexte: { value: null as THREE.Texture | null }, marbreJour: { value: new THREE.Vector4(1, 1, 1, 1) } };
export function texturesMarbre(): void {
  const t = new THREE.DataTexture(carteMarbre(), COTE_MARBRE, COTE_MARBRE, THREE.RGBAFormat); t.name = 't397-marbre'; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.marbreMap.value = t;
  const n = INSCRIPTIONS.length;
  U.marbreTexte.value = canvasTex(256 * n, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    INSCRIPTIONS.forEach((o, k) => [...o.titre, ...o.signe].forEach((l, i) => { g.font = `${i > 2 ? 25 : 31}px Georgia, 'Times New Roman', serif`; g.fillText(l, w * (k + 0.5) / n, 30 + i * 46 + (i > 2 ? 12 : 0), w / n - 44); })); }, false);
}

// ---------- Matériau ----------
/** Lumière du marbre : teinte du plein soleil (r, v, b) et part gardée des ombres du soleil (w). `pierreAuSoleil` refroidit le soleil des
 *  façades ; le marbre le garde doré, et bleuit à l'ombre. La nuit et à Noël : neutre, et presque plus d'ombre portée. */
export const JOUR_MARBRE: readonly number[] = [1.12, 0.99, 0.8, 1];
export function heureMarbre(m: Monde): void { U.marbreJour.value.fromArray(m === 'jour' ? JOUR_MARBRE : [1, 1, 1, 0.25]); }
heureMarbre('jour'); suivreRenvois(heureMarbre);
const { l, p, de: [Y0, Y1], marge, creux } = PIEDESTAL;
/** Panneau d'inscription (m) : demi-largeur, milieu et demi-hauteur. */
const TEXTE = { l: 1.02, y: 2.86, h: 1.02 };
export const GLSL_MARBRE = `
	vec3 mbN = normalize( vMbN ); float mbY = vMbP.y, mbUp = mbN.y;
	bool mbPied = vMb.z > 0.5;
	// une projection continue pour les figures (aucune couture entre deux faces) ; celle de la face pour le piédestal
	vec2 mbQ = mbPied ? vec2( vMb.x + 3.7 * floor( vMb.z + 0.5 ) + sign( vMbP.z ) * 1.3 + sign( vMbP.x ) * 2.1, mbY ) : vec2( vMbP.z + 0.72 * vMbP.x, mbY + 0.38 * vMbP.x );
	vec4 mbA = texture2D( marbreMap, mbQ * 0.23 ), mbB = texture2D( marbreMap, mbQ.yx * 0.71 + 0.37 );
	float mbC = texture2D( marbreMap, vec2( mbQ.x * 0.3, mbY * 0.07 ) ).b * ( 1.0 - abs( mbUp ) );
	vec3 mbT = diffuseColor.rgb * mix( vec3( 0.80, 0.80, 0.81 ), vec3( 1.06, 1.02, 0.93 ), mbA.g * 0.7 + mbB.g * 0.3 );
	mbT *= mix( vec3( 1.0 ), vec3( 0.58, 0.62, 0.68 ), clamp( mbA.r + 0.35 * mbB.r, 0.0, 1.0 ) );
	float mbS = 0.0, mbO = 0.0;
	if ( mbPied ) {
	  float ml = vMb.z < 2.5 ? ${f(p / 2)} : ${f(l / 2)}, mu = vMb.x, ma = abs( mu ), mw = max( fwidth( mu ), fwidth( mbY ) ) + 0.0005;
	  bool md = vMb.z > 1.5;
	  // joints : assises de pierre sur l'encadrement, de longs blocs sur la base et la corniche, une dalle sur le panneau
	  vec2 mb = vec2( mu / 1.12, ( mbY - ${f(Y0)} ) / ${f((Y1 - Y0) / 6)} ); float mr = floor( mb.y ); if ( ! md ) { mb = vec2( mu / 1.47, 0.5 ); mr = mbY > 2.0 ? 3.0 : 1.0; }
	  mb.x += 0.5 * mod( mr, 2.0 );
	  float mt = fract( sin( dot( vec3( floor( mb.x ), mr, vMb.z ), vec3( 12.99, 78.23, 37.7 ) ) + sign( vMbP.x ) * sign( vMbP.z ) ) * 437.58 );
	  vec2 me = ( 0.5 - abs( fract( mb ) - 0.5 ) ) * vec2( 1.12, ${f((Y1 - Y0) / 6)} ); if ( ! md ) me.y = 1.0;
	  // distance au bord du panneau : positive dedans
	  float mp = md ? min( ml - ${f(marge)} - ma, min( mbY - ${f(Y0 + marge)}, ${f(Y1 - marge)} - mbY ) ) : -1.0;
	  float mj = min( me.x, me.y );
	  if ( mp > 0.0 ) { mj = vMb.z < 2.5 ? abs( mu ) : 1.0; mt = 0.5; }
	  mj = ( 1.0 - smoothstep( 0.006, 0.014 + mw, mj ) ) * min( 1.0, 0.014 / mw + 0.25 );
	  mbT *= ( 0.91 + 0.18 * mt ) * ( 1.0 - 0.55 * mj );
	  if ( md ) {
	    // embrasure et baguette du panneau : un trait d'ombre sous l'arête du haut, un reflet en bas
	    float mh = mbY > 2.8 ? 1.0 : -0.6, ms = 0.028 + mw;
	    mbT *= 1.0 - 0.5 * exp( -max( mp - ${f(creux)}, 0.0 ) * 9.0 ) * step( ${f(creux)}, mp );
	    mbT *= 1.0 - 0.34 * mh * smoothstep( ms, 0.0, abs( mp - 0.235 ) ) + 0.3 * mh * smoothstep( ms, 0.0, abs( mp - 0.29 ) );
	    // arêtes usées, plus claires, ébréchées par endroits
	    float mc = ml - ma; mbT *= 1.0 + 0.22 * smoothstep( 0.07, 0.0, mc ) * mbB.g; mbT *= 1.0 - 0.5 * step( mc, 0.05 * smoothstep( 0.55, 0.95, mbB.g ) );
	    mbO = 0.5 * smoothstep( 0.5, 0.0, ${f(Y1)} - mbY );
	    mbS = clamp( ( mbY - ${f(Y1 - 0.24)} ) * 9.0, 0.0, 1.0 );
	    if ( vMb.z > 3.5 && ma < ${f(TEXTE.l)} && abs( mbY - ${f(TEXTE.y)} ) < ${f(TEXTE.h)} ) {
	      vec2 mg = vec2( ( mu / ${f(TEXTE.l)} * 0.5 + 0.5 + ( vMbP.x < 0.0 ? 0.0 : vMbP.z > 0.0 ? 1.0 : 2.0 ) ) * ${f(1 / INSCRIPTIONS.length)}, ( mbY - ${f(TEXTE.y)} ) * ${f(0.5 / TEXTE.h)} + 0.5 );
	      float mx = texture2D( marbreTexte, mg ).r, my = texture2D( marbreTexte, mg + vec2( 0.0, 0.0065 ) ).r;
	      mbT *= ( 1.0 - 0.72 * mx * ( 0.7 + 0.3 * mbB.g ) ) * ( 1.0 + 0.3 * max( my - mx, 0.0 ) );
	    }
	  }
	  // coulures sous la corniche, pied sali et moussu, dessus noircis par la pluie
	  mbO += 0.62 * mbC * ( 0.2 + 0.8 * smoothstep( 1.6, ${f(Y1)}, mbY ) ) + 0.5 * smoothstep( 1.15, 0.1, mbY + 0.7 * mbA.g ) + 0.35 * smoothstep( 0.3, 0.8, mbUp ) * mbA.g;
	  mbO = clamp( mbO, 0.0, 1.0 );
	  mbT = mix( mbT, mbT * mix( vec3( 0.44, 0.42, 0.39 ), vec3( 0.40, 0.47, 0.28 ), smoothstep( 1.1, 0.3, mbY ) * mbB.g ), mbO );
	} else {
	  // figure : crasse noire au fond des plis et dessous, coulures sur les flancs, dessus lavés et clairs
	  mbS = vMb.y;
	  float mk = clamp( vMb.x * 1.35 - 0.3 + 0.35 * ( mbB.g - 0.5 ), 0.0, 1.0 );
	  mbO = clamp( mk + 0.42 * mbC * ( 1.0 - mk ) + 0.32 * smoothstep( 0.1, -0.7, mbUp ) * mbA.g, 0.0, 1.0 );
	  mbT = mix( mbT * ( 1.0 + 0.1 * smoothstep( 0.2, 0.9, mbUp ) ), mbT * vec3( 0.33, 0.31, 0.285 ), mbO );
	}
	mbT *= 1.0 - 0.3 * mbA.a * mbB.g;
	#ifdef NEIGE
	// neige : bourrelet au bord de la tablette, paquets sur tout ce qui penche vers le ciel (le reste vient de neige.ts)
	float mbW = mbPied ? max( smoothstep( ${f(SOCLE - 0.16)}, ${f(SOCLE - 0.1)}, mbY - 0.12 * mbB.g ), smoothstep( 0.25, 0.4, mbUp ) ) : smoothstep( 0.1, 0.42, mbUp + 0.5 * ( mbA.g - 0.5 ) + 0.3 * ( mbB.g - 0.5 ) );
	mbT = mix( mbT, vec3( 0.80, 0.86, 0.95 ), mbW ); mbS *= 1.0 - 0.5 * mbW;
	#endif
	diffuseColor.rgb = mbT; mbSoleil = 1.0 - mbS * marbreJour.w; mbCiel = 1.0 - 0.32 * ( mbPied ? 0.4 * mbS : vMb.x );`;
/** Le matériau des quatre groupes (niveaux proche et lointain) : programme à lui, compté dans sa clé. */
export const marbre = ((): THREE.MeshLambertMaterial => {
  const m = hdMonu(aoSol(new THREE.MeshLambertMaterial({ vertexColors: true }))), avant = m.onBeforeCompile, cle = m.customProgramCacheKey(); m.name = 't397-marbre';
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 marbre; varying vec3 vMb; varying vec3 vMbP; varying vec3 vMbN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	{ vec4 mbp = vec4( transformed, 1.0 ); vec3 mbn = objectNormal;
	#ifdef USE_INSTANCING
	mbp = instanceMatrix * mbp; mbn = mat3( instanceMatrix ) * mbn;
	#endif
	vMb = marbre; vMbP = ( modelMatrix * mbp ).xyz; vMbN = mat3( modelMatrix ) * mbn; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D marbreMap; uniform sampler2D marbreTexte; uniform vec4 marbreJour; varying vec3 vMb; varying vec3 vMbP; varying vec3 vMbN;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n	float mbSoleil, mbCiel;\n	{${GLSL_MARBRE}\n	}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	reflectedLight.directDiffuse *= marbreJour.xyz * mbSoleil;
	reflectedLight.indirectDiffuse *= mbCiel * mix( vec3( 1.0 ), vec3( 0.95, 1.0, 1.1 ), marbreJour.w );`); };
  m.customProgramCacheKey = () => cle + '|marbre';
  return m;
})();
