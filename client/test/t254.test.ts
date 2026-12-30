// T254 — pierre de nuit (chaude au pied, bleu-violet en haut), flaques des réverbères sur le mur des Tuileries, teinte des volumes
// de chantier hors du jour, jardins ouest sous la neige. Sans navigateur : les vrais crochets sur les vrais shaders de Three.js,
// les vraies bascules de monde, le vrai maillage des flaques.
import { describe, expect, it } from 'vitest';
import solVie from '../src/sol-vie.ts?raw';
import * as THREE from 'three';

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const { facteurPierreNuit, PIERRE_NUIT, PIERRE_NUIT_REGLAGE, PIERRE_SOLEIL, pierreAuSoleil, pierreDeNuit, pierreSansSoleil } = await import('../src/soleil');
const { hdMurShader } = await import('../src/hd');
const { aoSol } = await import('../src/contact');
const { eclairer, flaquesMesh, MUR_FLAQUE, NUIT, relever, surMur } = await import('../src/decor/nuit');
const { NOEL } = await import('../src/decor/noel');
const { lanternes } = await import('../src/decor/reverberes');
const { MUR_TUILERIES } = await import('../src/decor/mur');
const { WORLD } = await import('@shared/world');

type Sh = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };
const shader = (lib: 'lambert' | 'standard'): Sh => ({ uniforms: {}, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader });
const compte = (s: string, m: string) => s.split(m).length - 1;
const LIGNE = 'reflectedLight.indirectDiffuse *= pierreNuitA + pierreNuitB.rgb * ( pnF * pnF );';
const CLASSES = Object.keys(PIERRE_NUIT_REGLAGE) as (keyof typeof PIERRE_NUIT_REGLAGE)[];

