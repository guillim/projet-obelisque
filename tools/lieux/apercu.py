"""T1040 : les devantures d'UN fichier de `numeros/`, sans bâtir le lieu (docs/lieux/devantures.md, « L'aperçu »). Appelé par `npm run apercu` (client/).

  python3 tools/lieux/apercu.py <lieu> <fichier de numéro> <sortie.txt>

Écrit un petit paquet ZON1 (les devantures du numéro seules, à leur place) et rend en JSON, sur la dernière ligne, les boîtes et le poids de chacune.
Les fronts, les vides et les boîtes d'ombre viennent d'une construction du lieu arrêtée avant ses sols (`notes`), gardée tant que rien de ce qui place un commerce ne change.
Rien d'ici n'est lu par une construction : le paquet du lieu ne peut pas en changer."""
import copy, hashlib, io, json, math, os, pickle, subprocess, sys, tempfile, types

ICI = os.path.dirname(os.path.abspath(__file__)); COMMUN, CARTE = os.path.join(ICI, 'commun'), os.path.join(ICI, '..', 'map'); sys.path[:0] = [COMMUN, CARTE]
import fiches, numeros  # noqa: E402

CACHE = os.environ.get('APERCU_CACHE') or os.path.join(tempfile.gettempdir(), 'obelisque-apercu')


def stop(texte): raise SystemExit('apercu : ' + texte)


def pret(lieu):
    """Le style de la fiche ; refuse un lieu dont les boutiques ne passent pas par `boutiques_numeros.py`."""
    F = fiches.fiches()
    if lieu not in F: stop('lieu inconnu : %s' % lieu)
    st = F[lieu]['paquet'].get('style', {})
    if isinstance(st.get('boutiques'), str) or st.get('boulevard') or 'commerces' not in st:
        stop('%s a son propre constructeur de boutiques : l’aperçu ne connaît que les lieux de `boutiques_numeros.py` (havre, pepiniere, amsterdam…) ; bâtir le lieu' % lieu)
    return st


def module(fichier, lieu):
    """Le fichier du numéro, d'où qu'il vienne, réduit aux clefs du lieu."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('numeros.apercu', fichier); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); L = getattr(m, 'LIEU', None)
    if lieu not in (L if isinstance(L, dict) else (L,)): stop('%s est de %s, pas de %s' % (os.path.basename(fichier), L, lieu))
    return numeros.vue(os.path.basename(fichier), m, lieu) if isinstance(L, dict) else m


def fichiers(lieu, fichier):
    """Les numéros du lieu, celui de l'aperçu à sa place : [(nom, module)]."""
    nom = os.path.basename(fichier); d = {f: m for f, m in _charger(lieu).fichiers if f != nom}; d[nom] = module(fichier, lieu)
    return sorted(d.items())


_charger = numeros.charger


def cle_notes(lieu, NU):
    """Ce qui place un commerce : la fiche, le relevé, le code qui bâtit, et la place que chaque numéro demande. Ni les dessins ni les plaques."""
    h = hashlib.sha1(json.dumps([lieu, sorted((k, q.get('clef', k), q.get('place'), q.get('arcades')) if isinstance(q, dict) else (k,) for k, (_, q) in NU.lignes.items())]).encode())
    src = [os.path.join(fiches.LIEUX, lieu, f) for f in ('fiche.json', 'rangees.json')] + [os.path.join(CARTE, 'data', lieu + e) for e in ('.osm', '.json')]
    src += [os.path.join(d, f) for d in (COMMUN, CARTE) for f in sorted(os.listdir(d)) if f.endswith('.py')]
    for f in src:
        if os.path.exists(f): h.update(os.path.basename(f).encode() + open(f, 'rb').read())
    return h.hexdigest()[:16]


