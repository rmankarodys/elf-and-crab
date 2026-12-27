"""Improves the in-game elf inside Blender. Coordinates are the game's own (mm, Y up, +Z front), so shapes can be carried over to archer.ts."""
import bpy, bmesh, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D = bpy.data.objects
V = Vector
def t2b(p): return V((p[0], -p[2], p[1]))
def b2t(p): return V((p[0], p[2], -p[1]))
def lin(h):
    f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return [f(((h >> s) & 255)/255) for s in (16, 8, 0)]
SKIN, GOLD, HAIR, HAIR2 = 0xffd6a4, 0xe0b040, 0xffdb53, 0xffe87b
DARK, BROWN, SILVER, INK = 0x40251b, 0x75472e, 0xd9d4bd, 0x211a17
TIE = (0, 110, -170)
LIGHT = V((-.36, .66, .68))

class Cut:
    def __init__(s): s.v = []; s.f = []; s.c = []; s.sm = []
    def add(s, verts, faces, color, smooth):
        n = len(s.v); s.v += [V(p) for p in verts]
        for f in faces: s.f.append([i+n for i in f]); s.c.append(color); s.sm.append(smooth)
    def rings(s, rings, color, smooth=True, closed=False):
        k = len(rings[0]); vs = [p for r in rings for p in r]; fs = []; m = len(rings)
        for i in range(m if closed else m-1):
            for j in range(k):
                a, b = i*k+j, i*k+(j+1) % k; c, d = ((i+1) % m)*k+(j+1) % k, ((i+1) % m)*k+j
                fs.append((a, b, c, d))
        if not closed: fs += [tuple(reversed(range(k))), tuple(range((m-1)*k, m*k))]
        s.add(vs, fs, color, smooth)
    def tube(s, pts, rad, color, side=V((0, 1, 0)), flat=1.0, n=10):
        """A finger: round section swept along points, rounded at both ends."""
        pts = [V(p) for p in pts]; P = []; R = []
        for i in range(len(pts)-1):                      # smooth the bends a little
            for t in (0, .33, .67):
                a, b, c, d = pts[max(i-1, 0)], pts[i], pts[i+1], pts[min(i+2, len(pts)-1)]
                P.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)); R.append(rad[i]*(1-t)+rad[i+1]*t)
        P.append(pts[-1]); R.append(rad[-1])
        t0 = (P[1]-P[0]).normalized(); t1 = (P[-1]-P[-2]).normalized()
        P = [P[0]-t0*R[0]*.8, P[0]-t0*R[0]*.5]+P+[P[-1]+t1*R[-1]*.5, P[-1]+t1*R[-1]*.8]
        R = [R[0]*.45, R[0]*.85]+R+[R[-1]*.85, R[-1]*.45]
        rs = []
        for i, p in enumerate(P):
            t = (P[min(i+1, len(P)-1)]-P[max(i-1, 0)]).normalized()
            u = side.cross(t).normalized(); w = t.cross(u).normalized()
            rs.append([p+u*R[i]*flat*math.cos(a)+w*R[i]*math.sin(a) for a in (2*math.pi*j/n for j in range(n))])
        s.rings(rs, color)
    def blade(s, rows, color):
        """A lock of hair: a flat, sharp-edged blade. Rows are y, half width, depth, z, x, ridge."""
        rs = []
        for y, w, d, z, x, *r in rows:
            r = r[0] if r else 0
            rs.append([V((x-w, y, z)), V((x+r*w, y, z+d)), V((x+w, y, z)), V((x-r*w*.5, y, z-d*.8))])
        s.rings(rs, color, False)
    def box(s, c, u, v, n, hu, hv, hn, color):
        s.rings([[c+u*a*hu+v*b*hv+n*k*hn for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in (-1, 1)], color, False)
    def mesh(s, name, mat):
        me = bpy.data.meshes.new(name); me.from_pydata([t2b(p) for p in s.v], [], s.f)
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        lay = bm.faces.layers.int.new('part')
        for i, f in enumerate(bm.faces): f[lay] = i
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me)
        idx = [d.value for d in me.attributes['part'].data]; bm.free()
        me.attributes.remove(me.attributes['part'])
        me.polygons.foreach_set('use_smooth', [s.sm[i] for i in idx])
        at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        for p in me.polygons:
            c = lin(s.c[idx[p.index]])
            for li in p.loop_indices:
                nn = me.vertices[me.loops[li].vertex_index].normal if p.use_smooth else p.normal
                k = LIGHT.dot(b2t(nn)); b = .78 if k < -.45 else .88 if k < -.05 else 1.08 if k > .68 else 1
                at.data[li].color = [min(1, x*b) for x in c]+[1]
        me.color_attributes.active_color = at; me.materials.append(mat); me.update(); return me

