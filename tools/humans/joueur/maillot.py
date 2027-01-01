"""Maillot de match d'un joueur (T1402) : manches longues, col rond en côte, sans écusson ni marque. Le tissu est taillé autour d'un torse athlétique MakeHuman (CC0), puis tombe vraiment (petit solveur de drap).
Usage : MPFB_DATA=<données mpfb2> python maillot.py <nom> <sortie> ; écrit <sortie>/<nom>-maillot.bin et maille.png (tuile de 12 mm)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
from cuit import Paquet,ciel,decor
from corps import charge
from scipy.spatial import cKDTree
nom,sortie=sys.argv[1:3];F=np.load(f'{nom}-forme.npz');Pt,Nt,Tt=F['P'],F['N'],tri(F['Q'])
V,Q,QT,VT,J=charge('african' if nom=='a' else 'caucasian',.42);u=np.unique(Q);ren=np.full(len(V),-1);ren[u]=np.arange(len(u));V=V[u];Q=ren[Q]
# bras le long du corps : rotation lisse autour de l'épaule
for s,c in((1,'l'),(-1,'r')):
    e=J(f'joint-{c}-shoulder');m=J(f'joint-{c}-hand');d=m-e;a0=np.arctan2(d[1],abs(d[0]));a=(-np.radians(73)-a0)*s;x=V[:,0]*s;ex=e[0]*s;w=sm(ex-3.5,ex+5.5,x-.25*(V[:,1]-e[1]))*(V[:,1]>-95);r=V-e;ca,sa=np.cos(a*w),np.sin(a*w);V[:,0]=e[0]+r[:,0]*ca-r[:,1]*sa;V[:,1]=e[1]+r[:,0]*sa+r[:,1]*ca
# le torse se cale sur le cou de la tête
bas=lambda P,y:P[(np.abs(P[:,1]-y)<1.2)&(np.abs(P[:,0])<9)];cy=float(F['globes'][:,1].mean());V=V+[0,cy,0];a,b=bas(Pt,-9),bas(V,-9);V[:,2]+=(a[:,2].max()+a[:,2].min()-b[:,2].max()-b[:,2].min())/2;V[:,1]-=.6
RX,RZ=(7.5,7.0) if nom=='a' else (8.3,7.6)
enc=lambda p:np.hypot(p[:,0]/RX,(p[:,2]+2.)/RZ)
# un seul corps : près du cou, le torse épouse la peau de la tête
ar=cKDTree(Pt);_,j=ar.query(V);h=((V-Pt[j])*Nt[j]).sum(1);w=sm(1.75,1.15,enc(V))*sm(-30,-22,V[:,1])*(np.linalg.norm(V-Pt[j],axis=1)<5);V=V-Nt[j]*(h*w)[:,None]
S0,Q0=catmull(Q,len(V));V0=S0@V;N0=normales(V0,tri(Q0));arV=cKDTree(V0)
def hors(A,marge):
    _,j=arV.query(A);return A+N0[j]*np.clip(marge-((A-V0[j])*N0[j]).sum(1),0,2)[:,None]
# patron : torse et bras, encolure ovale penchée vers l'avant
c=V[Q].mean(1)
garde=(c[:,1]>-82)&(c[:,1]<-10)&(np.hypot(c[:,0],c[:,2]+2)>6)&~((enc(c)<1.)&(c[:,1]>-22))&(np.hypot(c[:,0],c[:,2])<60);main=np.abs(c[:,0])>12;po=J('joint-l-hand');garde&=~(main&(c[:,1]<-70))
S,Q1=catmull(Q[garde],len(V));A=S@V;Q2=Q1
def doux(A,Q,n,bord_=None):
    """lissage de maille ; les bords restent en place"""
    e,_=quads(Q,len(A));e=np.unique(np.sort(e,1),axis=0);d=np.maximum(np.bincount(e.ravel(),minlength=len(A)),1)[:,None]
    for _ in range(n): o=np.zeros_like(A);np.add.at(o,e[:,0],A[e[:,1]]);np.add.at(o,e[:,1],A[e[:,0]]);B=A*.5+o/d*.5;A=B if bord_ is None else np.where(bord_[:,None],A,B)
    return A
uu=np.unique(Q2);ren=np.full(len(A),-1);ren[uu]=np.arange(len(uu));A=A[uu];Q2=ren[Q2];
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
e=np.concatenate([Q2[:,[0,1]],Q2[:,[1,2]],Q2[:,[2,3]]]);_,co=connected_components(coo_matrix((np.ones(len(e)),e.T),(len(A),)*2));Q2=Q2[co[Q2[:,0]]==np.bincount(co).argmax()];uu=np.unique(Q2);ren=np.full(len(A),-1);ren[uu]=np.arange(len(uu));A=A[uu];Q2=ren[Q2];T2=tri(Q2);NA=normales(A,T2);ampl=.75+.9*sm(-24,-40,A[:,1])+.75*sm(15,18,np.abs(A[:,0]));A=A+NA*ampl[:,None]
for _ in range(6): A=hors(doux(A,Q2,3),.5)
e,_=quads(Q2,len(A));s_=np.sort(e,1);ue,ct=np.unique(s_,axis=0,return_counts=True);bord=ue[ct==1]
def boucle(b):
    """plus longue suite d'arêtes de bord, près du cou"""
    b=b[(A[b].mean(1)[:,1]>-26)&(np.abs(A[b].mean(1)[:,0])<13)];v={}
    for x,y in b: v.setdefault(x,[]).append(y);v.setdefault(y,[]).append(x)
    best=[]
    while v:
        o=[next(iter(v))]
        while True:
            n=[k for k in v.get(o[-1],[]) if k not in o[-2:] and k in v]
            p=o[-1];
            if len(o)>1: v.pop(o[-2],None)
            if not n or n[0]==o[0]: break
            o.append(n[0])
            if len(o)>5000: break
        v.pop(p,None);best=max(best,o,key=len)
    return np.array(best)
