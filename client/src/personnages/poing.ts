// Poing fermé (T176, B26). Les doigts ne sont pas des os : chaque corps a une main détendue cuite, et ni les modèles bruts ni
// Blender ne sont sur la machine. La main se referme donc dans le nuanceur de sommets des corps proches : au chargement, la main
// au repos de chaque corps est découpée en doigts (composantes du maillage au-delà des palmures), chaque doigt reçoit ses
// charnières (une ligne commune à la base des quatre doigts, puis deux par doigt ; deux rotations pour le pouce, qui vient se
// coucher sur les phalanges repliées), et chaque sommet de la main range son doigt et sa part des charnières dans les places
// libres de ses indices d'os (un sommet de doigt ne suit que l'os de la main : ses trois autres indices ont un poids nul).
// Le nuanceur tourne ces sommets, et leurs normales, de l'angle de la personne (0 main ouverte, 1 poing), lu dans sa ligne d'os.
import * as THREE from 'three';
import { B, NB, sstep } from './squelette';
import { ORDRE, type Ctx, type FabriqueCouche } from './couche';
import { REAC_EMPOIGNE, REAC_EMPOIGNE_SUBIE, REAC_FIGE, REAC_PROTEGE } from '@shared/comportements/reaction-genres';
import { enReaction } from './reaction';
import { serreArc } from './grimpeur';
import { ACT_BODY, ACT_CROSS, ACT_HOOK, ACT_JAB, ACT_KICK, ACT_KICK_LOW, ACT_KICK_ROUND, ACT_KICK_SOL, ACT_PUNCH_SOL, ACT_UPPER } from './gestes';

/** Vecteurs (vec4) par main dans `uPoing` : 5 par doigt (pivot de la base + angle, son axe, 2e charnière + angle, 3e charnière +
 *  angle, leur axe), puis le pouce (pivot + angle, axe, 2e pivot + angle, axe). */
export const PAR_MAIN = 24;
/** Poing complet : angles visés des trois phalanges d'un doigt par rapport au plan de la paume (rad). */
const VISE = [1.45, 3.1, 4.2];
/** Demi-largeur du fondu d'une charnière, en part de la longueur libre du doigt. */
const FONDU = [0.16, 0.1, 0.08];
/** Décalage d'une charnière vers l'intérieur du pli, en part du rayon du doigt. */
const CREUX = 0.6;

export interface Poing {
  /** 2 × PAR_MAIN vec4 : main droite puis main gauche. */
  u: Float32Array;
}

const v3 = (a: ArrayLike<number>, i: number, o = new THREE.Vector3()) => o.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Axe principal (plus grande ou plus petite variance) d'un nuage, par itération de puissance sur sa covariance. */
function axe(pts: THREE.Vector3[], petit = false): THREE.Vector3 {
  const c = new THREE.Vector3(); pts.forEach(p => c.add(p)); c.divideScalar(pts.length);
  const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of pts) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] += d[i] * d[j]; }
  const tr = m[0] + m[4] + m[8];
  // plus petite variance : même itération sur (trace × I − M)
  if (petit) for (let i = 0; i < 9; i++) m[i] = (i % 4 === 0 ? tr : 0) - m[i];
  let v = new THREE.Vector3(0.61, 0.53, 0.59);
  for (let k = 0; k < 80; k++) v = new THREE.Vector3(m[0] * v.x + m[1] * v.y + m[2] * v.z, m[3] * v.x + m[4] * v.y + m[5] * v.z, m[6] * v.x + m[7] * v.y + m[8] * v.z).normalize();
  return v;
}
const centre = (pts: THREE.Vector3[]) => { const c = new THREE.Vector3(); pts.forEach(p => c.add(p)); return c.divideScalar(Math.max(1, pts.length)); };
/** Rotation (axe unitaire × angle) qui amène la direction a sur la direction b par le plus court chemin. */
function versDir(a: THREE.Vector3, b: THREE.Vector3, plafond = Math.PI): { axe: THREE.Vector3; angle: number } {
  const u = a.clone().normalize(), w = b.clone().normalize(), x = new THREE.Vector3().crossVectors(u, w), s = x.length();
  if (s < 1e-6) return { axe: new THREE.Vector3(1, 0, 0), angle: 0 };
  return { axe: x.divideScalar(s), angle: Math.min(plafond, Math.atan2(s, u.dot(w))) };
}
const tourne = (p: THREE.Vector3, pivot: THREE.Vector3, ax: THREE.Vector3, angle: number) => p.sub(pivot).applyAxisAngle(ax, angle).add(pivot);

