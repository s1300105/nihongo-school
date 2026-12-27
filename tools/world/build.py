"""
Builds a region of the journey map (a diorama) in Blender and exports it for the web.

    python tools/world/build.py tools/world/n5-pond.json out/dir

Needs Blender as a Python module (`pip install bpy`). The layout (road, river, towns, places) comes from the
JSON file. Map coordinates: x left to right, z towards the viewer, y up, in metres (the kappa is 1 m tall).
Blender is z-up, so a map point (x, z) is Blender (x, -z); the glTF export turns it back to y-up.

So that a region can be large and there can be many of them, the app never loads a whole region: it is cut
into square tiles (TILE metres), each its own file, and the app loads the tiles near where you look. Things
repeated everywhere (trees, bushes, rocks, grass tufts, flowers) are not in the tiles: a few variants of each
are built once into the kit, and each tile lists where its copies stand (the app draws them instanced).
Writes into the out dir: tile-<i>-<j>.glb for each tile, kit.glb, and region.json (the road, towns, places,
zones, and the tiles with their bounds).
"""

import json
import os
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
MAT_INFO = {}  # name: (colour, roughness, emission)
UV_STEP = 2.4  # see project_uvs
UV_SPAN = 48.0  # metres; keep in step with UV_SPAN in apps/web/src/components/journey/surfaces.ts


def mat(name, color, rough=0.85, emit=None, vcol=False):
    if name in MATS:
        return MATS[name]
    color = PALETTE[name] if not vcol and isinstance(PALETTE.get(name), str) else color
    MAT_INFO[name] = (color, rough, emit)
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


LEAF_COL = {}


def srgb(h):
    """A hex colour as it is written (sRGB), for vertex colours: Blender stores those as sRGB bytes and the
    glTF export turns them into linear values itself."""
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


PALETTE = {}  # a town's own colours for some materials (its layout's "palette": the pass's dry alpine grass)


def leafy(name, color, rough=0.9):
    """Foliage and grass: the colour goes into the vertex colours (shaded light to dark), the material is white."""
    LEAF_COL[name] = PALETTE.get(name, color) if isinstance(PALETTE.get(name, color), str) else color
    return mat(name, "#ffffff", rough, vcol=True)


LEAFY = ("cherry", "cherry_deep", "leaf", "pine", "maple", "cedar", "willow", "bamboo_leaf", "reed", "zelkova", "persimmon_leaf",
         "grass", "grass_lush", "grass_dark", "grass_gold")

M = {
    "ground": lambda: mat("ground", "#ffffff", 0.95, vcol=True),
    "soil": lambda: mat("soil", "#b4875c", 0.95),
    "soil_dark": lambda: mat("soil_dark", "#9a7049", 0.95),
    "water": lambda: mat("water", "#86cdee", 0.15, vcol=True),  # its colours hold its depth (see depth_colours)
    "wood": lambda: mat("wood", "#a8774f", 0.8),
    "wood_dark": lambda: mat("wood_dark", "#6e4c33", 0.8),
    "wall": lambda: mat("wall", "#fff4e2", 0.9),
    "roof_red": lambda: mat("roof_red", "#d9473a", 0.7),
    "roof_slate": lambda: mat("roof_slate", "#56677a", 0.6),
    "thatch": lambda: mat("thatch", "#cfa86a", 0.95),
    "cherry": lambda: leafy("cherry", "#f7bfd0", 0.9),
    "cherry_deep": lambda: leafy("cherry_deep", "#ef9ab4", 0.9),
    "leaf": lambda: leafy("leaf", "#6db864", 0.9),
    "pine": lambda: leafy("pine", "#4a9a5c", 0.9),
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
    "reed": lambda: leafy("reed", "#5f9e4f", 0.9),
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
    "bamboo_leaf": lambda: leafy("bamboo_leaf", "#78ad52", 0.9),
    "maple": lambda: leafy("maple", "#97c95e", 0.9),
    "iris": lambda: mat("iris", "#6d4fb0", 0.7),
    "iris_pale": lambda: mat("iris_pale", "#a991e0", 0.7),
    "iris_white": lambda: mat("iris_white", "#f1edf7", 0.7),
    "lily": lambda: mat("lily", "#4f9550", 0.8),
    "lotus": lambda: mat("lotus", "#f5b8c8", 0.7),
    "cucumber": lambda: mat("cucumber", "#4f8f34", 0.6),
    "kappa_stone": lambda: mat("kappa_stone", "#8faa8a", 0.85),
    "daikon": lambda: mat("daikon", "#f7f3ea", 0.7),
    "carrot": lambda: mat("carrot", "#e8762c", 0.6),
    "cabbage": lambda: mat("cabbage", "#9dcf6a", 0.8),
    "tanuki_clay": lambda: mat("tanuki_clay", "#7a5638", 0.6),
    "tanuki_belly": lambda: mat("tanuki_belly", "#e9d4ad", 0.7),
    "paddy": lambda: mat("paddy", "#8fc7c9", 0.2),
    "seedling": lambda: mat("seedling", "#7cc35a", 0.9),
    "dike": lambda: mat("dike", "#9b7b55", 0.95),
    "field": lambda: mat("field", "#8a6a4a", 1.0),
    "cedar": lambda: leafy("cedar", "#3f7a4d", 0.9),
    "cedar_bark": lambda: mat("cedar_bark", "#6b4a35", 0.9),
    "nobori_white": lambda: mat("nobori_white", "#f6f1e4", 0.9),
    "nobori_red": lambda: mat("nobori_red", "#cf3b2b", 0.85),
    "nobori_indigo": lambda: mat("nobori_indigo", "#2f4d80", 0.85),
    "rope": lambda: mat("rope", "#e9dcb4", 0.9),
    "shide": lambda: mat("shide", "#ffffff", 0.9),
    "willow": lambda: leafy("willow", "#a3c96a", 0.9),
    "falls": lambda: mat("falls", "#bfe6f6", 0.15, emit="#9fd8f0"),
    "foam": lambda: mat("foam", "#ffffff", 0.6),
    "cascade": lambda: mat("cascade", "#e8f6fb", 0.2, vcol=True),  # a fall's sheet and spray (see falls_sheet)
    "shore_foam": lambda: mat("shore_foam", "#ffffff", 0.7),
    "reed_thatch": lambda: mat("reed_thatch", "#c2a868", 0.95),
    "firefly": lambda: mat("firefly", "#fff7a0", 0.5, emit="#f4ff7a"),
    "vine": lambda: mat("vine", "#5e9c3a", 0.9),
    "fish": lambda: mat("fish", "#b8c4cc", 0.3),
    "ice": lambda: mat("ice", "#eef6fa", 0.3),
    "pot_brown": lambda: mat("pot_brown", "#8a5a3a", 0.5),
    "pot_indigo": lambda: mat("pot_indigo", "#3a5a8a", 0.4),
    "cloth_ochre": lambda: mat("cloth_ochre", "#d9a441", 0.85),
    "cloth_green": lambda: mat("cloth_green", "#5f8f55", 0.85),
    "dango": lambda: mat("dango", "#f4d7df", 0.7),
    "kohaku_red": lambda: mat("kohaku_red", "#d23a2c", 0.85),
    "slab": lambda: mat("slab", "#c9c2b3", 0.85),
    "slab_dark": lambda: mat("slab_dark", "#aaa294", 0.85),
    "step_stone": lambda: mat("step_stone", "#bcb7aa", 0.85),
    "grass_lush": lambda: leafy("grass_lush", "#4f9a3e", 0.95),
    "grass": lambda: leafy("grass", "#7fb35e", 0.95),
    "grass_dark": lambda: leafy("grass_dark", "#466f3a", 0.95),
    "grass_gold": lambda: leafy("grass_gold", "#c9b86a", 0.95),
    "clover": lambda: mat("clover", "#fff8e0", 0.8),
    "flower_yellow": lambda: mat("flower_yellow", "#f2d24a", 0.8),
    "hydrangea_blue": lambda: mat("hydrangea_blue", "#7f9fe0", 0.8),
    "hydrangea_purple": lambda: mat("hydrangea_purple", "#a983d4", 0.8),
    "board_fence": lambda: mat("board_fence", "#5a4232", 0.85),
    "rock_mountain": lambda: mat("rock_mountain", "#8c8a82", 0.95),
    # the wild things of the kappa's country
    "flower_pink": lambda: mat("flower_pink", "#f39bc0", 0.8),
    "flower_violet": lambda: mat("flower_violet", "#9b7fe0", 0.8),
    "flower_red": lambda: mat("flower_red", "#e0392b", 0.8),
    "fern": lambda: leafy("fern", "#4f9140", 0.9),
    "susuki_leaf": lambda: leafy("susuki_leaf", "#8fae5a", 0.9),
    "susuki": lambda: mat("susuki", "#e6dcc0", 0.95),
    "zelkova": lambda: leafy("zelkova", "#5c9c4c", 0.9),
    "persimmon_leaf": lambda: leafy("persimmon_leaf", "#6d9c3c", 0.9),
    "persimmon": lambda: mat("persimmon", "#f08a2a", 0.5),
    "mushroom_cap": lambda: mat("mushroom_cap", "#c8553d", 0.6),
    "mushroom_stem": lambda: mat("mushroom_stem", "#f1e8d6", 0.8),
    "heron": lambda: mat("heron", "#f4f3ee", 0.8),
    "beak": lambda: mat("beak", "#e0b23a", 0.6),
    "hydrangea_pink": lambda: mat("hydrangea_pink", "#e8a0c8", 0.8),
    "hydrangea_deep": lambda: mat("hydrangea_deep", "#5c74d6", 0.8),
    "hydrangea_leaf": lambda: leafy("hydrangea_leaf", "#3f8a3e", 0.9),
    "kasa_red": lambda: mat("kasa_red", "#c8402f", 0.55),
    "kasa_indigo": lambda: mat("kasa_indigo", "#2f4f8f", 0.55),
    "kasa_ochre": lambda: mat("kasa_ochre", "#e0a93c", 0.55),
    "kasa_green": lambda: mat("kasa_green", "#4f8f5a", 0.55),
    "kasa_white": lambda: mat("kasa_white", "#f3ead6", 0.55),
    "frog": lambda: mat("frog", "#6fb043", 0.5),
    "puddle": lambda: mat("puddle", "#93a6ae", 0.05),
    "fuji": lambda: mat("fuji", "#9a7ccc", 0.8),
    "fuji_pale": lambda: mat("fuji_pale", "#c6b3e8", 0.8),
    "fox_white": lambda: mat("fox_white", "#f2ede3", 0.7),
    "rail": lambda: mat("rail", "#76716b", 0.35),
    "train_cream": lambda: mat("train_cream", "#ecdfc2", 0.6),
    "train_green": lambda: mat("train_green", "#3d6b4c", 0.55),
    "ema": lambda: mat("ema", "#e3c896", 0.8),
    "tea": lambda: mat("tea", "#4d7d36", 0.85),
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
    # Group market paving in 10 mm width steps. The edges move at most 2.5 mm.
    if name == "slab" and DRESS == "market_town" and size[1:] == (0.54, 0.06):
        size = (round(size[0] * 100) / 100, *size[1:])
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


def lumpy_sphere(bm, r, centre, sub, lump):
    geom = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in geom["verts"]:
        v.co *= 1 + random.uniform(-lump, lump)
        v.co += centre


def blob(name, key, r, at, sub=2, scale=(1, 1, 1), smooth=True):
    bm = bmesh.new()
    if key in LEAFY and r >= 0.3:
        # a crown of foliage is a cluster of rounded puffs, not one ball: a big puff in the middle and
        # smaller ones bulging out around and over it, so its outline is broken and it catches light in lumps
        lumpy_sphere(bm, r * 0.68, Vector((0, 0, 0)), 2 if r > 1.2 else 1, 0.05)
        n = 6 if r > 0.6 else 4
        for k in range(n):
            a = k / n * 2 * math.pi + random.uniform(-0.3, 0.3)
            up = random.uniform(-0.25, 0.55)
            d = Vector((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)))
            lumpy_sphere(bm, r * random.uniform(0.34, 0.46), d * r * random.uniform(0.45, 0.55), 1, 0.07)  # within r
    else:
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

layout_path, out_dir = sys.argv[1], sys.argv[2].rstrip("/")
L = json.load(open(layout_path))
PALETTE.update(L.get("palette", {}))
W, D = L["size"]
X0, X1, Z0, Z1 = -W / 2, W / 2, -D / 2, D / 2
road = resample(catmull(L["road"]))
river = resample(catmull(L["river"]), 0.5)
# What dresses it: "n5" is the whole first region in one (the older layout); a town names its own dressing.
DRESS = L.get("dress", "n5")
PONDS = L.get("ponds", [L["pond"]] if "pond" in L else [])  # each {"at": [x, z], "r": radius}
pond_at, pond_r = (PONDS[0]["at"], PONDS[0]["r"]) if PONDS else ((1e6, 1e6), 0.0)
MARKET = [p for p in road if -16.5 <= p[0] <= 8.5 and p[1] > -4.0] if DRESS == "n5" else []


def road_t(x, z):
    """Where on the road (0 to 1) is nearest the map point."""
    best = min(range(len(road)), key=lambda k: (road[k][0] - x) ** 2 + (road[k][1] - z) ** 2)
    return best / (len(road) - 1)


for p_ in L["places"] + ([L["exit"]] if L.get("exit") else []):
    p_["t"] = round(road_t(*p_["at"]), 4)


def pond_radius(a, p=None):
    """A pool's edge is not a circle: its radius changes with the angle around it."""
    p = p or PONDS[0]
    k = PONDS.index(p) * 1.7  # each pool its own shape
    return p["r"] * (1 + 0.16 * math.sin(3 * a + 1.0 + k) + 0.09 * math.sin(5 * a - 0.4 + k))


def pond_dist_one(p, x, z):
    a = math.atan2(z - p["at"][1], x - p["at"][0])
    return math.hypot(x - p["at"][0], z - p["at"][1]) - pond_radius(a, p)


def pond_dist(x, z):
    """Distance outside the nearest pool's edge (negative inside)."""
    return min((pond_dist_one(p, x, z) for p in PONDS), default=1e9)


def in_pond_bowl(x, z):
    """True where a pool's banks slope down to it."""
    return any(pond_dist_one(p, x, z) + p["r"] < p["r"] + 1.2 for p in PONDS)
RIVER_W = L.get("river_w", 1.6)
# Little streams besides the river ({"line": [[x, z], ...], "w": half its width}), each cut into the ground and
# filled like the river, and piers out over the water ({"line": [[x, z], ...], "w": width, "y": the deck's height}).
CREEKS = [{"line": resample(catmull(c["line"]), 0.5), "w": c["w"]} for c in L.get("creeks", [])]
PIERS = L.get("piers", [])
BRIDGE = []
OCC = []  # (x, z, radius) kept free of trees


def creek_dist(x, z):
    """Distance from the nearest creek's edge, counted as if it were the river's (so RIVER_W checks hold)."""
    return min((dist_to(c["line"], x, z) - c["w"] + RIVER_W for c in CREEKS), default=1e9)


def water_dist(x, z):
    """Distance from the river or the nearest creek, counted against RIVER_W."""
    return min(dist_to(river, x, z), creek_dist(x, z))


def walk_height(x, z):
    """The ground under the road, the arch of the bridge, or the deck of a pier."""
    for bx, bz in BRIDGE:
        d = math.hypot(x - bx, z - bz)
        if d < 2.1:
            return 0.05 + math.cos(d / 2.1 * math.pi / 2) * 0.55 + 0.06
    for p in PIERS:
        if dist_to(p["line"], x, z) < p["w"] / 2 + 0.6:
            return max(p["y"] + 0.04, height(x, z))
    return max(height(x, z), -0.3)


ZONES = L.get("zones", [])


def zone_weight(z_, x, z):
    d = math.hypot(x - z_["at"][0], z - z_["at"][1])
    return smoothstep(z_["r"], z_["r"] * 0.55, d)


RIM = L.get("rim")  # a town is ringed by high ground, open only where its road leaves ({h, width, gap})
OPENINGS = L.get("openings", [])  # [x, z] where the rim opens
BUMPS = L.get("bumps", [])  # [{at, r, h}] hills and crags of its own


def base_height(x, z):
    """The lie of the land: the hills at the back (or a town's rim), and a zone's own hill (the shrine's)."""
    if RIM:
        edge = min(x - X0, X1 - x, z - Z0, Z1 - z)
        w = smoothstep(RIM["width"], 0.0, edge) ** 1.4
        for ox, oz in OPENINGS:
            w *= smoothstep(RIM["gap"] * 0.45, RIM["gap"], math.hypot(x - ox, z - oz))
        h = RIM["h"] * w * (0.7 + 0.6 * (noise(x * 0.5, z * 0.5) + 0.5))
    else:
        back = smoothstep(Z0 + 13, Z0 + 2, z)
        h = back * (2.2 + 1.4 * (noise(x * 1.7, z * 1.3) + 0.5))
    for b in BUMPS:
        h += b["h"] * smoothstep(b["r"], b["r"] * 0.25, math.hypot(x - b["at"][0], z - b["at"][1])) ** 1.2
    for z_ in ZONES:
        if z_.get("hill"):
            h += z_["hill"] * zone_weight(z_, x, z) ** 0.8
        if z_.get("valley"):  # slopes rise on both sides of the road: a mountain pass
            h += z_["valley"] * zone_weight(z_, x, z) * smoothstep(3.0, 11.0, dist_to(road, x, z))
    return h


FLAT = False  # while the kit is built: its variants stand on flat ground at the origin


def height(x, z):
    if FLAT:
        return 0.0
    base = base_height(x, z)
    h = noise(x, z) * 0.12
    dr = dist_to(river, x, z)
    if dr < RIVER_W + 1.2:
        h -= 0.75 * (1 - (dr / (RIVER_W + 1.2)) ** 2)
    for c in CREEKS:
        dc = dist_to(c["line"], x, z)
        if dc < c["w"] + 1.2:
            h -= 0.75 * (1 - (dc / (c["w"] + 1.2)) ** 2)
            dr = min(dr, dc - c["w"] + RIVER_W)
    bowl = False
    for p in PONDS:
        dp = pond_dist_one(p, x, z) + p["r"]
        if dp < p["r"] + 1.2:
            h -= 0.75 * (1 - (max(0.0, dp) / (p["r"] + 1.2)) ** 2)
            bowl = True
    rd = dist_to(road, x, z)
    if rd < 2.0 and dr > RIVER_W + 1.2 and not bowl:  # the road is smooth (but not across the water)
        h *= smoothstep(1.0, 2.0, rd)
    return base + h


def ground_colour(x, z, h):
    g1, g2 = Vector(hexcol("#a4cc86")[:3]), Vector(hexcol("#87b56e")[:3])
    c = g1.lerp(g2, 0.5 + noise(x * 2.1, z * 1.9))
    for z_ in ZONES:  # each area has its own ground
        w = zone_weight(z_, x, z) ** 0.6
        if w > 0:
            a, b = (Vector(hexcol(v)[:3]) for v in z_["ground"])
            mix = 0.5 + noise(x * 2.7, z * 2.3) + 0.35 * noise(x * 7.1 + 3, z * 6.3 - 1)
            c = c.lerp(a.lerp(b, max(0.0, min(1.0, mix))), w)
            if z_["id"] == "pond":  # moss in patches
                c = c.lerp(Vector(hexcol("#3f7a35")[:3]), w * 0.45 * smoothstep(0.1, 0.5, noise(x * 3.3, z * 3.1)))
            elif z_["id"] == "shrine":  # fallen needles under the cedars, white gravel round the hall
                c = c.lerp(Vector(hexcol("#6d5f40")[:3]), w * 0.5 * smoothstep(0.0, 0.45, noise(x * 2.9 + 5, z * 2.6)))
                if math.hypot(x - 22.5, z + 24.5) < 6.5:
                    g = Vector(hexcol("#e4e0d6")[:3]).lerp(Vector(hexcol("#cbc6b9")[:3]), 0.5 + noise(x * 9, z * 9))
                    c = c.lerp(g, smoothstep(6.5, 5.5, math.hypot(x - 22.5, z + 24.5)))
            elif z_["id"] == "gate":  # golden grass
                c = c.lerp(Vector(hexcol("#d6c47e")[:3]), w * 0.4 * smoothstep(-0.2, 0.4, noise(x * 1.9, z * 2.2)))
            if z_.get("patch"):  # a zone's own patches (moss, clover, bare earth): [colour, strength]
                c = c.lerp(Vector(hexcol(z_["patch"][0])[:3]),
                           w * z_["patch"][1] * smoothstep(0.05, 0.5, noise(x * 3.1 + 2, z * 2.9 - 1)))
    if "ground" in PALETTE:  # a town's own cast over all its land (dry alpine turf, sun-baked lots, wet green)
        tone, k = PALETTE["ground"]
        c = c.lerp(Vector(hexcol(tone)[:3]), k * (0.75 + 0.5 * noise(x * 1.3 + 7, z * 1.1 - 3)))
    if RIM:  # the rim is woodland: dark leaf litter and moss under the trees
        rim = smoothstep(RIM["width"], RIM["width"] * 0.35, min(x - X0, X1 - x, z - Z0, Z1 - z))
        floor = Vector(hexcol("#4f6b3a")[:3]).lerp(Vector(hexcol("#6b5a3c")[:3]), 0.5 + noise(x * 2.3, z * 2.1))
        c = c.lerp(floor, rim * 0.7)
    dr = min(water_dist(x, z), pond_dist(x, z) + RIVER_W)
    if dr < RIVER_W + 1.0:
        c = c.lerp(Vector(hexcol("#efe0b4")[:3]), smoothstep(RIVER_W + 1.0, RIVER_W + 0.3, dr))
    dp = pond_dist(x, z)
    if dp < 3.0:
        c = c.lerp(Vector(hexcol("#7fae5f")[:3]), 0.55 * smoothstep(3.0, 0.8, dp))
    if h < WATER_LEVEL:  # the bed: wet sand going to silt, darker the deeper it lies
        c = c.lerp(Vector(hexcol("#7d6f4e")[:3]), 0.85 * smoothstep(WATER_LEVEL + 0.02, WATER_LEVEL - 0.2, h))
    if MARKET and dist_to(MARKET, x, z) < 3.3 and dr > RIVER_W + 0.6:  # the market street is paved wall to wall
        stone = Vector(hexcol("#d3ccbd")[:3]).lerp(Vector(hexcol("#b8af9e")[:3]), 0.5 + noise(x * 5.3, z * 4.7) * 0.8)
        return c.lerp(stone, smoothstep(3.3, 2.9, dist_to(MARKET, x, z)))
    rd = dist_to(road, x, z)
    if rd < 1.15 and dr > RIVER_W + 0.6:
        rc = Vector(hexcol("#efdcaf")[:3])
        for z_ in ZONES:  # the road is different in each area too
            rc = rc.lerp(Vector(hexcol(z_["road"])[:3]), zone_weight(z_, x, z) ** 0.6)
        c = c.lerp(rc, smoothstep(1.15, 0.8, rd))
    if h - base_height(x, z) > 1.6:
        c = c.lerp(Vector(hexcol("#78a862")[:3]), 0.4)
    return c


def build_ground():
    step = 0.5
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
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:  # planar UVs, one unit a metre: the app lays a fine detail texture over the ground
        for loop in f.loops:
            loop[uv].uv = (loop.vert.co.x, loop.vert.co.y)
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