L=boucle(bord);print('encolure',len(L),'sommets, tissu',len(A),'tour',np.linalg.norm(np.diff(A[np.r_[L,L[0]]],axis=0),axis=1).sum().round(1),'cm')
NA_=normales(A,T2)
# l'encolure devient une courbe lisse : six harmoniques de l'angle autour du cou
an_=np.arctan2(A[L][:,0],A[L][:,2]+1.2);BF=lambda a:np.column_stack([np.ones_like(a)]+[f(k*a) for k in(1,2,3) for f in(np.cos,np.sin)]);co_=np.linalg.lstsq(BF(an_),A[L],rcond=None)[0];courbe=BF(np.linspace(-np.pi,np.pi,720,endpoint=False))@co_
dc,jc=cKDTree(courbe).query(A);dl=cKDTree(A[L]).query(A)[0];dep=np.zeros_like(A);_,jl=cKDTree(A[L]).query(A);dep=(courbe[jc[L]]-A[L])[jl]*np.exp(-(dl/2.)**2)[:,None];A=A+dep
# le tissu pend du pectoral et de l'omoplate au lieu de les mouler : la saillie ne recule plus que doucement vers le bas
import cv2
xs,ys=np.arange(-20,20.1,1),np.arange(-8,-90,-1.)
for cote in(1,-1):
    g=np.full((len(ys),len(xs)),-99.);m=np.abs(V0[:,0])<20;ix=np.round(V0[m,0]+20).astype(int).clip(0,40);iy=np.round(-8-V0[m,1]).astype(int);ok=(iy>=0)&(iy<len(ys));np.maximum.at(g,(iy[ok],ix[ok]),cote*V0[m][ok,2])
    for i in range(1,len(ys)): g[i]=np.maximum(g[i],g[i-1]-.10)
    g=cv2.blur(np.maximum(g,-15).astype(np.float32),(5,5));from scipy.ndimage import map_coordinates
    z=map_coordinates(g,[-8-A[:,1],A[:,0]+20],order=1,mode='nearest')+.55;w=sm(.15,.6,NA_[:,2]*cote)*sm(15.5,11,np.abs(A[:,0]))*sm(1.1,2.,enc(A));A[:,2]=cote*(cote*A[:,2]*(1-w)+np.maximum(cote*A[:,2],z)*w)
