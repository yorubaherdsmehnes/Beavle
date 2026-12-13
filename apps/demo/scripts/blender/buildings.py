"""EstimOS template renders: python3 buildings.py T05 [--quick]   (T05 T06 T08 T09 T10)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Vector
from estimos_lib import *

OUT = os.environ.get("RENDER_OUT", "/home/claude/render/out")


def cyl(G, mats, mat, x, y, z0, r, h, verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(x, y, z0 + h / 2))
    ob = bpy.context.active_object
    ob.data.materials.append(mats[mat])
    for p in ob.data.polygons:
        p.use_smooth = True
    G.extend((x - r, y - r, z0), (x + r, y + r, z0 + h))
    return ob


def sphere(G, mats, mat, x, y, z, r):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r, location=(x, y, z))
    ob = bpy.context.active_object
    ob.data.materials.append(mats[mat])
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def railing(G, p0, p1, z, h=0.95, mat="trim", step=0.38):
    p0, p1 = Vector(p0), Vector(p1)
    L = (p1 - p0).length
    n = max(1, int(L / step))
    d = (p1 - p0) / L
    G.bar(mat, p0 + Vector((0, 0, z + h)), p1 + Vector((0, 0, z + h)), 0.07, 0.06)
    G.bar(mat, p0 + Vector((0, 0, z + 0.08)), p1 + Vector((0, 0, z + 0.08)), 0.05, 0.05)
    for i in range(n + 1):
        p = p0 + d * (L * i / n)
        w = 0.07 if i in (0, n) else 0.03
        G.box(mat, p.x - w / 2, p.y - w / 2, z + 0.08, p.x + w / 2, p.y + w / 2, z + h)


# ------------------------------------------------------------------------------------------------ T05
def t05(G, mats):
    """Upper-floor apartment building: 20 x 10 m, ground + 1, hip roof, central entrance with balcony above."""
    x0, x1, y0, y1 = -5.0, 5.0, -10.0, 10.0
    plinth(G, -9.8, -13.4, 7.2, 12.8)
    G.box("stone", x0 - 0.03, y0 - 0.03, 0, x1 + 0.03, y1 + 0.03, 0.6)
    G.box("ochre", x0, y0, 0.6, x1, y1, 3.0)
    G.box("trim", x0 - 0.06, y0 - 0.06, 2.92, x1 + 0.06, y1 + 0.06, 3.1)
    G.box("cream", x0, y0, 3.0, x1, y1, 6.0)
    hip_roof(G, x0, y0, x1, y1, 6.0, 35, 0.6)

    # west (front) elevation
    for s in (-8.3, -4.7, 4.7, 8.3):
        window(G, "-x", x0, s, 1.0, 1.5, 1.4, cols=2)
        window(G, "-x", x0, s, 4.0, 1.5, 1.4, cols=2)
    door(G, "-x", x0, 0.0, w=1.9, h=2.3, glazed=True, mat="door_wood", step=False)
    # porch / balcony
    for yy in (-2.2, 2.2):
        G.box("trim", -6.45, yy - 0.15, 0, -6.15, yy + 0.15, 3.0)
    G.box("trim", -6.55, -2.55, 3.0, x0, 2.55, 3.22)
    railing(G, (-6.5, -2.5, 0), (-6.5, 2.5, 0), 3.22)
    railing(G, (-6.5, -2.5, 0), (x0, -2.5, 0), 3.22)
    railing(G, (-6.5, 2.5, 0), (x0, 2.5, 0), 3.22)
    fr = wall_frame("-x", x0, 0.0)
    G.fbox(fr, "trim", -0.84, 0.84, 0, 0.09, 3.22, 3.31)
    G.fbox(fr, "glass", -0.75, 0.75, 0, 0.02, 3.3, 5.4)
    for a in (-0.84, 0.84):
        G.fbox(fr, "trim", a - 0.045, a + 0.045, 0, 0.09, 3.22, 5.5)
    G.fbox(fr, "trim", -0.84, 0.84, 0, 0.09, 5.4, 5.5)
    G.fbox(fr, "trim", -0.03, 0.03, 0, 0.06, 3.3, 5.4)
    for st, w in ((0, 1.7), (1, 1.4)):
        G.box("plinth", -6.55 - 0.3 * (st + 1), -w, 0, -6.55 - 0.3 * st, w, 0.17 * (2 - st))
    # south (right-hand) elevation with the dark stair-tower strip at the corner
    G.box("trim", x0 - 0.07, y0 - 0.07, 0, x0 + 0.07, y0 + 0.07, 6.0)
    G.box("charcoal", x0 + 0.07, y0 - 0.06, 0.6, -3.7, y0, 6.0)
    for z0 in (1.4, 4.4):
        window(G, "-y", y0, -4.3, z0, 0.5, 0.8, cols=1, surround=0.05)
    for s in (-1.4, 2.6):
        window(G, "-y", y0, s, 1.0, 1.4, 1.4, cols=2)
        window(G, "-y", y0, s, 4.0, 1.4, 1.4, cols=2)

    # landscaping
    G.box("paving_warm", -9.45, -1.7, 0.012, -6.85, 1.7, 0.026)
    planter(G, mats, -7.0, -9.4, -5.5, -5.9)
    shrub(G, mats, -6.25, -8.5, 0.55, seed=1, flowers=True)
    shrub(G, mats, -6.2, -6.9, 0.5, seed=2)
    planter(G, mats, -7.0, 5.9, -5.5, 9.4)
    shrub(G, mats, -6.2, 6.9, 0.5, seed=3)
    shrub(G, mats, -6.3, 8.6, 0.55, seed=4)
    planter(G, mats, -3.2, -12.4, 5.4, -10.9)
    shrub(G, mats, -2.0, -11.6, 0.55, seed=5)
    shrub(G, mats, 0.4, -11.7, 0.5, seed=6, kind="cypress")
    shrub(G, mats, 1.8, -11.6, 0.5, seed=7, kind="cypress")
    shrub(G, mats, 3.6, -11.6, 0.6, seed=8)
    for i, (x, y, r) in enumerate(((-8.3, -5.6, 0.5), (-8.4, 5.6, 0.5), (-9.0, 9.8, 0.55), (-8.8, -10.3, 0.5))):
        shrub(G, mats, x, y, r, seed=20 + i, z=0.0)


# ------------------------------------------------------------------------------------------------ T06
def t06(G, mats):
    """Terrace: three 6 m wide two-storey units under one gable roof, party walls on the front, door + canopy each."""
    x0, x1, y0, y1 = -5.0, 5.0, -9.0, 9.0
    plinth(G, -9.6, -12.4, 7.0, 12.2)
    G.box("stone", x0 - 0.03, y0 - 0.03, 0, x1 + 0.03, y1 + 0.03, 0.6)
    tints = [("ochre", "cream"), ("cream", "ochre"), ("ochre", "cream")]
    centers = (-6.0, 0.0, 6.0)
    for (lo, up), c in zip(tints, centers):
        G.box(lo, x0, c - 3, 0.6, x1, c + 3, 3.0)
        G.box(up, x0, c - 3, 3.0, x1, c + 3, 6.0)
    G.box("trim", x0 - 0.06, y0 - 0.06, 2.92, x1 + 0.06, y1 + 0.06, 3.1)
    gable_roof(G, x0, y0, x1, y1, 6.0, 35, 0.4, 0.3, ridge="y", wall_mat="cream")
    # party-wall pilasters on the front
    for yy in (-9.0, -3.0, 3.0, 9.0):
        G.box("trim", x0 - 0.07, yy - 0.15, 0, x0 + 0.04, yy + 0.15, 5.8)
    door_cols = ["door_wood", "teal", "door_wood"]
    for c, dm in zip(centers, door_cols):
        door(G, "-x", x0, c - 1.4, w=1.05, h=2.2, mat=dm)
        window(G, "-x", x0, c + 1.25, 1.0, 1.5, 1.4, cols=2)
        window(G, "-x", x0, c - 1.25, 4.0, 1.4, 1.4, cols=2)
        window(G, "-x", x0, c + 1.25, 4.0, 1.4, 1.4, cols=2)
        G.box("trim", x0 - 1.1, c - 2.2, 2.66, x0, c - 0.6, 2.78)
        G.box("terracotta", x0 - 1.12, c - 2.24, 2.58, x0 - 1.0, c - 0.56, 2.7)
        planter(G, mats, x0 - 1.55, c + 0.3, x0 - 0.3, c + 2.5, t=0.1, h=0.24)
        shrub(G, mats, x0 - 0.95, c + 1.4, 0.5, seed=int(c) + 40)
    # end-of-terrace (south) gable wall: windows
    window(G, "-y", y0, 0.0, 1.0, 1.5, 1.4, cols=2)
    window(G, "-y", y0, 0.0, 4.0, 1.5, 1.4, cols=2)
    window(G, "-y", y0, 0.0, 6.9, 0.7, 0.7, cols=1, surround=0.05)
    # chimney-free roof; landscaping
    G.box("paving_warm", -9.15, -7.5, 0.012, -5.9, -5.6, 0.026)
    G.box("paving_warm", -9.15, -1.5, 0.012, -5.9, 0.4, 0.026)
    G.box("paving_warm", -9.15, 4.5, 0.012, -5.9, 6.4, 0.026)
    planter(G, mats, -3.5, -11.7, 4.0, -10.2, h=0.26)
    shrub(G, mats, -2.0, -11.0, 0.55, seed=61)
    shrub(G, mats, 0.2, -11.0, 0.5, seed=62, kind="cypress")
    shrub(G, mats, 2.4, -11.0, 0.55, seed=63, flowers=True)
    for i, (x, y) in enumerate(((-8.4, -9.0), (-8.5, 9.4), (-8.2, 2.8), (-8.3, -3.0))):
        shrub(G, mats, x, y, 0.5, seed=70 + i, z=0.0)


# ------------------------------------------------------------------------------------------------ T08
def t08(G, mats):
    """Small commercial unit: 10 x 10 m, glazed aluminium curtain wall on both street elevations, canopy entrance, parapet roof."""
    x0, x1, y0, y1 = -5.0, 5.0, -5.0, 5.0
    ht, hp = 3.6, 4.15
    plinth(G, -9.4, -8.2, 6.6, 7.4, paving="concrete")
    G.box("stone", x0 - 0.03, y0 - 0.03, 0, x1 + 0.03, y1 + 0.03, 0.75)
    G.box("white_wall", x0, y0, 0.75, x1, y1, ht)
    G.poly("roof_flat", [(x0, y0, ht + 0.015), (x1, y0, ht + 0.015), (x1, y1, ht + 0.015), (x0, y1, ht + 0.015)], Vector((0, 0, 1)))
    pt = 0.28
    G.box("white_wall", x0, y0, ht, x1, y0 + pt, hp)
    G.box("white_wall", x0, y1 - pt, ht, x1, y1, hp)
    G.box("white_wall", x0, y0 + pt, ht, x0 + pt, y1 - pt, hp)
    G.box("white_wall", x1 - pt, y0 + pt, ht, x1, y1 - pt, hp)
    G.box("trim", x0 - 0.1, y0 - 0.1, hp - 0.02, x1 + 0.1, y0 + pt + 0.06, hp + 0.1)
    G.box("trim", x0 - 0.1, y1 - pt - 0.06, hp - 0.02, x1 + 0.1, y1 + 0.1, hp + 0.1)
    G.box("trim", x0 - 0.1, y0 + pt + 0.06, hp - 0.02, x0 + pt + 0.06, y1 - pt - 0.06, hp + 0.1)
    G.box("trim", x1 - pt - 0.06, y0 + pt + 0.06, hp - 0.02, x1 + 0.1, y1 - pt - 0.06, hp + 0.1)
    # inner parapet face is covered by the wall box; rooftop plant
    G.box("metal_dark", 1.0, 1.4, ht, 2.8, 2.6, ht + 0.7)
    G.box("alu", 1.1, 1.5, ht + 0.7, 2.7, 2.5, ht + 0.78)
    G.box("metal_dark", -3.2, 2.0, ht, -2.0, 3.2, ht + 0.6)
    # curtain wall on both visible elevations: glass + aluminium mullion/transom grid + dark spandrel head
    def curtain(face, wall, bays=8, entrance=False):
        fr = wall_frame(face, wall, 0.0)
        w = 10.0 / bays
        zg0, zg1, zs = 0.3, 2.95, 3.6
        G.fbox(fr, "curtain", -5.0, 5.0, 0.02, 0.06, zg0, zg1)
        G.fbox(fr, "spandrel", -5.0, 5.0, 0.02, 0.06, zg1, zs)
        for i in range(bays + 1):
            a = -5.0 + i * w
            if entrance and abs(a) < 0.95:
                continue
            G.fbox(fr, "alu", a - 0.035, a + 0.035, 0.0, 0.17, zg0, zs)
        for zt_ in (zg0, 1.15, 2.1, zg1, zs):
            G.fbox(fr, "alu", -5.0, 5.0, 0.0, 0.12, zt_ - 0.035, zt_ + 0.035)
        G.fbox(fr, "rc", -5.05, 5.05, -0.02, 0.1, 0.0, zg0)
    curtain("-x", x0, entrance=True)
    curtain("-y", y0)
    G.box("alu", x0 - 0.17, y0 - 0.17, 0.3, x0 + 0.03, y0 + 0.03, 3.6)
    # frameless glazed double door, flush with the curtain wall, + cantilevered entrance canopy
    fr = wall_frame("-x", x0, 0.0)
    G.fbox(fr, "glass", -0.9, 0.9, 0.06, 0.1, 0.3, 2.5)
    for a in (-0.92, 0.0, 0.92):
        G.fbox(fr, "alu", a - 0.04, a + 0.04, 0.0, 0.18, 0.3, 2.6)
    G.fbox(fr, "alu", -0.96, 0.96, 0.0, 0.18, 2.5, 2.6)
    for a in (-0.12, 0.12):
        G.fbox(fr, "alu", a - 0.015, a + 0.015, 0.18, 0.24, 1.0, 1.3)
    G.fbox(fr, "plinth", -1.5, 1.5, 0, 1.1, 0, 0.1)
    G.box("trim", x0 - 1.6, -1.7, 3.0, x0 - 0.02, 1.7, 3.14)
    G.box("teal", x0 - 1.62, -1.72, 2.98, x0 - 1.52, 1.72, 3.16)
    for yy in (-1.55, 1.55):
        G.box("alu", x0 - 1.45, yy - 0.05, 0, x0 - 1.35, yy + 0.05, 3.0)
    # forecourt: parking bays + planters + shrubs
    for y in (-4.4, -1.4, 1.6, 4.6):
        G.box("trim", -8.9, y - 0.05, 0.012, -6.9, y + 0.05, 0.03)
    planter(G, mats, -8.7, 4.6, -6.9, 6.9)
    shrub(G, mats, -7.8, 5.2, 0.55, seed=81, flowers=True)
    shrub(G, mats, -7.8, 6.3, 0.5, seed=82, kind="cypress")
    planter(G, mats, -3.6, -7.5, 4.6, -6.0)
    shrub(G, mats, -2.8, -6.75, 0.55, seed=83)
    shrub(G, mats, -1.0, -6.75, 0.5, seed=86, kind="cypress")
    shrub(G, mats, 0.6, -6.75, 0.55, seed=84, flowers=True)
    shrub(G, mats, 2.3, -6.75, 0.5, seed=85)
    shrub(G, mats, 3.9, -6.75, 0.55, seed=87)
    shrub(G, mats, -8.4, -7.2, 0.55, seed=88, z=0.0)
    shrub(G, mats, 6.0, -7.4, 0.5, seed=89, z=0.0)
    for y in (-2.9, 3.0):
        cyl(G, mats, "alu", -6.9, y, 0, 0.09, 0.7)
        cyl(G, mats, "terracotta", -6.9, y, 0.7, 0.095, 0.08)


# ------------------------------------------------------------------------------------------------ T09
def t09(G, mats):
    """Warehouse: 20 x 15 m steel portal frame on a 1.5 m block dwarf wall, clad above, low gable roof, roller door."""
    x0, x1, y0, y1 = -7.5, 7.5, -10.0, 10.0
    zt = 6.0
    plinth(G, -15.2, -12.8, 9.6, 12.6, paving="concrete")
    G.box("ochre", x0, y0, 0, x1, y1, 1.5)
    G.box("stone", x0 - 0.02, y0 - 0.02, 0, x1 + 0.02, y1 + 0.02, 0.55)
    G.box("cladding", x0, y0, 1.5, x1, y1, zt)
    G.box("trim", x0 - 0.04, y0 - 0.04, 1.46, x1 + 0.04, y1 + 0.04, 1.58)
    ze, zr = gable_roof(G, x0, y0, x1, y1, zt, 15, 0.3, 0.3, mat="cladding_roof", wall_mat="cladding", ridge="y")
    # translucent rooflight panels on the front slope (framed)
    tn = math.tan(math.radians(15))
    ex0 = x0 - 0.3
    def rl(px, py, d=0.03):
        return (px, py, ze + (px - ex0) * tn + d)
    for yc in (-6.0, 0.0, 6.0):
        xa, xb, hw = -5.6, -3.4, 0.75
        G.poly("rooflight", [rl(xa, yc - hw), rl(xb, yc - hw), rl(xb, yc + hw), rl(xa, yc + hw)], Vector((0, 0, 1)))
        for (p0, p1) in (((xa, yc - hw), (xb, yc - hw)), ((xa, yc + hw), (xb, yc + hw)), ((xa, yc - hw), (xa, yc + hw)), ((xb, yc - hw), (xb, yc + hw))):
            G.bar("alu", rl(*p0, d=0.05), rl(*p1, d=0.05), 0.07, 0.06)
    # steel stanchions on the long front
    for s in (-10.0, -5.0, 0.0, 5.0, 10.0):
        G.fbox(wall_frame("-x", x0, s), "metal_dark", -0.14, 0.14, 0, 0.12, 0, zt)
    fr = wall_frame("-x", x0, -2.5)
    G.fbox(fr, "charcoal", -2.05, -1.85, 0, 0.12, 0, 4.5)
    G.fbox(fr, "charcoal", 1.85, 2.05, 0, 0.12, 0, 4.5)
    G.fbox(fr, "charcoal", -2.05, 2.05, 0, 0.35, 4.25, 4.55)
    G.fbox(fr, "shutter", -1.85, 1.85, 0.0, 0.07, 0.0, 4.25)
    for xb in (-2.5, 2.5):
        cyl(G, mats, "ochre", wall_frame("-x", x0, -2.5).p(xb, 1.6, 0).x, -2.5 + xb, 0, 0.11, 1.0)
    door(G, "-x", x0, 7.5, w=1.0, h=2.2, mat="metal_dark")
    for s in (-7.5, 2.5):
        fr2 = wall_frame("-x", x0, s)
        G.fbox(fr2, "glass", -1.5, 1.5, 0, 0.02, 3.9, 5.0)
        for a in (-1.5, -0.5, 0.5, 1.5):
            G.fbox(fr2, "alu", a - 0.03, a + 0.03, 0, 0.06, 3.85, 5.05)
        G.fbox(fr2, "alu", -1.55, 1.55, 0, 0.06, 3.85, 3.92)
        G.fbox(fr2, "alu", -1.55, 1.55, 0, 0.06, 5.0, 5.07)
    # south gable end
    for s in (-3.5, 3.5):
        window(G, "-y", y0, s, 2.6, 1.6, 0.9, cols=3, surround=0.05)
    door(G, "-y", y0, 0.0, w=1.0, h=2.2, mat="metal_dark")
    # loading apron details: pallets, crates, drums
    for i in range(3):
        G.box("pallet", -12.0, 3.0 + i * 1.5, 0.0, -10.8, 3.0 + i * 1.5 + 1.0, 0.14)
    for (x, y, z, w, d, h) in ((-12.0, 3.0, 0.14, 1.2, 1.0, 0.9), (-12.0, 4.5, 0.14, 1.2, 1.0, 0.9), (-12.0, 3.0, 1.04, 1.2, 1.0, 0.8)):
        G.box("crate", x, y, z, x + w, y + d, z + h)
    for i in range(3):
        cyl(G, mats, "teal" if i != 1 else "terracotta", -9.8 + i * 0.7, -8.6, 0, 0.3, 0.9)
    planter(G, mats, -11.0, -12.2, -4.8, -10.6)
    shrub(G, mats, -10.1, -11.4, 0.55, seed=91)
    shrub(G, mats, -8.6, -11.4, 0.5, seed=95, kind="cypress")
    shrub(G, mats, -7.2, -11.4, 0.6, seed=92, flowers=True)
    shrub(G, mats, -5.7, -11.4, 0.55, seed=96)
    planter(G, mats, -11.0, 10.4, -4.8, 12.0)
    shrub(G, mats, -10.1, 11.2, 0.6, seed=93)
    shrub(G, mats, -8.5, 11.2, 0.5, seed=94, kind="cypress")
    shrub(G, mats, -7.0, 11.2, 0.6, seed=97, flowers=True)
    shrub(G, mats, -5.6, 11.2, 0.55, seed=98)
    for i, yy in enumerate((-6.5, 5.5, 8.5)):
        shrub(G, mats, -8.6, yy, 0.55, seed=120 + i, z=0.0)
    # a delivery bay mark and an expansion-joint patch
    for k in (-4.7, 0.3):
        G.box("trim", -14.4, k - 0.06, 0.012, -9.4, k + 0.06, 0.03)


# ------------------------------------------------------------------------------------------------ T10
def t10(G, mats):
    """Fence + gate: block wall between RC pillars around a corner (illustrative 9 m + 13 m of the 30 m run), steel double gate."""
    T, WH = 0.23, 2.4
    LA, LB = 9.0, 13.0            # leg A along +y at x = 0, leg B along +x at y = 0
    m = 2.6                       # pavement outside the wall
    band = 4.6                    # lawn inside the wall
    G.box("plinth", -m, -m, -0.4, band + 0.2, LA + m, 0.0)
    G.box("plinth", band + 0.2, -m, -0.4, LB + m, band + 0.2, 0.0)
    G.box("paving", -m + 0.35, -m + 0.35, 0.0, band + 0.2, LA + m - 0.35, 0.012)
    G.box("paving", band + 0.2, -m + 0.35, 0.0, LB + m - 0.35, band + 0.2, 0.012)
    G.box("lawn", 0.45, 0.45, 0.0, band, LA + 0.1, 0.06)
    G.box("lawn", band, 0.45, 0.0, LB + 0.1, band, 0.06)
    G.box("paving_warm", 3.15, 0.45, 0.06, 6.85, band, 0.085)

    def pillar(x, y, big=False):
        w = 0.5 if big else 0.44
        G.box("sand", x - w / 2, y - w / 2, 0.0, x + w / 2, y + w / 2, 2.7)
        G.box("trim", x - w / 2 - 0.07, y - w / 2 - 0.07, 2.7, x + w / 2 + 0.07, y + w / 2 + 0.07, 2.84)
        q = w / 2 + 0.07
        apex = Vector((x, y, 3.12))
        cs = [Vector((x - q, y - q, 2.84)), Vector((x + q, y - q, 2.84)), Vector((x + q, y + q, 2.84)), Vector((x - q, y + q, 2.84))]
        for i in range(4):
            G.poly("trim", [cs[i], cs[(i + 1) % 4], apex], hint=(cs[i] + cs[(i + 1) % 4]) / 2 - Vector((x, y, 2.95)))
        if big:
            sphere(G, mats, "lamp", x, y, 3.3, 0.15)

    def wall(x0, y0, x1, y1):
        G.box("stone", x0 - T / 2 - 0.02 if x0 == x1 else x0, y0 - T / 2 - 0.02 if y0 == y1 else y0, 0, x1 + T / 2 + 0.02 if x0 == x1 else x1, y1 + T / 2 + 0.02 if y0 == y1 else y1, 0.6)
        G.box("cream", x0 - T / 2 if x0 == x1 else x0, y0 - T / 2 if y0 == y1 else y0, 0.6, x1 + T / 2 if x0 == x1 else x1, y1 + T / 2 if y0 == y1 else y1, WH)
        G.box("trim", x0 - 0.17 if x0 == x1 else x0, y0 - 0.17 if y0 == y1 else y0, WH, x1 + 0.17 if x0 == x1 else x1, y1 + 0.17 if y0 == y1 else y1, WH + 0.08)

    wall(0.0, 0.0, 0.0, LA)
    wall(0.0, 0.0, 3.0, 0.0)
    wall(7.0, 0.0, LB, 0.0)
    for yy in (0.0, 3.0, 6.0, 9.0):
        pillar(0.0, yy)
    for xx in (3.0, 7.0, 10.0, 13.0):
        pillar(xx, 0.0, big=xx in (3.0, 7.0))
    # steel double gate between the gate pillars
    for x0g, x1g in ((3.3, 4.95), (5.05, 6.7)):
        G.box("metal_dark", x0g, -0.04, 0.12, x1g, 0.04, 0.2)
        G.box("metal_dark", x0g, -0.04, 1.0, x1g, 0.04, 1.06)
        G.box("metal_dark", x0g, -0.04, 2.1, x1g, 0.04, 2.22)
        G.box("metal_dark", x0g, -0.05, 0.12, x0g + 0.07, 0.05, 2.22)
        G.box("metal_dark", x1g - 0.07, -0.05, 0.12, x1g, 0.05, 2.22)
        n = int((x1g - x0g) / 0.13)
        for i in range(1, n):
            xb = x0g + i * (x1g - x0g) / n
            G.box("metal_dark", xb - 0.015, -0.03, 0.2, xb + 0.015, 0.03, 2.1)
            if i % 2 == 0:
                G.box("metal_dark", xb - 0.015, -0.03, 2.22, xb + 0.015, 0.03, 2.38)
    # inside the compound
    for i, (x, y, r, k) in enumerate(((1.6, 1.8, 0.5, "cypress"), (1.6, 4.8, 0.6, "round"), (1.6, 7.6, 0.5, "cypress"),
                                      (8.2, 1.9, 0.6, "round"), (11.2, 1.9, 0.5, "cypress"), (3.4, 6.2, 0.6, "round"), (9.6, 3.7, 0.55, "round"))):
        shrub(G, mats, x, y, r, kind=k, seed=101 + i, z=0.06, flowers=(i == 1))
    # outside: shrubs along the pavement + a planter at the corner
    for i, (x, y) in enumerate(((-1.5, 2.2), (-1.5, 4.6), (-1.5, 7.0), (1.6, -1.5), (4.2, -1.5), (6.4, -1.5), (9.0, -1.5), (11.6, -1.5))):
        shrub(G, mats, x, y, 0.5 + 0.05 * (i % 3), seed=140 + i, z=0.0, kind="cypress" if i in (2, 6) else "round", flowers=(i == 4))


BUILD = {"T05": (t05, "estimos-apartment"), "T06": (t06, "estimos-terrace"), "T08": (t08, "estimos-commercial"),
         "T09": (t09, "estimos-warehouse"), "T10": (t10, "estimos-fence")}

if __name__ == "__main__":
    tid = sys.argv[1]
    quick = "--quick" in sys.argv
    os.makedirs(OUT, exist_ok=True)
    reset()
    mats = make_materials()
    G = Geo()
    fn, name = BUILD[tid]
    fn(G, mats)
    build(G, mats)
    setup_world_and_light()
    png = os.path.join(OUT, f"{name}-raw.png")
    ppm = 34
    if quick:
        render(G, png, ppm=ppm, ss=1.0, samples=32)
        from PIL import Image
        Image.open(png).save(os.path.join(OUT, f"{name}-quick.png"))
    else:
        render(G, png, ppm=ppm, ss=2, samples=int(os.environ.get("SAMPLES", 112)))
        print("final", finish(png, name, OUT))
