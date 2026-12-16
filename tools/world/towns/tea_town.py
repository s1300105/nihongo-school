# Tea Hill Village (n5-tea), the fourth town of N5: run by build.py (see the loader by TOWN_DRESS) with all of
# its helpers at hand. The new-tea season: clipped tea rows ringing the hills in stripes of first-flush green,
# frost fans on their poles, terraces; the halt where the one-car train from Inari stops; the well, the
# farmhouses with their carp streamers, the tea factory by the stream with its waterwheel; the tea shop and the
# lookout on the hill; the school, the post office with its red round post box, and the tasting room's tea house.
#
# The tea rows and the level pads the buildings stand on are planned here, before the ground is built (this file
# runs first): the ground's colour and height read them (ground_colour and base_height are wrapped below), and
# the grass keeps off them (ground_cover is replaced below, denser for a town this big).

M.update({
    "fan_pole": lambda: mat("fan_pole", "#8e979c", 0.5),
    "fan_blade": lambda: mat("fan_blade", "#dfe5e8", 0.5),
    "fan_motor": lambda: mat("fan_motor", "#5f6a70", 0.5),
    "post_red": lambda: mat("post_red", "#cf2f27", 0.5),
    "koi_black": lambda: mat("koi_black", "#2b2e3a", 0.6),
    "koi_red": lambda: mat("koi_red", "#df4a35", 0.6),
    "koi_blue": lambda: mat("koi_blue", "#3f78cf", 0.6),
    "koi_gold": lambda: mat("koi_gold", "#f2c64a", 0.6),
    "koi_white": lambda: mat("koi_white", "#f7f4ec", 0.6),
    "zaru": lambda: mat("zaru", "#c8a865", 0.9),
    "steam": lambda: mat("steam", "#f7f8f6", 0.9),
    "tsutsuji": lambda: mat("tsutsuji", "#e5559a", 0.8),
    "tsutsuji_pale": lambda: mat("tsutsuji_pale", "#f39ac4", 0.8),
    "tea_leaf_pile": lambda: mat("tea_leaf_pile", "#7fb04a", 0.9),
    "bell_bronze": lambda: mat("bell_bronze", "#6f7f5e", 0.45),
    "flag_white": lambda: mat("flag_white", "#f6f2e8", 0.85),
})

SPACING = 1.6  # between tea rows, centre to centre
ROW_HW, ROW_HH = 0.5, 0.7  # a row's half width and height


# ---------------- fast nearness: the road and the water, looked up on a grid
def _grid_of(points, cell=2.0):
    g = {}
    for x, z in points:
        g.setdefault((int(math.floor(x / cell)), int(math.floor(z / cell))), []).append((x, z))
    return g


_ROAD_G = _grid_of(road)
_WATER_G = _grid_of(river + [p for c in CREEKS for p in c["line"]])


def _near(g, x, z, reach=8.0, cell=2.0):
    ci, cj = int(math.floor(x / cell)), int(math.floor(z / cell))
    n = int(reach / cell) + 1
    best = 99.0
    for i in range(ci - n, ci + n + 1):
        for j in range(cj - n, cj + n + 1):
            for px, pz in g.get((i, j), ()):
                d = (px - x) ** 2 + (pz - z) ** 2
                if d < best * best:
                    best = math.sqrt(d)
    return best


def road_near(x, z):
    return _near(_ROAD_G, x, z)


def water_near(x, z):
    return min(_near(_WATER_G, x, z), pond_dist(x, z) + RIVER_W + 0.6)


# ---------------- sites: where the buildings stand (planned first, so the tea rows keep clear and the ground
# is levelled under them)
RES = []  # (x, z, r) kept clear of tea rows
PADS = []  # (x, z, r, blend, target height) level ground


def _place_k(name):
    px, pz = place_at(name)
    return min(range(len(road)), key=lambda i: math.hypot(road[i][0] - px, road[i][1] - pz))


def along(name, ahead, off, side=1):
    """A point `ahead` metres on along the road from a place and `off` to one side (1: left as you walk),
    with the turn that faces the road."""
    k = _place_k(name) + int(round(ahead / 0.25))
    k = max(0, min(len(road) - 1, k))
    hd = heading(road, k)
    nx, nz = -math.sin(hd), math.cos(hd)
    x, z = road[k][0] + nx * side * off, road[k][1] + nz * side * off
    return x, z, facing(-nx * side, -nz * side)


def site(x, z, r, pad=None, blend=2.0):
    RES.append((x, z, r))
    if pad is not None:
        PADS.append((x, z, pad, blend, base_height(x, z)))


# the halt: a platform behind the road where it comes in, the track behind that (TRACK), a buffer stop at its end
TRACK = []
for _i in range(len(road)):
    _x, _z = road[_i]
    if -84.0 <= _x <= -55.0:
        _hd = heading(road, _i)
        TRACK.append((_x + math.sin(_hd) * 6.6, _z - math.cos(_hd) * 6.6))
for _x, _z in TRACK[::8]:
    RES.append((_x, _z, 2.4))
    RES.append((_x, _z + 3.0, 2.0))
SITES = {}
SITES["well"] = along("Morning well", 0, 3.4, 1)
SITES["well_house"] = along("Morning well", 1.5, 7.6, -1)
SITES["factory"] = along("Tea factory", 0.5, 8.2, -1)
SITES["racks"] = along("Tea factory", -7.5, 6.0, -1)
SITES["factory_yard"] = along("Tea factory", 0, 4.6, 1)
SITES["farmhouse"] = along("Farmhouse evening", 0, 7.4, -1)
SITES["farm_kura"] = along("Farmhouse evening", 6.5, 6.8, -1)
SITES["farm_garden"] = along("Farmhouse evening", -1, 5.2, 1)
SITES["hill_sign"] = along("Hill path", -1.0, 2.6, 1)
SITES["tea_shop"] = along("Tea shop errands", 0.5, 5.6, 1)
SITES["lookout"] = along("Lookout bench", 0, 3.0, 1)
SITES["lookout_tree"] = along("Lookout bench", -2.0, 6.5, -1)
SITES["school"] = along("Village school", 0.5, 8.0, -1)
SITES["school_bell"] = along("Village school", -6.0, 4.6, -1)
SITES["school_yard"] = along("Village school", 0, 4.4, 1)
SITES["post"] = along("Post office", 0, 6.0, -1)
SITES["post_box"] = along("Post office", 1.6, 2.4, -1)
SITES["tasting"] = along("Tasting room", -1.0, 7.6, -1)
SITES["tea_house"] = along("Tasting room", 6.0, 8.4, -1)
SITES["tasting_garden"] = along("Tasting room", 2.5, 5.5, 1)

site(*SITES["well"][:2], 1.6)
site(*SITES["well_house"][:2], 3.6, pad=3.2)
site(*SITES["factory"][:2], 6.2, pad=5.6)
site(*SITES["racks"][:2], 3.0, pad=2.6)
site(*SITES["factory_yard"][:2], 2.4)
site(*SITES["farmhouse"][:2], 4.0, pad=3.6)
site(*SITES["farm_kura"][:2], 2.4, pad=2.0)
site(*SITES["farm_garden"][:2], 3.2)
site(*SITES["hill_sign"][:2], 1.2)
site(*SITES["tea_shop"][:2], 3.6, pad=3.4, blend=1.6)
site(*SITES["lookout"][:2], 2.6, pad=2.4, blend=1.4)
site(*SITES["lookout_tree"][:2], 3.6, pad=3.0, blend=1.6)
site(*SITES["school"][:2], 5.4, pad=5.0)
site(*SITES["school_bell"][:2], 1.8, pad=1.6)
site(*SITES["school_yard"][:2], 3.4)
site(*SITES["post"][:2], 3.2, pad=2.8)
site(*SITES["post_box"][:2], 0.8)
site(*SITES["tasting"][:2], 3.6, pad=3.2)
site(*SITES["tea_house"][:2], 4.2, pad=3.8)
site(*SITES["tasting_garden"][:2], 3.6)
site(15.5, -35.5, 3.0, pad=2.6)  # the summit's flat top behind the lookout
site(-66.0, 4.6, 3.6, pad=3.0)  # a farmhouse behind the halt

