// Compte ce qu'un programme demande à la carte (B388) : la partie utile du préprocesseur GLSL (#define, #if…), puis les
// déclarations réellement employées. Les limites sont celles que WebGL2 garantit : au-delà, un programme peut ne pas se lier.

export const LIMITES = { attributs: 16, varyings: 15, texturesSommet: 16, texturesFragment: 16 };
export type Compte = typeof LIMITES;

/** Le texte que le compilateur garde : commentaires, lignes de préprocesseur et branches écartées retirés. */
export function preparer(source: string): { code: string; defines: Map<string, string> } {
  const defines = new Map<string, string>([['GL_ES', '1'], ['__VERSION__', '300']]), pile: { actif: boolean; pris: boolean; dehors: boolean }[] = [], out: string[] = [];
  let actif = true;
  const vaut = (expr: string): boolean => {
    let e = expr.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (_, a, b) => defines.has(a ?? b) ? '1' : '0');
    for (let k = 0; k < 8 && /[A-Za-z_]/.test(e); k++) e = e.replace(/\b[A-Za-z_]\w*\b/g, m => defines.get(m) || '0');
    return !!new Function(`return (${e});`)();
  };
  for (const ligne of source.replace(/\\\n/g, '').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').split('\n')) {
    const d = /^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(ligne);
    if (!d) { if (actif) out.push(ligne); continue; }
    const [, mot, reste] = d;
    if (mot === 'if' || mot === 'ifdef' || mot === 'ifndef') {
      const v: boolean = actif && (mot === 'if' ? vaut(reste) : defines.has(reste) === (mot === 'ifdef'));
      pile.push({ actif: v, pris: v, dehors: actif }); actif = v;
    } else if (mot === 'elif' || mot === 'else') {
      const n = pile[pile.length - 1]; n.actif = n.dehors && !n.pris && (mot === 'else' || vaut(reste)); n.pris ||= n.actif; actif = n.actif;
    } else if (mot === 'endif') actif = pile.pop()!.dehors;
    else if (actif && mot === 'define') { const m = /^(\w+)(\([^)]*\))?\s*(.*)$/.exec(reste)!; defines.set(m[1], m[2] ? '' : m[3]); }
    else if (actif && mot === 'undef') defines.delete(reste);
  }
  return { code: out.join('\n'), defines };
}

interface Decl { type: string; nom: string; n: number }
// Déclarations `mot type nom[n], …;` en début d'instruction (un paramètre de fonction suit « ( » ou « , » : il n'en est pas une)
function declarations(p: ReturnType<typeof preparer>, mot: string): Decl[] {
  const re = new RegExp(`(?<=(?:^|[;{}])\\s*(?:layout\\s*\\([^)]*\\)\\s*)?(?:(?:flat|smooth|centroid)\\s+)?)(?:${mot})\\s+(?:(?:lowp|mediump|highp)\\s+)?(\\w+)\\s+([^;(){}=]+);`, 'gm');
  const entier = (t: string): number => { for (let k = 0; k < 8 && /[A-Za-z_]/.test(t); k++) t = t.replace(/\b[A-Za-z_]\w*\b/g, m => p.defines.get(m) || '0'); return Number(new Function(`return (${t});`)()); };
  return [...p.code.matchAll(re)].flatMap(m => m[2].split(',').map(x => { const d = /^\s*(\w+)\s*(?:\[([^\]]+)\])?\s*$/.exec(x); if (!d) throw new Error('déclaration non lue : ' + m[0]); return { type: m[1], nom: d[1], n: d[2] ? entier(d[2]) : 1 }; }));
}
// Employé : le nom paraît ailleurs que dans sa déclaration (dans le code ou dans une macro). Sinon le lieur le retire.
const employe = (p: ReturnType<typeof preparer>, nom: string): boolean => {
  const re = new RegExp(`\\b${nom}\\b`, 'g');
  return (p.code.match(re)?.length ?? 0) + [...p.defines.values()].reduce((s, v) => s + (v.match(re)?.length ?? 0), 0) >= 2;
};
const colonnes = (type: string): number => { const m = /^mat(\d)(?:x\d)?$/.exec(type); return m ? +m[1] : 1; };
// Rangement des varyings en lignes de quatre : un vec3 laisse une place à un float, deux vec2 partagent une ligne
function lignes(decls: Decl[]): number {
  let pleines = 0, v3 = 0, v2 = 0, v1 = 0;
  for (const d of decls) {
    const k = colonnes(d.type) * d.n, t = /^mat(\d)/.test(d.type) ? +/(\d)$/.exec(d.type)![1] : /vec([234])$/.test(d.type) ? +d.type.slice(-1) : 1;
    if (t === 4) pleines += k; else if (t === 3) v3 += k; else if (t === 2) v2 += k; else v1 += k;
  }
  return pleines + v3 + Math.ceil(v2 / 2) + Math.max(0, Math.ceil((v1 - v3 - 2 * (v2 % 2)) / 4));
}
export function compter(vs: string, fs: string): Compte {
  const v = preparer(vs), f = preparer(fs);
  const textures = (p: typeof v) => declarations(p, 'uniform').filter(d => /sampler/.test(d.type) && employe(p, d.nom)).reduce((s, d) => s + d.n, 0);
  return {
    attributs: declarations(v, 'attribute|in').filter(d => employe(v, d.nom)).reduce((s, d) => s + colonnes(d.type) * d.n, 0),
    varyings: lignes(declarations(v, 'varying|out').filter(d => employe(f, d.nom))),
    texturesSommet: textures(v), texturesFragment: textures(f),
  };
}
