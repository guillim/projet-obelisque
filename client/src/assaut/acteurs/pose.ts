// Pose d'un soldat de l'Assaut (T1434), calculée à chaque image : appuis plantés dans le monde (le pied posé ne glisse pas), bassin et buste
// séparés (les jambes suivent la course, le buste suit le regard), bras menés par l'arme, gestes, chutes des clips du jeu.
import * as THREE from 'three';
import type { ObjetId, Soldat } from '@shared/assaut/types';
import { ANIM } from '../../anim-data';
import { META } from '../../humans-data';
import { B, CLIPS, creerMelange, miroir, NB, sstep, type Clip } from '../../personnages/squelette';
import { ARMES } from './armes';
import { POING_G, REPOS } from './corps';
import { POIGNET_COUPE, POIGNET_D, POIGNET_POING } from './gants';
import { BRAS, JAMBES, Os } from './os';

const CHUTES: readonly Clip[] = [CLIPS.chute, CLIPS.chute_av, miroir(CLIPS.chute), miroir(CLIPS.chute_av)], melange = creerMelange(), HANCHE = REPOS[B.pelvis].y;
/** Des directions d'os des clips à celles du corps (comme `corriger`, personnages/rendu.ts). */
const CORR = (() => { const c = META.bones.map((_, b) => { const d = ANIM.dirs[b], f = META.parent.indexOf(b); return d ? new THREE.Quaternion().setFromUnitVectors(REPOS[f].clone().sub(REPOS[b]).normalize(), new THREE.Vector3(d[0], d[1], d[2])) : new THREE.Quaternion(); }); for (const s of ['l', 'r']) { c[B[`hand_${s}`]] = c[B[`lowerarm_${s}`]]; c[B[`ball_${s}`]] = c[B[`foot_${s}`]]; } return c; })();
/** Épaisseur de chair sous chaque os, corps allongé (m). */
const CHAIR = META.bones.map(n => /pelvis|spine/.test(n) ? 0.13 : n === 'head' ? 0.09 : /thigh/.test(n) ? 0.085 : /neck|calf|upper/.test(n) ? 0.065 : /ball/.test(n) ? 0.03 : 0.045);
const E = new THREE.Euler(0, 0, 0, 'YZX'), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), g = new THREE.Vector3(), c = new THREE.Vector3(), pole = new THREE.Vector3(), ancre = new THREE.Vector3(), T = new THREE.Matrix4(), UN = new THREE.Vector3(1, 1, 1), Y90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
const tourne = (o: THREE.Quaternion, rx: number, ry: number, rz: number) => o.setFromEuler(E.set(rx, ry, rz)), tour1 = (a: number) => a - Math.round(a / 6.283185307) * 6.283185307, vers = (a: number, b: number, k: number) => a + (b - a) * k;
/** Point du repère des armes → repère du corps, tourné par `r`. */
const arme = (out: THREE.Vector3, x: number, y: number, z: number, r: THREE.Quaternion) => out.set(-z, y, x).applyQuaternion(r);

/** Arme en travers du dos, canon en bas à gauche. */
const DOS = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -0.6, 0.8), new THREE.Vector3(0, 0.8, 0.6))), Q3 = new THREE.Quaternion(), VERT = new THREE.Vector3(0, 1, 0);
/** Os écartés d'un corps à terre : angle (rad) au plus, autour de la verticale. */
const ETALE: readonly (readonly [number, number, number])[] = [['thigh_l', 0.3, 1], ['calf_l', 0.55, 1], ['foot_l', 0.6, 1], ['ball_l', 0.6, 1], ['thigh_r', -0.3, 2], ['calf_r', 0.25, 2], ['foot_r', 0.3, 2], ['ball_r', 0.3, 2], ['upperarm_l', 0.75, 3], ['lowerarm_l', 1.2, 3], ['hand_l', 1.3, 3], ['upperarm_r', -0.9, 4], ['lowerarm_r', -0.3, 4], ['hand_r', -0.4, 4]].map(([n, a, g]) => [B[n as string], a as number, g as number]);

