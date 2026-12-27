"""Run and RunShoot for the elf: 18 frames at 24 fps (0.75 s, two steps), 7 m/s on the ground, in place."""
import bpy, math
from math import sin, cos, pi, radians as rad
from mathutils import Vector as V, Quaternion as Q, Euler, Matrix
from mathutils.bvhtree import BVHTree
D = bpy.data.objects; N = 18; FPS = 24; SPEED = 7/1.05; HERE = '/path/to/elf-blender/'
JOINTS = 'pelvis spine chest neck head shR elR wrR shL elL wrL hipR kneeR ankleR hipL kneeL ankleL cape skirtF skirtB skirtL skirtR ponytail'.split()
base = lambda n: n.split('.')[0]
E = lambda x=0, y=0, z=0: Euler((rad(x), rad(y), rad(z)), 'XYZ').to_quaternion()
wave = lambda p, at, k=1: cos(2*pi*k*(p-at))
clamp = lambda x, a, b: max(a, min(b, x))
ss = lambda t, a, b: (lambda x: x*x*(3-2*x))(clamp((t-a)/(b-a), 0, 1))

# ── The feet ─────────────────────────────────────────────────────────────────────────────────
CONTACT = .20                                            # share of the stride a foot is on the ground
TOE, HEEL = V((0, -.215, -.112)), V((0, .062, -.112))    # from the ankle
SOLE = [D['Boot and sole'].matrix_basis@v.co for v in D['Boot and sole'].data.vertices]
def planted(p):
    """The toe stays put on the ground while the body travels over it; the heel peels off."""
    t = p/CONTACT; pitch = -7*(1-ss(t, 0, .25))+50*ss(t, .35, 1.05); r = E(pitch)
    toe, heel = r@TOE, r@HEEL
    y = -.56+SPEED*(p*N/FPS)
    return V((0, y-toe.y, -min((r@v).z for v in SOLE))), pitch
def foot(p):
    """Ankle (from under the hips; y back, z up) and the foot's pitch, at phase p of its stride (0: touches down)."""
    p %= 1
    if p <= CONTACT: return planted(p)
    a, pa = planted(CONTACT); b, pb = planted(0); a0, pa0 = planted(CONTACT-.01); b1, pb1 = planted(.01)
    keys = [(CONTACT, a.y, a.z, pa), (.33, .60, .50, 78), (.46, .34, .66, 74), (.60, -.08, .56, 40), (.74, -.43, .46, 8), (.88, -.56, .27, -12), (1, b.y, b.z, pb)]
    m = []
    for i, k in enumerate(keys):
        if i == 0: m.append([(a.y-a0.y)/.01*.5, (a.z-a0.z)/.01*.6, (pa-pa0)/.01*.6])
        elif i == len(keys)-1: m.append([(b1.y-b.y)/.01*.5, -.6, 0])
        else: m.append([(keys[i+1][j]-keys[i-1][j])/(keys[i+1][0]-keys[i-1][0]) for j in (1, 2, 3)])
    for i in range(len(keys)-1):
        if p <= keys[i+1][0]:
            h = keys[i+1][0]-keys[i][0]; t = (p-keys[i][0])/h; o = []
            for j in range(3):
                o.append((2*t**3-3*t*t+1)*keys[i][j+1]+(t**3-2*t*t+t)*h*m[i][j]+(3*t*t-2*t**3)*keys[i+1][j+1]+(t**3-t*t)*h*m[i+1][j])
            return V((0, o[0], o[1])), o[2]
def leg(pose, side, p):
    """Hip, knee and ankle for a foot there."""
    s = -1 if side == 'R' else 1
    at, pitch = foot(p); P = pose['pelvis']; hip = D['hip'+side].location
    tgt = P.inverted()@(V((s*.065, at.y, at.z))-pose['at'])-hip
    a = math.atan2(-tgt.x, -tgt.z); t = Q((0, 1, 0), -a)@tgt
    L = V((0, -.029, -.459)).length; d = min(t.yz.length, 2*L*.997)
    bend = 2*math.acos(d/(2*L)); line = math.atan2(t.y, -t.z)
    tilt = math.atan2(.029, .459); th = line-bend/2+tilt   # (knees sit a little forward, ankles back)
    pose['hip'+side] = Q((0, 1, 0), a)@Q((1, 0, 0), th); pose['knee'+side] = Q((1, 0, 0), bend-2*tilt)
    pose['ankle'+side] = (P@pose['hip'+side]@pose['knee'+side]).inverted()@E(pitch, 0, -s*-4)
    return math.degrees(th), math.degrees(bend)

