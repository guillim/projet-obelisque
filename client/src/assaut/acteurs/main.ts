// L'arme à la première personne (T1434) : deux bras gantés, l'arme, sa flamme. Ajouté à la caméra, mais avec sa propre projection (champ fixe,
// plans proches) et la profondeur ramenée devant tout : l'arme ne traverse jamais un mur, quel que soit le champ de la caméra (lunette comprise).
import * as THREE from 'three';
import type { Camp, EtatPartie, Evenement, ObjetId, Soldat } from '@shared/assaut/types';
import { ARMES, OBJETS } from './armes';
import { dessinerCharge } from './armes-petites';
import { avantBras, mainCoupe, mainDroite, mainPoing, POIGNET_COUPE, POIGNET_D, POIGNET_POING } from './gants';
import { MATIERE, MATIERE_DURE, SOMMET, uniformes } from './lumiere';
import { Mailleur } from './mailleur';
import { creerFlamme } from './flamme';

const PV = /* glsl */`
${SOMMET}
attribute float aPiece; uniform mat4 uPieces[ 5 ]; uniform mat4 uProj; uniform float uJour; varying vec3 vVue;
void main() {
	mat4 P = uPieces[ int( aPiece + 0.5 ) ]; vec4 l = P * vec4( position, 1.0 ), v = modelViewMatrix * l;
	habiller( ( modelMatrix * l ).xyz, mat3( modelMatrix ) * ( mat3( P ) * normal ), uJour ); vVue = v.xyz;
	gl_Position = uProj * v; gl_Position.z = gl_Position.z * 0.04 - gl_Position.w * 0.955;
}`;
const PF = (matiere: string): string => /* glsl */`
${matiere}
uniform vec3 uEclat; uniform float uForce; uniform float uVoyant; varying vec3 vVue;
void main() {
	vec3 d = vVue - uEclat; float e = uForce / ( 1.0 + dot( d, d ) * 16.0 );
	vec3 c = matiere( vec3( 1.0, 0.66, 0.3 ) * e ); c += vec3( 1.0, 0.12, 0.05 ) * uVoyant * step( 0.8, vTeinte.r ) * step( vTeinte.g, 0.1 );
	gl_FragColor = vec4( c, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;
const doux = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** 0 → 1 entre a et b, reste, 1 → 0 entre c et d. */
const palier = (a: number, b: number, c: number, d: number, x: number) => doux(a, b, x) * (1 - doux(c, d, x));
/** Dernier champ de la vue de l'arme (rad, vertical), et sa projection : le canon tombe au même endroit de l'image que l'arme dessinée. */
const CHAMP = 0.9;

export interface Main { groupe: THREE.Group; pas(dt: number, s: Soldat | null, e: EtatPartie, ev: readonly Evenement[], cam: THREE.PerspectiveCamera, soleil: number): void; /** Bouche du canon, repère de la scène. */ bouche: THREE.Vector3; ejection: THREE.Vector3; vider(): void; liberer(): void; montrerTout(oui: boolean): void }

export function creerMain(): Main {
  const groupe = new THREE.Group(), proj = { value: new THREE.Matrix4() }, jour = { value: 1 }, eclat = { value: new THREE.Vector3() }, force = { value: 0 }, voyant = { value: 0 };
  const matiere = (glsl: string, defines: Record<string, string> = {}) => { const p = Array.from({ length: 5 }, () => new THREE.Matrix4()); return { p, mat: new THREE.ShaderMaterial({ defines, vertexShader: PV, fragmentShader: PF(glsl), uniforms: uniformes({ uPieces: { value: p }, uProj: proj, uJour: jour, uEclat: eclat, uForce: force, uVoyant: voyant }) }) }; };
  const A = matiere(MATIERE_DURE), BR = matiere(MATIERE, { FIN: '' }), poser = (g: THREE.BufferGeometry, m: THREE.Material, o = -20) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; q.matrixAutoUpdate = false; q.visible = false; groupe.add(q); return q; };
  const armes = {} as Record<ObjetId | 'charge', THREE.Mesh>;
  for (const id of OBJETS) { const m = new Mailleur(); m.dur = true; ARMES[id].dessin(m); armes[id] = poser(m.geometrie(), A.mat); }
  { const m = new Mailleur(); m.dur = true; dessinerCharge(m); armes.charge = poser(m.geometrie(), A.mat); }
  const bras = {} as Record<Camp, THREE.Mesh>, coupures = [0, 0, 0];
  for (const camp of ['attaque', 'defense'] as const) { // rangées main en coupe, commun, poing : la portée de dessin laisse de côté la main gauche qui ne sert pas
    const m = new Mailleur(); m.piece(2); mainCoupe(m, camp); const c = m.i.length; m.piece(0); mainDroite(m, camp); m.piece(1); avantBras(m, camp); m.piece(4); avantBras(m, camp, true); const f = m.i.length; m.piece(3); mainPoing(m, camp); bras[camp] = poser(m.geometrie(), BR.mat, -21); coupures[0] = c; coupures[1] = f; coupures[2] = m.i.length;
  }
  const flamme = creerFlamme(proj); groupe.add(flamme.mesh);

  // état
  let arme: ObjetId | 'charge' = 'couteau', moi = -1, tArme = 0, tTir = 9, tLance = 9, tCoup = 9, sens = 1, total = 0, vise = 0, marche = 0, allure = 0, air = 0, chute = 0, pose = 0, yaw0 = 0, pitch0 = 0, decX = 0, decY = 0, temps = 0, lancee: ObjetId | null = null, sorties = -1, acc = 0;
  let rz = 0, vz = 0, rp = 0, vp = 0, rl = 0, vl = 0, pente = 0, elan = 0, abaisse = 0, vdx = 0, vdy = 0;
  const pos = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), W = new THREE.Matrix4(), T = new THREE.Matrix4(), G = new THREE.Matrix4(), v = new THREE.Vector3(), z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), cache = new THREE.Matrix4().makeScale(0, 0, 0), g1 = new THREE.Vector3(), g2 = new THREE.Vector3();
  const bouche = new THREE.Vector3(), ejection = new THREE.Vector3();
  const matrice = (px: number, py: number, pz: number, rx: number, ry: number, rz2: number, out: THREE.Matrix4) => out.compose(pos.set(px, py, pz), q.setFromEuler(eul.set(rx, ry, rz2)), un);
  /** Avant-bras de `main` (matrice) vers le coude. */
  function manche(out: THREE.Matrix4, main: THREE.Matrix4, poignet: readonly [number, number, number], cx: number, cy: number, cz: number): void {
    v.set(poignet[0], poignet[1], poignet[2]).applyMatrix4(main); z.set(cx, cy, cz).sub(v).normalize(); y.set(0, 1, 0).addScaledVector(z, -z.y).normalize(); x.crossVectors(y, z); out.makeBasis(x, y, z).setPosition(v);
  }
  const visible = (o: ObjetId | 'charge' | null, c: Camp | null) => { for (const k in armes) armes[k as ObjetId].visible = k === o; bras.attaque.visible = c === 'attaque'; bras.defense.visible = c === 'defense'; };

  return {
    groupe, bouche, ejection,
    vider() { sorties = -1; tTir = tLance = tCoup = 9; rz = vz = rp = vp = rl = vl = pente = elan = abaisse = decX = decY = vdx = vdy = 0; flamme.eteindre(); },
    montrerTout(oui) { for (const k in armes) armes[k as ObjetId].visible = oui; bras.attaque.visible = bras.defense.visible = oui; flamme.mesh.visible = oui; },
    liberer() { for (const k in armes) armes[k as ObjetId].geometry.dispose(); bras.attaque.geometry.dispose(); bras.defense.geometry.dispose(); A.mat.dispose(); BR.mat.dispose(); flamme.liberer(); groupe.removeFromParent(); },
    pas(dt, s, e, ev, cam, soleil) {
      temps += dt; jour.value = soleil;
      if (!s || !s.vivant) { visible(null, null); flamme.eteindre(); moi = -1; return; }
      if (moi !== s.id) { moi = s.id; tArme = 9; yaw0 = s.yaw; pitch0 = s.pitch; arme = s.enMain; tTir = tLance = tCoup = 9; sorties = -1; }
      // ce qui vient d'arriver
      for (let k = 0; k < ev.length; k++) {
        const o = ev[k];
        if (o.type === 'tir' && o.tireur === s.id) { if (o.arme === 'couteau') { tCoup = 0; sens = -sens; } else { tTir = 0; const r = ARMES[o.arme].recul, a = s.vise ? 0.45 : 1; vz += r[0] * 34 * a; vp += r[1] * 34 * a; vl += (Math.sin(temps * 91) * 0.5) * r[1] * 30 * a; flamme.partir(o.arme); } }
        else if (o.type === 'atterrissage' && o.soldat === s.id) chute = Math.min(1, o.vitesse / 7);
        else if (o.type === 'rechargement' && o.soldat === s.id) total = s.recharge;
      }
      let n = 0; for (let k = 0; k < e.grenades.length; k++) { const g = e.grenades[k]; if (g.lanceur === s.id && g.num > n) n = g.num; }
      if (n > sorties) { if (sorties >= 0) { for (let k = 0; k < e.grenades.length; k++) if (e.grenades[k].num === n) lancee = e.grenades[k].genre; tLance = 0; } } if (n || sorties < 0) sorties = Math.max(n, sorties, 0);
      const ch = e.charge, occupe = ch.duree > 0 && (ch.desamorceur === s.id || ch.etat === 'portee' && ch.porteur === s.id);
      pose += ((occupe ? 1 : 0) - pose) * (1 - Math.exp(-dt * 9));
      const voulu: ObjetId | 'charge' = tLance < 0.42 && lancee ? lancee : pose > 0.5 && ch.etat === 'portee' ? 'charge' : s.enMain;
      if (voulu !== arme) { arme = voulu; tArme = tLance < 0.42 ? 9 : 0; total = 0; rz = rp = 0; }
      tArme += dt; tTir += dt; tLance += dt; tCoup += dt;
      if (s.recharge > total) total = s.recharge; if (s.recharge <= 0) total = 0;
      // suivi : ressorts du recul, balancement de la marche, retard sur le regard
      for (let r = Math.min(dt, 0.1); r > 0; r -= 0.008) { const h = Math.min(r, 0.008); vz += (-420 * rz - 30 * vz) * h; rz += vz * h; vp += (-330 * rp - 25 * vp) * h; rp += vp * h; vl += (-300 * rl - 22 * vl) * h; rl += vl * h; vdx += (-150 * decX - 15 * vdx) * h; decX += vdx * h; vdy += (-150 * decY - 15 * vdy) * h; decY += vdy * h; }
      const sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy), k8 = 1 - Math.exp(-dt * 8); allure += ((s.auSol ? Math.min(1, sp / 5.2) : 0) - allure) * k8; marche += sp * dt * 1.25; air += ((s.auSol ? 0 : 1) - air) * k8; chute *= Math.exp(-dt * 7);
      const lun = s.vise && s.enMain === 'precision'; vise += ((s.vise && s.recharge <= 0 ? 1 : 0) - vise) * (1 - Math.exp(-dt * 16));
      let dy = s.yaw - yaw0; dy -= Math.round(dy / 6.2831853) * 6.2831853; const dp = s.pitch - pitch0; yaw0 = s.yaw; pitch0 = s.pitch; const am = Math.exp(-dt * 9);
      // l'arme traîne derrière le regard, le dépasse un peu quand il s'arrête ; elle penche dans les pas de côté et recule au départ
      decX = Math.max(-0.07, Math.min(0.07, decX + dy * 0.1)); decY = Math.max(-0.06, Math.min(0.06, decY - dp * 0.1));
      { const c = Math.cos(s.yaw), q2 = Math.sin(s.yaw), k5 = 1 - Math.exp(-dt * 6), av = (s.vx * c + s.vy * q2) / 5, la = (s.vx * q2 - s.vy * c) / 5; pente += (la - pente) * k5; elan += (av - elan) * k5; }
      abaisse += ((allure > 0.86 && vise < 0.2 && tTir > 0.55 && s.recharge <= 0 ? 1 : 0) - abaisse) * (1 - Math.exp(-dt * (tTir < 0.55 ? 22 : 7)));
 acc = acc * am + (s.accroupi ? 1 : 0) * (1 - am);

      const P = arme === 'charge' ? ARMES.explosive : ARMES[arme], lg = P.epaule !== null, gren = arme === 'explosive' || arme === 'fumigene' || arme === 'aveuglante', hi = 1 - vise, et = Math.min(1, Math.max(0.46, cam.aspect / 2.0));
      const mb = allure * (0.35 + 0.65 * hi), bx = Math.cos(marche * 1.0) * 0.013 * mb, by = -Math.abs(Math.sin(marche)) * 0.014 * mb, souffle = Math.sin(temps * 1.55) * 0.0016 * (1 - allure) * (0.25 + hi);
      // repos à la hanche, puis épaulé
      let px = (lg ? 0.142 : 0.13) * (0.45 + 0.55 * et), py = lg ? -0.163 : -0.145, pz = lg ? -0.37 : -0.48, ax = lg ? 0.035 : 0.03, ay = lg ? 0.075 : 0.1, az = lg ? -0.05 : -0.04;
      if (arme === 'precision') { py -= 0.022; } if (arme === 'pm') pz -= 0.02;
      px = px * hi; py = py * hi - P.visee[0] * vise; pz = pz * hi - P.visee[1] * vise; ax *= hi; ay *= hi; az *= hi;
      if (gren) { px = 0.13 * et + 0.02; py = -0.095; pz = -0.37; ax = 0.12; ay = 0.5; az = -0.12; } if (arme === 'couteau') { px = 0.14 * et + 0.02; py = -0.13; pz = -0.36; ax = 0.25; ay = 0.62; az = 0.5; }
      px += bx + decX * hi * 0.7; py += by + souffle + decY * hi * 0.6 - chute * 0.05 + air * 0.02 - acc * 0.006 * hi; ay += decX * 1.5; ax += decY * 1.1 + air * 0.05 - chute * 0.12 + souffle * 2 + by * 1.3; az += decX * 2.2 + bx * 1.7 - pente * 0.07 * (0.3 + 0.7 * hi); ay += bx * 0.8; px -= pente * 0.008 * hi; pz += elan * 0.014 * hi;
      pz += rz; ax += rp * (1 - 0.35 * vise); py += rz * 0.12 * hi; az += rl * 0.6; ay += rl * 0.35;
      // pleine course : l'arme descend et se couche en travers, et revient en un dixième de seconde au premier coup
      const co = abaisse * hi * (gren || arme === 'couteau' ? 0.3 : 1); ax -= (lg ? 0.13 : 0.3) * co; ay += (lg ? 0.3 : 0.12) * co; az += (lg ? 0.16 : 0.1) * co; py -= (lg ? 0.02 : 0.03) * co; pz += 0.02 * co;
      // sortie de l'arme
      const so = 1 - doux(0, 0.42, tArme); py -= so * 0.2; ax -= so * 0.9; az += so * 0.35; pz += so * 0.05;
      // gestes : chargeur, culasse, pompe
      let gx = P.prise[0], gy = P.prise[1], gzz = P.prise[2], poing = P.gauche === 'poing', libre = P.gauche === 'libre', charX = 0, charY = 0, charZ = 0, charR = 0, cul = 0, tourne = 0, dgx = 0, dgy = 0, dgz = 0;
      if (P.course) { const c = P.course; cul = arme === 'pompe' ? c * palier(0.14, 0.3, 0.34, 0.52, tTir) : arme === 'precision' ? 0 : c * Math.max(0, 1 - Math.abs(tTir - 0.028) / 0.034); }
      if (arme === 'pompe') { gzz += cul; ax += 0.05 * palier(0.12, 0.3, 0.36, 0.55, tTir); }
      const verrou = arme === 'precision' ? tTir : 9;
      if (verrou < 1.3) { cul = P.course * palier(0.5, 0.66, 0.74, 0.92, verrou); tourne = palier(0.4, 0.5, 0.92, 1.02, verrou); const a = palier(0.3, 0.5, 1, 1.25, verrou); az += 0.14 * a; ax += 0.05 * a; py -= 0.012 * a; }
      if (total > 0) {
        const u = 1 - s.recharge / total, inc = palier(0, 0.14, 0.86, 1, u); az -= inc * (lg ? 0.62 : 0.35); ax += inc * (lg ? 0.2 : 0.3); ay += inc * 0.16; py += inc * (lg ? 0.055 : 0.06); px -= inc * 0.022; pz -= inc * 0.02;
        const secousse = Math.exp(-(((u - 0.63) / 0.02) ** 2)); py += secousse * 0.012; ax += secousse * 0.05;
        if (arme === 'pompe') {
          // une cartouche après l'autre
          const nb = Math.max(1, Math.round(total / 0.5)), c = (u * nb) % 1, w = palier(0.02, 0.12, 0.9, 0.98, u), va = 0.5 - 0.5 * Math.cos(c * Math.PI * 2); gx += (P.chargeur[0] - gx + 0.01) * w; gy += (-0.012 - va * 0.11 - gy) * w; gzz += (-0.07 - va * 0.05 - gzz) * w; poing = w > 0.5;
        } else {
          const prend = palier(0.06, 0.18, 0.68, 0.8, u), sort = palier(0.2, 0.34, 0.44, 0.62, u); gx += (P.chargeur[0] - gx) * prend; gy += (P.chargeur[1] + 0.05 - gy) * prend; gzz += (P.chargeur[2] - gzz) * prend;
          charY = -sort * 0.27; charZ = sort * (lg ? -0.03 : 0.07); charX = -sort * 0.06; charR = sort * (lg ? -0.35 : 0.2); dgx = charX; dgy = charY; dgz = charZ; poing = poing || prend > 0.5; libre = libre && prend < 0.02;
          if (lg) { const ar = palier(0.76, 0.85, 0.88, 0.94, u); cul = Math.max(cul, P.course * ar); az += ar * 0.3; } else cul = P.course * (1 - doux(0.8, 0.86, u)) * doux(0, 0.02, u);
        }
      }
      // couteau, lancer, pose de la charge
      if (tCoup < 0.5) { const a = palier(0, 0.07, 0.2, 0.5, tCoup), c = doux(0.02, 0.17, tCoup); px += sens * (0.16 - 0.36 * c) * a; py += (0.1 - 0.06 * c) * a; pz -= 0.16 * a; ay += sens * (-0.5 + 1.6 * c) * a; az += sens * -0.7 * a; ax -= 0.3 * c * a; }
      if (tLance < 0.42) { const arr = palier(0, 0.1, 0.12, 0.2, tLance), av = palier(0.1, 0.2, 0.28, 0.42, tLance); px += 0.03 * arr - 0.06 * av; py += 0.1 * arr + 0.06 * av; pz += 0.13 * arr - 0.24 * av; ax += 1.0 * arr - 0.7 * av; }
      if (arme === 'charge') { px = -0.02; py = -0.22 + Math.sin(temps * 9) * 0.002 - (1 - pose) * 0.3; pz = -0.46; ax = 0.62; ay = 0; az = 0; } else if (pose > 0.01) { py -= pose * 0.3; ax -= pose * 0.7; }
      matrice(px, py, pz, ax, ay, az, W);

      const M = armes[arme]; visible(arme, s.camp); M.matrix.copy(W); M.matrixWorldNeedsUpdate = true; if (gren && tLance < 0.42 && tLance > 0.17) M.visible = false;
      A.p[0].identity(); matrice(charX, charY, charZ, charR, 0, 0, A.p[1]); if (arme === 'precision' && tourne > 0) { matrice(0, 0.066, cul, 0, 0, tourne * 1.05, A.p[2]); A.p[2].multiply(T.makeTranslation(0, -0.066, 0)); } else A.p[2].makeTranslation(0, 0, cul);
      voyant.value = arme === 'carabine' ? 2.4 : 0; if (arme === 'charge') { A.p[1].identity(); voyant.value = Math.sin(temps * 20) > 0 ? 1.6 : 0.1; }
      // main droite, parfois sur le levier ; main gauche
      const lev = tourne > 0 ? Math.min(1, tourne * 1.4) : 0; T.makeTranslation(lev * 0.045, lev * 0.045, lev * (0.07 + cul)); G.copy(W).multiply(T); if (arme === 'charge') matrice(0.06 + Math.sin(temps * 11) * 0.008, -0.155 + Math.abs(Math.sin(temps * 7)) * 0.018, -0.42, -0.5, 0.2, 0.3, G); else if (pose > 0.01) { matrice(0.06 * pose, -0.17, -0.42, -0.4, 0.2, 0.3, T); v.setFromMatrixPosition(G).lerp(z.setFromMatrixPosition(T), pose); G.setPosition(v); }
      BR.p[0].copy(G); manche(BR.p[1], G, POIGNET_D, 0.27 * et + 0.05, -0.4, 0.06);
      const seul = libre && pose < 0.01; if (arme === 'charge' || pose > 0.5) { matrice(-0.1, -0.165 + Math.sin(temps * 5) * 0.006, -0.42, -0.5, -0.3, -0.3, T); poing = true; } else { T.makeTranslation(gx + dgx, gy + dgy, gzz + dgz); T.premultiply(W); }
      BR.p[2].copy(seul || poing ? cache : T); BR.p[3].copy(seul || !poing ? cache : T); if (seul) BR.p[4].copy(cache); else manche(BR.p[4], T, poing ? POIGNET_POING : POIGNET_COUPE, -0.24 * et - 0.04, -0.42, 0.02);
      bras[s.camp].geometry.setDrawRange(poing ? coupures[0] : 0, poing ? coupures[2] - coupures[0] : coupures[1]);
      if (lun && vise > 0.75) { bras[s.camp].visible = false; M.visible = false; }
      if (!M.visible && arme !== 'charge' && !gren) bras[s.camp].visible = false;

      // projection propre, puis bouche du canon dans la scène (ramenée dans le champ de la caméra)
      const portrait = cam.aspect < 1 ? 1.25 : 1, f = 1 / Math.tan(CHAMP * portrait / 2), pr = proj.value.elements; pr.fill(0); pr[0] = f / cam.aspect; pr[5] = f; pr[10] = -1.01; pr[11] = -1; pr[14] = -0.0201;
      g1.set(0, P.bouche[0], P.bouche[1]).applyMatrix4(W); eclat.value.copy(g1); force.value = tTir < 0.06 && M.visible ? (lg ? 3.2 : 1.1) * (1 - tTir / 0.06) : 0;
      flamme.pas(g1, W, tTir, M.visible, s.vise);
      const k = f / (1 / Math.tan(cam.fov * Math.PI / 360)); bouche.set(g1.x * k, g1.y * k, g1.z).applyMatrix4(cam.matrixWorld); g2.set(P.ejection[0], P.ejection[1], P.ejection[2]).applyMatrix4(W); ejection.set(g2.x * k, g2.y * k, g2.z).applyMatrix4(cam.matrixWorld);
    },
  };
}
