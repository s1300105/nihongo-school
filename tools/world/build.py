"""
Builds a region of the journey map (a diorama) in Blender and exports it for the web.

    python tools/world/build.py tools/world/n5.json apps/web/public/world/n5.glb [preview.png]

Needs Blender as a Python module (`pip install bpy`). The layout (road, river, towns, places) comes from the
JSON file; the road is written next to the model as <name>-path.json so the app walks the kappa along the
same line. Map coordinates: x left to right, z towards the viewer, y up, in metres (the kappa is 1 m tall).
Blender is z-up, so a map point (x, z) is Blender (x, -z); the glTF export turns it back to y-up.
"""

import json
import math
import random
import sys

import bpy  # first: it makes bmesh and mathutils importable
import bmesh  # noqa: E402
from mathutils import Matrix, Vector

random.seed(7)

# ---------------------------------------------------------------- the scene

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
COLL = bpy.context.scene.collection


def hexcol(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


MATS = {}


def mat(name, color, rough=0.85, emit=None, vcol=False):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except AttributeError:
        pass
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hexcol(color)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = hexcol(emit)
        bsdf.inputs["Emission Strength"].default_value = 1.5
    if vcol:
        attr = m.node_tree.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    MATS[name] = m
    return m


M = {
    "ground": lambda: mat("ground", "#ffffff", 0.95, vcol=True),
    "soil": lambda: mat("soil", "#b4875c", 0.95),
    "soil_dark": lambda: mat("soil_dark", "#9a7049", 0.95),
    "water": lambda: mat("water", "#86cdee", 0.15),
    "wood": lambda: mat("wood", "#a8774f", 0.8),
    "wood_dark": lambda: mat("wood_dark", "#6e4c33", 0.8),
    "wall": lambda: mat("wall", "#fff4e2", 0.9),
    "roof_red": lambda: mat("roof_red", "#d9473a", 0.7),
    "roof_slate": lambda: mat("roof_slate", "#56677a", 0.6),
    "thatch": lambda: mat("thatch", "#cfa86a", 0.95),
    "cherry": lambda: mat("cherry", "#f7bfd0", 0.9),
    "cherry_deep": lambda: mat("cherry_deep", "#ef9ab4", 0.9),
    "leaf": lambda: mat("leaf", "#6db864", 0.9),
    "pine": lambda: mat("pine", "#4a9a5c", 0.9),
    "stone": lambda: mat("stone", "#cfc9bf", 0.9),
    "torii": lambda: mat("torii", "#e2412f", 0.6),
    "black": lambda: mat("black", "#2d2a32", 0.6),
    "lantern": lambda: mat("lantern", "#ffc46b", 0.5, emit="#ffb347"),
    "awning_red": lambda: mat("awning_red", "#e85d4f", 0.8),
    "awning_blue": lambda: mat("awning_blue", "#4fa8e8", 0.8),
    "awning_green": lambda: mat("awning_green", "#5fbf7a", 0.8),
    "cloth": lambda: mat("cloth", "#fffaf0", 0.9),
    "fruit_red": lambda: mat("fruit_red", "#ef5a4c", 0.6),
    "fruit_orange": lambda: mat("fruit_orange", "#f5a23a", 0.6),
    "fruit_green": lambda: mat("fruit_green", "#8ccf55", 0.6),
    "reed": lambda: mat("reed", "#5f9e4f", 0.9),
    "snow": lambda: mat("snow", "#ffffff", 0.8),
    "mountain": lambda: mat("mountain", "#9fcf95", 0.95),
    # Japanese buildings and things
    "tile": lambda: mat("tile", "#4f5661", 0.55),
    "tile_ridge": lambda: mat("tile_ridge", "#3a3f48", 0.5),
    "plaster": lambda: mat("plaster", "#f3eee2", 0.9),
    "timber": lambda: mat("timber", "#4a3123", 0.75),
    "lattice": lambda: mat("lattice", "#5b3c27", 0.7),
    "shoji": lambda: mat("shoji", "#fbf7ec", 0.95),
    "thatch_dark": lambda: mat("thatch_dark", "#8f7144", 0.95),
    "indigo": lambda: mat("indigo", "#2b4677", 0.85),
    "chochin": lambda: mat("chochin", "#e2442f", 0.5, emit="#ff6a3d"),
    "kanban": lambda: mat("kanban", "#efe2c2", 0.85),
    "straw": lambda: mat("straw", "#d9c48c", 0.95),
    "felt": lambda: mat("felt", "#c9342b", 0.9),
    "parasol": lambda: mat("parasol", "#d64532", 0.7),
    "copper": lambda: mat("copper", "#5e917c", 0.6),
    "moss": lambda: mat("moss", "#6f9a4b", 0.95),
    "moss_stone": lambda: mat("moss_stone", "#9a9c8a", 0.9),
    "stone_dark": lambda: mat("stone_dark", "#8d897f", 0.9),
    "toro_light": lambda: mat("toro_light", "#ffe3a8", 0.5, emit="#ffcf73"),
    "bamboo": lambda: mat("bamboo", "#86b257", 0.6),
    "bamboo_leaf": lambda: mat("bamboo_leaf", "#78ad52", 0.9),
    "maple": lambda: mat("maple", "#97c95e", 0.9),
    "iris": lambda: mat("iris", "#6d4fb0", 0.7),
    "lily": lambda: mat("lily", "#4f9550", 0.8),
    "lotus": lambda: mat("lotus", "#f5b8c8", 0.7),
    "cucumber": lambda: mat("cucumber", "#4f8f34", 0.6),
    "kappa_stone": lambda: mat("kappa_stone", "#8faa8a", 0.85),
    "daikon": lambda: mat("daikon", "#f7f3ea", 0.7),
    "carrot": lambda: mat("carrot", "#e8762c", 0.6),
    "cabbage": lambda: mat("cabbage", "#9dcf6a", 0.8),
    "tanuki_clay": lambda: mat("tanuki_clay", "#7a5638", 0.6),
    "tanuki_belly": lambda: mat("tanuki_belly", "#e9d4ad", 0.7),
}


def material(key):
    return M[key]()


def to_obj(bm, name, key, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    COLL.objects.link(ob)
    me.materials.append(material(key))
    return ob


def B(x, z, y=0.0):
    """Map point to Blender."""
    return Vector((x, -z, y))


def place(ob, x, z, y=0.0, rot=0.0, scale=(1, 1, 1), tilt=0.0):
    ob.location = B(x, z, y)
    ob.rotation_euler = (tilt, 0, rot)
    ob.scale = scale
    return ob


def box(name, key, size, at, rot=0.0, smooth=False, bevel=0.0, tilt=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=bevel, segments=2, affect="EDGES")
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    ob = to_obj(bm, name, key, smooth)
    x, z, y = at
    return place(ob, x, z, y, rot, tilt=tilt)


def cylinder(name, key, r, h, at, segs=12, r2=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=Vector((0, 0, h / 2)), verts=bm.verts)
    ob = to_obj(bm, name, key, smooth)
    x, z, y = at
    return place(ob, x, z, y)


def blob(name, key, r, at, sub=2, scale=(1, 1, 1), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:  # a little lumpiness, so foliage does not look machined
        v.co *= 1 + random.uniform(-0.06, 0.06)
    ob = to_obj(bm, name, key, smooth)
    x, z, y = at
    return place(ob, x, z, y, scale=scale)


def gable_roof(name, key, w, d, h, at, rot=0.0, overhang=0.35):
    """A pitched roof: a prism along x, its ridge at the top."""
    bm = bmesh.new()
    W, D = w / 2 + overhang, d / 2 + overhang
    t = 0.12
    pts = [(-W, -D, 0), (W, -D, 0), (W, D, 0), (-W, D, 0), (-W, 0, h), (W, 0, h)]
    vs = [bm.verts.new(p) for p in pts]
    bm.faces.new((vs[0], vs[1], vs[5], vs[4]))
    bm.faces.new((vs[3], vs[4], vs[5], vs[2]))
    bm.faces.new((vs[0], vs[4], vs[3]))
    bm.faces.new((vs[1], vs[2], vs[5]))
    bm.faces.new((vs[0], vs[3], vs[2], vs[1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = to_obj(bm, name, key)
    x, z, y = at
    return place(ob, x, z, y, rot)


# ---------------------------------------------------------------- layout helpers

def catmull(points, per=24):
    """A centripetal-ish Catmull-Rom through the points, sampled evenly per segment."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = (Vector((*pts[j], 0)) for j in (i - 1, i, i + 1, i + 2))
        for s in range(per):
            t = s / per
            t2, t3 = t * t, t * t * t
            v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append((v.x, v.y))
    out.append(tuple(points[-1]))
    return out


def resample(line, step=0.25):
    """Even spacing along a polyline, so a parameter t in [0, 1] means distance."""
    out = [line[0]]
    carry = 0.0
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        seg = math.hypot(bx - ax, bz - az)
        d = step - carry
        while d <= seg:
            f = d / seg
            out.append((ax + (bx - ax) * f, az + (bz - az) * f))
            d += step
        carry = seg - (d - step)
    if out[-1] != line[-1]:
        out.append(line[-1])
    return out


def dist_to(line, x, z):
    best = 1e9
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        dx, dz = bx - ax, bz - az
        L = dx * dx + dz * dz
        f = 0 if L == 0 else max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L))
        px, pz = ax + dx * f, az + dz * f
        best = min(best, math.hypot(x - px, z - pz))
    return best


def at_t(line, t):
    i = min(len(line) - 1, max(0, round(t * (len(line) - 1))))
    return line[i], i


def heading(line, i):
    a = line[max(0, i - 2)]
    b = line[min(len(line) - 1, i + 2)]
    return math.atan2(b[1] - a[1], b[0] - a[0])


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def noise(x, z):
    return (math.sin(x * 0.37 + 1.3) * math.cos(z * 0.41 - 0.7) + math.sin(x * 0.11 - z * 0.17) * 0.6) * 0.5


# ---------------------------------------------------------------- the region

layout_path, out_path = sys.argv[1], sys.argv[2]
preview_path = sys.argv[3] if len(sys.argv) > 3 else None
L = json.load(open(layout_path))
W, D = L["size"]
X0, X1, Z0, Z1 = -W / 2, W / 2, -D / 2, D / 2
road = resample(catmull(L["road"]))
river = resample(catmull(L["river"]), 0.5)
pond_at, pond_r = L["pond"]["at"], L["pond"]["r"]
MARKET = road[int(0.23 * len(road)):int(0.43 * len(road))]


def pond_radius(a):
    """The pool's edge is not a circle: its radius changes with the angle around it."""
    return pond_r * (1 + 0.16 * math.sin(3 * a + 1.0) + 0.09 * math.sin(5 * a - 0.4))


def pond_dist(x, z):
    """Distance outside the pool's edge (negative inside)."""
    a = math.atan2(z - pond_at[1], x - pond_at[0])
    return math.hypot(x - pond_at[0], z - pond_at[1]) - pond_radius(a)
RIVER_W = 1.6
BRIDGE = []
OCC = []  # (x, z, radius) kept free of trees


def walk_height(x, z):
    """The ground under the road, or the arch of the bridge."""
    for bx, bz in BRIDGE:
        d = math.hypot(x - bx, z - bz)
        if d < 2.1:
            return 0.05 + math.cos(d / 2.1 * math.pi / 2) * 0.55 + 0.06
    return max(height(x, z), -0.3)


def height(x, z):
    h = noise(x, z) * 0.12
    back = smoothstep(Z0 + 13, Z0 + 2, z)  # hills along the back edge
    h += back * (2.2 + 1.4 * (noise(x * 1.7, z * 1.3) + 0.5))
    dr = dist_to(river, x, z)
    if dr < RIVER_W + 1.2:
        h -= 0.75 * (1 - (dr / (RIVER_W + 1.2)) ** 2)
    dp = pond_dist(x, z) + pond_r
    if dp < pond_r + 1.2:
        h -= 0.75 * (1 - (max(0.0, dp) / (pond_r + 1.2)) ** 2)
    rd = dist_to(road, x, z)
    if rd < 2.0 and dr > RIVER_W + 1.2 and dp > pond_r + 1.2:  # the road is level (but not across the water)
        h *= smoothstep(1.0, 2.0, rd)
    return h


def ground_colour(x, z, h):
    g1, g2 = Vector(hexcol("#a4cc86")[:3]), Vector(hexcol("#87b56e")[:3])
    c = g1.lerp(g2, 0.5 + noise(x * 2.1, z * 1.9))
    dr = min(dist_to(river, x, z), pond_dist(x, z) + RIVER_W)
    if dr < RIVER_W + 1.0:
        c = c.lerp(Vector(hexcol("#efe0b4")[:3]), smoothstep(RIVER_W + 1.0, RIVER_W + 0.3, dr))
    dp = pond_dist(x, z) + pond_r
    if dp < pond_r + 3.0:
        c = c.lerp(Vector(hexcol("#7fae5f")[:3]), 0.55 * smoothstep(pond_r + 3.0, pond_r + 0.8, dp))
    if dist_to(MARKET, x, z) < 1.25 and dr > RIVER_W + 0.6:
        stone = Vector(hexcol("#d3ccbd")[:3]).lerp(Vector(hexcol("#bdb5a5")[:3]), 0.5 + noise(x * 5.3, z * 4.7) * 0.8)
        return c.lerp(stone, smoothstep(1.25, 0.95, dist_to(MARKET, x, z)))
    rd = dist_to(road, x, z)
    if rd < 1.15 and dr > RIVER_W + 0.6:
        c = c.lerp(Vector(hexcol("#f2dfb3")[:3]), smoothstep(1.15, 0.8, rd))
    if h > 1.6:
        c = c.lerp(Vector(hexcol("#78a862")[:3]), 0.4)
    return c


def build_ground():
    step = 0.33
    nx, nz = int(W / step), int(D / step)
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")
    grid = []
    for j in range(nz + 1):
        row = []
        for i in range(nx + 1):
            x, z = X0 + i * W / nx, Z0 + j * D / nz
            row.append(bm.verts.new(B(x, z, height(x, z))))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for loop in f.loops:
                v = loop.vert.co
                c = ground_colour(v.x, -v.y, v.z)
                loop[col] = (c.x, c.y, c.z, 1.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    co = [[v.co.copy() for v in row] for row in grid]  # the bmesh is freed below
    ground = to_obj(bm, "ground", "ground", smooth=True)
    ground.data.color_attributes.active_color = ground.data.color_attributes["Col"]

    # The diorama's sides: earth down to a base.
    bm = bmesh.new()
    base = -2.6
    edges = [[co[0][i] for i in range(nx + 1)], [co[nz][i] for i in range(nx + 1)],
             [co[j][0] for j in range(nz + 1)], [co[j][nx] for j in range(nz + 1)]]
    for side in edges:
        top = [bm.verts.new(v) for v in side]
        bot = [bm.verts.new(Vector((v.co.x, v.co.y, base))) for v in top]
        for k in range(len(top) - 1):
            bm.faces.new((top[k], top[k + 1], bot[k + 1], bot[k]))
    bottom = [bm.verts.new(B(x, z, base)) for x, z in ((X0, Z0), (X1, Z0), (X1, Z1), (X0, Z1))]
    bm.faces.new(bottom)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:  # normals face outwards from the centre
        c = f.calc_center_median()
        if f.normal.dot(Vector((c.x, c.y, 0))) < 0 and abs(f.normal.z) < 0.5:
            f.normal_flip()
    to_obj(bm, "sides", "soil")


def ribbon(name, key, line, width, y):
    bm = bmesh.new()
    left, right = [], []
    for k, (x, z) in enumerate(line):
        a = line[max(0, k - 1)]
        b = line[min(len(line) - 1, k + 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dz) or 1
        px, pz = -dz / n * width / 2, dx / n * width / 2
        left.append(bm.verts.new(B(x + px, z + pz, y)))
        right.append(bm.verts.new(B(x - px, z - pz, y)))
    for k in range(len(line) - 1):
        bm.faces.new((left[k], left[k + 1], right[k + 1], right[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    return to_obj(bm, name, key, smooth=True)


def water():
    inside = [(x, z) for x, z in river if X0 - 1 < x < X1 + 1 and Z0 - 1 < z < Z1 + 1]
    clipped = [(max(X0, min(X1, x)), max(Z0, min(Z1, z))) for x, z in inside]
    ribbon("river", "water", clipped, RIVER_W * 2 + 0.4, -0.3)
    bm = bmesh.new()
    ring = [bm.verts.new(B(math.cos(a) * (pond_radius(a) + 0.3), math.sin(a) * (pond_radius(a) + 0.3), 0))
            for a in (k / 64 * 2 * math.pi for k in range(64))]
    face = bm.faces.new(ring)
    if face.normal.z < 0:
        face.normal_flip()
    place(to_obj(bm, "pond", "water"), pond_at[0], pond_at[1], -0.3)


# ---------------------------------------------------------------- props

def cherry(x, z, s=1.0):
    y = height(x, z)
    cylinder("trunk", "wood_dark", 0.13 * s, 1.5 * s, (x, z, y - 0.1), segs=8)
    for k in range(4):
        a = k * 1.7 + random.random()
        r = (0.75 + random.random() * 0.25) * s
        blob("blossom", "cherry" if k % 2 else "cherry_deep", r,
             (x + math.cos(a) * 0.45 * s, z + math.sin(a) * 0.45 * s, y + 1.6 * s + random.random() * 0.4 * s))


def pine(x, z, s=1.0):
    y = height(x, z)
    cylinder("trunk", "wood_dark", 0.12 * s, 0.8 * s, (x, z, y - 0.1), segs=8)
    for k, (r, h) in enumerate(((0.9, 1.3), (0.7, 1.1), (0.45, 0.9))):
        cylinder("pine", "pine", r * s, h * s, (x, z, y + (0.55 + k * 0.6) * s), segs=10, r2=0.0)


def bush(x, z, s=1.0):
    blob("bush", "leaf", 0.45 * s, (x, z, height(x, z) + 0.2 * s), scale=(1.2, 1.0, 0.8))


def rock(x, z, s=1.0):
    blob("rock", "stone", 0.35 * s, (x, z, height(x, z) + 0.1 * s), sub=1, scale=(1.3, 1.0, 0.7), smooth=False)


def house(x, z, rot=0.0, w=2.4, d=1.8, h=1.5, roof="roof_slate", thatched=False):
    y = height(x, z)
    box("plinth", "stone", (w + 0.2, d + 0.2, 0.25), (x, z, y + 0.05), rot)
    box("walls", "wall", (w, d, h), (x, z, y + 0.15 + h / 2), rot, bevel=0.04)
    gable_roof("roof", "thatch" if thatched else roof, w, d, 0.9 if thatched else 0.75, (x, z, y + 0.15 + h), rot,
               overhang=0.45 if thatched else 0.35)
    # a door on the front (the side towards the viewer before turning)
    fx, fz = x + (d / 2 + 0.01) * math.sin(rot), z + (d / 2 + 0.01) * math.cos(rot)
    box("door", "wood_dark", (0.55, 0.05, 0.95), (fx, fz, y + 0.15 + 0.48), rot)


def stall(x, z, rot=0.0, awning="awning_red", goods=("fruit_red", "fruit_orange")):
    y = height(x, z)
    for dx in (-0.8, 0.8):
        for dz in (-0.5, 0.5):
            cylinder("post", "wood", 0.06, 1.8, (x + dx, z + dz, y), segs=6, smooth=False)
    box("counter", "wood", (1.8, 0.9, 0.7), (x, z + 0.1, y + 0.35), bevel=0.03)
    box("awning", awning, (2.0, 1.3, 0.08), (x, z, y + 1.85), bevel=0.02)
    for k in range(5):
        blob("fruit", goods[k % len(goods)], 0.13, (x - 0.6 + k * 0.3, z + 0.3, y + 0.82), sub=1)


def torii(x, z, rot=0.0, s=1.0):
    y = height(x, z)
    c, sn = math.cos(rot), math.sin(rot)
    for side in (-1, 1):
        cylinder("pillar", "torii", 0.12 * s, 2.4 * s, (x + c * side * 0.9 * s, z + sn * side * 0.9 * s, y), segs=10)
    box("nuki", "torii", (2.2 * s, 0.14 * s, 0.14 * s), (x, z, y + 1.85 * s), -rot)
    box("kasagi", "black", (2.7 * s, 0.22 * s, 0.16 * s), (x, z, y + 2.45 * s), -rot, bevel=0.03)
    box("kasagi_red", "torii", (2.5 * s, 0.2 * s, 0.14 * s), (x, z, y + 2.3 * s), -rot)


def lantern_line(a, b, n=6, h=2.2):
    (ax, az), (bx, bz) = a, b
    ya, yb = height(ax, az), height(bx, bz)
    cylinder("pole", "wood_dark", 0.06, h + 0.2, (ax, az, ya), segs=6, smooth=False)
    cylinder("pole", "wood_dark", 0.06, h + 0.2, (bx, bz, yb), segs=6, smooth=False)
    for k in range(n):
        f = (k + 0.5) / n
        sag = math.sin(f * math.pi) * 0.35
        blob("lantern", "lantern", 0.16, (ax + (bx - ax) * f, az + (bz - az) * f, ya + h - sag), sub=2, scale=(1, 1, 1.25))


def yagura(x, z):
    y = height(x, z)
    for dx in (-0.9, 0.9):
        for dz in (-0.9, 0.9):
            cylinder("leg", "wood", 0.09, 2.6, (x + dx, z + dz, y), segs=6, smooth=False)
    box("stage", "wood", (2.2, 2.2, 0.2), (x, z, y + 1.4), bevel=0.03)
    box("skirt", "awning_red", (2.25, 2.25, 0.45), (x, z, y + 1.15))
    gable_roof("roof", "roof_red", 2.0, 2.0, 0.8, (x, z, y + 2.6))
    for k in range(4):  # lanterns hanging from the stage
        a = k * math.pi / 2 + math.pi / 4
        blob("lantern", "lantern", 0.17, (x + math.cos(a) * 1.25, z + math.sin(a) * 1.25, y + 1.6), scale=(1, 1, 1.25))


def checkpoint_gate(x, z, h):
    """A wooden checkpoint across the road; h is the road's heading on the map."""
    y = height(x, z)
    px, pz = math.cos(h + math.pi / 2), math.sin(h + math.pi / 2)  # across the road
    for side in (-1, 1):
        box("gatepost", "wood_dark", (0.35, 0.35, 3.2), (x + px * side * 1.4, z + pz * side * 1.4, y + 1.6), -h)
    box("beam", "wood_dark", (0.4, 3.6, 0.3), (x, z, y + 2.9), -h)
    gable_roof("gate_roof", "roof_slate", 3.8, 0.9, 0.55, (x, z, y + 3.1), -h - math.pi / 2, overhang=0.3)
    for side in (-1, 1):  # fences either side
        for k in range(1, 6):
            fx, fz = x + px * side * (1.4 + k * 0.7), z + pz * side * (1.4 + k * 0.7)
            box("fence", "wood", (0.12, 0.12, 1.1), (fx, fz, height(fx, fz) + 0.55), -h)
        mx, mz = x + px * side * 3.5, z + pz * side * 3.5
        box("rail", "wood", (0.08, 3.6, 0.1), (mx, mz, height(mx, mz) + 0.85), -h)


# ---------------------------------------------------------------- Japanese buildings and things
#
# Buildings take a turn `th` (Blender's, about the vertical) and are built in their own frame: lx along the front,
# lf towards the front. local() turns that into a map point.

def local(x, z, th, lx, lf):
    return x + lx * math.cos(th) + lf * math.sin(th), z - lx * math.sin(th) + lf * math.cos(th)


def facing(nx, nz):
    """The turn that makes a building's front face the map direction (nx, nz)."""
    return math.atan2(nx, nz)


def hip_roof(name, key, w, d, h, at, th, overhang=0.35, bottom=True):
    """A four-sided (hipped) roof: the ridge runs along the front."""
    bm = bmesh.new()
    W, D = w / 2 + overhang, d / 2 + overhang
    rw = max(0.05, W - D * 0.9)
    v = [bm.verts.new(p) for p in ((-W, -D, 0), (W, -D, 0), (W, D, 0), (-W, D, 0), (-rw, 0, h), (rw, 0, h))]
    bm.faces.new((v[0], v[1], v[5], v[4]))
    bm.faces.new((v[2], v[3], v[4], v[5]))
    bm.faces.new((v[3], v[0], v[4]))
    bm.faces.new((v[1], v[2], v[5]))
    if bottom:
        bm.faces.new((v[0], v[3], v[2], v[1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = to_obj(bm, name, key)
    x, z, y = at
    return place(ob, x, z, y, th)


def rod(name, key, r, length, start, toward, elevation, segs=8):
    """A thin pole from `start` (x, z, y) leaning towards a map direction (in radians) at an elevation."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r * 0.7, depth=length)
    bmesh.ops.translate(bm, vec=Vector((0, 0, length / 2)), verts=bm.verts)
    ob = to_obj(bm, name, key, smooth=True)
    x, z, y = start
    ob.location = B(x, z, y)
    ob.rotation_euler = (math.pi / 2 - elevation, 0, math.pi / 2 - toward)
    return ob


def chochin_red(x, z, y, s=1.0):
    blob("chochin", "chochin", 0.14 * s, (x, z, y), scale=(1, 1, 1.35))
    cylinder("chochin_cap", "timber", 0.07 * s, 0.05 * s, (x, z, y + 0.17 * s), segs=8)
    cylinder("chochin_cap", "timber", 0.07 * s, 0.05 * s, (x, z, y - 0.22 * s), segs=8)


def machiya(x, z, th, w=2.6, d=2.2, shop=True):
    """A town house: a latticed wooden front, a plaster upper floor and a tiled roof."""
    y = height(x, z)
    box("plinth", "stone_dark", (w + 0.1, d + 0.1, 0.18), (x, z, y + 0.04), th)
    box("ground_floor", "timber", (w, d, 1.35), (x, z, y + 0.12 + 0.675), th, bevel=0.02)
    # the lattice (koshi) across the front, open in the middle for the door
    n = int((w - 0.3) / 0.13)
    for k in range(n + 1):
        lx = -w / 2 + 0.15 + k * (w - 0.3) / n
        if abs(lx) < 0.5:
            continue
        fx, fz = local(x, z, th, lx, d / 2 + 0.03)
        box("koshi", "lattice", (0.045, 0.05, 1.0), (fx, fz, y + 0.2 + 0.5), th)
    fx, fz = local(x, z, th, 0, d / 2 + 0.01)
    box("door", "black", (0.85, 0.04, 1.1), (fx, fz, y + 0.15 + 0.55), th)
    if shop:  # a noren of three indigo strips
        for k in (-1, 0, 1):
            fx, fz = local(x, z, th, k * 0.27, d / 2 + 0.07)
            box("noren", "indigo", (0.25, 0.02, 0.5), (fx, fz, y + 1.0), th)
        for k in (-1, 1):  # red lanterns by the door
            fx, fz = local(x, z, th, k * 0.75, d / 2 + 0.3)
            chochin_red(fx, fz, y + 1.22, 1.45)
    # the eave between the floors
    fx, fz = local(x, z, th, 0, d / 2 + 0.25)
    box("hisashi", "tile", (w + 0.3, 0.8, 0.08), (fx, fz, y + 1.55), th, tilt=0.42)
    # the plaster upper floor with slatted windows (mushiko mado)
    fx, fz = local(x, z, th, 0, -0.15)
    box("upper", "plaster", (w, d - 0.3, 0.85), (fx, fz, y + 1.5 + 0.425), th, bevel=0.02)
    for k in (-1, 0, 1):
        fx, fz = local(x, z, th, k * 0.7, (d - 0.3) / 2 - 0.15 + 0.02)
        box("mado", "timber", (0.45, 0.04, 0.22), (fx, fz, y + 1.95), th)
    fx, fz = local(x, z, th, 0, -0.15)
    gable_roof("roof", "tile", w, d - 0.3, 0.75, (fx, fz, y + 2.35), th, overhang=0.32)
    box("ridge", "tile_ridge", (w + 0.55, 0.13, 0.1), (fx, fz, y + 3.1), th)
    if shop:  # a hanging sign beside the door
        fx, fz = local(x, z, th, -w / 2 + 0.25, d / 2 + 0.35)
        box("kanban", "kanban", (0.32, 0.06, 0.95), (fx, fz, y + 0.9), th)
        box("kanban_top", "timber", (0.38, 0.08, 0.08), (fx, fz, y + 1.42), th)


def minka(x, z, th, w=3.2, d=2.4):
    """A thatched farmhouse with a deep hipped roof and a veranda."""
    y = height(x, z)
    box("plinth", "stone_dark", (w + 0.2, d + 0.2, 0.25), (x, z, y + 0.05), th)
    box("walls", "plaster", (w, d, 1.25), (x, z, y + 0.15 + 0.625), th, bevel=0.02)
    for cx in (-1, 1):
        for cf in (-1, 1):
            px, pz = local(x, z, th, cx * w / 2, cf * d / 2)
            box("post", "timber", (0.14, 0.14, 1.3), (px, pz, y + 0.8), th)
    box("beam", "timber", (w + 0.06, d + 0.06, 0.12), (x, z, y + 1.32), th)
    for k in (-1, 0, 1):  # shoji panels on the front
        fx, fz = local(x, z, th, k * 0.8, d / 2 + 0.02)
        box("shoji", "shoji", (0.7, 0.03, 0.85), (fx, fz, y + 0.75), th)
        box("shoji_bar", "timber", (0.04, 0.04, 0.85), (fx, fz + 0.0, y + 0.75), th)
    fx, fz = local(x, z, th, 0, d / 2 + 0.35)
    box("engawa", "wood", (w, 0.55, 0.1), (fx, fz, y + 0.38), th)
    box("eave_edge", "thatch_dark", (w + 0.85, d + 0.85, 0.22), (x, z, y + 1.42), th, bevel=0.06)
    hip_roof("thatch", "thatch", w, d, 1.7, (x, z, y + 1.52), th, overhang=0.4)
    fx, fz = local(x, z, th, 0, 0)
    box("ridge", "timber", (max(0.4, w + 0.8 - (d + 0.8) * 0.9) + 0.3, 0.3, 0.2), (fx, fz, y + 1.52 + 1.7), th, bevel=0.05)


def hokora(x, z, th):
    """A wayside shrine: a little wooden house on a stone base, with a copper roof."""
    y = height(x, z)
    box("base", "stone", (0.95, 0.95, 0.45), (x, z, y + 0.2), th, bevel=0.04)
    box("body", "wood", (0.6, 0.55, 0.55), (x, z, y + 0.7), th, bevel=0.02)
    fx, fz = local(x, z, th, 0, 0.29)
    box("doors", "timber", (0.4, 0.03, 0.4), (fx, fz, y + 0.7), th)
    gable_roof("roof", "copper", 0.6, 0.55, 0.32, (x, z, y + 0.97), th, overhang=0.16)
    fx, fz = local(x, z, th, 0, 0.6)
    box("offering", "stone", (0.4, 0.25, 0.12), (fx, fz, y + 0.5), th)
    blob("cucumber", "cucumber", 0.06, (fx, fz, y + 0.6), sub=1, scale=(2.2, 0.8, 0.8))


def kappa_statue(x, z):
    y = height(x, z)
    box("pedestal", "moss_stone", (0.45, 0.45, 0.3), (x, z, y + 0.15), bevel=0.04)
    blob("statue_body", "kappa_stone", 0.2, (x, z, y + 0.48), scale=(1, 1, 1.1))
    blob("statue_head", "kappa_stone", 0.17, (x, z, y + 0.78))
    cylinder("statue_dish", "stone", 0.12, 0.03, (x, z, y + 0.93), segs=12)


def toro(x, z, s=1.0):
    """A stone lantern."""
    y = height(x, z)
    cylinder("toro_base", "stone_dark", 0.22 * s, 0.14 * s, (x, z, y), segs=6, smooth=False)
    cylinder("toro_post", "stone", 0.08 * s, 0.55 * s, (x, z, y + 0.14 * s), segs=8)
    box("toro_table", "stone", (0.36 * s, 0.36 * s, 0.08 * s), (x, z, y + 0.73 * s))
    box("toro_light", "toro_light", (0.2 * s, 0.2 * s, 0.2 * s), (x, z, y + 0.87 * s))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        cylinder("toro_pillar", "stone", 0.025 * s, 0.22 * s, (x + math.cos(a) * 0.12 * s, z + math.sin(a) * 0.12 * s, y + 0.77 * s), segs=5, smooth=False)
    cylinder("toro_roof", "stone", 0.32 * s, 0.2 * s, (x, z, y + 0.99 * s), segs=6, r2=0.04, smooth=False)
    blob("toro_tip", "stone", 0.06 * s, (x, z, y + 1.22 * s), sub=1)


def bamboo_grove(x, z, n=10, spread=1.4):
    for _ in range(n):
        bx, bz = x + random.uniform(-spread, spread), z + random.uniform(-spread, spread)
        h = random.uniform(3.2, 4.8)
        cylinder("bamboo", "bamboo", 0.05, h, (bx, bz, height(bx, bz) - 0.05), segs=6)
        for k in range(3):
            blob("bamboo_leaves", "bamboo_leaf", random.uniform(0.3, 0.45),
                 (bx + random.uniform(-0.35, 0.35), bz + random.uniform(-0.35, 0.35), height(bx, bz) + h - 0.3 - k * 0.55),
                 sub=1, scale=(1.4, 1.4, 0.55))


def maple(x, z, s=1.0):
    y = height(x, z)
    cylinder("trunk", "wood_dark", 0.1 * s, 1.3 * s, (x, z, y - 0.1), segs=8)
    for k in range(5):
        a = k * 1.3 + random.random()
        blob("maple", "maple", (0.55 + random.random() * 0.2) * s,
             (x + math.cos(a) * 0.55 * s, z + math.sin(a) * 0.55 * s, y + 1.35 * s + random.random() * 0.35 * s), scale=(1.2, 1.2, 0.7))


def iris_clump(x, z):
    y = height(x, z)
    for _ in range(5):
        ix, iz = x + random.uniform(-0.25, 0.25), z + random.uniform(-0.25, 0.25)
        h = random.uniform(0.45, 0.7)
        cylinder("iris_stem", "reed", 0.02, h, (ix, iz, y - 0.05), segs=4, smooth=False)
        blob("iris", "iris", 0.07, (ix, iz, y + h - 0.02), sub=1, scale=(1, 1, 0.8))


def mossy_rock(x, z, s=1.0, y=None):
    y = height(x, z) if y is None else y
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.32 * s)
    for v in bm.verts:  # each stone its own shape
        v.co.x *= random.uniform(0.8, 1.35)
        v.co.y *= random.uniform(0.8, 1.25)
        v.co.z *= random.uniform(0.45, 0.8)
    place(to_obj(bm, "rock", random.choice(("moss_stone", "stone", "stone_dark"))), x, z, y + 0.06 * s,
          rot=random.uniform(0, math.pi))
    if random.random() < 0.55:
        blob("moss", "moss", 0.2 * s, (x + random.uniform(-0.08, 0.08), z + random.uniform(-0.08, 0.08), y + 0.16 * s),
             sub=1, scale=(1.3, 1.1, 0.3))


def tawara_stack(x, z, th):
    y = height(x, z)
    for k, (lx, ly) in enumerate(((-0.24, 0.0), (0.24, 0.0), (0.0, 0.36))):
        px, pz = local(x, z, th, lx, 0)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.2, radius2=0.2, depth=0.6)
        ob = to_obj(bm, "tawara", "straw", smooth=True)
        place(ob, px, pz, y + 0.2 + ly, th, tilt=0)
        ob.rotation_euler = (0, math.pi / 2, th)


def taru(x, z):
    y = height(x, z)
    cylinder("taru", "wood", 0.24, 0.5, (x, z, y), segs=14)
    for hh in (0.1, 0.4):
        cylinder("taru_hoop", "timber", 0.25, 0.04, (x, z, y + hh), segs=14)


def engidai(x, z, th):
    """A low bench of baskets of vegetables in front of a shop."""
    y = height(x, z)
    box("engidai", "wood", (1.5, 0.55, 0.42), (x, z, y + 0.21), th, bevel=0.02)
    goods = (("daikon", (2.6, 0.7, 0.7)), ("carrot", (2.0, 0.8, 0.8)), ("cabbage", (1, 1, 0.85)))
    for k, (key, sc) in enumerate(goods):
        px, pz = local(x, z, th, -0.45 + k * 0.45, 0)
        cylinder("basket", "straw", 0.19, 0.12, (px, pz, y + 0.42), segs=12)
        for j in range(3):
            blob(key, key, 0.08, (px + random.uniform(-0.06, 0.06), pz + random.uniform(-0.06, 0.06), y + 0.58 + j * 0.03), sub=1, scale=sc)


def nodate(x, z, th):
    """A tea house's red parasol over a bench covered in red felt."""
    y = height(x, z)
    box("bench", "wood", (1.4, 0.5, 0.42), (x, z, y + 0.21), th)
    box("felt", "felt", (1.42, 0.52, 0.05), (x, z, y + 0.44), th)
    px, pz = local(x, z, th, 0.75, 0)
    cylinder("parasol_pole", "bamboo", 0.035, 2.0, (px, pz, y), segs=6)
    cylinder("parasol", "parasol", 1.05, 0.38, (px, pz, y + 1.82), segs=18, r2=0.06)


def well(x, z):
    y = height(x, z)
    cylinder("well", "stone", 0.45, 0.55, (x, z, y), segs=14)
    cylinder("well_water", "water", 0.36, 0.56, (x, z, y), segs=14)
    for k in (-1, 1):
        box("well_post", "timber", (0.08, 0.08, 1.35), (x + k * 0.45, z, y + 0.67))
    box("well_beam", "timber", (1.05, 0.08, 0.08), (x, z, y + 1.32))
    gable_roof("well_roof", "tile", 1.0, 0.7, 0.3, (x, z, y + 1.36), 0.0, overhang=0.12)
    cylinder("bucket", "wood", 0.12, 0.18, (x + 0.25, z + 0.5, y), segs=10)


def shigaraki_tanuki(x, z, th, s=1.0):
    """The lucky clay tanuki in front of a shop, with its straw hat and sake bottle."""
    y = height(x, z)
    blob("belly", "tanuki_clay", 0.3 * s, (x, z, y + 0.3 * s), scale=(1, 1, 1.05))
    fx, fz = local(x, z, th, 0, 0.14 * s)
    blob("belly_front", "tanuki_belly", 0.22 * s, (fx, fz, y + 0.28 * s), scale=(1, 0.6, 1))
    blob("head", "tanuki_clay", 0.2 * s, (x, z, y + 0.72 * s))
    cylinder("hat", "straw", 0.3 * s, 0.1 * s, (x, z, y + 0.84 * s), segs=14, r2=0.12 * s)
    px, pz = local(x, z, th, 0.32 * s, 0.05)
    cylinder("bottle", "kanban", 0.08 * s, 0.25 * s, (px, pz, y + 0.18 * s), segs=8, r2=0.05 * s)


def bridge(x, z, rot):
    y = 0.0
    n = 9
    for k in range(n):
        f = k / (n - 1)
        off = (f - 0.5) * 4.2
        lift = math.sin(f * math.pi) * 0.55
        px, pz = x + math.cos(rot) * off, z + math.sin(rot) * off
        box("plank", "wood", (0.52, 1.7, 0.12), (px, pz, y + 0.05 + lift), -rot, bevel=0.02)
    for side in (-1, 1):
        for k in range(5):
            f = k / 4
            off = (f - 0.5) * 4.0
            lift = math.sin(f * math.pi) * 0.55
            px = x + math.cos(rot) * off - math.sin(rot) * side * 0.85
            pz = z + math.sin(rot) * off + math.cos(rot) * side * 0.85
            cylinder("rail_post", "torii", 0.06, 0.6, (px, pz, y + lift), segs=6, smooth=False)


# ---------------------------------------------------------------- dress the towns

def dress():
    towns = {t["id"]: t for t in L["towns"]}

    # Kappa-buchi: a still pool ringed with mossy stones, a wayside shrine with a little torii and a stone
    # kappa, stone lanterns, irises and lily pads, the cucumber on a fishing line, bamboo and farmhouses.
    px, pz = pond_at
    for k in range(22):
        a = k / 22 * 2 * math.pi + random.uniform(-0.1, 0.1)
        if 1.0 < a < 2.2 or random.random() < 0.25:  # leave the front open, towards the viewer, and some gaps
            continue
        rr = pond_radius(a) + random.uniform(0.1, 0.45)
        mossy_rock(px + math.cos(a) * rr, pz + math.sin(a) * rr, random.uniform(0.55, 1.2), y=-0.2)
    for k in range(8):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.3, pond_r * 0.75)
        bm = bmesh.new()
        rad = random.uniform(0.18, 0.28)
        notch = random.uniform(0, 2 * math.pi)  # a lily pad has a notch
        ring = [bm.verts.new((math.cos(notch + 0.35 + k / 10 * 5.6) * rad, math.sin(notch + 0.35 + k / 10 * 5.6) * rad, 0))
                for k in range(11)]
        centre = bm.verts.new((0, 0, 0))
        for k in range(10):
            bm.faces.new((centre, ring[k], ring[k + 1]))  # counter-clockwise seen from above: facing up
        place(to_obj(bm, "lily", "lily"), px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.27)
    for a in (0.6, 3.6):
        blob("lotus", "lotus", 0.11, (px + math.cos(a) * 1.1, pz + math.sin(a) * 1.1, -0.18), sub=1, scale=(1, 1, 0.7))
    for k in range(4):  # stepping stones across the near shallows
        f = k / 3
        sx, sz = px - 2.3 + f * 1.5, pz + 1.0 + f * 1.3
        blob("step", "stone", 0.28, (sx, sz, -0.24), sub=1, scale=(1.3, 1.1, 0.35), smooth=False)
    hx, hz = px - 3.2, pz - 2.1
    th = facing(px - hx, pz - hz)
    hokora(hx, hz, th)
    tx, tz = local(hx, hz, th, 0, 1.0)
    torii(tx, tz, math.atan2(pz - hz, px - hx) + math.pi / 2, s=0.5)
    kx, kz = local(hx, hz, th, 0.95, 0.35)
    kappa_statue(kx, kz)
    toro(px + 2.9, pz - 1.7)
    toro(px - 3.4, pz + 1.3)
    OCC.extend([(hx, hz, 1.2), (px + 2.9, pz - 1.7, 0.6), (px - 3.4, pz + 1.3, 0.6)])
    # the cucumber on a fishing line, to lure the kappa
    fx, fz = px + 2.7, pz + 0.8
    toward = math.atan2(pz - fz, px - fx)
    L_rod, elev = 2.9, 0.5
    rod("fishing_rod", "bamboo", 0.035, L_rod, (fx, fz, 0.0), toward, elev)
    tipx, tipz = fx + math.cos(toward) * math.cos(elev) * L_rod, fz + math.sin(toward) * math.cos(elev) * L_rod
    tiph = math.sin(elev) * L_rod
    cylinder("line", "black", 0.008, tiph - 0.05, (tipx, tipz, 0.05), segs=4, smooth=False)
    blob("cucumber", "cucumber", 0.08, (tipx, tipz, 0.05), sub=1, scale=(0.9, 0.9, 2.4))
    cylinder("rod_stand", "timber", 0.05, 0.4, (fx, fz, -0.05), segs=6, smooth=False)
    for a in (0.2, 1.2, 2.6, 4.0, 5.2):
        iris_clump(px + math.cos(a) * (pond_r + 0.75), pz + math.sin(a) * (pond_r + 0.75))
    for k in range(10):
        a = random.uniform(0, 2 * math.pi)
        rr = pond_r + random.uniform(-0.1, 0.25)
        cylinder("reed", "reed", 0.025, random.uniform(0.5, 0.9), (px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.28), segs=5, smooth=False)
    minka(px + 5.2, pz + 1.8, facing(-0.4, 1.0))
    minka(px - 6.0, pz + 5.4, facing(0.3, 1.0), w=2.8, d=2.2)
    OCC.extend([(px + 5.2, pz + 1.8, 2.6), (px - 6.0, pz + 5.4, 2.4)])
    bamboo_grove(px - 8.5, pz + 1.0, n=12, spread=1.3)
    bamboo_grove(px + 7.5, pz + 6.0, n=9, spread=1.1)
    maple(px + 1.2, pz - 3.6, 1.1)
    maple(px - 1.6, pz + 4.4, 0.9)
    OCC.extend([(px - 8.5, pz + 1.0, 1.8), (px + 7.5, pz + 6.0, 1.6), (px + 1.2, pz - 3.6, 1.2), (px - 1.6, pz + 4.4, 1.2)])

    # Tanuki's Market: an old market street. Town houses face each other across the stone-paved road, with
    # noren, red lanterns and signs; vegetables, rice bales and barrels out front; a tea house's red parasol
    # and a well in a little square; and the clay tanuki at Tanuki's own shop.
    houses = []
    for k, t in enumerate((0.25, 0.29, 0.33, 0.37, 0.41)):
        (rx, rz), i = at_t(road, t)
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            bx, bz = rx + nx * side * 2.75, rz + nz * side * 2.75
            if dist_to(river, bx, bz) < RIVER_W + 2.6:
                continue
            if any(math.hypot(bx - hx2, bz - hz2) < 3.7 for hx2, hz2 in houses):
                continue
            houses.append((bx, bz))
            th = facing(-nx * side, -nz * side)
            if t == 0.37 and side == -1:  # the tea house square instead of a house
                nodate(*local(bx, bz, th, -0.4, 0.6), th)
                well(*local(bx, bz, th, 0.9, -0.6))
                OCC.append((bx, bz, 1.8))
                continue
            machiya(bx, bz, th)
            OCC.append((bx, bz, 2.0))
            gx, gz = local(bx, bz, th, 0.95, 1.55)
            if t == 0.33 and side == 1:  # Tanuki's shop
                shigaraki_tanuki(*local(bx, bz, th, -0.95, 1.5), th, 1.1)
                engidai(gx, gz, th)
            elif (k + (side > 0)) % 3 == 0:
                tawara_stack(gx, gz, th)
            elif (k + (side > 0)) % 3 == 1:
                engidai(gx, gz, th)
            else:
                taru(gx, gz)
                taru(*local(bx, bz, th, 1.0, 1.85))

    # Inari Shrine: a row of torii up the road and a shrine.
    for t in (0.47, 0.51, 0.55):
        (x, z), i = at_t(road, t)
        torii(x, z, heading(road, i) + math.pi / 2)
    sx, sz = 6.5, -10.5
    box("shrine_base", "stone", (4.0, 3.0, 0.4), (sx, sz, height(sx, sz) + 0.1), bevel=0.05)
    box("shrine", "wall", (3.0, 2.2, 1.6), (sx, sz, height(sx, sz) + 1.1), bevel=0.04)
    gable_roof("shrine_roof", "roof_red", 3.0, 2.2, 1.0, (sx, sz, height(sx, sz) + 1.9), overhang=0.6)
    for side in (-1, 1):  # fox statues
        fx, fz = sx + side * 1.6, sz + 2.2
        box("pedestal", "stone", (0.5, 0.5, 0.5), (fx, fz, height(fx, fz) + 0.25))
        cylinder("fox", "cloth", 0.2, 0.55, (fx, fz, height(fx, fz) + 0.5), segs=10, r2=0.12)
        blob("fox_head", "cloth", 0.17, (fx, fz, height(fx, fz) + 1.12))

    # Night Festival: lantern lines over the road, game stalls and the dance tower.
    for a, b in (((14.0, -1.5), (16.5, 3.2)), ((17.5, -0.8), (20.0, 3.6))):
        lantern_line(a, b)
    stall(15.0, 4.6, 0.0, "awning_red", ("lantern",))
    stall(19.5, 5.0, 0.0, "awning_blue", ("fruit_orange",))
    yagura(18.0, -4.2)

    # The gate at the end of the road.
    (gx, gz), i = at_t(road, 0.985)
    checkpoint_gate(gx, gz, heading(road, i))

    # Where the road crosses the river: a little arched bridge.
    best = (1e9, None)
    for k, (x, z) in enumerate(road):
        d = dist_to(river, x, z)
        if d < best[0]:
            best = (d, k)
    if best[0] < 1.0:
        x, z = road[best[1]]
        bridge(x, z, heading(road, best[1]))
        BRIDGE.append((x, z))

    # Trees, bushes and rocks, kept off the road, the river and the towns.
    def clear(x, z, r):
        if dist_to(road, x, z) < 1.6 + r or dist_to(river, x, z) < RIVER_W + 1.0 + r:
            return False
        if math.hypot(x - px, z - pz) < pond_r + 1.0 + r:
            return False
        for t in towns.values():
            if math.hypot(x - t["at"][0], z - t["at"][1]) < 3.2:
                return False
        for ox, oz, orr in OCC:
            if math.hypot(x - ox, z - oz) < orr + r:
                return False
        return True

    placed = 0
    tries = 0
    while placed < 70 and tries < 3000:
        tries += 1
        x, z = random.uniform(X0 + 1, X1 - 1), random.uniform(Z0 + 1, Z1 - 1)
        if not clear(x, z, 0.8):
            continue
        back = z < Z0 + 9
        r = random.random()
        if back and r < 0.55:
            pine(x, z, random.uniform(0.9, 1.4))
        elif r < 0.55:
            cherry(x, z, random.uniform(0.8, 1.15))
        elif r < 0.8:
            bush(x, z, random.uniform(0.8, 1.3))
        else:
            rock(x, z, random.uniform(0.7, 1.2))
        placed += 1


# ---------------------------------------------------------------- build, join, export

build_ground()
water()
dress()

# One mesh per material keeps the web scene cheap. Joining gives every part the ground's colour
# attribute, so the others get it first, in white (their own colour then shows unchanged).
bpy.ops.object.select_all(action="DESELECT")
static = [o for o in COLL.objects if o.type == "MESH"]
for o in static:
    if "Col" not in o.data.color_attributes:
        a = o.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        for d in a.data:
            d.color = (1.0, 1.0, 1.0, 1.0)
for o in static:
    o.select_set(True)
bpy.context.view_layer.objects.active = static[0]
bpy.ops.object.join()
world = bpy.context.view_layer.objects.active
world.name = "region"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True, export_vertex_color="MATERIAL",
                          export_yup=True, export_cameras=False, export_lights=False)

# The road, for the app: map coordinates with the ground height.
path_out = out_path.rsplit(".", 1)[0] + "-path.json"
json.dump({
    "road": [[round(x, 3), round(walk_height(x, z), 3), round(z, 3)] for x, z in road],
    "towns": L["towns"],
    "places": L["places"],
    "size": L["size"],
}, open(path_out, "w"))
print("wrote", out_path, path_out, "triangles:", sum(len(p.vertices) - 2 for p in world.data.polygons))

if preview_path:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.device = "CPU"
    try:
        scene.cycles.use_denoising = True
    except Exception:
        pass
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.world = bpy.data.worlds.new("sky") if scene.world is None else scene.world
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = hexcol("#dff1ff")
    bg.inputs["Strength"].default_value = 0.9
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.2
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), math.radians(12), math.radians(-35))
    COLL.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 38
    COLL.objects.link(cam)
    # Optional: where to look (map x, z) and how far back, as "x,z,distance".
    look = [float(v) for v in (sys.argv[4] if len(sys.argv) > 4 else "-4,-1,30").split(",")]
    cam.location = B(look[0] - 2, look[1] + look[2], look[2] * 0.85)
    target = B(look[0], look[1], 0)
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.filepath = preview_path
    bpy.ops.render.render(write_still=True)
    print("preview", preview_path)
