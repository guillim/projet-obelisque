"""Cuit les plis de la tenue : une simulation par pose, ramenée au repos ; écrit <m>-cuit.npz et une planche."""
import sys,time,numpy as np
from concurrent.futures import ThreadPoolExecutor
from reglages import *
from corps import PAR
from scipy.spatial.transform import Rotation as Ro
def forcer(c,A,rots):
    """remplace la rotation de quelques os puis recale la chaîne"""
    R=A[...,:3].copy(); 
    for n,r in rots.items(): R[c.i[n]]=r
    J=c.J; q=c.joints(A); pj=q.copy()
    for n in c.os:
        i=c.i[n]; p=PAR[n]
        if p: pj[i]=pj[c.i[p]]+R[c.i[p]]@(J[i]-J[c.i[p]])
    M=A.copy(); M[...,:3]=R; M[...,3]=pj-np.einsum('bij,bj->bi',R,J); return M
def vers(a,b):
    a=a/np.linalg.norm(a); b=np.array(b,float); b/=np.linalg.norm(b); return Ro.align_vectors([b],[a])[0].as_matrix()
def poses(c):
    i=c.i; d=lambda v:np.array([c.joints(a)[i['foot_l'],0]-c.joints(a)[i['foot_r'],0] for a in v]); m,r=c.poses['marche'],c.poses['course']; N=c.poses['attente'][0]; J=c.J
    lev={}
    for s,z in(('l',-1),('r',1)):
        u=J[i['lowerarm_'+s]]-J[i['upperarm_'+s]]; w=J[i['hand_'+s]]-J[i['lowerarm_'+s]]
        lev['upperarm_'+s]=vers(u,(1,-0.05,0.25*z)); lev['lowerarm_'+s]=vers(w,(1,0.25,-0.1*z)); lev['hand_'+s]=lev['lowerarm_'+s]
    U=forcer(c,N,lev); dm,dr=d(m),d(r)
    return dict(N=N,A=m[dm.argmax()],B=m[dm.argmin()],RA=r[dr.argmax()],RB=r[dr.argmin()],U=U,S=c.poses['assis'][0])
def occlusion(scene,pts,nrm,n=96,res=420):
    """part de ciel et d'alentour vue par chaque point : cartes de profondeur dans n directions"""
    k=np.arange(n)+0.5; y=1-2*k/n; ph=k*np.pi*(1+5**0.5); D=np.c_[np.cos(ph)*np.sqrt(1-y*y),y,np.sin(ph)*np.sqrt(1-y*y)]; V=np.concatenate([a for a,_ in scene]); o=0; F=[]
    for a,t in scene: F.append(t+o); o+=len(a)
    F=np.concatenate(F); ce=V.mean(0); som=np.zeros(len(pts)); tot=np.zeros(len(pts))
    for d in D:
        a=np.cross(d,(0,1,0) if abs(d[1])<0.9 else (1,0,0)); a/=np.linalg.norm(a); b=np.cross(d,a); e=res/2.2
        pr=lambda q:np.c_[(q-ce)@a*e+res/2,(q-ce)@b*e+res/2,-(q-ce)@d]
        zb=np.full((res,res),1e9); im=np.zeros((res,res,3)); voir.raster(pr(V),F,np.zeros((len(V),3)),res,res,zb,im)
        q=pr(pts+nrm*0.006); xi=np.clip(np.round(q[:,0]).astype(int),0,res-1); yi=np.clip(np.round(q[:,1]).astype(int),0,res-1); w=np.maximum(0,nrm@d); vis=q[:,2]<zb[yi,xi]+0.006
        som+=w*vis; tot+=w
    return som/np.maximum(tot,1e-6)
if __name__=='__main__':
    m=sys.argv[1]; c,T,Tp=patron(m); PO=poses(c); t0=time.time(); print(m,len(T.v0),len(Tp.v0))
    x0,M0=T.poser(PO['N']); y0,_=Tp.poser(PO['N']); vues(c,M0,x0,T,y0,Tp,f'{m}-N.jpg')
    faire=lambda t,x,n: (n,)+t.poser(PO[n],x,PO['N'],aller=45,calme=55)
    H={'N':(x0,M0)}; K={'N':(y0,M0)}
    with ThreadPoolExecutor(5) as ex:
        f1=[ex.submit(faire,T,x0,n) for n in('A','B','RA','RB','U','S')]; f2=[ex.submit(faire,Tp,y0,n) for n in('A','B','RA','RB','U','S')]
        for f in f1: n,x,M=f.result(); H[n]=(x,M)
        for f in f2: n,x,M=f.result(); K[n]=(x,M)
    print('sims',round(time.time()-t0)); out=dict(v=T.v0,t=T.t,W=T.W,vp=Tp.v0,tp=Tp.t,Wp=Tp.W); ims=[]
    for n in H:
        (x,M),(y,_)=H[n],K[n]; B=T.peau(c.W,M,c.pos); sc=[(B,c.idx),(x,T.t),(y,Tp.t)]
        nx,ny=voir.normales(x,T.t),voir.normales(y,Tp.t); s=1 if np.median(((x-x.mean(0))*nx).sum(1))>0 else -1; nx*=s; ny*=1 if np.median(((y-y.mean(0))*ny).sum(1))>0 else -1
        ax,ay=occlusion(sc,x,nx),occlusion(sc,y,ny); 
        for p,TT,z,nn,ao in(('h',T,x,nx,ax),('b',Tp,y,ny,ay)):
            L=np.einsum('nb,bij->nij',TT.W,M)[...,:3]; q=np.einsum('nji,nj->ni',L,nn); out[f'{p}_{n}_x']=TT.au_repos(z,M); out[f'{p}_{n}_n']=q/np.linalg.norm(q,axis=1,keepdims=True); out[f'{p}_{n}_a']=ao
        out['M_'+n]=M; ims.append(voir.image([(B,c.idx,(.6,.45,.35),None),(x,T.t,(.75*np.array([1,.97,.9])*ax[:,None]),nx),(y,Tp.t,(np.array([.25,.28,.34])*ay[:,None]),ny)],0.35,H=620,W=420))
    np.savez(f'{m}-cuit.npz',**out); voir.cote(*ims).save(f'{m}-poses.jpg'); print('fini',round(time.time()-t0))
