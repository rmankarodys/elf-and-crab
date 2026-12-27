from sculpt import *
def wolf():
    m = Model('wolf'); G, G2, C = 0x7f777c, 0x625a61, 0xdccbb0
    torso = sym(blend([cap((0, .80, -.34), (0, .84, .20), .150, .180), ell((0, .77, .26), (.190, .245, .21)), ell((0, .79, -.34), (.150, .175, .17)), cap((0, .90, .30), (0, 1.10, .48), .180, .145)], .09))
    fl = [(.115, .80, .29, .098), (.142, .52, .28, .072), (.147, .20, .33, .055), (.149, .07, .36, .056)]
    bl = [(.105, .77, -.33, .128), (.150, .50, -.22, .076), (.150, .29, -.45, .053), (.152, .08, -.41, .055)]
    paw = lambda x, z: ell((x, .048, z), (.066, .052, .090))
    front = blend([chain(fl, k=.05), paw(.150, .40)], .04); back = blend([chain(bl, k=.05), paw(.155, -.36)], .04)
    body = blend([torso, sym(front), sym(back)], .03)
    under = lambda p: (.70+.035*tri(p[:, 2]*7)+np.maximum(0, p[:, 2]-.20)*1.35-np.abs(p[:, 0])*1.1-np.maximum(0, -.36-p[:, 2])*4)-p[:, 1]
    m.flesh('body', torso, (-.26, .5, -.6), (.26, 1.3, .75), lambda c, n: C if under(c[None])[0] > 0 else G, .015, 2600, [under])
    for x in (-1, 1):
        for z, f, y0 in ((1, front, .40), (-1, back, .36)):
            g = (lambda f, x: lambda p: f(p*A(x, 1, 1)))(f, x); sock = lambda p, y0=y0: y0+.05*tri(np.arctan2(p[:, 0]*x-.147, p[:, 2]-(.33 if y0 == .40 else -.40))/(2*pi)*5)-p[:, 1]
            m.flesh(f'leg_{x}_{z}', g, (min(x*.0, x*.27), -.02, .15 if z > 0 else -.55), (max(x*.0, x*.27), .95, .55 if z > 0 else -.12), lambda c, n, sock=sock: C if sock(c[None])[0] > 0 else G, .012, 900, [sock])
            zz = .40 if z > 0 else -.36
            for k in (-.022, .022): m.stroke(f'leg_{x}_{z}_toe{k}', g, [(x*.15+k, .075, zz+.05), (x*.15+k*1.1, .045, zz+.09), (x*.15+k*1.1, .012, zz+.085)], .009)
            if z > 0: m.spike(f'leg_{x}_{z}_tuft', (x*.145, .56, .25), (x*.15, .44, .155), .035, .02, G, (1, 0, 0))
            else: m.spike(f'leg_{x}_{z}_tuft', (x*.15, .62, -.36), (x*.155, .48, -.52), .05, .03, G, (1, 0, 0))
    # Head: a long muzzle, grey above and pale below, with swept cheek fur.
    H = sym(blend([ell((0, 1.185, .56), (.165, .142, .16)), cap((0, 1.155, .68), (0, 1.142, .915), .088, .056), cap((0, 1.095, .66), (0, 1.092, .87), .066, .044), ell((.09, 1.10, .59), (.095, .092, .12))], .05))
    mask = lambda p: (1.145-.12*np.maximum(0, .70-p[:, 2])+.018*tri(p[:, 2]*9)*(p[:, 2] < .72))-p[:, 1]
    m.flesh('head', H, (-.24, .95, .36), (.24, 1.38, 1.05), lambda c, n: C if mask(c[None])[0] > 0 else G, .011, 2600, [mask])
    m.flesh('head_nose', ell((0, 1.175, .955), (.044, .033, .036)), (-.06, 1.12, .90), (.06, 1.22, 1.01), INK, .008, 200)
    for x in (-1, 1):
        for i, (a, b, w, c) in enumerate([((.12, 1.15, .52), (.295, 1.08, .41), .065, G), ((.115, 1.10, .54), (.275, .975, .45), .065, C), ((.085, 1.06, .57), (.19, .90, .52), .06, C)]):
            m.spike(f'head_ruff{i}_{x}', (a[0]*x, *a[1:]), (b[0]*x, *b[1:]), w, .028, c, (0, 0, 1))
        for nm, k, col, dz in (('head_ear', 1, G2, 0), ('head_ear_inner_claw', .62, C, .016)):      # ('claw' in the name: no outline)
            c = A(x*.092, 1.255+.012*(k < 1), .535+dz); t = A(x*.135, 1.255+.25*(k*.92 if k < 1 else 1), .505+dz)
            m.rings(f'{nm}_{x}', [[c+A(-.080*k, 0, .012), c+A(0, 0, .045*k), c+A(.080*k, 0, .012), c+A(0, 0, -.045*k)], [c*.5+t*.5+A(-.060*k, 0, .006), c*.5+t*.5+A(0, 0, .026*k), c*.5+t*.5+A(.060*k, 0, .006), c*.5+t*.5+A(0, 0, -.028*k)], [t+A(-.002, 0, 0), t+A(0, 0, .002), t+A(.002, 0, 0), t+A(0, 0, -.002)]], col)
        m.stroke(f'head_smile_{x}', H, [(0, 1.08, .965), (x*.035, 1.095, .91), (x*.075, 1.098, .82), (x*.105, 1.115, .735), (x*.108, 1.135, .715)], .012)
    m.stroke('head_smile_mid', H, [(0, 1.14, .98), (0, 1.11, .975), (0, 1.08, .965)], .010, taper=False)
    eyes(m, H, (.085, 1.205, .69), (.60, .12, .80), .050, .043, .28, (-.10, .02), tilt=.14)
    m.circlet(H, (0, 1.268, .57), .02, .012, .4)
    # Chest fur.
    for i, (a, b, w) in enumerate([((0, .83, .455), (0, .60, .475), .075), ((.075, .86, .43), (.105, .66, .44), .055), ((-.075, .86, .43), (-.105, .66, .44), .055)]): m.spike(f'body_fur{i}', a, b, w, .03, C, (0, 0, 1))
    # Tail: a big brush, carried up.
    T = chain([(0, .86, -.42, .065), (0, .88, -.58, .125), (0, 1.02, -.76, .175), (0, 1.24, -.83, .150), (0, 1.43, -.74, .055)], (.85, 1, 1), .07)
    tc = lambda p: (p[:, 1]-1.17-.05*tri(np.arctan2(p[:, 0], p[:, 2]+.78)/(2*pi)*7)-(p[:, 2]+.78)*.5)
    m.flesh('tail', T, (-.20, .68, -1.06), (.20, 1.55, -.32), lambda c, n: C if tc(c[None])[0] > 0 else G, .014, 1200, [tc])
    for i, (a, b, c) in enumerate([((0, .98, -.87), (0, .80, -1.0), G), ((0, 1.18, -.93), (0, 1.10, -1.12), G), ((0, 1.36, -.77), (0, 1.55, -.72), C), ((.05, 1.30, -.80), (.10, 1.44, -.90), C), ((-.05, 1.30, -.80), (-.10, 1.44, -.90), C)]): m.spike(f'tail_tuft{i}', a, b, .06, .04, c, (1, 0, 0))
    hem = lambda a, i: .19+.30*(a/180)**1.1+.05*tri(a/45+.25)
    p = m.cloak(body, (0, .985, .375), .075, hem, .022, 6, .018, 10, name='body_cloak')
    m.leaf('clasp', p+A(0, -.026, -.010), .080, (0, 0, 1))
    # Magic: moonlit ghost fire that burns in its own coat: down the mane and back, on the tail tip, round the paws.
    fire = m.mat('ghostfire'); e = next(n for n in fire.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); e.inputs['Emission Color'].default_value = (*lin(0x2f7be8), 1); e.inputs['Emission Strength'].default_value = .4
    def flame(name, b, l, r, lean=(0, 1, -.7), curl=.10, n=7):
        """A tongue of fire: pale at the root, deep blue at the tip."""
        b, d = A(*b), A(*lean); d /= np.linalg.norm(d); s = np.cross(d, A(1, 0, 0)); s /= np.linalg.norm(s); pts = []
        for t, k in ((0, .60), (.10, 1.0), (.22, 1.18), (.34, 1.08), (.46, .80), (.57, .56), (.68, .40), (.79, .27), (.90, .15), (1, .01)): pts.append((*(b+d*l*t+s*l*curl*2.1*sin(t*6.2)*(.35+t)+A(0, l*.22*t*t, 0)), max(.001, r*k)))
        shade = lambda c, n: (0xe9f7ff, 0x9fd3ff, 0x5aa6ff, 0x2c6ce0)[int(max(0, min(3, ((c-b)@d)/l*4.2-.55)))]
        o = m.tube(name, pts, shade, n, True, flat=(.62, 1)); o.data.materials.clear(); o.data.materials.append(fire)
    for i, (x, y, z, l, r) in enumerate([(0, 1.24, .40, .30, .070), (0, 1.12, .24, .40, .088), (0, 1.02, .07, .44, .094), (0, .985, -.11, .38, .086), (0, .97, -.28, .27, .066)]):
        flame(f'charm_{i}_flame', (x, y-.05, z), l, r, curl=.10*(-1)**i)
        for k in (-1, 1): flame(f'charm_{i}_magic_lick{k}', (k*(.085+.012*(i % 2)), y-.075, z-.05), l*.62, r*.68, (k*.50, 1, -.75), -.10*(-1)**i, 6)
    for k, (x, y, z, l, r) in enumerate([(0, 1.34, -.78, .36, .075), (.055, 1.27, -.86, .24, .052), (-.055, 1.27, -.86, .24, .052)]): flame(f'tail_{"magic_" if k else ""}fire{k}', (x, y, z), l, r, (x*5, 1, -.35), .10*(-1)**k)
    for x in (-1, 1):
        for z, pz in ((1, .34), (-1, -.42)):
            for k, (dx, dz, l) in enumerate([(.055, -.02, .19), (-.055, -.02, .16), (0, -.065, .23)]): flame(f'leg_{x}_{z}_{"magic_" if k else ""}fire{k}', (x*.15+dx, .10, pz+dz), l, .036, (dx*5, 1, -.8), .10*(-1)**k, 5)
    m.save(OUT)
