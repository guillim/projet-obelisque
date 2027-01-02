"""T769 : les devantures dessinées une à une (`numeros/`) dans un lieu dont la fiche place les commerces (`style.commerces`, `arcades` d'un hôtel) et qui prend ses
boutiques dans `boutiques.py` : `havre` d'abord. Même contrat que `vignon` (docs/lieux/devantures.md) ; un lieu sans fichier de numéro garde `boutiques.py` tel quel."""
import boutiques as BO
import fiches
import numeros

H_ARCADE = 5.5                                                                     # sous la corniche de l'hôtel (`facade_gare.hotel`)
L_ARCADE = 3.0                                                                     # largeur du vide d'une arcade, son verre 45 cm derrière le nu du mur


def module(lieu):
    """Ce qui donne `Boutiques` au constructeur : `boutiques`, ou les siennes si des fichiers de `numeros/` disent `LIEU = lieu`."""
    NU = numeros.charger(lieu)
    return type('Numerotees', (), {'Boutiques': staticmethod(lambda *a: Boutiques(NU, hd(lieu), *a))}) if NU.fichiers else BO


def hd(lieu): return {q['cle'] for q in fiches.fiches()[lieu]['paquet'].get('pres', [])}


def inscrire(NU, connues, pres=()):
    """Met dans `BOUTIQUES`, le temps d'une construction, la pièce de chaque boutique dessinée ; elle n'a plus ni enseigne, ni store, ni drapeau de série."""
    lignes = {q.get('clef', cle): (cle, f, q) for cle, (f, q) in NU.lignes.items() if isinstance(q, dict)}; qui = {cle: f for f, m in NU.fichiers for cle in m.FACADES}
    suivies = {cle for _, m in NU.fichiers for cle in getattr(m, 'HD', ())}        # T1397 : `HD = ('cle',)` dit que la HD a été dessinée d'après cette façade ; elle reste, et sa vitrine prend la photo
    for cle, f in qui.items():
        de, _, q = lignes.get(cle, (cle, f, {}))
        if cle not in suivies and {cle, de} & set(pres): numeros.stop('%s : %s a une devanture HD, sa devanture simple en est la photo (docs/lieux/devantures-hd.md) : c’est la HD qu’on change' % (f, de))
        if not (de in connues and de in BO.BOUTIQUES) and not ('metier' in q and 'rang' in q and ('place' in q or 'arcades' in q)): numeros.stop('%s : %s n’est pas une boutique du lieu ; une boutique ajoutée donne dans LIGNES `place` ou `arcades`, `metier` et `rang`' % (f, de))
        b = {**(BO.BOUTIQUES[de] if de in connues and de in BO.BOUTIQUES else BO.B(None, 'T', (128, 128, 128))), **{k: v for k, v in q.items() if k in ('metier', 'rang', 'rang0', 'fond', 'pieces', 'terrasse')}}
        # un autre métier reprend le décor du sien, pas celui du disparu
        if 'metier' in q: b.update({k: q.get(k) for k in ('fond', 'pieces')})
        if b['metier'] not in BO.PV.METIERS or b['rang'] not in BO.PROF: numeros.stop('%s : %s : métier « %s » ou rang « %s » inconnu (`METIERS`, `PROF`)' % (f, cle, b['metier'], b['rang']))
        BO.BOUTIQUES[cle] = {**b, 'ens': None, 'store': None, 'dr': None, 'faste': False}


class Boutiques(BO.Boutiques):
    def __init__(self, NU, pres, V, O, liste, passage=False, arcades=(), plus=None):
        self.NU, self.faites = NU, set(); inscrire(NU, {q[-1] for q in liste} | set(arcades), pres); sous = [q[-1] for q in NU.regler([[cle] for cle in arcades], True)]
        prises = {*(plus or {}), *BO.PV.pieces(), *(p + q[k] for q in BO.BOUTIQUES.values() for p, k in (('ens-', 'ens'), ('', 'dr')) if q[k])}
        super().__init__(V, O, NU.regler(liste), passage, sous, {**(plus or {}), **NU.images(prises)})

    def sur(self, *g):
        r = super().sur(*g)
        for (a0, a1, a), (b0, b1, b) in zip(r, r[1:]):
            if b0 < a1 - 0.02 and {a, b} & set(self.NU.facades): numeros.stop('%s et %s se recouvrent de %.2f m sur leur front : corriger `place`' % (a, b, a1 - b0))
        return r

    def dessiner(self, F, s0, s1, h, cle, pierre):
        F.arches = []; self.faites.add(cle); self.NU.facades[cle](F, s0, s1, h) if cle in self.NU.facades else super().dessiner(F, s0, s1, h, cle, pierre)

    def arcades(self, a, b, jour, n, liste):
        """Un seul appel par boutique, d'un axe de pile à l'autre ; `F.arches` [(début, fin)] : le vide de chacune de ses arcades."""
        L = self.NU.regler(liste, True); pris = {}
        for i, j, cle in L:
            for k in range(i, j + 1):
                if not 0 <= k < n or k in pris and {cle, pris[k]} & set(self.NU.facades): numeros.stop('%s : l’arcade %d %s' % (cle, k, 'est à ' + pris[k] if k in pris else 'n’existe pas (0 à %d)' % (n - 1)))
                pris[k] = cle
        super().arcades(a, b, jour, n, [q for q in L if q[2] not in self.NU.facades])
        F = BO.Devanture(self.E[1], a, b, self, jour); p = F.L / n
        for i, j, cle in L:
            if cle in self.NU.facades: self.faites.add(cle); F.arches = [((k + 0.5) * p - L_ARCADE / 2, (k + 0.5) * p + L_ARCADE / 2) for k in range(i, j + 1)]; self.NU.facades[cle](F, i * p, (j + 1) * p, H_ARCADE)

    def rendre(self, *a):
        """Une devanture que rien n'a posée arrête la construction : sa `place` n'est sur aucun front (le point du milieu, à moins de 2 m du mur)."""
        absentes = [(f, cle) for f, m in self.NU.fichiers for cle in m.FACADES if cle not in self.faites]
        if absentes: numeros.stop(' ; '.join('%s : %s n’est posée sur aucun front du lieu, corriger `place`' % q for q in absentes))
        return super().rendre(*a)
