// Dessin des pigeons de la place (T1226) ; leur simulation est dans shared/pigeons.ts, leurs volées naissent dans densite.ts.
//  - deux maillages instanciés pour un seul matériau : l'oiseau détaillé de près, le léger au-delà (au plus deux appels de dessin) ;
//  - chaque sommet porte deux poses, posé (`position`) et en vol (`aVol`) : le nuanceur passe de l'une à l'autre, bat les ailes, baisse
//    le cou et balance les pattes selon quatre nombres par oiseau (`aVie`) : rien n'est recalculé par sommet au processeur ;
//  - l'ombre au sol est une tache de contact.ts, réunie aux autres : aucun appel de dessin de plus.
// Repère du modèle : avant vers +x, haut vers +y, pattes à y = 0. Repère de la place : x, y au sol, cap ; écran : (x, hauteur, −y).
import * as THREE from 'three';
import { hypot } from '@shared/maths';
import { FLIGHT, type Flock } from '@shared/pigeons';
import { TACHE, taches } from './contact';
import { SH } from './soleil';

/** Distances (m, dans l'espace, depuis la caméra). Le maillage détaillé sert en deçà de `pres` et n'est rendu au léger qu'au-delà de `loin` ;
 *  l'oiseau rapetisse de `fond` à `bout` au lieu de disparaître d'un coup. */
export const VUE_PIGEON = { pres: 13, loin: 15.5, fond: 40, bout: 50 };

// ---------- Le corps ----------

// Sections du corps, de la queue au bec : x, y, demi-hauteur, demi-largeur, poids du cou (0 : corps, 1 : tête), couleur, puis en vol x, y et élargissement
type Section = readonly [number, number, number, number, number, number, number, number, number];
const CORPS: readonly Section[] = [
  [-0.188, 0.086, 0.004, 0.024, 0, 0x2b2f37, -0.200, 0.128, 2.9],
  [-0.160, 0.092, 0.007, 0.027, 0, 0x3a3f48, -0.168, 0.130, 2.2],
  [-0.120, 0.101, 0.014, 0.029, 0, 0x8a929f, -0.125, 0.130, 1.3],
  [-0.075, 0.112, 0.034, 0.040, 0, 0xaab1bb, -0.078, 0.130, 1],
  [-0.015, 0.122, 0.052, 0.055, 0, 0x7f8896, -0.015, 0.130, 1],
  [0.038, 0.134, 0.054, 0.055, 0, 0x788290, 0.040, 0.134, 1],
  [0.074, 0.158, 0.043, 0.042, 0.12, 0x66727c, 0.083, 0.146, 0.9],
  [0.093, 0.186, 0.030, 0.029, 0.45, 0x55636a, 0.116, 0.158, 0.95],
  [0.104, 0.212, 0.025, 0.022, 0.8, 0x4d5764, 0.142, 0.168, 1],
  [0.121, 0.234, 0.021, 0.0195, 1, 0x515b69, 0.166, 0.174, 1],
  [0.142, 0.236, 0.012, 0.0115, 1, 0x5a6472, 0.187, 0.171, 1],
  [0.150, 0.234, 0.006, 0.0055, 1, 0xd8d4cc, 0.195, 0.169, 1],
  [0.170, 0.227, 0.001, 0.001, 1, 0x34302f, 0.214, 0.163, 1],
];
// le léger garde les sections qui font la silhouette ; moins de côtés, donc des rayons un peu plus grands pour la même épaisseur à l'œil
const LEGER = [0, 2, 3, 5, 7, 9, 12];
const COTES = { fin: 9, leger: 5 };

