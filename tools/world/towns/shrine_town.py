# Inari Shrine Town (n5-shrine), the third town of N5: run by tools/world/build.py with its helpers in globals
# (box, cylinder, blob, torii, fox_statue, fuji_dana, ...). Defines dress_shrine_town().
#
# What has to read at a glance: vermilion everywhere. A long approach street of red banners and fox masks, the
# great torii and the two-storey gate, the shrine's halls, and above all Inari's mountain, climbed by a double
# tunnel of a thousand torii to mounds of little torii at the top. Foxes with red bibs guard every corner.

M["gold"] = lambda: mat("gold", "#d9b04a", 0.45)
M["vermilion_dark"] = lambda: mat("vermilion_dark", "#b8341f", 0.65)


def romon(x, z, th, s=1.0):
    """The two-storey gate at the top of the steps: vermilion pillars and white walls, a copper roof over each
    storey, a balcony round the upper one, red lanterns under the eaves. The road passes through its middle."""
    y = height(x, z)
    w, d = 8.0 * s, 3.8 * s
    box("romon_plinth", "stone", (w + 0.6, d + 0.6, 0.35), (x, z, y + 0.1), th, bevel=0.04)
    for lx in (-w / 2, -w / 6, w / 6, w / 2):
        for lf in (-d / 2, 0, d / 2):
            cylinder("romon_pillar", "torii", 0.2 * s, 3.4 * s, (*local(x, z, th, lx, lf), y + 0.25), segs=12)
    for side in (-1, 1):  # the side bays: white walls framed in vermilion, a guardian fox's niche
        bx, bz = local(x, z, th, side * w / 3, 0)
        box("romon_wall", "plaster", (w / 3 - 0.3, 0.25, 2.6 * s), (bx, bz, y + 1.6 * s), th)
        box("romon_wall_band", "torii", (w / 3 - 0.2, 0.3, 0.3), (bx, bz, y + 0.45), th)
        box("romon_wall_band", "torii", (w / 3 - 0.2, 0.3, 0.25), (bx, bz, y + 2.95 * s), th)
    box("romon_beam", "torii", (w + 0.5, d + 0.5, 0.35 * s), (x, z, y + 3.6 * s), th)
    box("romon_bracket", "vermilion_dark", (w + 0.9, d + 0.9, 0.25 * s), (x, z, y + 3.85 * s), th)
    hip_roof("romon_roof1", "copper", w + 0.4, d + 0.4, 0.8 * s, (x, z, y + 3.95 * s), th, overhang=1.0 * s)
    # the upper storey with its balcony
    uw, ud = w * 0.72, d * 0.72
    box("romon_upper", "torii", (uw, ud, 1.7 * s), (x, z, y + 5.45 * s), th)
    for side in (-1, 1):
        box("romon_upper_win", "shoji", (uw * 0.3, ud + 0.04, 0.8 * s), (*local(x, z, th, side * uw * 0.28, 0), y + 5.5 * s), th)
    box("romon_balcony", "wood_dark", (uw + 1.2, ud + 1.2, 0.15), (x, z, y + 4.7 * s), th)
    for lx in (-(uw + 1.1) / 2, (uw + 1.1) / 2):
        box("romon_rail", "torii", (0.08, ud + 1.2, 0.08), (*local(x, z, th, lx, 0), y + 5.2 * s), th)
    for lf in (-(ud + 1.1) / 2, (ud + 1.1) / 2):
        box("romon_rail", "torii", (uw + 1.2, 0.08, 0.08), (*local(x, z, th, 0, lf), y + 5.2 * s), th)
    hip_roof("romon_roof2", "copper", uw + 0.6, ud + 0.6, 1.9 * s, (x, z, y + 6.3 * s), th, overhang=1.1 * s)
    box("romon_ridge", "black", (uw * 0.5, 0.25, 0.25), (x, z, y + 8.2 * s), th)
    box("romon_plaque", "kanban", (1.4 * s, 0.1, 0.9 * s), (*local(x, z, th, 0, ud / 2 + 0.08), y + 5.6 * s), th)
    for side in (-1, 1):
        chochin_red(*local(x, z, th, side * w / 3, d / 2 + 0.2), y + 3.1 * s, 1.6)
        chochin_red(*local(x, z, th, side * w / 3, -d / 2 - 0.2), y + 3.1 * s, 1.6)


