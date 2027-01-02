"""T737 (docs/lieux/devantures-hd.md) : les paquets proches des devantures d'un lieu, et leur coupe dans le paquet du lieu.

  python3 tools/lieux/lieu.py <nom> --pres         # les deux, sur le paquet déjà construit, en quelques secondes
  python3 tools/lieux/lieu.py <nom> --pres --refaire-a-part <cle>   # T749 : sur demande du propriétaire, rebâtit aussi cet intérieur à part
  python3 tools/lieux/lieu.py --metier <métier>    # T758 : le métier, puis tous les lieux qui le portent, photos des devantures simples comprises
Une version déjà en ligne dont le paquet change monte toute seule, et l'outil le dit (T758).
  (B1109 : ajouter --accepter-les-changements si le code qui le dessine a changé depuis son paquet)

`paquet.pres` dit où est chaque devanture (contrat du moteur) et jusqu'à quelle hauteur elle remplace la simple (`haut`) ; sa recette est
dans `tools/lieux/<nom>/pres.py` (`RECETTES`). `paquet.pres_coupe` nomme les maillages qui cèdent : `entiers`, triangle par triangle,
seulement ceux qui tiennent dans la boîte de la devanture ; `tailles`, coupés net à ses côtés et à
son plafond (les murs qui passent derrière la glace) ; `fonds`, à ses côtés sur toute leur hauteur (la toile cachée derrière ces murs). Rien ne change à l'image tant qu'aucune devanture proche n'est montrée : les bouts restent dessinés."""
import hashlib, importlib, importlib.util, json, math, os, sys, tempfile

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import numpy as np

import annexe as AN
import avant_photos
import fiches
import pres_auto
import simple_pres
import vues_voisines
import zones as Z
from zones_outils import Maille

DEVANT, DERRIERE, JEU = 1.3, 2.6, 0.12                                            # la boîte d'une devanture : banne comprise, étal simple compris ; `devant` d'une adresse la porte plus loin (T900 : grand store et terrasse)
ROGNE = 0.05                                                                      # les murs taillés s'arrêtent dans l'épaisseur des murs de la pièce
TRIANGLES, OCTETS, TEXTURES = 6000, 400_000, 4 * 1024 * 1024                      # bornes du moteur (shared/zones.ts, `PRES`)


def coins(p):
    """Pied de la façade à gauche puis à droite, vu de la rue."""
    m, t = np.array((p['x'], p['y'])), np.array((-p['ny'], p['nx'])); return m - t * p['demi'], m + t * p['demi']


RIEN = {'aire': [], 'solides': [], 'trottoirs': []}, {'gens': [], 'garees': [], 'mobilier': []}
def maille(nom, mat, q, ordre=0, **o):
    q = dict(q); idx = q.pop('idx'); m = Maille({n: v.shape[1] for n, v in q.items()}); m.idx = idx
    for n, v in q.items(): m.a[n] = v.reshape(-1).tolist()
    return dict(nom=nom, mat=mat, m=m, plans=1, ordre=ordre, **o)