def ribbon(name, key, line, width, y, across=1):
    """A strip along a line, `across` faces wide."""
    bm = bmesh.new()
    rows = []
    for k, (x, z) in enumerate(line):
        a = line[max(0, k - 1)]
        b = line[min(len(line) - 1, k + 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dz) or 1
        px, pz = -dz / n * width / 2, dx / n * width / 2
        rows.append([bm.verts.new(B(x + px * (1 - 2 * i / across), z + pz * (1 - 2 * i / across), y))
                     for i in range(across + 1)])
    for k in range(len(line) - 1):
        for i in range(across):
            bm.faces.new((rows[k][i], rows[k + 1][i], rows[k + 1][i + 1], rows[k][i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    return to_obj(bm, name, key, smooth=True)


WATER_LEVEL = -0.3


def water_depth(x, z):
    """How deep the water is over the ground, 0 at the bank to 1 at half a metre or more."""
    return max(0.0, min(1.0, (WATER_LEVEL - height(x, z)) / 0.5))


def depth_colours(ob, depth, at=(0.0, 0.0)):
    """Writes the water's depth at each corner into its colour, (d, d, d) for a depth d from 0 at the bank to 1
    deep (or a function of the map point): the app shades the water by it, clear over the shallows and dark
    where it is deep. Water with no colour of its own (white once joined) counts as deep."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    col = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            d = depth(co.x + at[0], -co.y + at[1]) if callable(depth) else depth
            loop[col] = (d, d, d, 1.0)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def water():
    inside = [(x, z) for x, z in river if X0 - 1 < x < X1 + 1 and Z0 - 1 < z < Z1 + 1]
    clipped = [(max(X0, min(X1, x)), max(Z0, min(Z1, z))) for x, z in inside]
    depth_colours(ribbon("river", "water", clipped, RIVER_W * 2 + 0.4, WATER_LEVEL, across=6), water_depth)
    for c in CREEKS:
        line = [(max(X0, min(X1, x)), max(Z0, min(Z1, z))) for x, z in c["line"]
                if X0 - 1 < x < X1 + 1 and Z0 - 1 < z < Z1 + 1]
        depth_colours(ribbon("creek", "water", line, c["w"] * 2 + 0.4, WATER_LEVEL, across=2), water_depth)
    rings = (1.0, 0.86, 0.7, 0.5, 0.28)  # of the way out to the edge: rings round the middle, for the depth
    for p in PONDS:
        bm = bmesh.new()
        angles = [k / 64 * 2 * math.pi for k in range(64)]
        grid = [[bm.verts.new(B(math.cos(a) * (pond_radius(a, p) + 0.3) * f, math.sin(a) * (pond_radius(a, p) + 0.3) * f, 0))
                 for a in angles] for f in rings]
        mid = bm.verts.new((0, 0, 0))
        faces = []
        for outer, inner in zip(grid, grid[1:]):
            for k in range(64):
                faces.append(bm.faces.new((outer[k], outer[(k + 1) % 64], inner[(k + 1) % 64], inner[k])))
        faces += [bm.faces.new((mid, grid[-1][k], grid[-1][(k + 1) % 64])) for k in range(64)]
        for face in faces:
            face.normal_update()
            if face.normal.z < 0:
                face.normal_flip()
        ob = place(to_obj(bm, "pond", "water"), p["at"][0], p["at"][1], WATER_LEVEL)
        depth_colours(ob, water_depth, p["at"])


# ---------------------------------------------------------------- props

# ---------------------------------------------------------------- the kit: things repeated everywhere

KIT = {}  # kind: (builder, number of variants)
PLACED = []  # (kind, variant, x, y, z, turn, scale): where each copy stands
BUILDING_KIT = False


def kit(kind, variants):
    """A prop built a few times into the kit, not into the tiles: calling it only notes where a copy stands
    (a random variant, turned at random, scaled by s). The builder must take (x, z, s) and stand its prop on
    height(x, z); it is run at the origin on flat ground for each variant."""
    def wrap(build):
        KIT[kind] = (build, variants)

        def place_copy(x, z, s=1.0, y=None):
            if BUILDING_KIT:
                return build(x, z, s)
            PLACED.append((kind, random.randrange(variants), x, height(x, z) if y is None else y, z,
                           random.uniform(0, 2 * math.pi), s))
        return place_copy
    return wrap


@kit("cherry", 3)
def cherry(x, z, s=1.0):
    y = height(x, z)
    cylinder("trunk", "wood_dark", 0.13 * s, 1.5 * s, (x, z, y - 0.1), segs=8)
    for k in range(4):
        a = k * 1.7 + random.random()
        r = (0.75 + random.random() * 0.25) * s
        blob("blossom", "cherry" if k % 2 else "cherry_deep", r,
             (x + math.cos(a) * 0.45 * s, z + math.sin(a) * 0.45 * s, y + 1.6 * s + random.random() * 0.4 * s))


def needle_tier(name, key, r, h, at, segs=14):
    """One tier of a conifer: a cone whose skirt is cut into drooping points of needles, hollow underneath."""
    bm = bmesh.new()
    turn = random.uniform(0, math.pi)
    rim, inner = [], []
    for k in range(segs * 2):
        a = k / (segs * 2) * 2 * math.pi + turn
        out = k % 2 == 0
        rr = r * (random.uniform(0.95, 1.08) if out else random.uniform(0.68, 0.78))
        drop = -0.12 * h if out else 0.0  # the points droop
        rim.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, drop)))
        inner.append(bm.verts.new((math.cos(a) * rr * 0.35, math.sin(a) * rr * 0.35, 0.22 * h)))
    tip = bm.verts.new((random.uniform(-0.03, 0.03) * r, random.uniform(-0.03, 0.03) * r, h))
    mid = [bm.verts.new((v.co.x * 0.55, v.co.y * 0.55, h * 0.45 + v.co.z * 0.5)) for v in rim]
    n = len(rim)
    for k in range(n):
        j = (k + 1) % n
        bm.faces.new((rim[k], rim[j], mid[j], mid[k]))
        bm.faces.new((mid[k], mid[j], tip))
        bm.faces.new((rim[j], rim[k], inner[k], inner[j]))  # the underside, up into the tree
    ob = to_obj(bm, name, key, smooth=True)  # wound to face outwards (and down underneath)
    x, z, y = at
    return place(ob, x, z, y)


@kit("pine", 3)
def pine(x, z, s=1.0):
    y = height(x, z)
    cylinder("trunk", "wood_dark", 0.12 * s, 0.8 * s, (x, z, y - 0.1), segs=8)
    for k, (r, h) in enumerate(((0.95, 1.2), (0.75, 1.05), (0.5, 0.9))):
        needle_tier("pine", "pine", r * s, h * s, (x, z, y + (0.6 + k * 0.6) * s), segs=11)


@kit("bush", 3)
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
    if DRESS == "festival_town":
        fx, fz = local(x, z, th, 0, (d - 0.3) / 2 - 0.15 + 0.02)
        PLACED.append(("upper_windows", 0, fx, y + 1.95, fz, th, 1.0))
    else:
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


@kit("bamboo", 3)
def bamboo(x, z, s=1.0):
    """One culm, 4 m tall at s = 1, with tufts of leaves near the top."""
    y = height(x, z)
    h = 4.0 * s
    cylinder("bamboo", "bamboo", 0.05, h, (x, z, y - 0.05), segs=6)
    for k in range(3):
        blob("bamboo_leaves", "bamboo_leaf", random.uniform(0.3, 0.45),
             (x + random.uniform(-0.35, 0.35), z + random.uniform(-0.35, 0.35), y + h - 0.3 - k * 0.55),
             sub=1, scale=(1.4, 1.4, 0.55))


def bamboo_grove(x, z, n=10, spread=1.4):
    for _ in range(n):
        bx, bz = x + random.uniform(-spread, spread), z + random.uniform(-spread, spread)
        bamboo(bx, bz, random.uniform(0.8, 1.2))


@kit("maple", 3)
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


@kit("mossy_rock", 3)
def mossy_rock(x, z, s=1.0):
    y = height(x, z)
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

# ---------------------------------------------------------------- more of rural and town Japan

def paddy(cx, cz, w, d, rot=0.0):
    """A flooded rice paddy with earth dikes and rows of young rice."""
    y = height(cx, cz)
    box("paddy_water", "paddy", (w, d, 0.06), (cx, cz, y + 0.02), rot)
    for lf, size in ((d / 2, (w + 0.3, 0.3, 0.22)), (-d / 2, (w + 0.3, 0.3, 0.22))):
        px, pz = local(cx, cz, rot, 0, lf)
        box("dike", "dike", size, (px, pz, y + 0.08), rot)
    for lx in (-w / 2, w / 2):
        px, pz = local(cx, cz, rot, lx, 0)
        box("dike", "dike", (0.3, d + 0.3, 0.22), (px, pz, y + 0.08), rot)
    rows, cols = int(d / 0.45), int(w / 0.45)
    bm = bmesh.new()  # the seedlings as one mesh: small cones
    for i in range(1, rows):
        for j in range(1, cols):
            lx, lf = -w / 2 + j * w / cols, -d / 2 + i * d / rows
            px, pz = local(cx, cz, rot, lx, lf)
            geom = bmesh.ops.create_cone(bm, cap_ends=False, segments=4, radius1=0.06, radius2=0.0, depth=0.28)
            bmesh.ops.translate(bm, vec=B(px, pz, y + 0.18), verts=geom["verts"])
    to_obj(bm, "seedlings", "seedling")


def veg_field(cx, cz, w, d, rot=0.0):
    y = height(cx, cz)
    box("field", "field", (w, d, 0.12), (cx, cz, y + 0.03), rot)
    for k in range(int(d / 0.6)):
        lf = -d / 2 + 0.3 + k * 0.6
        for j in range(int(w / 0.5)):
            px, pz = local(cx, cz, rot, -w / 2 + 0.25 + j * 0.5, lf)
            blob("veg", "cabbage" if k % 2 else "leaf", 0.14, (px, pz, y + 0.16), sub=1, scale=(1, 1, 0.7))


def haystack(x, z):
    y = height(x, z)
    cylinder("hay", "straw", 0.45, 0.9, (x, z, y), segs=10, r2=0.35)
    cylinder("hay_top", "thatch", 0.42, 0.5, (x, z, y + 0.9), segs=10, r2=0.02)
    cylinder("hay_pole", "timber", 0.03, 1.7, (x, z, y), segs=5, smooth=False)


def fence(a, b, post=0.9, key="bamboo"):
    """A low bamboo fence from a to b."""
    (ax, az), (bx, bz) = a, b
    n = max(2, int(math.hypot(bx - ax, bz - az) / post))
    h = math.atan2(bz - az, bx - ax)
    for k in range(n + 1):
        f = k / n
        x, z = ax + (bx - ax) * f, az + (bz - az) * f
        cylinder("fence_post", key, 0.04, 0.8, (x, z, height(x, z) - 0.05), segs=5, smooth=False)
    mx, mz = (ax + bx) / 2, (az + bz) / 2
    for hh in (0.35, 0.65):
        box("fence_rail", key, (math.hypot(bx - ax, bz - az), 0.04, 0.04), (mx, mz, height(mx, mz) + hh), -h)


def stone_wall(a, b, h=0.7):
    (ax, az), (bx, bz) = a, b
    hd = math.atan2(bz - az, bx - ax)
    L_ = math.hypot(bx - ax, bz - az)
    mx, mz = (ax + bx) / 2, (az + bz) / 2
    box("wall", "stone_dark", (L_, 0.5, h), (mx, mz, height(mx, mz) + h / 2), -hd, bevel=0.04)
    box("wall_cap", "tile", (L_ + 0.1, 0.7, 0.12), (mx, mz, height(mx, mz) + h + 0.04), -hd)


@kit("cedar", 3)
def cedar(x, z, s=1.0):
    y = height(x, z)
    cylinder("cedar_trunk", "cedar_bark", 0.16 * s, 2.0 * s, (x, z, y - 0.1), segs=7)
    for k in range(4):
        needle_tier("cedar", "cedar", (1.05 - k * 0.22) * s, 1.45 * s, (x, z, y + (1.2 + k * 0.85) * s), segs=12)


def nobori(x, z, th, key="nobori_red"):
    """A tall shop banner on a pole."""
    y = height(x, z)
    cylinder("nobori_pole", "bamboo", 0.03, 2.6, (x, z, y), segs=5, smooth=False)
    px, pz = local(x, z, th, 0.22, 0)
    box("nobori", key, (0.4, 0.02, 1.6), (px, pz, y + 1.6), th)


def cart(x, z, th):
    y = height(x, z)
    box("cart_bed", "wood", (1.4, 0.8, 0.12), (x, z, y + 0.5), th)
    for lf in (-0.45, 0.45):
        px, pz = local(x, z, th, 0, lf)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=0.42, radius2=0.42, depth=0.08)
        ob = to_obj(bm, "wheel", "timber", smooth=True)
        place(ob, px, pz, y + 0.42, th)
        ob.rotation_euler = (math.pi / 2, 0, th)
    px, pz = local(x, z, th, 1.1, 0)
    box("cart_shaft", "wood", (1.2, 0.06, 0.06), (px, pz, y + 0.45), th)
    for k in range(3):
        blob("cargo", "daikon" if k % 2 else "cabbage", 0.16, (*local(x, z, th, -0.4 + k * 0.4, 0), y + 0.68), sub=1)


def yatai(x, z, th, cloth="indigo", goods="chochin"):
    """A festival stall: a wooden counter, a roof, a noren curtain and lanterns."""
    y = height(x, z)
    for lx in (-0.85, 0.85):
        for lf in (-0.45, 0.45):
            px, pz = local(x, z, th, lx, lf)
            cylinder("yatai_post", "wood", 0.05, 2.0, (px, pz, y), segs=6, smooth=False)
    fx, fz = local(x, z, th, 0, 0.25)
    box("yatai_counter", "wood", (1.8, 0.5, 0.85), (fx, fz, y + 0.42), th, bevel=0.02)
    gable_roof("yatai_roof", "tile", 1.8, 1.0, 0.4, (x, z, y + 2.0), th, overhang=0.2)
    fx, fz = local(x, z, th, 0, 0.58)
    box("yatai_noren", cloth, (1.8, 0.02, 0.35), (fx, fz, y + 1.78), th)
    for k in (-1, 1):
        px, pz = local(x, z, th, k * 0.7, 0.62)
        chochin_red(px, pz, y + 1.45, 1.1)
    for k in range(4):
        px, pz = local(x, z, th, -0.6 + k * 0.4, 0.3)
        blob("goods", goods if goods != "chochin" else "fruit_red", 0.1, (px, pz, y + 0.95), sub=1)


def sacred_tree(x, z, s=1.0):
    """A great camphor tree with a straw rope and paper streamers (s: how great; the rope stays at hand height)."""
    y = height(x, z)
    cylinder("trunk", "cedar_bark", 0.55 * s, 3.2 * s, (x, z, y - 0.1), segs=12, r2=0.4 * s)
    for k in range(7):
        a = k / 7 * 2 * math.pi
        blob("canopy", "leaf", 1.5 * s, (x + math.cos(a) * 1.4 * s, z + math.sin(a) * 1.4 * s, y + (3.6 + random.uniform(-0.3, 0.5)) * s),
             sub=1, scale=(1.2, 1.2, 0.8))
    blob("canopy", "leaf", 1.8 * s, (x, z, y + 4.4 * s), sub=1, scale=(1.2, 1.2, 0.8))
    cylinder("shimenawa", "rope", 0.6 * s, 0.18, (x, z, y + 1.5), segs=16)
    for k in range(4):
        a = k / 4 * 2 * math.pi + 0.4
        box("shide", "shide", (0.12, 0.02, 0.3), (x + math.cos(a) * 0.62 * s, z + math.sin(a) * 0.62 * s, y + 1.25), -a)


def shrine_hall(x, z, th, w=4.6, d=3.6):
    """A vermilion shrine hall on a stone platform with a deep copper roof."""
    y = height(x, z)
    box("platform", "stone", (w + 1.2, d + 1.2, 0.55), (x, z, y + 0.2), th, bevel=0.05)
    box("hall", "plaster", (w, d, 1.9), (x, z, y + 0.48 + 0.95), th)
    for lx in (-w / 2, -w / 6, w / 6, w / 2):
        for lf in (-d / 2, d / 2):
            px, pz = local(x, z, th, lx, lf)
            cylinder("pillar", "torii", 0.12, 2.0, (px, pz, y + 0.45), segs=10)
    fx, fz = local(x, z, th, 0, d / 2 + 0.02)
    box("hall_doors", "torii", (w * 0.6, 0.04, 1.5), (fx, fz, y + 1.3), th)
    box("hall_beam", "torii", (w + 0.3, d + 0.3, 0.2), (x, z, y + 2.45), th)
    hip_roof("hall_roof", "copper", w, d, 1.6, (x, z, y + 2.55), th, overhang=0.9)
    fx, fz = local(x, z, th, 0, d / 2 + 1.1)
    box("steps", "stone", (1.6, 1.0, 0.3), (fx, fz, y + 0.1), th)
    box("offering_box", "wood_dark", (1.0, 0.5, 0.45), (*local(x, z, th, 0, d / 2 + 0.6), y + 0.7), th)


def guard_house(x, z, th):
    y = height(x, z)
    box("guard_walls", "plaster", (2.4, 1.8, 1.4), (x, z, y + 0.7), th, bevel=0.02)
    box("guard_band", "timber", (2.45, 1.85, 0.25), (x, z, y + 0.2), th)
    gable_roof("guard_roof", "tile", 2.4, 1.8, 0.8, (x, z, y + 1.4), th, overhang=0.35)


# ---------------------------------------------------------------- the kappa's home

@kit("willow", 3)
def willow(x, z, s=1.0):
    """A weeping willow: a leaning trunk and long hanging strands."""
    y = height(x, z)
    cylinder("willow_trunk", "cedar_bark", 0.2 * s, 2.6 * s, (x, z, y - 0.1), segs=8, r2=0.14 * s)
    blob("willow_crown", "willow", 0.9 * s, (x, z, y + 2.8 * s), sub=1, scale=(1.4, 1.4, 0.6))
    for k in range(34):  # long soft tresses hanging down
        a = k / 34 * 2 * math.pi + random.uniform(-0.1, 0.1)
        rr = random.uniform(0.6, 1.5) * s
        ln = random.uniform(1.5, 2.5) * s
        bx, bz = x + math.cos(a) * rr, z + math.sin(a) * rr
        blob("willow_strand", "willow", 0.16 * s, (bx, bz, y + 3.0 * s - ln / 2), sub=1, scale=(1.0, 1.0, ln / (0.32 * s)))


def waterfall(x, z, toward, h=3.6):
    """A rocky outcrop with a little waterfall dropping into the pool in direction `toward`."""
    y = height(x, z)
    for k in range(9):  # the cliff: big mossy boulders
        a = toward + math.pi + random.uniform(-1.3, 1.3)
        rr = random.uniform(0.6, 2.2)
        bx, bz = x + math.cos(a) * rr, z + math.sin(a) * rr
        s = random.uniform(1.2, 2.0)
        blob("cliff", random.choice(("moss_stone", "stone_dark")), s, (bx, bz, y + random.uniform(0.2, h - 1.2)), sub=1,
             scale=(1.2, 1.0, 1.1), smooth=False)
        blob("cliff_moss", "moss", s * 0.7, (bx, bz, y + h * 0.75), sub=1, scale=(1.3, 1.1, 0.35))
    # the falling water: several streaks of different lengths, the lip at the top of the rocks
    px_, pz_ = -math.sin(toward), math.cos(toward)  # across the fall
    for k in range(7):
        off = (k - 3) * 0.16 + random.uniform(-0.04, 0.04)
        ln = h + 0.3 - random.uniform(0.0, 0.5)
        lx, lz = x + math.cos(toward) * (1.3 + random.uniform(0, 0.12)) + px_ * off, z + math.sin(toward) * (1.3 + random.uniform(0, 0.12)) + pz_ * off
        box("falls", "falls", (0.13, 0.08, ln), (lx, lz, h - ln / 2), -toward + math.pi / 2)
    fx, fz = x + math.cos(toward) * 1.75, z + math.sin(toward) * 1.75
    for k in range(12):  # spray and foam where it lands
        blob("foam", "foam", random.uniform(0.14, 0.3), (fx + random.uniform(-0.7, 0.7), fz + random.uniform(-0.5, 0.5), -0.25 + random.uniform(0, 0.25)),
             sub=1, scale=(1.3, 1.3, 0.6))


def stilt_hut(x, z, th):
    """The kappa's hut, raised on stilts over the water, with a reed roof and a plank walk to the bank."""
    y = -0.3
    for lx in (-1.1, 0, 1.1):
        for lf in (-0.9, 0.9):
            px, pz = local(x, z, th, lx, lf)
            cylinder("stilt", "timber", 0.09, 1.2, (px, pz, y - 0.2), segs=6, smooth=False)
    box("deck", "wood", (2.8, 2.4, 0.14), (x, z, y + 0.95), th)
    box("hut_walls", "reed_thatch", (2.0, 1.6, 1.2), (x, z, y + 1.62), th, bevel=0.03)
    fx, fz = local(x, z, th, 0, 0.81)
    box("hut_door", "timber", (0.6, 0.04, 0.9), (fx, fz, y + 1.5), th)
    hip_roof("hut_roof", "thatch", 2.0, 1.6, 1.2, (x, z, y + 2.2), th, overhang=0.45)
    for k in range(3):  # cucumbers hung up to dry under the eave
        px, pz = local(x, z, th, -0.6 + k * 0.6, 1.15)
        blob("cucumber", "cucumber", 0.07, (px, pz, y + 1.95), sub=1, scale=(0.9, 0.9, 2.4))
    for k in range(5):  # the plank walk to the bank
        px, pz = local(x, z, th, 0, 1.6 + k * 0.6)
        box("walk_plank", "wood", (0.7, 0.55, 0.08), (px, pz, y + 0.85 - k * 0.12), th)
        if k % 2 == 0:
            cylinder("walk_post", "timber", 0.05, 1.0, (*local(x, z, th, 0.38, 1.6 + k * 0.6), y - 0.2), segs=5, smooth=False)


def boat(x, z, th):
    y = -0.28
    hull = blob("hull", "wood", 0.42, (x, z, y + 0.02), sub=2, scale=(2.6, 0.85, 0.5))
    hull.rotation_euler = (0, 0, th)
    box("gunwale", "wood_dark", (2.0, 0.08, 0.06), (*local(x, z, th, 0, 0.3), y + 0.2), th)
    box("gunwale", "wood_dark", (2.0, 0.08, 0.06), (*local(x, z, th, 0, -0.3), y + 0.2), th)
    box("seat", "wood_dark", (0.14, 0.62, 0.05), (x, z, y + 0.2), th)
    rod("oar", "wood", 0.03, 1.6, (*local(x, z, th, 0.5, 0.3), y + 0.2), math.atan2(math.cos(th), math.sin(th)), 0.3)


def cucumber_trellis(x, z, th, n=4):
    """Kappa's own cucumber patch: bamboo A-frames covered in vines, cucumbers hanging."""
    y = height(x, z)
    box("bed", "field", (n * 0.9 + 0.6, 1.4, 0.12), (x, z, y + 0.03), th)
    for k in range(n + 1):
        lx = -n * 0.45 + k * 0.9
        for lf in (-0.35, 0.35):
            px, pz = local(x, z, th, lx, lf)
            cylinder("trellis_pole", "bamboo", 0.025, 1.6, (px, pz, y), segs=5, smooth=False)
    px, pz = local(x, z, th, 0, 0)
    box("trellis_top", "bamboo", (n * 0.9 + 0.2, 0.05, 0.05), (px, pz, y + 1.55), th)
    for k in range(n * 4):
        lx = random.uniform(-n * 0.45, n * 0.45)
        lf = random.choice((-0.35, 0.35))
        px, pz = local(x, z, th, lx, lf)
        blob("vine", "vine", 0.22, (px, pz, y + random.uniform(0.5, 1.5)), sub=1, scale=(1.2, 0.6, 1.0))
        if k % 2 == 0:
            blob("cucumber", "cucumber", 0.06, (px, pz, y + random.uniform(0.5, 1.2)), sub=1, scale=(0.8, 0.8, 2.6))


def fireflies(x, z, r, n=30):
    for _ in range(n):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0, r)
        blob("firefly", "firefly", 0.035, (x + math.cos(a) * rr, z + math.sin(a) * rr, random.uniform(0.3, 1.6)), sub=1)


# ---------------------------------------------------------------- the market

def market_stall(x, z, th, kind):
    """An open stall under a cloth awning; what it sells depends on `kind`."""
    y = height(x, z)
    cloth = {"veg": "cloth_green", "fish": "indigo", "pottery": "cloth_ochre", "cloth": "nobori_red", "sweets": "nobori_white"}[kind]
    # Leave open counters facing north along the two main walking lanes.
    open_table = DRESS == "market_town" and any(
        abs(x - px) < 2.1 and 0 < z - pz < 3.5
        for px, pz in (place_at(n) for n in ("The town gate", "The greengrocer", "The basket stall", "The lane corner", "The storehouses"))
    )
    if DRESS == "market_town" and math.cos(th) < -0.5 and dist_to(road, x, z) < 3.1:
        open_table = True
    for lx in (() if open_table else (-0.8, 0.8)):
        for lf in (-0.55, 0.55):
            px, pz = local(x, z, th, lx, lf)
            cylinder("stall_post", "bamboo", 0.035, 1.9 if lf < 0 else 1.6, (px, pz, y), segs=5, smooth=False)
    if not open_table:
        box("stall_awning", cloth, (1.9, 1.4, 0.05), (x, z, y + 1.78), th, tilt=0.22)
    box("stall_table", "wood", (1.6, 0.8, 0.08), (*local(x, z, th, 0, 0.15), y + 0.72), th)
    box("stall_table_legs", "timber", (1.5, 0.7, 0.68), (*local(x, z, th, 0, 0.15), y + 0.36), th)
    for k in range(5):
        px, pz = local(x, z, th, -0.6 + k * 0.3, 0.15 + random.uniform(-0.15, 0.15))
        top = y + 0.78
        if kind == "veg":
            cylinder("basket", "straw", 0.14, 0.1, (px, pz, top), segs=10)
            for j in range(3):
                blob("veg", random.choice(("daikon", "carrot", "cabbage", "fruit_red")), 0.07, (px, pz, top + 0.12 + j * 0.03), sub=1)
        elif kind == "fish":
            box("ice", "ice", (0.26, 0.5, 0.05), (px, pz, top + 0.02), th)
            blob("fish", "fish", 0.05, (px, pz, top + 0.08), sub=1, scale=(1, 3.2, 0.6))
        elif kind == "pottery":
            cylinder("pot", random.choice(("pot_brown", "pot_indigo")), random.uniform(0.07, 0.11), random.uniform(0.12, 0.25), (px, pz, top), segs=10, r2=0.06)
        elif kind == "cloth":
            box("bolt", random.choice(("indigo", "nobori_red", "cloth_ochre", "cloth_green")), (0.22, 0.35, 0.08), (px, pz, top + 0.04 + (k % 2) * 0.08), th)
        else:
            for j in range(3):
                blob("dango", random.choice(("dango", "cabbage", "kanban")), 0.04, (px, pz, top + 0.06 + j * 0.08), sub=1)
            cylinder("skewer", "bamboo", 0.008, 0.3, (px, pz, top), segs=4, smooth=False)
    if kind in ("veg", "fish"):  # crates and sacks beside the stall
        taru(*local(x, z, th, 1.15, 0.2))


def kohaku_curtain(cx, cz, r, n=16):
    """Red-and-white striped curtains around a festival square."""
    for k in range(n):
        a0, a1 = k / n * 2 * math.pi, (k + 1) / n * 2 * math.pi
        if k in (3, 4, 11, 12):  # openings
            continue
        mx, mz = cx + math.cos((a0 + a1) / 2) * r, cz + math.sin((a0 + a1) / 2) * r
        L_ = 2 * r * math.sin(math.pi / n)
        box("kohaku", "kohaku_red" if k % 2 else "nobori_white", (L_, 0.04, 1.2), (mx, mz, height(mx, mz) + 0.75),
            -((a0 + a1) / 2 + math.pi / 2))
        cylinder("kohaku_pole", "timber", 0.04, 1.5, (cx + math.cos(a0) * r, cz + math.sin(a0) * r, height(mx, mz)), segs=5, smooth=False)


def dress():
    towns = {t["id"]: t for t in L["towns"]}
    px, pz = pond_at

    # ---------------- The kappa's home: a deep pool fed by a little waterfall, willows trailing in the water,
    # the kappa's hut on stilts with a plank walk and a boat, its cucumber patch, a wayside shrine guarded by
    # stone kappa, lotus, irises and reeds, and fireflies over the water.
    for k in range(30):
        a = k / 30 * 2 * math.pi + random.uniform(-0.1, 0.1)
        if 0.6 < a < 1.6 or random.random() < 0.2:  # the hut's side stays open
            continue
        rr = pond_radius(a) + random.uniform(0.1, 0.5)
        mossy_rock(px + math.cos(a) * rr, pz + math.sin(a) * rr, random.uniform(0.6, 1.4), y=-0.2)
    for k in range(16):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.4, pond_r * 0.8)
        bm = bmesh.new()
        rad = random.uniform(0.2, 0.34)
        notch = random.uniform(0, 2 * math.pi)
        ring = [bm.verts.new((math.cos(notch + 0.35 + k2 / 10 * 5.6) * rad, math.sin(notch + 0.35 + k2 / 10 * 5.6) * rad, 0)) for k2 in range(11)]
        centre = bm.verts.new((0, 0, 0))
        for k2 in range(10):
            bm.faces.new((centre, ring[k2], ring[k2 + 1]))
        place(to_obj(bm, "lily", "lily"), px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.27)
    for k in range(6):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.6, pond_r * 0.7)
        blob("lotus", "lotus", 0.12, (px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.17), sub=1, scale=(1, 1, 0.7))
    waterfall(px - pond_r - 1.6, pz - 1.0, 0.15)
    OCC.append((px - pond_r - 2.2, pz - 1.0, 3.2))
    hut = (px + 2.0, pz + 1.6)
    stilt_hut(*hut, facing(0.55, 0.85))
    OCC.append((hut[0] + 1.5, hut[1] + 2.5, 2.4))
    boat(px - 1.4, pz + 0.6, 0.5)
    for k in range(4):  # stepping stones from the bank to the boat
        f = k / 3
        blob("step", "stone", 0.3, (px - 3.6 + f * 1.8, pz + 3.6 - f * 2.2, -0.24), sub=1, scale=(1.3, 1.1, 0.35), smooth=False)
    hx, hz = px + 5.8, pz - 3.2  # the shrine stands on the far bank, clear of the road
    th = facing(px - hx, pz - hz)
    hokora(hx, hz, th)
    torii(*local(hx, hz, th, 0, 1.0), math.atan2(pz - hz, px - hx) + math.pi / 2, s=0.55)
    for k in range(5):  # a row of stone kappa
        kappa_statue(*local(hx, hz, th, -2.2 + k * 0.55 + (1.2 if k > 1 else 0), 0.3))
    OCC.append((hx, hz, 2.6))
    for tx, tz in ((px + 2.6, pz - 4.9), (px - 5.4, pz + 2.8)):
        toro(tx, tz)
        OCC.append((tx, tz, 0.6))
    fx, fz = px + pond_r + 0.6, pz - 1.2
    toward = math.atan2(pz - fz, px - fx)
    L_rod, elev = 3.4, 0.5
    rod("fishing_rod", "bamboo", 0.035, L_rod, (fx, fz, 0.0), toward, elev)
    tipx, tipz = fx + math.cos(toward) * math.cos(elev) * L_rod, fz + math.sin(toward) * math.cos(elev) * L_rod
    cylinder("line", "black", 0.008, math.sin(elev) * L_rod - 0.05, (tipx, tipz, 0.05), segs=4, smooth=False)
    blob("cucumber", "cucumber", 0.08, (tipx, tipz, 0.05), sub=1, scale=(0.9, 0.9, 2.4))
    for a in (0.2, 1.9, 2.6, 3.2, 3.9, 4.6, 5.3):
        iris_clump(px + math.cos(a) * (pond_radius(a) + 0.8), pz + math.sin(a) * (pond_radius(a) + 0.8))
    for k in range(24):
        a = random.uniform(0, 2 * math.pi)
        rr = pond_radius(a) + random.uniform(-0.15, 0.25)
        cylinder("reed", "reed", 0.025, random.uniform(0.5, 1.0), (px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.28), segs=5, smooth=False)
    for wx, wz in ((px - 6.0, pz + 4.0), (px + 3.0, pz + 7.6), (px - 3.6, pz + 7.0), (px + 7.0, pz + 4.8), (px - 7.4, pz - 3.0)):
        if dist_to(road, wx, wz) < 3.5:  # keep the road clear of the trailing branches
            continue
        willow(wx, wz, 1.15)
        OCC.append((wx, wz, 1.8))
    cucumber_trellis(px + 10.0, pz + 5.0, facing(0, 1), n=5)
    cucumber_trellis(px + 10.0, pz + 8.4, facing(0, 1), n=5)
    OCC.extend([(px + 10.0, pz + 5.0, 3.0), (px + 10.0, pz + 8.4, 3.0)])
    fireflies(px, pz, 7.5, 45)
    for x, z, n, sp in ((-56, 24, 16, 1.7), (-58, 3, 12, 1.4), (-36, 5, 10, 1.3)):
        bamboo_grove(x, z, n=n, spread=sp)
        OCC.append((x, z, sp + 0.6))

    # Farms between the kappa's home and the river: a few farmhouses with gardens and the rice paddies.
    for k, (x, z, turn) in enumerate(((-29.5, 21.5, 0.0), (-23.0, 22.5, -0.2), (-35.5, 36.0, 0.1))):
        th = facing(math.sin(turn), math.cos(turn))
        minka(x, z, th, w=3.1, d=2.4)
        OCC.append((x, z, 3.0))
        gx, gz = local(x, z, th, 3.2, 0.5)
        veg_field(gx, gz, 2.0, 2.4, th)
        OCC.append((gx, gz, 1.8))
        haystack(*local(x, z, th, -2.6, 0.8))
        fence(local(x, z, th, -2.2, 2.4), local(x, z, th, 4.4, 2.4))
    for i in range(3):
        for j in range(2):
            cx, cz = -33 + i * 5.6, 28 + j * 4.2
            if dist_to(river, cx, cz) < RIVER_W + 3.5:
                continue
            paddy(cx, cz, 5.0, 3.6, 0.05)
            OCC.append((cx, cz, 3.4))

    # ---------------- Tanuki's Market: a busy market street. Town houses stand back behind a row of open
    # stalls (vegetables, fish on ice, pottery, cloth, sweets) under coloured awnings; lantern lines cross the
    # street; banners, carts, a tea house, a well, and the clay tanuki at Tanuki's shop.
    houses = []
    kinds = ("veg", "fish", "pottery", "cloth", "sweets")
    for k, (x0, z0) in enumerate(MARKET[::13]):
        i = MARKET.index((x0, z0))
        a, b = MARKET[max(0, i - 2)], MARKET[min(len(MARKET) - 1, i + 2)]
        hd = math.atan2(b[1] - a[1], b[0] - a[0])
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            th = facing(-nx * side, -nz * side)
            sx, sz = x0 + nx * side * 2.35, z0 + nz * side * 2.35
            if dist_to(river, sx, sz) > RIVER_W + 2.5:
                if k == 3 and side == -1:
                    nodate(sx, sz, th)
                else:
                    market_stall(sx, sz, th, kinds[(k * 2 + (side > 0)) % len(kinds)])
                OCC.append((sx, sz, 1.4))
            for row, off in ((0, 4.7), (1, 8.4)):
                bx, bz = x0 + nx * side * off, z0 + nz * side * off
                if dist_to(river, bx, bz) < RIVER_W + 3.0 or dist_to(road, bx, bz) < off - 0.4:
                    continue
                if any(math.hypot(bx - hx2, bz - hz2) < 3.4 for hx2, hz2 in houses):
                    continue
                houses.append((bx, bz))
                machiya(bx, bz, th, w=2.5 + (k % 2) * 0.3, shop=row == 0)
                OCC.append((bx, bz, 2.2))
                if row:
                    continue
                if k == 3 and side == 1:
                    shigaraki_tanuki(*local(bx, bz, th, -0.95, 1.5), th, 1.2)
                    engidai(*local(bx, bz, th, 0.95, 1.55), th)
                elif k == 3:
                    well(*local(bx, bz, th, 0.0, 1.7))
                elif k % 2 == 0:
                    tawara_stack(*local(bx, bz, th, 0.95, 1.55), th)
                nobori(*local(bx, bz, th, -1.35, 1.6), th, ("nobori_red", "nobori_indigo", "nobori_white")[(k + side) % 3])
        if k % 2 == 1:  # lanterns strung across the street
            lantern_line((x0 + nx * 3.6, z0 + nz * 3.6), (x0 - nx * 3.6, z0 - nz * 3.6), n=8, h=2.7)
    for x, z, th in ((-14.5, -2.8, 0.2), (6.5, 2.6, 2.9), (-6.0, 5.2, 0.3)):
        cart(x, z, th)

    # ---------------- Inari Shrine: a tunnel of a thousand torii up the hill, the hall, foxes and lanterns.
    for k in range(int(len(road) * 0.12)):
        i = int(len(road) * 0.43) + k * 2
        if i >= len(road) or road[i][1] < -15.0 and road[i][0] > 19:
            break
        x, z = road[i]
        if not (9 <= x <= 20 and -16 <= z <= -3):
            continue
        torii(x, z, heading(road, i) + math.pi / 2, s=0.95)
    sx, sz = 22.5, -24.5
    th = facing(0, 1)
    shrine_hall(sx, sz, th)
    OCC.append((sx, sz, 4.5))
    for side in (-1, 1):
        fx, fz = sx + side * 2.6, sz + 4.6
        box("pedestal", "stone", (0.6, 0.6, 0.7), (fx, fz, height(fx, fz) + 0.35))
        cylinder("fox", "cloth", 0.22, 0.6, (fx, fz, height(fx, fz) + 0.7), segs=10, r2=0.13)
        blob("fox_head", "cloth", 0.19, (fx, fz, height(fx, fz) + 1.38))
        cylinder("fox_bib", "torii", 0.2, 0.1, (fx, fz, height(fx, fz) + 1.18), segs=10)
        for k in range(4):
            toro(sx + side * (3.6 + k * 0.0), sz + 7.0 + k * 2.4, 1.15)
            OCC.append((sx + side * 3.6, sz + 7.0 + k * 2.4, 0.6))
    sacred_tree(sx + 7.0, sz + 1.0)
    OCC.append((sx + 7.0, sz + 1.0, 3.0))
    shrine_office = (29.5, -18.5)
    machiya(*shrine_office, facing(-0.4, 1), w=3.0, shop=False)
    OCC.append((*shrine_office, 2.4))
    stone_wall((sx - 6, sz - 3), (sx + 6, sz - 3))
    for x, z in ((sx - 9, sz - 2), (sx - 11, sz + 3), (sx + 10, sz - 3), (sx + 12, sz + 4)):
        cedar(x, z, 1.4)
        OCC.append((x, z, 1.4))

    # ---------------- Night Festival: stalls both sides of the street, lantern lines across it, the tower.
    fest = [p for p in road if 33 <= p[0] <= 50]
    for k, (x0, z0) in enumerate(fest[::9]):
        i = road.index((x0, z0))
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            bx, bz = x0 + nx * side * 2.3, z0 + nz * side * 2.3
            th = facing(-nx * side, -nz * side)
            yatai(bx, bz, th, ("indigo", "nobori_red", "nobori_white")[(k + side) % 3],
                  ("fruit_red", "fruit_orange", "chochin")[k % 3])
            OCC.append((bx, bz, 1.6))
        if k % 2 == 0:
            lantern_line((x0 + nx * 3.4, z0 + nz * 3.4), (x0 - nx * 3.4, z0 - nz * 3.4), n=7, h=2.6)
        bx, bz = x0 + nx * 6.5, z0 + nz * 6.5
        if k % 2 and dist_to(road, bx, bz) > 5.0:
            machiya(bx, bz, facing(-nx, -nz), shop=False)
            OCC.append((bx, bz, 2.2))
    yagura(41.0, -7.5)
    kohaku_curtain(41.0, -7.5, 4.4)
    OCC.append((41.0, -7.5, 4.8))
    for k in range(8):
        a = k / 8 * 2 * math.pi
        lx, lz = 41.0 + math.cos(a) * 3.2, -7.5 + math.sin(a) * 3.2
        cylinder("pole", "wood_dark", 0.05, 2.2, (lx, lz, height(lx, lz)), segs=6, smooth=False)
        chochin_red(lx, lz, height(lx, lz) + 2.0, 1.2)

    # ---------------- The gate: a checkpoint, its walls and the guard house.
    (gx, gz), i = at_t(road, 0.975)
    checkpoint_gate(gx, gz, heading(road, i))
    hd = heading(road, i)
    for side in (-1, 1):
        a = (gx - math.sin(hd) * side * 4.0, gz + math.cos(hd) * side * 4.0)
        b = (gx - math.sin(hd) * side * 12.0, gz + math.cos(hd) * side * 12.0)
        stone_wall(a, b, 1.0)
    guard_house(gx - 3.5, gz - 5.0, facing(0, 1))
    OCC.extend([(gx, gz, 4.0), (gx - 3.5, gz - 5.0, 2.0)])

    # ---------------- The bridge where the road crosses the river.
    best = (1e9, None)
    for k, (x, z) in enumerate(road):
        d = dist_to(river, x, z)
        if d < best[0]:
            best = (d, k)
    if best[0] < 1.0:
        x, z = road[best[1]]
        bridge(x, z, heading(road, best[1]))
        BRIDGE.append((x, z))

    # ---------------- Cherry trees along the river, forests on the hills, bushes and rocks.
    def clear(x, z, r):
        # crowns reach out about 1.4 m from the trunk: keep them off the road, where the journey's eye passes
        if dist_to(road, x, z) < 2.9 + r or dist_to(river, x, z) < RIVER_W + 0.9 + r:
            return False
        if pond_dist(x, z) < 1.2 + r:
            return False
        for ox, oz, orr in OCC:
            if math.hypot(x - ox, z - oz) < orr + r:
                return False
        return True

    for k, (x, z) in enumerate(river[::7]):  # a cherry walk on both banks
        i = river.index((x, z))
        a, b = river[max(0, i - 1)], river[min(len(river) - 1, i + 1)]
        h_ = math.atan2(b[1] - a[1], b[0] - a[0])
        for side in (-1, 1):
            cx, cz = x - math.sin(h_) * side * (RIVER_W + 2.6), z + math.cos(h_) * side * (RIVER_W + 2.6)
            if X0 + 1 < cx < X1 - 1 and Z0 + 1 < cz < Z1 - 1 and clear(cx, cz, 0.8):
                cherry(cx, cz, random.uniform(0.95, 1.2))
                OCC.append((cx, cz, 1.0))

    placed, tries = 0, 0
    while placed < 260 and tries < 9000:
        tries += 1
        x, z = random.uniform(X0 + 1, X1 - 1), random.uniform(Z0 + 1, Z1 - 1)
        if not clear(x, z, 0.8):
            continue
        back = z < Z0 + 16
        rr = random.random()
        zone = max(ZONES, key=lambda z_: zone_weight(z_, x, z)) if ZONES else None
        zw = zone_weight(zone, x, z) if zone else 0
        if zone and zw > 0.3:
            if zone["id"] == "market":
                continue  # the market is built up, not wooded
            if zone["id"] == "shrine":
                cedar(x, z, random.uniform(1.2, 1.7))
            elif zone["id"] == "pond":
                (willow if rr < 0.35 else maple if rr < 0.6 else bush)(x, z, random.uniform(0.9, 1.2))
            elif zone["id"] == "festival":
                (cherry if rr < 0.5 else bush)(x, z, random.uniform(0.9, 1.1))
            else:
                (pine if rr < 0.4 else mossy_rock)(x, z, random.uniform(0.9, 1.4))
        elif back:
            (cedar if rr < 0.5 else pine)(x, z, random.uniform(1.0, 1.6))
        elif rr < 0.3:
            cherry(x, z, random.uniform(0.85, 1.15))
        elif rr < 0.5:
            maple(x, z, random.uniform(0.8, 1.1))
        elif rr < 0.62:
            pine(x, z, random.uniform(0.9, 1.3))
        elif rr < 0.85:
            bush(x, z, random.uniform(0.8, 1.3))
        else:
            mossy_rock(x, z, random.uniform(0.8, 1.4))
        OCC.append((x, z, 0.9))
        placed += 1


# ---------------------------------------------------------------- what marks each area

@kit("hydrangea", 3)
def hydrangea(x, z, s=1.0):
    y = height(x, z)
    blob("hydrangea_leaves", "leaf", 0.45 * s, (x, z, y + 0.3 * s), sub=1, scale=(1.3, 1.3, 0.8))
    for k in range(6):
        a = k / 6 * 2 * math.pi + random.uniform(-0.3, 0.3)
        blob("hydrangea", random.choice(("hydrangea_blue", "hydrangea_purple")), 0.17 * s,
             (x + math.cos(a) * 0.38 * s, z + math.sin(a) * 0.38 * s, y + random.uniform(0.45, 0.7) * s), sub=1)


def board_wall(a, b, h=1.6):
    """A dark board fence with a little tiled cap, as round an old town."""
    (ax, az), (bx, bz) = a, b
    hd = math.atan2(bz - az, bx - ax)
    L_ = math.hypot(bx - ax, bz - az)
    mx, mz = (ax + bx) / 2, (az + bz) / 2
    box("board_wall", "board_fence", (L_, 0.15, h), (mx, mz, height(mx, mz) + h / 2), -hd)
    box("board_cap", "tile", (L_ + 0.1, 0.45, 0.1), (mx, mz, height(mx, mz) + h + 0.05), -hd)
    n = max(1, int(L_ / 1.8))
    for k in range(n + 1):
        f = k / n
        px, pz = ax + (bx - ax) * f, az + (bz - az) * f
        box("board_post", "timber", (0.16, 0.2, h + 0.1), (px, pz, height(px, pz) + (h + 0.1) / 2), -hd)


def kido(x, z, hd):
    """A town gate across the road: two posts, a beam, a small tiled roof, a lantern."""
    y = height(x, z)
    px, pz = -math.sin(hd), math.cos(hd)
    for side in (-1, 1):
        box("kido_post", "timber", (0.3, 0.3, 3.0), (x + px * side * 1.7, z + pz * side * 1.7, y + 1.5), -hd)
    box("kido_beam", "timber", (0.3, 3.8, 0.28), (x, z, y + 2.75), -hd)
    gable_roof("kido_roof", "tile", 0.8, 4.0, 0.5, (x, z, y + 2.9), -hd - math.pi / 2, overhang=0.25)
    chochin_red(x, z, y + 2.25, 1.6)


def tamagaki(cx, cz, w, d, th, gap=2.4):
    """The vermilion fence round a shrine, open at the front for the path."""
    y = height(cx, cz)
    for k in range(int(2 * (w + d) / 0.6)):
        t = k * 0.6
        if t < w:
            lx, lf = -w / 2 + t, -d / 2
        elif t < w + d:
            lx, lf = w / 2, -d / 2 + (t - w)
        elif t < 2 * w + d:
            lx, lf = w / 2 - (t - w - d), d / 2
        else:
            lx, lf = -w / 2, d / 2 - (t - 2 * w - d)
        if abs(lf - d / 2) < 0.01 and abs(lx) < gap / 2:
            continue
        px, pz = local(cx, cz, th, lx, lf)
        box("tamagaki", "torii", (0.12, 0.12, 0.9), (px, pz, height(px, pz) + 0.45), th)
    for lf, ln in ((-d / 2, w), (d / 2, w)):
        for half in ((-1, 1) if lf > 0 else (0,)):
            if half == 0:
                px, pz = local(cx, cz, th, 0, lf)
                box("tamagaki_rail", "torii", (ln, 0.1, 0.1), (px, pz, height(px, pz) + 0.8), th)
            else:
                seg = (w - gap) / 2
                px, pz = local(cx, cz, th, half * (gap / 2 + seg / 2), lf)
                box("tamagaki_rail", "torii", (seg, 0.1, 0.1), (px, pz, height(px, pz) + 0.8), th)
    for lx in (-w / 2, w / 2):
        px, pz = local(cx, cz, th, lx, 0)
        box("tamagaki_rail", "torii", (0.1, d, 0.1), (px, pz, height(px, pz) + 0.8), th)


@kit("mountain_rock", 3)
def mountain_rock(x, z, s=1.0):
    y = height(x, z)
    blob("crag", "rock_mountain", 1.1 * s, (x, z, y + 0.4 * s), sub=1, scale=(1.3, 1.1, 1.5), smooth=False)
    if random.random() < 0.5:
        blob("crag_moss", "moss", 0.6 * s, (x, z, y + 1.6 * s), sub=1, scale=(1.3, 1.1, 0.3))


def mark_areas():
    """Strengthen what makes each area itself."""
    px, pz = pond_at
    # The kappa's home is a wetland: pools among reeds and hydrangeas.
    for k in range(7):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(pond_r + 6, pond_r + 12)
        x, z = px + math.cos(a) * rr, pz + math.sin(a) * rr
        if dist_to(road, x, z) < 2.5 or any(math.hypot(x - ox, z - oz) < orr + 1.0 for ox, oz, orr in OCC):
            continue
        bm = bmesh.new()
        rad = random.uniform(1.0, 1.8)
        ring = [bm.verts.new((math.cos(t) * rad * random.uniform(0.85, 1.15) * 1.3, math.sin(t) * rad * random.uniform(0.85, 1.15), 0))
                for t in (k2 / 16 * 2 * math.pi for k2 in range(16))]
        f = bm.faces.new(ring)
        if f.normal.z < 0:
            f.normal_flip()
        depth_colours(place(to_obj(bm, "pool", "water"), x, z, height(x, z) + 0.04, rot=random.uniform(0, math.pi)), 0.95)
        for j in range(10):
            b = random.uniform(0, 2 * math.pi)
            cylinder("reed", "reed", 0.025, random.uniform(0.5, 1.1), (x + math.cos(b) * rad * 1.2, z + math.sin(b) * rad, height(x, z) - 0.05), segs=5, smooth=False)
        OCC.append((x, z, rad + 0.6))
    for k in range(18):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(pond_r + 2.0, pond_r + 13)
        x, z = px + math.cos(a) * rr, pz + math.sin(a) * rr
        if dist_to(road, x, z) < 2.0 or any(math.hypot(x - ox, z - oz) < orr + 0.6 for ox, oz, orr in OCC):
            continue
        hydrangea(x, z, random.uniform(0.9, 1.3))
        OCC.append((x, z, 0.8))
    # The market is a walled town with a gate at each end of its street.
    m0, m1 = MARKET[2], MARKET[-3]
    for (x, z), sign in ((m0, 1), (m1, -1)):
        i = road.index((x, z))
        hd = heading(road, i)
        kido(x, z, hd)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):
            a = (x + nx * side * 2.0, z + nz * side * 2.0)
            b = (x + nx * side * 11.0, z + nz * side * 11.0)
            if dist_to(river, *b) > RIVER_W + 2.0 and dist_to(river, *a) > RIVER_W + 2.0:
                board_wall(a, b)
    # The shrine: a vermilion fence round the hall, and more lanterns up the approach.
    tamagaki(22.5, -24.5, 9.0, 7.6, facing(0, 1))
    for k, (x, z) in enumerate(road):
        zone, w = zone_at(x, z)
        if zone == "shrine" and w > 0.5 and k % 14 == 0:
            hd = heading(road, k)
            nx, nz = -math.sin(hd), math.cos(hd)
            for side in (-1, 1):
                tx, tz = x + nx * side * 1.7, z + nz * side * 1.7
                if not any(math.hypot(tx - ox, tz - oz) < orr * 0.6 for ox, oz, orr in OCC):
                    toro(tx, tz, 0.9)
    # The gate stands in a mountain pass: crags and pines on the slopes.
    gz_ = next(z_ for z_ in ZONES if z_["id"] == "gate")
    for _ in range(26):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(4, gz_["r"] + 3)
        x, z = gz_["at"][0] + math.cos(a) * rr, gz_["at"][1] + math.sin(a) * rr
        if not (X0 + 1 < x < X1 - 1 and Z0 + 1 < z < Z1 - 1) or dist_to(road, x, z) < 4.0:
            continue
        if any(math.hypot(x - ox, z - oz) < orr + 1.0 for ox, oz, orr in OCC):
            continue
        (mountain_rock if random.random() < 0.55 else pine)(x, z, random.uniform(1.0, 1.6))
        OCC.append((x, z, 1.4))


