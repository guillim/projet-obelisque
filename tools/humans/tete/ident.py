"""Le visage du personnage : une personne inventée, tirage fixe des formes d'identité du modèle de base (réglages : visages.py)."""
import numpy as np
from visages import MOI,V
z=np.load('formes.npz');t=np.load('topo.npz')
def D(s,a=.75):
    r=np.random.default_rng(100+s);return sum(z['identity%03d'%k]*np.clip(r.normal(),-1.6,1.6) for k in range(40))*a
LR=lambda n:z[n+'_L']+z[n+'_R']
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def feminin(P,f):
    """Traits d'une femme, posés sur n'importe quel tirage (cm) : mâchoire et menton plus étroits, arcade effacée, nez fin et un peu relevé, pommettes, yeux plus grands (le globe suit)."""
    P=P.copy();x,y,z=P.T;ax=np.abs(x);w=sm(0,-6.5,y);n=np.exp(-(x/2.3)**4)*sm(-2.0,-1.0,y)*sm(4.8,2.6,y)*sm(7.8,9.3,z);arc=np.exp(-((y-5.5)/1.1)**2)*sm(6.5,4.,ax)*sm(5,7.5,z);pom=np.exp(-((ax-5.2)/1.6)**2-((y-.2)/1.9)**2)*sm(2,5,z);men=sm(-5.8,-8.,y)*sm(4,6.5,z)
    Q=np.stack([x*(1-f*(.10*w+.15*n+.07*men))+np.sign(x)*.14*f*pom,y+f*(.30*men+.20*n*sm(1.8,-.8,y)),z-f*(.26*arc+.28*n*sm(3.2,.2,y))],1)
    for s in(-1,1): c=np.array([s*3.05,3.55,7.6]);d=Q-c;Q=Q+d*(.075*f*np.exp(-((d**2).sum(1)/4.4)))[:,None]
    return Q
def forme(v):
    if v.get('heros'): return z['base']+D(3)*.6+D(1)*.5+(z['browDown_L']+z['browDown_R'])*.42+(z['eyeSquint_L']+z['eyeSquint_R'])*.42+(z['eyeBlink_L']+z['eyeBlink_R'])*.19-z['jawOpen']*.035+z['jawForward']*.25-(z['mouthRollUpper']*.45+z['mouthRollLower']*.35)
    r=np.random.default_rng(100+v['graine']);m=v['mines'];d=sum(z['identity%03d'%k]*np.clip(r.normal(),-1.6,1.6) for k in range(6,60))*v['part']+sum(z['identity%03d'%k]*a for k,a in v['modes'].items())
    P=z['base']+d+LR('browOuterUp')*m.get('arc',0)+LR('mouthSmile')*m.get('sourire',0)+LR('browDown')*m['brow']+LR('eyeSquint')*m['squint']+LR('eyeBlink')*m['blink']-z['jawOpen']*.035-(z['mouthRollUpper']*1.2+z['mouthRollLower'])*m['roule']
    return feminin(P,v['fem']) if v.get('fem') else P
P=forme(MOI)
M=t['M'];F=t['F'];FT=t['FT'];VT=t['vt'];NOMS=list(t['noms'])