# the village and farm houses along the road (planned with the rest; built in dress)
HOUSE_SPOTS = []


def _house_spots():
    taken = list(RES)
    for zone_id, step, offs, kinds in (("farms", 22, (6.2, 11.0), "farm"), ("village", 18, (5.6, 9.8), "village"),
                                       ("lowfields", 26, (6.2,), "farm")):
        pts = [i for i in range(len(road)) if zone_at(*road[i])[0] == zone_id and zone_at(*road[i])[1] > 0.3]
        for n_, i in enumerate(pts[::step]):
            hd = heading(road, i)
            nx, nz = -math.sin(hd), math.cos(hd)
            for side in (-1, 1):
                for off in offs:
                    x, z = road[i][0] + nx * side * off, road[i][1] + nz * side * off
                    if not (X0 + 13 < x < X1 - 13 and Z0 + 13 < z < Z1 - 13):
                        continue
                    if water_near(x, z) < 4.0 or road_near(x, z) < off - 1.0:
                        continue
                    if any(math.hypot(x - a, z - b) < r + 2.6 for a, b, r in taken):
                        continue
                    taken.append((x, z, 2.2))
                    HOUSE_SPOTS.append((x, z, facing(-nx * side, -nz * side), kinds, off))
                    site(x, z, 2.6, pad=2.4)


_house_spots()

# A few more farmhouses set back among the fields, and the gardens round them.
for _x, _z, _f in ((-60, 24, (0.3, -1)), (-34, 18, (0.2, -1)), (-8, 20, (0.0, -1)), (22, 16, (-0.3, -1)),
                   (-62, -12, (0.4, 1)), (28, 44, (0.0, -1)), (-36, 44, (0.2, -1)), (62, 24, (-0.4, -1))):
    if not any(math.hypot(_x - a, _z - b) < r + 3.0 for a, b, r in RES) and road_near(_x, _z) > 4.5 and water_near(_x, _z) > 4.0:
        HOUSE_SPOTS.append((_x, _z, facing(*_f), "farm_back", 99))
        site(_x, _z, 3.0, pad=2.8)


# ---------------- the ground: levelled under the buildings
_base_height0 = base_height


def base_height(x, z):
    h = _base_height0(x, z)
    for px, pz, r, bl, t in PADS:
        dx, dz = x - px, z - pz
        if abs(dx) > r + bl or abs(dz) > r + bl:
            continue
        d = math.hypot(dx, dz)
        if d < r + bl:
            h += (t - h) * smoothstep(r + bl, r, d)
    return h


# ---------------- the tea rows: rings round the hills along their contours, straight rows on the flat
TEA_RUNS = []  # [(x, z), ...] each a run of a row, about 0.7 m between points
TEA_GRID = set()  # 0.5 m cells within reach of a row: furrow soil, no grass
FAN_SPOTS = []  # (x, z, outward angle)
WALL_RUNS = []  # [(x, z), ...] low terrace walls
PATH_RUNS = []  # [(x, z), ...] the work paths up through the rows


def tea_ok(x, z):
    if not (X0 + RIM["width"] + 1.5 < x < X1 - RIM["width"] - 1.5 and Z0 + RIM["width"] + 1.5 < z < Z1 - RIM["width"] - 1.5):
        return False
    if road_near(x, z) < 2.3 or water_near(x, z) < RIVER_W + 1.6:
        return False
    for a, b, r in RES:
        if abs(x - a) < r + 1.0 and abs(z - b) < r + 1.0 and math.hypot(x - a, z - b) < r + 0.9:
            return False
    return True


def _runs(samples, min_len=4):
    out, cur = [], []
    for p in samples:
        if p is None:
            if len(cur) >= min_len:
                out.append(cur)
            cur = []
        else:
            cur.append(p)
    if len(cur) >= min_len:
        out.append(cur)
    return out


def ring_rows(cx, cz, r_in, r_out, paths=(), wall=True, squash=(1.0, 1.0)):
    """Concentric rows round a hill, r_in to r_out, broken by the work paths (angles) and by what is in the way."""
    sx, sz = squash
    r = r_in
    k = 0
    while r <= r_out:
        n = max(12, int(2 * math.pi * r / 0.7))
        samples = []
        for i in range(n + 1):
            a = i / n * 2 * math.pi
            if any(abs(math.atan2(math.sin(a - pa), math.cos(a - pa))) * r < 0.75 for pa in paths):
                samples.append(None)
                continue
            x, z = cx + math.cos(a) * r * sx, cz + math.sin(a) * r * sz
            samples.append((x, z) if tea_ok(x, z) else None)
        for run in _runs(samples):
            TEA_RUNS.append(run)
        if k % 3 == 1:  # frost fans every third ring, in the furrow outside it, about every 11 m
            rr = r + SPACING / 2
            m = max(1, int(2 * math.pi * rr / 11))
            for i in range(m):
                a = (i + 0.5 * (k % 2)) / m * 2 * math.pi + 0.13 * k
                x, z = cx + math.cos(a) * rr * sx, cz + math.sin(a) * rr * sz
                if tea_ok(x, z):
                    FAN_SPOTS.append((x, z, a))
        r += SPACING
        k += 1
    if wall:  # a low stone terrace wall round the foot of the tea
        rr = r - SPACING + 1.15
        n = int(2 * math.pi * rr / 0.6)
        samples = []
        for i in range(n + 1):
            a = i / n * 2 * math.pi
            x, z = cx + math.cos(a) * rr * sx, cz + math.sin(a) * rr * sz
            samples.append((x, z) if tea_ok(x, z) else None)
        WALL_RUNS.extend(_runs(samples, 3))
    for pa in paths:  # the work paths: stepping stones up the furrow-free line
        pts = []
        for j in range(int((r_out - r_in) / 0.8) + 1):
            rr = r_in + j * 0.8
            x, z = cx + math.cos(pa) * rr * sx, cz + math.sin(pa) * rr * sz
            pts.append((x, z) if tea_ok(x, z) else None)
        PATH_RUNS.extend(_runs(pts, 3))


def flat_rows(cx, cz, w, d, th=0.0):
    """Straight rows in a field on the flat, w long and d across, turned th."""
    lf = -d / 2
    while lf <= d / 2:
        samples = []
        n = int(w / 0.7)
        for i in range(n + 1):
            x, z = local(cx, cz, th, -w / 2 + i * w / n, lf)
            samples.append((x, z) if tea_ok(x, z) else None)
        TEA_RUNS.extend(_runs(samples))
        lf += SPACING


for _b in BUMPS:
    _cx, _cz = _b["at"]
    _r = _b["r"]
    if _r > 30:  # the great hill: rows from just under the summit to its foot, four paths up
        ring_rows(_cx, _cz, 5.5, _r * 0.9, paths=(0.5, 1.9, 3.6, 5.1))
    elif _r > 20:
        ring_rows(_cx, _cz, 3.5, _r * 0.88, paths=(0.9, 2.8, 4.6))
    else:
        ring_rows(_cx, _cz, 2.5, _r * 0.86, paths=(1.4, 4.0))
for _cx, _cz, _w, _d, _th in ((-4, 34, 16, 11, 0.08), (24, 22, 14, 9, -0.12), (-62, -6, 12, 9, 0.3), (-38, 26, 13, 8, -0.1),
                              (56, -12, 10, 8, 0.5), (-6, 48, 18, 6, 0.0), (52, 44, 16, 7, -0.05)):
    flat_rows(_cx, _cz, _w, _d, _th)

for _run in TEA_RUNS:
    for _x, _z in _run:
        for _a in range(-3, 4):
            for _b in range(-1, 2):
                TEA_GRID.add((int(round((_x + _a * 0.45) * 2)), int(round((_z + _b * 0.45) * 2))))


def in_tea(x, z, pad=0):
    i, j = int(round(x * 2)), int(round(z * 2))
    if pad == 0:
        return (i, j) in TEA_GRID
    return any((i + a, j + b) in TEA_GRID for a in range(-pad, pad + 1) for b in range(-pad, pad + 1))


_ground_colour0 = ground_colour


