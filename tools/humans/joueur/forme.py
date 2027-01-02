"""Forme d'une tête de joueur (T1402) : mélange inventé des formes d'identité ICT-FaceKit (MIT), retouches mesurées, asymétrie, maille deux fois plus fine.
Usage, dans le dossier de travail (formes.npz et topo.npz de tete/charge.py) : ICT=<copie> python forme.py <nom>. Sort <nom>-forme.npz."""
import os,sys,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scipy.spatial import cKDTree
from visages import VISAGES
from outils import *
from joueurs import FORMES,REGARD
import regard,nez
ICT=os.environ.get('ICT','');z=np.load('formes.npz')
def maille():
    """quadrilatères de peau (visage puis crâne), places de carte comprises"""
    Q,QT,M=[],[],[];vt=[];m=''
    for l in open(os.path.join(ICT,'FaceXModel/generic_neutral_mesh.obj')):
        if l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('usemtl'): m=l.split()[1]
        elif l.startswith('f ') and m in('M_Face','M_BackHead'):
            c=[t.split('/') for t in l.split()[1:]];a=[int(t[0])-1 for t in c];b=[int(t[1])-1 for t in c]
            if len(a)==3: a.append(a[2]);b.append(b[2])
            Q.append(a);QT.append(b);M.append(m=='M_BackHead')
    return np.array(Q),np.array(QT),np.array(M).astype(int),np.array(vt)
L68=json.load(open(os.path.join(ICT,'FaceXModel/vertex_indices.json')))['idx_to_landmark_verts'] if ICT else None
# Les retouches sont des longueurs en centimètres ajoutées à la forme tirée : la plus petite combinaison de formes d'identité qui les donne.
TETES={
 'a':dict(graines=((211,.62),(208,.5),(217,.22)),nez=.62,narine=.1,levres=.52,machoire=.25,menton=.15,yeux=.06,cou=1.07,
          humeur=dict(browDown_L=.22,browDown_R=.30,eyeSquint_L=.30,eyeSquint_R=.22,eyeBlink_L=.33,eyeBlink_R=.28,mouthRollLower=-.14,mouthPucker=.06,mouthShrugLower=.05,mouthDimple_L=.20,mouthDimple_R=.26,mouthSmile_R=.10,mouthSmile_L=.05,cheekSquint_L=.15,cheekSquint_R=.1),graine=5),
 'b':dict(graines=((205,.66),(203,.42),(219,.3)),nez=.0,narine=.0,levres=.12,machoire=.55,menton=.35,yeux=.02,cou=1.05,
          humeur=dict(browDown_L=.42,browDown_R=.34,eyeSquint_L=.30,eyeSquint_R=.40,eyeBlink_L=.25,eyeBlink_R=.31,mouthRollLower=-.12,mouthPucker=.03,mouthDimple_L=.16,mouthDimple_R=.13,mouthSmile_L=.05,mouthSmile_R=.04,cheekSquint_L=.12,cheekSquint_R=.2),graine=9)}
def humeur(g):
    """regard posé, un peu différent pour chacun : mêmes mouvements que a et b"""
    r=np.random.default_rng(g+7);K=dict(browDown=.3,eyeSquint=.28,eyeBlink=.27,mouthDimple=.17,mouthSmile=.07,cheekSquint=.13)
    return {**{k+c:v*r.uniform(.6,1.35) for k,v in K.items() for c in('_L','_R')},'mouthRollLower':-.12*r.uniform(.5,1.3),'mouthPucker':r.uniform(0,.1)}
TETES.update({'j%02d'%k:dict(graines=((F['graine'],.95),),mesures=F['mesures'],menton=F['menton'],cou=1.,humeur=humeur(F['graine']),graine=F['graine']) for k,F in FORMES.items()})
# T1452 : visages ajustés sur repères (ressemble.py). poids : les 100 identités ICT ; bosses : retouches lisses en cm ; humeur : regard au repos
def bosses(centres,B):
    """retouches locales : bosses gaussiennes par paires, un peu de dissymétrie ; (x, y, z, rayon) -> déplacements unité"""
    O=[]
    for *a,s in centres:
        a=np.array(a);g=np.exp(-((B-a)**2).sum(1)/(2*s*s))[:,None];h=np.exp(-((B-a*[-1,1,1])**2).sum(1)/(2*s*s))[:,None];k=.16*min(1,s)
        for j in range(3):
            e=np.eye(3)[j];m=e*[-1,1,1]
            if abs(a[0])<.25: O.append(g*e*(k if j else .05))
            else: O+=[(g*e+h*m)*k,(g*e-h*m)*.05]
    return np.stack(O)
def ferme(P):
    """lèvres closes : un peu de mâchoire ouverte retirée, jusqu'à la fente du modèle neutre"""
    f=lambda A: A[[L68[i] for i in(61,62,63)],1].mean()-A[[L68[i] for i in(67,66,65)],1].mean()
    return P-z['jawOpen']*((f(P)-.07)/f(z['jawOpen']))
