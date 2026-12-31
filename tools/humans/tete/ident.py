"""Le visage du personnage : une personne inventée, tirage fixe des formes d'identité du modèle de base."""
import numpy as np
z=np.load('formes.npz');t=np.load('topo.npz')
def D(s,a=.75):
    r=np.random.default_rng(100+s);return sum(z['identity%03d'%k]*np.clip(r.normal(),-1.6,1.6) for k in range(40))*a
P=z['base']+D(3)*.6+D(1)*.5+(z['browDown_L']+z['browDown_R'])*.42+(z['eyeSquint_L']+z['eyeSquint_R'])*.42+(z['eyeBlink_L']+z['eyeBlink_R'])*.19-z['jawOpen']*.035+z['jawForward']*.25-(z['mouthRollUpper']*.45+z['mouthRollLower']*.35)
M=t['M'];F=t['F'];FT=t['FT'];VT=t['vt'];NOMS=list(t['noms'])
