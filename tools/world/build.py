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


def place(ob, x, z, y=0.0, rot=0.0, scale=(1, 1, 1)):
    ob.location = B(x, z, y)
    ob.rotation_euler = (0, 0, rot)
    ob.scale = scale
    return ob


def box(name, key, size, at, rot=0.0, smooth=False, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=bevel, segments=2, affect="EDGES")
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    ob = to_obj(bm, name, key, smooth)
    x, z, y = at
    return place(ob, x, z, y, rot)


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
RIVER_W = 1.6
BRIDGE = []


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
    dp = math.hypot(x - pond_at[0], z - pond_at[1])
    if dp < pond_r + 1.2:
        h -= 0.75 * (1 - (dp / (pond_r + 1.2)) ** 2)
    rd = dist_to(road, x, z)
    if rd < 2.0 and dr > RIVER_W + 1.2 and dp > pond_r + 1.2:  # the road is level (but not across the water)
        h *= smoothstep(1.0, 2.0, rd)
    return h


def ground_colour(x, z, h):
    g1, g2 = Vector(hexcol("#a9db90")[:3]), Vector(hexcol("#86c673")[:3])
    c = g1.lerp(g2, 0.5 + noise(x * 2.1, z * 1.9))
    dr = min(dist_to(river, x, z), math.hypot(x - pond_at[0], z - pond_at[1]) - pond_r + RIVER_W)
    if dr < RIVER_W + 1.0:
        c = c.lerp(Vector(hexcol("#efe0b4")[:3]), smoothstep(RIVER_W + 1.0, RIVER_W + 0.3, dr))
    rd = dist_to(road, x, z)
    if rd < 1.15 and dr > RIVER_W + 0.6:
        c = c.lerp(Vector(hexcol("#f2dfb3")[:3]), smoothstep(1.15, 0.8, rd))
    if h > 1.6:
        c = c.lerp(Vector(hexcol("#7cbb6a")[:3]), 0.4)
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
    bmesh.ops.create_circle(bm, cap_ends=True, segments=40, radius=pond_r + 0.25)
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

    # Kappa's Pond: a jetty, reeds and two thatched huts.
    px, pz = pond_at
    box("jetty", "wood", (0.9, 2.6, 0.12), (px + 0.2, pz - pond_r + 0.6, 0.02), 0.25)
    for k in range(14):
        a = random.uniform(0, 2 * math.pi)
        r = pond_r + random.uniform(0.0, 0.5)
        cylinder("reed", "reed", 0.03, random.uniform(0.5, 0.9), (px + math.cos(a) * r, pz + math.sin(a) * r, -0.25), segs=5, smooth=False)
    house(px - 4.2, pz - 1.5, 0.2, w=2.0, d=1.6, h=1.2, thatched=True)
    house(px + 3.8, pz + 1.2, -0.3, w=1.8, d=1.5, h=1.1, thatched=True)

    # Tanuki's Market: three stalls along the road and a shop.
    for k, (dx, aw, goods) in enumerate(((-3.0, "awning_green", ("fruit_green", "fruit_orange")),
                                         (0.0, "awning_red", ("fruit_red", "fruit_orange")),
                                         (3.0, "awning_blue", ("fruit_orange", "fruit_green")))):
        stall(-7 + dx, -4.6 + k * -0.4, 0.0, aw, goods)
    house(-4.0, 1.8, 0.1, w=2.8, d=2.0, h=1.6, roof="roof_red")
    house(-10.5, -3.5, -0.15, w=2.2, d=1.8, h=1.4)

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
    cam.location = B(-6, 30, 26)
    target = B(-4, -1, 0)
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.filepath = preview_path
    bpy.ops.render.render(write_still=True)
    print("preview", preview_path)