def noter(lieu, fichier, sortie):
    """La construction ordinaire, arrêtée dès que les commerces, les murs et le mobilier de la rue sont posés : où chaque front met ses boutiques."""
    F = fichiers(lieu, fichier); numeros.charger = lambda l, *a: numeros.Numeros(F) if l == lieu else _charger(l, *a)
    import boutiques_numeros as BN
    origine = BN.module; tenu = {}

    def finir():
        b = tenu['b']; n = tenu['n']; n.update(ombres=[[float(v) for v in q] for q in tenu['O'].b], reglages={k: getattr(b, k) for k in ('glace', 'flancs', 'axe_max') if getattr(b, k, None) is not None})
        t = sortie + '.%d' % os.getpid(); json.dump(n, open(t, 'w'), default=float); os.replace(t, sortie); sys.stdout.flush(); os._exit(0)

    def instrumente(l):
        def f(V, O, liste, passage=False, arcades=(), *a):
            b = origine(l).Boutiques(V, O, liste, passage, arcades, *a); n = dict(liste=[list(q) for q in liste], arcades=list(arcades), fronts=[], poser=[], arcs=[]); tenu.update(b=b, n=n, O=O); sur, poser, arc = b.sur, b.poser, b.arcades

            def note_sur(*g):
                if list(g) not in n['fronts']: n['fronts'].append(list(g))
                return sur(*g)

            def note_poser(g, vides, pierre): n['poser'].append([list(g), [list(q) for q in vides]]); poser(g, vides, pierre)
            def note_arc(p, q, jour, k, li): n['arcs'].append([list(p), list(q), list(jour), k, [list(v) for v in li]]); arc(p, q, jour, k, li)
            b.sur, b.poser, b.arcades, b.rendre = note_sur, note_poser, note_arc, lambda *_: finir(); return b
        return types.SimpleNamespace(Boutiques=f)
    BN.module = instrumente
    import zones
    sys.argv = ['zones.py', lieu]; st = pret(lieu)
    if 'repere' in st:
        import zones_outils; from repere import RepereLieu
        zones_outils.tourner_soleil(RepereLieu(*st['repere']).a)
        if 'rasant' in st: zones_outils.raser(st['rasant'])
    import brouillon

    def garder(f):
        def g(self, *a, **k): return finir() if getattr(self, 'nom', None) == lieu else f(self, *a, **k)
        return g
    # les sols, peints et maillés après les commerces, sont la moitié du temps et ne placent rien
    for c in [c for c in vars(brouillon).values() if isinstance(c, type) and 'peindre_sol' in c.__dict__]: c.peindre_sol = garder(c.__dict__['peindre_sol'])
    zones.main()