# ---------------------------------------------------------------- the ground's own character

ZONE_BY_ID = {z_["id"]: z_ for z_ in ZONES}


def zone_at(x, z):
    if not ZONES:
        return None, 0.0
    z_ = max(ZONES, key=lambda q: zone_weight(q, x, z))
    return z_["id"], zone_weight(z_, x, z)


def road_surfaces():
    """Paving in the market, stone steps up to the shrine, stepping stones through the kappa's home."""
    # the market: stone slabs wall to wall, laid in rows across the street
    for i in range(0, len(MARKET), 3):
        x0, z0 = MARKET[i]
        if dist_to(river, x0, z0) < RIVER_W + 1.5:
            continue
        hd = heading(MARKET, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for j in range(-5, 6):
            sx, sz = x0 + nx * j * 0.58 + random.uniform(-0.03, 0.03), z0 + nz * j * 0.58
            if dist_to(river, sx, sz) < RIVER_W + 1.0:
                continue
            box("slab", "slab" if (i // 3 + j) % 3 else "slab_dark", (0.56 + random.uniform(-0.04, 0.06), 0.54, 0.06),
                (sx, sz, height(sx, sz) + random.uniform(0.0, 0.025)), -hd)
    for i, (x, z) in enumerate(road):
        zone, w = zone_at(x, z)
        if w < 0.45:
            continue
        hd = heading(road, i)
        if zone == "shrine" and i % 2 == 0:  # stone steps up the hill
            box("step", "step_stone", (0.42, 1.9, 0.09), (x, z, walk_height(x, z) + 0.02), -hd, bevel=0.02)
        elif zone == "pond" and i % 4 == 0 and dist_to(river, x, z) > RIVER_W + 1.0:  # stepping stones
            nx, nz = -math.sin(hd), math.cos(hd)
            off = random.uniform(-0.25, 0.25)
            blob("path_stone", "step_stone", 0.34, (x + nx * off, z + nz * off, walk_height(x, z) + 0.01), sub=1,
                 scale=(1.25, 1.05, 0.22), smooth=False)


GRASS_TALL = {"grass": 1.0, "grass_lush": 1.5, "grass_dark": 1.0, "grass_gold": 1.2}


def grass_tuft(key):
    """A tuft of four flat blades leaning out, dark at the root and light at the tip, at the origin."""
    bm = bmesh.new()
    col, uv = bm.loops.layers.color.new("Col"), bm.loops.layers.uv.new("UVMap")
    material(key)  # makes sure its colour is known
    base = srgb(LEAF_COL[key])
    tall = GRASS_TALL[key]
    tint = random.uniform(0.9, 1.08)
    phase = random.random()
    for k in range(4):
        a = random.uniform(0, 2 * math.pi)
        hh = random.uniform(0.24, 0.46) * tall
        lean = random.uniform(0.18, 0.5)
        ox, oz = math.cos(a) * 0.04, math.sin(a) * 0.04
        side = (-math.sin(a), math.cos(a))  # the blade's width runs across its lean
        pts = []
        for f, wd in ((0.0, 0.03), (0.55, 0.02), (1.0, 0.0)):
            out = math.sin(lean) * hh * f ** 1.6  # it bends more towards the tip
            cx, cz = ox + math.cos(a) * out, oz + math.sin(a) * out
            cy = -0.03 + math.cos(lean) * hh * f
            pts.append([B(cx + side[0] * wd / 2, cz + side[1] * wd / 2, cy),
                        B(cx - side[0] * wd / 2, cz - side[1] * wd / 2, cy)])
        v0, v1 = bm.verts.new(pts[0][0]), bm.verts.new(pts[0][1])
        m0, m1 = bm.verts.new(pts[1][0]), bm.verts.new(pts[1][1])
        tip = bm.verts.new(pts[2][0])
        frac_of = {v0: 0.0, v1: 0.0, m0: 0.55, m1: 0.55, tip: 1.0}
        for face in (bm.faces.new((v0, v1, m1, m0)), bm.faces.new((m0, m1, tip))):
            for loop in face.loops:
                f = frac_of[loop.vert]
                shade = (0.7 + 0.3 * f ** 0.8) * tint  # (in sRGB, so a gentle range is already a clear change)
                warm = 0.1 * f  # tips a touch lighter and yellower, as if catching the sun
                loop[col] = (min(1, base[0] * shade + warm * 0.6), min(1, base[1] * shade + warm * 0.5),
                             min(1, base[2] * shade), 1.0)
                loop[uv].uv = (phase, f)  # the wind's phase and weight
    n = len(bm.verts)
    ob = to_obj(bm, key, key)
    ob.data.normals_split_custom_set_from_vertices([(0.0, 0.0, 1.0)] * n)
    ob["painted"] = True
    return ob


def flower(key):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=0, radius=0.05)
    bmesh.ops.translate(bm, vec=Vector((0, 0, 0.06)), verts=bm.verts)
    return to_obj(bm, key, key)


for _key in GRASS_TALL:
    KIT[_key] = (lambda x, z, s, key=_key: grass_tuft(key), 3)
for _key in ("clover", "flower_yellow", "flower_pink", "flower_violet", "flower_red"):
    KIT[_key] = (lambda x, z, s, key=_key: flower(key), 1)


def ground_cover():
    """Tufts of grass everywhere but the road and water (lush by the kappa's pool, golden by the gate, dark
    under the cedars), clover and little flowers, and puddles in the wet ground of the kappa's home. The
    tufts and flowers are kit copies (see kit)."""
    for _ in range(9000):
        x, z = random.uniform(X0 + 0.5, X1 - 0.5), random.uniform(Z0 + 0.5, Z1 - 0.5)
        if dist_to(road, x, z) < 1.3 or water_dist(x, z) < RIVER_W + 0.6 or pond_dist(x, z) < 0.6:
            continue
        if any(math.hypot(x - ox, z - oz) < orr * 0.8 for ox, oz, orr in OCC):
            continue
        zone, w = zone_at(x, z)
        zd = ZONE_BY_ID.get(zone, {})
        if (zone == "market" or zd.get("bare")) and w > 0.4:
            continue
        if RIM and height(x, z) > RIM["h"] * 0.55:
            continue  # the high woods are left to the trees
        key = zd.get("grass") or {"pond": "grass_lush", "shrine": "grass_dark", "gate": "grass_gold"}.get(zone, "grass")
        key = key if w > 0.35 else "grass"
        y = height(x, z)
        PLACED.append((key, random.randrange(3), x, y, z, random.uniform(0, 2 * math.pi), random.uniform(0.85, 1.15)))
        if random.random() < zd.get("flowers", 0.14 if zone in ("pond", "gate") else 0.045):
            if zd.get("flower_kinds"):  # a zone's own wildflowers
                fk = random.choice(zd["flower_kinds"])
            else:
                fk = "clover" if zone == "pond" or random.random() < 0.5 else "flower_yellow"
            PLACED.append((fk, 0, x + 0.12, y, z, 0.0, 1.0))
    # puddles in the kappa's wet ground
    px, pz = pond_at
    for _ in range(10):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(pond_r + 2.5, pond_r + 9)
        x, z = px + math.cos(a) * rr, pz + math.sin(a) * rr
        if dist_to(road, x, z) < 1.5 or any(math.hypot(x - ox, z - oz) < orr for ox, oz, orr in OCC):
            continue
        # Keep the same random draws for the later foliage and kit, even without a pond.
        ring = [(math.cos(t) * random.uniform(0.35, 0.6) * 1.4, math.sin(t) * random.uniform(0.35, 0.6), 0)
                for t in (k / 12 * 2 * math.pi for k in range(12))]
        turn = random.uniform(0, math.pi)
        if not PONDS:
            continue  # The no-pond sentinel would destroy position precision across the last tile.
        bm = bmesh.new()
        bm.faces.new([bm.verts.new(v) for v in ring])
        for f in bm.faces:
            if f.normal.z < 0:
                f.normal_flip()
        depth_colours(place(to_obj(bm, "puddle", "water"), x, z, height(x, z) + 0.03, rot=turn), 0.9)


# ---------------------------------------------------------------- build, join, export

# ---------------------------------------------------------------- towns: each its own file, ringed by woods

def free(x, z, r, road_gap=2.6):
    """Room for something of radius r: off the road and the water, clear of what is already there."""
    if not (X0 + 1 < x < X1 - 1 and Z0 + 1 < z < Z1 - 1):
        return False
    if dist_to(road, x, z) < road_gap + r or water_dist(x, z) < RIVER_W + 0.8 + r or pond_dist(x, z) < 0.9 + r:
        return False
    return not any(math.hypot(x - ox, z - oz) < orr + r for ox, oz, orr in OCC)


def bridges():
    """A bridge wherever the road crosses the stream."""
    near = [dist_to(river, x, z) for x, z in road]
    for k in range(1, len(road) - 1):
        if near[k] < 0.9 and near[k] <= near[k - 1] and near[k] <= near[k + 1]:
            if all(math.hypot(road[k][0] - bx, road[k][1] - bz) > 6 for bx, bz in BRIDGE):
                bridge(road[k][0], road[k][1], heading(road, k))
                BRIDGE.append(road[k])


def rim_woods(kinds, step=2.6, back=None):
    """The woods on the high ground round the town: what closes it in, so that it is all you see. `back`: a
    (low, high) scale for the trees behind the town (z < 0), growing towards the back edge: a tall old forest
    where the map's camera looks over it, kept low in front where it would hide the town."""
    edge_w = RIM["width"]
    z = Z0 + 0.8
    while z < Z1 - 0.8:
        x = X0 + 0.8
        while x < X1 - 0.8:
            jx, jz = x + random.uniform(-1.0, 1.0), z + random.uniform(-1.0, 1.0)
            edge = min(jx - X0, X1 - jx, jz - Z0, Z1 - jz)
            if edge < edge_w * 0.95 and random.random() < 0.85 and free(jx, jz, 0.9, 3.4):
                kind = kinds[random.randrange(len(kinds))]  # (drawn in this order, so other towns come out as before)
                s = random.uniform(0.9, 1.5)
                if back and jz < 0:
                    s = s + (random.uniform(*back) - s) * smoothstep(0.0, Z0 * 0.6, jz)
                kind(jx, jz, s)
                OCC.append((jx, jz, 1.0))
            x += step
        z += step


def scatter(zone_id, kinds, n, r=0.9, s=(0.85, 1.2)):
    z_ = ZONE_BY_ID[zone_id]
    placed = tries = 0
    while placed < n and tries < n * 40:
        tries += 1
        a, rr = random.uniform(0, 2 * math.pi), z_["r"] * math.sqrt(random.random())
        x, z = z_["at"][0] + math.cos(a) * rr, z_["at"][1] + math.sin(a) * rr
        if zone_at(x, z)[0] != zone_id or not free(x, z, r):
            continue
        kinds[random.randrange(len(kinds))](x, z, random.uniform(*s))
        OCC.append((x, z, r))
        placed += 1


def tall_falls(x, z, toward, top, wide=1.0):
    """A waterfall dropping from the crag at (x, z) down into the pool in direction `toward`: a sheet of white
    streaks between mossy boulders, spray where it lands. `wide` widens the sheet; the rock face grows with
    the drop, so a tall fall has cliffs all the way up."""
    px_, pz_ = -math.sin(toward), math.cos(toward)
    for k in range(int(16 * max(1.0, top / 4.0) * wide)):  # the rock face either side and behind
        side = random.choice((-1, 1))
        off = side * random.uniform(1.0, 3.2) * wide
        back = random.uniform(-0.6, 1.2)
        s = random.uniform(1.1, 2.0)
        off += side * (s * 0.75 + 0.3 * wide)  # each boulder clear of the falling water, so none hides part of it
        bx, bz = x + px_ * off - math.cos(toward) * back, z + pz_ * off - math.sin(toward) * back
        near = pz_ * off > 0.5  # on the side the map looks from: kept low, so it does not hide the water behind it
        key, by = random.choice(("moss_stone", "stone_dark")), random.uniform(-0.2, top - 0.8)
        if near:
            by, s = min(by, top * 0.3), s * 0.8
        blob("cliff", key, s, (bx, bz, by), sub=1, scale=(1.1, 1.0, 1.2), smooth=False)
        if random.random() < 0.6:
            my = top - random.uniform(0.0, 1.5)
            blob("cliff_moss", "moss", s * 0.7, (bx, bz, min(my, by + s * 0.9) if near else my), sub=1, scale=(1.3, 1.1, 0.35))
    for k in range(int(13 * wide)):  # (the draws its streaks once took, so the town's later draws are as they were)
        random.uniform(-0.04, 0.04), random.uniform(0.0, 0.7), random.uniform(0, 0.15), random.uniform(0, 0.15)
    land = falls_sheet(x, z, toward, top, 1.8 * wide)
    fx, fz = x + math.cos(toward) * (land - 0.3), z + math.sin(toward) * (land - 0.3)  # the foam where it lands
    for k in range(int(22 * wide)):  # churned water just under the surface, seen through it as pale billows
        r = random.uniform(0.15, 0.36)
        blob("foam", "foam", r,
             (fx + px_ * random.uniform(-1.4, 1.4) * wide + math.cos(toward) * random.uniform(-0.3, 0.9),
              fz + pz_ * random.uniform(-1.4, 1.4) * wide + math.sin(toward) * random.uniform(-0.3, 0.9),
              WATER_LEVEL - 0.12 - r * 0.35 - random.uniform(0, 0.3) * 0.1), sub=1, scale=(1.3, 1.3, 0.6))


def fall_path(x, z, tx, tz, top, speed):
    """Where water thrown off a brink at (x, z, top) along (tx, tz) goes: it drops in an arc, and where it meets
    the slope below it slides down over it, until it is in the pool. A list of (out, y, sliding)."""
    out, y, vo, vy = 0.0, top, speed, 0.0
    pts = [(out, y, 0.0)]
    dt = 0.01
    for _ in range(3000):
        out_n = out + vo * dt
        vy -= 9.8 * dt
        y_n = y + vy * dt
        g = height(x + tx * out_n, z + tz * out_n)
        sliding = 0.0
        if y_n < g + 0.08 and g < WATER_LEVEL + 0.03:  # it has reached the pool
            pts.append((out_n, WATER_LEVEL - 0.05, 1.0))
            break
        if g > WATER_LEVEL and y_n < g + 0.08:  # on the slope: it runs down over the ground
            y_n = g + 0.08
            vy = min(0.0, (y_n - y) / dt)
            vo = min(4.0, vo + 2.0 * dt)
            sliding = 1.0
        out, y = out_n, y_n
        pts.append((out, y, sliding))
        if y <= WATER_LEVEL - 0.05 or out > 14:
            break
    return pts


def falls_sheet(x, z, toward, top, span):
    """A fall's water as one sheet, `span` metres wide: it runs over the brink at (x, z, top), is thrown a little
    out from it and drops in an arc, sliding down the slope wherever it meets it, spreading and tearing into
    strands before it plunges into the pool, where spray rises and a ring of churned foam spreads out. u runs
    across the sheet in metres and v down it (both divided by UV_SPAN); the colours hold how much water there is
    (r, 0 to 1), how white it has churned (g) and whether it is spray (b). It draws on its own random numbers,
    so the town's are untouched."""
    rng = random.Random(int(x * 1000) * 7919 + int(z * 1000))
    tx, tz = math.cos(toward), math.sin(toward)
    ax, az = -math.sin(toward), math.cos(toward)
    cols = max(6, int(span / 0.12))
    # each strand of the sheet a little fuller or thinner, thrown a little further or less (smoothed across)
    raw = [rng.random() for _ in range(cols + 3)]
    full = [0.45 + 0.55 * (raw[i] + raw[i + 1] + raw[i + 2]) / 3 for i in range(cols + 1)]
    throw = [0.75 + 0.5 * rng.random() for _ in range(cols + 1)]
    lip = height(x, z)
    if lip < top - 0.6:
        # the brink stands in the air: build the crag it pours off, a wall of boulders up to it, and one above
        # behind it that the stream comes out from under (with the global random numbers put back after)
        saved = random.getstate()
        random.seed(rng.random())
        y = lip + 0.3
        while True:
            last = y >= top - 1.3
            for a in (-0.42, 0.0, 0.42):
                r = rng.uniform(0.75, 1.0)
                back = r * 1.05 + 0.15
                cy = top - r * 0.95 if last else y
                blob("brink_rock", rng.choice(("moss_stone", "stone_dark")), r,
                     (x - tx * back + ax * a * span * 1.1, z - tz * back + az * a * span * 1.1, cy),
                     sub=1, scale=(1.15, 1.15, 1.0), smooth=False)
            if last:
                break
            y += 1.0
        for a in (-0.3, 0.3):
            r = rng.uniform(0.9, 1.1)
            blob("brink_rock", "moss_stone", r, (x - tx * (2.2 + r * 0.6) + ax * a * span, z - tz * (2.2 + r * 0.6) + az * a * span,
                                          top + 0.45 - r * 0.6), sub=1, scale=(1.2, 1.2, 1.0), smooth=False)
            blob("brink_moss", "moss", r * 0.8, (x - tx * (2.2 + r * 0.6) + ax * a * span, z - tz * (2.2 + r * 0.6) + az * a * span,
                                                top + 0.45 + r * 0.25), sub=1, scale=(1.3, 1.2, 0.35))
        random.setstate(saved)
    rows = 30
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")
    uv = bm.loops.layers.uv.new("UVMap")
    grid, info, lands = [], [], []
    for i in range(cols + 1):
        a = i / cols - 0.5  # across, -0.5 to 0.5
        sx, sz = x + ax * a * span, z + az * a * span
        path = fall_path(sx, sz, tx, tz, top, 0.9 * throw[i])
        dist = [0.0]
        for (o0, y0, _), (o1, y1, _) in zip(path, path[1:]):
            dist.append(dist[-1] + math.hypot(o1 - o0, y1 - y0))
        total = dist[-1] or 1.0
        lands.append(path[-1][0])
        # first the stream on top, running to the brink: from where it comes out of the ground behind (or, if the
        # ground there lies lower, from a little way back, fading in), then down the path at even steps
        back = 2.2  # (under the crag's top boulders, when it was built)
        for b in (0.3, 0.6, 0.9, 1.2, 1.6, 2.0, 2.2):
            if height(sx - tx * b, sz - tz * b) > top - 0.02:
                back = b
                break
        steps = [(-back + (back - 0.15) * q / 3, top + 0.03 - 0.01 * q / 3, 0.0, 0.0, 0.15 * q) for q in range(4)]
        brink_in = height(sx - tx * back, sz - tz * back) > top - 0.02  # it comes out of the ground: no edge shows
        k = 0
        for r in range(rows + 1):
            d = total * r / rows
            while k < len(dist) - 2 and dist[k + 1] < d:
                k += 1
            t = (d - dist[k]) / max(1e-6, dist[k + 1] - dist[k])
            o = path[k][0] + (path[k + 1][0] - path[k][0]) * t
            y = path[k][1] + (path[k + 1][1] - path[k][1]) * t
            slide = max(path[k][2], path[k + 1][2])
            steps.append((o, y, r / rows, slide, 0.15 + d))
        col_verts, col_info = [], []
        for j, (o, y, f, slide, run) in enumerate(steps):
            w = span * (1 + 0.3 * f * f) + 0.1 * math.sin(i * 2.3)  # the sheet spreads as it falls
            px, pz = x + tx * o + ax * a * w, z + tz * o + az * a * w
            col_verts.append(bm.verts.new(B(px, pz, y)))
            edge = smoothstep(0.0, 0.16, 0.5 - abs(a))
            thin = 1 - 0.3 * smoothstep(0.5, 1.0, f) * (1 - full[i])  # thinner strands low down, but none gives out
            water = max(0.0, min(1.0, edge * full[i] ** 0.5 * thin))
            if j < 4:  # the smooth stream over the brink
                water *= 0.85 if j or brink_in else 0.0
            churn = 0.12 if j < 4 else min(1.0, 0.3 + 0.7 * smoothstep(0.0, 0.7, f) + 0.35 * slide)
            col_info.append((water, churn, ((a + 0.5) * w + 1.0) / UV_SPAN, (run + 1.0) / UV_SPAN))
        grid.append(col_verts)
        info.append(col_info)
    for i in range(cols):
        for j in range(len(grid[i]) - 1):
            quad = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            face = bm.faces.new([grid[ii][jj] for ii, jj in quad])
            for loop, (ii, jj) in zip(face.loops, quad):
                water, churn, u, v = info[ii][jj]
                loop[col] = (water, churn, 0.0, 1.0)
                loop[uv].uv = (u, v)
    land = sorted(lands)[len(lands) // 2]
    drop = top - WATER_LEVEL
    # spray: crossed veils standing where it plunges, thickest low down in the middle
    lx, lz = x + tx * land, z + tz * land
    for k in range(4):  # (faint, and fading out to every edge and at the ground, so they read as a haze)
        b = toward + math.pi / 2 + (k - 1.5) * 0.6
        bx, bz = math.cos(b), math.sin(b)
        half = span * (0.45 + 0.08 * k)
        h = 0.8 + 0.3 * drop / 4
        vs = []
        for i in range(7):
            a = i / 6 * 2 - 1
            vs.append([bm.verts.new(B(lx + bx * a * half, lz + bz * a * half, WATER_LEVEL + hy)) for hy in (0.0, h * 0.45, h)])
        for i in range(6):
            for m in range(2):
                face = bm.faces.new((vs[i][m], vs[i + 1][m], vs[i + 1][m + 1], vs[i][m + 1]))
                for loop in face.loops:
                    ii = next(ii for ii in (i, i + 1) if loop.vert in vs[ii])
                    mm = vs[ii].index(loop.vert)
                    a = ii / 6 * 2 - 1
                    thick = (1 - abs(a) ** 1.5) * (0.25, 0.4, 0.0)[mm]
                    loop[col] = (thick, 1.0, 1.0, 1.0)
                    # (v grows upwards here, so as the app runs the streaks down the sheet, the spray rises)
                    loop[uv].uv = ((ii * half / 3 + 1.0 + k * 1.3) / UV_SPAN, (1.0 + (0.0, h * 0.45, h)[mm]) / UV_SPAN)
    to_obj(bm, "cascade", "cascade")["painted"] = True
    # the churned water spreading out over the pool from where it lands: white at the middle, thinning to nothing at
    # its edge (no rim), its streaks running outwards (v grows with the distance out)
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")
    uv = bm.loops.layers.uv.new("UVMap")
    ring = []
    radii = (0.0, 0.25, 0.5, 0.75, 1.0)  # (the middle is one point, used once)
    for q, rr in enumerate(radii):
        row = []
        for k in range(25 if rr else 1):
            a = k / 24 * 2 * math.pi
            ca, sa = math.cos(a), math.sin(a)
            # stretched across the fall, and pushed out ahead of it
            ox = ax * ca * span * 1.05 + tx * (sa * span * 0.7 + 0.35 * rr)
            oz = az * ca * span * 1.05 + tz * (sa * span * 0.7 + 0.35 * rr)
            row.append((bm.verts.new(B(lx + ox * rr, lz + oz * rr, WATER_LEVEL + 0.015)),
                        (1 - rr) ** 1.6 * 0.95, (k / 24 * span * 4 + 1.0) / UV_SPAN, (rr * span * 8 + 1.0) / UV_SPAN))  # (v long: the streaks spread slowly)
        ring.append(row)
    for q in range(len(radii) - 1):
        for k in range(24):
            if q == 0:
                cells = (ring[0][0], ring[1][k], ring[1][k + 1])
            else:
                cells = (ring[q][k], ring[q + 1][k], ring[q + 1][k + 1], ring[q][k + 1])
            face = bm.faces.new([c[0] for c in cells])
            for loop, c in zip(face.loops, cells):
                loop[col] = (c[1], 1.0, 0.0, 1.0)
                loop[uv].uv = (c[2], c[3])
    to_obj(bm, "plunge", "cascade")["painted"] = True
    return land


def kakashi(x, z, th):
    """A scarecrow: a pole, a cross-piece in an old coat, a straw hat."""
    y = height(x, z)
    cylinder("kakashi_pole", "bamboo", 0.035, 1.6, (x, z, y - 0.05), segs=5, smooth=False)
    box("kakashi_arms", "bamboo", (1.1, 0.05, 0.05), (x, z, y + 1.15), th)
    box("kakashi_coat", "indigo", (0.55, 0.16, 0.5), (x, z, y + 0.95), th)
    blob("kakashi_head", "cloth", 0.13, (x, z, y + 1.42), sub=1)
    cylinder("kakashi_hat", "straw", 0.3, 0.16, (x, z, y + 1.5), segs=12, r2=0.04)


def sacred_rock(x, z, s=1.0):
    """A great rock bound with a straw rope and paper streamers: a kami's seat by the falls."""
    y = height(x, z)
    blob("great_rock", "moss_stone", 1.0 * s, (x, z, y + 0.55 * s), sub=2, scale=(1.3, 1.1, 0.95), smooth=False)
    blob("great_rock_moss", "moss", 0.8 * s, (x, z, y + 1.25 * s), sub=1, scale=(1.4, 1.2, 0.3))
    cylinder("shimenawa", "rope", 1.18 * s, 0.14, (x, z, y + 0.75 * s), segs=18)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        box("shide", "shide", (0.1, 0.02, 0.28), (x + math.cos(a) * 1.22 * s, z + math.sin(a) * 1.22 * s, y + 0.58 * s), -a)


def boardwalk(points, y=-0.15):
    """A plank walk on posts across the marsh."""
    line = resample(points, 0.55)
    for k in range(len(line) - 1):
        (ax, az), (bx, bz) = line[k], line[k + 1]
        hd = math.atan2(bz - az, bx - ax)
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        box("walk_plank", "wood", (0.5, 0.95, 0.07), (mx, mz, max(y, height(mx, mz) + 0.05)), -hd)
        if k % 3 == 0:
            for side in (-1, 1):
                cylinder("walk_post", "timber", 0.045, 0.7,
                         (mx - math.sin(hd) * side * 0.45, mz + math.cos(hd) * side * 0.45, -0.55), segs=5, smooth=False)


def pond_life(p, rocks=24, lilies=14, lotus=6, reeds=22, irises=6, open_from=None):
    """What lives round a pool: mossy stones on its banks (but where it is left open), lily pads, lotus,
    irises and reeds."""
    px, pz = p["at"]
    for k in range(rocks):
        a = k / rocks * 2 * math.pi + random.uniform(-0.1, 0.1)
        if (open_from and open_from[0] < a < open_from[1]) or random.random() < 0.2:
            continue
        rr = pond_radius(a, p) + random.uniform(0.1, 0.5)
        mossy_rock(px + math.cos(a) * rr, pz + math.sin(a) * rr, random.uniform(0.6, 1.4), y=-0.2)
    for k in range(lilies):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.4, p["r"] * 0.8)
        bm = bmesh.new()
        rad = random.uniform(0.2, 0.34)
        notch = random.uniform(0, 2 * math.pi)
        ring = [bm.verts.new((math.cos(notch + 0.35 + k2 / 10 * 5.6) * rad, math.sin(notch + 0.35 + k2 / 10 * 5.6) * rad, 0))
                for k2 in range(11)]
        centre = bm.verts.new((0, 0, 0))
        for k2 in range(10):
            bm.faces.new((centre, ring[k2], ring[k2 + 1]))
        place(to_obj(bm, "lily", "lily"), px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.27)
    for k in range(lotus):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.6, p["r"] * 0.7)
        blob("lotus", "lotus", 0.12, (px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.17), sub=1, scale=(1, 1, 0.7))
    for k in range(irises):
        a = random.uniform(0, 2 * math.pi)
        x, z = px + math.cos(a) * (pond_radius(a, p) + 0.8), pz + math.sin(a) * (pond_radius(a, p) + 0.8)
        if dist_to(road, x, z) > 1.6:
            iris_clump(x, z)
    for k in range(reeds):
        a = random.uniform(0, 2 * math.pi)
        rr = pond_radius(a, p) + random.uniform(-0.15, 0.25)
        cylinder("reed", "reed", 0.025, random.uniform(0.5, 1.1), (px + math.cos(a) * rr, pz + math.sin(a) * rr, -0.28),
                 segs=5, smooth=False)


