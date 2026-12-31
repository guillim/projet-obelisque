"""Coiffures des passants (T1231), dans le repère du visage de base (cm, y en haut, z devant) ; appelé par cheveux.py, qui prête ses outils (`g`).
Une coupe : le sens du poil (`champ`), sa longueur et la hauteur où il se couche ; ou des boucles posées à part ; ou un chignon ajouté."""
import numpy as np
from scipy.spatial import cKDTree
nm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
CHI=np.array([0,13.6,-7.9]);RCHI=2.75   # centre et rayon du chignon
v3=lambda x,a,b,c:np.stack([a+0*x,b+0*x,c+0*x],-1)
def coupe(nom,g):
    rng,pousse,KD,sp,sn,NP=(g[k] for k in ('rng','pousse','KD','sp','sn','NP'))
    haut=lambda y:sm(7.,11,y)
    def cotes(p,ar=-.35): x,y,zz=p.T;w=sm(-1,-5,zz)[:,None];return v3(x,0,-1,ar)*(1-w)+v3(x,x*.02,-1,-.2)*w
    if nom=='court':   # courte partout, un peu en avant sur le dessus
        def champ(p): x,y,zz=p.T;h=haut(y)[:,None];return nm(v3(x,.25*np.tanh(x/3),0,.9)*h+cotes(p,-.2)*(1-h))
        longueur=lambda p:.95+1.5*sm(6,11,p[:,1]);lev=lambda h,fr:.35+.55*h;cou=lambda h,fr,u:.06+.10*u+h*(.30+.45*u);grav=lambda h,fr:.04;base=None
    elif nom=='couronne':
        def champ(p): return nm(cotes(p,-.6))
        longueur=lambda p:1.6+.5*sm(2,8,p[:,1]);lev=lambda h,fr:.22;cou=lambda h,fr,u:.08+.22*u;grav=lambda h,fr:.10
    elif nom=='brosse':   # dressée en arrière, côtés ras
        def champ(p): x,y,zz=p.T;h=haut(y)[:,None];return nm(v3(x,.12*np.tanh(x/3),.55,-.75)*h+cotes(p,-.5)*(1-h))
        longueur=lambda p:.9+2.3*sm(6.5,11,p[:,1]);lev=lambda h,fr:.3+1.1*h;cou=lambda h,fr,u:.07+.12*u+h*(.9+.7*u);grav=lambda h,fr:.05*(1-h)
    elif nom=='frange':   # mi-longue, du tourbillon vers l'avant et de côté, sur le haut des oreilles
        def champ(p):
            x,y,zz=p.T;h=haut(y)[:,None];d=p-np.array([-1.5,14,-4.5]);d[:,1]=0;d=nm(d+np.array([.6,0,.35])*sm(-2,6,zz)[:,None]*2);return nm((d+v3(x,0,-.25,0))*h+cotes(p,-.12)*(1-h))
        longueur=lambda p:4.6+2.6*sm(6,11,p[:,1])-1.2*sm(4,-3,p[:,1]);lev=lambda h,fr:.45+.35*h;cou=lambda h,fr,u:.25+.75*u+h*.45;grav=lambda h,fr:.16
    elif nom=='carre':   # raie sur sa gauche, droit jusqu'à la mâchoire, mèche balayée sur le front
        def champ(p):
            x,y,zz=p.T;h=haut(y)[:,None];c=np.tanh((x-2.2)/.8);d=v3(x,0,-.12,0);d[:,0]=c;d[:,2]=.30*sm(0,7,zz)*(x<2.2)-.12;return nm(d*h+cotes(p,-.05)*(1-h))
        longueur=lambda p:0*p[:,0]+30.;lev=lambda h,fr:.30+.25*h;cou=lambda h,fr,u:.30+.75*u+.25*h;grav=lambda h,fr:.24
    elif nom=='chignon':   # tirée vers le chignon
        def champ(p): d=CHI-p;n=sn[KD.query(p)[1]];return nm(nm(d-n*(d*n).sum(-1,keepdims=True)))
        longueur=lambda p:np.linalg.norm(p-CHI,axis=-1)*1.10-1.0;lev=lambda h,fr:.05;cou=lambda h,fr,u:.10+.32*u;grav=lambda h,fr:0.
    def guides(p,n):
        G=len(p);x,y,zz=p.T;h=sm(6,11,y);fr=sm(2.5,6,zz)*sm(5,8,y);L=longueur(p)*(rng.uniform(.8,1.1,G) if nom!='chignon' else 1);u=rng.random(G);co=cou(h,fr,u);li=lev(h,fr)*rng.uniform(.75,1.2,G);gr=grav(h,fr)+0*h
        d=nm(n*li[:,None]+champ(p)*.75+rng.normal(size=(G,3))*(.13 if nom in('carre','chignon') else .2));q=p.copy();ns=(NP-1)*(6 if nom=='carre' else 3);out=[p];ph=rng.random(G)*6.28;am=rng.uniform(0,.1,G)*(nom not in('chignon','carre'))
        for k in range(ns):
            t=(k+1)/ns;fl=champ(q);dist,ii=KD.query(q);libre=sm(1.2,3.,dist)[:,None]   # loin du crâne la mèche tombe droit
            if nom=='carre': fl=fl*(1-sm(3,0,q[:,1]))[:,None]
            d=nm(d+fl*(.45 if nom in('chignon','carre') else .22)*(1-libre)+np.array([0,-1,0])*(gr*(1+t))[:,None]+np.stack([np.sin(ph+t*7),0*ph,np.cos(ph+t*7)],-1)*am[:,None])
            q=q+d*(L/ns)[:,None];
            if nom=='carre':   # rien devant le visage : les mèches de devant s'écartent en rideau
                dv=sm(3.5,5.5,q[:,2])*sm(10.,6.5,q[:,1]);cx=np.where(x>2.2,1,-1)*6.4;q[:,0]+=np.where(np.abs(q[:,0])<6.4,(cx-q[:,0])*.16*dv,0)
            q,nn=pousse(q,co*np.minimum(1,t*4)+.03);dist,ii=KD.query(q);ht=((q-sp[ii])*nn).sum(-1);tr=(ht>co*1.25+.15)&(dist<3 if nom=='carre' else True);d[tr]=nm(d[tr]-nn[tr]*.27);v=(d*nn).sum(-1);r=(dist<1.4)&(v<0);d[r]=nm(d[r]-nn[r]*v[r][:,None]*.9);out.append(q.copy())
        o=np.stack(out,1)
        if nom=='carre':   # coupé net à la mâchoire, un peu plus long devant
            fin=-6.6-.5*sm(-6,4,o[...,2])+rng.normal(size=(G,1))*.25;sous=o[...,1]<fin;f=np.where(sous.any(1),sous.argmax(1),o.shape[1]-1);T=np.linspace(0,1,NP)[None]*np.maximum(f,3)[:,None]
        else: T=np.linspace(0,1,NP)[None]*(o.shape[1]-1+np.zeros((G,1)))
        i0=np.minimum(T.astype(int),o.shape[1]-2);w=(T-i0)[...,None];rr=np.arange(G)[:,None];return o[rr,i0]*(1-w)+o[rr,i0+1]*w
    return champ,longueur,guides