def capybara():
    m = Model('capybara'); B, B2, D, S = 0xb67a40, 0x9d6532, 0x573524, 0x865638
    torso = sym(blend([ell((0, .50, -.16), (.285, .265, .375)), ell((0, .52, .14), (.265, .29, .25)), cap((0, .62, .24), (0, .84, .38), .215, .165)], .10))
    fl = blend([chain([(.165, .44, .20, .115), (.195, .22, .22, .088), (.200, .09, .24, .074)], k=.05), box((.202, .045, .270), (.074, .046, .095), .035)], .03)
    bl = blend([chain([(.165, .40, -.33, .150), (.205, .20, -.31, .095), (.205, .09, -.33, .074)], k=.05), box((.207, .045, -.29), (.080, .046, .105), .035)], .03)
    body = blend([torso, sym(fl), sym(bl)], .03)
    m.flesh('body', torso, (-.36, .18, -.62), (.36, 1.05, .62), B, .018, 2200)
    for x in (-1, 1):
        for z, f in ((1, fl), (-1, bl)):
            g = (lambda f, x: lambda p: f(p*A(x, 1, 1)))(f, x); cz = .24 if z > 0 else -.32
            sock = lambda p, cz=cz, x=x: .145+.022*tri(np.arctan2(p[:, 0]*x-.2, p[:, 2]-cz)/(2*pi)*6)-p[:, 1]
            m.flesh(f'leg_{x}_{z}', g, (min(0, x*.38), -.02, cz-.24), (max(0, x*.38), .62, cz+.26), lambda c, n, sock=sock: D if sock(c[None])[0] > 0 else B, .013, 800, [sock])
            zz = .275 if z > 0 else -.29
            for k in (-.028, .028): m.stroke(f'leg_{x}_{z}_toe{k}', g, [(x*.203+k, .088, zz+.07), (x*.203+k, .05, zz+.105), (x*.203+k, .012, zz+.10)], .010)
    # Head: a long, square, dignified face.
    H = sym(blend([ell((0, .950, .43), (.172, .160, .18)), box((0, .865, .625), (.108, .098, .195), .05, .10), ell((.07, .875, .56), (.10, .10, .13))], .06))
    dark = lambda p: p[:, 2]-(.745+.03*np.cos((p[:, 1]-.88)*14)-.10*np.abs(p[:, 0]))
    m.flesh('head', H, (-.25, .70, .20), (.25, 1.14, .92), lambda c, n: S if dark(c[None])[0] > 0 else B, .012, 2400, [dark])
    for x in (-1, 1):
        m.flesh(f'head_ear_{x}', carve(ell((x*.128, 1.060, .345), (.052, .056, .032)), ell((x*.134, 1.062, .378), (.034, .038, .022)), .008), (min(x*.06, x*.2), .98, .29), (max(x*.06, x*.2), 1.13, .40), lambda c, n: D if n[2] > .5 and abs(c[2]-.362) < .02 else B2, .007, 320)
        m.stroke(f'head_nostril_{x}', H, [(x*.018, .925, .82), (x*.042, .950, .81), (x*.064, .940, .81)], .017)
        m.stroke(f'head_smile_{x}', H, [(0, .825, .82), (x*.05, .814, .81), (x*.095, .824, .77), (x*.116, .846, .705), (x*.12, .87, .69)], .012)
    m.stroke('head_smile_mid', H, [(0, .925, .82), (0, .875, .825), (0, .825, .82)], .010, taper=False)
    eyes(m, H, (.112, .995, .56), (.56, .14, .80), .056, .052, .46, (-.10, -.10), tilt=-.16, brow_lift=1.0)
    m.circlet(H, (0, 1.078, .42), .010, .011, .4, dip=.0)
    for i, (a, b, w) in enumerate([((0, 1.0, .30), (0, .955, .165), .05), ((.09, .94, .29), (.135, .875, .17), .05), ((-.09, .94, .29), (-.135, .875, .17), .05), ((.125, .85, .32), (.185, .77, .23), .045), ((-.125, .85, .32), (-.185, .77, .23), .045)]): m.spike(f'head_ruff{i}', a, b, w, .025, B2 if i else B, (0, 1, .01) if i else (1, 0, 0))
    for i, (x, y) in enumerate([(.05, .44), (-.07, .40)]): m.stroke(f'body_leaf_fur{i}', torso, [(x, y, .42), (x-.012, y-.035, .42), (x+.012, y-.03, .42), (x-.004, y-.075, .41)], .010, B2)
    m.spike('tail', (0, .50, -.50), (0, .46, -.60), .035, .03, B2, (1, 0, 0))
    hem = lambda a, i: .20+.34*(a/180)+.05*tri(a/45+.25)
    p = m.cloak(body, (0, .735, .325), .075, hem, .022, 6, .018, 9, name='body_cloak', collar=(.05, .08))
    m.leaf('clasp', p+A(0, -.026, -.010), .080, (0, 0, 1))
    # Magic: three enchanted acorns juggled in a wheel, each pulling a trail of light.
    calm, star = m.mat('calm', 0x1fae7c, glow=.5), m.mat('calmstar', 0x8ff0b8, glow=.5); C, W, K = A(0, 1.66, 0), .30, 1.45
    for i, a in enumerate((0, 120, 240)):
        c = C+A(W*sin(rad(a)), W*cos(rad(a)), 0); ring = lambda r, y, n=9: [c+A(r*sin(2*pi*j/n), y, r*cos(2*pi*j/n))*K for j in range(n)]
        m.rings(f'charm_{i}_nut', [ring(.004, -.100), ring(.030, -.072), ring(.058, -.030), ring(.062, .015)], lambda p, n: 0xd08a3e if n[0]+n[2] > 0 else 0xa9682a)
        m.rings(f'charm_{i}_cap', [ring(.066, .004), ring(.076, .020), ring(.066, .050), ring(.034, .072), ring(.010, .080)], lambda p, n: 0x5b3420 if n[1] < .6 else 0x744629); m.tube(f'charm_{i}_stem', [(*(c+A(0, .072, 0)*K), .017), (*(c+A(.012, .105, 0)*K), .020)], 0x5b3420, 5, False)
        for w, dr, z in ((74, 0, -.02), (52, .055, .03), (44, -.055, .02)): m.tube(f'trail_{i}_magic_{dr}', [(*(C+A((W+dr)*sin(rad(a-26-w*t)), (W+dr)*cos(rad(a-26-w*t)), z)), max(.0015, (.022 if dr == 0 else .011)*(1-t)**.7*min(1, t*8+.3))) for t in np.linspace(0, 1, 12)], 0, 5, side=(0, 0, 1), mat=calm)
        b = rad(a-75); m.star(f'trail_{i}_magic_star', C+A((W+.12)*sin(b), (W+.12)*cos(b), .02), .05, star)
    m.save(OUT)