# ---------------------------------------------------------------- the wild things of the kappa's country

@kit("fern", 3)
def fern(x, z, s=1.0):
    """A clump of fern: arching fronds spread out from the middle, a few younger ones standing up inside."""
    y = height(x, z)
    n = random.randint(7, 9)
    for k in range(n):
        a = k / n * 2 * math.pi + random.uniform(-0.2, 0.2)
        ln = random.uniform(0.85, 1.15) * s
        f = blob("fern", "fern", 0.11 * ln, (x + math.cos(a) * 0.3 * ln, z + math.sin(a) * 0.3 * ln, y + 0.2 * ln), sub=1,
                 scale=(3.2, 0.9, 0.3))
        f.rotation_euler = (0, -random.uniform(0.35, 0.6), -a)  # (Blender's y is the map's -z)
    for k in range(3):
        a = random.uniform(0, 2 * math.pi)
        f = blob("fern", "fern", 0.08 * s, (x + math.cos(a) * 0.08 * s, z + math.sin(a) * 0.08 * s, y + 0.3 * s), sub=1,
                 scale=(3.0, 0.8, 0.3))
        f.rotation_euler = (0, -1.1, -a)


@kit("susuki", 3)
def susuki(x, z, s=1.0):
    """Japanese pampas grass: a fountain of long thin leaves and pale silky plumes nodding over it."""
    y = height(x, z)
    for k in range(12):
        a = random.uniform(0, 2 * math.pi)
        rod("susuki_leaf", "susuki_leaf", 0.025 * s, random.uniform(0.7, 1.1) * s, (x, z, y - 0.05), a,
            random.uniform(0.9, 1.3), segs=4)
    for k in range(6):
        a = random.uniform(0, 2 * math.pi)
        el = random.uniform(1.1, 1.4)
        ln = random.uniform(1.1, 1.5) * s
        rod("susuki_stem", "susuki_leaf", 0.012 * s, ln, (x, z, y - 0.05), a, el, segs=4)
        ex, ez, ey = x + math.cos(a) * math.cos(el) * ln, z + math.sin(a) * math.cos(el) * ln, y + math.sin(el) * ln
        blob("susuki_plume", "susuki", 0.07 * s, (ex + math.cos(a) * 0.08 * s, ez + math.sin(a) * 0.08 * s, ey + 0.05 * s),
             sub=1, scale=(1.0, 1.0, 3.2))


@kit("zelkova", 3)
def zelkova(x, z, s=1.0):
    """A great zelkova standing alone in the fields: a short trunk forking into upswept limbs, and a broad
    crown like an opened fan."""
    y = height(x, z)
    cylinder("trunk", "cedar_bark", 0.28 * s, 1.6 * s, (x, z, y - 0.1), segs=10, r2=0.22 * s)
    for k in range(4):
        a = k / 4 * 2 * math.pi + random.uniform(-0.3, 0.3)
        rod("limb", "cedar_bark", 0.12 * s, 2.0 * s, (x, z, y + 1.4 * s), a, 1.05, segs=7)
    for k in range(7):
        a = k / 7 * 2 * math.pi + random.uniform(-0.2, 0.2)
        blob("crown", "zelkova", random.uniform(1.0, 1.3) * s,
             (x + math.cos(a) * 1.9 * s, z + math.sin(a) * 1.9 * s, y + random.uniform(3.4, 4.0) * s), scale=(1.2, 1.2, 0.75))
    blob("crown", "zelkova", 1.5 * s, (x, z, y + 4.3 * s), scale=(1.3, 1.3, 0.7))


@kit("persimmon", 2)
def persimmon(x, z, s=1.0):
    """A persimmon tree by the house, hung with orange fruit."""
    y = height(x, z)
    cylinder("trunk", "wood_dark", 0.13 * s, 1.4 * s, (x, z, y - 0.1), segs=8, r2=0.1 * s)
    for k in range(3):
        a = k * 2.1 + random.random()
        blob("crown", "persimmon_leaf", random.uniform(0.7, 0.85) * s,
             (x + math.cos(a) * 0.45 * s, z + math.sin(a) * 0.45 * s, y + random.uniform(1.8, 2.2) * s), scale=(1.15, 1.15, 0.85))
    for k in range(10):
        a, up = random.uniform(0, 2 * math.pi), random.uniform(-0.6, 0.4)
        blob("fruit", "persimmon", 0.08 * s, (x + math.cos(a) * math.cos(up) * 1.0 * s, z + math.sin(a) * math.cos(up) * 1.0 * s,
                                              y + 2.0 * s + math.sin(up) * 0.8 * s), sub=1, scale=(1, 1, 0.8))


@kit("mushrooms", 3)
def mushrooms(x, z, s=1.0):
    """A ring of little mushrooms in the moss."""
    y = height(x, z)
    for k in range(random.randint(3, 5)):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.0, 0.25) * s
        mx, mz = x + math.cos(a) * rr, z + math.sin(a) * rr
        h = random.uniform(0.08, 0.18) * s
        cylinder("mushroom_stem", "mushroom_stem", 0.022 * s, h, (mx, mz, y - 0.02), segs=6, smooth=False)
        blob("mushroom_cap", random.choice(("mushroom_cap", "mushroom_cap", "mushroom_stem")), random.uniform(0.05, 0.08) * s,
             (mx, mz, y + h), sub=1, scale=(1.0, 1.0, 0.55))


mushrooms_ = mushrooms  # (for where a count is called `mushrooms`)


def fallen_log(x, z, th, s=1.0):
    """A great old trunk lying in the forest, grown over with moss, mushrooms and fern."""
    y = height(x, z)
    ln = 4.2 * s
    sx, sz = x - math.cos(th) * ln / 2, z - math.sin(th) * ln / 2
    rod("log", "cedar_bark", 0.36 * s, ln, (sx, sz, y + 0.28 * s), th, 0.0, segs=10)
    for k in range(5):
        f = (k + 0.5) / 5
        blob("log_moss", "moss", 0.3 * s, (sx + math.cos(th) * ln * f, sz + math.sin(th) * ln * f, y + 0.58 * s), sub=1,
             scale=(1.5, 1.2, 0.35))
    blob("root_plate", "cedar_bark", 0.6 * s, (sx, sz, y + 0.45 * s), sub=1, scale=(0.4, 1.3, 1.2))
    for k in range(2):
        side = 1 if k else -1
        mushrooms(x - math.sin(th) * side * 0.5 * s, z + math.cos(th) * side * 0.5 * s, 0.9)
        fern(x + math.cos(th) * side * 1.2 * s - math.sin(th) * side * 0.7, z + math.sin(th) * side * 1.2 * s + math.cos(th) * side * 0.7,
             random.uniform(0.9, 1.2))


def stump(x, z, s=1.0):
    y = height(x, z)
    cylinder("stump", "cedar_bark", 0.4 * s, 0.5 * s, (x, z, y - 0.1), segs=10, r2=0.34 * s)
    cylinder("stump_top", "wood", 0.33 * s, 0.03, (x, z, y + 0.39 * s), segs=10, smooth=False)
    blob("stump_moss", "moss", 0.22 * s, (x + 0.2 * s, z, y + 0.3 * s), sub=1, scale=(1.3, 1.1, 0.4))


def heron(x, z, th, y=None):
    """A grey heron (here white, an egret) standing in the shallows on its long legs."""
    y = height(x, z) if y is None else y
    for side in (-1, 1):
        lx, lz = local(x, z, th, side * 0.05, 0)
        cylinder("heron_leg", "black", 0.012, 0.42, (lx, lz, y - 0.05), segs=4, smooth=False)
    fwd = math.pi / 2 - th  # the map direction it faces
    bx, bz = local(x, z, th, 0, -0.08)
    rod("heron_body", "heron", 0.13, 0.42, (bx, bz, y + 0.5), fwd, 0.35, segs=8)
    rod("heron_tail", "heron", 0.07, 0.2, (bx, bz, y + 0.5), fwd + math.pi, -0.3, segs=6)
    nx, nz = local(x, z, th, 0, 0.28)
    rod("heron_neck", "heron", 0.035, 0.34, (nx, nz, y + 0.62), fwd, 1.25, segs=5)
    hx, hz = local(x, z, th, 0, 0.36)
    blob("heron_head", "heron", 0.055, (hx, hz, y + 0.96), sub=1)
    rod("heron_beak", "beak", 0.015, 0.2, (*local(x, z, th, 0, 0.39), y + 0.96), fwd, -0.15, segs=4)


def rock_island(x, z, s=1.0):
    """A little island of mossy rocks in the pond with a pine leaning out over the water."""
    for k in range(6):
        a, rr = k / 6 * 2 * math.pi + random.uniform(-0.3, 0.3), random.uniform(0.3, 0.8) * s
        r = random.uniform(0.6, 0.9) * s
        blob("island_rock", random.choice(("moss_stone", "stone_dark")), r, (x + math.cos(a) * rr, z + math.sin(a) * rr, -0.45),
             sub=1, scale=(1.2, 1.1, 0.8), smooth=False)
    blob("island_rock", "moss_stone", 0.9 * s, (x, z, -0.2), sub=1, scale=(1.3, 1.2, 0.9), smooth=False)
    top = -0.2 + 0.9 * s * 0.9
    blob("island_moss", "moss", 0.7 * s, (x, z, top - 0.12), sub=1, scale=(1.3, 1.2, 0.35))
    pine(x + 0.2, z - 0.1, 0.9 * s, y=top - 0.05)
    for k in range(14):  # reeds at its foot
        a = random.uniform(0, 2 * math.pi)
        rr = random.uniform(1.0, 1.4) * s
        cylinder("reed", "reed", 0.025, random.uniform(0.5, 1.0), (x + math.cos(a) * rr, z + math.sin(a) * rr, -0.28),
                 segs=5, smooth=False)


def wild_floor(zone_id, logs, stumps, ferns, mushrooms):
    """The floor of a wood: fallen trunks, stumps, fern and mushrooms, where there is room."""
    z_ = ZONE_BY_ID[zone_id]
    for n, r, make in ((logs, 2.4, lambda x, z: fallen_log(x, z, random.uniform(0, math.pi), random.uniform(0.9, 1.2))),
                       (stumps, 0.6, lambda x, z: stump(x, z, random.uniform(0.9, 1.3)))):
        for _ in range(n * 60):
            if n <= 0:
                break
            a, rr = random.uniform(0, 2 * math.pi), z_["r"] * math.sqrt(random.random())
            x, z = z_["at"][0] + math.cos(a) * rr, z_["at"][1] + math.sin(a) * rr
            if zone_at(x, z)[0] == zone_id and free(x, z, r, 1.6):
                make(x, z)
                OCC.append((x, z, r))
                n -= 1
    if ferns:
        scatter(zone_id, [fern], ferns, r=0.45, s=(0.8, 1.4))
    if mushrooms:
        scatter(zone_id, [mushrooms_], mushrooms, r=0.25, s=(0.8, 1.3))


