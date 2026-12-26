#!/usr/bin/env python3
"""Une seule entrée pour un lieu (T362, docs/lieux/fiche.md) : relevé, construction, catalogue, compte rendu.

  python3 tools/lieux/lieu.py <nom> [--releve]          # reconstruit le paquet et shared/lieux/ (--releve : retélécharge d'abord)
  python3 tools/lieux/lieu.py <nom> --nouveau --style rue|boulevard|jardin --cadre x0,x1,y0,y1 [--porte x,y,nx,ny] [--releve]
  python3 tools/lieux/lieu.py --catalogue               # ne refait que shared/lieux/ (aucun relevé)

Repère du jeu : origine = obélisque, x vers le jardin, y vers la Madeleine, mètres. Il faut numpy et pillow (avec WebP).
LIEUX_RACINE=<dossier> : la fiche, le catalogue et le paquet sont écrits là, hors du jeu (essai)."""
import argparse, json, os, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, 'commun'))
sys.path.insert(0, os.path.join(ICI, '..', 'map'))
import fiches as F  # noqa: E402

CARTE = os.path.join(ICI, '..', 'map')

PREMIER_JET = 0.75


def bbox(cadre):
    """Emprise en degrés (ouest, sud, est, nord) d'un cadre du jeu, avec 10 m de marge."""
    from zones import projection
    c = json.load(open(os.path.join(CARTE, 'concorde.json'), encoding='utf-8'))
    lat0, lon0 = c['origin']
    P = projection()
    ex, ny = P((lat0, lon0 + 1e-3)), P((lat0 + 1e-3, lon0))
    det = ex[0] * ny[1] - ny[0] * ex[1]
    x0, x1, y0, y1 = cadre
    pts = [(lon0 + 1e-3 * (x * ny[1] - ny[0] * y) / det, lat0 + 1e-3 * (ex[0] * y - x * ex[1]) / det) for x in (x0 - 10, x1 + 10) for y in (y0 - 10, y1 + 10)]
    return [round(min(p[0] for p in pts), 4), round(min(p[1] for p in pts), 4), round(max(p[0] for p in pts), 4), round(max(p[1] for p in pts), 4)]


def nouveau(nom, cadre, porte, style, hauteur):
    """Fiche d'un brouillon : la sortie et sa fermeture viennent du bord de la place que touche le cadre ; l'aire est écrite par la construction."""
    import plan_lieu as P
    f = os.path.join(F.LIEUX, nom, 'fiche.json')
    if os.path.exists(f): raise SystemExit('ce lieu existe déjà : %s' % f)
    rang = 1 + max((v['rang'] for v in F.fiches().values()), default=0)
    s = P.SORTIES[P.sortie_de(cadre)] if not porte else dict(zip(('x', 'y', 'nx', 'ny'), porte), porte=-1, gorge=5.0, remplace=[])
    pied = style == 'jardin' or s['porte'] < 0
    cat = {'octetsMax': 2 * 1024 * 1024, 'fermeture': 'grille' if s['porte'] < 0 else 'lisses', 'porte': s['porte'], 'proto': 2, **({'pietons': True} if pied else {}), **{k: s[k] for k in ('x', 'y', 'nx', 'ny')}, 'aire': [],
           'carte': {'noms': [[nom.replace('-', ' ').capitalize(), round((cadre[0] + cadre[1]) / 2), round((cadre[2] + cadre[3]) / 2)]], **({'jardin': True} if style == 'jardin' else {})}}
    if s.get('murs'): cat['murs'] = s['murs']
    fiche = {'//': 'Brouillon de lieu.py --nouveau : `aire`, `voile`, `coiffes`, `ecran` sont réécrits à chaque construction, sauf ceux que nomme `style.main`.', 'rang': rang,
             'paquet': {'version': 1, 'constructeur': 'brouillon', 'releve': {'bbox': bbox(cadre), 'cadre': cadre}, 'style': {'genre': style, 'gorge': s['gorge'], 'hauteur': hauteur, **({} if style == 'jardin' else {'maisons': True})}},
             'catalogue': {**cat, 'remplace': s['remplace']}}
    os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(json.dumps(fiche, ensure_ascii=False, indent=2) + '\n')


