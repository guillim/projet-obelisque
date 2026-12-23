# Chute en avant et relevé depuis le ventre (T130, B72). Aucun des deux packs CC0 n'a ces clips (seulement Hit_Knockback, en arrière,
# et LayToIdle, depuis le dos) : ils sont écrits ici par poses clés, avec le corps de prise.py (bassin, orientations du bassin, du
# buste et de la tête, cibles des poignets et des chevilles, bras et jambes par cinématique inverse).
#
# Repère : la racine de la personne, +x = son cap (elle tombe vers l'avant), +y = haut, +z = sa droite. La pose allongée est le miroir
# avant-arrière de celle du clip « releve » (bassin à la même distance de la racine, tête de l'autre côté) : l'emprise au sol est
# la même qu'aujourd'hui, shared/contacts.ts n'a qu'un signe à changer.
#   chute_av  : poussée dans le dos, buste projeté, les mains partent devant ; genoux au sol, puis les mains, les bras plient et
#               amortissent, la poitrine se pose, la tête tournée de côté (le visage ne touche pas le sol).
#   releve_av : les mains restent où elles ont amorti ; poussée des bras, bassin ramené au-dessus des genoux (à quatre pattes), le pied
#               droit vient se poser à plat sous le corps, un genou encore à terre, puis debout, le pied gauche rejoint par un pas.
# Les genoux ne quittent pas leur place entre la chute et la fin du relevé, les mains non plus tant qu'elles portent : rien ne glisse.
# Pour cela le bassin est tenu, image par image, sur le cercle que décrit la hanche autour du genou posé (angle de la cuisse donné par
# pose clé) : la cinématique inverse retrouve alors le genou à sa place, sans le pli de côté qu'elle ferait pour le sortir du sol.
import numpy as np
from scipy.spatial.transform import Rotation as Rot
from scipy.interpolate import PchipInterpolator
from prise import Body, ori, mod, V

N_CHUTE, N_RELEVE = 13, 22
DBG = {}

def pen(a):
    """Tronçon penché de a degrés vers l'avant (0 debout, 90 à plat ventre)."""
    r = np.radians(a); return ori((np.sin(r), np.cos(r), 0), (np.cos(r), -np.sin(r), 0))
def pointe(a): return Rot.from_euler('z', -a, degrees=True)   # pied dans le cap, talon levé de a degrés

