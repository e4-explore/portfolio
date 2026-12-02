def orient_outward(bm, L2W, np, axis_fn):
    """Flip any connected piece whose faces mostly point inward (toward axis_fn(world centre))."""
    import bmesh
    bm.faces.ensure_lookup_table(); seen=set(); flipped=0
    for f in bm.faces:
        if f in seen: continue
        isl=[]; st=[f]
        while st:
            g=st.pop()
            if g in seen: continue
            seen.add(g); isl.append(g); st+=[h for e in g.edges for h in e.link_faces if h not in seen]
        score=0.0
        for g in isl:
            c=L2W(np.array([g.calc_center_median()[:]]))[0]
            n=np.array(g.normal[:]); score+=np.sign(np.dot(n, c-axis_fn(c)))
        if score<0:
            bmesh.ops.reverse_faces(bm,faces=isl); flipped+=len(isl)
    bm.normal_update(); return flipped
