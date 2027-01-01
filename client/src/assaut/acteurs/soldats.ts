// Les soldats de l'Assaut (T1434) : une géométrie par camp et par niveau de détail, dessinée en instances ; les os dans une petite texture.
// Une ligne de texture, une place d'objet et une case d'ombre par soldat : le rang de `EtatPartie.soldats` sert partout.
import * as THREE from 'three';
import { mondeAssaut, rayon, support } from '@shared/assaut/collision';
import type { Camp, EtatPartie, Evenement, ObjetId, Soldat } from '@shared/assaut/types';
import { ARMES } from './armes';
import { coudre, NOS } from './corps';
import { MATIERE, SOLEIL, SOMMET, SORTIE, uniformes } from './lumiere';
import type { Objets } from './objets';
import { Pose } from './pose';

/** Soldats au plus (deux équipes de quatre, avec une marge). */
export const MAX = 10;
/** Distance (m, ramenée au champ de 60°) où le corps s'allège, et où il reprend ses détails. */
const LOIN = 15, PRES = 13;
/** Corps détaillés à la fois : au-delà, celui qui s'approche attend son tour ; aucun corps déjà détaillé n'est dégradé. */
const DETAILLES = 4;
/** Niveau suivant : vrai = éloigné. La marge de 2 m évite tout battement. */
export const eloigne = (avant: boolean, d: number): boolean => avant ? d > PRES : d > LOIN;
/** Lecture des os d'un sommet, commune au corps et à son ombre. */
export const OS_GLSL = /* glsl */`
attribute vec4 aOs; attribute vec4 aSoldat; uniform sampler2D uOs;
mat4 os( float b ) { int x = int( b + 0.5 ) * 3, y = int( aSoldat.x + 0.5 ); vec4 a = texelFetch( uOs, ivec2( x, y ), 0 ), c = texelFetch( uOs, ivec2( x + 1, y ), 0 ), d = texelFetch( uOs, ivec2( x + 2, y ), 0 ); return transpose( mat4( a, c, d, vec4( 0.0, 0.0, 0.0, 1.0 ) ) ); }
mat4 peau() { float w = aOs.z / 255.0; mat4 m = os( aOs.x ) * w; if ( w < 0.999 ) m += os( aOs.y ) * ( 1.0 - w ); return m; }`;
interface Lot { g: THREE.InstancedBufferGeometry; a: THREE.InstancedBufferAttribute; mesh: THREE.Mesh; tri: number }
/** Arme lâchée par un mort : vol court, puis à plat. */
interface Lache { oui: boolean; posee: boolean; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; fin: THREE.Quaternion; t: number }