def dress_pond_town():
    """Kappa's Pond, the first town: wild country more than a village. The kappa's home on its pool, a great
    fall dropping from the crag behind, an old forest of giant cedars round a sacred camphor, boulders along
    the stream, and the cucumber fields and reed marsh on the way out to the market, under the mountains."""
    home, basin, marsh = PONDS
    bridges()

    # ---------------- The old forest inside the road's loop: a sacred camphor, tall cedars round it, mossy boulders.
    # (The map's camera looks from the front, so what is tall here stands on the near side of the glade: the
    # bamboo path behind it stays in sight. The giants stand at the back, under the mountains.)
    fz_ = ZONE_BY_ID["forest"]
    fx, fz = fz_["at"]
    sacred_tree(fx, fz, 1.25)
    OCC.append((fx, fz, 3.4))
    for k in range(7):
        a = 0.12 * math.pi + k / 6 * 0.76 * math.pi + random.uniform(-0.1, 0.1)  # the near half of the ring
        rr = random.uniform(5.0, 7.4)
        x, z = fx + math.cos(a) * rr, fz + math.sin(a) * rr
        if free(x, z, 1.1, 2.2):
            cedar(x, z, random.uniform(1.5, 1.9))
            OCC.append((x, z, 1.3))
    for k in range(12):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(3.2, 8.5)
        x, z = fx + math.cos(a) * rr, fz + math.sin(a) * rr
        if free(x, z, 0.8, 1.8):
            mossy_rock(x, z, random.uniform(1.3, 2.4))
            OCC.append((x, z, 0.9))
    scatter("forest", [hydrangea, bush], 10, r=0.6)
    wild_floor("forest", logs=2, stumps=2, ferns=34, mushrooms=16)

    # ---------------- Kappa's home, where the road comes in: a thatched house with its garden by a great pond, a
    # cascade falling into the pond from the slope behind, the hut on stilts, a rock island, the little shrine.
    px, pz = home["at"]

    def bank(a, off):  # a point off the pond's edge (outside if off > 0) at angle a round it
        rr = pond_radius(a, home) + off
        return px + math.cos(a) * rr, pz + math.sin(a) * rr

    pond_life(home, rocks=46, lilies=36, lotus=20, reeds=44, irises=14, open_from=(1.7, 2.6))
    hx, hz = L.get("house", [px - 11.5, pz + 9.5])  # the house, facing the road
    th = facing(0, 1)
    minka(hx, hz, th, w=4.2, d=3.0)
    OCC.append((hx, hz, 3.6))
    well(*local(hx, hz, th, 3.4, 0.6))
    OCC.append((*local(hx, hz, th, 3.4, 0.6), 0.6))
    for k, (lx, lf) in enumerate(((-3.3, -0.8), (3.1, -2.4))):
        persimmon(*local(hx, hz, th, lx, lf), 1.05)
        OCC.append((*local(hx, hz, th, lx, lf), 1.2))
    haystack(*local(hx, hz, th, -3.4, 1.6))
    fence(local(hx, hz, th, -4.6, 2.9), local(hx, hz, th, -1.6, 2.9))
    fence(local(hx, hz, th, 1.8, 2.9), local(hx, hz, th, 4.6, 2.9))
    for k in range(4):  # stepping stones from the door to the road
        sx, sz = local(hx, hz, th, 0.2 * (k % 2), 2.1 + k * 0.62)
        blob("step", "step_stone", 0.26, (sx, sz, height(sx, sz) - 0.02), sub=1, scale=(1.3, 1.1, 0.35), smooth=False)
    cucumber_trellis(*local(hx, hz, th, -1.0, -3.6), facing(1, 0), n=4)  # the kappa's own patch, behind the house
    OCC.append((*local(hx, hz, th, -1.0, -3.6), 2.6))
    # a jetty from the garden out into the pond, the boat tied up at its end
    a_j = math.atan2(hz - pz, hx - px)
    jx, jz = bank(a_j, 0.4)
    ex, ez = bank(a_j, -2.6)
    boardwalk([(jx, jz), (ex, ez)])
    boat(ex + math.cos(a_j - 1.2) * 1.0, ez + math.sin(a_j - 1.2) * 1.0, a_j)
    OCC.append((jx, jz, 1.2))
    hut = bank(1.85, -1.6)  # the hut on stilts, in the water by the road, its plank walk out to the path
    stilt_hut(*hut, facing(-0.15, 1.0))
    OCC.append((hut[0], hut[1] + 2.0, 3.0))
    rock_island(px + 1.5, pz - 2.0, 1.1)
    for k in range(6):  # stepping stones across the shallows to the island
        f = k / 5
        sx, sz = px + 5.4 - f * 3.2, pz + 3.6 - f * 4.2
        blob("step", "stone", 0.3, (sx, sz, -0.24), sub=1, scale=(1.3, 1.1, 0.35), smooth=False)
    for a in (0.3, 3.4, 4.6):  # herons in the shallows
        x, z = bank(a, -1.2)
        heron(x, z, random.uniform(0, 2 * math.pi), y=-0.3)
    # the cascade into the pond from the slope behind it (the bump in the map), between mossy rocks
    fa = math.pi * 1.06
    cx, cz = bank(fa, 0.4)  # (its brink just off the bank, so it drops straight into the pond)
    tall_falls(cx, cz, fa + math.pi, max(3.2, height(*bank(fa, 3.5)) + 0.8), wide=0.8)
    OCC.append((*bank(fa, 2.0), 3.6))
    sx, sz = px + 4.0, 21.5  # the shrine across the path from the pond, facing it
    th = facing(0, -1)
    hokora(sx, sz, th)
    torii(*local(sx, sz, th, 0, 1.2), 0.0, s=0.6)
    for k in range(6):
        kappa_statue(*local(sx, sz, th, -2.6 + k * 0.6 + (1.3 if k > 2 else 0), 0.4))
    OCC.append((sx, sz, 3.2))
    for a in (-0.4, 0.6, 2.9, 4.2):  # stone lanterns round the pond
        tx, tz = bank(a, 1.5)
        if free(tx, tz, 0.4, 1.4):
            toro(tx, tz)
            OCC.append((tx, tz, 0.6))
    for a in (-0.2, 0.25, 3.9, 4.4, 5.0):  # willows hanging over the water
        wx, wz = bank(a, 2.4)
        if free(wx, wz, 1.4, 3.0):
            willow(wx, wz, random.uniform(1.1, 1.3))
            OCC.append((wx, wz, 1.8))
    fireflies(px, pz, home["r"] + 2.5, 50)
    bamboo_grove(px - 14.0, pz - 12.0, n=14, spread=2.0)
    OCC.append((px - 14.0, pz - 12.0, 2.6))
    for k in range(10):  # little pools among the reeds round the home
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(home["r"] + 4, home["r"] + 11)
        x, z = px + math.cos(a) * rr, pz + math.sin(a) * rr
        if zone_at(x, z)[0] != "home" or not free(x, z, 1.8):
            continue
        bm = bmesh.new()
        rad = random.uniform(0.9, 1.6)
        ring = [bm.verts.new((math.cos(t) * rad * random.uniform(0.85, 1.15) * 1.3, math.sin(t) * rad * random.uniform(0.85, 1.15), 0))
                for t in (k2 / 16 * 2 * math.pi for k2 in range(16))]
        f = bm.faces.new(ring)
        if f.normal.z < 0:
            f.normal_flip()
        depth_colours(place(to_obj(bm, "pool", "water"), x, z, height(x, z) + 0.04, rot=random.uniform(0, math.pi)), 0.95)
        for j in range(8):
            b = random.uniform(0, 2 * math.pi)
            cylinder("reed", "reed", 0.025, random.uniform(0.5, 1.1),
                     (x + math.cos(b) * rad * 1.2, z + math.sin(b) * rad, height(x, z) - 0.05), segs=5, smooth=False)
        OCC.append((x, z, rad + 0.6))
    scatter("home", [hydrangea], 14, r=0.8)
    scatter("home", [cherry, maple, bush], 10, r=1.0)
    scatter("home", [fern], 10, r=0.5)
    scatter("home", [susuki], 6, r=0.6)

    # ---------------- The falls: a crag behind, the water dropping into a deep pool, a sacred rock, maples.
    bx, bz = basin["at"]
    top = height(bx, bz - basin["r"] - 2.4)
    tall_falls(bx, bz - basin["r"] - 0.6, math.pi / 2, max(3.5, top + 1.2), wide=1.5)
    OCC.append((bx, bz - basin["r"] - 1.5, 4.5))
    pond_life(basin, rocks=34, lilies=4, lotus=0, reeds=10, irises=3)
    sacred_rock(bx + basin["r"] + 3.2, bz + 1.5, 1.1)
    OCC.append((bx + basin["r"] + 3.2, bz + 1.5, 2.0))
    sp = next(p_ for p_ in L["places"] if p_["name"] == "The stepping stones")["at"]
    i = min(range(len(river)), key=lambda k: math.hypot(river[k][0] - sp[0], river[k][1] - sp[1]))
    hd = heading(river, i)
    for k in range(6):  # stepping stones across the stream, by the path
        off = (k - 2.5) * 0.62
        x, z = river[i][0] - math.sin(hd) * off, river[i][1] + math.cos(hd) * off
        blob("step", "step_stone", 0.3, (x + random.uniform(-0.1, 0.1), z + random.uniform(-0.1, 0.1), max(-0.22, height(x, z) - 0.05)),
             sub=1, scale=(1.3, 1.1, 0.35), smooth=False)
    for _ in range(200):  # giant cedars about the falls, behind the path (where they hide nothing from the map)
        x, z = random.uniform(bx - 16, bx + 26), random.uniform(Z0 + 9, -24.0)
        if zone_at(x, z)[0] == "falls" and free(x, z, 1.5, 3.0):
            cedar(x, z, random.uniform(1.9, 2.7))
            OCC.append((x, z, 1.7))
    scatter("falls", [maple, maple, cedar], 14, r=1.1)
    scatter("falls", [mossy_rock], 14, r=0.8, s=(1.0, 2.0))
    wild_floor("falls", logs=1, stumps=2, ferns=24, mushrooms=8)
    for k, (x, z) in enumerate(road):  # the bamboo path: groves either side, stone lanterns
        if zone_at(x, z)[0] != "falls" or k % 18:
            continue
        hd = heading(road, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):
            gx, gz = x + nx * side * 4.2, z + nz * side * 4.2
            if free(gx, gz, 1.4, 2.6):
                bamboo_grove(gx, gz, n=8, spread=1.3)
                OCC.append((gx, gz, 1.8))
            tx, tz = x + nx * side * 1.8, z + nz * side * 1.8
            if k % 36 == 0 and free(tx, tz, 0.4, 1.4):
                toro(tx, tz, 0.9)
                OCC.append((tx, tz, 0.5))

    # The main falls lie beyond the portrait crop. A spring trickles over
    # the nearer ledge into a shallow basin on the same bank.
    state = random.getstate()
    x, z = -16.65, -16.43
    y = height(x, z)
    for i, dx in enumerate((-1.28, -0.77, 0, 0.82, 1.26)):
        h = (1.12, 1.87, 2.36, 1.74, 0.91)[i]
        blob("ledge", "moss_stone", 1, (x + dx, z, y + h * 0.44), sub=2,
             scale=(0.92, 0.78, h * 0.62), smooth=False)
        blob("moss", "moss", 0.63, (x + dx, z, y + h), scale=(1.2, 1, 0.42))
    M["spring_water"] = lambda: mat("spring_water", "#78bbcc", 0.35)
    blob("spring", "spring_water", 1, (x, z + 1.12, y + 0.05), scale=(1.52, 0.97, 0.16))
    for i in range(-3, 4):
        h = 2.35 - 0.042 * i * i
        box("stream", "spring_water", (0.17, 0.16, h), (x + i * 0.16, z + 0.79, y + h / 2))
        blob("spray", "foam", 0.22, (x + i * 0.23, z + 1.04, y + 0.24), sub=1)
    for i in range(5):
        px = -14.32 + i * 0.57
        blob("step", "step_stone", 0.32, (px, 1, height(px, 1) + 0.03),
             sub=1, scale=(1, 0.92, 0.34), smooth=False)
    for dx, dz in [(-4.3, -22), (-2.8, -22.4), (1.54, -21.34), (3.1, -20.1)]:
        bamboo_grove(dx, dz, n=6, spread=0.71)
    random.setstate(state)

    # ---------------- The cucumber fields and the reed marsh, the farmhouse, and the gate out to the market.
    for k, (cx, cz) in enumerate(((10.0, -4.5), (10.0, -1.4), (17.5, -6.0), (17.5, -2.9))):
        cucumber_trellis(cx, cz, facing(0, 1), n=5)
        OCC.append((cx, cz, 3.0))
    kakashi(14.0, -9.0, 0.2)
    OCC.append((14.0, -9.0, 0.8))
    for i in range(3):
        for j in range(2):
            cx, cz = 24.0 + i * 5.8, -16.0 + j * 4.4
            if free(cx, cz, 2.6, 2.0):
                paddy(cx, cz, 5.2, 3.8, 0.04)
                OCC.append((cx, cz, 3.2))
    kakashi(30.0, -19.5, -0.3)
    mx, mz = 31.5, -3.5  # the farmhouse, its garden and well
    th = facing(0, 1)
    minka(mx, mz, th, w=3.4, d=2.6)
    OCC.append((mx, mz, 3.4))
    gx, gz = local(mx, mz, th, 4.0, 0.4)
    veg_field(gx, gz, 2.2, 2.6, th)
    OCC.append((gx, gz, 2.0))
    well(*local(mx, mz, th, -3.2, 1.0))
    haystack(*local(mx, mz, th, -3.4, -1.6))
    haystack(*local(mx, mz, th, 5.6, -2.0))
    fence(local(mx, mz, th, -4.4, 3.0), local(mx, mz, th, 5.4, 3.0))
    OCC.append((mx - 3.3, mz, 1.6))
    qx, qz = marsh["at"]
    pond_life(marsh, rocks=0, lilies=10, lotus=10, reeds=60, irises=10)
    boardwalk([(qx - marsh["r"] - 2.0, qz - 1.0), (qx - 1.0, qz + 0.5), (qx + 1.5, qz + 2.5), (qx + marsh["r"] + 2.0, qz + 3.0)])
    OCC.append((qx, qz, marsh["r"] + 1.0))
    for k in range(6):
        a = random.uniform(0, 2 * math.pi)
        x, z = qx + math.cos(a) * (marsh["r"] + 3.2), qz + math.sin(a) * (marsh["r"] + 3.2)
        if free(x, z, 1.6, 3.6):
            willow(x, z, 1.05)
            OCC.append((x, z, 1.8))
    scatter("fields", [cherry, cherry, bush], 12, r=1.0)
    for x, z in ((21.0, -8.5), (40.5, -9.0), (15.0, -24.0), (44.0, -20.0)):  # great zelkovas, behind the road
        if free(x, z, 2.4, 3.0):
            zelkova(x, z, random.uniform(1.0, 1.2))
            OCC.append((x, z, 2.6))
    scatter("fields", [susuki], 24, r=0.6)
    scatter("fields", [mountain_rock], 4, r=1.2, s=(1.0, 1.5))  # boulders left in the meadows
    wild_floor("fields", logs=0, stumps=1, ferns=0, mushrooms=0)
    for a in (0.8, 3.3):  # herons in the marsh
        x, z = qx + math.cos(a) * (marsh["r"] - 1.2), qz + math.sin(a) * (marsh["r"] - 1.2)
        heron(x, z, random.uniform(0, 2 * math.pi), y=-0.3)
    ex, ez = OPENINGS[0]
    k = min(range(len(road)), key=lambda i: math.hypot(road[i][0] - (ex - 5.0), road[i][1] - ez))
    kido(road[k][0], road[k][1], heading(road, k))  # the gate out of town
    OCC.append((road[k][0], road[k][1], 2.6))
    for side in (-1, 1):
        hd = heading(road, k)
        nobori(road[k][0] - math.sin(hd) * side * 2.6, road[k][1] + math.cos(hd) * side * 2.6, facing(0, 1),
               "nobori_red" if side > 0 else "nobori_white")

    # ---------------- Boulders and little rapids down the stream.
    for k in range(0, len(river), 14):
        x, z = river[k]
        hd = heading(river, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):
            bx_, bz_ = x + nx * side * (RIVER_W + 1.5), z + nz * side * (RIVER_W + 1.5)
            if random.random() < 0.6 and free(bx_, bz_, 0.5, 1.6) and not any(math.hypot(bx_ - a, bz_ - b) < 4 for a, b in BRIDGE):
                mossy_rock(bx_, bz_, random.uniform(1.0, 1.9))
                OCC.append((bx_, bz_, 0.9))
        if k % 28 == 0 and not any(math.hypot(x - a, z - b) < 4 for a, b in BRIDGE):
            for j in range(5):
                o = random.uniform(-0.6, 0.6)
                blob("foam", "foam", random.uniform(0.1, 0.22), (x + nx * o, z + nz * o, height(x, z) + 0.08), sub=1,
                     scale=(1.4, 1.0, 0.4))

    # ---------------- Crags on the mountainsides behind.
    for _ in range(140):
        x, z = random.uniform(X0 + 2, X1 - 2), random.uniform(Z0 + 2, 0)
        if height(x, z) > 4.0 and free(x, z, 1.4, 4.0):
            mountain_rock(x, z, random.uniform(1.4, 2.6))
            OCC.append((x, z, 1.8))

    # ---------------- The woods round it all, closing the town in: an old forest of giant cedars behind.
    rim_woods([cedar, cedar, cedar, pine, maple, bamboo, cherry], back=(1.6, 2.6))
    for _ in range(40):  # and a few more trees among the fields and banks
        x, z = random.uniform(X0 + 6, X1 - 6), random.uniform(Z0 + 6, Z1 - 6)
        if free(x, z, 1.0):
            (cherry if random.random() < 0.4 else pine if random.random() < 0.5 else bush)(x, z, random.uniform(0.9, 1.2))
            OCC.append((x, z, 1.0))


def kura(x, z, th, w=2.6, d=2.2, h=2.5, sign=None):
    """A storehouse: thick white plaster walls over a dark tiled base, small iron-shuttered windows, a heavy
    door with its own little roof, and a tiled roof with a ridge."""
    y = height(x, z)
    box("plinth", "stone_dark", (w + 0.25, d + 0.25, 0.3), (x, z, y + 0.08), th)
    box("kura_base", "slab_dark", (w + 0.04, d + 0.04, 0.9), (x, z, y + 0.23 + 0.45), th, bevel=0.02)
    box("kura_walls", "plaster", (w, d, h), (x, z, y + 0.23 + h / 2), th, bevel=0.03)
    for lx in (-w * 0.28, w * 0.28):
        box("kura_window", "black", (0.42, 0.06, 0.42), (*local(x, z, th, lx, d / 2 + 0.01), y + 0.23 + h * 0.75), th)
    box("kura_door", "black", (0.95, 0.07, 1.45), (*local(x, z, th, 0, d / 2 + 0.02), y + 0.23 + 0.72), th)
    box("kura_hisashi", "tile", (1.5, 0.6, 0.07), (*local(x, z, th, 0, d / 2 + 0.25), y + 0.23 + 1.65), th, tilt=0.35)
    gable_roof("roof", "tile", w, d, 0.85, (x, z, y + 0.23 + h), th, overhang=0.32)
    box("ridge", "tile_ridge", (w + 0.6, 0.15, 0.12), (x, z, y + 0.23 + h + 0.86), th)
    if sign:
        box("kanban", "kanban", (1.2, 0.06, 0.32), (*local(x, z, th, 0, d / 2 + 0.06), y + 0.23 + h * 0.93), th)


def sakagura(x, z, th):
    """The sake brewery: a long storehouse with a ball of cedar sprigs (sugidama) under its eave, casks out
    front and a cart."""
    kura(x, z, th, w=4.6, d=3.0, h=2.8, sign=True)
    y = height(x, z)
    sx, sz = local(x, z, th, -1.7, 1.75)
    cylinder("sugidama_cord", "rope", 0.015, 0.4, (sx, sz, y + 2.4), segs=4, smooth=False)
    blob("sugidama", "cedar", 0.36, (sx, sz, y + 2.1), sub=2)
    for k in range(5):  # casks, two high
        cx, cz = local(x, z, th, 0.9 + (k % 3) * 0.55, 2.0)
        taru(cx, cz) if k < 3 else cylinder("taru", "wood", 0.24, 0.5, (cx + 0.27, cz, y + 0.5), segs=14)
    cart(*local(x, z, th, -0.4, 3.2), th + 0.3)


