"""Palier léger d'une tête : mêmes formes, dans les plafonds du jeu (220 000 triangles et 12 appels pour la tête, ses poils et son buste).
Peau sur la maille d'origine non subdivisée, poils moins nombreux et plus larges rangés par rapport à cette maille, maillot simplifié,
ombre des cheveux par la peau gonflée à la hauteur de la coupe, cartes de 2048 en ASTC : peau nue par teinte et calque par joueur.
Usage : python leger.py <nom> <plein> <sortie> ; <plein> : sorties de cuit.py, peau.py, poils.py, maillot.py."""
import sys,os,json,subprocess
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import tri,nm
from scipy.spatial import cKDTree
# segments par ruban, élargissement qui compense la pointe effilée, part des poils affichés, et voisins semés sur l'appareil pour un poil livré loin d'un bord
COUPE=dict(cheveux=(2,1.3,1.,2),cheveux2=(1,1.5,1.,2),barbe=(1,2.,1.,0),sourcils=(3,1.15,1.,0),cils=(4,1.1,1.,0))
MAILLOT=20000
class Paquet:
    """tableaux d'entiers (ou de flottants), chacun avec son échelle ; un seul fichier"""
    def __init__(s): s.l={};s.o=b''
    def met(s,nom,a,t,ech=1.):
        a=np.asarray(a)
        if t!='f4': a=np.rint(a/ech);i=np.iinfo(t);assert a.min()>=i.min and a.max()<=i.max,(nom,a.min(),a.max())
        a=np.ascontiguousarray(a.astype(t));s.o+=b'\0'*(-len(s.o)%4);s.l[nom]=[len(s.o),a.size,t,a.shape[-1] if a.ndim>1 else 1,ech];s.o+=a.tobytes()
    def ecrit(s,chemin,**plus):
        open(chemin+'.bin','wb').write(s.o);json.dump(dict(tableaux=s.l,**plus),open(chemin+'.json','w'))
def lit(chemin):
    j=json.load(open(chemin+'.json'));b=open(chemin+'.bin','rb').read();return j,{k:np.frombuffer(b,{'f':'f4','u':'u4','b':'u1'}[t],n,o).reshape(-1,p) for k,(o,n,t,p) in j['tableaux'].items()}
def origine(F):
    """la maille d'avant la subdivision, retrouvée dans la maille subdivisée"""
    def faces(Q):
        nf=int(np.argmax(np.diff(Q[:,2])!=1))+1;a=[Q[i*nf:(i+1)*nf,0] for i in range(3)];d=np.full(nf,-1);r=Q[3*nf:];d[r[:,2]-Q[0,2]]=r[:,0];return np.stack([*a,np.where(d<0,a[2],d)],1)
    Q,QT=faces(F['Q']),faces(F['QT']);return Q,QT,F['M'][:len(Q)]
def tetes(nom,plein):
    F=np.load(f'{nom}-forme.npz');Q,QT,MQ=origine(F);P,V=F['P'],F['V'];T,TV=tri(Q),tri(QT);M=np.concatenate([MQ,MQ[Q[:,2]!=Q[:,3]]])
    j,d=lit(f'{plein}/{nom}-tete')
    # valeurs cuites sur la maille fine, relues aux sommets d'origine
    T2,TV2=tri(F['Q']),tri(F['QT']);M2=np.concatenate([F['M'],F['M'][F['Q'][:,2]!=F['Q'][:,3]]]);u2=np.unique(np.stack([T2.ravel(),TV2.ravel(),np.repeat(M2,3)],1),axis=0)[:,0]
    def relu(k): a=np.zeros((len(P),3));a[u2]=d[k];return a
    cle=np.stack([T.ravel(),TV.ravel(),np.repeat(M,3)],1);u,inv=np.unique(cle,axis=0,return_inverse=True);inv=inv.ravel().reshape(-1,3);i=u[:,0];o=np.argsort(M,kind='stable');inv=inv[o];uv=V[u[:,1]].astype(float)
    n=F['N'][i];e1,e2=P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]];a1,a2=V[TV[:,1]]-V[TV[:,0]],V[TV[:,2]]-V[TV[:,0]];tg=(e1*a2[:,[1]]-e2*a1[:,[1]])*np.sign(a1[:,0]*a2[:,1]-a2[:,0]*a1[:,1])[:,None];TG=np.zeros((len(u),3));iv=np.argsort(o);[np.add.at(TG,inv[iv][:,k],tg) for k in range(3)];TG=nm(TG-n*(TG*n).sum(1,keepdims=True))
    p=P[i].copy();a,b=(7.5,7.) if nom=='a' else (8.3,7.6);e=np.hypot(p[:,0]/a,(p[:,2]+2)/b);p-=n*(np.clip((e-.94)*9,0,2)*(p[:,1]<-9.5))[:,None]
    print('peau',len(inv),'triangles',len(p),'sommets');return F,j,d,p,n,TG,uv,relu('libre')[i],relu('cuit')[i],inv,int((M==0).sum()*3),i
