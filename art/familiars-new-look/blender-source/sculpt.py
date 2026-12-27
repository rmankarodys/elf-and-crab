"""Sculpting tools for the familiars. Game axes: x left(+)/right(-), y up, z front. Shapes are distance fields turned into meshes,
so limbs melt into bodies, cloth drapes over them, and eyes and mouths are drawn right on the surface."""
import bpy, bmesh, math, numpy as np
from math import sin, cos, pi, radians as rad
from mathutils import Vector as V
from mathutils.geometry import delaunay_2d_cdt
A = lambda *p: np.array(p, float)
INK, CLOAK, FOLD, LINING, SILVER, STEEL, GEM, WHITE = 0x1d1417, 0x2a5f3f, 0x1f4a31, 0x18392a, 0xb9c1cb, 0x808a97, 0x35d6c0, 0xfffdf4
def lin(h):
    f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return [f(((h >> s) & 255)/255) for s in (16, 8, 0)]
# ── Distance fields ──
def ell(c, r, rx=0):
    """An ellipsoid, turned rx degrees about the x axis."""
    c, r = A(*c), A(*r); s, k = sin(rad(rx)), cos(rad(rx))
    def f(p):
        q = p-c
        if rx: q = np.stack([q[:, 0], q[:, 1]*k+q[:, 2]*s, -q[:, 1]*s+q[:, 2]*k], 1)
        a = np.linalg.norm(q/r, axis=1); b = np.linalg.norm(q/r**2, axis=1); return a*(a-1)/np.maximum(b, 1e-9)
    return f
def cap(a, b, ra, rb, flat=(1, 1, 1)):
    """A limb from a to b, thinning from ra to rb."""
    a, b, w = A(*a), A(*b), A(*flat)
    def f(p):
        h = np.clip(((p-a)@(b-a))/((b-a)@(b-a)), 0, 1)[:, None]; return np.linalg.norm((p-a-h*(b-a))/w, axis=1)*min(w)-(ra+(rb-ra)*h[:, 0])*min(w)
    return f
def box(c, h, r, taper=0):
    c, h = A(*c), A(*h)
    def f(p):
        q = p-c
        if taper: q = q/np.stack([1-taper*q[:, 2]/h[2]]*2+[np.ones(len(q))], 1)
        d = np.abs(q)-(h-r); return np.linalg.norm(np.maximum(d, 0), axis=1)+np.minimum(d.max(1), 0)-r
    return f
def chain(pts, flat=(1, 1, 1), k=.02): return blend([cap(p[:3], q[:3], p[3], q[3], flat) for p, q in zip(pts, pts[1:])], k)
def blend(fs, k=.05):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            e = g(p); h = np.maximum(k-np.abs(d-e), 0)/k; d = np.minimum(d, e)-h*h*k/4
        return d
    return f
def sym(f): return lambda p: f(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1))
def sym_at(x, f): return lambda p: f(np.stack([x+np.abs(p[:, 0]-x), p[:, 1], p[:, 2]], 1))
def carve(f, g, k=.02):
    def h(p):
        d, e = f(p), -g(p); t = np.maximum(k-np.abs(d-e), 0)/k; return np.maximum(d, e)+t*t*k/4
    return h
