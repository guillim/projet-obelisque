"""T806 : la place de la République. Le brouillon, plus ce qui lui est propre : les murs dessinés au dedans de l'aire (le café de
l'esplanade, les avancées des fronts aux angles) arrêtent ; l'aire ne fermait que son bord."""
import json, math, os
import brouillon as B

PAS = 1.0          # longueur des bouts de mur essayés, en m
RENTRE = 0.3       # un bout plus près du bord de l'aire que cela est déjà arrêté par lui
EPAIS = 0.2        # demi-épaisseur du solide, en m


class Republique(B.Brouillon):
    def clore(self):
        super().clore()
        # `solides_plus` [[x, y, demi-long, demi-large, angle]] du jeu : ce qui est dessiné sans mur au relevé et les poches derrière les fronts
        for x, y, hw, hh, a in self.st.get('solides_plus', []):
            a = math.radians(a); u, w = self.rl.lieu(x, y); v = self.rl.lieu(x + math.cos(a), y + math.sin(a))
            self.solide(u, w, hw, hh, 'zone-immeuble', 3.0, v[0] - u, v[1] - w)
        dedans = lambda x, y: any(B.PLN.dans_boite(b, x, y) for b in self.aire)
        au_coeur = lambda x, y: all(dedans(x + a, y + b) for a in (-RENTRE, RENTRE) for b in (-RENTRE, RENTRE))
        for g in self.G_:
            x0, y0, x1, y1, nx, ny = g[:6]; L = math.hypot(x1 - x0, y1 - y0)
            if L < 0.2: continue
            t = ((x1 - x0) / L, (y1 - y0) / L); n = math.ceil(L / PAS); l = L / n; debut = None
            # les bouts consécutifs au dedans font un seul solide
            for i in range(n + 1):
                m = (i + 0.5) * l
                if i < n and au_coeur(x0 + t[0] * m, y0 + t[1] * m):
                    debut = i if debut is None else debut
                elif debut is not None:
                    m = (debut + i) * l / 2
                    self.solide(x0 + t[0] * m, y0 + t[1] * m, (i - debut) * l / 2, EPAIS, 'zone-immeuble', 3.0, *t); debut = None


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Republique(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()