def fish_shed(x, z, th):
    """The fish market by the canal: a tiled roof on posts over long tables of fish on ice."""
    y = height(x, z)
    for lx in (-1.9, 0, 1.9):
        for lf in (-1.1, 1.1):
            cylinder("shed_post", "timber", 0.08, 2.2, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    gable_roof("shed_roof", "tile", 4.2, 2.6, 0.7, (x, z, y + 2.2), th, overhang=0.35)
    for lf in (-0.55, 0.55):
        box("fish_table", "wood", (3.6, 0.7, 0.08), (*local(x, z, th, 0, lf), y + 0.75), th)
        box("fish_table_legs", "timber", (3.5, 0.6, 0.72), (*local(x, z, th, 0, lf), y + 0.37), th)
        for k in range(9):
            px, pz = local(x, z, th, -1.6 + k * 0.4, lf + random.uniform(-0.12, 0.12))
            box("ice", "ice", (0.32, 0.42, 0.05), (px, pz, y + 0.82), th)
            blob("fish", "fish", 0.055, (px, pz, y + 0.88), sub=1, scale=(1, 3.2, 0.6))
    for k in range(3):
        taru(*local(x, z, th, -2.4 + k * 0.6, 1.7))


def chaya(x, z, th):
    """A tea house: a small house with a noren, red benches and a parasol out front, a lantern."""
    machiya(x, z, th, w=2.6, shop=True)
    nodate(*local(x, z, th, -0.5, 2.3), th)
    nodate(*local(x, z, th, 1.9, 2.0), th + 0.25)


def street(zone_id, stalls=True, step=12, stall_step=9):
    """A town street along the road through a zone: paving wall to wall, stalls close together on both sides,
    a row of shop fronts right behind them and town houses further back, banners and lanterns strung across.
    Returns the road points it covers."""
    pts = [p_ for p_ in road if zone_at(*p_)[0] == zone_id and zone_weight(ZONE_BY_ID[zone_id], *p_) > 0.35]
    for i in range(0, len(pts), 3):  # stone slabs, in rows across the street
        x0, z0 = pts[i]
        if dist_to(river, x0, z0) < RIVER_W + 1.5:
            continue
        hd = heading(pts, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for j in range(-5, 6):
            sx, sz = x0 + nx * j * 0.58 + random.uniform(-0.03, 0.03), z0 + nz * j * 0.58
            if dist_to(river, sx, sz) < RIVER_W + 1.0:
                continue
            box("slab", "slab" if (i // 3 + j) % 3 else "slab_dark", (0.56 + random.uniform(-0.04, 0.06), 0.54, 0.06),
                (sx, sz, height(sx, sz) + random.uniform(0.0, 0.025)), -hd)
    if stalls:  # the stalls, almost shoulder to shoulder
        for k, (x0, z0) in enumerate(pts[::stall_step]):
            hd = heading(pts, k * stall_step)
            nx, nz = -math.sin(hd), math.cos(hd)
            for side in (1, -1):
                sx, sz = x0 + nx * side * 2.35, z0 + nz * side * 2.35
                if free(sx, sz, 0.85, 1.4):
                    market_stall(sx, sz, facing(-nx * side, -nz * side), STALL_KINDS[(k * 2 + (side > 0)) % len(STALL_KINDS)])
                    OCC.append((sx, sz, 1.0))
    houses = []
    for k, (x0, z0) in enumerate(pts[::step]):
        hd = heading(pts, k * step)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            th = facing(-nx * side, -nz * side)
            for row, off in ((0, 4.9), (1, 8.6)):  # shop fronts behind the stalls, then town houses
                if (k + row * 2 + (side > 0)) % 4 == 3:
                    continue  # an alley between the houses now and then
                bx, bz = x0 + nx * side * off, z0 + nz * side * off
                if not free(bx, bz, 1.3, off - 1.6) or any(math.hypot(bx - hx, bz - hz) < 2.9 for hx, hz in houses):
                    continue
                houses.append((bx, bz))
                machiya(bx, bz, th, w=2.3 + ((k * 7 + side) % 3) * 0.2, d=2.0 + (k % 2) * 0.4, shop=row == 0)
                OCC.append((bx, bz, 1.6))
                if row == 0 and k % 3 == 0:
                    nobori(*local(bx, bz, th, -1.35, 1.6), th, ("nobori_red", "nobori_indigo", "nobori_white")[(k + side) % 3])
        if k % 2 == 1:  # lanterns strung across the street
            if zone_id == "approach" and abs(x0 + 35) < 3:
                x0 -= 2.3
            lantern_line((x0 + nx * 3.4, z0 + nz * 3.4), (x0 - nx * 3.4, z0 - nz * 3.4), n=7, h=6.15 if zone_id == "street" else 2.5)
    return pts


STALL_KINDS = ("veg", "fish", "pottery", "cloth", "sweets")


def stall_row(a, b, gap=2.3, off=2.35, sides=(1, -1), kinds=STALL_KINDS):
    """Stalls along the road between two map points (the nearest road points to them), on both sides where
    there is room, facing the road."""
    ia, ib = (min(range(len(road)), key=lambda i: math.hypot(road[i][0] - p_[0], road[i][1] - p_[1])) for p_ in (a, b))
    n = max(1, round(gap / 0.25))
    for k, i in enumerate(range(min(ia, ib), max(ia, ib), n)):
        x0, z0 = road[i]
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in sides:
            sx, sz = x0 + nx * side * off, z0 + nz * side * off
            if free(sx, sz, 0.85, off - 0.95):
                market_stall(sx, sz, facing(-nx * side, -nz * side), kinds[(k * 2 + (side > 0)) % len(kinds)])
                OCC.append((sx, sz, 1.0))


def morning_market(cx, cz, w, d, th=0.0):
    """A paved market square (w by d metres, turned th): stalls round three sides facing in, double rows back
    to back down the middle (two in a deep square), lanterns strung across, banners at the open side (its -x
    side in its own frame, which th turns towards the road)."""
    y0 = height(cx, cz)
    nx_, nz_ = int(w / 0.58), int(d / 0.58)
    for a in range(nx_):  # the paving
        for b in range(nz_):
            lx, lf = -w / 2 + (a + 0.5) * w / nx_, -d / 2 + (b + 0.5) * d / nz_
            px, pz = local(cx, cz, th, lx, lf)
            box("slab", "slab" if (a + b * 2) % 3 else "slab_dark", (0.56 + random.uniform(-0.04, 0.06), 0.54, 0.06),
                (px, pz, height(px, pz) + random.uniform(0.0, 0.025)), th)
    kinds = ("veg", "fish", "sweets", "pottery", "veg", "cloth")
    spots = []
    n = int((w - 2.6) / 2.25)
    for k in range(n):  # the back and the front: facing in
        lx = -w / 2 + 2.4 + k * 2.25
        spots += [(lx, -d / 2 + 0.9, 0.0), (lx, d / 2 - 0.9, math.pi)]
    for k in range(int((d - 4.2) / 2.25)):  # the far side
        spots.append((w / 2 - 0.9, -d / 2 + 2.6 + k * 2.25, -math.pi / 2))
    middles = [-2.4, 2.4] if d >= 13 else [0.0] if d >= 10 else []
    for mf in middles:  # rows down the middle, back to back
        for k in range(int((w - 5.0) / 2.25)):
            lx = -w / 2 + 3.4 + k * 2.25
            spots += [(lx, mf - 0.75, math.pi), (lx, mf + 0.75, 0.0)]
    for k, (lx, lf, turn) in enumerate(spots):
        px, pz = local(cx, cz, th, lx, lf)
        market_stall(px, pz, th + turn, kinds[k % len(kinds)])
    aisles = [-d / 4, d / 4] if len(middles) < 2 else [-d / 2 + 2.9, 0.0, d / 2 - 2.9]
    for lx in (-w / 2 + 2.2, 0.0, w / 2 - 2.4):  # lanterns across, over the aisles
        for lf in aisles:
            lantern_line(local(cx, cz, th, lx - 1.6, lf), local(cx, cz, th, lx + 1.6, lf), n=5, h=2.6)
    for lf in (-d / 2 + 0.2, d / 2 - 0.2):  # banners where the road comes in
        nobori(*local(cx, cz, th, -w / 2 + 0.3, lf), th - math.pi / 2, "nobori_red" if lf < 0 else "nobori_indigo")
    taru(*local(cx, cz, th, -w / 2 + 1.0, -d / 2 + 2.2))
    taru(*local(cx, cz, th, -w / 2 + 1.3, d / 2 - 2.0))
    cart(*local(cx, cz, th, w / 2 - 2.2, d / 2 - 2.6), th + 0.4)
    for a in range(int(w / 2) + 1):  # keep trees and grass off it
        for b in range(int(d / 2) + 1):
            OCC.append((*local(cx, cz, th, -w / 2 + a * 2, -d / 2 + b * 2), 1.5))


def place_at(name):
    return next(p_ for p_ in L["places"] if p_["name"] == name)["at"]


def beside(name, off, side=1):
    """A point `off` metres to one side of the road at a place (side 1: to its left as you walk on)."""
    px, pz = place_at(name)
    k = min(range(len(road)), key=lambda i: math.hypot(road[i][0] - px, road[i][1] - pz))
    hd = heading(road, k)
    nx, nz = -math.sin(hd), math.cos(hd)
    x, z = road[k][0] + nx * side * off, road[k][1] + nz * side * off
    return x, z, facing(-nx * side, -nz * side)  # (and the turn that faces the road)


def dress_market_town():
    """Tanuki's Market, the second town: a busy main street of stalls and shop fronts inside its gate, on over
    the bridge to the morning market's square and the stalls by the canal with its fish market, tea house and
    cherry trees, and the lane of white storehouses and the sake brewery on the way out to the shrine."""
    bridges()

    # ---------------- The way in: the town gate, its walls and banners.
    gx, gz = place_at("The town gate")
    k = min(range(len(road)), key=lambda i: math.hypot(road[i][0] - (gx - 3.0), road[i][1] - gz))
    hd = heading(road, k)
    kido(road[k][0], road[k][1], hd)
    nx, nz = -math.sin(hd), math.cos(hd)
    for side in (-1, 1):
        board_wall((road[k][0] + nx * side * 2.0, road[k][1] + nz * side * 2.0),
                   (road[k][0] + nx * side * 12.0, road[k][1] + nz * side * 12.0))
        nobori(road[k][0] + math.cos(hd) * 1.5 + nx * side * 2.6, road[k][1] + math.sin(hd) * 1.5 + nz * side * 2.6,
               facing(math.cos(hd), math.sin(hd)), "nobori_red" if side > 0 else "nobori_indigo")
    OCC.append((road[k][0], road[k][1], 3.0))
    gh = beside("The town gate", 4.6, -1)
    guard_house(gh[0], gh[1], gh[2])
    OCC.append((gh[0], gh[1], 2.2))

    # ---------------- Main street: stalls and town houses, Tanuki's shop with its clay tanuki.
    tx, tz, tth = beside("Tanuki's shop", 4.7, 1)
    machiya(tx, tz, tth, w=3.0, shop=True)
    shigaraki_tanuki(*local(tx, tz, tth, -1.1, 1.6), tth, 1.3)
    engidai(*local(tx, tz, tth, 1.0, 1.65), tth)
    OCC.append((tx, tz, 2.6))
    vx, vz, vth = beside("The greengrocer", 2.35, -1)
    market_stall(vx, vz, vth, "veg")
    market_stall(*local(vx, vz, vth, 2.1, 0), vth, "veg")
    OCC.extend([(vx, vz, 1.4), (*local(vx, vz, vth, 2.1, 0), 1.4)])
    street("street")
    stall_row(place_at("Tanuki's shop"), (BRIDGE[0][0] - 3.2, BRIDGE[0][1]))  # on down to the bridge
    wx, wz, _ = beside("The greengrocer", 9.5, 1)
    if free(wx, wz, 0.6):
        well(wx, wz)
        OCC.append((wx, wz, 0.8))

    # ---------------- The canal: willows and cherry trees, boats moored, the fish market and the tea house.
    fx, fz, fth = beside("The fish market", 3.6, 1)
    fish_shed(fx, fz, fth)
    OCC.append((fx, fz, 3.0))
    cx, cz, cth = beside("The tea house", 4.8, -1)
    chaya(cx, cz, cth)
    OCC.append((cx, cz, 3.0))
    # The market squares (by the end of main street, and over the bridge), and stalls all along the road.
    for sq in L["squares"]:
        morning_market(*sq["at"], *sq["size"], math.radians(sq.get("turn", 0)))
    stall_row((BRIDGE[0][0] + 3.0, BRIDGE[0][1]), place_at("The lane corner"))
    for k, (x, z) in enumerate(river[::6]):
        i = river.index((x, z))
        if zone_at(x, z)[0] != "canal":
            continue
        hd = heading(river, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):
            bx, bz = x + nx * side * (RIVER_W + 2.4), z + nz * side * (RIVER_W + 2.4)
            if free(bx, bz, 1.2, 2.8):
                (cherry if (k + side) % 3 else willow)(bx, bz, random.uniform(0.95, 1.15))
                OCC.append((bx, bz, 1.4))
        if k % 3 == 1:
            boat(x + nx * 0.5, z + nz * 0.5, -hd + math.pi / 2 + random.uniform(-0.2, 0.2))
    for k in range(4):
        x, z, _ = beside("The tea house", 2.0 + k * 0.01, 1 if k % 2 else -1)
        lx, lz = x + random.uniform(-3, 3), z + random.uniform(-3, 3)
        if free(lx, lz, 0.4, 1.4):
            toro(lx, lz, 0.9)
            OCC.append((lx, lz, 0.5))

    # ---------------- Storehouse lane, busy to the end: the sake brewery, stalls and food stalls all along the
    # lane, white storehouses and shop fronts behind them, lanterns across, casks and rice bales.
    sx, sz, sth = beside("The sake brewery", 5.2, 1)
    sakagura(sx, sz, sth)
    OCC.append((sx, sz, 3.6))
    ex, ez = OPENINGS[-1]  # the way out, to the shrine: its torii first, so the stalls keep clear of it
    k = min(range(len(road)), key=lambda i: math.hypot(road[i][0] - (ex - 5.0), road[i][1] - ez))
    torii(road[k][0], road[k][1], heading(road, k) + math.pi / 2, s=1.0)
    OCC.append((road[k][0], road[k][1], 2.4))
    lane_end = (road[k][0] - 2.0, road[k][1])
    stall_row(place_at("The lane corner"), lane_end, gap=2.25)
    pts = [p_ for p_ in road if zone_at(*p_)[0] == "lane"]
    for k, (x0, z0) in enumerate(pts[::11]):
        i = pts.index((x0, z0))
        hd = heading(pts, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            bx, bz = x0 + nx * side * 5.0, z0 + nz * side * 5.0
            th = facing(-nx * side, -nz * side)
            if (k + (side > 0)) % 3 == 1 and free(bx, bz, 1.3, 2.9):  # a shop front between the storehouses
                machiya(bx, bz, th, w=2.5, shop=True)
                OCC.append((bx, bz, 1.7))
            elif free(bx, bz, 1.5, 2.9):
                kura(bx, bz, th, w=2.6 + (k % 2) * 0.4, sign=k % 3 == 0)
                OCC.append((bx, bz, 2.3))
            elif free(bx, bz, 0.8, 2.0) and k % 2:
                tawara_stack(bx, bz, th)
                OCC.append((bx, bz, 1.0))
        if k % 2 == 0:  # lanterns strung across the lane
            lantern_line((x0 + nx * 3.4, z0 + nz * 3.4), (x0 - nx * 3.4, z0 - nz * 3.4), n=7, h=6.15)
    for k, (x0, z0) in enumerate(pts[::30]):  # banners along it
        hd = heading(pts, k * 30)
        nx, nz = -math.sin(hd), math.cos(hd)
        side = 1 if k % 2 else -1
        nobori(x0 + nx * side * 1.55, z0 + nz * side * 1.55, facing(-nx * side, -nz * side),
               ("nobori_red", "nobori_indigo", "nobori_white")[k % 3])
    for side in (1, -1):  # food stalls under lanterns by the torii, last thing before the way out
        x0, z0 = lane_end
        i = min(range(len(road)), key=lambda j: math.hypot(road[j][0] - x0, road[j][1] - z0))
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        yx, yz = road[i][0] + nx * side * 2.6, road[i][1] + nz * side * 2.6
        if free(yx, yz, 0.9, 1.6):
            yatai(yx, yz, facing(-nx * side, -nz * side), "nobori_red" if side > 0 else "indigo")
            OCC.append((yx, yz, 1.2))

    # ---------------- The woods round it all, and trees in what open ground is left.
    rim_woods([cedar, pine, maple, cherry, bamboo, cedar])
    scatter("canal", [cherry, bush], 10, r=1.0)
    for _ in range(30):
        x, z = random.uniform(X0 + 6, X1 - 6), random.uniform(Z0 + 6, Z1 - 6)
        if zone_at(x, z)[0] != "street" and free(x, z, 1.0):
            (cherry if random.random() < 0.5 else pine if random.random() < 0.5 else bush)(x, z, random.uniform(0.9, 1.2))
            OCC.append((x, z, 1.0))


# ---------------------------------------------------------------- the ferry landing

def jetty(line, w=2.0, y=0.12):
    """A plank pier on posts out over the water, mooring posts at its end."""
    pts = resample([tuple(p) for p in line], 0.45)
    for k in range(len(pts) - 1):
        (ax, az), (bx, bz) = pts[k], pts[k + 1]
        hd = math.atan2(bz - az, bx - ax)
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        box("pier_plank", "wood", (0.43, w, 0.08), (mx, mz, y), -hd, bevel=0.01)
        if k % 4 == 0:
            for side in (-1, 1):
                px, pz = mx - math.sin(hd) * side * (w / 2 - 0.05), mz + math.cos(hd) * side * (w / 2 - 0.05)
                cylinder("pier_post", "timber", 0.07, 1.5, (px, pz, y - 1.3), segs=6, smooth=False)
    for side in (-1, 1):  # the beams under the planks, along each side
        (ax, az), (bx, bz) = pts[0], pts[-1]
        hd = math.atan2(bz - az, bx - ax)
        ln = math.hypot(bx - ax, bz - az)
        mx, mz = (ax + bx) / 2 - math.sin(hd) * side * (w / 2 - 0.1), (az + bz) / 2 + math.cos(hd) * side * (w / 2 - 0.1)
        box("pier_beam", "wood_dark", (ln, 0.12, 0.14), (mx, mz, y - 0.1), -hd)
    (ax, az), (bx, bz) = pts[-2], pts[-1]
    hd = math.atan2(bz - az, bx - ax)
    for side in (-1, 1):
        px, pz = bx - math.sin(hd) * side * (w / 2 + 0.1), bz + math.cos(hd) * side * (w / 2 + 0.1)
        cylinder("mooring_post", "timber", 0.11, 1.9, (px, pz, y - 1.2), segs=8)
        cylinder("mooring_rope", "rope", 0.14, 0.1, (px, pz, y + 0.45), segs=8)


def ferry_boat(x, z, th, roof=True, y=-0.3):
    """A ferry: a long flat-bottomed boat with a roofed cabin for the passengers, the ferryman's pole and a lantern
    at the bow. th: the way its bow points (a map direction in radians)."""
    rot = -th
    hull = blob("ferry_hull", "wood", 0.5, (x, z, y + 0.06), sub=2, scale=(5.2, 1.45, 0.55))
    hull.rotation_euler = (0, 0, rot)
    for side in (-1, 1):
        box("ferry_gunwale", "wood_dark", (4.6, 0.1, 0.1), (x - math.sin(th) * side * 0.62, z + math.cos(th) * side * 0.62, y + 0.3), rot)
    box("ferry_deck", "wood", (4.4, 1.15, 0.06), (x, z, y + 0.26), rot)
    for k in (-1, 1):  # benches
        bx, bz = x + math.cos(th) * k * 0.5, z + math.sin(th) * k * 0.5
        box("ferry_bench", "wood_dark", (0.24, 1.1, 0.18), (bx, bz, y + 0.38), rot)
    if roof:
        for lx in (-1.0, 1.0):
            for lf in (-0.5, 0.5):
                px, pz = x + math.cos(th) * lx - math.sin(th) * lf, z + math.sin(th) * lx + math.cos(th) * lf
                cylinder("ferry_post", "timber", 0.045, 1.15, (px, pz, y + 0.28), segs=6, smooth=False)
        gable_roof("ferry_roof", "thatch", 2.3, 1.15, 0.42, (x, z, y + 1.42), rot, overhang=0.25)
        bx, bz = x + math.cos(th) * 2.0, z + math.sin(th) * 2.0
        cylinder("ferry_lantern_pole", "timber", 0.03, 1.2, (bx, bz, y + 0.3), segs=5, smooth=False)
        chochin_red(bx, bz, y + 1.3, 0.9)
    sx, sz = x - math.cos(th) * 2.1, z - math.sin(th) * 2.1
    rod("ferry_pole", "bamboo", 0.035, 4.2, (sx, sz, y - 0.6), th + math.pi + 0.3, 1.2)


def sailboat(x, z, th, y=-0.3):
    """A river cargo boat under a tall square sail of white cloth."""
    rot = -th
    hull = blob("sail_hull", "wood_dark", 0.5, (x, z, y + 0.05), sub=2, scale=(4.2, 1.2, 0.5))
    hull.rotation_euler = (0, 0, rot)
    box("sail_deck", "wood", (3.6, 0.95, 0.06), (x, z, y + 0.24), rot)
    cylinder("mast", "timber", 0.06, 4.4, (x, z, y + 0.2), segs=6)
    box("sail_yard", "timber", (0.06, 2.4, 0.06), (x, z, y + 4.4), rot)
    sx, sz = x - math.cos(th) * 0.12, z - math.sin(th) * 0.12
    for k in range(4):  # the sail in its cloth panels
        px, pz = sx - math.sin(th) * (k - 1.5) * 0.56, sz + math.cos(th) * (k - 1.5) * 0.56
        box("sail", "nobori_white", (0.03, 0.54, 3.3), (px, pz, y + 2.7), rot)
    for k in range(3):
        blob("cargo", "straw", 0.22, (x + math.cos(th) * (0.8 + k * 0.45), z + math.sin(th) * (0.8 + k * 0.45), y + 0.42), sub=1,
             scale=(1.3, 1.0, 0.8))


def joyato(x, z, th, s=1.0):
    """The landing's tall stone lantern (joyato), lit at night for the boats: a stepped stone base, a tall
    shaft, a wooden light house with paper sides and a little roof."""
    y = height(x, z)
    for k, (w, h) in enumerate(((1.6, 0.35), (1.25, 0.3), (0.95, 0.3))):
        box("joyato_base", "stone", (w * s, w * s, h * s), (x, z, y + (0.17 + k * 0.32) * s), th, bevel=0.03)
    box("joyato_shaft", "stone", (0.5 * s, 0.5 * s, 2.0 * s), (x, z, y + 2.0 * s), th, bevel=0.03)
    box("joyato_ledge", "stone_dark", (0.95 * s, 0.95 * s, 0.14 * s), (x, z, y + 3.06 * s), th)
    box("joyato_light", "shoji", (0.7 * s, 0.7 * s, 0.75 * s), (x, z, y + 3.5 * s), th)
    box("joyato_frame", "wood_dark", (0.78 * s, 0.78 * s, 0.08 * s), (x, z, y + 3.9 * s), th)
    hip_roof("joyato_roof", "tile", 0.8 * s, 0.8 * s, 0.5 * s, (x, z, y + 3.92 * s), th, overhang=0.25 * s)
    blob("joyato_glow", "toro_light", 0.18 * s, (x, z, y + 3.5 * s), sub=1)


def clock_post(x, z, th):
    """The landing's clock: a white face with black hands in a roofed box, high on a timber post, so the
    passengers can see it from the pier."""
    y = height(x, z)
    box("clock_base", "stone", (0.8, 0.8, 0.4), (x, z, y + 0.2), th, bevel=0.03)
    box("clock_post", "timber", (0.24, 0.24, 2.7), (x, z, y + 1.7), th)
    box("clock_case", "wood_dark", (1.05, 0.42, 1.05), (x, z, y + 3.4), th, bevel=0.03)
    gable_roof("clock_roof", "tile", 1.0, 0.42, 0.35, (x, z, y + 3.93), th, overhang=0.2)
    for side in (1, -1):  # a face each way, its hands at about ten past nine
        fx, fz = local(x, z, th, 0, side * 0.22)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.42, radius2=0.42, depth=0.03)
        face = to_obj(bm, "clock_face", "shoji", smooth=True)
        place(face, fx, fz, y + 3.4, th)
        face.rotation_euler = (math.pi / 2, 0, th)
        hx, hz = local(x, z, th, 0, side * 0.245)
        for k in range(12):  # the hour marks
            a = k / 12 * 2 * math.pi
            mx, mz = local(hx, hz, th, math.cos(a) * 0.34 * side, 0)
            box("clock_mark", "black", (0.04, 0.02, 0.06), (mx, mz, y + 3.4 + math.sin(a) * 0.34), th, tilt=0)
        for ang, ln in ((math.pi, 0.22), (math.pi / 2 - 0.35, 0.33)):  # hour hand at nine, minute hand at two
            cx_, cz_ = local(hx, hz, th, math.cos(ang) * ln / 2 * side, 0)
            hand = box("clock_hand", "black", (ln, 0.02, 0.035), (cx_, cz_, y + 3.4 + math.sin(ang) * ln / 2), th)
            hand.rotation_euler = (0, -ang * side, th)
        blob("clock_pin", "black", 0.035, (hx, hz, y + 3.4), sub=1)


def notice_board(x, z, th, w=2.4, kind="times"):
    """A big notice board on two posts under a little roof: the timetable (rows of times), or the days board
    (a coloured plaque for each day of the week, the closed day hung with a red tag)."""
    y = height(x, z)
    for lx in (-w / 2 + 0.1, w / 2 - 0.1):
        cylinder("board_post", "timber", 0.08, 2.6, (*local(x, z, th, lx, 0), y), segs=6, smooth=False)
    box("board", "kanban", (w, 0.08, 1.3), (x, z, y + 1.75), th, bevel=0.02)
    box("board_frame", "wood_dark", (w + 0.12, 0.1, 0.1), (x, z, y + 2.42), th)
    box("board_frame", "wood_dark", (w + 0.12, 0.1, 0.1), (x, z, y + 1.08), th)
    gable_roof("board_roof", "tile", w + 0.1, 0.35, 0.28, (x, z, y + 2.5), th, overhang=0.18)
    fx, fz = local(x, z, th, 0, 0.05)
    if kind == "times":
        for row in range(5):  # five sailings: a time and a line of writing on each row
            ry = y + 2.25 - row * 0.24
            box("board_time", "black", (0.3, 0.02, 0.1), (*local(fx, fz, th, -w / 2 + 0.35, 0), ry), th)
            box("board_text", "black", (w * 0.5, 0.02, 0.035), (*local(fx, fz, th, 0.15, 0), ry), th)
            box("board_dot", "nobori_red", (0.08, 0.02, 0.08), (*local(fx, fz, th, w / 2 - 0.25, 0), ry), th)
    else:
        colours = ("nobori_white", "nobori_red", "nobori_indigo", "awning_green", "cloth_ochre", "cloth", "nobori_red")
        for k, c in enumerate(colours):
            px, pz = local(fx, fz, th, -w / 2 + 0.25 + k * (w - 0.5) / 6, 0)
            box("day_plaque", c, (0.24, 0.03, 0.62), (px, pz, y + 1.95), th, bevel=0.01)
            box("day_mark", "black", (0.1, 0.035, 0.1), (px, pz, y + 2.05), th)
            if k == 2:  # Wednesday: closed
                box("closed_tag", "kohaku_red", (0.3, 0.04, 0.16), (px, pz, y + 1.55), th, tilt=0.15)


def boatmen_hut(x, z, th):
    """The boatmen's hut on the bank: an open front with the ferry's log book on a desk, a bench outside,
    oars in a rack, a lantern by the door."""
    y = height(x, z)
    box("hut_floor", "wood", (3.4, 2.6, 0.35), (x, z, y + 0.17), th)
    for lx, lf, sx, sf in ((0, -1.2, 3.4, 0.12), (-1.65, 0, 0.12, 2.5), (1.65, 0, 0.12, 2.5)):
        box("hut_wall", "board_fence", (sx, sf, 1.8), (*local(x, z, th, lx, lf), y + 1.25), th)
    for lx in (-1.65, 1.65):
        cylinder("hut_post", "timber", 0.07, 2.2, (*local(x, z, th, lx, 1.25), y + 0.3), segs=6, smooth=False)
    gable_roof("hut_roof", "thatch", 3.4, 2.6, 0.9, (x, z, y + 2.2), th, overhang=0.4)
    box("log_desk", "wood_dark", (1.3, 0.6, 0.65), (*local(x, z, th, 0, 0.2), y + 0.67), th)
    box("log_book", "shoji", (0.42, 0.3, 0.06), (*local(x, z, th, -0.1, 0.25), y + 1.03), th)
    box("log_book", "indigo", (0.44, 0.32, 0.03), (*local(x, z, th, -0.1, 0.25), y + 0.995), th)
    box("hut_bench", "wood", (1.5, 0.4, 0.42), (*local(x, z, th, 0.7, 1.9), y + 0.21), th)
    for k in range(3):  # oars leaning on the wall
        rod("oar", "wood", 0.03, 2.1, (*local(x, z, th, 1.9, -0.8 + k * 0.35), y), th + math.pi / 2, 1.3)
    nobori(*local(x, z, th, -2.1, 1.4), th, "nobori_indigo")
    chochin_red(*local(x, z, th, 1.3, 1.35), y + 1.9, 1.0)


def upturned_boat(x, z, th):
    """A small boat pulled up on the bank, upside down to keep the rain out."""
    y = height(x, z)
    hull = blob("hull", "wood_dark", 0.42, (x, z, y + 0.12), sub=2, scale=(2.6, 0.85, 0.5))
    hull.rotation_euler = (0, 0, -th)
    for k in (-1, 1):
        box("trestle", "timber", (0.1, 0.9, 0.2), (x + math.cos(th) * k * 0.7, z + math.sin(th) * k * 0.7, y + 0.08), -th)


def rickshaw(x, z, th):
    """A rickshaw waiting for a fare: two tall wheels, a seat with a folding hood, the shafts resting on the
    ground in front. th: the way it faces."""
    y = height(x, z)
    for side in (-1, 1):
        px, pz = local(x, z, th, side * 0.55, 0)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.6, radius2=0.6, depth=0.06)
        wheel = to_obj(bm, "rickshaw_wheel", "black", smooth=True)
        place(wheel, px, pz, y + 0.6, th)
        wheel.rotation_euler = (math.pi / 2, 0, th + math.pi / 2)
        cylinder("rickshaw_hub", "wood_dark", 0.08, 0.14, (px, pz, y + 0.53), segs=8)
    box("rickshaw_seat", "kohaku_red", (1.0, 0.6, 0.18), (*local(x, z, th, 0, 0.05), y + 0.85), th, bevel=0.03)
    box("rickshaw_back", "black", (1.0, 0.12, 0.6), (*local(x, z, th, 0, -0.3), y + 1.2), th, bevel=0.02)
    box("rickshaw_hood", "indigo", (1.05, 0.55, 0.06), (*local(x, z, th, 0, -0.15), y + 1.62), th, tilt=0.5)
    box("rickshaw_foot", "black", (0.8, 0.5, 0.06), (*local(x, z, th, 0, 0.55), y + 0.5), th)
    for side in (-1, 1):  # the shafts, down to the ground in front
        a = local(x, z, th, side * 0.45, 0.4)
        rod("rickshaw_shaft", "black", 0.03, 1.9, (*a, y + 0.75), math.atan2(math.cos(th), math.sin(th)), -0.38)


def waiting_shelter(x, z, th, w=3.2):
    """A roof on posts with a bench under it, where people wait for a ride."""
    y = height(x, z)
    for lx in (-w / 2, w / 2):
        for lf in (-0.6, 0.6):
            cylinder("shelter_post", "timber", 0.07, 2.2, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    gable_roof("shelter_roof", "tile", w, 1.2, 0.5, (x, z, y + 2.2), th, overhang=0.3)
    box("shelter_bench", "wood", (w - 0.4, 0.45, 0.42), (*local(x, z, th, 0, -0.3), y + 0.21), th)
    box("shelter_sign", "kanban", (0.9, 0.05, 0.32), (*local(x, z, th, 0, 0.75), y + 2.05), th)


def signpost(x, z, th):
    """A stone way-marker with a wooden post beside it, its boards pointing right and left."""
    y = height(x, z)
    box("way_stone", "stone", (0.26, 0.26, 1.3), (x, z, y + 0.6), th, bevel=0.03)
    blob("way_stone_top", "stone", 0.15, (x, z, y + 1.27), sub=1, scale=(1, 1, 0.6))
    px, pz = local(x, z, th, 0.6, 0)
    cylinder("sign_post", "timber", 0.06, 2.3, (px, pz, y), segs=6, smooth=False)
    for k, (dx, hy) in enumerate(((0.55, 2.0), (-0.55, 1.7), (0.5, 1.4))):
        bx, bz = local(px, pz, th, dx, 0.02)
        box("sign_board", "kanban", (0.95, 0.04, 0.2), (bx, bz, y + hy), th, bevel=0.01)
        tx, tz = local(px, pz, th, dx + (0.52 if dx > 0 else -0.52), 0.02)
        box("sign_tip", "kanban", (0.14, 0.04, 0.14), (tx, tz, y + hy), th, tilt=0)


def ticket_booth(x, z, th):
    """The ferry's ticket booth: a little wooden office with a window and counter, a noren over it, a sign on
    the roof, and posts with a rope where the queue waits."""
    y = height(x, z)
    box("booth_floor", "stone", (2.6, 2.0, 0.25), (x, z, y + 0.12), th)
    box("booth", "wood_dark", (2.2, 1.7, 2.0), (x, z, y + 1.25), th, bevel=0.02)
    box("booth_band", "plaster", (2.24, 1.74, 0.5), (x, z, y + 2.0), th)
    fx, fz = local(x, z, th, 0, 0.86)
    box("booth_window", "shoji", (1.2, 0.04, 0.6), (fx, fz, y + 1.35), th)
    box("booth_counter", "wood", (1.4, 0.35, 0.06), (*local(x, z, th, 0, 1.0), y + 1.02), th)
    box("booth_noren", "indigo", (1.3, 0.03, 0.32), (*local(x, z, th, 0, 0.92), y + 1.82), th)
    hip_roof("booth_roof", "tile", 2.2, 1.7, 0.7, (x, z, y + 2.25), th, overhang=0.45)
    box("booth_sign", "kanban", (1.4, 0.06, 0.45), (*local(x, z, th, 0, 0.4), y + 3.05), th, bevel=0.02)
    box("booth_sign_text", "black", (0.9, 0.07, 0.12), (*local(x, z, th, 0, 0.4), y + 3.05), th)
    for k in range(3):  # the queue's posts and rope
        px, pz = local(x, z, th, 1.5 + k * 0.9, 1.6)
        cylinder("queue_post", "timber", 0.05, 0.85, (px, pz, y), segs=6, smooth=False)
        if k:
            qx, qz = local(x, z, th, 1.05 + k * 0.9, 1.6)
            box("queue_rope", "kohaku_red", (0.9, 0.03, 0.03), (qx, qz, y + 0.75), th)
    chochin_red(*local(x, z, th, -1.25, 1.1), y + 1.9, 1.0)


def lost_and_found(x, z, th):
    """The lost-and-found hut: a small shed with shelves out front holding what people left on the ferry: an
    umbrella, a straw hat, bags, a box, a pair of sandals."""
    y = height(x, z)
    box("lost_hut", "board_fence", (2.4, 1.8, 1.8), (x, z, y + 0.9), th, bevel=0.02)
    gable_roof("lost_roof", "thatch", 2.4, 1.8, 0.8, (x, z, y + 1.8), th, overhang=0.45)
    box("lost_door", "shoji", (0.8, 0.04, 1.3), (*local(x, z, th, -0.6, 0.91), y + 0.7), th)
    box("lost_sign", "kanban", (0.32, 0.05, 0.9), (*local(x, z, th, 0.15, 0.94), y + 1.15), th)
    sx, sz = local(x, z, th, 0.75, 1.25)
    for k, hy in enumerate((0.35, 0.8, 1.25)):  # three shelves
        box("lost_shelf", "wood", (1.2, 0.5, 0.05), (sx, sz, y + hy), th)
    for lx in (-0.58, 0.58):
        for lf in (-0.22, 0.22):
            cylinder("shelf_leg", "timber", 0.03, 1.3, (*local(sx, sz, th, lx, lf), y), segs=5, smooth=False)
    cylinder("umbrella", "parasol", 0.08, 1.0, (*local(sx, sz, th, -0.4, 0), y + 0.38), segs=8, r2=0.02)
    cylinder("straw_hat", "straw", 0.26, 0.14, (*local(sx, sz, th, 0.2, 0), y + 1.28), segs=12, r2=0.03)
    blob("bag", "indigo", 0.14, (*local(sx, sz, th, 0.3, 0), y + 0.92), sub=1, scale=(1.2, 0.8, 1.0))
    blob("bag", "cloth_ochre", 0.12, (*local(sx, sz, th, -0.05, 0), y + 0.9), sub=1, scale=(1.3, 0.8, 0.9))
    box("lost_box", "wood_dark", (0.3, 0.25, 0.2), (*local(sx, sz, th, 0.35, 0), y + 0.48), th)
    for k in (-1, 1):
        box("sandal", "straw", (0.1, 0.24, 0.03), (*local(sx, sz, th, 0.05 + k * 0.07, 0), y + 0.39), th)
    box("lost_bench", "wood", (1.2, 0.4, 0.42), (*local(x, z, th, -1.6, 1.0), y + 0.21), th + 0.3)


def gangi(x, z, th, w=4.0, steps=5):
    """Stone steps down the bank into the water, where boats tie up. th faces out over the water."""
    for k in range(steps):
        px, pz = local(x, z, th, 0, k * 0.42)
        top = 0.3 - k * 0.16
        box("gangi_step", "stone", (w, 0.45, 0.5), (px, pz, top - 0.25), th, bevel=0.02)


def reeds(x, z, n=9):
    """A clump of reeds and bulrushes by the water."""
    y = max(height(x, z), -0.32)
    for _ in range(n):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0, 0.35)
        px, pz = x + math.cos(a) * rr, z + math.sin(a) * rr
        ln = random.uniform(0.9, 1.6)
        rod("reed", "reed", 0.018, ln, (px, pz, y - 0.05), random.uniform(0, 2 * math.pi), math.radians(random.uniform(75, 88)), segs=4)
        if random.random() < 0.35:
            blob("bulrush", "wood_dark", 0.05, (px, pz, y + ln * 0.9), sub=1, scale=(1, 1, 2.6))


def bank_line(side=1, step=1.0):
    """Points along the near (side 1) or far bank of the river, at the water's edge, with the way out over it."""
    out = []
    for k in range(0, len(river), max(1, int(step / 0.5))):
        x, z = river[k]
        hd = heading(river, k)
        nx, nz = -math.sin(hd) * side, math.cos(hd) * side
        if X0 + 1 < x < X1 - 1:
            out.append((x + nx * (RIVER_W - 0.4), z + nz * (RIVER_W - 0.4), nx, nz))
    return out


# ---------------- The rainy season (tsuyu), for the ferry town: hydrangeas, oiled-paper umbrellas, teru teru
# bozu under the eaves, frogs, and puddles on the roads.
@kit("ajisai", 4)
def ajisai(x, z, s=1.0):
    """A hydrangea bush in the rain: a mound of dark leaves crowned with round heads of one colour family,
    blue, violet or pink (each variant its own)."""
    y = height(x, z)
    blob("ajisai_leaves", "hydrangea_leaf", 0.55 * s, (x, z, y + 0.38 * s), sub=1, scale=(1.35, 1.35, 0.85))
    tone = AJISAI_TONES[len(KIT_SEEN.setdefault("ajisai", [])) % len(AJISAI_TONES)]
    KIT_SEEN["ajisai"].append(1)
    for k in range(12):
        a = k * 2.4 + random.uniform(-0.25, 0.25)
        r = (0.18 + 0.45 * math.sqrt((k + 0.5) / 12)) * s
        blob("ajisai_head", tone[k % len(tone)], random.uniform(0.15, 0.2) * s,
             (x + math.cos(a) * r, z + math.sin(a) * r, y + (0.95 - 0.55 * r / s) * s + random.uniform(-0.04, 0.06) * s), sub=2)


AJISAI_TONES = (("hydrangea_blue", "hydrangea_deep"), ("hydrangea_purple", "hydrangea_blue"),
                ("hydrangea_pink", "hydrangea_purple"), ("hydrangea_deep", "hydrangea_purple", "hydrangea_blue"))
KIT_SEEN = {}


def bangasa(x, z, th, key, y=None, tilt=0.0, handle=True, s=1.0):
    """An oiled-paper umbrella, open: a shallow cone of coloured paper in flat panels, a dark cap on top and a
    bamboo handle. tilt leans it over (towards its turn th)."""
    y = height(x, z) if y is None else y
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=14, radius1=0.62 * s, radius2=0.04 * s, depth=0.26 * s)
    bmesh.ops.translate(bm, vec=Vector((0, 0, 0.13 * s)), verts=bm.verts)
    cap = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.06 * s, radius2=0.03 * s, depth=0.06 * s)
    bmesh.ops.translate(bm, vec=Vector((0, 0, 0.27 * s)), verts=cap["verts"])
    if handle:
        stick = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.018 * s, radius2=0.018 * s, depth=0.8 * s)
        bmesh.ops.translate(bm, vec=Vector((0, 0, -0.28 * s)), verts=stick["verts"])
    ob = to_obj(bm, "bangasa", key)
    return place(ob, x, z, y, th, tilt=tilt)


KASA = ("kasa_red", "kasa_indigo", "kasa_ochre", "kasa_green", "kasa_white", "kasa_red")


def kasa_yard(cx, cz, th, cols=4, rows=3, gap=1.45):
    """Umbrellas opened out on the ground to dry, row on row, as an umbrella maker does between showers."""
    n = 0
    for i in range(cols):
        for j in range(rows):
            x, z = local(cx, cz, th, (i - (cols - 1) / 2) * gap, (j - (rows - 1) / 2) * gap)
            if free(x, z, 0.6, 2.2):
                bangasa(x, z, th + random.uniform(-0.6, 0.6), KASA[(i * rows + j) % len(KASA)],
                        y=height(x, z) + 0.12, tilt=random.uniform(0.25, 0.5), handle=False)
                OCC.append((x, z, 0.7))
                n += 1
    return n


def teruteru(x, z, y):
    """A teru teru bozu hung under the eaves to ask for fine weather: a round cloth head and a flared robe."""
    cylinder("teru_string", "rope", 0.006, 0.16, (x, z, y + 0.07), segs=4)
    blob("teru_head", "cloth", 0.085, (x, z, y), sub=1)
    cylinder("teru_robe", "cloth", 0.13, 0.17, (x, z, y - 0.24), segs=10, r2=0.035)


def frog(x, z, th, y=None):
    """A little green frog, sitting up."""
    y = height(x, z) if y is None else y
    blob("frog", "frog", 0.1, (x, z, y + 0.07), sub=1, scale=(1.0, 1.25, 0.75))
    for side in (-1, 1):
        blob("frog_eye", "frog", 0.04, (*local(x, z, th, side * 0.05, 0.06), y + 0.14), sub=1)
        blob("frog_pupil", "black", 0.018, (*local(x, z, th, side * 0.06, 0.09), y + 0.155), sub=1)


def lily_frog(x, z, th, frog_on=True):
    """A lily pad on still water, a frog on it."""
    cylinder("lily_pad", "lily", 0.32, 0.02, (x, z, WATER_LEVEL + 0.01), segs=10)
    if frog_on:
        frog(x, z, th, y=WATER_LEVEL + 0.02)


def puddle(x, z, r, th):
    """A shallow puddle on the road, a flat ragged disc that mirrors the grey sky."""
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=12, radius=r)
    for v in bm.verts:
        v.co.x *= 1 + random.uniform(-0.18, 0.18)
        v.co.y *= 0.65 * (1 + random.uniform(-0.18, 0.18))
    ob = to_obj(bm, "puddle", "puddle")
    return place(ob, x, z, height(x, z) + 0.03, th)


def ajisai_lane(points, off, every=1.3, sides=(1, -1), road_gap=1.5):
    """Hydrangeas along a stretch of road: a bush every so often on each side, where there is room."""
    n = 0
    for k in range(0, len(points), max(1, int(every / 0.25))):
        x0, z0 = points[k]
        i = road.index((x0, z0))
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in sides:
            x, z = x0 + nx * side * off, z0 + nz * side * off
            if free(x, z, 0.45, road_gap):
                ajisai(x, z, random.uniform(0.85, 1.15))
                OCC.append((x, z, 0.6))
                n += 1
    return n