def surface(f, lo, hi, res):
    """Naive surface nets."""
    lo, hi = A(*lo), A(*hi); n = np.ceil((hi-lo)/res).astype(int)+1
    ax = [lo[i]+res*np.arange(n[i]) for i in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    D = f(P).reshape(n); S = D < 0
    cs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    sl = lambda a, o: a[tuple(slice(o[i], n[i]-1+o[i]) for i in range(3))]
    cnt = sum(sl(S, c).astype(int) for c in cs); act = (cnt > 0) & (cnt < 8); idx = -np.ones(act.shape, int); idx[act] = np.arange(act.sum()); base = np.argwhere(act).astype(float)
    acc = np.zeros((act.sum(), 3)); num = np.zeros(act.sum())
    for a in cs:
        for d in range(3):
            if a[d]: continue
            b = list(a); b[d] = 1; da, db = sl(D, a)[act], sl(D, b)[act]; x = (da < 0) != (db < 0); t = np.where(x, da/np.where(x, da-db, 1), 0)
            q = np.tile(A(*a), (len(t), 1)); q[:, d] += t; acc += q*x[:, None]; num += x
    vs = lo+(base+acc/num[:, None])*res; fs = []
    for d in range(3):
        u, w = (d+1) % 3, (d+2) % 3; o = [slice(1, n[i]-1) for i in range(3)]; o[d] = slice(0, n[d]-1); o2 = list(o); o2[d] = slice(1, n[d])
        a, b = S[tuple(o)], S[tuple(o2)]; e = np.argwhere(a != b); off = np.array([1 if i != d else 0 for i in range(3)]); e2 = e+off
        for c, inside in zip(e2, a[a != b]):
            q = []
            for du, dw in ((0, 0), (1, 0), (1, 1), (0, 1)):
                g = c.copy(); g[u] -= du; g[w] -= dw; q.append(int(idx[tuple(g)]))
            fs.append(q if inside else q[::-1])
    return vs, fs
def grad(f, p, e=1e-3):
    p = np.atleast_2d(p); g = np.stack([f(p+np.eye(3)[i]*e)-f(p-np.eye(3)[i]*e) for i in range(3)], 1); return g/np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
def settle(f, p, off=0):
    p = np.atleast_2d(np.array(p, float))
    for _ in range(14): p = p-grad(f, p)*(f(p)-off)[:, None]*.8
    return p
def march(f, o, d, off=0, far=3):
    """From o along d until `off` from the surface (None: it misses)."""
    d = d/np.linalg.norm(d); t = 0
    for _ in range(160):
        h = f(np.atleast_2d(o+d*t))[0]-off
        if h < 4e-4: return o+d*t
        t += max(h*.7, 5e-4)
        if t > far: return None
# ── The model being built ──
class Model:
    def __init__(s, name): s.name = name; s.objs = []; s.mats = {}; s.tris = 0
    def mat(s, key, color=None, alpha=1, glow=0, cull=False):
        if key in s.mats: return s.mats[key]
        m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .85; m.use_backface_culling = cull
        if color is None: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
        else: b.inputs['Base Color'].default_value = (*lin(color), 1)
        if glow: b.inputs['Emission Color'].default_value = (*lin(color), 1); b.inputs['Emission Strength'].default_value = glow
        if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
        s.mats[key] = m; return m
    def add(s, name, vs, fs, color, smooth=True, mat=None):
        """color: a hex, or a function of (centre, normal) giving one."""
        me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in vs], [], [list(map(int, f)) for f in fs]); me.validate(); me.update()
        me.polygons.foreach_set('use_smooth', [smooth]*len(me.polygons)); s.tris += sum(len(p.vertices)-2 for p in me.polygons)
        if mat is None:
            at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); memo = {}
            for p in me.polygons:
                c = p.center; n = p.normal; h = color(A(c[0], c[2], -c[1]), A(n[0], n[2], -n[1])) if callable(color) else color
                h = memo.setdefault(h, (*lin(h), 1))
                for li in p.loop_indices: at.data[li].color = h
            mat = s.mat('paint')
        me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); s.objs.append(o); return o
    def flesh(s, name, f, lo, hi, color, res=.014, tris=3000, cuts=(), smooth=True):
        """A sculpted piece. `cuts`: functions whose zero lines become crisp edges between colours."""
        vs, fs = surface(f, lo, hi, res); me = bpy.data.meshes.new('tmp'); me.from_pydata(vs.tolist(), [], fs); bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(o)
        if len(me.polygons) > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris/len(me.polygons)
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        P = [np.array(v.co) for v in me2.vertices]; F = [tuple(p.vertices) for p in me2.polygons]
        for g in cuts:
            val = g(np.array(P)); val = np.where(np.abs(val) < 1.5e-3, 1.5e-3, val).tolist(); mid = {}; out = []
            def cut(i, j):
                key = (min(i, j), max(i, j))
                if key not in mid: t = val[i]/(val[i]-val[j]); mid[key] = len(P); P.append(P[i]+(P[j]-P[i])*t)
                return mid[key]
            for t in F:
                pos = [val[i] > 0 for i in t]
                if all(pos) or not any(pos): out.append(t); continue
                k = next(i for i in range(3) if pos.count(pos[i]) == 1); a, b, c = t[k], t[(k+1) % 3], t[(k+2) % 3]; ab, ca = cut(a, b), cut(c, a)
                out += [(a, ab, ca), (ab, b, c), (ab, c, ca)]
            F = out
        return s.add(name, P, F, color, smooth)
    def rings(s, name, rs, color, smooth=False, closed=False, caps=True, mat=None):
        k = len(rs[0]); m = len(rs); vs = [p for r in rs for p in r]; fs = []
        for i in range(m if closed else m-1):
            for j in range(k): fs.append((i*k+j, i*k+(j+1) % k, ((i+1) % m)*k+(j+1) % k, ((i+1) % m)*k+j))
        if not closed and caps: fs += [tuple(reversed(range(k))), tuple(range((m-1)*k, m*k))]
        return s.fix(s.add(name, vs, fs, color, smooth, mat))
    def fix(s, o):
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
    def spike(s, name, base, tip, w, d, color, side=None, bend=0):
        """A tuft: a flat, sharp blade."""
        b, t = A(*base), A(*tip); a = t-b; a /= np.linalg.norm(a); u = np.cross(a, A(0, 1, 0) if side is None else A(*side)); u /= np.linalg.norm(u); n = np.cross(u, a); m = b+(t-b)*.45+n*bend
        s.rings(name, [[b+u*w, b+n*d, b-u*w, b-n*d], [m+u*w*.72, m+n*d*.8, m-u*w*.72, m-n*d*.8], [t+u*.001, t+n*.001, t-u*.001, t-n*.001]], color)
    def tube(s, name, pts, color, n=8, smooth=True, flat=(1, 1), side=(1, 0, 0), mat=None):
        P = [A(*p[:3]) for p in pts]; rs = []
        for i, p in enumerate(P):
            t = P[min(i+1, len(P)-1)]-P[max(i-1, 0)]; t /= np.linalg.norm(t); u = A(*side)-t*(A(*side)@t); u /= np.linalg.norm(u); w = np.cross(t, u); r = pts[i][3]
            rs.append([p+u*r*flat[0]*cos(2*pi*j/n+pi/n)+w*r*flat[1]*sin(2*pi*j/n+pi/n) for j in range(n)])
        return s.rings(name, rs, color, smooth, mat=mat)
    def ball(s, name, c, r, color, n=12, smooth=True, mat=None):
        c = A(*c); r = A(*r) if hasattr(r, '__len__') else A(r, r, r)
        return s.rings(name, [[c+r*A(sin(t)*cos(a), cos(t), sin(t)*sin(a)) for a in (2*pi*j/n for j in range(n))] for t in (pi*max(.02, min(n//2-.02, i))/(n//2) for i in range(n//2+1))], color, smooth, mat=mat)
    def decal(s, name, f, c, d, poly, color, off=.004, up=(0, 1, 0), grid=.012, raise_=0):
        """A flat drawing (u to the creature's left, v up), laid on the surface along -d."""
        c, d = A(*c), A(*d); d = d/np.linalg.norm(d); R = np.cross(A(*up), d); R /= np.linalg.norm(R); U = np.cross(d, R); q = [V(p) for p in poly]; pts = list(q)
        us, ws = [p[0] for p in poly], [p[1] for p in poly]
        inside = lambda x, y: sum((a[1] > y) != (b[1] > y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a, b in zip(poly, poly[1:]+poly[:1])) % 2
        for x in np.arange(min(us), max(us), grid):
            for y in np.arange(min(ws), max(ws), grid):
                if inside(x, y) and min(math.hypot(x-a, y-b) for a, b in poly) > grid*.45: pts.append(V((x, y)))
        v2, _, tris, *_ = delaunay_2d_cdt(pts, [], [list(range(len(poly)))], 1, 1e-5); P = []; last = c
        w = max(max(us)-min(us), max(ws)-min(ws))
        for v in v2:
            o = c+R*v[0]+U*v[1]; h = march(f, o+d*(w+.15), -d, off, w*2+.6); h = o if h is None else h; P.append(h)
        o = s.add(name, P, tris, color)
        nn = sum((np.cross(P[t[1]]-P[t[0]], P[t[2]]-P[t[0]]) for t in tris), A(0, 0, 0))
        if nn@d < 0: o.data.flip_normals()
        return o
    def stroke(s, name, f, pts, w, color=INK, off=.004, taper=True, n=5):
        """A drawn line on the surface."""
        P = [A(*p) for p in pts]; Q = []
        for i in range(len(P)-1):
            for t in np.arange(0, 1, 1/n):
                a, b, c, d = P[max(i-1, 0)], P[i], P[i+1], P[min(i+2, len(P)-1)]; Q.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
        Q.append(P[-1]); Q = settle(f, Q, off); N = grad(f, Q); vs = []; m = len(Q)
        for i in range(m):
            t = Q[min(i+1, m-1)]-Q[max(i-1, 0)]; u = np.cross(N[i], t); u /= max(np.linalg.norm(u), 1e-9); h = w*(max(.12, sin(pi*(i+.35)/(m-.3))**.6) if taper else 1)/2
            vs += [Q[i]+u*h, Q[i]-u*h]
        fs = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(m-1)]; o = s.add(name, vs, fs, color); a, b, c = vs[0], vs[1], vs[2]
        if np.cross(b-a, c-a)@N[0] > 0: pass
        k = m//2-1; q = [vs[i] for i in fs[k]]
        if np.cross(q[1]-q[0], q[2]-q[0])@N[k] < 0: o.data.flip_normals()
        return o
    # ── Shared dress: cloak, clasp, circlet ──
    def cloak(s, f, neck, tilt, length, off=.02, folds=11, fold=.018, gap=9, cols=56, rows=9, name='cape', collar=(.05, .075), axis=(0, 1, 0), scale=1):
        """Cloth laid from a ring round the neck, sliding down over the body. length(a): how far it hangs at angle a (0 front, 180 back)."""
        C = A(*neck); angs = np.linspace(gap, 360-gap, cols+1); grid = []; ring = lambda a: A(sin(rad(a)), 0, cos(rad(a)))
        def start(a, o): 
            d = ring(a); c = C+A(0, -tilt*cos(rad(a)), 0); p = c.copy()
            for _ in range(300):
                if f(np.atleast_2d(p))[0] > o: break
                p = p+d*.004*scale
            return p
        for i, a in enumerate(angs):
            d = ring(a); p = start(a, off); L = length(a if a <= 180 else 360-a, i); col = [p]; ds = L/rows/3
            for k in range(rows*3):
                for th in range(-80, 60, 5):
                    q = p+(d*cos(rad(th))+A(0, sin(rad(th)), 0))*ds
                    if f(np.atleast_2d(q))[0] >= off: break
                p = q
                if k % 3 == 2:
                    t = (k+1)/(rows*3); wob = fold*t**.8*(cos(rad(a)*folds)+.4*sin(rad(a)*folds*.53+1)); g = grad(f, p)[0]; col.append(p+(d*.6+g*.4)*max(wob, -off*.6))
            grid.append(col)
        P = [p for c in grid for p in c]; n = rows+1; m = len(grid); thick = .012*scale
        G = np.array(P).reshape(m, n, 3); N = np.zeros_like(G)
        for i in range(m):
            for j in range(n):
                x = np.cross(G[i, min(j+1, n-1)]-G[i, max(j-1, 0)], G[min(i+1, m-1), j]-G[max(i-1, 0), j]); N[i, j] = x/max(np.linalg.norm(x), 1e-9)
        if (N[m//2, 2]@A(0, 1, 0)) < 0: N = -N
        out = list(G.reshape(-1, 3))+list((G-N*thick).reshape(-1, 3)); fs = []; o = m*n
        for i in range(m-1):
            for j in range(n-1): a, b, c, d = i*n+j, (i+1)*n+j, (i+1)*n+j+1, i*n+j+1; fs += [(a, b, c, d), (o+d, o+c, o+b, o+a)]
        for i in range(m-1): a, b = i*n+n-1, (i+1)*n+n-1; fs.append((a, b, o+b, o+a)); a, b = i*n, (i+1)*n; fs.append((a, o+a, o+b, b))
        for j in range(n-1): a, b = j, j+1; fs.append((a, b, o+b, o+a)); a, b = (m-1)*n+j, (m-1)*n+j+1; fs.append((a, o+a, o+b, b))
        half = (m-1)*(n-1)*2; ob = s.add(name, out, fs, CLOAK, False); s.fix(ob); at = ob.data.color_attributes['Color']
        for q in ob.data.polygons:
            i = q.index; h = LINING if i >= half or i % 2 else (FOLD if cos(rad(angs[i//2//(n-1)]+3)*folds) < -.35 else CLOAK)
            for li in q.loop_indices: at.data[li].color = (*lin(h), 1)
        # A folded cowl round the neck.
        w, h = collar; rs = []
        for i, a in enumerate(np.linspace(0, 360, 21)[:-1]):
            d = ring(a); p = start(a, off*.4); k = 1+.22*cos(rad(a)*5+.6)+.12*sin(rad(a)*8); up = A(0, 1, 0)
            rs.append([p-up*h*.55, p+d*w*.95*k-up*h*.62, p+d*w*1.05*k-up*h*.05, p+d*w*.55*k+up*h*.35*k, p+d*w*.1+up*h*.5*k])
        s.rings(name+'_collar', rs, lambda c, n: FOLD if n[1] < -.1 else CLOAK, False, True)
        return start(0, off)+A(0, 0, w)
    def leaf(s, name, c, size, dirn=(0, 0, 1), roll=-14):
        """The silver leaf that holds the cloak."""
        c, d = A(*c), A(*dirn); d = d/np.linalg.norm(d); R = np.cross(A(0, 1, 0), d); R /= np.linalg.norm(R); U = np.cross(d, R); q = rad(roll); R, U = R*cos(q)+U*sin(q), U*cos(q)-R*sin(q)
        half = [(0, 1), (.2, .72), (.16, .62), (.42, .38), (.34, .24), (.5, -.02), (.36, -.14), (.36, -.42), (.12, -.62), (.07, -1)]
        for sd, h in ((1, SILVER), (-1, STEEL)):
            vs = [c+R*x*sd*size+U*y*size+d*size*.05 for x, y in half]; mid = [c+U*y*size+d*size*.24 for _, y in half]; bk = [v-d*size*.12 for v in vs]; n = len(half); fs = []
            for i in range(n-1): fs += [(i, i+1, n+i+1, n+i), (2*n+i, 2*n+i+1, i+1, i)]
            ob = s.add(f'{name}_{"a" if sd > 0 else "b"}', vs+mid+bk, fs, h, False); s.fix(ob)
            if sum((p.normal for p in ob.data.polygons if p.index % 2 == 0), V((0, 0, 0)))@V((d[0], -d[2], d[1])) < 0: ob.data.flip_normals()
    def gem(s, name, c, w, h, d, color=GEM, dirn=(0, 0, 1), glow=0):
        c, D = A(*c), A(*dirn); D = D/np.linalg.norm(D); R = np.cross(A(0, 1, 0), D); R /= np.linalg.norm(R); U = np.cross(D, R)
        s.fix(s.add(name, [c+U*h, c+R*w, c-U*h, c-R*w, c+D*d, c-D*d*.5], [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0), (0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 0, 5)], color, False, s.mat('gem', color, 1, .35) if glow else None))
    def circlet(s, f, c, tilt, w, size, dip=.03, off=.006, name='head_circlet', span=125, gem=True, prefix='head_'):
        """A silver band round the brow, dipping to a gem in front."""
        C = A(*c); rs = []; front = None
        for a in np.linspace(-span, span, 33):
            d = A(sin(rad(a)), 0, cos(rad(a))); y = tilt*(1-cos(rad(a)))-dip*max(0, 1-abs(a)/28)
            p = march(f, C+A(0, y, 0)+d*1.2*size, -d, off, 3)
            if p is None: continue
            u = A(0, 1, 0); rs.append([p-d*off*2-u*w, p+d*w*.45-u*w, p+d*w*.45+u*w, p-d*off*2+u*w])
            if abs(a) < 1: front = p
        s.rings(name, rs, SILVER, False)
        if gem: 
            s.gem(prefix+'gem_mount', front+A(0, w*.6, w*.5), w*2.6, w*3.6, w*1.1, SILVER); s.gem(prefix+'gem', front+A(0, w*.6, w*1.2), w*1.7, w*2.6, w*1.5, GEM)
    # ── Charms: the magic that floats round a familiar. Parts are named charm_<i>_…; 'magic_' in a name means no outline ──
    def cutout(s, name, c, poly, t, color, face=0, puff=0, mat=None, tilt=0):
        """A flat shape in the air, `face` degrees round from the front; puff makes the middle thicker."""
        c = A(*c); R = A(cos(rad(face)), 0, -sin(rad(face))); N = A(sin(rad(face)), 0, cos(rad(face))); q = rad(tilt); poly = [(x*cos(q)-y*sin(q), x*sin(q)+y*cos(q)) for x, y in poly]; n = len(poly); at = lambda x, y, z: c+R*x+A(0, y, 0)+N*z
        vs = [at(x, y, t) for x, y in poly]+[at(x, y, -t) for x, y in poly]; fs = []
        for i in range(n): j = (i+1) % n; fs.append((i, n+i, n+j, j))
        if puff: mx, my = sum(p[0] for p in poly)/n, sum(p[1] for p in poly)/n; vs += [at(mx, my, t+puff), at(mx, my, -t-puff)]; fs += [(i, (i+1) % n, 2*n) for i in range(n)]+[(n+(i+1) % n, n+i, 2*n+1) for i in range(n)]
        else: _, _, tr, *_ = delaunay_2d_cdt([V(p) for p in poly], [], [list(range(n))], 1, 1e-5); fs += [tuple(x) for x in tr]+[tuple(n+i for i in reversed(x)) for x in tr]
        return s.fix(s.add(name, vs, fs, color, False, mat))
    def swirl(s, name, c, r, a0, a1, w, tilt, mat, rise=0):
        """A ribbon of light curling round a point, thin at both ends."""
        pts = []
        for i in range(17):
            t = i/16; a = rad(a0+(a1-a0)*t); p = A(r*sin(a), rise*(t-.5), r*cos(a)); k = rad(tilt); p = A(p[0]*cos(k)-p[1]*sin(k), p[0]*sin(k)+p[1]*cos(k), p[2]); pts.append((*(A(*c)+p), max(.0015, w*sin(pi*t)**.8)))
        s.tube(name, pts, 0, 5, side=(0, 1, 0), mat=mat)
    def star(s, name, c, r, mat): s.cutout(name, c, [(r*(1 if i % 2 == 0 else .26)*sin(pi*i/4)*(1 if i % 4 == 0 else .7), r*(1 if i % 2 == 0 else .26)*cos(pi*i/4)) for i in range(8)], .002, 0, puff=r*.18, mat=mat)
    def save(s, out, scale=1):
        bpy.ops.object.select_all(action='DESELECT')
        for o in s.objs: o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=f'{out}/{s.name}.glb', export_format='GLB', use_selection=True, export_animations=False, export_vertex_color='ACTIVE', export_yup=True)
        print('BUILT', s.name, 'tris', s.tris, 'parts', len(s.objs))
def along(pts):
    """How far along a line of points the nearest place is."""
    P = np.array([p[:3] for p in pts], float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    def f(p):
        best = np.full(len(p), 9e9); out = np.zeros(len(p))
        for i in range(len(P)-1):
            d = P[i+1]-P[i]; h = np.clip(((p-P[i])@d)/(d@d), 0, 1); e = np.linalg.norm(p-P[i]-h[:, None]*d, axis=1); k = e < best; best[k] = e[k]; out[k] = (L[i]+h*(L[i+1]-L[i]))[k]
        return out
    return f
def plate(poly, zc, k=1.4, h=.2, x=1):
    """A thick faceted cut-out in the x-y plane, ridged like a cut gem."""
    Q = np.array(poly, float)
    def f(p):
        q = p[:, :2]*A(x, 1); d = np.full(len(q), 9e9); ins = np.zeros(len(q), bool)
        for a, b in zip(Q, np.roll(Q, -1, 0)):
            e = b-a; t = np.clip(((q-a)@e)/(e@e), 0, 1); d = np.minimum(d, np.linalg.norm(q-a-t[:, None]*e, axis=1))
            ins ^= ((a[1] > q[:, 1]) != (b[1] > q[:, 1])) & (q[:, 0] < e[0]*(q[:, 1]-a[1])/(e[1] if e[1] else 1e-9)+a[0])
        z = np.abs(p[:, 2]-zc); return np.maximum((np.where(ins, -d, d)*k+z)/math.hypot(1, k), z-h)
    return f
tri = lambda x: 2*np.abs(2*(x-np.floor(x+.5)))-1      # a zigzag, -1..1
def eyes(m, f, c, d, w, h, lid=.35, look=(.0, 0), brow=True, white=WHITE, pupil=INK, pre='head_', tilt=0, brow_lift=1, lashes=0, iris=None, z=1):
    """A pair of drawn eyes: outline, white, pupil, shine, heavy lid, brow. `lid`: how much of the top is cut flat."""
    for s in (1, -1):
        rot = lambda q: [((x*cos(tilt)-y*sin(tilt))*s, x*sin(tilt)+y*cos(tilt)) for x, y in q][::s]
        def shape(k, n=22):
            o = []
            for i in range(n): a = 2*pi*i/n; o.append((w*cos(a)+(k if cos(a) > 0 else -k)*.8*abs(cos(a)), min(h*sin(a), h*(1-lid))+k*sin(a)))
            return rot(o)
        C, Dn = (c[0]*s, c[1], c[2]), (d[0]*s, d[1], d[2]); g = max(w, h)/3.2; T = h*(1-lid)
        m.decal(f'{pre}lid_ink_{s}', f, C, Dn, shape(w*.13), INK, .003*z, grid=g); m.decal(f'{pre}iris_white_{s}', f, C, Dn, shape(0), white, .0055*z, grid=g)
        px, py = look[0]*w*s, look[1]*h; pr = w*.46; ov = lambda x, y, a, b, top=9: [(x+a*cos(2*pi*i/16), min(top, y+b*sin(2*pi*i/16))) for i in range(16)]
        flip = lambda q: [(x*s, y) for x, y in q][::s]
        if iris: m.decal(f'{pre}iris_{s}', f, C, Dn, flip(ov(px*s, py, pr*1.25, h*.74, T*.98)), iris, .0075*z, grid=g)
        m.decal(f'{pre}pupil_{s}', f, C, Dn, flip(ov(px*s, py, pr*(.85 if iris else 1), h*(.52 if iris else .66), T*.98)), pupil, .0095*z, grid=g)
        m.decal(f'{pre}shine_{s}', f, C, Dn, flip(ov(px*s-pr*.3*s, min(py+h*.28, T*.55), w*.15, h*.15)), WHITE, .0115*z, grid=g)
        # The upper lid: a thick line, winged at the outer corner.
        m.decal(f'{pre}lid_{s}', f, C, Dn, rot([(-w*1.12, T*.25), (-w*.8, T*.98), (0, T*1.12), (w*.85, T*1.02), (w*(1.28+lashes), T*(.62+lashes)), (w*1.0, T*.35), (w*.72, T*.74), (0, T*.84), (-w*.75, T*.7)][::-1]), INK, .013*z, grid=g)
        if brow: m.decal(f'{pre}brow_{s}', f, C, Dn, rot([(-w*.95, T+h*.42*brow_lift), (0, T+h*.82*brow_lift), (w*1.1, T+h*.5*brow_lift), (0, T+h*.62*brow_lift)][::-1]), INK, .006*z, grid=g)