def haiden(x, z, th, w=7.0, d=4.6):
    """The worship hall: open on all sides, vermilion pillars and railings on a stone platform, a broad copper
    roof with a curved gable at the front, the big bell and its rope, the offering box and a great lantern."""
    y = height(x, z)
    box("haiden_platform", "stone", (w + 1.0, d + 1.0, 0.6), (x, z, y + 0.25), th, bevel=0.05)
    box("haiden_floor", "wood", (w, d, 0.12), (x, z, y + 0.6), th)
    for k in range(5):
        lx = -w / 2 + k * w / 4
        for lf in (-d / 2, d / 2):
            cylinder("haiden_pillar", "torii", 0.16, 2.6, (*local(x, z, th, lx, lf), y + 0.6), segs=10)
    for lf in (-d / 2, 0, d / 2):
        cylinder("haiden_pillar", "torii", 0.16, 2.6, (*local(x, z, th, -w / 2, lf), y + 0.6), segs=10)
        cylinder("haiden_pillar", "torii", 0.16, 2.6, (*local(x, z, th, w / 2, lf), y + 0.6), segs=10)
    for lf in (-d / 2, d / 2):
        box("haiden_rail", "torii", (w, 0.09, 0.09), (*local(x, z, th, 0, lf), y + 1.1), th)
    box("haiden_back", "plaster", (w - 0.3, 0.2, 2.2), (*local(x, z, th, 0, -d / 2 + 0.1), y + 1.7), th)
    box("haiden_beam", "torii", (w + 0.4, d + 0.4, 0.3), (x, z, y + 3.25), th)
    hip_roof("haiden_roof", "copper", w, d, 2.0, (x, z, y + 3.4), th, overhang=1.2)
    gable_roof("haiden_gable", "copper", 2.6, 1.6, 0.9, (*local(x, z, th, 0, d / 2 + 1.0), y + 3.0), th + math.pi / 2, overhang=0.4)
    box("haiden_gable_face", "torii", (0.12, 2.4, 0.6), (*local(x, z, th, 0, d / 2 + 1.5), y + 3.2), th + math.pi / 2)
    fx, fz = local(x, z, th, 0, d / 2 + 0.2)
    blob("haiden_bell", "gold", 0.22, (fx, fz, y + 3.0), sub=2)
    cylinder("haiden_rope", "rope", 0.06, 2.0, (fx, fz, y + 0.9), segs=6)
    box("haiden_box", "wood_dark", (1.6, 0.6, 0.55), (*local(x, z, th, 0, d / 2 + 0.9), y + 0.3), th)
    box("haiden_steps", "stone", (2.4, 1.2, 0.3), (*local(x, z, th, 0, d / 2 + 1.0), y + 0.1), th)
    chochin_red(*local(x, z, th, -1.6, d / 2 + 0.25), y + 2.6, 2.4)
    chochin_red(*local(x, z, th, 1.6, d / 2 + 0.25), y + 2.6, 2.4)


def honden(x, z, th, w=6.0, d=4.6):
    """The main hall behind: vermilion walls with white panels, a long sweeping copper roof (the Inari style,
    longer at the front), on a high stone base."""
    y = height(x, z)
    box("honden_base", "stone", (w + 1.4, d + 1.4, 0.9), (x, z, y + 0.35), th, bevel=0.05)
    box("honden_walls", "torii", (w, d, 2.4), (x, z, y + 2.0), th)
    for k in range(3):
        lx = -w / 3 + k * w / 3
        box("honden_panel", "plaster", (w / 3 - 0.5, d + 0.04, 1.4), (*local(x, z, th, lx, 0), y + 2.0), th)
    box("honden_doors", "gold", (1.6, 0.06, 1.6), (*local(x, z, th, 0, d / 2 + 0.03), y + 1.9), th)
    box("honden_beam", "vermilion_dark", (w + 0.4, d + 0.4, 0.3), (x, z, y + 3.3), th)
    hip_roof("honden_roof", "copper", w, d + 1.2, 2.4, (*local(x, z, th, 0, 0.6), y + 3.45), th, overhang=1.1)
    box("honden_ridge", "black", (w * 0.6, 0.3, 0.3), (x, z, y + 5.9), th)
    for side in (-1, 1):
        box("chigi", "gold", (0.1, 0.1, 0.9), (*local(x, z, th, side * w * 0.3, 0.6), y + 6.2), th, tilt=side * 0.35)


def kagura_den(x, z, th):
    """The dance stage: a raised floor under a copper roof, vermilion posts, a painted pine on its back wall."""
    y = height(x, z)
    box("kagura_floor", "wood", (4.4, 3.4, 0.9), (x, z, y + 0.45), th)
    for lx in (-2.1, 0, 2.1):
        for lf in (-1.6, 1.6):
            cylinder("kagura_post", "torii", 0.13, 2.6, (*local(x, z, th, lx, lf), y + 0.9), segs=10)
    box("kagura_back", "plaster", (4.2, 0.12, 2.0), (*local(x, z, th, 0, -1.6), y + 1.9), th)
    blob("kagura_pine", "pine", 0.6, (*local(x, z, th, 0, -1.52), y + 2.0), sub=1, scale=(2.0, 0.08, 0.8))
    hip_roof("kagura_roof", "copper", 4.4, 3.4, 1.5, (x, z, y + 3.5), th, overhang=0.8)
    for lx in (-1.6, 1.6):
        chochin_red(*local(x, z, th, lx, 1.7), y + 3.0, 1.4)


def otsuka(x, z, s=1.0, seed=0):
    """A mound of devotion on the mountain: upright stones crowded together on a mossy rise, little red torii
    packed in rows in front of them, a pair of small foxes and a lantern."""
    rnd = random.Random(seed * 7919 + int(x * 13) + int(z * 7))
    y = height(x, z)
    blob("otsuka_mound", "moss_stone", 1.2 * s, (x, z, y - 0.2), sub=1, scale=(1.4, 1.1, 0.45), smooth=False)
    for k in range(5):
        a = rnd.uniform(-1.0, 1.0)
        sx, sz = x + math.sin(a) * 0.7 * s, z - math.cos(a) * 0.5 * s - 0.3 * s
        h = rnd.uniform(0.8, 1.5) * s
        box("otsuka_stone", rnd.choice(("stone", "stone_dark", "moss_stone")), (0.42 * s, 0.14 * s, h),
            (sx, sz, height(sx, sz) + h / 2), rnd.uniform(-0.25, 0.25))
    for row in range(3):
        for k in range(5 - row):
            lx = (k - (4 - row) / 2) * 0.32 * s
            tx, tz = x + lx, z + (0.55 + row * 0.28) * s
            torii(tx, tz, rnd.uniform(-0.12, 0.12), s=rnd.uniform(0.14, 0.24) * s * (1.25 - row * 0.15))
    for side in (-1, 1):
        fox_statue(x + side * 0.9 * s, z + 0.9 * s, facing(side * 0.2, 1), 0.45 * s)
    toro(x + 1.4 * s, z + 0.2 * s, 0.7 * s)