def ground_colour(x, z, h):
    c = _ground_colour0(x, z, h)
    if in_tea(x, z):  # the furrows: dark earth, straw mulch in patches
        soil = Vector(hexcol("#5b4f33")[:3]).lerp(Vector(hexcol("#9c8a57")[:3]), max(0.0, min(1.0, 0.35 + noise(x * 3.7, z * 3.3))))
        c = c.lerp(soil, 0.82)
    return c


# ---------------- the rows themselves: one long rounded hedge per run, its colours baked in
_PROFILE = ((-1.0, -0.15, 0), (-1.0, 0.3, 1), (-0.93, 0.72, 2), (-0.72, 0.96, 3), (-0.25, 1.0, 4), (0.25, 1.0, 4),
            (0.72, 0.96, 3), (0.93, 0.72, 2), (1.0, 0.3, 1), (1.0, -0.15, 0))  # clipped: flat top, steep sides


def hedge_mesh(name, runs, hw, hh, shades, tint_spread=0.06, lump=0.07, leaf=0.07):
    """Rounded clipped hedges along the runs (each a list of map points): a profile swept along each, standing on
    the ground under each of its points (across a slope too), tapering into rounded ends. `shades`: five sRGB
    colours from the foot to the top. Drawn as foliage ("leaf") that does not sway."""
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")
    uv = bm.loops.layers.uv.new("UVMap")
    cols = [srgb(c) for c in shades]
    for run in runs:
        n = len(run)
        total = 0.0
        dists = [0.0]
        for a, b in zip(run, run[1:]):
            total += math.hypot(b[0] - a[0], b[1] - a[1])
            dists.append(total)
        tint = (1 + random.uniform(-tint_spread, tint_spread), 1 + random.uniform(-tint_spread * 0.6, tint_spread * 0.6),
                1 + random.uniform(-tint_spread, tint_spread))
        phase = random.random()
        rings = []
        for i, (x, z) in enumerate(run):
            a = run[max(0, i - 1)]
            b = run[min(n - 1, i + 1)]
            dx, dz = b[0] - a[0], b[1] - a[1]
            ln = math.hypot(dx, dz) or 1.0
            nx, nz = -dz / ln, dx / ln
            end = min(dists[i], total - dists[i])
            taper = 0.3 + 0.7 * smoothstep(0.0, 0.9, end) ** 0.6
            bulge = 1 + lump * math.sin(dists[i] * 2.3 + phase * 6.0) + lump * 0.7 * math.sin(dists[i] * 3.7 + phase * 3.0)
            ring = []
            for across, up, lvl in _PROFILE:
                jit = 1 + (random.uniform(-leaf, leaf) if 0 < lvl else 0.0)  # leafy, not machined
                ox, oz = x + nx * across * hw * taper * jit, z + nz * across * hw * taper * jit
                g = height(ox, oz)
                y = g - 0.15 if up < 0 else g + up * hh * taper * bulge * (1 + random.uniform(-leaf, leaf) * 0.8)
                ring.append((bm.verts.new(B(ox, oz, y)), lvl - (random.uniform(0.3, 0.9) if lvl >= 3 and random.random() < 0.35 else 0.0)))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for k in range(len(_PROFILE) - 1):
                f = bm.faces.new((r0[k][0], r0[k + 1][0], r1[k + 1][0], r1[k][0]))
                for loop in f.loops:
                    lvl = next(l for v, l in r0 + r1 if v is loop.vert)
                    lo, fr = int(lvl), lvl - int(lvl)
                    c0, c1 = cols[lo], cols[min(4, lo + 1)]
                    c = tuple(c0[q] + (c1[q] - c0[q]) * fr for q in range(3))
                    loop[col] = (min(1, c[0] * tint[0]), min(1, c[1] * tint[1]), min(1, c[2] * tint[2]), 1.0)
                    loop[uv].uv = (phase, 0.0)
        for ring in (rings[0], rings[-1]):  # close the ends
            vs = [v for v, _ in ring]
            try:
                f = bm.faces.new(vs if ring is rings[-1] else vs[::-1])
            except ValueError:
                continue
            for loop in f.loops:
                c = cols[2]
                loop[col] = (c[0], c[1], c[2], 1.0)
                loop[uv].uv = (phase, 0.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = to_obj(bm, name, "leaf", smooth=True)
    ob["painted"] = True
    return ob


TEA_SHADES = ("#22441c", "#2e5a25", "#467d2f", "#86bb40", "#b2d952")  # the foot to the yellow-green first flush
HEDGE_SHADES = ("#21401d", "#2f5a28", "#3f7333", "#4f8a3b", "#5f9a44")


def tea_rows():
    runs = sorted(TEA_RUNS, key=lambda r: (int(r[0][0] // 24), int(r[0][1] // 24)))
    for k in range(0, len(runs), 40):
        hedge_mesh("tea_rows", runs[k:k + 40], ROW_HW, ROW_HH, TEA_SHADES)


def hedge(points, h=0.95, hw=0.38):
    """A clipped garden hedge (ikegaki) along a polyline."""
    pts = resample(points, 0.6)
    pts = [p for p in pts if road_near(*p) > 1.6]
    if len(pts) > 3:
        hedge_mesh("hedge", [pts], hw, h, HEDGE_SHADES, lump=0.05)


# ---------------- the things of the tea country
def frost_fan(x, z, out):
    """A frost-protection fan on a tall pole over the tea, tilted down towards the rows: a grey pole, the motor
    and three white blades."""
    y = height(x, z)
    top = 5.2
    cylinder("fan_pole", "fan_pole", 0.07, top, (x, z, y - 0.1), segs=8, r2=0.05)
    ax, az = math.cos(out), math.sin(out)  # the fan looks outwards (downhill) and down
    tilt = 0.6
    dvec = Vector((ax * math.cos(tilt), -math.sin(tilt), az * math.cos(tilt)))  # (map x, up, map z)
    hx, hz, hy = x + ax * 0.15, z + az * 0.15, y + top + 0.05
    box("fan_motor", "fan_motor", (0.5, 0.26, 0.26), (x - ax * 0.12, z - az * 0.12, y + top + 0.05), -out, bevel=0.03)
    blob("fan_hub", "fan_motor", 0.09, (hx + ax * 0.12, hz + az * 0.12, hy), sub=1)
    # two vectors across the fan's face
    up = Vector((0, 1, 0))
    u = dvec.cross(up).normalized()
    v = u.cross(dvec).normalized()
    for k in range(3):
        t = k / 3 * 2 * math.pi + random.uniform(0, 1)
        bd = u * math.cos(t) + v * math.sin(t)
        rod("fan_blade", "fan_blade", 0.08, 0.62, (hx + ax * 0.12, hz + az * 0.12, hy), math.atan2(bd.z, bd.x),
            math.asin(max(-1, min(1, bd.y))), segs=5)


def tea_basket(x, z, hat=True):
    """A picker's basket of new leaves at the end of a row, a sedge hat on top or beside it."""
    y = height(x, z)
    cylinder("basket", "zaru", 0.26, 0.42, (x, z, y), segs=10, r2=0.32)
    blob("leaves", "tea_leaf_pile", 0.27, (x, z, y + 0.42), sub=1, scale=(1.1, 1.1, 0.45))
    if hat:
        cylinder("kasa", "straw", 0.34, 0.16, (x + 0.42, z + 0.1, y + 0.01), segs=12, r2=0.02)


def koinobori(x, z, wind=0.25):
    """Carp streamers for the boys' festival: a tall pole with a spinning arrow wheel, the five-coloured streamer
    and the black, red and blue carp flying out in the wind."""
    y = height(x, z)
    top = 7.2
    cylinder("koi_pole", "wood_dark", 0.08, top, (x, z, y - 0.1), segs=8, r2=0.05)
    blob("koi_ball", "koi_gold", 0.13, (x, z, y + top + 0.05), sub=1)
    for k in range(4):
        a = k * math.pi / 4
        box("koi_wheel", "koi_gold", (0.55, 0.03, 0.03), (x, z, y + top - 0.12), a)
    ax, az = math.cos(wind), math.sin(wind)
    streams = (("fukinagashi", 1.7, 0.24, top - 0.45), ("koi_black", 1.9, 0.3, top - 1.15), ("koi_red", 1.6, 0.26, top - 1.9),
               ("koi_blue", 1.3, 0.22, top - 2.55))
    for key, ln, r, hh in streams:
        droop = 0.12 + random.uniform(0, 0.06)
        if key == "fukinagashi":
            for j, c in enumerate(("koi_blue", "koi_white", "koi_red", "koi_gold", "koi_black")):
                rod("fuki", c, 0.05, ln, (x + ax * 0.1, z + az * 0.1, y + hh + (j - 2) * 0.07), wind, -droop, segs=5)
            continue
        body = rod("koi_" + key, key, r, ln, (x + ax * 0.1, z + az * 0.1, y + hh), wind, -droop, segs=10)
        mx, mz, my = x + ax * 0.22, z + az * 0.22, y + hh - 0.02
        for side in (-1, 1):  # eyes near the mouth
            ex, ez = mx - az * side * r * 0.85, mz + ax * side * r * 0.85
            blob("koi_eye", "koi_white", r * 0.3, (ex, ez, my + r * 0.25), sub=1)
            blob("koi_pupil", "black", r * 0.15, (ex - az * side * 0.04, ez + ax * side * 0.04, my + r * 0.25), sub=1)
        tx, tz = x + ax * (ln + 0.2), z + az * (ln + 0.2)
        blob("koi_tail", key, r * 0.9, (tx, tz, y + hh - math.sin(droop) * ln), sub=1, scale=(1.0, 0.25, 1.2))


def tsutsuji(x, z, s=1.0):
    """A clipped azalea in full May flower: a rounded green mound covered in magenta and pink blossom."""
    y = height(x, z)
    blob("tsutsuji_leaf", "leaf", 0.55 * s, (x, z, y + 0.28 * s), sub=1, scale=(1.3, 1.2, 0.75))
    key = random.choice(("tsutsuji", "tsutsuji", "tsutsuji_pale"))
    for k in range(9):
        a, up = random.uniform(0, 2 * math.pi), random.uniform(0.15, 1.2)
        blob("tsutsuji_flower", key, 0.13 * s, (x + math.cos(a) * math.cos(up) * 0.62 * s, z + math.sin(a) * math.cos(up) * 0.55 * s,
                                                  y + 0.3 * s + math.sin(up) * 0.38 * s), sub=1, scale=(1.2, 1.2, 0.6))


def steam(x, z, y, n=6):
    """Puffs of steam climbing from the factory's vent roof."""
    for k in range(n):
        f = k / max(1, n - 1)
        blob("steam", "steam", 0.35 + f * 0.55, (x + f * 1.2 + random.uniform(-0.15, 0.15), z + random.uniform(-0.2, 0.2), y + f * 3.2),
             sub=2, scale=(1.2, 1.0, 0.8))


def tea_factory(x, z, th, w=9.0, d=5.4):
    """The tea factory: a long two-storey board-walled shed with a tiled roof and a raised vent roof along its
    ridge (where the steam of the steaming room escapes), big sliding doors open on the yard, sacks and
    baskets of leaves by the door, its name board."""
    y = height(x, z)
    box("plinth", "stone_dark", (w + 0.3, d + 0.3, 0.3), (x, z, y + 0.05), th)
    box("factory", "board_fence", (w, d, 3.4), (x, z, y + 0.2 + 1.7), th, bevel=0.03)
    box("factory_band", "plaster", (w + 0.04, d + 0.04, 0.5), (x, z, y + 3.3), th)
    gable_roof("factory_roof", "tile", w, d, 1.5, (x, z, y + 3.6), th, overhang=0.55)
    box("vent_wall", "lattice", (w * 0.7, 1.3, 0.6), (x, z, y + 3.6 + 1.5 + 0.1), th)
    gable_roof("vent_roof", "tile", w * 0.74, 1.3, 0.5, (x, z, y + 3.6 + 1.75), th, overhang=0.35)
    for k in (-1, 1):  # the big open doors
        dx, dz = local(x, z, th, k * 2.2, d / 2 + 0.02)
        box("factory_door", "black", (1.8, 0.05, 2.3), (dx, dz, y + 1.35), th)
        box("factory_door_open", "board_fence", (1.8, 0.07, 2.3), (*local(x, z, th, k * 2.2 + k * 1.85, d / 2 + 0.06), y + 1.35), th)
    box("factory_sign", "kanban", (3.0, 0.08, 0.6), (*local(x, z, th, 0, d / 2 + 0.1), y + 3.05), th, bevel=0.02)
    box("factory_sign_text", "black", (2.3, 0.09, 0.2), (*local(x, z, th, 0, d / 2 + 0.11), y + 3.05), th)
    box("factory_hisashi", "tile", (w + 0.3, 0.9, 0.08), (*local(x, z, th, 0, d / 2 + 0.4), y + 2.75), th, tilt=0.4)
    for k in range(5):  # sacks of leaves and baskets out front
        bx, bz = local(x, z, th, -w / 2 + 0.8 + k * 0.6, d / 2 + 1.0)
        blob("sack", "straw", 0.32, (bx, bz, y + 0.32), sub=1, scale=(1.0, 0.8, 1.2))
    for k in range(3):
        tea_basket(*local(x, z, th, w / 2 - 0.6 - k * 0.75, d / 2 + 1.1), hat=k == 1)
    for k in (-1, 1):
        nobori(*local(x, z, th, k * (w / 2 + 0.5), d / 2 + 0.8), th, "nobori_white" if k < 0 else "cloth_green")
    cx, cz = local(x, z, th, w / 2 + 0.9, -d / 2 + 0.9)
    box("chimney_base", "stone_dark", (1.0, 1.0, 1.2), (cx, cz, y + 0.6), th, bevel=0.03)
    cylinder("chimney", "stone_dark", 0.32, 7.5, (cx, cz, y + 1.2), segs=10, r2=0.24)
    cylinder("chimney_band", "black", 0.27, 0.3, (cx, cz, y + 8.4), segs=10)
    steam(cx, cz, y + 9.2, 5)
    sx, sz = local(x, z, th, w * 0.18, 0)
    steam(sx, sz, y + 5.9, 6)
    sx, sz = local(x, z, th, -w * 0.22, 0)
    steam(sx, sz, y + 5.9, 4)


def drying_rack(x, z, th, w=3.2):
    """A bamboo rack of round flat baskets (zaru) of tea leaves set out to wither, three shelves high."""
    y = height(x, z)
    for lx in (-w / 2, w / 2):
        for lf in (-0.5, 0.5):
            cylinder("rack_post", "bamboo", 0.035, 1.6, (*local(x, z, th, lx, lf), y), segs=5, smooth=False)
    for hh in (0.45, 0.9, 1.35):
        box("rack_bar", "bamboo", (w, 0.04, 0.04), (*local(x, z, th, 0, -0.5), y + hh), th)
        box("rack_bar", "bamboo", (w, 0.04, 0.04), (*local(x, z, th, 0, 0.5), y + hh), th)
        for k in range(int(w / 0.85)):
            px, pz = local(x, z, th, -w / 2 + 0.45 + k * 0.85, 0)
            cylinder("zaru", "zaru", 0.4, 0.05, (px, pz, y + hh + 0.02), segs=14)
            cylinder("zaru_leaves", "tea_leaf_pile", 0.34, 0.03, (px, pz, y + hh + 0.06), segs=12)


def waterwheel(x, z, th, r=1.6):
    """A wooden waterwheel dipping into the stream: two rims, spokes and paddles round a hub, its axle running
    into the bank (th: the axle's map direction is th's front)."""
    bm = bmesh.new()

    def part(geom_verts, scale, rotz, at):
        bmesh.ops.scale(bm, vec=Vector(scale), verts=geom_verts)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rotz, 3, "Z"), verts=geom_verts)
        bmesh.ops.translate(bm, vec=Vector(at), verts=geom_verts)

    for side in (-0.36, 0.36):
        g = bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=r, radius2=r, depth=0.12)
        bmesh.ops.translate(bm, vec=Vector((0, 0, side)), verts=g["verts"])
        g = bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=r * 0.82, radius2=r * 0.82, depth=0.1)
        bmesh.ops.translate(bm, vec=Vector((0, 0, side)), verts=g["verts"])
        for k in range(8):
            a = k / 8 * 2 * math.pi
            g = bmesh.ops.create_cube(bm, size=1.0)
            part(g["verts"], (r, 0.08, 0.08), a, (math.cos(a) * r / 2, math.sin(a) * r / 2, side))
    for k in range(16):
        a = k / 16 * 2 * math.pi
        g = bmesh.ops.create_cube(bm, size=1.0)
        part(g["verts"], (0.42, 0.05, 0.86), a, (math.cos(a) * r * 0.98, math.sin(a) * r * 0.98, 0))
    g = bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.2, radius2=0.2, depth=0.95)
    ob = to_obj(bm, "waterwheel", "wood_dark")
    yc = -0.3 + r * 0.62
    place(ob, x, z, yc, th, tilt=math.pi / 2)
    ax_ = cylinder("wheel_axle", "timber", 0.08, 2.2, (x, z, yc), segs=8)
    ax_.rotation_euler = (math.pi / 2, 0, th)
    px, pz = local(x, z, th, 0, -1.1)
    ax_.location = B(px, pz, yc)
    # the trough bringing water over the top
    tx, tz = local(x, z, th, -r * 0.2, 0)
    box("flume", "wood", (2.6, 0.4, 0.2), (*local(tx, tz, th, -1.5, 0), -0.3 + r * 1.62 + 0.1), th)