def islands(o):
    me = o.data; par = list(range(len(me.vertices)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    pos = {}
    for v in me.vertices:
        k = tuple(round(c, 2) for c in v.co)
        if k in pos: par[f(v.index)] = f(pos[k])
        else: pos[k] = v.index
    for e in me.edges: par[f(e.vertices[0])] = f(e.vertices[1])
    g = {}
    for i in range(len(par)): g.setdefault(f(i), []).append(i)
    out = []
    for ids in g.values():
        ps = [b2t(me.vertices[i].co) for i in ids]
        out.append((ids, [min(p[a] for p in ps) for a in range(3)], [max(p[a] for p in ps) for a in range(3)]))
    return out
def drop(o, test):
    ids = [i for isl, lo, hi in islands(o) if test(lo, hi) for i in isl]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in ids], context='VERTS'); bm.to_mesh(o.data); bm.free(); o.data.update()
    return len(ids)
def part(name, like, cut):
    """Puts a new piece on the same joint as `like` (replacing it on a second run)."""
    me = cut.mesh(name, like.data.materials[0]); o = D.get(name)
    if o: o.data = me; return o
    o = bpy.data.objects.new(name, me); like.users_collection[0].objects.link(o)
    o.parent = like.parent; o.matrix_parent_inverse = like.matrix_parent_inverse.copy()
    o.rotation_mode = like.rotation_mode; o.matrix_basis = like.matrix_basis.copy(); return o

def right_hand():
    """A fist round the bow's handle, which stands 42 mm ahead of the wrist joint and is about 60 mm thick."""
    c = Cut(); yaw = math.radians(6); f = V((math.sin(yaw), 0, math.cos(yaw))); b = V((-math.cos(yaw), 0, math.sin(yaw)))
    P = lambda a, k, y: f*a+b*k+V((0, y, 0))
    rs = []
    for a, ctr, hb, hy, yy in ((-52, 0, 26, 30, 0), (-34, 2, 34, 40, -3), (-10, 5, 38, 49, -8), (6, 10, 34, 50, -10), (18, 32, 14, 48, -11), (30, 36, 10, 45, -11)):
        rs.append([P(a, ctr+hb*math.copysign(abs(math.cos(t))**.7, math.cos(t)), yy+hy*math.copysign(abs(math.sin(t))**.7, math.sin(t))) for t in (2*math.pi*j/12 for j in range(12))])
    c.rings(rs, SKIN)
    c.tube([P(-44, 0, 0), P(-30, 0, 0)], [33, 36], SKIN, n=12)        # round, so the forearm can meet it at any angle
    for y, r, k in ((27, 13, 1), (2, 13.5, 1.04), (-23, 13, 1), (-46, 11.5, .95)):
        ring = [P(42+42*k*math.cos(math.radians(q)), 42*k*math.sin(math.radians(q)), y) for q in (80, 42, 4, -34, -72, -108)]
        c.tube([P(8, 34, y)]+ring, [r*1.05, r*1.05, r, r, r, r*.95, r*.85], SKIN)
    c.tube([P(-24, -16, 24), P(4, -42, 42), P(34, -47, 51), P(62, -36, 50)], [18, 16, 14, 11.5], SKIN)
    return c
def left_hand():
    c = Cut(); rs = []
    for y, x, hx, hz, z in ((34, 2, 27, 30, -8), (14, 3, 27, 33, -3), (-14, 5, 23, 42, 1), (-40, 5, 20, 45, 1), (-54, 4, 16, 43, 1), (-66, 2, 9, 38, 1)):
        rs.append([V((x+hx*math.copysign(abs(math.cos(t))**.75, math.cos(t)), y, z+hz*math.copysign(abs(math.sin(t))**.75, math.sin(t)))) for t in (2*math.pi*j/12 for j in range(12))])
    c.rings(rs, SKIN)
    for i, (z, r, k, curl) in enumerate(((32.5, 13, .94, .8), (11, 13.5, 1.05, 1), (-10.5, 13, 1, 1.15), (-31, 11.5, .82, 1.3))):
        c.tube([V((8, -36, z)), V((4, -50-34*k, z*1.04)), V((-9*curl, -50-58*k, z*1.03)), V((-26*curl, -50-70*k, z))], [r*1.08, r, r*.95, r*.8], SKIN, V((0, 0, 1)))
    c.tube([V((2, 0, 30)), V((-8, -28, 52)), V((-18, -56, 58)), V((-26, -78, 50))], [16, 15, 13, 10.5], SKIN, V((1, 0, 0)))
    return c