/** Un pied : balle du pied au monde (repère du jeu), posé ou en l'air. */
interface Pied { x: number; y: number; z: number; cap: number; vole: boolean; t: number; duree: number; x0: number; y0: number; z0: number; cap0: number; talon: number; talon0: number }
const pied = (): Pied => ({ x: 0, y: 0, z: 0, cap: 0, vole: false, t: 0, duree: 0.3, x0: 0, y0: 0, z0: 0, cap0: 0, talon: 0, talon0: 0 });

export class Pose {
  os = new Os(); pieds = [pied(), pied()] as const;
  /** Racine dans la scène, et arme en main (matrice de la scène ; `armeVue` faux : main vide). */
  racine = new THREE.Matrix4(); arme = new THREE.Matrix4(); armeVue = true; poing = false; neuf = true;
  private phase = 0; private hanche = -0.42; private bas = 0; private penche = 0.1; private cote = 0; private bassin = HANCHE; private air = 0; private genou = 0; private envers = false; private bouge = false; private capBuste = -0.5; private arr = 0;
  private tTir = 9; private tCoup = 9; private tLance = 9; private sens = 1; private force = 0; private total = 0; private temps = 0; private tArme = 9; private enMain: ObjetId = 'couteau';
  private cz = 0; private vz = 0; private cy = 0; private vy = 0;
  // mort
  private tMort = -1; private chute = 0; private vrille = 0; private graine = 0; private cap = 0; private Q0 = Array.from({ length: NB }, () => new THREE.Quaternion()); private p0 = new THREE.Vector3();

  tirer(recul: number): void { this.tTir = 0; this.force = recul; }
  couper(): void { this.tCoup = 0; this.sens = -this.sens; }
  lancer(): void { this.tLance = 0; }
  /** Coup reçu, venant de la direction (ax, az) du repère du corps. */
  encaisser(ax: number, az: number, f: number): void { this.vz += ax * f * 5; this.vy += az * f * 4; }
  /** Coup de face ou de dos : le côté de la chute change d'un soldat à l'autre. */
  tomber(ax: number, az: number, graine: number): void { this.tMort = 0; this.graine = graine; this.chute = (ax > 0 ? 1 : 0) + ((Math.abs(az) > 0.45 ? az > 0 : graine & 1) ? 2 : 0); this.vrille = ((graine * 0.618) % 1 - 0.5) * 1.1 + az * 0.35; for (let b = 0; b < NB; b++) this.Q0[b].copy(this.os.Q[b]); this.p0.copy(this.os.P[0]); }
  get morte(): boolean { return this.tMort >= 0; }
  get depuisMort(): number { return this.tMort; }
  get objet(): ObjetId { return this.enMain; }
  renaitre(): void { this.tMort = -1; this.neuf = true; this.tTir = this.tCoup = this.tLance = 9; this.cz = this.cy = this.vz = this.vy = 0; }

