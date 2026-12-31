from kit import *
import kit
def rings(m,r=.52,t=.13,z=0):
    # the brand mark: three interlocked rings
    d=.42
    for i,a in enumerate((90,210,330)):
        torus(r,t,m[i%len(m)] if isinstance(m,list) else m,(d*math.cos(R(a)),0,z+d*math.sin(R(a))+.0),(90,0,0)).rotation_euler=(R(90+10),R(0),R(9 if i==0 else (-9 if i==1 else 0)))
def timer():
    lathe([(0,0),(.95,0),(1.06,.06),(1.1,.3),(1.04,.52),(.9,.62),(.0,.62)],terracotta('ember'),(0,.18,1.1),(90,0,0))
    grips(.66,.3,24,(0,-.44-.13,1.1)); 
    cyl(.6,.06,glaze('apricot',.4),(0,-.75,1.1),(90,0,0),.03)
    box((.09,.05,.34),ink(),(0,-.79,1.1+.36),r=.02)
    for i in range(12):
        a=R(i*30); box((.045 if i%3 else .07,.04,.14 if i%3 else .2),paper('cream'),(.9*math.sin(a),-.45,1.1+.9*math.cos(a)),(0,math.degrees(a),0),r=.015)
    for x in(-.6,.6): ball(.17,wood('darkwood'),(x,.05,.13))
def grips(r,h,n,loc,m=None,rot=0):
    m=m or glaze('apricot',.4)
    pts=[]
    for i in range(n*8):
        a=2*math.pi*i/(n*8); rr=r+.028*math.cos(n*a); pts.append((rr*math.cos(a+rot),rr*math.sin(a+rot)))
    o=poly(pts,h,m,loc,(90,0,0),.0)
    for p in o.data.polygons: p.use_smooth=False
    b=o.modifiers.new('b','BEVEL'); b.width=.03; b.segments=3; b.limit_method='ANGLE'; b.angle_limit=R(60); return o
def phone():
    box((2.3,2.6,.16),cloth('brandy'),(0,0,.08),r=.07)
    box((1.06,2.1,.13),mat('night',.32,.03,40,coat=.3),(0,0,.24),(0,0,14),r=.1,seg=8)
    c=box((.42,.42,.06),mat('cocoa',.3,0,coat=.6),(-.1,.72,.32),(0,0,14),r=.05)
    for dx,dy in((-.02,.82),(-.18,.62)): cyl(.085,.05,mat('night',.08,0,coat=1),(dx-.02,dy-.02,.36),b=.015)
    for i,a in enumerate((90,210,330)): torus(.15,.03,mat('apricot',.35,0),(.06+.1*math.cos(R(a)),-.1+.1*math.sin(R(a)),.31)).scale=(1,1,.35)
def bowl():
    lathe([(0,.1),(.42,.1),(.5,.0),(.55,.0),(.8,.22),(1.05,.62),(1.12,1.0),(1.08,1.03),(1.04,1.0),(.96,.62),(.7,.28),(0,.2)],glaze('bronze',1,'night'))
    lathe([(0,.72),(1.0,.72)],mat('apricot',.06,.02,3,coat=1),n=64)
    for r in(.25,.5,.75): torus(r,.012,mat('cream',.1,0,coat=1),(0,0,.722)).scale=(1,1,.6)
    cyl(.09,1.9,wood(),(.75,-.55,1.12),(0,72,28),.07); cyl(.17,.5,cloth('brandy'),(1.42,-.2,1.33),(0,72,28),.09)
def blocks():
    box((.8,.8,.8),wood(),(-.5,.05,.4),(0,0,12),r=.06); box((.8,.8,.8),glaze('apricot',.8),(.46,-.05,.4),(0,0,-16),r=.09)
    poly([(-.48,0),(.48,0),(0,.8)],.7,terracotta('brandy'),(-.02,.36,.8),(90,0,0),.05)
    ball(.3,glaze('ember',0),(1.12,-.62,.3)); cyl(.26,.42,wood('darkwood'),(-1.15,-.5,.21),b=.05)
def book(w,d,h,c,z,rot,x=0,y=0,rib=False):
    e=kit.rig; g=bpy.data.objects.new('g',None); bpy.context.scene.collection.objects.link(g); g.parent=e; g.location=(x,y,z); g.rotation_euler=(0,0,R(rot)); kit.rig=g
    m=cloth(c); t=.05
    box((w,d,t),m,(0,0,t/2),r=.02); box((w,d,t),m,(0,0,h-t/2),r=.02)
    cyl(h/2,w,m,(0,-d/2,h/2),(0,90,0),.02).scale=(1,.45,1)
    box((w-.1,d-.08,h-2*t),mat('cream',.9,.5,1,kind='wood',col2='sand'),(0,.03,h/2),r=.01)
    if rib: 
        for k in(-.32,.32): box((.035,.02,h*.96),brass(),(w*k,-d/2-h*.21,h/2),r=.005)
    kit.rig=e