def body(p, aiming):
    """Everything but the arms. p = 0: the right foot touches down."""
    k = .45 if aiming else 1
    fwd = wave(p, .87)                                   # 1: right leg forward, -1: left leg forward
    pose = {'at': V((-.012*wave(p, .1), 0, 1.012-.034*wave(p, .1, 2)))}
    lean = 4 if aiming else 8
    pose['pelvis'] = E(lean, 3.5*wave(p, .1), 9*k*fwd)
    legs = leg(pose, 'R', p)[0], leg(pose, 'L', p+.5)[0]
    pose['skirtF'] = E(clamp(min(legs)*.95, -76, -6)); pose['skirtB'] = E(clamp(max(legs)*.85, 4, 45))
    pose['skirtR'], pose['skirtL'] = E(legs[0]*.45, 3), E(legs[1]*.45, -3)
    pose['cape'] = E(13+4*wave(p, .32, 2), 0, -4*wave(p, .95))
    pose['ponytail'] = E(40+5*wave(p, .36, 2), 0, 7*wave(p, .05))
    return pose, fwd
def run(p):
    pose, fwd = body(p, False)
    dip = wave(p, .14, 2)                                # the chest sinks a beat after the foot lands
    pose['spine'] = E(8+1.5*dip, -2*wave(p, .1), -11*fwd); pose['chest'] = E(5+1.5*dip, -1.5*wave(p, .1), -10*wave(p, .89))
    pose['neck'] = E(-9-1*dip, 0, 5*fwd); pose['head'] = E(-9-1.5*wave(p, .18, 2), 0, 7*fwd)
    # Arms against the legs, the forearm a beat behind the shoulder. The bow arm swings less.
    r, l = wave(p, .87), wave(p, .37); r2, l2 = wave(p, .91), wave(p, .41)
    pose['shR'] = E(-12+27*r, 13, 0); pose['elR'] = E(-82+12*r2, 0, -6)
    pose['shL'] = E(-4+47*l, -9, 0); pose['elL'] = E(-97+17*l2, 0, -20); pose['wrL'] = E(-6-8*l2, -6, -4)
    pitch = 8+8+5-12+27*r-82+12*r2
    pose['wrR'] = E(clamp(24-pitch, 52, 98), -11, 0)
    return pose

