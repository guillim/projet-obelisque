// Les deux porteurs de drapeau du Grand Prix (T759), chacun sur sa marche derrière la barrière : le vert du départ à gauche, le
// damier de l'arrivée à droite, tous deux avant la ligne, là où la grille et les arrivants les voient. Un maillage à eux deux, un appel de dessin. L'agitation est faite par la carte graphique : deux
// matrices par porteur (le bras autour de l'épaule, la hampe autour de la main que le bras emporte : elle ne peut pas la quitter) et la
// direction du tissu, intégrée le long de sa longueur depuis la hampe (il ondule sans s'étirer). Par pas de course, quelques sinus.
import * as THREE from 'three';
import { SLAB_H } from '@shared/world';
import { geometriesFoule } from '../personnages/foule';
import { aoSol } from '../contact';
import { PEND, poser, PORTEURS, Tas, type Geste, type V } from './gp-public';

/** La marche (m), son demi-côté ; le drapeau : cases en long et en haut, côté d'une case ; la hampe au-dessus de la main. */
export const MARCHE = 0.8;
const DEMI_MARCHE = 0.42, CASES_L = 8, CASES_H = 6, CASE = 0.2, HAMPE = 1.7;
/** Le bras droit levé haut, le drapeau au bout. */
const BRANDIT: Geste = [PEND, [[0.3, 0.88, 0.3], [0.25, 0.96, 0.05]]];
/** Le gilet orange des commissaires de piste. */
const GILET = 0xf07818;

/** L'agitation : cadence (rad/s), balayage de l'épaule puis du poignet (rad), penché d'avant en arrière qui en fait un huit, mise en
 *  route (s) ; et l'ondulation du tissu (rad/s). */
const CADENCE = 4.3, EPAULE = 0.34, POIGNET = 0.5, HUIT = 0.16, REPRISE = 0.6, ONDE = 6.5;
/** Direction du tissu à `u` m de la hampe (rad, 0 : dans le sens de la course, π/2 : vers la piste) ; `v` m sous le bout de la hampe, `a`
 *  l'agitation (0 à 1), `p` la phase du balayage, `o` celle de l'ondulation. Le tissu traîne derrière la hampe, son bout en retard. */
export const DIRECTION = 'mix( 1.15, -1.3 * cos( p - 1.3 * u ), a ) + ( 0.45 + 0.2 * a ) * min( 1.0, u * 2.0 ) * sin( 4.2 * u + 1.2 * v - o )';

export interface Drapeaux {
  maille: THREE.Mesh; agiter(dt: number, vert: boolean, damier: boolean): void; /** Remet les deux au repos, d'un coup (monde caché). */ reposer(): void;
  /** Ce que lit la carte graphique, par porteur : bras, hampe et tissu (agitation, phase du balayage, phase de l'onde). */
  bras: THREE.Matrix4[]; hampe: THREE.Matrix4[]; tissu: THREE.Vector3[];
  /** L'épaule et la main de chacun, au repos, dans le repère du maillage. */ epaules: THREE.Vector3[]; mains: THREE.Vector3[];
}

