import sys,os,math
from kit import *
from things import *
import kit,things
W,H=720,480
def shot(t,out,smp=48,name='count',yaw=-7):
    s,cam=scene(W,smp); s.render.resolution_y=H; getattr(things,name)(t)
    a=R(13); tgt=Vector((0,0,.8)); cam.data.lens=95; d=10.6
    cam.location=tgt+Vector((0,-d*math.cos(a),d*math.sin(a))); cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
    kit.rig.rotation_euler[2]=R(yaw); s.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    os.makedirs('c',exist_ok=True)
    for t in sys.argv[1:]: shot({'blank':'   '}.get(t,t*3 if len(t)==1 else t),f'c/{t}.png')