/**
 * Mesure les deux mains d'un corps au repos et écrit, pour chaque sommet de doigt, son doigt (indice d'os y : 0 à 3 de l'index à
 * l'auriculaire, 4 le pouce) et sa part des charnières (indice d'os z : 0 à 3) à la place de deux indices d'os de poids nul.
 * `idx` : triangles du niveau proche. Rend null si une main n'a pas ses cinq doigts (le corps garde alors sa main cuite).
 */
export function mesurerPoing(pos: ArrayLike<number>, bi: Float32Array | number[], bw: ArrayLike<number>, idx: ArrayLike<number>, joints: THREE.Vector3[], osMain: [number, number], osAvantBras: [number, number]): Poing | null {
  const nV = pos.length / 3, u = new Float32Array(2 * PAR_MAIN * 4);
  const ecrits: [number, number, number][] = [];
  for (let cote = 0; cote < 2; cote++) {
    const os = osMain[cote], W = joints[os], bras = W.clone().sub(joints[osAvantBras[cote]]).normalize();
    // sommets de la main qui ne suivent qu'elle (les seuls à pouvoir porter des données), soudés par position (coutures d'UV)
    const cle = new Map<string, number>(), deV = new Int32Array(nV).fill(-1), P: THREE.Vector3[] = [], membres: number[][] = [];
    for (let i = 0; i < nV; i++) {
      if (bi[i * 4] !== os || bw[i * 4] < 0.999) continue;
      const k = `${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}`; let j = cle.get(k);
      if (j === undefined) { j = P.length; cle.set(k, j); P.push(v3(pos, i)); membres.push([]); }
      deV[i] = j; membres[j].push(i);
    }
    const nP = P.length; if (nP < 40) return null;
    const vois: Set<number>[] = P.map(() => new Set<number>());
    for (let t = 0; t + 2 < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = deV[idx[t + e]], b = deV[idx[t + (e + 1) % 3]]; if (a >= 0 && b >= 0 && a !== b) { vois[a].add(b); vois[b].add(a); } }
    // repère de la main : a le long de la main, nrm la normale de la paume (du côté où les doigts se replient)
    let a = axe(P); if (a.dot(bras) < 0) a.negate();
    let d = P.map(p => p.clone().sub(W).dot(a)); const dMax = Math.max(...d);
    const paume = P.filter((_, i) => d[i] < 0.5 * dMax), nrm = axe(paume, true), cP = centre(paume);
    nrm.addScaledVector(a, -nrm.dot(a)).normalize(); a = a.clone().addScaledVector(nrm, -a.dot(nrm)).normalize();
    d = P.map(p => p.clone().sub(W).dot(a));
    // balayage du bout des doigts vers le poignet : chaque doigt est une composante qui grandit, deux doigts se rejoignent à leur palmure
    const ordre = P.map((_, i) => i).sort((x, y) => d[y] - d[x]), comp = new Int32Array(nP).fill(-1);
    interface C { m: number[]; haut: number; doigt: boolean }
    const comps: C[] = [], doigts: { m: number[]; palmure: number }[] = [], LONG = 0.014;
    for (const i of ordre) {
      const autour = [...new Set([...vois[i]].map(j => comp[j]).filter(c => c >= 0))];
      if (!autour.length) { comp[i] = comps.length; comps.push({ m: [i], haut: d[i], doigt: true }); continue; }
      const grands = autour.filter(c => comps[c].doigt && comps[c].haut - d[i] >= LONG);
      // deux composantes assez longues se touchent : ce sont deux doigts, figés tels quels
      if (grands.length >= 2 || (grands.length === 1 && autour.some(c => !comps[c].doigt))) for (const c of grands) { doigts.push({ m: comps[c].m.slice(), palmure: d[i] }); comps[c].doigt = false; }
      const garde = autour.reduce((x, y) => (comps[y].m.length > comps[x].m.length ? y : x));
      for (const c of autour) if (c !== garde) { for (const j of comps[c].m) comp[j] = garde; comps[garde].m.push(...comps[c].m); comps[garde].haut = Math.max(comps[garde].haut, comps[c].haut); if (!comps[c].doigt) comps[garde].doigt = false; comps[c].m = []; }
      comp[i] = garde; comps[garde].m.push(i);
    }
    const vrais = doigts.filter(f => f.m.length >= 6 && f.palmure > 0.25 * dMax);
    if (vrais.length !== 5) return null;
    // le pouce : la palmure la plus proche du poignet ; les quatre autres rangés de l'index à l'auriculaire
    vrais.sort((x, y) => x.palmure - y.palmure);
    const pouce = vrais[0], quatre = vrais.slice(1), h = new THREE.Vector3().crossVectors(nrm, a);
    const sDe = (f: { m: number[] }) => centre(f.m.map(i => P[i])).sub(W).dot(h);
    const sP = sDe(pouce); quatre.sort((x, y) => Math.abs(sDe(x) - sP) - Math.abs(sDe(y) - sP));
    // côté de la paume : celui vers lequel penche le bout des doigts détendus
    const bouts = centre(quatre.map(f => P[f.m.reduce((x, y) => (d[y] > d[x] ? y : x))]));
    if (bouts.sub(cP).dot(nrm) < 0) nrm.negate();
    // chaque doigt : sa corde, sa longueur libre, son rayon, ses deux charnières ; la base commune sera une ligne
    const fig = quatre.map(f => {
      const pts = f.m.map(i => P[i]), dir = axe(pts); if (dir.dot(a) < 0) dir.negate();
      const c = centre(pts), uu = pts.map(p => p.clone().sub(c).dot(dir)), u0 = Math.min(...uu), u1 = Math.max(...uu), F = u1 - u0;
      const pres = (x: number) => { const q = pts.filter((_, k) => Math.abs(uu[k] - x) < 0.12 * F); return q.length >= 3 ? centre(q) : c.clone().addScaledVector(dir, x); };
      const rayon = Math.sqrt(pts.reduce((s, p, k) => s + p.clone().sub(c).addScaledVector(dir, -uu[k]).lengthSq(), 0) / pts.length);
      const base = pres(u0 + 0.1 * F), mcp = base.clone().addScaledVector(dir, -0.42 * F), pip = pres(u0 + 0.31 * F), dip = pres(u0 + 0.66 * F), bout = pres(u1 - 0.06 * F);
      return { f, c, dir, u0, F, rayon, mcp, pip, dip, bout };
    });
    // ligne des jointures : par les quatre bases ; e pointe vers les doigts dans le plan de la paume
    const L0 = centre(fig.map(g => g.mcp)), m = axe(fig.map(g => g.mcp)); if (m.dot(h) < 0) m.negate();
    const e = a.clone().addScaledVector(m, -a.dot(m)).normalize(), ax1 = new THREE.Vector3().crossVectors(e, nrm).normalize();
    // sens des charnières : une rotation positive autour de ax1 amène e vers nrm (les doigts vers la paume)
    if (e.clone().applyAxisAngle(ax1, 0.1).dot(nrm) < 0) ax1.negate();
    const angleDe = (v: THREE.Vector3) => Math.atan2(v.dot(nrm), v.dot(e));
    const B0 = cote * PAR_MAIN * 4, met = (k: number, p: THREE.Vector3, w = 0) => { u[B0 + k * 4] = p.x; u[B0 + k * 4 + 1] = p.y; u[B0 + k * 4 + 2] = p.z; u[B0 + k * 4 + 3] = w; };
    const sMin = Math.min(...fig.map(g => g.mcp.clone().sub(L0).dot(m))), sMax = Math.max(...fig.map(g => g.mcp.clone().sub(L0).dot(m))), bord = 1.2 * Math.max(...fig.map(g => g.rayon));
    const part = new Float32Array(nP), qui = new Int8Array(nP).fill(-1);
    // première phalange du poing : dressée dans le plan (e, nrm), sans écart de côté (les doigts détendus sont écartés, ceux du poing serrés)
    const dresse = e.clone().multiplyScalar(Math.cos(VISE[0])).addScaledVector(nrm, Math.sin(VISE[0]));
    const chaine = fig.map((g, k) => {
      const t1 = versDir(g.pip.clone().sub(g.mcp), dresse), axf = ax1.clone().applyAxisAngle(t1.axe, -t1.angle);
      const r1 = angleDe(g.pip.clone().sub(g.mcp)), r2 = angleDe(g.dip.clone().sub(g.pip)), r3 = angleDe(g.bout.clone().sub(g.dip));
      const a2 = Math.max(0.2, VISE[1] - VISE[0] - (r2 - r1)), a3 = Math.max(0.1, VISE[2] - VISE[1] - (r3 - r2));
      // chaque charnière est décalée vers l'intérieur du pli (CREUX × le rayon du doigt) : la peau du dedans tourne presque sur place
      // au lieu de se replier sur elle-même, celle du dehors s'arrondit en jointure
      const creux = (pivot: THREE.Vector3, ax: THREE.Vector3, vers: THREE.Vector3) => pivot.addScaledVector(new THREE.Vector3().crossVectors(ax, vers.clone().sub(pivot)).normalize(), CREUX * g.rayon);
      const mcp = creux(g.mcp.clone(), t1.axe, g.pip), pip = creux(g.pip.clone(), axf, g.dip), dip = creux(g.dip.clone(), axf, g.bout);
      met(k * 5, mcp, t1.angle); met(k * 5 + 1, t1.axe); met(k * 5 + 2, pip, a2); met(k * 5 + 3, dip, a3); met(k * 5 + 4, axf);
      for (const i of g.f.m) {
        const x = P[i].clone().sub(g.c).dot(g.dir) - g.u0, w1 = lisse(-FONDU[0] * g.F, FONDU[0] * g.F, P[i].clone().sub(L0).dot(e));
        const w2 = w1 < 1 ? 0 : lisse((0.31 - FONDU[1]) * g.F, (0.31 + FONDU[1]) * g.F, x), w3 = w2 < 1 ? 0 : lisse((0.66 - FONDU[2]) * g.F, (0.66 + FONDU[2]) * g.F, x);
        qui[i] = k; part[i] = w1 + w2 + w3;
      }
      return { t1, axf, a2, a3, mcp, pip, dip };
    });
    // la paume au-delà de la ligne suit la première charnière, entre l'index et l'auriculaire
    const Fm = fig.reduce((s, g) => s + g.F, 0) / 4;
    for (let i = 0; i < nP; i++) {
      if (qui[i] >= 0 || pouce.m.includes(i)) continue;
      const r = P[i].clone().sub(L0), s = r.dot(m), w = lisse(-FONDU[0] * Fm, FONDU[0] * Fm, r.dot(e)) * (1 - lisse(sMax + bord, sMax + bord + 0.008, s)) * (1 - lisse(sMin - bord, sMin - bord - 0.008, s) * 1);
      if (w > 0) { part[i] = w; qui[i] = fig.reduce((x, g, k) => (Math.abs(g.mcp.clone().sub(L0).dot(m) - s) < Math.abs(fig[x].mcp.clone().sub(L0).dot(m) - s) ? k : x), 0); }
    }
    // pouce : sa corde, son articulation du milieu, son pivot dans la paume
    { const pts = pouce.m.map(i => P[i]), dir = axe(pts), c = centre(pts); if (dir.dot(c.clone().sub(W)) < 0) dir.negate();
      const uu = pts.map(p => p.clone().sub(c).dot(dir)), u0 = Math.min(...uu), u1 = Math.max(...uu), F = u1 - u0;
      const pres = (x: number) => { const q = pts.filter((_, k) => Math.abs(uu[k] - x) < 0.14 * F); return q.length >= 3 ? centre(q) : c.clone().addScaledVector(dir, x); };
      const rT = Math.sqrt(pts.reduce((s, p, k) => s + p.clone().sub(c).addScaledVector(dir, -uu[k]).lengthSq(), 0) / pts.length);
      const base = pres(u0 + 0.1 * F), ip = pres(u0 + 0.5 * F), bout = pres(u1 - 0.08 * F), piv = base.clone().addScaledVector(dir, -0.7 * F);
      // le poing fermé de l'index et du majeur dit où le pouce se couche
      const ferme = (g: typeof fig[0], p: THREE.Vector3, etage: number) => {
        const q = p.clone(), ch = chaine[fig.indexOf(g)];
        if (etage >= 3) tourne(q, ch.dip, ch.axf, ch.a3);
        if (etage >= 2) tourne(q, ch.pip, ch.axf, ch.a2);
        return tourne(q, ch.mcp, ch.t1.axe, ch.t1.angle);
      };
      const cote1 = Math.sign(c.clone().sub(L0).dot(m)) || 1, g0 = fig[0], g1 = fig[1];
      const pipI = ferme(g0, g0.pip, 1), mcpI = g0.mcp;
      const ipVise = mcpI.clone().lerp(pipI, 0.7).addScaledVector(m, cote1 * (g0.rayon + rT) * 1.1);
      const milieu = (g: typeof fig[0]) => ferme(g, g.pip, 1).lerp(ferme(g, g.dip, 2), 0.5);
      // le dos de la deuxième phalange repliée regarde à l'opposé de la paume : le pouce se pose dessus
      const dehors = nrm.clone().negate().applyAxisAngle(ax1, VISE[1]);
      const boutVise = milieu(g0).lerp(milieu(g1), 0.5).addScaledVector(dehors, (g0.rayon + rT) * 1.05);
      const t1 = versDir(ip.clone().sub(piv), ipVise.clone().sub(piv), 1.6);
      const ipApres = tourne(ip.clone(), piv, t1.axe, t1.angle), boutApres = tourne(bout.clone(), piv, t1.axe, t1.angle);
      const t2 = versDir(boutApres.clone().sub(ipApres), boutVise.clone().sub(ipApres), 1.2), ax2 = t2.axe.clone().applyAxisAngle(t1.axe, -t1.angle);
      const ipC = ip.clone().addScaledVector(new THREE.Vector3().crossVectors(ax2, bout.clone().sub(ip)).normalize(), CREUX * rT);
      met(20, piv, t1.angle); met(21, t1.axe); met(22, ipC, t2.angle); met(23, ax2);
      for (const i of pouce.m) { qui[i] = 4; part[i] = 1 + lisse((0.5 - 0.14) * F, (0.5 + 0.14) * F, P[i].clone().sub(c).dot(dir) - u0); }
      // l'éminence du pouce suit en partie : poids par la distance au segment pivot → base
      const seg = base.clone().sub(piv), l2 = seg.lengthSq();
      for (let i = 0; i < nP; i++) {
        if (qui[i] === 4) continue;
        const r = P[i].clone().sub(piv), t = Math.min(1, Math.max(0, r.dot(seg) / l2)), dist = r.addScaledVector(seg, -t).length(), w = (1 - lisse(1.3 * rT, 3 * rT, dist)) * lisse(0, 0.5, t);
        if (w > part[i] && w > 0.02) { qui[i] = 4; part[i] = w; }
      }
      // la peau entre le pouce et la paume s'étire au lieu de se déchirer : le poids s'y diffuse de proche en proche
      const duPouce = new Set(pouce.m);
      for (let tour = 0; tour < 4; tour++) { const suite = Float32Array.from(part);
        for (let i = 0; i < nP; i++) { if (duPouce.has(i) || (qui[i] >= 0 && qui[i] < 4) || !vois[i].size) continue;
          let somme = 0; for (const j of vois[i]) somme += qui[j] === 4 ? Math.min(1, part[j]) : 0;
          suite[i] = 0.5 * (qui[i] === 4 ? part[i] : 0) + 0.5 * somme / vois[i].size; }
        for (let i = 0; i < nP; i++) if (suite[i] !== part[i]) { part[i] = suite[i]; qui[i] = suite[i] > 0.02 ? 4 : -1; } }
    }
    for (let i = 0; i < nP; i++) if (qui[i] >= 0 && part[i] > 0) for (const v of membres[i]) ecrits.push([v, qui[i], part[i]]);
  }
  // tout est mesuré : alors seulement les indices d'os de poids nul reçoivent leurs données
  for (let i = 0; i < nV; i++) if ((bi[i * 4] === osMain[0] || bi[i * 4] === osMain[1]) && bw[i * 4] >= 0.999) bi[i * 4 + 1] = bi[i * 4 + 2] = 0;
  for (const [v, q, p] of ecrits) { bi[v * 4 + 1] = q; bi[v * 4 + 2] = p; }
  return { u };
}