def notes(lieu, fichier, NU):
    """Les notes du lieu, relues ou refaites : (notes, refaites)."""
    f = os.path.join(CACHE, '%s-%s.json' % (lieu, cle_notes(lieu, NU))); neuf = not os.path.exists(f)
    if neuf:
        os.makedirs(CACHE, exist_ok=True)
        if not any(os.path.exists(os.path.join(CARTE, 'data', lieu + e)) for e in ('.osm', '.json')): stop('le relevé de %s manque (tools/map/data) : `npm run arbre -- %s` depuis client/ le pose' % (lieu, lieu))
        print('apercu : fronts de %s à relever (une fois par changement de place, environ 20 s)' % lieu, file=sys.stderr, flush=True)
        r = subprocess.run([sys.executable, os.path.abspath(__file__), '--notes', lieu, os.path.abspath(fichier), f], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        if r.returncode or not os.path.exists(f): stop('les fronts de %s n’ont pas pu être relevés :\n%s' % (lieu, '\n'.join(r.stdout.strip().splitlines()[-6:])))
    return json.load(open(f)), neuf


class Atelier:
    """Ce qu'il faut pour dessiner une devanture hors du lieu : ombres, repère, réglages."""
    def __init__(self, lieu, N):
        import boutiques, boutiques_numeros, devantures, facades, zones, zones_outils
        from sol_lieu import Occulteurs
        from repere import RepereLieu
        self.BO, self.BN, self.FC, self.Z, self.Relief = boutiques, boutiques_numeros, facades, zones, zones_outils.ReliefRenvoi
        st = pret(lieu); self.N, self.lieu = N, lieu; self.O = Occulteurs(); self.O.b = [tuple(q) for q in N['ombres']]; self.rl = RepereLieu(*st['repere']) if 'repere' in st else None; self.webp = boutiques.webp; peindre = devantures.texture
        self.vides = {q[3]: (g, *q[:3]) for g, v in N['poser'] for q in v}

        def reflet(f=os.path.join(CACHE, 'reflet-%s.pickle' % hashlib.sha1(open(devantures.__file__, 'rb').read()).hexdigest()[:12])):
            # la même texture pour toutes les glaces : 2,6 s à peindre, gardée à côté des notes
            if not os.path.exists(f): t = f + '.%d' % os.getpid(); pickle.dump(peindre(), open(t, 'wb')); os.replace(t, f)
            return pickle.load(open(f, 'rb'))
        devantures.texture = reflet

    def boutiques(self, clefs, NU=None, ligne=None):
        """Une feuille et des étals neufs pour ces clefs seulement ; sans `NU`, la devanture de série de la fiche. `prises` : les images qu'un dessin a lues ; `ligne` : la place d'une boutique que la fiche n'a pas."""
        V = self.Relief(self.O, (1, 1, 1), self.FC.RENVOI, 0.4); liste, arc = ligne or [q for q in self.N['liste'] if q[-1] in clefs], [c for c in self.N['arcades'] if c in clefs]
        B = self.BN.Boutiques(NU, (), V, self.O, liste, False, arc) if NU else self.BO.Boutiques(V, self.O, liste, False, arc)
        for k, v in self.N['reglages'].items(): setattr(B, k, v)
        lire = B.uv; B.prises = set(); B.uv = lambda nom, *a: (B.prises.add(nom), lire(nom, *a))[1]; return B

    def poser(self, B, clefs):
        """Rejoue les fronts et les arcades pour `clefs` ; rend [(clef, boîte dans le repère du lieu, sous des arcades)]."""
        r = []; pierre = lambda a, b, z0, z1: b > a and z1 > z0 and B.V.plan([(a, 0, z0), (b, 0, z0), (b, 0, z1), (a, 0, z1)], self.FC.PIERRE, (0, 1, 0))
        for g in self.N['fronts']:
            ici = []
            for a, b, c in B.sur(*g):
                if c not in clefs: continue
                h = next((q[2] for q in [q for h_, v in self.N['poser'] if h_ == g for q in v] if q[0] < b and q[1] > a), None)
                if h is None and c in self.vides and self.vides[c][0] != g: continue
                ici.append((a, b, 4.0 if h is None else h, c))
            if ici: B.poser(tuple(g), ici, pierre); t = math.atan2(g[3] - g[1], g[2] - g[0]); r += [(c, [g[0], g[1], math.cos(t), math.sin(t), g[4], g[5], a, b, h], False) for a, b, h, c in ici]
        for a, b, jour, n, liste in self.N['arcs']:
            siennes = [q for q in liste if q[2] in clefs]; B.arcades(a, b, tuple(jour), n, siennes); F = self.BO.Devanture(B.E[1], a, b, B, tuple(jour)); p = F.L / n
            r += [(c, [*a, *F.t, *F.n[:2], i * p, (j + 1) * p, self.BN.H_ARCADE], True) for i, j, c in (B.NU.regler(siennes, True) if hasattr(B, 'NU') else siennes)]
        return r

    def rendre(self, B, sans_perte=False):
        self.BO.webp = self.nette if sans_perte else self.webp; M, T, K = B.rendre('seule', False)
        for e in M:
            if self.rl: self.rl.maille(e['m'])
            if e['mat'] == 'z-vitrine': e['m'].a.pop('normal', None); e['m'].attrs.pop('normal', None)
        return [e for e in M if e['m'].tri()], T, K

    @staticmethod
    def nette(rgb, qualite=0):
        """Une petite feuille compressée à 82 perd la teinte des panneaux sombres : l'aperçu garde la couleur écrite."""
        from PIL import Image
        b = io.BytesIO(); Image.fromarray(rgb).save(b, 'WEBP', lossless=True, method=0); return b.getvalue()

    def paquet(self, M, T, K, plus=None): return self.Z.paquet(self.lieu, 0, {'aire': [], 'solides': [], 'trottoirs': []}, {}, M, T, K, (), plus)[0]

    def poids(self, B, siennes):
        """Triangles, octets du paquet et octets de texture d'une devanture ; `siennes` : les images qu'elle est seule à demander. Octets et texture sont approchés."""
        import array, zlib
        M, _, _ = self.rendre(B); brut = b''.join(array.array('f', q).tobytes() for e in M for q in e['m'].a.values()) + b''.join(array.array('H', e['m'].idx).tobytes() for e in M)
        im = [B.images[n][0] for n in sorted(siennes) if n in B.images]; feuille = sum(len(self.webp(q.copy(), 82)) for q in im)
        return dict(tri=sum(e['m'].tri() for e in M), octets=round((len(zlib.compress(brut, 9)) + feuille) * 4 / 3), texture=round(sum(q.shape[0] * q.shape[1] for q in im) * 4 * 4 / 3))


def main(lieu, fichier, sortie):
    st = pret(lieu); m = module(fichier, lieu); nom = os.path.basename(fichier); NU = numeros.Numeros(fichiers(lieu, fichier)); N, neuf = notes(lieu, fichier, NU)
    if 'repere' in st:
        import zones_outils; from repere import RepereLieu
        zones_outils.tourner_soleil(RepereLieu(*st['repere']).a)
        if 'rasant' in st: zones_outils.raser(st['rasant'])
    A = Atelier(lieu, N); lignes = getattr(m, 'LIGNES', {}); avant = {(q.get('clef', k) if isinstance(q, dict) else k): k for k, q in lignes.items()}; connues = {q[-1] for q in N['liste']} | set(N['arcades']); r = {}
    # l'ancienne d'abord : `inscrire` ôte ensuite l'enseigne et le store de série de la clef
    for cle in m.FACADES:
        de = avant.get(cle, cle); r[cle] = dict(ancienne=None)
        if de in connues:
            B = A.boutiques({de})
            if A.poser(B, {de}): r[cle]['ancienne'] = A.poids(B, {n for n in B.prises if n.startswith('ens-')})
    un = lambda clefs: numeros.Numeros([(nom, types.SimpleNamespace(LIEU=lieu, FACADES={k: m.FACADES[k] for k in clefs}, LOIN={k: m.LOIN[k] for k in clefs}, LIGNES={k: q for k, q in lignes.items() if (q.get('clef', k) if isinstance(q, dict) else k) in clefs}, images=m.images))])
    serie = copy.deepcopy(A.BO.BOUTIQUES); images = set(m.images())
    for cle in m.FACADES:
        A.BO.BOUTIQUES.clear(); A.BO.BOUTIQUES.update(copy.deepcopy(serie)); B = A.boutiques({cle, avant.get(cle, cle)}, un([cle])); A.poser(B, {cle, avant.get(cle, cle)}); r[cle].update(images=sorted(B.prises & images), nouvelle=A.poids(B, B.prises & images))
        # boutique ajoutée : son plafond est la devanture ordinaire de son métier, à sa largeur, sans enseigne
        if not r[cle]['ancienne']: B = A.boutiques({cle}, ligne=[q for q in B.NU.regler(A.N['liste']) if q[-1] == cle]); r[cle]['ajoutee'] = True; r[cle]['ancienne'] = A.poids(B, ()) if A.poser(B, {cle}) else None
    A.BO.BOUTIQUES.clear(); A.BO.BOUTIQUES.update(serie); clefs = set(m.FACADES) | {avant.get(c, c) for c in m.FACADES}; B = A.boutiques(clefs, un(m.FACADES)); posees = A.poser(B, clefs)
    if absentes := set(m.FACADES) - {q[0] for q in posees}: stop('%s : %s n’est posée sur aucun front du lieu, corriger `place`' % (nom, ', '.join(sorted(absentes))))
    boites = []
    for cle, (x, y, c, s, nx, ny, a, b, h), arcade in posees:
        q = A.rl; boites.append(dict(cle=cle, arcade=arcade, boite=[*(q.jeu(x, y) if q else (x, y)), *((c * q.c - s * q.s, c * q.s + s * q.c, nx * q.c - ny * q.s, nx * q.s + ny * q.c) if q else (c, s, nx, ny)), a, b, h]))
    # les autres commerces des mêmes fronts : ce qui n'est à personne est un reste de l'ancienne emprise
    memes = [(g, v) for g, v in N['poser'] if any(q[3] in m.FACADES for q in v)]; voisins = []
    for g, v in memes:
        t = math.atan2(g[3] - g[1], g[2] - g[0]); q = A.rl; c, s, nx, ny = math.cos(t), math.sin(t), g[4], g[5]
        voisins += [[*(q.jeu(g[0], g[1]) if q else g[:2]), *((c * q.c - s * q.s, c * q.s + s * q.c, nx * q.c - ny * q.s, nx * q.s + ny * q.c) if q else (c, s, nx, ny)), *w[:3]] for w in v if w[3] not in m.FACADES]
    b64 = A.paquet(*A.rendre(B, True), {'boites': [q['boite'] + [int(q['arcade'])] for q in boites]}); t = sortie + '.%d' % os.getpid(); open(t, 'wb').write(b64); os.replace(t, sortie)
    print(json.dumps(dict(lieu=lieu, fichier=nom, neuf=neuf, boites=boites, voisins=voisins, poids=r, jamais=sorted(images - set().union(*(set(q['images']) for q in r.values()))), paquet=fiches.nom_paquet(lieu, fiches.fiches()[lieu]), octetsMax=fiches.fiches()[lieu]['catalogue']['octetsMax']), ensure_ascii=False, default=float))


if __name__ == '__main__':
    noter(*sys.argv[2:]) if sys.argv[1] == '--notes' else main(*sys.argv[1:])
