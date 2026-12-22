# Tengu's Pass (n5-pass), the eighth town of N5: a mountain pass climbed in switchbacks from the village at its
# foot to the summit. Run by build.py with all its helpers at hand (see the loader near TOWN_DRESS).
#
# The ground is the town's own: terraces one above the other between cliffs, each cliff climbed at a hairpin
# where it eases into a slope, the road benched into the hillside, and peaks either side of the saddle where
# the pass goes over. The summit stands some 24 m above the foot.

import numpy as np

# ---------------------------------------------------------------- distances, fast
#
# The road here is long (some 600 m), and the ground asks how far each of its points is from it: measured with
# numpy over the whole line at once, and remembered for points asked again (each ground corner is asked four
# times). Short lines go the old way.

_DIST_SLOW = dist_to
_SEGS = {}
_DMEMO = {}


def _segs(line):
    e = _SEGS.get(id(line))
    if e is None or e[0] is not line or e[1] != len(line) or e[2] != line[-1]:
        a = np.asarray(line[:-1], dtype=float)
        b = np.asarray(line[1:], dtype=float)
        d = b - a
        ln = (d * d).sum(1)
        ln[ln == 0] = 1e-12
        e = (line, len(line), line[-1], a[:, 0].copy(), a[:, 1].copy(), d[:, 0].copy(), d[:, 1].copy(), ln)
        _SEGS[id(line)] = e
    return e


def dist_to_i(line, x, z):
    """The distance from the line, the segment nearest and how far along it (0 to 1)."""
    key = (id(line), x, z)
    got = _DMEMO.get(key)
    if got is not None:
        return got
    _, _, _, ax, az, dx, dz, ln = _segs(line)
    f = ((x - ax) * dx + (z - az) * dz) / ln
    np.clip(f, 0.0, 1.0, out=f)
    px, pz = ax + dx * f - x, az + dz * f - z
    d2 = px * px + pz * pz
    i = int(d2.argmin())
    got = (math.sqrt(float(d2[i])), i, float(f[i]))
    if len(_DMEMO) > 900000:
        _DMEMO.clear()
    _DMEMO[key] = got
    return got


def dist_to(line, x, z):
    if len(line) < 48:
        return _DIST_SLOW(line, x, z)
    return dist_to_i(line, x, z)[0]


# ---------------------------------------------------------------- the lie of the land

# The cliffs between the terraces: where each runs (its middle, z, along x), how high it is and how wide its
# slope is (narrow: a cliff; wide at one end: the slope the road climbs at a hairpin).
ESC = [
    (lambda x: 22.0 + 2.0 * math.sin(x * 0.05 + 0.4) + 8.0 * smoothstep(-24, -48, x), 7.0,
     lambda x: 2.6 + 9.7 * smoothstep(40, 57, x)),
    (lambda x: -8.0 + 2.0 * math.sin(x * 0.045 + 1.3), 7.0, lambda x: 2.6 + 9.7 * smoothstep(-40, -57, x)),
    (lambda x: -36.5 + 1.6 * math.sin(x * 0.06 + 2.1), 6.0, lambda x: 2.6 + 8.7 * smoothstep(33, 49, x)),
]
# Each terrace rises a little along the way the road goes on it, so the road always climbs.
TILT = [lambda x: 3.0 * smoothstep(22, 58, x), lambda x: 3.0 * smoothstep(55, -50, x),
        lambda x: 3.0 * smoothstep(-50, 48, x), lambda x: 1.6 * smoothstep(48, 18, x)]
PEAKS = ((-62, -56, 32, 14.0), (66, -54, 30, 12.0), (-82, -14, 24, 7.0), (82, -4, 24, 6.0), (-80, 14, 18, 3.0))


def esc_line(k, x):
    """Where cliff k runs at x (with its jagged wander) and its half-width."""
    zc, _, ww = ESC[k]
    return zc(x) + 0.9 * noise(x * 0.8, 7.3 + k * 3.1), ww(x)


def mountain(x, z):
    h = 0.04 * min(96.0, max(0.0, 34.0 - z))
    e = []
    for k, (_, hh, _) in enumerate(ESC):
        c, w = esc_line(k, x)
        e.append(smoothstep(c + w, c - w, z))
        h += hh * e[-1]
    wts = (1 - e[0], e[0] * (1 - e[1]), e[1] * (1 - e[2]), e[2])
    for k in range(4):
        h += TILT[k](x) * wts[k]
    for px, pz, r, ph in PEAKS:
        h += ph * smoothstep(r, r * 0.2, math.hypot(x - px, z - pz)) ** 1.3
    # over the pass: the ground falls away behind the saddle, towards the barrier and the sea of cloud
    h -= 7.0 * smoothstep(-51.0, -62.0, z) * smoothstep(30.0, 8.0, abs(x - 9.0))
    # rough rock along the brows of the cliffs
    h += 0.35 * noise(x * 1.9, z * 1.7) * max(e[0] * (1 - e[0]), e[1] * (1 - e[1]), e[2] * (1 - e[2])) * 4
    return h


def rim_h(x, z):
    edge = min(x - X0, X1 - x, z - Z0, Z1 - z)
    w = smoothstep(RIM["width"], 0.0, edge) ** 1.4
    for ox, oz in OPENINGS:
        w *= smoothstep(RIM["gap"] * 0.45, RIM["gap"], math.hypot(x - ox, z - oz))
    return 7.0 * w * (0.7 + 0.6 * (noise(x * 0.5, z * 0.5) + 0.5))


def _road_profile():
    """The road's own height: the land under it, smoothed over some 10 m each way (twice), so it climbs
    steadily and is benched into the slope rather than following every bump."""
    ys = np.array([mountain(x, z) + rim_h(x, z) for x, z in road])
    for _ in range(2):
        pref = np.concatenate(([0.0], np.cumsum(ys)))
        n, win = len(ys), 40
        lo = np.maximum(0, np.arange(n) - win)
        hi = np.minimum(n, np.arange(n) + win + 1)
        ys = (pref[hi] - pref[lo]) / (hi - lo)
    return ys.tolist()


ROAD_Y = _road_profile()
_BH = {}


def base_height(x, z):
    key = (x, z)
    v = _BH.get(key)
    if v is not None:
        return v
    m = mountain(x, z) + rim_h(x, z)
    d, i, f = dist_to_i(road, x, z)
    if d < 7.5:
        yr = ROAD_Y[i] + (ROAD_Y[min(i + 1, len(ROAD_Y) - 1)] - ROAD_Y[i]) * f
        m = yr + (m - yr) * smoothstep(2.0, 7.5, d)
    if len(_BH) > 900000:
        _BH.clear()
    _BH[key] = m
    return m


def steep(x, z):
    """How steep the mountain is at a point (rise over run), not counting the road's bench."""
    e = 0.35
    gx = (mountain(x + e, z) - mountain(x - e, z)) / (2 * e)
    gz = (mountain(x, z + e) - mountain(x, z - e)) / (2 * e)
    return math.hypot(gx, gz)


_GROUND_COLOUR = ground_colour


def ground_colour(x, z, h):
    """As everywhere, and bare grey rock on the cliffs and crags (but not on the road's shoulders)."""
    c = _GROUND_COLOUR(x, z, h)
    s = steep(x, z)
    if s > 0.55:
        rd = dist_to(road, x, z)
        k = smoothstep(0.55, 1.25, s) * smoothstep(2.5, 6.0, rd)
        if k > 0:  # pale granite in beds, with lichen and moss on the ledges
            band = 0.5 + 0.5 * math.sin(h * 2.6 + noise(x * 0.4, z * 0.4) * 1.2)
            rock = Vector(hexcol("#c9c7bf")[:3]).lerp(Vector(hexcol("#a19f98")[:3]), band)
            rock = rock.lerp(Vector(hexcol("#87857e")[:3]), 0.3 * smoothstep(0.1, 0.5, noise(x * 4.3, h * 3.1)))
            rock = rock.lerp(Vector(hexcol("#7f9a55")[:3]), 0.3 * smoothstep(0.3, 0.6, noise(x * 2.9 + 4, h * 2.2)))
            c = c.lerp(rock, 0.95 * k)
    return c


# ---------------------------------------------------------------- materials of its own

