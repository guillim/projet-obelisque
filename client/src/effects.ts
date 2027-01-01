// Effets de mouvement (T49) : fumée de pneus et poussière des roues, pour toutes les voitures, en un seul maillage instancié
// (un draw call quand il y a des particules, aucun au repos) ; traces de gomme au sol (T244, B450 : rubans continus, un segment par
// instance, dans une réserve fixe de TRACES ; elles s'effacent avec l'âge, et les plus vieilles plus tôt quand la réserve se remplit).
// Les particules vivent dans le vertex shader : le processeur n'écrit qu'à la naissance (tampon circulaire, un seul envoi).
import * as THREE from 'three';
import { PENTE_GLSL, PENTE_U } from './decor/pente';
import { groundAt, surfaceAt } from '@shared/world';
import { hypot } from '@shared/maths';
import { LUM } from './personnages/materiaux';
import { NUAGE_PARS, NUAGE_U, nuageEnHaut } from './decor/nuages';
import { JOUR } from './soleil';

export const PART_MAX = 144;
/** Traces de gomme : segments en réserve, m entre deux points, demi-largeur (m), s de vie dont le fondu, places où la plus vieille
 *  s'efface avant d'être reprise, opacité sur la chaussée et sur les dalles claires (où le même noir se voit deux fois plus). */
export const TRACE = { n: 320, pas: 0.55, demi: 0.11, vie: 28, fondu: 16, reprise: 64, route: 0.5, dalles: 0.26 };
const PAS = 14;            // flottants par particule : départ (3), vitesse (3), naissance / durée / taille / graine (4), couleur et opacité (4)
/** Vent de la place (m/s, repère du rendu) : vers l'est comme les drapeaux ; la fumée dérive avec lui (le feuillage : saison.ts). */
export const VENT_XZ: [number, number] = [0.9, 0.25];
/** (T396, B110) Les teintes sont celles du plein jour : la lumière de la scène (soleil et ciel, à demi désaturés) les multiplie par sommet, à
 *  luminance 1 de jour. La nuit et à Noël la fumée des pneus n'est plus la seule chose claire de l'image. */
const PART_SOLEIL = 0.3, PART_CIEL = 0.6, luminance = (c: THREE.Color) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
export const LUMIERE_JOUR = PART_SOLEIL * JOUR.soleilI * luminance(new THREE.Color(JOUR.soleil)) + PART_CIEL * JOUR.hemiI * luminance(new THREE.Color(JOUR.ciel));
const FUMEE = [0.86, 0.86, 0.88], POUSSIERE = [0.82, 0.72, 0.56];   // linéaire : gomme brûlée blanche, poussière claire du dallage

export interface CarKin { x: number; y: number; h: number; vx: number; vy: number; fin?: boolean }   // fin : moto, deux roues dans l'axe, donc une seule trace
export interface Effects {
  /** Une voiture, quelle qu'elle soit (joueur, automatique, autre joueur), une fois par image : dérapage, freinage appuyé,
   *  démarrage en trombe et poussière hors chaussée sont déduits de son seul mouvement. */
  car(key: number, s: CarKin, dt: number, now: number, patine?: number): void;
  puff(x: number, y: number, now: number, z?: number): void;
  update(now: number): void;
  /** Remise à zéro (banc de test chaud, T63) : toutes les particules éteintes, mouvements des voitures oubliés. */
  vider(): void;
  /** Pour les tests : particules en vie, dont poussière ; maillage dessiné ou non. */
  stats(now: number): { vivantes: number; poussiere: number; dessine: boolean; max: number; traces: number };
}