# ---- chute du tissu : contraintes de longueur entre sommets, résolues par petites corrections moyennées ; le corps repousse
def chute(A,Q,fixe,pas=170,tours=24,ample=1.02):
    n=len(A);e=np.unique(np.sort(np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]),1),axis=0);e=e[e[:,0]!=e[:,1]];di=np.concatenate([Q[:,[0,2]],Q[:,[1,3]]]);di=di[di[:,0]!=di[:,1]]
    vo=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr();deux=(vo@vo).tocoo();m=(deux.row<deux.col)&(deux.data==1);fl=np.stack([deux.row[m],deux.col[m]],1)
    I=np.concatenate([e,di,fl]);l0=np.linalg.norm(A[I[:,0]]-A[I[:,1]],axis=1);k=np.r_[np.full(len(e),1.),np.full(len(di),.35),np.full(len(fl),.012)];l0=l0*np.r_[np.full(len(e)+len(di),ample),np.full(len(fl),1.)]
    w=1-fixe;wi,wj=w[I[:,0]],w[I[:,1]];po=np.maximum(np.bincount(I.ravel(),np.r_[k,k].reshape(2,-1).T.ravel(),n),1e-6)[:,None];X=A+np.stack([bruit(A*.35,80+i) for i in range(3)],1)*.12*w[:,None];Y=X.copy();g=np.array([0,-981.,0])*(1/120)**2*.3
    for t in range(pas):
        v=np.clip((X-Y)*.965,-.5,.5);Y=X.copy();X=X+(v+g)*w[:,None]
        for _ in range(tours):
            d=X[I[:,0]]-X[I[:,1]];l=np.linalg.norm(d,axis=1)+1e-9;c=(l-l0)/l/np.maximum(wi+wj,1e-6)*k;c=np.where(l<l0,c*.35,c)[:,None]*d;o=np.stack([np.bincount(I[:,0],-c[:,z]*wi,n)+np.bincount(I[:,1],c[:,z]*wj,n) for z in range(3)],1);X=X+o/po*1.5
        H=hors(X,.28);av=Y;touche=np.linalg.norm(H-X,axis=1)>1e-4;_,j=arV.query(H);nn=N0[j];dp=H-av;nl=(dp*nn).sum(1,keepdims=True)*nn;tg=dp-nl;colle=touche&(np.linalg.norm(tg,axis=1)<.09);H[colle]=(av+nl)[colle];X=np.where(fixe[:,None]>.99,X,H);Y[touche]=Y[touche]*.15+X[touche]*.85
        e_=X-A;l=np.linalg.norm(e_,axis=1,keepdims=True)+1e-9;X=A+e_*np.minimum(1,2.8/l)
    return X
fixe=np.clip(1.3-cKDTree(A[L]).query(A)[0]/1.2,0,1);B=chute(A,Q2,fixe);D=np.linalg.norm(B-A,axis=1);print('chute : déplacement',np.percentile(D,[50,90,100]).round(2))
S3,Q3=catmull(Q2,len(B));C=S3@B
# plis de tension : ils partent de l'aisselle en éventail vers la poitrine, et cassent en travers du bras
def plis(X):
    h=0
    for sg in(1,-1):
        u=X[:,0]*sg;o=np.array([15.5,-29.]);dx,dy=o[0]-u,X[:,1]-o[1];ry=np.hypot(dx,dy);an=np.arctan2(dy,dx);gr=bruit(X*.11,90+sg)
        ev=np.sin(an*9+2.6*gr+ry*.06)*.5+.5;ev2=np.sin(an*17+4*bruit(X*.16,94+sg)+1)*.5+.5;h=h+(ev**2.2*.62+ev2**2.5*.25)*sm(1.5,6,ry)*sm(21,8,ry)*(u>0)*sm(18,14,u)*(.55+.6*gr)
        br=sm(15,19,u)*(u>0);h=h+br*((np.sin(X[:,1]*.85+u*.5+3*bruit(X*.13,97))*.5+.5)**2*.45+.12)*(.5+.7*bruit(X*.1,98))
    h=h+.45*sm(-34,-50,X[:,1])*(np.sin(X[:,0]*.8+3.5*bruit(X*[.10,.03,.10],99))*.5+.5)**2
    return h*sm(.95,1.5,enc(X)+.02*np.maximum(-14-X[:,1],0))
