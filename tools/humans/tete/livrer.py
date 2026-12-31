"""Range une tête dans les fichiers du paquet : <sortie>/<version>-<m>-tete.txt (formes et brins, deflate brut en base64) et
<version>-<m>-tete-{c,n}.ktx2.txt (deux cartes ASTC), lus par client/src/personnages/tete-fichier.ts. Même entrée, mêmes octets.

Tout est dans le repère de repos du corps du jeu (mètres, x devant, y en haut) : le nuanceur ne sait rien du visage de base.
Usage, dans le dossier de travail : python livrer.py h1 <dossier de sortie> [clé=valeur ...] ; les clés sont celles de REGLAGES.
"""
import sys,os,json,zlib,base64,subprocess,numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as flou, distance_transform_edt as EDT, grey_closing as ferme
from PIL import Image
import trimesh
ICI=os.path.dirname(os.path.abspath(__file__)); CLIENT=os.environ.get('CLIENT',os.path.join(ICI,'../../../client'))
VERSION='v1'
# triangles des trois niveaux (peau, bouche, coque des cheveux), brins livrés, points par brin (de près, à la caméra de jeu), côté des cartes et blocs ASTC
REGLAGES=dict(peau=2400,peau1=1300,peau2=420,bouche=440,coque=1000,coque1=900,coque2=260,cheveux=1300,barbe=700,sourcils=120,pts=5,ptsb=3,effile=26,carte=512,carten=512,bloc=6,blocn=6)
# place de chaque corps : centre des yeux au repos (x, y), en mètres, mesuré sur le corps du paquet
YEUX={'h1':(0.0944,1.686)}
OS=dict(tete=5,cou=4,dos=3)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
nm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
de=lambda s,t:np.frombuffer(base64.b64decode(s),t)
lin=lambda v:np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
srgb=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)

class Fichier:
    """Tableaux rangés composante par composante, octets hauts et bas séparés : se compresse mieux. Le tableau `t` de l'en-tête dit comment relire."""
    def __init__(s): s.t=[];s.b=[]
    def met(s,nom,a,typ,delta=False):
        a=np.asarray(a);a=a.reshape(len(a),-1);n,c=a.shape
        if delta: a=np.diff(a.astype(np.int64),axis=0,prepend=0)
        q=a.T.astype('<'+typ).ravel().view('u1')
        if typ[1]!='1': q=q.reshape(-1,int(typ[1])).T
        s.t.append([nom,typ,n,c,int(delta)]);s.b.append(q.tobytes())
    def ecrit(s,f,entete):
        h=json.dumps(dict(entete,t=s.t),separators=(',',':')).encode();brut=len(h).to_bytes(4,'little')+h+b''.join(s.b)
        k=zlib.compressobj(9,zlib.DEFLATED,-15,9);z=k.compress(brut)+k.flush();txt=f'{len(brut)}:'+base64.b64encode(z).decode();open(f,'w').write(txt);return len(brut),len(txt)