/** Hauteur du milieu, demi-hauteur et demi-largeur du corps posé à l'abscisse x (pour y plaquer l'aile repliée). */
function coupe(x: number): [number, number, number] {
  let k = 0; while (k < CORPS.length - 2 && CORPS[k + 1][0] < x) k++;
  const a = CORPS[k], b = CORPS[k + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
const entre = (l: readonly number[], t: number): number => { const f = t * (l.length - 1), k = Math.min(l.length - 2, Math.floor(f)); return l[k] + (l[k + 1] - l[k]) * (f - k); };

/** Un pigeon. `aVol` : place en vol, et rang de la corde d'aile (0 bord d'attaque, 1 bord de fuite). `aPart` : aile (± 1 à 2, de l'épaule au
 *  bout ; 0 ailleurs), poids du cou, patte (± poids), plumage (0 : bec, yeux et pattes, que la teinte de l'oiseau ne touche pas). */
export function oiseauGeo(fin: boolean): THREE.BufferGeometry {
  const P: number[] = [], V: number[] = [], A: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color();
  const som = (x: number, y: number, z: number, vx: number, vy: number, vz: number, corde: number, aile: number, cou: number, patte: number, plume: number, hex: number, clair = 1): number => {
    P.push(x, y, z); V.push(vx, vy, vz, corde); A.push(aile, cou, patte, plume); c.setHex(hex); C.push(c.r * clair, c.g * clair, c.b * clair); return P.length / 3 - 1;
  };
  // facette a b c et panneau a b (rang du dessous) c d, retournés du côté gauche
  let cote = 1; const tri = (a: number, b: number, d: number) => { if (cote > 0) I.push(a, b, d); else I.push(a, d, b); }, quad = (a: number, b: number, d: number, e: number) => { tri(a, b, d); tri(b, e, d); };
  // corps, cou, tête et bec : anneaux en travers de l'échine
  const l = fin ? CORPS : LEGER.map(k => CORPS[k]), m = fin ? COTES.fin : COTES.leger, gros = fin ? 1 : 1.12;
  l.forEach((s, k) => {
    const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    for (let i = 0; i < m; i++) {
      const w = i / m * 2 * Math.PI + Math.PI / 2, h = Math.sin(w) * s[2] * gros, z = Math.cos(w) * s[3] * gros, plume = s[5] === 0xd8d4cc || s[5] === 0x34302f ? 0 : 1;
      // le ventre et la gorge voient moins de ciel
      som(s[0] + nx * h, s[1] + ny * h, z, s[6] + nx * h * 0.6, s[7] + ny * h, z * s[8], 0, 0, s[4], 0, plume, s[5], 0.82 + 0.18 * Math.sin(w));
      if (k) { const o = (k - 1) * m, j = (i + 1) % m; quad(o + i, o + j, o + m + i, o + m + j); }
    }
  });
  // ailes : une coque plaquée au flanc, ouverte en vol
  const ns = fin ? 5 : 2, nc = fin ? 3 : 2;
  for (cote of [1, -1]) {
    const o = P.length / 3;
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nc; j++) {
      const s = i / ns, q = j / nc, x = 0.066 - 0.232 * s, [ym, h, w] = coupe(x), y = entre([0.112, 0.092, 0.090, 0.098, 0.106], s) * (1 - q) + entre([0.168, 0.176, 0.163, 0.136, 0.114], s) * q;
      const e = Math.min(0.96, Math.abs(y - ym) / (h * gros + 0.004)), z = Math.max(0.012 * (1 - q) + 0.004, Math.sqrt(1 - e * e) * (w * gros + (fin ? 0.007 : 0.012)));
      const corde = entre([0.125, 0.13, 0.12, 0.085, 0.022], s), devant = entre([0.062, 0.088, 0.078, 0.035, -0.03], s);
      som(x, y, z * cote, devant - corde * q, 0.152 + 0.012 * Math.sin(q * 2.6) * (1 - s), (0.028 + 0.30 * s) * cote, q, cote * (1 + s), 0, 0, 1, s > 0.85 ? 0x3c414a : s > 0.6 ? 0x7d8590 : 0xa3acb8);
    }
    for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) { const a = o + i * (nc + 1) + j, b = a + nc + 1; quad(a, a + 1, b, b + 1); }
  }
  // pattes roses, repliées sous la queue en vol ; doigts à plat
  const rose = 0xc97a7a;
  for (cote of [1, -1]) {
    const z = 0.021 * cote, pied = (x: number, y: number, dz: number, p: number) => som(x, y, z + dz, -0.07 + x * 0.3 - (0.08 - y) * 0.7, 0.098 + y * 0.12, z * 0.7 + dz * 0.5, 0, 0, 0, cote * p, 0, rose);
    if (fin) {
      const g = [0, 1, 2].map(k => { const w = k * 2.0944; return [pied(-0.004 + Math.cos(w) * 0.0085, 0.088, Math.sin(w) * 0.0085, 0.2), pied(0.002 + Math.cos(w) * 0.0045, 0.008, Math.sin(w) * 0.0045, 1)]; });
      for (let k = 0; k < 3; k++) { const a = g[k], b = g[(k + 1) % 3]; quad(a[0], a[1], b[0], b[1]); }
      for (const [dx, dz] of [[0.036, 0], [0.027, 0.02], [0.027, -0.02], [-0.02, 0]]) { const q = Math.hypot(dx, dz) * 220; I.push(pied(0.002 - dz / q, 0.008, dx / q, 1), pied(0.002 + dz / q, 0.008, -dx / q, 1), pied(0.002 + dx, 0.001, dz, 1)); }
    } else {
      // deux triangles en croix : la patte se voit de face comme de profil
      const d = pied(0.002, 0.003, 0, 1); I.push(pied(-0.011, 0.088, 0, 0.2), d, pied(0.007, 0.088, 0, 0.2), pied(-0.002, 0.088, 0.009, 0.2), d, pied(-0.002, 0.088, -0.009, 0.2));
      I.push(pied(-0.012, 0.004, 0, 1), pied(0.03, 0.002, 0.016, 1), pied(0.03, 0.002, -0.016, 1));
    }
  }
  // yeux orange à pupille sombre
  if (fin) for (cote of [1, -1]) {
    const x = 0.1275, y = 0.2385, z = 0.0202 * cote, oeil = (dx: number, dy: number, dz: number, hex: number) => som(x + dx, y + dy, z + dz * cote, x + dx + 0.045, y + dy - 0.061, z + dz * cote, 0, 0, 1, 0, 0, hex);
    const o = oeil(0, 0, 0.002, 0x0c0a0a), r = [0, 1, 2, 3, 4].map(k => oeil(Math.cos(k * 1.2566) * 0.006, Math.sin(k * 1.2566) * 0.006, -0.0015, 0xd9702a));
    for (let k = 0; k < 5; k++) tri(o, r[k], r[(k + 1) % 5]);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(I);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aVol', new THREE.Float32BufferAttribute(V, 4)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 4));
  g.computeVertexNormals(); return g;
}

// ---------- Le nuanceur ----------

// Plumages : teinte multipliée, part de blanc. Bleu barré, damier sombre, presque noir, blanc, brun ; `PART` : sommes des parts de chacun.
const PLUMAGES = 'const vec4 PLUMAGE[5]=vec4[5](vec4(1.1,1.02,.92,0.),vec4(.6,.57,.55,0.),vec4(.28,.27,.28,0.),vec4(1.,1.,1.,.88),vec4(1.1,.68,.45,0.));';
const PART = [0.58, 0.78, 0.86, 0.92];
/** Cou qui plonge au coup de bec : autour de sa base et du corps autour des hanches (rad). Jumeaux du nuanceur, lus par le test. */
export const BEC = { cou: 1.3, corps: 0.45, base: [0.07, 0.15], hanche: [-0.01, 0.1] };
const TOUR = 'void tour(inout vec2 p,inout vec2 n,vec2 o,float a){float s=sin(a),k=cos(a);mat2 r=mat2(k,s,-s,k);p=r*(p-o)+o;n=r*n;}';
const POSE = `float o=aVie.x,m=1.-o,b=aVie.z*m,e=floor(aVie.w),f=(aVie.w-e)*6.2831853,c=sign(aPart.x+aPart.z),g=aPart.y;
vec3 p=mix(position,aVol.xyz,o),n=normal;vec4 l=PLUMAGE[int(e)];
if(aPart.x!=0.){n=mix(n,vec3(0.,1.,0.),o);tour(p.zy,n.zy,vec2(c*.03,.152),c*o*aVie.y*(.8*abs(aPart.x)-.2));}
if(aPart.z!=0.)p.xy+=m*vec2(c*sin(f)*(.09-p.y)*.42,max(0.,c*cos(f))*.016*abs(aPart.z));
else{tour(p.xy,n.xy,vec2(${BEC.base}),-${BEC.cou}*b*g);p.x+=.016*g*sin(f*2.)*m*(1.-b);tour(p.xy,n.xy,vec2(${BEC.hanche}),-${BEC.corps}*b);}
vColor.rgb=mix(vColor.rgb,mix(vColor.rgb*l.rgb,vec3(.62,.61,.58),l.w),aPart.w);
vP=vec4(mix(position.x+.45*(position.y-.12),-.02-.1*aVol.w,o),abs(aPart.x)>0.?1.-.8*l.w:0.,g*(1.-g)*aPart.w*(1.-l.w),aPart.x==0.?0.:o);
`;
// Les deux barres de l'aile sont calculées au pixel, intégrées sur sa largeur : nettes de près, elles deviennent un gris moyen au loin, sans grain.
// Le cou passe du pourpre au vert selon l'angle de vue
const PLUME = `{vec4 q=clamp((vP.x+vec4(.062,.046,.106,.088))/max(fwidth(vP.x),1e-4)+.5,0.,1.);vec3 d=diffuseColor.rgb*(1.-.8*vP.y*(q.x-q.y+q.z-q.w));
if(!gl_FrontFacing)d=mix(d,vec3(.46,.46,.46),.6*vP.w);
diffuseColor.rgb=mix(d,mix(vec3(.13,.06,.14),vec3(.045,.14,.1),smoothstep(.45,.9,abs(dot(normal,normalize(vViewPosition))))),.7*smoothstep(.09,.24,vP.z));}
`;
export function matOiseau(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.name = 'pigeons';
  // ni variante enneigée (neige.ts), ni trame devant le joueur (decor/devant.ts) : un oiseau ne le cache jamais
  m.userData.nue = true; m.userData.devant = false;
  m.onBeforeCompile = sh => {
    sh.vertexShader = `attribute vec4 aVol; attribute vec4 aPart; attribute vec4 aVie; varying vec4 vP;\n${PLUMAGES}\n${TOUR}\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', POSE + '#include <beginnormal_vertex>\nobjectNormal = n;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = p;');
    sh.fragmentShader = 'varying vec4 vP;\n' + sh.fragmentShader.replace('#include <lights_lambert_fragment>', PLUME + '#include <lights_lambert_fragment>');
  };
  m.customProgramCacheKey = () => 'pigeons'; return m;
}

// ---------- Leur vie, image par image ----------

const DEUX_PI = 2 * Math.PI, ROND = 0.3, ARC = 2.1, MARCHE = 0.42, FOULEE = 0.15, BATTEMENT = 6.5;
const doux = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const frac = (v: number): number => v - Math.floor(v);
const tourne = (a: number, b: number, k: number): number => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * k; };

/** Seuls les `n` premiers nombres repartent à la carte graphique (`envoyer`). La plage est posée une fois pour toutes et three la relit à chaque
 *  envoi : la vider, comme il le fait après chacun, jetterait la mémoire du tableau, à reprendre à l'image suivante. */
const plage = <A extends THREE.BufferAttribute>(a: A): A => { a.setUsage(THREE.DynamicDrawUsage); a.addUpdateRange(0, a.array.length); a.clearUpdateRanges = () => {}; return a; };
const envoyer = (a: THREE.BufferAttribute, n: number): void => { a.updateRanges[0].count = n; a.needsUpdate = true; };

export interface Pigeons {
  /** Début et fin d'une image : (mx, my) est le joueur. */
  debut(cam: THREE.Camera, mx: number, my: number): void; fin(): void;
  /** Pose et dessine toute la volée f à l'instant t (s). */
  volee(f: Flock, t: number): void;
  /** La volée est posée et ne suit personne : elle repartira de sa place à elle. */
  libre(f: Flock): void;
}
/** `off` : par oiseau, sa place dans la volée (dx, dy), un cap (rad) et sa phase (0 à 1). */
export function dessinerPigeons(scene: THREE.Scene, flocks: readonly Flock[], off: readonly number[]): Pigeons {
  const N = off.length / 4, mat = matOiseau();
  const faire = (fin: boolean, nom: string) => {
    const g = oiseauGeo(fin), vie = plage(new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('aVie', vie);
    const im = new THREE.InstancedMesh(g, mat, N); im.name = nom; im.frustumCulled = false; plage(im.instanceMatrix); scene.add(im); return { im, vie };
  };
  const leger = faire(false, 'pigeons'), fin = faire(true, 'pigeons-pres'), ombre = taches(N); ombre.im.name = 'ombres-pigeons'; scene.add(ombre.im); ombre.tuile.array.fill(TACHE.OMBRE);
  let nLeger = 0, nFin = 0, nOmbre = 0, cx = 0, cy = 0, cz = 0, moiX = 0, moiY = 0;
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YZX'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), CAP_OMBRE = Math.atan2(SH.dy, SH.dx);
  const pres = new Uint8Array(N), sorte = new Uint8Array(N), foulee = new Float32Array(N);
  for (let i = 0; i < N; i++) { const s = frac(off[i * 4 + 3] * 61.7 + i * 0.618); while (sorte[i] < 4 && s >= PART[sorte[i]]) sorte[i]++; }
  // Volée qui suit quelqu'un (T872b, `Flock.suit`) : `sui` : x, y, cap, part d'ailes ouvertes de chacun. Elle repart d'où ils sont ;
  // `parti` : l'instant de cet envol, car dérangée dès la pose elle s'envole de nouveau, cette fois de sa place à elle.
  const sui = new Float32Array(N * 4), suivie = new Uint8Array(flocks.length), quand = new Float64Array(flocks.length), parti = new Float64Array(flocks.length);

  // pose de l'oiseau en cours : place, hauteur, cap, tangage, roulis, ailes ouvertes, angle d'aile, coup de bec, foulée (tours)
  let x = 0, y = 0, z = 0, sol = 0, cap = 0, tan = 0, rou = 0, ouv = 0, bat = 0, bec = 0, pas = 0;
  /** Au sol, autour de (px, py) : quelques pas en rond, une pause, des coups de bec. Continu dans le temps. */
  const marche = (i: number, t: number, px: number, py: number) => {
    const u = off[i * 4 + 3], sens = i % 2 ? 1 : -1, tour = t / (6 + 5 * u) + u * 17, k = Math.floor(tour), f = tour - k, p = k % 4096 + Math.min(1, f / MARCHE) + (f < MARCHE ? Math.sin(f / MARCHE * DEUX_PI) * -0.1 : 0), w = sens * p * ARC + off[i * 4 + 2];
    x = px + Math.cos(w) * ROND; y = py + Math.sin(w) * ROND; cap = w + sens * Math.PI / 2; pas = p * ARC * ROND / FOULEE;
    const pause = doux(MARCHE + 0.04, MARCHE + 0.1, f) * (1 - doux(0.9, 0.97, f)), c = Math.max(0, Math.sin(t * 4.2 + u * 50)) * Math.max(0, Math.sin(t * 1.3 + u * 90) + 0.35); bec = pause * doux(0.15, 0.75, c);
    tan = rou = ouv = bat = 0;
  };
  const ecrire = (i: number) => {
    const d = hypot(hypot(x - cx, y - cy), z - cz), u = off[i * 4 + 3], g = (0.94 + 0.12 * frac(u * 37.3)) * (1 - doux(VUE_PIGEON.fond, VUE_PIGEON.bout, d));
    pres[i] = d < (pres[i] ? VUE_PIGEON.loin : VUE_PIGEON.pres) ? 1 : 0;
    // au bout du fondu il fait moins d'un demi-centimètre : rien n'est envoyé (T432 compte ces triangles)
    if (g < 0.01) return;
    const l = pres[i] ? fin : leger, n = pres[i] ? nFin++ : nLeger++;
    M.compose(P.set(x, z, -y), Q.setFromEuler(E.set(rou, cap, tan)), S.setScalar(g)); l.im.setMatrixAt(n, M);
    const a = l.vie.array, o = n * 4; a[o] = ouv; a[o + 1] = bat; a[o + 2] = bec; a[o + 3] = sorte[i] + frac(pas) * 0.998;
    // l'ombre part des pattes, à l'opposé du soleil ; en l'air elle s'éloigne et fond
    const h = z - sol, k = g * (1 - doux(0.3, 2.6, h)); if (k < 0.02) return;
    const e = 0.13 * g + h * SH.k; M.makeRotationY(CAP_OMBRE).scale(S.set(0.5 * k, 1, (0.2 + 0.1 * ouv) * k)).setPosition(x + SH.dx * e, sol, -y - SH.dy * e); ombre.im.setMatrixAt(nOmbre++, M);
  };
  /** Le vol au ras du sol de l'oiseau i, ses ailes ouvertes de `sui`. */
  const volete = (i: number, t: number) => {
    const u = off[i * 4 + 3]; ouv = sui[i * 4 + 3]; tan = 0.18 * ouv; rou = 0;
    bat = Math.sin(t * BATTEMENT * DEUX_PI + u * 30) * 0.8 + 0.12; z = sol + ouv * (0.22 + 0.5 * u + 0.12 * Math.sin(t * 5 + u * 20));
  };
  // Volée qui suit : chacun court après sa place, trottine de près, volette au ras du sol quand il est distancé, regarde où il va
  const trotte = (f: Flock, n: number, t: number) => {
    const q = f.at ? f.b : f.a, dt = Math.min(0.1, Math.max(0, t - quand[n])), neuf = !suivie[n] || t - quand[n] > 1; suivie[n] = 1; quand[n] = t; parti[n] = Infinity; sol = f.at ? f.gb : f.ga;
    for (let i = f.i0; i < f.i0 + f.n; i++) {
      const o = i * 4, u = off[o + 3]; marche(i, t, q[0] + off[o], q[1] + off[o + 1]);
      if (neuf) { sui[o] = x; sui[o + 1] = y; sui[o + 2] = cap; sui[o + 3] = 0; foulee[i] = frac(pas); }
      // ils se pressent autour de vous, jamais dans vos jambes
      x = q[0] + (x - q[0]) * 0.75; y = q[1] + (y - q[1]) * 0.75; const mx = x - moiX, my = y - moiY, md = hypot(mx, my); if (md < 0.75) { const e = 0.75 / (md || 1); x = moiX + mx * e; y = moiY + my * e; }
      const dx = x - sui[o], dy = y - sui[o + 1], d = hypot(dx, dy), v = d < 0.12 ? 0 : Math.min(7.5, d * (1.6 + u)), a = v > 0 ? Math.atan2(dy, dx) : Math.atan2(moiY - sui[o + 1], moiX - sui[o]);
      if (v > 0) { const e = Math.min(d, v * dt); sui[o] += dx / d * e; sui[o + 1] += dy / d * e; foulee[i] = frac(foulee[i] + e / FOULEE); }
      const px = sui[o] - moiX, py = sui[o + 1] - moiY, pd = hypot(px, py); if (pd < 0.65) { const e = 0.65 / (pd || 1); sui[o] = moiX + px * e; sui[o + 1] = moiY + py * e; }
      sui[o + 2] = tourne(sui[o + 2], a, Math.min(1, 9 * dt)); sui[o + 3] += ((v > 1.5 ? 1 : 0) - sui[o + 3]) * Math.min(1, 7 * dt);
      bec = v > 0 ? 0 : Math.max(0, Math.sin(t * 4 + u * 50)) ** 4; x = sui[o]; y = sui[o + 1]; cap = sui[o + 2]; pas = foulee[i]; volete(i, t); ecrire(i);
    }
  };
  return {
    debut(cam, mx, my) { nLeger = nFin = nOmbre = 0; cx = cam.position.x; cy = -cam.position.z; cz = cam.position.y; moiX = mx; moiY = my; },
    libre(f) { suivie[flocks.indexOf(f)] = 0; },
    volee(f, t) {
      const n = flocks.indexOf(f), vol = t - f.t0; if (f.suit > 0 && vol > FLIGHT * 1.1 + 0.5) { trotte(f, n, t); return; }
      if (parti[n] === Infinity) parti[n] = f.t0; else if (parti[n] !== f.t0) suivie[n] = 0;
      const suivait = suivie[n] === 1, de = f.at ? f.a : f.b, a = f.at ? f.b : f.a, solDe = f.at ? f.ga : f.gb, solA = f.at ? f.gb : f.ga, direct = Math.atan2(a[1] - de[1], a[0] - de[0]);
      for (let i = f.i0; i < f.i0 + f.n; i++) {
        const o = i * 4, dx = off[o], dy = off[o + 1], hd = off[o + 2], u = off[o + 3], ouvert = suivait ? sui[o + 3] : 0, part = u * 0.45 * (1 - ouvert), dur = FLIGHT * (0.8 + 0.3 * u), e = vol < 0 ? 1 : (vol - part) / dur;
        if (e >= 1) { marche(i, t, a[0] + dx, a[1] + dy); z = sol = solA; ecrire(i); continue; }
        // d'où il part : là où ses pas l'ont mené à l'instant où il s'envole, ou d'à côté de vous s'il vous suivait ; ailes déjà ouvertes, il part
        // sans attendre, de la hauteur où il voletait
        sol = z = solDe; if (suivait) { x = sui[o]; y = sui[o + 1]; cap = sui[o + 2]; pas = foulee[i]; bec = 0; volete(i, t); } else marche(i, e < 0 ? t : f.t0 + part, de[0] + dx, de[1] + dy);
        if (e <= 0) { ecrire(i); continue; }
        const elan = doux(0, 0.05, e), reste = suivait ? 1 - elan : 0, tan0 = tan, bat0 = bat, z0 = (z - sol) * (1 - doux(0, 0.3, e));
        const x0 = x, y0 = y, cap0 = cap, pas0 = pas, bec0 = bec, k = e * e * (3 - 2 * e), large = Math.sin(e * Math.PI) * 2.2;
        marche(i, f.t0 + part + dur, a[0] + dx, a[1] + dy);
        x = x0 + (x - x0) * k + large * Math.cos(hd); y = y0 + (y - y0) * k + large * Math.sin(hd);
        cap = tourne(tourne(cap0, direct, doux(0, 0.12, e)), cap, doux(0.86, 1, e)); pas = e < 0.5 ? pas0 : pas; bec = e < 0.5 ? bec0 * (1 - doux(0, 0.05, e)) : bec * doux(0.95, 1, e);
        // il monte vite, se pose en cabrant ; il bat des ailes au départ et à l'arrivée, plane un peu entre les deux
        ouv = (ouvert + (1 - ouvert) * elan) * (1 - doux(0.95, 1, e)); sol = solDe + (solA - solDe) * k; z = sol + z0 + Math.sin((1 - (1 - e) ** 1.35) * Math.PI) * (3.4 + 2.2 * u);
        tan = ouv * (0.35 * (1 - doux(0.05, 0.4, e)) + 0.5 * doux(0.8, 0.93, e)) * (1 - reste) + tan0 * reste; rou = ouv * 0.22 * Math.sin(t * 1.7 + u * 30) * (1 - reste);
        const plane = doux(0.42, 0.5, e) * (1 - doux(0.74, 0.82, e)) * doux(-0.2, 0.3, Math.sin(t * 3 + u * 40)); bat = (Math.sin(t * BATTEMENT * DEUX_PI * (0.92 + 0.16 * u) + u * 30) * 0.95 + 0.1) * (1 - plane) + 0.22 * plane; bat += (bat0 - bat) * reste;
        ecrire(i);
      }
    },
    fin() {
      ombre.im.count = nOmbre;
      for (let k = 0; k < 2; k++) { const l = k ? fin : leger, n = l.im.count = k ? nFin : nLeger; l.im.visible = n > 0; if (n) { envoyer(l.im.instanceMatrix, n * 16); envoyer(l.vie, n * 4); } }
    },
  };
}
