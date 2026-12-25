import json,os,numpy as np
from PIL import Image,ImageFilter
os.makedirs('assets/share',exist_ok=True)
W,H=1200,630;y,x=np.mgrid[0:H,0:W];d=np.clip(1-np.hypot((x-W/2)/(W*.42),(y-H*.48)/(H*.62)),0,1)**1.2
bg=np.array([46,33,27])+(np.array([96,78,68])-np.array([46,33,27]))*d[...,None]*.9;bg*= (1-.35*np.clip((y/H-.62)/.38,0,1))[...,None]
base=Image.fromarray(bg.astype('uint8'));t=0
for p in json.load(open('data/catalog.json',encoding='utf8'))['products']:
    u=p.get('img') or ''
    if '-cut' not in u or not os.path.exists(u): continue
    a=Image.open(u).convert('RGBA');k=min(720/a.width,490/a.height,2.2);a=a.resize((round(a.width*k),round(a.height*k)),Image.LANCZOS)
    im=base.copy();X=(W-a.width)//2;Y=60+490-a.height if a.height>300 else (H-a.height)//2
    sh=Image.new('L',(W,H),0);from PIL import ImageDraw;ImageDraw.Draw(sh).ellipse([X+10,Y+a.height-14,X+a.width-10,Y+a.height+18],fill=190);sh=sh.filter(ImageFilter.GaussianBlur(12))
    im.paste((16,9,7),(0,0),sh);im.paste(a,(X,Y),a);o='assets/share/'+os.path.basename(u).replace('.webp','.jpg');im.save(o,quality=84,optimize=True);t+=os.path.getsize(o)
print(len(os.listdir('assets/share')),t//1024,'KB')