def allege(pos,idx,attr,poids,cibles,bords):
    f,g=os.path.abspath('_a.json'),os.path.abspath('_b.json')
    json.dump(dict(pos=pos.ravel().round(6).tolist(),idx=idx.ravel().tolist(),attr=attr.ravel().round(5).tolist(),poids=poids,cibles=cibles,bords=bords),open(f,'w'))
    subprocess.run(['node',os.path.join(ICI,'alleger.mjs'),f,g],cwd=CLIENT,check=True);r=json.load(open(g));print('triangles',len(idx),'->',[len(i)//3 for i in r['idx']],'err',np.round(r['err'],4));return [np.array(i).reshape(-1,3) for i in r['idx']]
def corps(m):
    d=zlib.decompress(base64.b64decode(open(f'{CLIENT}/public/tex/p2-{m}-geo.txt').read()),-15);nj=int.from_bytes(d[:4],'little');t=json.loads(d[4:4+nj]);n=t['sommets'];o=[4+nj]
    def pr(ty,k,c): o[0]+=(-o[0])%4;a=np.frombuffer(d,ty,k*c,o[0]).reshape(k,c);o[0]+=a.nbytes;return a
    qp=pr('<u2',n,3);pr('<u2',n,2);pr('i1',n,4);bi=pr('u1',n,4);bw=pr('u1',n,4);return np.array(t['p0'])+qp*np.array(t['ps']),bi,bw/255.
def reech(A,k):
    n,m=A.shape[:2];t=np.linspace(0,m-1,k);i=np.minimum(t.astype(int),m-2);f=(t-i).reshape(1,k,*[1]*(A.ndim-2));return A[:,i]*(1-f)+A[:,i+1]*f

def cache_soleil(p,no,part,T):
    """Ombre que la tête se fait à elle-même : par sommet, une régression logistique (a + b.l) de « le soleil venu de l passe » sur 240 directions. Quatre octets, juste pour un relief qui
    cache d'un côté (nez, arcade, mèche, menton), et sans carte d'ombre. Un œil n'a qu'une valeur, prise devant lui : il tourne sous des paupières fixes."""
    k=np.arange(240)+.5;y=1-2*k/240;f=k*np.pi*(1+5**.5);r=np.sqrt(1-y*y);D=np.stack([r*np.cos(f),y,r*np.sin(f)],-1)
    M=trimesh.Trimesh(p,T[~(part[T]==2).any(1)],process=False);N=len(p);no=no.copy();o=p+no*.12;yeux=[(part==2)&(p[:,0]*c>0) for c in(1,-1)]
    for e in yeux:
        av=e&(p[:,2]>p[e][:,2].max()-.05);o[e]=p[av].mean(0)+[0,0,.25];no[e]=[0,0,1.]
    c=no@D.T;V=np.zeros((N,240));I,J=np.nonzero(c>.03);V[I,J]=~M.ray.intersects_any(o[I],D[J]);W=np.clip(c,0,1)*(c>.03)+1e-6;X=np.c_[np.ones(240),D];Y=V*.96+.02;w=np.zeros((N,4))
    w[:,0]=1.
    for _ in range(14):
        P_=1/(1+np.exp(-np.clip(w@X.T,-30,30)));g=((P_-Y)*W)@X+.15*w;H=np.einsum('ni,ij,ik->njk',W*P_*(1-P_),X,X)+.15*np.eye(4);w=w-np.clip(np.linalg.solve(H,g[...,None])[...,0],-3,3)
    P_=1/(1+np.exp(-w@X.T));print('ombre propre : écart moyen',round(float((np.abs(P_-V)*W).sum()/W.sum()),3));return np.clip(w,-12,12)

def repere(TM=2.35,bord=lambda ph:1.):
    """Carte polaire de la coque, vue du centre du crâne ; `bord` : où elle s'arrête dans chaque direction (part de TM)."""
    cen=np.array([0,4.5,-.6]);axe=nm(np.array([0,.88,-.475]));ex=np.array([1.,0,0]);ez=np.cross(ex,axe)
    def pol(p): d=p-cen;r=np.linalg.norm(d,axis=-1);u=d/r[...,None];th=np.arccos(np.clip(u@axe,-1,1));ph=np.arctan2(u@ez,u@ex);k=th/TM/bord(ph);return np.stack([k*np.cos(ph),k*np.sin(ph)],-1)*.5+.5,r
    def dirs(uv): q=uv*2-1;k=np.linalg.norm(q,axis=-1);ph=np.arctan2(q[...,1],q[...,0]);th=k*TM*bord(ph);return np.cos(th)[...,None]*axe+np.sin(th)[...,None]*(np.cos(ph)[...,None]*ex+np.sin(ph)[...,None]*ez)
    dirs.ouvre=lambda ph:TM*bord(ph);return pol,dirs,cen
def champ_coque(K,peau,T,pol,dirs,cen,trou=0,seuil=(45,110)):
    """`trou` : largeur (cases) des vides refermés entre deux mèches (une raie, un épi) ; `seuil` : de combien de brins à combien une case devient pleine."""
    C=K['C'];ouv=dirs.ouvre
    # ---- coque des cheveux : la surface moyenne du dessus des brins, vue depuis le centre du crâne ; là où les brins manquent elle rentre sous la peau
    N=128;S8=reech(C,41).reshape(-1,3);uv,r=pol(S8);ij=np.clip((uv*N).astype(int),0,N-1);cel=ij[:,1]*N+ij[:,0];od=np.lexsort((r,cel));cs,rs=cel[od],r[od];deb=np.searchsorted(cs,np.arange(N*N));fin=np.searchsorted(cs,np.arange(N*N),'right');nb=(fin-deb).astype(float)
    ray=np.where(nb>0,rs[np.clip((deb+(fin-deb)*.80).astype(int),0,len(rs)-1)],0.);yy,xx=np.mgrid[0:N,0:N];uvg=np.stack([(xx+.5)/N,(yy+.5)/N],-1);k=np.linalg.norm(uvg*2-1,axis=-1);o_=ouv(np.arctan2(uvg[...,1]*2-1,uvg[...,0]*2-1));sol=np.sinc(np.clip(k*o_,0,3)/np.pi)*(o_/2.35)**2   # angle solide d'une case
    w=np.minimum(nb,60).reshape(N,N);sg=1.1;Rm=flou(ray.reshape(N,N)*w,sg)/np.maximum(flou(w,sg),1e-6);couv=flou(nb.reshape(N,N),1.)/np.maximum(sol,.12)
    peau3=trimesh.Trimesh(peau,T,process=False);D=dirs(uvg).reshape(-1,3);hit=peau3.ray.intersects_location(np.tile(cen,(N*N,1)),D,multiple_hits=True);Rp=np.zeros(N*N);np.maximum.at(Rp,hit[1],np.linalg.norm(hit[0]-cen,axis=1));Rp=Rp.reshape(N,N)
    # l'oreille n'est pas le crâne : le rayon de la peau est limité à sa version lissée
    Rl=flou(np.where(Rp>0,Rp,9.),4);ore=flou((Rp>Rl+.45).astype(float),.8);Rp=np.where(Rp>0,np.minimum(Rp,Rl+.25),0);dens=sm(*seuil,couv);dens=np.maximum(dens,ferme(dens,7)*.95)
    if trou:   # un disque, et seulement sur le crâne : le front et la nuque gardent leur ligne
        a=np.pad(dens,trou);x=np.arange(-trou//2,trou//2+1);e=np.add.outer(x*x,x*x)<=trou*trou/4;dens=np.maximum(dens,flou(np.where((cen+D*Rp.reshape(-1,1))[:,1].reshape(N,N)>7,ferme(a,footprint=e)[trou:-trou,trou:-trou],0),1.)*.95)
    # son bord recule d'une case et s'arrondit : ce sont des brins qui finissent la coupe, pas un pli de la coque
    dens=flou(dens*(EDT(dens>.4)>1.1),1.4)*(1-np.clip(ore*2,0,1));bo_=EDT(dens>.4);Rc=np.where(couv>8,Rm-.10,0);Rc=np.maximum(Rc,Rp+.06);Rc=Rc*dens+(Rp-.5)*(1-dens);Rc=np.where(k<=1,Rc,0)
    return dict(N=N,Rc=Rc,Rp=Rp,dens=dens,bo_=bo_,D=D,k=k,uvg=uvg)
def matiere_coque(K,q_,pol,R):
    C,occ=K['C'],K['occ'];N,Rc,Rp,D=(q_[k_] for k_ in('N','Rc','Rp','D'))
    # ---- matière de la coque : les brins du dessus, couchés dans la carte (ton, creux, relief ; sens de la fibre dans la carte de normales)
    M=512;rng=np.random.default_rng(5);rj=np.random.default_rng(3).random(1100)[K['Cj']];r1=.72*rj+.28*rng.random(len(C));Q=reech(C,61);oq=reech(occ[...,None],61)[...,0];uv,r=pol(Q);du=np.gradient(uv,axis=1);t_=np.broadcast_to(np.linspace(0,1,61),r.shape)
    px=np.clip((uv*M).astype(int),0,M-1);Rg=np.asarray(Image.fromarray(Rc.astype(np.float32)).resize((M,M),Image.BICUBIC));ht=r-Rg[px[...,1],px[...,0]];ton=np.clip(.27+sm(0,.95,t_)*.08+(.55*r1[:,None]+.45*rng.random((len(C),1))-.5)*.85,0,1)   # moins clair à la pointe qu'un brin : une coupe courte montrerait des écailles
    buf=np.zeros((M,M,5),np.float32);zb=np.full((M,M),-9.,np.float32);lar=[(0,0),(1,0),(0,1)]
    for a,b_ in lar:
        X=np.clip(px[...,0]+a,0,M-1).ravel();Y=np.clip(px[...,1]+b_,0,M-1).ravel();hh=np.minimum(ht,.5).ravel();od=np.argsort(hh,kind='stable');v=np.stack([ton,oq,du[...,0],du[...,1],np.clip(ht*1.2+.62,0,1)],-1).reshape(-1,5)[od];Xo,Yo,ho=X[od],Y[od],hh[od]
        z1=np.full((M,M),-9.,np.float32);z1[Yo,Xo]=ho;b1=np.zeros_like(buf);b1[Yo,Xo]=v;q=z1>zb;zb[q]=z1[q];buf[q]=b1[q]
    _,(a,b_)=EDT(zb<-1,return_indices=True);buf=buf[a,b_]
    # le creux entre deux mèches reste, pas l'écaille de chaque pointe
    for k_,p_ in((0,1.5),(1,1.2),(4,1.2)): buf[...,k_]=np.minimum(buf[...,k_],p_*flou(buf[...,k_],7))
    bd=nm(buf[...,2:4]);cr=np.clip(buf[...,1],0,1)*np.clip(buf[...,4],.25,1)
    # son bord s'effile mèche par mèche (alpha) : chacune s'arrête à sa propre distance du contour, plus de lisière nette sur le front ; aux côtés et à la nuque, courts, la coque reste pleine
    gr=lambda a_:np.asarray(Image.fromarray(a_.astype(np.float32)).resize((M,M),Image.BICUBIC));dedans=EDT(gr(np.where(Rp>0,Rc-Rp,1.))>0);fin_=buf[...,0]-flou(buf[...,0],9);front=sm(.58,.86,gr(D.reshape(N,N,3)[...,2]));rang=np.argsort(np.argsort(fin_.ravel())).reshape(M,M)/(M*M);effile=1-front*(1-np.clip(.5+(dedans/R['effile']-.08-rang)*2.2,0,1))
    coqueC=np.stack([buf[...,0],cr,buf[...,4],effile],-1);coqueN=np.concatenate([bd*.5+.5,np.full((M,M,1),.5),np.ones((M,M,1))],-1)
    return coqueC,coqueN,r1
def cartes(K,G,R,zone,coqueC,coqueN,H,A,iris=None):
    # ---- cartes
    im=lambda f,s:np.asarray(Image.open(f'page/{f}.png').convert('RGB').resize((s,s),Image.LANCZOS),np.float32)/255
    c4=np.zeros((H,A,4),np.float32);n4=np.zeros((H,A,4),np.float32);n4[...]=[.5,.5,.6,1]
    def pose(z,c=None,n=None): x_,y_,l_,h_=zone[z];c4[y_:y_+h_,x_:x_+l_]=c if c is not None else 0;n4[y_:y_+h_,x_:x_+l_]=n if n is not None else [.5,.5,.6,1]
    pr=im('peau_r',1024);sou=np.asarray(Image.fromarray(np.load('cuit.npz')['sourc']).resize((1024,1024)));che=np.asarray(Image.fromarray(np.load('cuit.npz')['chev']).resize((1024,1024)))
    # poil peint (alpha) : de 0 à 0,5 la part de peau cachée, au-dessus le ton du poil ; tous les brins de la barbe et des sourcils y sont tracés,
    # ceux du fichier ne servent plus qu'au relief et au contour ; le cuir chevelu est ombré sous la coque, la raie ne fait pas une tache claire
    # part de peau cachée (couv) et ton du poil sont réduits à part : mêlés, un poil isolé devenait une tache noire
    couv=np.clip(np.maximum(np.maximum(pr[...,2]*.46,sou*.16),sm(.95,1.,flou(che,14))*.45 if iris is None else sm(.25,1.,flou(che,16))*.92),0,1);ton=np.full((1024,1024),.25);v_=G['visage'];mb=pr[np.clip(((1-v_['uv'][:,1])*1024).astype(int),0,1023),np.clip((v_['uv'][:,0]*1024).astype(int),0,1023),2];ms=sou[np.clip(((1-v_['uv'][:,1])*1024).astype(int),0,1023),np.clip((v_['uv'][:,0]*1024).astype(int),0,1023)]
    mc=che[np.clip(((1-v_['uv'][:,1])*1024).astype(int),0,1023),np.clip((v_['uv'][:,0]*1024).astype(int),0,1023)]*(iris is not None);ti=v_['i'][np.maximum(np.maximum(mb,ms),mc)[v_['i']].max(1)>.02];ar=np.linalg.norm(np.cross(v_['p'][ti[:,1]]-v_['p'][ti[:,0]],v_['p'][ti[:,2]]-v_['p'][ti[:,0]]),axis=1);rp=np.random.default_rng(9);ch=rp.choice(len(ti),600000,p=ar/ar.sum());b1,b2=np.sqrt(rp.random(len(ch))),rp.random(len(ch));bc=np.stack([1-b1,b1*(1-b2),b1*b2],1)[...,None];arbre=cKDTree((v_['p'][ti[ch]]*bc).sum(1));uvs=(v_['uv'][ti[ch]]*bc).sum(1)
    for nom,part_ in(('B',.40),('So',.30)):
        q=reech(K[nom][:int(len(K[nom])*part_)],17);dd,ii=arbre.query(q.reshape(-1,3));ok=dd<.6;tn=np.clip((.12+.88*rp.random((len(q),1)))*np.linspace(.45,1.1,17)[None],0,1).ravel();x_=np.clip((uvs[ii,0]*1024).astype(int),0,1023);y_=np.clip(((1-uvs[ii,1])*1024).astype(int),0,1023);od=rp.permutation(len(q));od=(od[:,None]*17+np.arange(17)).ravel();od=od[ok[od]];couv[y_[od],x_[od]]=1. if nom=='B' else .8;ton[y_[od],x_[od]]=tn[od]*(1. if nom=='B' else .8)+(0 if nom=='B' else .2)
    # un passant : ses cheveux sont tracés depuis la racine, leur lisière sur le front se fait poil à poil et non d'un trait
    if iris is not None:
        q=reech(K['C'][np.random.default_rng(4).permutation(len(K['C']))[:14000]],41)[:,:22];dd,ii=arbre.query(q.reshape(-1,3),distance_upper_bound=.6);ok=dd<.6;ii[~ok]=0;x_=np.clip((uvs[ii,0]*1024).astype(int),0,1023)[ok];y_=np.clip(((1-uvs[ii,1])*1024).astype(int),0,1023)[ok];tn=np.repeat(.12+.6*rp.random(len(q)),22)[ok];couv[y_,x_]=np.maximum(couv[y_,x_],.92);ton[y_,x_]=tn
    g_=max(1,1024//R['carte']);p_=lambda a_:a_.reshape(1024//g_,g_,1024//g_,g_).mean((1,3)).repeat(g_,0).repeat(g_,1);cm=p_(couv);tm=p_(couv*ton)/np.maximum(cm,1e-3);poil=np.clip(.5*cm+.5*tm*sm(.72,1.,cm),0,1)
    pose('visage',np.dstack([im('peau_c',1024),poil]),np.dstack([im('peau_n',1024)[...,:2],pr[...,1],pr[...,0]]))
    # la nuque prend au bord commun la teinte et l'occlusion du visage : le raccord se lisait sur le cou
    vi,do=G['visage'],G['dos'];lire=lambda im_,uv_:im_[np.clip(((1-uv_[:,1])*len(im_)).astype(int),0,len(im_)-1),np.clip((uv_[:,0]*len(im_)).astype(int),0,len(im_)-1)];dd,ii=cKDTree(vi['p']).query(do['p']);bo_c=(dd<.05)&(do['p'][:,1]<-6);gain=np.median(lin(lire(im('peau_c',1024),vi['uv'][ii[bo_c]]))/lin(lire(im('dos_c',320),do['uv'][bo_c])),0);print('nuque : gain',gain.round(3),int(bo_c.sum()))
    pose('dos',np.dstack([srgb(lin(im('dos_c',320))*gain),np.zeros((320,320))]),np.dstack([im('dos_n',320)[...,:2],np.full((320,320,1),.56),im('dos_r',320)[...,:1]]))
    pose('coque',coqueC,coqueN);pose('dent',[.87,.79,.66,0],[.5,.5,.30,1]);pose('gencive',[.56,.26,.24,0],[.5,.5,.38,1])
    ir,bl=oeil(192,iris)[0],oeil(128)[1];pose('iris',ir);pose('blanc',bl)
    return c4,n4
def bouche(G,dans):
    # ---- bouche : gencives et dents, ce que les lèvres montrent ; fond sombre derrière
    b=[];o=0;Tb=[]
    for nom in ('gencive','dents'):
        g=G[nom];t=g['i'][(g['p'][g['i']][:,:,2].mean(1)>6.2)];b.append(dict(g,uv=np.tile(dans('gencive' if nom=='gencive' else 'dent',np.array([.5,.5])),(len(g['p']),1)),ao=np.where(nom=='dents',1.,1.)*np.clip(.02+.73*sm(8.,10.4,g['p'][:,2]),0,1)));Tb.append(t+o);o+=len(g['p'])
    # un ruban couleur de dent, un peu en retrait, derrière chaque rangée : une fois allégées, les dents laissaient entre elles des coins noirs
    d=b[-1];bas=np.linalg.norm(d['m'][2],axis=1)>.2;av=d['p'][:,2]>6.2
    for rangee in (bas&av,~bas&av):
        q=np.where(rangee)[0];X=np.linspace(-1.75,1.75,15);ici=[q[np.abs(d['p'][q,0]-x)<.28] for x in X];zf=flou(np.array([d['p'][i,2].max() for i in ici])[None],1.)[0]-.16;y0=np.array([d['p'][i,1].min() for i in ici]);y1=np.array([d['p'][i,1].max() for i in ici])
        r_=np.concatenate([np.stack([X,y0+(y1-y0)*t_,zf],1) for t_ in (.12,.88)]);n_=nm(np.stack([X*.25,0*X,1+0*X],1));pr_=cKDTree(d['p'][q]).query(r_)[1];k=np.arange(14);t=np.concatenate([np.stack([k,k+1,k+16],1),np.stack([k,k+16,k+15],1)])
        b.append(dict(p=r_,no=np.tile(n_,(2,1)),uv=np.tile(dans('dent',np.array([.5,.5])),(30,1)),ao=np.tile(.62*np.clip(.02+.73*sm(8.,10.4,zf),0,1),2),m=d['m'][:,q[pr_]],mn=d['mn'][:,q[pr_]]));Tb.append(t+o);o+=30
    bo={k:np.concatenate([q[k] for q in b],1 if k in('m','mn') else 0) for k in ('p','no','uv','ao','m','mn')};Tb=np.concatenate(Tb)
    # l'interstice des deux dents du milieu se lisait comme un trait noir : les bords y prennent la clarté de la face
    mi=(np.abs(bo['p'][:,0])<.12)&(bo['p'][:,2]>8);bo['no'][mi]=nm(bo['no'][mi]*[.15,1,1]+[0,0,.6])
    return bo,Tb

def main(m,sortie,R):
    MA=json.load(open('maille.json'));K=np.load('meches.npz');yx=np.array([y[:3] for y in MA['yeux']]);OX,OY=YEUX[m];C0=yx.mean(0)
    place=lambda p:np.stack([OX+(p[...,2]-C0[2])*.01,OY+(p[...,1]-C0[1])*.01,-p[...,0]*.01],-1);tourne=lambda v:np.stack([v[...,2],v[...,1],-v[...,0]],-1)
    G={g['nom']:dict(p=de(g['p'],'<f4').reshape(-1,3).astype(float),no=de(g['no'],'i1').reshape(-1,3)/127,uv=de(g['uv'],'<f4').reshape(-1,2).astype(float),i=de(g['i'],'<u2').reshape(-1,3).astype(int),ao=de(g['ao'],'u1')/255,
        m=np.stack([de(x,'<i2').reshape(-1,3)/8000 for x in g['m']]) if 'm' in g else np.zeros((5,g['n'],3)),mn=np.stack([de(x,'i1').reshape(-1,3)/63 for x in g['mn']]) if 'mn' in g else np.zeros((5,g['n'],3))) for g in MA['g']}
    # ---- atlas 2 x 3 : visage en haut ; en bas la coque des cheveux, l'arrière du crâne et du cou, l'iris, le blanc de l'œil, la bouche
    A=1024;H=1536;zone=dict(visage=(0,0,1024,1024),coque=(0,1024,512,512),dos=(512,1024,320,320),iris=(832,1024,192,192),blanc=(832,1216,128,128),dent=(976,1224,48,48),gencive=(976,1288,48,48))
    dans=lambda z,uv:(np.array(zone[z][:2])+uv*np.array(zone[z][2:]))/[A,H]
    # ---- peau : visage et arrière en un seul maillage, cou coupé sous le col
    P=[];parties=[]
    for z in ('visage','dos'): g=G[z];P.append(dict(g,uv=dans(z,np.stack([g['uv'][:,0],1-g['uv'][:,1]],1))))
    o=len(P[0]['p']);pe={k:np.concatenate([P[0][k],P[1][k]],1 if k in('m','mn') else 0) for k in ('p','no','uv','ao','m','mn')};T=np.concatenate([P[0]['i'],P[1]['i']+o])
    c=pe['p'][T].mean(1);r=np.hypot(c[:,0],c[:,2]+.5);T=T[~((c[:,1]<-9)&(r>7.4-.2*(-9-c[:,1])+2.2*sm(2,6,c[:,2])))]
    x=np.abs(pe['p'][:,0]);y=pe['p'][:,1];z=pe['p'][:,2]
    imp=1+1.4*np.clip(1.6-np.minimum(np.hypot(x-3,y-3.5),np.hypot(np.maximum(x-1.5,0),y+3.6))/4,0,1)*(z>4)*1.   # paupières et lèvres gardent plus de points
    at=np.concatenate([pe['no']*imp[:,None],pe['uv']*2]+[e*.8 for e in pe['m']],1)
    Ts=allege(pe['p'],T,at,[.5]*3+[.6]*2+[.35]*15,[R['peau'],R['peau1'],R['peau2']],[1,0,0])
    parties.append(dict(pe,part=0,L=Ts))
    bo,Tb=bouche(G,dans)
    L=allege(bo['p'],Tb,np.concatenate([bo['no'],bo['uv']*4]+[e for e in bo['m']],1),[.12]*3+[.5]*2+[.1]*15,[R['bouche']],[0]);vide=np.zeros((0,3),int);parties.append(dict(bo,part=1,L=[L[0],vide,vide]))
    s=trimesh.creation.uv_sphere(count=[8,10]);q=s.vertices*[3.4,3.0,4.0]+[0,-4.2,4.9];n=len(q)
    # il suit la mâchoire : la moitié de ce que font les lèvres du bas
    e=np.zeros((5,n,3));parties.append(dict(p=q,no=nm(-s.vertices),uv=np.tile(dans('gencive',np.array([.5,.5])),(n,1)),ao=np.full(n,.03),m=e,mn=e,part=1,L=[s.faces[:,::-1],s.faces[:,::-1],vide]))
    # ---- yeux : demi-globes, la cornée un peu bombée
    for k,(cx,cy,cz,ray) in enumerate(MA['yeux']):
        V=[];Li=[];o=0
        for an,se in ((13,22),(6,12),(3,8)):
            a=np.linspace(0,1.75,an+1)[1:];ph=np.arange(se)/se*2*np.pi;v=[[0,0,1]]+[[np.sin(t)*np.cos(f),np.sin(t)*np.sin(f),np.cos(t)] for t in a for f in ph];f=[[0,1+j,1+(j+1)%se] for j in range(se)]
            for i in range(an-1):
                for j in range(se): A_,B_=1+i*se+j,1+i*se+(j+1)%se;f+=[[A_,A_+se,B_],[B_,A_+se,B_+se]]
            V.append(np.array(v));Li.append(np.array(f)+o);o+=len(v)
        v=np.concatenate(V);t=np.arccos(np.clip(v[:,2],-1,1));s=np.clip((.50-t)/.34,0,1);q=v*(1+.075*s*s*(3-2*s))[:,None];n=len(q);e=np.zeros((5,n,3))
        no=nm(v+np.c_[v[:,:2]*(.9*np.sin(np.clip(t/.5,0,1)*np.pi))[:,None],np.zeros(n)]);parties.append(dict(p=q*ray*.985+[cx,cy,cz],no=no,uv=np.tile(dans('blanc',np.array([.5,.5])),(n,1)),ao=np.ones(n),m=e,mn=e,part=2,L=Li))
    # ---- coque des cheveux
    pol,dirs,cen=repere();cq=champ_coque(K,pe['p'],T,pol,dirs,cen);N,Rc,dens,bo_,D,nb=(cq[k_] for k_ in('N','Rc','dens','bo_','D','k'));k=nb;uvg=cq['uvg'];C,occ=K['C'],K['occ']
    vis=(dens>.02)&(k<.99)
    pts=np.array([[i,j] for j in range(N) for i in range(N)]);idv=lambda i,j:j*N+i;Tq=[]
    for j in range(N-1):
        for i in range(N-1):
            if vis[j:j+2,i:i+2].any() and (Rc[j:j+2,i:i+2]>1).all(): a,b_,c_,d_=idv(i,j),idv(i+1,j),idv(i+1,j+1),idv(i,j+1);Tq+=[[a,c_,b_],[a,d_,c_]] if (i+j)%2 else [[a,d_,b_],[b_,d_,c_]]
    Tq=np.array(Tq);pc=cen+D*Rc.reshape(-1,1)
    g=np.cross(pc[Tq[:,1]]-pc[Tq[:,0]],pc[Tq[:,2]]-pc[Tq[:,0]]);
    if np.median((g*D[Tq[:,0]]).sum(1))<0: Tq=Tq[:,::-1];g=-g
    nc=np.zeros_like(pc);[np.add.at(nc,Tq[:,k_],g) for k_ in range(3)];nc=nm(nc);nl=nc.reshape(N,N,3);nl=nm(np.stack([flou(nl[...,k_],1.0) for k_ in range(3)],-1)).reshape(-1,3)
    # bords : la normale se redresse vers le dehors, l'épaisseur ne fait pas une arête noire
    Lc=allege(pc,Tq,np.concatenate([nl,uvg.reshape(-1,2)],1),[.7]*3+[.4]*2,[R['coque'],R['coque1'],R['coque2']],[0,0,0])
    e=np.zeros((5,N*N,3));parties.append(dict(p=pc,no=nl,uv=dans('coque',uvg.reshape(-1,2)),ao=dens.ravel(),m=e,mn=e,part=3,L=Lc))
    coqueC,coqueN,r1=matiere_coque(K,cq,pol,R)
    c4,n4=cartes(K,G,R,zone,coqueC,coqueN,H,A)
    c4,n4=(a if R[k_]==1024 else reduit(a,R[k_]/1024) for k_,a in (('carte',c4),('carten',n4)))
    ng={k_:ktx(f'{sortie}/{VERSION}-{m}-tete-{k_}.ktx2',a,k_=='c',R['bloc' if k_=='c' else 'blocn']) for k_,a in(('c',c4),('n',n4))}
    # ---- un seul tableau de sommets : ceux qui bougent d'abord (ils ont une place dans la table des expressions), par ordre d'usage
    cat=lambda k_,ax=0:np.concatenate([q[k_] for q in parties],ax);off=np.cumsum([0]+[len(q['p']) for q in parties]);pos,no,uv,ao=map(cat,('p','no','uv','ao'));mo=cat('m',1);mn=cat('mn',1);part=np.concatenate([np.full(len(q['p']),q['part']) for q in parties])
    LL=[np.concatenate([q['L'][k_]+off[j] for j,q in enumerate(parties)]) for k_ in range(3)];pr_=np.full(len(pos),1<<30);U=np.concatenate([l.ravel() for l in LL]);np.minimum.at(pr_,U,np.arange(len(U)));bouge=np.abs(mo).max((0,2))>.002;cle=np.where(pr_<1<<30,pr_+np.where(bouge,0,1<<28),1<<30);od=np.argsort(cle,kind='stable')[:(pr_<1<<30).sum()];inv=np.full(len(pos),-1);inv[od]=np.arange(len(od));LL=[inv[l] for l in LL]
    pos,no,uv,ao,part=pos[od],no[od],uv[od],ao[od],part[od];mo,mn=mo[:,od],mn[:,od];nm_=int(bouge[od].sum())
    # os : ceux du corps d'origine au même endroit (le cou suit le col), la tête seule au-dessus de la mâchoire
    pb=place(pos);cp,bi,bw=corps(m);sel=(cp[:,1]>1.36)&(np.abs(cp[:,2])<.16);cp,bi,bw=cp[sel],bi[sel],bw[sel];wt=np.stack([np.where(np.isin(bi,[OS['tete']]),bw,0).sum(1),np.where(bi==OS['cou'],bw,0).sum(1)],1)
    d,i=cKDTree(cp).query(pb,k=8);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);wv=np.einsum('ij,ijk->ik',w,wt[i]);h=sm(1.56,1.61,pb[:,1])[:,None];wv=np.where(part[:,None]>0,np.array([[1.,0]]),wv*(1-h)+np.array([[1.,0]])*h)
    mince=sm(6.9,8.2,np.abs(pos[:,0]))*sm(5.8,4.5,pos[:,1])*sm(-4.6,-2.5,pos[:,1])*(part==0)   # l'oreille laisse passer la lumière
    F=Fichier();lo,hi=pb.min(0),pb.max(0);F.met('pos',np.round((pb-lo)/(hi-lo)*65535),'u2');F.met('nor',np.round(tourne(no)*127),'i1');F.met('part',part,'u1');F.met('uv',np.round(np.clip(uv,0,1)*65535),'u2');F.met('aux',np.round(np.c_[ao,wv,mince]*255),'u1')
    om=cache_soleil(pos,no,part,LL[0]);F.met('ombre',np.round(np.c_[tourne(om[:,1:]),om[:,0]]/12*127),'i1')
    for k_,l in enumerate(LL): F.met(f'i{k_}',l.ravel(),'i2' if len(pos)<32768 else 'i4',True)
    # ---- brins : les plus en dehors d'abord ; un brin caché sous les autres n'est pas livré
    rng=np.random.default_rng(6);so=occ[:,3:].mean(1)
    # ceux qui débordent de la coque (front, tempes, nuque) passent devant : c'est là que son bord se verrait
    uv,_=pol(reech(C,9));px=np.clip((uv*N).astype(int),0,N-1);dq=dens[px[...,1],px[...,0]];so=np.maximum(so,np.maximum(.02,.8*sm(5,2,bo_[px[...,1],px[...,0]][:,-3:].min(1))))**3*(1+14*sm(.75,.25,dq.min(1)));cle=rng.random(len(C))**(1/so);ch=np.argsort(-cle,kind='stable')[:R['cheveux']]
    nba,nbs=R['barbe'],R['sourcils'];pools=[];np_=R['pts'];pb_=R['ptsb']
    pools.append(dict(a=place(reech(C[ch],np_)),oc=reech(occ[ch][...,None],np_)[...,0],g=0,r=r1[ch],q=.02+.98*np.arange(len(ch))/max(1,len(ch)),mi=None))
    vis_=np.nonzero(part==0)[0];vis_=vis_[vis_<nm_];tr=cKDTree(pos[vis_])
    for nom,n_,g_,q0,q1 in(('B',nba,1,.22,1.),('So',nbs,2,.22,.6)):
        a=reech(K[nom][:n_],pb_);pools.append(dict(a=place(a),oc=np.tile(np.linspace(.35,1,pb_) if g_==1 else np.ones(pb_),(n_,1)),g=g_,r=rng.random(n_),q=q0+(q1-q0)*np.arange(n_)/max(1,n_),mi=np.repeat(vis_[tr.query(a[:,0])[1]][:,None],pb_,1)))
    ci=reech(K['cil'],pb_);nci=len(ci);pools.append(dict(a=place(ci),oc=np.ones((nci,pb_)),g=3,r=rng.random(nci),q=np.linspace(.3,.6,nci)[rng.permutation(nci)],mi=nm_+np.arange(nci*pb_).reshape(nci,pb_)));mc=np.stack([reech(e_,pb_).reshape(-1,3) for e_ in K['cd']])
    # table des expressions : déplacements (repère du corps, m) des sommets qui bougent, puis des points des cils
    mt=np.concatenate([tourne(mo[:,:nm_])*.01,tourne(mc)*.01],1);ech=float(np.abs(mt).max()/32767);mnn=np.concatenate([tourne(mn[:,:nm_]),np.zeros_like(mc)],1);n5=np.clip(np.round(mnn*15)+16,1,31).astype(int);paq=n5[...,0]|n5[...,1]<<5|n5[...,2]<<10
    F.met('morphe',np.round(mt/ech).transpose(1,0,2).reshape(mt.shape[1],-1),'i2');F.met('morphn',paq.T,'u2')
    q=np.concatenate([p_['q'] for p_ in pools]);od=np.argsort(q,kind='stable');n0=np.cumsum([0]+[len(p_['q']) for p_ in pools]);gr_=np.concatenate([np.full(len(p_['q']),p_['g']) for p_ in pools])
    # deux familles, selon le nombre de points ; `rang` : place du brin dans l'ordre d'apparition commun
    rang=np.empty(len(q),int);rang[od]=np.arange(len(q));QB=6000.
    for fam,js,kp in(('c',[0],np_),('b',[1,2,3],pb_)):
        idx=np.concatenate([np.arange(n0[j],n0[j+1]) for j in js]);cat_=lambda f:np.concatenate([f(pools[j]) for j in js]);o_=np.argsort(rang[idx],kind='stable');a=cat_(lambda p_:p_['a'])[o_];B_=np.round(a*QB).astype(int);E_=np.zeros((len(a),kp-1,3),int);cur=B_[:,0].copy();v=np.zeros_like(cur);pire=0
        for j in range(1,kp): e_=np.clip(B_[:,j]-cur-v,-127,127);E_[:,j-1]=e_;v=v+e_;cur=cur+v;pire=max(pire,np.abs(cur-B_[:,j]).max())
        F.met(fam+'r',B_[:,0],'i2');F.met(fam+'e',E_.reshape(len(a),-1),'i1');F.met(fam+'o',np.round(np.clip(cat_(lambda p_:p_['oc'])[o_],0,1)*15),'u1');F.met(fam+'a',np.round(cat_(lambda p_:p_['r'])[o_]*255),'u1');F.met(fam+'q',np.round(cat_(lambda p_:p_['q'])[o_]*65535),'u2')
        if fam=='b': F.met('bg',cat_(lambda p_:np.full(len(p_['q']),p_['g']))[o_],'u1');mi=cat_(lambda p_:p_['mi'])[o_];F.met('bm',mi[:,0],'u2')
        print('brins',fam,len(a),kp,'écart max mm',pire/QB*1000)
    ce=place(yx);ent=dict(v=1,centre=place(np.array([0,3.,-1.])).round(5).tolist(),p0=lo.round(6).tolist(),ps=((hi-lo)/65535).tolist(),bouge=nm_,ech=ech,yeux=[ce[:,0].mean(),ce[:,1].mean(),abs(ce[:,2]).mean(),np.mean([y[3] for y in MA['yeux']])*.01*.985],nez=nez(place(G['visage']['p']),G['visage']['i']),pts=[np_,pb_],atlas={k_:[zone[k_][0]/A,zone[k_][1]/H,zone[k_][2]/A,zone[k_][3]/H] for k_ in('coque','iris','blanc')},**APPARENCE[m])
    ent=json.loads(json.dumps(ent,default=float));brut,txt=F.ecrit(f'{sortie}/{VERSION}-{m}-tete.txt',ent)
    print(json.dumps(dict(sommets=len(pos),bougent=nm_,cils=nci*pb_,triangles=[len(l) for l in LL],brut=brut,texte=txt,cartes=ng)))

# ce qui change d'un visage à l'autre sans changer de carte : gains de la peau, cheveux (sombre, clair), barbe (sombre, clair)
APPARENCE={'h1':dict(peau=[1.15,1.21,1.26],chev=[[.017,.0088,.0048],[.105,.060,.031]],barbe=[[.020,.0095,.0050],[.105,.052,.024]],larg=[.00065,.00036])}

def oeil(n,teinte=None):
    """Iris vu de face et blanc de l'œil (moitié avant du globe, vu de face)."""
    rng=np.random.default_rng(9);F=rng.random((5,256))
    def br(k,a): z=np.mod(a,256);i=z.astype(int)&255;f=z-np.floor(z);return F[k][i]*(1-f)+F[k][(i+1)&255]*f
    S=4;N=n*S;w,u=(np.mgrid[0:N,0:N]-N/2+.5)/(N/2);w=-w;r=np.hypot(u,w);a=np.arctan2(w,u)/6.2832*256+256
    fi=.45*br(0,a+6*np.sin(r*5))+.35*br(1,a*3+3*np.sin(r*9))+.2*br(2,a*6);t=sm(.30,.92,r)[...,None];c=np.array(teinte or [66,92,106])+(np.array([34,24,32]) if teinte is None else np.array(teinte)*.3)*t;k=(.42+1.05*fi)[...,None];c=c*k;co=(1-sm(.32,.50,r+.12*(br(3,a*2)-.5)))[...,None]
    c=c*(1-co)+np.array([104,100,78])*k*co;c=c*(1-.82*sm(.76,.98,r))[...,None]*sm(.27,.315,r+.01*(br(4,a*3)-.5))[...,None];iris=np.dstack([c/255,1-sm(.93,1.0,r)])
    ox,oy=u,w;dv=np.hypot(ox,oy);an=np.arctan2(oy,ox);mx=lambda a_,b_,k_:a_+(np.array(b_)-a_)*k_[...,None];bl=np.ones((N,N,3))*[.68,.62,.58];bl=mx(bl,[.74,.40,.33],.55*sm(.45,1,np.abs(ox)));bl=bl*(1+(np.array([.80,.86,.92])-1)*(.5*(1-sm(.36,.52,dv)))[...,None]);ve=0
    for i in range(4): ve=ve+sm(.030,0,np.abs(np.sin(an*(4+i*2)+i*1.7+2.2*np.sin(dv*(5+i))+.6*np.sin(dv*17+i*3)))*dv)*sm(.50+.05*i,.85,dv)
    bl=mx(bl,[.62,.17,.13],np.clip(ve,0,1)*.42);blanc=np.dstack([srgb(bl),np.zeros((N,N))]);red=lambda q:q.reshape(n,S,n,S,4).mean((1,3));return red(iris),red(blanc)
def nez(p,T):
    """Deux coupes du nez (plan du milieu, aile à 1,1 cm) pour son ombre sur la joue : par coupe, la droite de l'arête (creux des yeux, pointe) et celle du dessous (pointe, lèvre), positives en dedans, puis l'écart au milieu."""
    M=trimesh.Trimesh(p,T,process=False);o=[]
    for w in(0,.011):
        q=trimesh.intersections.mesh_plane(M,[0,0,1.],[0,0,-w]).reshape(-1,3);y0=q[(q[:,0]>q[:,0].max()-.04)];t=y0[y0[:,0].argmax()];pr=np.array([[v,max(q[np.abs(q[:,1]-v)<.0025][:,0],default=-1)] for v in t[1]+np.arange(-.022,.056,.001)])
        haut=pr[pr[:,0]>t[1]+.02];bas=pr[pr[:,0]<t[1]-.008];h=haut[haut[:,1].argmin()][::-1];b=bas[bas[:,1].argmin()][::-1]
        for u,v in((h,t),(t,b)): n=np.array([u[1]-v[1],v[0]-u[0]]);n/=-np.hypot(*n);o.append([*n,-n@u[:2],w])
    return np.round(o,5).tolist()
def reduit(a,q): return np.dstack([np.asarray(Image.fromarray(a[...,k].astype(np.float32)).resize((int(a.shape[1]*q),int(a.shape[0]*q)),Image.BOX)) for k in range(4)])
def ktx(chemin,a,coul,bloc):
    """a (h, l, 4) en 0-1 -> KTX2 ASTC en base64, niveaux moyennés en lumière linéaire pour la couleur, jusqu'à 4 px."""
    import astc_encoder as astc;sys.path.insert(0,os.path.join(ICI,'../../tex'));import pack
    cx=astc.ASTCContext(astc.ASTCConfig(astc.ASTCProfile.LDR_SRGB if coul else astc.ASTCProfile.LDR,bloc,bloc,1,98.));f=a.astype(np.float32).copy();niv=[]
    if coul: f[...,:3]=lin(f[...,:3])
    while True:
        g=f.copy()
        if coul: g[...,:3]=srgb(g[...,:3])
        q=np.clip(np.rint(g*255),0,255).astype(np.uint8);d=cx.compress(astc.ASTCImage(astc.ASTCType.U8,q.shape[1],q.shape[0],1,q.tobytes()),pack.SW);niv.append(d)
        if len(niv)==1: e=np.mean((pack.decode(cx,d,q.shape[1],q.shape[0]).astype(float)-q)**2,(0,1));print(os.path.basename(chemin),f'ASTC {bloc}x{bloc}, dB par canal',np.round(10*np.log10(65025/np.maximum(e,1e-3)),1))
        h,l=f.shape[:2]
        if l<=4 or h%2 or l%2: break
        f=f.reshape(h//2,2,l//2,2,4).mean((1,3))
    pack.ktx2(chemin,pack.VK_ASTC[bloc],bloc,a.shape[1],a.shape[0],niv);brut=open(chemin,'rb').read();os.remove(chemin);txt=base64.b64encode(brut);open(chemin+'.txt','wb').write(txt);return dict(texte=len(txt),gpu=sum(map(len,niv)))
if __name__=='__main__':
    R=dict(REGLAGES)
    for s in sys.argv[3:]: k,v=s.split('=');assert k in R,k;R[k]=int(v)
    main(sys.argv[1],sys.argv[2],R)
