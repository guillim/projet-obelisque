"""Tissu : contraintes de position (XPBD), posé sur le corps du jeu dans une pose, sans élan (T1123)."""
import numpy as np, numba as nb
from scipy.spatial import cKDTree
from coupe import voisins,bords
@nb.njit(cache=True,fastmath=True,nogil=True)
def etirer(x,w,a,b,L,al,k0,k1):
    for i in range(len(a)):
        p,q=a[i],b[i]; dx=x[p,0]-x[q,0]; dy=x[p,1]-x[q,1]; dz=x[p,2]-x[q,2]; l=(dx*dx+dy*dy+dz*dz)**0.5+1e-9; s=w[p]+w[q]
        if s==0: continue
        c=l-L[i]; k=k1[i] if c>0 else k0[i]
        g=k*c/(l*s); x[p,0]-=w[p]*g*dx; x[p,1]-=w[p]*g*dy; x[p,2]-=w[p]*g*dz; x[q,0]+=w[q]*g*dx; x[q,1]+=w[q]*g*dy; x[q,2]+=w[q]*g*dz
@nb.njit(cache=True,fastmath=True,nogil=True)
def pousser(x,xp,P,N,ix,ep,fr):
    for i in range(len(x)):
        best=1e9; bj=-1
        for k in range(ix.shape[1]):
            j=ix[i,k]; d=(x[i,0]-P[j,0])*N[j,0]+(x[i,1]-P[j,1])*N[j,1]+(x[i,2]-P[j,2])*N[j,2]
            r=((x[i,0]-P[j,0])**2+(x[i,1]-P[j,1])**2+(x[i,2]-P[j,2])**2)**0.5
            if r<best: best=r; bj=j; bd=d
        if bj>=0 and bd<ep[bj] and best<0.07:
            j=bj; g=ep[j]-bd; x[i,0]+=g*N[j,0]; x[i,1]+=g*N[j,1]; x[i,2]+=g*N[j,2]
            # frottement : le déplacement tangent est retenu
            tx=x[i,0]-xp[i,0]; ty=x[i,1]-xp[i,1]; tz=x[i,2]-xp[i,2]; n=tx*N[j,0]+ty*N[j,1]+tz*N[j,2]; tx-=n*N[j,0]; ty-=n*N[j,1]; tz-=n*N[j,2]
            x[i,0]-=fr*tx; x[i,1]-=fr*ty; x[i,2]-=fr*tz
@nb.njit(cache=True,fastmath=True,nogil=True)
def ecarter(x,x0,ia,ib,ep):
    for k in range(len(ia)):
        p,q=ia[k],ib[k]; dx=x[p,0]-x[q,0]; dy=x[p,1]-x[q,1]; dz=x[p,2]-x[q,2]; l=(dx*dx+dy*dy+dz*dz)**0.5+1e-9
        if l<ep:
            g=0.5*(ep-l)/l; x[p,0]+=g*dx; x[p,1]+=g*dy; x[p,2]+=g*dz; x[q,0]-=g*dx; x[q,1]-=g*dy; x[q,2]-=g*dz
def aretes(t):
    e=np.sort(np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]],1); return np.unique(e,axis=0)
def plis(t):
    """paires de sommets opposés de part et d'autre d'une arête"""
    d={}; out=[]
    for f in t:
        for k in range(3):
            a,b,o=f[k],f[(k+1)%3],f[(k+2)%3]; q=(min(a,b),max(a,b))
            if q in d: out.append((d[q],o))
            else: d[q]=o
    return np.array(out)
def quat(R):
    from scipy.spatial.transform import Rotation as Ro; return Ro.from_matrix(R)
