// T1316 — braquage dessiné : une seule loi, pour ma voiture, les concurrents du Grand Prix, les autres joueurs et la circulation.
// La simulation (shared/car.ts) braque d'autant moins qu'on va vite : 12° à fond à 30 m/s, 3 à 5° pour un geste ordinaire, que
// l'œil ne lit pas derrière la voiture. Ce qui se dessine part plus vite (`gain`) et s'arrête en douceur sous `max`, jamais atteint.
// Affichage seul : rien ne revient à la simulation. Butées mesurées sur les géométries par test/braquage-t1316.test.ts, par modèle :
// - SUV, citadine : le pneu ne touche pas la tôle ; à l'arrêt, manche à fond, 35,5° comme la simulation, pas plus ;
// - monoplace : ses bras de suspension touchent le flanc du pneu vers 0,45 ;
// - moto : le gant du pilote arrive au réservoir vers 0,36 ; à fond à l'arrêt elle braque de 0,335, 19,2°.
export const BRAQUE = [{ gain: 1.25, max: 0.87 }, { gain: 1.25, max: 0.87 }, { gain: 2.4, max: 0.4 }, { gain: 1.2, max: 0.36 }];
export const braquageVu = (modele: number, s: number): number => { const b = BRAQUE[modele]; return b.max * Math.tanh(b.gain * s / b.max); };
/** Lissage du braquage dessiné (1/s) : les pas du réseau et du manche s'y fondent, sans retard qui se voie. */
export const BRAQUE_LISSE = 16;

// La direction de la moto (fourche, garde-boue, étriers, guidon, et les mains du pilote) et les roues avant cuites dans les modèles
// d'un seul tenant tournent dans le shader de la voiture, sans maillage de plus. Marques `aPiece` : PIECE_DIRECTION et, en second, la
// part du braquage que suit le sommet (1, et de 1 à 0 le long des avant-bras) ; roue avant cuite : sa place (`placeRoue`).
// L'angle voyage dans le premier nombre de `aVitre` (état du pare-brise, entier), dont il est la partie fractionnaire.
export const PIECE_DIRECTION = -1;
/** Axe de direction de la moto : la ligne des tubes de fourche, par le centre de la roue avant (x, y) ; `u` est unitaire. */
export const FOURCHE = { x: 0.72, y: 0.31, u: [-0.37, Math.sqrt(1 - 0.37 * 0.37), 0] as const };
export const placeRoue = (axF: number, wz: number): number => Math.round(wz * 100) + axF / 10;
const PAS = 500;
/** L'angle (rad, sous 1,2) à ajouter à l'état du pare-brise ; par pas de 0,1° : le tampon ne repart que si la roue a tourné. */
export const chiffrer = (a: number): number => Math.round(a * PAS) / PAS * 0.4;

export const BRAQUE_TETE = `vec3 autour( vec3 v, vec3 u, float a ) { float c = cos( a ); return v * c + cross( u, v ) * sin( a ) + u * dot( u, v ) * ( 1.0 - c ); }\n`;
export const BRAQUE_NORMALE = `
 float brA = 0.0; vec3 brU = vec3( 0.0, 1.0, 0.0 ), brC = vec3( 0.0 );
 if ( aPiece.x < - 0.5 || abs( aPiece.x - 5.0 ) < 0.5 ) {
  brA = ( aVitre.x - floor( aVitre.x + 0.5 ) ) * 2.5;
  if ( aPiece.x < 0.0 ) { brA *= aPiece.y; brU = vec3( ${FOURCHE.u.map(k => k.toFixed(5)).join(', ')} ); brC = vec3( ${FOURCHE.x.toFixed(2)}, ${FOURCHE.y.toFixed(2)}, 0.0 ); }
  else brC = vec3( fract( aPiece.y ) * 10.0, 0.0, sign( position.z ) * floor( aPiece.y ) * 0.01 );
  objectNormal = autour( objectNormal, brU, brA );
 }`;
export const BRAQUE_SOMMET = ' if ( brA != 0.0 ) transformed = brC + autour( transformed - brC, brU, brA );';