/** Les deux porteurs, cachés et au repos. */
export function drapeauxGp(corps = geometriesFoule()): Drapeaux {
  const t = new Tas(), marque: number[] = [], o = new THREE.Vector3(PORTEURS[0].x, 0, -PORTEURS[0].y), epaules: THREE.Vector3[] = [], mains: THREE.Vector3[] = [];
  PORTEURS.forEach((s, qui) => {
    const g = corps[s.corps][1], q = poser(g, s.corps, BRANDIT), ch = Math.cos(s.h), sh = Math.sin(s.h);
    const monde = (p: THREE.Vector3) => new THREE.Vector3(s.x + p.x * ch + p.z * sh, SLAB_H + MARCHE + p.y, -s.y - p.x * sh + p.z * ch).sub(o);
    epaules.push(monde(q.epaule)); mains.push(monde(q.main));
    t.personne(s, g, q, 1, GILET, MARCHE); for (const w of q.bras) marque.push(w, qui * 4, 0, 0);
    /** Une face de quatre sommets ; `genre` : 0 fixe, 1 la hampe, 2 le tissu, dont `uv` donne la place de chaque sommet. */
    const face = (p: V[], n: V, genre: number, uv?: [number, number][]): void => {
      const de = t.pos.length / 3; p.forEach((v, i) => { t.sommet(s, v[0], v[1], v[2], n[0], n[1], n[2]); marque.push(0, qui * 4 + genre, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0); });
      t.idx.push(de, de + 1, de + 2, de, de + 2, de + 3);
    };
    // la marche : le dessus et ses quatre côtés
    const m = DEMI_MARCHE, y = MARCHE; t.c.setHex(0xe6e6e0); face([[-m, y, m], [m, y, m], [m, y, -m], [-m, y, -m]], [0, 1, 0], 0); t.c.setHex(0x1b1c20);
    for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) face([[(x - z) * m, 0, (z + x) * m], [(x + z) * m, 0, (z - x) * m], [(x + z) * m, y, (z - x) * m], [(x - z) * m, y, (z + x) * m]], [x, 0, z], 0);
    // la hampe, tenue par la main droite et penchée vers la piste
    const [mx, my, mz] = [q.main.x, q.main.y + MARCHE, q.main.z], hampe = (d: number): V => [mx + 0.2 * d, my + 0.98 * d, mz], e = 0.018, bas = hampe(-0.2), bout = hampe(HAMPE);
    t.c.setHex(0xc9b48a); for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const b = (p: V, w: number): V => [p[0] + (x + w * z) * e, p[1], p[2] + (z - w * x) * e]; face([b(bas, -1), b(bas, 1), b(bout, 1), b(bout, -1)], [x, 0, z], 1); }
    // le tissu, ses deux faces : chaque sommet est posé sur la hampe, à sa hauteur ; le shader le mène à `u` m de là. L'envers a sa
    // normale vers le bas : seul son signe compte
    const tissu = (p: [number, number][], sens: number): void => face(p.map(([, v]) => hampe(HAMPE - v)), [0, sens, 0], 2, p);
    for (let i = 0; i < CASES_L; i++) for (let k = 0; k < CASES_H; k++) {
      const u = i * CASE, v = k * CASE, a: [number, number] = [u, v], b: [number, number] = [u + CASE, v], c: [number, number] = [u + CASE, v + CASE], d: [number, number] = [u, v + CASE];
      t.c.setHex(!s.damier ? 0x18b858 : (i + k) % 2 ? 0x15161a : 0xf4f4f0); tissu([a, d, c, b], 1); tissu([b, c, d, a], -1);
    }
  });
  const geo = t.geometrie(); geo.translate(-o.x, 0, -o.z); geo.setAttribute('aDrapeau', new THREE.Float32BufferAttribute(marque, 4));
  // la boîte de tri ne sait rien du shader : le tissu déployé et le balayage, en plus
  geo.computeBoundingSphere(); geo.boundingSphere!.radius += CASES_L * CASE + HAMPE;

  // Le repère du tissu, par porteur : vers la piste, dans le sens de la course, le long de la hampe
  const haut = PORTEURS.map(s => new THREE.Vector3(0.2 * Math.cos(s.h), 0.98, -0.2 * Math.sin(s.h)).normalize());
  const sens = PORTEURS.map((s, i) => { const v = new THREE.Vector3(Math.cos(s.cap), 0, -Math.sin(s.cap)); return v.addScaledVector(haut[i], -v.dot(haut[i])).normalize(); });
  const vers = PORTEURS.map((s, i) => new THREE.Vector3().crossVectors(sens[i], haut[i]).multiplyScalar(s.cote));
  const axe = PORTEURS.map((_, i) => new THREE.Vector3().crossVectors(haut[i], vers[i]));
  const bras = PORTEURS.map(() => new THREE.Matrix4()), hampe = PORTEURS.map(() => new THREE.Matrix4()), tissu = PORTEURS.map(() => new THREE.Vector3());
  const U = { uBras: { value: bras }, uHampe: { value: hampe }, uTissu: { value: tissu }, uRepere: { value: PORTEURS.map((_, i) => new THREE.Matrix3().set(vers[i].x, sens[i].x, haut[i].x, vers[i].y, sens[i].y, haut[i].y, vers[i].z, sens[i].z, haut[i].z)) } };

  const mat = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true })), avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey(); mat.name = 'gp-drapeaux';
  // jamais entre la caméra et le joueur au point de le cacher : pas de variante tramée, donc pas de second programme (devant.ts)
  mat.userData.devant = false;
  mat.onBeforeCompile = (sh, r) => { avant.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
	attribute vec4 aDrapeau; uniform mat4 uBras[ 2 ], uHampe[ 2 ]; uniform vec3 uTissu[ 2 ]; uniform mat3 uRepere[ 2 ];
	float dirTissu( float u, float v, float a, float p, float o ) { return ${DIRECTION}; }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
	int dQui = aDrapeau.y > 3.5 ? 1 : 0; float dGenre = aDrapeau.y - 4.0 * float( dQui ); vec3 dPos = position;
	if ( dGenre > 0.5 ) {
		mat3 dTour = mat3( uHampe[ dQui ] ); dPos = ( uHampe[ dQui ] * vec4( position, 1.0 ) ).xyz;
		if ( dGenre > 1.5 ) {
			vec3 dT = uTissu[ dQui ]; mat3 dRep = dTour * uRepere[ dQui ]; float dU = aDrapeau.z / 8.0;
			for ( int i = 0; i < 8; i ++ ) { float d = dirTissu( ( float( i ) + 0.5 ) * dU, aDrapeau.w, dT.x, dT.y, dT.z ); dPos += dU * ( sin( d ) * dRep[ 0 ] + cos( d ) * dRep[ 1 ] ); }
			float d = dirTissu( aDrapeau.z, aDrapeau.w, dT.x, dT.y, dT.z );
			// un peu vers le ciel : un tissu fin laisse passer le jour, son côté à l'ombre n'est pas noir
			objectNormal = normalize( sign( normal.y ) * cross( sin( d ) * dRep[ 0 ] + cos( d ) * dRep[ 1 ], dRep[ 2 ] ) + vec3( 0.0, 0.7, 0.0 ) );
			dPos.y -= ( 0.1 - 0.05 * dT.x ) * aDrapeau.z * aDrapeau.z;
		} else objectNormal = dTour * objectNormal;
	} else if ( aDrapeau.x > 0.0 ) {
		dPos = mix( position, ( uBras[ dQui ] * vec4( position, 1.0 ) ).xyz, aDrapeau.x ); objectNormal = mix( objectNormal, mat3( uBras[ dQui ] ) * objectNormal, aDrapeau.x );
	}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = dPos;');
  };
  mat.customProgramCacheKey = () => cle + '|gp-drapeaux';
  const maille = new THREE.Mesh(geo, mat); maille.name = 'gp-drapeaux'; maille.position.copy(o); maille.updateMatrix();

  const TOUR = Math.PI * 2, elan = PORTEURS.map(() => 0), T = new THREE.Matrix4(), R = new THREE.Matrix4();
  /** Ajoute à `m` une rotation autour du point `c`. */
  const autour = (m: THREE.Matrix4, c: THREE.Vector3, ax: THREE.Vector3, a: number): THREE.Matrix4 =>
    m.multiply(T.makeTranslation(c.x, c.y, c.z)).multiply(R.makeRotationAxis(ax, a)).multiply(T.makeTranslation(-c.x, -c.y, -c.z));
  const placer = (i: number): void => {
    const q = tissu[i], a = q.x, p = q.y;
    autour(autour(bras[i].identity(), epaules[i], axe[i], a * EPAULE * Math.sin(p)), epaules[i], vers[i], a * HUIT * Math.sin(2 * p));
    // le poignet suit l'épaule d'un temps
    autour(hampe[i].copy(bras[i]), mains[i], axe[i], a * POIGNET * Math.sin(p - 0.35));
  };
  return {
    maille, bras, hampe, tissu, epaules, mains,
    agiter(dt, vert, damier) {
      for (let i = 0; i < 2; i++) {
        const q = tissu[i], but = PORTEURS[i].damier ? damier : vert, e = elan[i] = but ? Math.min(1, elan[i] + dt / REPRISE) : Math.max(0, elan[i] - dt / REPRISE);
        q.set(e * e * (3 - 2 * e), e > 0 ? (q.y + CADENCE * dt) % TOUR : 0, (q.z + ONDE * dt) % TOUR); placer(i);
      }
    },
    reposer() { for (let i = 0; i < 2; i++) { elan[i] = 0; tissu[i].set(0, 0, 0); placer(i); } },
  };
}
