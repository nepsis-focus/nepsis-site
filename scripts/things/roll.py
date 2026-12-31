"""Pictures for what moves: python roll.py faces | ball   (needs font.ttf, like mkcount.py), into r/
faces  12 tiles for the real 3D cubes: the ten numbers, the light wood, the dark wood
ball   16 views of one turn of the clay ball that rolls along the shelf of the home page"""
import sys, os
from kit import *
import kit
def shot(cam, s, out, w, h=None):
    s.render.resolution_x = w; s.render.resolution_y = h or w; s.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
def faces():
    for n in [*'0123456789', 'light', 'dark']:
        s, cam = scene(256, 24); cam.data.type = 'ORTHO'; cam.data.ortho_scale = .98
        cam.location = (0, -6, .9); cam.rotation_euler = (R(90), 0, 0)
        o = box((1.6, .8, 1.6), wood('darkwood' if n == 'dark' else 'D39A5C'), (0, 0, .9), r=0)
        if len(n) == 1: text(n, 1.26, ink('brandy'), (0, -.405, .89), (90, 0, 0))
        shot(cam, s, f'r/face-{n}.png', 256)
def ball_():
    s, cam = scene(132, 32)
    for o in list(s.collection.objects):
        if getattr(o, 'is_shadow_catcher', False): bpy.data.objects.remove(o)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.04; a = R(13); t = Vector((0, 0, .8))
    cam.location = t + Vector((0, -6 * math.cos(a), 6 * math.sin(a))); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    b = ball(.5, glaze('apricot', 1.1, 'brandy'), (0, 0, .8))
    for i in range(16):
        b.rotation_euler = (R(20), R(i * 22.5), 0); shot(cam, s, f'r/ball-{i:02d}.png', 132)
def sheets():
    from PIL import Image
    D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/things/')
    if os.path.exists('r/face-dark.png'):
        im = Image.new('RGB', (1024, 768))
        for i, n in enumerate([*'0123456789', 'light', 'dark']): im.paste(Image.open(f'r/face-{n}.png').convert('RGB'), (i % 4 * 256, i // 4 * 256))
        im.save(D + 'cube-faces.webp', quality=80, method=6)
    if os.path.exists('r/ball-15.png'):
        im = Image.new('RGBA', (16 * 96, 96))
        for i in range(16): im.paste(Image.open(f'r/ball-{i:02d}.png').resize((96, 96), Image.LANCZOS), (i * 96, 0))
        # the texture alone, bright: the light on the ball stays still while it rolls, so it is drawn in home.css
        r, g, b, a = im.split(); im = Image.merge('RGBA', [c.point(lambda v, k=k: min(255, int(v * k))) for c, k in ((r, 1.75), (g, 1.7), (b, 1.45))] + [a])
        im.save(D + 'ball-roll.webp', quality=72, method=6, alpha_quality=80)
if __name__ == '__main__':
    os.makedirs('r', exist_ok=True)
    {'faces': faces, 'ball': ball_, 'sheets': sheets}[sys.argv[1]]()