def dress_ferry_town():
    """The Ferry Landing, the third town: the road comes down through rice fields to the great river; at the
    landing a jetty with the ferry moored, a tall stone lantern, the clock and the boards of sailing times and
    days, warehouses and a tea house for those who wait; along the bank the boatmen's hut with boats pulled up;
    inland the carriage stand with its rickshaws; the river road over the creek, willows and the way-marker; the
    ticket booth and the boatman's hut at the jetty, and the jetty out to the ferry for Hot Spring Town, whose inn
    and indigo banners stand on the far bank."""
    for c in CREEKS:  # a bridge where the road crosses a creek; keep the woods off the creeks
        near = [dist_to(c["line"], x, z) for x, z in road]
        k = min(range(1, len(road) - 1), key=lambda i: near[i])
        if near[k] < 0.9:
            bridge(road[k][0], road[k][1], heading(road, k))
            BRIDGE.append(road[k])
            OCC.append((road[k][0], road[k][1], 2.4))
        for x, z in c["line"][::4]:
            OCC.append((x, z, c["w"] + 0.8))
    for p in PIERS:
        jetty(p["line"], p["w"], p["y"])
        for x, z in resample([tuple(q) for q in p["line"]], 1.0):
            OCC.append((x, z, p["w"] / 2 + 0.6))

    # ---------------- The landing: the arrival pier and its ferry, the stone lantern, the steps into the water.
    (ax, az), (bx, bz) = PIERS[0]["line"]
    out = math.atan2(bz - az, bx - ax)
    px_, pz_ = -math.sin(out), math.cos(out)
    ferry_boat(bx - math.cos(out) * 2.4 + px_ * 1.9, bz - math.sin(out) * 2.4 + pz_ * 1.9, out)
    boat(bx - math.cos(out) * 4.6 - px_ * 1.7, bz - math.sin(out) * 4.6 - pz_ * 1.7, -out)
    joyato(ax - px_ * 2.6, az - pz_ * 2.6, out)
    OCC.append((ax - px_ * 2.6, az - pz_ * 2.6, 1.2))
    gx, gz = ax + px_ * 4.0 + math.cos(out) * 1.0, az + pz_ * 4.0 + math.sin(out) * 1.0
    gangi(gx, gz, facing(math.cos(out), math.sin(out)), w=3.2)
    OCC.append((gx, gz, 2.0))
    cx, cz, cth = beside("Boatman's family", 2.6, -1)
    clock_post(cx, cz, cth)
    OCC.append((cx, cz, 0.9))
    tx, tz, tth = beside("Waiting shelter", 2.5, -1)
    notice_board(tx, tz, tth, kind="times")
    OCC.append((tx, tz, 1.5))
    # Warehouses and a tea house behind the landing, facing the road.
    for name, off, w in (("Boatman's family", 6.0, 3.0), ("Waiting shelter", 6.2, 2.6)):
        hx, hz, hth = beside(name, off, 1)
        if free(hx, hz, 1.6, 2.6):
            kura(hx, hz, hth, w=w, sign=name == "Boatman's family")
            OCC.append((hx, hz, 2.3))
    hx, hz, hth = beside("Landing", 5.2, -1)
    if free(hx, hz, 1.8, 2.5):
        chaya(hx, hz, hth)
        OCC.append((hx, hz, 3.0))
        for k, lx in enumerate((-1.45, 1.45)):  # umbrellas left open by the door to drip
            bangasa(*local(hx, hz, hth, lx, 1.5), hth + 0.4 * k, KASA[k + 1], y=height(hx, hz) + 0.5, tilt=1.0)
    for name, side in (("Boatman's family", 1), ("Waiting shelter", 1), ("Boatmen's square", 1)):
        x, z, th = beside(name, 1.7, side)
        toro(x + 1.2, z, 0.9)
        OCC.append((x + 1.2, z, 0.5))

    # The umbrella maker (before the houses take the room): a shop with umbrellas stood open out front, and
    # beside it the best open ground near the square for its yard of umbrellas drying between showers.
    kx, kz, kth = beside("Umbrella maker", 5.6, 1)
    if free(kx, kz, 1.4, 3.0):
        machiya(kx, kz, kth, w=2.8, shop=True)
        OCC.append((kx, kz, 1.9))
        for k, lx in enumerate((-1.0, 0.0, 1.0)):
            bangasa(*local(kx, kz, kth, lx, 1.9), kth + 0.3 * (k - 1), KASA[k + 2], y=height(kx, kz) + 0.55, tilt=0.9)
    best = None
    for name, sides in (("Boatmen's square", (1, -1)), ("Umbrella maker", (1,)), ("Boat shed", (1,))):  # (clear of the
        for side in sides:  # boards, the boatmen's hut and the rickshaw shelter, placed below)
            for off in (5.5, 6.5, 7.5, 8.5):
                yx, yz, yth = beside(name, off, side)
                fit = sum(free(*local(yx, yz, yth, (i - 1.5) * 1.45, (j - 1) * 1.45), 0.6, 2.2) for i in range(4) for j in range(3))
                if best is None or fit > best[0]:
                    best = (fit, yx, yz, yth)
    print("umbrella yard:", kasa_yard(*best[1:]), "umbrellas")

    # The landing town: shop fronts and storehouses along the inland side of the road, rice bales and casks
    # stacked on the bank side, waiting to be loaded.
    pts = [p_ for p_ in road if zone_at(*p_)[0] in ("landing", "square")]
    for k, (x0, z0) in enumerate(pts[::22]):
        i = road.index((x0, z0))
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        bx, bz = x0 + nx * 5.4, z0 + nz * 5.4
        th = facing(-nx, -nz)
        if k % 3 != 2 and free(bx, bz, 1.4, 3.6):
            machiya(bx, bz, th, w=2.6, shop=k % 2 == 0)
            OCC.append((bx, bz, 1.8))
        elif free(bx, bz, 1.5, 3.6):
            kura(bx, bz, th, w=2.6)
            OCC.append((bx, bz, 2.2))
        cx_, cz_ = x0 + nx * 9.0, z0 + nz * 9.0  # a second row behind
        if k % 2 and free(cx_, cz_, 1.6, 3.0):
            minka(cx_, cz_, th, w=3.0, d=2.2)
            OCC.append((cx_, cz_, 2.4))
        rx_, rz_ = x0 - nx * 3.0, z0 - nz * 3.0
        if k % 2 == 0 and free(rx_, rz_, 0.6, 2.3):
            (tawara_stack(rx_, rz_, th) if k % 4 == 0 else taru(rx_, rz_))
            OCC.append((rx_, rz_, 0.9))

    # ---------------- Boatmen's square: the days board, the boatmen's hut with boats pulled up on the bank.
    dx, dz, dth = beside("Boatmen's square", 2.4, -1)
    notice_board(dx, dz, dth, w=2.2, kind="days")
    OCC.append((dx, dz, 1.4))
    hx, hz, hth = beside("Umbrella maker", 4.0, -1)
    boatmen_hut(hx, hz, hth)
    OCC.append((hx, hz, 2.6))
    for k in range(3):
        ux, uz = local(hx, hz, hth, -3.4 - k * 1.3, 1.0 + k * 0.4)
        if free(ux, uz, 0.6, 1.4):
            upturned_boat(ux, uz, hth + math.pi / 2 + random.uniform(-0.2, 0.2))
            OCC.append((ux, uz, 1.3))
    for k in range(2):
        tawara_stack(*local(hx, hz, hth, 2.8 + k * 0.9, 1.6), hth)
    lantern_line(beside("Boatmen's square", 2.0, 1)[:2], beside("Umbrella maker", 2.0, 1)[:2], n=8, h=2.6)

    # ---------------- The carriage stand: rickshaws in a row, a shelter, a cart and a well.
    sx, sz, sth = beside("Boat shed", 4.6, -1)
    waiting_shelter(sx, sz, sth)
    OCC.append((sx, sz, 2.0))
    for k in range(3):
        rx, rz = local(sx, sz, sth, -1.9 + k * 1.5, 1.3)
        rickshaw(rx, rz, sth + math.pi / 2)
        OCC.append((rx, rz, 0.9))
    for lx in (-1.1, 0.0, 1.1):  # teru teru bozu under the shelter's eaves, asking for fine weather
        teruteru(*local(sx, sz, sth, lx, 0.82), height(sx, sz) + 1.95)
    bangasa(*local(sx, sz, sth, 1.2, -0.25), sth, "kasa_indigo", y=height(sx, sz) + 0.75, tilt=1.2)
    cx, cz, cth = beside("Boat shed", 3.4, 1)
    if free(cx, cz, 1.0, 1.8):
        cart(cx, cz, cth + 0.4)
        OCC.append((cx, cz, 1.2))
    wx, wz, _ = beside("Boat shed", 7.5, 1)
    if free(wx, wz, 0.6):
        well(wx, wz)
        OCC.append((wx, wz, 0.8))
    nobori(*local(sx, sz, sth, 2.3, 0.9), sth, "nobori_red")

    # ---------------- The river road: the way-marker, willows over the creek, the ticket booth, lost and found.
    mx, mz, mth = beside("River road", 2.0, 1)
    signpost(mx, mz, mth)
    OCC.append((mx, mz, 0.9))
    bx, bz, bth = beside("Ticket booth", 3.0, 1)
    ticket_booth(bx, bz, bth)
    OCC.append((bx, bz, 2.4))
    for lx in (-0.75, 0.75):
        teruteru(*local(bx, bz, bth, lx, 1.25), height(bx, bz) + 2.05)
    lx, lz, lth = beside("Jetty", 3.3, 1)
    # Keep the jetty sightline clear of the thatched roof.
    lost_and_found(lx - 3.0, lz + 0.45, lth)
    OCC.append((lx, lz, 2.2))
    for k in range(2):
        x, z, th = beside("Ticket booth", 1.6, -1 if k else 1)
        nobori(x - 1.5 * k, z + 1.0, th, ("nobori_indigo", "nobori_white")[k])
    c = CREEKS[0]
    for k, (x, z) in enumerate(c["line"][6::9]):
        i = c["line"].index((x, z))
        hd = heading(c["line"], i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):
            wx, wz = x + nx * side * (c["w"] + 2.2), z + nz * side * (c["w"] + 2.2)
            if Z0 + 12 < wz < Z1 - 12 and free(wx, wz, 1.0, 2.9):
                if (k + side) % 3:
                    willow(wx, wz, random.uniform(0.95, 1.15))
                    OCC.append((wx, wz, 1.4))
                else:
                    for j in range(3):  # a bank of hydrangeas down to the water
                        ax_, az_ = wx + nx * side * (j - 1) * 0.9 - nz * 0.4 * j, wz + nz * side * (j - 1) * 0.9 + nx * 0.4 * j
                        if free(ax_, az_, 0.4, 1.8):
                            ajisai(ax_, az_, random.uniform(0.9, 1.15))
                            OCC.append((ax_, az_, 0.6))
        if k % 3 == 1 and Z0 + 12 < z < Z1 - 12:
            lily_frog(x + nx * 0.3, z + nz * 0.3, random.uniform(0, 2 * math.pi), frog_on=k % 2 == 1)
        if k % 2 == 0:
            rx, rz = x + nx * (c["w"] + 0.3), z + nz * (c["w"] + 0.3)
            if Z0 + 12 < rz < Z1 - 12:
                reeds(rx, rz, 7)
    hx, hz = min(c["line"], key=lambda q: abs(q[1] - 20))
    heron(hx + 0.4, hz, 0.8, y=-0.3)

    # ---------------- The river: willows, pines and reeds along the near bank, boats under sail, a ferry on its
    # way over, and on the far bank Hot Spring Town's inn, its landing and a few houses.
    for k, (x, z, nx, nz) in enumerate(bank_line(1, 1.0)):
        if k % 7 == 0:
            tx, tz = x - nx * 2.6, z - nz * 2.6
            if free(tx, tz, 1.0, 2.9):
                (willow if k % 3 else pine)(tx, tz, random.uniform(0.95, 1.2))
                OCC.append((tx, tz, 1.3))
        if k % 3 == 1 and free(x - nx * 0.6, z - nz * 0.6, 0.1, 1.2) and all(dist_to(p["line"], x, z) > 3 for p in PIERS):
            reeds(x - nx * 0.2, z - nz * 0.2, random.randint(5, 9))
    rx = lambda x_: min(range(len(river)), key=lambda i: abs(river[i][0] - x_))
    for x_, off, kind in ((-17, -2.0, "sail"), (11, 2.8, "ferry"), (31, -3.6, "sail"), (-53, 3.5, "boat"), (3, -4.9, "boat"), (-34, 4.0, "boat"), (52, 3.0, "sail")):
        i = rx(x_)
        hd = heading(river, i)
        x, z = river[i][0] - math.sin(hd) * off, river[i][1] + math.cos(hd) * off
        if kind == "sail":
            sailboat(x, z, hd + random.uniform(-0.15, 0.15))
        elif kind == "ferry":
            ferry_boat(x, z, hd + math.pi / 2 - 0.25)
        else:
            boat(x, z, -hd + random.uniform(-0.3, 0.3))
    for x_ in (-25, 42, -48):
        i = rx(x_)
        hd = heading(river, i)
        heron(river[i][0] + math.sin(hd) * (RIVER_W - 0.6), river[i][1] - math.cos(hd) * (RIVER_W - 0.6), hd, y=-0.3)
    # The far bank: Hot Spring Town's landing straight over from the jetty, a big inn, a hokora and a few houses.
    (ax, az), (bx, bz) = PIERS[1]["line"]
    i = rx(bx)
    hd = heading(river, i)
    fx, fz = river[i][0] + math.sin(hd) * (RIVER_W + 2.6), river[i][1] - math.cos(hd) * (RIVER_W + 2.6)
    minka(fx, fz, facing(math.sin(hd), -math.cos(hd)) + math.pi, w=4.4, d=3.0)
    OCC.append((fx, fz, 2.6))
    for k, dx_ in enumerate((-5.5, 5.0, -10.5)):
        hx, hz = fx + math.cos(hd) * dx_, fz + math.sin(hd) * dx_ - 1.2
        if k == 0:
            hokora(hx, hz, facing(math.sin(hd), -math.cos(hd)) + math.pi)
        else:
            machiya(hx, hz, facing(math.sin(hd), -math.cos(hd)) + math.pi, w=2.6, shop=False)
        OCC.append((hx, hz, 2.0))
    gx, gz = river[i][0] + math.sin(hd) * (RIVER_W - 0.6), river[i][1] - math.cos(hd) * (RIVER_W - 0.6)
    gangi(gx, gz, facing(-math.sin(hd), math.cos(hd)), w=3.0, steps=4)
    for k in range(5):  # the inns' indigo banners along the far bank
        lx_ = fx + math.cos(hd) * (k - 2) * 2.4
        lz_ = fz + math.sin(hd) * (k - 2) * 2.4 + 1.6
        if k != 2:
            nobori(lx_, lz_, facing(math.sin(hd), -math.cos(hd)) + math.pi, "nobori_indigo")

    # ---------------- Rice fields on the way in, a farmhouse and scarecrow; the woods round it all.
    for k, (cx, cz, w, d) in enumerate(((-39, 28, 8, 6), (-28, 31, 7, 6), (-39, 38, 8, 5), (-17, 29, 6, 5), (-50, 32, 7, 6), (-28, 41, 7, 5),
                                         (-16, 40, 6, 5), (-50, 42, 7, 5))):
        if free(cx, cz, 2.5, 3.0):
            paddy(cx, cz, w, d, 0.05 * k)
            for a in range(int(w / 2) + 1):
                for b in range(int(d / 2) + 1):
                    OCC.append((cx - w / 2 + a * 2, cz - d / 2 + b * 2, 1.4))
    for x, z, th in ((-53, 31, facing(0.4, -1)), (-60, 40, facing(0.5, -1)), (-8, 46, facing(0, -1)), (-36, 48, facing(0.2, -1)),
                     (40, 30, facing(-0.4, -1)), (52, 36, facing(-0.5, -1)), (34, 44, facing(-0.2, -1))):
        if free(x, z, 2.0):
            minka(x, z, th)
            OCC.append((x, z, 3.0))
    for x, z in ((-22, 38.5), (-44, 33.5)):
        if free(x, z, 0.6):
            kakashi(x, z, 0.3)
            OCC.append((x, z, 0.6))
    for k in range(3):
        hx, hz = -8 + k * 4.9, 20 + (k % 2) * 3.5
        if free(hx, hz, 0.8):
            haystack(hx, hz)
            OCC.append((hx, hz, 0.9))
    # The rainy season: hydrangeas lining the roads, puddles on them, frogs about.
    for zid, every, sides in (("landing", 2.6, (1,)), ("square", 2.2, (1, -1)), ("riverside", 1.6, (1, -1)), ("fields", 4.0, (1, -1))):
        ajisai_lane([p_ for p_ in road if zone_at(*p_)[0] == zid], 2.15, every, sides)
    for k in range(8, len(road) - 8, 34):
        x0, z0 = road[k]
        if water_dist(x0, z0) > RIVER_W + 2.5 and all(math.hypot(x0 - bx_, z0 - bz_) > 3 for bx_, bz_ in BRIDGE) \
                and all(dist_to(p["line"], x0, z0) > 3 for p in PIERS):
            hd = heading(road, k)
            off = random.uniform(-0.7, 0.7)
            puddle(x0 - math.sin(hd) * off, z0 + math.cos(hd) * off, random.uniform(0.35, 0.75), -hd + random.uniform(-0.4, 0.4))
    for _ in range(26):
        x, z = random.uniform(X0 + 8, X1 - 8), random.uniform(Z0 + 8, Z1 - 8)
        if free(x, z, 0.2, 1.8) and water_dist(x, z) < RIVER_W + 4:
            frog(x, z, random.uniform(0, 2 * math.pi))
    # ---------------- The rainy season's own sights, filling the land behind the river town:
    # a hydrangea temple on its low hill, an iris garden with a zigzag boardwalk, the umbrella makers' street
    # with umbrellas drying, rice being planted, and a lotus pond.
    tx, tz, tth = 4.0, 43.0, facing(0, -1)  # the hydrangea temple (ajisai-dera), facing the town
    y = height(tx, tz)
    box("platform", "stone", (8.6, 6.4, 0.5), (tx, tz, y + 0.2), tth, bevel=0.05)
    box("temple", "wood_dark", (7.0, 4.8, 2.1), (tx, tz, y + 0.45 + 1.05), tth)
    for lx in (-3.5, -1.75, 0, 1.75, 3.5):
        px, pz = local(tx, tz, tth, lx, 2.45)
        cylinder("pillar", "timber", 0.14, 2.2, (px, pz, y + 0.45), segs=8)
    fx, fz = local(tx, tz, tth, 0, 2.42)
    box("temple_doors", "plaster", (4.6, 0.05, 1.5), (fx, fz, y + 1.3), tth)
    hip_roof("temple_roof", "tile", 7.0, 4.8, 2.4, (tx, tz, y + 2.55), tth, overhang=1.2)
    OCC.append((tx, tz, 5.2))
    bx_, bz_ = local(tx, tz, tth, 6.6, 1.0)  # the bell tower
    yb = height(bx_, bz_)
    for lx in (-0.8, 0.8):
        for lf in (-0.8, 0.8):
            px, pz = local(bx_, bz_, tth, lx, lf)
            cylinder("bell_post", "timber", 0.1, 2.6, (px, pz, yb), segs=6)
    hip_roof("bell_roof", "tile", 2.0, 2.0, 1.1, (bx_, bz_, yb + 2.6), tth, overhang=0.5)
    cylinder("bell", "copper", 0.42, 0.9, (bx_, bz_, yb + 1.4), segs=14, r2=0.34)
    OCC.append((bx_, bz_, 1.6))
    for k in range(9):  # stone steps down the hill towards the town, hydrangeas banked on both sides
        sx_, sz_ = local(tx, tz, tth, 0, 4.4 + k * 1.0)
        box("temple_steps", "stone", (2.2, 0.95, 0.22), (sx_, sz_, height(sx_, sz_) + 0.04), tth)
        OCC.append((sx_, sz_, 1.2))
        for side in (-1, 1):
            for j in range(2):
                hx_, hz_ = local(tx, tz, tth, side * (1.9 + j * 1.15), 4.4 + k * 1.0 + j * 0.5)
                if free(hx_, hz_, 0.45, 1.2):
                    ajisai(hx_, hz_, random.uniform(1.0, 1.25))
                    OCC.append((hx_, hz_, 0.55))
    gx_, gz_ = local(tx, tz, tth, 0, 13.8)  # the temple gate at the foot of the steps
    yg = height(gx_, gz_)
    for lx in (-1.4, 1.4):
        px, pz = local(gx_, gz_, tth, lx, 0)
        cylinder("gate_post", "timber", 0.16, 2.5, (px, pz, yg), segs=8)
    gable_roof("gate_roof", "tile", 3.8, 1.6, 0.8, (gx_, gz_, yg + 2.5), tth, overhang=0.4)
    OCC.append((gx_, gz_, 2.0))
    for ring in range(1, 6):  # the hydrangea slopes all round the temple, row on row
        n = 10 + ring * 5
        for k in range(n):
            a = k / n * 2 * math.pi
            hx_, hz_ = tx + math.cos(a) * (4.8 + ring * 1.25), tz + math.sin(a) * (3.8 + ring * 1.25)
            if free(hx_, hz_, 0.45, 1.6):
                ajisai(hx_, hz_, random.uniform(1.0, 1.3))
                OCC.append((hx_, hz_, 0.55))
    for k, lx in enumerate((-2.4, 2.4)):
        px, pz = local(tx, tz, tth, lx, 3.6)
        toro(px, pz, 1.1)
        bangasa(*local(tx, tz, tth, lx * 0.55, 3.3), tth, KASA[k + 1], y=height(tx, tz) + 0.55, tilt=1.0)

    ix, iz, ith = 51.0, 20.0, 0.08  # the iris garden: flooded beds of irises and a zigzag boardwalk over them
    yi = height(ix, iz)
    box("iris_water", "paddy", (14.0, 9.0, 0.06), (ix, iz, yi + 0.02), ith)
    for lf in (-4.5, 4.5):
        box("dike", "dike", (14.3, 0.3, 0.22), (*local(ix, iz, ith, 0, lf), yi + 0.08), ith)
    for lx in (-7.0, 7.0):
        box("dike", "dike", (0.3, 9.3, 0.22), (*local(ix, iz, ith, lx, 0), yi + 0.08), ith)
    walk = [(-7.6, -1.0), (-4.0, -1.0), (-4.0, 1.6), (-0.5, 1.6), (-0.5, -1.8), (3.0, -1.8), (3.0, 1.0), (7.6, 1.0)]
    for (ax_, af_), (bx2, bf2) in zip(walk, walk[1:]):
        mx_, mf_ = (ax_ + bx2) / 2, (af_ + bf2) / 2
        lng = math.hypot(bx2 - ax_, bf2 - af_)
        horiz = abs(bf2 - af_) < 0.01
        box("yatsuhashi", "wood", (lng + 0.7 if horiz else 0.7, 0.7 if horiz else lng + 0.7, 0.08),
            (*local(ix, iz, ith, mx_, mf_), yi + 0.26), ith)
        for t in (0.0, 1.0):
            px, pz = local(ix, iz, ith, ax_ + (bx2 - ax_) * t, af_ + (bf2 - af_) * t)
            cylinder("yatsuhashi_post", "wood_dark", 0.05, 0.25, (px, pz, yi), segs=5)
    on_walk = lambda lx, lf: any(min(a[0], b[0]) - 0.7 < lx < max(a[0], b[0]) + 0.7 and min(a[1], b[1]) - 0.7 < lf < max(a[1], b[1]) + 0.7
                                  for a, b in zip(walk, walk[1:]))
    for i in range(14):
        for j in range(9):
            lx, lf = -6.4 + i * 0.98 + random.uniform(-0.15, 0.15), -3.9 + j * 0.98 + random.uniform(-0.15, 0.15)
            if not on_walk(lx, lf):
                px, pz = local(ix, iz, ith, lx, lf)
                for b in range(3):  # sword leaves and big open flowers, purple, lilac or white
                    cylinder("iris_leaf", "reed", 0.03, random.uniform(0.55, 0.8), (px + random.uniform(-0.18, 0.18), pz + random.uniform(-0.18, 0.18), yi), segs=4, smooth=False)
                for b in range(2):
                    blob("iris_flower", ("iris", "iris_pale", "iris_white", "iris")[(i + j + b) % 4], 0.13,
                         (px + random.uniform(-0.2, 0.2), pz + random.uniform(-0.2, 0.2), yi + random.uniform(0.6, 0.8)), sub=1, scale=(1, 1, 0.7))
    for k in range(14):
        OCC.append((*local(ix, iz, ith, -6.5 + k, -3.5), 1.2))
        OCC.append((*local(ix, iz, ith, -6.5 + k, 0.0), 1.2))
        OCC.append((*local(ix, iz, ith, -6.5 + k, 3.5), 1.2))
    hx_, hz_ = local(ix, iz, ith, -9.6, 3.2)  # an arbour to watch the irises from, a parasol by it
    if free(hx_, hz_, 1.4, 2.4):
        chaya(hx_, hz_, facing(1, 0))
        OCC.append((hx_, hz_, 2.6))
    for k in range(4):
        px, pz = local(ix, iz, ith, -5 + k * 3.4, -5.6)
        if free(px, pz, 0.6, 1.8):
            ajisai(px, pz, 1.1)
            OCC.append((px, pz, 0.6))

    ux0, ux1, uz = -36.0, -12.0, 12.0  # the umbrella makers' street: workshops on the far side, umbrellas drying
    for k in range(6):  # out front between showers, teru teru bozu at the eaves
        x = ux0 + k * (ux1 - ux0) / 5
        hx_, hz_ = x, uz + 4.6
        if free(hx_, hz_, 1.4, 2.6):
            machiya(hx_, hz_, facing(0, -1), w=2.8, shop=k % 2 == 0)
            OCC.append((hx_, hz_, 1.8))
            for lx in (-0.8, 0.0, 0.8):
                teruteru(*local(hx_, hz_, facing(0, -1), lx, 1.3), height(hx_, hz_) + 2.0)
        if k % 2 == 0:
            print("umbrella street yard:", kasa_yard(x + 2.0, uz, facing(0, -1), cols=3, rows=2, gap=1.3))
        else:
            for j in range(3):
                bx2, bz2 = x - 1.0 + j * 1.0, uz - 0.4
                if free(bx2, bz2, 0.5, 2.0):
                    bangasa(bx2, bz2, facing(0, -1) + (j - 1) * 0.3, KASA[(k + j) % len(KASA)],
                            y=height(bx2, bz2) + 0.55, tilt=0.9)
                    OCC.append((bx2, bz2, 0.6))
    lantern_line((ux0 - 1, uz + 2.0), (ux1 + 1, uz + 2.0), n=10, h=2.5)
    for x in (ux0 - 2.5, ux1 + 2.5):
        if free(x, uz + 1.0, 0.5, 2.0):
            nobori(x, uz + 1.0, facing(0, -1), "nobori_indigo")
            OCC.append((x, uz + 1.0, 0.5))

    for cx, cz, w, d in ((-6, 14, 7, 5), (3, 15, 6, 5), (-6, 23, 7, 5), (12, 19, 5, 6)):  # rice being planted:
        if free(cx, cz, 2.6, 3.0):  # paddies with planters in sedge hats bent over the rows
            paddy(cx, cz, w, d, 0.04)
            for a in range(int(w / 2) + 1):
                for b in range(int(d / 2) + 1):
                    OCC.append((cx - w / 2 + a * 2, cz - d / 2 + b * 2, 1.4))
            for k in range(2):
                px, pz = cx - w / 4 + k * w / 2, cz + random.uniform(-1, 1)
                yy = height(px, pz)
                cylinder("planter", "kasa_indigo", 0.16, 0.55, (px, pz, yy + 0.05), segs=6, r2=0.12)
                cylinder("sedge_hat", "straw", 0.32, 0.18, (px, pz, yy + 0.58), segs=10, r2=0.02)

    if PONDS:  # the lotus pond by the far farms, irises at its edge
        pond_life(PONDS[0], rocks=18, lilies=16, lotus=10, reeds=12, irises=10)
        for k in range(10):
            a = k / 10 * 2 * math.pi
            hx_, hz_ = PONDS[0]["at"][0] + math.cos(a) * (PONDS[0]["r"] + 2.2), PONDS[0]["at"][1] + math.sin(a) * (PONDS[0]["r"] + 2.2)
            if free(hx_, hz_, 0.5, 1.6):
                (ajisai if k % 3 else willow)(hx_, hz_, 1.1)
                OCC.append((hx_, hz_, 0.6 if k % 3 else 1.3))
    rim_woods([cedar, pine, cedar, maple, bamboo, pine])
    scatter("riverside", [ajisai, bush, willow], 16, r=1.0)
    scatter("fields", [bush, pine, persimmon], 18, r=1.0)
    for _ in range(80):
        x, z = random.uniform(X0 + 6, X1 - 6), random.uniform(Z0 + 6, Z1 - 6)
        if zone_at(x, z)[0] not in ("landing", "square") and free(x, z, 1.0):
            (pine if random.random() < 0.4 else ajisai if random.random() < 0.5 else bush)(x, z, random.uniform(0.9, 1.2))
            OCC.append((x, z, 1.0))


