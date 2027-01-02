"""Un visage d'après photos (T1452) : repères de plusieurs vues → formes ICT-FaceKit (MIT) et petites bosses → visages.json, que lit forme.py.
Les photos servent à mesurer : aucun de leurs pixels, aucune de leurs couleurs n'entre dans une tête. Elles restent hors du dépôt, comme les repères relevés.
À lancer dans le dossier de travail (formes.npz et topo.npz de forme.py) ; PHOTOS = dossier des photos ; RESSEMBLE_OUTIL = Python qui a le détecteur.
  etalon          où le détecteur pose chaque repère sur la maille (une fois pour toutes) → etalon.npz
  ajuste <rang>   sujet-<rang>.json → fit-<rang>.npz, argile-<rang>.jpg et l'écart des repères, en % de la distance des coins des yeux
  ombrage <rang>  essai (T1458), après ajuste : reprend la forme sur les ombres de la peau → fit-<rang>-ombres.npz et ombrage-<rang>.jpg ; ecrit ne lit pas ce résultat (ombrage.py)
  ecrit <rang>    poids, bosses, expression de repos et retouches → visages.json ; puis forme.py
  trace <rang>    contours dessinés sur photo → azimut et hauteur sur la tête → visages.json ; puis cuit.py, coupes.py, calque.py
sujet-<rang>.json (pixels de la photo) :
  vues : {nom: {img, dist (cm, départ), menton (y), oD / oG (oreille : haut, bas, bord), cheveux (épaisseur aux tempes, au sommet, sur fond uni), barbe (poids du contour de mâchoire), close (1 : lèvres jointes, 2 : bouche au repos), poids}}
    relevés à l'œil sur la photo, plus forts que le détecteur : iris [[x, y] deux yeux], narine [y du haut de l'ouverture], aile_bas [y], aile_bord [x], sous_nez y, machoire [[x, y] le long du bas du visage], reperes {numéro du détecteur: [x ou null, y ou null]} ; toujours l'œil ou le côté gauche de l'image d'abord
    silhouette (T1456), relevée à la main sur la photo : contour {os, joue… : [[x, y] dense]} (la maille vient s'y poser, seuls les bords apparents comptent), points {indice des 68 : [x ou null, y ou null, poids]}, bords [[indices des 68], [[x, y] …], poids] (paupières, lèvres), main (poids de ces relevés face au détecteur), trait (poids du contour, 1,3), poils (épaisseur de barbe, cm)
  retenue : {lam, bosse, fond, lisse (contre les marches d'une joue), globe, taille} ; recul (cm) : recul du globe quand il perce la paupière basse
    silhouette [{pts : contour d'oreille, de joue ou de crâne, le dehors à main gauche quand on suit le trait ; poids ; sous (cm de poils à ôter) ; pres (cm, portée)}] (T1457)
  ecart : angle (degrés) dont chaque iris s'ouvre vers la tempe quand le regard vise l'objectif (4 à 6 chez l'homme ; 0 louche)
  nez (dans une vue, et à la racine pour les réglages) : bout, narines, arête, ailes, arc et ligne des lèvres, tenus après l'ajustement ; voir nez.py (T1468)
  neutre : vue dont l'expression des paupières et des sourcils reste ; bouche : 1 garde aussi celle de sa bouche (photo au repos) ; humeur : ces réglages corrigés à l'œil ; retouches : voir forme.retouche ; miroir : 1 dans une zone de poils la copie de l'autre côté du visage
    pour ombrage : masque [contours fermés à ne pas lire : mèche, ombre de cheveux, faux bord], canal [poids de r, v, b dans la clarté], ombres (poids de la vue, 1 par défaut)
  cheveux, barbe, sourcils : [{vue, pts, flou (cm), dens, long (cm), bas (azimut, hauteur : ce que la photo ne montre pas)}]"""
import os,sys,json,subprocess,numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from outils import _z,normales,nm,porte
from forme import bosses,L68
ICI=os.path.dirname(os.path.abspath(__file__));SORTIE=ICI+'/visages.json';PHOTOS=os.environ.get('PHOTOS','photos')
z=np.load('formes.npz');t=np.load('topo.npz');F,M=t['F'],t['M'];TV=F[np.isin(M,range(8))];B=z['base'].astype(float);I100=np.stack([z['identity%03d'%k] for k in range(100)]).astype(float)
# --- caméra : pose p = (rotation 3, tx, ty, log distance), f en pixels, y de l'image vers le bas
def rot(r):
    a=np.linalg.norm(r)+1e-12;k=r/a;K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def proj(X,p,f,c):
    q=(X-[0,0,4.])@rot(p[:3]).T;d=np.exp(p[5])-q[...,2];return np.stack([c[0]+f*(q[...,0]+p[3])/d,c[1]-f*(q[...,1]+p[4])/d,-d],-1)