/** Jumeau du nuanceur (essais, mesures) : position et normale d'un sommet au repos pour la fermeture k (0 à 1). */
export function fermerPoing(u: Float32Array, cote: number, doigt: number, part: number, k: number, p: THREE.Vector3, nrm: THREE.Vector3): void {
  const B0 = cote * PAR_MAIN * 4, V = (i: number) => new THREE.Vector3(u[B0 + i * 4], u[B0 + i * 4 + 1], u[B0 + i * 4 + 2]);
  const rot = (pivot: number, ax: number, w: number) => { const angle = k * u[B0 + pivot * 4 + 3] * Math.min(1, w); tourne(p, V(pivot), V(ax), angle); nrm.applyAxisAngle(V(ax), angle); };
  if (doigt > 3.5) { if (part > 1) rot(22, 23, part - 1); rot(20, 21, part); return; }
  const j = Math.round(doigt) * 5;
  if (part > 2) rot(j + 3, j + 4, part - 2);
  if (part > 1) rot(j + 2, j + 4, part - 1);
  rot(j, j + 1, part);
}

/** Le même calcul dans le nuanceur de sommets : `poing( position, normale, fermeture, doigt, part, premier vecteur de la main )`. */
export const POING_GLSL = `
uniform vec4 uPoing[${2 * PAR_MAIN}];
void pgRot( inout vec3 p, inout vec3 n, vec4 pivot, vec3 ax, float w ) {
	float a = pivot.w * min( w, 1.0 ), s = sin( a ), c = cos( a ); vec3 v = p - pivot.xyz;
	p = pivot.xyz + v * c + cross( ax, v ) * s + ax * ( dot( ax, v ) * ( 1.0 - c ) );
	n = n * c + cross( ax, n ) * s + ax * ( dot( ax, n ) * ( 1.0 - c ) );
}
void poing( inout vec3 p, inout vec3 n, float k, float doigt, float part, int b ) {
	if ( doigt > 3.5 ) { if ( part > 1.0 ) pgRot( p, n, uPoing[ b + 22 ], uPoing[ b + 23 ].xyz, k * ( part - 1.0 ) ); pgRot( p, n, uPoing[ b + 20 ], uPoing[ b + 21 ].xyz, k * part ); return; }
	b += int( doigt + 0.5 ) * 5;
	if ( part > 2.0 ) pgRot( p, n, uPoing[ b + 3 ], uPoing[ b + 4 ].xyz, k * ( part - 2.0 ) );
	if ( part > 1.0 ) pgRot( p, n, uPoing[ b + 2 ], uPoing[ b + 4 ].xyz, k * ( part - 1.0 ) );
	pgRot( p, n, uPoing[ b ], uPoing[ b + 1 ].xyz, k * part );
}`;

