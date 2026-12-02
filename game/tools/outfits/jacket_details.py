"""Jacket details on the draped jacket mesh (called from build_tee.py with JACKET=1, before hems/weights).
Front: a clean V opening from the collar down to the top button, then a slight cutaway to the hem. Lapels: a strip
folded back from each V edge, lying 4 mm on the chest, widest mid-chest. Collar: stands up around the back and sides
of the neck. Lapel/collar vertices are tagged so the colour pass can shade them."""


def apply(bm, L2W, W2L, Rinv, US, ss, np, Vector, bmesh, E, NECK_C, body):
    BTN = float(E('BUTTON_Z', '1.13'))      # top button
    VZ = float(E('V_TOP_Z', '1.47'))        # where the V meets the neck
    VX = float(E('V_TOP_X', '0.085'))       # half-width of the V at the top
    HEM = float(E('TEE_HEM', '0.80'))
    CX = float(E('CUTAWAY_X', '0.055'))     # half-width of the cutaway at the hem
    FRONT_Y = float(E('FRONT_Y', '0.02'))   # faces in front of this (−y) count as the front

    BTN2 = float(E('BUTTON2_Z', '1.04'))   # lower button: closed between the buttons, cutaway below
    def hw(z):
        z = np.asarray(z, float)
        up = np.clip((z - BTN) / (VZ - BTN), 0, 1) * VX
        dn = np.clip((BTN2 - z) / (BTN2 - HEM), 0, 1) ** 1.3 * CX
        return np.where(z >= BTN, up, np.where(z <= BTN2, dn, 0.0))

    def P():
        bm.verts.ensure_lookup_table()
        return L2W(np.array([v.co[:] for v in bm.verts]))

    # 1. clean cut lines: two planes per side (V above the button, cutaway below)
    for s in (1, -1):
        for (x0, z0), (x1, z1) in (((0.0, BTN), (s * VX, VZ)), ((0.0, BTN2), (s * CX, HEM))):
            d = np.array([x1 - x0, 0.0, z1 - z0]); n = np.cross(d, [0, 1, 0]); n /= np.linalg.norm(n)
            Pw = P()
            ff = [f for f in bm.faces if all(Pw[v.index][1] < FRONT_Y + 0.03 and min(z0, z1) - 0.03 < Pw[v.index][2] < max(z0, z1) + 0.03 for v in f.verts)]
            if not ff:
                continue
            geom = list({v for f in ff for v in f.verts}) + list({e for f in ff for e in f.edges}) + ff
            nl = Rinv @ n
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(W2L(np.array([[x0, 0, z0]]))[0]), plane_no=Vector(nl / np.linalg.norm(nl)))
    # 2. remove the opening
    Pw = P(); bm.faces.ensure_lookup_table()
    dead = []
    for f in bm.faces:
        c = np.mean([Pw[v.index] for v in f.verts], axis=0)
        if c[1] < FRONT_Y and HEM - 0.01 < c[2] < VZ + 0.04 and abs(c[0]) < hw(c[2]) - 1e-4:
            dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.normal_update()
    tag = bm.verts.layers.int.get('trim') or bm.verts.layers.int.new('trim')
    # 3. lapels: clean procedural strips laid along the V (inner edge overhangs the cut by a few mm)
    from mathutils.bvhtree import BVHTree
    tmp = bm.copy(); tmp.transform(body.matrix_world); tmp.faces.ensure_lookup_table(); bvh = BVHTree.FromBMesh(tmp)
    LW = float(E('LAPEL_W', '0.075')); NZ = 22; NW = 5; LIFT = float(E('LAPEL_LIFT', '0.009'))
    def front_hit(x, z):
        h = bvh.ray_cast(Vector((x, -0.6, z)), Vector((0, 1, 0)))
        if h[0] is None: return None, None
        n = np.array(h[1]); n = n if n[1] < 0 else -n
        return np.array(h[0]), n
    made = 0
    for s in (1, -1):
        rows = []
        ZT = VZ + float(E('LAPEL_ABOVE', '0.035'))     # lapel runs up past the V to the gorge, under the shirt collar
        for z in np.linspace(BTN + 0.005, ZT, NZ):
            t = (z - BTN) / (ZT - BTN)
            w = LW * ss(t, 0.0, 0.6) * (1 - 0.55 * ss(t, 0.86, 1.0)) + 0.006
            e = float(hw(min(z, VZ)))
            ref, rn = front_hit(s * (e + 0.012), z)        # jacket surface just outside the cut sets the depth
            if ref is None: continue
            row = []
            for k in range(NW + 1):
                u = k / NW; x = s * (e - 0.005 + u * (w + 0.005))
                p, n = front_hit(x, z)
                if p is None or abs(x) < e + 0.004:        # over the opening: continue the chest surface
                    p = np.array([x, ref[1], z]); n = rn
                roll = 0.010 * (1 - u) ** 2                # rolled front edge stands proud
                row.append(p + n * (LIFT + roll))
            rows.append(row)
        vs = [[bm.verts.new(Vector(W2L(np.array([p]))[0])) for p in r] for r in rows]
        for r in vs:
            for v in r: v[tag] = 1
            r[-1][tag] = 4                              # outer edge: drawn as a seam line
        for a1, b1 in zip(vs, vs[1:]):
            for k in range(NW):
                q = (a1[k], a1[k + 1], b1[k + 1], b1[k])
                try: bm.faces.new(q if s < 0 else q[::-1]); made += 1
                except ValueError: pass
    tmp.free()
    # the game draws front faces only: lapels must face forward (−y)
    bm.normal_update()
    lap = [f for f in bm.faces if all(v[tag] in (1, 4) for v in f.verts)]
    bmesh.ops.reverse_faces(bm, faces=[f for f in lap if f.normal.y > 0])
    bm.normal_update()
    # 4. collar: stand the back/side neckline up around the shirt collar
    Pw = P(); bm.edges.ensure_lookup_table()
    def neck(p):
        return p[2] > 1.44 and np.hypot(p[0], p[1] - NECK_C[1]) < 0.15 and not (p[1] < FRONT_Y and abs(p[0]) < hw(p[2]) + 0.03)
    ce = [e for e in bm.edges if e.is_boundary and neck(Pw[e.verts[0].index]) and neck(Pw[e.verts[1].index])]
    if ce:
        old = {v for e in ce for v in e.verts}
        r = bmesh.ops.extrude_edge_only(bm, edges=ce)
        nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
        H = float(E('COLLAR_H', '0.012'))
        for v in nv:
            src = [e.other_vert(v) for e in v.link_edges if e.other_vert(v) in old]
            if not src:
                continue
            p = L2W(np.array([src[0].co[:]]))[0]
            rad = np.array([p[0], p[1] - NECK_C[1], 0.0]); rad /= np.linalg.norm(rad) + 1e-9
            q = p + np.array([0, 0, H]) + rad * 0.004
            v.co = Vector(W2L(np.array([q]))[0]); v[tag] = 2
    bm.normal_update()
    return dict(lapel_faces=made, collar_edges=len(ce))


