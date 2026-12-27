from sculpt import *
def crab():
    m = Model('crab'); R, R2, P = 0xd4481f, 0xa93415, 0xf0a066; Z = 3.2
    shell = blend([ell((0, 1.42, .05), (1.22, .62, .88)), ell((0, 1.05, .10), (1.02, .50, .80)), ell((0, 1.72, .30), (.78, .42, .62))], .25)
    grin = lambda p: 1.60+.30*(np.abs(p[:, 0])/.62)**2.2
    face = lambda p: np.minimum(np.minimum(grin(p)-p[:, 1], (.66-np.abs(p[:, 0]))*.8), p[:, 2]-.2)
    belly = lambda p: np.minimum(.98+.05*tri(p[:, 0]*2.4)-.10*np.abs(p[:, 0])-p[:, 1], p[:, 2]+.1)
    m.flesh('carapace', shell, (-1.4, .4, -1.05), (1.4, 2.3, 1.15), lambda c, n: P if max(face(c[None])[0], belly(c[None])[0]) > 0 else R2 if n[1] < -.45 else R, .05, 1100, [face, belly], False)
    m.stroke('smile_grin', shell, [(-.70, 1.98, .8), (-.60, 1.86, .85), (-.32, 1.665, .95), (0, 1.60, 1.0), (.32, 1.665, .95), (.60, 1.86, .85), (.70, 1.98, .8)], .055, off=.02)
    for i, l in enumerate([[(-.62, .92, .8), (-.36, .80, .85), (0, .86, .9), (.36, .80, .85), (.62, .92, .8)], [(-.36, .80, .85), (-.44, .62, .7)], [(.36, .80, .85), (.44, .62, .7)]]): m.stroke(f'smile_plate{i}', shell, l, .028, R2, .02)
    for x in (-1, 1):
        for i, (y, z) in enumerate([(1.25, .35), (1.05, .30), (1.2, -.2)]): m.spike(f'carapace_edge{i}_{x}', (x*1.02, y, z), (x*1.34, y-.12, z+.04), .11, .07, R, (0, 0, 1))
        m.tube(f'eyestalk_{x}', [(x*.30, 1.95, .52, .085), (x*.35, 2.15, .56, .065), (x*.40, 2.35, .58, .085)], R, 7, False)
    E = sym(ell((.42, 2.56, .58), (.285, .325, .25)))
    m.flesh('eyeball', E, (-.8, 2.15, .25), (.8, 2.95, .9), R, .035, 700)
    eyes(m, E, (.42, 2.55, .80), (.10, .0, 1), .195, .245, .12, (-.22, .06), brow=False, pre='smile_', z=Z)
    arc = [(.76, 2.62, .60), (.70, 2.80, .66), (.54, 2.92, .70), (.34, 2.91, .74), (.16, 2.80, .82), (0, 2.71, .88)]; pts = [(-a, b, c, .042) for a, b, c in arc]+[(a, b, c, .042) for a, b, c in arc[-2::-1]]
    m.tube('silver_circlet', pts, SILVER, 6, False, side=(0, 0, 1)); m.gem('crown_gem_mount', (0, 2.72, .89), .13, .20, .06, SILVER); m.gem('crown_gem', (0, 2.72, .93), .085, .14, .09)
    # Claws: great jagged cut-outs, ridged like gems.
    big = [(1.62, 2.46), (1.95, 2.40), (2.32, 2.62), (2.60, 3.02), (2.62, 3.50), (2.42, 3.92), (1.96, 4.30), (2.04, 3.90), (1.88, 3.74), (2.08, 3.58), (1.92, 3.38), (2.04, 3.22), (1.84, 3.06), (1.58, 2.94), (1.48, 2.68)]
    thumb = [(1.44, 2.82), (1.80, 2.98), (1.84, 3.20), (1.70, 3.34), (1.76, 3.48), (1.46, 3.95), (1.32, 3.55), (1.30, 3.12)]
    for x in (-1, 1):
        inn = lambda p, x=x: 2.20-.10*np.abs(p[:, 1]-3.3)+.03*tri(p[:, 1]*2)-p[:, 0]*x-9*np.maximum(0, 2.95-p[:, 1])
        m.flesh(f'claw_palm_{x}', plate(big, .36, 1.0, .25, x), (min(x*1.35, x*2.75), 2.28, .02), (max(x*1.35, x*2.75), 4.42, .70), lambda c, n, inn=inn: P if inn(c[None])[0] > 0 else (R2 if n[1] < -.5 or n[2] < -.3 else R), .036, 700, [inn], False)
        m.flesh(f'inner_pincer_{x}0', plate(thumb, .36, 1.1, .19, x), (min(x*1.18, x*1.95), 2.7, .08), (max(x*1.18, x*1.95), 4.05, .64), lambda c, n, x=x: P if n[0]*x > .3 else R, .034, 360, (), False)
        m.tube(f'arm_{x}0', [(x*.86, 1.50, .42, .15), (x*1.05, 1.56, .44, .17), (x*1.52, 1.88, .44, .19), (x*1.62, 1.98, .43, .12)], R, 6, False, side=(0, 0, 1))
        m.tube(f'arm_{x}1', [(x*1.52, 1.86, .42, .13), (x*1.60, 2.02, .42, .18), (x*1.74, 2.38, .38, .21), (x*1.78, 2.54, .37, .14)], R, 6, False, side=(0, 0, 1))
        for i, (hz, kz, fz, kx) in enumerate([(.62, .92, 1.12, 1.50), (.26, .40, .48, 1.72), (-.12, -.16, -.22, 1.74), (-.46, -.68, -.86, 1.56)]):
            m.tube(f'leg_{x}_{i}0', [(x*.80, .98, hz, .13), (x*1.0, 1.06, hz*.8+kz*.2, .155), (x*(kx-.08), 1.32, kz, .15), (x*(kx+.05), 1.30, kz, .09)], R, 6, False, side=(0, 0, 1))
            m.tube(f'leg_{x}_{i}1', [(x*(kx-.04), 1.36, kz, .10), (x*(kx+.08), 1.20, kz, .165), (x*(kx+.22), .78, kz*.5+fz*.5, .145), (x*(kx+.20), .40, kz*.2+fz*.8, .085), (x*(kx+.10), .0, fz, .008)], lambda c, n, x=x: P if n[0]*x > .45 and n[1] > -.2 else R2 if n[0]*x < -.6 else R, 6, False, side=(0, 0, 1))
    hem = lambda a, i: .36+.85*(max(0, a-35)/145)**1.3+.13*tri(a/45+.25)
    p = m.cloak(shell, (0, 1.52, .06), .30, hem, .05, 6, .07, 10, 56, 8, 'forest_cape', (.14, .24), scale=3)
    m.leaf('silver_leaf_clasp', p+A(0, -.08, .0), .27, (0, .1, 1))
    fm, im = m.mat('flame', 0x0d9c8a), m.mat('flame_core', 0x9fe8d6)
    for i, (x, y, z, k) in enumerate([(-.95, 3.55, .05, .85), (0, 3.75, -.1, 1.15), (.92, 3.60, .0, .95)]):
        m.tube(f'magic_flame_{i}', [(x, y-.20*k, z, .02), (x, y-.15*k, z, .11*k), (x, y, z, .175*k), (x+.02, y+.14*k, z, .13*k), (x+.08*k, y+.28*k, z, .065*k), (x+.05*k, y+.42*k, z, .035*k), (x-.06*k, y+.55*k, z, .003)], 0, 9, mat=fm)
        c = A(x+.30, y+.28, z); m.fix(m.add(f'magic_spark_{i}', [c+A(0, .1, 0), c+A(.022, .022, 0), c+A(.08, 0, 0), c+A(.022, -.022, 0), c+A(0, -.1, 0), c+A(-.022, -.022, 0), c+A(-.08, 0, 0), c+A(-.022, .022, 0), c+A(0, 0, .025), c-A(0, 0, .025)], [(j, (j+1) % 8, 8) for j in range(8)]+[((j+1) % 8, j, 9) for j in range(8)], 0, False, im))
    m.save(OUT)