def base_du_cou(p,cuit,plein):
    """la tête a sous le col commun : au-dessus de la ligne du col rien ne bouge ; dessous, sa peau s'évase en un centimètre et demi jusqu'au cou de b, pour lequel le maillot est taillé, et reste dans l'ombre du col"""
    pb=tetes('b',plein)[3];_,m=lit(f'{plein}/b-maillot');h=m['pos'][-5200:].reshape(520,10,3)[:,8];az=lambda q:np.arctan2(q[:,0],q[:,2]+3);o=np.argsort(az(h));y=np.interp(az(p),az(h)[o],h[o,1],period=2*np.pi)
    w=np.clip((y-.35-p[:,1])/1.5,0,1)[:,None];w=w*w*(3-2*w);q=p*(1-w)+pb*w;return q,cuit*np.where([1,0,0],1-.75*w**.5,1)
def grille():
    """devant des globes : points gardés de la grille fine de cuit.py, leurs triangles, et le décalage d'un œil à l'autre"""
    nn,mm=56,96;an=np.r_[np.arange(0,14,2),np.arange(14,24),np.arange(24,57,4)];co=np.arange(0,mm,2);g=(an[:,None]*mm+co).ravel();K=len(co);y,x=np.meshgrid(np.arange(len(an)-1),np.arange(K),indexing='ij');a0=(y*K+x).ravel();b0=(y*K+(x+1)%K).ravel();f=np.concatenate([np.stack([a0,a0+K,b0+K],1),np.stack([a0,b0+K,b0],1)]);return g,f,(nn+1)*mm
def commun(out,d,uv,I,visage,org):
    """ce qui est le même pour toutes les têtes"""
    c=Paquet();c.met('uv',uv,'u2',1/32767);c.met('ind',I,'u2');c.met('sommet',np.diff(org,prepend=0),'u1')
    g,f,_=grille();ne=2*len(g)
    c.met('oeilI',np.r_[f,f+len(g),d['larmeI'].astype(int)+ne],'u2');c.ecrit(f'{out}/commun',visage=visage);print('yeux et larmes',2*len(f)+len(d['larmeI']))
def ecrit_tete(chemin,j,d,p,n,libre,cuit,I,org,h):
    """ce qui change d'un joueur à l'autre ; h : hauteur des cheveux au-dessus de la peau"""
    g,_,G=grille()
    D=np.r_[d['oeilD'][g],d['oeilD'][G+g]];cr=np.r_[d['oeilC'][g],d['oeilC'][G+g]];lp,ln=d['larmeP'],d['larmeN']
    # normales recalculées sur l'appareil ; livrées seulement où la forme les a retouchées (le cou)
    fn=np.cross(p[I[:,1]]-p[I[:,0]],p[I[:,2]]-p[I[:,0]]);ca=np.zeros((len(h),3));[np.add.at(ca,org[I[:,k]],fn) for k in range(3)];ec=(nm(ca[org])*nm(n)).sum(1)<np.cos(np.radians(1.5));w_=np.flatnonzero(ec);print('normales livrées',len(w_))
    t=Paquet();t.met('retI',np.diff(w_,prepend=0),'u2');t.met('retN',n[w_],'i2',1/32767);t.met('pos',p,'i2',.001);t.met('libre',libre,'i1',1/127);t.met('cuit',np.clip(cuit,0,[1,2.55,6])/[1,2.55,6],'u1',1/255);t.met('coupe',h[org],'u1',.01)
    t.met('oeilP',np.r_[D,lp],'i2',.001);t.met('oeilN',np.r_[D,ln],'i1',1/127);t.met('oeilC',np.r_[cr,np.tile([2.,1.],(len(lp),1))],'u1',1/120);t.ecrit(chemin,globes=j['globes'],iris=j['iris'])
