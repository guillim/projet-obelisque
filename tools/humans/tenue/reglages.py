"""Coupe et réglages de tissu de la tenue, par corps ; `python reglages.py <m>` : essai rapide, debout (neutre.jpg)."""
import sys,time,numpy as np
from corps import Corps; import coupe,sim,voir
from scipy.spatial import cKDTree
def reg(c,noms): return np.isin(c.W.argmax(1),[c.i[n] for n in noms])
HAUT=dict(
 f1=dict(air=0.022,epaule=0.009,bras=0.018,poignet=0.008,manche=0.5,ourlet=0.845,arrondi=0.025,droit=1.0,col=0.0,colpente=0.2,pas=0.012,long=1.10,tombe=1.06),
 h1=dict(air=0.024,epaule=0.010,bras=0.019,poignet=0.008,manche=0.5,ourlet=0.835,arrondi=0.025,droit=1.0,col=-0.005,colpente=0.25,pas=0.012,long=1.10,tombe=1.06))
BAS=dict(
 f1=dict(genou=0.015,cuisse=0.012,taille=0.006,droit=0.88,fourche=0.10,bas=0.045,hautp=0.97,pas=0.012,long=1.02),
 h1=dict(genou=0.014,cuisse=0.012,taille=0.006,droit=0.88,fourche=0.10,bas=0.045,hautp=0.95,pas=0.012,long=1.02))
def patron(m):
    c=Corps(f'poses/{m}.json'); de=coupe.echantillons(c.pos,c.idx,c.W,0.0028); P=(c.pos[c.idx[de[0]]]*de[1][...,None]).sum(1); H,K=HAUT[m],BAS[m]
    v,t=coupe.haut(c,P,H); vp,tp=coupe.pantalon(c,P,K)
    ze=abs(c.J[c.i['upperarm_l'],2]); hj=c.J[c.i['thigh_l'],1]
    W=coupe.poids(v,t,c,~reg(c,['hand_l','hand_r','head','neck_01']),25); Wp=coupe.poids(vp,tp,c,~reg(c,['hand_l','hand_r','lowerarm_l','lowerarm_r','upperarm_l','upperarm_r','ball_l','ball_r']),25)
    b=np.unique(coupe.bords(t)); az=np.abs(v[:,2]); col=b[(v[b,1]>c.J[c.i['spine_03'],1])&(az[b]<ze)]; poi=b[az[b]>ze+0.1]
    pres=lambda q,r:np.flatnonzero(cKDTree(v[q]).query(v)[0]<r)
    fixe=np.unique(np.r_[pres(col,0.014),pres(poi,0.014)])
    E1=coupe.enveloppe(c,P,['head']); E2=coupe.enveloppe(c,P,['hand_l','hand_r','lowerarm_l','lowerarm_r','upperarm_l','upperarm_r','head'])
    J=c.J; u=J[c.i['hand_r']]-J[c.i['upperarm_r']]; u/=np.linalg.norm(u)
    def amh(mi,e):   # manches plus longues que le bras : elles se froncent
        q=e.copy(); q[:,2]=np.where(mi[:,2]<0,-e[:,2],e[:,2]); k=np.abs(q@u); b=np.clip((np.abs(mi[:,2])-ze-0.05)/0.06,0,1); return 1+(H['long']-1)*k*b+(H['tombe']-1)*np.abs(e[:,1])*(1-b)
    epb=0.004+0.012*np.clip((hj+0.12-E1[0][:,1])/0.08,0,1)
    T=sim.Tissu(c,v,t,W,E1,ampl=amh,pli=0.16,epb=epb,fixe=fixe)
    Tp=sim.Tissu(c,vp,tp,Wp,E2,ampl=lambda mi,e:1+(K['long']-1)*np.abs(e[:,1]),pli=0.22,epb=0.007,fixe=np.flatnonzero(vp[:,1]>K['hautp']-0.02))
    return c,T,Tp
def vues(c,M,x,T,xp,Tp,f,ys=(0,0.8,-0.8,3.14),H=800,W=440):
    B=T.peau(c.W,M,c.pos); voir.cote(*[voir.image([(B,c.idx,(.6,.45,.35),None),(x,T.t[:,::1],(.75,.72,.66),None),(xp,Tp.t[:,::1],(.3,.33,.4),None)],y,H=H,W=W) for y in ys]).save(f)
if __name__=='__main__':
    m=sys.argv[1]; c,T,Tp=patron(m); print(len(T.v0),len(Tp.v0)); N=c.poses['attente'][0]; t0=time.time(); x,M=T.poser(N); xp,_=Tp.poser(N); print(time.time()-t0)
    vues(c,M,x,T,xp,Tp,'neutre.jpg')
