// Effets de mouvement (T49) : fumée de pneus et poussière des roues, pour toutes les voitures, en un seul maillage instancié
// (un draw call quand il y a des particules, aucun au repos) ; traces de gomme au sol (quads instanciés en tampon circulaire).
// Les particules vivent dans le vertex shader : le processeur n'écrit qu'à la naissance (tampon circulaire, un seul envoi).
import * as THREE from 'three';
import { surfaceAt } from '@shared/world';
import { hypot } from '@shared/maths';

export const PART_MAX = 144;
const PAIRE = [0.8, -0.8], SEULE = [0];
const MARKS = 320, PAS = 14;            // flottants par particule : départ (3), vitesse (3), naissance / durée / taille / graine (4), couleur et opacité (4)
/** Vent de la place (m/s, repère du rendu) : vers l'est comme les drapeaux ; la fumée dérive avec lui (le feuillage : saison.ts). */
export const VENT_XZ: [number, number] = [0.9, 0.25];
const FUMEE = [0.86, 0.86, 0.88], POUSSIERE = [0.82, 0.72, 0.56];   // linéaire : gomme brûlée blanche, poussière claire du dallage

export interface CarKin { x: number; y: number; h: number; vx: number; vy: number; fin?: boolean }   // fin : moto, deux roues dans l'axe, donc une seule trace
export interface Effects {
  /** Une voiture, quelle qu'elle soit (joueur, automatique, autre joueur), une fois par image : dérapage, freinage appuyé,
   *  démarrage en trombe et poussière hors chaussée sont déduits de son seul mouvement. */
  car(key: number, s: CarKin, dt: number, now: number, patine?: number): void;
  puff(x: number, y: number, now: number): void;
  update(now: number): void;
  /** Remise à zéro (banc de test chaud, T63) : toutes les particules éteintes, mouvements des voitures oubliés. */
  vider(): void;
  /** Pour les tests : particules en vie, dont poussière ; maillage dessiné ou non. */
  stats(now: number): { vivantes: number; poussiere: number; dessine: boolean; max: number; traces: number };
}

interface Suivi { x: number; y: number; evx: number; evy: number; av: number; acc: number; solT: number; terre: boolean; reste: number; mx: number; my: number }