def couleur(P):
    """argile peinte (sourcils, lèvres, iris), pour que le détecteur s'y retrouve"""
    C=np.tile([.72,.5,.4],(len(P),1)).astype(float);pres=lambda q,r:np.exp(-((P[:,None]-q[None])**2).sum(-1).min(1)/r**2)[:,None]
    ligne=lambda I:np.stack([P[L68[a]]*(1-s)+P[L68[b]]*s for a,b in zip(I[:-1],I[1:]) for s in np.linspace(0,1,6)])
    for I in(range(17,22),range(22,27)): C=C*(1-.85*np.clip(1.6*pres(ligne(list(I)),.33),0,1))
    l=np.clip(1.5*pres(ligne([*range(48,60),48]),.35)+1.5*pres(ligne([*range(60,68),60]),.3),0,1);C=C*(1-l)+np.array([.5,.2,.18])*l
    for s in((4,5),(6,7)): u=np.unique(F[np.isin(M,s)]);q=P[u];a=q.mean(0);C[u]=np.where(((q[:,2]>a[2])&(np.hypot(*(q-a)[:,:2].T)<.62))[:,None],[.06,.035,.02],[.75,.72,.68])
    return C
def argile(P,p,f,c,S):
    I,w=_z(proj(P,p,f,c),TV.astype(np.int64),S);n=nm(porte(I,w,TV,normales(P,TV)@rot(p[:3]).T));d=np.clip(n@nm(np.array([.45,.5,.74])),0,1)*.7+np.clip(n@nm(np.array([-.8,.3,.5])),0,1)*.25+.12
    return (np.clip(np.where(I[...,None]>=0,porte(I,w,TV,couleur(P))*d[...,None],.3),0,1)**(1/2.2)*255).astype(np.uint8),I,w
def detecte(dos): subprocess.run([*os.environ['RESSEMBLE_OUTIL'].split(),ICI+'/reperes.py',dos],check=True,stderr=subprocess.DEVNULL)
lis=lambda f:json.load(open(f))
# --- étalon : chaque repère du détecteur, en place sur la maille
def etalon():
    r=np.random.default_rng(3);os.makedirs('etalon',exist_ok=True);V=[];T=TV
    for i in range(30):
        P=B+np.tensordot(np.zeros(100) if i<6 else np.clip(r.normal(size=100),-1.5,1.5)*.8,I100,1);p=np.array([r.uniform(-.2,.2),[-.6,-.35,0,.2,.4,.65][i%6]+r.uniform(-.08,.08),r.uniform(-.1,.1),0,2.,np.log(r.uniform(120,300))]);im,I,w=argile(P,p,np.exp(p[5])*26,(350,350),700);Image.fromarray(im).save(f'etalon/{i:02d}.png');V.append((I,w,normales(P,T)@rot(p[:3]).T))
    detecte('etalon');H=[[] for _ in range(478)]
    for i,(I,w,n) in enumerate(V):
        if not os.path.exists(f'etalon/{i:02d}.json'): continue
        for k,(x,y) in enumerate(lis(f'etalon/{i:02d}.json')['p']):
            a,b=int(round(x)),int(round(y))
            if 0<=a<700 and 0<=b<700 and I[b,a]>=0: q=T[I[b,a]];H[k].append([*(w[b,a]@B[q]),(w[b,a]@n[q])[2]])
    idx=np.zeros((478,3),int);wt=np.zeros((478,3));sd=np.zeros(478);arbre=cKDTree(B[T].mean(1))
    for k,h in enumerate(H):
        h=np.array(h);g=h[h[:,3]>min(.55,np.quantile(h[:,3],.6)),:3];m=np.median(g,0);sd[k]=np.sqrt(((g-m)**2).sum(1)).mean();mieux=9e9
        for q in arbre.query(m,12)[1]:
            a,b,c=B[T[q]];A=np.stack([b-a,c-a],1);u=np.clip(np.linalg.lstsq(A,m-a,rcond=None)[0],0,1);u=u/max(u.sum(),1);e=((a+A@u-m)**2).sum()
            if e<mieux: mieux=e;idx[k]=T[q];wt[k]=[1-u.sum(),*u]
    np.savez('etalon.npz',idx=idx,wt=wt,sd=sd);print('dispersion des repères (cm), médiane et 90e',np.quantile(sd,[.5,.9]).round(2))
