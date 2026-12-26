import glob,os,sys
from PIL import Image
import numpy as np
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/things/'); os.makedirs(D,exist_ok=True)
S=440; SCALE={'books':1.0}
for n in sorted({os.path.basename(f)[:-7] for f in glob.glob('o/*-07.png')}):
    fr=sorted(glob.glob(f'o/{n}-*.png')); a=np.array(Image.open(f'o/{n}-07.png'))[...,3]>225
    low=max(np.where((np.array(Image.open(f))[...,3]>225).any(1))[0].max() for f in (fr if len(fr)==15 else [f'o/{n}-07.png']))
    top=int(low+14-S); 
    def cut(f,s=S):
        im=Image.open(f); c=Image.new('RGBA',(S,S)); c.paste(im,(-20,-top)); 
        # soften the outer edge of the shadow so it never ends in a line
        al=np.array(c); m=np.ones((S,S)); r=np.minimum(np.arange(S)/26,1); m*=np.minimum(r,r[::-1])[None,:]; m*=np.minimum((S-1-np.arange(S))/12,1)[:,None]
        solid=al[...,3]>225; al[...,3]=np.where(solid,al[...,3],al[...,3]*m).astype(np.uint8); c=Image.fromarray(al); return c if s==S else c.resize((s,s),Image.LANCZOS)
    cut(f'o/{n}-07.png').save(D+n+'.webp',quality=80,method=6,alpha_quality=80)
    if len(fr)==15:
        st=Image.new('RGBA',(400*15,400))
        for i,f in enumerate(fr): st.paste(cut(f,400),(i*400,0))
        st.save(D+n+'-turn.webp',quality=60,method=5,alpha_quality=60)
    print(n,len(fr),os.path.getsize(D+n+'.webp')//1000,os.path.getsize(D+n+'-turn.webp')//1000 if os.path.exists(D+n+'-turn.webp') else '-')
b=Image.open('d/body.png'); W=900
b.save(D+'dial.webp',quality=82,method=6,alpha_quality=80); print('dial',b.size,os.path.getsize(D+'dial.webp')//1000)
s=Image.open('d/stud.png').resize((160,160),Image.LANCZOS); al=np.array(s); yy,xx=np.mgrid[0:160,0:160]; r=np.hypot(xx-80,yy-80); al[...,3]=(al[...,3]*np.clip((78-r)/14,0,1)).astype(np.uint8); s=Image.fromarray(al); s.save(D+'dial-stud.webp',quality=85); print('stud',os.path.getsize(D+'dial-stud.webp')//1000)
k=sorted(glob.glob('d/knob-*.png'))
if len(k)==9:
    ims=[Image.open(x) for x in k]; w,h=ims[0].size; st=Image.new('RGB',(w*9,h))
    for i,x in enumerate(ims): st.paste(x.convert('RGB'),(i*w,0))
    st.save(D+'dial-knob.webp',quality=76,method=6); print('knob',w,h,os.path.getsize(D+'dial-knob.webp')//1000)
for t in('plaster','paper','felt'): Image.open(t+'.webp').save(D+t+'.webp',quality=40,method=6)
p=Image.open('plank.png').convert('RGBA'); a=np.array(p)[...,3]; r=np.where(a.max(1)>200)[0]; p=p.crop((0,r.min(),1920,r.max()+1)).convert('RGB'); p.save(D+'plank.webp',quality=70,method=6); print('plank',p.size,os.path.getsize(D+'plank.webp')//1000)