/** Mains d'un corps (droite puis gauche) et avant-bras, pour `mesurerPoing`. */
export const OS_MAINS: [number, number] = [B.hand_r, B.hand_l], OS_AVANT_BRAS: [number, number] = [B.lowerarm_r, B.lowerarm_l];
/** Corps sans mesure (gabarit de préchauffage, main sans ses cinq doigts) : angles nuls, la main cuite reste telle quelle. */
export const POING_NUL = new Float32Array(2 * PAR_MAIN * 4);
// Dans main() : le sommet d'un doigt (il ne suit que l'os de la main, sa part est rangée dans son troisième indice d'os) lit la
// fermeture de sa personne après les os de sa ligne (z main droite, w main gauche) ; les autres sommets paient trois comparaisons.
const SOMMET = `
	pgP = position;
	if ( aBi.z > 0.0 && aBw.x > 0.999 && ( aBi.x == ${B.hand_r}.0 || aBi.x == ${B.hand_l}.0 ) ) {
		vec4 pgK = texelFetch( uBones, ivec2( ${NB * 3}, gl_InstanceID ), 0 ); float pgF = aBi.x == ${B.hand_r}.0 ? pgK.z : pgK.w;
		if ( pgF > 0.0 ) poing( pgP, objectNormal, pgF, aBi.y, aBi.z, aBi.x == ${B.hand_r}.0 ? 0 : ${PAR_MAIN} );
	}`;
