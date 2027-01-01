"""Premier jet d'un lieu neuf (T363, `lieu.py --nouveau`) : les pièces de la bibliothèque posées sur le plan du relevé (plan_lieu.py), selon
le style de la fiche. `rue` : rue de pierre ordonnée ; `boulevard` : large avenue plantée, terrasses, immeubles séparés ; `jardin`.
Deux jeux de textures, jamais ensemble (24 Mo) : `pierre` (façades de l'atlas, platanes) et `parc` (feuillage et pavillons découpés).
Les monuments, œuvres et détails signature restent à la main (docs/lieux/fiche.md)."""
import functools, importlib, json, math, os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import angles as ANG
import facade_gare as FG
import facades as FC
import boutiques as BO
import caches as CA
import chez_voisin as CV
import boutiques_boulevard as BL
import commerces_fiche as CF
import boutiques_numeros
import boutiques_avenue  # noqa: F401  (T616 : les commerces de l'avenue entrent dans `boutiques` et `enseignes_rue`)
import boutiques_georgev  # noqa: F401  (T624 : ceux du lieu `georgev`)
import boutiques_est as BE
import devantures as DV
import maisons as MA
import opera as OP
import plan_lieu as PLN
import siege_banque as SB
import caches as CA
import raccord_lazare as RZ
import raccord as RA
import monument_loin as MO
import voisin as VS
import raccord_loin as RL
import sol_lieu as SL
import salete as SA
import sol_rue as SR
import profil_rue as PR
import trottoirs as TR
import voirie as V
import atlas_magasins as AM
import fermetures as FR
import angle_deco as AD
import facades_paix as FP
import boutiques_garnier  # noqa: F401  (T622 : ses lignes entrent dans `BOUTIQUES`)
import garnier as GAR
import limite as LM
import partage_quai as PQ
import vue_lointaine as VL
import sol_tenu as STN
import garnier_tour as GT
import gare as GA
import impasse as IM
import grand_magasin as GM
import hauteurs as HA
import volumes as VO
import zones_royale_facades as A
import zones_royale_platanes as PL
import rideau_taille as RT
import zones_tuileries_feuil as FE
import zones_tuileries_statues as ST
from commerces import TOILES_CAFE, Commerces
from copies import Moules, chaise_loin, modele, socle_statue
from jardin import GRAVIER, HERBE, TERRE, Bassins, Volumes, arceaux, buis, buvette, haie_basse, massif_solide, mur_balustre, pavillon
from mobilier_jardin import banc, caisse, chaise, corbeille, lampe, lampe_loin
import mobilier_rue as MR
from mobilier_rue import COPIES_RUE, deux_roues, rue
from repere import Repere, RepereLieu, aire_s, bandes, dedans, net, oreilles
from sol_jardin import GRAIN_SABLE, sol_perce
from troncs import tronc, tronc_loin, tronc_moyen
from zones_outils import SH, VERS_SOLEIL, Maille, ReliefRenvoi, lin
import vie_cite as VC

# T455 : (teinte des feuilles, largeur, hauteur du houppier) des arbres du relevé qui ne sont pas des platanes, à l'estime
ESSENCES = {'Prunus': ((0.8, 0.34, 1.2), 0.95, 0.95), 'Aesculus': ((0.7, 0.86, 0.62), 1.1, 1.0), 'Taxus': ((0.4, 0.56, 0.44), 0.72, 0.9), 'Tilia': ((0.94, 1.1, 0.68), 0.85, 1.05), 'Quercus': ((0.82, 0.86, 0.52), 1.05, 0.95),
            'Magnolia': ((0.48, 0.68, 0.48), 0.75, 0.95), 'Acer': ((1.12, 1.06, 0.6), 1.0, 1.0), 'Catalpa': ((1.12, 1.24, 0.72), 1.15, 0.9), 'Eucalyptus': ((0.78, 0.95, 1.02), 0.75, 1.1), '': ((1.02, 1.1, 0.68), 0.95, 1.0)}

DONNEES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map', 'data')
GARE = (0x1d2126, 0x8f959a, 0xd9dbda, 0x1f3350, 0x6b1f22, 0x4a4f54)                 # teintes des voitures garées
SABLE_PLACE = (206, 186, 146)                                                          # T824 : le sable tassé d'une place, moins clair que le gravier d'un jardin
STYLES = ('rue', 'boulevard', 'jardin')
OMBRE_X, OMBRE_Y = SH[0] * SH[2], SH[1] * SH[2]                                  # ombre au sol d'un mètre de hauteur
VOILE = [{'recul': 120, 'noms': ['t163-peinture', 't244-traces', 'ombres-mobilier', 'bordure', 'eau-bassin', 't111-quai', 't38-seine']},
         {'recul': 200, 'noms': ['t64-mosaique', 't64-cabines', 't64-porte', 'noel-porte-cabine', 'd5-balpierre', 'd5-balustres', 'd5-drapeaux', 'ouv-lisses', 'moto-bequille']}]


