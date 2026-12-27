"""Puts all five familiars side by side in one Blender file."""
import sys, os, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import quads, others
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
OLD = sys.argv[sys.argv.index('--')+1]; S = bpy.context.scene; before = set()
quads.OUT = others.OUT = '/dev/null/skip'
import sculpt; sculpt.Model.save = lambda *a: None
old = bpy.data.collections.new('Old models (before)'); S.collection.children.link(old)
for i, (name, file, fn, k) in enumerate([('Crab', 'crab', others.crab, .32), ('Capybara', 'capybara', quads.capybara, 1), ('Wolf', 'wolf', quads.wolf, 1), ('Goldfish', 'fishbowl', others.goldfish, 1), ('Iguana', 'iguana', others.iguana, .45)]):
    for new in (True, False):
        before = set(bpy.data.objects)
        fn() if new else bpy.ops.import_scene.gltf(filepath=f'{OLD}/{file}.glb')
        made = [o for o in bpy.data.objects if o not in before]; col = bpy.data.collections.new(name) if new else old
        if new: S.collection.children.link(col)
        root = bpy.data.objects.new(name if new else f'Old {name}', None); root.empty_display_size = .15; col.objects.link(root)
        for o in made:
            for c in list(o.users_collection): c.objects.unlink(o)
            col.objects.link(o)
            if not o.parent: o.parent = root
        root.location = ((i-2)*1.9, 0 if new else 3.4, 0); root.rotation_euler.z = -.6; root.scale = (k,)*3
old.hide_viewport = True
# The magic moves as in the game (a 10-second loop): press Space to play.
from math import pi, sin
from mathutils import Vector
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'; S.render.fps = 24; S.frame_start, S.frame_end = 1, 240
def hang(name, objs, parent, at, col):
    e = bpy.data.objects.new(name, None); e.empty_display_size = .05; col.objects.link(e); e.parent = parent; e.location = at
    for o in objs: o.parent = e; o.matrix_parent_inverse.identity(); o.location = o.location-e.location-(parent.location if parent.name.startswith('Magic') else Vector())
    return e
def middle(objs):
    P = [o.location+v.co for o in objs for v in o.data.vertices]; return Vector([(min(p[i] for p in P)+max(p[i] for p in P))/2 for i in range(3)])
def keys(e, axis, f):
    for k in range(0, 241, 8): e.rotation_euler[axis] = f(k/240); e.keyframe_insert('rotation_euler', index=axis, frame=1+k)
def stir(name, axis, turns, tilt):
    col = bpy.data.collections[name]; root = bpy.data.objects[name]; M = [o for o in col.objects if o.type == 'MESH' and o.name.split('_')[0] in ('charm', 'trail')]
    hub = middle(M); hub.x = hub.y = 0; ring = hang('Magic '+name, [o for o in M if o.name.startswith('trail')], root, hub, col); ring.rotation_euler.x = tilt
    if turns: keys(ring, axis, lambda t: turns*2*pi*t)
    for i in range(6):
        own = [o for o in M if o.name.startswith(f'charm_{i}_')]
        if not own: break
        e = hang(f'Magic {name} {i}', own, ring, Vector(), col); m = middle(own)
        for o in own: o.location = o.location-m
        e.location = m
        if name == 'Capybara': keys(e, 1, lambda t: -turns*2*pi*t)
        elif name == 'Wolf': keys(e, 0, lambda t: .12+.16*sin(10*pi*t+i*1.3))
        elif name == 'Iguana': keys(e, 0, lambda t: .6*sin(6*pi*t+i))
stir('Capybara', 1, 2, 0); stir('Wolf', 2, 0, 0); stir('Goldfish', 2, 2, .3); stir('Iguana', 2, 2, 0)
for i, o in enumerate(x for x in bpy.data.collections['Crab'].objects if x.name.startswith('magic_')):
    for k in range(0, 241, 8): o.location.z = .12*sin(6*pi*k/240+i); o.keyframe_insert('location', index=2, frame=1+k)
w = S.world or bpy.data.worlds.new('World'); S.world = w
for a in bpy.data.screens:
    for ar in a.areas:
        if ar.type == 'VIEW_3D':
            sp = ar.spaces.active; sp.shading.type = 'MATERIAL'; sp.overlay.show_extras = False
            r3 = sp.region_3d; r3.view_perspective = 'PERSP'; r3.view_location = (0, 0, .7); r3.view_distance = 11; from mathutils import Euler; r3.view_rotation = Euler((1.3, 0, 0)).to_quaternion()
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/familiars.blend'); print('SAVED', len(bpy.data.objects))