def triangles(mailles): return sum(len(m['m'].idx) // 3 for m in mailles)


def metier(nom, adresses=False):
    """`adresses` (T758, `--metier`) : tous ses lieux sont refaits à la suite ; sa version monte si elle est en ligne, au lieu de refuser. T741 : le paquet d'un métier : son atlas, et ses pièces dans leur repère, éclairées dans sa boutique modèle. Rend ce qu'une adresse en compte."""
    fiche = dict(fiches.metiers().get(nom) or {'version': 1}); P, mat, mailles, faire = atelier_metier(nom, fiche); b64 = faire()
    if adresses and fiches.change_en_ligne(fiches.nom_metier(nom, fiche['version']), b64): enlever(fiches.nom_metier(nom, fiche['version'])); fiche['version'] = fiches.monter(nom); b64 = faire()
    f = os.path.join(fiches.SORTIE, fiches.nom_metier(nom, fiche['version'])); sha = hashlib.sha256(b64).hexdigest()
    usage, publie, ici = [n for n, _ in fiches.adresses_du_metier(nom)], fiches.en_ligne(os.path.basename(f)), open(f, 'rb').read() if os.path.exists(f) else None
    if publie not in (None, b64) or (ici not in (None, b64) and len(usage) > 1 and not adresses):      # pas encore en ligne et une seule adresse : il se refait librement
        raise SystemExit('métier %s v%d : son paquet change, et %s : monter `version` dans metiers.json et celle de ses adresses (%s), ou lancer `python3 tools/lieux/lieu.py --metier %s`, qui fait tout' % (nom, fiche['version'], 'il est déjà en ligne' if publie not in (None, b64) else '%d devantures s\'en servent' % len(usage), ', '.join(sorted(set(usage))), nom))
    if len(b64) > OCTETS: raise SystemExit('métier %s : %d octets sur %d' % (nom, len(b64), OCTETS))
    print('métier %s : %d pièces, %d triangles, %d octets, %.2f Mio de textures' % (nom, len(mailles), triangles(mailles), len(b64), P.octets() / 1048576)); fiches.ecrire(f, b64)
    fiches.ecrire_metiers({**fiches.metiers(), nom: {'version': fiche['version'], 'sha256': sha}}); return {'version': fiche['version'], 'sha': sha[:12], 'mat': mat['nom'], 'gpu': P.octets(), 'tri': {m['nom']: triangles([m]) for m in mailles}}


def atelier_metier(nom, fiche):
    """La palette, le matériau, les maillages du métier et de quoi en faire le paquet, à la version que dit `fiche` à l'appel ; rien n'est écrit."""
    A = importlib.import_module('metier_' + nom).modele(); P = A.palettes[-1]; tex, mat = P.textures(); mailles = [maille(n, mat['nom'], q, modele=True) for n, q in A.pieces().items()]
    return P, mat, mailles, lambda: Z.paquet('metier-' + nom, fiche['version'], *RIEN, mailles, tex, [mat])[0]


def enlever(f):
    f = os.path.join(fiches.SORTIE, f)
    if os.path.exists(f): os.remove(f)


def refaire_metier(nom):
    """T758 : le métier, et la place faite à ses adresses : celles bâties pour un autre paquet que le sien s'effacent, avec une version de plus si elles sont en ligne."""
    if nom not in fiches.modules_metiers(): raise SystemExit('métier inconnu : %s (%s) : il lui faut tools/lieux/commun/metier_%s.py' % (nom, ', '.join(fiches.modules_metiers()), nom))
    tous, l = fiches.fiches(), fiches.adresses_du_metier(nom)
    for n in sorted({n for n, _ in l}): fiches.verifier_a_part(n, tous[n])         # avant d'écrire quoi que ce soit
    m = metier(nom, True)
    for n, p in l:
        f = '%s-pres-%s-v%d.txt' % (n, p['cle'], p['version']); ici = os.path.join(fiches.SORTIE, f)
        if os.path.exists(ici) and AN.lire(ici)[0].get('metier') != {'nom': nom, 'version': m['version'], 'sha': m['sha']}:
            enlever(f)
            if fiches.en_ligne(f, sans_git=False) is not None: fiches.monter(n, p['cle'])


def assembler(nom, p, A, metiers):
    """Le paquet d'une adresse, de son atelier cuit : (de quoi le refaire à la version de `p`, ses octets, triangles et textures comptés, métier compris). Rien n'est écrit."""
    lus = A.mailles(); tex, mats = A.textures(); plus, tri, gpu, m = None, 0, A.octets_textures(), metiers.get(p.get('metier'))
    if bool(m) != (len(A.palettes) > 1): raise SystemExit('%s : la fiche et la recette ne disent pas le même métier' % p['cle'])
    if m:                                                                          # T741 : le dedans est au métier, ses pièces ne sont ici qu'une liste de places
        mats.insert(1, dict(nom=m['mat'])); plus = {'metier': {'nom': p['metier'], 'version': m['version'], 'sha': m['sha']}, 'pieces': [[n, *(round(v, 3) for v in q)] for n, *q in A.poses]}; tri = sum(m['tri'][q[0]] for q in A.poses); gpu += m['gpu']
    mailles = [maille('pres-%s%s' % (p['cle'], '-voile' if k == len(lus) - 1 else '-dedans' * k), mats[k]['nom'], q, min(k, 1)) for k, q in enumerate(lus)]
    faire = lambda: Z.paquet('%s-pres-%s' % (nom, p['cle']), p['version'], *RIEN, mailles, tex, [q for q in mats if 'base' in q], plus=plus)[0]; b64 = faire(); tri += triangles(mailles)
    return faire, b64, tri, gpu


def paquet(nom, p, recettes, metiers):
    if p.get('auto'): faire, b64, tri, gpu, compte = pres_auto.assembler(nom, p, metiers)      # T995
    else: recette, plafond = recettes.RECETTES[p['cle']]; A = recette(*coins(p)); A.cuire(recettes.PROF, plafond); faire, b64, tri, gpu = assembler(nom, p, A, metiers); compte = A.compte
    fichier = lambda: '%s-pres-%s-v%d.txt' % (nom, p['cle'], p['version'])
    print('%s : %d triangles, %d octets, %.2f Mio de textures ; %s' % (p['cle'], tri, len(b64), gpu / 1048576, compte))
    if tri > TRIANGLES or len(b64) > min(OCTETS, p.get('octetsMax', OCTETS)) or gpu > TEXTURES: raise SystemExit('%s : AU-DESSUS DES BORNES (%d triangles, %d octets)' % (p['cle'], TRIANGLES, OCTETS))
    if fiches.change_en_ligne(fichier(), b64): enlever(fichier()); p['version'] = fiches.monter(nom, p['cle']); b64 = faire()
    fiches.ecrire(os.path.join(fiches.SORTIE, fichier()), b64)
    if 'aPart' in p: p['aPart']['sha256'] = hashlib.sha256(b64).hexdigest(); fiches.noter_a_part(nom, p['cle'], p['aPart']['sha256']); fiches.noter_verrou(nom, p)


def tailler(A, faces, repere, plans, pied=0.3):
    """Coupe les faces convexes au bord de la pièce : (sommets, ce qui est dedans, ce qui reste). Une face que la pièce ne touche pas reste entière."""
    A = {k: [v] for k, v in A.items()}; P = [tuple(q) for q in repere(A['position'][0])]; coupes, dedans, dehors = {}, [], []
    def sommet(i, j, t):
        cle = (min(i, j), max(i, j))
        if cle not in coupes or abs(coupes[cle][1] - (t if i < j else 1 - t)) > 1e-6:
            for v in A.values(): plat = np.concatenate(v); v[:] = [plat, (plat[i] + (plat[j] - plat[i]) * t)[None].astype(np.float32)]
            P.append(tuple(np.array(P[i]) + (np.array(P[j]) - np.array(P[i])) * t)); coupes[cle] = (len(P) - 1, t if i < j else 1 - t)
        return coupes[cle][0]
    for f in faces:
        q = np.array([P[i] for i in f]); d = plans(q); f = list(map(int, f))
        if (d > -1e-3).all(0).any() or q[:, 2].max() < pied: dehors.append(f); continue      # tout entier d'un côté, ou le sol
        ici, bords = f, []
        for k in range(d.shape[1]):
            v = plans(np.array([P[i] for i in ici]))[:, k]; dans, hors = [], []
            for n, i in enumerate(ici):
                j, a, b = ici[(n + 1) % len(ici)], v[n], v[(n + 1) % len(ici)]
                if a < 1e-3: dans.append(i)
                if a > -1e-3: hors.append(i)
                if min(a, b) < -1e-3 and max(a, b) > 1e-3: x = sommet(i, j, a / (a - b)); dans.append(x); hors.append(x)
            if len(hors) > 2 and v.max() > 1e-3: bords.append(hors)
            ici = dans if v.min() < -1e-3 else []
            if len(ici) < 3: break
        if len(ici) > 2: dedans.append(ici); dehors += bords
        else: dehors.append(f)
    return {k: np.concatenate(v) for k, v in A.items()}, dedans, dehors


def paquet_du_lieu(nom, fiche):
    """Où est le paquet du lieu ; à une nouvelle version, c'est le dernier construit, sous son nouveau nom."""
    chemin = os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche))
    if not os.path.exists(chemin):
        v = next(v for v in range(fiche['paquet']['version'] - 1, 0, -1) if os.path.exists(os.path.join(fiches.SORTIE, '%s-v%d.txt' % (nom, v)))); os.rename(os.path.join(fiches.SORTIE, '%s-v%d.txt' % (nom, v)), chemin)
    return chemin