def retouche(P,L):
    """retouches à l'œil : (centre, rayons, agrandissement, glissement) ; cote -1 ou 1 : seulement sous le centre, ou au-dessus ; miroir : part rendue symétrique"""
    for R in L:
        q=P-R['centre'];w=np.exp(-.5*((q/R['rayons'])**2).sum(1))
        if 'cote' in R: w=w*(q[:,1]*R['cote']>0)
        if 'miroir' in R: m=cKDTree(z['base']).query(z['base']*[-1,1,1])[1];P=P+(w*R['miroir'])[:,None]*((P[m]*[-1,1,1]-P)/2);continue
        P=P+w[:,None]*(q*(np.array(R['fois'])-1)+R.get('glisse',0))
    return P
def visage(k):
    V=VISAGES[str(k)];B=z['base'].astype(float);P=B+sum(z['identity%03d'%i]*c for i,c in enumerate(V['poids']))+np.tensordot(np.array(V['bosses']),bosses(VISAGES['centres'],B),1)
    for h,w in V['humeur'].items(): P=P+z[h]*w
    P=retouche(ferme(P),V.get('retouches',[]));return nez.pose(P,V['nez']) if 'nez' in V else P
def tirage(s): r=np.random.default_rng(s);return np.array([np.clip(r.normal(),-1.6,1.6)*np.exp(-k/60) for k in range(60)])
def mesure(R,c,I):
    """T1450 : amène le tirage aux mesures voulues, par la plus petite combinaison de formes d'identité"""
    B=z['base'].astype(float);d=lambda a,b,x:np.r_[I[:,L68[a],x]-I[:,L68[b],x],B[L68[a],x]-B[L68[b],x]]
    A=np.stack([d(35,31,0),d(51,62,1)+d(66,57,1),d(12,4,0),d(27,8,1),d(15,1,0),d(37,41,1)+d(43,47,1),d(54,48,0),d(8,33,2)]);v=np.r_[R['mesures'],0]-A[:,60]-A[:,:60]@c;v[7]=R['menton'];A=A[:,:60]
    w=1/(np.abs(c)*.3+.8);return c+(A.T*w[:,None])@np.linalg.solve(A@(A.T*w[:,None])+np.eye(8)*.02,v)
def tete(nom):
    R=TETES[nom];I=np.stack([z['identity%03d'%k] for k in range(60)]);c=sum(tirage(s)*a for s,a in R['graines'])
    d=lambda a,b,x:I[:,L68[a],x]-I[:,L68[b],x]
    if 'mesures' in R: c=mesure(R,c,I)
    else:
        # largeur du nez, hauteur des narines, épaisseur des lèvres, largeur de la mâchoire, avancée du menton, ouverture des yeux
        A=np.stack([d(35,31,0),d(33,30,1),(I[:,L68[51],1]-I[:,L68[62],1])+(I[:,L68[66],1]-I[:,L68[57],1]),d(12,4,0)+d(11,5,0)*.5,I[:,L68[8],2]-I[:,L68[33],2],d(37,41,1)+d(43,47,1)]);v=np.array([R['nez'],R['narine'],R['levres'],R['machoire'],R['menton'],R['yeux']])
        poids=1/np.maximum(np.abs(c)*.3+.8,.1);c=c+(A.T*(1/poids)[:,None])@np.linalg.solve(A@(A.T*(1/poids)[:,None]),v)
    print(nom,'formes : plus grand poids',np.abs(c).max().round(2))
    P=z['base'].astype(float)+np.tensordot(c,I,1)
    for k,w in R['humeur'].items(): P=P+z[k]*w
    return P,R
def asym(P,R):
    """le côté gauche n'est pas le droit : champ lisse de un à deux millimètres, nez et menton à peine déviés"""
    g=R['graine'];b=np.stack([bruit(P/9+3.1*i,g+40+i) for i in range(3)],1);D=b*[.16,.16,.10]
    y=P[:,1];av=sm(2,9,P[:,2]);D[:,0]+=av*.11*np.exp(-((y+1.2)/1.6)**2)*(1 if g%2 else -1);D[:,0]-=av*.08*np.exp(-((y+6.5)/1.8)**2)*(1 if g%2 else -1);return P+D
def cou(P,R):
    """cou de sportif : plus large, muscles du cou, pomme d'Adam et clavicules marqués"""
    y=P[:,1];w=sm(-4.5,-9.5,y)*sm(-19,-14,y);c=np.array([0,0,1.2]);r=P-c;k=1+(R['cou']-1)*w;P=P.copy();P[:,0]=r[:,0]*k;P[:,2]=c[2]+r[:,2]*(1+(k-1)*.5);return P
def joint(P):
    """T1450 : bas du cou de la tête b pour tous, un seul maillot va à chacun ; fondu sous la mâchoire et derrière l'oreille"""
    B,R=tete('b');B=cou(asym(B,R),R);b=z['base'];h=-7.6-1.6*sm(1,8,b[:,2]);w=sm(h,h-5,b[:,1])[:,None];return P*(1-w)+B*w