# ── The bow, and the game's own shot, from the game's export ─────────────────────────────────
def take_shot():
    """Hangs the game's bow on the fist, and reads the arms and chest of its shot, frame by frame."""
    before, acts = set(D), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=HERE+'elf-bow.glb')
    new = [o for o in D if o not in before]; by = {base(o.name): o for o in new}
    act = next(a for a in bpy.data.actions if a not in acts and a.name.startswith('AttackBow'))
    for o in new:
        if o.animation_data:
            o.animation_data.action = act
            sl = [x for x in act.slots if base(x.identifier[2:]) == base(o.name)]
            if sl: o.animation_data.action_slot = sl[0]
    sc = bpy.context.scene; shot = []; wrist = by['wrR']; col = D['wrR'].users_collection[0]
    string = next(o for o in new if o.name.startswith('armR_lower_bowstring'))
    if not D.get('Bow'):
        parts = [o for o in new if o.type == 'MESH' and o.name.startswith('armR_lower_bow') and o != string and base(o.name) != 'nocked']
        def adopt(name, obs):
            vs, fs, cs, mats = [], [], [], []
            for o in obs:
                m = wrist.matrix_world.inverted()@o.matrix_world; n = len(vs); vs += [m@v.co for v in o.data.vertices]
                for f in o.data.polygons: fs.append([i+n for i in f.vertices]); cs.append(o.data.materials[0])
            me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs)
            for m in dict.fromkeys(cs): me.materials.append(m)
            for f, m in zip(me.polygons, cs): f.material_index = list(dict.fromkeys(cs)).index(m); f.use_smooth = name == 'Bow'
            o = bpy.data.objects.new(name, me); col.objects.link(o); o.parent = D['wrR']; return o
        adopt('Bow', parts); st = adopt('Bow string', [string])
        zs = [v.co.z for v in st.data.vertices]; mid = (min(zs)+max(zs))/2
        ring = [v.index for v in st.data.vertices if abs(v.co.z-mid) < .02]
        c = sum((st.data.vertices[i].co for i in ring), V())/len(ring)
        grip = bpy.data.objects.new('string grip', None); col.objects.link(grip); grip.parent = D['wrR']; grip.location = c; grip.empty_display_size = .03
        grip['rest'] = list(c); st.vertex_groups.new(name='mid').add(ring, 1, 'REPLACE')
        h = st.modifiers.new('Pull', 'HOOK'); h.object = grip; h.vertex_group = 'mid'; h.matrix_inverse = Matrix.Translation(-c)
        # An arrow along its own -Y (forward), with its nock at the origin.
        L = .66; vs, fs, mi = [], [], []
        def prism(rs, m, k=6):
            n = len(vs)
            for y, r in rs: vs.extend((r*cos(2*pi*j/k), y, r*sin(2*pi*j/k)) for j in range(k))
            for i in range(len(rs)-1): fs.extend((n+i*k+j, n+i*k+(j+1) % k, n+(i+1)*k+(j+1) % k, n+(i+1)*k+j) for j in range(k)); mi.extend([m]*k)
        prism([(0, .006), (-L, .006)], 0); prism([(-L+.01, .02), (-L-.07, .0005)], 1, 4)
        for a in range(3):
            n = len(vs); d = V((cos(a*2*pi/3+pi/2), 0, sin(a*2*pi/3+pi/2)))
            vs.extend(tuple(d*r+V((0, y, 0))) for r, y in ((.004, -.03), (.034, -.02), (.034, -.1), (.004, -.15))); fs.append((n, n+1, n+2, n+3)); mi.append(2)
        me = bpy.data.meshes.new('Arrow'); me.from_pydata(vs, [], fs)
        for nm, c3 in (('arrow wood', (.33, .14, .04)), ('arrow steel', (.6, .62, .6)), ('arrow feather', (.8, .06, .04))):
            m = bpy.data.materials.new(nm); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c3, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8; me.materials.append(m)
        me.polygons.foreach_set('material_index', mi)
        for nm, par in (('Arrow', grip), ('Arrow in flight', None)):
            o = bpy.data.objects.new(nm, me); col.objects.link(o); o.parent = par or D['pelvis'].parent; o.rotation_mode = 'QUATERNION'; o.scale = (0, 0, 0)
    root = by['pelvis'].parent
    for f in range(N):
        t = min(f/FPS, .48); sc.frame_set(int(t*FPS), subframe=t*FPS % 1)
        m = root.matrix_world.inverted()@by['chest'].matrix_world
        fr = {j: by[j].matrix_basis.to_quaternion() for j in ('chest', 'neck', 'head', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL')}
        fr['world'] = m.to_quaternion(); fr['t'] = t
        fr['fingers'] = wrist.matrix_world.inverted()@(by['wrL'].matrix_world@V((-.008, -.026, -.083))); shot.append(fr)
    acts2 = [a for a in bpy.data.actions if a not in acts]
    for o in new: bpy.data.objects.remove(o)
    for a in acts2: bpy.data.actions.remove(a)
    return shot
def shoot(p, shot):
    pose, _ = body(p, True); fr = shot[round(p*N) % N]
    for j in ('chest', 'neck', 'head', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL'): pose[j] = fr[j].copy()
    pose['spine'] = pose['pelvis'].inverted()@(fr['world']@fr['chest'].inverted())   # the chest keeps its aim, whatever the hips do
    t = fr['t']; rest = V(D['string grip']['rest'])
    grab = 1-t/.035 if t < .035 else 0 if t < .12 else 1
    pose['grip'] = rest.lerp(fr['fingers'], grab); pose['nocked'] = .12 <= t
    return pose

# ── Cloth and hair that ripple: two shapes, a quarter wave apart, played as a travelling wave ──
def ripple(o, length, size, turns):
    me = o.data
    if me.shape_keys: return
    o.shape_key_add(name='Basis'); top = max(v.co.z for v in me.vertices)
    for nm, fn in (('ripple a', sin), ('ripple b', cos)):
        k = o.shape_key_add(name=nm); k.slider_min = -1; k.slider_max = 1
        for v in me.vertices:
            s = clamp((top-v.co.z)/length, 0, 1.2); k.data[v.index].co = v.co+V((0, size*s**1.6*fn(turns*s+v.co.x*.004), 0))

def write(name, frames, who, extra=None):
    old = bpy.data.actions.get(name)
    if old: bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name); act.use_fake_user = True
    def on(idb): (idb.animation_data or idb.animation_data_create()).action = act
    for j in JOINTS+['string grip', 'Arrow', 'Arrow in flight']: on(who[j])
    keys = [who[n].data.shape_keys for n in ('Cloak', 'Ponytail')]
    for k in keys: on(k)
    last = {}; grip0 = V(D['string grip']['rest'])
    for f in range(N+1):
        pose = frames[f % N]
        for j in JOINTS:
            q = pose[j].normalized()
            if j in last and last[j].dot(q) < 0: q.negate()
            last[j] = q.copy(); o = who[j]; o.rotation_quaternion = q; o.keyframe_insert('rotation_quaternion', frame=f)
        o = who['pelvis']; o.location = pose['at']; o.keyframe_insert('location', frame=f)
        g = pose.get('grip', grip0); o = who['string grip']; o.location = g; o.keyframe_insert('location', frame=f)
        a = who['Arrow']; a.rotation_quaternion = V((0, -1, 0)).rotation_difference(-g); a.scale = (1,)*3 if pose.get('nocked') else (0,)*3
        b = who['Arrow in flight']; fly = name == 'RunShoot' and 1 <= f <= 7
        b.location = (extra or V((0, 0, 1.5)))+V((0, -.75*max(f, 0), 0)); b.scale = (1,)*3 if fly else (0,)*3
        for x in (a, b):
            for path in ('location', 'rotation_quaternion', 'scale'): x.keyframe_insert(path, frame=f)
        for k, lag in zip(keys, (0, .1)):
            w = 2*pi*2*(f/N-lag)
            for nm, val in (('ripple a', cos(w)), ('ripple b', -sin(w))): k.key_blocks[nm].value = val; k.key_blocks[nm].keyframe_insert('value', frame=f)
    for l in act.layers:
        for st in l.strips:
            for cb in st.channelbags:
                for c in cb.fcurves:
                    if c.data_path == 'scale':
                        for kp in c.keyframe_points: kp.interpolation = 'CONSTANT'
    return act

def second_elf(name='Elf (run and shoot)', at=V((1.9, 0, 0))):
    """A second elf beside the first, sharing his shapes, so both runs can play at once."""
    old = bpy.data.collections.get(name)
    if old:
        for o in list(old.objects): bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    src = [o for o in bpy.data.collections['Elf (current)'].objects]; col = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(col)
    who = {o.name: o.copy() for o in src}
    for n, c in who.items():
        o = D[n]; c.name = '2 '+n; col.objects.link(c); c.animation_data_clear()
        if o.parent: c.parent = who[o.parent.name]; c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
        for m in c.modifiers:
            if m.type == 'HOOK': m.object = who[m.object.name]
        if o.type == 'MESH' and o.data.shape_keys: c.data = o.data.copy(); c.data.shape_keys.animation_data_clear()
        if not o.parent: c.location = o.location+at
    return who