def ponytail():
    c = Cut()
    # Ponytail: long, flowing over the cloak to the hip, clear of the quiver.
    c.blade([[178, 6, 6, -160, 0], [152, 62, 58, -178, 0], [84, 82, 66, -200, 0, .2], [-30, 78, 48, -218, 22, -.2], [-160, 92, 44, -232, 62, .25], [-300, 80, 40, -268, 100, -.25],
             [-430, 86, 36, -318, 142, .25], [-560, 62, 32, -364, 128, -.2], [-670, 44, 24, -404, 160, .2], [-770, 1, 1, -430, 236]], HAIR)
    c.blade([[70, 40, 40, -206, -40], [-60, 48, 36, -236, -26, .3], [-190, 40, 34, -262, 30, -.3], [-310, 44, 30, -296, 44, .3], [-420, 28, 22, -340, 92], [-520, 1, 1, -384, 62]], HAIR2)
    c.blade([[60, 36, 40, -200, 44], [-90, 44, 36, -218, 96, .3], [-230, 38, 32, -238, 142, -.3], [-360, 40, 28, -282, 176, .3], [-480, 24, 20, -326, 172], [-580, 1, 1, -356, 232]], HAIR2)
    return c
def hair():
    c = Cut()
    for s in (-1, 1):
        side = lambda rows: [[y, w, d, z, s*x, *(s*q for q in r)] for y, w, d, z, x, *r in rows]
        c.blade(side([[-268, 1, 1, 190, 84], [-186, 27, 12, 186, 138, .3], [-100, 33, 14, 186, 86, -.3], [-8, 38, 16, 168, 158, .3], [80, 35, 17, 124, 112, -.3], [150, 32, 18, 108, 148, .3], [222, 32, 22, 104, 120], [264, 20, 14, 92, 106]]), HAIR2)
        c.blade(side([[-150, 1, 1, 98, 190], [-76, 25, 13, 96, 146, .3], [10, 33, 18, 74, 184, -.3], [98, 31, 24, 48, 144, .3], [196, 26, 30, 42, 148]]), HAIR)
        c.blade(side([[178, 1, 1, 112, 132], [226, 27, 14, 126, 112, .3], [272, 36, 18, 138, 76, -.2], [297, 22, 14, 126, 52], [308, 2, 2, 108, 34]]), HAIR2)
    return c
def strap(vest, waist):
    m = vest.matrix_world.inverted()@waist.matrix_world
    vs = [b2t(v.co) for v in vest.data.vertices]; n = len(vs); vs += [b2t(m@v.co) for v in waist.data.vertices]
    tree = BVHTree.FromPolygons(vs, [p.vertices[:] for p in vest.data.polygons]+[[i+n for i in p.vertices] for p in waist.data.polygons])
    u, w, z, C, N = V((-.714, .70, 0)), V((.70, .714, 0)), V((0, 0, 1)), V((-8, 18, 0)), 48
    def loop(off, lift):
        """Taut round the body: the outline of the slice, pulled tight."""
        q = []
        for i in range(N*2):
            a = math.pi*i/N; d = u*math.cos(a)+z*math.sin(a); h = tree.ray_cast(C+w*off+d*700, -d, 700)[0]
            if h: r = (h-C-w*off); q.append((r.dot(u), r.dot(z)))
        q = sorted(set(q)); cr = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); H = []
        for seq in (q, q[::-1]):
            L = []
            for p in seq:
                while len(L) > 1 and cr(L[-2], L[-1], p) <= 0: L.pop()
                L.append(p)
            H += L[:-1]
        out = []
        for i in range(N):
            a = 2*math.pi*i/N; dx, dy = math.cos(a), math.sin(a); best = 0
            for (ax, ay), (bx, by) in zip(H, H[1:]+H[:1]):
                ex, ey = bx-ax, by-ay; det = dx*ey-dy*ex
                if abs(det) < 1e-9: continue
                t = (ax*ey-ay*ex)/det; k = (ax*dy-ay*dx)/det
                if t > 0 and -1e-6 <= k <= 1+1e-6: best = max(best, t)
            out.append(C+w*off+(u*dx+z*dy)*(best+lift))
        return out
    c = Cut()
    for half, lift, col in ((34, 13, DARK), (26, 18, BROWN)):
        a, b = loop(-half, lift), loop(half, lift); ai, bi = loop(-half, -10), loop(half, -10)
        c.rings([[a[i], b[i], bi[i], ai[i]] for i in range(N)], col, False, True)
    q = N//4; mid = loop(0, 18)
    nn = V((0, 0, 1)); p = mid[q]; t = (mid[q+1]-mid[q-1]); t.z = 0; t = t.normalized()
    c.box(p+nn*5, t, w, nn, 38, 36, 7, SILVER); c.box(p+nn*11, t, w, nn, 23, 22, 4, DARK); c.box(p+nn*15+t*2, t, w, nn, 26, 3.5, 3, SILVER)
    return c