C=C+normales(C,tri(Q3))*plis(C)[:,None];C=hors(C,.2);co_=cKDTree(BF(np.linspace(-np.pi,np.pi,400,endpoint=False))@np.linalg.lstsq(BF(np.arctan2(B[L][:,0],B[L][:,2]+1.2)),B[L],rcond=None)[0]).query(C)[0];C=C-normales(C,tri(Q3))*(.34*sm(1.,.45,co_))[:,None];R0=S3@A;T3=tri(Q3);NC=normales(C,T3)
# carte en centimètres : devant et dos séparés par la couture d'épaule
NR=normales(R0,T3);av=(NR[Q3].mean(1)[:,2])>0;sg=np.where(av,1.,-1.);dup=np.concatenate([Q3[av].ravel(),Q3[~av].ravel()+len(C)]);ui,inv=np.unique(dup,return_inverse=True);Qe=np.concatenate([inv.ravel()[:av.sum()*4].reshape(-1,4),inv.ravel()[av.sum()*4:].reshape(-1,4)]);o=ui%len(C);p_=R0[ui%len(C)];f=np.where(ui<len(C),1.,-1.);p=R0[o];bx=sm(15,19,np.abs(p[:,0]));UV=np.stack([p[:,0]*f-.8*bx*np.sign(p[:,0])*p[:,2],p[:,1]-.8*(1-bx)*f*p[:,2]],1)
C2,N2,Te=C[o],NC[o],tri(Qe);NC2=N2
# ---- col : bande de côtes cousue sur l'encolure, qui épouse le cou
an_=np.arctan2(B[L][:,0],B[L][:,2]+1.2);l=BF(np.linspace(-np.pi,np.pi,400,endpoint=False))@np.linalg.lstsq(BF(an_),B[L],rcond=None)[0];long=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[l,l[:1]],axis=0),axis=1))];M_=520;t=np.linspace(0,long[-1],M_,endpoint=False);l=np.stack([np.interp(t,long,np.r_[l[:,i],l[0,i]]) for i in range(3)],1)
ce=l.mean(0);de=nm(np.c_[(ce-l)[:,0],np.zeros(M_),(ce-l)[:,2]]);_,j=ar.query(l);nc=nm(-de+[0,.9,0]);mont=nm(de*.80+[0,.62,0]);pro=[(-.75,.05),(-.6,.24),(.15,.20),(.9,.17),(1.55,.15),(1.72,.10),(1.76,.0),(1.70,-.08),(1.4,-.10),(.7,-.10)];an=[]
for a,b in pro: q=l+mont*a+nc*b;an.append(q)
q=np.stack(an,1);q[:,:7]=hors(q[:,:7].reshape(-1,3),.16).reshape(M_,7,3)
# le haut du col vient toucher le cou
sk=cKDTree(Pt);_,js=sk.query(q[:,8]);hs=((q[:,8]-Pt[js])*Nt[js]).sum(1);hs=np.convolve(np.r_[hs[-20:],hs,hs[:20]],np.ones(41)/41,'valid').clip(-1,3);q=q-Nt[js][:,None]*((hs-.06)[:,None]*sm(-.1,1.5,np.array([a for a,_ in pro])))[...,None]
for _ in range(2): q=(np.roll(q,1,0)+2*q+np.roll(q,-1,0))/4
H=len(pro);i,j=np.meshgrid(np.arange(M_),np.arange(H-1),indexing='ij');k0=i*H+j;k1=((i+1)%M_)*H+j;Tc=np.concatenate([np.stack([k0,k1,k1+1],-1).reshape(-1,3),np.stack([k0,k1+1,k0+1],-1).reshape(-1,3)]);Pc=q.reshape(-1,3);Nc=normales(Pc,Tc);
if (Nc*np.repeat(nc,H,0))[np.arange(len(Nc))%H==3].sum()<0: Tc=Tc[:,::-1];Nc=-Nc
UVc=np.stack([np.repeat(t,H),np.tile([x[0] for x in pro],M_)],1);tc=nm(np.roll(q,-1,0)-np.roll(q,1,0)).reshape(-1,3)
# ---- tangentes, ciel cuit, export
d1,d2=C2[Te[:,1]]-C2[Te[:,0]],C2[Te[:,2]]-C2[Te[:,0]];a1,a2=UV[Te[:,1]]-UV[Te[:,0]],UV[Te[:,2]]-UV[Te[:,0]];de_=a1[:,0]*a2[:,1]-a2[:,0]*a1[:,1];tg=(d1*a2[:,[1]]-d2*a1[:,[1]])*np.sign(de_)[:,None];TG=np.zeros_like(C2);[np.add.at(TG,Te[:,z],tg) for z in range(3)];TG=nm(TG-N2*(TG*N2).sum(1,keepdims=True)+1e-9)
Pf=np.r_[C2,Pc];Nf=np.r_[N2,Nc];Tf=np.r_[Te,Tc+len(C2)];sc_=decor((C2,Te),(Pc,Tc),(Pt-Nt*(np.clip((enc(Pt)-1.06)*9,0,2)*(Pt[:,1]<-9.5))[:,None],Tt));ao,bn=ciel(sc_,Pf,Nf,96,saut=.04);p=Paquet();p.met('pos',Pf);p.met('nor',Nf);p.met('tan',np.r_[TG,tc]);p.met('uv',np.r_[UV,UVc]);p.met('libre',bn);d1=np.abs(np.abs(p_[:,0])-16.6-.10*(-14-p_[:,1]))+9*(p_[:,1]<-34);d2=np.abs(p_[:,2]+2.6)+9*((np.abs(p_[:,0])>17)|(p_[:,1]<-24))
p.met('cuit',np.stack([ao,np.r_[np.zeros(len(C2)),np.ones(len(Pc))],np.r_[np.minimum(np.minimum(d1,d2),3),np.full(len(Pc),3.)]],1));p.met('ind',Tf,np.uint32);p.ecrit(f'{sortie}/{nom}-maillot');print('maillot',len(Pf),'sommets',len(Tf),'triangles')
from PIL import Image
# maille : colonnes de petites boucles et trous d'aération, tuile de 12 mm
S=512;y,x=(np.mgrid[0:S,0:S]+.5)/S;h=np.zeros((S,S));nx,ny=10,12
for dx,dy in((0,0),(.5,.5)):
    a=(x*nx+dx)%1-.5;b=(y*ny/2+dy)%1-.5;h+=1.*np.exp(-((a/.26)**2+(b/.30)**2)**1.4)
fi=.5+.5*np.cos(2*np.pi*(x*40+.35*np.sin(2*np.pi*y*48)));h=np.clip(h,0,1);z=h*.75+.25*fi*h;gx=(np.roll(z,-1,1)-np.roll(z,1,1))*9;gy=-(np.roll(z,-1,0)-np.roll(z,1,0))*9;q_=np.sqrt(1+gx**2+gy**2);Image.fromarray((np.stack([-gx/q_*.5+.5,-gy/q_*.5+.5,z],-1)*255).clip(0,255).astype(np.uint8)).save(f'{sortie}/maille.png')