def books():
    book(2.1,1.45,.42,'brandy',0,4,rib=True); book(1.9,1.35,.34,'ember',.42,-7,.05); book(1.75,1.2,.5,'apricot',.76,9,-.05,rib=True); book(1.5,1.1,.26,'clay',1.26,-4,.05)
    tube([(.35,-.62,1.27),(.4,-.86,1.1),(.38,-.8,.75),(.46,-.86,.5)],.022,cloth('cream'))
def cubes(t='25'):
    box((2.35,.95,.14),wood('darkwood'),(0,0,.07),r=.04); box((2.35,.12,.42),wood('darkwood'),(0,.45,.2),r=.04)
    for x,c,r in((-.53,t[0],3),(.53,t[1],-4)):
        box((.96,.8,.96),wood('D39A5C'),(x,-.0,.63),(0,0,r),r=.05); text(c,.86 if t=='25' else 1.12,ink('brandy'),(x+(.0),-.405,.62),(90,0,r))
    for i,(c,x) in enumerate((('ember',-.72),('apricot',0),('brandy',.72))): box((.7,.3,.24),glaze(c,0),(x,.32,1.24),r=.04)
def count(t='   '):
    """A block calendar with three cubes: the days left. mkcount.py cuts out the faces with the numbers."""
    box((3.5,.95,.14),wood('darkwood'),(0,0,.07),r=.04); box((3.5,.12,.42),wood('darkwood'),(0,.45,.2),r=.04)
    for x,c,r in zip((-1.08,0,1.08),t,(2.5,-1.5,-3)):
        box((.98,.8,.98),wood('D39A5C'),(x,0,.64),(0,0,r),r=.05)
        if c!=' ': text(c,1.26,ink('brandy'),(x,-.405,.63),(90,0,r))
    for c,x in(('ember',-1.1),('apricot',0),('brandy',1.1)): box((1.04,.3,.24),glaze(c,0),(x,.32,1.27),r=.04)
def notebook():
    e=kit.rig; g=bpy.data.objects.new('g',None); bpy.context.scene.collection.objects.link(g); g.parent=e; g.location=(0,.1,1.02); g.rotation_euler=(R(-12),0,R(0)); kit.rig=g
    m=mat('clay',.55,.4,34,coat=.1)
    box((1.55,.06,2.0),m,(0,-.17,0),r=.03); box((1.55,.06,2.0),m,(0,.17,0),r=.03); box((.06,.36,2.0),m,(-.76,0,0),r=.03)
    box((1.46,.3,1.9),mat('cream',.9,.5,1,kind='wood',col2='sand'),(.0,0,0),r=.01)
    box((.2,.42,2.02),mat('ember',.6,.3,40),(.42,0,0),r=.03)
    for a in(90,210,330): torus(.13,.018,brass(),(-.2+.09*math.cos(R(a)),-.205,.3+.09*math.sin(R(a))),(90,0,0))
    box((.42,.16,.36),brass(),(.42,-.3,-.12),r=.05); tube([(.29,-.3,.02),(.29,-.3,.2),(.42,-.3,.32),(.55,-.3,.2),(.55,-.3,.02)],.036,brass())
    cyl(.045,.02,ink(),(.42,-.39,-.08),(90,0,0),0); box((.035,.02,.12),ink(),(.42,-.39,-.15),r=0)
    kit.rig=e
def abacus():
    w=wood('darkwood')
    for x in(-1.05,1.05): box((.16,.3,2.05),w,(x,0,1.03),r=.05)
    for z in(.1,1.98): box((2.35,.3,.16),w,(0,0,z),r=.05)
    cols=[glaze('apricot',.4),glaze('ember',0),glaze('sand',.6),glaze('brandy',0)]
    for i,(z,l) in enumerate(((1.62,5),(1.24,3),(.86,6),(.48,2))):
        cyl(.022,2.1,brass(),(0,0,z),(0,90,0),0,24)
        for k in range(8):
            x=-.86+k*.2 if k<l else .86-(7-k)*.2
            lathe([(.03,-.085),(.1,-.08),(.17,-.02),(.17,.02),(.1,.08),(.03,.085)],cols[i],(x,0,z),(0,90,0),48)