def couper(nom, fiche, doc, binaire, chemin):
    """Range à la fin des maillages du lieu, sous `pres/<cle>`, ce que chaque devanture proche remplace. Garde les coupes des annexes ; relancer refait la même. Écrit `chemin`, laisse `doc`."""
    regle = pres_auto.regle_de(fiche, doc['mailles']); prof = charger(nom).PROF; percees = [p['cle'] for p in fiche['paquet']['pres'] if p.get('auto') or p.get('perce')]; autos = pres_auto.releve(nom) if any(p.get('auto') for p in fiche['paquet']['pres']) or percees and os.path.exists(pres_auto.fichier(nom)) else {}; doc = json.loads(json.dumps(doc))
    neufs, avant = {}, sum(m['tri'] for m in doc['mailles'])
    salles = [('pres/' + c, r, *v) for c, r in pres_auto.pieces(nom, {c: autos[c] for c in percees if c in autos}).items() for v in ((), (autos[c],))]      # la pièce, puis l'ouverture entre les piles
    salles += list(pres_auto.pieces(nom, {'pres/' + p['cle']: dict(zip('ab', coins(p))) for p in fiche['paquet']['pres'] if p.get('perce') and p['cle'] not in autos}).items())      # T1398 : une façade refaite par numéro n'a pas de relevé, sa pièce se prend sur sa largeur
    for m in doc['mailles']:
        if m['nom'] not in regle['entiers'] + regle['tailles'] + regle['fonds'] + regle['decor']:
            if autos and m in pres_auto.dessinees(doc) and (x := pres_auto.ouvrir_maille(m, binaire, salles)): neufs[m['nom']] = x      # B1477 : un lointain du lieu, qui traverse une pièce posée toute seule
            continue
        pl, size = bool(m.get('plans')), 4 if m['u32'] else 2
        A = {k: AN.tableau(binaire, o, n, '<f4', 4 * c if pl else 0).reshape(-1, c) for k, (o, n, c) in m['att'].items()}; idx = AN.tableau(binaire, *m['idx'], '<u%d' % size, size if pl else 0).astype(int).reshape(-1, 3)
        bouts, o = [], len(idx) - sum(n for _, n in m.get('coupes', [])); tete = [idx[:o]]
        for c, n in m.get('coupes', []): (tete if c.startswith('pres/') else bouts).append(idx[o:o + n] if c.startswith('pres/') else (c, idx[o:o + n])); o += n
        for v in (autos[p['cle']] for p in fiche['paquet']['pres'] if p.get('auto') and m['nom'] in regle['entiers'] + regle['decor']):      # B1484 : la coupe d'une porte voisine emportait un triangle de fond de vitrine, et la simple s'ouvrait sur la rue d'à côté
            r = pres_auto.pieces(nom, {'v': v})['v']; dedans = lambda i: ((q := pres_auto.au_mur(A['position'][:, :3][i], r))[..., 0] > 0.1).all(1) & (q[..., 0] < r[3] - 0.1).all(1) & (q[..., 1] < 0.1).all(1) & (q[..., 1] > -1.2).all(1) & (q[..., 1].min(1) < -0.3) & (q[..., 2] > 0.1).all(1) & (q[..., 2] < v['zh'] + 0.1).all(1)
            for k, (c, i) in enumerate(bouts):
                if len(i) and (w := dedans(i)).any(): tete.append(i[w]); bouts[k] = (c, i[~w])
        bouts = [x for x in bouts if len(x[1])]
        reste, neuves = [list(f) for f in np.concatenate(tete)], []                 # des faces convexes, remises en triangles à la fin
        for p in fiche['paquet']['pres']:
            if m['nom'] in regle['decor'] and not p.get('auto'): continue
            a, b = coins(p); t = (b - a) / np.linalg.norm(b - a); n = np.array((p['nx'], p['ny']))
            def repere(P): q = np.stack([P[:, 0], -P[:, 2]], 1) - a; return np.stack([q @ t, q @ n, P[:, 1]], 1)
            if m['nom'] in regle['tailles'] + regle['fonds']:
                L, haut = 2 * p['demi'], p['haut'] - 0.1 if m['nom'] in regle['tailles'] else 99
                plans = lambda q: np.stack([q[..., 2] - haut, ROGNE - q[..., 0], q[..., 0] - L + ROGNE, q[..., 1] + 0.02, -prof - 0.02 - q[..., 1]], -1)      # > 0 : hors de la pièce ; la hauteur d'abord, le haut du mur n'est plus recoupé
                A, pris, reste = tailler(A, reste, repere, plans)
            else:
                q = repere(A['position'])[np.array(reste)]; ici = ((q[..., 0] > -JEU) & (q[..., 0] < 2 * p['demi'] + JEU) & (q[..., 1] > -DERRIERE) & (q[..., 1] < p.get('devant', DEVANT)) & ((q[..., 2] < p['haut']) | (q[..., 1] > 0.08) & (q[..., 2] < p.get('drapeau', 0)))).all(1)      # `drapeau` (T971) : l'enseigne en drapeau dépasse le haut de la boutique ; restée, on voyait les deux
                if p.get('auto'): ici = pres_auto.cede(q, autos[p['cle']], pres_auto.verre(doc, m))
                elif p.get('flancs') or fiche['paquet'].get('style', {}).get('flancs'):      # T934, ou pour une seule adresse (T1397) : une face posée sur le joint et tournée vers la boutique est le flanc de la voisine ; cédée, il se rouvrait dès que la HD se montrait
                    vers = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 0]     # repère inversé (long du mur, rue, haut) : négatif = tournée vers les s croissants
                    ici &= ~(((abs(q[..., 0]) < JEU).all(1) & (vers < -1e-9)) | ((abs(q[..., 0] - 2 * p['demi']) < JEU).all(1) & (vers > 1e-9)))
                pris, reste = [[f for f, v in zip(reste, ici) if v == k] for k in (True, False)]
            if len(pris): neuves.append(('pres/' + p['cle'], pris))
        if salles and m['nom'] in regle['entiers'] + regle['decor'] and not pres_auto.verre(doc, m):      # T1056 : un flanc d'immeuble rangé avec le décor des boutiques (`vignon-mobilier2`) : ni `cede`, qui prend des faces entières, ni la taille des murs ne le voyait
            A, reste, pris = pres_auto.percer(A, reste, salles); neuves = [(c, l + pris.pop(c, [])) for c, l in neuves]; neuves += pris.items()
        eventail = lambda l: np.array([(f[0], a, b) for f in l for a, b in zip(f[1:], f[2:])], int).reshape(-1, 3)
        reste, neuves = eventail(reste), [(c, eventail(l)) for c, l in neuves]; bouts += neuves; m.pop('coupes', None); tout = np.concatenate([reste, *(s for _, s in bouts)])
        sert, tout = np.unique(tout, return_inverse=True); neufs[m['nom']] = ({k: v[sert] for k, v in A.items()}, tout.reshape(-1, 3))      # sans les sommets d'essai des faces restées entières
        if bouts: m['coupes'] = [[k, len(s)] for k, s in bouts]
    octets = AN.ecrire(doc, binaire, neufs, chemin)
    print('%s, sans ses photos : %d octets, %d triangles (%+d) ; cèdent %s' % (nom, octets, sum(m['tri'] for m in doc['mailles']), sum(m['tri'] for m in doc['mailles']) - avant, {p['cle']: {m['nom']: n for m in doc['mailles'] for c, n in m.get('coupes', []) if c == 'pres/' + p['cle']} for p in fiche['paquet']['pres']}))