def taikobashi(a, b, w=1.6):
    """An arched red bridge from a (on the bank) to b (the island): planks rising high in the middle, vermilion
    railings with bronze caps on the posts."""
    (ax, az), (bx, bz) = a, b
    ln = math.hypot(bx - ax, bz - az)
    hd = math.atan2(bz - az, bx - ax)
    n = max(8, int(ln / 0.45))
    nx, nz = -math.sin(hd), math.cos(hd)
    for k in range(n + 1):
        f = k / n
        lift = math.sin(f * math.pi) * 1.1
        px, pz = ax + (bx - ax) * f, az + (bz - az) * f
        box("taiko_plank", "torii", (ln / n + 0.04, w, 0.12), (px, pz, 0.05 + lift), -hd)
    for side in (-1, 1):
        for k in range(7):
            f = k / 6
            lift = math.sin(f * math.pi) * 1.1
            px, pz = ax + (bx - ax) * f + nx * side * w / 2, az + (bz - az) * f + nz * side * w / 2
            cylinder("taiko_post", "torii", 0.06, 0.75, (px, pz, lift), segs=6, smooth=False)
            blob("taiko_cap", "copper", 0.08, (px, pz, lift + 0.8), sub=1)
        for k in range(6):
            f = (k + 0.5) / 6
            lift = math.sin(f * math.pi) * 1.1
            px, pz = ax + (bx - ax) * f + nx * side * w / 2, az + (bz - az) * f + nz * side * w / 2
            box("taiko_rail", "torii", (ln / 6 + 0.05, 0.08, 0.08), (px, pz, lift + 0.62), -hd)


def kento(x, z, th):
    """A votive lantern on a vermilion post, the kind given to the shrine in long rows."""
    y = height(x, z)
    box("kento_base", "stone", (0.32, 0.32, 0.2), (x, z, y + 0.1), th)
    cylinder("kento_post", "torii", 0.07, 1.5, (x, z, y + 0.2), segs=8)
    box("kento_box", "shoji", (0.36, 0.36, 0.42), (x, z, y + 1.9), th)
    box("kento_frame", "torii", (0.4, 0.4, 0.06), (x, z, y + 1.68), th)
    cylinder("kento_roof", "black", 0.32, 0.16, (x, z, y + 2.12), segs=4, r2=0.05, smooth=False)


def chozuya(x, z, th):
    """The hand-washing pavilion: a stone basin under a little copper roof on four vermilion posts, ladles on it."""
    y = height(x, z)
    box("chozu_basin", "stone_dark", (1.4, 0.7, 0.55), (x, z, y + 0.28), th, bevel=0.05)
    box("chozu_water", "water", (1.2, 0.5, 0.04), (x, z, y + 0.56), th)
    for lx in (-0.9, 0.9):
        for lf in (-0.6, 0.6):
            cylinder("chozu_post", "torii", 0.07, 1.9, (*local(x, z, th, lx, lf), y), segs=8)
    hip_roof("chozu_roof", "copper", 2.0, 1.4, 0.8, (x, z, y + 1.9), th, overhang=0.35)
    for k in range(3):
        cylinder("ladle", "bamboo", 0.02, 0.5, (*local(x, z, th, -0.4 + k * 0.4, 0.2), y + 0.58), segs=5, smooth=False)


def lane(a, b, step=4.2, seed=0):
    """A side street of the town between two map points: a strip of paving, houses facing across it, a banner
    now and then, lanterns strung over it."""
    (ax, az), (bx, bz) = a, b
    ln = math.hypot(bx - ax, bz - az)
    hd = math.atan2(bz - az, bx - ax)
    nx, nz = -math.sin(hd), math.cos(hd)
    n = int(ln / step)
    for k in range(int(ln / 0.6)):
        f = k * 0.6 / ln
        x0, z0 = ax + (bx - ax) * f, az + (bz - az) * f
        for j in (-1, 0, 1):
            sx, sz = x0 + nx * j * 0.58, z0 + nz * j * 0.58
            box("slab", "slab" if (k + j) % 3 else "slab_dark", (0.56, 0.54, 0.06), (sx, sz, height(sx, sz) + 0.01), -hd)
        OCC.append((x0, z0, 1.2))
    for k in range(n + 1):
        f = k / max(n, 1)
        x0, z0 = ax + (bx - ax) * f, az + (bz - az) * f
        for side in (1, -1):
            hx, hz = x0 + nx * side * 3.4, z0 + nz * side * 3.4
            if free(hx, hz, 1.3, 1.0):
                th = facing(-nx * side, -nz * side)
                if (k + seed + (side > 0)) % 4 == 0:
                    minka(hx, hz, th, w=2.8, d=2.2)
                else:
                    machiya(hx, hz, th, w=2.5, d=2.1, shop=(k + side) % 2 == 0)
                OCC.append((hx, hz, 1.6))
                if (k + seed) % 3 == 0:
                    nobori(*local(hx, hz, th, -1.4, 1.5), th, ("nobori_red", "nobori_white")[k % 2])
        if k % 2 == 1:
            lantern_line((x0 + nx * 1.9, z0 + nz * 1.9), (x0 - nx * 1.9, z0 - nz * 1.9), n=5, h=2.4)


