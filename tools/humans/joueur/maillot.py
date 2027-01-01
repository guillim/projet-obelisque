"""Maillot de match d'un joueur (T1402) : manches longues, col rond en côte, sans écusson ni marque. Le tissu est taillé autour d'un torse athlétique MakeHuman (CC0), puis tombe vraiment (simulation de drap de Blender).
Usage : MPFB_DATA=<données mpfb2> python maillot.py <nom> <sortie> ; écrit <sortie>/<nom>-maillot.bin et maille.png (tuile de 12 mm)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
from cuit import Paquet,ciel,decor
from corps import charge
from scipy.spatial import cKDTree
import bpy
nom,sortie=sys.argv[1:3];F=np.load(f'{nom}-forme.npz');Pt,Nt,Tt=F['P'],F['N'],tri(F['Q'])
V,Q,QT,VT,J=charge('african' if nom=='a' else 'caucasian',.42);u=np.unique(Q);ren=np.full(len(V),-1);ren[u]=np.arange(len(u));V=V[u];Q=ren[Q]
# bras le long du corps : rotation lisse autour de l'épaule
for s,c in((1,'l'),(-1,'r')):
    e=J(f'joint-{c}-shoulder');m=J(f'joint-{c}-hand');d=m-e;a0=np.arctan2(d[1],abs(d[0]));a=(-np.radians(73)-a0)*s;x=V[:,0]*s;ex=e[0]*s;w=sm(ex-3.5,ex+5.5,x-.25*(V[:,1]-e[1]))*(V[:,1]>-95);r=V-e;ca,sa=np.cos(a*w),np.sin(a*w);V[:,0]=e[0]+r[:,0]*ca-r[:,1]*sa;V[:,1]=e[1]+r[:,0]*sa+r[:,1]*ca
# le torse se cale sur le cou de la tête
bas=lambda P,y:P[(np.abs(P[:,1]-y)<1.2)&(np.abs(P[:,0])<9)];cy=float(F['globes'][:,1].mean());V=V+[0,cy,0];a,b=bas(Pt,-9),bas(V,-9);V[:,2]+=(a[:,2].max()+a[:,2].min()-b[:,2].max()-b[:,2].min())/2;V[:,1]-=.6
T=tri(Q);N=normales(V,T);print('largeur d\'épaules',np.ptp(V[(V[:,1]<-16)&(V[:,1]>-24),0]).round(1),'buste ICT',np.ptp(Pt[:,0]).round(1),'bras bas',V[np.abs(V[:,0])>20,1].min().round(1))
# patron : torse et bras, encolure ovale penchée vers l'avant
c=V[Q].mean(1);enc=lambda p:np.hypot(p[:,0]/8.3,(p[:,2]+2.)/7.6)
garde=(c[:,1]>-82)&(c[:,1]<-10)&(np.hypot(c[:,0],c[:,2]+2)>6)&~((enc(c)<1.)&(c[:,1]>-22))&(np.hypot(c[:,0],c[:,2])<60);main=np.abs(c[:,0])>12;po=J('joint-l-hand');garde&=~(main&(c[:,1]<-70))
S,Q1=catmull(Q[garde],len(V));A=S@V;S2,Q2=catmull(Q1,len(A));A=S2@A;
def doux(A,Q,n,bord_=None):
    """lissage de maille ; les bords restent en place"""
    e,_=quads(Q,len(A));e=np.unique(np.sort(e,1),axis=0);d=np.maximum(np.bincount(e.ravel(),minlength=len(A)),1)[:,None]
    for _ in range(n): o=np.zeros_like(A);np.add.at(o,e[:,0],A[e[:,1]]);np.add.at(o,e[:,1],A[e[:,0]]);B=A*.5+o/d*.5;A=B if bord_ is None else np.where(bord_[:,None],A,B)
    return A
uu=np.unique(Q2);ren=np.full(len(A),-1);ren[uu]=np.arange(len(uu));A=A[uu];Q2=ren[Q2];
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
e=np.concatenate([Q2[:,[0,1]],Q2[:,[1,2]],Q2[:,[2,3]]]);_,co=connected_components(coo_matrix((np.ones(len(e)),e.T),(len(A),)*2));Q2=Q2[co[Q2[:,0]]==np.bincount(co).argmax()];uu=np.unique(Q2);ren=np.full(len(A),-1);ren[uu]=np.arange(len(uu));A=A[uu];Q2=ren[Q2];T2=tri(Q2);A=doux(A,Q2,60);NA=normales(A,T2)
ampl=.75+.9*sm(-24,-40,A[:,1])+.35*(np.abs(A[:,0])>16);A=A+NA*ampl[:,None]
ar=cKDTree(Pt)
S0,Q0=catmull(Q,len(V));V0=S0@V;N0_=normales(V0,tri(Q0));arV=cKDTree(V0)
def hors(A,marge):
    _,j=arV.query(A,k=4);d=((A[:,None]-V0[j])*N0_[j]).sum(-1);z=d.argmin(1);A=A+N0_[np.take_along_axis(j,z[:,None],1)[:,0]]*np.clip(marge-d.min(1),0,3)[:,None]
    _,j=ar.query(A,k=6);d=((A[:,None]-Pt[j])*Nt[j]).sum(-1);k=d.min(1);i=np.take_along_axis(j,d.argmin(1)[:,None],1)[:,0];pr=np.linalg.norm(A-Pt[i],axis=1)<4;return A+Nt[i]*(np.maximum(marge-k,0)*pr)[:,None]
A=hors(A,.45)
for _ in range(3): A=hors(doux(A,Q2,3),.45)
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
# l'encolure devient une courbe lisse : six harmoniques de l'angle autour du cou
an_=np.arctan2(A[L][:,0],A[L][:,2]+1.2);BF=lambda a:np.column_stack([np.ones_like(a)]+[f(k*a) for k in(1,2,3) for f in(np.cos,np.sin)]);co_=np.linalg.lstsq(BF(an_),A[L],rcond=None)[0];courbe=BF(np.linspace(-np.pi,np.pi,720,endpoint=False))@co_
dc,jc=cKDTree(courbe).query(A);dl=cKDTree(A[L]).query(A)[0];dep=np.zeros_like(A);_,jl=cKDTree(A[L]).query(A);dep=(courbe[jc[L]]-A[L])[jl]*np.exp(-(dl/2.)**2)[:,None];A=A+dep
# ---- chute du tissu
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;E=.1
def objet(n,P,F_):
    m=bpy.data.meshes.new(n);m.from_pydata((P*E)[:,[0,2,1]]*[1,-1,1],[],[list(dict.fromkeys(map(int,f))) for f in F_]);o=bpy.data.objects.new(n,m);sc.collection.objects.link(o);return o
cm=V[Q].mean(1);fq=(cm[:,1]>-90)&~((np.abs(cm[:,0])>12)&(cm[:,1]<-58))&~((cm[:,1]>-11)&(np.abs(cm[:,0])<9));
for n,P,F_,k in(('corps',V,Q[fq],.25),('buste',Pt[:],Tt[(Pt[Tt].mean(1)[:,1]<-8)],.25)):
    o=objet(n,P,F_);o.modifiers.new('c','COLLISION');o.collision.thickness_outer=k*E;o.collision.cloth_friction=18
d=objet('drap',A,Q2);g=d.vertex_groups.new(name='col');pr=cKDTree(A[L]).query(A)[0]
for i in np.where(pr<1.5)[0]: g.add([int(i)],float(max(0,1-pr[i]/1.5)),'REPLACE')
m=d.modifiers.new('drap','CLOTH');s=m.settings;s.quality=5;s.mass=.18;s.tension_stiffness=14;s.compression_stiffness=14;s.shear_stiffness=6;s.bending_stiffness=.05;s.tension_damping=s.compression_damping=6;s.air_damping=3;s.vertex_group_mass='col';s.pin_stiffness=8;s.shrink_min=-.05;k=m.collision_settings;k.distance_min=.02;k.use_self_collision=False
n_=45;m.point_cache.frame_start=1;m.point_cache.frame_end=n_;sc.frame_end=n_
for f in range(1,n_+1): sc.frame_set(f)
ev=d.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();B=np.zeros(len(ev.vertices)*3);ev.vertices.foreach_get('co',B);B=B.reshape(-1,3)*[1,-1,1];B=B[:,[0,2,1]]/E;print('chute : déplacement moyen',np.linalg.norm(B-A,axis=1).mean().round(2),'max',np.linalg.norm(B-A,axis=1).max().round(2));vb=np.zeros(len(B),bool);vb[L]=True;mv=np.linalg.norm(B-A,axis=1)>14;B[mv]=A[mv];B=hors(doux(B,Q2,4,vb),.22);Q3,C,R0=Q2,B,A;T3=tri(Q3);NC=normales(C,T3)
# carte en centimètres : devant et dos séparés par la couture d'épaule
N0=normales(R0,T3);av=(C[Q3][...,2].mean(1)*0+N0[Q3].mean(1)[:,2])>0;sg=np.where(av,1.,-1.);dup=np.concatenate([Q3[av].ravel(),Q3[~av].ravel()+len(C)]);ui,inv=np.unique(dup,return_inverse=True);Qe=np.concatenate([inv.ravel()[:av.sum()*4].reshape(-1,4),inv.ravel()[av.sum()*4:].reshape(-1,4)]);o=ui%len(C);f=np.where(ui<len(C),1.,-1.);p=R0[o];bx=sm(15,19,np.abs(p[:,0]));UV=np.stack([p[:,0]*f-.8*bx*np.sign(p[:,0])*p[:,2],p[:,1]-.8*(1-bx)*f*p[:,2]],1)
C2,N2,Te=C[o],NC[o],tri(Qe);NC2=N2
# ---- col : bande de côtes cousue sur l'encolure, qui épouse le cou
an_=np.arctan2(B[L][:,0],B[L][:,2]+1.2);l=BF(np.linspace(-np.pi,np.pi,400,endpoint=False))@np.linalg.lstsq(BF(an_),B[L],rcond=None)[0];long=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[l,l[:1]],axis=0),axis=1))];M_=520;t=np.linspace(0,long[-1],M_,endpoint=False);l=np.stack([np.interp(t,long,np.r_[l[:,i],l[0,i]]) for i in range(3)],1)
ce=l.mean(0);de=nm(np.c_[(ce-l)[:,0],np.zeros(M_),(ce-l)[:,2]]);_,j=ar.query(l);nc=nm(-de+[0,.9,0]);mont=nm(de*.80+[0,.62,0]);pro=[(-.75,.05),(-.6,.24),(.15,.20),(.9,.17),(1.55,.15),(1.72,.10),(1.76,.0),(1.70,-.08),(1.4,-.10),(.7,-.10)];an=[]
for a,b in pro: q=l+mont*a+nc*b;an.append(q)
q=np.stack(an,1);q[:,:7]=hors(q[:,:7].reshape(-1,3),.16).reshape(M_,7,3);q[:,7:]=hors(q[:,7:].reshape(-1,3),.05).reshape(M_,-1,3)
for _ in range(2): q=(np.roll(q,1,0)+2*q+np.roll(q,-1,0))/4
H=len(pro);i,j=np.meshgrid(np.arange(M_),np.arange(H-1),indexing='ij');k0=i*H+j;k1=((i+1)%M_)*H+j;Tc=np.concatenate([np.stack([k0,k1,k1+1],-1).reshape(-1,3),np.stack([k0,k1+1,k0+1],-1).reshape(-1,3)]);Pc=q.reshape(-1,3);Nc=normales(Pc,Tc);
if (Nc*np.repeat(nc,H,0))[np.arange(len(Nc))%H==3].sum()<0: Tc=Tc[:,::-1];Nc=-Nc
UVc=np.stack([np.repeat(np.round(t/long[-1]*long[-1]/.2197)*0+t,H),np.tile([x[0] for x in pro],M_)],1);tc=nm(np.roll(q,-1,0)-np.roll(q,1,0)).reshape(-1,3)
# ---- tangentes, ciel cuit, export
d1,d2=C2[Te[:,1]]-C2[Te[:,0]],C2[Te[:,2]]-C2[Te[:,0]];a1,a2=UV[Te[:,1]]-UV[Te[:,0]],UV[Te[:,2]]-UV[Te[:,0]];de_=a1[:,0]*a2[:,1]-a2[:,0]*a1[:,1];tg=(d1*a2[:,[1]]-d2*a1[:,[1]])*np.sign(de_)[:,None];TG=np.zeros_like(C2);[np.add.at(TG,Te[:,z],tg) for z in range(3)];TG=nm(TG-N2*(TG*N2).sum(1,keepdims=True)+1e-9)
Pf=np.r_[C2,Pc];Nf=np.r_[N2,Nc];Tf=np.r_[Te,Tc+len(C2)];sc_=decor((C2,Te),(Pc,Tc),(Pt,Tt));ao,bn=ciel(sc_,Pf,Nf,96,saut=.04);p=Paquet();p.met('pos',Pf);p.met('nor',Nf);p.met('tan',np.r_[TG,tc]);p.met('uv',np.r_[UV,UVc]);p.met('libre',bn);p.met('cuit',np.stack([ao,np.r_[np.zeros(len(C2)),np.ones(len(Pc))],np.zeros(len(Pf))],1));p.met('ind',Tf,np.uint32);p.ecrit(f'{sortie}/{nom}-maillot');print('maillot',len(Pf),'sommets',len(Tf),'triangles')
from PIL import Image
# maille : colonnes de petites boucles et trous d'aération, tuile de 12 mm
S=512;y,x=(np.mgrid[0:S,0:S]+.5)/S;h=np.zeros((S,S));nx,ny=10,12
for dx,dy in((0,0),(.5,.5)):
    a=(x*nx+dx)%1-.5;b=(y*ny/2+dy)%1-.5;h+=1.*np.exp(-((a/.26)**2+(b/.30)**2)**1.4)
fi=.5+.5*np.cos(2*np.pi*(x*40+.35*np.sin(2*np.pi*y*48)));h=np.clip(h,0,1);z=h*.75+.25*fi*h;gx=(np.roll(z,-1,1)-np.roll(z,1,1))*9;gy=-(np.roll(z,-1,0)-np.roll(z,1,0))*9;q_=np.sqrt(1+gx**2+gy**2);Image.fromarray((np.stack([-gx/q_*.5+.5,-gy/q_*.5+.5,z],-1)*255).clip(0,255).astype(np.uint8)).save(f'{sortie}/maille.png')
