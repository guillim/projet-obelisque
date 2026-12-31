"""Le visage du personnage : une personne inventée, tirage fixe des formes d'identité du modèle de base (réglages : visages.py)."""
import numpy as np
from visages import MOI,V
z=np.load('formes.npz');t=np.load('topo.npz')
def D(s,a=.75):
    r=np.random.default_rng(100+s);return sum(z['identity%03d'%k]*np.clip(r.normal(),-1.6,1.6) for k in range(40))*a
LR=lambda n:z[n+'_L']+z[n+'_R']
def forme(v):
    if v.get('heros'): return z['base']+D(3)*.6+D(1)*.5+(z['browDown_L']+z['browDown_R'])*.42+(z['eyeSquint_L']+z['eyeSquint_R'])*.42+(z['eyeBlink_L']+z['eyeBlink_R'])*.19-z['jawOpen']*.035+z['jawForward']*.25-(z['mouthRollUpper']*.45+z['mouthRollLower']*.35)
    r=np.random.default_rng(100+v['graine']);m=v['mines'];d=sum(z['identity%03d'%k]*np.clip(r.normal(),-1.6,1.6) for k in range(6,60))*v['part']+sum(z['identity%03d'%k]*a for k,a in v['modes'].items())
    return z['base']+d+LR('browDown')*m['brow']+LR('eyeSquint')*m['squint']+LR('eyeBlink')*m['blink']-z['jawOpen']*.035-(z['mouthRollUpper']*1.2+z['mouthRollLower'])*m['roule']
P=forme(MOI)
M=t['M'];F=t['F'];FT=t['FT'];VT=t['vt'];NOMS=list(t['noms'])
