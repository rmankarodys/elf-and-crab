"""The elf's sculpted face. Game coordinates: mm on the head joint, Y up, +Z front. Run improve_elf.py's code first (passed in as `kit`)."""
import bpy, bmesh, math
from math import exp, sin, cos, pi
from mathutils import Vector as V
HERE = '/path/to/elf-blender/'  # where the face images are
# height: half width, front, back
ROWS = [(-14, 27, 121, 60), (-8, 47, 131, 20), (6, 67, 135, -20), (24, 83, 134, -55), (46, 98, 132, -84), (74, 109, 132, -104), (104, 117, 133, -114), (134, 121, 134, -120),
        (165, 122, 136, -122), (200, 123, 139, -124), (235, 121, 136, -124), (268, 98, 108, -102), (292, 42, 48, -48)]
def row(y):
    r = ROWS
    for i in range(len(r)-1):
        if y <= r[i+1][0]:
            a, b, c, d = r[max(i-1, 0)], r[i], r[i+1], r[min(i+2, len(r)-1)]; h = c[0]-b[0]; t = (y-b[0])/h; o = []
            for k in (1, 2, 3):
                m0 = (c[k]-a[k])/max(c[0]-a[0], 1)*h; m1 = (d[k]-b[k])/max(d[0]-b[0], 1)*h
                o.append((2*t**3-3*t*t+1)*b[k]+(t**3-2*t*t+t)*m0+(3*t*t-2*t**3)*c[k]+(t**3-t*t)*m1)
            return o
    return r[-1][1:]
bump = lambda x, y, cx, cy, sx, sy: exp(-((x-cx)/sx)**2-((y-cy)/sy)**2)
def relief(x, y):
    """How far the face stands out from the plain head there."""
    a = abs(x); d = 0
    d += 8*bump(a, y, 40, 184, 44, 13)            # brow ridge
    d -= 9*bump(a, y, 48, 150, 30, 20)            # eye sockets
    d += 8*bump(a, y, 76, 108, 28, 22)            # cheekbones
    d -= 5*bump(a, y, 74, 58, 24, 24)             # hollow under them
    d += 6*bump(x, y, 0, 64, 32, 20)              # mouth
    d -= 4*bump(x, y, 0, 36, 26, 9)               # under the lip
    d += 9*bump(x, y, 0, 8, 34, 17)               # chin
    # Nose: a straight bridge out to the tip, then cut back under it.
    if 94 < y < 182:
        up = (182-y)/72; h = 31*up**1.15 if y >= 110 else 31*max(0, (y-94)/16)**.8
        w = 11+13*max(0, min(1, up)); d += h*max(0, 1-(a/w)**1.7)
    return d
def head(kit):
    ys = [-14, -11, -6, 0, 6, 13, 21, 29, 37, 45, 52, 59, 66, 73, 80, 87, 92, 96, 100, 104, 109, 114, 120, 127, 134, 141, 148, 155, 162, 169, 176, 183, 190, 198, 208, 220, 235, 252, 268, 282, 292]
    n = 52; vs, uv = [], []
    for y in ys:
        w, f, b = row(y); cz = 10
        for j in range(n):
            t = 2*j/n-1; th = pi*(.42*t+.58*t**3); s, c = sin(th), cos(th); p = 2/2.35
            x = w*math.copysign(abs(s)**p, s); z = cz+((f-cz) if c > 0 else (cz-b))*math.copysign(abs(c)**p, c)
            face = max(0, min(1, (c-.05)/.35)); z += relief(x, y)*face
            low = max(0, 1-(y+14)/85)                  # the jaw line climbs from the chin to the ear
            vs.append(V((x, y+low*62*((1-c)/2)**.8, z)))
            uv.append((.5+(x+math.copysign(max(0, 60-z)*.6, x))/600, .5+(y-150)/400))
    fs = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(len(ys)-1) for j in range(n)]
    fs += [tuple(reversed(range(n))), tuple(range((len(ys)-1)*n, len(ys)*n))]
    me = bpy.data.meshes.new('Face'); me.from_pydata([kit['t2b'](v) for v in vs], [], fs)
    lay = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices: lay.data[li].uv = uv[me.loops[li].vertex_index]
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for d in at.data: d.color = (1, 1, 1, 1)
    return me