def colour(me, Wv, C, srgb, np, E):
    """Lapels a touch darker (they read as a separate layer), pocket flaps, white pocket square, buttons."""
    a = me.attributes.get('trim')
    if a:
        t = np.zeros(len(Wv)); a.data.foreach_get('value', t)
        C[t == 1] *= 1.38; C[t == 2] *= 0.95; C[t == 4] *= 0.42        # lapels catch more light than the body of the jacket
    x, y, z = Wv[:, 0], Wv[:, 1], Wv[:, 2]
    front = y < 0.0
    for s in (1, -1):   # hip pocket flaps: a dark seam line and a slightly darker flap
        flap = front & (np.abs(s * x - 0.15) < 0.06) & (z > 0.955) & (z < 0.99)
        C[flap] *= 0.88
        C[front & (np.abs(s * x - 0.15) < 0.06) & (np.abs(z - 0.99) < 0.005)] *= 0.6
    sq = front & (x > 0.075) & (x < 0.145) & (z > 1.335) & (z < 1.36)      # pocket square (wearer's left)
    C[sq] = srgb((236, 236, 238))
    for bz in (float(E('BUTTON_Z', '1.13')), float(E('BUTTON_Z', '1.13')) - 0.09):
        C[front & (np.abs(x) < 0.012) & (np.abs(z - bz) < 0.008)] = srgb((40, 34, 28))
    return C