def relief(P,N,g):
    """reliefs de chair de un à trois millimètres, sur la maille fine"""
    x,y,zz=P.T;s=np.sign(x);ax=np.abs(x);h=np.zeros(len(P));av=sm(0,.5,N[:,2]+.35)
    # sterno-mastoïdien : de derrière l'oreille à la fourchette du sternum
    t=np.clip((y+6.)/(-15.5+6.),0,1);cx=7.3*(1-t)**1.15+1.2*t;d=(ax-cx)/(1.05-.25*t);w=sm(-6.5,-9,y)*sm(-17.,-15.2,y)
    h+=.20*w*np.exp(-d*d)*av-.10*w*np.exp(-((ax-cx+1.6)/.8)**2)*av*sm(.1,.5,t)
    # pomme d'Adam et gorge
    h+=.24*np.exp(-(x/.85)**2-((y+11.)/1.)**2)*av+.06*np.exp(-(x/1.1)**2-((y+13.)/1.4)**2)*av
    # trachée : creux au-dessus du sternum
    h-=.28*np.exp(-(x/1.1)**2-((y+16.2)/1.)**2)*av
    return P+N*h[:,None]
def bouche(P,g):
    """ligne des lèvres en arc, jamais droite : tubercule du milieu, creux de part et d'autre, coins rentrés et adoucis"""
    c=(P[L68[62]]+P[L68[66]])/2;d=(P[L68[54]]-P[L68[48]])[0]/2;x=(P[:,0]-c[0])/d;w=np.exp(-((P[:,1]-c[1])/.85)**2)*sm(1.5,.9,np.abs(x))*sm(8,10,P[:,2]);P=P.copy()
    P[:,1]+=w*.65*(-.085*np.exp(-(x/.22)**2)+.055*np.exp(-((np.abs(x)-.45)/.2)**2)-.075*np.exp(-((np.abs(x)-.95)/.22)**2)+.02*bruit(np.c_[x*2.2,x*0,x*0],g+71));return P
def sphere(q):
    a=np.linalg.lstsq(np.c_[2*q,np.ones(len(q))],(q**2).sum(1),rcond=None)[0];return a[:3],np.sqrt(a[3]+(a[:3]**2).sum())
if __name__=='__main__':
    nom=sys.argv[1];Q,QT,M,vt=maille();R=TETES[nom];vrai=nom[1:].isdigit() and str(int(nom[1:])) in VISAGES
    if vrai: P=joint(cou(visage(int(nom[1:])),R))
    else: P,R=tete(nom);P=cou(asym(P,R),R);P=bouche(joint(P) if 'mesures' in R else P,R['graine'])
    V=vt-np.floor(vt*(1-1e-6))
    # globes : sphère passant par le blanc de l'œil ; recul (cm, propre au visage) : ce qu'il faut pour qu'elle ne perce pas la paupière basse (T1456)
    t=np.load('topo.npz');G=[]
    for k in(4,6): q=P[np.unique(t['F'][t['M']==k])];cc=sphere(q);G.append([*(cc[0]-[0,0,VISAGES[nom[1:].lstrip('0')].get('recul',0) if vrai else 0]),cc[1]])
    o=(np.array(G[0][:3])+np.array(G[1][:3]))/2;plus={}
    if vrai and int(nom[1:]) in REGARD: P,O=regard.paupieres(P,np.array(G),REGARD[int(nom[1:])],z['base'],t['M'],t['F']);plus=dict(regard=O)
    S,Q2=catmull(Q,len(P));ST,QT2=catmull(QT,len(V))
    # places de carte : moyennes simples, pour que les îlots gardent leur bord
    P2=S@P;nv=len(V);e,_=quads(QT,nv);u=np.unique(np.sort(e,1),axis=0);qn=np.where(QT[:,3]==QT[:,2],3,4);V2=np.concatenate([V,V[u].mean(1),np.stack([(V[QT[:,:3]].sum(1)+V[QT[:,3]]*(qn==4)[:,None])[:,k]/qn for k in(0,1)],1)])
    tr3=Q[:,3]==Q[:,2];M2=np.concatenate([M]*3+[M[~tr3]]);T=tri(Q2);N=normales(P2,T);P2=relief(P2,N,R['graine']);N=normales(P2,T)
    L=P[L68]
    np.savez(f'{nom}-forme.npz',P=P2,N=N,Q=Q2,QT=QT2,M=M2,V=V2,globes=np.array(G),reperes=L,rang=np.array(L68),brut=P,**plus)
    print(nom,'sommets',len(P2),'triangles',len(T),'globes',np.round(G,2).tolist())
    if len(sys.argv)>2:
        from PIL import Image
        cy=float(P2[:,1].max())-13;Image.fromarray(np.hstack([rendu(P2,T,y,0,640,28,(0,cy,0),N=N) for y in(0,-38,-90)])).save(sys.argv[2],quality=90)