def well_house(x, z, th):
    """The village well: a stone curb under a little roof on posts, the pulley and its two buckets, a stone
    trough for washing and a dipper."""
    y = height(x, z)
    cylinder("well", "stone", 0.55, 0.6, (x, z, y), segs=16)
    cylinder("well_water", "water", 0.45, 0.58, (x, z, y), segs=16)
    for lx in (-0.75, 0.75):
        cylinder("well_post", "timber", 0.06, 2.1, (*local(x, z, th, lx, 0), y), segs=6, smooth=False)
    box("well_beam", "timber", (1.7, 0.1, 0.1), (x, z, y + 1.85), th)
    gable_roof("well_roof", "thatch", 1.8, 1.3, 0.55, (x, z, y + 2.05), th, overhang=0.2)
    cylinder("pulley", "wood_dark", 0.12, 0.06, (x, z, y + 1.68), segs=10)
    for lx, hh in ((-0.18, 0.95), (0.18, 0.68)):
        px, pz = local(x, z, th, lx, 0)
        cylinder("well_rope", "rope", 0.012, 1.7 - hh, (px, pz, y + hh + 0.25), segs=4, smooth=False)
        cylinder("bucket", "wood", 0.13, 0.25, (px, pz, y + hh), segs=10, r2=0.15)
    tx, tz = local(x, z, th, 1.3, 0.4)
    box("trough", "stone", (0.9, 0.5, 0.4), (tx, tz, y + 0.2), th, bevel=0.03)
    box("trough_water", "water", (0.75, 0.36, 0.02), (tx, tz, y + 0.39), th)
    cylinder("dipper", "wood", 0.06, 0.08, (*local(x, z, th, 1.55, 0.45), y + 0.42), segs=8)


