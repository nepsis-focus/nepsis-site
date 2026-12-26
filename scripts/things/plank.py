from kit import *
s,cam=scene(1920,48); s.render.resolution_y=150; cam.data.type='ORTHO'; cam.data.ortho_scale=12.8
for o in list(bpy.data.objects):
    if o.type=='LIGHT': o.location.x*=.0; o.data.size=14; o.data.energy*=1.7
    if o.type=='MESH' and o.is_shadow_catcher: bpy.data.objects.remove(o)
box((14,1.6,.34),mat('A8622F',.95,.1,26,kind='wood'),(0,0,0),r=.05)
a=R(14); cam.location=(0,-10*math.cos(a),10*math.sin(a)-.0); cam.rotation_euler=(R(90)-a,0,0)
s.render.filepath=os.path.abspath('plank.png'); bpy.ops.render.render(write_still=True)
