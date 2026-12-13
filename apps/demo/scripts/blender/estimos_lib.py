"""Shared Blender (bpy) helpers for the EstimOS template renders.

Look being matched (house-1/2/3, duplex-4A/5A): orthographic isometric view from the front-left corner
(azimuth 45 deg, ~32 deg elevation), transparent background, thin white plinth with paved ground and planters,
charcoal shingle roofs with white fascia, stucco over a stone base course, white-framed windows, soft sun + sky.

World axes: the camera looks from (-x,-y) toward (+x,+y), so the west face (normal -x) is the long, left-hand
front elevation and the south face (normal -y) is the shorter right-hand elevation.
"""
import bpy, bmesh, math, random, itertools, os
from mathutils import Vector

UP = Vector((0, 0, 1))


# --------------------------------------------------------------------------------------------------- geometry
class Frame:
    """Local axes on a wall: a along the wall, b out of the wall, c up."""
    def __init__(s, o, t, n):
        s.o, s.t, s.n = Vector(o), Vector(t), Vector(n)

    def p(s, a, b, c):
        return s.o + s.t * a + s.n * b + UP * c


FACES = {"-x": ((-1, 0, 0), (0, 1, 0)), "+x": ((1, 0, 0), (0, 1, 0)),
         "-y": ((0, -1, 0), (1, 0, 0)), "+y": ((0, 1, 0), (1, 0, 0))}


def wall_frame(face, wall, s):
    n, t = FACES[face]
    o = (wall, s, 0) if face[1] == "x" else (s, wall, 0)
    return Frame(o, t, n)


class Geo:
    def __init__(self):
        self.polys = {}      # material name -> list of point lists
        self.pts = []        # bounds helper (extra points: shrubs etc.)
        self.bevel = {}      # material name -> bevel width
        self.objects = []

    def poly(self, mat, pts, hint=None):
        pts = [Vector(p) for p in pts]
        if hint is not None:
            n = Vector((0, 0, 0))
            for i in range(len(pts)):
                a, b = pts[i], pts[(i + 1) % len(pts)]
                n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if n.dot(hint) < 0:
                pts.reverse()
        self.polys.setdefault(mat, []).append(pts)

    def solid(self, mat, corners):
        corners = [Vector(c) for c in corners]
        ctr = sum(corners, Vector()) / 8
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            ps = [corners[i] for i in f]
            fc = sum(ps, Vector()) / 4
            self.poly(mat, ps, hint=fc - ctr)

    def box(self, mat, x0, y0, z0, x1, y1, z1):
        cs = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        self.solid(mat, cs)

    def fbox(self, fr, mat, a0, a1, b0, b1, c0, c1):
        self.solid(mat, [fr.p(a, b, c) for a in (a0, a1) for b in (b0, b1) for c in (c0, c1)])

    def bar(self, mat, p0, p1, w, h):
        p0, p1 = Vector(p0), Vector(p1)
        d = (p1 - p0).normalized()
        s = d.cross(UP)
        if s.length < 1e-4:
            s = Vector((1, 0, 0))
        s.normalize()
        tp = s.cross(d).normalized()
        cs = []
        for e in (p0, p1):
            for sa in (-1, 1):
                for ta in (-1, 1):
                    cs.append(e + s * (w / 2) * sa + tp * (h / 2) * ta)
        self.solid(mat, cs)

    def extend(self, *pts):
        self.pts += [Vector(p) for p in pts]


# --------------------------------------------------------------------------------------------------- materials
def _new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m, nt, bsdf