  calculer(dt: number, s: Soldat, occupe: boolean): void {
    const o = this.os; this.temps += dt;
    if (this.tMort >= 0) { this.mort(dt, s); return; }
    this.cap = s.yaw; const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
    this.racine.makeRotationY(s.yaw).setPosition(s.x, s.z, -s.y); this.tTir += dt; this.tCoup += dt; this.tLance += dt; this.tArme += dt;
    if (this.enMain !== s.enMain) { this.enMain = s.enMain; this.tArme = 0; this.total = 0; } if (s.recharge > this.total) this.total = s.recharge; if (s.recharge <= 0) this.total = 0;
    const k10 = 1 - Math.exp(-dt * 10), k7 = 1 - Math.exp(-dt * 7), sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy), av = s.vx * cy + s.vy * sy, ga = -s.vx * sy + s.vy * cy, P = ARMES[s.enMain], longue = P.epaule !== null, lame = s.enMain === 'couteau', gren = s.enMain === 'explosive' || s.enMain === 'fumigene' || s.enMain === 'aveuglante';
    // hanches vers la course, à reculons au-delà d'un certain angle (marge pour ne pas battre)
    const avance = sp > (this.bouge ? 0.2 : 0.45) && s.auSol; if (avance && !this.bouge) this.phase = 0; this.bouge = avance;
    let th = -0.42; if (avance) { const d = Math.atan2(ga, av); if (this.envers ? Math.abs(d) < 1.65 : Math.abs(d) > 1.95) this.envers = !this.envers; th = this.envers ? tour1(d + Math.PI) : d; th = Math.max(-0.95, Math.min(0.95, th)); } else if (!longue) th = -0.2;
    if (this.neuf) { this.hanche = th; this.bas = s.accroupi ? 1 : 0; this.genou = 0; this.air = 0; this.bassin = HANCHE - 0.05; }
    this.hanche += (th - this.hanche) * k10; this.bas += ((s.accroupi || occupe ? 1 : 0) - this.bas) * (1 - Math.exp(-dt * 12)); this.genou += ((occupe ? 1 : 0) - this.genou) * k7; this.air += ((s.auSol ? 0 : 1) - this.air) * (1 - Math.exp(-dt * 14));
    const course = Math.min(1, sp / 5.2), fw = av / 5.2; this.penche += (0.09 + 0.15 * Math.max(0, fw) - 0.06 * Math.max(0, -fw) + this.bas * 0.16 + this.genou * 0.5 - this.penche) * k7; this.cote += (-ga / 5.2 * 0.1 - this.cote) * k7;
    for (let r = Math.min(dt, 0.1); r > 0; r -= 0.01) { const h = Math.min(r, 0.01); this.vz += (-190 * this.cz - 17 * this.vz) * h; this.cz += this.vz * h; this.vy += (-190 * this.cy - 17 * this.vy) * h; this.cy += this.vy * h; }