def mug(c,x,y,rot,h=1.0,r=.42):
    m=glaze(c,.9,'night' if c!='apricot' else 'bronze')
    lathe([(0,.02),(r*.8,.0),(r*.97,.06),(r,.3),(r,h-.03),(r-.03,h),(r-.07,h-.03),(r-.08,.16),(0,.12)],m,(x,y,0))
    lathe([(0,h*.8),(r-.06,h*.8)],mat('cocoa',.08,0,coat=1),(x,y,0),n=48)
    a=R(rot); pts=[(r*.92,0,h*.74),(r*1.55,0,h*.72),(r*1.72,0,h*.45),(r*1.45,0,h*.24),(r*.92,0,h*.2)]
    tube(pts,.062,m,(x,y,0),(0,0,rot))
def mugs(): mug('ember',-.62,.25,150,1.12,.46); mug('apricot',.5,.3,20,.96,.44); mug('sand',-.02,-.55,-40,.82,.4)
def premium():
    rs=[glaze('apricot',.3),brass(),terracotta('ember')]
    d=.44; z=1.2
    for i,a in enumerate((90,210,330)):
        o=torus(.62,.155,rs[i],(d*math.cos(R(a)),0,z+d*math.sin(R(a))),(90,0,0)); o.rotation_euler=(R(90+(14 if i==0 else 0)),0,R((0,13,-13)[i]))
    cyl(.95,.16,wood('darkwood'),(0,0,.08),b=.05)
def envelope():
    e=kit.rig; g=bpy.data.objects.new('g',None); bpy.context.scene.collection.objects.link(g); g.parent=e; g.location=(0,.05,.86); g.rotation_euler=(R(-16),0,R(-5)); kit.rig=g
    box((2.3,.05,1.55),paper('sand'),(0,.03,0),r=.02)
    poly([(-1.15,-.77),(1.15,-.77),(1.15,.2),(0,-.35),(-1.15,.2)],.03,paper('F6D3AE'),(0,0,0),(90,0,0),.01)
    poly([(-1.15,.77),(1.15,.77),(.06,-.16),(-.06,-.16)],.035,paper('FBE0C0'),(0,-.03,0),(90,0,0),.012)
    cyl(.24,.07,mat('brandy',.32,.25,6,coat=.5),(0,-.09,-.1),(90,0,0),.03)
    for a in(90,210,330): torus(.075,.013,mat('brandy',.3,0,coat=.6),(.05*math.cos(R(a)),-.128,-.1+.05*math.sin(R(a))),(90,0,0))
    kit.rig=e
def plane():
    def tri(v,m):
        me=bpy.data.meshes.new('t'); me.from_pydata(v,[],[tuple(range(len(v)))]); o=bpy.data.objects.new('t',me); bpy.context.collection.objects.link(o); put(o,m,(0,0,1.15),(24,-14,-34),False); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.018
    n=(1.5,0,0); a=paper('FBBA72'); b=paper('F0C49A'); c=paper('E89A4E')
    tri([n,(-1.1,1.05,.16),(-1.1,.14,.0)],a); tri([n,(-1.1,-1.05,.16),(-1.1,-.14,0)],b)
    tri([n,(-1.1,.14,0),(-1.05,0,-.5)],c); tri([n,(-1.1,-.14,0),(-1.05,0,-.5)],c)
def monitor():
    box((2.3,.55,1.6),terracotta('ember'),(0,.05,1.36),r=.17,seg=8); box((1.95,.06,1.26),mat('night',.2,0,coat=.6),(0,-.23,1.38),r=.07)
    cyl(.24,.5,terracotta('ember'),(0,.1,.42),b=.04); cyl(.62,.12,wood('darkwood'),(0,.1,.06),b=.04)
    torus(.4,.05,mat('umber',.5,0),(0,-.27,1.38),(90,0,0))
    tube([(.4*math.sin(R(a)),-.275,1.38+.4*math.cos(R(a))) for a in range(0,251,10)],.055,mat('apricot',.4,0,emit=.7))
    text('25',.36,mat('cream',.5,0,emit=.6),(0,-.27,1.38),(90,0,0))