# --- base de formes : identités, bosses, expressions
def centres():
    """bosses : une tous les 6 mm autour du nez et de la bouche, tous les 11 mm ailleurs"""
    q=(B[idx]*wt[...,None]).sum(1)[sd<.6];q=q[q[:,0]>=-.05];q[:,0]=np.abs(q[:,0]);fin=(q[:,0]<2.3)&(q[:,1]<3.)&(q[:,1]>-1.9);o=[]
    for r,pas in((q[fin],.62),(q[~fin],1.15)):
        c=[r[0]]
        while (d:=np.min([np.linalg.norm(r-a,axis=1) for a in c],0)).max()>=pas: c.append(r[d.argmax()])
        o+=[[*a.round(3).tolist(),round(pas*1.25,3)] for a in c]
    return o
GENRES='eyeBlink eyeSquint eyeWide browDown browInnerUp browOuterUp mouthSmile mouthPress mouthDimple mouthPucker mouthUpperUp mouthLowerDown jawOpen mouthShrugUpper mouthShrugLower cheekSquint noseSneer mouthRollLower mouthRollUpper jawLeft jawRight mouthLeft mouthRight mouthStretch mouthFunnel cheekRaiser'.split()
# repères du contour de la mâchoire (peu sûrs sous une barbe) et des sourcils (dessinés ensuite en contour)
MACHOIRE=[172,136,150,149,176,148,152,377,400,378,379,365,397,175,171,199,208,428,396,369,395,394,364,367,138,135,169,170,140,32,262,194,418,201,421,200,211,431,204,424,210,430,214,434,202,422,212,432,58,288,132,361,215,435,192,416,177,401,213,433,147,376];SOURCILS=[70,63,105,66,107,55,65,52,53,46,300,293,334,296,336,285,295,282,283,276]
def prepare():
    global idx,wt,sd,EXP,CEN,BAS,BK,B0,nI
    e=np.load('etalon.npz');idx,wt,sd=e['idx'],e['wt'],e['sd'];EXP=[k for k in z.files if k.split('_')[0] in GENRES];CEN=centres();RB=bosses(CEN,B);nI=100+len(RB);BAS=np.concatenate([I100,RB,np.stack([z[k] for k in EXP]).astype(float)]);BK=(BAS[:,idx]*wt[None,...,None]).sum(2);B0=(B[idx]*wt[...,None]).sum(1)
u=np.unique(TV);OREILLE={k:u[(B[u,0]*s>7.45)&(B[u,1]>-3.2)&(B[u,1]<4.6)&(np.abs(B[u,2]+.05)<2.95)] for k,s in(('oG',1),('oD',-1))};CRANE=u[B[u,1]>5.5];MENTON=u[(np.abs(B[u,0])<2.2)&(B[u,1]<-5)&(B[u,1]>-8.2)&(B[u,2]>6.5)]
# sommets du nez suivis sur la photo, côté gauche du visage ; l'autre côté est leur miroir
_mir=cKDTree(B);NEZ={k:[_mir.query(B[v]*[-1,1,1])[1],v] for k,v in dict(narine=[5430,5467,5246],aile_bas=[2309,3485,2308],aile_bord=[5200,5203,5211,5212,5223,5214,5208,5313]).items()}
IRIS=[np.unique(F[M==k]) for k in(7,5)];IRIS.sort(key=lambda i:B[i,0].mean());BLANC=[np.unique(F[M==k]) for k in(6,4)];BLANC.sort(key=lambda i:B[i,0].mean())
_j=np.concatenate([np.linspace(B[L68[i]],B[L68[i+1]],12) for i in range(3,13)]);JOUE=u[cKDTree(_j).query(B[u])[0]<.9]
def photo(V): return Image.open(PHOTOS+'/'+V['img']).convert('RGB')
def crane(V):
    """droites qui touchent le haut du crâne, sur un fond uni"""
    im=np.array(photo(V)).astype(int);m=(np.abs(im-150).max(2)>6)&(im.max(2)>4);m[int(min(V[k]['haut'][1] for k in('oD','oG') if k in V))-3:]=0;y,x=np.nonzero(m);A=np.radians([8,25,45,65,90,115,135,155,172]);return [(np.array([np.cos(a),-np.sin(a)]),np.sort(x*np.cos(a)-y*np.sin(a))[-12],np.sin(a)) for a in A]
def trait(P,pas=6.):
    """courbe relevée à la main, le dehors à main gauche : points tous les pas pixels, normale vers le dehors"""
    P=np.array(P,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];s=np.linspace(0,l[-1],max(int(l[-1]/pas),3));q=np.stack([np.interp(s,l,P[:,i]) for i in(0,1)],1);t=np.gradient(q,axis=0);return q,nm(np.c_[t[:,1],-t[:,0]]),None
