// T716 : ce qu'il faut savoir AVANT de dessiner un raccord, lu dans le catalogue et les paquets publiés, sans navigateur
// (`node test/lieu.mjs --raccord`, docs/lieux/controle.md).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ZONES_PROTO } from '@shared/proto';
import { boiteAire, BORNE_M, CARREFOUR_MAX } from '@shared/zones';
import { ENTRE_PORTES, enVue, liens, SEPAREES } from './chaine.mjs';
import { charger } from './monde.mjs';
import { controler, PLAFONDS, preparer } from './regles.mjs';
import { EXCEPTIONS } from './exceptions.mjs';

/** Ce qu'un raccord coûte : médianes mesurées le 28 déc. sur les raccords des paquets publiés. `parent` : `loin-<enfant>*` et `porte-<enfant>`
 *  (20 paires : 179 à 8 161 triangles, 2 à 13 appels, 5 à 210 Ko) ; `enfant` : `repli-*` et `porte` (18 paires). Textures : le plus gros
 *  `loin-<enfant>-facade` fait moins de 0,5 Mio. */
export const RESERVE = {
  parent: { triangles: 4000, appels: 6, octets: 62_000, gzip: 47_000, textures: 512 * 1024 },
  enfant: { triangles: 2400, appels: 5, octets: 55_000, gzip: 42_000, textures: 0 },
};
const NOMS = { triangles: 'triangles', appels: 'appels', octets: 'octets du fichier', gzip: 'octets téléchargés', textures: 'octets de textures' };
const nb = v => Math.round(v).toLocaleString('fr-FR').replace(/\s/g, ' ');

/** Ce qui reste sous chaque plafond, au pire point, avec les règles `budget-*` du contrôle. Une exception connue vaut plafond. */
export function restes(cat, paquet) {
  const r = controler(preparer(cat, paquet), ['budget-octets', 'budget-triangles', 'budget-appels', 'budget-textures']);
  const max = (regle, defaut) => Math.max(defaut, EXCEPTIONS.find(e => e.zone === cat.nom && e.regle === regle)?.max ?? 0);
  return {
    triangles: max('budget-triangles', PLAFONDS.triangles) - r['budget-triangles'].valeur,
    appels: max('budget-appels', PLAFONDS.appels) - r['budget-appels'].valeur,
    octets: max('budget-octets', Math.min(cat.octetsMax, PLAFONDS.octets)) - r['budget-octets'].valeur,
    gzip: PLAFONDS.gzip - r['budget-octets'].gzip,
    textures: max('budget-textures', PLAFONDS.textures) - r['budget-textures'].valeur,
  };
}

/** Les portes du parent autres que celle de l'enfant : { voisin, x, y, nx, ny, rasante }. */
function portesVoisines(zones, parent, enfant) {
  const l = liens(zones).filter(q => q.a && (q.a === parent || q.b === parent)).map(q => ({ ...q, voisin: (q.a === parent ? q.b : q.a) }));
  const p = zones.find(z => z.nom === parent.parent);
  return [...zones.filter(z => z.parent === parent.nom).map(z => ({ ...z, voisin: z })), ...(p ? [{ ...parent, voisin: p }] : []), ...l]
    .filter(q => q.voisin.nom !== enfant);
}

/** La porte d'un voisin vue du sol du parent à AUPRES m de la nouvelle porte : un joueur arrêté là peut le garder chargé, et l'enfant ne pas
 *  venir (`lazare` devant la rue d'Amsterdam, T668b : de 41 % du sol sans `rasante`, de 0 % avec). La part ne juge pas seule : des raccords
 *  en jeu en ont (13 % à 83 %), elle est à vérifier en marchant. */
const AUPRES = 30;
/** Les deux voisins les plus proches de la porte, à moins de ENTRE_PORTES. */
export function voisins(zones, parent, enfant, porte) {
  const { x, y } = porte, sol = [];
  for (let u = x - AUPRES; u <= x + AUPRES; u += 2) for (let v = y - AUPRES; v <= y + AUPRES; v += 2) if (Math.hypot(u - x, v - y) <= AUPRES && parent.aire.map(boiteAire).some(b => dansBoite(b, u, v))) sol.push({ x: u, y: v, nx: 0, ny: 0 });
  // une porte à 5 m au plus est celle qu'on veut ouvrir (un enfant déjà au catalogue sous un autre nom)
  return portesVoisines(zones, parent, enfant).map(q => ({ q, d: Math.hypot(q.x - x, q.y - y) })).filter(({ d }) => d > 5 && d < ENTRE_PORTES).sort((a, b) => a.d - b.d).slice(0, 2)
    // `refusee` : la règle `catalogue` des deux portes d'un même lieu (assez loin, ou cachées l'une à l'autre)
    .map(({ q, d }) => ({ nom: q.voisin.nom, d, part: sol.length ? sol.filter(p => enVue(zones, p, q)).length / sol.length : 0, rasante: q.rasante, refusee: d < SEPAREES || enVue(zones, porte, q) || enVue(zones, q, porte) }));
}
const dansBoite = (b, x, y) => { const dx = x - b.x, dy = y - b.y, c = b.ca ?? 1, s = b.sa ?? 0; return Math.abs(dx * c + dy * s) <= b.hw - 1 && Math.abs(dy * c - dx * s) <= b.hh - 1; };