def terakoya(x, z, th, w=8.0, d=4.4):
    """The village school (terakoya): a long low tiled building, shoji all along its front over a veranda,
    the shoes lined up on the step, a board with the school's name."""
    y = height(x, z)
    box("plinth", "stone_dark", (w + 0.3, d + 0.3, 0.35), (x, z, y + 0.08), th)
    box("school", "plaster", (w, d, 1.6), (x, z, y + 0.25 + 0.8), th, bevel=0.02)
    for k in range(int(w / 0.9)):
        lx = -w / 2 + 0.45 + k * 0.9
        box("school_shoji", "shoji", (0.82, 0.04, 1.1), (*local(x, z, th, lx, d / 2 + 0.02), y + 0.95), th)
        box("school_post", "timber", (0.08, 0.06, 1.6), (*local(x, z, th, lx - 0.45, d / 2 + 0.04), y + 1.05), th)
    box("school_engawa", "wood", (w, 0.8, 0.12), (*local(x, z, th, 0, d / 2 + 0.45), y + 0.45), th)
    for k in range(8):
        box("geta", "wood_dark", (0.12, 0.25, 0.05), (*local(x, z, th, -2.0 + k * 0.5, d / 2 + 1.0), y + 0.05), th)
    hip_roof("school_roof", "tile", w, d, 1.6, (x, z, y + 1.85), th, overhang=0.75)
    box("school_board", "kanban", (0.35, 0.06, 1.3), (*local(x, z, th, w / 2 + 0.4, d / 2 + 0.6), y + 0.9), th)
    box("school_board_text", "black", (0.12, 0.07, 1.0), (*local(x, z, th, w / 2 + 0.4, d / 2 + 0.61), y + 0.9), th)


def bell_frame(x, z, th):
    """The school's bell hanging in a little roofed frame, with its striking log on ropes."""
    y = height(x, z)
    for lx in (-0.7, 0.7):
        cylinder("bell_post", "timber", 0.08, 2.6, (*local(x, z, th, lx, 0), y), segs=6, smooth=False)
    box("bell_beam", "timber", (1.7, 0.14, 0.14), (x, z, y + 2.45), th)
    gable_roof("bell_roof", "tile", 1.8, 1.2, 0.55, (x, z, y + 2.55), th, overhang=0.25)
    cylinder("bell", "bell_bronze", 0.32, 0.75, (x, z, y + 1.55), segs=14, r2=0.26)
    blob("bell_top", "bell_bronze", 0.24, (x, z, y + 2.3), sub=1, scale=(1, 1, 0.6))
    log = cylinder("bell_log", "wood", 0.07, 1.0, (*local(x, z, th, 0, 0.6), y + 1.75), segs=8)
    log.rotation_euler = (0, math.pi / 2, th)


def round_post_box(x, z):
    """The red round post box (maru posuto): a red pillar with a domed cap, its slot and a white plate."""
    y = height(x, z)
    cylinder("postbox_base", "stone_dark", 0.3, 0.12, (x, z, y), segs=14)
    cylinder("postbox", "post_red", 0.24, 1.15, (x, z, y + 0.12), segs=16)
    blob("postbox_cap", "post_red", 0.27, (x, z, y + 1.27), sub=2, scale=(1, 1, 0.55))
    cylinder("postbox_band", "post_red", 0.27, 0.06, (x, z, y + 1.18), segs=16)
    box("postbox_slot", "black", (0.24, 0.06, 0.04), (x, z + 0.23, y + 1.02))
    box("postbox_plate", "flag_white", (0.18, 0.04, 0.22), (x, z + 0.24, y + 0.7))


def post_office(x, z, th, w=4.6, d=3.4):
    """The little post office: a two-storey town house with a red signboard and the postal flag, a bench by the
    door, a bicycle and a red post box."""
    machiya(x, z, th, w=w, d=d, shop=False)
    y = height(x, z)
    box("post_sign", "post_red", (2.4, 0.08, 0.5), (*local(x, z, th, 0, d / 2 + 0.3), y + 1.55), th, bevel=0.02)
    box("post_sign_text", "flag_white", (1.8, 0.09, 0.16), (*local(x, z, th, 0, d / 2 + 0.31), y + 1.55), th)
    px, pz = local(x, z, th, w / 2 + 0.5, d / 2 + 0.4)
    cylinder("flag_pole", "wood_dark", 0.04, 3.4, (px, pz, y), segs=6, smooth=False)
    box("post_flag", "flag_white", (0.05, 0.75, 0.5), (*local(px, pz, th, 0, 0.4), y + 3.05), th)
    box("post_flag_mark", "post_red", (0.06, 0.35, 0.14), (*local(px, pz, th, 0, 0.4), y + 3.05), th)
    box("post_bench", "wood", (1.4, 0.4, 0.42), (*local(x, z, th, -1.4, d / 2 + 0.75), y + 0.21), th)
    for k in range(3):  # bundles of letters on the bench
        box("letters", "flag_white", (0.3, 0.22, 0.1), (*local(x, z, th, -1.8 + k * 0.4, d / 2 + 0.75), y + 0.48), th)