def goldfish():
    m = Model('fishbowl'); O, F, FD, BR, BD, EM = 0xf0701a, 0xe0520f, 0xb83d0a, 0xbd8426, 0x875a18, 0x14b25a
    C, RR = A(0, .985, 0), .455
    # The bowl is drawn by its far wall only (inside-out shells), so nothing ever tints the fish.
    def shell(name, r, y0, y1, color, wave=0):
        ps = [math.acos(max(-1, min(1, (y-C[1])/r))) for y in (y1, y0)]; k = 30; rs = []
        for t in np.linspace(ps[0], ps[1], 13): rs.append([C+A(r*sin(t)*cos(a), r*cos(t)+(wave*sin(a*5) if t == ps[0] else 0), r*sin(t)*sin(a)) for a in (2*pi*j/k for j in range(k))])
        o = m.rings(name, rs, 0, True, caps=False, mat=m.mat(name, color, cull=True)); q = o.data.polygons[k*6]; c = q.center-V((C[0], -C[2], C[1]))
        if q.normal@c > 0: o.data.flip_normals()
    shell('bowl_water_edge', RR+.013, .56, 1.372, INK); shell('bowl_glass_wall', RR, .56, 1.372, 0x6fbfe8); shell('bowl_water_wall', RR-.032, .58, 1.245, 0x1486d8, .012)
    ring = lambda r, y, k=30: [A(r*sin(2*pi*j/k), y, r*cos(2*pi*j/k)) for j in range(k)]
    m.rings('bowl_lip', [ring(.262, 1.362), ring(.300, 1.375), ring(.312, 1.425), ring(.272, 1.432), ring(.246, 1.385)], 0x6fbfe8, True, True)
    m.add('bowl_glass_neck', [A(0, 1.368, 0)]+[A(.25*sin(2*pi*j/24), 1.368, .25*cos(2*pi*j/24)) for j in range(24)], [(0, 1+(j+1) % 24, 1+j) for j in range(24)], 0, False, m.mat('neck', 0x6fbfe8, cull=True))
    ball = ell(C, (RR,)*3); W = 0xf2fcff
    for i, (d, poly) in enumerate([((-.62, .42, .66), [(-.035, .10), (.045, .10), (.03, -.05), (-.05, -.045)]), ((-.76, .10, .64), [(-.02, .05), (.02, .05), (.018, -.05), (-.02, -.04)]), ((.70, -.12, -.70), [(-.03, .10), (.03, .10), (.02, -.08), (-.03, -.07)])]): m.decal(f'bowl_glint_{i}', ball, C+A(*d)*RR, d, poly, W, .004, grid=.03)
    m.add('bowl_pebble_floor', [A(0, .706, 0)]+ring(.392, .698, 24), [(0, 1+j, 1+(j+1) % 24) for j in range(24)], 0x2d5672, False)
    for i in range(9): a = i*2.4; r = .12+.022*i; m.ball(f'bowl_pebble_{i}', (r*cos(a), .712+.01*(i % 3), r*sin(a)), (.075, .05, .065), (0x2d5672, 0x3b6c86, 0x24475f)[i % 3], 7, False)
    for i, (x, z, h, l) in enumerate([(-.27, -.06, .34, .05), (-.21, -.14, .24, -.04), (.27, -.08, .30, -.05), (.22, .06, .18, .04), (-.24, .10, .16, .03), (.05, -.30, .30, .05)]): m.tube(f'bowl_weed_{i}', [(x, .66, z, .012), (x+l*.5, .66+h*.3, z, .032), (x-l*.4, .66+h*.65, z, .026), (x+l*.6, .66+h, z, .002)], 0x1f8a52, 4, False, (1, .3))
    for i, (x, y, z, r) in enumerate([(.26, 1.08, .20, .024), (.24, 1.17, .22, .030), (.27, 1.00, .17, .015), (-.24, 1.14, -.14, .020), (.20, .88, .27, .014)]): m.ball(f'bowl_bubble_{i}', (x, y, z), r, 0xd8f4ff, 8)
    # The brass base.
    m.rings('base_band', [ring(.15, .425), ring(.30, .455), ring(.405, .515), ring(.415, .53), ring(.455, .665), ring(.462, .70), ring(.44, .712), ring(.40, .69)], lambda c, n: BD if n[1] < -.6 else BR, True)
    for y, r, w in ((.695, .458, .016), (.532, .414, .014)): m.rings(f'base_lip_{y}', [ring(r-.01, y-w), ring(r+.012, y-w), ring(r+.014, y+w), ring(r-.01, y+w)], BD, True, True)
    for a in (0, 90, 180, 270):
        d = A(sin(rad(a)), -.28, cos(rad(a))); s = A(cos(rad(a)), 0, -sin(rad(a))); at = lambda r, y: A(r*sin(rad(a)), y, r*cos(rad(a))); f = a == 0
        m.gem(f'base_mount_{a}', at(.452, .612), .075 if f else .05, .115 if f else .07, .025, BD, (d[0], 0, d[2])); m.gem(f'base_gem_{a}', at(.468, .612), .048 if f else .030, .080 if f else .045, .035, EM, (d[0], 0, d[2]))
        for k in (-1, 1): m.gem(f'base_rune_{a}_{k}', at(.424, .612)+s*k*.135, .024, .030, .012, 0x4df09a, (d[0]+s[0]*k*.3, 0, d[2]+s[2]*k*.3)); m.ball(f'base_rivet_{a}_{k}', at(.405, .618)+s*k*.215, .020, BD, 8)
    for x in (-1, 1):
        for z in (-1, 1):
            n = f'leg_{x}_{z}'; d = A(x, 0, z)/2**.5; s = np.cross(A(0, 1, 0), d); h = d*.505+A(0, .565, 0); up = A(0, 1, 0)
            disc = lambda o, r, k=18: [h+d*o+s*r*sin(2*pi*j/k)+up*r*cos(2*pi*j/k) for j in range(k)]
            m.rings(n, [disc(-.085, .07), disc(-.07, .098), disc(.045, .104), disc(.062, .085)], BR, True); m.rings(n+'_ring', [disc(.05, .078), disc(.078, .074), disc(.082, .058), disc(.06, .056)], BD, True, True)
            m.gem(n+'_gem', h+d*.066, .055, .055, .035, EM, d); m.ball(n+'_emerald', h+d*.066, .050, EM, 10); m.ball(n+'_gem_shine', h+d*.112+up*.018-s*.012, .011, 0xd9ffe8, 6)
            a, b = h-up*.06, d*.665+A(0, .13, 0); m.tube(n+'_strut', [(*a, .052), (*(a*.4+b*.6), .058), (*(a*.38+b*.62), .072), (*b, .074)], BR, 12, side=tuple(s))
            cir = lambda r, y, k=20: [d*.675+A(r*sin(2*pi*j/k), y, r*cos(2*pi*j/k)) for j in range(k)]
            m.rings(n+'_foot', [cir(.158, .045), cir(.152, .085), cir(.125, .135), cir(.08, .168), cir(.03, .180)], BR, True); m.rings(n+'_sole', [cir(.150, 0), cir(.166, .006), cir(.168, .046), cir(.150, .052)], BD, True)
    # The fish.
    H = sym(blend([ell((0, .965, .045), (.135, .165, .185)), cap((0, .965, -.05), (0, .97, -.19), .095, .035)], .06))
    m.flesh('head_fish', H, (-.2, .75, -.27), (.2, 1.18, .27), O, .012, 1500)
    fan = lambda n, base, tips, t=.012, c=F: m.fix(m.add(n, [q for b in base+tips for q in (A(*b)+A(t, 0, 0), A(*b)-A(t, 0, 0))], (lambda N: [tuple(2*i for i in range(N)), tuple(2*i+1 for i in reversed(range(N)))]+[(2*i, 2*i+1, 2*((i+1) % N)+1, 2*((i+1) % N)) for i in range(N)])(len(base+tips)), c, False))
    fan('head_dorsal', [(0, 1.08, .09), (0, 1.05, -.12)], [(0, 1.12, -.20), (0, 1.17, -.15), (0, 1.20, -.13), (0, 1.235, -.06), (0, 1.22, .01)])
    fan('tail_fin_top', [(0, .945, -.17), (0, .985, -.17)], [(0, 1.09, -.27), (0, 1.17, -.375), (0, 1.07, -.355), (0, .985, -.31)]); fan('tail_fin_bottom', [(0, .985, -.17), (0, .945, -.17)], [(0, .86, -.25), (0, .775, -.345), (0, .87, -.335), (0, .975, -.31)])
    for x in (-1, 1):
        fan(f'head_pectoral_{x}', [(x*.115, .90, .06), (x*.12, .935, .02)], [(x*.20, .91, -.08), (x*.20, .86, -.075), (x*.185, .82, -.05), (x*.155, .835, .0)])
        fan(f'head_pelvic_{x}', [(x*.05, .82, .06), (x*.05, .82, -.02)], [(x*.085, .745, -.07), (x*.085, .74, -.02), (x*.07, .765, .03)])
        for i, (y, z) in enumerate([(1.01, -.06), (.965, -.085), (.92, -.06), (.985, -.125), (.94, -.13)]): m.stroke(f'head_cheek_scale{i}_{x}', H, [(x*.12, y+.022, z), (x*.12, y, z-.017), (x*.12, y-.022, z)], .008, FD)
        m.stroke(f'head_smile_{x}', H, [(0, .885, .23), (x*.035, .888, .22), (x*.065, .905, .20), (x*.078, .922, .19)], .011)
    eyes(m, H, (.062, 1.005, .20), (.40, .12, .9), .056, .066, .04, (-.18, .0), z=.8, brow_lift=.85)
    # Magic: two fish of light racing round the bowl, each on its own stream of water. (Built flat; the game tilts the ring.)
    gold, fin, sea, foam = m.mat('lightfish', 0xffa21f, glow=.45), m.mat('lightfin', 0xffd76a, glow=.45), m.mat('stream', 0x3fb4ee, glow=.35), m.mat('foam', 0xc4efff, glow=.5)
    for i, a in enumerate((60, 240)):
        r, y = .74, 1.02; at = lambda da, dy, dr=0: A((r+dr)*sin(rad(a+da)), y+dy, (r+dr)*cos(rad(a+da)))
        m.tube(f'charm_{i}_fish', [(*at(17, .006), .010), (*at(14.5, .010), .050), (*at(9, .008), .080), (*at(1, 0), .068), (*at(-6, -.004), .036), (*at(-10, -.004), .020)], 0, 10, side=(0, 1, 0), flat=(1, .60), mat=gold)
        for n, V3 in (('tail', [at(-8, 0), at(-15, .075), at(-23, .125), at(-18, .01), at(-22, -.105), at(-15, -.065)]), ('fin', [at(10, .072), at(2, .150), at(-4, .125), at(-2, .055)]), ('keel', [at(8, -.066), at(0, -.120), at(1, -.060)])):
            N = len(V3); m.fix(m.add(f'charm_{i}_{n}', [v+at(0, 0)*s-A(0, y, 0)*s for s in (.012, -.012) for v in V3], [tuple(range(N)), tuple(N+k for k in reversed(range(N)))]+[(k, N+k, N+(k+1) % N, (k+1) % N) for k in range(N)], 0, False, fin))
        for x in (-1, 1): m.ball(f'charm_{i}_magic_white{x}', at(12.2, .026, x*.034), .020, WHITE, 8); m.ball(f'charm_{i}_magic_eye{x}', at(13.2, .026, x*.044), .012, INK, 6)
        m.tube(f'trail_{i}_water', [(*at(-20-112*t, .035*sin(t*13), .02*sin(t*9)), max(.002, .046*(1-t)**.6*min(1, t*6+.35))) for t in np.linspace(0, 1, 26)], 0, 7, side=(0, 1, 0), flat=(1, .6), mat=sea)
        m.tube(f'trail_{i}_magic_foam', [(*at(-26-96*t, .055+.035*sin(t*13+.4), .02*sin(t*9)), max(.0015, .014*(1-t)**.6*min(1, t*6+.3))) for t in np.linspace(0, 1, 22)], 0, 5, side=(0, 1, 0), mat=foam)
        for k, (da, dy, s) in enumerate([(-34, .13, .026), (-52, -.09, .020), (-70, .12, .017), (-96, .09, .013), (-30, -.10, .015)]): m.ball(f'trail_{i}_magic_drop{k}', at(da, dy, .03*(-1)**k), s, 0, 8, mat=foam)
    m.save(OUT)
