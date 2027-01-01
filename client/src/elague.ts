// T456 : les textes de nuanceurs de Three.js, sans ce que le jeu n'emploie jamais. Un programme de matériau standard faisait 107 000
// caractères, dont un tiers seulement survivait au préprocesseur : le reste (vernis, velours, transmission, peau animée, lumières
// ponctuelles…) était recopié, cherché et remplacé par Three.js, envoyé à la carte puis relu par son compilateur, pour chacun des
// programmes du chargement. Ici les blocs `#if` dont la réponse est connue d'avance sont résolus une fois, dans les morceaux de Three.js.
// Le code qui reste après le préprocesseur est le même, aux blancs près (test/elague.test.ts) : l'image ne peut pas changer.
//
// À importer par tout module qui lit ou modifie `THREE.ShaderChunk` à son chargement : le texte est alors déjà élagué quand il le prend.
// Se servir d'une de ces fonctions de Three.js (une lumière ponctuelle, un matériau à vernis…) demande de la retirer de la liste :
// `elague.test.ts` et `programmes.test.ts` (tous les mondes) échouent si un programme en définit une ; le premier aussi si la scène contient une lumière d'un genre élagué.
import * as THREE from 'three';

/** Mots que Three.js ne définit que pour une fonction absente du jeu. */
export const JAMAIS: ReadonlySet<string> = new Set((
  'USE_ALPHAHASH USE_AOMAP USE_LIGHTMAP USE_BUMPMAP USE_DISPLACEMENTMAP USE_EMISSIVEMAP USE_SPECULARMAP USE_GRADIENTMAP USE_MATCAP USE_TANGENT ' +
  'USE_CLEARCOAT USE_CLEARCOATMAP USE_CLEARCOAT_ROUGHNESSMAP USE_CLEARCOAT_NORMALMAP USE_SHEEN USE_SHEEN_COLORMAP USE_SHEEN_ROUGHNESSMAP ' +
  'USE_IRIDESCENCE USE_IRIDESCENCEMAP USE_IRIDESCENCE_THICKNESSMAP USE_ANISOTROPY USE_ANISOTROPYMAP USE_TRANSMISSION USE_TRANSMISSIONMAP USE_THICKNESSMAP ' +
  'PHYSICAL USE_DISPERSION USE_RETROREFLECTION USE_DIFFUSE_ROUGHNESS USE_DIFFUSE_ROUGHNESSMAP IOR USE_SPECULAR USE_SPECULAR_COLORMAP USE_SPECULAR_INTENSITYMAP ' +
  'USE_BATCHING USE_BATCHING_COLOR USE_SKINNING USE_MORPHTARGETS USE_MORPHNORMALS USE_MORPHCOLORS USE_INSTANCING_MORPH ' +
  'USE_LIGHT_PROBES USE_LIGHT_PROBES_GRID SHADOWMAP_TYPE_VSM DITHERING PREMULTIPLIED_ALPHA USE_LOGARITHMIC_DEPTH_BUFFER USE_REVERSED_DEPTH_BUFFER ' +
  'USE_POINTS_UV USE_NORMALMAP_OBJECTSPACE USE_PACKED_NORMALMAP DECODE_VIDEO_TEXTURE DECODE_VIDEO_TEXTURE_EMISSIVE').split(' '));
/** Lumières et plans de coupe que la scène n'a pas : Three.js écrit leur nombre dans le texte. */
export const ZERO: ReadonlySet<string> = new Set((
  'NUM_SUN_LIGHTS NUM_POINT_LIGHTS NUM_SPOT_LIGHTS NUM_RECT_AREA_LIGHTS NUM_SUN_LIGHT_SHADOWS NUM_POINT_LIGHT_SHADOWS NUM_SPOT_LIGHT_SHADOWS NUM_SPOT_LIGHT_COORDS ' +
  'NUM_SPOT_LIGHT_MAPS NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS NUM_LIGHT_PROBE_GRIDS NUM_CLIPPING_PLANES UNION_CLIPPING_PLANES').split(' '));

/** Fonctions de Three.js qu'aucun programme du jeu n'appelle : lumières absentes, courbes de tons que `soleil.ts` remplace. */
export const INUTILES: readonly string[] = (
  'AgXToneMapping agxDefaultContrastApprox ACESFilmicToneMapping RRTAndODTFit CineonToneMapping ReinhardToneMapping LinearToneMapping ' +
  'shGetIrradianceAt getLightProbeIrradiance getDistanceAttenuation getSpotAttenuation LTC_Evaluate LTC_EdgeVectorFormFactor LTC_Uv LTC_ClippedSphereFormFactor ' +
  'BRDF_BlinnPhong D_BlinnPhong G_BlinnPhong_Implicit IBLSheenBRDF EnvironmentBRDF Schlick_to_F0 computeSpecularOcclusion ' +
  'rand average max3 pow3 precisionSafeLength sRGBTransferEOTF').split(' ');