export interface Soldats {
  groupe: THREE.Group; poses: readonly Pose[]; uOs: { value: THREE.DataTexture }; jour: Float32Array; vus: Uint8Array; loins: readonly THREE.InstancedBufferGeometry[];
  /** Lueur de la flamme la plus récente (scène), force en w. */
  lueur: THREE.Vector4;
  pas(dt: number, e: EtatPartie, ev: readonly Evenement[], moi: number, cam: THREE.PerspectiveCamera): void;
  /** Bouche et fenêtre d'éjection de l'arme d'un soldat, dans la scène. */
  point(i: number, quoi: 'bouche' | 'ejection', out: THREE.Vector3): THREE.Vector3;
  tout(oui: boolean): void; vider(): void; liberer(): void;
}
export function creerSoldats(objets: Objets): Soldats {
  const groupe = new THREE.Group(), monde = mondeAssaut(), L = NOS * 3, data = new Float32Array(L * MAX * 4), tex = new THREE.DataTexture(data, L, MAX, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const uOs = { value: tex }, lueur = new THREE.Vector4(), uLueur = { value: lueur };
  const mat = (loin: boolean) => new THREE.ShaderMaterial({ fog: true, defines: loin ? { LOIN: '' } : {}, uniforms: uniformes({ uOs, uLueur }), vertexShader: /* glsl */`
${SOMMET}
${OS_GLSL}
varying float vCoup;
#include <fog_pars_vertex>
void main() { mat4 m = peau(); vec4 w = m * vec4( position, 1.0 ); habiller( w.xyz, mat3( m ) * normal, aSoldat.y ); vCoup = aSoldat.z; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
}`, fragmentShader: /* glsl */`
${MATIERE}
uniform vec4 uLueur; varying float vCoup;
#include <fog_pars_fragment>
void main() { vec3 l = uLueur.xyz - vMonde; float q = dot( l, l ), e = uLueur.w * ( 0.35 + 0.65 * max( 0.0, dot( normalize( vNorm ), l * inversesqrt( q + 1e-4 ) ) ) ) / ( 0.5 + q * 5.0 ); vec3 c = matiere( vec3( 1.0, 0.62, 0.28 ) * e ); gl_FragColor = vec4( c + vCoup * vec3( 0.03, 0.008, 0.005 ), 1.0 );
	${SORTIE}
}` });
  const mats = [mat(false), mat(true)], lots: Lot[] = [];
  for (const camp of ['attaque', 'defense'] as const) for (const fin of [true, false]) {
    const s = coudre(camp, fin), g = new THREE.InstancedBufferGeometry(); g.index = s.index; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSoldat', a); g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, mats[fin ? 0 : 1]); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; groupe.add(mesh); lots.push({ g, a, mesh, tri: s.index!.count / 3 });
  }
  const poses = Array.from({ length: MAX }, () => new Pose()), jour = new Float32Array(MAX).fill(1), jourVu = new Float32Array(MAX).fill(1), vus = new Uint8Array(MAX), loin = new Uint8Array(MAX).fill(1), coup = new Float32Array(MAX), vivait = new Uint8Array(MAX).fill(1), camps: (Camp | '')[] = Array(MAX).fill('');
  const laches: Lache[] = Array.from({ length: MAX }, () => ({ oui: false, posee: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), fin: new THREE.Quaternion(), t: 0 }));
  const ecran = new THREE.Matrix4(), champ = new THREE.Frustum(), boule = new THREE.Sphere(new THREE.Vector3(), 1.35), o = { x: 0, y: 0, z: 0 }, un = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'); let image = 0, dernier = 0, fins = 0;
  const trouver = (e: EtatPartie, id: number): Soldat | null => { const s = e.soldats[id]; return s && s.id === id ? s : null; };

  function mourir(i: number, s: Soldat, e: EtatPartie, tueur: number | null): void {
    const p = poses[i], t = tueur === null ? null : trouver(e, tueur); let dx = s.vx, dy = s.vy; if (t && t !== s) { dx = s.x - t.x; dy = s.y - t.y; } const n = Math.sqrt(dx * dx + dy * dy) || 1; dx /= n; dy /= n; const c = Math.cos(s.yaw), q = Math.sin(s.yaw);
    p.tomber(dx * c + dy * q, dx * q - dy * c, i + e.manche * 3);
    const l = laches[i]; l.oui = s.enMain !== 'couteau' && p.armeVue; l.posee = false; l.t = 0; p.arme.decompose(l.p, l.q, v); E.setFromQuaternion(l.q); E.set(0, E.y + 0.5, (i % 2 ? 1 : -1) * Math.PI / 2); l.fin.setFromEuler(E); l.v.set(s.vx * 0.5 + dx * 0.9, 0.5, -s.vy * 0.5 - dy * 0.9);
  }
  function tomber(l: Lache, dt: number, m: THREE.Matrix4): void {
    if (!l.posee) { l.t += dt; l.v.y -= 14 * dt; l.p.addScaledVector(l.v, dt); const k = support(monde, l.p.x, -l.p.z, l.p.y + 0.4), sol = (k < 0 ? 0 : monde.boites[k].z1) + 0.035; if (l.t > 0.05) l.q.slerp(l.fin, 1 - Math.exp(-dt * 9)); if (l.p.y <= sol) { l.p.y = sol; l.v.multiplyScalar(0); l.q.slerp(l.fin, 1 - Math.exp(-dt * 16)); if (l.t > 1.4) { l.posee = true; l.q.copy(l.fin); } } }
    m.compose(l.p, l.q, un);
  }

  return {
    groupe, poses, uOs, jour: jourVu, vus, lueur, loins: [lots[1].g, lots[3].g],
    pas(dt, e, ev, moi, cam) {
      image++; lueur.w *= Math.exp(-dt * 45); ecran.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); champ.setFromProjectionMatrix(ecran); const zoom = Math.tan(cam.fov * Math.PI / 360) * 1.732, cx = cam.matrixWorld.elements[12], cy = cam.matrixWorld.elements[13], cz = cam.matrixWorld.elements[14];
      for (let k = 0; k < ev.length; k++) {
        const a = ev[k];
        if (a.type === 'tir') { if (a.tireur < MAX) { if (a.arme === 'couteau') poses[a.tireur].couper(); else poses[a.tireur].tirer(ARMES[a.arme].recul[0]); } }
        else if (a.type === 'touche') { const s = trouver(e, a.cible), t = trouver(e, a.tireur); if (s && a.cible < MAX) { let dx = 1, dy = 0; if (t && t !== s) { dx = s.x - t.x; dy = s.y - t.y; } const n = Math.sqrt(dx * dx + dy * dy) || 1, c = Math.cos(s.yaw), q = Math.sin(s.yaw); poses[a.cible].encaisser(-(dx * c + dy * q) / n, (dx * q - dy * c) / n, a.zone === 'tete' ? 1.2 : 0.8); coup[a.cible] = 1; } }
        else if (a.type === 'mort') { const s = trouver(e, a.victime); if (s && a.victime < MAX && !poses[a.victime].morte) { mourir(a.victime, s, e, a.tueur); vivait[a.victime] = 0; } }
      }
      let n = dernier; for (let k = 0; k < e.grenades.length; k++) { const g = e.grenades[k]; if (g.num > dernier) { if (g.lanceur < MAX) poses[g.lanceur].lancer(); if (g.num > n) n = g.num; } } dernier = n;
      for (let k = 0; k < 4; k++) lots[k].g.instanceCount = 0;
      const nb = Math.min(MAX, e.soldats.length), ch = e.charge;
      for (let i = nb; i < MAX; i++) { vus[i] = 0; if (!loin[i]) { loin[i] = 1; fins--; } objets.poser(i, null); }
      for (let i = 0; i < nb; i++) {
        const s = e.soldats[i], p = poses[i], l = laches[i];
        if (camps[i] !== s.camp) { camps[i] = s.camp; p.neuf = true; }
        if (s.vivant && (!vivait[i] || p.morte)) { p.renaitre(); l.oui = false; } if (!s.vivant && !p.morte) mourir(i, s, e, null); vivait[i] = s.vivant ? 1 : 0;
        // téléportation (début de manche) : les appuis repartent de zéro
        v.setFromMatrixPosition(p.racine); const tx = v.x - s.x, ty = v.z + s.y; if (tx * tx + ty * ty > 4) p.neuf = true;
        p.calculer(dt, s, ch.duree > 0 && (ch.desamorceur === i || ch.etat === 'portee' && ch.porteur === i)); p.ecrire(data, i * L * 4);
        if ((image + i) % 6 === 0 || image < 2) { o.x = s.x; o.y = s.y; o.z = s.z + (s.vivant ? 1.2 : 0.35); jour[i] = rayon(monde, o, SOLEIL, 70, undefined, false) < 0 ? 1 : 0; if (image < 2) jourVu[i] = jour[i]; }
        jourVu[i] += (jour[i] - jourVu[i]) * (1 - Math.exp(-dt * 9)); coup[i] *= Math.exp(-dt * 14);
        const dx = s.x - cx, dy = s.z + 1 - cy, dz = -s.y - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * zoom; if (eloigne(loin[i] === 1, d)) { if (!loin[i]) fins--; loin[i] = 1; } else if (loin[i] && fins < DETAILLES) { loin[i] = 0; fins++; }
        boule.center.set(s.x, s.z + 0.95, -s.y); boule.radius = s.vivant ? 1.35 : 2.2; const cache = i === moi && s.vivant; vus[i] = d / zoom < 45 ? 1 : 0;
        const arme: ObjetId | null = s.vivant ? p.armeVue ? s.enMain : null : l.oui ? s.enMain : null, voir = champ.intersectsSphere(boule);
        objets.soleil[i] = jourVu[i]; objets.poser(i, cache || !arme ? null : arme); if (!s.vivant) { if (l.oui) tomber(l, dt, objets.M[i]); } else objets.M[i].copy(p.arme);
        if (cache || !voir) continue;
        const q = lots[(s.camp === 'attaque' ? 0 : 2) + loin[i]], k = q.g.instanceCount++ * 4, A = q.a.array; A[k] = i; A[k + 1] = jourVu[i]; A[k + 2] = coup[i]; A[k + 3] = 0;
      }
      for (let k = 0; k < 4; k++) { const q = lots[k]; q.mesh.visible = q.g.instanceCount > 0; if (q.mesh.visible) q.a.needsUpdate = true; } tex.needsUpdate = true;
    },
    point(i, quoi, out) { const s = camps[i] ? poses[i] : poses[0], P = ARMES[s.objet][quoi]; if (quoi === 'bouche') out.set(0, P[0], P[1]); else out.set(P[0], P[1], P[2] as number); return out.applyMatrix4(s.arme); },
    tout(oui) { for (let k = 0; k < 4; k++) { lots[k].mesh.visible = oui; lots[k].g.instanceCount = oui ? 1 : 0; } },
    vider() { for (let i = 0; i < MAX; i++) { poses[i].renaitre(); laches[i].oui = false; coup[i] = 0; } lueur.w = 0; },
    liberer() { for (const q of lots) q.g.dispose(); mats[0].dispose(); mats[1].dispose(); tex.dispose(); },
  };
}