def tea_house(x, z, th):
    """The tasting room's tea house (chashitsu): a small thatched house on a stone base, a waiting bench, the
    low crawl-in door, earthen walls and a round window, a stone basin and lantern in its garden."""
    y = height(x, z)
    box("plinth", "stone", (3.6, 3.2, 0.35), (x, z, y + 0.08), th, bevel=0.04)
    box("chashitsu", "straw", (3.0, 2.6, 1.5), (x, z, y + 0.25 + 0.75), th, bevel=0.02)
    for lx in (-1.5, 1.5):
        for lf in (-1.3, 1.3):
            box("chashitsu_post", "timber", (0.1, 0.1, 1.6), (*local(x, z, th, lx, lf), y + 1.05), th)
    box("nijiriguchi", "black", (0.6, 0.04, 0.62), (*local(x, z, th, -0.7, 1.31), y + 0.62), th)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.32, radius2=0.32, depth=0.04)
    win = to_obj(bm, "round_window", "shoji", smooth=True)
    place(win, *local(x, z, th, 0.7, 1.32), y + 1.1, th)
    win.rotation_euler = (math.pi / 2, 0, th)
    box("eave_edge", "thatch_dark", (3.8, 3.4, 0.16), (x, z, y + 1.8), th, bevel=0.05)
    hip_roof("chashitsu_roof", "thatch", 3.0, 2.6, 1.3, (x, z, y + 1.88), th, overhang=0.45)
    box("chashitsu_ridge", "timber", (1.4, 0.3, 0.18), (x, z, y + 3.2), th, bevel=0.04)
    # the garden: a stone basin with its bamboo spout, a lantern, stepping stones to the door, moss
    bx, bz = local(x, z, th, 1.7, 2.3)
    blob("tsukubai", "moss_stone", 0.32, (bx, bz, y + 0.2), sub=1, scale=(1.2, 1.2, 0.7), smooth=False)
    cylinder("tsukubai_water", "water", 0.18, 0.36, (bx, bz, y + 0.02), segs=10)
    sp = rod("kakei", "bamboo", 0.035, 0.9, (*local(bx, bz, th, 0.6, -0.3), y + 0.55), th, -0.15, segs=5)
    toro(*local(x, z, th, -1.9, 2.4), 1.0)
    for k in range(6):
        sx, sz = local(x, z, th, -0.7 + math.sin(k * 0.9) * 0.3, 1.8 + k * 0.62)
        blob("tobi_ishi", "step_stone", 0.24, (sx, sz, height(sx, sz) + 0.02), sub=1, scale=(1.3, 1.1, 0.25), smooth=False)
    for k in range(10):
        mx, mz = local(x, z, th, random.uniform(-2.2, 2.4), random.uniform(1.8, 3.6))
        blob("garden_moss", "moss", random.uniform(0.3, 0.55), (mx, mz, height(mx, mz) - 0.02), sub=1, scale=(1.4, 1.4, 0.2))


def tasting_hall(x, z, th, w=5.4, d=3.6):
    """The tasting room itself: a long town house open along its veranda, a low table set with rows of white
    cups and tea bowls for comparing the new teas, cushions, a sign, and a red parasol."""
    machiya(x, z, th, w=w, d=d, shop=True)
    y = height(x, z)
    ex, ez = local(x, z, th, 0, d / 2 + 0.6)
    box("hall_engawa", "wood", (w, 0.9, 0.1), (ex, ez, y + 0.42), th)
    box("tasting_table", "wood_dark", (w - 1.0, 0.5, 0.06), (*local(x, z, th, 0, d / 2 + 0.7), y + 0.72), th)
    box("tasting_table_legs", "timber", (w - 1.2, 0.4, 0.28), (*local(x, z, th, 0, d / 2 + 0.7), y + 0.56), th)
    for k in range(9):
        cx, cz = local(x, z, th, -(w - 1.6) / 2 + k * (w - 1.6) / 8, d / 2 + 0.7)
        cylinder("tasting_cup", "flag_white", 0.07, 0.09, (cx, cz, y + 0.75), segs=10, r2=0.09)
        cylinder("tasting_tea", "tea_leaf_pile", 0.075, 0.02, (cx, cz, y + 0.83), segs=10)
    nodate(*local(x, z, th, w / 2 + 1.0, d / 2 + 1.4), th + 0.2)


def lookout_bench(x, z, th):
    """The lookout on the summit: a long wooden bench spread with red cloth facing the view, a red parasol, a
    stone marker, and a tea kettle on a little brazier."""
    y = height(x, z)
    box("lookout_bench", "wood", (2.6, 0.9, 0.45), (x, z, y + 0.22), th, bevel=0.02)
    box("lookout_felt", "felt", (2.62, 0.92, 0.05), (x, z, y + 0.47), th)
    px, pz = local(x, z, th, 1.5, -0.3)
    cylinder("parasol_pole", "bamboo", 0.035, 2.2, (px, pz, y), segs=6)
    cylinder("parasol", "parasol", 1.15, 0.42, (px, pz, y + 2.0), segs=18, r2=0.06)
    mx, mz = local(x, z, th, -2.3, -1.4)
    box("lookout_stone", "stone", (0.32, 0.32, 1.2), (mx, mz, y + 0.6), th, bevel=0.04)
    cylinder("brazier", "stone_dark", 0.2, 0.25, (*local(x, z, th, 0.6, 0.0), y + 0.49), segs=10)
    blob("kettle", "black", 0.13, (*local(x, z, th, 0.6, 0.0), y + 0.84), sub=1, scale=(1, 1, 0.85))
    cylinder("cup", "flag_white", 0.05, 0.07, (*local(x, z, th, -0.5, 0.1), y + 0.5), segs=8)


# ---------------- what is free for trees: off the road, the water, the buildings and the tea
def tfree(x, z, r, road_gap=2.9):
    if not (X0 + 1 < x < X1 - 1 and Z0 + 1 < z < Z1 - 1):
        return False
    if road_near(x, z) < road_gap + r or water_near(x, z) < RIVER_W + 0.8 + r:
        return False
    if in_tea(x, z, pad=int(r * 2) + 1):
        return False
    if any(math.hypot(x - a, z - b) < rr + r for a, b, rr in RES):
        return False
    return not any(math.hypot(x - ox, z - oz) < orr + r for ox, oz, orr in OCC)


def pad_walls():
    """Dry-stone walls where a building's level pad stands above the slope round it."""
    for px, pz, r, bl, t in PADS:
        n = int(2 * math.pi * (r + 0.3) / 0.7)
        for i in range(n):
            a = i / n * 2 * math.pi
            x, z = px + math.cos(a) * (r + 0.25), pz + math.sin(a) * (r + 0.25)
            below = _base_height0(px + math.cos(a) * (r + bl), pz + math.sin(a) * (r + bl))
            drop = t - below
            if drop < 0.45 or road_near(x, z) < 1.8:
                continue
            hh = min(drop, 1.6)
            box("ishigaki", "stone_dark" if i % 3 else "moss_stone", (0.72, 0.5, hh + 0.2), (x, z, t - hh / 2 - 0.05),
                -a + math.pi / 2, bevel=0.06)


def terrace_walls():
    for run in WALL_RUNS:
        for i in range(0, len(run) - 1):
            (ax, az), (bx, bz) = run[i], run[i + 1]
            mx, mz = (ax + bx) / 2, (az + bz) / 2
            hd = math.atan2(bz - az, bx - ax)
            ln = math.hypot(bx - ax, bz - az)
            box("terrace_wall", "stone_dark" if i % 4 else "moss_stone", (ln + 0.05, 0.42, 0.42),
                (mx, mz, height(mx, mz) + 0.12), -hd, bevel=0.05)


def work_paths():
    for run in PATH_RUNS:
        for i, (x, z) in enumerate(run):
            if i % 2:
                continue
            blob("path_stone", "step_stone", 0.3, (x, z, height(x, z) + 0.02), sub=1, scale=(1.3, 1.0, 0.22), smooth=False)


