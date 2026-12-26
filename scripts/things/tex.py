import numpy as np
from PIL import Image
rng=np.random.default_rng(7); S=512
def noise(beta,s=S,ax=(1,1)):
    f=np.fft.fft2(rng.standard_normal((s,s))); y,x=np.meshgrid(np.fft.fftfreq(s),np.fft.fftfreq(s),indexing='ij')
    r=np.sqrt((x*ax[0])**2+(y*ax[1])**2); r[0,0]=1; f*=r**(-beta); f[0,0]=0; n=np.real(np.fft.ifft2(f)); return n/n.std()
def light(h,k): # bump lit from the top left, seamless
    return (h-np.roll(h,(1,1),(0,1)))*k
def save(v,name,q=60):
    # v: signed -1..1 → white or dark at that alpha
    a=np.clip(np.abs(v),0,1); im=np.zeros((S,S,4),np.uint8); im[...,:3]=np.where(v[...,None]>0,np.array([255,226,190]),np.array([28,7,0])); im[...,3]=(a*255).astype(np.uint8)
    Image.fromarray(im).save(name,'WEBP',quality=q,alpha_quality=40,method=6)
plaster=noise(1.6)*.045+light(noise(1.15),.10)+noise(.3)*.018
trowel=noise(1.5,ax=(1,5)); plaster+=light(trowel,.16)
save(plaster,'plaster.webp')
fib=np.zeros((S,S))
for _ in range(900):
    x,y=rng.integers(0,S,2); a=rng.uniform(0,np.pi); L=rng.integers(8,34); c=rng.uniform(-.05,.05); v=rng.choice([-1,1])*rng.uniform(.08,.2)
    for t in range(L): fib[int(y+t*np.sin(a+c*t))%S,int(x+t*np.cos(a+c*t))%S]=v
save(noise(1.0)*.03+fib+noise(0)*.02,'paper.webp')
save(light(noise(.7),.055)+noise(1.8)*.03,'felt.webp')
import os
for f in('plaster','paper','felt'): print(f,os.path.getsize(f+'.webp'))
def grey(v,name,k,q):
    im=np.clip(128+v*k,0,255).astype(np.uint8); Image.fromarray(im).convert('RGB').save(name,'WEBP',quality=q,method=6); print(name,os.path.getsize(name))
grey(plaster,'plaster.webp',230,42); grey(noise(1.0)*.03+fib*.75,'paper.webp',330,42); grey(light(noise(.9),.12)+noise(1.8)*.05,'felt.webp',230,34)