def part_prise(nom, fiche):
    """La plus grande part prise : octets, ou triangles au pire endroit (tout maillage fixe, et les copies à leur niveau de détail)."""
    import base64, struct, zlib
    brut = open(os.path.join(F.SORTIE, F.nom_paquet(nom, fiche)), 'rb').read(); d = zlib.decompress(base64.b64decode(brut)[4:]); n = struct.unpack('<I', d[4:8])[0]; doc = json.loads(d[8:8 + n]); base = 8 + n
    tri = {m['nom']: m['tri'] for m in doc['mailles']}; fixe = sum(m['tri'] for m in doc['mailles'] if not m.get('modele')); C = []
    for i in doc.get('inst', []):
        o, k = i['poses']; v = struct.unpack('<%df' % k, d[base + o:base + o + 4 * k]); C.append(([(v[a], v[a + 2]) for a in range(0, k, 5)], [(0, tri.get(i['modele'], 0))] + [(m, tri.get(q, 0)) for q, m in i.get('niveaux') or []]))
    pire = 0
    for x, z in [(b[0] + a * b[2], -(b[1] + c * b[3])) for b in doc['sim']['aire'] for a in (-0.8, -0.4, 0, 0.4, 0.8) for c in (-0.8, -0.4, 0, 0.4, 0.8)]:
        pire = max(pire, sum([t for m, t in niv if m <= ((x - a) ** 2 + (z - b) ** 2) ** 0.5][-1] for P, niv in C for a, b in P))
    return max((len(brut) / fiche['catalogue']['octetsMax'], 'octets'), ((fixe + pire) / 60000, 'triangles'))


def lancer(*args):
    env = {**os.environ, 'PYTHONPATH': os.pathsep.join([os.path.join(ICI, 'commun'), CARTE])}
    subprocess.run([sys.executable, os.path.join(CARTE, args[0]), *args[1:]], check=True, env=env)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('nom', nargs='?'); a.add_argument('--releve', action='store_true'); a.add_argument('--nouveau', action='store_true'); a.add_argument('--catalogue', action='store_true')
    liste = lambda s: [float(v) for v in s.split(',')]
    a.add_argument('--cadre', type=liste); a.add_argument('--porte', type=liste); a.add_argument('--hauteur', type=float, default=20.0); a.add_argument('--style', choices=('rue', 'boulevard', 'jardin'), default='rue')
    o = a.parse_args()
    if o.catalogue: F.generer(); return
    if not o.nom: a.error('nom du lieu attendu')
    if o.nouveau:
        if not o.cadre: a.error('--nouveau demande --cadre')
        nouveau(o.nom, o.cadre, o.porte, o.style, o.hauteur)
    fiche = F.fiches().get(o.nom) or a.error('lieu inconnu : %s' % o.nom)
    if o.releve:
        # la rue Royale lit l'extrait OpenStreetMap brut ; les autres lieux, le relevé complet de releves.py
        if 'osm_bbox' in fiche['paquet']: lancer('zones.py', o.nom, '--fetch')
        else: lancer('releves.py', o.nom, '--dossier', os.path.join(CARTE, 'data'), '--fetch')
    lancer('zones.py', o.nom)
    if o.nouveau:                                                                  # un premier jet laisse un quart des octets et des triangles aux passes de détail
        for allege in range(1, 5):
            part, quoi = part_prise(o.nom, F.fiches()[o.nom])
            if part <= PREMIER_JET: break
            print('premier jet à %d %% (%s), au-dessus de %d %% : allégé d\'un cran (style.allege %d)' % (100 * part, quoi, 100 * PREMIER_JET, allege))
            f = os.path.join(F.LIEUX, o.nom, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); d['paquet']['style']['allege'] = allege
            open(f, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n'); lancer('zones.py', o.nom)
        print('premier jet : %d %% du plafond (%s), %d %% visés' % (100 * part_prise(o.nom, F.fiches()[o.nom])[0], part_prise(o.nom, F.fiches()[o.nom])[1], 100 * PREMIER_JET))
    F.generer()
    paquet = os.path.join(F.SORTIE, F.nom_paquet(o.nom, fiche))
    n, plafond = os.path.getsize(paquet), fiche['catalogue']['octetsMax']
    print('\n%s : %s, %d octets sur %d%s' % (o.nom, os.path.relpath(paquet, F.RACINE), n, plafond, ' : AU-DESSUS DU PLAFOND' if n > plafond else ''))
    if n > plafond: sys.exit(1)


if __name__ == '__main__':
    main()