def pad():
    for i in range(3): box((1.75,2.05,.05),paper(('sand','cream','cream')[i]),((i-1)*.03,.05,.03+i*.055),(0,0,(-7,5,0)[i]),r=.012)
    for k in range(5): box((1.15-(.5 if k==4 else 0),.035,.012),ink('sand' if k else 'ember'),(-.05-(.25 if k==4 else 0),.72-k*.27,.175),r=0)
    e=kit.rig; g=bpy.data.objects.new('g',None); bpy.context.scene.collection.objects.link(g); g.parent=e; g.location=(.35,-.25,.3); g.rotation_euler=(0,R(90),R(52)); kit.rig=g
    cyl(.115,1.75,mat('bronze',.35,.05,coat=.5),(0,0,0),b=0,v=6); lathe([(.115,0),(.03,.3),(0,.34)],wood('D9A066'),(0,0,.87),n=32); ball(.03,ink(),(0,0,1.19))
    cyl(.12,.14,brass(),(0,0,-.93),b=.01); cyl(.115,.2,mat('brandy',.8,.1),(0,0,-1.08),b=.04); kit.rig=e
def lens():
    book(2.1,1.5,.4,'brandy',0,-6)
    torus(.62,.085,brass(),(-.18,-.3,.95),(62,0,-18)); 
    g=cyl(.6,.05,None,(-.18,-.3,.95),(62,0,-18),.02); m=bpy.data.materials.new('g'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.02; b.inputs['Base Color'].default_value=lin('FFE9CF'); b.inputs['IOR'].default_value=1.2; g.data.materials.append(m)
    tube([(.32,-.72,.62),(.98,-1.24,.13)],.085,wood('darkwood'))
def hourglass():
    w=wood('darkwood')
    for z in(.09,2.15): cyl(.78,.17,w,(0,0,z),b=.05)
    for a in(45,165,285): cyl(.05,1.95,brass(),(.64*math.cos(R(a)),.64*math.sin(R(a)),1.12),b=0)
    m=bpy.data.materials.new('g'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.02; b.inputs['IOR'].default_value=1.08; b.inputs['Base Color'].default_value=lin('FFF3E2')
    lathe([(0,.18),(.45,.2),(.52,.5),(.3,.88),(.07,1.1),(.07,1.14),(.3,1.36),(.52,1.74),(.45,2.04),(0,2.06)],m)
    s=mat('bronze',.95,.5,90); lathe([(0,.2),(.42,.22),(.46,.38),(.25,.56),(0,.72)],s); lathe([(0,1.12),(.05,1.14),(.26,1.38),(.38,1.56),(.2,1.55),(0,1.5)],s); cyl(.018,.5,s,(0,0,.9),b=0,v=16)
def question():
    pts=[(-.5,0,1.72),(-.36,0,2.1),(.08,0,2.26),(.5,0,2.0),(.48,0,1.62),(.12,0,1.32),(0,0,.98),(0,0,.8)]
    tube(pts,.2,glaze('apricot',.5)); ball(.24,glaze('ember',0),(0,0,.42)); cyl(.8,.18,wood('darkwood'),(0,0,.09),b=.05)
VIEW=dict(phone=(38,1.0,.25),pad=(36,1.0,.2),lens=(24,1.0,.7),plane=(14,1.05,1.05),blocks=(16,1.02,.75),books=(16,1.0,.8),bowl=(20,1.05,.65),mugs=(18,.95,.55),abacus=(8,1.05,1.05),cubes=(14,1.0,.75))
ALL=['timer','phone','bowl','blocks','books','cubes','notebook','abacus','mugs','premium','envelope','plane','monitor','pad','lens','hourglass','question']
def build(n,res,samples):
    s,cam=scene(res,samples); globals()[n]()
    el,sc,z=VIEW.get(n,(10,1.05,1.08)); dist=9.6*sc
    tgt=Vector((0,0,z)); cam.data.lens=95; a=R(el)
    cam.location=tgt+Vector((0,-dist*math.cos(a),dist*math.sin(a))); cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
    return s,kit.rig
if __name__=='__main__':
    a=sys.argv; PH=a[6]; names=a[1].split(','); res=int(a[2]); smp=int(a[3]); frames=int(a[4]); out=a[5]; os.makedirs(out,exist_ok=True)
    for n in names:
        s,rig=build(n,res,smp)
        for f in ([frames//2] if PH=='mid' else [k for k in range(frames) if k!=frames//2]):
            rig.rotation_euler[2]=R(-21+42*f/(frames-1)) if frames>1 else R(-14 if n not in('phone','pad') else 8)
            s.render.filepath=os.path.abspath(f'{out}/{n}-{f:02d}.png'); 
            if not os.path.exists(s.render.filepath): bpy.ops.render.render(write_still=True)
        print('done',n,flush=True)
