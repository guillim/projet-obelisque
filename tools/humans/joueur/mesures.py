"""Les mesures d'un visage, photo | maillage livré, dans la même pose et le même champ (T1456) ; toutes rapportées à l'écart des coins externes des yeux de la vue.
  mesures.py <rang> [autre.npz …] <jNN-forme.npz>   la dernière forme est celle du calage, les autres sont reposées sur les yeux, le nez et la bouche ; lit sujet-<rang>.json (relevés à la main : points, bords, contour, sourcils) et fit-<rang>.npz ; aucun détecteur, aucune photo ouverte"""
import sys,json,numpy as np
import ressemble as R
from ressemble import L68,TV,NEZ,suit,normales,_z,proj
R.prepare()
def bord(c,y,g):
    """abscisse d'un contour à la hauteur y, côté g (-1 gauche de l'image, 1 droite)"""
    x=[a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a,b in zip(c[:-1],c[1:]) if (a[1]-y)*(b[1]-y)<=0 and a[1]!=b[1]];return max(x,key=lambda v:v*g) if x else np.nan
def photo(V):
    """relevés de la photo"""
    P={int(k):np.array(v,float) for k,v in V['points'].items()};b={tuple(i):np.array(c,float) for i,c,*_ in V['bords']};o={'io':P[45][0]-P[36][0]}
    h=lambda i:[c for k,c in b.items() if i in k][0];haut=lambda i:h(i)[:,1].min();bas=lambda i:h(i)[:,1].max()
    for n,(a,c) in dict(g=(37,41),d=(43,47)).items(): o['ouverture '+n]=bas(c)-haut(a);o['haut '+n]=haut(a)
    o['œil g large']=P[39][0]-P[36][0];o['œil d large']=P[45][0]-P[42][0];o['entre les yeux']=P[42][0]-P[39][0];o['yeux → sous le nez']=V['sous_nez']-np.mean([P[36][1],P[45][1],P[39][1],P[42][1]])
    o['ailes du nez']=V['aile_bord'][1]-V['aile_bord'][0];o['bouche']=P[54][0]-P[48][0];return o,P,b
def mesh(P,V,d,nom):
    p,f=d[nom+'_p'],d[nom+'_f'];uv=proj(P,p,f,V['c'])[:,:2];q=uv[L68]
    o={'io':q[45,0]-q[36,0]}
    # œil ouvert : ce que les paupières laissent voir du globe, compté sur l'image
    c=uv[L68[36:48]].mean(0);k=1400/(q[45,0]-q[36,0]);I,_=_z(proj(P,p,f*k,(700+(V['c'][0]-c[0])*k,700+(V['c'][1]-c[1])*k)),TV.astype(np.int64),1400);g=np.isin(R.M[np.isin(R.M,range(8))],(4,5,6,7))[np.maximum(I,0)]&(I>=0)
    for n,a in(('g',g[:,:700]),('d',g[:,700:])): y=np.nonzero(a.sum(1)>20)[0];o['ouverture '+n]=(y[-1]-y[0])/k;o['haut '+n]=c[1]+(y[0]-700)/k
    o['œil g large']=q[39,0]-q[36,0];o['œil d large']=q[45,0]-q[42,0];o['entre les yeux']=q[42,0]-q[39,0];o['yeux → sous le nez']=q[33,1]-q[[36,39,42,45],1].mean();e=[uv[I,0] for I in NEZ['aile_bord']];o['ailes du nez']=e[1].max()-e[0].min();o['bouche']=q[54,0]-q[48,0];return o,uv,q
def table(rang,fichiers):
    S=json.load(open(f'sujet-{rang}.json'));d=np.load(f'fit-{rang}.npz');VV={V['nom']:V for V in R.charge(S)};n0=S['neutre'];T=[];bruts=[np.load(f)['brut'] for f in fichiers]
    for nom,V in VV.items():
        if 'points' not in V: continue
        a,P,b=photo(V);io=a['io'];cols=[]
        for X,F_ in zip(bruts,fichiers):
            X=X+np.tensordot(d[nom+'_w']-d[n0+'_w'],R.BAS[R.nI:],1);D={nom+'_p':recale(X,V,d,nom) if F_!=fichiers[-1] else d[nom+'_p'],nom+'_f':d[nom+'_f']}
            m,uv,q=mesh(X,V,D,nom)
            if nom==n0: m['lèvre haute']=q[62,1]-q[51,1];m['lèvre basse']=q[57,1]-q[66,1]
            W=dict(V,p=D[nom+'_p'],f=float(D[nom+'_f']));px=W['f']/np.exp(W['p'][5]);o=[l for l in suit(W,X,normales(X,TV),.05) if l[0]=='machoire'][0];c,e=o[4],o[6]*px
            # largeurs : le bord apparent qui répond au contour relevé, à la même hauteur
            for y,l in V.get('largeurs',[]):
                x=[]
                for g in(-1,1): j=np.nonzero(o[5][:,0]*g>.2)[0];i=j[np.abs(c[j,1]-y).argmin()];x.append(c[i,0]-e[i]/o[5][i,0])
                m[l]=x[1]-x[0];a[l]=bord(c,y,1)-bord(c,y,-1)
            i=c[:,1].argmax();m['yeux → menton']=c[i,1]-e[i]-q[[36,39,42,45],1].mean();a['yeux → menton']=c[i,1]-np.mean([P[i][1] for i in(36,39,42,45)]);cols.append({k:v/m['io'] for k,v in m.items()})
        if nom==n0: x=(P[48][0]+P[54][0])/2;y=[np.interp(x,*b[i].T) for i in((49,50,51,52,53),(61,62,63,65,66,67),(55,56,57,58,59))];a['lèvre haute']=y[1]-y[0];a['lèvre basse']=y[2]-y[1]
        # sourcils et lisière sont posés sur la maille par le rayon même de la photo : seul l'œil, dessous, peut s'en écarter
        h=[a.pop('haut g'),a.pop('haut d')];b0=[np.sort(np.array(Z['pts'])[:,1])[-5:].mean() for Z in S['sourcils']] if nom==n0 and len(S.get('sourcils',()))==2 else None
        for z,q in((a,io),*((c,1) for c in cols)):
            g=[z.pop('haut g')*io,z.pop('haut d')*io] if q==1 else h
            if b0: z['sourcil → paupière']=(np.mean(g)-np.mean(b0))*q/io
        for z in(a,*cols): z['ouverture des yeux']=(z.pop('ouverture g')+z.pop('ouverture d'))/2;z['largeur des yeux']=(z.pop('œil g large')+z.pop('œil d large'))/2
        for k in a:
            if k!='io': v=a[k]/io;T.append((nom,k,v,*[c.get(k,np.nan) for c in cols]))
    return T
def recale(X,V,d,nom):
    """pose d'une forme étrangère au calage : celle de la vue, ramenée sur les coins des yeux, le nez et la bouche"""
    from scipy.optimize import least_squares
    I=[36,39,42,45,33,48,54];c=np.array([V['points'].get(str(i),[np.nan]*2) for i in I],float);c[4]=[np.nan,V['sous_nez']];f=lambda x:np.nan_to_num((proj(X[[L68[i] for i in I]],x[:6],d[nom+'_f'],V['c'])[:,:2]-c)).ravel();return least_squares(f,d[nom+'_p']).x
if __name__=='__main__':
    for v,k,a,*c in table(sys.argv[1],sys.argv[2:]): print(f'{v:4} {k:22} {a:.3f} |',' | '.join(f'{x:.3f} {100*(x/a-1):+5.1f} %' for x in c))