type V = number | null;   // `null` : dépend du programme
/** Valeur d'une condition `#if`, ou `null` si les mots connus ne suffisent pas à la dire. */
export function valeur(expr: string): V {
  const jetons = expr.replace(/\/\/.*$/, '').match(/[A-Za-z_]\w*|\d+|&&|\|\||[=!<>]=|[!<>()]/g) ?? []; let i = 0;
  if (jetons.join('') !== expr.replace(/\/\/.*$/, '').replace(/\s+/g, '')) return null;   // un signe que l'on ne lit pas ici
  const atome = (): V => {
    const j = jetons[i++];
    if (j === '!') { const v = atome(); return v === null ? null : v ? 0 : 1; }
    if (j === '(') { const v = ou(); i++; return v; }
    if (j === 'defined') { const p = jetons[i] === '('; if (p) i++; const nom = jetons[i++]; if (p) i++; return JAMAIS.has(nom) ? 0 : null; }
    return /^\d/.test(j ?? '') ? Number(j) : ZERO.has(j) ? 0 : null;
  };
  const compare = (): V => {
    const a = atome(), s = jetons[i]; if (!/^([=!<>]=|[<>])$/.test(s ?? '')) return a;
    i++; const b = atome(); if (a === null || b === null) return null;
    return Number(s === '==' ? a === b : s === '!=' ? a !== b : s === '<' ? a < b : s === '>' ? a > b : s === '<=' ? a <= b : a >= b);
  };
  const et = (): V => { let v = compare(); while (jetons[i] === '&&') { i++; const w = compare(); v = v === 0 || w === 0 ? 0 : v === null || w === null ? null : 1; } return v; };
  const ou = (): V => { let v = et(); while (jetons[i] === '||') { i++; const w = et(); v = v || w ? (v || w ? 1 : 0) : v === null || w === null ? null : 0; } return v; };
  const v = ou(); return i === jetons.length ? v : null;
}

/** Le texte sans les branches qui ne servent jamais ni les conditions toujours vraies ; tout le reste au caractère près. */
export function elaguer(source: string): string {
  if (!source.includes('#')) return source;
  // une pile par `#if` ouvert : `garde`, ses lignes `#if` et `#endif` restent ; `pris`, une branche toujours vraie est passée ; `vif`, la branche en cours reste
  const pile: { garde: boolean; pris: boolean; vif: boolean }[] = [], out: string[] = []; let vif = true;
  for (const ligne of source.split('\n')) {
    const d = /^\s*#\s*(ifdef|ifndef|if|elif|else|endif)\b\s*(.*?)\s*$/.exec(ligne);
    if (!d) { if (vif) out.push(ligne); continue; }
    const [, mot, reste] = d, dehors = pile.length < 2 || pile[pile.length - 2].vif;
    if (mot === 'endif') { const n = pile.pop()!; vif = pile.length ? pile[pile.length - 1].vif : true; if (vif && n.garde) out.push(ligne); continue; }
    if (mot === 'if' || mot === 'ifdef' || mot === 'ifndef') {
      const v = !vif ? 0 : mot === 'if' ? valeur(reste) : JAMAIS.has(reste) ? Number(mot === 'ifndef') : null;
      if (vif && v === null) out.push(ligne);
      pile.push({ garde: vif && v === null, pris: !!v, vif: vif && v !== 0 }); vif = pile[pile.length - 1].vif; continue;
    }
    const n = pile[pile.length - 1]; if (!dehors) continue;
    const v = n.pris ? 0 : mot === 'else' ? 1 : valeur(reste);
    if (v !== 0) {
      // première branche gardée : elle ouvre le bloc ; sinon elle le continue ; toujours vraie, elle le ferme (`else`) ou le remplace
      if (v === null) { out.push(n.garde ? ligne : ligne.replace('elif', 'if')); n.garde = true; }
      else { if (n.garde) out.push(mot === 'else' ? ligne : ligne.replace(/elif.*/, 'else')); n.pris = true; }
    }
    n.vif = vif = v !== 0;
  }
  return out.join('\n');
}

/** T1396 : un nuanceur du jeu sans ses commentaires ni ses lignes vides : ils partaient à la carte dans chaque programme. */
export const sansNotes = (source: string): string => source.replace(/[ \t]*\/\/.*$/gm, '').replace(/\n\s*\n/g, '\n');
/** Les deux textes d'un programme, une fois tous ses morceaux posés. */
export const alleger = (sh: { vertexShader: string; fragmentShader: string }): void => { sh.vertexShader = sansNotes(sh.vertexShader); sh.fragmentShader = sansNotes(sh.fragmentShader); };
const ENTETE = new RegExp(`^[\\t ]*(?:highp )?(?:float|vec[234]) (?:${INUTILES.join('|')}) ?\\(`, 'gm');
/** Le texte sans les définitions de `INUTILES`. */
export function sansInutiles(source: string): string {
  let out = '', de = 0, m: RegExpExecArray | null; ENTETE.lastIndex = 0;
  while ((m = ENTETE.exec(source))) {
    let i = source.indexOf('{', m.index) + 1; if (!i) break;
    for (let n = 1; n && i < source.length; i++) { if (source[i] === '{') n++; else if (source[i] === '}') n--; }
    out += source.slice(de, m.index); de = ENTETE.lastIndex = i;
  }
  return out + source.slice(de);
}

const net = (s: string): string => sansInutiles(elaguer(s));
const blocs = THREE.ShaderChunk as unknown as Record<string, string>;
for (const nom of Object.keys(blocs)) blocs[nom] = net(blocs[nom]);
for (const l of Object.values(THREE.ShaderLib)) { l.vertexShader = net(l.vertexShader); l.fragmentShader = net(l.fragmentShader); }