def _n(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def _set(node, **kw):
    for k, v in kw.items():
        node.inputs[k.replace("_", " ")].default_value = v


def rgb(h):
    """sRGB hex -> linear rgba."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*c, 1)


def plain(name, hexcol, rough=0.7, metal=0.0, **extra):
    m, nt, b = _new(name)
    _set(b, Base_Color=rgb(hexcol), Roughness=rough, Metallic=metal)
    for k, v in extra.items():
        _set(b, **{k: v})
    return m


def noisy(name, hexcol, rough=0.85, bump=0.12, scale=70, var=0.04):
    """Stucco/render: faint colour mottling and a fine grain bump."""
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    nz = _n(nt, "ShaderNodeTexNoise")
    _set(nz, Scale=scale, Detail=6.0)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    mix = _n(nt, "ShaderNodeMix", data_type="RGBA")
    base = rgb(hexcol)
    dark = tuple(max(0, c * (1 - var * 3)) for c in base[:3]) + (1,)
    mix.inputs[6].default_value = dark
    mix.inputs[7].default_value = base
    nt.links.new(nz.outputs["Fac"], mix.inputs[0])
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    bp = _n(nt, "ShaderNodeBump")
    _set(bp, Strength=bump, Distance=0.02)
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _set(b, Roughness=rough)
    return m


def bricks(name, c1, c2, mortar, bw, rh, msize=0.02, rough=0.7, bump=0.5, offset=0.5, bump_dist=0.02, vary=0.0):
    """Brick texture in metres (UVs are metric), used for shingles, stone, paving."""
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    br = _n(nt, "ShaderNodeTexBrick", offset=offset, offset_frequency=2)
    _set(br, Scale=1.0, Mortar_Size=msize, Mortar_Smooth=0.1, Bias=0.0, Brick_Width=bw, Row_Height=rh)
    br.inputs["Color1"].default_value = rgb(c1)
    br.inputs["Color2"].default_value = rgb(c2)
    br.inputs["Mortar"].default_value = rgb(mortar)
    nt.links.new(tc.outputs["UV"], br.inputs["Vector"])
    if vary > 0:
        nz = _n(nt, "ShaderNodeTexNoise")
        _set(nz, Scale=0.45, Detail=3.0)
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        rp = _n(nt, "ShaderNodeMapRange")
        _set(rp, From_Min=0.3, From_Max=0.7, To_Min=1.0 - vary, To_Max=1.0 + vary * 0.6)
        nt.links.new(nz.outputs["Fac"], rp.inputs["Value"])
        mx = _n(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
        mx.inputs[0].default_value = 1.0
        nt.links.new(br.outputs["Color"], mx.inputs[6])
        nt.links.new(rp.outputs["Result"], mx.inputs[7])
        nt.links.new(mx.outputs[2], b.inputs["Base Color"])
    else:
        nt.links.new(br.outputs["Color"], b.inputs["Base Color"])
    bp = _n(nt, "ShaderNodeBump")
    _set(bp, Strength=bump, Distance=bump_dist)
    nt.links.new(br.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _set(b, Roughness=rough)
    return m


def foliage(name, dark, light):
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    nz = _n(nt, "ShaderNodeTexNoise")
    _set(nz, Scale=9.0, Detail=5.0, Roughness=0.6)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    ramp = _n(nt, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = rgb(dark)
    ramp.color_ramp.elements[1].color = rgb(light)
    nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bp = _n(nt, "ShaderNodeBump")
    _set(bp, Strength=0.9, Distance=0.05)
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _set(b, Roughness=0.55)
    return m


def corrugated(name, hexcol, rib=0.11, rough=0.45, metal=0.35, strength=0.55, vertical=True):
    """Profiled sheet: ribs run up the wall (vertical) or down the slope; u runs across the sheet."""
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    mp = _n(nt, "ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / rib / 2, 1, 1) if vertical else (1 / rib / 2, 1, 1)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    wv = _n(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="X", wave_profile="SIN")
    _set(wv, Scale=1.0, Distortion=0.0, Detail=0.0)
    nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
    bp = _n(nt, "ShaderNodeBump")
    _set(bp, Strength=strength, Distance=0.03)
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _set(b, Base_Color=rgb(hexcol), Roughness=rough, Metallic=metal)
    return m


def slats(name, hexcol, pitch=0.09):
    """Roller shutter: horizontal slats."""
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    mp = _n(nt, "ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1, 1 / pitch / 2, 1)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    wv = _n(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y", wave_profile="SIN")
    _set(wv, Scale=1.0, Distortion=0.0, Detail=0.0)
    nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
    bp = _n(nt, "ShaderNodeBump")
    _set(bp, Strength=0.8, Distance=0.03)
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _set(b, Base_Color=rgb(hexcol), Roughness=0.4, Metallic=0.4)
    return m


def stripes(name, c1, c2, w=0.35):
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    mp = _n(nt, "ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / w / 2, 1, 1)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    wv = _n(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="X", wave_profile="SAW")
    _set(wv, Scale=1.0, Distortion=0.0, Detail=0.0)
    nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
    st = _n(nt, "ShaderNodeMath", operation="GREATER_THAN")
    st.inputs[1].default_value = 0.5
    nt.links.new(wv.outputs["Fac"], st.inputs[0])
    mix = _n(nt, "ShaderNodeMix", data_type="RGBA")
    mix.inputs[6].default_value = rgb(c1)
    mix.inputs[7].default_value = rgb(c2)
    nt.links.new(st.outputs[0], mix.inputs[0])
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    _set(b, Roughness=0.7)
    return m



def curtain_glass(name):
    m, nt, b = _new(name)
    tc = _n(nt, "ShaderNodeTexCoord")
    sep = _n(nt, "ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    mr = _n(nt, "ShaderNodeMapRange")
    _set(mr, From_Min=0.2, From_Max=3.7, To_Min=0.0, To_Max=1.0)
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    ramp = _n(nt, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = rgb("#223F52")
    ramp.color_ramp.elements[1].color = rgb("#7FA6BC")
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    _set(b, Roughness=0.03, Metallic=0.15, Specular_IOR_Level=1.0)
    return m

def make_materials():
    M = {}
    M["cream"] = noisy("cream", "#F0E6C4")
    M["ochre"] = noisy("ochre", "#DDB259")
    M["sand"] = noisy("sand", "#E9D9A8")
    M["white_wall"] = noisy("white_wall", "#F1EDE0")
    M["trim"] = plain("trim", "#F6F4EC", rough=0.6)
    M["plinth"] = plain("plinth", "#EEEBE4", rough=0.8)
    M["roof"] = bricks("roof", "#17191E", "#22252C", "#08090B", 0.36, 0.15, msize=0.03, rough=0.7, bump=0.9, bump_dist=0.04, vary=0.38)
    M["roof_cap"] = plain("roof_cap", "#101215", rough=0.85)
    M["stone"] = bricks("stone", "#C79C62", "#A97E4E", "#E9DDC4", 0.42, 0.2, msize=0.055, rough=0.85, bump=1.0, bump_dist=0.035, vary=0.12)
    M["paving"] = bricks("paving", "#CFCDC6", "#C3C1B9", "#A5A299", 0.9, 0.9, msize=0.03, rough=0.85, bump=0.4, offset=0.0, vary=0.06)
    M["paving_warm"] = bricks("paving_warm", "#D3AE98", "#C79C85", "#A98876", 0.45, 0.3, msize=0.03, rough=0.8, bump=0.3, offset=0.5)
    M["concrete"] = bricks("concrete", "#C2C0B8", "#B7B5AC", "#8C8A80", 3.0, 3.0, msize=0.02, rough=0.9, bump=0.3, offset=0.0, vary=0.08)
    M["soil"] = noisy("soil", "#3A2619", rough=0.95, bump=0.8, scale=25, var=0.2)
    M["glass"] = plain("glass", "#4F6A80", rough=0.05, metal=0.0, Specular_IOR_Level=0.9)
    M["rooflight"] = plain("rooflight", "#5F8296", rough=0.2, Specular_IOR_Level=0.9)
    M["curtain"] = curtain_glass("curtain")
    M["spandrel"] = plain("spandrel", "#1C2A33", rough=0.12, metal=0.3)
    M["door_wood"] = plain("door_wood", "#4A2A1B", rough=0.45)
    M["door_wood_lt"] = plain("door_wood_lt", "#5E3824", rough=0.45)
    M["charcoal"] = plain("charcoal", "#43474D", rough=0.65)
    M["metal_dark"] = plain("metal_dark", "#25282C", rough=0.4, metal=0.6)
    M["alu"] = plain("alu", "#3A3E43", rough=0.35, metal=0.7)
    M["teal"] = noisy("teal", "#2B6F6B", rough=0.7)
    M["terracotta"] = noisy("terracotta", "#B5573C", rough=0.7)
    M["roof_flat"] = noisy("roof_flat", "#40444B", rough=0.9, bump=0.6, scale=40, var=0.1)
    M["rc"] = noisy("rc", "#B9B7AF", rough=0.9, bump=0.2)
    M["leaf"] = foliage("leaf", "#0F4A12", "#3B8A27")
    M["leaf_dark"] = foliage("leaf_dark", "#0A3410", "#25661C")
    M["flower"] = plain("flower", "#D8588F", rough=0.6)
    M["lawn"] = foliage("lawn", "#4B7A33", "#6D9B47")
    M["cladding"] = corrugated("cladding", "#E6DBBE", rib=0.13, strength=1.0, metal=0.15)
    M["cladding_roof"] = corrugated("cladding_roof", "#2C3037", rib=0.16, rough=0.45, metal=0.3, strength=0.9)
    M["shutter"] = slats("shutter", "#B5573C")
    M["awning"] = stripes("awning", "#B5573C", "#F3EBD8", w=0.4)
    M["pallet"] = plain("pallet", "#B58B57", rough=0.85)
    M["crate"] = plain("crate", "#9C7444", rough=0.85)
    M["lamp"] = plain("lamp", "#FFF2C8", rough=0.3, Emission_Color=rgb("#FFE9A8"), Emission_Strength=2.0)
    return M


BEVELS = {"cream": 0.02, "ochre": 0.02, "sand": 0.02, "white_wall": 0.02, "plinth": 0.03, "trim": 0.008,
          "rc": 0.015, "teal": 0.015, "terracotta": 0.015, "paving": 0.0, "pallet": 0.01, "crate": 0.01}


# ----------------------------------------------------------------------------------------------- mesh -> bpy
def _uv_basis(pts):
    n = Vector((0, 0, 0))
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    n.normalize()
    if abs(n.z) > 0.98:
        u = Vector((1, 0, 0))
    else:
        u = Vector((-n.y, n.x, 0)).normalized()
    v = n.cross(u)
    return u, v


def build(G, mats, collection=None):
    for mname, polys in G.polys.items():
        verts, faces, uvs = [], [], []
        for pts in polys:
            u, v = _uv_basis(pts)
            base = len(verts)
            verts += [tuple(p) for p in pts]
            faces.append(tuple(range(base, base + len(pts))))
            uvs.append([(p.dot(u), p.dot(v)) for p in pts])
        me = bpy.data.meshes.new(mname)
        me.from_pydata(verts, [], faces)
        me.update()
        uvl = me.uv_layers.new(name="UV")
        li = 0
        for f, uv in zip(faces, uvs):
            for k in range(len(f)):
                uvl.data[li].uv = uv[k]
                li += 1
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(mname, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.data.materials.append(mats[mname])
        bw = BEVELS.get(mname, 0)
        if bw:
            md = ob.modifiers.new("bevel", "BEVEL")
            md.width = bw
            md.segments = 2
            md.limit_method = "ANGLE"
            md.angle_limit = math.radians(35)
        for p in verts:
            G.pts.append(Vector(p))


# --------------------------------------------------------------------------------------------------- scenery
def _blob(mats, mat, x, y, z, sx, sy, sz, seed, strength=0.34, noise=0.42):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    me = bpy.data.meshes.new("blob")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("blob", me)
    bpy.context.scene.collection.objects.link(ob)
    ob.scale = (sx, sy, sz)
    ob.location = (x, y, z)
    ob.rotation_euler[2] = random.Random(seed).uniform(0, 6.28)
    tex = bpy.data.textures.new("lf", "CLOUDS")
    tex.noise_scale = noise
    tex.noise_depth = 3
    md = ob.modifiers.new("d", "DISPLACE")
    md.texture = tex
    md.strength = strength
    md.mid_level = 0.45
    ob.data.materials.append(mats[mat])
    return ob


def shrub(G, mats, x, y, r, kind="round", seed=0, mat="leaf", z=0.18, flowers=False):
    rnd = random.Random(seed)
    if kind == "cypress":
        _blob(mats, mat, x, y, z + r * 1.7, r * 0.62, r * 0.62, r * 1.85, seed, strength=0.22, noise=0.5)
        top = z + r * 3.6
    else:
        n = 4
        for i in range(n):
            a = rnd.uniform(0, 6.28) + i * 1.57
            d = (0.0 if i == 0 else rnd.uniform(0.35, 0.55)) * r
            rr = r * (0.78 if i == 0 else rnd.uniform(0.55, 0.7))
            _blob(mats, mat, x + math.cos(a) * d, y + math.sin(a) * d, z + rr * 0.55 + (0.12 * r if i == 0 else 0),
                  rr, rr, rr * 0.82, seed + i, strength=0.28, noise=0.4)
        top = z + r * 1.5
    G.extend((x - r, y - r, z), (x + r, y + r, top))
    if flowers:
        for i in range(16):
            a = rnd.uniform(0, 6.28)
            d = rnd.uniform(0.0, 0.8) * r
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.065,
                                                  location=(x + math.cos(a) * d, y + math.sin(a) * d, z + r * (0.55 + 0.7 * math.sqrt(max(0, 1 - (d / r) ** 2)))))
            fo = bpy.context.active_object
            fo.data.materials.append(mats["flower"])


def planter(G, mats, x0, y0, x1, y1, t=0.12, h=0.26):
    G.box("trim", x0, y0, 0, x1, y0 + t, h)
    G.box("trim", x0, y1 - t, 0, x1, y1, h)
    G.box("trim", x0, y0 + t, 0, x0 + t, y1 - t, h)
    G.box("trim", x1 - t, y0 + t, 0, x1, y1 - t, h)
    G.box("soil", x0 + t, y0 + t, 0, x1 - t, y1 - t, h - 0.06)


def plinth(G, x0, y0, x1, y1, inset=0.35, paving="paving"):
    G.box("plinth", x0, y0, -0.4, x1, y1, 0.0)
    G.box(paving, x0 + inset, y0 + inset, 0.0, x1 - inset, y1 - inset, 0.012)


def window(G, face, wall, s, z0, w, h, mat_frame="trim", rows=1, cols=2, sill=True, surround=0.075):
    fr = wall_frame(face, wall, s)
    a0, a1 = -w / 2, w / 2
    c0, c1 = z0, z0 + h
    d = 0.065
    G.fbox(fr, "glass", a0, a1, 0.0, 0.02, c0, c1)
    # surround
    G.fbox(fr, mat_frame, a0 - surround, a0, 0, d, c0 - surround, c1 + surround)
    G.fbox(fr, mat_frame, a1, a1 + surround, 0, d, c0 - surround, c1 + surround)
    G.fbox(fr, mat_frame, a0, a1, 0, d, c1, c1 + surround)
    G.fbox(fr, mat_frame, a0, a1, 0, d, c0 - surround, c0)
    for i in range(1, cols):
        a = a0 + w * i / cols
        G.fbox(fr, mat_frame, a - 0.025, a + 0.025, 0, 0.05, c0, c1)
    for j in range(1, rows + 1):
        c = c0 + h * (0.62 if rows == 1 else j / (rows + 1))
        if rows == 1 and j == 1:
            G.fbox(fr, mat_frame, a0, a1, 0, 0.05, c - 0.025, c + 0.025)
    if sill:
        G.fbox(fr, mat_frame, a0 - 0.14, a1 + 0.14, 0, d + 0.1, c0 - surround - 0.05, c0 - surround)


def door(G, face, wall, s, w=1.0, h=2.15, mat="door_wood", frame="trim", step=True, glazed=False):
    fr = wall_frame(face, wall, s)
    a0, a1 = -w / 2, w / 2
    G.fbox(fr, frame, a0 - 0.09, a0, 0, 0.09, 0, h + 0.09)
    G.fbox(fr, frame, a1, a1 + 0.09, 0, 0.09, 0, h + 0.09)
    G.fbox(fr, frame, a0, a1, 0, 0.09, h, h + 0.09)
    G.fbox(fr, mat, a0, a1, 0.0, 0.05, 0, h)
    if glazed:
        G.fbox(fr, "glass", a0 + 0.12, a1 - 0.12, 0.05, 0.065, 0.35, h - 0.15)
    else:
        pw = (w - 0.3) / 2
        for ai in (a0 + 0.1, a0 + 0.2 + pw):
            for (cc0, cc1) in ((0.18, h * 0.47), (h * 0.53, h - 0.2)):
                G.fbox(fr, "door_wood_lt", ai, ai + pw, 0.05, 0.075, cc0, cc1)
    G.fbox(fr, "alu", a1 - 0.17, a1 - 0.12, 0.05, 0.1, 1.0, 1.1)
    if step:
        G.fbox(fr, "plinth", a0 - 0.25, a1 + 0.25, 0, 0.55, 0, 0.1)


def hip_roof(G, x0, y0, x1, y1, z_top, pitch, oh, mat="roof", fascia=True, caps=True):
    t = math.tan(math.radians(pitch))
    ex0, ey0, ex1, ey1 = x0 - oh, y0 - oh, x1 + oh, y1 + oh
    ze = z_top - oh * t
    run = min(ex1 - ex0, ey1 - ey0) / 2
    zr = ze + run * t
    cx, cy = (ex0 + ex1) / 2, (ey0 + ey1) / 2
    if (ex1 - ex0) <= (ey1 - ey0):
        r0, r1 = (cx, ey0 + run, zr), (cx, ey1 - run, zr)
    else:
        r0, r1 = (ex0 + run, cy, zr), (ex1 - run, cy, zr)
    c = [(ex0, ey0, ze), (ex1, ey0, ze), (ex1, ey1, ze), (ex0, ey1, ze)]
    up = Vector((0, 0, 1))
    if (ex1 - ex0) <= (ey1 - ey0):
        G.poly(mat, [c[0], c[3], r1, r0], up)     # west
        G.poly(mat, [c[1], c[2], r1, r0], up)     # east
        G.poly(mat, [c[0], c[1], r0], up)         # south
        G.poly(mat, [c[3], c[2], r1], up)         # north
    else:
        G.poly(mat, [c[0], c[1], r1, r0], up)     # south
        G.poly(mat, [c[3], c[2], r1, r0], up)     # north
        G.poly(mat, [c[0], c[3], r0], up)         # west
        G.poly(mat, [c[1], c[2], r1], up)         # east
    if caps:
        lift = Vector((0, 0, 0.03))
        G.bar("roof_cap", Vector(r0) + lift, Vector(r1) + lift, 0.2, 0.09)
        for corner, rp in ((c[0], r0), (c[1], r0 if (ex1 - ex0) <= (ey1 - ey0) else r1),
                           (c[2], r1), (c[3], r1 if (ex1 - ex0) <= (ey1 - ey0) else r0)):
            G.bar("roof_cap", Vector(corner) + lift, Vector(rp) + lift, 0.2, 0.09)
    if fascia:
        f0, f1 = 0.2, 0.04
        G.box("trim", ex0, ey0, ze - f0, ex1, ey0 + f1, ze + 0.03)
        G.box("trim", ex0, ey1 - f1, ze - f0, ex1, ey1, ze + 0.03)
        G.box("trim", ex0, ey0, ze - f0, ex0 + f1, ey1, ze + 0.03)
        G.box("trim", ex1 - f1, ey0, ze - f0, ex1, ey1, ze + 0.03)
    G.extend((ex0, ey0, ze), (ex1, ey1, zr))
    return ze, zr


def gable_roof(G, x0, y0, x1, y1, z_top, pitch, oh_eave, oh_verge, mat="roof", wall_mat="cream", ridge="y",
               fascia=True, gable_mat=None):
    """Ridge parallel to y (default) or x. Eaves on the long sides, gable walls on the ends."""
    t = math.tan(math.radians(pitch))
    up = Vector((0, 0, 1))
    gable_mat = gable_mat or wall_mat
    if ridge == "y":
        ex0, ex1 = x0 - oh_eave, x1 + oh_eave
        ey0, ey1 = y0 - oh_verge, y1 + oh_verge
        ze = z_top - oh_eave * t
        half = (ex1 - ex0) / 2
        cx = (ex0 + ex1) / 2
        zr = ze + half * t
        G.poly(mat, [(ex0, ey0, ze), (ex0, ey1, ze), (cx, ey1, zr), (cx, ey0, zr)], up)
        G.poly(mat, [(ex1, ey0, ze), (ex1, ey1, ze), (cx, ey1, zr), (cx, ey0, zr)], up)
        wc = (x0 + x1) / 2
        wz = z_top + (wc - x0) * t
        for yy, nrm in ((y0, Vector((0, -1, 0))), (y1, Vector((0, 1, 0)))):
            G.poly(gable_mat, [(x0, yy, z_top), (x1, yy, z_top), (wc, yy, wz)], nrm)
        # ridge cap, barge boards, fascia
        G.bar("roof_cap", (cx, ey0, zr + 0.03), (cx, ey1, zr + 0.03), 0.22, 0.09)
        if fascia:
            G.box("trim", ex0, ey0, ze - 0.2, ex0 + 0.04, ey1, ze + 0.03)
            G.box("trim", ex1 - 0.04, ey0, ze - 0.2, ex1, ey1, ze + 0.03)
            for yy in (ey0, ey1):
                G.bar("trim", (ex0, yy, ze), (cx, yy, zr), 0.05, 0.24)
                G.bar("trim", (ex1, yy, ze), (cx, yy, zr), 0.05, 0.24)
        G.extend((ex0, ey0, ze), (ex1, ey1, zr))
    else:
        ey0, ey1 = y0 - oh_eave, y1 + oh_eave
        ex0, ex1 = x0 - oh_verge, x1 + oh_verge
        ze = z_top - oh_eave * t
        half = (ey1 - ey0) / 2
        cy = (ey0 + ey1) / 2
        zr = ze + half * t
        G.poly(mat, [(ex0, ey0, ze), (ex1, ey0, ze), (ex1, cy, zr), (ex0, cy, zr)], up)
        G.poly(mat, [(ex0, ey1, ze), (ex1, ey1, ze), (ex1, cy, zr), (ex0, cy, zr)], up)
        wc = (y0 + y1) / 2
        wz = z_top + (wc - y0) * t
        for xx, nrm in ((x0, Vector((-1, 0, 0))), (x1, Vector((1, 0, 0)))):
            G.poly(gable_mat, [(xx, y0, z_top), (xx, y1, z_top), (xx, wc, wz)], nrm)
        G.bar("roof_cap", (ex0, cy, zr + 0.03), (ex1, cy, zr + 0.03), 0.22, 0.09)
        if fascia:
            G.box("trim", ex0, ey0, ze - 0.2, ex1, ey0 + 0.04, ze + 0.03)
            G.box("trim", ex0, ey1 - 0.04, ze - 0.2, ex1, ey1, ze + 0.03)
            for xx in (ex0, ex1):
                G.bar("trim", (xx, ey0, ze), (xx, cy, zr), 0.05, 0.24)
                G.bar("trim", (xx, ey1, ze), (xx, cy, zr), 0.05, 0.24)
        G.extend((ex0, ey0, ze), (ex1, ey1, zr))
    return ze, zr


# ------------------------------------------------------------------------------------------------ scene + render
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_world_and_light(sun_energy=4.6):
    sc = bpy.context.scene
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.92, 0.94, 0.98, 1)
    bg.inputs["Strength"].default_value = 0.78
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = sun_energy
    sun.angle = math.radians(5.5)
    sun.color = (1.0, 0.96, 0.89)
    ob = bpy.data.objects.new("sun", sun)
    sc.collection.objects.link(ob)
    # light comes from the west and a little from the south, high in the sky
    from_dir = Vector((-0.70, -0.16, 0.56)).normalized()
    ob.rotation_euler = (-from_dir).to_track_quat("-Z", "Y").to_euler()


def render(G, out_png, ppm=34, ss=2, samples=96, elev=32.0, az=45.0, pad=0.35, pad_bottom=None):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 5
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 2
    sc.cycles.sample_clamp_indirect = 6.0
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    for vt in ("Khronos PBR Neutral", "Standard"):
        try:
            sc.view_settings.view_transform = vt
            break
        except Exception:
            continue
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0

    e, a = math.radians(elev), math.radians(az)
    fwd = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), -math.sin(e)))  # camera looks toward +x,+y, down
    right = fwd.cross(UP).normalized()
    up = right.cross(fwd).normalized()
    xs = [p.dot(right) for p in G.pts]
    ys = [p.dot(up) for p in G.pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    W = (max(xs) - min(xs)) + 2 * pad
    H = (max(ys) - min(ys)) + 2 * pad
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = max(W, H)
    cam.clip_start, cam.clip_end = 1, 400
    co = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(co)
    co.location = right * cx + up * cy - fwd * 120
    co.rotation_euler = fwd.to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    sc.render.resolution_x = int(round(W * ppm * ss))
    sc.render.resolution_y = int(round(H * ppm * ss))
    sc.render.resolution_percentage = 100
    sc.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    return W, H


def finish(png, name, outdir, full_w=None, ppm=34, sm_w=240, q=86):
    """Crop to the alpha bounds, then write the full-size and thumbnail webp."""
    from PIL import Image
    im = Image.open(png).convert("RGBA")
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop((max(0, bb[0] - 3), max(0, bb[1] - 3), min(im.width, bb[2] + 3), min(im.height, bb[3] + 3)))
    # downsample the 2x supersampled render to final pixels (premultiplied to avoid dark fringes)
    fw = full_w or im.width // 2
    fh = round(im.height * fw / im.width)
    from PIL import ImageChops
    r, g, b, a = im.split()
    pm = Image.merge("RGB", (ImageChops.multiply(r, a), ImageChops.multiply(g, a), ImageChops.multiply(b, a)))
    pm = pm.resize((fw, fh), Image.LANCZOS)
    a2 = a.resize((fw, fh), Image.LANCZOS)
    pix_pm, pix_a = pm.load(), a2.load()
    out = Image.new("RGBA", (fw, fh))
    po = out.load()
    for y in range(fh):
        for x in range(fw):
            al = pix_a[x, y]
            if al == 0:
                po[x, y] = (0, 0, 0, 0)
            else:
                rr, gg, bb2 = pix_pm[x, y]
                po[x, y] = (min(255, rr * 255 // al), min(255, gg * 255 // al), min(255, bb2 * 255 // al), al)
    out.save(os.path.join(outdir, f"{name}.webp"), quality=q, method=6)
    sh = round(fh * sm_w / fw)
    sm = out.resize((sm_w, sh), Image.LANCZOS)
    sm.save(os.path.join(outdir, f"{name}-sm.webp"), quality=q, method=6)
    out.save(os.path.join(outdir, f"{name}.png"))
    return fw, fh, sm_w, sh
