"""Repères et expressions d'un visage sur des images (T1452). Lancé par ressemble.py avec son propre Python (RESSEMBLE_OUTIL), à part des autres outils.
Détecteur et modèle (face_landmarker.task) restent hors du dépôt. python reperes.py <dossier d'images png>  →  <image>.json, en pixels de l'image."""
import sys,os,glob,json,numpy as np,mediapipe as mp
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import FaceLandmarker,FaceLandmarkerOptions
from PIL import Image
D=FaceLandmarker.create_from_options(FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=os.environ.get('RESSEMBLE_MODELE','face_landmarker.task')),output_face_blendshapes=True,num_faces=1,min_face_detection_confidence=.2,min_face_presence_confidence=.2))
for f in sorted(glob.glob(sys.argv[1]+'/*.png')):
    m=Image.open(f).convert('RGBA');b=Image.new('RGBA',m.size,(150,150,150,255));b.alpha_composite(m);im=np.ascontiguousarray(b.convert('RGB'));h,w=im.shape[:2];r=D.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=im))
    if not r.face_landmarks: print('aucun visage',f);continue
    json.dump(dict(taille=[h,w],p=[[round(p.x*w,2),round(p.y*h,2)] for p in r.face_landmarks[0]],e={b.category_name:round(b.score,4) for b in r.face_blendshapes[0]}),open(f[:-4]+'.json','w'))
