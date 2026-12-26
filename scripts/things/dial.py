from kit import *
import kit,sys
from things import grips
T=24; N=20
def setup(res,smp,knob=True,stud=False):
    s,cam=scene(res,smp); cam.data.type='ORTHO'; cam.data.ortho_scale=2.75
    root=kit.rig
    # face looks at the camera (-Y), leaning back by T degrees
    root.rotation_euler=(R(-T),0,0); root.location=(0,0,1.34)
    if not stud:
        lathe([(0,0),(1.05,0),(1.2,.05),(1.26,.2),(1.26,.34),(1.2,.44),(1.12,.47),(.0,.47)],mat('ember',.8,.45,38,.25,col2='brandy'),(0,.47,0),(90,0,0))
        for i in range(60):
            a=R(i*6); big=i%5==0
            box((.026 if big else .014,.03,.11 if big else .06),paper('cream'),((1.1-(.02 if big else 0))*math.sin(a),0,(1.1-(.02 if big else 0))*math.cos(a)),(0,math.degrees(a),0),r=.004)
        cyl(.64,.05,mat('brandy',.7,.2,40),(0,-.01,0),(90,0,0),.02)
        if knob:
            grips(.55,.2,N,(0,-.0,0),glaze('apricot',0),rot=R(knob if knob is not True else 0))
            lathe([(0,.0),(.44,.0),(.485,.02),(.5,.0)],glaze('apricot',0),(0,-.2,0),(90,0,0))
        for x in(-.62,.62):
            b=ball(.2,wood('darkwood'),(0,0,0)); b.parent=None; b.location=(x,.35,.2)
    else:
        lathe([(0,.1),(.1,.1),(.155,.085),(.178,.04),(.178,0),(.16,-.02)],glaze('apricot',0),(0,0,0),(90,0,0))
        cam.data.ortho_scale=.5
    cam.location=(0,-10,1.34); cam.rotation_euler=(R(90),0,0)
    return s
def out(s,p): s.render.filepath=os.path.abspath(p); bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    res,smp,d,part=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],sys.argv[4]; os.makedirs(d,exist_ok=True)
    if part in('all','body'): out(setup(res,smp),f'{d}/body.png')
    if part in('all','stud'):
        s=setup(260,smp,stud=True); 
        for o in bpy.data.objects:
            if o.type=='MESH' and o.is_shadow_catcher: o.location=(0,.02,1.34); o.rotation_euler=(R(90-T),0,0)
        out(s,f'{d}/stud.png')
    if part=='knob':
        for k in [int(x) for x in sys.argv[5].split(',')]:
            s=setup(res,smp,knob=k*2+1e-6)
            s.render.use_border=True; s.render.use_crop_to_border=True
            s.render.border_min_x=.27; s.render.border_max_x=.73; s.render.border_min_y=.27; s.render.border_max_y=.73
            out(s,f'{d}/knob-{k}.png')