def chignon(C,Cj,g):
    """Une boule de mèches enroulées, posée sur les cheveux tirés."""
    rng=g['rng'];n=6000;m=70;ax=nm(rng.normal(size=(m,3))*[1.,.5,.5]+nm(CHI-np.array([0,4.5,-.6]))*1.3);j=rng.integers(0,m,n);a=ax[j];u=nm(np.cross(a,[1.,.1,0]));v=np.cross(a,u);r0=RCHI*(.88+.14*rng.random(m))[j]+rng.normal(size=n)*.05;lat=np.clip(rng.normal(size=m)*.45,-.8,.8)[j]+rng.normal(size=n)*.10;f0=rng.random(m)[j]*6.28+rng.normal(size=n)*.3;t=np.linspace(0,1,C.shape[1])[None]*2.0
    f=f0[:,None]+t;p=CHI+r0[:,None,None]*(np.cos(lat)[:,None,None]*(np.cos(f)[...,None]*u[:,None]+np.sin(f)[...,None]*v[:,None])+np.sin(lat)[:,None,None]*a[:,None]);k=rng.permutation(len(C))[:n];C=C.copy();Cj=Cj.copy();C[k]=p;Cj[k]=j*13%1100;return C,Cj
def boucles(nom,g):
    """Cheveux crépus (afro) ou bouclés longs (boucles) : chaque mèche s'éloigne du crâne en vrille ; les vrilles d'un même paquet vont ensemble."""
    rng,racines,pousse,NP=(g[k] for k in ('rng','racines','pousse','NP'));n=26000;gp,gn,_,_=racines('chev',1100);p,q,_,_=racines('chev',n);j=cKDTree(gp).query(p)[1];cen=np.array([0,4.8,-.8])
    dg=nm(gp-cen);x,y,zz=gp.T
    if nom=='afro': L=(3.0+2.6*sm(3,12,y)-1.5*sm(2,-4,y))*rng.uniform(.82,1.06,1100);d=nm(dg+gn*.5+rng.normal(size=(1100,3))*.10);ch=0.;ray,tours=.34,3.2
    else: L=(6.2+1.4*sm(4,12,y))*rng.uniform(.8,1.08,1100);d=nm(dg*[1.,.75,1.]+gn*.35+[0,.12,-.10]+rng.normal(size=(1100,3))*.13);ch=5.0;ray,tours=.42,2.8
    # rien ne tombe devant le visage : une mèche du front part vers le haut et le côté
    av=sm(3,8,zz)[:,None];d=nm(d*(1-av)+nm(d*[1.35,1.25,.45]+[0,.45,0])*av)
    t=np.linspace(0,1,NP);k=rng.uniform(.55,1.,n)[:,None];tt=t[None]*k;D=d[j];l=L[j][:,None]*tt;c=p[:,None]+(D[:,None]*l[...,None])+np.array([0,-1.,0])*(ch*tt**2.2*sm(0,1,1.15-np.abs(D[:,1:2])*.6))[...,None]
    u=nm(np.cross(D,[.3,.1,1.]));v=np.cross(D,u);ph=(rng.random(1100)*6.28)[j]+rng.normal(size=n)*.45;f=ph[:,None]+tours*6.28*tt*(.8+.4*rng.random(1100)[j])[:,None];am=(ray*np.minimum(1,tt*3)*rng.uniform(.7,1.2,(n,1)))[...,None];c=c+am*(np.cos(f)[...,None]*u[:,None]+np.sin(f)[...,None]*v[:,None])
    s=c.shape;pp,_=pousse(c[:,1:].reshape(-1,3),.12);return np.concatenate([p[:,None]-q[:,None]*.05,pp.reshape(n,NP-1,3)],1),j