def rows(o, table):
    """Reshapes the rings of a lofted piece: {row y: (new y, width x, depth x)}."""
    for v in o.data.vertices:
        p = b2t(v.co)
        for y, (ny, kx, kz) in table.items():
            if abs(p.y-y) < .6: v.co = t2b((p.x*kx, ny, p.z*kz)); break
    o.data.update()

def improve():
    hd, vest, waist = D['Head'], D['Hunter vest'], D['Waist']; log = {}
    for nm, fn in (('Hand', right_hand), ('Hand.001', left_hand)):
        D[nm].data = fn().mesh(nm, D[nm].data.materials[0])
    near = lambda a, b: abs(a-b) < 3
    log['hair'] = drop(hd, lambda lo, hi: near(lo[1], -339) or near(lo[1], -165) or near(lo[1], -250) or near(lo[1], -172) or near(lo[1], -130) or (near(lo[1], 195) and near(hi[1], 303)))
    part('Hair locks', hd, hair())
    tail = ponytail(); tail.v = [v-V(TIE) for v in tail.v]
    joint = D.get('ponytail')
    if not joint:                                         # its own joint, so it can swing
        head = D['head']; joint = bpy.data.objects.new('ponytail', None); head.users_collection[0].objects.link(joint)
        joint.parent = head; joint.location = t2b(TIE)*.001; joint.empty_display_size = .05; joint.rotation_mode = 'QUATERNION'
    o = D.get('Ponytail'); me = tail.mesh('Ponytail', hd.data.materials[0])
    if o: o.data = me
    else:
        o = bpy.data.objects.new('Ponytail', me); joint.users_collection[0].objects.link(o); o.parent = joint; o.scale = (.001,)*3
    log['strap'] = drop(vest, lambda lo, hi: (lo[0] < -170 and 140 < hi[0] < 200 and -200 < lo[1] < -130 and 170 < hi[1] < 230) or (near(lo[0], -55) and near(hi[0], 44)) or (near(lo[0], -37) and near(hi[0], 26)))
    if not vest.get('refit'):
        rows(waist, {142: (142, .90, .93), 61: (61, .955, .95), -68: (-68, .99, .99)})
        rows(vest, {-221: (-286, 1.045, 1.03)})
        rows(D['Neck'], {-34: (-34, 1.1, 1.05), 10: (10, 1.18, 1.08), 121: (121, 1.1, 1.05)})
        rows(D['Jaw and cheeks'], {19: (17, 1.28, 1.05), 49: (48, 1.09, 1.02)})
        vest['refit'] = True
    for nm, back in (('Leather bracer', 46), ('Leather bracer.001', 8)):
        o = D[nm]
        if o.get('refit'): continue
        ax = V((.07, -.82, .57)) if nm == 'Leather bracer' else V((.04, -.95, .31))
        for ids, lo, hi in islands(o):
            lace = max(hi[a]-lo[a] for a in range(3)) < 60 and min(abs(lo[0]), abs(hi[0])) > 35
            for i in ids:
                v = o.data.vertices[i]; q = b2t(v.co)
                if lace: q.x -= math.copysign(10 if back > 20 else 3, q.x); q -= ax*back*.5
                elif q.y < -180: q -= ax*back
                v.co = t2b(q)
        o.data.update(); o['refit'] = True
    bpy.context.view_layer.update()
    part('Chest strap', vest, strap(vest, waist))
    return log