/** Ajoute la fermeture de la main à un nuanceur de sommets déjà passé par `patch` (materiaux.ts) : niveau proche seulement. */
export function poingNuanceur(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string }, u: Float32Array): void {
  sh.uniforms.uPoing = { value: u };
  const peau = 'objectNormal = mat3( skM ) * objectNormal;', debut = '#include <begin_vertex>';
  if (!sh.vertexShader.includes('void main() {') || !sh.vertexShader.includes(peau) || !sh.vertexShader.includes(debut)) throw new Error('poing : nuanceur');
  sh.vertexShader = sh.vertexShader.replace('void main() {', POING_GLSL + '\nvec3 pgP;\nvoid main() {').replace(peau, SOMMET + '\n\t' + peau).replace(debut, debut + '\n\ttransformed = pgP;');
}

/** Fermeture visée (T313) : poing du coup de poing, prise du manche de la batte, mains mi-closes de la course et du coup de pied. */
export const FERME = { frappe: 1, batte: 0.85, course: 0.5 };
/** Vitesse de la fermeture et de l'ouverture (par seconde) : un poing est fermé en 0,14 s, avant le contact d'un coup (0,2 s). */
export const VITESSE = 7;
/** La course ferme les mains à demi entre ces deux vitesses lissées (m/s), sans seuil : rien ne saute. */
export const V_MARCHE = 2.4, V_COURSE = 3.6;
const POINGS = new Set([ACT_JAB, ACT_CROSS, ACT_HOOK, ACT_UPPER, ACT_BODY, ACT_PUNCH_SOL]), PIEDS = new Set([ACT_KICK, ACT_KICK_ROUND, ACT_KICK_LOW, ACT_KICK_SOL]);
/**
 * Fermeture voulue des deux mains (droite, gauche) d'une personne, la même règle pour tous (joueur, autre joueur, promeneur, personne
 * sortie d'une foule). Dans l'ordre : la main qui tient quelque chose (crêpe, téléphone, selfie, crêpe tendue) garde sa forme cuite ;
 * câlin, bercement, chute, relevé, corps au sol, prise à deux, ballon, escalade et son élan : mains ouvertes ; coup de poing : deux
 * poings ; batte : la main droite serre le manche, la gauche aussi pendant le coup ; coup de pied et course : mi-closes.
 */
