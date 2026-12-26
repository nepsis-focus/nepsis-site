import bpy, math, sys, os
from mathutils import Vector
R=math.radians
C=dict(night='2B0D03',cocoa='3D1407',umber='4A1A08',clay='6B2A0E',apricot='FBBA72',bronze='CA5310',ember='BB4D00',brandy='8F250C',cream='FFF3E2',sand='F0C49A',wood='B4703A',darkwood='6E3A1A')
def lin(h):
    v=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]+[1]
_m={}
def mat(col,rough=.55,bump=.12,scale=60,speck=0,coat=0,metal=0,sheen=0,sss=0,kind='clay',col2=None,emit=0):
    key=(col,rough,bump,scale,speck,coat,metal,sheen,sss,kind,col2,emit)
    if key in _m: return _m[key]
    m=bpy.data.materials.new('m'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; L=nt.links.new
    c=lin(C.get(col,col)); b.inputs['Base Color'].default_value=c; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Subsurface Weight'].default_value=sss
    b.inputs['Subsurface Radius'].default_value=(.1,.05,.03)
    if emit: b.inputs['Emission Color'].default_value=c; b.inputs['Emission Strength'].default_value=emit
    tc=nt.nodes.new('ShaderNodeTexCoord'); co=tc.outputs['Object']
    if kind=='wood':
        mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,9,9); L(co,mp.inputs[0])
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale/12; n.inputs['Detail'].default_value=8; n.inputs['Distortion'].default_value=1.2; L(mp.outputs[0],n.inputs['Vector'])
        r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.68
        d=[x*.45 for x in c[:3]]+[1]; r.color_ramp.elements[0].color=d if not col2 else lin(C.get(col2,col2)); r.color_ramp.elements[1].color=c
        L(n.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Base Color']); src=n.outputs[0]
    elif kind=='cloth':
        w=nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=scale; w.inputs['Distortion'].default_value=.6
        w2=nt.nodes.new('ShaderNodeTexWave'); w2.bands_direction='Z'; w2.inputs['Scale'].default_value=scale; w2.inputs['Distortion'].default_value=.6
        L(co,w.inputs[0]); L(co,w2.inputs[0]); a=nt.nodes.new('ShaderNodeMath'); a.operation='MULTIPLY'; L(w.outputs[1],a.inputs[0]); L(w2.outputs[1],a.inputs[1]); src=a.outputs[0]
    else:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6; L(co,n.inputs['Vector']); src=n.outputs[0]
        if speck:
            v=nt.nodes.new('ShaderNodeTexNoise'); v.inputs['Scale'].default_value=26; v.inputs['Detail'].default_value=1; L(co,v.inputs['Vector'])
            r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.70-speck*.06; r.color_ramp.elements[1].position=.72-speck*.06
            r.color_ramp.elements[0].color=c; r.color_ramp.elements[1].color=lin(C.get(col2 or 'clay',col2 or 'clay')); L(v.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Base Color'])
    if bump:
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.03; L(src,bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    _m[key]=m; return m
# finishes
def terracotta(c='ember',s=0): return mat(c,.78,.35,45,s,col2='brandy' )
def glaze(c='apricot',s=.6,sp='bronze'): return mat(c,.28,.05,14,s,coat=.6,col2=sp)
def cloth(c): return mat(c,.9,.55,38,sheen=.4,kind='cloth')
def wood(c='wood'): return mat(c,.5,.12,26,kind='wood',coat=.12)
def paper(c='cream'): return mat(c,.9,.15,120)
def brass(): return mat('D9973F',.26,.04,30,metal=1)
def ink(c='night'): return mat(c,.6,0)

rig=None
def put(o,m,loc=(0,0,0),rot=(0,0,0),smooth=True):
    o.location=loc; o.rotation_euler=[R(a) for a in rot]; o.parent=rig
    if m: o.data.materials.append(m)
    if smooth and o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
    return o
def bev(o,w,seg=5):
    b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=R(35)
    b.harden_normals=False; return o
def box(s,m,loc=(0,0,0),rot=(0,0,0),r=.06,seg=5):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=s; bpy.ops.object.transform_apply(scale=True,location=False,rotation=False)
    put(o,m,loc,rot); return bev(o,r,seg) if r else o
def cyl(r,h,m,loc=(0,0,0),rot=(0,0,0),b=.05,v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=v); o=put(bpy.context.object,m,loc,rot); return bev(o,b) if b else o
def ball(r,m,loc=(0,0,0),sc=(1,1,1),rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=64,ring_count=32); o=put(bpy.context.object,m,loc,rot); o.scale=sc; return o
def torus(R0,r,m,loc=(0,0,0),rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R0,minor_radius=r,major_segments=128,minor_segments=32); return put(bpy.context.object,m,loc,rot)
def lathe(prof,m,loc=(0,0,0),rot=(0,0,0),n=96):
    vs=[];fs=[];k=len(prof)
    for i in range(n):
        a=2*math.pi*i/n
        vs+=[(r*math.cos(a),r*math.sin(a),z) for r,z in prof]
    for i in range(n):
        for j in range(k-1):
            a=i*k+j;b=((i+1)%n)*k+j; fs.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new('l'); me.from_pydata(vs,[],fs); me.validate(); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); put(o,m,loc,rot)
    s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2; return o
def poly(pts,h,m,loc=(0,0,0),rot=(0,0,0),b=.02):
    n=len(pts); vs=[(x,y,0) for x,y in pts]+[(x,y,h) for x,y in pts]
    fs=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('p',me); bpy.context.collection.objects.link(o); put(o,m,loc,rot,False); return bev(o,b,3) if b else o
def tube(pts,r,m,loc=(0,0,0),rot=(0,0,0),closed=False):
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=8; cu.use_fill_caps=True
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1); sp.use_cyclic_u=closed
    for p,q in zip(sp.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new('t',cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location=loc; o.rotation_euler=[R(a) for a in rot]; o.parent=rig; return o
FONT=None
def text(s,size,m,loc,rot,h=.012):
    global FONT
    if FONT is None: FONT=bpy.data.fonts.load(os.path.abspath('font.ttf')) if os.path.exists('font.ttf') else False
    cu=bpy.data.curves.new('x','FONT'); cu.body=s; cu.size=size; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.extrude=h
    if FONT: cu.font=FONT
    o=bpy.data.objects.new('x',cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location=loc; o.rotation_euler=[R(a) for a in rot]; o.parent=rig; return o

def scene(res=560,samples=48,ortho=None):
    global rig
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear(); globals()['FONT']=None
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.device='CPU'
    s.cycles.max_bounces=6; s.render.resolution_x=s.render.resolution_y=res; s.render.film_transparent=True
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.render.use_persistent_data=True
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=lin('FFE3C4'); w.node_tree.nodes['Background'].inputs[1].default_value=.34
    def area(loc,size,e,col,tgt=(0,0,.8)):
        l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=e; l.color=lin(col)[:3]; o=bpy.data.objects.new('a',l); s.collection.objects.link(o); o.location=loc
        o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-3.6,-3.4,5.2),2.2,330,'FFF0DC'); area((4.2,-2.2,2.4),3,70,'FFC58A'); area((1.5,4,4),2.5,170,'FFD9AE')
    bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.is_shadow_catcher=True
    rig=bpy.data.objects.new('rig',None); s.collection.objects.link(rig)
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); s.collection.objects.link(co); s.camera=co
    globals()['rig']=rig
    return s,co