def banner_row(points, side_off=2.6, every=10, keys=("nobori_red", "nobori_red", "nobori_white")):
    """Red banners along a stretch of road on both sides, the way the approach to an Inari shrine is lined."""
    out = []
    for k in range(0, len(points), every):
        x0, z0 = points[k]
        hd = heading(points, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            bx, bz = x0 + nx * side * side_off, z0 + nz * side * side_off
            if free(bx, bz, 0.25, side_off - 0.4):
                nobori(bx, bz, facing(-nx * side, -nz * side) + math.pi / 2, keys[(k // every + (side > 0)) % len(keys)])
                OCC.append((bx, bz, 0.35))
                out.append((bx, bz))
    return out


def torii_tunnel(idx, offset=0.0, every=3, s=1.0):
    """Torii close together along the road points `idx` (every few points: a tunnel), shifted `offset` metres
    sideways (a second tunnel beside the first)."""
    for i in idx[::every]:
        x, z = road[i]
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        tx, tz = x + nx * offset, z + nz * offset
        if all(math.hypot(tx - bx_, tz - bz_) > 3 for bx_, bz_ in BRIDGE) and water_dist(tx, tz) > RIVER_W + 1.0:
            size = s * random.uniform(0.97, 1.03)
            # A clearing between the two runs of gates at the hilltop stop.
            if abs(tx - 43) > 2.35 or abs(tz + 44) > 3.6:
                torii(tx, tz, hd + math.pi / 2, s=size)
        OCC.append((tx, tz, 1.4))


def road_index(x, z):
    return min(range(len(road)), key=lambda i: math.hypot(road[i][0] - x, road[i][1] - z))


def dress_shrine_town():
    """Inari Shrine Town, the third town (see n5-shrine.json's comment)."""
    bridges()
    for bx_, bz_ in BRIDGE:
        OCC.append((bx_, bz_, 2.4))

    # ---------------- The way in: the way-marker, a first small torii, banners and lanterns.
    mx, mz, mth = beside("Signpost", 2.0, 1)
    signpost(mx + 2.35, mz, mth)
    OCC.append((mx, mz, 0.9))
    k0 = road_index(-74, 16)
    torii(road[k0][0], road[k0][1], heading(road, k0) + math.pi / 2, s=1.35)
    OCC.append((road[k0][0], road[k0][1], 1.8))
    for side in (-1, 1):
        hd = heading(road, k0)
        fx, fz = road[k0][0] + math.cos(hd) * 1.2 - math.sin(hd) * side * 1.9, road[k0][1] + math.sin(hd) * 1.2 + math.cos(hd) * side * 1.9
        fox_statue(fx, fz, facing(-math.cos(hd), -math.sin(hd)), 0.9)
        OCC.append((fx, fz, 0.6))

    # ---------------- The approach street: shops on both sides (street() paves it and builds them), the clock and
    # the timetable, wisteria, fox-mask and inari-zushi stalls, a tea house, and banners and lanterns all along.
    cx, cz, cth = beside("Approach clock", 2.6, -1)
    clock_post(cx, cz, cth)
    OCC.append((cx, cz, 0.9))
    tx, tz, tth = beside("Timetable", 2.5, -1)
    notice_board(tx, tz, tth, kind="times")
    OCC.append((tx, tz, 1.4))
    for name, off, side, dl in (("Approach clock", 5.4, 1, 0), ("Timetable", 5.2, 1, 0), ("Signpost", 6.0, -1, 3.0),
                                ("Approach clock", 5.4, -1, 6.0), ("Timetable", 5.4, -1, -6.0)):
        x, z, th = beside(name, off, side)
        x, z = local(x, z, th, dl, 0)
        if free(x, z, 1.8, 3.0):
            fuji_dana(x, z, th)
            OCC.append((x, z, 2.4))
    for name, side, dl, kind in (("Approach clock", 1, 3.0, "mask"), ("Timetable", -1, -3.2, "zushi"), ("Signpost", 1, 5.0, "mask"),
                                 ("Timetable", 1, 4.0, "zushi"), ("Approach clock", -1, -4.0, "mask")):
        sx, sz, sth = beside(name, 2.4, side)
        sx, sz = local(sx, sz, sth, dl, 0)
        if free(sx, sz, 0.9, 1.4):
            if kind == "mask":
                mask_stall(sx, sz, sth)
            else:
                yatai(sx, sz, sth, "nobori_red", "fruit_orange")  # inari-zushi, the foxes' favourite
            OCC.append((sx, sz, 1.1))
    cx, cz, cth = beside("Timetable", 5.6, -1)
    cx, cz = local(cx, cz, cth, 2.5, 0)
    if free(cx, cz, 1.8, 3.0):
        chaya(cx, cz, cth)
        OCC.append((cx, cz, 3.0))
    pts = [p_ for p_ in road if p_[0] < -26]
    banner_row(pts, side_off=2.2, every=9)
    street("approach", stalls=False, step=10)
    for k in range(0, len(pts), 22):  # stone lanterns
        x0, z0 = pts[k]
        hd = heading(pts, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            lx, lz = x0 + nx * side * 2.9, z0 + nz * side * 2.9
            if free(lx, lz, 0.35, 2.4):
                toro(lx, lz, 1.05)
                OCC.append((lx, lz, 0.5))

    # ---------------- The great torii at the foot of the shrine, foxes either side, banners and steps up the
    # slope to the two-storey gate.
    kt = road_index(-24.5, 7.2)
    hd = heading(road, kt)
    torii(road[kt][0], road[kt][1], hd + math.pi / 2, s=2.6)
    OCC.append((road[kt][0], road[kt][1], 3.0))
    for side in (-1, 1):
        fx, fz = road[kt][0] + math.cos(hd) * 2.6 - math.sin(hd) * side * 3.4, road[kt][1] + math.sin(hd) * 2.6 + math.cos(hd) * side * 3.4
        fox_statue(fx, fz, facing(-math.cos(hd), -math.sin(hd)), 1.7)
        blob("fox_jewel" if side < 0 else "fox_key", "gold", 0.13, (*local(fx, fz, facing(-math.cos(hd), -math.sin(hd)), 0, 0.42), height(fx, fz) + 2.38), sub=1)
        OCC.append((fx, fz, 1.0))
        for k in range(3):
            lx, lz = fx + math.cos(hd) * (2.5 + k * 3.0), fz + math.sin(hd) * (2.5 + k * 3.0)
            if free(lx, lz, 0.4, 2.2):
                toro(lx, lz, 1.4)
                OCC.append((lx, lz, 0.6))
    i0, i1 = road_index(-19.5, 3.5), road_index(-13.2, -7.6)
    for i in range(i0, i1, 2):  # the stone steps
        x0, z0 = road[i]
        hd = heading(road, i)
        box("step", "slab" if (i // 2) % 2 else "slab_dark", (0.5, 3.6, 0.14), (x0, z0, height(x0, z0) - 0.02), -hd)
    banner_row([road[i] for i in range(i0, i1)], side_off=2.4, every=6)
    kg = road_index(-12.4, -9.0)
    # Move the gate down the approach, away from the days board.
    gate = road_index(-15.6, -5.6)
    hd = heading(road, gate)
    gth = facing(-math.cos(hd), -math.sin(hd))
    romon(*road[gate], gth, 0.82)
    OCC.append((road[kg][0], road[kg][1], 5.0))
    for side in (-1, 1):
        fx, fz = local(*road[gate], gth, side * 4.6, 2.4)
        fox_statue(fx, fz, gth, 1.4)
        OCC.append((fx, fz, 0.9))

    # ---------------- Inside: the worship hall and main hall behind their vermilion fence, the dance stage, the
    # shrine office with the days board, wishing boards, the fox's diary, lanterns and foxes.
    hx, hz = -2.0, -23.5
    hth = facing(0, 1)
    haiden(hx, hz, hth)
    OCC.append((hx, hz, 5.0))
    honden(hx, hz - 7.2, hth)
    OCC.append((hx, hz - 7.2, 4.5))
    tamagaki(hx, hz - 3.6, 15.0, 15.5, hth, gap=3.2)
    for k in range(3):  # a paved way from the plaza up to the worship hall
        for j in range(-2, 3):
            box("slab", "slab", (0.56, 0.54, 0.06), (hx + j * 0.58, hz + 4.2 - k * 0.6, height(hx + j * 0.58, hz + 4.2 - k * 0.6)), 0)
    for side in (-1, 1):
        fox_statue(hx + side * 2.6, hz + 4.6, facing(-side * 0.25, 1), 1.2)
        OCC.append((hx + side * 2.6, hz + 4.6, 0.7))
        for k in range(4):
            lx, lz = hx + side * 4.6, hz + 3.0 - k * 3.2
            toro(lx, lz, 1.25)
            OCC.append((lx, lz, 0.6))
    kagura_den(hx + 10.5, hz + 0.5, facing(-1, 0.2))
    OCC.append((hx + 10.5, hz + 0.5, 3.0))
    sacred_tree(hx - 11.5, hz - 2.0, 1.3)
    OCC.append((hx - 11.5, hz - 2.0, 3.6))
    ox, oz, oth = beside("Days board", 5.0, 1)
    if free(ox, oz, 1.5, 3.0):
        machiya(ox, oz, oth, w=3.6, shop=False)  # the shrine office
        OCC.append((ox, oz, 2.2))
    dx, dz, dth = beside("Days board", 2.2, 1)
    notice_board(dx + 1.85, dz - 0.56, dth, w=2.2, kind="days")
    OCC.append((dx, dz, 1.4))
    for dl in (-1.4, 1.4):
        ex, ez, eth = beside("Days board", 2.8, -1)
        ex, ez = local(ex, ez, eth, dl * 1.6, 0)
        if free(ex, ez, 1.0, 2.0):
            ema_board(ex, ez, eth)
            OCC.append((ex, ez, 1.3))
    px, pz, pth = beside("Fox's diary", 3.4, -1)
    diary_pavilion(px, pz, pth)
    OCC.append((px, pz, 2.0))
    fox_statue(*local(px, pz, pth, 1.9, 0.9), pth, 0.8)
    for x, z in ((hx - 9.5, hz - 9.0), (hx + 8.5, hz - 9.5), (hx - 13, hz + 4), (hx + 13, hz - 5), (hx - 6, hz - 13), (hx + 5, hz - 13.5),
                 (hx - 15, hz - 6), (hx + 16, hz + 2)):
        if free(x, z, 1.2, 2.0):
            cedar(x, z, 1.7)
            OCC.append((x, z, 1.4))
    for name, off, side in (("Fox's diary", 7.0, -1), ("Days board", 8.5, -1)):
        x, z, th = beside(name, off, side)
        if free(x, z, 1.8, 3.0):
            fuji_dana(x, z, th, w=3.2, d=2.4)
            OCC.append((x, z, 2.2))

    for k in range(9):  # a paved way from the plaza up to the worship hall, votive lanterns along it
        for j in range(-2, 3):
            sx, sz = hx + j * 0.58, hz + 7.4 - k * 0.6
            box("slab", "slab" if (k + j) % 3 else "slab_dark", (0.56, 0.54, 0.06), (sx, sz, height(sx, sz) + 0.01), 0)
    for side in (-1, 1):
        for k in range(6):
            x, z = hx + side * 6.6, hz + 6.0 - k * 2.2
            if free(x, z, 0.3, 1.6):
                kento(x, z, 0.0)
                OCC.append((x, z, 0.4))
        for k in range(5):
            x, z = road[road_index(-6 + k * 3.0, -15)][0], road[road_index(-6 + k * 3.0, -15)][1] + side * 2.6
            if free(x, z, 0.3, 2.0):
                kento(x, z, 0.0)
                OCC.append((x, z, 0.4))
    for i in range(-12, 11):  # the plaza paved with big stones, from the gate to the halls
        for j in range(-21, -9):
            x, z = i + 0.5, j + 0.5
            if zone_weight(ZONE_BY_ID["shrine"], x, z) < 0.6 or dist_to(road, x, z) < 1.6:
                continue
            if any(math.hypot(x - ox, z - oz) < orr * 0.8 for ox, oz, orr in OCC):
                continue
            box("flag", "slab" if (i * 3 + j) % 4 else "slab_dark", (0.96, 0.96, 0.08), (x, z, height(x, z) + 0.01),
                random.uniform(-0.02, 0.02))
    chozuya(hx - 7.5, hz + 7.0, facing(1, 0.3))
    OCC.append((hx - 7.5, hz + 7.0, 1.5))
    for x, z in ((hx - 10, hz + 9), (hx + 7, hz + 9.5), (hx - 13, hz - 4), (hx + 12, hz - 8), (hx - 4, hz + 11), (hx + 13.5, hz + 6)):
        if free(x, z, 1.2, 2.2):
            cherry(x, z, random.uniform(1.2, 1.4))
            OCC.append((x, z, 1.3))
    for _ in range(60):  # the woods behind the halls
        x, z = random.uniform(-22, 16), random.uniform(-52, -33)
        if free(x, z, 1.0, 2.6):
            (cedar if random.random() < 0.7 else maple)(x, z, random.uniform(1.4, 1.9))
            OCC.append((x, z, 1.1))

    # ---------------- The rickshaw stand: a shelter, rickshaws in a row, banners.
    sx, sz, sth = beside("Rickshaw stand", 4.4, 1)
    waiting_shelter(sx, sz, sth)
    OCC.append((sx, sz, 2.0))
    for k in range(3):
        rx, rz = local(sx, sz, sth, -1.9 + k * 1.5, 1.3)
        rickshaw(rx, rz, sth + math.pi / 2)
        OCC.append((rx, rz, 0.9))
    nobori(*local(sx, sz, sth, 2.4, 0.9), sth, "nobori_red")
    nobori(*local(sx, sz, sth, -2.4, 0.9), sth, "nobori_white")

    # ---------------- Inari's mountain: the double tunnel of a thousand torii from the foot to the top and down
    # the far side; the inner shrine, mounds of little torii, foxes and a tea house at the top; cedars round it.
    up = [i for i in range(len(road)) if road[i][0] > 20.5 and road[i][1] < -14.0 and i > road_index(20, -14)]
    up = [i for i in up if i < road_index(56.2, -15.5)]
    gate_i = up[0]
    x0, z0 = road[gate_i]
    torii(x0, z0, heading(road, gate_i) + math.pi / 2, s=1.6)  # a bigger torii where the tunnel begins
    torii_tunnel(up[4:], 0.0, every=3, s=1.0)
    split = [i for i in up if road[i][1] < -18 and road[i][1] > -40 and road[i][0] < 31]  # the climb: two tunnels side by side
    torii_tunnel(split, 2.3, every=3, s=0.95)
    for i in up[::14]:  # small lanterns along the tunnel's sides
        x, z = road[i]
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        lx, lz = x - nx * 1.6, z - nz * 1.6
        if free(lx, lz, 0.2, 1.2):
            toro(lx, lz, 0.7)
            OCC.append((lx, lz, 0.4))
    kx, kz, kth = beside("Torii path", 4.2, 1)  # the inner shrine at the top
    # Step the inner shrine to the side of the summit path.
    kx -= 4.65
    shrine_hall(kx, kz, kth, w=3.6, d=2.8)
    OCC.append((kx, kz, 3.0))
    for side in (-1, 1):
        # The uphill bend crosses the western pedestal at eye level.
        fx, fz = local(kx, kz, kth, side * 2.0, 2.6)
        if fx < kx:
            fx, fz = kx - 2.9, kz - 0.35
        fox_statue(fx, fz, kth, 0.9)
    for k, (ax_, az_) in enumerate(((36, -48), (40, -50), (47, -49.5), (51, -46), (33, -45), (45, -38), (38, -38), (50, -33), (31, -33),
                                      (34, -28), (48, -28), (23, -28), (25, -36))):
        if free(ax_, az_, 1.6, 2.6):
            otsuka(ax_, az_, 1.0, k)
            OCC.append((ax_, az_, 2.0))
    cx, cz, cth = beside("Torii path", 5.0, -1)
    cx, cz = local(cx, cz, cth, 5.0, 0)
    if free(cx, cz, 1.8, 3.0):
        chaya(cx, cz, cth)  # a tea house at the top, with a view over the town
        OCC.append((cx, cz, 3.0))
    for _ in range(140):  # the mountain's cedar forest, close round the tunnel
        a, rr = random.uniform(0, 2 * math.pi), 23 * math.sqrt(random.random())
        x, z = 40 + math.cos(a) * rr, -36 + math.sin(a) * rr
        if Z0 + 3 < z and free(x, z, 1.0, 3.2):
            (cedar if random.random() < 0.75 else maple)(x, z, random.uniform(1.2, 1.8))
            OCC.append((x, z, 1.1))

    # ---------------- The grove behind the town (left): bamboo, cedars, a side path of torii into the woods,
    # mounds of little torii among the trees.
    side_path = [(-14 - k * 1.5, -14 - k * 0.9 - 0.02 * k * k) for k in range(22)]
    for k, (x, z) in enumerate(side_path[::2]):
        if free(x, z, 1.0, 1.0):
            hd = math.atan2(-0.9 - 0.04 * k, -1.5)
            torii(x, z, hd + math.pi / 2, s=0.9)
            OCC.append((x, z, 1.3))
    for k, (ax_, az_) in enumerate(((-46, -26), (-40, -36), (-52, -34), (-34, -24), (-56, -22))):
        if free(ax_, az_, 1.6, 2.6):
            otsuka(ax_, az_, 1.0, 20 + k)
            OCC.append((ax_, az_, 2.0))
    for _ in range(8):
        x, z = random.uniform(-66, -22), random.uniform(-48, -14)
        if free(x, z, 2.0, 3.0):
            bamboo_grove(x, z)
            OCC.append((x, z, 2.2))
    for _ in range(70):
        x, z = random.uniform(-68, -20), random.uniform(-50, -8)
        if free(x, z, 1.0, 3.0):
            (cedar if random.random() < 0.6 else bamboo if random.random() < 0.5 else maple)(x, z, random.uniform(1.1, 1.6))
            OCC.append((x, z, 1.0))

    # ---------------- The station: the station house with its ticket window, the lost-and-found, the platform
    # and the track along the road, the train for Tea Hill Village, a level crossing sign.
    sx, sz, sth = beside("Ticket window", 3.6, -1)
    station_house(sx, sz, sth)
    OCC.append((sx, sz, 3.0))
    lx, lz, lth = beside("Lost and found", 3.3, -1)
    if free(lx, lz, 1.2, 2.0):
        lost_and_found(lx, lz, lth)
        OCC.append((lx, lz, 2.2))
    track, plat = [], []
    for i in range(len(road)):
        x, z = road[i]
        if x < 57.0 or z < 2:
            continue
        hd = heading(road, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        track.append((x + nx * 3.4, z + nz * 3.4))
        plat.append((x + nx * 2.1, z + nz * 2.1, hd))
    rails(track)
    for x, z in track[::3]:
        OCC.append((x, z, 1.0))
    for k in range(0, len(plat), 4):
        x, z, hd = plat[k]
        box("platform_edge", "slab", (1.05, 0.5, 0.3), (x, z, height(x, z) + 0.1), -hd)
    j = min(range(len(track)), key=lambda i: abs(track[i][0] - 72.0))
    little_train(track[j][0], track[j][1], heading(track, j))
    for k, name in enumerate(("Ticket window", "Lost and found")):
        x, z, th = beside(name, 1.8, 1)
        nobori(x - 2.24, z, th, ("nobori_indigo", "nobori_white")[k])
    for name, off, side, dl in (("Lost and found", 6.5, -1, 0), ("Ticket window", 6.8, -1, -4)):
        fx, fz, fth = beside(name, off, side)
        fx, fz = local(fx, fz, fth, dl, 0)
        if free(fx, fz, 1.8, 3.0):
            fuji_dana(fx, fz, fth)
            OCC.append((fx, fz, 2.4))

    # ---------------- The shrine pond in front: its island shrine with a red torii, the arched bridge out to it,
    # lilies and irises, lanterns and cherries round it, a tea house on its bank.
    pond = PONDS[0]
    pond_life(pond, rocks=36, lilies=22, lotus=12, reeds=14, irises=12)
    px, pz = pond["at"]
    ix, iz = px + 1.5, pz + 0.5
    rock_island(ix, iz, 1.4)
    hokora(ix - 0.3, iz - 0.4, facing(-1, 0.2))
    torii(ix - 1.7, iz - 0.1, facing(-1, 0.2) + math.pi / 2, s=0.75)
    a = math.pi + 0.15
    bank = (px + math.cos(a) * (pond_radius(a, pond) + 0.9), pz + math.sin(a) * (pond_radius(a, pond) + 0.9))
    taikobashi(bank, (ix - 2.4, iz))
    OCC.append((bank[0], bank[1], 1.6))
    for a, item in ((0.9, "toro"), (2.0, "fox"), (4.1, "cherry"), (5.2, "cherry"), (3.6, "cherry"), (0.1, "maple"), (1.5, "toro"),
                    (4.7, "toro"), (2.6, "willow"), (5.8, "cherry")):
        rr = pond_radius(a, pond) + 2.4
        x, z = px + math.cos(a) * rr, pz + math.sin(a) * rr
        if free(x, z, 0.8, 2.0):
            if item == "toro":
                toro(x, z, 1.2)
            elif item == "fox":
                fox_statue(x, z, facing(px - x, pz - z), 0.8)
            elif item == "willow":
                willow(x, z, 1.1)
            else:
                (cherry if item == "cherry" else maple)(x, z, random.uniform(1.1, 1.3))
            OCC.append((x, z, 1.2))
    for x, z, th in ((px + 13, pz - 6, facing(-1, 0.3)), (px - 13, pz - 4, facing(1, 0.2))):
        if free(x, z, 1.8, 2.6):
            chaya(x, z, th)
            OCC.append((x, z, 3.0))

    # ---------------- The town below the shrine, between the stream and the station: lanes of shops and houses.
    lane((22, 2), (47, 14), seed=1)
    lane((24, 14), (14, 22), seed=2)
    lane((36, 8), (40, -4), seed=3)
    lane((-19, 10), (-12, 21), seed=4)
    for k, (x, z) in enumerate(river[::3]):  # cherries along the stream below the shrine
        if not (-20 < z < 22):
            continue
        for side in (-1, 1):
            cx_, cz_ = x + side * 3.0, z + random.uniform(-0.5, 0.5)
            if free(cx_, cz_, 1.0, 2.4):
                cherry(cx_, cz_, random.uniform(1.15, 1.35))
                OCC.append((cx_, cz_, 1.3))
            lx, lz = x + side * 5.2, z
            if k % 2 == 0 and free(lx, lz, 0.6, 2.0):
                toro(lx, lz)
                OCC.append((lx, lz, 0.7))

    # ---------------- Fields and farmhouses (front left), tea gardens and a village inari with its red torii
    # (front right), houses along the roads, willows by the stream, woods round it all.
    for cx_, cz_, w, d, th in ((30, 26, 14, 8, 0.12), (48, 34, 12, 8, -0.1), (30, 40, 12, 7, 0.08), (52, 22, 9, 6, 0.2),
                               (16, 42, 10, 6, -0.15)):
        tea_field(cx_, cz_, w, d, th)
    vx, vz = 40, 46
    hokora(vx, vz, facing(0, -1))
    for k in range(6):
        torii(vx, vz - 1.4 - k * 1.0, 0.0, s=0.8)
        OCC.append((vx, vz - 1.4 - k * 1.0, 1.0))
    for side in (-1, 1):
        fox_statue(vx + side * 1.0, vz - 0.8, facing(0, -1), 0.6)
        nobori(vx + side * 1.6, vz - 2.0, facing(0, -1), "nobori_red")
    OCC.append((vx, vz, 1.4))
    for k, (cx_, cz_, w, d) in enumerate(((-56, 32, 9, 6), (-44, 34, 8, 6), (-60, 44, 8, 5), (-34, 44, 8, 5), (-48, 46, 7, 5),
                                          (-26, 36, 6, 5))):
        if free(cx_, cz_, 2.5, 3.0):
            veg_field(cx_, cz_, w, d, 0.05 * k) if k % 2 else paddy(cx_, cz_, w, d, 0.05 * k)
            for a_ in range(int(w / 2) + 1):
                for b_ in range(int(d / 2) + 1):
                    OCC.append((cx_ - w / 2 + a_ * 2, cz_ - d / 2 + b_ * 2, 1.4))
    for x, z, th in ((-66, 28, facing(0.3, -1)), (-38, 26, facing(-0.2, -1)), (-52, 24, facing(0.1, -1)), (-22, 46, facing(0.4, -1)),
                     (-64, 38, facing(0.5, -0.5)), (14, 30, facing(-0.5, -1)), (22, 18, facing(0.2, -1)), (60, 30, facing(-0.3, -1)),
                     (62, 42, facing(-0.4, -1)), (20, 52, facing(0, -1)), (-30, 52, facing(0.1, -1))):
        if free(x, z, 1.7, 2.6):
            minka(x, z, th, w=3.2, d=2.4)
            OCC.append((x, z, 2.2))
    for k in range(6):
        x, z = random.uniform(-64, -24), random.uniform(26, 50)
        if free(x, z, 0.6):
            haystack(x, z)
            OCC.append((x, z, 0.7))
    houses = []
    for k in range(0, len(road), 20):  # town houses along the roads outside the approach and the shrine
        x0, z0 = road[k]
        if zone_at(x0, z0)[0] in ("shrine", "mountain", "approach"):
            continue
        hd = heading(road, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            for off in (5.2, 9.2):
                bx, bz = x0 + nx * side * off, z0 + nz * side * off
                if not free(bx, bz, 1.5, off - 1.7) or any(math.hypot(bx - hx_, bz - hz_) < 3.4 for hx_, hz_ in houses):
                    continue
                houses.append((bx, bz))
                th = facing(-nx * side, -nz * side)
                if (k // 20 + side) % 3 == 0:
                    minka(bx, bz, th, w=3.0, d=2.3)
                else:
                    machiya(bx, bz, th, w=2.6, shop=off < 6)
                OCC.append((bx, bz, 1.9))
    for k, (x, z) in enumerate(river[::9]):
        for side in (-1, 1):
            wx, wz = x + side * 3.2, z
            if Z0 + 12 < wz < Z1 - 12 and free(wx, wz, 1.0, 2.6):
                (willow if k % 3 else cherry)(wx, wz, random.uniform(0.95, 1.2))
                OCC.append((wx, wz, 1.4))
    rim_woods([cedar, pine, cedar, maple, bamboo, cedar], back=(1.3, 2.2))
    scatter("fields", [bush, pine, persimmon], 18, r=1.0)
    scatter("tea", [cherry, bush, persimmon], 10, r=1.0)
    scatter("station", [cherry, bush, maple], 8, r=1.0)
    scatter("pond", [cherry, maple, bush], 8, r=1.0)
    for _ in range(160):
        x, z = random.uniform(X0 + 8, X1 - 8), random.uniform(Z0 + 8, Z1 - 8)
        if zone_at(x, z)[0] not in ("approach", "shrine") and free(x, z, 1.0):
            r_ = random.random()
            (pine if r_ < 0.25 else cherry if r_ < 0.5 else maple if r_ < 0.62 else bush)(x, z, random.uniform(0.9, 1.25))
            OCC.append((x, z, 1.0))
    for _ in range(6):
        x, z = random.uniform(X0 + 12, X1 - 12), random.uniform(0, Z1 - 12)
        if free(x, z, 2.0):
            bamboo_grove(x, z)
            OCC.append((x, z, 2.2))
    for i, (kind, variant, x, y, z, turn, scale) in enumerate(PLACED):
        if kind in ("cedar", "pine", "maple") and abs(x - 43) < 3.7 and -44 < z < -29:
            PLACED[i] = (kind, variant, x, y, z, turn, min(scale, 0.46))
