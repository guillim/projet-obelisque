// T1090 — les personnes du paquet prises dans la lumière du soir, de jour seulement (`uJour`, `lum.ts`).
// `solG` : le soleil qui arrive à la personne, ombre reçue et nuage (`vAir.z`, `decor/nuages.ts`) compris.
// Trois termes ajoutés à la fin du nuanceur des proches (`proches.ts`, juste avant `opaque_fragment`), sans texture, sans passe
// ni programme de plus (le même matériau). Seul dans son fichier : `proches.ts` n'en reçoit qu'une ligne, et ses réglages `GENS` se lisent ici :
//   - liseré doré à contre-jour : le bord de la silhouette tourné vers le soleil s'allume quand la caméra regarde vers lui ;
//   - rebond chaud du dallage au soleil sur les faces tournées vers le bas ;
//   - vêtements moins criards à l'ombre : leur couleur revient en partie vers son gris, à peine bleuté ; la peau n'est pas touchée.
export const GENS = { lisere: 1.1, rebond: [0.22, 0.155, 0.09], terne: 0.45 } as const;
const f = (v: number): string => v.toFixed(3);
export const GENS_DORES = `#if NUM_DIR_LIGHTS > 0
{
#ifdef USE_FOG
	float solG = vSoleil * vAir.z;
#else
	float solG = vSoleil;
#endif
	vec3 dS = directionalLights[ 0 ].direction; float nV = saturate( dot( normal, normalize( vViewPosition ) ) ), nS = dot( normal, dS );
	float auSoleil = solG * smoothstep( -0.1, 0.35, nS ), b2 = saturate( 1.7 * ( 1.0 - nV ) - 0.35 ), bas = saturate( 0.5 - 0.5 * inverseTransformDirection( normal, viewMatrix ).y );
#ifdef DOUBLE_SIDED
	b2 *= gFace;
#endif
	outgoingLight = mix( outgoingLight, dot( outgoingLight, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 0.96, 1.0, 1.06 ), uJour * ${f(GENS.terne)} * ( 1.0 - auSoleil ) * ( 1.0 - gPeau ) );
	outgoingLight += uJour * directionalLights[ 0 ].color * mix( diffuseColor.rgb, vec3( 0.7 ), 0.5 ) * ( ${f(GENS.lisere)} * b2 * saturate( nS + 0.5 ) * solG * saturate( 0.35 - 1.3 * dS.z ) );
	outgoingLight += uJour * diffuseColor.rgb * vec3( ${GENS.rebond.map(f).join(', ')} ) * ( bas * bas * ( 0.4 + 0.6 * solG ) ); }
#endif
`;