def hill_steps():
    """Log steps up the hill path where it climbs, with stakes at their ends, from its foot to the summit."""
    k0, k1 = _place_k("Hill path") - 8, _place_k("Lookout bench") + 2
    last = None
    for i in range(k0, k1, 2):
        x, z = road[i]
        y = walk_height(x, z)
        if last is not None and y - last < 0.16:
            continue
        last = y
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        log = cylinder("step_log", "timber", 0.09, 1.9, (x - nx * 0.95, z - nz * 0.95, y + 0.02), segs=7)
        log.rotation_euler = (math.pi / 2, 0, -hd + math.pi / 2)
        for side in (-1, 1):
            sx, sz = x + nx * side * 1.02, z + nz * side * 1.02
            cylinder("step_stake", "wood_dark", 0.04, 0.3, (sx, sz, y - 0.05), segs=5, smooth=False)


def halt():
    """The halt where the one-car train from Inari stops: a stone platform behind the road, its little shelter
    and name board, a lamp, the track running in from the left to a buffer stop, and the train waiting."""
    rails(TRACK)
    plat = []
    for i in range(len(road)):
        x, z = road[i]
        if -78.0 <= x <= -60.0:
            hd = heading(road, i)
            plat.append((x + math.sin(hd) * 4.3, z - math.cos(hd) * 4.3, hd))
    for k in range(0, len(plat), 4):
        x, z, hd = plat[k]
        box("platform", "slab", (1.04, 2.4, 0.45), (x, z, height(x, z) + 0.1), -hd)
        box("platform_edge", "slab_dark", (1.04, 0.3, 0.47), (x + math.sin(hd) * 1.1, z - math.cos(hd) * 1.1, height(x, z) + 0.11), -hd)
    mid = plat[len(plat) // 2]
    th = facing(-math.sin(mid[2]), math.cos(mid[2]))  # facing the road
    sx, sz = mid[0], mid[1]
    yv = height(sx, sz) + 0.33
    for lx in (-1.6, 1.6):
        for lf in (-0.5, 0.5):
            cylinder("shelter_post", "timber", 0.07, 2.2, (*local(sx, sz, th, lx, lf), yv), segs=6, smooth=False)
    gable_roof("shelter_roof", "tile", 3.2, 1.2, 0.5, (sx, sz, yv + 2.2), th, overhang=0.3)
    box("shelter_bench", "wood", (2.8, 0.45, 0.42), (*local(sx, sz, th, 0, -0.25), yv + 0.21), th)
    nx_, nz_ = local(sx, sz, th, -5.0, 0.4)
    for lx in (-0.8, 0.8):
        cylinder("name_post", "timber", 0.05, 1.9, (*local(nx_, nz_, th, lx, 0), yv), segs=6, smooth=False)
    box("halt_name", "flag_white", (1.9, 0.06, 0.55), (nx_, nz_, yv + 1.6), th, bevel=0.02)
    box("halt_name_text", "black", (1.2, 0.07, 0.16), (nx_, nz_, yv + 1.62), th)
    box("halt_name_band", "train_green", (1.9, 0.07, 0.1), (nx_, nz_, yv + 1.36), th)
    lx_, lz_ = local(sx, sz, th, 5.0, 0.6)
    cylinder("lamp_post", "timber", 0.05, 2.5, (lx_, lz_, yv), segs=6, smooth=False)
    blob("lamp", "toro_light", 0.14, (lx_, lz_, yv + 2.55), sub=1)
    j = min(range(len(TRACK)), key=lambda i: abs(TRACK[i][0] + 67.5))
    little_train(TRACK[j][0], TRACK[j][1], heading(TRACK, j))
    ex, ez = TRACK[-1]
    box("buffer_stop", "timber", (0.5, 1.8, 0.5), (ex, ez, height(ex, ez) + 0.4), -heading(TRACK, len(TRACK) - 1))
    box("buffer_stop_red", "post_red", (0.52, 1.0, 0.2), (ex, ez, height(ex, ez) + 0.75), -heading(TRACK, len(TRACK) - 1))
    for k in range(5):
        x, z = TRACK[k * 12 + 4]
        if k % 2 == 0:
            tsutsuji(x + random.uniform(-1, 1), z - 2.6, 0.9)


def build_house(x, z, th, kind, off):
    if kind in ("farm", "farm_back"):
        minka(x, z, th, w=random.uniform(3.0, 3.6), d=random.uniform(2.3, 2.7))
        if random.random() < 0.5:
            persimmon(*local(x, z, th, random.choice((-1, 1)) * 3.0, -1.0), random.uniform(0.9, 1.1))  # loquats
        if random.random() < 0.6:
            tsutsuji(*local(x, z, th, -1.6, 2.2), random.uniform(0.8, 1.0))
        if random.random() < 0.4:
            tsutsuji(*local(x, z, th, 1.7, 2.3), random.uniform(0.8, 1.0))
    else:
        if random.random() < 0.25 and off > 8:
            kura(x, z, th, w=2.4, d=2.0, h=2.3)
        else:
            machiya(x, z, th, w=random.uniform(2.4, 3.0), d=random.uniform(2.0, 2.5), shop=off < 7 and random.random() < 0.6)


def dress_tea_town():
    """Tea Hill Village, the fourth town: see the head of this file."""
    bridges()
    for bx_, bz_ in BRIDGE:
        OCC.append((bx_, bz_, 2.4))
    tea_rows()
    terrace_walls()
    work_paths()
    pad_walls()
    for x, z, a in FAN_SPOTS:
        frost_fan(x, z, a)
    hill_steps()
    halt()

    # ---------------- the farmhouses: the well, the tea factory by the stream, the farmhouse with its streamers
    x, z, th = SITES["well"]
    well_house(x, z, th)
    x, z, th = SITES["well_house"]
    minka(x, z, th, w=3.8, d=2.8)
    hedge([local(x, z, th, -3.4, 2.8), local(x, z, th, -3.4, -2.2)])
    koinobori(*local(x, z, th, 3.6, 0.6))
    tsutsuji(*local(x, z, th, -2.2, 2.7), 1.0)
    tsutsuji(*local(x, z, th, 2.4, 2.8), 0.9)

    x, z, th = SITES["factory"]
    tea_factory(x, z, th)
    # the waterwheel in the stream beside the factory, its axle into the factory's bank
    k = min(range(len(river)), key=lambda i: math.hypot(river[i][0] - x - 7.5, river[i][1] - z))
    rx, rz = river[k]
    hd = heading(river, k)
    wth = -hd + math.pi
    wx, wz = local(rx, rz, wth, 0, -0.45)
    waterwheel(wx, wz, wth)
    OCC.append((rx, rz, 2.0))
    x, z, th = SITES["racks"]
    drying_rack(*local(x, z, th, 0, 0.9), th)
    drying_rack(*local(x, z, th, 0, -0.9), th)
    x, z, th = SITES["factory_yard"]
    cart(x, z, th + 0.4)
    for k in range(3):
        tea_basket(*local(x, z, th, -1.5 + k * 0.8, 1.2), hat=k != 1)

    x, z, th = SITES["farmhouse"]
    minka(x, z, th, w=4.4, d=3.2)
    toro(*local(x, z, th, -2.8, 3.0), 1.1)
    hedge([local(x, z, th, -4.2, 3.4), local(x, z, th, -4.2, -2.6), local(x, z, th, 4.0, -2.6)])
    koinobori(*local(x, z, th, 4.0, 1.4))
    persimmon(*local(x, z, th, -3.6, -1.0), 1.1)
    x, z, th = SITES["farm_kura"]
    kura(x, z, th, w=2.6, d=2.2, h=2.5)
    x, z, th = SITES["farm_garden"]
    veg_field(x, z, 4.2, 3.0, th)
    kakashi(*local(x, z, th, 1.8, -1.0), th)
    for k in range(4):
        tsutsuji(*local(x, z, th, -2.6 + k * 1.7, -2.2), 0.85)

    # ---------------- the tea hills: the sign at the foot, the tea shop, the lookout and its tree
    x, z, th = SITES["hill_sign"]
    signpost(x, z, th)
    for side in (-1, 1):
        jx, jz = local(x, z, th, side * 0.9 + 1.4, 0.2)
        jy = height(jx, jz)
        box("jizo_base", "stone", (0.4, 0.4, 0.25), (jx, jz, jy + 0.12), th)
        blob("jizo", "stone", 0.2, (jx, jz, jy + 0.5), sub=2, scale=(0.9, 0.9, 1.4))
        blob("jizo_head", "stone", 0.14, (jx, jz, jy + 0.86), sub=2)
        cylinder("jizo_bib", "felt", 0.19, 0.14, (jx, jz, jy + 0.6), segs=10, r2=0.14)
    x, z, th = SITES["tea_shop"]
    chaya(x, z, th)
    for k in range(3):
        tea_basket(*local(x, z, th, 1.8 + k * 0.6, 1.4), hat=k == 0)
    nobori(*local(x, z, th, -1.9, 1.9), th, "cloth_green")
    nobori(*local(x, z, th, 2.0, 2.4), th, "nobori_red")
    x, z, th = SITES["lookout"]
    lookout_bench(x, z, th + math.pi)  # its back to the road, facing the valley
    x, z, th = SITES["lookout_tree"]
    zelkova(x, z, 1.15)
    sx, sz = 15.5, -35.5
    hokora(sx, sz, facing(0, 1))
    tsutsuji(sx - 1.6, sz + 0.8, 0.9)
    tsutsuji(sx + 1.7, sz + 0.6, 0.9)

    # ---------------- the village square: school and bell, post office and post box, the tasting room
    x, z, th = SITES["school"]
    terakoya(x, z, th)
    zelkova(*local(x, z, th, -6.2, -1.0), 1.0)
    x, z, th = SITES["school_bell"]
    bell_frame(x, z, th)
    x, z, th = SITES["school_yard"]
    fence(local(x, z, th, -3.2, -2.2), local(x, z, th, 3.2, -2.2))
    for k in range(4):
        blob("ball_basket", "zaru", 0.22, (*local(x, z, th, -2.0 + k * 1.3, 0.4), height(x, z) + 0.2), sub=1)
    x, z, th = SITES["post"]
    post_office(x, z, th)
    x, z, th = SITES["post_box"]
    round_post_box(x, z)
    x, z, th = SITES["tasting"]
    tasting_hall(x, z, th)
    x, z, th = SITES["tea_house"]
    tea_house(x, z, th)
    hedge([local(x, z, th, -3.2, 4.2), local(x, z, th, -3.2, -2.4), local(x, z, th, 3.4, -2.4), local(x, z, th, 3.4, 4.2)], h=0.85)
    pine(*local(x, z, th, 2.9, 1.8), 0.9)
    x, z, th = SITES["tasting_garden"]
    for k in range(5):
        tsutsuji(*local(x, z, th, -2.4 + k * 1.2, -1.0 + (k % 2) * 0.8), 0.9)
    toro(*local(x, z, th, 2.6, 0.6), 1.15)
    for k in (-1, 1):
        x2, z2, th2 = along("Tasting room", k * 4.0, 2.3, 1)
        nobori(x2, z2, th2, "cloth_green")

    # ---------------- houses along the road, and set back among the fields
    for x, z, th, kind, off in HOUSE_SPOTS:
        build_house(x, z, th, kind, off)
        OCC.append((x, z, 2.4))
    koinobori(-58.0, 21.0, 0.3) if tfree(-58.0, 21.0, 0.3) else None
    # village lanes: stone lanterns along the square
    for i in range(_place_k("Village school"), len(road) - 40, 30):
        x0, z0 = road[i]
        hd = heading(road, i)
        for side in (-1, 1):
            lx, lz = x0 - math.sin(hd) * side * 2.3, z0 + math.cos(hd) * side * 2.3
            if tfree(lx, lz, 0.3, 1.7):
                toro(lx, lz, 0.95)
                OCC.append((lx, lz, 0.5))

    # ---------------- the pond in the low fields, the stream's willows, flowers along the lanes
    pond = PONDS[0]
    pond_life(pond, rocks=26, lilies=14, lotus=0, reeds=14, irises=12)
    for k, (x, z) in enumerate(river[::12]):
        for side in (-1, 1):
            wx, wz = x + side * 3.2, z
            if Z0 + 12 < wz < Z1 - 12 and tfree(wx, wz, 1.0, 2.6):
                (willow if k % 2 else maple)(wx, wz, random.uniform(0.95, 1.15))
                OCC.append((wx, wz, 1.4))
    for i in range(0, len(road), 18):
        x0, z0 = road[i]
        hd = heading(road, i)
        for side in (-1, 1):
            if random.random() < 0.35:
                fx, fz = x0 - math.sin(hd) * side * 2.6, z0 + math.cos(hd) * side * 2.6
                if tfree(fx, fz, 0.5, 2.0):
                    tsutsuji(fx, fz, random.uniform(0.7, 0.9))
                    OCC.append((fx, fz, 0.7))

    # ---------------- woods: cedars and bamboo on the rim, groves between the hills, trees by the houses
    rim_woods([cedar, cedar, pine, bamboo, cedar, maple], back=(1.4, 2.1))
    for _ in range(14):
        x, z = random.uniform(X0 + 12, X1 - 12), random.uniform(Z0 + 12, Z1 - 12)
        if tfree(x, z, 2.2):
            bamboo_grove(x, z)
            OCC.append((x, z, 2.4))
    placed = 0
    for _ in range(1400):
        if placed >= 150:
            break
        x, z = random.uniform(X0 + 11, X1 - 11), random.uniform(Z0 + 11, Z1 - 11)
        zone, w = zone_at(x, z)
        if zone == "village" and w > 0.6:
            continue
        if tfree(x, z, 1.0):
            r_ = random.random()
            kind = pine if r_ < 0.2 else maple if r_ < 0.42 else bush if r_ < 0.62 else cedar if r_ < 0.75 else persimmon if r_ < 0.85 else zelkova
            kind(x, z, random.uniform(0.85, 1.15) if kind is not zelkova else random.uniform(0.75, 0.95))
            OCC.append((x, z, 1.2 if kind is not zelkova else 2.6))
            placed += 1
    for _ in range(60):  # pickers' baskets at the ends of rows
        run = random.choice(TEA_RUNS)
        x, z = run[random.choice((0, -1))]
        nx_, nz_ = x + random.uniform(-0.8, 0.8), z + random.uniform(-0.8, 0.8)
        if road_near(nx_, nz_) > 1.6 and not in_tea(nx_, nz_):
            tea_basket(nx_, nz_, hat=random.random() < 0.5)


# ---------------- the ground cover, denser for a town this big, kept out of the tea
_OCC_G = {}


def ground_cover():
    """Tufts of grass and flowers everywhere but the road, the water, the buildings and the tea rows."""
    for ox, oz, orr in OCC + [(a, b, r * 0.7) for a, b, r in RES]:
        for i in range(int((ox - orr) // 2), int((ox + orr) // 2) + 1):
            for j in range(int((oz - orr) // 2), int((oz + orr) // 2) + 1):
                _OCC_G.setdefault((i, j), []).append((ox, oz, orr))
    for _ in range(24000):
        x, z = random.uniform(X0 + 0.5, X1 - 0.5), random.uniform(Z0 + 0.5, Z1 - 0.5)
        if in_tea(x, z):
            continue
        if road_near(x, z) < 1.3 or water_near(x, z) < RIVER_W + 0.6:
            continue
        if any(math.hypot(x - ox, z - oz) < orr * 0.8 for ox, oz, orr in _OCC_G.get((int(x // 2), int(z // 2)), ())):
            continue
        zone, w = zone_at(x, z)
        zd = ZONE_BY_ID.get(zone, {})
        if zd.get("bare") and w > 0.4:
            continue
        if RIM and min(x - X0, X1 - x, z - Z0, Z1 - z) < RIM["width"] * 0.6:
            continue  # the high woods are left to the trees
        key = zd.get("grass") or "grass"
        key = key if w > 0.35 else "grass"
        y = height(x, z)
        PLACED.append((key, random.randrange(3), x, y, z, random.uniform(0, 2 * math.pi), random.uniform(0.85, 1.15)))
        if random.random() < zd.get("flowers", 0.045):
            fk = random.choice(zd["flower_kinds"]) if zd.get("flower_kinds") else random.choice(("clover", "flower_yellow"))
            PLACED.append((fk, 0, x + 0.12, y, z, 0.0, 1.0))
