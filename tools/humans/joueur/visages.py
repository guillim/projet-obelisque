"""Contours d'un visage ajusté sur repères (T1452) : cheveux, barbe, moustache et sourcils, dessinés en azimut et hauteur (degrés) autour du centre de la tête.
Ils se lisent en tout point de la peau, sans passer par la carte ; visages.json est écrit par ressemble.py."""
import os,json,numpy as np,cv2
VISAGES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'visages.json')))
CENTRE=[0,3.5,0];PAS=8
COIFFES_=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'coiffures.json')))
def trace(k,quoi):
    """contour du visage ajusté ; à défaut, celui que la coiffure dessine elle-même (T1469 : barbe d'un rang sans visage ajusté)"""
    return VISAGES.get(str(k),{}).get(quoi) or COIFFES_.get(str(k),{}).get(quoi)
def _champ(Z,ouvert):
    """carte d'un contour, 8 points par degré, marge de 20 degrés de chaque côté ; une ligne ouverte enferme tout ce qui est derrière et au-dessus d'elle"""
    p=np.array(Z['pts'],float)
    if ouvert: p=np.concatenate([p,[[p[-1,0],-90],[200,-90],[200,90],[-200,90],[-200,-90],[p[0,0],-90]]])
    a=np.zeros((180*PAS,400*PAS),np.float32);cv2.fillPoly(a,[np.round(np.c_[p[:,0]+200,90-p[:,1]]*PAS*16).astype(np.int32)],1.,cv2.LINE_AA,4);f=Z['flou']/9*57.3*PAS
    return cv2.GaussianBlur(a,(0,0),max(f,.5))
def dessin(k,quoi,p):
    """densité (0 à 1) et longueur (cm) du poil dessiné, en chaque point p de la tête"""
    q=np.asarray(p,float)-CENTRE;az=np.degrees(np.arctan2(q[...,0],q[...,2]));h=np.degrees(np.arctan2(q[...,1],np.hypot(q[...,0],q[...,2])));s=az.shape;n=az.size;plan=lambda a:np.pad(a.ravel(),(0,-n%1024)).reshape(-1,1024).astype(np.float32);az,h=plan(az),plan(h)
    D=np.zeros(az.shape);L=np.zeros(az.shape);W=np.full(az.shape,1e-6)
    for Z in trace(k,quoi): d=cv2.remap(_champ(Z,quoi=='cheveux'),(az+200)*PAS,(90-h)*PAS,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);L+=d*d*Z.get('long',0);W+=d*d;D=np.maximum(D,d*Z.get('dens',1))
    return D.ravel()[:n].reshape(s),(L/W).ravel()[:n].reshape(s)