def iguana():
    m = Model('iguana'); G, G2, L, Y = 0x3c9a5a, 0x1f6442, 0xc9dc7c, 0xd6d96a; Z = 2.2
    torso = sym(blend([ell((0, .78, -.38), (.46, .36, .62)), ell((0, .86, .22), (.42, .40, .46)), cap((0, .98, .35), (0, 1.40, .70), .34, .28)], .18))
    tl = [(0, .74, -.72, .30), (0, .66, -1.15, .235), (0, .80, -1.60, .20), (0, 1.22, -1.94, .175), (0, 1.74, -2.03, .15), (0, 2.22, -1.90, .12), (0, 2.52, -1.58, .09), (0, 2.56, -1.24, .06), (0, 2.42, -1.02, .022)]
    under = lambda p: .60+.30*np.maximum(0, p[:, 2])**1.5+.03*tri(p[:, 2]*3)-p[:, 1]
    bars = lambda p: np.minimum(tri(p[:, 2]*2.6+.1)*.09-.035+.12*np.clip(p[:, 1]-.80, 0, .3), .55-p[:, 2])
    m.flesh('body', torso, (-.6, .3, -1.1), (.6, 1.8, 1.1), lambda c, n: L if under(c[None])[0] > 0 else G2 if bars(c[None])[0] > 0 else G, .036, 1500, [under, bars])
    T = chain(tl, k=.12); s = along(tl); M = np.array([q[:3] for q in tl]); mid = A(0, 1.55, -1.25)
    rings = lambda p: (tri(s(p)*2.35)-.12)*.1
    pale = lambda p: (np.linalg.norm(p-mid, axis=1)-np.interp(s(p), np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(M, axis=0), axis=1))]), np.linalg.norm(M-mid, axis=1)))-.42*np.interp(s(p), [0, 1, 2, 3, 4.4], [.24, .2, .16, .11, .03])-9*np.maximum(0, s(p)-3)
    m.flesh('tail', T, (-.35, .35, -2.25), (.35, 2.7, -.36), lambda c, n: L if pale(c[None])[0] > 0 else G2 if rings(c[None])[0] > 0 else G, .032, 1400, [pale, rings])
    for z, hip, kn, an, fo in ((1, (.34, .78, .42, .20), (.68, .60, .40, .145), (.70, .20, .56, .105), (.71, .08, .66)), (-1, (.32, .70, -.62, .24), (.76, .58, -.42, .16), (.74, .20, -.66, .105), (.76, .08, -.54))):
        toes = [cap(fo, (fo[0]+.27*sin(a), .045, fo[2]+.30*cos(a)), .055, .036) for a in (rad(-38), rad(-8), rad(22), rad(56))]
        f = blend([chain([hip, kn, an, (*fo, .085)], k=.08)]+toes, .045)
        for x in (-1, 1):
            g = (lambda f, x: lambda p: f(p*A(x, 1, 1)))(f, x); b2 = lambda p, z=z: np.minimum(tri(p[:, 1]*3.2)*.06-.032, .85-p[:, 1])
            m.flesh(f'leg_{x}_{z}', g, (min(x*.05, x*1.12), -.02, fo[2]-.65), (max(x*.05, x*1.12), 1.05, fo[2]+.42), G, .028, 900)
            for i, a in enumerate((-38, -8, 22, 56)): e = A(x*(fo[0]+.27*sin(rad(a))), .045, fo[2]+.30*cos(rad(a))); dr = A(x*sin(rad(a)), 0, cos(rad(a))); m.spike(f'leg_{x}_{z}_claw{i}', e+dr*.02, e+dr*.10-A(0, .025, 0), .024, .022, L)
    # Head: a proud wedge with a broad smile.
    H = sym(blend([ell((0, 1.66, .84), (.36, .34, .40)), ell((0, 1.50, 1.20), (.30, .205, .36)), ell((.16, 1.44, .98), (.24, .20, .30)), ell((0, 1.60, 1.46), (.20, .115, .14))], .14))
    lip = lambda p: 1.445+.16*np.clip((1.30-p[:, 2])/.42, 0, 1)**1.6-.0*p[:, 0]
    jaw = lambda p: np.minimum(lip(p)-.075-p[:, 1], (p[:, 2]-.70)*.7)
    hb = lambda p: np.minimum(tri(p[:, 2]*3.2+.2)*.07-.03, np.minimum(p[:, 1]-1.72-.0*p[:, 0], .86-p[:, 2]))
    m.flesh('head', H, (-.5, 1.15, .3), (.5, 2.1, 1.75), lambda c, n: L if jaw(c[None])[0] > 0 else G2 if hb(c[None])[0] > 0 else G, .030, 1700, [jaw, hb])
    dew = [(.0, 1.38, 1.30, .15), (0, 1.12, 1.14, .20), (0, .98, .98, .13)]; m.flesh('head_dewlap', chain(dew, (.45, 1, 1), .12), (-.2, .75, .7), (.2, 1.6, 1.6), L, .03, 350)
    for i, (y, z, e) in enumerate([(.86, 1.12, .70), (.92, .98, .72)]): m.spike(f'head_dewlap_tip{i}', (0, y+.14, z), (0, e, z-.02), .10, .05, L, (1, 0, 0))
    for x in (-1, 1):
        m.stroke(f'head_smile_{x}', H, [(0, 1.445, 1.62), (x*.12, 1.435, 1.55), (x*.24, 1.44, 1.38), (x*.33, 1.475, 1.16), (x*.38, 1.545, .98), (x*.375, 1.60, .92)], .032, off=.012)
        m.stroke(f'head_nostril_{x}', H, [(x*.06, 1.645, 1.6), (x*.09, 1.665, 1.56), (x*.12, 1.655, 1.52)], .030, off=.012)
        o = lambda r, n=18: [(r*cos(2*pi*i/n), r*sin(2*pi*i/n)) for i in range(n)]
        m.decal(f'head_cheek_{x}', H, (x*.38, 1.44, .82), (x, .05, .05), o(.115), 0x7fbf5a, .008, grid=.04); m.decal(f'head_cheek_in_{x}', H, (x*.38, 1.44, .82), (x, .05, .05), o(.080), L, .014, grid=.04)
    eyes(m, H, (.235, 1.745, 1.10), (.62, .16, .78), .105, .092, .28, (-.12, .0), tilt=.12, lashes=.12, iris=0xe0a63a, z=Z)
    m.circlet(H, (0, 1.875, .84), .03, .026, 1, dip=.03, off=.012)
    # The crest: tall pale spines down the back of the head, small ones along the back and tail.
    for i, (y, z, dy, dz, l) in enumerate([(1.97, .94, 1, -.10, .20), (1.98, .80, 1, -.35, .27), (1.94, .66, .85, -.65, .31), (1.84, .54, .6, -.85, .32), (1.70, .46, .35, -1, .30), (1.55, .41, .3, -1, .26)]):
        n = A(0, dy, dz)/math.hypot(dy, dz); b = A(0, y, z)-n*.05; m.spike(f'head_spine{i}', b, b+n*(l+.05)+A(0, .02, -.05), .085, .03, Y, (1, 0, 0))
    for i, z in enumerate(np.linspace(-.18, -.80, 6)): p = march(torso, A(0, 2, z), A(0, -1, 0)); m.spike(f'body_spine{i}', p-A(0, .03, 0), p+A(0, .13-.008*i, -.07), .06, .022, Y, (1, 0, 0))
    for i in range(7):
        q = (i+.6)/2.6; k = int(q); c = M[k]+(M[k+1]-M[k])*(q-k); t = M[k+1]-M[k]; n = np.cross(t, A(1, 0, 0)); n /= np.linalg.norm(n); n = n if n[1]+n[2] > 0 else -n; p = march(T, c+n*.7, -n)
        if p is not None: m.spike(f'tail_spine{i}', p-n*.03, p+n*(.10-.006*i)-t/np.linalg.norm(t)*-.04, .055, .02, Y, (1, 0, 0))
    hem = lambda a, i: .34+.42*(a/180)+.10*tri(a/45+.25)
    p = m.cloak(torso, (0, 1.20, .50), .16, hem, .035, 6, .04, 9, 56, 8, name='body_cloak', collar=(.10, .15), scale=2.2)
    m.ball('clasp_rim', p+A(.24, .02, -.03), (.105, .105, .04), SILVER, 14); m.ball('clasp_gem', p+A(.24, .02, -.008), (.066, .066, .045), 0x2fbf62, 12)
    # Magic: a whirlwind of jade leaves low round its feet.
    jade, glow = m.mat('jadeleaf', 0x74e08c, glow=.45), m.mat('jadeglow', 0xe6ff9a, glow=.6)
    for i, a in enumerate((0, 62, 118, 180, 236, 304)):
        r = (1.78, 1.92, 1.70, 1.86, 1.74, 1.90)[i]; y = (.42, .62, .36, .56, .40, .66)[i]; k = (1.9, 1.5, 1.8, 1.45, 1.9, 1.55)[i]; c = A(r*sin(rad(a)), y, r*cos(rad(a))); t = (-60, 70, -75, 55, -65, 80)[i]
        half = [(0, .20), (.070, .12), (.115, .02), (.095, -.07), (.035, -.14)]; leaf = [(x*k, y1*k) for x, y1 in half]+[(-x*k, y1*k) for x, y1 in half[:0:-1]]
        m.cutout(f'charm_{i}_frond', c, leaf, .010, 0, a, .026, jade, t); m.cutout(f'charm_{i}_magic_vein', c, [(0, .14*k), (.012, 0), (.014, -.24*k), (-.014, -.24*k), (-.012, 0)], .035, 0, a, 0, glow, t)
        for w, dy, s in ((20, 0, .034), (13, .15, .020)): m.tube(f'trail_{i}_magic_{dy}', [(r*sin(rad(a-14-w*q)), y+dy+.14*q, r*cos(rad(a-14-w*q)), max(.002, s*sin(pi*min(1, q*.85+.15))**.8)) for q in np.linspace(0, 1, 11)], 0, 5, side=(0, 1, 0), mat=glow)
        for n in range(2): b = rad(a-24-18*n); m.ball(f'trail_{i}_magic_seed{n}', ((r-.12+.2*n)*sin(b), y+.16-.22*n, (r-.12+.2*n)*cos(b)), .030-.008*n, 0, 7, mat=glow)
    m.save(OUT)