describe('T254 : pierre de nuit', () => {
  it('la ligne est posée une fois, après les lumières, avec sa hauteur du monde, dans Lambert et standard', () => {
    for (const lib of ['lambert', 'standard'] as const) {
      const sh = shader(lib); pierreAuSoleil(sh); pierreAuSoleil(sh);
      expect(compte(sh.fragmentShader, LIGNE)).toBe(1); expect(compte(sh.vertexShader, 'vPnY = ( modelMatrix * pnP ).y;')).toBe(1);
      expect(sh.fragmentShader.indexOf(LIGNE)).toBeGreaterThan(sh.fragmentShader.indexOf('#include <lights_fragment_end>'));
      expect(sh.fragmentShader).toContain('float pnF = clamp( 1.0 - vPnY * pierreNuitB.a, 0.0, 1.0 );');
      // aucune lecture de texture, aucune boucle dans le bloc ajouté
      const bloc = sh.fragmentShader.slice(sh.fragmentShader.indexOf('reflectedLight.directDiffuse *= pierreSoleil;'), sh.fragmentShader.indexOf(LIGNE) + LIGNE.length);
      expect(bloc).not.toMatch(/texture|for\s*\(/);
    }
  });
  it('chaque matériau apporte sa classe : relief pour la pierre, mur pour les façades, neutre pour le mobilier', () => {
    const pierre = shader('lambert'), mur = shader('lambert'), meuble = shader('lambert'), fut = shader('lambert');
    pierreAuSoleil(pierre); hdMurShader(mur, false); pierreAuSoleil(meuble, false); hdMurShader(fut, false); pierreSansSoleil(fut, 'aiguille');
    expect(pierre.uniforms.pierreNuitA).toBe(PIERRE_NUIT.relief.a); expect(mur.uniforms.pierreNuitB).toBe(PIERRE_NUIT.mur.b);
    expect(fut.uniforms.pierreNuitA).toBe(PIERRE_NUIT.aiguille.a); expect(fut.uniforms.pierreSoleil).not.toBe(PIERRE_SOLEIL);
    expect(CLASSES.map(k => PIERRE_NUIT[k].a)).not.toContain(meuble.uniforms.pierreNuitA);
    // même programme pour le fût et les arcades : même texte de shader
    expect(fut.fragmentShader).toBe(mur.fragmentShader); expect(fut.vertexShader).toBe(mur.vertexShader);
    // un matériau de mobilier enveloppé par aoSol reçoit la même ligne, neutre ; la pierre demandée avant ou après aoSol reste la pierre
    const m = aoSol(new THREE.MeshLambertMaterial()), sh = shader('lambert'); m.onBeforeCompile(sh as never, null as never);
    expect(compte(sh.fragmentShader, LIGNE)).toBe(1); expect((sh.uniforms.pierreNuitA as { value: number[] }).value).toEqual([1, 1, 1]);
    pierreDeNuit('nuit'); expect((sh.uniforms.pierreNuitA as { value: number[] }).value).toEqual([1, 1, 1]); pierreDeNuit('jour');
    const avant = shader('lambert'); pierreAuSoleil(avant); pierreAuSoleil(avant, false); expect(avant.uniforms.pierreNuitA).toBe(PIERRE_NUIT.relief.a);
  });
  it('à Noël, le facteur vaut exactement 1 à toute hauteur, en flottants simples comme dans le shader', () => {
    pierreDeNuit('nuit'); pierreDeNuit('noel');
    for (const k of CLASSES) {
      expect(PIERRE_NUIT[k].a.value).toEqual([1, 1, 1]); expect(PIERRE_NUIT[k].b.value.slice(0, 3)).toEqual([0, 0, 0]);
      for (let y = -6; y <= 40; y += 0.37) {
        const f = Math.fround(Math.min(1, Math.max(0, Math.fround(1 - Math.fround(y * Math.fround(PIERRE_NUIT[k].b.value[3]))))));
        for (let c = 0; c < 3; c++) expect(Math.fround(PIERRE_NUIT[k].a.value[c] + Math.fround(PIERRE_NUIT[k].b.value[c] * Math.fround(f * f)))).toBe(1);
        expect(facteurPierreNuit(k, y)).toEqual([1, 1, 1]);
      }
    }
  });
  it('la nuit : chaude au pied, bleu-violet sombre en haut, sans marche ; le mur des palais plus sombre que ses colonnes', () => {
    pierreDeNuit('nuit');
    // (T257 : la classe `bordure`, 12 cm de haut, a le même facteur à toute hauteur ; elle est vérifiée dans `t257.test.ts` ;
    // T321 : `bouche`, les trémies du métro, est à l'envers, sombre dessous et neutre au-dessus : `t321.test.ts`)
    for (const k of CLASSES.filter(c => c !== 'bordure' && c !== 'bouche')) {
      const pied = facteurPierreNuit(k, 0), haut = facteurPierreNuit(k, PIERRE_NUIT_REGLAGE[k].h + 1);
      for (let c = 0; c < 3; c++) expect(pied[c]).toBeCloseTo(PIERRE_NUIT_REGLAGE[k].pied[c], 9); expect(haut[0]).toBeCloseTo(PIERRE_NUIT_REGLAGE[k].haut[0], 6);
      // rouge sur bleu : plus de 1,4 au pied, moins de 0,55 en haut
      // (T255 : le fût de l'obélisque, granit rose, n'est plus orange au pied ; son rapport est dans `t255.test.ts`)
      if (k !== 'aiguille') expect(pied[0] / pied[2]).toBeGreaterThan(1.4);
      expect(haut[0] / haut[2]).toBeLessThan(0.55);
      // en haut : sombre (moins de la moitié du pied en luminance)
      const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; expect(lum(haut)).toBeLessThan(0.5 * lum(pied));
      // décroissance continue : aucun saut de plus de 5 % du pied par 20 cm
      for (let y = 0; y < 40; y += 0.2) { const a = facteurPierreNuit(k, y), b = facteurPierreNuit(k, y + 0.2); expect(a[0] - b[0]).toBeGreaterThanOrEqual(0); expect(a[0] - b[0]).toBeLessThan(0.05 * pied[0]); }
    }
    // à la hauteur de la loggia (12 m), la pierre des colonnes renvoie plus que le mur derrière elles, sur les trois canaux
    const col = facteurPierreNuit('relief', 12), mur = facteurPierreNuit('mur', 12); for (let c = 0; c < 3; c++) expect(col[c]).toBeGreaterThan(1.3 * mur[c]);
    // un piédestal ou le mur des Tuileries (4 à 6 m) portent un dégradé visible : le haut renvoie moins de 60 % du rouge du pied
    expect(facteurPierreNuit('relief', 4.3)[0]).toBeLessThan(0.6 * facteurPierreNuit('relief', 0)[0]);
    pierreDeNuit('jour');
  });
});

describe('T254 : les mondes', () => {
  const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer;
  scene.fog = new THREE.Fog(0xffffff, 1, 100); scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
  const chantier = new THREE.MeshBasicMaterial({ color: 0x808060 }), autre = new THREE.MeshBasicMaterial({ color: 0x808060 }); chantier.userData.chantier = true;
  scene.add(new THREE.Mesh(new THREE.BufferGeometry(), chantier), new THREE.Mesh(new THREE.BufferGeometry(), autre));
  it('la pierre de nuit ne vaut que pour la nuit du festival : neutre à Noël, une autre valeur le jour', () => {
    eclairer(scene, rendu, NUIT); expect(PIERRE_NUIT.relief.a.value).toEqual([...PIERRE_NUIT_REGLAGE.relief.haut]); expect(PIERRE_NUIT.mur.b.value[3]).toBe(1 / PIERRE_NUIT_REGLAGE.mur.h);
    eclairer(scene, rendu, NOEL); for (const k of CLASSES) { expect(PIERRE_NUIT[k].a.value).toEqual([1, 1, 1]); expect(PIERRE_NUIT[k].b.value.slice(0, 3)).toEqual([0, 0, 0]); }
    eclairer(scene, rendu, NUIT); eclairer(scene, rendu, null);
    // T1160 : de jour les murs et le relief perdent de l'ambiance, un peu plus au pied, le rouge d'abord ; les autres classes gardent 1
    for (const k of CLASSES) { const p = facteurPierreNuit(k, 0), h = facteurPierreNuit(k, 30); if (k !== 'mur' && k !== 'relief') { expect(p).toEqual([1, 1, 1]); expect(h).toEqual([1, 1, 1]); continue; }
      for (let c = 0; c < 3; c++) { expect(p[c]).toBeLessThan(h[c]); expect(p[c]).toBeGreaterThan(0.35); expect(h[c]).toBeLessThan(0.85); } expect(h[0]).toBeLessThan(h[2]); }
  });
  it('les volumes de chantier prennent la teinte du monde, les autres matières sans éclairage non, et le jour revient tel quel', () => {
    eclairer(scene, rendu, null); for (const _ of relever()) { /* relevé de la scène */ }
    const jour = chantier.color.clone();
    eclairer(scene, rendu, NUIT);
    expect(autre.color.r).toBeCloseTo(jour.r * NUIT.plat, 6); expect(autre.color.b).toBeCloseTo(jour.b * NUIT.plat, 6);
    expect(chantier.color.r).toBeCloseTo(jour.r * NUIT.plat * NUIT.chantier[0], 6); expect(chantier.color.b).toBeCloseTo(jour.b * NUIT.plat * NUIT.chantier[2], 6);
    // la nuit, le kaki (rouge et vert au-dessus du bleu) devient bleu-gris
    expect(chantier.color.b).toBeGreaterThan(chantier.color.r);
    eclairer(scene, rendu, NOEL); expect(chantier.color.b / chantier.color.r).toBeCloseTo(jour.b / jour.r * NOEL.chantier![2] / NOEL.chantier![0], 5); expect(NOEL.chantier![2]).toBeGreaterThan(NOEL.chantier![0]);
    eclairer(scene, rendu, null); expect(chantier.color.equals(jour)).toBe(true); expect(autre.color.equals(jour)).toBe(true);
  });
});

describe('T254 : flaques des réverbères sur le mur des Tuileries', () => {
  const construire = (ls: ReturnType<typeof lanternes>) => { const g = flaquesMesh(ls); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
  const debout = (m: THREE.Mesh) => { const p = m.geometry.getAttribute('position'), out: number[] = []; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - MUR_FLAQUE.x) < 1e-4) out.push(i); return out; };
  const ls = lanternes(), surLeMur = ls.filter(l => surMur(l.x, -l.z));
  it('des réverbères longent le mur, et seulement ceux-là reçoivent une flaque debout', () => {
    expect(surLeMur.length).toBeGreaterThanOrEqual(4);
    const avec = construire(ls), sans = construire(ls.filter(l => !surMur(l.x, -l.z)));
    expect(debout(sans).length).toBe(0); expect(debout(avec).length).toBe(surLeMur.length * 33);
    // même maillage que les flaques du sol : aucun appel de dessin de plus, 48 triangles par lampe du mur (et autant pour sa flaque au sol)
    expect(avec.geometry.index!.count - sans.geometry.index!.count).toBe(surLeMur.length * (48 + 48) * 3);
    // ni côté ouest (grille du jardin), ni devant la grille des Tuileries, ni loin du mur
    expect(surMur(-WORLD.halfW + 1, 40)).toBe(false); expect(surMur(WORLD.halfW - 1, 0)).toBe(false); expect(surMur(WORLD.halfW - 1, 40)).toBe(true);
    expect(surMur(WORLD.halfW + 0.3 - MUR_FLAQUE.pres - 0.2, 40)).toBe(false); expect(surMur(WORLD.halfW + 0.3 - MUR_FLAQUE.pres + 0.2, 40)).toBe(true);
  });
  it('la flaque tient sur la face du mur : devant elle et devant les plaques d\'ombre, entre socle et chaperon, tournée vers la place, éteinte au bord', () => {
    const m = construire(ls), p = m.geometry.getAttribute('position'), c = m.geometry.getAttribute('color'), ix = m.geometry.index!, d = new Set(debout(m));
    const face = WORLD.halfW + 0.3; expect(face - MUR_FLAQUE.x).toBeGreaterThan(0.03); expect(face - MUR_FLAQUE.x).toBeLessThan(MUR_TUILERIES.socle.saillie);
    for (const i of d) { expect(p.getY(i)).toBeGreaterThanOrEqual(MUR_TUILERIES.socle.h - 1e-6); expect(p.getY(i)).toBeLessThan(MUR_TUILERIES.haut); }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Vector3(); let n = 0, aire = 0;
    for (let t = 0; t < ix.count; t += 3) { const i = ix.getX(t), j = ix.getX(t + 1), k = ix.getX(t + 2); if (!d.has(i)) continue; expect(d.has(j) && d.has(k)).toBe(true);
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); e.fromBufferAttribute(p, k).sub(a); const nx = b.cross(e).x; expect(nx).toBeLessThanOrEqual(1e-9); if (nx < -1e-6) { n++; aire -= nx / 2; } }
    expect(n).toBeGreaterThan(surLeMur.length * 20); expect(aire / surLeMur.length).toBeGreaterThan(12); expect(aire / surLeMur.length).toBeLessThan(40);
    // chaque flaque : un centre allumé à moins de 3 m de sa lampe le long du mur, un bord extérieur éteint
    const centres = [...d].filter(i => Math.abs(c.getW(i) - MUR_FLAQUE.a) < 1e-6); expect(centres.length).toBe(surLeMur.length);
    for (const i of centres) expect(Math.min(...surLeMur.map(l => Math.abs(l.z - p.getZ(i))))).toBeLessThan(1e-4);
    expect([...d].filter(i => c.getW(i) === 0).length).toBe(surLeMur.length * 16);
  });
});

describe('T254 : jardins ouest sous la neige', () => {
  const src: string = solVie;
  it('la neige des jardins est une variante NEIGE du matériau : rien dans le programme du jour', () => {
    const bloc = src.slice(src.indexOf('#ifdef NEIGE'), src.indexOf('#endif', src.indexOf('#ifdef NEIGE')));
    expect(bloc).toContain('JARDIN_NEIGE.neige'); expect(bloc).toContain('JARDIN_NEIGE.allee'); expect(bloc).not.toMatch(/texture/);
    expect(src).toMatch(/m\.userData\.givre = true;/);
    // une seule lecture de `jc` après le bloc : la neige remplace la couleur avant l'ombre des arbres et la lumière
    expect(src.indexOf('#ifdef NEIGE')).toBeLessThan(src.indexOf('diffuseColor.rgb *= jc * mix( 0.45, 1.0, jo ) * jLum;'));
  });
});
