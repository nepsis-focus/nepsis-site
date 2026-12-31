import os
from PIL import Image,ImageChops
import numpy as np
D=os.environ.get('OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/things/')
W,TOP,H=720,30,450
im=lambda n: Image.open(f'c/{n}.png').convert('RGBA').crop((0,TOP,W,TOP+H))
b=im('blank'); al=np.array(b); solid=al[...,3]>225; r=np.minimum(np.arange(W)/40,1); m=np.minimum(r,r[::-1])[None,:]*np.minimum((H-1-np.arange(H))/30,1)[:,None]
al[...,3]=np.where(solid,al[...,3],al[...,3]*m).astype(np.uint8); Image.fromarray(al).save(D+'count.webp',quality=80,method=6,alpha_quality=80)
diff=sum((np.abs(np.array(im(d)).astype(int)-np.array(b)).max(2)>45).astype(int) for d in range(10))>0
cols=np.where(diff.sum(0)>25)[0]; rows=np.where(diff[:,:].sum(1)>60)[0]; groups=np.split(cols,np.where(np.diff(cols)>20)[0]+1); groups=[g for g in groups if g[-1]-g[0]>50]; print([(g[0],g[-1]) for g in groups],rows[0],rows[-1])
assert len(groups)==3
w=max(g[-1]-g[0] for g in groups)+15; y,h=rows[0]-7,rows[-1]-rows[0]+15; xs=[(g[0]+g[-1])//2-w//2 for g in groups]
xs[1]=(xs[0]+xs[2])//2  # the three stand at equal distances, as nepsis.css places them
s=Image.new('RGB',(w*3,h*10))
for d in range(10):
    for i,x in enumerate(xs): s.paste(im(d).convert('RGB').crop((x,y,x+w,y+h)),(i*w,d*h))
s.save(D+'count-faces.webp',quality=82,method=6)
print('left',[round(x/W*100,3) for x in xs],'top',round(y/H*100,3),'size',round(w/W*100,3),round(h/H*100,3),[os.path.getsize(D+n)//1000 for n in('count.webp','count-faces.webp')])