def build(sk, clips):
    bd = Body(sk); hip = bd.hip; an = bd.ankle; i = bd.i
    L1 = np.linalg.norm(bd.R[i('calf_l')] - bd.R[i('thigh_l')]); L2 = np.linalg.norm(bd.R[i('foot_l')] - bd.R[i('calf_l')])
    S = bd.key(*bd.fk(clips['idle']['q'][0], clips['idle']['pel'][0]))
    px = -bd.fk(clips['releve']['q'][0], clips['releve']['pel'][0])[1][0, 0]   # bassin allongé : miroir de la pose sur le dos
    gy = 0.075; TP = np.degrees(np.arcsin((0.125 - gy) / L1))                   # hauteur des genoux posés ; angle de la cuisse à plat ventre
    gx = px - L1 * np.cos(np.radians(TP))                                        # genoux au sol, de la chute à la fin du relevé
    cx = gx - L2                                                                 # chevilles, tibias au sol
    han = lambda a: V(gx + L1 * np.cos(np.radians(a)), gy + L1 * np.sin(np.radians(a)), 0)   # bassin, la cuisse levée de a degrés autour du genou posé
    tenu = lambda cles: (lambda th: (lambda f: han(float(th(f)))))(PchipInterpolator([f for f, _ in cles], [a for _, a in cles]))
    hl, hr = V(px + 0.38, 0.045, -0.30), V(px + 0.35, 0.045, 0.29)               # mains à plat de chaque côté de la poitrine
    sol = dict(hl=hl, hr=hr)
    jambes = dict(fl=(cx, 0.07, -0.12), kl=(gx, -1, -0.12), fr=(cx, 0.07, 0.13), kr=(gx, -1, 0.13), tl=-72.0, tr=-72.0)
    cote = ori((1, 0.05, -0.12), (0.3, -0.42, -0.85))                            # tête posée sur la joue droite, visage vers la gauche
    # ---------- à plat ventre : dernière image de la chute, première du relevé ----------
    P = mod(S, pel=han(TP), rp=pen(90), rc=pen(87), rh=cote, el=(px + 0.05, 0.3, -0.62), er=(px + 0.03, 0.3, 0.62), **sol, **jambes)
    # ---------- chute ----------
    c2 = mod(S, pel=(0.09, hip - 0.03, 0), rp=pen(10), rc=pen(30), rh=pen(2),                    # poussée : le buste part, la tête reste en arrière
             hl=(0.40, 1.08, -0.30), el=(0.0, 0.9, -0.6), hr=(0.44, 1.02, 0.28), er=(0.0, 0.9, 0.6),
             fl=(-0.09, an + 0.03, -0.11), kl=(0.7, 0.5, -0.11), tl=pointe(22), fr=(-0.04, an + 0.01, 0.11), kr=(0.7, 0.5, 0.11), tr=pointe(8))
    c4 = mod(S, pel=(0.13, 0.68, 0), rp=pen(38), rc=pen(58), rh=pen(30),                         # les genoux cèdent, les mains cherchent le sol
             hl=(px + 0.46, 0.40, -0.28), el=(0.2, 0.7, -0.7), hr=(px + 0.5, 0.34, 0.26), er=(0.2, 0.7, 0.7),
             fl=(-0.36, 0.19, -0.12), kl=(0.6, 0.0, -0.12), tl=pointe(62), fr=(-0.3, 0.15, 0.12), kr=(0.6, 0.0, 0.12), tr=pointe(55))
    TC = [(6, 42.0), (8, 20.0), (10, TP), (N_CHUTE - 1, TP)]                                      # cuisse : genoux posés, puis le bassin descend
    c6 = mod(S, pel=han(42), rp=pen(64), rc=pen(72), rh=pen(48),                                  # genoux et mains au sol, bras presque tendus
             el=(px + 0.2, 0.5, -0.8), er=(px + 0.2, 0.5, 0.8), **sol,
             fl=(cx + 0.04, 0.27, -0.12), kl=(gx, -1, -0.12), tl=-60.0, fr=(cx + 0.05, 0.23, 0.13), kr=(gx, -1, 0.13), tr=-60.0)
    c8 = mod(P, pel=han(20), rp=pen(82), rc=pen(80), rh=ori((1, 0.3, -0.06), (0.4, -0.75, -0.5)),   # les bras plient, la tête se tourne
             el=(px + 0.1, 0.5, -0.65), er=(px + 0.1, 0.5, 0.65), fl=(cx + 0.01, 0.15, -0.12), fr=(cx + 0.01, 0.11, 0.13))
    kc = [(0, S), (2, c2), (4, c4), (6, c6), (8, c8), (10, P), (N_CHUTE - 1, P)]
    QC, PC = bd.track(kc, N_CHUTE, [('pel', 6, N_CHUTE - 1, 1, tenu(TC))])
    # ---------- relevé ----------
    pd = V(-0.04, an, 0.13)                                                                       # où le pied droit se pose : sa place debout
    TR = [(0, TP), (4, 13.0), (7, 68.0), (10, 86.0), (13, 80.0)]                                  # cuisse gauche : poussée, à quatre pattes, assis en arrière, redressé
    g4 = mod(P, pel=han(13), rp=pen(84), rc=pen(62), rh=pen(38), el=(px + 0.1, 0.5, -0.6), er=(px + 0.1, 0.5, 0.6))   # poussée des bras, le buste se soulève
    g7 = mod(P, pel=han(68), rp=pen(80), rc=pen(88), rh=pen(52), el=(px + 0.1, 0.6, -0.7), er=(px + 0.1, 0.6, 0.7),   # à quatre pattes, le pied droit se décolle
             fr=(cx + 0.24, 0.17, 0.2), kr=(gx + 0.3, -1, 0.3), tr=pointe(24))
    g10 = mod(S, pel=han(86), rp=pen(52), rc=pen(60), rh=pen(30),                                 # le pied droit se pose à plat, les mains quittent le sol
              hl=(0.34, 0.22, -0.3), el=(-0.1, 0.6, -0.7), hr=(0.2, 0.44, 0.2), er=(-0.2, 0.7, 0.6),
              fl=jambes['fl'], kl=jambes['kl'], tl=-72.0, fr=pd, kr=(1, 0.8, 0.3), tr=Rot.identity())
    g13 = mod(g10, pel=han(80), rp=pen(22), rc=pen(30), rh=pen(8),                                # un genou à terre, buste redressé, main droite sur le genou
              hl=(0.02, 0.5, -0.33), el=(-0.4, 0.6, -0.5), hr=(0.13, 0.52, 0.18), er=(-0.3, 0.7, 0.6))
    g17 = mod(S, pel=(-0.07, hip - 0.2, 0.03), rp=pen(12), rc=pen(22), rh=pen(4),                 # debout sur la jambe droite, le pied gauche avance en l'air
              hl=(0.05, 0.78, -0.3), el=(-0.4, 0.9, -0.5), hr=(0.12, 0.74, 0.22), er=(-0.4, 0.9, 0.5),
              fl=(-0.34, 0.2, -0.12), kl=(0.5, 0.3, -0.12), tl=pointe(35), fr=pd, kr=(1, 0.5, 0.2), tr=Rot.identity())
    kr = [(0, P), (4, g4), (7, g7), (10, g10), (13, g13), (17, g17), (N_RELEVE - 1, S)]
    QR, PR = bd.track(kr, N_RELEVE, [('pel', 0, 13, 1, tenu(TR))])
    DBG.update(PC=PC, PR=PR, par=bd.par, B=bd.B, mains=(hl, hr))
    out = [bd.clip('chute_av', QC, PC, (0, 0, 0), 0, N_CHUTE - 1), bd.clip('releve_av', QR, PR, (0, 0, 0), 0, N_RELEVE - 1)]
    for c in out: c['src'] = '(écrit dans chute.py)'
    return out
