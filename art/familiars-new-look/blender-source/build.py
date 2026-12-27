import sys, os, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
which = sys.argv[sys.argv.index('--')+1]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import importlib
for mod in ('quads', 'others'):
    try: M = importlib.import_module(mod)
    except ModuleNotFoundError: continue
    M.OUT = HERE+'/out'
    if hasattr(M, which): getattr(M, which)(); break

for o in bpy.data.objects:
    if o.type == 'MESH':
        c = [v.co for v in o.data.vertices]; big = max((max(p[i] for p in c)-min(p[i] for p in c)) for i in range(3))
        if any(q != q for p in c for q in p): print('BAD nan', o.name)
        for e in o.data.edges:
            if (c[e.vertices[0]]-c[e.vertices[1]]).length > .8*big and len(c) > 60: print('BAD long edge', o.name); break
        if min(p[2] for p in c) < -.03: print('BAD below ground', o.name, round(min(p[2] for p in c), 3))