def charger(nom):
    s = importlib.util.spec_from_file_location('pres_' + nom, os.path.join(ICI, '..', nom, 'pres.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def construire(nom, paquets=True, refaire=(), accepter=False):
    fiche = fiches.fiches()[nom]; gardees = fiches.verifier_a_part(nom, fiche, refaire, accepter); pres_auto.verifier(nom, fiche['paquet']['pres'])      # T1064 : avant d'écrire quoi que ce soit
    for p in fiche['paquet']['pres']:
        if p['cle'] in gardees: print('%s : intérieur à part (%s, %s), gardé tel quel' % (p['cle'], p['aPart']['demande'], p['aPart']['date']))
    if paquets:
        recettes, l = charger(nom), [p for p in fiche['paquet']['pres'] if p['cle'] not in gardees]; noms = sorted({p['metier'] for p in l if p.get('metier')})
        for n in noms: fiches.verifier_versions(n)                                # avant d'écrire quoi que ce soit
        m = {n: metier(n) for n in noms}; [paquet(nom, p, recettes, m) for p in l]
    f = fiches.nom_paquet(nom, fiche); ici = paquet_du_lieu(nom, fiche); doc, b = avant_photos.lire(nom, ici)      # T758 : toujours depuis le lieu d'avant ses photos (B1161)
    doc, b, _ = pres_auto.ouvrir_chez(nom, doc, b)      # B1477 : ses murs cachés qui traversent une boutique d'un voisin
    doc, b, _ = vues_voisines.oter(nom, doc, b)         # T1351 : ses vues lointaines d'une rue dont les photos ont ôté des joues
    with tempfile.TemporaryDirectory() as d:
        coupe, neuf = (os.path.join(d, x) for x in ('coupe.txt', 'neuf.txt')); couper(nom, fiche, doc, b, coupe)
        if simple_pres.peindre(nom, fiche, coupe, ici, neuf, sum(m['tri'] for m in doc['mailles'])): octets = avant_photos.noter(nom, doc, b, neuf); print('%s : lieu d\'avant les photos gardé, %d octets' % (nom, octets))
        doc, b = AN.lire(neuf); doc['version'] = fiche['paquet']['version']; AN.ecrire(doc, b, {}, ici, serre=AN.serree(fiche['paquet'].get('pres_coupe', {})))
    if fiches.change_en_ligne(f, open(ici, 'rb').read()):
        doc, b = AN.lire(ici); doc['version'] = fiche['paquet']['version'] = fiches.monter(nom); AN.ecrire(doc, b, {}, os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche)), serre=AN.serree(fiche['paquet'].get('pres_coupe', {}))); enlever(f)
    fiches.empreinte(nom, fiche)
    for n in vues_voisines.voisins_a_recouper(nom):
        construire(n, paquets=False) if fiches.fiches()[n]['paquet'].get('pres') else pres_auto.ouvrir_lieu(n)


if __name__ == '__main__': refaire_metier(sys.argv[2]) if sys.argv[1] == '--metier' else construire(sys.argv[1], '--coupe' not in sys.argv, [a.split('=', 1)[1] for a in sys.argv if a.startswith('--refaire-a-part=')], '--accepter-les-changements' in sys.argv)