class Tissu:
    def __init__(s,corps,v,t,W,ech,ampl=(1,1),pli=0.12,epb=0.004,fixe=None):
        s.c=corps; s.t=t; s.W=W; s.v0=v; E=aretes(t); B=plis(t); rg=np.random.default_rng(3); E=E[rg.permutation(len(E))]; B=B[rg.permutation(len(B))]
        e=v[E[:,0]]-v[E[:,1]]; L=np.linalg.norm(e,axis=1); L*=ampl(v[E].mean(1),e/L[:,None]) if callable(ampl) else 1
        s.ea,s.eb,s.L=E[:,0].astype(np.int64),E[:,1].astype(np.int64),L; s.ba,s.bb=B[:,0].astype(np.int64),B[:,1].astype(np.int64); f=v[B[:,0]]-v[B[:,1]]; s.LB=np.linalg.norm(f,axis=1)
        s.k0=np.full(len(E),0.85); s.k1=np.full(len(E),1.0); s.kb=np.full(len(B),pli); s.w=np.ones(len(v)); s.fixe=fixe
        if fixe is not None: s.w[fixe]=0
        s.Pr,s.Nr,s.WP=ech; s.epb=np.broadcast_to(epb,len(s.Pr)).astype(float).copy()
        s.vois=voisins(len(v),t)
    def os_entre(s,A,k):
        """matrices entre le repos et la pose A (k de 0 à 1), par rotations des os"""
        from scipy.spatial.transform import Rotation as Ro, Slerp
        from corps import PAR
        R=A[...,:3]; Q=Ro.from_matrix(R).as_rotvec(); Rk=Ro.from_rotvec(Q*k).as_matrix(); J=s.c.J; pj=np.zeros_like(J); q=s.c.joints(A)
        for n in s.c.os:
            i=s.c.i[n]; p=PAR[n]
            if p is None: pj[i]=J[i]+(q[i]-J[i])*k
            else: ip=s.c.i[p]; pj[i]=pj[ip]+Rk[ip]@(J[i]-J[ip])
        M=np.zeros_like(A); M[...,:3]=Rk; M[...,3]=pj-np.einsum('bij,bj->bi',Rk,J); return M
    @staticmethod
    def peau(W,M,p,vec=False):
        T=np.einsum('nb,bij->nij',W,M); r=np.einsum('nij,nj->ni',T[...,:3],p); return r if vec else r+T[...,3]
    def corps_a(s,M):
        P=s.peau(s.WP,M,s.Pr); N=s.peau(s.WP,M,s.Nr,True); N/=np.linalg.norm(N,axis=1,keepdims=True); return P,N
    def poser(s,A,x=None,M0=None,aller=50,calme=70,sous=4,it=12,g=9.8,amort=0.9,trace=False):
        """x : positions de départ, dans la pose M0 (absente : le repos)"""
        n=len(s.v0); 
        if x is None: x=s.v0.copy(); M0=None
        x=x.astype(np.float64).copy(); vel=np.zeros_like(x); h=1/60/sous; prec=None; tot=aller+calme
        for f in range(tot):
            k=min(1,(f+1)/aller); k=k*k*(3-2*k); M=s.os_entre(A,k) if M0 is None else melange(s,M0,A,k)
            P,N=s.corps_a(M)
            if prec is not None and f<aller:   # entraînement par le corps : le tissu suit d'abord les os, puis se pose
                y=s.peau(s.W,prec,s.v0); z=s.peau(s.W,M,s.v0); x+=z-y
            elif prec is None:
                y=s.v0 if M0 is None else s.peau(s.W,M0,s.v0); z=s.peau(s.W,M,s.v0); x+=z-y
            prec=M; tr=cKDTree(P)
            if s.fixe is not None: x[s.fixe]=s.peau(s.W[s.fixe],M,s.v0[s.fixe])
            _,ix=tr.query(x,k=4)
            tx=cKDTree(x); pr=tx.query_pairs(0.009,output_type='ndarray')
            if len(pr): 
                loin=np.linalg.norm(s.v0[pr[:,0]]-s.v0[pr[:,1]],axis=1)>0.03; pr=pr[loin]
            ia,ib=(pr[:,0].astype(np.int64),pr[:,1].astype(np.int64)) if len(pr) else (np.zeros(0,np.int64),)*2
            for _ in range(sous):
                xp=x.copy(); vel[:,1]-=g*h; vel*=amort; x=x+vel*h*s.w[:,None]
                for _ in range(it):
                    etirer(x,s.w,s.ea,s.eb,s.L,None,s.k0,s.k1); etirer(x,s.w,s.ba,s.bb,s.LB,None,s.kb,s.kb*0.3)
                    ecarter(x,xp,ia,ib,0.007); pousser(x,xp,P,N,ix,s.epb,0.25)
                vel=(x-xp)/h; q=np.linalg.norm(vel,axis=1,keepdims=True); vel*=np.minimum(1,2.0/(q+1e-9))
        return x,M
    def au_repos(s,x,M):
        T=np.einsum('nb,bij->nij',s.W,M); return np.linalg.solve(T[...,:3],(x-T[...,3])[...,None])[...,0]
def melange(s,A,B,k):
    from scipy.spatial.transform import Rotation as Ro
    from corps import PAR
    a=Ro.from_matrix(A[...,:3]); b=Ro.from_matrix(B[...,:3]); Rk=(a*Ro.from_rotvec((a.inv()*b).as_rotvec()*k)).as_matrix(); J=s.c.J; pj=np.zeros_like(J); qa=s.c.joints(A); qb=s.c.joints(B)
    for n in s.c.os:
        i=s.c.i[n]; p=PAR[n]
        if p is None: pj[i]=qa[i]+(qb[i]-qa[i])*k
        else: ip=s.c.i[p]; pj[i]=pj[ip]+Rk[ip]@(J[i]-J[ip])
    M=np.zeros_like(A); M[...,:3]=Rk; M[...,3]=pj-np.einsum('bij,bj->bi',Rk,J); return M