interface Suivi { x: number; y: number; evx: number; evy: number; av: number; acc: number; solT: number; terre: boolean; reste: number;
  /** Trace en cours, par roue arrière : dernier point (x, y), normale de son dernier segment, hauteur du sol, numéro de ce segment ;
   *  opacité au dernier point, 0 : aucune ; place de la roue qui marque, choisie au départ du ruban (moto). */
  roues: { x: number; y: number; nx: number; ny: number; h: number; n: number }[]; gomme: number; avant: number }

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
    uniforms: { ...PENTE_U, uT, uVent: { value: new THREE.Vector2(VENT_XZ[0], VENT_XZ[1]) }, map: { value: tex }, uSun: LUM.uSun, uSky: LUM.uSky, ...NUAGE_U },
    transparent: true, depthWrite: false,
    vertexShader: `${PENTE_GLSL}${NUAGE_PARS}uniform float uT; uniform vec2 uVent; uniform vec3 uSun; uniform vec3 uSky;
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec4 aCol;
varying vec3 vUv; varying vec4 vCol;
void main() {
	float age = ( uT - aVie.x ) / aVie.y;
	if ( age < 0.0 || age >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); vUv = vec3( 0.0 ); vCol = vec4( 0.0 ); return; }
	float t = age * aVie.y, k = ( 1.0 - exp( - t * 2.4 ) ) / 2.4;                 // l'élan de départ s'amortit, puis le vent emporte
	vec3 c = aPos + vec3( aVel.x * k + uVent.x * ( t - k ), aVel.y * t, aVel.z * k + uVent.y * ( t - k ) );
	float taille = aVie.z * ( 0.5 + 1.9 * sqrt( age ) ), an = aVie.w * 6.283 + ( aVie.w - 0.5 ) * 1.4 * t;
	vec2 q = mat2( cos( an ), sin( an ), - sin( an ), cos( an ) ) * position.xy;
	vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xyz += PENTE_VUE( c.xz ); mv.xy += q * taille;
	gl_Position = projectionMatrix * mv;
	// hauteur au-dessus du sol de naissance, en parts de la hauteur où le bas de la bouffée fond : le sol ne la coupe plus d'un trait
	vUv = vec3( position.xy + 0.5, ( c.y - aPos.y + 0.2 + viewMatrix[ 1 ][ 1 ] * q.y * taille ) / ( 0.3 * taille ) );
	float nu = ${nuageEnHaut('c')}; vec3 lum = ( uSun * ${PART_SOLEIL.toFixed(2)} * nu + uSky * ${PART_CIEL.toFixed(2)} ) * ${(1 / LUMIERE_JOUR).toFixed(4)}; lum = mix( lum, vec3( dot( lum, vec3( 0.3, 0.59, 0.11 ) ) ), 0.5 );
	vCol = vec4( aCol.rgb * lum * ( 0.84 + 0.36 * q.y ), aCol.a * smoothstep( 0.0, 0.12, age ) * pow( 1.0 - age, 1.3 ) );   // dessus éclairé
}`,
    fragmentShader: `uniform sampler2D map; varying vec3 vUv; varying vec4 vCol;
void main() {
	gl_FragColor = vec4( vCol.rgb, vCol.a * texture2D( map, vUv.xy ).a * smoothstep( 0.0, 1.0, vUv.z ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  });
  const parts = new THREE.Mesh(geo, mat); parts.frustumCulled = false; parts.visible = false; parts.name = 't49-particules'; parts.renderOrder = 3; scene.add(parts);

  // Traces : un segment par instance, entre deux points d'une roue ; il part exactement des deux coins où finit le précédent (même point,
  // même normale), donc ni trou ni recouvrement plus sombre. aA, aB : point (x, z) et normale à chaque bout ; aC : hauteurs du sol,
  // opacités ; aD : naissance, numéro.
  const tr = new Float32Array(TRACE.n * 14), tb = new THREE.InstancedInterleavedBuffer(tr, 14); tb.setUsage(THREE.DynamicDrawUsage);
  const tg = new THREE.InstancedBufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -1, 0, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); tg.setIndex([0, 1, 2, 0, 2, 3]);
  tg.setAttribute('aA', new THREE.InterleavedBufferAttribute(tb, 4, 0)); tg.setAttribute('aB', new THREE.InterleavedBufferAttribute(tb, 4, 4));
  tg.setAttribute('aC', new THREE.InterleavedBufferAttribute(tb, 4, 8)); tg.setAttribute('aD', new THREE.InterleavedBufferAttribute(tb, 2, 12));
  tg.instanceCount = 0;
  const uTete = { value: 0 }, gommeMat = new THREE.MeshBasicMaterial({ color: 0x17151a, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2 });
  gommeMat.name = 't244-gomme';
  gommeMat.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.uniforms.uTete = uTete;
    sh.vertexShader = 'uniform float uT; uniform float uTete;\nattribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec2 aD;\nvarying vec2 vGomme;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec4 bout = position.x < 0.5 ? aA : aB; vec2 sol = position.x < 0.5 ? aC.xz : aC.yw;
	vec3 transformed = vec3( bout.x + bout.z * position.z * ${TRACE.demi}, sol.x + 0.03, bout.y + bout.w * position.z * ${TRACE.demi} );
	vGomme = vec2( sol.y * clamp( ( ${TRACE.vie.toFixed(1)} - uT + aD.x ) * ${(1 / TRACE.fondu).toFixed(4)}, 0.0, 1.0 ) * clamp( ( ${TRACE.n.toFixed(1)} - uTete + aD.y ) * ${(1 / TRACE.reprise).toFixed(4)}, 0.0, 1.0 ), position.z );`);
    sh.fragmentShader = 'varying vec2 vGomme;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vGomme.x * ( 1.0 - smoothstep( 0.55, 1.0, abs( vGomme.y ) ) );'); };
  gommeMat.customProgramCacheKey = () => 'gomme';
  const marks = new THREE.Mesh(tg, gommeMat); marks.name = 't244-traces'; marks.frustumCulled = false; scene.add(marks);
  let pn = 0, mn = 0, epoch = NaN, fin = -1, sale = false, finT = -1;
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
  /** Une trace qui s'interrompt (choc, bordure, roue qui pivote) : le bout de son dernier segment passe à zéro, elle ne finit pas d'un trait. */
  const coupeRoue = (r: Suivi['roues'][0]) => { const o = (r.n % TRACE.n) * 14; if (r.n >= 0 && tr[o + 13] === r.n) { tr[o + 11] = 0; tb.needsUpdate = true; } r.n = -1; r.nx = r.ny = 0; };
  /** La gomme suit les roues arrière (`avant` : place de la seule roue qui marque, pour une moto) ; `a` : son opacité ici, 0 pour finir. */
  const trace = (k: Suivi, x: number, y: number, ch: number, sh: number, avant: number, a: number, now: number) => {
    const t = sec(now), n = avant ? 1 : 2, l = avant || -1.3;
    let loin = false;
    for (let i = 0; i < n; i++) { const c = avant ? 0 : i ? -0.8 : 0.8, r = k.roues[i], d = hypot(x + ch * l - sh * c - r.x, y + sh * l + ch * c - r.y); if (d > TRACE.pas) loin = true; }
    // un nouveau départ : on retient seulement où sont les roues
    const neuf = k.gomme <= 0; if (!neuf && !loin) return;
    for (let i = 0; i < n; i++) {
      const c = avant ? 0 : i ? -0.8 : 0.8, r = k.roues[i], px = x + ch * l - sh * c, py = y + sh * l + ch * c, h = groundAt(px, py), dx = px - r.x, dy = py - r.y, d = hypot(dx, dy);
      if (neuf || d < 0.05) { coupeRoue(r); r.x = px; r.y = py; r.h = h; continue; }
      const nx = -dy / d, ny = dx / d;
      // une marche du sol (bordure) coupe la trace
      if (Math.abs(h - r.h) < 0.02) {
        const o = (mn % TRACE.n) * 14, p = r.nx || r.ny ? r : null;
        tr[o] = r.x; tr[o + 1] = -r.y; tr[o + 2] = p ? p.nx : nx; tr[o + 3] = -(p ? p.ny : ny); tr[o + 4] = px; tr[o + 5] = -py; tr[o + 6] = nx; tr[o + 7] = -ny;
        tr[o + 8] = r.h; tr[o + 9] = h; tr[o + 10] = p ? k.gomme : 0; tr[o + 11] = a; tr[o + 12] = t; tr[o + 13] = r.n = mn++;
        tb.needsUpdate = true; finT = t + TRACE.vie; r.nx = nx; r.ny = ny;
      } else coupeRoue(r);
      r.x = px; r.y = py; r.h = h;
    }
    k.gomme = a > 0 ? a : 0; if (neuf) k.gomme = a; uTete.value = mn;
  };
  const melange = (k: number) => [FUMEE[0] + (POUSSIERE[0] - FUMEE[0]) * k, FUMEE[1] + (POUSSIERE[1] - FUMEE[1]) * k, FUMEE[2] + (POUSSIERE[2] - FUMEE[2]) * k];

  /** Arrêt net, choc ou voiture replacée : les deux traces finissent là, en fondu. */
  const coupe = (k: Suivi) => { if (k.gomme > 0) for (let i = 0; i < 2; i++) coupeRoue(k.roues[i]); k.gomme = 0; };
  const oublie = (k: Suivi) => { k.gomme = 0; k.roues[0].n = k.roues[1].n = -1; };

  return {
    car(key, s, dt, now, pat = 0) {   // pat : roues arrière qui patinent sur place (0 à 1, shared/drift.ts)
      let k = suivis.get(key);
      if (!k) { k = { x: s.x, y: s.y, evx: 0, evy: 0, av: 0, acc: 0, solT: -1e9, terre: false, reste: 0, roues: [{ x: 0, y: 0, nx: 0, ny: 0, h: 0, n: -1 }, { x: 0, y: 0, nx: 0, ny: 0, h: 0, n: -1 }], gomme: 0, avant: 0 }; suivis.set(key, k); return; }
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
      if (saut || dt <= 0 || Math.abs(a) > 70) { k.acc = 0; k.reste = 0; coupe(k); if (saut) k.solT = -1e9; return; }
      k.acc += (a - k.acc) * Math.min(1, dt * 12);
      if (av < 0.4 && lat < 1 && pat < 0.1) { k.reste = 0; coupe(k); return; }
      if (now - k.solT > 200 || now < k.solT) { k.solT = now; k.terre = surfaceAt(s.x, s.y) !== 'road'; }
      const derape = lat > 3.2 ? Math.min(1, lat / 9 + 0.3) : 0;                                           // glissement latéral (frein à main compris)
      const freine = k.acc < -13 && av > 4 ? Math.min(1, (-k.acc - 13) / 12 + 0.4) * Math.min(1, av / 12) : 0;   // roues bloquées
      const demarre = k.acc > 8 && av < 9 ? 1 - av / 9 : 0;                                                // patinage au départ
      const roule = k.terre && av > 6 ? Math.min(1, (av - 6) / 14) : 0;                                    // poussière soulevée hors chaussée
      const force = Math.max(pat, derape, freine * 0.75, demarre * 0.6, roule * 0.6);
      // la gomme : naît, suit et finit en fondu avec la glissade ou le freinage appuyé
      const marque = derape > 0 || freine > 0.5 ? Math.max(derape, freine) * (k.terre ? TRACE.dalles : TRACE.route) : 0;
      // moto : la roue avant marque au freinage, la roue arrière en glissade. Un ruban garde sa roue jusqu'au bout (sinon il ferait un
      // crochet d'un essieu à l'autre) ; un freinage qui part en glissade finit le sien, puis la roue arrière commence un ruban neuf.
      if (k.gomme <= 0) k.avant = s.fin ? (derape > 0 ? -0.73 : 0.72) : 0;
      if (marque > 0 || k.gomme > 0) trace(k, s.x, s.y, ch, sh, k.avant, k.avant > 0 && derape > 0 ? 0 : marque, now);
      if (force <= 0) { k.reste = 0; return; }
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
    puff(x, y, now, z = 0) { emit(now, x, y, z + 0.1, 0, 0, 0.5, 0.32, 0.2, FUMEE, 0.5); },
    update(now) {
      const t = sec(now);
      if (t < uT.value - 0.5) { for (let o = 7; o < data.length; o += PAS) data[o] = 0; fin = finT = -1; mn = uTete.value = 0; sale = true; suivis.forEach(oublie); }   // horloge revenue en arrière (tests) : tout s'éteint
      uT.value = t; parts.visible = t < fin; tg.instanceCount = t < finT ? Math.min(mn, TRACE.n) : 0;
      if (sale) { sale = false; buf.needsUpdate = true; }
    },
    vider() { for (let o = 7; o < data.length; o += PAS) data[o] = 0; fin = finT = -1; mn = uTete.value = 0; sale = true; parts.visible = false; tg.instanceCount = 0; suivis.clear(); },
    stats(now) {
      const t = sec(now); let n = 0, d = 0;
      for (let o = 0; o < data.length; o += PAS) if (t >= data[o + 6] && t < data[o + 6] + data[o + 7]) { n++; if (data[o + 12] < 0.7) d++; }
      return { vivantes: n, poussiere: d, dessine: parts.visible && n > 0, max: PART_MAX, traces: tg.instanceCount };
    },
  };
}