def material(mood):
    nm = 'elf face '+mood; m = bpy.data.materials.get(nm) or bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree
    path = HERE+f'face-{mood}.png'; old = bpy.data.images.get(f'face-{mood}.png')
    if old: bpy.data.images.remove(old)
    img = bpy.data.images.load(path); img.pack()
    t = nt.nodes.get('Face') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'Face'; t.image = img; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
    nt.links.new(t.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .85
    return m
def hair(kit):
    """The locks round the narrower face, and a parted fringe swept over the circlet."""
    c = kit['Cut'](); H, H2 = kit['HAIR'], kit['HAIR2']
    for s in (-1, 1):
        side = lambda rows: [[y, w, d, z, s*x, *(s*q for q in r)] for y, w, d, z, x, *r in rows]
        c.blade(side([[-268, 1, 1, 186, 80], [-186, 26, 12, 182, 130, .3], [-100, 32, 14, 182, 84, -.3], [-8, 36, 16, 160, 150, .3], [80, 33, 17, 120, 112, -.3], [150, 28, 18, 104, 140, .3], [215, 28, 20, 98, 126, .2], [256, 18, 12, 88, 112]]), H2)
        c.blade(side([[-150, 1, 1, 94, 180], [-76, 25, 13, 92, 138, .3], [10, 33, 18, 68, 174, -.3], [98, 31, 24, 42, 138, .3], [196, 26, 30, 36, 140]]), H)
        c.blade(side([[146, 1, 1, 108, 137], [184, 19, 10, 118, 127, .3], [226, 34, 16, 136, 106, .3], [264, 42, 19, 141, 73, .1], [294, 36, 16, 126, 42], [316, 20, 9, 100, 20], [328, 3, 3, 82, 8]]), H2)
        c.blade(side([[238, 1, 1, 150, 74], [262, 18, 8, 153, 50, .2], [288, 20, 9, 140, 28], [310, 8, 5, 114, 12]]), H)
    return c
def improve(kit, who, mood):
    D = bpy.data.objects; pre = who; jaw = D[pre+'Jaw and cheeks']
    mats = material(mood); me = D['Jaw and cheeks'].data if (pre and D['Jaw and cheeks'].data.name.startswith('Face')) else head(kit)
    jaw.data = me if not pre else me.copy()
    jaw.data.materials.clear(); jaw.data.materials.append(mats)
    if pre: return
    hd = D['Head']
    if not hd.get('narrow'):
        near = lambda a, b: abs(a-b) < 3
        kit['drop'](hd, lambda lo, hi: near(lo[1], 110) and near(hi[1], 150) and hi[0] < 20)      # the old stuck-on nose
        for v in hd.data.vertices:
            v.co.x *= .93
        # The crown runs on down over the hair at the back (no helmet edge); the circlet is a thin silver band.
        silver = kit['lin'](0xc9d3da); band = set()
        for ids, lo, hi in kit['islands'](hd):
            crown = near(lo[1], 184) and near(hi[1], 343); ring = 215 < lo[1] and hi[1] < 255 and hi[0] > 120 and lo[0] < -120
            for i in ids:
                v = hd.data.vertices[i]; q = kit['b2t'](v.co)
                if crown and abs(q.y-184) < 1: q.x *= 1.36; q.z = -30+(q.z+27)*1.36; q.y = 172
                if ring: q.y = 235+(q.y-235)*.42; band.add(i) if near(lo[1], 220) and hi[1] > 245 else None
                v.co = kit['t2b'](q)
        at = hd.data.color_attributes[0]
        for l in hd.data.loops:
            if l.vertex_index in band: at.data[l.index].color = (*silver, 1)
        hd['narrow'] = True; hd.data.update()
    D['Hair locks'].data = hair(kit).mesh('Hair locks', hd.data.materials[0])
    nk = D['Neck']
    if not nk.get('shaded'):                               # the jaw's shadow falls on the neck
        at = nk.data.color_attributes.active_color or nk.data.color_attributes[0]; nk['shaded'] = True
        if at.domain == 'CORNER':
            for l in nk.data.loops:
                y = kit['b2t'](nk.data.vertices[l.vertex_index].co).y; k = 1-.38*max(0, min(1, (y-5)/60)); q = at.data[l.index].color
                at.data[l.index].color = (q[0]*k, q[1]*k*.94, q[2]*k*.9, 1)