def shirt_collar(bm, L2W, W2L, np, Vector, bmesh, E, NECK_C):
    """Dress-shirt collar: a band standing round the neck, and a collar leaf folded down over it whose two
    points spread down and out either side of the tie knot. Band = trim 2, leaf = trim 3."""
    bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
    Pw = L2W(np.array([v.co[:] for v in bm.verts]))
    def neck(p): return p[2] > 1.45 and np.hypot(p[0], p[1] - NECK_C[1]) < 0.14
    ce = [e for e in bm.edges if e.is_boundary and neck(Pw[e.verts[0].index]) and neck(Pw[e.verts[1].index])]
    tag = bm.verts.layers.int.get('trim') or bm.verts.layers.int.new('trim')
    if not ce:
        return dict(collar_edges=0)
    # order the neckline loop by angle round the neck (front = -90 deg)
    vs = list({v for e in ce for v in e.verts})
    P0 = np.array([L2W(np.array([v.co[:]]))[0] for v in vs])
    th = np.arctan2(P0[:, 1] - NECK_C[1], P0[:, 0])
    order = np.argsort(th); vs = [vs[i] for i in order]; P0 = P0[order]; th = th[order]
    HB = float(E('BAND_H', '0.03')); LEAF = float(E('LEAF_BACK', '0.034')); PT = float(E('POINT_LEN', '0.075'))
    GAP = np.radians(float(E('POINT_GAP_DEG', '9')))       # half-gap between the points at the front
    import bpy
    from mathutils.bvhtree import BVHTree
    _b = bmesh.new(); _bd = bpy.data.objects['Body']; _b.from_mesh(_bd.data); _b.transform(_bd.matrix_world)
    _bvh = BVHTree.FromBMesh(_b)
    band, leaf = [], []
    for v, p, a in zip(vs, P0, th):
        rad = np.array([np.cos(a), np.sin(a), 0.0])
        d = np.angle(np.exp(1j * (a + np.pi / 2)))           # signed angle from the front centre
        f = np.exp(-(abs(d) / 0.9) ** 2)                      # 1 at the front, 0 at the back
        top = p + np.array([0, 0, HB * (1 - 0.25 * f)]) + rad * 0.003
        # leaf hangs from the band top, out over the band; at the front it forms the points
        ad = abs(d); PK = float(E('POINT_AT', '0.30'))  # where each point's tip sits (rad from the front centre)
        if ad >= PK:                                     # straight lower edge from the back down to the tip
            k = np.clip((ad - PK) / (1.25 - PK), 0, 1); drop = PT + (LEAF - PT) * k; out = 0.012 + 0.020 * (1 - k)
        else:                                            # inner edge of the point rises steeply to the band
            k = np.clip((ad - GAP) / (PK - GAP), 0, 1); drop = 0.006 + (PT - 0.006) * k ** 0.6; out = 0.012 + 0.020 * k
        lo = top - np.array([0, 0, drop]) + rad * out
        if ad < GAP:                                     # open between the points (the knot sits here)
            lo = top + rad * 0.004
        # hug the neck: pull this column in so the band sits NECK_GAP off the skin
        hit = _bvh.ray_cast(Vector(top - rad * 0.0 + np.array([0, 0, -0.012])), Vector(-rad))
        if hit[0] is not None:
            want = np.array(hit[0])[:2] + rad[:2] * float(E('NECK_GAP', '0.006'))
            shift = (want - top[:2]) @ rad[:2]
            if shift < 0:                                   # only ever move in
                top[:2] += rad[:2] * shift; lo[:2] += rad[:2] * shift
        band.append(top); leaf.append(lo)
    def mk(q, t):
        nv = bm.verts.new(Vector(W2L(np.array([q]))[0])); nv[tag] = t; return nv
    _b.free()
    bv = [mk(q, 2) for q in band]; lv = [mk(q, 3) for q in leaf]
    for v, q in zip(vs, band):
        p = L2W(np.array([v.co[:]]))[0]; r = np.array([p[0], p[1] - NECK_C[1]]); rq = np.array([q[0], q[1] - NECK_C[1]])
        if np.linalg.norm(rq) < np.linalg.norm(r) - 1e-4:
            p[:2] = np.array([0, NECK_C[1]]) + r / np.linalg.norm(r) * (np.linalg.norm(rq) + 0.002)
            v.co = Vector(W2L(np.array([p]))[0])
    n = len(vs); made = 0
    for i in range(n):
        j = (i + 1) % n
        if abs(th[j] - th[i]) > 0.8 and j == 0:
            continue
        for quad in ((vs[i], vs[j], bv[j], bv[i]), (bv[i], bv[j], lv[j], lv[i])):
            try: bm.faces.new(quad); made += 1
            except ValueError: pass
    bm.normal_update()
    # every collar face faces outward from the neck (the game draws front faces only)
    cf = [f for f in bm.faces if any(v[tag] in (2, 3) for v in f.verts)]
    flip = []
    for f in cf:
        c = L2W(np.array([f.calc_center_median()[:]]))[0]
        r = np.array([c[0], c[1] - NECK_C[1], 0.0])
        if np.dot(np.array(f.normal[:]), r) < 0: flip.append(f)
    bmesh.ops.reverse_faces(bm, faces=flip); bm.normal_update()
    return dict(collar_edges=len(ce), collar_faces=made)