def charge(S):
    os.makedirs('vues',exist_ok=True);o=[]
    for n,V in S['vues'].items():
        if not os.path.exists(f'vues/{n}.json'): Image.open(PHOTOS+'/'+V['img']).save(f'vues/{n}.png');detecte('vues')
        R=lis(f'vues/{n}.json');V=dict(V,nom=n,ecart=S.get('ecart',0),q=np.array(R['p'])[:,:2],e=R['e'],c=(R['taille'][1]/2,R['taille'][0]/2));[Z.update(trait=trait(Z['pts'])) for Z in V.get('silhouette',())];V.update(io=np.hypot(*(V['q'][33]-V['q'][263])),cib=V['q'].copy(),sup=crane(V) if 'cheveux' in V else []);o.append(V)
    return o
COU=-7.6-1.6*np.clip((B[:,2]-1)/7,0,1);_o=np.zeros(len(B),bool);_o[np.concatenate([*OREILLE.values()])]=True;_f=np.zeros(len(B),bool);_f[u]=True
ZONE=dict(visage=_f&~_o&(B[:,1]>-6)&(B[:,2]>-1),machoire=_f&~_o&(B[:,1]<1)&(B[:,1]>COU)&(B[:,2]>.5),oreille=_o,crane=_f&~_o&(B[:,1]>2));ARETE=np.unique(np.sort(np.concatenate([TV[:,[0,1]],TV[:,[1,2]],TV[:,[2,0]]]),1),axis=0)
def courbe(c,pas):
    """contour relevé → points serrés et normales vers le dehors"""
    c=np.array(c,float);s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))];t=np.linspace(0,s[-1],max(3,int(s[-1]/pas)));p=np.stack([np.interp(t,s,c[:,i]) for i in(0,1)],1);d=np.gradient(p,axis=0);d=np.stack([np.convolve(np.pad(d[:,i],2,'edge'),np.ones(5)/5,'valid') for i in(0,1)],1)
    return p,nm(np.stack([d[:,1],-d[:,0]],1))
def silhouette(V,tout,N,seuil=0):
    """bord apparent de la maille : arêtes où la surface tourne le dos à l'objectif (seuil : ou presque, en cosinus) ; (a, b, part de b), image, normale à l'image"""
    p,f=V['p'],V['f'];R=rot(p[:3]);q=(tout-[0,0,4.])@R.T;n=N@R.T;v=np.stack([-(q[:,0]+p[3]),-(q[:,1]+p[4]),np.exp(p[5])-q[:,2]],1);s=(n*nm(v)).sum(1)-seuil;a,b=ARETE.T;k=s[a]*s[b]<0;a,b=a[k],b[k];t=s[a]/(s[a]-s[b]);uv=proj(tout,p,f,V['c'])[:,:2]
    return a,b,t,uv[a]*(1-t)[:,None]+uv[b]*t[:,None],nm((n[a]*(1-t)[:,None]+n[b]*t[:,None])[:,:2]*[1,-1]+1e-9)
def suit(V,tout,N,pas=.25):
    """chaque point des contours relevés → point du bord apparent le plus proche, de même orientation ; cible en deçà des poils"""
    # vu de face, le dessous de la mâchoire fuit sans se cacher : son trait est là où la peau devient rasante
    E=[silhouette(V,tout,N,k) for k in(0,.2,.4)];cout=np.repeat([0,.2,.4],[len(k[0]) for k in E]);a,b,t,m,n=[np.concatenate(k) for k in zip(*E)];px=V['f']/np.exp(V['p'][5]);o=[]
    for nom,c in V['contour'].items():
        z_=nom.split('_')[0];k=np.nonzero(ZONE[z_][a]&ZONE[z_][b]&((cout==0)|(z_=='machoire')))[0];c,d=courbe(c,pas*px);sens=c-(c.mean(0) if z_=='oreille' else V['q'][1]);d=d*np.sign((d*sens).sum());e=V.get('poils',[0,0,0]);h=np.maximum(0,-d[:,1]);bas=np.maximum(0,d[:,1])**4
        c=c-d*((e[0]*(1-h)+e[1]*h if z_=='crane' else e[2]*bas if z_=='machoire' else 0*h)*px)[:,None];D=np.hypot(*(c[:,None]-m[k][None]).transpose(2,0,1))/px+cout[k];D[(d@n[k].T)<.75]=9;j=D.argmin(1);ok=D[np.arange(len(c)),j]<2.5;o.append((nom,a[k][j][ok],b[k][j][ok],t[k][j][ok],c[ok],d[ok],((c-m[k][j])*d).sum(1)[ok]/px,len(c)))
    return o