def construire(nom, fiche):
    f = os.path.join(DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, *reste = Brouillon(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre(); return (sim, vie, CA.retirer(nom, mailles), *reste)      # T619 : sans les faces qu'on ne voit de nulle part (`<lieu>/caches.txt`, caches.py)


PASSE_CORPS, GLISSE = 0.95, (0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.0, -2.0)      # T710 : ce qu'un corps (0,84 m) demande entre deux poteaux ; de combien un poteau glisse le long de son trottoir pour le laisser
GLISSE_LOIN = GLISSE + tuple(k * s for k in (2.4, 2.8, 3.2, 3.6, 4.0, 4.4, 4.8, 5.2, 5.6, 6.0, 6.4) for s in (1, -1))      # B1050 : un réverbère ou une corbeille, posés tous les 26 et 48 m, peuvent aller plus loin


class Brouillon:
    FEUILLE = SL.FeuilleLieu

    FERMETURE_LEGERE = False
    # T822 : les bords de Seine (`style.fleuve`), posés par `rendre`
    FL = None

    def __init__(self, nom, fiche, d):
        self.nom, self.fiche, self.d = nom, fiche, d
        self.st = st = fiche['paquet'].get('style', {}); self.genre = st.get('genre', 'rue'); c = fiche['catalogue']; VS.Paquet.sale_ici = bool(st.get('salete'))
        if self.genre not in STYLES: raise SystemExit('style inconnu : %s (%s)' % (self.genre, ', '.join(STYLES)))
        self.s = dict(x=c['x'], y=c['y'], nx=c['nx'], ny=c['ny'], gorge=st.get('gorge', 5.0)); self.cap = math.atan2(c['ny'], c['nx'])
        # T385 : `repere` [x, y, cap] : la rue est en biais ; tout se dessine dans son repère droit, et `rendre` remet le lieu dans celui du jeu
        self.rl = RepereLieu(*st['repere']) if 'repere' in st else None; cadre = st.get('cadre') or fiche['paquet']['releve']['cadre']
        self.porte = (c['x'], c['y'], c['nx'], c['ny'])                              # B1187 : sans `repere`, la porte est celle de la sortie
        if self.rl:
            self.d = d = self.rl.releve(d); self.s = dict(x=0.0, y=0.0, nx=0.0, ny=1.0, gorge=st.get('gorge', 5.0)); self.cap = math.pi / 2; self.porte = (*self.rl.lieu(c['x'], c['y']), c['nx'] * self.rl.c + c['ny'] * self.rl.s, c['ny'] * self.rl.c - c['nx'] * self.rl.s)
            # un édicule du relevé posé sur le trottoir (kiosque, abri) n'est pas un immeuble : l'aire n'a pas de mur là
            d['batiments'] = [b for b in d['batiments'] if len(b.get('s', ())) < 3 or abs(aire_s(b['s'])) > 60 or not any(PLN.dans_boite(a, *b['s'][0]) for a in st['aire'])]
            # T828 : `sans_verandas` (m), une emprise de moins de 60 m² à l'égout plus bas (terrasse vitrée de café) n'est pas un immeuble : elle sortait un corps de façade de 7 m sur le trottoir
            if v := st.get('sans_verandas'): d['batiments'] = [b for b in d['batiments'] if len(b.get('s', ())) < 3 or b.get('egout', 99) > v or abs(aire_s(b['s'])) > 60]
            # T991 : `kiosques_releve` [[x, y], …] (mètres du jeu) : un kiosque que le relevé donne pour un immeuble (B1470 : 24 m de haut, seul au milieu du carrefour) ; `meubler_rue` le pose
            for q in st.get('kiosques_releve', []): d['batiments'] = [b for b in d['batiments'] if len(b.get('s', ())) < 3 or not dedans(b['s'], *self.rl.lieu(*q))]
            # T847 : `sans_edicules` (m²), une emprise plus petite que cela à laquelle la Ville ne donne aucun égout (terrasse vitrée, kiosque, passerelle) n'est pas un immeuble
            if v := st.get('sans_edicules'): d['batiments'] = [b for b in d['batiments'] if len(b.get('s', ())) < 3 or b.get('egout') or abs(aire_s(b['s'])) >= v]
            for x, y, n in st.get('etages', []):
                for b in d['batiments']:
                    if len(b.get('s', ())) > 2 and dedans(b['s'], x, y): b['building:levels'] = n; b.pop('egout', None)
        # T383 : `batis` [x0, y0, x1, y1, étages], des immeubles que le relevé n'a pas (raccord à un lieu voisin dessiné autrement que lui)
        d = {**d, 'batiments': d.get('batiments', []) + [{'s': [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 'building:levels': n} for x0, y0, x1, y1, n in st.get('batis', [])]}
        self.p = p = PLN.Plan(d, cadre, self.s, self.genre, hub=[] if self.rl else PLN.HUB)
        if self.rl:
            p.tenir_aire(st['aire']); p.portee = st.get('portee', 30.0); p.exclus = {q for q, (c_, _) in enumerate(p.immeubles) if any(dedans(c_, *v) for g in st.get('volumes', []) for v in g['dans'])}
            p.fronts_net, p.fronts_par_immeuble = st.get('fronts_net'), st.get('fronts_par_immeuble', False)      # T455
            if isinstance(st.get('repli'), dict) and st['repli'].get('fronts'): p.murs_voisin = VS.murs_du_voisin(st['repli']['nom'], self.rl)      # T651 : les fronts que le parent dessine déjà restent à lui seul
            if 'bordures_depuis' in st: p.chaussee = p.chaussee_aux_bordures(*st['bordures_depuis'])
            if 'bordures_tenues' in st:                                             # T619 : le relevé des bordures s'interrompt au coin de rues de côté et la chaussée débordait par là sur tout le trottoir : hors de la bande [x0, x1] de l'avenue, elle ne vaut que sur le ruban des rues de côté, élargi de `marge`
                x0, x1, marge = st['bordures_tenues']; p.chaussee = p.chaussee & (((p.X >= x0) & (p.X <= x1))[None, :] | p.elargir(p.ruban([(r['l'], p.largeur(r)) for r in p.rues if r.get('highway') != 'primary']), marge))
        self.tenir_chaussee()
        self.profil = None; self.r = np.random.RandomState(363); self.solides, self.mobilier, self.pris, self.ombres, self.velos = [], [], [], [], []
        self.O = SL.Occulteurs(); self.allege = 0.72 ** st.get('allege', 0)
        rebond = 0.4
        self.rangs = p.rangees(); self.rangs = [r for r in self.rangs if max(r[1], r[3]) < st.get('rangees_jusqu', 1e9)]; route = p.elargir(p.chaussee, 22.0)     # une avenue est bâtie si des façades bordent sa chaussée sur un cinquième de ses deux rives
        long = sum(math.dist(r[:2], r[2:4]) for r in self.rangs if p.lire(route, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)); x0, x1, y0, y1 = p.cadre; rives = 2 * ((x1 - x0) if c['nx'] else (y1 - y0))
        self.jeu = 'pierre' if self.genre == 'rue' or (self.genre == 'boulevard' and long > 0.2 * rives) else 'parc'
        if self.jeu == 'pierre' and self.genre != 'rue': self.p = p = PLN.Plan(d, p.cadre, self.s, 'rue'); self.rangs = p.rangees()   # bâti dense : l'aire d'une rue, pas une grande boîte
        if self.jeu == 'pierre': self.F = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, rebond); self.F.rv = FC.RENVOI; self.FA = MA.Maisons(self.O, self.F, rebond); self.FA.verre = bool(st.get('verre_gare')); self.FA.salete = bool(st.get('salete')); self.FA.pied_nu = self.FA.salete and bool(st.get('pied_nu')); self.FA.leger = MR.LEGER = bool(st.get('leger')); self.FA.rdc_haut = self.st.get('rdc')
        else: self.T, self.F, self.G = Volumes(), Volumes(rv=(1.75, 1.6, 1.35)), FE.Feuillage()
        self.R = rue(self.F, self.solide, self.mobilier); self.CO = Commerces(self.F, self.solide, self.mobilier)
        self.H = PL.Houppiers(self.O); self.moules = Moules(); self.poses = {}

    # --------------------------------------------------------------- outils
    def solide(self, x, y, hw, hh, tag, z, ca=None, sa=None):
        s = {'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z}
        if ca is not None: s['ca'], s['sa'] = round(ca, 4), round(sa, 4)
        self.solides.append(s)

    def boite(self, rot=0.0):
        """Où poser une pièce droite tournée de `rot` : (relief, solide, mobilier) dans son repère, à partir d'un point."""
        def faire(x, y):
            R = Repere(self.F, x, y, rot, self.solide); mob = self.mobilier
            class Lignes:
                def append(_, m): a, b = R.p(m[1], m[2]); mob.append([m[0], round(a, 2), round(b, 2), *m[3:]])
            return R, R.solide, Lignes()
        return faire

    def ok(self, x, y, ray, m=None, bord=0.4):
        """Place libre : dans le cadre, hors des immeubles, de la chaussée, de l'eau et de ce qui est déjà posé."""
        p = self.p
        if self.FL and not self.FL.libre(x, y): return False      # T822 : passé le parapet, c'est la Seine
        if isinstance(self.st.get('repli'), dict) and (x - self.porte[0]) * self.porte[2] + (y - self.porte[1]) * self.porte[3] < 0: return False     # T402 : avant la porte, le mobilier est celui du parent
        if not p.ici(x, y, bord) or any((x - a) ** 2 + (y - b) ** 2 < (ray + c) ** 2 for a, b, c in self.pris): return False
        for dx, dy in ((0, 0), (ray, 0), (-ray, 0), (0, ray), (0, -ray)):
            if p.lire(p.bati, x + dx, y + dy) or p.lire(p.chaussee if m is None else m, x + dx, y + dy) or p.lire(p.eau, x + dx, y + dy): return False
        return True

    def voie(self, x, y, routes=True):
        """La voie la plus proche (allée, et rue si `routes`) : (vecteur unitaire vers elle, son cap), ou None à plus de 25 m."""
        if not hasattr(self, 'voies'):
            L = lambda c: [(a, b) for q in c for g in [PLN.points(q)] for a, b in zip(g, g[1:]) if math.dist(a, b) > 0.5]
            self.voies = (L(self.d.get('allees', [])), [(a, b) for q in self.p.rues for a, b in zip(q['l'], q['l'][1:]) if math.dist(a, b) > 0.5])
        S = self.voies[0] + (self.voies[1] if routes else []); m = min(S, key=lambda s: dist((x, y), *s), default=None)
        if m is None or dist((x, y), *m) > 25: return None
        (ax, ay), (bx, by) = m; l = math.dist(*m); tx, ty = (bx - ax) / l, (by - ay) / l; t = min(l, max(0.0, (x - ax) * tx + (y - ay) * ty)); v = (ax + tx * t - x, ay + ty * t - y); n = math.hypot(*v)
        if n < 0.6: k = 1 if self.p.lire(self.p.jouable, x - ty * 1.5, y + tx * 1.5) else -1; v, n = (-ty * k, tx * k), 1.0
        return (v[0] / n, v[1] / n), math.atan2(ty, tx)

    def devant(self, x, y, h, largeur=0.0):
        """Le devant d'un siège est libre (T301 : on s'y tient debout avant de s'asseoir) : là où l'on se tient, à 75 cm, et un pas de plus."""
        c, s = math.cos(h), math.sin(h)
        return all(self.p.lire(self.p.jouable, x + c * k - s * t, y + s * k + c * t) and self.ok(x + c * k - s * t, y + s * k + c * t, 0.36, self.p.eau) for k in (0.78, 1.5) for t in ({0.0} | {-largeur, largeur}))

    def degager(self, x, y, h, largeur=0.0):
        """Garde ce devant libre pour la suite de la pose."""
        for t in {0.0, -largeur, largeur}: self.prendre(x + math.cos(h) * 0.85 - math.sin(h) * t, y + math.sin(h) * 0.85 + math.cos(h) * t, 0.3)

    def prendre(self, x, y, ray): self.pris.append((x, y, ray))

    def degage(self, x, y, demi, autres=(), passe=PASSE_CORPS):
        """T710 : entre un poteau de demi-côté `demi` posé là et chacun des poteaux déjà posés (arbres compris), ou à venir (`autres` : bornes en (x, y)), un corps passe."""
        coin = passe + demi * math.sqrt(2)
        for s in self.solides:
            if max(s.get('hw', 9), s.get('hh', 9)) > 0.5 or self.dehors(s): continue
            c, z, dx, dy = s.get('ca', 1.0), s.get('sa', 0.0), x - s['x'], y - s['y']
            if math.hypot(max(0, abs(dx * c + dy * z) - s['hw']), max(0, abs(dy * c - dx * z) - s['hh'])) < coin: return False
        return all(math.dist((x, y), q) >= coin + 0.2 * math.sqrt(2) for q in autres)

    def dehors(self, s):
        """B1050 : ce poteau est-il tout entier hors de l'aire tenue à la main (`style.aire`) ? Le bord de l'aire est un mur, personne ne passe entre lui et une chaîne posée au-delà.
        Derrière une porte, l'aire continue chez le voisin : il compte."""
        if 'aire' not in self.st: return False
        x, y, m = s['x'], s['y'], max(s['hw'], s['hh'])
        px, py, nx, ny = self.porte
        if any(PLN.dans_boite(b, x, y, -m) for b in self.aire) or (x - px) * nx + (y - py) * ny < 0: return False
        return not self.passe(x, y)

    def ombre(self, x, y, hw, hh, h, c=0.8): self.ombres.append(('b', x, y, hw, hh, h, c))

    def monde(self, P, T):
        """Point à la profondeur P et au travers T de la porte."""
        s = self.s; return s['x'] + s['nx'] * P + s['ny'] * T, s['y'] + s['ny'] * P - s['nx'] * T

    def passe(self, x, y, garde=False):
        """Ce point est-il derrière la porte de l'enfant que nomme `style.voisin` ? (T389 : droite ; T402 : en biais). `garde` (T651) : derrière une
        porte à `sol_ici`, le carrefour reste à ce lieu ; seul ce qui est sur la chaussée de la porte (7 m de l'axe) s'en va."""
        v = self.st.get('voisin')
        if not v or 'coupe' in v: return bool(v) and y > v['coupe']
        return any(b > 0 and abs(a) < (7.0 if garde and v.get('sol_ici') else v.get('large', 16)) for v in self.voisins() for a, b in [self._porte_de(v['nom']).lieu(*self.rl.jeu(x, y))])       # T666 : `large`, quand une cour borde la rue de l'enfant

    @functools.lru_cache(None)
    def _porte_de(self, nom): return VS.Porte(nom)                                       # T720 : chaque point relisait toutes les fiches

    def arbres_voisins(self):
        """T686 : les arbres taillés des lieux d'à côté (parent du `repli`, enfants `voisin`), lus dans leur paquet et rendus dans le repère d'ici : le rideau
        d'un rang se poursuit d'un lieu à l'autre (bloc jusqu'au milieu du pas, sans carte de fin de rang à la porte)."""
        r = self.st.get('repli'); noms = ([r['nom']] if isinstance(r, dict) and 'vue' in r else []) + [v['nom'] for v in self.voisins() if 'vue' in v]; tous = VS.fiches.fiches()
        return [self.rl.lieu(x, y) for n in noms if 'arbres_tailles' in tous[n]['paquet'].get('style', {}) for x, y, *_ in VS.copies(n, 'platanes')]

    def voisins(self):
        """Les enfants derrière une porte en biais : `style.voisin`, un seul ou une liste (T455 : deux rues partent du même carrefour)."""
        v = self.st.get('voisin', []); return v if isinstance(v, list) else [v] if 'nom' in v and 'coupe' not in v else []

    def tenir_chaussee(self):
        """Chaussée tenue à la main (T383) : `chaussee_droite` { axe: [x0, y0, x1, y1] roulable, net: [x0, y0, x1, y1] où rien d'autre
        ne l'est } (ou une liste), `ilots` : refuges, contours posés dans la chaussée."""
        p, q = self.p, self.st.get('chaussee_droite'); cadre = lambda a, b, c, e: p.masque([[(a, b), (c, b), (c, e), (a, e)]])
        for q in q if isinstance(q, list) else [q] if q else []: p.chaussee = (p.chaussee & ~cadre(*q['net'])) | (cadre(*q['axe']) & ~p.bati)
        if 'coupe' in (v := self.st.get('voisin', {})):                                             # T389 : passé la porte, la chaussée est celle de l'enfant
            au_dela = np.broadcast_to(p.Y[:, None] > v['coupe'], p.chaussee.shape); p.chaussee = np.where(au_dela, ~p.masque(VS.trottoirs(v['nom'])) & ~p.bati, p.chaussee)
        for v in self.voisins():                                                  # T924 : `voisin.chaussee`, contour dans le repère de la porte en biais : la rue de l'enfant débouche ici, là où le relevé du parent n'a qu'un trottoir
            if 'chaussee' in v: p.chaussee = p.chaussee | p.masque([[self.rl.lieu(*self._porte_de(v['nom']).jeu(*k)) for k in v['chaussee']]]) & ~p.bati
        if 'ilots' in self.st: p.chaussee = p.chaussee & ~p.masque(self.st['ilots'])

    # --------------------------------------------------------------- immeubles
    def etages(self, q):
        """Étages d'un immeuble : l'égout mesuré (T633, `releve.opencities`), sinon l'étiquette du relevé, sinon le plus haut volume de la Ville posé dedans, sinon le style."""
        p, b = self.p.immeubles[q]
        if b.get('egout'): return max(1, round((b['egout'] - A.RDC) / A.ETAGE) + 1)
        if b.get('building:levels'): return int(float(b['building:levels']))
        if b.get('height'): return max(1, round((float(str(b['height']).split()[0]) - A.RDC) / A.ETAGE) + 1)
        v = [w['metres'] for w in self.d.get('ville', {}).get('volumes', []) if w.get('m2', 0) > 40 and dedans(p, *w['p'])]
        return int(max(v)) if v else FC.etages_de(self.st.get('hauteur', 20.0))

    pan_nu = None                                              # T702 : un lieu qui habille lui-même les murs nus de ses noyaux (`volumes.noyau`)

    def immeubles_pierre(self):
        FA, p, rue_ = self.FA, self.p, self.genre == 'rue'; ici_ = (lambda x, y: any(PLN.dans_boite(a, x, y) for a in self.st['aire'])) if 'aire' in self.st else (lambda x, y: p.lire(p.jouable, x, y))
        FA.pignons = self.st.get('pignons', [])
        FA.sans_souche = [self.rl.lieu(*q) if self.rl else q for q in self.st.get('sans_souche', [])]      # T992 : [[x, y], …] du jeu : la souche à moins de 1,5 m du point n'est pas bâtie (toit bas devant les fenêtres de l'immeuble de derrière)
        FA.creux, FA.cadres = self.st.get('creux_baies', 0.27), self.st.get('cadres_rdc', False)      # T783 : profondeur des baies percées (m) ; T785 : encadrements de pierre au rez-de-chaussée, portes cochères plus larges et creuses, pas de baies de bureaux
        FA.flancs = self.st.get('flancs', False)                                   # T934 : les bouts des devantures en applique et de leurs corniches, fermés
        FA.variantes, FA.sobre, FA.recente = self.st.get('variantes', False), self.st.get('rdc_sobre', False), self.st.get('recente'); FA.rez_plat = FA.poser_rez_plat if FA.sobre == 'retours' else None; self.recents = {k for k, (c, _) in enumerate(p.immeubles) if any(dedans(c, *q) for q in self.st.get('recents', []))}      # T651 : hauts variés, rez-de-chaussée sans boutique inventée, immeubles récents
        axe = (self.s['nx'], self.s['ny']); G = []; plein = lambda x, y, cle='relief_plein': any(a <= x <= c and b <= y <= e for a, b, c, e in self.st.get(cle, []))
        self.cotes, self.fonds_e, self.fonds_p = set(), {}, {}
        for r in self.couper_rangs(plein) if 'relief_plein' in self.st else self.couper_rangs(lambda x, y: plein(x, y, 'relief_rdc')) if 'relief_rdc' in self.st else self.couper_rangs(lambda x, y: plein(x, y, 'relief_cote')) if 'relief_cote' in self.st else self.rangs:      # T557 : `relief_rdc`, la rangée est coupée aux immeubles à commerces, eux seuls ont un rez-de-chaussée en volume
            L = math.dist(r[:2], r[2:4]); principal = rue_ and abs(r[4] * axe[0] + r[5] * axe[1]) < 0.12 and L > 11
            mx, my = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2; pres = p.lire(p.elargir(p.jouable, 4.0), mx + r[4] * 1.5, my + r[5] * 1.5)
            G.append([*r[:6], 'S' if principal and not self.st.get('maisons') else 'N', 2 if (principal or (pres and L > 7)) else 1 if L > 4 else 0, r[6]])
            # T451 : le relief entier (2) est pour les fronts qu'on longe, l'aire à 16 m au plus devant eux ; 1.5, l'ancien, balcons seuls, pour ceux qu'on voit de près d'une rue de côté
            if G[-1][6] == 'N' and G[-1][7] == 2:
                P_ = [(r[0] + (r[2] - r[0]) * k, r[1] + (r[3] - r[1]) * k) for k in (0.05, 0.27, 0.5, 0.73, 0.95)]
                if sum(any(ici_(x + r[4] * d, y + r[5] * d) for d in (1.5, 4, 8, 12, 16)) for x, y in P_) < 2: G[-1][7] = 1.5 if any(ici_(x + u, y + v) for x, y in P_ for u in (-12, 0, 12) for v in (-12, 0, 12)) else 1
            if G[-1][6] == 'N': G[-1][7] = min(G[-1][7], self.st.get('relief', 2))      # un lieu long et large met tout le relief dans l'atlas, balcons et corniches seuls en volume
            if G[-1][6] == 'N' and plein(mx, my): G[-1][7] = 2      # T455 : le plafond levé dans ces boîtes, là où l'on passe au pied
            if G[-1][6] == 'N' and plein(mx, my, 'relief_nu'): G[-1][7] = 0          # T570 : au fond des rues de côté fermées, un mur et son toit
            if any(math.dist(q, (mx, my)) < 8 for q in self.st.get('sans_boutique', [])): self.civils.add(len(G) - 1)
            for xa, ya, xb, yb, ge, *hh in self.st.get('genres', []):              # T620 : [x0, y0, x1, y1, genre, corniche] : les rangées dont le milieu est dans la boîte
                if xa <= mx <= xb and ya <= my <= yb: self.forces[len(G) - 1] = (ge, hh[0] if hh else 0)
            if G[-1][6] == 'N' and G[-1][7] and not p.se_voit(r): G[-1][7] = 0          # caché derrière d'autres immeubles : un mur et son toit
            if G[-1][6] == 'N' and plein(mx, my, 'relief_cote'): G[-1][7] = 2; self.cotes.add(len(G) - 1)      # T660 : amorce d'une rue de côté, vue de près depuis l'axe : le dessin des fronts (devantures, portes), même sur un immeuble mince
        for g in G if 'batis' in self.st else []:                                  # T383 : le balayage du relevé laisse 0,3 m de vide à l'angle de deux fronts
            for h in G:
                if abs(g[4] * h[4] + g[5] * h[5]) > 0.5 or min(math.dist(a, b) for a in (g[:2], g[2:4]) for b in (h[:2], h[2:4])) > 1.0: continue
                k = min((0, 2), key=lambda k: min(math.dist(g[k:k + 2], h[:2]), math.dist(g[k:k + 2], h[2:4]))); t = ((h[0] - g[k]) * h[4] + (h[1] - g[k + 1]) * h[5]) / (-g[5] * h[4] + g[4] * h[5] or 1.0)
                if abs(t) >= 1.0: continue
                L0 = math.dist(g[:2], g[2:4]); g[k], g[k + 1] = g[k] - g[5] * t, g[k + 1] + g[4] * t; d = math.dist(g[:2], g[2:4]) - L0; n = len(g[8]) - 1
                # l'immeuble du bout suit son angle (il s'arrêtait à l'ancienne longueur : 27 cm de ciel sur toute la hauteur)
                g[8] = [(a + d * (k == 0 and i > 0), b + d * (k == 0 or i == n), q) for i, (a, b, q) in enumerate(g[8])]
        if self.allege < 1:
            fond = max(p.profondeur((g[0] + g[2]) / 2, (g[1] + g[3]) / 2) for g in G)
            for g in G:
                if self.st.get('allege_hors_plein') and plein((g[0] + g[2]) / 2, (g[1] + g[3]) / 2): continue      # T783 : un front longé au bout du lieu garde le relief demandé par `relief_plein`
                if p.profondeur((g[0] + g[2]) / 2, (g[1] + g[3]) / 2) > fond * self.allege or (g[6] == 'N' and self.allege < 0.6): g[7] = max(0, g[7] - (1 if self.allege > 0.45 else 2))
        bouts = [(g[:2], g[2:4]) for g in G]; touche = lambda i, j: min(math.dist(a, b) for a in bouts[i] for b in bouts[j]) < 1.2
        for i, g in enumerate(G):                                                  # le retour d'un immeuble de la rue garde son ordonnance
            if rue_ and g[6] == 'N' and any(h[6] == 'S' and touche(i, j) for j, h in enumerate(G) if j != i): g[6] = 'S*'; g[7] = min(g[7], 1)
        if self.rl: FA.pignon = lambda a, b: all(p.lire(p.bati, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k) for k in (0.25, 0.5, 0.75, 0.98))   # T402 : à un angle aigu, un pignon sortait par le front d'en face
        self.fronts_de(G)
        # T389 : fronts que le voisin dessine (milieu dans une boîte du jeu)
        j = self.rl.jeu if self.rl else lambda x, y: (x, y); au_voisin = lambda g: any(a < x < c and b < y < e for a, b, c, e, *t in self.st.get('fronts_au_voisin', []) for x, y in [VS.tourne(*j((g[0] + g[2]) / 2, (g[1] + g[3]) / 2), (a + c) / 2, (b + e) / 2, -t[0]) if t else j((g[0] + g[2]) / 2, (g[1] + g[3]) / 2)])
        # B1047, `style.ombre_voisin` [[x, y], …] du lieu : un immeuble du relevé que le voisin dessine, mais dont l'ombre tombe ici
        de_loin = {k for d in self.st.get('ombre_voisin', []) for k, (c, _) in enumerate(p.immeubles) if dedans(c, *d)}
        if len(de_loin) < len(self.st.get('ombre_voisin', [])): raise SystemExit('ombre_voisin : un point n’est dans aucun immeuble du relevé')
        for q in {q for g in G for _, _, q in g[8]} | de_loin:                    # ombre de chaque immeuble, par bandes de 4 m
            c = p.immeubles[q][0]; h = (HA.corniche(self, q) if 'hauteurs' in self.st else FC.haut_maison(max(2, min(7, self.etages(q))))) if not any(q in [m[2] for m in g[8]] and g[6] != 'N' for g in G) else 16.0
            if q in self.tenus: h = 8.0                                       # T384 : ses maisons portent leur ombre, chacune à sa hauteur
            xs = [v[0] for v in c]
            for xm, a, b in bandes(c, 4.0, min(xs), max(xs)): self.O.boite(xm - 2, a, xm + 2, b, 0, h); self.O.boite(xm - 2, a + 2, xm + 2, max(a + 2, b - 2), 0, h + 3)
            self.ombre_poly(c, h + 2.5)
        for v in self.st.get('volumes', []): self.volume_nu(v)
        for v in self.st.get('passerelles', []): GM.passerelle(self.EM, v, self.rl.lieu)
        for x0, y0, x1, y1, nx, ny in self.bouts():
            G += [[*q, nx, ny, 'N', 0, []] for q in self.sans_voisin(x0, y0, x1, y1)]
            if self.rl: self.ombre_poly([(x0, y0), (x1, y1), (x1 - nx * 12, y1 - ny * 12), (x0 - nx * 12, y0 - ny * 12)], self.st.get('hauteur', 20.0))   # T389 : ce qui ferme une rue y porte son ombre (le bout ouest restait blanc de soleil)
        for x0, y0, x1, y1, *e in self.st.get('fonds', []):                       # T660 : fond d'une rue de côté, [x0, y0, x1, y1, étages, épaisseur (9 m)] du lieu, la rue à droite : des maisons en travers, là où les fronts dessinés s'arrêtent (on voyait le ciel jusqu'au bord du cadre)
            L = math.dist((x0, y0), (x1, y1)); nx, ny = (y1 - y0) / L, (x0 - x1) / L; self.fonds_e[len(G)], self.fonds_p[len(G)] = e[0] if e else 6, e[1] if len(e) > 1 else 9.0
            G.append([x0, y0, x1, y1, nx, ny, 'N', 1, []]); self.ombre_poly([(x0, y0), (x1, y1), (x1 - nx * 12, y1 - ny * 12), (x0 - nx * 12, y0 - ny * 12)], FC.haut_maison(self.fonds_e[len(G) - 1]))
        for q in self.st.get('pans', []) if self.rl else []:                       # T389 : angle arrondi que le relevé laisse sans façade, [x0, y0, x1, y1] du jeu, la rue à droite
            u, w = self.rl.lieu(*q[:2]), self.rl.lieu(*q[2:]); l = math.dist(u, w); n = (w[1] - u[1]) / l, (u[0] - w[0]) / l
            k = next((k for k, (c, _) in enumerate(p.immeubles) if dedans(c, (u[0] + w[0]) / 2 - n[0] * 1.5, (u[1] + w[1]) / 2 - n[1] * 1.5)), None)
            if k in p.exclus: continue                                            # T569 : l'angle d'un volume dessiné autrement
            G.append([*u, *w, *n, 'N', 2, [] if k is None else [(0.0, l, k)]])   # T442 : à la hauteur de son immeuble
            if any(math.dist(q_, ((u[0] + w[0]) / 2, (u[1] + w[1]) / 2)) < 4 for q_ in self.st.get('sans_boutique', [])): self.civils.add(len(G) - 1)
        if self.st.get('angles_arrondis'): ANG.pans_arrondis(G, p.immeubles, p.exclus, p.se_voit)      # T651 (B1010) : un angle arrondi du relevé n'a pas de front, on voyait le noyau nu de l'immeuble
        graine, dessins = self.graines(G); FA.civils = {graine[i] for i in self.civils}; FA.genres = {graine[i]: v for i, v in self.forces.items()}
        def maisons_de(i):
            """[(début, fin, corniche, dessin)] d'un front ordinaire, à la hauteur de ses immeubles."""
            x0, y0, x1, y1, *_, M = G[i]; L = math.dist((x0, y0), (x1, y1))
            for fx, fy, tenues in self.st.get('maisons_fixes', []):               # T672 : les maisons d'un front du relevé tenues à la main (milieu du front à 2 m près, repère du jeu) : celles que le voisin dessine au même endroit
                if math.dist((fx, fy), j((x0 + x1) / 2, (y0 + y1) / 2)) < 2.0: return [(float(a_), float(b_), float(h_), int(d_)) for a_, b_, h_, d_ in tenues]
            if i in self.fonds_e: n = max(1, round(L / 11.0)); return [(L * k / n, L * (k + 1) / n, FC.haut_maison(self.fonds_e[i] + (k + i) % 2), (i + k) % 3) for k in range(n)]
            m = [] if M else [(0.0, L, FC.haut_maison(FC.etages_de(self.st.get('hauteur', 20.0))), graine[i] % 3)]; bas = self.st['etages_max'] if self.rl and 'etages_max' in self.st else self.st.get('etages_max') or 5 if any(k[6] != 'N' and min(math.dist(a, b) for a in ((x0, y0), (x1, y1)) for b in (k[:2], k[2:4], ((k[0] + k[2]) / 2, (k[1] + k[3]) / 2))) < 45 for k in G) else 7   # un pignon plus haut que l'ordonnance flotterait au-dessus d'elle
            while bas < 7 and bas > 2 and FC.haut_maison(bas) > 16.0: bas -= 1
            for sa, sb, q in M:
                e = max(2, min(bas, self.etages(q))); n = max(1, round((sb - sa) / 24.0))
                m += [(sa + (sb - sa) * k / n, sa + (sb - sa) * (k + 1) / n, FC.haut_maison(e), (q * 7 + k * 5 + graine[i]) % 3) for k in range(n)]
            a = dessins.get(i) or []; m = [(*v[:3], int(w[3])) for v, w in zip(m, a)] if len(a) == len(m) and all(abs(p_ - q_) < 0.05 for v, w in zip(m, a) for p_, q_ in zip(v[:3], w[:3])) else m
            for k in range(1, len(m)) if self.st.get('voisines_distinctes') else ():      # T651 : deux maisons qui se touchent n'ont jamais le même dessin
                if m[k][3] == m[k - 1][3]: d_ = (m[k][3] + 1) % 3; m[k] = (*m[k][:3], (d_ + 1) % 3 if k + 1 < len(m) and m[k + 1][3] == d_ else d_)
            ici = [(sa, sb) for sa, sb, q in M if q in self.recents]              # T651 : immeuble récent, dessin 3 (facade_recente.py)
            m = [(*v[:3], 3) if any(a - 0.05 <= (v[0] + v[1]) / 2 <= b + 0.05 for a, b in ici) else v for v in m] if ici else m
            return GT.ordonner(self, G[i], m) if 'ordonnance' in self.st else m
        N = {i: maisons_de(i) for i, g in enumerate(G) if i not in self.fronts and g[6] == 'N' and not au_voisin(g)}
        if self.st.get('voisines_distinctes') == 'fronts':
            # B980 : d'un front au suivant aussi. La boucle de `maisons_de` ne compare que les maisons d'un même front ; deux fronts qui se touchent du même côté de la rue pouvaient montrer deux fois le même dessin
            bouts = [(i, b, G[i][2 * b:2 * b + 2]) for i in sorted(N) if N[i] for b in (0, 1)]
            def touchent(i, k, avant):
                """Dessins des maisons qui touchent la maison `k` du front `i` : au bout d'un autre front (d'un front de rang plus petit si `avant`), puis dans le sien."""
                r = [N[j][-b][3] for c in {0 if k == 0 else None, 1 if k == len(N[i]) - 1 else None} - {None} for j, b, pt in bouts if j != i and (j < i or not avant) and math.dist(pt, G[i][2 * c:2 * c + 2]) < 1.0 and G[i][4] * G[j][4] + G[i][5] * G[j][5] > 0.5]
                return r if avant else r + [N[i][q][3] for q in (k - 1, k + 1) if 0 <= q < len(N[i])]
            for i in sorted(N):
                for k in sorted({0, len(N[i]) - 1}) if N[i] else ():
                    libres = [d for d in range(3) if d not in touchent(i, k, False)]
                    if N[i][k][3] < 3 and N[i][k][3] in touchent(i, k, True) and libres: N[i][k] = (*N[i][k][:3], libres[0])
        HM = {i: HA.maisons(self, G[i], m) for i, m in N.items()} if 'hauteurs' in self.st else {}      # T828 : corniches mesurées
        def onglet(i, bout):
            """T442 : là où deux façades de même hauteur se touchent à un angle saillant, leurs combles se rejoignent sur la bissectrice, sans pignon."""
            g = G[i]; pt = g[2 * bout:2 * bout + 2]
            for j, m in N.items() if self.rl else []:
                for b in (0, 1):
                    k = G[j]; autre = k[2 - 2 * b:4 - 2 * b]; c = g[4] * k[4] + g[5] * k[5]
                    if j != i and b != bout and c > -0.3 and math.dist(pt, k[2 * b:2 * b + 2]) < 1.2 and abs(m[-b][2] - N[i][-bout][2]) < 0.05 and (not HM or abs(HM[j][-b][3] - HM[i][-bout][3]) < 0.05) and (autre[0] - pt[0]) * g[4] + (autre[1] - pt[1]) * g[5] < -0.05: return math.sqrt((1 - c) / (1 + c))
            return 0
        couvert = lambda x, y, nx, ny: any(G[i][4] * nx + G[i][5] * ny > 0.9 and dist((x, y), G[i][:2], G[i][2:4]) < 1.3 for i in N)
        # T682 : le long d'un hôtel à corps bas (genre 'p' de `style.fronts`), le noyau s'arrête sous la terrasse : il cachait l'étage en retrait
        bas = []
        for i, g in enumerate(G):
            L = math.dist(g[:2], g[2:4]) or 1.0; pt = lambda s: (g[0] + (g[2] - g[0]) * s / L, g[1] + (g[3] - g[1]) * s / L)
            bas += [(pt(m[0]), pt(m[1]), MA.HP.H_RDC * m[2] / MA.HP.H_REF - 0.3) for m in (self.fronts.get(i, ()) if isinstance(self.fronts, dict) else self.fronts[i] if i < len(self.fronts) else ()) or () if m[4] == 'p']
        dessines = {q for g in G for _, _, q in g[8]}                                  # T711 : `sans_mitoyens`, la hauteur de l'immeuble dessiné qui touche ce point
        mitoyen = lambda x, y: next((HA.corniche(self, q) for q in dessines if dedans(p.immeubles[q][0], x, y)), 0.0)
        for q in sorted({q for g in G for _, _, q in g[8]}) if self.rl else []:    # T385 : le noyau plein de chaque immeuble, 70 cm derrière ses façades : les angles arrondis du relevé n'en ont pas, et on voyait au travers
            c = p.immeubles[q][0]; vue = p.elargir(p.jouable, p.portee)
            if isinstance(self.st.get('repli'), dict) and all(au_voisin(g) for g in G if any(m[2] == q for m in g[8])): continue   # T402 : derrière la porte en biais, le parent dessine tout l'immeuble
            for x, y, ux, uy in self.st.get('pignons', []):
                if dedans(c, x - 2 * uy, y + 2 * ux) or dedans(c, x + 2 * uy, y - 2 * ux): c = VO.rogner([tuple(v[:2]) for v in c], x, y, ux, uy)      # T789
            if abs(aire_s(c)) > self.st.get('noyau_mini', 100): VO.noyau(self.V, c, HA.corniche(self, q) - 0.3, lambda x, y: p.lire(vue, x, y), couvert, bas, mitoyen if self.st.get('sans_mitoyens') else None, self.pan_nu)
        deco = AD.batir(self, G, graine) if 'angle_deco' in self.st else ()                # T631 : l'immeuble d'angle Art déco dessine lui-même ses fronts
        propres = FP.batir(self, G, N) if 'facades_propres' in self.st else {}              # T739 : {front: maisons} dessinées d'après leur relevé
        for i, (x0, y0, x1, y1, nx, ny, genre, relief, M) in enumerate(G):
            if au_voisin(G[i]) or i in deco: continue
            # T990 : `style.pieds` [[x, y, z], …], milieu d'un front (à 2 m près) qui monte derrière un toit bas : mur nu jusqu'à l'étage qui commence à z ou plus haut
            FA.pied = next((z_ for x_, y_, z_ in self.st.get('pieds', []) if math.dist((x_, y_), j((x0 + x1) / 2, (y0 + y1) / 2)) < 2.0), 0.0)
            FA.vitrines = [] if FA.pied else sorted(v for b in self.commerces for v in b.sur(*G[i][:6]))      # T992 : ni commerce derrière un toit bas (celui du corps bas y venait une seconde fois) ; T553 : les commerces de la fiche sur ce front ; T569 : ceux de l'est, sur leur propre feuille
            FA.coin = bool(self.BO and self.BO.sur(*G[i][:6]))                         # T570 : un pan coupé de moins de 7 m à commerce est un vrai front (`Maisons.rangee`)
            toit = max(3.4, self.p.epaisseur(x0, y0, x1, y1, nx, ny)) if M else self.fonds_p[i] if i in self.fonds_e else 3.4; L = math.dist((x0, y0), (x1, y1)); coupe = lambda pt: int(any(j != i and k[6] != 'N' and genre != 'N' and k[4] * nx + k[5] * ny < 0.9 and min(math.dist(pt, k[:2]), math.dist(pt, k[2:4])) < 1.2 for j, k in enumerate(G)))
            if i in self.fronts:
                m = self.fronts[i]; D = FA.front(x0, y0, x1, y1, nx, ny, m, toit, graine[i]); self.rangees.append((x0, y0, x1, y1, nx, ny, graine[i], [(a, b, q, D[im]) for im, (a, b, q, *_) in enumerate(m)], toit))
            elif genre != 'N': FA.rangee(x0, y0, x1, y1, nx, ny, 'S', relief, graine[i], (coupe((x0, y0)), coupe((x1, y1))), toit=toit)
            else:
                m = N[i]; K = (onglet(i, 0), onglet(i, 1)); K = K if sum(K) * FA.comble[0] < L - 0.5 else (0, 0)
                # T990 : `style.sans_pignon` [[x, y], …] du jeu, le bout d'un front dont le comble s'arrête sans pignon (contre un corps bas en retrait, il flottait devant l'étage) ; la façade et le brisis restent
                K = tuple(k_ or (1e-6 if any(math.dist(q, j(*pt)) < 0.5 for q in self.st.get('sans_pignon', [])) else 0) for k_, pt in zip(K, ((x0, y0), (x1, y1))))
                if i in self.cotes: m = [(*v[:3], v[3] or 1 + k % 2) for k, v in enumerate(m)]      # T660 : jamais le dessin à arcades (0) à l'amorce d'une rue de côté : c'était le même rez-de-chaussée partout
                FA.isole = not M; tenu = FA.perces; FA.perces = 0 if i in self.cotes else min(tenu, self.st.get('perces', 2))      # T660 : les étages d'une rue de côté restent d'un seul panneau       # T557 : étages percés des rangées ; au-dessus, le dessin sculpté de l'atlas
                plat = self.st.get('rdc_plat') and relief < 2                     # T570 : le front garde son dessin, percé aux seuls commerces
                if FA.vitrines and not plat and (relief < 2 or toit <= 7): relief, FA.perces = 2, 0            # T557 : le rez-de-chaussée d'un front à commerces est en volume, ses étages restent à plat
                if FA.vitrines and plat: FA.nu = FA.mur_nu = FA.refends(x0, y0, x1, y1, nx, ny)
                FA.propres = propres.get(i, ()); avant = [q.n() for q in HA.mailles(FA)] if HM else (); FA.rangee(x0, y0, x1, y1, nx, ny, 'N', relief if toit > 7 or FA.vitrines or i in self.cotes else 0, graine[i], K, maisons=m or None, toit=toit); FA.nu = None; FA.propres = ()
                FA.perces = tenu
                if HM: HA.etirer(HA.mailles(FA), avant, G[i], HM[i], relief < 2 or (L < 7 and not FA.coin))
                if plat: FA.vides = None
                self.rangees.append((x0, y0, x1, y1, nx, ny, graine[i], [(*v[:3], v[3] % 3) for v in m] if self.recents else m, toit)); GT.pilastres(self, G[i][:6], m, relief) if 'ordonnance' in self.st else None      # T622
            self.murs_sol.append((x0, y0, x1, y1, nx, ny))
            if self.BE and FA.vitrines and not FA.coin and L < 7:                                 # T569 : un pan coupé reste à plat, sans vides : sa boutique y est posée entre deux piles de pierre nue
                FA.vides = [(u, v, FC.H_VIT, k) for u, v, k in FA.vitrines]; t = ((x1 - x0) / L, (y1 - y0) / L); FA.mur_nu = lambda a, b, z0, z1, x0=x0, y0=y0, t=t, n=(nx, ny, 0): b > a and self.V.plan([(x0 + t[0] * u, y0 + t[1] * u, z) for u, z in ((a, z0), (b, z0), (b, z1), (a, z1))], FC.PIERRE, n)
            if FA.vitrines: [b.poser(G[i][:6], FA.vides and [v for v in FA.vides if v[3] in {q[2] for q in b.sur(*G[i][:6])}], FA.mur_nu) for b in self.commerces]; self.profonds.append(self.murs_sol[-1])
        self.ombres_poly += [(q, 3.2) for b in self.commerces for e in b.E.values() for q in e.couverts]
        self.G_ = G

    def graines(self, G):
        """T455 : ([numéro de chaque rangée], {rangée: maisons d'avant}). Une rangée garde le numéro, donc le dessin, de la construction d'avant (`rangees.json`) :
        agrandir l'aire d'un lieu ne redessine pas ses autres façades, que le paquet d'un voisin montre au loin."""
        j = self.rl.jeu if self.rl else lambda x, y: (x, y); vieux = list(self.avant['rangees']); n = max([r[6] for r in vieux], default=-1); g, m = [], {}
        for i, q in enumerate(G):
            a, b = j(*q[:2]), j(*q[2:4]); r = next((r for r in vieux if math.dist(a, r[:2]) < 0.3 and math.dist(b, r[2:4]) < 0.3), None)
            if r: vieux.remove(r); g.append(r[6]); m[i] = r[7]
            elif self.avant['rangees']: n += 1; g.append(n)
            else: g.append(i)
        return g, m

    def couper_rangs(self, plein):
        """T455 : une longue rangée est coupée entre deux immeubles là où elle sort des boîtes de `relief_plein` : le relief entier ne vaut que pour ceux qu'on longe."""
        for r in self.rangs:
            L = math.dist(r[:2], r[2:4]); P = lambda s: (r[0] + (r[2] - r[0]) * s / L, r[1] + (r[3] - r[1]) * s / L); lots = []
            for a, b, q in r[6]:
                k = plein(*P((a + b) / 2))
                if lots and lots[-1][0] == k: lots[-1][1].append((a, b, q))
                else: lots.append((k, [(a, b, q)]))
            for _, M in lots if len(lots) > 1 else []: a = M[0][0]; yield (*P(a), *P(M[-1][1]), *r[4:6], [(u - a, v - a, q) for u, v, q in M])
            if len(lots) < 2: yield r

    def volume_nu(self, v):
        """T385 : grand volume de la fiche (`volumes`), à l'emprise de ses immeubles du relevé ; détails et enseignes viennent plus tard."""
        if v['genre'] == 'voisin':                                                # T402, T651 : l'immeuble que dessine le lieu voisin ; ici, son ombre seule
            c = VO.emprise([q for i in self.p.exclus for q in self.p.immeubles[i][0] if any(dedans(self.p.immeubles[i][0], *d) for d in v['dans'])]); self.ombre_poly(c, v['haut'])
            for xm, a, b in bandes(c, 4.0, min(q[0] for q in c), max(q[0] for q in c)): self.O.boite(xm - 2, a + 0.4, xm + 2, b, 0, v['haut'])
            return
        p = self.p; c = VO.contour(p.immeubles[next(i for i in p.exclus if dedans(p.immeubles[i][0], *v['dans'][0]))][0]) if v['genre'] in ('opera', 'siege', 'garnier') else VO.emprise([q for i in p.exclus for q in p.immeubles[i][0] if any(dedans(p.immeubles[i][0], *d) for d in v['dans'])]); vue = p.elargir(p.jouable, p.portee)
        for xm, a, b in bandes(c, 4.0, min(q[0] for q in c), max(q[0] for q in c)): self.O.boite(xm - 2, a, xm + 2, b, 0, v['haut'])
        self.ombre_poly(c, v['haut']); voit = lambda x, y: p.lire(vue, x, y)
        for x, y, h in v.get('tours', []): self.O.boite(x - 3.2, y - 3.2, x + 3.2, y + 3.2, 0, h - 6)                 # pas de solide : le bord de l'aire passe devant le fût
        if v['genre'] == 'opera': self.OP = OP.Opera(Maille(self.FA.soleil.attrs, self.FA.soleil.fixes), *v['axe']); self.murs_sol += self.OP.batir(); return
        if v['genre'] == 'siege': self.murs_sol += SB.batir(self.BE.Eb, self.BE); return      # T569
        if v['genre'] == 'garnier': self.murs_sol += GAR.batir(self, v, c); return
        P = GM.grand_magasin(self.EM, self.FA, c, v, voit); self.ombres_poly += [(q, 3.4) for q in self.EM.couverts]; self.EM.couverts = []; self.murs_sol += P; self.profonds += P

    def fronts_de(self, G):
        """T384 : `style.fronts` [[côté -1 ou 1, début, fin, corniche m, étages, genre, ton]] le long de l'axe de la porte : les maisons de
        chaque mur de ce côté, coupées à ses bouts ({rang du mur: [(s0, s1, …)]}). `ombre_fronts` : part de
        leur hauteur qui porte ombre du côté qui tourne le dos au soleil (à 1, une rue étroite est toute à l'ombre l'après-midi)."""
        self.fronts = {}; k = 1 if self.s['ny'] else 0; o = 1 - k; self.tenus = set()
        for i, g in enumerate(G):
            if abs(g[4 + o]) < 0.99 or g[6] != 'N' or not any(q[0] * (g[o] - self.s['xy'[o]]) > 0 for q in self.st.get('fronts', [])) or abs(g[o] - self.s['xy'[o]]) > self.st.get('fronts_large', 16.0): continue
            a0, a1 = g[k], g[2 + k]; L = abs(a1 - a0); m = []
            for cote, u, v, *spec in self.st['fronts']:
                if cote * (g[o] - self.s['xy'[o]]) <= 0: continue
                u, v = sorted(((u - a0) * (1 if a1 > a0 else -1), (v - a0) * (1 if a1 > a0 else -1))); u, v = max(0.0, u), min(L, v)
                if v - u > 1.5: m.append([u, v, *spec])
            if not m: continue
            m.sort(); m[0][0], m[-1][1] = 0.0, L
            for a, b in zip(m, m[1:]): a[1] = b[0]
            self.fronts[i] = [tuple(q) for q in m]; self.tenus |= {q for _, _, q in g[8]}; P0 = lambda s, d: (g[0] + (g[2] - g[0]) * s / L - g[4] * d, g[1] + (g[3] - g[1]) * s / L - g[5] * d)
            f = self.st.get('ombre_fronts', 1.0) if g[4] * VERS_SOLEIL[0] + g[5] * VERS_SOLEIL[1] <= 0.02 else 1.0
            for u, v, h, *_ in m: h *= f; (xa, ya), (xb, yb) = P0(u, 0), P0(v, 13); self.O.boite(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), 0, h); self.ombre_poly([P0(u, 0), P0(v, 0), P0(v, 13), P0(u, 13)], h + 2.5 * f)

    def bouts(self):
        """Façades nues qui ferment au bord du cadre les rues qu'on voit filer (celles de la rue Royale ferment à 85 m)."""
        p = self.p; libre = p.libre & ~p.bati; r = []
        for bord, cases, xy, n in (('o', libre[:, 1], lambda v: (p.x0 + 0.3, v), (1, 0)), ('e', libre[:, -2], lambda v: (p.x1 - 0.3, v), (-1, 0)), ('s', libre[1], lambda v: (v, p.y0 + 0.3), (0, 1)), ('n', libre[-2], lambda v: (v, p.y1 - 0.3), (0, -1))):
            if not self.rl and n[0] * self.s['nx'] + n[1] * self.s['ny'] > 0.5: continue             # le bord de la porte
            if bord in self.st.get('sans_bout', ''): continue
            o = p.y0 if bord in 'oe' else p.x0; c = np.flatnonzero(np.diff(np.pad(cases.astype(int), 1)))
            for a, b in zip(c[::2], c[1::2]):
                if (b - a) * PLN.PAS < 5: continue
                a, b = o + a * PLN.PAS - 0.5, o + b * PLN.PAS + 0.5
                # T385 : pas de façade en travers de la porte, ni là où la fiche laisse filer la vue (`ouverts` : points)
                if any(dist(q, xy(a), xy(b)) < 14 for q in [*([self.porte[:2]] if self.rl else []), *self.st.get('ouverts', [])]): continue
                r.append((*xy(a), *xy(b), *n))
        return r

    def sans_voisin(self, x0, y0, x1, y1):
        """T715 : ce qui reste d'une façade de bout de rue une fois ôté ce qui barrerait la rue ouverte d'un voisin (`style.bouts_sans` [[x0, y0, x1, y1]], mètres du
        jeu, le long de cette façade) ; son ombre, elle, reste entière : le sol d'ici ne change pas."""
        L = math.dist((x0, y0), (x1, y1)); tx, ty = (x1 - x0) / L, (y1 - y0) / L; r = [(0.0, L)]
        for q in self.st.get('bouts_sans', []) if self.rl else []:
            P = [((x - x0) * tx + (y - y0) * ty, abs((y - y0) * tx - (x - x0) * ty)) for x, y in (self.rl.lieu(*q[:2]), self.rl.lieu(*q[2:]))]
            if max(e for _, e in P) > 1.0: continue
            a, b = sorted(s for s, _ in P); r = [p for u, v in r for p in ((u, min(v, a)), (max(u, b), v)) if p[1] - p[0] > 0.5]
        return [(x0 + tx * a, y0 + ty * a, x0 + tx * b, y0 + ty * b) for a, b in r]

    def immeubles_parc(self):
        """Immeubles isolés d'un parc : buvette de bois (petit), pavillon de pierre (long), sinon rien n'est inventé : volume de pierre nu."""
        for q, (c, b) in enumerate(self.p.immeubles):
            xs, ys = [v[0] for v in c], [v[1] for v in c]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); w, h = x1 - x0, y1 - y0
            if w < 1.6 or h < 1.6 or not self.p.ici((x0 + x1) / 2, (y0 + y1) / 2, 1): continue
            if max(w, h) < 16 and min(w, h) < 12:
                vers = 1 if self.vers_axe((x0 + x1) / 2, (y0 + y1) / 2)[1] > 0 else -1
                o, t = buvette(self.F, self.solide, x0, y0, x1, y1, vers, libre=lambda x, y: self.ok(x, y, 1.4)); self.ombres += o; self.pris += t
            elif w >= 24 and 9 <= h <= 26: pavillon(self.T, self.G, x0, y0 + 0.4, x1, y1 - 0.4, 0.0); self.pavillon_solide(x0, y0, x1, y1)
            else: self.volume(c, min(9.0, FC.haut_maison(max(1, self.etages(q)))))
            self.dessines.append(c); self.prendre((x0 + x1) / 2, (y0 + y1) / 2, 0.1)

    def bloc_solide(self, x0, y0, x1, y1, h):
        self.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-pavillon', h); self.ombre((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, h, 0.85)

    def pavillon_solide(self, x0, y0, x1, y1):
        self.bloc_solide(x0, y0, x1, y1, 8.0); ym = (y0 + y1) / 2
        for x, sx in ((x0, -1), (x1, 1)):
            for s in (-1, 1): self.solide(x + sx * 0.65, ym + s * 3.4, 0.65, 1.15, 'zone-pavillon', 6.2)

    def volume(self, c, h):
        """Emprise du relevé en pierre nue, corniche, toit plat : la place d'un monument, à dessiner à la main."""
        for (ax, ay), (bx, by) in zip(c, c[1:] + c[:1]):
            L = math.dist((ax, ay), (bx, by))
            if L < 0.3: continue
            n = ((by - ay) / L, -(bx - ax) / L); q = lambda s, d, z: (ax + (bx - ax) * s + n[0] * d, ay + (by - ay) * s + n[1] * d, z)
            for z0, z1, d, k in ((0, 0.9, 0.1, 0.92), (0.9, h - 0.5, 0.0, 1.0), (h - 0.5, h, 0.35, 1.04)): self.T.plan([q(0, d, z0), q(1, d, z0), q(1, d, z1), q(0, d, z1)], (210, 207, 197), (*n, 0), k)
            self.T.plan([q(0, 0.35, h - 0.5), q(1, 0.35, h - 0.5), q(1, 0, h - 0.5), q(0, 0, h - 0.5)], (180, 177, 166), (0, 0, -1)); nb = int(L / 4.2)
            for i in range(nb): s0, s1 = (i + 0.28) / nb, (i + 0.72) / nb; self.T.plan([q(s0, 0.03, 1.1), q(s1, 0.03, 1.1), q(s1, 0.03, h - 1.4), q(s0, 0.03, h - 1.4)], (58, 66, 72), (*n, 0))
            self.solide((ax + bx) / 2 - n[0] * 0.4, (ay + by) / 2 - n[1] * 0.4, L / 2, 0.45, 'zone-pavillon', round(h, 1), (bx - ax) / L, (by - ay) / L)
        for t in oreilles(c): self.T.plan([(*c[i], h) for i in t], (150, 148, 142), (0, 0, 1))
        self.remplir(c, h); self.ombre_poly(c, h)

    def remplir(self, c, h):
        """Le dedans d'une emprise en boîtes de 2 m : personne n'y naît, et il ne compte pas comme une poche fermée."""
        for xm, a, b in bandes(c, 2.0, min(v[0] for v in c), max(v[0] for v in c)):
            if b - a > 1.6: self.solide(xm, (a + b) / 2, 1.0, (b - a) / 2 - 0.4, 'zone-pavillon', round(h, 1))

    def vers_axe(self, x, y):
        T = self.p.travers(x, y); s = self.s; k = -1 if T > 0 else 1; return s['ny'] * k, -s['nx'] * k

    # --------------------------------------------------------------- arbres
    BOSQUET = (3.7, 9.6, 0.0, 3.6)                                                # bas, haut, sol, demi-largeur autour d'un tronc (m)

    def arbres(self):
        d, p = self.d, self.p; pts, g = [], {}
        if 'arbres' in self.st.get('fleuve', {}): self.troncs = self.FL.vie.troncs; return      # T822 : posés par quai_vie.py
        if 'arbres_releve' in self.st: return self.arbres_releve(*self.st['arbres_releve'])
        lignes = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for al in d.get('alignements', []) for a, b in zip(PLN.points(al), PLN.points(al)[1:]) for n in [max(1, round(math.dist(a, b) / 6.5))] for i in range(n + 1)]
        for x, y in [tuple(a['p']) for a in d.get('arbres', []) if 'p' in a] + [tuple(a['p']) for a in d.get('ville', {}).get('arbres', [])] + lignes:
            k = (int(x // 4), int(y // 4))
            if any((x - a) ** 2 + (y - b) ** 2 < 9.0 for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in g.get((k[0] + i, k[1] + j), ())) or not self.ok(x, y, 0.5, bord=1.0): continue
            P, T = p.profondeur(x, y), p.travers(x, y)
            if P < 9 and abs(T) < self.s['gorge'] + 4: continue
            g.setdefault(k, []).append((x, y)); pts.append((x, y))
        pts.sort(key=lambda q: p.profondeur(*q)); self.troncs = pts; voisins = lambda x, y: sum((x - a) ** 2 + (y - b) ** 2 < 81 for i in range(-3, 4) for j in range(-3, 4) for a, b in g.get((int(x // 4) + i, int(y // 4) + j), ())) - 1
        bord = p.elargir(p.chaussee, 9.0); H = lambda x, y: (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100
        masse, seuls, plat = [], [], []
        for x, y in pts:
            if self.jeu == 'pierre' or (self.genre == 'boulevard' and p.lire(bord, x, y)): plat.append((x, y))
            elif voisins(x, y) >= 3: masse.append((x, y))
            else: seuls.append((x, y))
        maxi = int((90 if self.jeu == 'pierre' else 64) * self.allege); pas = max(1, math.ceil(len(plat) / maxi)); plat = plat[::pas]
        jouable = p.elargir(p.jouable, 1.0)
        for x, y in plat:
            h = H(x, y); rot, ech = round(h * 6.283, 3), round(0.92 + 0.34 * ((h * 7.3) % 1), 3); self.poses.setdefault('platane', []).extend([round(x, 2), 0.0, round(-y, 2), rot, ech]); self.H.arbre(round(x, 2), round(y, 2), rot, ech)
        masse_ = masse if self.allege == 1 else [q for q in masse if H(q[1], q[0]) < self.allege + 0.15]      # troncs allégés sous la même masse de feuilles
        for x, y in masse_: h = H(x, y); self.poses.setdefault('tronc', []).extend([x, 0.0, -y, h * 6.283, 0.95 + 0.35 * h])
        proches = seuls[:: max(1, math.ceil(len(seuls) / (120 * self.allege)))]
        for x, y in proches: h = H(x, y); self.poses.setdefault('arbre', []).extend([x, 0.0, -y, h * 6.283, 0.72 + 0.2 * h])
        self.troncs = [(x, y, 'platane') for x, y in plat] + [(x, y, 'masse') for x, y in masse_] + [(x, y, 'seul') for x, y in proches]
        if masse: self.G.bosquet(masse, *self.BOSQUET)
        for x, y, k in self.troncs:
            if p.lire(jouable, x, y): self.solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
            self.prendre(x, y, 0.45)

    def en_rang(self, x, y):
        """T701 : un arbre du relevé passe-t-il à la taille en rideau (`style.arbres_tailles`) ? Tous, sauf si le constructeur du lieu choisit."""
        return True

    def arbres_releve(self, x0, x1, y0, y1):
        """T382 : les arbres du relevé de la Ville dans [x0, x1, y0, y1], tous, à leur place et à leur grandeur (platanes)."""
        self.troncs = []; jouable = self.p.elargir(self.p.jouable, 1.0); tailles = []; bas = self.st.get('arbres_mini', 0.55)      # T702 : la plus petite échelle, 0,55 d'office
        # T389 : dans un ordre fixe (la Ville rend ses arbres dans un ordre qui change, et les houppiers suivent les tirages)
        # T455 : ceux de la construction d'avant d'abord, qu'ils gardent leurs tirages quand le lieu s'agrandit
        j = self.rl.jeu if self.rl else lambda x, y: (x, y); vieux = {(round(v[0]), round(v[1])) for v in self.avant['arbres']}; neuf = lambda p: not any((round(p[0]) + u, round(p[1]) + v) in vieux for u in (-1, 0, 1) for v in (-1, 0, 1))
        for a in sorted(self.d.get('ville', {}).get('arbres', []), key=lambda a: (neuf(j(*a['p'])), *a['p'][::-1])):
            x, y = a['p']
            if not (x0 <= x <= x1 and y0 <= y <= y1): continue
            # T389 : un arbre de l'autre côté de la porte est au voisin ; ici, il ne fait que porter son ombre
            if self.passe(x, y, True) or any(math.dist(self.rl.jeu(x, y), c) < 2.0 for c in self.arbres_parent) or self.rl and (x - self.porte[0]) * self.porte[2] + (y - self.porte[1]) * self.porte[3] < 0: self.troncs_voisins.append((x, y, 'platane')); continue
            h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot, ech = round(h * 6.283, 3), round(0.7 + (a.get('haut') or 14) / 36, 3); ess = None
            if 'arbres_haut' in self.st: ech = round(min(1.2, max(bas, (a.get('haut') or 12) / self.st['arbres_haut'])), 3)      # T616 : à la hauteur du relevé, `arbres_haut` étant celle du modèle
            n0 = len(self.H.a['position'])
            if self.st.get('essences') and a.get('genre') != 'Platanus': E = {**ESSENCES, **(self.st['essences'] if isinstance(self.st['essences'], dict) else {})}; ess = E.get(a.get('genre'), E['']); ech = round(min(1.2, max(bas, (a.get('haut') or 6) / 14)), 3)      # T455 : un petit arbre reste petit ; T702 : `essences` peut porter les siennes
            self.poses.setdefault('platane', []).extend([round(x, 2), 0.0, round(-y, 2), rot, ech])
            # T682, `style.arbres_tailles` : les platanes d'un rang sont taillés en rideau après la boucle (rideau_taille.py)
            if 'arbres_tailles' in self.st and not ess and self.en_rang(x, y): tailles.append((round(x, 2), round(y, 2), len(self.poses['platane']) - 1))
            else: self.H.arbre(round(x, 2), round(y, 2), rot, ech, ess)
            if 'rideau' in self.st and len(self.H.a['position']) > n0: P = self.H.a['position']; f = min(1.0, self.st['rideau'] / (5.3 * ech)); P[n0::3] = [round(x + (v - x) * f, 3) for v in P[n0::3]]      # T616 : houppier resserré en travers de l'avenue (taille en rideau), `rideau` : demi-largeur
            self.troncs.append((x, y, 'platane')); self.prendre(x, y, 0.45)
            if self.p.lire(jouable, x, y): self.solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
        if tailles: self.rideaux, self.tailles = RT.tailler(self.H, tailles, self.st['arbres_tailles'], self.poses['platane'], self.arbres_voisins())

    # --------------------------------------------------------------- sol
    def ombre_poly(self, c, h): self.ombres_poly.append((c, h))

    def peindre_sol(self):
        p, rue_ = self.p, self.jeu == 'pierre'; Fe = self.Fe = self.FEUILLE(p.cadre, SR.DALLE, self.st.get('sol'), self.rl); L = lambda m: Fe.lire(p, m)
        gris = lambda m, r: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) / 255
        util = (Fe.x > p.x0 - 3) & (Fe.x < p.x1 + 3) & (Fe.y > p.y0 - 3) & (Fe.y < p.y1 + 3)
        if not rue_:                                                              # parc : sable, sauf un trottoir de dalles le long des chaussées
            sable = ~L(p.elargir(p.chaussee, 5.0)) if p.chaussee.any() else np.ones(Fe.x.shape, bool)
            Fe.rgb[sable] = GRAVIER; Fe.masque[sable] = (0, 0, GRAIN_SABLE, 0)
            sous = np.zeros((Fe.H, Fe.W)); im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im); ray = 2.8 / Fe.LX * Fe.W
            for x, y, k in self.troncs:
                if k == 'masse': u, v = Fe.px(x, y); dr.ellipse([u - ray, v - ray, u + ray, v + ray], fill=255)
            sous = np.asarray(im.filter(ImageFilter.GaussianBlur(5)), float) / 255 * sable; Fe.peindre(sous, TERRE, 0.8)
            Fe.peindre((self.r.rand(Fe.H, Fe.W) > 0.95) * np.clip(sous * 1.3, 0, 1), (150, 120, 76), 0.4)
            r2 = np.random.RandomState(9); w = np.asarray(Image.fromarray((r2.rand(max(2, int(Fe.LY / 9)), max(2, int(Fe.LX / 9))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
            Fe.rgb *= 1 + ((w - 0.5) * sable)[..., None] * np.array([0.12, 0.15, 0.24])
        ch = L(p.chaussee); pave = L(p.ruban([(r['l'], p.largeur(r) + 3) for r in p.rues if r.get('surface') in ('sett', 'paving_stones', 'cobblestone')])) & ch
        if 'paves_hors' in self.st: pave &= ~L(p.ruban([(r['l'], p.largeur(r)) for r in p.rues if r.get('name') in self.st['paves_hors']]))      # T789 : les pavés d'une rue s'arrêtent au bord de la chaussée qu'elle rejoint
        if 'paves' in self.st:
            X, Y = self.rl.jeu(Fe.x, Fe.y) if self.rl else (Fe.x, Fe.y); pave = ch & (Y >= self.st['paves'][0]) & (Y <= self.st['paves'][1]) & (np.abs(X) < 15 if self.rl else True)   # T389 : en mètres du jeu, dans l'axe de la porte
        if 'paves_lieu' in self.st: pave = ch & (Fe.y >= self.st['paves_lieu'][0]) & (Fe.y <= self.st['paves_lieu'][1])      # T596 : lieu en biais, en mètres de son repère
        Fe.rgb[ch] = SR.ENROBE; Fe.masque[ch] = (0, 0, 255, 0); Fe.rgb[pave] = SR.PAVE; Fe.masque[pave] = (255, 0, 0, 0)
        if 'trottoir_enrobe' in self.st: TR.enrobe(Fe, p, L, ch, self.st['trottoir_enrobe'])      # T828
        if 'dalles_grises' in self.st: SR.dalles_grises(Fe, p, L, ch, self.st['dalles_grises'])
        for r in p.rues:
            n = max(2, min(8, round(p.largeur(r) / 3.4)))
            for a, b in zip(r['l'], r['l'][1:]):
                l = math.dist(a, b)
                if l < 6: continue
                tx, ty = (b[0] - a[0]) / l, (b[1] - a[1]) / l; s = (Fe.x - a[0]) * tx + (Fe.y - a[1]) * ty; t = -(Fe.x - a[0]) * ty + (Fe.y - a[1]) * tx
                SR.roues(Fe, ch & (s >= 0) & (s < l) & (np.abs(t) < p.largeur(r) / 2), t, [(i - (n - 1) / 2) * p.largeur(r) / n for i in range(n)])
        SR.caniveaux(Fe, self.aretes)
        if self.profil and not self.st.get('enrobe_lisse'): self.profil.user(Fe, ch)
        if self.st.get('couvert'): self.user_sol(Fe, ch)
        for m in self.murs_sol: SR.pied(Fe, *m)
        herbe = L(p.herbe); raies = 1 + self.st.get('tonte', 0.05) * np.sign(np.sin((Fe.x * self.s['ny'] + Fe.y * self.s['nx']) * math.pi / 1.6)); q = gris(herbe, self.st.get('bord_herbe', 1.0))
        Fe.rgb += (np.asarray(self.st.get('herbe', HERBE), float)[None, None, :] * raies[..., None] - Fe.rgb) * q[..., None]; Fe.masque[herbe] = (0, 0, 255, 0)
        if not rue_:
            pl = np.clip(q + gris(L(p.bati | p.eau), 1.0), 0, 1); Fe.peindre(np.clip(gris(pl, 2.2) * 2.2, 0, 1) * (1 - pl) * sable, (158, 146, 120), 0.45)
        sables = np.zeros(Fe.x.shape, bool)
        for q in self.st['fleuve'].get('sable', []) if self.FL else ():           # T824 : terre-plein sablé dans une rue de pierre
            m = L(p.masque([[self.FL.l(v) for v in q]])) & ~ch; sables |= m; Fe.rgb[m] = SABLE_PLACE; Fe.masque[m] = (0, 0, GRAIN_SABLE, 0)
        fl = Fe.part(p.fleurs)
        Fe.peindre(fl, (88, 112, 62)); Fe.masque[fl > 0.5] = (0, 0, 255, 0)
        Fe.rgb[L(p.eau)] = (40, 58, 50)
        Fe.bruit(9.0, 0.04 * self.allege, 11); Fe.bruit(2.6, 0.022 * self.allege, 12)
        if rue_: Fe.rgb *= self.st.get('clarte', 1.2)
        # ombres : immeubles balayés vers le nord-est, couronnes, mobilier
        im = Image.new('L', (Fe.W * 2, Fe.H * 2), 0); dr = ImageDraw.Draw(im)
        for c, h in self.ombres_poly:
            bout = [(x + OMBRE_X * h, y + OMBRE_Y * h) for x, y in c]
            for poly in [c, bout] + [[c[i - 1], c[i], bout[i], bout[i - 1]] for i in range(len(c))]: dr.polygon([Fe.px(x, y, 2) for x, y in poly], fill=255)
        plein = 0.6 if rue_ else 0.84; Fe.ombre = np.asarray(im.resize((Fe.W, Fe.H), Image.BOX), float) / 255 * plein
        if not rue_: Fe.ombre = gris(Fe.ombre, 1.6)
        im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im); k = {'platane': (5.0, 13.0, 4.4) if self.st.get('couvert') else (5.5, 12.0, 3.4), 'masse': (4.5, 8.5, 3.1), 'seul': (3.5, 7.0, 2.6)}
        tailles = {(round(x, 2), round(y, 2)) for x, y in getattr(self, 'tailles', ())}
        for c, za, zb in getattr(self, 'rideaux', ()):                            # T682 : l'ombre d'un bloc taillé, son emprise glissée de son bas à son haut
            bas, bout = [(x + OMBRE_X * za, y + OMBRE_Y * za) for x, y in c], [(x + OMBRE_X * zb, y + OMBRE_Y * zb) for x, y in c]
            for poly in [bas, bout] + [[bas[i - 1], bas[i], bout[i], bout[i - 1]] for i in range(4)]: dr.polygon([Fe.px(x, y) for x, y in poly], fill=255)
        for x, y, g in self.troncs + self.troncs_voisins:
            if (round(x, 2), round(y, 2)) in tailles: continue
            za, zb, ray = k[g]; Fe.trainee(dr, Fe.px(x + OMBRE_X * za, y + OMBRE_Y * za), Fe.px(x + OMBRE_X * zb, y + OMBRE_Y * zb), ray)
        r3 = np.random.RandomState(31); nap = lambda m: np.asarray(Image.fromarray((r3.rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
        fond, creux, net = self.st.get('ombrage', (0.86 if not rue_ else 0.62, 0.6, 8)); taches = fond - creux * np.clip((0.62 * nap(1.5) + 0.38 * nap(5.0) - 0.53) * net, 0, 1)
        taches = np.where(sables, np.clip(taches + 0.2, 0.42, 0.82), taches)      # T824 : sous un quinconce, l'ombre se referme
        if self.st.get('couvert'):
            # T384 : couvert presque continu : ombre dense et chaude, percée de taches de soleil de 0,6 à 2 m (un cinquième du sol)
            t = 0.55 * nap(1.1) + 0.45 * nap(2.7); trou = np.clip((t - np.quantile(t, 0.68)) * 9, 0, 1); taches = 0.74 - 0.68 * trou
            sous = Image.new('L', (Fe.W, Fe.H), 0); d2 = ImageDraw.Draw(sous)
            for x, y, _ in self.troncs: Fe.trainee(d2, Fe.px(x, y), Fe.px(x, y), 5.5)
            # le soleil perce aussi au pied des arbres que les immeubles ombrent, plus faible
            Fe.ombre *= 1 - 0.5 * np.asarray(sous.filter(ImageFilter.GaussianBlur(2)), float) / 255 * np.roll(trou, 37, 0)
        Fe.ombre = np.maximum(Fe.ombre, np.asarray(im.filter(ImageFilter.GaussianBlur(self.st.get('flou_arbres', 1.6))), float) / 255 * np.clip(taches, 0, 1)); Fe.ombres_mobilier(self.ombres)
        if 'pied' in self.st:                                                     # T626, `style.pied` [force, mètres] : l'ombre de contact au pied des fronts, au soleil comme à l'ombre
            f, m = self.st['pied']; e = math.dist(Fe.px(0, 0, 2), Fe.px(0, 1, 2)); im = Image.new('L', (Fe.W * 2, Fe.H * 2), 0); dr = ImageDraw.Draw(im)
            for c, _ in self.ombres_poly: dr.polygon([Fe.px(x, y, 2) for x, y in c], fill=255)
            Fe.ombre = np.maximum(Fe.ombre, f * np.clip(np.asarray(im.filter(ImageFilter.GaussianBlur(m * e / 2)).resize((Fe.W, Fe.H), Image.BOX), float) / 255 * 2, 0, 1))
        # T626, `style.ombre_chaude` [r, v, b] : sans couvert, le sol à l'ombre des arbres et des fronts reçoit la même chaleur (il tirait au gris bleu sur les dalles, au lilas sur l'enrobé)
        if 'ombre_chaude' in self.st and not self.st.get('couvert'): Fe.rgb *= 1 + (gris(np.clip(Fe.ombre, 0, 1), 1.5) * np.where(ch, 0.6, 1.0) * self.seuil(Fe))[..., None] * np.array(self.st['ombre_chaude'])
        if self.st.get('couvert'): Fe.rgb *= 1 + (gris(np.clip(Fe.ombre, 0, 1), 5) * np.where(ch, 0.6, 1.0) * self.seuil(Fe))[..., None] * np.array([0.13, 0.03, -0.12])
        if not rue_: Fe.rgb *= 1 + (gris(np.clip(Fe.ombre, 0, 1), 7) * ~ch)[..., None] * np.array([0.09, 0.02, -0.12])
        Fe.ombre = np.round(np.clip(Fe.ombre, 0, 1) * 24) / 24; Fe.ombre[~util] = 0; Fe.rgb[~util] = 128
        z = np.array(SR.ENROBE_Z, float); k = self.st.get('route_neutre', 0.0)                # T620 : `route_neutre` 0 à 1 : l'enrobé tiré vers le gris (sa teinte chaude lisait brun à l'ombre d'une rue étroite)
        SR.enrobe_grenu_ici(Fe, ch & ~pave, chaude=tuple(z + (z.mean() - z) * k), force=self.st.get('grain_route', (0.32, 0.09)))
        if self.st.get('enrobe_lisse'):                                           # T651 : le grain peint au texel faisait de grandes taches (T388) ; l'usure du profil vient après
            SR.lisser_enrobe(Fe, ch)
            if self.profil: self.profil.user(Fe, ch)
        if 'accord' in self.st: self.accorder(Fe, ch, util & ~pave, self.st['accord'], (Fe.x - self.s['x']) * self.s['nx'] + (Fe.y - self.s['y']) * self.s['ny'] - 7)      # T789
        rp = self.st.get('clarte_porte') or self.st.get('repli')                       # T826, `style.clarte_porte` : les mêmes `clarte` et `clarte_trottoir`, pour une porte sans `style.repli`
        if isinstance(rp, dict) and 'clarte' in rp:      # T651 : à la ligne où le sol change de paquet, la clarté de celui du parent ; la sienne 30 m plus loin
            d = Fe.y - rp['ligne'] if 'ligne' in rp else (Fe.x - self.s['x']) * self.s['nx'] + (Fe.y - self.s['y']) * self.s['ny'] - 7
            self.accorder(Fe, ch, util, rp, d)
        if 'paves_vers' in self.st:                                               # T824 : le pavé continue chez l'enfant : le sien en prend la clarté et la couleur, peu à peu, jusqu'à la ligne où le sol change de paquet
            q = self.st['paves_vers']; X, Y = self.rl.jeu(Fe.x, Fe.y) if self.rl else (Fe.x, Fe.y); f = np.clip(1 - ((q['x'] - X) * q['nx'] + (q['y'] - Y) * q['ny']) / q['long'], 0, 1); f = (f * f * (3 - 2 * f) * (pave & util))[..., None]
            g = Fe.rgb @ np.array([0.299, 0.587, 0.114]); Fe.rgb += (q['clarte'] * (g[..., None] + q['couleur'] * (Fe.rgb - g[..., None])) - Fe.rgb) * f

    @staticmethod
    def accorder(Fe, ch, util, k, d):
        """T710 : la chaussée et le trottoir chacun à la teinte du voisin (nombre ou [r, v, b]), la leur 30 m plus loin ; le même facteur pour les deux laissait un trottoir blanc contre le sien."""
        k = np.where(ch[..., None], k['clarte'], k.get('clarte_trottoir', k['clarte'])); Fe.rgb[util] *= (1 + (k - 1) * np.clip(1 - d / 30, 0, 1)[..., None])[util]

    def seuil(self, Fe):
        """0 à la porte, 1 à 12 m : l'usure et la chaleur propres au lieu n'y font pas de marche avec le sol du voisin."""
        s = self.s; return np.clip(((Fe.x - s['x']) * s['nx'] + (Fe.y - s['y']) * s['ny'] - 2) / 10, 0, 1)

    def user_sol(self, Fe, ch):
        """T384 : filet d'eau sombre et rive claire au pied des bordures, terre et feuilles autour des troncs, plaques d'usure."""
        for x0, y0, x1, y1, nx, ny in self.aretes:
            d = (Fe.x - x0) * nx + (Fe.y - y0) * ny; b = (Fe.x >= min(x0, x1) - 0.1) & (Fe.x <= max(x0, x1) + 0.1) & (Fe.y >= min(y0, y1) - 0.1) & (Fe.y <= max(y0, y1) + 0.1)
            Fe.rgb[b & ch & (d > 0) & (d < 0.45)] *= 0.72; Fe.rgb[b & ~ch & (d <= 0) & (d > -0.5)] *= 1.1
        q = self.seuil(Fe); r = np.random.RandomState(384); nap = lambda m: np.asarray(Image.fromarray((r.rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
        Fe.rgb *= 1 + ((np.clip(nap(3.2), 0, 1) - 0.5) * 0.2 + (nap(0.9) - 0.5) * 0.12)[..., None] * q[..., None] * np.array([1.0, 0.95, 0.85])
        for x, y, _ in self.troncs: Fe.rgb *= 1 - 0.3 * np.clip(1.7 - np.hypot(Fe.x - x, Fe.y - y), 0, 1)[..., None] * np.array([0.7, 0.9, 1.1])

    def grilles(self):
        """T384 : au pied de chaque arbre, un cadre de granit et une grille de fonte à fentes, posés sur le trottoir."""
        F = self.F; z = SL.SLAB_H
        for x, y, _ in self.troncs:
            if self.p.lire(self.p.chaussee, x, y): continue
            for d, h, c in ((0.86, 0.015, (138, 133, 123)), (0.77, 0.03, (66, 63, 58))): F.plan([(x - d, y - d, z + h), (x + d, y - d, z + h), (x + d, y + d, z + h), (x - d, y + d, z + h)], c, (0, 0, 1))
            for k in (-0.5, 0.5): F.plan([(x + k - 0.06, y - 0.66, z + 0.045), (x + k + 0.06, y - 0.66, z + 0.045), (x + k + 0.06, y + 0.66, z + 0.045), (x + k - 0.06, y + 0.66, z + 0.045)], (92, 87, 78), (0, 0, 1))

    def nappe(self, sol, xs, rangs, eaux): sol_perce(sol, self.Fe.uv, xs, rangs, eaux)

    def mailler_sol(self):
        """Sol à plat, dalles surélevées de part et d'autre des chaussées, fonds des façades."""
        p, Fe = self.p, self.Fe; sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); x0, x1, y0, y1 = p.cadre
        if self.s['ny'] and self.jeu == 'pierre' and self.s['y'] > 0: y0 = max(y0, 172.0)
        eaux = [q for q, _, _ in self.EA.plans] if self.genre == 'jardin' else []
        ys = [y0, y1]
        for q in eaux: ys += [(min(v[1] for v in q) + max(v[1] for v in q)) / 2]
        # une bande par bassin et rien de percé hors du jardin : l'eau y est posée sur un fond peint
        bornes = [y0] + [(a + b) / 2 for a, b in zip(sorted(ys[2:]), sorted(ys[2:])[1:]) if b - a > 30] + [y1]
        if self.rl:                                                               # deux moitiés, chacune sur sa colonne de la feuille repliée
            Y = p.Y[:, None] < Fe.pli
            for Fe.cote, a, b, m in ((0, y0, Fe.pli, Y), (1, Fe.pli, y1, ~Y)):
                self.FL.nappe(sol, Fe.uv, a, b) if self.FL else self.nappe(sol, [x0, x1], [(a, b)], [])      # T787 : comme sans repli, un lieu peut percer son sol
                for ext, trous in self.FL.dalles(self.hors_chaussee() & m) if self.FL else p.contours(self.hors_chaussee() & m, 0.4, 6.0): SL.dalles(sol, Fe, [PLN.ponter(ext, trous)], oreilles)
            Fe.cote = None
        else:
            self.nappe(sol, [x0, x1], list(zip(bornes, bornes[1:])), eaux)
            for ext, trous in self.dalle: SL.dalles(sol, Fe, [PLN.ponter(ext, trous)], oreilles)
        if self.jeu == 'pierre':
            uv = Fe.uv(*next(((x, y) for x, y in ((p.X[i], p.Y[j]) for j in range(40, p.h, 37) for i in range(40, p.l, 37)) if p.lire(p.jouable & ~p.chaussee, x, y)), (x0 + 1, y0 + 1)))
            for m in self.murs_sol:
                # T386 : derrière les vitrines profondes
                k = GM.FOND_VIT - 0.45 if m in self.profonds else 0.0
                for x0, y0, x1, y1, haut in MA.fonds_coupes(m, getattr(self.FA, 'retraits', ())): self.FA.fonds(sol, uv, x0 - m[4] * k, y0 - m[5] * k, x1 - m[4] * k, y1 - m[5] * k, *m[4:], haut=haut)
        return sol

    # --------------------------------------------------------------- voirie : bordures, passages, axes
    def hors_chaussee(self): return ~self.p.chaussee                             # T783 : un lieu au bord de l'eau en retire ce qui n'est pas du sol

    def voirie(self):
        p = self.p; self.dalle = self.FL.dalles(self.hors_chaussee()) if self.FL else p.contours(self.hors_chaussee(), 0.4, 6.0) if p.chaussee.any() else []; self.aretes, self.traits = [], []
        for ext, trous in self.dalle:
            for c in [ext, *trous]:
                for a, b in zip(c, c[1:] + c[:1]):
                    L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); m = ((a[0] + b[0]) / 2 + n[0] * 0.5, (a[1] + b[1]) / 2 + n[1] * 0.5)
                    if p.ici(*m) and p.lire(p.chaussee, *m): self.aretes.append((*a, *b, *n))
        ici = p.elargir(p.jouable, 25.0); passages = []
        for y in self.st.get('passages', []):                                      # donnés par la fiche : en travers de l'axe de la porte
            a, b = self.s['x'] - self.st['chaussee'], self.s['x'] + self.st['chaussee']; passages.append((self.s['x'], y)); self.traits.append(((a + 0.3, y), (b - 0.3, y), 2.0, True))
        for q in [] if 'passages' in self.st else self.d.get('passages', []):       # d'une bordure à l'autre
            g = PLN.points(q)
            if len(g) < 2: continue
            L = math.dist(g[0], g[-1]); t = np.linspace(-0.15, 1.15, 200); r = [(g[0][0] + (g[-1][0] - g[0][0]) * k, g[0][1] + (g[-1][1] - g[0][1]) * k) for k in t]; s = [k for k in r if p.lire(p.chaussee, *k)]
            if len(s) < 8 or L < 3 or not p.lire(ici, *s[len(s) // 2]) or any(math.dist(s[len(s) // 2], m) < 6 for m in passages): continue
            u = ((s[-1][0] - s[0][0]), (s[-1][1] - s[0][1])); l = math.hypot(*u); u = (u[0] / l, u[1] / l); passages.append(s[len(s) // 2])
            self.traits.append(((s[0][0] + u[0] * 0.3, s[0][1] + u[1] * 0.3), (s[-1][0] - u[0] * 0.3, s[-1][1] - u[1] * 0.3), 2.0, True))
        self.passages = passages
        # T620 : `bandes_velo` [x, y0, y1] : la ligne de tirets larges d'une bande cyclable ; `sans_axe` : pas de tirets d'axe (rue à sens unique)
        for x, ya, yb in self.st.get('bandes_velo', []): self.traits += [((x, y), (x, y + 3.0), 0.11, False) for y in np.arange(ya, yb - 3.0, 4.5) if all(abs(y + 1.5 - m[1]) > 4.5 for m in passages)]
        if 'lignes' in self.st: self.traits += TR.lignes(self, passages)           # T828
        for r in [] if self.st.get('sans_axe') else p.rues:                       # axe et files en tirets, interrompus aux passages et aux carrefours
            w = p.largeur(r); n = int(r.get('lanes') or 2); files = [0.0] if n < 4 else [0.0, -w / 4, w / 4]
            for a, b in zip(r['l'], r['l'][1:]):
                L = math.dist(a, b); u = ((b[0] - a[0]) / max(L, 1e-6), (b[1] - a[1]) / max(L, 1e-6))
                for o in files:
                    s = 4.0
                    while s < L - 4:
                        q = (a[0] + u[0] * s - u[1] * o, a[1] + u[1] * s + u[0] * o); e = (q[0] + u[0] * (3 if not o else 1.5), q[1] + u[1] * (3 if not o else 1.5))
                        croise = any(k is not r and min(dist(q, c, f) for c, f in zip(k['l'], k['l'][1:])) < p.largeur(k) / 2 + 2 and abs(sens(k) @ np.array(u)) < 0.8 for k in p.rues)
                        if p.lire(ici, *q) and p.lire(p.chaussee, *e) and not croise and all(math.dist(q, m) > 6 for m in passages): self.traits.append((q, e, 0.075 if not o else 0.06, False))
                        s += 10.0

    def le_long(self, pas, retrait, dec=0.0, mini=14.0, principal=True):
        """Points et cap le long des bordures de la rue, `retrait` m en dedans du trottoir : [(x, y, angle de la rue)]."""
        r = []; pas /= max(self.allege, 0.4)
        for x0, y0, x1, y1, nx, ny in self.aretes:
            L = math.dist((x0, y0), (x1, y1))
            if L < mini or (principal and abs(nx * self.s['nx'] + ny * self.s['ny']) > 0.35): continue
            s = 5.0 + dec
            while s < L - 4: r.append((x0 + (x1 - x0) * s / L - nx * retrait, y0 + (y1 - y0) * s / L - ny * retrait, math.atan2(y1 - y0, x1 - x0), nx, ny)); s += pas
        return r

    def meubler_rue(self):
        """Mobilier d'une chaussée : candélabres, bornes, feux et potelets des passages, corbeilles, colonne, kiosque, bancs, terrasses, étals."""
        p, jouable = self.p, self.p.elargir(self.p.jouable, 0.5); ici = lambda x, y: p.lire(jouable, x, y)
        if 'aire' in self.st: ici = lambda x, y: p.lire(jouable, x, y) and any(PLN.dans_boite(b, x, y) for b in self.aire)
        def tourne(x, y, rot, f):
            """La pièce le long d'une rue de cap `rot` (les pièces sont droites le long de y)."""
            a = (rot - math.pi / 2 + math.pi / 2) % math.pi - math.pi / 2; f(*self.boite(0.0 if abs(a) < 0.02 else a)(x, y))
        CP = self.st.get('mobilier_copies', ())
        def poser(x, y, rot, ray, nom, *k):
            """La pièce cuite dans le mobilier ; T622, `style.mobilier_copies` : une copie à niveaux de distance (`_matieres`), même solide, même place."""
            if nom in CP:
                a = rot % math.pi - math.pi / 2; a = 0.0 if abs(a) < 0.02 else a; _, s, m = self.boite(a)(x, y)
                getattr(rue(Volumes(local=True), s, m), nom)(0.0, 0.0, *k); self.poses.setdefault(nom, []).extend([round(x, 2), 0.0, round(-y, 2), round(a, 4), 1.0])
            else: tourne(x, y, rot, lambda F, s, m: getattr(rue(F, s, m), nom)(0.0, 0.0, *k))
            self.prendre(x, y, ray)
        for b in self.d.get('bouches', []) if self.rl else []:                     # T385 : les bouches d'abord (posées en dernier, 6 sur 10 ne trouvaient plus leur place), glissées de 6 m au plus entre deux arbres
            x, y = PLN.points(b)[0]
            q = next(((x + dx, y + dy) for dy in (0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6) for dx in (0, 0.5, -0.5) if ici(x + dx, y + dy) and all(self.ok(x + dx, y + dy + k, 1.0) for k in (-1.8, 0, 1.8))), None)
            if q: F, s, _ = self.boite(0.0)(*q); (getattr(self, 'guimard', GT.guimard) if GT.est_guimard(self, x, y) else V.bouche_metro)(F, s, 0.0, 0.0); self.pris += [(q[0], q[1] + k, 1.1) for k in (-1.8, 0, 1.8)]
        plus = [self.rl.lieu(*q) if self.rl else tuple(q) for q in self.st.get('bornes_plus', [])]
        arceaux = lambda b, cap: [(PLN.points(b)[0][0] + math.cos(cap) * k, PLN.points(b)[0][1] + math.sin(cap) * k) for k in (-1.5, -0.5, 0.5, 1.5)]
        rang = [(q, w[1]) for b in self.d.get('velos', []) for w in [self.voie(*PLN.points(b)[0])] if w for q in arceaux(b, w[1]) if ici(*q) and self.ok(*q, 0.42)]
        def hors_rang(x, y, demi):
            """B1049 : un corps passe-t-il entre ce poteau et chaque arceau à venir (0,2 sur 0,8 m, en travers de `cap`) ?"""
            return all(math.hypot(max(0.0, abs((x - q[0]) * math.cos(c) + (y - q[1]) * math.sin(c)) - 0.1), max(0.0, abs((y - q[1]) * math.cos(c) - (x - q[0]) * math.sin(c)) - 0.4)) >= PASSE_CORPS + demi for q, c in rang)
        def au_large(x, y, rot, ray, demi, bon=lambda x, y: True, long=GLISSE, quoi=''):
            """T710 : le point où le poteau laisse passer un corps à côté de tous les autres, glissé le long du trottoir s'il le faut ; None : il n'y en a pas (dit au compte rendu si la pièce est nommée par `quoi`, B1050)."""
            tient = lambda a, b: ici(a, b) and bon(a, b) and self.ok(a, b, ray)
            if not tient(x, y): return None      # une place refusée pour une autre raison le reste
            q = next(((a, b) for a, b in ((x + math.cos(rot) * k, y + math.sin(rot) * k) for k in long) if tient(a, b) and self.degage(a, b, demi, plus) and hors_rang(a, b, demi)), None)
            if q is None and quoi: print('  %s sans place : (%.1f ; %.1f)' % (quoi, *(self.rl.jeu(x, y) if self.rl else (x, y))))
            return q
        libre = lambda x, y: not any(math.hypot(x - a, y - b) < r for a, b, r in self.st.get('sans_potelets', []))      # T668b : `sans_potelets` [[x, y, rayon]] du lieu : pas de potelet là (deux potelets et un feu à 0,8 m l'un de l'autre, on s'y coinçait)
        tenus = self.st.get('passages_tenus')      # T1312 : un poteau de passage trop près d'un arbre ou d'un réverbère se décale (potelet : 1 m au plus le long du trottoir ; feu : aussi en retrait, 1,25 m), au lieu d'être ôté
        for a, b, _, raye in self.traits:
            if not raye: continue
            u = np.array(b) - np.array(a); l = np.hypot(*u); u = u / l; v = np.array([-u[1], u[0]])
            for bout, s in ((np.array(a), -1), (np.array(b), 1)):
                q = bout + u * s * 1.0 + v * 2.9 * s; w = q; q = au_large(*w, math.atan2(v[1], v[0]), 0.3, 0.1, quoi='' if tenus else 'feu')
                for k in (0.25, 0.5, 0.75, 1.0, 1.25) if tenus and ici(*w) and self.ok(*w, 0.3) else (): q = q or au_large(*(w + u * s * k), math.atan2(v[1], v[0]), 0.3, 0.1, long=(0, 0.25, -0.25), quoi='feu' if k > 1 else '')
                if q and all(math.dist(q, z[:2]) > z[2] for z in self.st.get('sans_feux', [])): poser(*q, math.atan2(v[1], v[0]), 0.3, 'feu', 1); self.ombre(*q, 0.08, 0.08, 3.4, 0.6)
                for k in (-1.2, 1.2):
                    q = bout + u * s * 0.75 + v * k
                    if ici(*q) and self.ok(*q, 0.1, bord=1) and libre(*q) and self.degage(*q, 0.07, plus): poser(*q, 0.0, 0.12, 'potelet')
                    elif tenus and (q := au_large(*q, math.atan2(v[1], v[0]), 0.1, 0.07, lambda x, y: self.ok(x, y, 0.1, bord=1) and libre(x, y), (0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1.0, -1.0), 'potelet')): poser(*q, 0.0, 0.12, 'potelet')
        for x, y in self.st.get('mats', []):
            poser(x, y, 0.0, 0.3, 'mat', self.s['x'] - x); self.ombre(x, y, 0.08, 0.08, 7.0, 0.6)
        for x, y in self.st.get('bancs', []):
            self.banc_simple(x, y, math.pi if x < self.s["x"] else 0.0)
        for x0, y0, x1, y1, pas in self.st.get('bancs_releve', []):                 # T455 : un banc du relevé sur `pas` dans une boîte, tourné vers l'allée
            for x, y in [q for q in (PLN.points(b)[0] for b in self.d.get('bancs', [])) if x0 < q[0] < x1 and y0 < q[1] < y1 and ici(*q)][::pas]:
                w = self.voie(x, y); self.banc_simple(x, y, math.atan2(w[0][1], w[0][0]) if w else 0.0)
        for x, y, rot, *_ in getattr(self, 'lampes', [] if 'mats' in self.st else self.le_long(26.0, 0.9)):
            if self.FL and self.FL.eclaire(x, y): continue                        # T824 : ce pont a ses candélabres
            q = au_large(x, y, rot, 0.25, 0.18, lambda a, b: p.ici(a, b, 1), GLISSE_LOIN, 'réverbère') if ici(x, y) else (x, y) if self.ok(x, y, 0.25) and p.ici(x, y, 1) else None      # hors de l'aire, un décor : il reste où il est
            if q: x, y = q; poser(x, y, rot, 0.3, 'reverbere', True, ici(x, y)); self.ombre(x, y, 0.08, 0.08, 5.2, 0.6)
        # terrasses de café avant le reste : contre un front, là où le trottoir garde 1,8 m de passage
        for g, a, b, cle in self.BO.liste if self.BO else []:                      # T553 : la terrasse d'un café du relevé, à la profondeur de ses rangs de tables
            if rangs := BO.BOUTIQUES[cle]['terrasse']:
                m = next((m for m in self.G_ if m[4] * g < -0.9 and min(m[1], m[3]) < (a + b) / 2 < max(m[1], m[3]) and abs(m[0]) < self.st.get('fronts_large', 16.0) + 4), None)
                if m is None: continue      # T616 : pas de front droit derrière ce café (pan coupé d'une rue de côté)
                if self.st.get('sieges'): GAR.GT.terrasse(self, (m[0] + m[2]) / 2, (a + b) / 2, -g, 0.0, b - a, rangs); continue      # T706 : chaises en vrais sièges
                x = (m[0] + m[2]) / 2; F, s, q = self.boite(math.pi if g < 0 else 0.0)(x, (a + b) / 2); Commerces(F, s, q).terrasse(0.0, 1, -(b - a) / 2 + 0.7, (b - a) / 2 - 0.7, None, rangs, BO.BOUTIQUES[cle]['chaises']); self.pris += [(x - g * 1.4, k, 1.5) for k in np.arange(a, b + 0.1, 1.5)]
        for x, y, nx, ny, l, rangs in self.BO.tables if self.BO else []:
            if self.st.get('sieges'): GAR.GT.terrasse(self, x, y, nx, ny, l, rangs); continue      # T624 : chaises en vrais sièges
            F, s, q = self.boite(math.atan2(-ny, -nx))(x, y); Commerces(F, s, q).terrasse(0.0, 1, -l / 2 + 0.7, l / 2 - 0.7, None, rangs, self.BO.chaises.get((x, y))); self.pris += [(x - ny * k + nx * 1.4, y + nx * k + ny * 1.4, 1.5) for k in np.arange(-l / 2, l / 2 + 0.1, 1.5)]     # T557
        for x, y, nx, ny, a, b in self.BO.etals if self.BO else []: self.solide(x, y, a, b, 'zone-kiosque', 1.1, -ny, nx); self.prendre(x, y, a)
        n_t = 0; cafes = [PLN.points(t)[0] for t in self.d.get('terrasses_cafe', []) if PLN.points(t)]
        cafes.sort(key=lambda q: p.profondeur(*q)); murs = [g for i, g in enumerate(self.G_) if i not in self.civils] if self.jeu == 'pierre' else []
        for g in sorted(murs, key=lambda g: min((math.dist(((g[0] + g[2]) / 2, (g[1] + g[3]) / 2), q) for q in cafes), default=0)):
            L = math.dist(g[:2], g[2:4])
            if n_t >= self.st.get('terrasses', 5) or g[7] < 1 or L < 9: continue
            t = ((g[2] - g[0]) / L, (g[3] - g[1]) / L); nx, ny = g[4], g[5]; mm = min(L / 2, max(6.0, min(L - 6.0, min((((q[0] - g[0]) * t[0] + (q[1] - g[1]) * t[1]) for q in cafes), key=lambda s: abs(s - L / 2), default=L / 2))))
            lg = min(13.0, L - 3); x, y = g[0] + t[0] * mm, g[1] + t[1] * mm
            if not all(ici(x + t[0] * a + nx * b, y + t[1] * a + ny * b) and not p.lire(p.chaussee, x + t[0] * a + nx * b, y + t[1] * a + ny * b) and self.ok(x + t[0] * a + nx * min(b, 2.6), y + t[1] * a + ny * min(b, 2.6), 0.05) for a in np.linspace(-lg / 2 - 0.6, lg / 2 + 0.6, 7) for b in (0.5, 2.6, 4.6)): continue
            F, s, m = self.boite(math.atan2(-ny, -nx))(x, y); Commerces(F, s, m).terrasse(0.0, 1, -lg / 2, lg / 2, TOILES_CAFE[n_t % 2]); n_t += 1; self.pris += [(x + t[0] * a + nx * 1.4, y + t[1] * a + ny * 1.4, 1.6) for a in np.arange(-lg / 2, lg / 2 + 0.1, 1.6)]
        for i, (x, y, rot, nx, ny) in enumerate(self.le_long(48.0, self.st.get('corbeilles_retrait', 1.6), 9.0)):      # T715 : sur un trottoir de 2 m, 1,6 m de la bordure est contre les façades, au milieu du passage
            q = au_large(x, y, rot, 0.4, 0.26, long=GLISSE_LOIN, quoi='corbeille') if x * self.st.get('corbeilles_cote', 0) >= 0 else None
            if q: poser(*q, rot, 0.4, 'corbeille')      # T714 : `corbeilles_cote` (-1 ou 1) : d'un seul côté de l'axe, l'autre trottoir est trop étroit devant des voitures garées
        for i, (x, y, rot, nx, ny) in enumerate(self.le_long(70.0, 2.4, 22.0)):
            if i < 4 and ici(x, y) and self.ok(x, y, 2.1) and all(ici(x - nx * k, y - ny * k) for k in (2.6, 3.6)): poser(x, y, rot, 2.2, 'kiosque' if i % 2 else 'colonne'); self.ombre(x, y, 1.0, 1.0, 3.2, 0.7)
        if self.genre == 'boulevard':
            for x, y, rot, nx, ny in self.le_long(19.0, 3.4, 4.0):
                if not ici(x, y): continue
                if abs(math.cos(rot)) < 0.02:                                  # long banc double : siege.ts ne le connaît que le long de y
                    if self.ok(x, y, 0.6) and all(self.devant(x + sg * 0.36, y, 0.0 if sg > 0 else math.pi, 1.2) for sg in (-1, 1)):
                        poser(x, y, rot, 0.6, 'banc', 3.6); self.ombre(x, y, 0.6, 1.8, 0.8, 0.5); [self.degager(x + sg * 0.36, y, 0.0 if sg > 0 else math.pi, 1.2) for sg in (-1, 1)]
                else: self.banc_simple(x, y, math.atan2(ny, nx))
        elif self.genre == 'rue':
            for x, y, rot, nx, ny in self.le_long(self.st.get('pas_bornes', 2 * A.TRAVEE), 0.45, 2.0):
                # T620 : `potelets` : potelets de fonte au lieu de bornes de pierre, aucun le long d'un rang garé (`garees_rangs`)
                # T1323 : `bornes_tenues` : une borne sans place à 2 m près va jusqu'à 6,4 m le long du trottoir, comme une corbeille, au lieu d'être ôtée
                q = au_large(x, y, rot, 0.2, 0.2, libre, GLISSE_LOIN if self.st.get('bornes_tenues') else GLISSE, 'borne' if self.st.get('bornes_tenues') else '')
                if q and not any(c * x > 0 and a - 2 <= y <= b + 2 for c, a, b in self.st.get('garees_rangs', [])): poser(*q, *((0.0, 0.12, 'potelet') if self.st.get('potelets') else (rot, 0.22, 'borne')))
        # T628, `style.bornes_plus` [[x, y] du jeu] : une borne posée à la main, là où l'aire s'arrête sans rien de dessiné
        for q in plus: poser(*q, 0.0, 0.22, 'borne')
        for q in self.st.get('kiosques_releve', []): x, y = self.rl.lieu(*q); poser(x, y, 0.0, 3.0, 'kiosque'); self.ombre(x, y, 1.4, 1.4, 3.2, 0.7)
        DR = 0
        for b in self.d.get('velos', []):                                          # arceaux à vélos : en épi, perpendiculaires à la voie la plus proche
            w = self.voie(*PLN.points(b)[0])
            if DR >= self.st.get('arceaux', 12) * self.allege or not w: continue
            cap = w[1]
            for q in arceaux(b, cap):
                if not ici(*q) or not self.ok(*q, 0.42): continue
                F, s, m = self.boite(cap if abs(math.sin(2 * cap)) > 0.03 else round(cap / (math.pi / 2)) * math.pi / 2)(*q); D2 = deux_roues(F); DR += 1
                # T822 : `sans_arceaux` [[x, y, rayon]] (mètres du jeu) : ôtés là où deux arceaux à 1 m retiennent un passant ; les vélos ne bougent pas
                if not any(math.dist(self.rl.jeu(*q) if self.rl else q, o[:2]) < o[2] for o in self.st.get('sans_arceaux', [])): D2.arceau(0.0, 0.0, True); s(0.0, 0.0, 0.1, 0.4, 'zone-borne', 0.9)
                if self.r.rand() >= 0.45: self.prendre(*q, 0.3); continue
                self.r.rand()                                                      # l'ancienne teinte du vélo : le tirage reste, le reste du lieu ne bouge pas
                # T563 : à mi-chemin de l'arceau suivant, parallèle à celui-ci, à 0,4 m de chacun (un conducteur y tient)
                a = cap if abs(math.sin(2 * cap)) > 0.03 else round(cap / (math.pi / 2)) * math.pi / 2; v = (q[0] + 0.5 * math.cos(a), q[1] + 0.5 * math.sin(a))
                if self.ok(*v, 0.35): self.velos.append([*v, a + math.pi / 2])
                else: X, Y = self.rl.jeu(*q) if self.rl else q; print('  vélo sans place : arceau (%.1f ; %.1f), rien à mi-chemin de l’arceau suivant' % (X, Y))   # T563 : il se dit, il ne disparaît pas sans un mot
                self.prendre(*q, 0.45)
        for x, y, _ in self.velos: self.prendre(x, y, 0.45)                        # après les rangées : un vélo ne chasse pas l'arceau voisin
        for b in [] if self.rl else self.d.get('bouches', []):                                        # bouches de métro du relevé, là où il y a la place
            x, y = PLN.points(b)[0]
            if ici(x, y) and self.ok(x, y, 2.2): F, s, _ = self.boite(0.0)(x, y); V.bouche_metro(F, s, 0.0, 0.0); self.prendre(x, y, 2.4)

    # --------------------------------------------------------------- jardin et parc
    def cuit(self, nom, fab, x, y, rot, ray, z, boite=None, ombre=None, genre=None):
        self.moules.cuire(self.F, fab, x, y, rot); self.prendre(x, y, ray); hw, hh = boite or (ray, ray); biais = abs(math.sin(2 * rot)) > 0.02
        if boite and not biais and abs(math.sin(rot)) > 0.5: hw, hh = hh, hw
        self.solide(x, y, hw, hh, 'zone-' + nom, z, *((math.cos(rot), math.sin(rot)) if boite and biais else ()))
        if ombre: self.ombre(x, y, *ombre)
        if genre: self.mobilier.append([genre, round(x, 2), round(y, 2), round(rot, 2)])

    def banc_simple(self, x, y, h):
        """Banc à dossier, devant tourné vers `h` et gardé libre ; un cap proche d'un axe s'y range. Retourné si le devant est pris, sinon omis."""
        h = round(h / (math.pi / 2)) * math.pi / 2 if abs(math.sin(2 * h)) < 0.2 else h
        for c in (h, h + math.pi):
            if self.ok(x, y, 0.6) and self.devant(x, y, c, 0.55): self.cuit('banc', banc, x, y, c, 0.6, 0.9, (0.3, 0.9), (0.5, 0.5, 0.8, 0.7), 'banc'); self.degager(x, y, c, 0.55); return

    def poser(self, nom, x, y, rot, ray, z, tag, ech=1.0, z0=0.0, genre=None, boite=None, ombre=None, note=None):
        self.poses.setdefault(nom, []).extend([x, z0, -y, rot, ech])
        self.prendre(x, y, ray); hw, hh = boite or (ray, ray)
        if tag: self.solide(x, y, hw, hh, tag, z, *((math.cos(rot), math.sin(rot)) if boite and abs(math.sin(2 * rot)) > 0.02 else ()))
        if ombre: self.ombre(x, y, *ombre)
        if genre: self.mobilier.append([genre, round(x, 2), round(y, 2), round(rot, 2)] + ([note] if note else []))

    def meubler_parc(self):
        """Bassins, haies, pelouses à arceaux, massifs, statues, lampes, bancs, corbeilles du relevé, chaises en grappes, orangers en ligne."""
        d, p, G, r = self.d, self.p, self.G, self.r; jouable = p.jouable; ici = lambda x, y, m=0.0: p.lire(jouable, x, y)
        for q in p.bassins:
            big = abs(aire_s(q)) > 300; ext, c = self.EA.bassin(q, 0.38 if big else 0.3, 0.85 if big else 0.45, 0.2 if big else 0.13); self.EA.clore(ext, 0.4, min(1.6, 0.35 * math.sqrt(abs(aire_s(q)))))
            if abs(aire_s(q)) > 60: self.EA.jet_eau(*c, 7.5 if big else 3.6)
        for h in d.get('haies', []):
            g = net(PLN.points(h)); h0 = h
            if len(g) < 2: continue
            segs = [q for q in zip(g, g[1:] + (g[:1] if 's' in h else [])) if math.dist(*q) > 0.05]
            if 's' in h and not any(p.lire(p.herbe | p.eau, sum(q[0] for q in g) / len(g) + a, sum(q[1] for q in g) / len(g) + b) for a in (-1, 0, 1) for b in (-1, 0, 1)):
                # une haie fermée sur du sable garderait une poche : on lui ouvre une entrée, ou on l'omet si elle est petite
                if abs(aire_s(g)) < 40: continue
                autres = [s for o in d['haies'] if o is not h0 for v in [net(PLN.points(o))] for s in zip(v, v[1:])]; mil = lambda s: ((s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2)
                k = max(range(len(segs)), key=lambda i: min(math.dist(*segs[i]) / 2, 3.0) + min([dist(mil(segs[i]), *s) for s in autres] + [4.0])); (a, b), l = segs[k], math.dist(*segs[k]); e = min(0.45, 1.6 / l); M = lambda u: (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
                segs = segs[k + 1:] + segs[:k]; segs = [(M(0.5 + e), b), *segs, (a, M(0.5 - e))]; h = {}
            if sum(math.dist(a, b) for a, b in segs) < 10 or not all(p.ici(*q, 2) and not p.lire(p.elargir(p.bati, 0.5) | p.chaussee | p.eau, *q) for q in g): continue
            haie_basse(G, self.solide, segs, 's' in h); self.haies = getattr(self, 'haies', []) + segs
        # pelouses : contours du plan (les allées y sont découpées) ; arceaux tant qu'il en reste au budget
        self.vertes = []; P = sorted(p.contours(p.herbe, 0.5, 25.0), key=lambda c: -abs(aire_s(c[0]))); reste = 900.0 * self.allege; clos = []
        for ext, _ in P:
            self.vertes.append(ext); L = sum(math.dist(a, b) for a, b in zip(ext, ext[1:] + ext[:1]))
            if self.genre == 'jardin' and L < reste and len(ext) < 40: arceaux(G, self.solide, ext); reste -= L; clos.append(ext)
        for g in p.fleurs:
            G.bordure(g, 'fleurs', 0.6, 0.1, [1.05, 1.05, 0.95]); self.vertes.append(g)
            if any(ici(*q) for q in g) and not any(dedans(v, *g[0]) for v in clos): massif_solide(self.solide, g if aire_s(g) > 0 else g[::-1])
        FIGS = list(ST.FIGURES)[:4]
        for i, o in enumerate(sorted((PLN.points(o)[0] for o in d.get('oeuvres', []) if PLN.points(o)), key=lambda q: p.profondeur(*q))[:12]):
            x, y = o
            if not ici(x, y) or not self.ok(x, y, 0.8): continue
            k = FIGS[i % len(FIGS)]; f = ST.FIGURES[k]; v = self.vers_axe(x, y); cap = math.atan2(v[1], v[0]) + 0.4 * (r.rand() - 0.5)
            self.moules.cuire(self.T, self.socles.setdefault(k, socle_statue(k)), x, y, cap); self.poser('st-' + k, x, y, cap, 0.6, f['haut'], 'zone-statue', z0=f['socle'][1], ombre=(0.4, 0.4, f['haut'] - 0.3, 0.85), genre='statue', note=k)
        route = p.elargir(p.chaussee, 6.0)
        for l in d.get('lampes', []):
            x, y = PLN.points(l)[0]
            if ici(x, y) and self.ok(x, y, 0.3) and not p.lire(route, x, y): self.poser('lampe', x, y, 0.0, 0.16, 4.4, 'zone-reverbere', genre='reverbere', ombre=(0.07, 0.07, 4.3, 0.75))
        cuit = self.cuit
        for b in d.get('bancs', []):                                               # tournés vers l'allée la plus proche, vers l'eau au bord d'un bassin
            x, y = PLN.points(b)[0]
            if not ici(x, y) or not self.ok(x, y, 0.9) or p.lire(route, x, y): continue
            e = min(p.bassins, key=lambda q: min(math.dist(v, (x, y)) for v in q), default=None); w = self.voie(x, y)
            if e and min(math.dist(v, (x, y)) for v in e) < 9: v = (sum(q[0] for q in e) / len(e) - x, sum(q[1] for q in e) / len(e) - y)
            else: v = w[0] if w else self.vers_axe(x, y)
            self.banc_simple(x, y, math.atan2(v[1], v[0]))
        for c in d.get('corbeilles', []):
            x, y = PLN.points(c)[0]
            if ici(x, y) and self.ok(x, y, 0.3): cuit('corbeille', corbeille, x, y, r.rand() * 6.28, 0.22, 1.0, ombre=(0.18, 0.18, 0.95, 0.6))
        def grappe(cx, cy, nb, vers):
            t = vers + math.pi / 2
            for q in range(nb):
                e = (q - (nb - 1) / 2) * 0.85; x, y = cx + e * math.cos(t) + (r.rand() - 0.5) * 0.5, cy + e * math.sin(t) + (r.rand() - 0.5) * 0.5
                h = vers + (r.rand() - 0.5) * 0.8
                if ici(x, y) and self.ok(x, y, 0.42, p.chaussee | p.herbe) and self.devant(x, y, h): self.poser('chaise', x, y, h, 0.3, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5)); self.degager(x, y, h)
        for q in p.bassins:
            cx, cy = sum(v[0] for v in q) / len(q), sum(v[1] for v in q) / len(q)
            for a, b in zip(q, q[1:] + q[:1]):
                L = math.dist(a, b); s = 1.5 + 2 * r.rand()
                while s < L - 1 and abs(aire_s(q)) > 60:
                    m = (a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L); e = math.dist(m, (cx, cy)); k = 1 + (3.0 + r.rand() * 1.6) / e; grappe(cx + (m[0] - cx) * k, cy + (m[1] - cy) * k, 1 + int(r.rand() * 3), math.atan2(cy - m[1], cx - m[0])); s += 4 + 5 * r.rand()
        fond = max(abs(p.x1 - p.x0) * abs(self.s['nx']), abs(p.y1 - p.y0) * abs(self.s['ny']))
        if self.genre == 'jardin':
            for P in np.arange(22.0, fond - 12, 9.5):                              # axe du jardin : orangers en caisse de part et d'autre, chaises en grappes
                for sg in (-1, 1):
                    x, y = self.monde(float(P), sg * 11.5)
                    if P < 150 and ici(x, y) and self.ok(x, y, 0.8, p.herbe): cuit('caisse', caisse, x, y, 0.0, 0.6, 1.2, ombre=(0.55, 0.55, 1.0, 0.85)); G.oranger(x, y, r.rand() * 6.283, 0.94 + 0.12 * r.rand()); self.ombres.append(('d', x + OMBRE_X * 2.45, y + OMBRE_Y * 2.45, 0.85, 0.8))
                    if r.rand() < 0.75 * self.allege: x, y = self.monde(float(P) + 4 * r.rand(), sg * (13.5 + 5 * r.rand())); grappe(x, y, 2 + int(r.rand() * 2.5), math.atan2(*self.vers_axe(x, y)[::-1]) if r.rand() < 0.6 else math.atan2(VERS_SOLEIL[1], VERS_SOLEIL[0]))

    # --------------------------------------------------------------- bords de l'aire
    def clore(self):
        """Ce qui arrête le joueur est dessiné : jardinières en travers des rues, haies et murs à balustres d'un parc, haies à l'entrée."""
        p, s = self.p, self.s
        if self.jeu == 'pierre':
            self.a_fermer = []
            for b in self.aire: self._barrer(b)
            if 'aplats_voisin' in self.st:                                      # T709 : les commerces d'un voisin, au bout fermé qu'on dessine de sa rue
                import aplats
                if self.rl: raise SystemExit('style.aplats_voisin : repère du jeu seulement')
                print('commerces du voisin, porte fermée : %d' % len(aplats.poser(self.BO, *self.st['aplats_voisin'])))
            closes = self.jointes(self.a_fermer)
            for u, w in closes: self.fermer_rue(u, w)
            self.reculs = [b for u, w in closes for b in self.recul(u, w)]
            for q in self.st.get('bornes', []): self.borne(*q)
            if self.st.get('bornes_liees'): self.lier_bornes()
            if self.rl:                                                           # T386 : un passage que la fermeture couperait n'est pas peint, ni ses feux : personne ne le traverse
                self.traits = [t for t in self.traits if not (t[3] and any(dist(q, t[0], t[1]) < 0.6 for q in self.barres))]
            return
        x0, y0, x1, y1 = self.aire[1]; g = s['gorge']; e = 0.7
        cotes = [((x0, y0 - e), (x1, y0 - e), (0, 1)), ((x1 + e, y0), (x1 + e, y1), (-1, 0)), ((x1, y1 + e), (x0, y1 + e), (0, -1)), ((x0 - e, y1), (x0 - e, y0), (1, 0))]
        for a, b, n in cotes:
            fond = n[0] * s['nx'] + n[1] * s['ny']
            if fond > 0.5:                                                        # côté de la place : haie taillée, ouverte à la porte
                for sg in (-1, 1):
                    P0, T1 = PLN.RETRAIT - e, abs(p.travers(*(a if sg * p.travers(*a) > 0 else b))); self.haie(self.monde(P0, sg * (g + 0.2)), self.monde(P0, sg * T1), 0.65, 1.1)
                    self.haie(self.monde(0.8, sg * (g + 0.5)), self.monde(P0 + 0.6, sg * (g + 0.5)), 0.45, 1.1)
                continue
            L = math.dist(a, b); m = int(L / 0.5); vu = [(a[0] + (b[0] - a[0]) * (i + 0.5) / m, a[1] + (b[1] - a[1]) * (i + 0.5) / m) for i in range(m)]; deb = 0
            sorte = lambda q: 'route' if p.lire(p.chaussee, *q) else 'bati' if any(dedans(c, *q) for c in self.dessines) else 'parc'
            for i in range(1, m + 1):
                if i < m and sorte(vu[i]) == sorte(vu[deb]): continue
                u, v = vu[deb], vu[i - 1]; k = sorte(u); l = math.dist(u, v); deb = i
                if l < 0.6 or k == 'bati': continue
                if k == 'route': self._bacs(u, v, n)
                elif self.genre == 'jardin' and fond > -0.5: mur_balustre(self.T, self.G, *((u, v) if (v[0] - u[0]) * n[1] - (v[1] - u[1]) * n[0] < 0 else (v, u)), (*n, 0), 3.4, 3.4); self.ombres_poly.append(([u, v, (v[0] - n[0] * 0.5, v[1] - n[1] * 0.5), (u[0] - n[0] * 0.5, u[1] - n[1] * 0.5)], 4.3))
                else: self.rideau(u, v, n, 3.4)

    def haie(self, a, b, e, h):
        """Haie basse taillée ; jardinières là où elle traverserait une chaussée."""
        L = math.dist(a, b); n = max(1, int(L / 0.5)); P = lambda k: (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); deb = 0
        route = [self.jeu != 'parc' or bool(self.p.lire(self.p.chaussee, *P(k + 0.5))) for k in range(n)]
        for k in range(1, n + 1):
            if k < n and route[k] == route[deb]: continue
            if (k - deb) * L / n > 0.5: self._bacs(P(deb), P(k), (0, 0)) if route[deb] else buis(self.G, P(deb), P(k), e, h, 'ab')
            deb = k

    def rideau(self, a, b, n, h):
        """Haie de bord de carte, vue de `n` : trois rangs de feuilles, le dernier frangé, et sa face arrière."""
        ens = max(0.0, n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1])
        for i in range(3):
            k = (0.42, 0.55, 0.7)[i] * (1 + 0.7 * ens); self.G.bande(a, b, h * i / 3 - (0.08 if i else 0), h * (i + 1) / 3, 'haie', [k, k, k * 0.88], (*n, 0), u0=i * 1.3, t1=1.0 if i == 2 else 0.84)

    def _bacs(self, a, b, n):
        L = math.dist(a, b); k = max(1, math.ceil(L / 3.05)); rot = math.atan2(b[1] - a[1], b[0] - a[0]) - math.pi / 2
        for i in range(k):
            t = (i + 0.5) / k; F, s, m = self.boite(rot)(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); rue(F, s, m).jardiniere(0.0, 0.0)

    def jointes(self, F):
        """T551 : deux clôtures bout à bout, coupées sur moins de 1,3 m au bord de deux boîtes de l'aire, se rejoignent : ce trou ne se franchissait pas.
        Dans le même alignement seulement : à un angle, la clôture pivotait et laissait des arrêts sans rien de dessiné."""
        F = [list(f) for f in F]
        for i, f in enumerate(F):
            for a, g in ((a, g) for a in (0, 1) for g in F[:i] + F[i + 1:]):
                o, e, L = f[a], f[1 - a], math.dist(*f)
                for q in g:
                    x, y = q[0] - o[0], q[1] - o[1]; tx, ty = (o[0] - e[0]) / max(L, 0.1), (o[1] - e[1]) / max(L, 0.1)
                    if 0.15 < x * tx + y * ty < 1.3 and abs(x * ty - y * tx) < 0.15 and not any(PLN.dans_boite(b, o[0] + x / 2, o[1] + y / 2) for b in self.aire): f[a] = q
        return F

    def recul(self, u, w):
        """T945 : l'aire dessinée passe de `style.recul` m derrière la clôture u-w, qui arrête toujours le joueur : la caméra, 4,7 m derrière lui, reste dans l'aire.
        Dehors, `client/src/decor/devant.ts` ouvrait tout ce qui était devant elle, façades comprises : du ciel jusqu'au sol au fond des rues."""
        r, L = self.st.get('recul', 0), math.dist(u, w)
        if not r or L < 1.5: return []
        a = ((w[0] - u[0]) / L, (w[1] - u[1]) / L); n = (a[1], -a[0]); P = lambda s, d: (u[0] + a[0] * s + n[0] * d, u[1] + a[1] * s + n[1] * d); dans = lambda d: any(PLN.dans_boite(b, *P(L / 2, d)) for b in self.aire)
        if dans(1.0) == dans(-1.0): return []
        sens = -1 if dans(1.0) else 1
        # une façade à moins de 1 m derrière la clôture : rien à prolonger
        if any(dist(P(L * i / 10, sens * j / 4), m[:2], m[2:4]) < 0.3 for i in range(2, 9) for j in range(1, 4) for m in self.murs_sol): return []

        def libre(s0, k):
            """Ce qui reste jusqu'au mur au bout de la clôture, du côté `k`, sans toucher l'aire du joueur : 1,5 m au plus."""
            for i in range(1, 16):
                if any(dist(P(s0 + k * (i / 10 + 0.1), sens * d), m[:2], m[2:4]) < 0.12 for d in (-0.25, *(r * j / 20 for j in range(21))) for m in self.murs_sol): return (i - 1) / 10
                if any(PLN.dans_boite(b, *P(s0 + k * i / 10, sens * d)) for d in (-0.25, r / 2, r) for b in self.aire): return i / 10 - 0.5
            return 1.5

        def boite(s0, s1, d0, d1):
            c = P((s0 + s1) / 2, sens * (d0 + d1) / 2); hw, hh = (s1 - s0) / 2, (d1 - d0) / 2; return (c[0] - hw, c[1] - hh, c[0] + hw, c[1] + hh, round(math.degrees(math.atan2(a[1], a[0])), 2))
        # la large ne touche pas l'aire du joueur (0,3 m) : on ne passe pas entre le bout de la clôture et le mur
        # un solide bas la remplit, de la clôture au bout : ni corps projeté ni poche où l'on resterait ; plus bas que la ligne de la caméra au joueur
        s0, s1 = (0.05, L - 0.05) if L < 3 else (-libre(0.0, -1), L + libre(L, 1)); x, y, x1, y1, _ = boite(s0, s1, 0.0, r); self.solide((x + x1) / 2, (y + y1) / 2, (x1 - x) / 2, (y1 - y) / 2, 'zone-barriere', 0.9, *a)
        return [boite(0.05, L - 0.05, -0.8, r)] + ([] if L < 3 else [boite(s0, s1, -0.25, r)])

    def borne(self, x, y):
        """T729 : une borne au point (x, y) du jeu, dans un angle de l'aire trop étroit pour un panneau de clôture : on s'y arrêtait sans rien voir."""
        u, w = self.rl.lieu(x, y) if self.rl else (x, y)
        if self.st.get('ceinture'): GAR.GT.borne(Repere(self.V, u, w, 0.0)); return
        self.poses.setdefault('potelet', []).extend([round(u, 2), 0.0, round(-w, 2), 0.0, 1.0]); self.solide(u, w, 0.07, 0.07, 'zone-potelet', 1.05)

    def lier_bornes(self, pas=2.0):
        """T944, `style.bornes_liees` : la rangée de `bornes` ferme la rue à elle seule (un solide bas d'une borne à la suivante, à moins de `pas` m), et l'aire
        peut se prolonger derrière elle : la caméra y recule sans en sortir, donc sans ouvrir les façades des deux côtés."""
        B = [self.rl.lieu(*q) if self.rl else tuple(q) for q in self.st['bornes']]
        for (xa, ya), (xb, yb) in zip(B, B[1:]):
            L = math.dist((xa, ya), (xb, yb))
            if L < pas: self.solide((xa + xb) / 2, (ya + yb) / 2, L / 2, 0.07, 'zone-barriere', 1.05, (xb - xa) / L, (yb - ya) / L)

    def fermer_rue(self, u, w):
        """T386 : barrières basses et potelets de u à w, pas de haies en bacs."""
        if self.st.get('ceinture'): GAR.ceinture(self, u, w); return
        for q in self.st.get('chaines', []):                                       # T654 : une impasse privée garde sa chaîne, sur `q[2]` mètres de part et d'autre du point ; le reste du bord se ferme comme ailleurs
            L = math.dist(u, w)
            if L < 0.5 or q[2] <= 4 or dist(q[:2], u, w) >= 4: continue
            pt = lambda s: (u[0] + (w[0] - u[0]) * s / L, u[1] + (w[1] - u[1]) * s / L); t = ((q[0] - u[0]) * (w[0] - u[0]) + (q[1] - u[1]) * (w[1] - u[1])) / L; a, b = max(0.0, t - q[2]), min(L, t + q[2])
            IM.chaine(Repere(self.F, *pt(a), math.atan2(w[1] - u[1], w[0] - u[0]), self.solide), b - a, lambda x, y: self.poses.setdefault('potelet', []).extend([round(x, 2), 0.0, round(-y, 2), 0.0, 1.0]))
            if a > 0.5: self.fermer_rue(u, pt(a))
            if L - b > 0.5: self.fermer_rue(pt(b), w)
            return
        seuls = lambda x, y: any(a < x < c and b < y < e for a, b, c, e in self.st.get('potelets_seuls', []))      # T668b : `potelets_seuls` [[x0, y0, x1, y1]] du lieu : là, des potelets et pas de barrière (bord d'une cour que le parent ouvre)
        if self.st.get('barrieres_basses'): GA.barriere(Repere(self.F, *u, math.atan2(w[1] - u[1], w[0] - u[0]), self.solide), math.dist(u, w), pas=2.6); return      # T455 : quatre fois moins de triangles, et la même fermeture que rue du Havre
        FR.fermer(self.F, self.solide, lambda x, y: self.p.lire(self.p.chaussee, x, y) and not seuls(x, y), u, w, lambda x, y: self.poses.setdefault('potelet', []).extend([round(x, 2), 0.0, round(-y, 2), 0.0, 1.0]), self.FERMETURE_LEGERE,
                  (lambda x, y, c, g: self.poses.setdefault('barriere', []).extend([round(x, 2), 0.0, round(-y, 2), round(c, 4), round(g, 3)])) if self.st.get('barrieres_copies') else None)

    def _barrer(self, boite):
        """Bouts d'une boîte de rue qui ne sont ni un mur ni une autre boîte : une rangée de jardinières juste dehors."""
        p = self.p; dans = lambda x, y: any(PLN.dans_boite(b, x, y) for b in self.aire); c = PLN.coins(boite)
        # T385, T389 : à la porte d'un lieu en biais ou d'un voisin, c'est la barrière du raccord qui ferme
        porte = lambda x, y: self.rl and abs((x - self.porte[0]) * self.porte[2] + (y - self.porte[1]) * self.porte[3]) < 4.5 or self.passe(x, y) or any(abs(b) < 9 and abs(a) < 18 for v in self.voisins() if v.get('front_ici') for a, b in [self._porte_de(v['nom']).lieu(*self.rl.jeu(x, y))])      # T455 : ou le front que ce voisin dessine jusqu'à la porte
        ouverte = lambda x, y: any(a < x < c and b < y < e for a, b, c, e in self.st.get('sans_fermeture', []))      # T625 : la porte d'un enfant au bout d'un bras de l'aire, que sa barrière ferme
        loin = lambda x, y: self.rl or p.profondeur(x, y) > 6
        mure = lambda x, y: any(dist((x, y), m[:2], m[2:4]) < (self.st.get('mure', 0.8) if self.rl else 0.75 if self.fronts else 0.5) for m in [*self.murs_sol, *(self.FL.bords if self.FL else ())]) or any(u - 0.85 <= x <= w + 0.85 and v - 0.85 <= y <= z + 0.85 for u, v, w, z in p.hub)
        for a, b in zip(c, c[1:] + c[:1]):
            L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); m = max(1, int(L / 0.25)); deb = der = None
            for i in range(m + 1):
                q = (a[0] + (b[0] - a[0]) * (i + 0.5) / m, a[1] + (b[1] - a[1]) * (i + 0.5) / m); o = (q[0] + n[0] * 0.5, q[1] + n[1] * 0.5)
                v = i < m and not dans(*o) and not mure(*q) and not (self.FL and self.FL.passe_mur(*q)) and loin(*o) and not porte(*o) and not ouverte(*o) and not any(math.dist(o, k) < 0.9 for k in self.barres)
                if v and deb is None: deb = q
                if not v and deb is not None:
                    if math.dist(deb, der) > 0.4:
                        u, w = (deb[0] + n[0] * 0.55, deb[1] + n[1] * 0.55), (der[0] + n[0] * 0.55, der[1] + n[1] * 0.55)
                        if self.rl: self.a_fermer.append((u, w))
                        else: self._bacs(u, w, n)
                        self.barres += [(deb[0] + (der[0] - deb[0]) * k / 40 + n[0] * 0.5, deb[1] + (der[1] - deb[1]) * k / 40 + n[1] * 0.5) for k in range(41)]
                    deb = None
                if v: der = q

    # --------------------------------------------------------------- assemblage
    def faire_aire(self):
        p, s = self.p, self.s
        # T382 : boîtes [x0, y0, x1, y1] tenues à la main
        if 'aire' in self.st: self.aire = [list(b) for b in self.st['aire']]; return
        if self.jeu == 'pierre':
            B = p.boites()
            for b in B:                                                            # chaque côté va jusqu'au mur dessiné devant lui
                for k, n in ((0, (1, 0)), (1, (0, 1)), (2, (-1, 0)), (3, (0, -1))):
                    a = k % 2; o = 1 - a; m = [r[a] for r in self.rangs if r[4] * n[0] + r[5] * n[1] > 0.999 and abs(r[a] - b[k]) < 0.9 and min(max(r[o], r[o + 2]), b[o + 2]) - max(min(r[o], r[o + 2]), b[o]) > 0.5]
                    if m: b[k] = round(min(b[k], max(m) + 0.2) if k < 2 else max(b[k], min(m) - 0.2), 2)
        else:
            q = [self.monde(PLN.RETRAIT, 0), self.monde(1e4, 0)]; x0, x1, y0, y1 = p.x0 + 6, p.x1 - 6, p.y0 + 6, p.y1 - 6
            if s['nx'] > 0: x0 = q[0][0]
            elif s['nx'] < 0: x1 = q[0][0]
            elif s['ny'] > 0: y0 = q[0][1]
            else: y1 = q[0][1]
            B = [None, [x0, y0, x1, y1]]
        g = s['gorge']; a, b = self.monde(-3.0, -g), self.monde(12.0 if self.jeu != 'pierre' else p.profondeur(*self.monde(12, 0)), g); gorge = [min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])]
        if self.jeu == 'pierre':                                                   # la première boîte avance de 3 m sur la place
            f = B[0]
            if s['ny'] > 0: f[1] = s['y'] - 3
            elif s['ny'] < 0: f[3] = s['y'] + 3
            elif s['nx'] > 0: f[0] = s['x'] - 3
            else: f[2] = s['x'] + 3
        else: B[0] = gorge
        self.aire = [[round(v, 2) for v in b] for b in B]

    def enseignes_voisin(self):
        import aplats                                                               # T711 : les enseignes d'un voisin lues de sa porte fermée
        return aplats.enseignes(self.st['enseignes_voisin'])

    def rendre(self):
        nom = self.nom; self.avant = RA.avant(nom); self.civils = set(); self.forces = {}; self.OP = None; self.dessines = []; self.rangees = []; self.troncs_voisins = []; self.arbres_parent = [c[:2] for c in VS.copies(self.st['repli']['nom'], 'platanes')] if isinstance(self.st.get('repli'), dict) and self.st['repli'].get('fronts') else []; self.murs_sol, self.ombres_poly, self.barres, self.vertes, self.G_, self.socles = [], [], [], [], [], {}
        self.V = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); self.EM, self.profonds = GM.Etal(self.V, self.O), []
        bt = self.st.get('boutiques')                                            # T651 : les commerces que la fiche décrit elle-même (table) ; T586 : ou le module du lieu (nom)
        if isinstance(bt, dict): CF.inscrire(bt)
        self.BO = (importlib.import_module(bt) if isinstance(bt, str) else BL if self.st.get('boulevard') else boutiques_numeros.module(nom)).Boutiques(ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4) if self.rl else self.F, self.O, self.st['commerces'], any(v['genre'] == 'passage' for v in self.st.get('volumes', [])), [q[-1] for v in self.st.get('volumes', []) for q in v.get('arcades', [])], *((self.enseignes_voisin(),) if 'enseignes_voisin' in self.st else ())) if 'commerces' in self.st else None      # T557 : un lieu en biais garde leur relief à part, son parent ne le reprend pas (voisin.py)
        if 'vitrines' in self.st: boutiques_garnier.calmer(self.BO, *self.st['vitrines'])      # T624
        if self.jeu == 'pierre': self.FA.BO = self.BO                             # un parc n'a pas de maisons
        if self.BO and 'glace' in self.st: self.BO.glace = self.st['glace']
        if self.BO and 'dos_porte' in self.st: self.BO.dos_porte = self.st['dos_porte']      # T1033 (B1481) : le noyau de l'immeuble passait 5 cm devant le fond d'une porte en retrait
        if self.BO: self.BO.flancs = self.st.get('flancs', False)                 # T934
        if self.BO and 'fronts_large' in self.st: self.BO.axe_max = self.st['fronts_large'] + 4      # T616 : sur une avenue, les fronts sont à plus de 32 m de l'axe      # T616 : glaces plus hautes sous un rez-de-chaussée haut
        self.BE = BE.Est(ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4), self.O, self.st['commerces_est'], self.EM) if 'commerces_est' in self.st else None; self.commerces = [b for b in (self.BO, self.BE) if b]      # T569
        self.EA = Bassins(self.T if self.jeu == 'parc' else self.F, self.solide)
        self.faire_aire()
        if 'fleuve' in self.st:                                                    # T822 : bords de Seine écrits dans la fiche (fleuve.py) ; ses volumes nus tiennent lieu de maisons
            import fleuve
            self.FL = fleuve.Fleuve(self, self.st['fleuve'])
            # T826 : `fleuve.bati`, les maisons, les fronts et les commerces du lieu restent
            if not self.st['fleuve'].get('bati'): self.BO = None; self.commerces = []; self.fronts, self.G_ = {}, []
        self.voirie()
        if self.FL: self.FL.batir()
        if 'facade_seine' in self.st: import facade_seine; self.FS = facade_seine.Seine(self, self.st['facade_seine'])      # T822 : palais, grille et maisons d'un bord de Seine
        if 'facade_dauphine' in self.st: import facade_dauphine; self.FD = facade_dauphine.Maisons(self, self.st['facade_dauphine'])      # T824 : maisons d'une place, sur les côtés de volumes laissés nus
        if 'facade_cite' in self.st: import facade_cite; self.FI = facade_cite.Facades(self, self.st['facade_cite'])      # T825 : palais, casernes et maisons de l'île de la Cité
        if 'institut' in self.st: import institut; self.IN = institut.Institut(self, self.st['institut'])      # T822 : le palais qui ferme le pont des Arts
        if 'profil' in self.st:                                                    # T651 : files, piste et couloir à la place des tirets de l'axe
            self.profil = PR.Profil(self.p, self.st['profil'], self.passages); self.traits = [t for t in self.traits if t[3] or not self.profil.dans(*t[0])]
        if self.st.get('repli') == 'madeleine':
            import zones_royale_eglise as G                                        # T383 : l'église porte aussi son ombre sur le bout de la rue
            G.occulteurs(self.O)
        if self.FL and not self.FL.c.get('bati'): pass
        elif self.jeu == 'pierre': self.immeubles_pierre()
        else: self.immeubles_parc()
        self.arbres(); self.clore()
        if self.st.get('couvert'): self.grilles()
        if 'pieds_ronds' in self.st: TR.pieds_ronds(self, self.st['pieds_ronds'])      # T828
        VQ = VC.VieCite(self, self.st['vie_cite']) if 'vie_cite' in self.st else None      # T825 : terrasses et bancs d'abord, les gens une fois tout posé
        if VQ: VQ.poser(); self.lampes = VQ.reverberes()
        if self.aretes: self.meubler_rue()
        if VQ: self.st = {**self.st, 'gens': VQ.gens()}
        if self.jeu == 'parc': self.meubler_parc()
        self.traits += [((x, y0), (x, y1), 2.0, True) for x, y0, y1 in self.st.get('passages_axe', [])]   # T383 : le long de la rue, vers un refuge
        if self.profil: self.traits += self.profil.traits
        self.peindre_sol(); sol = self.mailler_sol()
        mailles, textures, mats = SL.rendre_sol(nom, self.Fe, sol, self.aretes, self.traits, [m for m in self.plaques()], self.profil.bordurettes if self.profil else (), bool(self.st.get('une_page')))
        mats[0]['sel'] = self.st.get('sel', 1)                                     # à changer quand le base64 du paquet écrit par hasard un nom refusé (zones.md)
        if self.st.get('grain_vrai'): mats[0]['uni'] = {**mats[0].get('uni', {}), 'uEchSol': round(self.Fe.ech, 4)}      # T824 : le grain du sol compte en mètres, pas en parts d'une feuille agrandie
        if eaux := (self.EA.plans if self.genre == 'jardin' else []):
            n0 = len(self.G.idx)
            for q, c, zw in eaux: self.G.reflet(c, zw, 105.0 if abs(aire_s(q)) > 300 else 40.0, n0)
        copies = []; self._matieres(mailles, textures, mats, copies)
        if VQ: VQ.rendre(mailles, copies)
        if self.st.get('repli') == 'madeleine':
            M, T, K = RA.madeleine(self.O, self.Fe, self.s['y'], 0.4, (self.FA.soleil.attrs, self.FA.soleil.fixes)); mailles += M; textures += T; mats += K
        if self.st.get('repli') == 'tronchet': c = self.fiche['catalogue']; R = VS.rue_derriere('tronchet', self.O, self.Fe, self.rl, (c['x'], c['y']), 0.4, 850.0); K = {e['nom']: e['m'] for e in R}; mailles += R
        if self.OP and 'repli-murs-dos-b' in [e['nom'] for e in mailles]: VS.joindre(K['repli-murs-dos'], K['repli-murs-dos-b']); mailles = [e for e in mailles if e['nom'] != 'repli-murs-dos-b']      # T452 : l'appel de l'Opéra
        if 'coupe' in self.st.get('voisin', {}): mailles = VS.poser_au_loin(self, mailles, self.st['voisin']); textures += AM.textures(self.st['voisin']['atlas']); mats += GM.mats(); mats[:] = [m for m in mats if any(e['mat'] == m['nom'] for e in mailles)]; textures[:] = [t for t in textures if any(t['nom'] in m['tex'].values() for m in mats) or not t['nom'].startswith('route')]; self.solides = [q for q in self.solides if q['y'] - max(q['hw'], q['hh']) < self.st['voisin']['coupe']]; self.mobilier = [q for q in self.mobilier if q[2] < self.st['voisin']['coupe']]; self.velos = [q for q in self.velos if q[1] < self.st['voisin']['coupe']]
        for c in copies if 'coupe' in self.st.get('voisin', {}) else []:
            if c['nom'] == 'platanes': c['poses'] = c['poses'] + VS.troncs_proches(self.st['voisin'])
        if 'parent' in self.fiche['catalogue']:
            q = self.poses.get('platane', []); j = self.rl
            if 'arbres' in self.st.get('fleuve', {}): r = self.poses.get('arbre', []); q = [v for k in range(0, len(r), 5) if r[k + 1] == 0 for v in r[k:k + 5]]      # T822 : ceux du haut du quai
            if j: q = j.poses(q)
            RA.noter(nom, [(*j.jeu(*r[:2]), *j.jeu(*r[2:4]), r[4] * j.c - r[5] * j.s, r[4] * j.s + r[5] * j.c, *r[6:]) for r in self.rangees] if j else self.rangees, [(q[k], -q[k + 2], q[k + 3], q[k + 4]) for k in range(0, len(q), 5)])
        if self.rl:
            self.remettre(mailles, copies)
            au_sol = lambda e: e['nom'].startswith(tuple(nom + '-' + k for k in ('sol', 'bordures', 'peinture')))
            if self.st.get('repli') == 'tronchet': mailles = VS.couper(mailles, self.fiche['catalogue']['y'], 1, [nom + '-' + k for k in ('sol', 'bordures', 'peinture')])   # T389 : avant la porte, le sol est celui du parent
            elif 'repli' in self.st:
                rp = self.st['repli']; q, y = (VS.Ligne(nom, -1), -rp['ligne']) if 'ligne' in rp else (VS.Porte(nom, -1), rp['sol'][1])      # T651 : `ligne`, le sol commence en travers de la rue, passé le carrefour
                garde = [(e['nom'], VS.Porte(nom).garder(e['m'], *b)) for b in rp.get('sol_garde', []) for e in mailles if au_sol(e)]      # T941 : `repli.sol_garde`, boîtes de la porte où le sol d'ici reste, passé la coupe : une rue de côté qui repart en arrière, hors du cadre du parent
                # T686, `repli.net` : tout ce qui est bâti s'arrête au plan de la porte, pas seulement le sol ; pas le feuillage, dont le dernier bloc va au milieu du pas (deux façades au même plan, celle du parent et celle d'ici, scintillaient)
                B = [(e['nom'], VS.Porte(nom, -1).bande(e['m'], *rp['net_sauf'])) for e in mailles if not au_sol(e) and not e.get('modele') and e['mat'] != 'z-feuilles'] if 'net_sauf' in rp else []      # T1033 (B1398) : là où la première maison du parent commence plus loin que la porte, celle d'ici va jusqu'à elle
                mailles = [dict(e, m=VS.rubans(q, e['m'], y) if '-peinture' in e['nom'] and rp.get('cuit') else q.percer(e['m'], y=y, entiers=self.st.get('traits_entiers', False))) if au_sol(e) or rp.get('net') and not e.get('modele') and e['mat'] != 'z-feuilles' else e for e in mailles]
                for n_, g_ in garde: VS.joindre(next(e['m'] for e in mailles if e['nom'] == n_), g_)
                for n_, b in B:
                    for e in mailles:
                        if e['nom'] == n_ and b.tri(): VS.joindre(e['m'], b)
                RL.raccorder(self, mailles, textures, mats, rp['nom'], nom, 'repli', -1, rp, copies)
            for b in self.st['repli'].get('sol_sans', []) if isinstance(self.st.get('repli'), dict) else []: mailles = [dict(e, m=VS.Porte(nom, -1).vider(e['m'], *b)) if au_sol(e) else e for e in mailles]      # T666 : hors de l'axe, le sol d'une cour que le parent dessine
            for v in self.voisins():                                              # T402 : porte en biais vers un enfant
                if v.get('sol_ici'):                                              # T651 : le sol d'ici passé la porte, en maillages à part que l'enfant ouvert remplace
                    q, y, large = (VS.Ligne(v['nom']), v['ligne'], VS.fiches.fiches()[v['nom']]['paquet']['style']['cadre'][:2]) if 'ligne' in v else (VS.Porte(v['nom']), v['sol'][1], None)
                    D = [(e, *VS.fendre(q, e['m'], y, large)) for e in mailles if au_sol(e)]; mailles = [e for e in mailles if not au_sol(e)] + [dict(e, m=a) for e, a, _ in D] + [dict(e, m=b, nom='loin-%s-%s' % (v['nom'], e['nom'][len(nom) + 1:])) for e, _, b in D]
                else: mailles = [dict(e, m=VS.Porte(v['nom']).percer(e['m'], v.get('large_sol', 13.0), v['sol'][1], entiers=self.st.get('traits_entiers', False))) if au_sol(e) else e for e in mailles]
                for b in v.get('sol_sans', []): mailles = [dict(e, m=VS.Porte(v['nom']).vider(e['m'], *b)) if au_sol(e) else e for e in mailles]      # T941 : le sol d'ici ôté là où l'enfant garde le sien (`repli.sol_garde`)
                RL.raccorder(self, mailles, textures, mats, v['nom'], v['nom'], 'loin-' + v['nom'], 1, v, copies)
                B = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); q = VS.Porte(v['nom']); RA.barriere(Repere(B, q.x, q.y, q.a), *v['barriere'])
                for xa, ya, xb, yb in v.get('barriere_aussi', []): RA.barriere(Repere(B, *q.jeu(xa, ya), q.a + math.atan2(yb - ya, xb - xa)), 0.0, math.hypot(xb - xa, yb - ya), 0.0, False)      # T666 : le bord d'une cour qui longe la rue de l'enfant (T668 : sans barreaux fins)
                mailles.append(dict(nom='porte-' + v['nom'], mat='vcFlat', m=B))
                if 'large' in v:                                             # T668 : le mobilier cuit dont le solide tombe ci-dessous n'est plus dessiné
                    partis = [self.rl.solide(s) for s in self.solides if self.passe(s['x'], s['y'], True)]
                    for e in mailles:
                        if e['nom'].startswith(nom + '-mobilier'): VS.sans_solides(e['m'], partis)
                self.solides = [s for s in self.solides if not self.passe(s['x'], s['y'], True)]; self.mobilier = [m for m in self.mobilier if not self.passe(m[1], m[2], True)]; self.velos = [q for q in self.velos if not self.passe(q[0], q[1], True)]
            for a, b in self.st.get('fondre', []):                                # T455 : un petit maillage versé dans un voisin de ton (un appel de moins)
                K = {e['nom']: e for e in mailles}; VS.joindre(K[b]['m'], K[a]['m'], 'ombre' in a and b.endswith(('-dos', '-magasins2'))); mailles.remove(K[a])
            mailles = [e for e in mailles if e['m'].tri()]
            if 'parent' in self.fiche['catalogue']:                               # la barrière de la porte, 45 cm avant l'aire (docs/lieux/moteur.md)
                q = self.fiche['catalogue']; B = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); g = self.s['gorge']
                RA.barriere(Repere(B, q['x'] - q['nx'] * 3.45, q['y'] - q['ny'] * 3.45, math.atan2(q['ny'], q['nx']) - math.pi / 2), *self.st.get('barriere', [-g, g]), 0.0); mailles.append(dict(nom='porte', mat='vcFlat', m=B))
        for q in self.st.get('fermees', []):                                      # T822 : la barrière d'une porte dont le lieu n'est pas encore en jeu
            B = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); RA.barriere(Repere(B, q['x'], q['y'], math.atan2(q['ny'], q['nx']) - math.pi / 2), *q['barriere'], 0.0); d = next((e for e in mailles if e['nom'] == nom + '-' + q['dans']), None) if 'dans' in q else None; VS.joindre(d['m'], B, False) if d else mailles.append(dict(nom=('porte-' if q.get('enfant') else 'fermee-') + q['nom'], mat='vcFlat', m=B))
        lim = self.st.get('limite', []); lim = [lim] if isinstance(lim, dict) else lim                 # T789 : une liste, pour un lieu entre son parent et son enfant
        for l in lim: mailles = LM.partager(l, mailles, copies, self.solides, lambda: ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4), *([self.rl.jeu] if self.rl else []))      # T625 : ce qui est chez l'autre, dans sa vue
        for l in lim:
            if 'vue' in l: LM.vue(self, l, mailles, copies, textures, mats)      # T789 : ce que l'autre dessine vraiment
        pa = self.st.get('partage', []); pa = [pa] if isinstance(pa, dict) else pa
        for l in pa:
            if 'ligne' in l: mailles = PQ.partager(l, mailles)      # T822 : la rive du parent, dans la vue de retour ; T824 : celle de l'enfant aussi ; le `partage` de la T559 (`opera`) n'a pas de ligne
        for q in self.st.get('monuments_loin', []): MO.poser(q, mailles)      # T826
        for v in self.st.get('arbres_voisin', []): copies.append(VL.arbres_loin(v['nom'], 'arbres-pres', v['pre'] + '-arbres', v['boite']))      # T824
        if 'sol_tenu' in self.st: mailles, a = STN.tenir(self.nom, self.st['sol_tenu'], self.st['fleuve']['rives'], mailles); mats += a      # T822 : le sol qui reste quand le parapet s'ouvre
        if self.st.get('salete') and not getattr(self, 'atlas_sali', False): SA.facades(textures, MA, getattr(getattr(self, 'FA', None), 'cases', ()))      # T1270 : après `raccorder`, qui peut poser l'atlas du voisin
        if 'parent' in self.fiche['catalogue']: VS.elaguer(nom, mailles); mailles = [e for e in mailles if e['m'].tri()]
        for e in mailles:
            e['plans'] = 1; f = e['mat'] in ('z-ajoure', 'z-feuilles'); pas = {'position': 64 if f else 512, 'normal': 128, 'uv': 2048 if f else 8192, 'color': 64 if f else 256}
            if not e['nom'].startswith('repli-') and not e['nom'].endswith('-sol'): pas = {k: min(v, self.st.get('pas', {}).get(k, v)) for k, v in pas.items()}      # T455 : ce qui vient du voisin garde ses sommets, comparés aux siens ; le sol aussi, pour ne pas faire de marche à une porte
            for k, v in e['m'].a.items():
                if k in pas: e['m'].a[k] = (np.round(np.asarray(v) * pas[k]) / pas[k]).tolist()
        if 'caches' in self.st: mailles = CA.retirer(nom, mailles, self.st['caches'].get('sauf', ()), self.st['caches'].get('garde', ()), aussi=self.st['caches'].get('aussi', ()))      # T663 : ce qu'on ne voit de nulle part, après l'arrondi (les clefs sont celles du paquet)
        if self.st.get('lazare'): mailles = RZ.raccorder(nom, mailles, lambda: ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4))      # T668b : le vitrage des trois portes de la gare à part, que `lazare` masque, et leur barrière
        for t in textures if 'pas_sol' in self.st else []:                         # T455 : clarté du sol par paliers plus larges, le grain du shader les couvre
            if t['c'] == 2 and (t['nom'] in ('sol', 'repli-sol') or t['nom'].startswith('route-') and t['nom'].count('-') == 1):
                q = self.st['pas_sol']; v = np.frombuffer(bytes(t['data']), np.uint8).reshape(-1, 2).copy(); v[:, 0] = np.minimum(255, v[:, 0].astype(int) // q * q + q // 2); t['data'] = v.tobytes()
        aire = [[round((a + c) / 2, 3), round((b + e) / 2, 3), round((c - a) / 2, 3), round((e - b) / 2, 3), *t] for a, b, c, e, *t in [*self.aire, *getattr(self, 'reculs', [])]]
        trottoirs = [[[round(x, 2), round(y, 2)] for x, y in PLN.ponter(a, b)] for a, b in self.dalle]
        vie = {'gens': [[*g[:2], round(math.radians(g[2]), 2)] for g in self.st.get('gens', [])], 'garees': self.garees(), 'mobilier': self.mobilier, 'pelouses': [[[round(x, 1), round(y, 1)] for x, y in q] for q in self.vertes],
               'velos': [[round(x, 2), round(y, 2), round(h, 2)] for x, y, h in self.velos]}
        if self.rl:
            j = self.rl.jeu; aire = [self.rl.boite(b) for b in aire]; trottoirs = [[[round(v, 2) for v in j(*q)] for q in t] for t in trottoirs]; self.solides = [self.rl.solide(s) for s in self.solides]
            vie['garees'] = [[*(round(v, 2) for v in j(x, y)), round(h + self.rl.a, 4), *q] for x, y, h, *q in vie['garees']]; vie['mobilier'] = [[g, *(round(v, 2) for v in j(x, y)), round(h + self.rl.a, 2), *q] for g, x, y, h, *q in vie['mobilier']]
            vie['velos'] = [[*(round(v, 2) for v in j(x, y)), round(h + self.rl.a, 2)] for x, y, h in vie['velos']]
        # T945 : `sans_velos` [[x, y, rayon]] (mètres du jeu) : un engin posé contre une clôture, que personne n'atteint à pied
        vie['velos'] = [v for v in vie['velos'] if not any(math.dist(v[:2], o[:2]) < o[2] for o in self.st.get('sans_velos', []))]
        if 'chez_voisin' in self.st: mailles, self.solides = CV.oter(self.st['chez_voisin'], mailles, self.solides, aire, self.fiche['catalogue'].get('parent'), [p['garde'] for p in (self.st['partage'] if isinstance(self.st.get('partage'), list) else []) if 'garde' in p], self.st.get('vue_chez', {}))      # T821
        self.catalogue(aire)
        comptes = {'jeu': self.jeu, 'rangees': len(self.rangs), 'arbres': len(self.troncs), 'mobilier': len(self.mobilier), 'solides': len(self.solides), 'passages': len(self.passages)}
        return {'aire': aire, 'solides': self.solides, 'trottoirs': trottoirs}, vie, mailles, textures, mats, comptes, copies

    def remettre(self, mailles, copies):
        """T385 : maillages, copies et façades notées, du repère du lieu à celui du jeu. Les modèles restent dans le leur."""
        for e in mailles:
            if not e.get('modele') or e['nom'].startswith('du-voisin-'): self.rl.maille(e['m'])
            if e['mat'] == 'z-vitrine': e['m'].a.pop('normal', 0); e['m'].attrs.pop('normal', 0)      # les nappes de la place n'ont pas de normales
        for c in copies: c['poses'] = [round(v, 4) for v in self.rl.poses(c['poses'])]

    def garees(self):
        """Voitures garées d'un lieu profond, réparties jusqu'au fond (le jeu, lui, remplit d'abord les 270 premiers mètres) : le long des
        bordures de l'axe, dans le sens de la marche, à 6 m des passages, chacune avec 5 m libres devant pour sortir (T300)."""
        # T825 : `garees_main` [[x, y, cap en degrés]] (mètres du jeu, lieu en biais) : des places posées à la main, là où les bordures tournent hors de l'axe
        if 'garees_main' in self.st: return [[*(round(v, 2) for v in self.rl.lieu(x, y)), round(math.radians(h) - self.rl.a, 4), int(i * 7 % 2), GARE[(i * 5) % len(GARE)]] for i, (x, y, h) in enumerate(self.st['garees_main'])]
        s, p = self.s, self.p; axes = [(s['nx'], s['ny'])] + ([self.porte[2:]] if self.rl else [])   # T385 : la rue, et le bout droit derrière la porte
        if self.fiche['catalogue'].get('pietons') or not self.st.get('garees') and max(p.profondeur(b[k], b[k + 1]) for b in self.aire for k in (0, 2)) < 300: return []
        dans = lambda x, y: any(PLN.dans_boite(b, x, y, 1) for b in self.aire); L = []; R = self.st.get('garees_rangs')
        rues = self.st.get('garees') == 'rues'                                   # T619 : une avenue sans stationnement ; une voiture par bordure des rues de côté, tournée vers l'avenue
        for x0, y0, x1, y1, nx, ny in self.aretes:
            l = math.dist((x0, y0), (x1, y1)); u = ((x1 - x0) / l, (y1 - y0) / l)
            axe = next((a for a in axes if abs(u[0] * a[0] + u[1] * a[1]) >= 0.98), None)
            if rues:
                if axe or l < 7: continue
                k = -1 if u[0] * (x0 + x1) / 2 > 0 else 1; h = math.atan2(u[1] * k, u[0] * k)
                for q in np.arange(2.6, l - 2.5, 0.8):
                    x, y = x0 + u[0] * q + nx * 1.05, y0 + u[1] * q + ny * 1.05
                    if abs(x) > self.st.get('fronts_large', 16.0) - 5.5 and all(dans(x + u[0] * e, y + u[1] * e) and p.lire(p.chaussee, x + nx * 0.3 + u[0] * e, y + ny * 0.3 + u[1] * e) for e in (-2.4, 0, 2.4, 5.0 * k)) and all(math.dist((x, y), g[1:3]) > 5.5 for g in L): L.append((p.profondeur(x, y), x, y, h)); break
                continue
            if l < 12 or not axe: continue
            m = ((x0 + x1) / 2, (y0 + y1) / 2); o = self.porte if axe is not axes[0] else (s['x'], s['y']); travers = lambda x, y: (x - o[0]) * axe[1] - (y - o[1]) * axe[0]; T = travers(*m)
            if T * self.st.get('garees_cote', T) < 0: continue                     # T587 : stationnement d'un seul côté
            if self.rl and abs(T) < self.st.get('garees_axe', 3.0 if R else 4.5): continue    # la bordure d'un terre-plein (T620 : 3 m avec `garees_rangs`, la rue fait 7 m)
            if abs(travers(m[0] + nx, m[1] + ny)) >= abs(T): continue
            k = 1 if (u[0] * axe[0] + u[1] * axe[1]) * (1 if self.st.get('sens_unique') else T) > 0 else -1
            if R: k = -1 if u[1] > 0 else 1                                       # T620 : `garees_rangs` [côté, y0, y1] : rue à sens unique vers -y, garées dans ces rangs seulement
            h = math.atan2(u[1] * k, u[0] * k)
            for q in np.arange(5.0, l - 5, 7.4):
                x, y = x0 + u[0] * q + nx * 1.05, y0 + u[1] * q + ny * 1.05; P = p.profondeur(x, y)
                if (P > 30 or self.rl) and all(dans(x + u[0] * e, y + u[1] * e) and p.lire(p.chaussee, x + nx * 0.3 + u[0] * e, y + ny * 0.3 + u[1] * e) for e in (-2.2, 0, 2.2, 5.0 * k)) and all(math.dist((x, y), g) > 9 for g in self.passages) and (not R or any(c * x > 0 and a <= y <= b for c, a, b in R)) and not (self.profil and self.profil.reserve(x, y)): L.append((P, x, y, h))
        L += [(y, x, y, h[0] if h else -math.pi / 2) for x, y, *h in self.st.get('garees_plus', [])]        # T587 : places du relevé après la dernière bordure lue ; T801 : cap local en 3e valeur
        L = [g for g in L if not any(g[1] * X > 0 and y0 <= g[2] <= y1 for X, y0, y1 in self.st.get('debouches', []))]      # T709 : aucune en travers d'une rue qui débouche de ce côté
        if not L: return []
        L.sort(); n = min(self.st.get('garees_max', 44), len(L)); L = [L[int((i + 0.5) * len(L) / n)] for i in range(n)]
        # T822 : `sans_garees` [[x, y, rayon]] (mètres du jeu) : places ôtées après le tirage, là où une voiture ferme le passage ; les autres gardent la leur
        otee = lambda x, y: any(math.dist(self.rl.jeu(x, y) if self.rl else (x, y), q[:2]) < q[2] for q in self.st.get('sans_garees', []))
        return [[round(x, 2), round(y, 2), round(h, 4), int(i * 7 % 2), GARE[(i * 5) % len(GARE)]] for i, (_, x, y, h) in enumerate(L) if not otee(x, y)]

    def plaques(self):
        """Plaques de fonte sur la chaussée, une tous les 35 m environ."""
        r = []
        for q in self.p.rues:
            for a, b in zip(q['l'], q['l'][1:]):
                L = math.dist(a, b)
                for i, s in enumerate(np.arange(12, L - 5, 35.0)): t = s / L; x, y = a[0] + (b[0] - a[0]) * t + 2.1 * (-1) ** i * (b[1] - a[1]) / L, a[1] + (b[1] - a[1]) * t - 2.1 * (-1) ** i * (b[0] - a[0]) / L; r += [(x, y)] if self.p.lire(self.p.jouable & self.p.chaussee, x, y) else []
        return r

    def _matieres(self, mailles, textures, mats, copies):
        nom = self.nom
        def couper(m, base, mat, nb=None, **k):
            """En deux ou trois blocs le long de l'axe : ce qui est derrière la caméra n'est plus dessiné. T622, `nb` : le nombre de blocs d'un maillage devenu léger."""
            from zones_outils import trancher
            if not m.tri(): return
            axe, long = ('x', self.p.x1 - self.p.x0) if self.s['nx'] else ('y', self.p.y1 - self.p.y0); o = self.p.x0 if axe == 'x' else self.p.y0; reste = m; nb = nb or self.st.get('blocs', 3 if long > 300 else 2)
            for i in range(1, nb): a, reste = trancher(reste, axe, o + long * i / nb); mailles.append(dict(nom='%s-%s%d' % (nom, base, i), mat=mat, m=a, **k)) if a.tri() else None
            if reste.tri(): mailles.append(dict(nom='%s-%s%d' % (nom, base, nb), mat=mat, m=reste, **k))
        if 'facade_seine' in self.st: a, b, c = self.FS.rendre(nom); mailles += a; textures += b; mats += c      # T822
        if 'facade_dauphine' in self.st: a, b, c = self.FD.rendre(nom); mailles += a; textures += b; mats += c      # T824
        if 'facade_cite' in self.st: a, b, c = self.FI.rendre(nom); mailles += a; textures += b; mats += c      # T825
        if 'institut' in self.st: a, b, c = self.IN.rendre(nom); mailles += a; textures += b; mats += c      # T822
        if self.FL: mailles += self.FL.mailles(nom); mats += self.FL.mats(); textures += self.FL.textures(); copies += self.FL.copies()
        if self.FL and not self.FL.c.get('bati'): pass
        elif self.jeu == 'pierre': mailles += self.FA.mailles(nom, (self.p.y0 + self.st.get('rangees_jusqu', self.p.y1)) / 2) if self.fronts and self.st.get('blocs') != 1 else self.FA.mailles(nom); textures += self.FA.textures(); mats += self.FA.mats()
        else:
            couper(self.T, 'pierre', 'vcFlatP'); couper(self.G, 'feuillage', 'z-ajoure')
            textures.append(dict(nom='atlas', l=1024, h=FE.H_AT, c=0, data=FE.atlas()[0], rep=1, aniso=4, srgb=1, type='image/webp')); mats.append(dict(nom='z-ajoure', base='ajoure', tex={'map': 'atlas'}))
        if self.EM.rasant.tri():                                                  # T386 : grands magasins ; leur relief et le mobilier dans les mêmes blocs, trois appels de moins
            n = self.F.n(); self.F.idx += [i + n for i in self.V.idx]; [v.extend(self.V.a[k]) for k, v in self.F.a.items()]; couper(self.F, 'volumes', 'vcFlat')
            couper(self.EM.rasant, 'magasins', 'z-magasin'); mailles += [dict(nom=nom + k, mat='z' + k, m=m) for k, m in (('-magasin-soleil', self.EM.soleil), ('-magasin-ombre', self.EM.ombre)) if m.tri()]; textures += [*AM.textures(salete=bool(self.st.get('salete'))), DV.texture()]; mats += [*GM.mats(), DV.MATIERE]; mailles.append(dict(nom=nom + '-verre', mat='z-vitrine', m=self.EM.verre, ordre=1))
        else: couper(self.F, 'mobilier', 'vcFlat', self.st.get('blocs_mobilier'), portee=200); couper(self.V, 'volumes', 'vcFlat', self.st.get('blocs_volumes'))
        if self.BO: a, b, c = self.BO.rendre(nom, not self.rl); mailles += a; textures += b; mats += c      # T553
        if self.BE: a, b, c = self.BE.rendre(nom); mailles += a; textures += b; mats += c      # T569
        if 'facades_propres' in self.st: a, b, c = FP.rendre(self, nom, FC.RENVOI); mailles += a; textures += b; mats += c      # T739
        if self.OP: mailles.append(dict(nom=nom + '-opera', mat='z-mur-opera', m=self.OP.M)); textures += OP.textures(); mats += OP.MATS      # T452
        if getattr(self, 'GAR', None): mailles.append(dict(nom=nom + '-palais', mat='z-mur-garnier', m=self.GAR.M)); textures += GAR.textures(); mats += GAR.MATS      # T623
        if self.EA.eau.tri():
            mailles.append(dict(nom=nom + '-eau', mat='z-eau', m=self.EA.eau)); mats.append(dict(nom='z-eau', base='eau-bassin', tex={}, coul=[round(v, 4) for v in lin((70, 92, 78))], opac=0.38 if self.genre == 'jardin' else 0.7))
        if self.EA.jet.tri(): mailles.append(dict(nom=nom + '-jet', mat='nappe-eau', m=self.EA.jet, ordre=1))
        P = self.poses; pose = lambda k: (np.round(np.asarray(P[k]) * 256) / 256).tolist()
        for q in self.CO.bouquets: self.H.fleur(*q)
        if self.H.tri():
            mailles.append(dict(nom=nom + '-platanes', mat='z-feuilles', m=self.H)); textures += [dict(nom='feuilles', l=PL.L_AT, h=PL.H_AT, c=0, data=PL.atlas()[0], rep=0, aniso=4, srgb=1, type='image/webp')]
            mats.append(dict(nom='z-feuilles', base='ajoure', tex={'map': 'feuilles'}))
        if 'platane' in P:
            bois = PL.bois()
            for _, m in bois if self.st.get('couvert') else []:                   # T384 : sous le couvert, les branches hautes sont à l'ombre des feuilles
                h = np.asarray(m.a['position'], float).reshape(-1, 3)[:, 1]; q = np.clip((h / h.max() - 0.3) / 0.25, 0, 1)[:, None]; c = np.asarray(m.a['color'], float).reshape(len(h), -1); c[:, :3] *= 1 - q * np.array([0.7, 0.66, 0.74]); m.a['color'] = c.ravel().tolist()
            mailles += [dict(nom=n, mat='z-platane', m=m, modele=True) for n, m in bois]; textures.append(dict(nom='ecorce-platane', l=PL.COTE_EC, h=PL.COTE_EC, c=1, data=PL.ecorce(), rep=1, aniso=4))
            mats.append(dict(nom='z-platane', base='bois-arbre', tex={'uEcorce': 'ecorce-platane'}, uni={'uEcHaut': PL.HAUT_EC})); copies.append(dict(nom='platanes', modele='platane', mat='z-platane', niveaux=PL.NIVEAUX, poses=P['platane']))
        if 'arbre' in P: copies.append(dict(nom='arbres-pres', modele='arbre', poses=pose('arbre')))
        MOD = {'tronc': ('bois-arbre', [('tronc', tronc), ('tronc-moyen', tronc_moyen), ('tronc-loin', tronc_loin)], [['tronc-moyen', 14], ['tronc-loin', 32], ['', 130]]),
               'lampe': ('vcFlat-efface', [('lampe', lampe), ('lampe-loin', lampe_loin)], [['lampe-loin', 45]]), 'chaise': ('vcFlat', [('chaise', chaise), ('chaise-loin', chaise_loin)], [['chaise-loin', 20], ['', 80]]),
               'potelet': ('vcFlat', [('potelet', FR.potelet)], [['', 40]]),
               'barriere': ('vcFlat', [('barriere', FR.barriere_copie)], FR.NIVEAUX_BARRIERE)}
        def a_l_ombre(e, cap):
            """T622 : l'ombre propre que `Moules.cuire` aurait posée sur la pièce cuite, ses copies ayant toutes le cap `cap`."""
            m = e['m']; N, C = m.a['normal'], m.a['color']; c, s = math.cos(cap), math.sin(cap)
            for i in range(0, len(N), 3):
                nr = (N[i] * c + N[i + 2] * s, N[i + 1], -N[i] * s + N[i + 2] * c)
                if nr[0] * VERS_SOLEIL[0] - nr[2] * VERS_SOLEIL[1] + nr[1] * VERS_SOLEIL[2] < 0.05 and abs(nr[1]) < 0.5: C[i:i + 3] = [v * f for v, f in zip(C[i:i + 3], m.rv)]
            return e
        for k in self.st.get('mobilier_copies', ()):                              # T622 : les pièces de `mobilier_rue` posées en copies, à leurs niveaux de distance (`COPIES_RUE`)
            if k not in P: continue
            piece = lambda m, k=k: getattr(rue(m, lambda *a: None, []), k)(0.0, 0.0, *COPIES_RUE[k][0]); caps = P[k][3::5]; cap = max(set(caps), key=caps.count)
            mailles += [a_l_ombre(modele(n, 'vcFlat', f), cap) for n, f in [(k, piece)] + [(k + '-loin', f) for f in COPIES_RUE[k][1]]]; copies.append(dict(nom='i-' + k, modele=k, mat='vcFlat', niveaux=COPIES_RUE[k][2], poses=pose(k))); P = {q: v for q, v in P.items() if q != k}
        for k, (mat, L, niv) in MOD.items():
            if k in P: mailles += [modele(n, mat, f) for n, f in L]; copies.append(dict(nom='i-' + k, modele=k, mat=mat, niveaux=niv, poses=pose(k), tons=[0.85, 1.6] if k == 'tronc' else None))
        st = [k for k in P if k.startswith('st-')]
        if st:
            mats.append(dict(nom='z-statue', base='bois-arbre', tex={'uEcorce': 'grain'})); textures.append(dict(nom='grain', l=256, h=256, c=1, data=ST.grain(), rep=1, aniso=2))
            for k in st: mailles.append(modele(k, 'z-statue', lambda m, k=k: ST.verser(k[3:], m))); copies.append(dict(nom='i-' + k, modele=k, mat='z-statue', niveaux=[['', 34.0]], poses=pose(k)))

    def catalogue(self, aire):
        """Ce que le catalogue sait d'un brouillon est écrit dans sa fiche, sauf les champs que `style.main` garde à la main."""
        import fiches
        f = os.path.join(fiches.LIEUX, self.nom, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); c = d['catalogue']; main = self.st.get('main', []); v = {'aire': aire, 'voile': VOILE}
        if any(s['tag'] == 'zone-table' for s in self.solides): v['coiffes'] = [{'sur': 'zone-table', 'demi': 1.2, 'z': 2.55}]
        if self.jeu == 'pierre' and self.p.cotes and not self.rl:
            large = max(self.p.cotes); X = [b for b in self.aire if abs(b[2] - b[0] if self.s['ny'] else b[3] - b[1]) > 2 * large + 4]
            fin = min((min(self.p.profondeur(b[0], b[1]), self.p.profondeur(b[2], b[3])) for b in X), default=None); v['ecran'] = {'haut': 17, 'baies': [[2.2, self.s['gorge']]] + ([[24, self.s['gorge']]] if self.s['ny'] > 0 else []) + ([[round(fin, 1), round(large + 0.2, 1)]] if fin and fin > 30 else [])}
        c.update({k: q for k, q in v.items() if k not in main}); fiches.ecrire(f, json.dumps(d, ensure_ascii=False, indent=2) + '\n')


def dist(p, a, b):
    from repere import dist_seg
    return dist_seg(p, a, b)


def sens(r):
    a, b = np.array(r['l'][0]), np.array(r['l'][-1]); v = b - a; return v / (np.hypot(*v) or 1.0)