M.update({
    "tsutsuji_pink": lambda: mat("tsutsuji_pink", "#ee5f9f", 0.75),
    "tsutsuji_red": lambda: mat("tsutsuji_red", "#e4513b", 0.75),
    "tsutsuji_pale": lambda: mat("tsutsuji_pale", "#f6aecb", 0.75),
    "tsutsuji_magenta": lambda: mat("tsutsuji_magenta", "#c8408f", 0.75),
    "cloud": lambda: mat("cloud", "#f7f9fc", 1.0),
    "tengu_red": lambda: mat("tengu_red", "#c22f25", 0.55),
    "jinmaku": lambda: mat("jinmaku", "#f4f0e6", 0.9),
    "nobori_black": lambda: mat("nobori_black", "#2b2a30", 0.85),
    "feather": lambda: mat("feather", "#f1ebdc", 0.85),
    "feather_brown": lambda: mat("feather_brown", "#7a5534", 0.85),
    "flame": lambda: mat("flame", "#ffb14a", 0.5, emit="#ff8a2a"),
    "map_green": lambda: mat("map_green", "#7fae62", 0.85),
    "map_blue": lambda: mat("map_blue", "#5d9fd6", 0.7),
    "iron": lambda: mat("iron", "#3b3a3c", 0.5),
})


# ---------------------------------------------------------------- props of the mountain

# The camera is 19 m up and 24 m south. Leave the line to the
# traveller clear, allowing for the camera lag and the crown radius.
def max_tree_scale(x, y, z, scale, tree_height, radius):
    for px, pz in road[::2]:
        dz = z - pz
        if 0 < dz < 23 and abs(x - px) < 2.2 + radius * scale:
            space = height(px, pz) + 0.73 * dz - y - 0.55
            scale = min(scale, max(0.28, space / (tree_height + 0.4 * radius)))
    return scale


def great_cedar(x, z, s=1.0, rope=True):
    """An old cedar, far taller than the rest, a straw rope and paper streamers round its trunk."""
    y = height(x, z)
    s = max_tree_scale(x, y, z, s, 11.0, 2.15)
    cylinder("cedar_trunk", "cedar_bark", 0.42 * s, 5.4 * s, (x, z, y - 0.2), segs=12, r2=0.22 * s)
    for k in range(5):  # roots
        a = k / 5 * 2 * math.pi + random.uniform(-0.3, 0.3)
        blob("cedar_root", "cedar_bark", 0.3 * s, (x + math.cos(a) * 0.42 * s, z + math.sin(a) * 0.42 * s, y + 0.05),
             sub=1, scale=(1.6, 0.9, 0.6))
    for k in range(6):
        needle_tier("cedar", "cedar", (2.15 - k * 0.3) * s, 2.0 * s, (x, z, y + (2.5 + k * 1.15) * s), segs=14)
    if rope:
        cylinder("shimenawa", "rope", 0.42 * s * 0.92 + 0.07, 0.2, (x, z, y + 1.35), segs=18)
        for k in range(5):
            a = k / 5 * 2 * math.pi + 0.3
            r = 0.42 * s * 0.92 + 0.1
            box("shide", "shide", (0.13, 0.02, 0.34), (x + math.cos(a) * r, z + math.sin(a) * r, y + 1.08), -a + math.pi / 2)


_TS = [0]


@kit("tsutsuji", 3)
def tsutsuji(x, z, s=1.0):
    """A mountain azalea in full bloom: a low mound of small dark leaves all but hidden under flowers."""
    y = height(x, z)
    cols = (("tsutsuji_pink", "tsutsuji_pale"), ("tsutsuji_red", "tsutsuji_pink"), ("tsutsuji_magenta", "tsutsuji_pale"))[_TS[0] % 3]
    _TS[0] += 1
    for k in range(3):
        a = k * 2.1 + random.random()
        blob("azalea", "cedar", 0.42 * s, (x + math.cos(a) * 0.3 * s, z + math.sin(a) * 0.28 * s, y + 0.3 * s),
             sub=1, scale=(1.25, 1.2, 0.85))
    for k in range(40):
        a, up = random.uniform(0, 2 * math.pi), random.uniform(0.25, 1.45)
        r = 0.64 * s
        blob("azalea_flower", cols[1] if k % 5 == 0 else cols[0], 0.13 * s,
             (x + math.cos(a) * math.cos(up) * r, z + math.sin(a) * math.cos(up) * r * 0.95, y + 0.32 * s + math.sin(up) * r * 0.7),
             sub=1, scale=(1, 1, 0.7))


def jizo(x, z, th, s=1.0):
    """A little stone jizo with a red bib and a red cap."""
    y = height(x, z)
    box("jizo_base", "stone_dark", (0.42 * s, 0.42 * s, 0.18 * s), (x, z, y + 0.06), th, bevel=0.02)
    cylinder("jizo_body", "stone", 0.17 * s, 0.5 * s, (x, z, y + 0.15 * s), segs=10, r2=0.13 * s)
    blob("jizo_head", "stone", 0.13 * s, (x, z, y + 0.76 * s), sub=2)
    fx, fz = local(x, z, th, 0, 0.12 * s)
    box("jizo_bib", "kohaku_red", (0.3 * s, 0.04, 0.24 * s), (fx, fz, y + 0.5 * s), th, tilt=-0.12)
    cylinder("jizo_cap", "kohaku_red", 0.12 * s, 0.09 * s, (x, z, y + 0.84 * s), segs=10, r2=0.05 * s)


def cloud_bank(x, z, y, s=1.0, n=7):
    """A heap of cloud: soft flattened puffs."""
    for k in range(n):
        a, r = random.uniform(0, 2 * math.pi), random.uniform(0, 2.2) * s
        rr = random.uniform(1.4, 2.6) * s
        blob("cloud", "cloud", rr, (x + math.cos(a) * r * 1.4, z + math.sin(a) * r, y + random.uniform(-0.3, 0.6) * s),
             sub=2, scale=(1.5, 1.2, 0.55))


def in_plane(ob, ang, th):
    """Turns a thing lying in a board's face (x across, z up) by `ang` within the face, then the board by th."""
    ob.rotation_euler = (0.0, ang, th)
    return ob