SERRE=120000
def serre(po,q,p,n,uv,I,visage):
    """poils d'une tête déjà implantée -> densité et guides, au format de coupes.py"""
    from coupes import guides,reduit8,place
    from outils import raster,porte,comble
    t=cKDTree(q[:,:3]);S=1024;D=[]
    for m,(Ti,k) in enumerate(((I[:visage//3],2),(I[visage//3:],4))):
        w=raster(uv,Ti,S);v=w[0]>=0;d=np.zeros((S,S));d[v]=t.query_ball_point(porte(*w,Ti,p)[v],.13,return_length=True);D.append(comble(d,v))
    plein=np.percentile(np.concatenate([d[d>0] for d in D]),60);D=[reduit8(d/plein,k) for d,k in zip(D,(2,4))];dos=np.zeros(len(p),bool);dos[I[visage//3:]]=True;dens=np.where(dos,place(D[1],uv),place(D[0],uv))
    g=(q[:,3:12].reshape(-1,3,3)-q[:,None,:3])[t.query(p,k=6)[1]].mean(1);guides(po,I,'cheveux',g,dens)
    for m in(0,1): po.met(f'cheveuxD{m}',D[m]/255.,'u1',1/255)
    aire=.5*np.linalg.norm(np.cross(p[I[:,1]]-p[I[:,0]],p[I[:,2]]-p[I[:,0]]),axis=1);return dict(pas=1,large=1.5,par=round(float(SERRE/(aire*dens[I].mean(1)).sum()),1),epais=(.0036,.0052),lg=(.62,.95),jit=.45,lift=0,frise=(0,0),meche=(0,0,0))
def main(nom,plein,out):
    os.makedirs(out,exist_ok=True);r=np.random.default_rng(7);F,j,d,p,n,tg,uv,libre,cuit,I,visage,org=tetes(nom,plein)
    if nom=='a': p,cuit=base_du_cou(p,cuit,plein)
    # ---- poils : racine sur la maille (triangle, poids), points de la courbe dans le repère du triangle
    jp,dp=lit(f'{plein}/{nom}-poils');A,B,C=(p[I[:,k]] for k in range(3));cen=cKDTree((A+B+C)/3);BN=np.cross(n,tg);haut=np.zeros(len(F['P']));nb=np.zeros(len(F['P']));po=Paquet();brins={};total=0
    for k,a in dp.items():
        q=a.reshape(-1,21);pas,large,part,enfants=COUPE[k]
        if k=='cheveux' and np.median(q[:,17])>1:
            # boucles serrées de la tête a, trop fines pour deux segments : elles naissent sur l'appareil en brins droits trois fois plus nombreux, chacun de travers
            brins[k]=serre(po,q,p,n,uv,I,visage);z=((q[:,3:12].reshape(-1,3,3)-q[:,None,:3])*q[:,None,12:15]).sum(-1).max(1);_,s=cKDTree(p).query(q[:,:3]);np.add.at(haut,org[s],z);np.add.at(nb,org[s],1);total+=SERRE;continue
        # au bord de la coupe chaque poil est livré à sa place ; ailleurs un sur trois, les autres naissent dans le même triangle
        t=cKDTree(q[:,:3]);e_=np.array(t.query_ball_point(q[:,:3],.45,return_length=True));e_=(e_>.72*np.median(e_))*enfants;g=r.random(len(q))<np.where(e_>0,part/(1+e_),1);q,e_=q[g],e_[g]
        _,c=cen.query(q[:,:3],k=10);x=q[:,None,:3];a_,b_,c_=A[c],B[c],C[c];v0,v1,v2=b_-a_,c_-a_,x-a_;d00,d01,d11,d20,d21=((s*t_).sum(-1) for s,t_ in((v0,v0),(v0,v1),(v1,v1),(v2,v0),(v2,v1)));de=np.maximum(d00*d11-d01**2,1e-12)
        w1=np.clip((d11*d20-d01*d21)/de,0,1);w2=np.clip((d00*d21-d01*d20)/de,0,1);s=np.maximum(w1+w2,1);w1/=s;w2/=s;pr=a_+v0*w1[...,None]+v1*w2[...,None];z=np.linalg.norm(pr-x,axis=-1).argmin(1);l=np.arange(len(q));f=c[l,z];w1,w2=w1[l,z],w2[l,z];o=np.argsort(f,kind='stable');q,f,w1,w2,e_=q[o],f[o],w1[o],w2[o],e_[o]
        w1,w2=np.rint(w1*200)/200,np.rint(w2*200)/200;W=np.stack([1-w1-w2,w1,w2],1);me=lambda v:(v[I[f]]*W[...,None]).sum(1);R=me(p);N=nm(me(n));t_=me(tg);t_=nm(t_-N*(t_*N).sum(1,keepdims=True));b=np.cross(N,t_);rep=np.stack([t_,b,N],1)
        dans=lambda i:np.einsum('nij,nj->ni',rep,q[:,3*i:3*i+3]-R);ec=.02 if k.startswith('cheveux') else .006
        po.met(k+'F',np.diff(f,prepend=0),'u2');po.met(k+'W',np.stack([w1,w2],1),'u1',1/200)
        po.met(k+'P',np.concatenate([np.clip(dans(i),-127*ec,127*ec) for i in range(4)],1),'i1',ec);po.met(k+'N',q[:,12:15],'i1',1/127);po.met(k+'G',np.stack([q[:,15]/.01,q[:,18],q[:,19],e_/255],1),'u1',1/255)
        nt=int(len(q)+e_.sum());tr=nt*(2*pas-1);total+=tr;brins[k]=dict(pas=pas,n=nt,large=large/part);print(k,len(q),'poils livrés',nt,'affichés',tr,'triangles')
        if k.startswith('cheveux'):
            hz=np.max([dans(i)[:,2] for i in(1,2,3)],0)
            for s in range(3): np.add.at(haut,org[I[f,s]],hz);np.add.at(nb,org[I[f,s]],1)
    print('poils',total,'triangles');po.ecrit(f'{out}/{nom}-poils',brins=brins)
    h=np.where(nb>3,haut/np.maximum(nb,1),0);Tb=I;ar=org[np.concatenate([Tb[:,[0,1]],Tb[:,[1,2]],Tb[:,[2,0]]])];c=np.bincount(ar.ravel(),minlength=len(h))
    for _ in range(3): z=np.bincount(ar[:,0],h[ar[:,1]],len(h))+np.bincount(ar[:,1],h[ar[:,0]],len(h));h=.5*h+.5*z/np.maximum(c,1)
    commun(out,d,uv,I,visage,org);ecrit_tete(f'{out}/{nom}-tete',j,d,p,n,libre,cuit,I,org,h)
    # ---- maillot : moins de triangles, mêmes sommets, donc mêmes plis ; celui de b va à tous les joueurs
    if nom!='b': return
    jm,m=lit(f'{plein}/{nom}-maillot')
    # le col garde ses rangs (un point sur quatre) et sa couture, pour que les côtes ne sautent pas ; le onzième rang est une doublure jusqu'au cou, pour qu'aucun jour ne se voie derrière
    L=len(m['pos'])-5200;c={k_:v[L:].reshape(520,10,-1)[np.r_[0:520:4,0]] for k_,v in m.items() if k_!='ind'};c['uv']=c['uv'].copy();pas_=m['uv'][L+10,0]-m['uv'][L,0];c['uv'][-1,:,0]+=520*pas_
    haut_=c['pos'][:,8];_,q=cKDTree(p).query(haut_+[0,.1,0]);bas=p[q]-n[q]*.2-[0,.15,0];c={k_:np.concatenate([v,v[:,9:]],1) for k_,v in c.items()};c['pos'][:,10]=bas;c['pos'][:,9]=(haut_+bas)/2-[0,.2,0];c['cuit'][:,9,0]*=.45;c['cuit'][:,10,0]=.12;c['nor'][:,9:]=[0,1,0]
    ng=c['pos'].shape[0];i,l=np.meshgrid(np.arange(ng-1),np.arange(10),indexing='ij');a=(i*11+l).ravel();fc=np.concatenate([np.stack([a,a+11,a+12],1),np.stack([a,a+12,a+1],1)]);g=c['pos'].reshape(-1,3);fn=np.cross(g[fc[:,1]]-g[fc[:,0]],g[fc[:,2]]-g[fc[:,0]])
    if (fn*c['nor'].reshape(-1,3)[fc[:,0]]).sum()<0: fc=fc[:,::-1]
    I_=m['ind'].reshape(-1,3);I_=I_[I_.max(1)<L];at=np.concatenate([m['nor'][:L]*.9,np.clip(m['cuit'][:L,2:],0,.5),m['cuit'][:L,:1]*.5],1).astype('f4');ou=f'{out}/{nom}-brut.bin';open(ou,'wb').write(np.array([L,I_.size,at.shape[1],(MAILLOT-len(fc))*3],'u4').tobytes()+m['pos'][:L].tobytes()+at.tobytes()+I_.astype('u4').tobytes())
    print(subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'simplifie.mjs'),ou],capture_output=True,text=True,check=True).stdout.strip());i=np.fromfile(ou+'.ind','u4');os.remove(ou);os.remove(ou+'.ind');s,i=np.unique(i,return_inverse=True);i=np.r_[i.reshape(-1,3),fc+len(s)];m={k_:np.r_[m[k_][s],c[k_].reshape(-1,c[k_].shape[-1])] for k_ in c}
    k=Paquet();k.met('pos',m['pos'],'i2',.004);k.met('nor',m['nor'],'i1',1/127);k.met('tan',m['tan'],'i1',1/127);k.met('uv',m['uv'],'i2',.005);k.met('libre',m['libre'],'i1',1/127);k.met('cuit',np.clip(m['cuit'],0,[1,1,3])/[1,1,3],'u1',1/255);k.met('ind',i,'u2');k.ecrit(out+'/maillot');print('maillot',len(i),'triangles',len(m['pos']),'sommets')
if __name__=='__main__': main(*sys.argv[1:4])