# ---------------- Inari Shrine Town (n5-shrine): wisteria, foxes, a thousand torii and the little station.
def fuji_dana(x, z, th, w=3.6, d=2.6):
    """A wisteria trellis: four posts and a lattice of poles, the vine's leaves on top and its long purple
    clusters hanging down through it, low enough to walk under."""
    y = height(x, z)
    top = 2.35
    for lx in (-w / 2, w / 2):
        for lf in (-d / 2, d / 2):
            cylinder("fuji_post", "timber", 0.07, top, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    for k in range(4):
        lf = -d / 2 + k * d / 3
        box("fuji_pole", "bamboo", (w + 0.4, 0.06, 0.06), (*local(x, z, th, 0, lf), y + top), th)
    for k in range(4):
        lx = -w / 2 + k * w / 3
        box("fuji_pole", "bamboo", (0.06, d + 0.4, 0.06), (*local(x, z, th, lx, 0), y + top + 0.05), th)
    for k in range(5):
        blob("fuji_leaves", "leaf", 0.7, (*local(x, z, th, -w / 2 + k * w / 4, random.uniform(-0.3, 0.3)), y + top + 0.2),
             sub=1, scale=(1.3, 1.6, 0.35))
    for i in range(7):
        for j in range(4):
            lx = -w / 2 + 0.25 + i * (w - 0.5) / 6 + random.uniform(-0.12, 0.12)
            lf = -d / 2 + 0.25 + j * (d - 0.5) / 3 + random.uniform(-0.12, 0.12)
            ln = random.uniform(0.5, 0.95)
            cylinder("fuji_cluster", "fuji" if (i + j) % 3 else "fuji_pale", 0.13, ln, (*local(x, z, th, lx, lf), y + top - ln),
                     segs=6, r2=0.09)
            blob("fuji_tip", "fuji_pale" if (i + j) % 3 else "fuji", 0.09, (*local(x, z, th, lx, lf), y + top - ln), sub=1,
                 scale=(1, 1, 1.6))


def fox_statue(x, z, th, s=1.0, key="fox_white"):
    """A stone fox, the messenger of Inari, sitting on a pedestal with its red bib, tail curled up behind."""
    y = height(x, z)
    box("fox_pedestal", "stone", (0.62 * s, 0.62 * s, 0.75 * s), (x, z, y + 0.37 * s), th, bevel=0.03)
    top = y + 0.75 * s
    blob("fox_body", key, 0.24 * s, (*local(x, z, th, 0, -0.02 * s), top + 0.3 * s), sub=2, scale=(0.85, 0.9, 1.45))
    hx, hz = local(x, z, th, 0, 0.06 * s)
    blob("fox_head", key, 0.17 * s, (hx, hz, top + 0.72 * s), sub=2, scale=(0.9, 1.0, 0.95))
    sx, sz = local(x, z, th, 0, 0.24 * s)
    snout = cylinder("fox_snout", key, 0.08 * s, 0.2 * s, (sx, sz, top + 0.68 * s), segs=8, r2=0.02 * s)
    snout.rotation_euler = (-math.pi / 2 + 0.25, 0, th)
    for side in (-1, 1):
        ex, ez = local(x, z, th, side * 0.09 * s, 0.03 * s)
        cylinder("fox_ear", key, 0.06 * s, 0.17 * s, (ex, ez, top + 0.82 * s), segs=6, r2=0.005, smooth=False)
        ix, iz = local(x, z, th, side * 0.09 * s, 0.07 * s)
        cylinder("fox_ear_in", "torii", 0.03 * s, 0.1 * s, (ix, iz, top + 0.84 * s), segs=5, r2=0.004, smooth=False)
    tx, tz = local(x, z, th, 0.12 * s, -0.26 * s)
    blob("fox_tail", key, 0.13 * s, (tx, tz, top + 0.45 * s), sub=1, scale=(0.9, 0.9, 2.6))
    blob("fox_tail_tip", key, 0.11 * s, (*local(x, z, th, 0.14 * s, -0.24 * s), top + 0.85 * s), sub=1)
    cylinder("fox_bib", "torii", 0.2 * s, 0.14 * s, (*local(x, z, th, 0, 0.06 * s), top + 0.5 * s), segs=10, r2=0.13 * s)


def ema_board(x, z, th, w=2.0):
    """The wishing board: rows of small wooden plaques hung on a roofed rack."""
    y = height(x, z)
    for lx in (-w / 2, w / 2):
        cylinder("ema_post", "timber", 0.06, 1.9, (*local(x, z, th, lx, 0), y), segs=6, smooth=False)
    gable_roof("ema_roof", "tile", w + 0.1, 0.4, 0.25, (x, z, y + 1.9), th, overhang=0.15)
    for row, hy in enumerate((1.6, 1.25, 0.9)):
        box("ema_bar", "wood_dark", (w, 0.05, 0.05), (*local(x, z, th, 0, 0), y + hy + 0.12), th)
        for k in range(7):
            px, pz = local(x, z, th, -w / 2 + 0.17 + k * (w - 0.34) / 6 + (row % 2) * 0.08, 0.04)
            box("ema", "ema", (0.17, 0.02, 0.12), (px, pz, y + hy), th + random.uniform(-0.15, 0.15))


def diary_pavilion(x, z, th):
    """A little open pavilion by the shrine where the fox keeps its diary: a desk with a big open book and a brush
    stand, a cushion, a lantern."""
    y = height(x, z)
    box("pav_floor", "wood", (2.6, 2.2, 0.3), (x, z, y + 0.15), th)
    for lx in (-1.2, 1.2):
        for lf in (-1.0, 1.0):
            cylinder("pav_post", "torii", 0.07, 2.1, (*local(x, z, th, lx, lf), y + 0.3), segs=8, smooth=False)
    hip_roof("pav_roof", "copper", 2.6, 2.2, 0.9, (x, z, y + 2.35), th, overhang=0.45)
    box("pav_desk", "wood_dark", (1.1, 0.55, 0.35), (*local(x, z, th, 0, 0.1), y + 0.48), th)
    box("diary", "shoji", (0.56, 0.36, 0.05), (*local(x, z, th, 0, 0.12), y + 0.68), th)
    box("diary_cover", "kohaku_red", (0.58, 0.38, 0.03), (*local(x, z, th, 0, 0.12), y + 0.65), th)
    cylinder("brush", "black", 0.015, 0.26, (*local(x, z, th, 0.42, 0.12), y + 0.66), segs=5, smooth=False)
    box("cushion", "indigo", (0.55, 0.55, 0.1), (*local(x, z, th, 0, -0.5), y + 0.35), th, bevel=0.03)
    chochin_red(*local(x, z, th, 1.2, 1.0), y + 2.0, 1.0)


def mask_stall(x, z, th):
    """A stall of fox masks: white faces with red markings hung in rows on a board behind the counter."""
    yatai(x, z, th, "nobori_white", "fruit_orange")
    y = height(x, z)
    for row, hy in enumerate((1.25, 1.55)):
        for k in range(5):
            px, pz = local(x, z, th, -0.7 + k * 0.35, -0.3)
            blob("mask", "fox_white", 0.12, (px, pz, y + hy), sub=1, scale=(0.9, 0.4, 1.1))
            for side in (-1, 1):
                ex, ez = local(px, pz, th, side * 0.06, 0.02)
                cylinder("mask_ear", "torii", 0.035, 0.09, (ex, ez, y + hy + 0.1), segs=5, r2=0.004, smooth=False)


def station_house(x, z, th, w=5.2, d=2.8):
    """The little country station: a wooden building with a plaster band and a tiled roof, the name board on
    top, the ticket window with its counter facing the road, a bench and a clock under the eaves."""
    y = height(x, z)
    box("station_floor", "stone", (w + 0.8, d + 0.8, 0.25), (x, z, y + 0.12), th)
    box("station", "board_fence", (w, d, 2.1), (x, z, y + 1.3), th, bevel=0.02)
    box("station_band", "plaster", (w + 0.04, d + 0.04, 0.6), (x, z, y + 2.05), th)
    hip_roof("station_roof", "tile", w, d, 1.0, (x, z, y + 2.35), th, overhang=0.6)
    box("station_name", "kanban", (2.4, 0.08, 0.5), (*local(x, z, th, 0, d / 2 + 0.25), y + 2.75), th, bevel=0.02)
    box("station_name_text", "black", (1.7, 0.09, 0.14), (*local(x, z, th, 0, d / 2 + 0.25), y + 2.75), th)
    wx, wz = local(x, z, th, -1.1, d / 2 + 0.02)
    box("ticket_window", "shoji", (1.2, 0.04, 0.6), (wx, wz, y + 1.4), th)
    box("ticket_counter", "wood", (1.4, 0.35, 0.06), (*local(x, z, th, -1.1, d / 2 + 0.16), y + 1.05), th)
    box("ticket_noren", "indigo", (1.3, 0.03, 0.3), (*local(x, z, th, -1.1, d / 2 + 0.08), y + 1.85), th)
    box("station_door", "shoji", (1.2, 0.04, 1.6), (*local(x, z, th, 1.1, d / 2 + 0.02), y + 1.05), th)
    box("station_bench", "wood", (1.6, 0.42, 0.42), (*local(x, z, th, 1.1, d / 2 + 0.65), y + 0.21), th)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.26, radius2=0.26, depth=0.05)
    face = to_obj(bm, "station_clock", "shoji", smooth=True)
    cx, cz = local(x, z, th, 0, d / 2 + 0.05)
    place(face, cx, cz, y + 2.05, th)
    face.rotation_euler = (math.pi / 2, 0, th)
    chochin_red(*local(x, z, th, -2.4, d / 2 + 0.5), y + 1.9, 1.0)


def rails(points, y=0.03):
    """A single track along the points: sleepers across, two rails on them."""
    for i in range(0, len(points) - 1, 3):
        x, z = points[i]
        hd = heading(points, i)
        box("sleeper", "timber", (0.22, 1.5, 0.08), (x, z, height(x, z) + y), -hd)
    for i in range(0, len(points) - 4, 4):
        (ax, az), (bx, bz) = points[i], points[i + 4]
        hd = math.atan2(bz - az, bx - ax)
        ln = math.hypot(bx - ax, bz - az)
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):
            box("rail", "rail", (ln + 0.02, 0.06, 0.08), (mx + nx * side * 0.5, mz + nz * side * 0.5, height(mx, mz) + y + 0.08), -hd)


def little_train(x, z, hd):
    """The one-car country train that runs to Tea Hill Village: cream and green, windows all along, a lamp at
    each end, standing on the track. hd: the way the track runs."""
    y = height(x, z) + 0.15
    box("train_under", "black", (6.0, 1.7, 0.4), (x, z, y + 0.35), -hd)
    box("train_body", "train_cream", (6.4, 2.0, 1.4), (x, z, y + 1.25), -hd, bevel=0.06)
    box("train_band", "train_green", (6.44, 2.04, 0.5), (x, z, y + 0.7), -hd, bevel=0.04)
    box("train_roof", "stone_dark", (6.5, 2.1, 0.22), (x, z, y + 2.02), -hd, bevel=0.08)
    nx, nz = -math.sin(hd), math.cos(hd)
    cx, cz = math.cos(hd), math.sin(hd)
    for side in (-1, 1):
        for k in range(6):
            wx, wz = x + cx * (-2.5 + k * 1.0) + nx * side * 1.01, z + cz * (-2.5 + k * 1.0) + nz * side * 1.01
            box("train_window", "black", (0.7, 0.04, 0.55), (wx, wz, y + 1.45), -hd)
        for k in (-2.2, -1.2, 1.2, 2.2):
            px, pz = x + cx * k + nx * side * 0.78, z + cz * k + nz * side * 0.78
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.3, radius2=0.3, depth=0.08)
            wheel = to_obj(bm, "train_wheel", "black", smooth=True)
            place(wheel, px, pz, y + 0.22, -hd)
            wheel.rotation_euler = (math.pi / 2, 0, -hd)
    for end in (-1, 1):
        ex, ez = x + cx * end * 3.22, z + cz * end * 3.22
        box("train_front_window", "black", (0.04, 1.4, 0.5), (ex, ez, y + 1.45), -hd)
        blob("train_lamp", "toro_light", 0.1, (ex, ez, y + 1.95), sub=1)


def tea_field(cx, cz, w, d, th=0.0):
    """A small tea garden: rows of round-topped tea bushes, clipped low, with paths between (a first glimpse of
    Tea Hill Village, the next town)."""
    rows = int(d / 1.2)
    for r in range(rows + 1):
        lf = -d / 2 + r * d / max(rows, 1)
        n = int(w / 0.75)
        for k in range(n + 1):
            lx = -w / 2 + k * w / n
            x, z = local(cx, cz, th, lx, lf)
            if dist_to(road, x, z) < 2.0 or water_dist(x, z) < RIVER_W + 1.0 or pond_dist(x, z) < 1.0 \
                    or any(math.hypot(x - ox, z - oz) < orr + 0.3 for ox, oz, orr in OCC):
                continue
            blob("tea_bush", "tea", 0.45, (x, z, height(x, z) + 0.22), sub=1, scale=(1.0, 0.85, 0.75))
        for k in range(0, n + 1, 2):
            x, z = local(cx, cz, th, -w / 2 + k * w / n, lf)
            OCC.append((x, z, 0.9))


TOWN_DRESS = {"pond_town": dress_pond_town, "market_town": dress_market_town, "ferry_town": dress_ferry_town}

# A town may keep its dressing in a file of its own, tools/world/towns/<dress>.py, run here with all of this
# file's helpers at hand; it defines dress_<dress>().
_TOWN_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "towns", f"{DRESS}.py")
if DRESS not in TOWN_DRESS and os.path.exists(_TOWN_FILE):
    exec(compile(open(_TOWN_FILE, encoding="utf-8").read(), _TOWN_FILE, "exec"), globals())
    TOWN_DRESS[DRESS] = globals()[f"dress_{DRESS}"]

if DRESS == "dream_town" and "--summer-gate" in sys.argv:
    from summer_gate import render
    render(globals(), out_dir)
    sys.exit(0)

if DRESS == "pass_town" and "--pass-gate" in sys.argv:
    from pass_gate import render
    render(globals(), out_dir)
    sys.exit(0)

build_ground()
water()
if DRESS == "n5":
    dress()
    mark_areas()
    road_surfaces()
else:
    TOWN_DRESS[DRESS]()
ground_cover()

def paint_foliage():
    """Bakes light and shade into the foliage's vertex colours: darker low down and deep inside a crown,
    lighter on its top and outer bulges, each crown a little different in hue. The texture coordinates carry
    what the app's wind needs: u a phase for the tree, v how far it sways (0 at the ground)."""
    bpy.context.view_layer.update()  # so each object's matrix_world is where it was placed
    for ob in [o for o in COLL.objects if o.type == "MESH" and not o.get("painted")]:
        name = ob.data.materials[0].name if ob.data.materials else ""
        if name not in LEAF_COL:
            continue
        mw = ob.matrix_world
        rot = mw.to_3x3()
        world = [mw @ v.co for v in ob.data.vertices]
        centre = sum(world, Vector()) / len(world)
        zmin, zmax = min(v.z for v in world), max(v.z for v in world)
        ground = height(ob.location.x, -ob.location.y)  # (0 for the kit, built on flat ground)
        base = srgb(LEAF_COL[name])
        tint = (random.uniform(0.93, 1.05), random.uniform(0.95, 1.05), random.uniform(0.9, 1.04))
        phase = (math.sin(ob.location.x * 0.37 + ob.location.y * 0.21) * 0.5 + 0.5)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        col = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
        uv = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for loop in f.loops:
                p = mw @ loop.vert.co
                n = (rot @ loop.vert.normal).normalized()
                up = (p.z - zmin) / max(0.05, zmax - zmin)
                d = p - centre
                out = n.dot(d.normalized()) if d.length > 1e-4 else 0.0
                shade = min(1.0, 0.68 + 0.2 * up + 0.18 * max(0.0, out) + 0.08 * max(0.0, n.z))  # sRGB
                loop[col] = (min(1, base[0] * shade * tint[0]), min(1, base[1] * shade * tint[1]),
                             min(1, base[2] * shade * tint[2]), 1.0)
                loop[uv].uv = (phase, max(0.0, min(1.0, (p.z - ground) / 5.0)))
        bm.to_mesh(ob.data)
        bm.free()
        ob["painted"] = True


def shore_foam():
    """A band of foam where the water meets the bank, along both sides of the river and round the pool. It
    follows the real water line (where the ground comes up through the water), found by searching outwards.
    u runs along it in metres (divided by UV_SPAN), v across it: 0 in the water, 1 at the bank."""
    level = -0.3

    def shore(x, z, dx, dz, start, stop):
        lo, hi = start, stop
        if height(x + dx * hi, z + dz * hi) < level:
            return None  # no bank within reach here (the river runs out of the map, or under the bridge)
        for _ in range(18):
            mid = (lo + hi) / 2
            if height(x + dx * mid, z + dz * mid) < level:
                lo = mid
            else:
                hi = mid
        return hi

    def band(points, name):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")
        rows, run = [], 0.0
        for k, (sx, sz, nx, nz) in enumerate(points):
            if k:
                run += math.hypot(sx - points[k - 1][0], sz - points[k - 1][1])
            inner = bm.verts.new(B(sx - nx * 0.7, sz - nz * 0.7, level + 0.015))
            outer = bm.verts.new(B(sx + nx * 0.12, sz + nz * 0.12, level + 0.015))
            rows.append((inner, outer, run))
        for (i0, o0, r0), (i1, o1, r1) in zip(rows, rows[1:]):
            if math.hypot(i0.co.x - i1.co.x, i0.co.y - i1.co.y) > 1.5:
                continue  # a gap where the bank was out of reach
            face = bm.faces.new((i0, i1, o1, o0))
            if face.normal.z < 0:
                face.normal_flip()
            for loop in face.loops:
                r, v = {i0: (r0, 0), o0: (r0, 1), i1: (r1, 0), o1: (r1, 1)}[loop.vert]
                loop[uv].uv = (r / UV_SPAN, v)
        ob = to_obj(bm, name, "shore_foam")
        ob["painted"] = True

    line = resample([(x, z) for x, z in river if X0 - 1 < x < X1 + 1 and Z0 - 1 < z < Z1 + 1], 0.5)
    for sign in (1, -1):
        pts = []
        for k, (x, z) in enumerate(line):
            a, b = line[max(0, k - 1)], line[min(len(line) - 1, k + 1)]
            tx, tz = b[0] - a[0], b[1] - a[1]
            tn = math.hypot(tx, tz) or 1
            nx, nz = -tz / tn * sign, tx / tn * sign
            d = shore(x, z, nx, nz, 0.5, RIVER_W + 1.2)
            if d is not None and X0 < x + nx * d < X1 and Z0 < z + nz * d < Z1:
                pts.append((x + nx * d, z + nz * d, nx, nz))
        band(pts, "river_foam")
    for p in PONDS:
        px, pz = p["at"]
        pts = []
        for k in range(97):
            a = k / 96 * 2 * math.pi
            nx, nz = math.cos(a), math.sin(a)
            d = shore(px, pz, nx, nz, 0.5, p["r"] * 1.5 + 1.2)
            if d is not None:
                pts.append((px + nx * d, pz + nz * d, nx, nz))
        band(pts, "pond_foam")


shore_foam()
paint_foliage()

# ---------------------------------------------------------------- tiles and kit, and export

# Texture coordinates for the materials the app lays a surface on (roof tiles, wood grain, plaster, thatch,
# stone, cloth): in metres, each face projected flat onto itself. On a roof, u runs along the eave and v up the
# slope, so the tile rows and thatch strands run downhill; wood turns so its grain runs along the longer side
# of each face. Each face is shifted by whole steps of UV_STEP to keep the numbers small (the app's texture
# sizes all divide it, so the shift does not show), then divided by UV_SPAN so they fit in 0..1 and compress
# to 16 bits (the app multiplies back). Other materials get one constant point: no extra vertices.
UV_KIND = {
    **dict.fromkeys(("tile", "tile_ridge", "roof_red", "roof_slate", "thatch", "thatch_dark", "reed_thatch"), "slope"),
    **dict.fromkeys(("wood", "wood_dark", "timber", "lattice", "board_fence", "torii", "cedar_bark", "bamboo",
                     "kanban"), "grain"),
    **dict.fromkeys(("water",), "flat"),
    "falls": "grain",
    **dict.fromkeys(("plaster", "wall", "stone", "stone_dark", "moss_stone", "kappa_stone", "rock_mountain",
                     "slab", "slab_dark", "step_stone", "straw", "shoji", "indigo", "nobori_white", "nobori_red",
                     "nobori_indigo", "awning_red", "awning_blue", "awning_green", "cloth", "cloth_ochre",
                     "cloth_green", "kohaku_red", "felt"), "flat"),
}


def project_uvs(ob):
    names = [m.name for m in ob.data.materials]
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    uv = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    up = Vector((0, 0, 1))
    for f in bm.faces:
        name = names[f.material_index]
        if name in ("ground", "shore_foam", "cascade", "foliage") or name in LEAF_COL:
            continue  # these wrote their own (the ground's planar, the wind's weights, the foam's band)
        kind = UV_KIND.get(name)
        if kind is None:
            for loop in f.loops:
                loop[uv].uv = (0.0, 0.0)
            continue
        n = f.normal
        t = up.cross(n)
        t = Vector((1, 0, 0)) if t.length < 0.2 else t.normalized()
        b = n.cross(t)
        us = [loop.vert.co.dot(t) for loop in f.loops]
        vs = [loop.vert.co.dot(b) for loop in f.loops]
        if kind == "grain" and max(us) - min(us) > max(vs) - min(vs):
            us, vs = vs, [-u for u in us]
        du = math.floor(min(us) / UV_STEP) * UV_STEP
        dv = math.floor(min(vs) / UV_STEP) * UV_STEP
        for loop, u, v in zip(f.loops, us, vs):
            loop[uv].uv = ((u - du) / UV_SPAN, (v - dv) / UV_SPAN)
            if loop[uv].uv.x > 1 or loop[uv].uv.y > 1:
                print("warning: a face wider than UV_SPAN:", name)
    bm.to_mesh(ob.data)
    bm.free()



# Plain-coloured things (no surface, not lit, not foliage, not shiny) share one material, "paint", with
# their colour in the vertex colours: a tile then draws in a few dozen calls, not one per colour.
NOT_PLAIN = {"ground", "soil", "soil_dark", "water", "shore_foam", "falls", "cascade", "paint"}


def plain(name):
    info = MAT_INFO.get(name)
    return (info is not None and name not in NOT_PLAIN and name not in UV_KIND and name not in LEAF_COL
            and info[2] is None and info[1] >= 0.45)


def paint_plain(objs):
    paint = mat("paint", "#ffffff", 0.8, vcol=True)
    for ob in objs:
        if not ob.data.materials or not plain(ob.data.materials[0].name):
            continue
        rgb = srgb(MAT_INFO[ob.data.materials[0].name][0])
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        col = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
        for f in bm.faces:
            for loop in f.loops:
                loop[col] = (*rgb, 1.0)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.materials[0] = paint


def with_colour(ob):
    """Joining gives every part the colour attribute: the others get it first, in white (no change)."""
    if "Col" not in ob.data.color_attributes:
        a = ob.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        for d in a.data:
            d.color = (1.0, 1.0, 1.0, 1.0)


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        with_colour(o)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def export(ob, path):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_vertex_color="MATERIAL", export_extras=True, export_yup=True,
                              export_cameras=False, export_lights=False)


TILE = 48.0  # metres; the ground's grid (0.5 m) meets the tiles' edges exactly, so they join without seams
COLS, ROWS = math.ceil(W / TILE), math.ceil(D / TILE)


def tile_of(x, z):
    return (min(COLS - 1, max(0, int((x - X0) // TILE))), min(ROWS - 1, max(0, int((z - Z0) // TILE))))


def split_by_tiles(ob):
    """A big thing (the ground, the river, a long wall) is cut along the tiles' edges: each face goes to the
    tile its centre is in. Returns {tile: object}."""
    out = {}
    mw = ob.matrix_world
    keys = {}
    for f in ob.data.polygons:
        c = mw @ f.center
        keys.setdefault(tile_of(c.x, -c.y), []).append(f.index)
    for key, faces in keys.items():
        part = ob.copy()
        part.data = ob.data.copy()
        COLL.objects.link(part)
        keep = set(faces)
        bm = bmesh.new()
        bm.from_mesh(part.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context="FACES")
        bm.to_mesh(part.data)
        bm.free()
        out[key] = part
    bpy.data.objects.remove(ob, do_unlink=True)
    return out


def r3(v):
    return round(v, 3)


def share_props(world):
    """Keep only repeated, rigid pieces whose transforms fit a kit placement."""
    if L.get("town") not in ("market", "festival", "shrine", "onsen"):
        return world, []
    groups = {}
    for ob in world:
        mesh = ob.data
        if not (4 <= len(mesh.vertices) <= 64 and len(mesh.materials) == 1):
            continue
        material_name = mesh.materials[0].name
        if material_name in LEAF_COL or material_name in NOT_PLAIN or mesh.color_attributes or mesh.uv_layers:
            continue
        if ob.parent or ob.modifiers or ob.rotation_euler.x or ob.rotation_euler.y or tuple(ob.scale) != (1, 1, 1):
            continue
        coords = [v for p in mesh.vertices for v in p.co]
        size = max(map(abs, coords))
        if not 0 < size < 3:
            continue
        shape = tuple(round(v / size, 5) for v in coords)
        faces = tuple((tuple(p.vertices), p.use_smooth) for p in mesh.polygons)
        key = (ob.name.split(".")[0], material_name, shape, faces)
        groups.setdefault(key, []).append((ob, size))

    used, prototypes, discard = set(), [], []
    counts = {}
    for (name, _, _, _), group in groups.items():
        first, size = group[0]
        if len(group) < 12 or len(group) * len(first.data.vertices) < 280:
            continue
        kind = "prop_" + name
        variant = counts.get(kind, 0)
        counts[kind] = variant + 1
        for ob, scale in group:
            x, y, z = ob.location
            PLACED.append((kind, variant, x, z, -y, ob.rotation_euler.z, scale / size))
            used.add(ob)
            if ob != first:
                discard.append(ob)
        first.name = f"{kind}__{variant}"
        first.location = (0, 0, 0)
        first.rotation_euler.z = 0
        prototypes.append(first)
    remaining = [ob for ob in world if ob not in used]
    bpy.data.batch_remove(discard)
    paint_plain(prototypes)
    for ob in prototypes:
        with_colour(ob)
        project_uvs(ob)
    return remaining, prototypes


# The tiles: everything built so far but the kit's copies.
bpy.context.view_layer.update()  # so each object's matrix_world is where it was placed
world = [o for o in COLL.objects if o.type == "MESH"]
world, props = share_props(world)
paint_plain(world)
by_tile = {}
for ob in world:
    xs = [(ob.matrix_world @ Vector(c)) for c in ob.bound_box]
    span = max(max(v.x for v in xs) - min(v.x for v in xs), max(v.y for v in xs) - min(v.y for v in xs))
    if span > 6.0:
        for key, part in split_by_tiles(ob).items():
            by_tile.setdefault(key, []).append(part)
    else:
        c = sum(xs, Vector()) / 8
        by_tile.setdefault(tile_of(c.x, -c.y), []).append(ob)

copies = {}
for kind, v, x, y, z, turn, sc in PLACED:
    row = [r3(x), r3(y), r3(z), r3(turn), r3(sc), v]
    if props:  # Store whole numbers without a redundant decimal in the placement JSON.
        row = [int(n) if n == int(n) else n for n in row]
    copies.setdefault(tile_of(x, z), {}).setdefault(kind, []).append(row)

tiles, triangles = [], 0
for (i, j), objs in sorted(by_tile.items()):
    ob = join(objs, f"tile-{i}-{j}")
    project_uvs(ob)
    ob["kit"] = json.dumps(copies.get((i, j), {}), separators=(",", ":"))  # where its kit copies stand
    name = f"tile-{i}-{j}.glb"
    export(ob, f"{out_dir}/{name}")
    triangles += sum(len(p.vertices) - 2 for p in ob.data.polygons)
    tiles.append({"id": f"{i}-{j}", "file": name,
                  "rect": [X0 + i * TILE, Z0 + j * TILE, min(X1, X0 + (i + 1) * TILE), min(Z1, Z0 + (j + 1) * TILE)],
                  "copies": sum(len(c) for c in copies.get((i, j), {}).values())})
    bpy.data.objects.remove(ob, do_unlink=True)
print("tiles:", len(tiles), "triangles:", triangles, "copies:", len(PLACED))
road_out = [[r3(x), r3(walk_height(x, z)), r3(z)] for x, z in road]  # (before the ground goes flat for the kit)

# A tree in the kit is drawn in one call: its leaves, trunk and flowers share one material, "foliage", with
# their colours in the vertex colours (the trunk loses its grain, which hardly shows). How far each part sways
# goes into its wind weight, as a share of the most any foliage sways (a willow's).
TREES = {"cherry", "maple", "pine", "cedar", "bush", "willow", "hydrangea", "ajisai", "bamboo",
         "fern", "susuki", "zelkova", "persimmon", "mushrooms"}
SWAY_SHARE = {"willow": 1.0, "bamboo_leaf": 0.62, "reed": 0.44, "cedar": 0.22, "pine": 0.22, "susuki_leaf": 0.9,
              "fern": 0.5, "zelkova": 0.3}


def one_material(objs):
    foliage = mat("foliage", "#ffffff", 0.9, vcol=True)
    for ob in objs:
        name = ob.data.materials[0].name
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        col = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
        uv = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
        leafy_part = name in LEAF_COL
        share = SWAY_SHARE.get(name, 0.375)
        rgb = srgb(MAT_INFO[name][0]) if name in MAT_INFO and name != "paint" else None
        for f in bm.faces:
            for loop in f.loops:
                if leafy_part:
                    loop[uv].uv = (loop[uv].uv.x, loop[uv].uv.y * share)
                else:  # a trunk or a flower: its own colour, and it stays still
                    if rgb:
                        shade = 0.85 + 0.15 * max(0.0, f.normal.z)
                        loop[col] = (rgb[0] * shade, rgb[1] * shade, rgb[2] * shade, 1.0)
                    loop[uv].uv = (0.0, 0.0)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.materials[0] = foliage


# The kit: each variant of each kind, built at the origin on flat ground, one object named kind__variant.
FLAT, BUILDING_KIT = True, True
variants = props
for kind, (build, n) in KIT.items():
    if not any(p[0] == kind for p in PLACED):
        continue
    for v in range(n):
        before = set(COLL.objects)
        build(0.0, 0.0, 1.0)
        made = [o for o in COLL.objects if o not in before and o.type == "MESH"]
        paint_foliage()
        paint_plain(made)
        if kind in TREES:
            one_material(made)
        ob = join(made, f"{kind}__{v}")
        project_uvs(ob)
        variants.append(ob)
bpy.ops.object.select_all(action="DESELECT")
for ob in variants:
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=f"{out_dir}/kit.glb", export_format="GLB", use_selection=True, export_apply=True,
                          export_vertex_color="MATERIAL", export_yup=True, export_cameras=False, export_lights=False)
print("kit:", len(variants), "variants, triangles:", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in variants))

# The region, for the app: the road (map coordinates with the ground height), towns, places, zones, tiles.
json.dump({
    "road": road_out,
    "towns": L["towns"],
    "places": L["places"],
    "zones": [{k: z_[k] for k in ("id", "at", "r", "mood", "effect", "effectAt", "effectR", "steam") if k in z_} for z_ in ZONES],
    "mood": L.get("mood"),  # the town's own air between its areas (the app's clear spring day if none)
    "weather": L.get("weather"),  # e.g. "rain": falls all over the town
    "atmos": L.get("atmos"),  # the town's own hour and weather (apps/web/src/components/journey/atmos.ts)
    "size": L["size"],
    "title": L.get("title"),
    "rim": RIM,
    "openings": OPENINGS,
    "exit": L.get("exit"),
    "tile": TILE,
    "tiles": tiles,
    "kit": "kit.glb",
}, open(f"{out_dir}/region.json", "w"))
print("wrote", out_dir)