def rest_hut(x, z, th):
    """The rest hut on the way up: a thatched roof on posts over a raised floor of straw mats, a kettle over
    the fire, straw sandals for sale hung along the eave, benches with a red parasol outside."""
    y = height(x, z)
    w, d = 4.2, 2.8
    box("hut_floor", "wood", (w, d, 0.45), (x, z, y + 0.22), th, bevel=0.02)
    box("hut_mats", "straw", (w - 0.3, d - 0.3, 0.05), (x, z, y + 0.47), th)
    for lx in (-w / 2 + 0.1, 0, w / 2 - 0.1):
        for lf in (-d / 2 + 0.1, d / 2 - 0.1):
            cylinder("hut_post", "timber", 0.08, 2.3, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    bx, bz = local(x, z, th, 0, -d / 2 + 0.08)
    box("hut_back", "board_fence", (w, 0.08, 1.7), (bx, bz, y + 1.3), th)
    gable_roof("hut_roof", "thatch", w, d, 1.5, (x, z, y + 2.3), th, overhang=0.55)
    box("hut_ridge", "thatch_dark", (w + 1.2, 0.35, 0.25), (x, z, y + 3.78), th)
    # the hearth and its kettle
    cx, cz = local(x, z, th, 0.6, -0.2)
    box("hearth", "stone_dark", (0.7, 0.7, 0.12), (cx, cz, y + 0.5), th)
    cylinder("kettle", "iron", 0.18, 0.22, (cx, cz, y + 0.6), segs=10, r2=0.12)
    cylinder("kettle_hook", "black", 0.015, 1.6, (cx, cz, y + 0.85), segs=4, smooth=False)
    blob("embers", "flame", 0.1, (cx, cz, y + 0.58), sub=1, scale=(1.4, 1.4, 0.4))
    # straw sandals hung along the front eave
    for k in range(8):
        fx, fz = local(x, z, th, -w / 2 + 0.4 + k * (w - 0.8) / 7, d / 2 + 0.05)
        box("waraji", "straw", (0.12, 0.04, 0.26), (fx, fz, y + 1.95 - (k % 2) * 0.12), th)
        cylinder("waraji_string", "rope", 0.01, 0.25, (fx, fz, y + 2.05), segs=4, smooth=False)
    box("waraji_rope", "rope", (w, 0.03, 0.03), (*local(x, z, th, 0, d / 2 + 0.05), y + 2.28), th)
    # a sign, a tea jar, firewood
    box("hut_kanban", "kanban", (0.35, 0.06, 1.1), (*local(x, z, th, -w / 2 - 0.3, d / 2 - 0.2), y + 0.8), th)
    for k in range(6):
        lx = w / 2 + 0.45
        cylinder("firewood", "wood", 0.08, 0.9, (*local(x, z, th, lx, -d / 2 + 0.3 + (k % 3) * 0.18), y + 0.08 + (k // 3) * 0.16),
                 segs=6).rotation_euler = (math.pi / 2, 0, th)
    nodate(*local(x, z, th, -1.0, d / 2 + 1.5), th)
    nodate(*local(x, z, th, 1.6, d / 2 + 1.4), th + 0.15)


def hokora_big(x, z, th):
    """The mountain shrine: a small hall on a stone base, its copper roof, offerings, a bell rope."""
    y = height(x, z)
    box("hokora_plinth", "stone", (2.4, 2.0, 0.5), (x, z, y + 0.15), th, bevel=0.05)
    box("hokora_plinth2", "stone_dark", (1.7, 1.4, 0.35), (x, z, y + 0.55), th, bevel=0.04)
    box("hokora_body", "wood", (1.2, 1.0, 1.0), (x, z, y + 1.2), th, bevel=0.02)
    fx, fz = local(x, z, th, 0, 0.52)
    box("hokora_doors", "torii", (0.7, 0.04, 0.75), (fx, fz, y + 1.15), th)
    gable_roof("hokora_roof", "copper", 1.2, 1.0, 0.55, (x, z, y + 1.72), th, overhang=0.35)
    box("hokora_ridge", "copper", (1.7, 0.14, 0.12), (x, z, y + 2.28), th)
    fx, fz = local(x, z, th, 0, 1.1)
    box("offering_box", "wood_dark", (0.7, 0.35, 0.35), (fx, fz, y + 0.55), th)
    cylinder("bell_rope", "kohaku_red", 0.035, 0.9, (*local(x, z, th, 0, 0.75), y + 1.15), segs=6)
    blob("bell", "copper", 0.09, (*local(x, z, th, 0, 0.75), y + 2.0), sub=1)
    for side in (-1, 1):
        cylinder("sakaki_vase", "stone_dark", 0.08, 0.25, (*local(x, z, th, side * 0.55, 0.62), y + 0.72), segs=8)
        blob("sakaki", "leaf", 0.14, (*local(x, z, th, side * 0.55, 0.62), y + 1.05), sub=1)


def halfway_stone(x, z, th):
    """The great stone halfway up: a boulder bound with a straw rope, a stone marker beside it, a jizo, a
    little pine growing on its top."""
    y = height(x, z)
    blob("great_stone", "moss_stone", 1.55, (x, z, y + 1.15), sub=2, scale=(1.08, 1.0, 1.15), smooth=False)
    blob("great_stone_moss", "moss", 1.1, (x, z, y + 2.45), sub=1, scale=(1.2, 1.1, 0.28))
    cylinder("shimenawa", "rope", 1.62, 0.22, (x, z, y + 0.7), segs=22)
    for k in range(7):
        a = k / 7 * 2 * math.pi
        box("shide", "shide", (0.14, 0.02, 0.36), (x + math.cos(a) * 1.68, z + math.sin(a) * 1.68, y + 0.45), -a + math.pi / 2)
    mx, mz = local(x, z, th, 2.4, 0.6)
    box("marker", "stone", (0.4, 0.4, 2.2), (mx, mz, height(mx, mz) + 1.05), th, bevel=0.04)
    blob("marker_top", "stone", 0.22, (mx, mz, height(mx, mz) + 2.18), sub=1, scale=(1, 1, 0.5))
    for k in range(4):  # the marker's carved line
        box("marker_text", "stone_dark", (0.16, 0.03, 0.18), (*local(mx, mz, th, 0, 0.21), height(mx, mz) + 1.75 - k * 0.3), th)
    jizo(*local(x, z, th, -2.3, 0.7), th, 1.1)
    pine(x + 0.2, z - 0.1, 0.55, y=y + 2.5)


def weather_shelter(x, z, th):
    """A shelter at the turn where the weather changes: straw raincoats and hats hung for anyone caught out,
    a streamer on a tall pole to read the wind."""
    y = height(x, z)
    waiting_shelter(x, z, th, w=3.0)
    for k, lx in enumerate((-0.9, 0.0, 0.9)):
        fx, fz = local(x, z, th, lx, -0.45)
        cylinder("mino", "straw", 0.28, 0.85, (fx, fz, y + 0.9), segs=10, r2=0.12)  # a straw raincoat
        cylinder("kasa", "straw", 0.3, 0.12, (*local(fx, fz, th, 0, 0.1), y + 1.85), segs=12, r2=0.02)  # a hat
    px, pz = local(x, z, th, 2.2, 0.4)
    py = height(px, pz)
    cylinder("wind_pole", "bamboo", 0.045, 5.2, (px, pz, py), segs=6, smooth=False)
    for k, key in enumerate(("nobori_red", "nobori_white", "nobori_indigo", "cloth_ochre", "nobori_white")):
        sx, sz = local(px, pz, th + 0.6, 0.55 + k * 0.02, 0)
        box("streamer", key, (1.1, 0.02, 0.12), (sx, sz, py + 4.9 - k * 0.13), th + 0.6, tilt=0.0)


def tengu_mask(x, z, y, th, s=1.0):
    """A tengu's face: red, a fierce brow, a long nose, a little black cap."""
    fx, fz = local(x, z, th, 0, 0.0)
    blob("tengu_face", "tengu_red", 0.42 * s, (fx, fz, y), sub=2, scale=(1.0, 0.55, 1.25))
    nx, nz = local(x, z, th, 0, 0.55 * s)
    box("tengu_nose", "tengu_red", (0.13 * s, 0.9 * s, 0.13 * s), (nx, nz, y - 0.02 * s), th, bevel=0.03 * s, tilt=0.12)
    for side in (-1, 1):
        ex, ez = local(x, z, th, side * 0.17 * s, 0.2 * s)
        blob("tengu_eye", "shide", 0.07 * s, (ex, ez, y + 0.12 * s), sub=1, scale=(1.2, 0.6, 0.8))
        blob("tengu_pupil", "black", 0.035 * s, (*local(ex, ez, th, 0, 0.04 * s), y + 0.12 * s), sub=1)
        bx, bz = local(x, z, th, side * 0.18 * s, 0.22 * s)
        box("tengu_brow", "black", (0.24 * s, 0.05 * s, 0.06 * s), (bx, bz, y + 0.25 * s), th, tilt=0.0).rotation_euler = (0.0, side * 0.35, th)
    blob("tengu_beard", "shide", 0.22 * s, (*local(x, z, th, 0, 0.12 * s), y - 0.42 * s), sub=1, scale=(1.2, 0.6, 0.9))
    box("tokin", "black", (0.2 * s, 0.2 * s, 0.16 * s), (*local(x, z, th, 0, 0.1 * s), y + 0.55 * s), th, bevel=0.03 * s)


def hauchiwa(x, z, y, th, s=1.0):
    """A tengu's great feather fan, standing up: feathers spread from the handle, white edged with brown."""
    for k in range(11):
        ang = -0.95 + k * 0.19
        key = "feather_brown" if k in (0, 10) or k % 3 == 0 else "feather"
        cx = math.sin(-ang) * 0.75 * s
        ob = box("feather", key, (0.2 * s, 0.04, 1.5 * s), (*local(x, z, th, cx, 0.0), y + 0.75 * s * math.cos(ang)), th, bevel=0.02)
        in_plane(ob, ang, th)
    cylinder("fan_handle", "kohaku_red", 0.06 * s, 0.9 * s, (x, z, y - 0.85 * s), segs=8)
    blob("fan_knot", "cloth_ochre", 0.11 * s, (x, z, y + 0.02), sub=1)


def kagaribi(x, z, s=1.0):
    """A watch fire: an iron basket of burning pine on three legs."""
    y = height(x, z)
    for k in range(3):
        a = k / 3 * 2 * math.pi
        rod("kagaribi_leg", "iron", 0.03 * s, 1.5 * s, (x + math.cos(a) * 0.45 * s, z + math.sin(a) * 0.45 * s, y),
            a + math.pi, math.radians(72), segs=5)
    cylinder("kagaribi_basket", "iron", 0.32 * s, 0.35 * s, (x, z, y + 1.32 * s), segs=10, r2=0.4 * s)
    blob("kagaribi_fire", "flame", 0.3 * s, (x, z, y + 1.78 * s), sub=1, scale=(1.0, 1.0, 1.4))
    blob("kagaribi_fire", "lantern", 0.18 * s, (x, z, y + 2.05 * s), sub=1, scale=(1.0, 1.0, 1.5))


def jinmaku(x, z, th, w=9.0, d=6.0, gap=3.2):
    """A camp's curtain wall: white cloth hung between poles round three sides and the front (open in the
    middle), a black band along it and the tengu's crest, a feather fan in a ring, on each panel."""
    y0 = height(x, z)
    corners = [(-w / 2, d / 2), (-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2)]
    runs = [(corners[0], corners[1]), (corners[1], corners[2]), (corners[2], corners[3]),
            ((w / 2, d / 2), (gap / 2, d / 2)), ((-gap / 2, d / 2), (-w / 2, d / 2))]
    for (ax, af), (bx, bf) in runs:
        ln = math.hypot(bx - ax, bf - af)
        n = max(1, round(ln / 2.0))
        seg_th = th + math.atan2(-(bf - af), bx - ax)
        for k in range(n + 1):
            px, pz = local(x, z, th, ax + (bx - ax) * k / n, af + (bf - af) * k / n)
            cylinder("jinmaku_pole", "timber", 0.05, 2.5, (px, pz, height(px, pz)), segs=6, smooth=False)
        for k in range(n):
            mx, mz = local(x, z, th, ax + (bx - ax) * (k + 0.5) / n, af + (bf - af) * (k + 0.5) / n)
            my = max(height(mx, mz), y0 - 0.3)
            box("jinmaku", "jinmaku", (ln / n, 0.03, 1.25), (mx, mz, my + 1.55), seg_th)
            box("jinmaku_band", "nobori_black", (ln / n, 0.035, 0.18), (mx, mz, my + 1.95), seg_th)
            disc = cylinder("jinmaku_crest", "nobori_black", 0.3, 0.04, (mx, mz, my + 1.45), segs=16)
            disc.rotation_euler = (math.pi / 2, 0, seg_th)
            inner = cylinder("jinmaku_crest_in", "jinmaku", 0.23, 0.05, (mx, mz, my + 1.45), segs=16)
            inner.rotation_euler = (math.pi / 2, 0, seg_th)
            fan = box("jinmaku_fan", "nobori_black", (0.14, 0.06, 0.34), (mx, mz, my + 1.47), seg_th)
            fan.rotation_euler = (0.0, 0.0, seg_th)


def tengu_statue(x, z, th, s=1.0):
    """A stone tengu guarding the way, wings folded, a staff in his hand."""
    y = height(x, z)
    box("statue_base", "stone_dark", (0.9 * s, 0.9 * s, 0.5 * s), (x, z, y + 0.2 * s), th, bevel=0.04)
    cylinder("statue_robe", "stone", 0.33 * s, 1.15 * s, (x, z, y + 0.45 * s), segs=12, r2=0.22 * s)
    blob("statue_head", "stone", 0.2 * s, (x, z, y + 1.78 * s), sub=2, scale=(1, 0.9, 1.1))
    nx, nz = local(x, z, th, 0, 0.3 * s)
    box("statue_nose", "stone", (0.07 * s, 0.4 * s, 0.07 * s), (nx, nz, y + 1.78 * s), th, tilt=0.15)
    box("statue_cap", "stone_dark", (0.13 * s, 0.13 * s, 0.1 * s), (x, z, y + 2.02 * s), th)
    for side in (-1, 1):
        wx, wz = local(x, z, th, side * 0.3 * s, -0.25 * s)
        blob("statue_wing", "moss_stone", 0.42 * s, (wx, wz, y + 1.3 * s), sub=1, scale=(0.35, 0.8, 1.5))
    sx, sz = local(x, z, th, 0.4 * s, 0.15 * s)
    cylinder("statue_staff", "stone_dark", 0.035 * s, 2.0 * s, (sx, sz, y + 0.45 * s), segs=6)
    blob("statue_staff_top", "stone", 0.08 * s, (sx, sz, y + 2.5 * s), sub=1)


def tengu_map_board(x, z, th):
    """Tengu's map: a great painted board under a roof: green mountains, the river in blue, the road in red
    zig-zagging up to the summit, and a red mark for where you stand."""
    y = height(x, z)
    w, hgt = 4.6, 2.3
    for lx in (-w / 2 + 0.15, w / 2 - 0.15):
        cylinder("map_post", "timber", 0.11, 3.7, (*local(x, z, th, lx, 0), y), segs=8, smooth=False)
    yc = y + 2.05
    box("map_board", "kanban", (w, 0.1, hgt), (x, z, yc), th, bevel=0.02)
    box("map_frame", "wood_dark", (w + 0.16, 0.12, 0.12), (x, z, yc + hgt / 2 + 0.04), th)
    box("map_frame", "wood_dark", (w + 0.16, 0.12, 0.12), (x, z, yc - hgt / 2 - 0.04), th)
    gable_roof("map_roof", "tile", w + 0.3, 0.5, 0.35, (x, z, yc + hgt / 2 + 0.12), th, overhang=0.22)
    fx, fz = local(x, z, th, 0, 0.06)

    def paint(u, v, key, size, ang=0.0):
        px, pz = local(fx, fz, th, u, 0)
        return in_plane(box("map_paint", key, (size[0], 0.02, size[1]), (px, pz, yc + v), th), ang, th)

    # the mountains, rising to the summit at the top
    for u, v, r in ((-1.5, -0.6, 0.6), (-0.5, -0.4, 0.75), (0.7, -0.5, 0.65), (1.6, -0.55, 0.5), (-1.1, 0.25, 0.7),
                    (0.3, 0.35, 0.85), (1.4, 0.3, 0.6), (-0.2, 0.8, 0.5), (0.9, 0.85, 0.45)):
        paint(u, v, "map_green", (r * 1.4, r * 0.55))
    for u, v in ((-0.6, 0.62), (0.55, 0.72), (1.6, 0.55)):  # rocky tops
        paint(u, v, "stone_dark", (0.3, 0.12))
    # the river from the falls
    for u, v, ang in ((0.05, -0.8, 0.5), (-0.1, -0.6, -0.4), (0.0, -0.95, 0.1)):
        paint(u, v, "map_blue", (0.4, 0.05), ang)
    # the road: zig-zags from the bottom left to the top
    pts = [(-2.05, -0.95), (1.7, -0.75), (1.85, -0.4), (-1.75, -0.1), (-1.85, 0.2), (1.55, 0.45), (1.6, 0.7), (0.2, 0.95)]
    for (ua, va), (ub, vb) in zip(pts, pts[1:]):
        ln = math.hypot(ub - ua, vb - va)
        paint((ua + ub) / 2, (va + vb) / 2, "kohaku_red", (ln + 0.05, 0.06), -math.atan2(vb - va, ub - ua))
    for (u, v) in pts[1:-1]:
        paint(u, v, "black", (0.1, 0.1))
    paint(-1.75, -0.1, "kohaku_red", (0.22, 0.22))  # you are here (where the weather turns)
    paint(0.2, 0.98, "torii", (0.3, 0.2))  # the gate at the top
    tengu_mask(*local(x, z, th, w / 2 - 0.45, 0.25), yc + hgt / 2 - 0.45, th, 0.45)


def tengu_camp(x, z, th):
    """Tengu's camp: the curtain wall open towards the road, and inside it a dais with a great tengu mask
    and a feather fan, stools in rows, a war drum, banners, watch fires at the way in."""
    y = height(x, z)
    jinmaku(x, z, th, w=10.0, d=7.0, gap=3.4)
    # the dais at the back with the great mask on a frame, and the fan beside it
    dx, dz = local(x, z, th, 0, -2.4)
    box("dais", "wood_dark", (4.2, 1.6, 0.45), (dx, dz, height(dx, dz) + 0.2), th, bevel=0.03)
    box("dais_felt", "felt", (4.0, 1.4, 0.05), (dx, dz, height(dx, dz) + 0.44), th)
    fx_, fz_ = local(dx, dz, th, 0, -0.35)
    for lx in (-0.75, 0.75):
        cylinder("mask_frame", "torii", 0.06, 2.9, (*local(fx_, fz_, th, lx, 0), height(dx, dz) + 0.45), segs=8)
    box("mask_beam", "torii", (1.9, 0.12, 0.14), (fx_, fz_, height(dx, dz) + 3.3), th)
    tengu_mask(fx_, fz_, height(dx, dz) + 2.4, th, 1.25)
    hauchiwa(*local(dx, dz, th, 1.7, 0.1), height(dx, dz) + 2.1, th, 1.0)
    # stools for the tengu's followers, in two rows facing the middle
    for side in (-1, 1):
        for k in range(4):
            sx, sz = local(x, z, th, side * 3.4, -1.6 + k * 1.1)
            box("shogi", "black", (0.45, 0.35, 0.42), (sx, sz, height(sx, sz) + 0.21), th)
            box("shogi_seat", "felt", (0.48, 0.38, 0.04), (sx, sz, height(sx, sz) + 0.44), th)
    # the war drum on its stand
    tx, tz = local(x, z, th, -2.6, -2.1)
    for lx in (-0.4, 0.4):
        cylinder("drum_leg", "wood_dark", 0.05, 1.0, (*local(tx, tz, th, lx, 0), height(tx, tz)), segs=6)
    drum = cylinder("drum", "wood", 0.45, 0.6, (tx, tz, height(tx, tz) + 1.15), segs=16)
    drum.rotation_euler = (math.pi / 2, 0, th)
    for lf in (-0.31, 0.31):
        skin = cylinder("drum_skin", "kanban", 0.43, 0.02, (*local(tx, tz, th, 0, lf), height(tx, tz) + 1.15), segs=16)
        skin.rotation_euler = (math.pi / 2, 0, th)
    # a red parasol in the middle, banners round the outside, fires at the way in
    px, pz = local(x, z, th, 0.0, 0.6)
    cylinder("parasol_pole", "bamboo", 0.04, 2.4, (px, pz, height(px, pz)), segs=6)
    cylinder("parasol", "parasol", 1.35, 0.45, (px, pz, height(px, pz) + 2.2), segs=18, r2=0.06)
    for k, (lx, lf) in enumerate(((-5.6, 2.8), (-5.6, -0.5), (-5.6, -3.2), (5.6, 2.8), (5.6, -0.5), (5.6, -3.2), (-2.5, -4.0), (2.5, -4.0))):
        bx, bz = local(x, z, th, lx, lf)
        nobori(bx, bz, th, ("nobori_red", "nobori_black", "nobori_white")[k % 3])
    for side in (-1, 1):
        kagaribi(*local(x, z, th, side * 2.4, 4.4), 1.0)


def great_torii(x, z, hd, s=2.6):
    """The great gate at the summit: a vermilion torii across the road with a straw rope hung between its
    pillars and paper streamers."""
    torii(x, z, hd + math.pi / 2, s=s)
    y = height(x, z)
    px, pz = math.cos(hd + math.pi / 2), math.sin(hd + math.pi / 2)
    rope = box("shimenawa", "rope", (2.0 * s, 0.16, 0.16), (x, z, y + 1.65 * s), -(hd + math.pi / 2))
    for k in range(5):
        f = (k - 2) / 2.5
        box("shide", "shide", (0.1, 0.02, 0.32), (x + px * f * 0.8 * s, z + pz * f * 0.8 * s, y + 1.65 * s - 0.25), -(hd + math.pi / 2))
    for side in (-1, 1):  # stone bases at its feet
        bx, bz = x + px * side * 0.9 * s, z + pz * side * 0.9 * s
        cylinder("torii_base", "stone", 0.2 * s, 0.35, (bx, bz, height(bx, bz) - 0.05), segs=10)


def cairn(x, z, s=1.0):
    y = height(x, z)
    for k in range(4):
        r = (0.32 - k * 0.06) * s
        blob("cairn", random.choice(("stone", "stone_dark", "moss_stone")), r, (x, z, y + 0.12 * s + k * 0.24 * s),
             sub=1, scale=(1.2, 1.0, 0.65), smooth=False)


def rock_face(k, x0, x1, step=2.6):
    """Crags all along cliff k between x0 and x1: boulders set in the face and a few on its brow."""
    x = x0
    while x < x1:
        c, w = esc_line(k, x)
        if w < 4.5:
            for _ in range(1 if random.random() < 0.7 else 2):
                z = c + random.choice((1, 1, -1)) * w * random.uniform(0.95, 1.25)
                jx = x + random.uniform(-0.6, 0.6)
                if dist_to(road, jx, z) > 3.8 and water_dist(jx, z) > RIVER_W + 1.5 and pond_dist(jx, z) > 1.2 \
                        and not any(math.hypot(jx - ox, z - oz) < orr * 0.7 for ox, oz, orr in OCC_GRID.near(jx, z)):
                    s = random.uniform(0.6, 1.25)
                    blob("crag", random.choice(("rock_mountain", "rock_mountain", "stone_dark", "moss_stone")), 1.0 * s,
                         (jx, z, height(jx, z) + 0.2 * s), sub=1, scale=(1.4, 1.0, 1.3), smooth=False)
                    if random.random() < 0.3:
                        blob("crag_moss", "moss", 0.55 * s, (jx, z, height(jx, z) + 1.3 * s), sub=1, scale=(1.3, 1.1, 0.3))
                    OCC_GRID.add(jx, z, 0.9 * s)
        x += step


def cliff_ledges(k, x0, x1):
    """The cliff's own rock: blocky ledges in beds across its face, each a little out of line with the next."""
    x = x0
    while x < x1:
        c, w = esc_line(k, x)
        L = random.uniform(2.2, 4.2)
        if w < 4.2:
            for t in (0.1, 0.3, 0.5, 0.7, 0.9):
                if random.random() < 0.1:
                    continue
                jx = x + random.uniform(-0.3, 0.3)
                z = c + w * 1.05 - 2.1 * w * (t + random.uniform(-0.06, 0.06))
                if dist_to(road, jx, z) < 4.0 or water_dist(jx, z) < RIVER_W + 2.0 or pond_dist(jx, z) < 2.0 \
                        or any(math.hypot(jx - ox, z - oz) < orr * 0.8 for ox, oz, orr in OCC_GRID.near(jx, z)):
                    continue
                y = mountain(jx, z) + rim_h(jx, z)
                H = random.uniform(0.8, 1.6)
                ln = L * random.uniform(0.7, 1.05)
                box("ledge", random.choice(("rock_mountain", "rock_mountain", "stone_dark", "rock_mountain", "stone")),
                    (ln, random.uniform(0.9, 1.5), H), (jx, z, y + H * 0.05),
                    random.uniform(-0.28, 0.28), tilt=random.uniform(-0.22, 0.12))
                if random.random() < 0.3:  # moss and grass on the ledge's top
                    blob("ledge_moss", "moss", 0.45, (jx + random.uniform(-ln / 4, ln / 4), z, y + H * 0.55 + 0.05),
                         sub=1, scale=(ln * 0.9, 1.3, 0.3))
        x += L * 0.8


class _OccGrid:
    """OCC with a grid over it, for the many checks of a big town; keeps OCC itself up to date too."""

    def __init__(self, cell=4.0):
        self.cell, self.cells, self.n = cell, {}, 0

    def sync(self):
        for x, z, r in OCC[self.n:]:
            self.cells.setdefault((int(x // self.cell), int(z // self.cell)), []).append((x, z, r))
        self.n = len(OCC)

    def add(self, x, z, r):
        OCC.append((x, z, r))
        self.sync()

    def near(self, x, z, reach=8.0):
        self.sync()
        out = []
        c = self.cell
        k = int(reach // c) + 1
        i0, j0 = int(x // c), int(z // c)
        for i in range(i0 - k, i0 + k + 1):
            for j in range(j0 - k, j0 + k + 1):
                out.extend(self.cells.get((i, j), ()))
        return out


OCC_GRID = _OccGrid()


def free(x, z, r, road_gap=2.6):
    """Room for something of radius r: off the road and the water, clear of what is already there."""
    if not (X0 + 1 < x < X1 - 1 and Z0 + 1 < z < Z1 - 1):
        return False
    if dist_to(road, x, z) < road_gap + r or water_dist(x, z) < RIVER_W + 0.8 + r or pond_dist(x, z) < 0.9 + r:
        return False
    return not any(math.hypot(x - ox, z - oz) < orr + r for ox, oz, orr in OCC_GRID.near(x, z))


_free_here = free


def level(x, z, r):
    """Ground flat enough for a house or a field: no cliff within r."""
    return all(steep(x + dx * r, z + dz * r) < 0.45 for dx, dz in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)))


def cliff_stair(x, w=1.5):
    """Stone steps straight up cliff 0 at x, from the foot to the brow: a torii at the bottom, a hokora at
    the top under a pine."""
    c, hw = esc_line(0, x)
    z0, z1 = c + hw + 1.6, c - hw - 1.4
    n = int((z0 - z1) / 0.42)
    prev = None
    for i in range(n + 1):
        z = z0 - (z0 - z1) * i / n
        y = max(mountain(x + dx, z) + rim_h(x + dx, z) for dx in (-w / 2, 0, w / 2))
        top = y + 0.16
        tall = 0.4 if prev is None else max(0.4, top - prev + 0.45)  # down to the step below: a solid flight
        box("cliff_step", "stone", (w, 0.48, tall), (x, z, top - tall / 2), 0.0, bevel=0.03)
        prev = top
        if i % 3 == 0:
            for side in (-1, 1):
                blob("stair_kerb", "moss_stone", 0.22, (x + side * (w / 2 + 0.18), z, y + 0.12), sub=1,
                     scale=(1.0, 1.2, 0.8), smooth=False)
    OCC_GRID.add(x, (z0 + z1) / 2, 0.4)
    for zz in range(int(z1), int(z0) + 1, 2):
        OCC_GRID.add(x, zz, w * 0.8)
    torii(x, z0 + 0.6, 0.0, s=0.9)
    hz = z1 - 1.4
    hokora(x, hz, 0.0)
    OCC_GRID.add(x, hz, 1.4)
    if free(x + 2.4, hz - 0.6, 0.8, 0.0):
        pine(x + 2.4, hz - 0.6, 1.3)
        OCC_GRID.add(x + 2.4, hz - 0.6, 1.0)


def stone_steps():
    """Stone steps wherever the road climbs steeply: the hairpins and the last pull to the summit."""
    ys = [walk_height(x, z) for x, z in road]
    for k in range(4, len(road) - 4, 3):
        rise = abs(ys[k + 4] - ys[k - 4]) / 2.0
        if rise < 0.11 or dist_to(river, *road[k]) < 3.0:
            continue
        x, z = road[k]
        hd = heading(road, k)
        box("step", "step_stone", (0.5, 2.1, 0.12), (x, z, ys[k] + 0.01), -hd, bevel=0.02)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (-1, 1):  # kerb stones
            if random.random() < 0.6:
                bx, bz = x + nx * side * 1.25, z + nz * side * 1.25
                blob("kerb", "moss_stone", 0.16, (bx, bz, height(bx, bz) + 0.05), sub=1, scale=(1.4, 1.0, 0.7), smooth=False)


# ---------------------------------------------------------------- the town

def dress_pass_town():
    """Tengu's Pass: the village at the foot, the falls and the mountain shrine, the cedar climb with its
    jizo and the halfway stone, the turn where the weather changes, the azalea slopes with Tengu's map and
    Tengu's camp, and the great torii at the summit above a sea of cloud, the barrier beyond."""
    bridges()
    for bx_, bz_ in BRIDGE:
        OCC_GRID.add(bx_, bz_, 2.4)
    stone_steps()
    for i in range(0, len(road), 8):  # nothing grows on the road
        OCC.append((road[i][0], road[i][1], 1.0))

    # ---------------- The foot of the pass: the village, its fields, the way-marker and the red torii where the
    # mountain path begins.
    mx, mz, mth = beside("Foot of the pass", 2.2, 1)
    signpost(mx, mz, mth)
    OCC_GRID.add(mx, mz, 0.9)
    k = min(range(len(road)), key=lambda i: math.hypot(road[i][0] + 55.0, road[i][1] - 41.4))
    torii(road[k][0], road[k][1], heading(road, k) + math.pi / 2, s=1.45)
    OCC_GRID.add(road[k][0], road[k][1], 1.8)
    hd = heading(road, k)
    for side in (-1, 1):
        sx, sz = road[k][0] - math.sin(hd) * side * 2.3 + math.cos(hd) * 1.2, road[k][1] + math.cos(hd) * side * 2.3 + math.sin(hd) * 1.2
        tengu_statue(sx, sz, facing(math.cos(hd) * -1 + 0.0, math.sin(hd) * -1), 0.85)
        OCC_GRID.add(sx, sz, 0.7)
    for name, off, side, key in (("Foot of the pass", 3.0, -1, "nobori_red"), ("Foot of the pass", 3.4, 1, "nobori_white")):
        x, z, th = beside(name, off, side)
        nobori(*local(x, z, th, 2.0, 0), th, key)
        nobori(*local(x, z, th, -2.0, 0), th, key)
    cx, cz, cth = beside("Foot of the pass", 5.2, -1)
    if free(cx, cz, 1.6, 3.0):
        chaya(cx, cz, cth)
        OCC_GRID.add(cx, cz, 2.8)
    village = [(-73, 36.6, 0.1), (-66.5, 36.4, -0.12), (-54.5, 36.6, 0.1), (-46, 36.3, -0.08), (-71, 51, 3.0),
               (-60, 50.5, 3.2), (-49, 50.5, 3.0), (-38, 51.0, 3.1), (-30, 33.5, 0.05)]
    for k, (x, z, th) in enumerate(village):
        if free(x, z, 1.8, 3.0) and level(x, z, 2.2):
            if k % 3 == 1:
                machiya(x, z, th, w=2.8, shop=True)
            else:
                minka(x, z, th, w=3.3, d=2.5)
            OCC_GRID.add(x, z, 2.4)
    # terraced fields on the shelf above the village cliff, and one below by the rest hut
    for k, (cx, cz, w, d, th) in enumerate(((-64, 17.5, 9, 5, 0.05), (-52, 18.0, 8, 5, -0.05), (-40, 16.5, 8, 5, 0.05),
                                            (-72, 11.5, 6, 4, 0.0), (-28, 30.0, 7, 4.5, 0.0), (-60, 11.0, 8, 4, 0.0))):
        if free(cx, cz, 2.6, 2.4) and level(cx, cz, max(w, d) * 0.55):
            (paddy if k % 2 == 0 else veg_field)(cx, cz, w, d, th)
            for a in range(int(w / 2) + 1):
                for b_ in range(int(d / 2) + 1):
                    OCC_GRID.add(cx - w / 2 + a * 2, cz - d / 2 + b_ * 2, 1.4)
            if k % 2 == 0 and free(cx + w / 2 + 1.2, cz, 0.5, 2.0):
                kakashi(cx + w / 2 + 1.2, cz, facing(0, 1))
    for x, z in ((-69, 38), (-44, 35.5), (-58, 46.5)):
        if free(x, z, 0.8, 2.2):
            (well if x < -60 else haystack)(x, z)
            OCC_GRID.add(x, z, 1.0)
    for x, z in ((-35, 47), (-77, 46)):
        if free(x, z, 1.2, 2.2):
            persimmon(x, z, 1.1)
            OCC_GRID.add(x, z, 1.6)
    for x, z in ((-20, 33), (-41, 33.5), (-12, 47), (-2, 49), (5, 46)):
        if free(x, z, 2.0, 2.4) and level(x, z, 1.5):
            bamboo_grove(x, z)
            OCC_GRID.add(x, z, 2.4)

    # stone steps up the cliff behind the village to a little shrine on its brow, a torii at the bottom
    cliff_stair(-60.5, 1.6)
    cliff_stair(-36.0, 1.3)

    # ---------------- The rest hut, its benches and a stone lantern.
    rx, rz, rth = beside("Rest hut", 5.0, -1)
    rest_hut(rx, rz, rth)
    OCC_GRID.add(rx, rz, 3.4)
    tx, tz, tth = beside("Rest hut", 2.0, 1)
    toro(*local(tx, tz, tth, 1.5, 0), 1.15)
    OCC_GRID.add(*local(tx, tz, tth, 1.5, 0), 0.6)
    jizo(*local(tx, tz, tth, -1.4, 0), tth, 1.0)

    # ---------------- The falls and the mountain shrine by its pool: a torii, the little hall, the great
    # cedars with their ropes, a sacred rock in the spray.
    pond = PONDS[0]
    px, pz = pond["at"]
    c, w = esc_line(0, px)
    brink = pz - pond["r"] - 0.6
    top = max(height(px, zz) for zz in (c - w - 1.0, c - w, c - w + 0.8, c))
    tall_falls(px, brink, math.pi / 2, max(5.0, top + 0.6), wide=1.7)
    OCC_GRID.add(px, brink - 0.6, 4.6)
    pond_life(pond, rocks=30, lilies=0, lotus=0, reeds=8, irises=6)
    sacred_rock(px - pond["r"] - 1.8, pz + 0.6, 1.15)
    OCC_GRID.add(px - pond["r"] - 1.8, pz + 0.6, 2.0)
    hx, hz, hth = beside("Mountain shrine", 6.0, -1)
    hokora_big(hx, hz, hth)
    OCC_GRID.add(hx, hz, 2.2)
    sx, sz, sth = beside("Mountain shrine", 2.6, -1)
    torii(sx, sz, sth, s=1.15)
    OCC_GRID.add(sx, sz, 1.4)
    for side in (-1, 1):
        tx, tz = local(hx, hz, hth, side * 2.0, 1.6)
        toro(tx, tz, 1.1)
        OCC_GRID.add(tx, tz, 0.6)
        gx, gz = local(hx, hz, hth, side * 4.4, 0.0)
        if free(gx, gz, 1.6, 2.6):
            great_cedar(gx, gz, 1.25)
            OCC_GRID.add(gx, gz, 2.4)
    for x, z in ((px + 7.5, pz - 1.0), (px - 9.0, pz - 3.0), (px + 9.5, pz + 5.0)):
        if free(x, z, 1.2, 2.4):
            maple(x, z, 1.25)
            OCC_GRID.add(x, z, 1.5)

    # ---------------- The cedar climb: an avenue of old cedars, jizo along the stone steps, the halfway stone.
    for k in range(0, len(road), 30):
        x0, z0 = road[k]
        zn, wz = zone_at(x0, z0)
        if zn not in ("cedars", "weather") or ROAD_Y[k] < 6.5 or ROAD_Y[k] > 18.0:
            continue
        hd = heading(road, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            big = random.random() < 0.3
            fn, sc = (great_cedar, random.uniform(0.85, 1.0)) if big else (cedar, random.uniform(1.5, 1.9))
            off = 2.9 + CROWN[fn] * sc + random.uniform(0.1, 0.6)
            x, z = x0 + nx * side * off, z0 + nz * side * off
            if free(x, z, 1.3, 0.0) and clear_of_road(fn, x, z, sc):
                (fn(x, z, sc, rope=False) if big else fn(x, z, sc))
                OCC_GRID.add(x, z, 1.8)
    sx, sz, sth = beside("Trail stories", 3.0, 1)
    for k in range(6):  # the six jizo
        jx, jz = local(sx, sz, sth, -2.5 + k * 1.0, 0)
        jizo(jx, jz, sth, 1.05)
    OCC_GRID.add(sx, sz, 3.2)
    bx, bz, bth = beside("Trail stories", 3.4, -1)
    box("story_bench", "wood", (2.2, 0.5, 0.45), (bx, bz, height(bx, bz) + 0.22), bth)
    box("story_stele", "stone", (0.8, 0.25, 1.6), (*local(bx, bz, bth, 2.0, -0.3), height(bx, bz) + 0.75), bth, bevel=0.04)
    toro(*local(bx, bz, bth, -1.9, 0), 1.1)
    OCC_GRID.add(bx, bz, 2.2)
    hx_, hz_, hth_ = beside("Halfway stone", 4.6, -1)
    halfway_stone(hx_, hz_, hth_)
    OCC_GRID.add(hx_, hz_, 3.4)
    gx, gz, gth = beside("Halfway stone", 6.0, 1)
    if free(gx, gz, 1.6, 3.5):
        great_cedar(gx, gz, 1.45)
        OCC_GRID.add(gx, gz, 2.6)
    for name, off, side in (("Halfway stone", 3.0, 1), ("Trail stories", 6.0, -1)):
        x, z, th = beside(name, off, side)
        jizo(*local(x, z, th, 2.5, 0), th, 1.0)

    # ---------------- The turn where the weather changes: the shelter with its straw raincoats and hats (the
    # mist itself is the zone's: see n5-pass.json).
    wx, wz, wth = beside("Changing weather", 4.6, -1)
    weather_shelter(wx, wz, wth)
    OCC_GRID.add(wx, wz, 2.6)

    # ---------------- Tengu's map, on the azalea slope.
    mx, mz, mth = beside("Tengu's map", 3.3, -1)
    tengu_map_board(mx, mz, mth)
    OCC_GRID.add(mx, mz, 2.8)
    for side in (-1, 1):
        kx, kz = local(mx, mz, mth, side * 3.4, 0.6)
        cairn(kx, kz, 1.0)

    # ---------------- Tengu's camp.
    cx, cz, cth = beside("Tengu's camp", 6.8, -1)
    tengu_camp(cx, cz, cth)
    OCC_GRID.add(cx, cz, 6.6)

    # ---------------- The summit: the great torii over the road at the top, stone tengu guarding it, cairns,
    # wind-bent pines; then the barrier's gate where the road goes down the far side into the cloud.
    k = min(range(len(road)), key=lambda i: math.hypot(road[i][0] - 15.5, road[i][1] + 50.0))
    hd = heading(road, k)
    great_torii(road[k][0], road[k][1], hd, s=2.4)
    OCC_GRID.add(road[k][0], road[k][1], 3.0)
    for side in (-1, 1):
        sx, sz = road[k][0] - math.sin(hd) * side * 4.0 - math.cos(hd) * 1.5, road[k][1] + math.cos(hd) * side * 4.0 - math.sin(hd) * 1.5
        tengu_statue(sx, sz, facing(math.cos(hd), math.sin(hd)), 1.25)
        OCC_GRID.add(sx, sz, 1.0)
    mx, mz, mth = beside("Summit", 3.4, 1)
    box("summit_marker", "stone", (0.5, 0.5, 2.6), (mx, mz, height(mx, mz) + 1.25), mth, bevel=0.05)
    for j in range(5):
        box("summit_text", "stone_dark", (0.2, 0.03, 0.22), (*local(mx, mz, mth, 0, 0.26), height(mx, mz) + 2.2 - j * 0.33), mth)
    k2 = min(range(len(road)), key=lambda i: math.hypot(road[i][0] - 8.2, road[i][1] + 59.0))
    checkpoint_gate(road[k2][0], road[k2][1], heading(road, k2))
    OCC_GRID.add(road[k2][0], road[k2][1], 4.0)
    for _ in range(14):
        x, z = random.uniform(-8, 40), random.uniform(-58, -42)
        if free(x, z, 0.6, 2.4):
            cairn(x, z, random.uniform(0.7, 1.1))
            OCC_GRID.add(x, z, 0.8)
    # the sea of cloud: beyond the pass and round the peaks, below the summit
    sy = walk_height(*road[k])
    for x in range(-100, 104, 6):
        z = -66 - random.uniform(0, 10)
        cloud_bank(x + random.uniform(-2, 2), z, sy - 1.5 + random.uniform(-1.2, 1.6) + 0.06 * abs(x - 9), random.uniform(1.2, 1.8), n=7)
    for side in (-1, 1):
        for z in range(-60, 0, 6):
            x = side * (85 + random.uniform(0, 8))
            cloud_bank(x, z + random.uniform(-2, 2), height(side * 79.0, z) - 1.0 + random.uniform(-1.5, 1.5), random.uniform(1.0, 1.6), n=6)

    # ---------------- The crags along the cliffs, the waterfall's cliff kept clear.
    for kk, (a, b) in enumerate(((-72, 44), (-36, 72), (-72, 40))):
        cliff_ledges(kk, a, b)
        rock_face(kk, a, b)

    # ---------------- Woods and flowers: cedars round the town and on the climb, pines on the brows and the
    # summit, azaleas everywhere on the open slopes, maples and bamboo below.
    g = globals()
    g["free"] = lambda x, z, r, road_gap=2.6: _free_here(x, z, r, road_gap + 2.0)  # the woods keep off the road
    rim_woods([cedar, cedar, pine, cedar, maple], back=(1.4, 2.2))
    g["free"] = _free_here
    for zid, kinds, n, r, sc in (("cedars", [cedar, cedar, cedar, maple], 230, 1.3, (1.4, 2.1)),
                                 ("cedars", [fern], 70, 0.5, (0.9, 1.3)),
                                 ("ridge", [tsutsuji], 260, 0.75, (0.9, 1.5)),
                                 ("ridge", [pine, pine, maple, susuki], 60, 1.0, (0.9, 1.4)),
                                 ("weather", [pine, cedar, fern], 26, 1.0, (0.9, 1.5)),
                                 ("summit", [pine, tsutsuji, susuki], 40, 0.9, (0.7, 1.1)),
                                 ("foot", [maple, zelkova, persimmon, bush, cherry], 40, 1.2, (0.9, 1.2)),
                                 ("foot", [tsutsuji], 30, 0.7, (0.9, 1.3)),
                                 ("falls", [fern, maple, tsutsuji], 26, 0.6, (0.9, 1.3))):
        scatter(zid, kinds, n, r=r, s=sc)
    fill_mountain()
    # azaleas spilling down the cliff brows and the slopes beside the hairpins
    for _ in range(220):
        x, z = random.uniform(X0 + 8, X1 - 8), random.uniform(Z0 + 8, 30)
        s_ = steep(x, z)
        if 0.25 < s_ < 1.1 and free(x, z, 0.7, 2.0):
            tsutsuji(x, z, random.uniform(0.9, 1.5))
            OCC_GRID.add(x, z, 0.8)
    # and small ones in the cracks of the cliffs themselves
    for _ in range(700):
        x, z = random.uniform(X0 + 8, X1 - 8), random.uniform(Z0 + 8, 36)
        s_ = steep(x, z)
        if 1.1 < s_ < 3.2 and random.random() < 0.6 and free(x, z, 0.5, 2.5):
            tsutsuji(x, z, random.uniform(0.6, 0.95))
            OCC_GRID.add(x, z, 0.55)
    # pines clinging to the crags
    for _ in range(160):
        x, z = random.uniform(X0 + 8, X1 - 8), random.uniform(Z0 + 8, 28)
        sc = random.uniform(0.9, 1.4)
        if steep(x, z) > 0.9 and free(x, z, 0.9, 2.4) and clear_of_road(pine, x, z, sc):
            pine(x, z, sc)
            OCC_GRID.add(x, z, 1.0)
    wild_floor("cedars", 6, 8, 0, 10)
    for _ in range(120):
        x, z = random.uniform(X0 + 6, X1 - 6), random.uniform(Z0 + 6, Z1 - 6)
        if free(x, z, 1.0):
            zn = zone_at(x, z)[0]
            kinds = {"foot": [maple, persimmon, bush, cherry], "summit": [pine], "camp": [pine],
                     "ridge": [pine, maple, bush], "falls": [maple, cedar]}.get(zn, [cedar, cedar, pine])
            fn, sc = random.choice(kinds), random.uniform(1.0, 1.6)
            if clear_of_road(fn, x, z, sc):
                fn(x, z, sc)
                OCC_GRID.add(x, z, 1.0)
    for _ in range(140):
        x, z = random.uniform(X0 + 6, X1 - 6), random.uniform(Z0 + 6, Z1 - 6)
        if free(x, z, 0.5, 1.6) and zone_at(x, z)[0] != "foot":
            random.choice((mossy_rock, mountain_rock, mossy_rock))(x, z, random.uniform(0.7, 1.4))
            OCC_GRID.add(x, z, 0.5)

    crowns = {"cedar": (5.2, 1.05), "pine": (2.7, 0.95), "maple": (3.6, 1.45),
              "cherry": (3.8, 1.45), "zelkova": (4.6, 1.8), "persimmon": (3.4, 1.3)}
    for i, (kind, variant, x, y, z, turn, scale) in enumerate(PLACED):
        if kind in crowns:
            scale = max_tree_scale(x, y, z, scale, *crowns[kind])
            PLACED[i] = (kind, variant, x, y, z, turn, scale)


CROWN = {cedar: 1.05, great_cedar: 2.15, pine: 0.95, maple: 1.45, cherry: 1.45, zelkova: 1.8, persimmon: 1.3}


def clear_of_road(fn, x, z, s):
    """Trees stand at least 2.9 m plus their crown off the road, so none hangs over it."""
    return dist_to(road, x, z) >= 2.9 + CROWN.get(fn, 0.0) * s


def scatter(zone_id, kinds, n, r=0.9, s=(0.85, 1.2)):
    """As everywhere, but no tree's crown over the road."""
    z_ = ZONE_BY_ID[zone_id]
    placed = tries = 0
    while placed < n and tries < n * 40:
        tries += 1
        a, rr = random.uniform(0, 2 * math.pi), z_["r"] * math.sqrt(random.random())
        x, z = z_["at"][0] + math.cos(a) * rr, z_["at"][1] + math.sin(a) * rr
        fn, sc = kinds[random.randrange(len(kinds))], random.uniform(*s)
        if zone_at(x, z)[0] != zone_id or not free(x, z, r) or not clear_of_road(fn, x, z, sc):
            continue
        fn(x, z, sc)
        OCC_GRID.add(x, z, r)
        placed += 1


def azalea_clump(x, z, s=1.0):
    """A drift of azaleas: three to five bushes together, one colour or two."""
    for k in range(random.randint(3, 5)):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(0.0, 1.3) * s
        tsutsuji(x + math.cos(a) * rr, z + math.sin(a) * rr, random.uniform(0.85, 1.35) * s)


CROWN[azalea_clump] = 1.5


def fill_mountain():
    """Every open stretch of the mountain filled by height: woods and bamboo with azaleas at the foot, dense
    cedar forest on the climb, pines and azaleas higher up, wind-cut grass, low pines and rocks at the top,
    crags on the peaks. The places themselves and the road keep their clearings."""
    spots = [p_["at"] for p_ in L["places"]] + [L["exit"]["at"]]
    sx, sz = place_at("Summit")
    step = 3.1

    def pick(x, z, h, st):
        r = random.random()
        if st > 1.2:  # the cliffs: azaleas and pines in the cracks
            return ((tsutsuji, random.uniform(0.6, 0.9)) if r < 0.25 else
                    (pine, random.uniform(0.8, 1.2)) if r < 0.38 else None)
        if h < 3.0 and z > 18:  # the foot
            return ((random.choice((maple, zelkova, cherry, maple)), random.uniform(1.0, 1.4)) if r < 0.16 else
                    (tsutsuji, random.uniform(0.9, 1.4)) if r < 0.3 else
                    (bush, random.uniform(0.9, 1.3)) if r < 0.38 else
                    (cedar, random.uniform(1.5, 2.1)) if r < 0.43 else None)
        if h < 15.5:  # the cedar climb
            return ((cedar, random.uniform(1.5, 2.3)) if r < 0.5 else
                    (great_cedar, random.uniform(0.9, 1.15)) if r < 0.56 else
                    (fern, random.uniform(0.9, 1.3)) if r < 0.66 else
                    (maple, random.uniform(1.0, 1.4)) if r < 0.72 else
                    (azalea_clump, random.uniform(0.9, 1.2)) if r < 0.8 else None)
        if math.hypot(x - sx, z - sz) < 24:  # the summit: open, wind-cut
            return ((pine, random.uniform(0.8, 1.2)) if r < 0.18 else
                    (susuki, random.uniform(0.9, 1.3)) if r < 0.34 else
                    (tsutsuji, random.uniform(0.8, 1.1)) if r < 0.46 else
                    (mountain_rock, random.uniform(0.7, 1.2)) if r < 0.52 else None)
        # the azalea slopes and the peaks either side
        return ((azalea_clump, random.uniform(1.0, 1.4)) if r < 0.36 else
                (pine, random.uniform(1.1, 1.7)) if r < 0.6 else
                (cedar, random.uniform(1.4, 2.0)) if r < 0.7 else
                (maple, random.uniform(1.0, 1.3)) if r < 0.73 else
                (susuki, random.uniform(0.9, 1.2)) if r < 0.8 else
                (mountain_rock, random.uniform(0.8, 1.4)) if r < 0.85 else None)

    for j in range(int((Z1 - Z0) / step)):
        for i in range(int((X1 - X0) / step)):
            x = X0 + (i + random.uniform(0.1, 0.9)) * step
            z = Z0 + (j + random.uniform(0.1, 0.9)) * step
            if any(math.hypot(x - a, z - b) < 7.5 for a, b in spots):
                continue
            if not free(x, z, 0.8, 2.0):
                continue
            zn = zone_at(x, z)
            if zn[0] == "camp" and zn[1] > 0.3:
                continue
            got = pick(x, z, mountain(x, z), steep(x, z))
            if got is None or not clear_of_road(got[0], x, z, got[1]):
                continue
            fn, sc = got
            if fn is great_cedar:
                fn(x, z, sc, rope=False)
            else:
                fn(x, z, sc)
            OCC_GRID.add(x, z, 1.7 if fn is azalea_clump else 0.9)
    # crags on the peaks, pines among them
    for px, pz, r, ph in PEAKS[:4]:
        for _ in range(int(r * 1.2)):
            a, rr = random.uniform(0, 2 * math.pi), r * 0.5 * math.sqrt(random.random())
            x, z = px + math.cos(a) * rr, pz + math.sin(a) * rr
            if X0 + 2 < x < X1 - 2 and Z0 + 2 < z < Z1 - 2 and free(x, z, 0.9, 4.0):
                sc = random.uniform(1.0, 1.9)
                blob("peak_crag", random.choice(("rock_mountain", "stone_dark", "rock_mountain")), sc,
                     (x, z, height(x, z) + 0.3 * sc), sub=1, scale=(1.2, 1.0, 1.5), smooth=False)
                OCC_GRID.add(x, z, sc)


def ground_cover():
    """Grass on the mountain wherever it is not rock: lush at the foot, dark under the cedars, golden and
    wind-cut at the summit, with the slopes' own flowers; no grass on the cliffs, the road or the water."""
    for _ in range(26000):
        x, z = random.uniform(X0 + 0.5, X1 - 0.5), random.uniform(Z0 + 0.5, Z1 - 0.5)
        if dist_to(road, x, z) < 1.3 or water_dist(x, z) < RIVER_W + 0.6 or pond_dist(x, z) < 0.6:
            continue
        if steep(x, z) > 1.05:
            continue
        if any(math.hypot(x - ox, z - oz) < orr * 0.8 for ox, oz, orr in OCC_GRID.near(x, z, 5.0)):
            continue
        zone, w = zone_at(x, z)
        zd = ZONE_BY_ID.get(zone, {})
        if zd.get("bare") and w > 0.4:
            continue
        key = zd.get("grass", "grass") if w > 0.35 else "grass"
        y = height(x, z)
        PLACED.append((key, random.randrange(3), x, y, z, random.uniform(0, 2 * math.pi), random.uniform(0.85, 1.2)))
        if random.random() < zd.get("flowers", 0.045):
            fk = random.choice(zd["flower_kinds"]) if zd.get("flower_kinds") else random.choice(("clover", "flower_yellow"))
            PLACED.append((fk, 0, x + 0.12, y, z, 0.0, 1.0))