export function viserPoing(c: Ctx, o: [number, number]): void {
  const q = c.q; let d = FERME.course * sstep(V_MARCHE, V_COURSE, c.sp), g = d;
  if (q.act !== undefined && PIEDS.has(q.act)) d = g = FERME.course;
  if (enReaction(q)) { if (q.reac === REAC_EMPOIGNE) d = g = FERME.frappe; else if (q.reac === REAC_FIGE || q.reac === REAC_PROTEGE || q.reac === REAC_EMPOIGNE_SUBIE) d = g = FERME.course; }
  if (q.hold || q.tel || q.selfie || q.sert) d = 0;
  if (q.batte) { d = FERME.batte; if (q.batteT !== undefined) g = FERME.batte; }
  if (q.act !== undefined && POINGS.has(q.act)) d = g = FERME.frappe;
  if (c.calin > 0.05 || c.berce > 0.05 || q.lull || c.tombe || c.duo || c.pendu > 0.05 || q.grimpe || (q.elan ?? 0) > 0) d = g = 0;
  o[0] = d; o[1] = g;
  if (q.arc) serreArc(q.arc, o);
}
/** Couche : la fermeture de chaque main de chaque personne (`Noyau.poing`), que rendu.ts range dans sa ligne d'os. Aucun os ne bouge.
 *  Elle suit sa cible à vitesse bornée, donc un geste coupé (coup interrompu, chute, câlin reçu) rouvre la main sans saut. */
export const poing: FabriqueCouche = k => {
  const vise: [number, number] = [0, 0];
  return {
    // la fermeture est rangée dans le noyau (`Noyau.poing`), que rendu.ts recopie avec ses propres états (people.reprend)
    etat: [],
    etapes: [{ ordre: ORDRE.TENUE + 3, run(c) {
      const o = c.i * 2, pas = c.fresh ? 1 : VITESSE * c.dt; viserPoing(c, vise);
      k.poing[o] += Math.max(-pas, Math.min(pas, vise[0] - k.poing[o])); k.poing[o + 1] += Math.max(-pas, Math.min(pas, vise[1] - k.poing[o + 1]));
    } }],
  };
};