# --- ajustement : toutes les vues ensemble, moindres carrés ; chacune garde sa pose, son champ et son expression
def regard(R,ecart,i): a=np.radians(ecart)*(2*i-1);v=R.T@[0,0,1.];return np.array([v[0]*np.cos(a)+v[2]*np.sin(a),v[1],v[2]*np.cos(a)-v[0]*np.sin(a)])
def lignes(V,x,tout):
    """écarts (cm sur la tête) et dérivées : repères, menton, oreilles, crâne"""
    p,f=V['p'],V['f'];ce=np.r_[x,V['w']];Dm=np.exp(p[5]);R=rot(p[:3])
    def bloc(Bk,X,cible,poids,d=None):
        uv=proj(X,p,f,V['c'])[:,:2];q=(X-[0,0,4.])@R.T;D=Dm-q[:,2];g=np.zeros((len(X),2,3));g[:,0,0]=f/D;g[:,1,1]=-f/D;g[:,0,2]=f*(q[:,0]+p[3])/D**2;g[:,1,2]=-f*(q[:,1]+p[4])/D**2
        Jl=np.einsum('nij,knj->nik',g@R,Bk);Jp=np.stack([(proj(X,p+1e-4*(np.arange(6)==j),f*np.exp(1e-4) if j==5 else f,V['c'])[:,:2]-uv)/1e-4 for j in range(6)],-1);J=np.concatenate([Jl[...,:nI],Jp,(uv-V['c'])[...,None],Jl[...,nI:]],-1);r=cible-uv
        if d is not None: r=(r*d).sum(1)[:,None];J=np.einsum('ni,nik->nk',d,J)[:,None]
        k=(poids*Dm/f)[:,None];return (r*k).ravel(),(J*k[...,None]).reshape(-1,J.shape[-1])
    X=B0+np.tensordot(ce,BK,1);w=1/np.hypot(.12,np.minimum(sd,2))*np.clip(V['n']*1.6+.35,.03,1)*V.get('poids',1)*.35;w[468:]*=.5;w[SOURCILS]*=.12;w[MACHOIRE]*=V.get('barbe',1)
    e=np.hypot(*(V['cib']-proj(X,p,f,V['c'])[:,:2]).T)/f*Dm;L=[bloc(BK,X,V['cib'],w*np.minimum(1,.5/np.maximum(e,1e-6))**.5)];uv=proj(tout,p,f,V['c'])[:,:2];g=lambda I,c,w,d:L.append(bloc(BAS[:,I],tout[I],np.array(c,float),np.full(len(I),w),np.array(d,float)))
    if 'menton' in V: g([MENTON[uv[MENTON][:,1].argmax()]],[[0,V['menton']]],4.,[[0,1]])
    for k,s in(('oD',-1),('oG',1)):
        if k not in V: continue
        O=OREILLE[k];q=uv[O];I=[(O[(q[:,0]*s).argmax()],[V[k]['bord'],0],[1,0])]+[(O[i],V[k][a],[0,1]) for a,i in(('haut',q[:,1].argmin()),('bas',q[:,1].argmax())) if a in V[k]];g(*[list(a) for a in zip(*I)][:2],4.*V.get('poids',1),[a[2] for a in I])
    if 'contour' in V:
        for nom,a,b,s,c,d,_,_ in suit(V,tout,V['N']):
            s=s[:,None];r,J=bloc(BAS[:,a]*(1-s)+BAS[:,b]*s,tout[a]*(1-s)+tout[b]*s,c,np.full(len(a),1.),d);w=V.get('trait',1.3)*(.5 if nom[:5]=='crane' else 1)/np.sqrt(1+(r/.4)**2);L.append((r*w,J*w[:,None]))
    if V['sup']:
        I=[];c=[]
        for d,v,h in V['sup']: q=uv[CRANE]@d;i=CRANE[q.argmax()];I.append(i);c.append(uv[i]+d*(v-(V['cheveux'][0]*(1-h)+V['cheveux'][1]*h)*f/Dm-q.max()))
        g(I,c,3.,[a[0] for a in V['sup']])
    for k,(s,c) in dict(narine=(1,-1),aile_bas=(1,1),aile_bord=(0,0)).items():
        for i,I in enumerate(NEZ[k]):
            if k in V and V[k][i] is not None: q=uv[I,s]*(c or 2*i-1);g([I[q.argmax()]],[[V[k][i]]*2],8.,[np.eye(2)[s]])
    if 'sous_nez' in V: g([L68[33]],[[0,V['sous_nez']]],max(8.,2*V.get('main',0)),[[0,1]])
    for k,c in V.get('points',{}).items():
        for s in(0,1):
            if c[s] is not None: g([L68[int(k)]],[[c[s]]*2],c[2] if len(c)>2 else V.get('main',8.),np.eye(2)[[s]])
    for I,c,*k in V.get('bords',()): I=[L68[i] for i in I];c=np.array(c,float);g(I,np.c_[uv[I,0],np.interp(uv[I,0],*c.T)],V.get('main',8.)*(k or [1])[0],np.tile([0,1],(len(I),1)))
    for k,c in V.get('reperes',{}).items():
        for s in(0,1):
            if c[s] is not None: k_=int(k);L.append(bloc(BK[:,[k_]],X[[k_]],np.array([[c[s]]*2],float),np.full(1,5.),np.eye(2)[[s]]))
    if 'machoire' in V:
        m=np.array(V['machoire'],float);I=[];c=[];D_=[]
        for a in np.radians([8,20,35,50,65,80,100,115,130,145,160,172]): d=np.array([np.cos(a),np.sin(a)]);i=JOUE[(uv[JOUE]@d).argmax()];I.append(i);c.append(uv[i]+d*((m@d).max()-uv[i]@d));D_.append(d)
        g(I,c,4.,D_)
    for Z in V.get('silhouette',()):
        # contour dense : chaque point relevé tire à lui le bord de la maille le plus proche tourné du même côté, le long de la normale seulement
        m,d,re=Z['trait'];ok=np.flatnonzero(np.abs(V['rive'][:,2])<.35);ok=ok[Z.get('z',[-99,99])[0]<B[u[ok],2]];O=u[ok];q=uv[O];n2=V['rive'][ok,:2]*[1,-1];n2=n2/(np.linalg.norm(n2,axis=1,keepdims=True)+1e-6);I=[];c=[];D_=[]
        for a,b in zip(m,d):
            e=np.hypot(*(q-a).T)*Dm/f+9*((n2@b)<.75);i=e.argmin()
            if e[i]<Z.get('pres',1.2): I.append(O[i]);c.append(a-b*Z.get('sous',0)*f/Dm);D_.append(b)
        if I: g(I,c,Z.get('poids',2.),D_)
    for i,c in enumerate(V.get('iris',())):
        # l'iris tourne avec l'œil : vers l'objectif, ouvert vers la tempe de l'angle voulu
        o,b=tout[IRIS[i]].mean(0),tout[BLANC[i]];ce_=(b.min(0)+b.max(0))/2;v=regard(R,V['ecart'],i);de=ce_+v*np.linalg.norm(o-ce_)-o;L.append(bloc(BAS[:,IRIS[i]].mean(1)[:,None],(o+de)[None],np.array([c],float),np.full(1,6.)))
    return [np.concatenate(a) for a in zip(*L)]
