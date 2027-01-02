"""Éclairage cuit et export d'une tête de joueur (T1402) : creux, direction moyenne du ciel, courbure, épaisseur ; film de larme et cils ICT.
Usage : ICT=<copie> python cuit.py <nom> <sortie> ; lit <nom>-forme.npz ; écrit <sortie>/<nom>-tete.bin et .json (liste des tableaux)."""
import os,sys,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
from joueurs import REGARD
import regard
class Paquet:
    """tableaux mis bout à bout dans un seul fichier, décrits par un petit JSON"""
    def __init__(s): s.l={};s.o=b''
    def met(s,nom,a,t=np.float32):
        a=np.ascontiguousarray(np.asarray(a),dtype=t);s.o+=b'\0'*(-len(s.o)%4);s.l[nom]=[len(s.o),a.size,{'f':'f','u':'u','B':'b'}[a.dtype.char if a.dtype.char in 'fB' else 'u'],a.shape[-1] if a.ndim>1 else 1];s.o+=a.tobytes()
    def ecrit(s,chemin,**plus):
        open(chemin+'.bin','wb').write(s.o);json.dump(dict(tableaux=s.l,**plus),open(chemin+'.json','w'));print(chemin,len(s.o)//1024,'Ko')
def decor(*mailles):
    from embreex.rtcore_scene import EmbreeScene as Scene
    from embreex.mesh_construction import TriangleMesh
    s=Scene();[TriangleMesh(s,P[T].astype(np.float32)) for P,T in mailles];return s
def hemisphere(n,g=1):
    r=np.random.default_rng(g);i=np.arange(n)+.5;a=np.pi*(1+5**.5)*i;s=np.sqrt(i/n);return np.stack([s*np.cos(a),s*np.sin(a),np.sqrt(1-s*s)],1)
def ciel(s,P,N,n=192,lmax=1e9,saut=.02):
    """part de ciel libre (pondérée par le cosinus) et direction moyenne libre"""
    a=np.where(np.abs(N[:,[1]])<.9,[[0,1.,0]],[[1.,0,0]]);t=nm(np.cross(a,N));b=np.cross(N,t);ao=np.zeros(len(P));bn=np.zeros_like(P);r=np.random.default_rng(3);ph=r.uniform(0,6.28,len(P));c,q=np.cos(ph)[:,None],np.sin(ph)[:,None];t,b=t*c+b*q,b*c-t*q;o=(P+N*saut).astype(np.float32)
    for h in hemisphere(n):
        d=t*h[0]+b*h[1]+N*h[2];z=s.run(o,d.astype(np.float32),query='DISTANCE');l=z>=lmax*.999 if lmax<1e8 else z>1e8;ao+=l;bn+=d*l[:,None]
    return ao/n,nm(bn+N*1e-3)
def ict(mat):
    """faces d'un matériau ICT"""
    o=[];m=''
    for l in open(os.path.join(os.environ['ICT'],'FaceXModel/generic_neutral_mesh.obj')):
        if l.startswith('usemtl'): m=l.split()[1]
        elif l.startswith('f ') and m==mat:
            a=[int(t.split('/')[0])-1 for t in l.split()[1:]];o+=[[a[0],a[i],a[i+1]] for i in range(1,len(a)-1)]
    return np.array(o)
if __name__=='__main__':
    nom,sortie=sys.argv[1:3];F=np.load(f'{nom}-forme.npz');P,N=F['P'],F['N'];T,TV=tri(F['Q']),tri(F['QT']);M=np.concatenate([F['M'],F['M'][F['Q'][:,2]!=F['Q'][:,3]]]);V=F['V']
    import trimesh
    G=F['globes'];B=[trimesh.creation.icosphere(4,g[3]-.01) for g in G];yeux=[(b.vertices+g[:3],b.faces) for b,g in zip(B,G)];s=decor((P,T),*yeux)
    ao,bn=ciel(s,P,N);e=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0)
    def lisse(a,k):
        a=np.asarray(a,float);c=np.maximum(np.bincount(e.ravel(),minlength=len(P)),1).reshape(-1,*([1]*(a.ndim-1)))
        for _ in range(k): o=np.zeros_like(a);np.add.at(o,e[:,0],a[e[:,1]]);np.add.at(o,e[:,1],a[e[:,0]]);a=a*.4+o/c*.6
        return a
    dn=(N[e[:,0]]-N[e[:,1]]);dp=P[e[:,0]]-P[e[:,1]];k=(dn*dp).sum(1)/np.maximum((dp*dp).sum(1),1e-4);K=np.zeros(len(P));np.add.at(K,e[:,0],k);np.add.at(K,e[:,1],k);K=lisse(np.abs(lisse(K/np.maximum(np.bincount(e.ravel(),minlength=len(P)),1),3)),6)
    ep=np.zeros(len(P));a=np.where(np.abs(N[:,[1]])<.9,[[0,1.,0]],[[1.,0,0]]);t=nm(np.cross(a,N));b=np.cross(N,t);o=(P-N*.01).astype(np.float32);H=hemisphere(64);H=H[H[:,2]>.7]
    for h in H: z=s.run(o,(-(t*h[0]+b*h[1]+N*h[2])).astype(np.float32),query='DISTANCE');ep+=np.minimum(z,6)
    ep=lisse(ep/len(H),3);ao=lisse(ao,1)
    print(nom,'creux',ao.mean().round(3),'courbure 1/cm',np.percentile(K,[10,50,90,98]).round(3),'épaisseur',np.percentile(ep,[2,20,50]).round(2))
    # tangente : dP/du sur les triangles, par coin de carte
    cle=np.stack([T.ravel(),TV.ravel(),np.repeat(M,3)],1);u,inv=np.unique(cle,axis=0,return_inverse=True);inv=inv.ravel().reshape(-1,3)
    d1,d2=P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]];a1,a2=V[TV[:,1]]-V[TV[:,0]],V[TV[:,2]]-V[TV[:,0]];det=a1[:,0]*a2[:,1]-a2[:,0]*a1[:,1];tg=(d1*a2[:,[1]]-d2*a1[:,[1]])*np.sign(det)[:,None];TG=np.zeros((len(u),3));[np.add.at(TG,inv[:,j],tg) for j in range(3)];n=N[u[:,0]];TG=nm(TG-n*(TG*n).sum(1,keepdims=True))
    p=Paquet();i=u[:,0];p.met('pos',P[i]);p.met('nor',n);p.met('tan',TG);p.met('uv',V[u[:,1]]);p.met('libre',bn[i]);p.met('cuit',np.stack([ao[i],K[i],ep[i]],1))
    o=np.argsort(M,kind='stable');p.met('ind',inv[o],np.uint32)
    L=F['brut'];t=np.load('topo.npz');iris=[]
    for m,g in(('M_IrisLeft',0),('M_IrisRight',1)): q=L[np.unique(ict(m))];c=q.mean(0);iris.append([*c,np.linalg.norm(q-c,axis=1).max()]);print(m,'centre',c.round(2),'rayon',iris[-1][3].round(3),'avancée',(q[:,2].max()-G[g][2]).round(3),G[g][3].round(3))
    for m,n in(('M_LacrimalFluid','larme'),('M_EyeOcclusion','voile'),('M_EyeLashes','cils')):
        f=ict(m);w,iv=np.unique(f,return_inverse=True);f=iv.reshape(-1,3);q=L[w];p.met(n+'P',q);p.met(n+'N',normales(q,f));p.met(n+'I',f,np.uint32);np.savez(f'{nom}-{n}.npz',P=q,T=f);print(n,len(q),len(f),q.min(0).round(2),q.max(0).round(2))
    # devant des globes : grille polaire, creux des paupières cuits
    n,mm=56,96;i,j=np.meshgrid(np.arange(n+1)/n,np.arange(mm)/mm*2*np.pi,indexing='ij');h=i*1.35;D=np.stack([np.sin(h)*np.cos(j),np.sin(h)*np.sin(j),np.cos(h)],-1).reshape(-1,3);k=np.arange(n*mm);a=k;b=k//mm*mm+(k+1)%mm;f=np.concatenate([np.stack([a,a+mm,b+mm],1),np.stack([a,b+mm,b],1)])
    st=decor((P,T));dd,ct,ff=[],[],[]
    for q,g in enumerate(G): ao_,_=ciel(st,g[:3]+D*(g[3]+.03),D,128,3.5,.01);ao_=regard.ombre(D,q,F,REGARD[int(nom[1:])]) if 'regard' in F else ao_;dd.append(D);ct.append(np.stack([np.full(len(D),q),ao_],1));ff.append(f+q*len(D))
    p.met('oeilD',np.concatenate(dd));p.met('oeilC',np.concatenate(ct));p.met('oeilI',np.concatenate(ff),np.uint32)
    p.ecrit(f'{sortie}/{nom}-tete',globes=G.tolist(),iris=np.array(iris).tolist(),visage=int((M==0).sum()*3),total=int(len(M)*3))