export function buildEffects(scene: THREE.Scene): Effects {
  // Bouffée (64 px, densité dans l'alpha) : amas de lobes flous plutôt qu'un disque, pour un bord irrégulier
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 11; i++) {
    const a = rnd() * 6.283, d = i ? 6 + rnd() * 11 : 0, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d, r = i ? 9 + rnd() * 6 : 19;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${i ? 0.42 : 0.8})`); gr.addColorStop(0.55, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(cv);

  const data = new Float32Array(PART_MAX * PAS).fill(-1e6), buf = new THREE.InstancedInterleavedBuffer(data, PAS);
  buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aPos', new THREE.InterleavedBufferAttribute(buf, 3, 0)); geo.setAttribute('aVel', new THREE.InterleavedBufferAttribute(buf, 3, 3));
  geo.setAttribute('aVie', new THREE.InterleavedBufferAttribute(buf, 4, 6)); geo.setAttribute('aCol', new THREE.InterleavedBufferAttribute(buf, 4, 10));
  geo.instanceCount = PART_MAX;
  const uT = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT, uVent: { value: new THREE.Vector2(VENT_XZ[0], VENT_XZ[1]) }, map: { value: tex } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; uniform vec2 uVent;
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec4 aCol;
varying vec2 vUv; varying vec4 vCol;
void main() {
	float age = ( uT - aVie.x ) / aVie.y;
	if ( age < 0.0 || age >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); vUv = vec2( 0.0 ); vCol = vec4( 0.0 ); return; }
	float t = age * aVie.y, k = ( 1.0 - exp( - t * 2.4 ) ) / 2.4;                 // l'élan de départ s'amortit, puis le vent emporte
	vec3 c = aPos + vec3( aVel.x * k + uVent.x * ( t - k ), aVel.y * t, aVel.z * k + uVent.y * ( t - k ) );
	float taille = aVie.z * ( 0.5 + 1.9 * sqrt( age ) ), an = aVie.w * 6.283 + ( aVie.w - 0.5 ) * 1.4 * t;
	vec2 q = mat2( cos( an ), sin( an ), - sin( an ), cos( an ) ) * position.xy;
	vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xy += q * taille;
	gl_Position = projectionMatrix * mv;
	vUv = position.xy + 0.5;
	vCol = vec4( aCol.rgb * ( 0.84 + 0.36 * q.y ), aCol.a * smoothstep( 0.0, 0.12, age ) * pow( 1.0 - age, 1.3 ) );   // dessus éclairé
}`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
void main() {
	gl_FragColor = vec4( vCol.rgb, vCol.a * texture2D( map, vUv ).a );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  });
  const parts = new THREE.Mesh(geo, mat); parts.frustumCulled = false; parts.visible = false; parts.name = 't49-particules'; parts.renderOrder = 3; scene.add(parts);

  // Traces : petits rectangles sombres posés à plat, orientés selon le cap
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 0.24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17151a, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MARKS);
  marks.frustumCulled = false; marks.count = 0; scene.add(marks);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let pn = 0, mn = 0, epoch = NaN, fin = -1, sale = false;
  const suivis = new Map<number, Suivi>();
  const sec = (now: number) => { if (epoch !== epoch) epoch = now; return (now - epoch) / 1000; };

  /** Naissance d'une particule en (x, y) du jeu, à la hauteur z ; vitesse dans le même repère ; `c` : teinte linéaire. */
  const emit = (now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number, taille: number, c: number[], a: number) => {
    const o = (pn++ % PART_MAX) * PAS, t = sec(now);
    data[o] = x; data[o + 1] = z; data[o + 2] = -y; data[o + 3] = vx; data[o + 4] = vz; data[o + 5] = -vy;
    data[o + 6] = t; data[o + 7] = vie; data[o + 8] = taille; data[o + 9] = Math.random();
    data[o + 10] = c[0]; data[o + 11] = c[1]; data[o + 12] = c[2]; data[o + 13] = a;
    if (t + vie > fin) fin = t + vie; sale = true;
  };
  const trace = (x: number, y: number, h: number, sens = h, roue = 0) => {   // roues arrière selon le cap ; la gomme s'étire dans le sens du déplacement
    const cx = Math.cos(h), cy = Math.sin(h); q.setFromAxisAngle(up, sens);
    for (const side of roue ? SEULE : PAIRE) {   // roue : place de la seule roue qui marque, pour une moto
      const l = roue || -1.3; p.set(x + cx * l - cy * side, 0.035, -(y + cy * l + cx * side)); m4.compose(p, q, one);
      marks.setMatrixAt(mn % MARKS, m4); mn++;
    }
    marks.count = Math.min(mn, MARKS); marks.instanceMatrix.needsUpdate = true;
  };
  const melange = (k: number) => [FUMEE[0] + (POUSSIERE[0] - FUMEE[0]) * k, FUMEE[1] + (POUSSIERE[1] - FUMEE[1]) * k, FUMEE[2] + (POUSSIERE[2] - FUMEE[2]) * k];

  return {
    car(key, s, dt, now, pat = 0) {   // pat : roues arrière qui patinent sur place (0 à 1, shared/drift.ts)
      let k = suivis.get(key);
      if (!k) { k = { x: s.x, y: s.y, evx: 0, evy: 0, av: 0, acc: 0, solT: -1e9, terre: false, reste: 0, mx: 1e9, my: 1e9 }; suivis.set(key, k); return; }
      const saut = hypot(s.x - k.x, s.y - k.y) > 3;
      // La voiture conduite par un autre joueur arrive sans vitesse dans son état (main.ts la suit par sa position) : on la lit
      // alors sur son déplacement, lissé sur 0,1 s.
      let vx = s.vx, vy = s.vy;
      if (vx === 0 && vy === 0 && dt > 0 && !saut) { const m = Math.min(1, dt * 10); vx = k.evx += ((s.x - k.x) / dt - k.evx) * m; vy = k.evy += ((s.y - k.y) / dt - k.evy) * m; }
      else { k.evx = saut ? 0 : vx; k.evy = saut ? 0 : vy; }
      const ch = Math.cos(s.h), sh = Math.sin(s.h), vf = vx * ch + vy * sh, lat = Math.abs(-vx * sh + vy * ch), av = Math.abs(vf);
      const a = dt > 0 ? (av - k.av) / dt : 0;
      k.x = s.x; k.y = s.y; k.av = av;
      // voiture replacée (remplaçante, reprise, correction du réseau) ou vitesse imposée d'un coup : pas une accélération
      if (saut || dt <= 0 || Math.abs(a) > 70) { k.acc = 0; k.reste = 0; if (saut) k.solT = -1e9; return; }
      k.acc += (a - k.acc) * Math.min(1, dt * 12);
      if (av < 0.4 && lat < 1 && pat < 0.1) { k.reste = 0; return; }
      if (now - k.solT > 200 || now < k.solT) { k.solT = now; k.terre = surfaceAt(s.x, s.y) !== 'road'; }
      const derape = lat > 3.2 ? Math.min(1, lat / 9 + 0.3) : 0;                                           // glissement latéral (frein à main compris)
      const freine = k.acc < -13 && av > 4 ? Math.min(1, (-k.acc - 13) / 12 + 0.4) * Math.min(1, av / 12) : 0;   // roues bloquées
      const demarre = k.acc > 8 && av < 9 ? 1 - av / 9 : 0;                                                // patinage au départ
      const roule = k.terre && av > 6 ? Math.min(1, (av - 6) / 14) : 0;                                    // poussière soulevée hors chaussée
      const force = Math.max(pat, derape, freine * 0.75, demarre * 0.6, roule * 0.6);
      if (force <= 0) { k.reste = 0; return; }
      if ((derape > 0 || freine > 0.5) && hypot(s.x - k.mx, s.y - k.my) > 0.55) { k.mx = s.x; k.my = s.y; trace(s.x, s.y, s.h, Math.atan2(vy, vx), s.fin ? (derape > 0 ? -0.73 : 0.72) : 0); }
      k.reste += dt * (9 + 24 * force + 22 * pat);
      for (let n = 0; k.reste >= 1 && n < 2; n++) {
        k.reste -= 1;
        const side = s.fin ? 0 : pn % 2 ? 0.8 : -0.8, avant = freine > derape && freine > 0 && (s.fin || pn % 4 < 2) ? (s.fin ? 0.72 : 1.3) : s.fin ? -0.75 : -1.4, r1 = Math.random(), r2 = Math.random();
        const x = s.x + ch * avant - sh * side, y = s.y + sh * avant + ch * side;
        // sur le dallage, tout tire sur le beige ; sur la chaussée, fumée blanche (plus légère pour un simple démarrage)
        const sec0 = pat > 0.1 ? 0 : derape > 0 || freine > 0 ? (k.terre ? 0.7 : 0) : k.terre ? 1 : 0.15;
        const jet = pat > 0.1 ? -1.8 * pat : demarre > 0 && derape === 0 ? -2.2 * demarre : 0;                                      // projetée vers l'arrière par la roue
        emit(now, x, y, 0.22 + r1 * 0.12, vx * 0.16 + ch * jet + (r1 - 0.5) * 0.9, vy * 0.16 + sh * jet + (r2 - 0.5) * 0.9, 0.45 + r2 * 0.5 + force * 0.25 + 0.75 * pat,
          (derape === 0 && freine === 0 && demarre === 0 ? 0.9 : 1.2) * (1 + 0.8 * pat) + r1 * 0.7, 0.55 + force * 0.55 + r2 * 0.3, melange(sec0), (pat > 0.1 ? 0.6 + 0.25 * pat : derape > 0 ? 0.6 + 0.3 * derape : freine > 0 ? 0.62 : k.terre ? 0.64 : 0.42) * (0.8 + 0.2 * r2));
      }
      if (k.reste > 2) k.reste = 2;
    },
    // Petite bouffée au ras du sol (main qui claque le pavé) : une particule, brève
    puff(x, y, now) { emit(now, x, y, 0.1, 0, 0, 0.5, 0.32, 0.2, FUMEE, 0.5); },
    update(now) {
      const t = sec(now);
      if (t < uT.value - 0.5) { for (let o = 7; o < data.length; o += PAS) data[o] = 0; fin = -1; sale = true; }   // horloge revenue en arrière (tests) : tout s'éteint
      uT.value = t; parts.visible = t < fin;
      if (sale) { sale = false; buf.needsUpdate = true; }
    },
    vider() { for (let o = 7; o < data.length; o += PAS) data[o] = 0; fin = -1; sale = true; parts.visible = false; suivis.clear(); },
    stats(now) {
      const t = sec(now); let n = 0, d = 0;
      for (let o = 0; o < data.length; o += PAS) if (t >= data[o + 6] && t < data[o + 6] + data[o + 7]) { n++; if (data[o + 12] < 0.7) d++; }
      return { vivantes: n, poussiere: d, dessine: parts.visible && n > 0, max: PART_MAX, traces: marks.count };
    },
  };
}