def lissage():
    """deux bosses voisines tirent ensemble : aucune marche sur une joue"""
    K=np.zeros((nI,nI));o=100;I=[]
    for c in CEN: n=3 if abs(c[0])<.25 else 6;I.append([[o+j*n//3+i for i in range(n//3)] for j in range(3)]);o+=n
    for i,c in enumerate(CEN):
        for j,d in enumerate(CEN[:i]):
            if np.hypot(c[3],d[3])*1.1<np.linalg.norm(np.subtract(c[:3],d[:3])): continue
            for a,b in zip(I[i],I[j]):
                for p,q in zip(a,b): K[p,p]+=1;K[q,q]+=1;K[p,q]-=1;K[q,p]-=1
    return K
def ajuste(VV,tours,lam=.3,x=None,lisse=0,globe=0,taille=0,bosse=1,fond=1,plus=None):
    K=lisse*lissage() if lisse else 0
    # retenue : les bosses plus que les identités, et plus encore en profondeur, que des vues de face ne montrent pas
    ret=np.full(nI,float(lam));o=100
    for c in CEN: n=3 if abs(c[0])<.25 else 6;ret[o:o+n]*=bosse;ret[o+n-n//3:o+n]*=fond;o+=n
    # un globe se déplace, il ne se déforme pas
    for I in map(np.union1d,IRIS,BLANC) if globe else (): D=BAS[:nI,I];D=(D-D.mean(1)[:,None]).reshape(nI,-1);K=K+globe**2/len(I)*D@D.T
    nE=len(EXP);nV=7+nE;N=nI+len(VV)*nV;x=np.zeros(nI) if x is None else x
    for V in VV:
        if 'p' in V: continue
        nom=lambda k:'browInnerUp' if k[:11]=='browInnerUp' else k.replace('_L','Left').replace('_R','Right');q=V['q'];V['f']=V['io']/8.9*V['dist'];a=np.clip((q[1,0]-(q[234,0]+q[454,0])/2)/V['io']*1.6,-.9,.9);V['p']=np.array([0,a,0,(q[1,0]-V['c'][0])/V['f']*V['dist']-7*np.sin(a),-(q[1,1]-V['c'][1])/V['f']*V['dist'],np.log(V['dist'])])
        V['sE']=np.array([.02 if k.split('_')[0] in('jawOpen','mouthLowerDown','mouthUpperUp','noseSneer') and V.get('close') else .04 if k[:5]=='noseS' else .04 if k[:5] in('mouth','jawOp') and V.get('close')==2 else .2 for k in EXP]);V['w']=np.array([V['e'].get(nom(k),0)*.5 for k in EXP])*(V['sE']>=.2);V['pri']=V['w'].copy()
    # une photo ne dit pas la taille d'une tête : l'écart des yeux est donné en cm, leur milieu reste à sa place
    if taille: Y=[L68[i] for i in(36,39,42,45)];h=1e3*np.c_[BAS[:nI,Y[3],0]-BAS[:nI,Y[0],0],BAS[:nI,Y].mean(1)];ecart_=1e3*np.r_[taille-B[Y[3],0]+B[Y[0],0],0,0,0]
    else: h=np.zeros((nI,1));ecart_=np.zeros(1)
    for it in range(tours):
        A=np.diag(np.r_[ret,np.zeros(N-nI)])+np.eye(N)*1e-3;b=np.r_[-ret*x,np.zeros(N-nI)];A[:nI,:nI]+=K;b[:nI]-=np.dot(K,x);A[:nI,:nI]+=h@h.T;b[:nI]+=h@(ecart_-h.T@x)
        for k,V in enumerate(VV):
            tout=B+np.tensordot(np.r_[x,V['w']],BAS,1);V['N']=normales(tout,TV);nv=V['N']@rot(V['p'][:3]).T;V['rive']=nv[u];V['n']=(nv[idx]*wt[...,None]).sum(1)[:,2];r,J=lignes(V,x,tout);(r,J)=(r,J) if plus is None else [np.concatenate(a) for a in zip((r,J),plus(V,x,tout,it))];o=nI+k*nV;c=np.r_[np.arange(nI),np.arange(o,o+nV)];A[np.ix_(c,c)]+=J.T@J;b[c]+=J.T@r
            j=np.arange(o+7,o+nV);A[j,j]+=lam/V['sE']**2;b[j]-=lam*(V['w']-V['pri'])/V['sE']**2;u_=V.get('tenue',.35);A[o+5,o+5]+=1/u_**2;b[o+5]-=(V['p'][5]-np.log(V['dist']))/u_**2
            # vue levée ou baissée : l'inclinaison lue à l'œil, sans quoi le visage se tasse
            if 'penche' in V: A[o,o]+=1/.02**2;b[o]-=(V['p'][0]-V['penche'])/.02**2
        d=np.linalg.solve(A,b);pas=1. if it>3 else .6;x=x+pas*d[:nI];m=.5 if it<9 else 2
        for k,V in enumerate(VV): o=nI+k*nV;V['p']=V['p']+pas*np.clip(d[o:o+6],-m,m);V['f']*=np.exp(pas*np.clip(d[o+5]+d[o+6],-.5,.5));V['w']=np.clip(V['w']+pas*d[o+7:o+nV],-.35,1.)
    return x
def cadre(V): a,b=V['q'].min(0),V['q'].max(0);return (a+b)/2-[0,.05*(b-a)[1]],620/((b-a)[0]*1.9)
def relit(VV,x,dos):
    """repasse le détecteur sur l'argile rendue dans la pose de chaque photo ; écart médian et 90e, sourcils à part"""
    os.makedirs(dos,exist_ok=True);o=[]
    for V in VV: c,k=cadre(V);V['argile']=argile(B+np.tensordot(np.r_[x,V['w']],BAS,1),V['p'],V['f']*k,tuple((np.array(V['c'])-c)*k+310),620)[0];Image.fromarray(V['argile']).save(f"{dos}/{V['nom']}.png")
    detecte(dos)
    for V in VV: c,k=cadre(V);V['ren']=(np.array(lis(f"{dos}/{V['nom']}.json")['p'])-310)/k+c;e=np.delete(np.hypot(*(V['q']-V['ren']).T),SOURCILS)/V['io']*100;o.append((V['nom'],*np.quantile(e,[.5,.9]).round(2).tolist()))
    return o
def traits(VV,x):
    """écart du bord apparent aux contours relevés, en cm : médiane, 90e, part des points trouvés"""
    o={}
    for V in VV:
        if 'contour' in V: T=B+np.tensordot(np.r_[x,V['w']],BAS,1);o[V['nom']]={n:(*np.quantile(np.abs(e),[.5,.9]).round(2).tolist(),round(len(e)/k,2)) for n,*_,e,k in suit(V,T,normales(T,TV)) if len(e)}
    return o
def visage(rang,S):
    VV=charge(S);mu=dict(dict(lam=.3),**S.get('retenue',{}));x=ajuste(VV,12 if 'retenue' in S else 8,**mu);print('écart',relit(VV,x,'tour'),traits(VV,x),flush=True)
    for i in range(S.get('relectures',4)):
        # le détecteur a ses propres biais : sa lecture de l'argile les donne, la cible en est corrigée
        for V in VV: b=V['ren']-proj(B0+np.tensordot(np.r_[x,V['w']],BK,1),V['p'],V['f'],V['c'])[:,:2];V['biais']=b if i==0 else .5*(V['biais']+b);V['cib']=V['q']-V['biais']
        x=ajuste(VV,8,x=x,**mu);print('écart',relit(VV,x,'tour'),traits(VV,x),flush=True)
    P=Image.new('RGB',(1860,620*len(VV)))
    for j,V in enumerate(VV): c,k=cadre(V);r=310/k;a=photo(V).crop(tuple(int(v) for v in(*(c-r),*(c+r)))).resize((620,620));b=Image.fromarray(V['argile']);[P.paste(i,(620*n,620*j)) for n,i in enumerate((a,b,Image.blend(a,b,.5)))]
    P.save(f'argile-{rang}.jpg',quality=90);print('identités : norme',np.linalg.norm(x[:100]).round(1),'max',np.abs(x[:100]).max().round(2),'bosses max',np.abs(x[100:]).max().round(2));np.savez(f'fit-{rang}.npz',x=x,**{V['nom']+'_'+k:V[k] for V in VV for k in('p','f','w','cib')})
def ecrit(rang,S,O):
    d=np.load(f'fit-{rang}.npz');h={k:float(v) for k,v in zip(EXP,d[S['neutre']+'_w']) if S.get('bouche') or k[:3] in('eye','bro')};h.update(S.get('humeur',{}));O['centres']=CEN
    O[rang]=dict(O.get(rang,{}),poids=d['x'][:100].round(3).tolist(),bosses=d['x'][100:].round(3).tolist(),humeur={k:round(v,3) for k,v in h.items() if abs(v)>.02},retouches=S.get('retouches',[]),**({'recul':S['recul']} if 'recul' in S else {}));O[rang].pop('nez',None)
    L=[V for V in charge(S) if 'nez' in V]
    if L: import forme,nez;forme.VISAGES=O;O[rang]['nez']=nez.ancres(forme.visage(rang),L,[(d[V['nom']+'_p'],d[V['nom']+'_f'],V['c']) for V in L],S.get('nez',{}))
def trace(rang,S,O):
    """chaque point du contour : le point de peau vu à cet endroit de la photo, puis son azimut et sa hauteur sur la tête livrée"""
    from visages import CENTRE
    d=np.load(f'fit-{rang}.npz');P0=np.load(f'j{int(rang):02d}-forme.npz')['brut'];VV={V['nom']:V for V in charge(S)};vues={}
    for quoi in('cheveux','barbe','sourcils'):
        O[rang].pop(quoi,None)
        for Z in S.get(quoi,[]):
            v=Z['vue']
            if v not in vues: I,w=_z(proj(B+np.tensordot(np.r_[d['x'],d[v+'_w']],BAS,1),d[v+'_p'],d[v+'_f'],VV[v]['c'])*[2,2,1],TV.astype(np.int64),int(max(VV[v]['c'])*4));y,x=np.nonzero(I>=0);vues[v]=I,w,np.c_[x,y]
            I,w,px=vues[v];o=[]
            for a in Z['pts']: x,y=px[((px-np.array(a)*2)**2).sum(1).argmin()];q=w[y,x]@P0[TV[I[y,x]]]-CENTRE;o.append([round(float(np.degrees(v)),1) for v in(np.arctan2(q[0],q[2]),np.arctan2(q[1],np.hypot(q[0],q[2])))])
            for m in((1,-1) if Z.get('miroir') else (1,)): O[rang].setdefault(quoi,[]).append({'pts':[[q[0]*m,q[1]] for q in o]+Z.get('bas',[]),**{a:Z[a] for a in('flou','dens','long') if a in Z}})
if __name__=='__main__':
    if sys.argv[1]=='etalon': etalon();sys.exit()
    rang=sys.argv[2];S=lis(f'sujet-{rang}.json');prepare()
    if sys.argv[1]=='ajuste': visage(rang,S)
    elif sys.argv[1]=='ombrage': import ombrage;ombrage.ombrage(sys.modules['__main__'],rang,S)
    else: O=lis(SORTIE) if os.path.exists(SORTIE) else {};dict(ecrit=ecrit,trace=trace)[sys.argv[1]](rang,S,O);json.dump(O,open(SORTIE,'w'),separators=(',',':'))