/** Part (%) des points qui diffèrent (un canal à plus de 24 sur 255 : la mesure de T668, 9,3 % entre `haussmann` et `clichy`) entre l'atlas `a` et chacun des `autres`, ou `null`
 *  sans python3 et Pillow. Les atlas sont les octets WebP des paquets. */
export function ecartsAtlas(a, autres) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-'));
  try {
    const f = [a, ...autres].map((d, i) => { const p = path.join(dir, `${i}.webp`); fs.writeFileSync(p, d); return p; });
    const py = 'import sys,numpy as n\nfrom PIL import Image\nl=lambda f:n.asarray(Image.open(f).convert("RGB"),float)\na=l(sys.argv[1])\nfor f in sys.argv[2:]:\n b=l(f);print(100*(n.abs(a-b).max(2)>24).mean() if a.shape==b.shape else -1)';
    return execFileSync('python3', ['-I', '-c', py, ...f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').map(Number);
  } catch { return null; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** T1270 : le lieu dont la fiche salit l'atlas (`style.salete`). */
const sali = nom => { const f = path.resolve(import.meta.dirname, `../../../tools/lieux/${nom}/fiche.json`); return fs.existsSync(f) && !!JSON.parse(fs.readFileSync(f, 'utf8')).paquet?.style?.salete; };
/** Ce qu'il faut faire d'atlas différents, [[lieu, % de points]]. T1270 : la saleté fait différer un atlas dont les pièces sont les mêmes ; `atlas_ici` y remplacerait des façades entières par des pans unis. */
export function conseilAtlas(parent, ecarts, estSali = sali) {
  const autres = ecarts.filter(([, c]) => c >= 1), sales = [parent, ...autres.map(([n]) => n)].filter(estSali), nets = estSali(parent) ? [] : autres.filter(([n]) => !estSali(n));
  return [...(nets.length ? ['  un mur tiré d\'un atlas différent : `atlas_ici` (docs/lieux/fiche.md, « Raccord à une porte en biais »)'] : []),
    ...(autres.length && sales.length ? [`  ${sales.join(', ')} : atlas sali (\`style.salete\`, T1270), l'écart est la saleté : pas d'\`atlas_ici\` avec lui, il l'effacerait et les fenêtres avec`] : [])];
}

async function atlas(zones, parent, pp, enfant) {
  const fac = p => p.tex.find(t => t.nom === 'facade')?.data, de = fac(pp);
  if (!de) return [`atlas de façades : ${parent.nom} n'en a pas`];
  const lus = [];
  for (const z of zones.filter(z => z.nom !== parent.nom && (!enfant || z === enfant))) { const d = fac((await charger(z.nom, false)).paquet); if (d) lus.push({ nom: z.nom, d }); }
  if (!lus.length) return [`atlas de façades : ${enfant ? `${enfant.nom} n'en a pas` : 'aucun autre à comparer'}`];
  const e = ecartsAtlas(de, lus.map(l => l.d));
  if (!e) return [`atlas de façades : NON COMPARÉ (python3 avec numpy et Pillow absent)`];
  // une famille : même écart à 0,5 point près ; les atlas d'une autre taille (rognés, T570) ne se comparent pas
  const fam = new Map(); lus.forEach((l, i) => { if (e[i] >= 0) { const c = Math.round(e[i] * 2) / 2; fam.set(c, [...(fam.get(c) ?? []), l.nom]); } });
  const autres = e.filter(v => v < 0).length;
  return [`atlas de façades de ${parent.nom}, points différents : ${[...fam].sort((a, b) => a[0] - b[0]).map(([c, n]) => `${String(c).replace('.', ',')} % (${n.join(', ')})`).join(' ; ') || '-'}${autres ? ` ; ${autres} d'une autre taille, non comparés` : ''}`,
    ...conseilAtlas(parent.nom, [...fam].flatMap(([c, n]) => n.map(q => [q, c])))];
}

/** Le bilan. `porte` : { x, y, nx, ny } d'un enfant à dessiner ; `paquet` : celui du parent, s'il n'est pas le publié (essais, ancienne version). */
export async function avantRaccord({ zones, parent: nomParent, enfant: nomEnfant, porte, paquet, sansAtlas = false }) {
  const parent = zones.find(z => z.nom === nomParent);
  if (!parent) throw new Error(`parent inconnu : ${nomParent}`);
  const enfant = zones.find(z => z.nom === nomEnfant), nom = nomEnfant ?? '(enfant)';
  const lien = enfant && liens(zones).find(q => q.a && ((q.a === parent && q.b === enfant) || (q.b === parent && q.a === enfant)));
  porte ??= enfant && (enfant.parent === parent.nom ? enfant : parent.parent === enfant.nom ? parent : lien);
  const lignes = [], alleger = [], impossible = [];
  const pp = paquet ?? (await charger(nomParent)).paquet;
  const budget = (cat, p, role, deja) => {
    const r = restes(cat, p), besoin = RESERVE[role];
    lignes.push(`${cat.nom} v${p.version}${role === 'parent' ? ' (parent)' : ' (enfant)'} : reste / raccord médian`);
    for (const k of Object.keys(besoin)) {
      const manque = (deja ? 0 : besoin[k]) - r[k];
      lignes.push(`  ${NOMS[k]} : ${nb(r[k])} / ${deja ? 'déjà dessiné' : nb(besoin[k])}${manque > 0 ? `  <- manque ${nb(manque)}` : ''}`);
      if (manque > 0) alleger.push(`${cat.nom} : ${nb(manque)} ${NOMS[k]}`);
    }
  };
  const dessine = (p, debut) => p.mailles.some(m => debut.test(m.nom));
  budget(parent, pp, 'parent', dessine(pp, new RegExp(`^(loin|porte)-${nom}(-|$)`)));
  let pe = null;
  if (enfant) { pe = (await charger(enfant.nom)).paquet; budget(enfant, pe, 'enfant', dessine(pe, /^repli(-|$)/)); }
  else lignes.push(`enfant à dessiner : garder pour sa vue du parent ${nb(RESERVE.enfant.triangles)} triangles et ${RESERVE.enfant.appels} appels`);
  if (!sansAtlas) lignes.push(...await atlas(zones, parent, pp, enfant));

  if (!porte) lignes.push('porte : inconnue, voisins et BORNE_M non jugés (--porte x,y,nx,ny)');
  else {
    const n = Math.hypot(porte.nx, porte.ny), p = { x: porte.x, y: porte.y, nx: porte.nx / n, ny: porte.ny / n };
    const v = voisins(zones, parent, nom, p);
    if (!v.length) lignes.push(`voisins à ${ENTRE_PORTES} m de la porte : aucun`);
    for (const q of v) {
      const carrefour = parent.carrefour ?? [], place = carrefour.length + [q.nom, nom].filter(n => !carrefour.includes(n)).length <= CARREFOUR_MAX;
      lignes.push(`voisin ${q.nom}, porte à ${Math.round(q.d)} m${q.rasante ? ` (rasante ${q.rasante})` : ''} : en vue de ${Math.round(100 * q.part)} % du sol du parent à ${AUPRES} m de la porte${q.part > 0 ? ' (à vérifier en marchant : il doit céder, sinon `rasante`)' : ''}`);
      if (q.refusee) lignes.push(place ? `  porte refusée par la règle \`catalogue\` : carrefour de ${parent.nom} à déclarer avec ${q.nom} et ${nom}` : `  porte refusée et carrefour plein`);
      if (q.refusee && !place) impossible.push(`porte à ${Math.round(q.d)} m de celle de ${q.nom}, en vue ou trop près, et le carrefour de ${parent.nom} est plein (${CARREFOUR_MAX})`);
    }
    const bord = BORNE_M - Math.max(...(enfant ? enfant.aire.flatMap(([x, y, hw, hh]) => [Math.abs(x) + Math.max(hw, hh), Math.abs(y) + Math.max(hw, hh)]) : [Math.abs(p.x), Math.abs(p.y)]));
    lignes.push(`BORNE_M ${BORNE_M} : ${enfant ? 'aire de l\'enfant' : 'porte'} à ${Math.round(bord)} m de la borne${bord < 0 ? '  <- AU-DELÀ' : ''}`);
    if (bord < (enfant ? 0 : 20)) impossible.push(`au-delà de BORNE_M ${BORNE_M} : la monter d'abord (protocole, serveur)`);
  }
  lignes.push(enfant ? `ZONES_PROTO ${ZONES_PROTO} : ${enfant.nom} demande ${enfant.proto}, ${enfant.proto > ZONES_PROTO ? 'à monter' : 'rien à monter'}`
    : `ZONES_PROTO : à monter à ${ZONES_PROTO + 1} pour un lieu neuf (serveur à redéployer à la main)`);
  const code = impossible.length ? 3 : alleger.length ? 1 : 0;
  lignes.push(code === 3 ? `VERDICT : IMPOSSIBLE (${impossible.join(' ; ')})` : code === 1 ? `VERDICT : À ALLÉGER D'ABORD (${alleger.join(' ; ')})` : 'VERDICT : POSSIBLE');
  return { lignes, code };
}