    this.marcher(dt, s, sp, avance, cy, sy);
    // bassin : sous la hauteur de marche, et jamais plus haut que les jambes d'appui ne le permettent
    const bob = avance ? Math.sin(this.phase * 12.566 + 0.6) * (0.012 + 0.02 * course) * (1 - this.bas * 0.6) : 0, souffle = Math.sin(this.temps * 1.7 + s.id) * 0.003; let bx = -0.03 * this.bas + 0.02 * fw, bz = 0; let haut = HANCHE - 0.045 - 0.035 * course - 0.415 * this.bas + bob + souffle - this.genou * 0.04;
    if (!avance) { const a = this.pieds[0], b = this.pieds[1], mx = (a.x + b.x) / 2 - s.x, my = (a.y + b.y) / 2 - s.y; bx += Math.max(-0.12, Math.min(0.12, mx * cy + my * sy)) * 0.5; bz -= Math.max(-0.12, Math.min(0.12, -mx * sy + my * cy)) * 0.5; }
    this.arr += (bx - this.arr) * (this.neuf ? 1 : k10); bx = this.arr;
    for (let i = 0; i < 2; i++) { const f = this.pieds[i]; if (f.vole || this.air > 0.3) continue; const dx = f.x - s.x, dy = f.y - s.y, lx = dx * cy + dy * sy - bx - 0.1, lz = -(-dx * sy + dy * cy) - bz - (i ? 0.1 : -0.1), ho = lx * lx + lz * lz; haut = Math.min(haut, f.z - s.z + 0.08 + f.talon * 0.1 + Math.sqrt(Math.max(0.04, 0.8 - ho))); }
    this.bassin += (haut - this.bassin) * (this.neuf ? 1 : 1 - Math.exp(-dt * (haut < this.bassin ? 60 : 22)));
    o.P[0].set(bx, this.bassin, bz);
    // colonne : des hanches au buste, puis au regard
    const veut = occupe ? 0 : longue ? -0.5 : lame ? -0.35 : gren ? -0.4 : -0.06; this.capBuste += (veut - this.capBuste) * (this.neuf ? 1 : k10); const cb = this.capBuste + this.cy, p = s.pitch, pl = -this.penche + this.cz, h = this.hanche;
    tourne(o.Q[B.pelvis], this.cote * 0.5, h, pl * 0.35); tourne(o.Q[B.spine_01], this.cote, vers(h, cb, 0.35), pl * 0.6 + p * 0.1); tourne(o.Q[B.spine_02], this.cote, vers(h, cb, 0.7), pl * 0.85 + p * 0.24); tourne(o.Q[B.spine_03], this.cote * 0.8, cb, pl + p * 0.36);
    const jou = longue ? 0.16 : 0; tourne(o.Q[B.neck_01], jou * 0.5, cb * 0.45, pl * 0.9 - 0.16 + p * 0.55); tourne(o.Q[B.head], jou, this.cy * 1.3, p * 0.92 - 0.03 - this.genou * 0.55 + this.cz * 1.2); o.Q[B.clavicle_l].copy(o.Q[B.spine_03]); o.Q[B.clavicle_r].copy(o.Q[B.spine_03]);
    o.tout();
    this.jambes(s, cy, sy); this.tenir(s, longue, lame, gren, p); this.neuf = false;
  }

  /** Appuis : un pied posé garde sa place au monde ; il s'envole à son tour vers le point où le corps sera. */
  private marcher(dt: number, s: Soldat, sp: number, avance: boolean, cy: number, sy: number): void {
    const f = 0.95 + 0.215 * sp, D = 0.6 - 0.28 * Math.min(1, sp / 5.2), capH = s.yaw + this.hanche, av = this.phase; if (avance) this.phase += f * dt;
    let autre = this.pieds[0].vole || this.pieds[1].vole;
    for (let i = 0; i < 2; i++) {
      const p = this.pieds[i], cote = i ? -1 : 1;
      // place au repos : de profil, jambe gauche devant ; accroupi, genou droit au sol
      let ix: number, iy: number, ic: number;
      if (avance) { const e = 0.085 * cote, cc = Math.cos(capH), ss = Math.sin(capH); ix = -ss * e; iy = cc * e; ic = capH - cote * -0.06; }
      else { const b = this.bas, fo = i ? vers(-0.13, -0.3, b) : vers(0.17, 0.3, b), la = cote * vers(0.14, 0.13, b); ix = cy * fo - sy * la; iy = sy * fo + cy * la; ic = s.yaw + (i ? vers(-0.75, -0.3, b) : vers(-0.05, 0.05, b)); }
      const ex = p.x - s.x - ix, ey = p.y - s.y - iy, loin = ex * ex + ey * ey;
      if (this.neuf || loin > 2.2 || !s.auSol && this.air > 0.9) { p.x = s.x + ix; p.y = s.y + iy; p.z = s.z; p.cap = ic; p.vole = false; p.talon = 0; if (this.neuf || loin > 2.2) continue; }
      if (!s.auSol) { p.vole = false; continue; }
      if (!p.vole) {
        let part = false;
        if (avance) { const u = av + i * 0.5, u2 = this.phase + i * 0.5; part = Math.floor(u) !== Math.floor(u2) || loin > 0.5; } else part = !autre && (loin > 0.02 || Math.abs(tour1(ic - p.cap)) > 0.6);
        if (part) { p.vole = true; autre = true; p.t = 0; p.x0 = p.x; p.y0 = p.y; p.z0 = p.z; p.cap0 = p.cap; p.talon0 = p.talon; p.duree = avance ? (1 - D) / f : 0.27; }
        else { // talon levé quand le corps est passé devant, ou genou au sol
          const arr = avance ? Math.max(0, -(ex * s.vx + ey * s.vy) / sp) : 0, vis = avance ? sstep(0.12, 0.5, arr) * (this.envers ? 0.25 : 0.95) : i ? this.bas * 1.05 : 0; p.talon += (vis - p.talon) * (1 - Math.exp(-dt * 20)); }
      }
      if (p.vole) {
        p.t = Math.min(1, p.t + dt / p.duree); const t = p.t, r = (1 - t) * p.duree, a = avance ? D / f * 0.42 : 0, e = t * t * (3 - 2 * t), cx = s.x + ix + s.vx * (r + a), cyy = s.y + iy + s.vy * (r + a);
        p.x = vers(p.x0, cx, e); p.y = vers(p.y0, cyy, e); p.z = vers(p.z0, s.z, e) + Math.sin(Math.PI * Math.min(1, t * 1.02)) * (avance ? 0.05 + 0.17 * Math.min(1, sp / 5.2) * (1.25 - 0.5 * t) : 0.05); p.cap = p.cap0 + tour1(ic - p.cap0) * e;
        const fin = avance && !this.envers ? -0.2 : 0; p.talon = vers(p.talon0, fin, sstep(0.15, 0.9, t)) + Math.sin(Math.PI * t) * (avance ? this.envers ? 0.3 : 0.6 * (1.2 - t) : 0.15); if (t >= 1) { p.vole = false; p.z = s.z; }
      }
    }
  }
  private jambes(s: Soldat, cy: number, sy: number): void {
    const o = this.os;
    for (let i = 0; i < 2; i++) {
      const p = this.pieds[i], m = JAMBES[i], dx = p.x - s.x, dy = p.y - s.y, cap = p.cap - s.yaw, a = this.air, balle = i ? B.ball_r : B.ball_l, r = REPOS[balle];
      v.set(dx * cy + dy * sy, p.z - s.z + r.y, dx * sy - dy * cy); let ta = p.talon;
      if (a > 0.01) { c.set(o.P[0].x + (i ? -0.16 : 0.2), this.bassin - (i ? 0.72 : 0.6) + 0.25 * this.bas, i ? 0.11 : -0.11); v.lerp(c, a); ta = vers(ta, 0.55, a); }
      tourne(q, 0, cap, -ta); c.copy(REPOS[m.c]).sub(r).applyQuaternion(q).add(v); pole.set(Math.cos(vers(cap, this.hanche, 0.5)), 0, -Math.sin(vers(cap, this.hanche, 0.5))); pole.z += (i ? 0.16 : -0.16) * (1 + this.bas); o.plier(m, c, pole);
      o.Q[m.c].copy(q); o.suivre(balle); tourne(o.Q[balle], 0, cap, Math.min(0, -ta * (p.vole || a > 0.3 ? 0.7 : 0.08)));
    }
  }
  /** Bras et arme. */
  private tenir(s: Soldat, longue: boolean, lame: boolean, gren: boolean, p: number): void {
    const o = this.os, A = ARMES[s.enMain], ep = o.P[B.neck_01], occ = this.genou, rec = this.tTir < 0.25 ? Math.exp(-this.tTir * 16) * this.force : 0, sort = 1 - sstep(0, 0.35, this.tArme), lance = this.tLance < 0.45;
    this.armeVue = !lance || this.tLance < 0.16; this.poing = A.gauche !== 'coupe';
    const inc = this.total > 0 ? sstep(0, 0.14, 1 - s.recharge / this.total) * (1 - sstep(0.88, 1, 1 - s.recharge / this.total)) : 0, u = this.total > 0 ? 1 - s.recharge / this.total : 0;
    tourne(q, inc * 0.45, inc * 0.2, p - sort * 0.7 + rec * 1.2 + inc * 0.16 + this.cz * 0.4); // orientation de l'arme
    if (longue) { const e = A.epaule!; ancre.set(0.075, 0.035, -0.045).applyQuaternion(o.Q[B.spine_03]).add(o.P[B.upperarm_r]); arme(g, 0, e[0], e[1], q); g.negate().add(ancre); g.x -= rec * 0.8; g.y -= sort * 0.1; }
    else { const bx = lame ? 0.3 : gren ? 0.24 : 0.47, by = lame ? -0.2 : gren ? -0.12 : -0.05, bz = lame ? 0.16 : gren ? 0.2 : 0.015; g.set(bx - inc * 0.14 - rec * 0.6, by - sort * 0.25, bz).applyQuaternion(tourne(q2, 0, 0, p)).add(ep); if (lame) tourne(q, 0.3, 0.5, p * 0.6 + 0.35); }
    if (this.tCoup < 0.45) { const t = this.tCoup, a = sstep(0, 0.08, t) * (1 - sstep(0.24, 0.45, t)), b = sstep(0.04, 0.2, t) * 2 - 1, k = this.sens; g.x += a * 0.2; g.y += a * 0.12 * -b; g.z += a * k * -b * 0.3; q.multiply(tourne(q2, a * k, a * k * b * 1.1, -a * 0.3)); }
    if (lance) { const t = this.tLance, a = sstep(0, 0.1, t), b = sstep(0.1, 0.22, t), f = 1 - sstep(0.3, 0.45, t); g.x += (-0.3 * a + 0.55 * b) * f; g.y += (0.32 * a - 0.02 * b) * f; g.z += 0.1 * a * f * (1 - b); q.multiply(tourne(q2, 0, 0, (0.9 * a - 1.5 * b) * f)); }
    // la charge, à genoux : les deux mains devant, l'arme dans le dos
    if (occ > 0.02) { const t = this.temps; c.set(0.52, -o.P[0].y + 0.24 + Math.abs(Math.sin(t * 6)) * 0.03, 0.12 + Math.sin(t * 7.7) * 0.03); c.y += o.P[0].y; g.lerp(c, occ); q.slerp(tourne(q2, 0, 0.2, -0.75), occ); }
    arme(c, POIGNET_D[0], POIGNET_D[1], POIGNET_D[2], q).add(g); pole.set(-0.35, -1, longue ? 0.75 : 0.45); o.plier(BRAS[1], c, pole); o.Q[B.hand_r].copy(q);
    if (occ > 0.5) this.arme.compose(ancre.set(-0.33, 0.2, 0.13).applyQuaternion(o.Q[B.spine_03]).add(o.P[B.spine_03]), q2.copy(o.Q[B.spine_03]).multiply(DOS), UN); else this.arme.compose(ancre.copy(g), q2.copy(q).multiply(Y90), UN);
    this.arme.premultiply(this.racine);

    // main gauche
    let gx = A.prise[0], gy = A.prise[1], gz = A.prise[2] * 0.88;
    if (inc > 0 && this.total > 0) { const pr = sstep(0.04, 0.16, u) * (1 - sstep(0.7, 0.84, u)), ce = sstep(0.24, 0.38, u) * (1 - sstep(0.46, 0.64, u)); gx += (A.chargeur[0] - gx) * pr; gy += (A.chargeur[1] - gy) * pr; gz += (A.chargeur[2] - gz) * pr; gy -= ce * 0.24; gz += ce * 0.12; gx -= ce * 0.1; this.poing = true; }
    const W = this.poing ? POIGNET_POING : POIGNET_COUPE; arme(c, gx, gy, gz, q).add(g); arme(v, W[0], W[1], W[2], q).add(c); q2.copy(q);
    if (A.gauche === 'libre' || lance) { v.set(lame ? 0.33 : lance ? 0.44 : 0.3, lame ? -0.24 : lance ? -0.1 : -0.34, lame ? -0.1 : -0.2).add(ep); tourne(q2, -0.4, -0.45, lance ? 0.5 : 0.25); this.poing = true; }
    if (occ > 0.02) { c.set(0.5, 0.26 + Math.abs(Math.sin(this.temps * 5 + 1)) * 0.03, -0.13); v.lerp(c, occ); q2.slerp(tourne(Q3, 0, -0.2, -0.75), occ); this.poing = true; }
    pole.set(-0.1, -1, -0.5); o.plier(BRAS[0], v, pole); o.Q[B.hand_l].copy(q2);
  }
  private mort(dt: number, s: Soldat): void {
    const o = this.os, k = CHUTES[this.chute]; this.tMort += dt; this.poing = true; this.armeVue = false; const t = this.tMort, w = sstep(0, 0.28, t);
    // temps du clip : à la renverse, il part après son sursaut et la bascule est étirée (sinon la tête tombe de 60 cm en 5 images)
    const reste = Math.max(0, t - 0.6), tc = this.chute & 1 ? t * (0.25 + Math.min(t * 0.3, 0.6)) : 0.1 + t * 0.25 + reste * reste * 0.9; melange.sample(k, Math.min(1, tc / k.dur) * (k.n - 1));
    for (let b = 0; b < NB; b++) { q.fromArray(melange.ab, b * 4).normalize().multiply(CORR[b]); o.Q[b].copy(this.Q0[b]).slerp(q, w); }
    const et = sstep(0.45, 1.15, t), dos = this.chute & 1 ? -1 : 1; for (let k2 = 0; k2 < ETALE.length; k2++) { const [b, a, g2] = ETALE[k2], h = 0.25 + 0.75 * ((this.graine * 0.37 * g2 + g2 * 0.29) % 1); o.Q[b].premultiply(q.setFromAxisAngle(VERT, a * h * et * dos)); }
    const i = NB * 4; c.set(melange.ab[i], melange.ab[i + 1], melange.ab[i + 2]).multiplyScalar(HANCHE).add(REPOS[0]); o.P[0].copy(this.p0).lerp(c, w); o.tout();
    let bas = 9; for (let b = 0; b < NB; b++) bas = Math.min(bas, o.P[b].y - CHAIR[b]); const d = bas < 0 ? -bas : -bas * sstep(0, 0.16, t); for (let b = 0; b < NB; b++) o.P[b].y += d;
    // les mains finissent au sol
    if (et > 0) for (let i = 0; i < 2; i++) { const m = BRAS[i], h = o.P[m.c]; c.copy(h); c.y += (Math.min(h.y, 0.06) - h.y) * et; pole.set(0, 0.5, i ? 1 : -1); q2.copy(o.Q[m.b]); q.copy(o.Q[m.c]); o.plier(m, c, pole); o.Q[m.c].copy(q.premultiply(q2.invert()).premultiply(o.Q[m.b])); }
    this.racine.makeRotationY(this.cap + this.vrille * sstep(0.02, 0.6, t)).setPosition(s.x, s.z, -s.y);
  }

  /** Écrit les matrices 3 × 4 des os (trois texels chacun) à partir de `k`. */
  ecrire(out: Float32Array, k: number): void {
    for (let b = 0; b < NB; b++) this.un(out, k + b * 12, b, b, !(b === B.hand_l && this.poing)); this.un(out, k + POING_G * 12, B.hand_l, B.hand_l, this.poing);
  }
  private un(out: Float32Array, k: number, b: number, r: number, vu: boolean): void {
    T.compose(v.set(-REPOS[r].x, -REPOS[r].y, -REPOS[r].z).applyQuaternion(this.os.Q[b]).add(this.os.P[b]), this.os.Q[b], UN).premultiply(this.racine); const e = T.elements;
    for (let l = 0; l < 3; l++) { out[k + l * 4] = vu ? e[l] : 0; out[k + l * 4 + 1] = vu ? e[l + 4] : 0; out[k + l * 4 + 2] = vu ? e[l + 8] : 0; out[k + l * 4 + 3] = e[l + 12]; }
  }
}
