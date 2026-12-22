# Hot Spring Town (n5-onsen), the seventh town of N5: steam, a grand bathhouse, a hot-water field, wooden inns
# along a creek and the steaming valley. Run by build.py with all its helpers in globals (see the loader there).

M.update({
    "onsen_water": lambda: mat("onsen_water", "#5fcfc0", 0.12, emit="#1f6d64"),  # milky turquoise hot water
    "onsen_milky": lambda: mat("onsen_milky", "#78d8c8", 0.2, emit="#25756a"),  # the hot-water field's runnels
    "paving": lambda: mat("paving", "#7f7c77", 0.9),  # the square's stones, grey in the evening
    "paving_dark": lambda: mat("paving_dark", "#6a6763", 0.9),
    "yuba_bed": lambda: mat("yuba_bed", "#b9c48c", 0.95),  # the green-yellow crust the runnels sit in
    "pool_blue": lambda: mat("pool_blue", "#3fa6d6", 0.1, emit="#1d5a7a"),  # the steaming valley's cobalt pool
    "pool_red": lambda: mat("pool_red", "#c0563a", 0.2, emit="#5a2214"),  # and its rust-red one
    "yunohana": lambda: mat("yunohana", "#ece3b2", 0.95),  # the sulphur bloom that crusts round hot springs
    "sulphur": lambda: mat("sulphur", "#dcc45a", 0.9),
    "shoji_lit": lambda: mat("shoji_lit", "#ffe7b4", 0.6, emit="#e8a24c"),  # paper windows lit from within
    "noren_white": lambda: mat("noren_white", "#f3eee2", 0.9),
    "onsen_mark": lambda: mat("onsen_mark", "#d6382a", 0.7),
    "monkey": lambda: mat("monkey", "#8c6c52", 0.9),
    "monkey_face": lambda: mat("monkey_face", "#e39a8c", 0.7),
    "egg": lambda: mat("egg", "#f2e8d4", 0.6),
    "pingpong": lambda: mat("pingpong", "#2c6b52", 0.6),
    "gold": lambda: mat("gold", "#d9b24a", 0.4),
    "glass_red": lambda: mat("glass_red", "#e0503a", 0.4, emit="#ff5a32"),
})


# ---------------------------------------------------------------- small helpers

STEAM = []  # where hot water steams: (x, z, y, size), handed to the areas at the end (zones[].steam; effects.ts)


def steam_at(x, z, y=None, s=1.0):
    STEAM.append([round(x, 2), round(z, 2), round(height(x, z) if y is None else y, 2), round(s, 2)])


def hand_out_steam():
    """Each wisp of steam goes to the area it lies in (or the nearest), which shows it while you are near."""
    for x, z, y, s in STEAM:
        zn = min(ZONES, key=lambda z_: math.hypot(x - z_["at"][0], z - z_["at"][1]) / z_["r"])
        zn.setdefault("steam", []).append([x, z, y, s])


def disc(name, key, r, t, x, z, y, th, segs=20):
    """A flat round plate standing upright, facing the way a building faces (its front is local +f)."""
    ob = cylinder(name, key, r, t, (x, z, y), segs=segs)
    ob.rotation_euler = (math.pi / 2, 0, th)
    return ob


def ground_slab(name, key, w, d, x, z, th, y=None, t=0.08):
    y = height(x, z) if y is None else y
    return box(name, key, (w, d, t), (x, z, y + t / 2 - 0.02), th)


def pave_area(cx, cz, w, d, th, size=1.0, keep_off=None, keys=("slab", "slab_dark", "slab", "slab")):
    """Stone slabs in rows over a rectangle, skipping water and what `keep_off` refuses."""
    nx, nz = int(w / size), int(d / size)
    for i in range(nx):
        for j in range(nz):
            lx, lf = -w / 2 + (i + 0.5) * size, -d / 2 + (j + 0.5) * size
            if j % 2:
                lx += size * 0.5
                if lx > w / 2:
                    continue
            x, z = local(cx, cz, th, lx, lf)
            if water_dist(x, z) < RIVER_W + 0.6 or pond_dist(x, z) < 0.4:
                continue
            if keep_off and keep_off(x, z):
                continue
            box("slab", keys[(i * 3 + j * 5 + random.randrange(2)) % len(keys)], (size * 0.95, size * 0.9, 0.07),
                (x, z, height(x, z) + 0.0 + random.uniform(0.0, 0.02)), th)


def pave_line(points, half=2.4, every=3, keep_off=None):
    """Slabs across a strip along a line (the road's points)."""
    for i in range(0, len(points), every):
        x0, z0 = points[i]
        hd = heading(points, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        n = int(half / 0.58)
        for j in range(-n, n + 1):
            sx, sz = x0 + nx * j * 0.58 + random.uniform(-0.03, 0.03), z0 + nz * j * 0.58
            if water_dist(sx, sz) < RIVER_W + 0.5 or pond_dist(sx, sz) < 0.3:
                continue
            if keep_off and keep_off(sx, sz):
                continue
            box("slab", "slab" if (i // every + j) % 3 else "slab_dark", (0.56 + random.uniform(-0.04, 0.06), 0.54, 0.06),
                (sx, sz, height(sx, sz) + random.uniform(0.0, 0.025)), -hd)


def pool_shape(cx, cz, rx, rz, rot, key, y, n=24, wob=0.12):
    """A flat pool of water, an uneven oval."""
    bm = bmesh.new()
    seed = random.uniform(0, 6)
    ring = []
    for k in range(n):
        a = k / n * 2 * math.pi
        f = 1 + wob * math.sin(3 * a + seed) + wob * 0.6 * math.sin(5 * a - seed)
        ring.append(bm.verts.new((math.cos(a) * rx * f, math.sin(a) * rz * f, 0)))
    face = bm.faces.new(ring)
    if face.normal.z < 0:
        face.normal_flip()
    return place(to_obj(bm, "onsen_pool", key), cx, cz, y, rot=rot)


def rock_ring(cx, cz, rx, rz, rot, n=None, s=(0.35, 0.6), keys=("stone_dark", "moss_stone", "stone")):
    n = n or int((rx + rz) * 3.2)
    for k in range(n):
        a = k / n * 2 * math.pi + random.uniform(-0.08, 0.08)
        lx, lf = math.cos(a) * (rx + 0.15), math.sin(a) * (rz + 0.15)
        x, z = cx + lx * math.cos(rot) - lf * math.sin(rot), cz + lx * math.sin(rot) + lf * math.cos(rot)
        r = random.uniform(*s)
        blob("bath_rock", random.choice(keys), r, (x, z, height(x, z) + r * 0.25), sub=1,
             scale=(1.2, 1.0, 0.75), smooth=False)


def gas_lamp(x, z, s=1.0):
    """An iron gas lamp on a slim post: the glass lantern at its head lit warm."""
    y = height(x, z)
    cylinder("lamp_base", "black", 0.12 * s, 0.25 * s, (x, z, y), segs=8)
    cylinder("lamp_post", "black", 0.045 * s, 2.3 * s, (x, z, y + 0.2 * s), segs=6)
    box("lamp_glass", "toro_light", (0.26 * s, 0.26 * s, 0.34 * s), (x, z, y + 2.6 * s))
    cylinder("lamp_cap", "black", 0.21 * s, 0.14 * s, (x, z, y + 2.77 * s), segs=4, r2=0.03, smooth=False)
    box("lamp_frame", "black", (0.3 * s, 0.3 * s, 0.04 * s), (x, z, y + 2.43 * s))


def big_chochin(x, z, y, s=1.0, key="chochin"):
    """A tall paper lantern (an inn's name on it), hung by a door."""
    blob("big_chochin", key, 0.22 * s, (x, z, y), scale=(1, 1, 1.6))
    cylinder("chochin_cap", "black", 0.13 * s, 0.07 * s, (x, z, y + 0.33 * s), segs=10)
    cylinder("chochin_cap", "black", 0.13 * s, 0.07 * s, (x, z, y - 0.4 * s), segs=10)


def onsen_sign(x, z, y, th, s=1.0):
    """The hot-spring mark (♨) on a white board: a red bowl with three wavy wisps of steam rising."""
    box("sign_board", "noren_white", (0.9 * s, 0.05, 0.9 * s), (x, z, y), th, bevel=0.02)
    box("sign_frame", "wood_dark", (1.0 * s, 0.04, 0.08 * s), (x, z, y + 0.47 * s), th)
    box("sign_frame", "wood_dark", (1.0 * s, 0.04, 0.08 * s), (x, z, y - 0.47 * s), th)
    fx, fz = local(x, z, th, 0, 0.035)
    disc("mark_bowl", "onsen_mark", 0.24 * s, 0.02, fx, fz, y - 0.18 * s, th)
    disc("mark_bowl_in", "noren_white", 0.15 * s, 0.025, *local(fx, fz, th, 0, 0.005), y - 0.14 * s, th)
    for k in (-1, 0, 1):
        for j in range(3):  # each wisp a little zig-zag
            px, pz = local(fx, fz, th, k * 0.16 * s + (0.03 if j % 2 else -0.03) * s, 0.01)
            box("mark_wisp", "onsen_mark", (0.05 * s, 0.02, 0.13 * s), (px, pz, y + (0.06 + j * 0.11) * s), th,
                tilt=0)


def karahafu(x, z, y, th, w, d, h, key="tile"):
    """A cusped gable (karahafu): seen from the front its roof swells in a bell-shaped wave, rising in the
    middle and sweeping out to upturned eaves; it runs back `d` from the front."""
    n = 14
    prof = lambda u: h * (0.5 + 0.5 * math.cos(math.pi * u)) - 0.12 * h * u * u  # the bell, eaves turned up a little
    for k in range(n):
        u0, u1 = -1 + 2 * k / n, -1 + 2 * (k + 1) / n
        y0, y1 = prof(u0), prof(u1)
        um = (u0 + u1) / 2
        seg = math.hypot(w / n, y1 - y0)
        ang = math.atan2(y1 - y0, w / n)
        px, pz = local(x, z, th, um * w / 2, 0)
        ob = box("karahafu", key, (seg * 1.04, d, 0.1), (px, pz, y + (y0 + y1) / 2), th)
        ob.rotation_euler = (0, -ang, th)
        # the gable's face below the roof: a board down to the beam
        fx, fz = local(x, z, th, um * w / 2, d / 2 - 0.05)
        gh = (y0 + y1) / 2
        if gh > 0.06:
            box("karahafu_face", "plaster", (w / n * 1.02, 0.06, gh), (fx, fz, y + gh / 2 - 0.02), th)
    # the curved bargeboard and a gilded ornament where it peaks
    for k in range(n + 1):
        u = -1 + 2 * k / n
        fx, fz = local(x, z, th, u * w / 2, d / 2 + 0.03)
        box("karahafu_barge", "wood_dark", (w / n * 1.1, 0.08, 0.12), (fx, fz, y + prof(u) + 0.02), th)
    fx, fz = local(x, z, th, 0, d / 2 + 0.08)
    box("gegyo", "gold", (0.36, 0.05, 0.26), (fx, fz, y + h * 0.72), th, bevel=0.02)
    box("karahafu_beam", "timber", (w * 0.95, 0.16, 0.18), (*local(x, z, th, 0, d / 2 - 0.08), y - 0.05), th)


def balcony(x, z, y, th, w, out=0.55):
    """A floor's veranda along the front, with a red lacquered railing."""
    fx, fz = local(x, z, th, 0, out / 2)
    box("balcony_floor", "wood", (w, out, 0.08), (fx, fz, y), th)
    rx, rz = local(x, z, th, 0, out - 0.03)
    box("railing_top", "torii", (w, 0.06, 0.06), (rx, rz, y + 0.55), th)
    box("railing_mid", "torii", (w, 0.04, 0.04), (rx, rz, y + 0.3), th)
    n = max(2, int(w / 0.45))
    for k in range(n + 1):
        px, pz = local(rx, rz, th, -w / 2 + k * w / n, 0)
        box("railing_post", "torii", (0.05, 0.05, 0.56), (px, pz, y + 0.28), th)


def ryokan(x, z, th, w=5.0, d=4.0, floors=3, gable=False, noren="indigo", sign=True, roof="tile"):
    """A wooden inn of one to four floors: a latticed ground floor with its noren and lanterns, paper windows
    glowing on every floor above, red-railed balconies, tiled eaves between the floors and a tiled roof (its
    gable to the street, or hipped)."""
    # Keep the low riverside wing below the view down the steps.
    if -3 < x < 6 and 14 < z < 25:
        floors = 1
        d = 3.0
        z += 1.2

    y = height(x, z)
    box("plinth", "stone_dark", (w + 0.2, d + 0.2, 0.3), (x, z, y + 0.05), th)
    g = 1.5
    box("inn_ground", "timber", (w, d, g), (x, z, y + 0.2 + g / 2), th, bevel=0.02)
    n = int((w - 0.4) / 0.14)
    for k in range(n + 1):  # the lattice (koshi) across the front, the door in the middle
        lx = -w / 2 + 0.2 + k * (w - 0.4) / n
        if abs(lx) < 0.65:
            continue
        box("koshi", "lattice", (0.045, 0.05, 1.1), (*local(x, z, th, lx, d / 2 + 0.03), y + 0.3 + 0.55), th)
    for lx in (-w / 2 + 0.9, w / 2 - 0.9):  # lit paper behind the lattice
        box("inn_glow", "shoji_lit", (1.2, 0.03, 0.9), (*local(x, z, th, lx, d / 2 + 0.005), y + 0.85), th)
    box("inn_door", "shoji_lit", (1.1, 0.04, 1.2), (*local(x, z, th, 0, d / 2 + 0.01), y + 0.8), th)
    nk = noren
    for k in (-1, 0, 1):
        box("noren", nk, (0.34, 0.03, 0.62), (*local(x, z, th, k * 0.36, d / 2 + 0.09), y + 1.38), th)
    for k in (-1, 1):
        big_chochin(*local(x, z, th, k * 0.95, d / 2 + 0.35), y + 1.45, 1.0)
    top = y + 0.2 + g
    box("hisashi", roof, (w + 0.4, 0.85, 0.08), (*local(x, z, th, 0, d / 2 + 0.3), top + 0.05), th, tilt=0.38)
    fw, fd = w, d
    for f in range(1, floors):
        fh = 1.32
        box("inn_floor", "plaster" if f % 2 == 0 else "timber", (fw, fd, fh), (x, z, top + fh / 2), th, bevel=0.02)
        # paper windows all along the front and both sides, lit
        box("inn_shoji", "shoji_lit", (fw - 0.5, 0.03, 0.78), (*local(x, z, th, 0, fd / 2 + 0.01), top + 0.62), th)
        for s_ in (-1, 1):
            sx, sz = local(x, z, th, s_ * (fw / 2 + 0.01), 0)
            box("inn_shoji", "shoji_lit", (0.03, fd - 0.6, 0.7), (sx, sz, top + 0.62), th)
        nb = max(2, int((fw - 0.5) / 0.9))
        for k in range(nb + 1):  # the window frames
            box("inn_mullion", "timber", (0.06, 0.05, 0.82), (*local(x, z, th, -(fw - 0.5) / 2 + k * (fw - 0.5) / nb, fd / 2 + 0.03), top + 0.62), th)
        balcony(*local(x, z, th, 0, fd / 2), top + 0.05, th, fw - 0.2)
        if f < floors - 1:
            box("hisashi", roof, (fw + 0.45, 0.7, 0.08), (*local(x, z, th, 0, fd / 2 + 0.75), top + fh + 0.02), th, tilt=0.38)
            for s_ in (-1, 1):
                box("hisashi_side", roof, (0.6, fd + 0.3, 0.08), (*local(x, z, th, s_ * (fw / 2 + 0.25), 0), top + fh + 0.02), th)
        top += fh
    if gable:  # the gable to the street, Ginzan-style, with a tall plastered triangle
        gable_roof("roof", roof, fd, fw, 1.5, (x, z, top), th + math.pi / 2, overhang=0.45)
        box("ridge", "tile_ridge", (0.16, fd + 0.9, 0.12), (x, z, top + 1.52), th)
    else:
        hip_roof("roof", roof, fw, fd, 1.2, (x, z, top), th, overhang=0.45)
        box("ridge", "tile_ridge", (max(0.3, fw + 0.9 - (fd + 0.9) * 0.9) + 0.2, 0.15, 0.12), (x, z, top + 1.2), th)
    if sign:  # the inn's name board high on the front
        box("inn_sign", "kanban", (1.5, 0.07, 0.42), (*local(x, z, th, 0, fd / 2 + 0.6), top - 0.25), th, bevel=0.02)
    return top


def red_bridge(x, z, rot, span=4.2, width=1.7, lift=0.55, walk=True):
    """An arched bridge with a red lacquered railing and capped posts (like the road's own bridges, so that the
    kappa's walk over it matches when `walk`)."""
    n = 11
    for k in range(n):
        f = k / (n - 1)
        off = (f - 0.5) * span
        ly = math.sin(f * math.pi) * lift
        px, pz = x + math.cos(rot) * off, z + math.sin(rot) * off
        box("plank", "wood", (span / n * 1.15, width, 0.12), (px, pz, 0.05 + ly), -rot, bevel=0.02)
    for side in (-1, 1):
        for k in range(7):
            f = k / 6
            off = (f - 0.5) * (span - 0.2)
            ly = math.sin(f * math.pi) * lift
            px = x + math.cos(rot) * off - math.sin(rot) * side * (width / 2)
            pz = z + math.sin(rot) * off + math.cos(rot) * side * (width / 2)
            cylinder("rail_post", "torii", 0.055, 0.75, (px, pz, ly), segs=6, smooth=False)
            if k in (0, 6):
                blob("giboshi", "gold", 0.08, (px, pz, ly + 0.8), sub=1, scale=(1, 1, 1.4))
            if k < 6:
                f2 = (k + 0.5) / 6
                off2 = (f2 - 0.5) * (span - 0.2)
                ly2 = math.sin(f2 * math.pi) * lift
                qx = x + math.cos(rot) * off2 - math.sin(rot) * side * (width / 2)
                qz = z + math.sin(rot) * off2 + math.cos(rot) * side * (width / 2)
                rl = (span - 0.2) / 6 * 1.08
                ob = box("rail_top", "torii", (rl, 0.07, 0.07), (qx, qz, ly2 + 0.68), -rot)
                ob.rotation_euler = (0, -math.atan2((math.sin((k + 1) / 6 * math.pi) - math.sin(k / 6 * math.pi)) * lift, (span - 0.2) / 6), -rot)
    if walk:
        BRIDGE.append((x, z))
    OCC.append((x, z, span / 2 + 0.4))


# ---------------------------------------------------------------- the town's own buildings and things

def bathhouse(x, z, th):
    """The grand public bathhouse, the town's heart: three storeys of dark timber and glowing paper under tier
    on tier of tiled roofs, a curved gable (karahafu) over the door and another over the floor above, a little
    tower of red glass on top with a heron, the ♨ sign and big lanterns."""
    y = height(x, z)
    W, Dp = 13.0, 9.0
    box("bath_plinth", "stone", (W + 0.8, Dp + 0.8, 0.45), (x, z, y + 0.1), th, bevel=0.03)
    for k in range(4):  # steps up to the door
        box("bath_step", "stone_dark", (4.6, 0.4, 0.14), (*local(x, z, th, 0, Dp / 2 + 3.2 + k * 0.38), y + 0.33 - k * 0.1), th)
    b = y + 0.32
    # the ground floor
    h1 = 2.2
    box("bath_floor1", "timber", (W, Dp, h1), (x, z, b + h1 / 2), th, bevel=0.03)
    for s_ in (-1, 1):  # lit paper panels along the front and sides
        box("bath_glow", "shoji_lit", (4.0, 0.03, 1.2), (*local(x, z, th, s_ * 4.1, Dp / 2 + 0.01), b + 1.05), th)
        box("bath_glow", "shoji_lit", (0.03, Dp - 1.2, 1.2), (*local(x, z, th, s_ * (W / 2 + 0.01), 0), b + 1.05), th)
    for k in range(9):
        lx = -W / 2 + 0.2 + k * (W - 0.4) / 8
        box("bath_post", "wood_dark", (0.18, 0.18, h1), (*local(x, z, th, lx, Dp / 2 + 0.05), b + h1 / 2), th)
    # the porch: posts, the noren with its mark, the curved gable
    px, pz = local(x, z, th, 0, Dp / 2 + 1.5)
    for lx in (-2.0, 2.0):
        for lf in (-1.3, 1.3):
            cylinder("porch_post", "wood_dark", 0.12, 2.6, (*local(px, pz, th, lx, lf), b), segs=8, smooth=False)
    box("porch_floor", "wood", (4.4, 3.0, 0.12), (px, pz, b + 0.02), th)
    box("bath_door", "shoji_lit", (2.4, 0.05, 1.6), (*local(x, z, th, 0, Dp / 2 + 0.02), b + 0.85), th)
    for k in range(4):
        box("bath_noren", "indigo", (0.55, 0.03, 0.95), (*local(x, z, th, -0.87 + k * 0.58, Dp / 2 + 0.12), b + 1.62), th)
    for k in (-1, 1):  # the noren's white hot-spring marks
        disc("noren_mark", "noren_white", 0.15, 0.02, *local(x, z, th, k * 0.6, Dp / 2 + 0.14), b + 1.45, th)
    karahafu(px, pz, b + 2.62, th, 5.2, 3.4, 1.15)
    onsen_sign(*local(px, pz, th, 0, 1.78), b + 3.15, th, 1.1)
    for k in (-1, 1):
        big_chochin(*local(px, pz, th, k * 2.5, 1.5), b + 2.0, 1.7)
    hip_roof("bath_roof1", "tile", W, Dp, 1.0, (x, z, b + h1), th, overhang=0.75)
    # the second floor: a balcony with a red railing all along the front
    b2 = b + h1 + 0.55
    W2, D2 = W - 2.4, Dp - 2.0
    h2 = 1.85
    box("bath_floor2", "plaster", (W2, D2, h2), (x, z, b2 + h2 / 2), th, bevel=0.03)
    box("bath_shoji2", "shoji_lit", (W2 - 0.6, 0.03, 1.0), (*local(x, z, th, 0, D2 / 2 + 0.01), b2 + 0.9), th)
    for s_ in (-1, 1):
        box("bath_shoji2", "shoji_lit", (0.03, D2 - 0.8, 1.0), (*local(x, z, th, s_ * (W2 / 2 + 0.01), 0), b2 + 0.9), th)
    for k in range(10):
        box("bath_post", "wood_dark", (0.14, 0.14, h2), (*local(x, z, th, -W2 / 2 + 0.1 + k * (W2 - 0.2) / 9, D2 / 2 + 0.04), b2 + h2 / 2), th)
    balcony(*local(x, z, th, 0, D2 / 2), b2 + 0.02, th, W2 - 0.1, out=0.75)
    karahafu(*local(x, z, th, 0, D2 / 2 + 0.6), b2 + h2 + 0.05, th, 4.0, 1.8, 0.85)
    hip_roof("bath_roof2", "tile", W2, D2, 0.9, (x, z, b2 + h2), th, overhang=0.6)
    # the third floor and its roof
    b3 = b2 + h2 + 0.5
    W3, D3 = W2 - 3.0, D2 - 2.0
    h3 = 1.5
    box("bath_floor3", "timber", (W3, D3, h3), (x, z, b3 + h3 / 2), th, bevel=0.03)
    box("bath_shoji3", "shoji_lit", (W3 - 0.4, 0.03, 0.85), (*local(x, z, th, 0, D3 / 2 + 0.01), b3 + 0.75), th)
    for s_ in (-1, 1):
        box("bath_shoji3", "shoji_lit", (0.03, D3 - 0.6, 0.85), (*local(x, z, th, s_ * (W3 / 2 + 0.01), 0), b3 + 0.75), th)
    hip_roof("bath_roof3", "tile", W3, D3, 1.4, (x, z, b3 + h3), th, overhang=0.6)
    for s_ in (-1, 1):  # gables on the roof's ends (irimoya)
        gx, gz = local(x, z, th, s_ * (W3 / 2 - 0.5), 0)
        gable_roof("bath_gable", "tile", 1.0, D3 - 0.4, 0.9, (gx, gz, b3 + h3 + 0.4), th, overhang=0.1)
    # the little tower of red glass on top, and the white heron
    b4 = b3 + h3 + 1.2
    box("tower", "glass_red", (1.5, 1.5, 1.1), (x, z, b4 + 0.55), th)
    for cx in (-1, 1):
        for cf in (-1, 1):
            box("tower_post", "timber", (0.12, 0.12, 1.15), (*local(x, z, th, cx * 0.72, cf * 0.72), b4 + 0.57), th)
    hip_roof("tower_roof", "tile", 1.5, 1.5, 0.9, (x, z, b4 + 1.1), th, overhang=0.35)
    blob("heron_body", "heron", 0.17, (x, z, b4 + 2.12), sub=1, scale=(1.6, 0.8, 0.9))
    blob("heron_neck", "heron", 0.06, (*local(x, z, th, 0.18, 0), b4 + 2.35), sub=1, scale=(1, 1, 2.6))
    blob("heron_head", "heron", 0.07, (*local(x, z, th, 0.24, 0), b4 + 2.55), sub=1)
    box("heron_beak", "beak", (0.14, 0.03, 0.03), (*local(x, z, th, 0.36, 0), b4 + 2.55), th)
    # big lanterns at the corners, and banners
    for s_ in (-1, 1):
        for lf in (-1, 1):
            cx_, cz_ = local(x, z, th, s_ * (W / 2 + 0.55), lf * (Dp / 2 - 0.3))
            big_chochin(cx_, cz_, b + 1.6, 1.3)


def yubatake(cx, cz, th, w=14.0, d=6.0):
    """The hot-water field: the spring's water led down long wooden runnels side by side to cool, milky and
    steaming, sulphur crusting their sides, a stone curb and a wooden fence round it, a header box where the
    water comes in and a little fall where it pours out into a pool."""
    y = height(cx, cz)
    box("yuba_curb", "stone", (w + 1.2, d + 1.2, 0.35), (cx, cz, y + 0.1), th, bevel=0.03)
    box("yuba_bed", "yuba_bed", (w + 0.3, d + 0.3, 0.1), (cx, cz, y + 0.3), th)
    n = 7
    for k in range(n):
        lf = -d / 2 + 0.45 + k * (d - 0.9) / (n - 1)
        rx, rz = local(cx, cz, th, 0, lf)
        box("runnel_side", "wood_dark", (w, 0.1, 0.28), (*local(rx, rz, th, 0, 0.3), y + 0.48), th)
        box("runnel_side", "wood_dark", (w, 0.1, 0.28), (*local(rx, rz, th, 0, -0.3), y + 0.48), th)
        box("runnel_water", "onsen_milky", (w, 0.56, 0.04), (rx, rz, y + 0.56), th)
        for j in range(2):
            steam_at(*local(rx, rz, th, -w / 2 + w * (j + 0.5 + 0.5 * (k % 2)) / 3 + random.uniform(-1, 1), 0), y + 0.6, 1.0)
        for j in range(4):  # crust along the sides
            sx, sz = local(rx, rz, th, -w / 2 + 1 + j * (w - 2) / 3 + random.uniform(-0.5, 0.5), random.choice((0.36, -0.36)))
            blob("yuba_crust", "sulphur", random.uniform(0.1, 0.18), (sx, sz, y + 0.5), sub=1, scale=(2.2, 0.8, 0.5))
    hx, hz = local(cx, cz, th, -w / 2 - 0.6, 0)  # the header box
    box("yuba_header", "wood_dark", (1.2, d + 0.4, 1.0), (hx, hz, y + 0.75), th)
    box("yuba_header_water", "onsen_milky", (1.0, d + 0.1, 0.04), (hx, hz, y + 1.27), th)
    ex, ez = local(cx, cz, th, w / 2 + 0.5, 0)  # the fall at the end, into the pool
    box("yuba_fall", "onsen_milky", (0.3, d - 0.4, 0.7), (ex, ez, y + 0.25), th)
    for k in range(6):
        blob("yuba_foam", "foam", random.uniform(0.18, 0.3), (*local(ex, ez, th, 0.5, -d / 2 + 0.6 + k * (d - 1.2) / 5), y - 0.05), sub=1, scale=(1.3, 1.3, 0.5))
    px, pz = local(cx, cz, th, w / 2 + 2.6, 0)
    pool_shape(px, pz, 2.2, d / 2 - 0.2, -th, "onsen_water", y - 0.06)
    steam_at(px, pz, y, 1.3)
    steam_at(hx, hz, y + 1.3, 0.9)
    rock_ring(px, pz, 2.2, d / 2 - 0.2, -th, s=(0.3, 0.5))
    # the wooden fence round it, with lanterns at the corners
    for s_ in (-1, 1):
        a, b_ = local(cx, cz, th, -w / 2 - 1.2, s_ * (d / 2 + 0.9)), local(cx, cz, th, w / 2 + 0.9, s_ * (d / 2 + 0.9))
        fence(a, b_, post=1.0, key="wood_dark")
    for s_ in (-1, 1):
        for lf in (-1, 1):
            toro(*local(cx, cz, th, s_ * (w / 2 + 1.6), lf * (d / 2 + 1.5)), 1.1)
    OCC.append((cx, cz, max(w, d) / 2 + 1.5))
    OCC.append((px, pz, 3.0))


def rotenburo(cx, cz, rx, rz, rot, screen=True, roof=True):
    """An open-air rock bath: steaming turquoise water ringed with boulders, a bamboo screen behind, a little
    thatched roof over one end, a stack of wooden pails and a lantern."""
    y = height(cx, cz)
    pool_shape(cx, cz, rx, rz, rot, "onsen_water", y + 0.04)
    rock_ring(cx, cz, rx, rz, rot)
    for k in range(1 + int(rx * rz / 3)):
        a = random.uniform(0, 2 * math.pi)
        steam_at(cx + math.cos(a) * rx * 0.5, cz + math.sin(a) * rz * 0.5, y + 0.05, 1.0)
    back = lambda lx, lf: (cx + lx * math.cos(rot) - lf * math.sin(rot), cz + lx * math.sin(rot) + lf * math.cos(rot))
    if screen:
        a, b_ = back(-rx - 0.6, -rz - 0.9), back(rx + 0.6, -rz - 0.9)
        n = int(math.hypot(b_[0] - a[0], b_[1] - a[1]) / 0.09)
        for k in range(n + 1):  # a close fence of bamboo poles
            x, z = a[0] + (b_[0] - a[0]) * k / n, a[1] + (b_[1] - a[1]) * k / n
            cylinder("bamboo_screen", "bamboo", 0.045, random.uniform(1.6, 1.75), (x, z, height(x, z)), segs=5, smooth=False)
        for hh in (0.5, 1.3):
            ob = box("screen_tie", "rope", (math.hypot(b_[0] - a[0], b_[1] - a[1]), 0.06, 0.06),
                     ((a[0] + b_[0]) / 2, (a[1] + b_[1]) / 2, height(*a) + hh), -math.atan2(b_[1] - a[1], b_[0] - a[0]))
    if roof:
        rx_, rz_ = back(rx * 0.55, -rz * 0.2)
        for lx in (-0.9, 0.9):
            for lf in (-0.8, 0.8):
                px, pz = back(rx * 0.55 + lx, -rz * 0.2 + lf)
                cylinder("bath_roof_post", "timber", 0.06, 2.0, (px, pz, height(px, pz)), segs=6, smooth=False)
        gable_roof("bath_hut_roof", "thatch", 2.2, 2.0, 0.8, (rx_, rz_, y + 2.0), -rot, overhang=0.35)
    for k in range(3):  # pails
        px, pz = back(-rx - 0.4, rz * 0.5 + k * 0.32)
        cylinder("oke", "wood", 0.15, 0.2, (px, pz, height(px, pz) + 0.05 + (0.22 if k == 2 else 0)), segs=10)
    lx, lz = back(-rx - 0.6, -rz * 0.3)
    toro(lx, lz, 0.9)
    OCC.append((cx, cz, max(rx, rz) + 1.0))


def ashiyu(x, z, th, w=4.6):
    """A footbath under a little roof: a long stone trough of hot water, wooden benches along both sides."""
    y = height(x, z)
    box("ashiyu_trough", "stone", (w, 1.3, 0.42), (x, z, y + 0.18), th, bevel=0.03)
    box("ashiyu_water", "onsen_water", (w - 0.3, 1.0, 0.04), (x, z, y + 0.38), th)
    steam_at(*local(x, z, th, -w / 4, 0), y + 0.4, 0.6)
    steam_at(*local(x, z, th, w / 4, 0), y + 0.4, 0.6)
    for s_ in (-1, 1):
        box("ashiyu_bench", "wood", (w, 0.42, 0.1), (*local(x, z, th, 0, s_ * 0.95), y + 0.45), th)
        box("ashiyu_bench_leg", "timber", (w - 0.2, 0.3, 0.4), (*local(x, z, th, 0, s_ * 0.95), y + 0.2), th)
    for lx in (-w / 2, w / 2):
        for lf in (-1.3, 1.3):
            cylinder("ashiyu_post", "timber", 0.08, 2.3, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    gable_roof("ashiyu_roof", "tile", w, 2.6, 0.75, (x, z, y + 2.3), th, overhang=0.45)
    box("ashiyu_ridge", "tile_ridge", (w + 1.0, 0.14, 0.1), (x, z, y + 3.06), th)
    box("ashiyu_sign", "kanban", (1.2, 0.05, 0.34), (*local(x, z, th, 0, 1.45), y + 2.1), th)
    blob("ashiyu_spout", "stone_dark", 0.28, (*local(x, z, th, -w / 2 + 0.2, 0), y + 0.55), sub=1)


def rules_board(x, z, th, w=2.6):
    """The bath rules: a big board under a little roof, rows of writing each with a picture, a red ring and bar
    over the things you must not do."""
    y = height(x, z)
    for lx in (-w / 2 + 0.1, w / 2 - 0.1):
        cylinder("board_post", "timber", 0.08, 2.7, (*local(x, z, th, lx, 0), y), segs=6, smooth=False)
    box("board", "noren_white", (w, 0.08, 1.5), (x, z, y + 1.8), th, bevel=0.02)
    for hh in (2.56, 1.03):
        box("board_frame", "wood_dark", (w + 0.12, 0.1, 0.1), (x, z, y + hh), th)
    gable_roof("board_roof", "tile", w + 0.1, 0.4, 0.3, (x, z, y + 2.62), th, overhang=0.2)
    fx, fz = local(x, z, th, 0, 0.05)
    for row in range(4):
        ry = y + 2.3 - row * 0.34
        ix, iz = local(fx, fz, th, -w / 2 + 0.35, 0)
        disc("rule_icon", "onsen_mark", 0.13, 0.02, ix, iz, ry, th)
        disc("rule_icon_in", "noren_white", 0.095, 0.025, *local(ix, iz, th, 0, 0.003), ry, th)
        ob = box("rule_bar", "onsen_mark", (0.22, 0.03, 0.035), (*local(ix, iz, th, 0, 0.006), ry), th)
        ob.rotation_euler = (0, -0.75, th)
        box("rule_text", "black", (w * 0.62, 0.02, 0.045), (*local(fx, fz, th, 0.25, 0), ry + 0.04), th)
        box("rule_text", "black", (w * 0.45, 0.02, 0.035), (*local(fx, fz, th, 0.16, 0), ry - 0.06), th)
    box("rule_title", "onsen_mark", (w * 0.5, 0.025, 0.1), (*local(fx, fz, th, 0, 0), y + 2.48), th)


def medicine_shop(x, z, th):
    """The inn doctor's: a town house with a white noren, a big signboard on the roof and, by the door, the
    old sign of the medicine sellers, a great gilded gourd."""
    machiya(x, z, th, w=3.0, d=2.4, shop=False)
    y = height(x, z)
    for k in (-1, 0, 1):
        box("noren", "noren_white", (0.3, 0.02, 0.55), (*local(x, z, th, k * 0.32, 1.27), y + 1.05), th)
    disc("cross", "awning_green", 0.16, 0.02, *local(x, z, th, 0, 1.3), y + 1.62, th)
    box("roof_sign", "kanban", (1.8, 0.08, 0.6), (*local(x, z, th, 0, 0.2), y + 3.4), th, bevel=0.02)
    for k in (-0.5, 0.5):
        cylinder("roof_sign_post", "timber", 0.04, 0.4, (*local(x, z, th, k, 0.2), y + 2.9), segs=5)
    gx, gz = local(x, z, th, 1.75, 1.5)
    cylinder("gourd_post", "timber", 0.05, 2.2, (gx, gz, y), segs=6, smooth=False)
    blob("gourd", "gold", 0.26, (gx, gz, y + 1.6), sub=2)
    blob("gourd", "gold", 0.18, (gx, gz, y + 1.98), sub=2)
    cylinder("gourd_cord", "kohaku_red", 0.03, 0.12, (gx, gz, y + 2.12), segs=6)
    box("doctor_bench", "wood", (1.2, 0.4, 0.42), (*local(x, z, th, -1.9, 1.6), y + 0.21), th)


def game_room(x, z, th):
    """The game room: an open-fronted shooting gallery under a red-and-white striped awning, tiers of prizes
    on the shelves at the back, corks and toy guns on the counter; a table-tennis table under the eaves next
    door and paper lanterns strung along the front."""
    y = height(x, z)
    w, d = 4.4, 2.6
    box("game_floor", "wood", (w, d, 0.2), (x, z, y + 0.1), th)
    box("game_back", "board_fence", (w, 0.12, 2.3), (*local(x, z, th, 0, -d / 2), y + 1.3), th)
    for s_ in (-1, 1):
        box("game_side", "board_fence", (0.12, d, 2.3), (*local(x, z, th, s_ * w / 2, 0), y + 1.3), th)
    gable_roof("game_roof", "tile", w, d, 0.8, (x, z, y + 2.45), th, overhang=0.35)
    for k in range(3):  # the prize shelves
        sy = y + 0.85 + k * 0.45
        box("prize_shelf", "torii", (w - 0.4, 0.45, 0.06), (*local(x, z, th, 0, -d / 2 + 0.35), sy), th)
        for j in range(8):
            key = ("fruit_red", "awning_blue", "flower_yellow", "awning_green", "hydrangea_pink", "kasa_white", "fruit_orange", "iris")[(j + k * 3) % 8]
            px, pz = local(x, z, th, -w / 2 + 0.45 + j * (w - 0.9) / 7, -d / 2 + 0.35)
            if (j + k) % 3 == 0:
                blob("prize", key, 0.1, (px, pz, sy + 0.12), sub=1, scale=(1, 1, 1.3))
            else:
                box("prize", key, (0.16, 0.14, 0.2 - 0.04 * ((j + k) % 2)), (px, pz, sy + 0.13), th)
    box("game_counter", "wood_dark", (w - 0.2, 0.5, 0.9), (*local(x, z, th, 0, d / 2 - 0.3), y + 0.55), th)
    for k in range(3):
        rod("toy_gun", "wood_dark", 0.03, 0.8, (*local(x, z, th, -1.2 + k * 1.1, d / 2 - 0.3), y + 1.05), th + math.pi / 2, 0.05)
    for k in range(8):  # the striped awning
        ax_, az_ = local(x, z, th, -w / 2 + 0.28 + k * (w - 0.56) / 7, d / 2 + 0.45)
        box("awning", "kohaku_red" if k % 2 == 0 else "noren_white", ((w - 0.56) / 7 + 0.02, 1.0, 0.04), (ax_, az_, y + 2.15), th, tilt=0.45)
    lantern_line(local(x, z, th, -w / 2 - 0.3, d / 2 + 1.1), local(x, z, th, w / 2 + 0.3, d / 2 + 1.1), n=6, h=2.6)
    # the table-tennis table under its own roof beside it
    tx, tz = local(x, z, th, w / 2 + 2.6, 0.3)
    for lx in (-1.6, 1.6):
        for lf in (-1.2, 1.2):
            cylinder("pp_post", "timber", 0.06, 2.2, (*local(tx, tz, th, lx, lf), y), segs=6, smooth=False)
    gable_roof("pp_roof", "tile", 3.2, 2.4, 0.6, (tx, tz, y + 2.2), th, overhang=0.3)
    box("pp_table", "pingpong", (1.9, 1.05, 0.06), (tx, tz, y + 0.76), th)
    box("pp_line", "noren_white", (1.9, 0.03, 0.065), (tx, tz, y + 0.762), th)
    box("pp_net", "noren_white", (0.03, 1.1, 0.16), (tx, tz, y + 0.86), th)
    box("pp_legs", "black", (1.6, 0.8, 0.72), (tx, tz, y + 0.37), th)
    OCC.append((x, z, 2.8))
    OCC.append((tx, tz, 2.0))


def egg_steamer(x, z, th):
    """Hot-spring eggs: a stone basin of water at the boil, baskets of eggs hung in it on a pole, a sign."""
    y = height(x, z)
    box("egg_basin", "stone", (1.8, 1.2, 0.5), (x, z, y + 0.22), th, bevel=0.04)
    box("egg_water", "onsen_milky", (1.55, 0.95, 0.04), (x, z, y + 0.46), th)
    steam_at(x, z, y + 0.5, 0.8)
    for lx in (-0.9, 0.9):
        cylinder("egg_post", "timber", 0.05, 1.3, (*local(x, z, th, lx, 0), y), segs=5, smooth=False)
    box("egg_pole", "bamboo", (2.0, 0.06, 0.06), (x, z, y + 1.25), th)
    for k in range(3):
        bx, bz = local(x, z, th, -0.5 + k * 0.5, 0)
        cylinder("egg_basket", "straw", 0.18, 0.22, (bx, bz, y + 0.42), segs=10)
        for j in range(4):
            blob("egg", "egg", 0.05, (bx + random.uniform(-0.08, 0.08), bz + random.uniform(-0.08, 0.08), y + 0.66), sub=1, scale=(1, 1, 1.3))
        cylinder("egg_cord", "rope", 0.01, 0.6, (bx, bz, y + 0.64), segs=4, smooth=False)
    box("egg_sign", "kanban", (0.5, 0.04, 0.8), (*local(x, z, th, 1.3, 0.3), y + 0.8), th)


def manju_stall(x, z, th):
    """A shop of hot-spring buns: a town house with steamers stacked on a stove out front."""
    machiya(x, z, th, w=2.6, d=2.2, shop=True)
    y = height(x, z)
    sx, sz = local(x, z, th, 0.6, 1.7)
    box("stove", "stone_dark", (0.8, 0.6, 0.6), (sx, sz, y + 0.3), th)
    for k in range(4):
        cylinder("seiro", "wood", 0.3, 0.16, (sx, sz, y + 0.6 + k * 0.17), segs=14)
    cylinder("seiro_lid", "wood_dark", 0.31, 0.05, (sx, sz, y + 1.28), segs=14)
    steam_at(sx, sz, y + 1.3, 0.5)
    box("manju_tray", "wood", (0.8, 0.5, 0.06), (*local(x, z, th, -0.6, 1.6), y + 0.7), th)
    for k in range(6):
        blob("manju", "tanuki_belly", 0.07, (*local(x, z, th, -0.85 + (k % 3) * 0.25, 1.5 + (k // 3) * 0.2), y + 0.77), sub=1, scale=(1, 1, 0.7))


def welcome_gate(x, z, th, w=4.4):
    """The welcome gate at the landing: two timber posts, a tiled beam with the town's name on a board and a
    row of lanterns under it."""
    y = height(x, z)
    for s_ in (-1, 1):
        px, pz = local(x, z, th, s_ * w / 2, 0)
        box("gate_post", "timber", (0.3, 0.3, 3.4), (px, pz, y + 1.7), th)
        box("gate_foot", "stone_dark", (0.5, 0.5, 0.3), (px, pz, y + 0.12), th)
    box("gate_beam", "timber", (w + 0.9, 0.36, 0.3), (x, z, y + 3.25), th)
    gable_roof("gate_roof", "tile", w + 0.9, 0.8, 0.45, (x, z, y + 3.4), th, overhang=0.25)
    box("gate_board", "kanban", (2.2, 0.08, 0.55), (*local(x, z, th, 0, 0.2), y + 2.78), th, bevel=0.02)
    onsen_sign(*local(x, z, th, -1.6, 0.22), y + 2.78, th, 0.55)
    onsen_sign(*local(x, z, th, 1.6, 0.22), y + 2.78, th, 0.55)
    for k in range(5):
        chochin_red(*local(x, z, th, -w / 2 + 0.6 + k * (w - 1.2) / 4, 0.25), y + 2.25, 1.2)
    OCC.append((x, z, 0.5))


def steam_vent(x, z, s=1.0):
    """A vent in the steaming valley: a mound of sulphur crust round a hole, stones about it."""
    y = height(x, z)
    blob("vent_mound", "yunohana", 0.7 * s, (x, z, y - 0.15), sub=2, scale=(1.3, 1.2, 0.5))
    blob("vent_sulphur", "sulphur", 0.36 * s, (x + 0.15, z - 0.1, y + 0.12), sub=1, scale=(1.4, 1.1, 0.5))
    cylinder("vent_hole", "black", 0.16 * s, 0.05, (x, z, y + 0.18 * s), segs=8)
    steam_at(x, z, y + 0.2, 1.2 * s)
    for k in range(4):
        a = random.uniform(0, 2 * math.pi)
        r = random.uniform(0.15, 0.3) * s
        blob("vent_stone", "stone_dark", r, (x + math.cos(a) * 0.9 * s, z + math.sin(a) * 0.9 * s, y + r * 0.2), sub=1, smooth=False)


def monkey(x, z, th, y=None, s=1.0):
    """A snow monkey soaking (or sitting by the pool): a brown furry body, a pink face."""
    y = height(x, z) if y is None else y
    blob("monkey_body", "monkey", 0.22 * s, (x, z, y + 0.16 * s), sub=1, scale=(1, 1, 1.1))
    hx, hz = x + math.sin(th) * 0.05 * s, z + math.cos(th) * 0.05 * s
    blob("monkey_head", "monkey", 0.14 * s, (hx, hz, y + 0.48 * s), sub=1)
    fx, fz = x + math.sin(th) * 0.16 * s, z + math.cos(th) * 0.16 * s
    blob("monkey_face", "monkey_face", 0.08 * s, (fx, fz, y + 0.47 * s), sub=1, scale=(1, 0.6, 1))


def changing_hut(x, z, th):
    """A thatched changing hut by the open-air baths, its doorway hung with an indigo noren."""
    y = height(x, z)
    box("hut_floor", "wood", (2.6, 2.0, 0.3), (x, z, y + 0.15), th)
    box("hut_walls", "board_fence", (2.4, 1.8, 1.7), (x, z, y + 1.1), th)
    box("hut_door", "shoji_lit", (0.8, 0.03, 1.1), (*local(x, z, th, 0, 0.91), y + 0.9), th)
    for k in (-1, 1):
        box("noren", "indigo", (0.36, 0.02, 0.5), (*local(x, z, th, k * 0.19, 0.95), y + 1.38), th)
    hip_roof("hut_roof", "thatch", 2.4, 1.8, 1.0, (x, z, y + 1.95), th, overhang=0.4)


def hall_ryokan(x, z, th, w=10.0, d=6.0):
    """The hillside inn's dining hall: a long low hall wide open to the evening on paper screens, its roof deep
    and heavy, a kitchen chimney at the back, a big lantern at each end."""
    y = height(x, z)
    box("hall_plinth", "stone", (w + 0.6, d + 0.6, 0.5), (x, z, y + 0.12), th, bevel=0.03)
    box("hall_body", "timber", (w, d, 2.0), (x, z, y + 0.37 + 1.0), th, bevel=0.03)
    box("hall_shoji", "shoji_lit", (w - 0.8, 0.03, 1.4), (*local(x, z, th, 0, d / 2 + 0.01), y + 1.3), th)
    for s_ in (-1, 1):
        box("hall_shoji", "shoji_lit", (0.03, d - 0.8, 1.4), (*local(x, z, th, s_ * (w / 2 + 0.01), 0), y + 1.3), th)
    for k in range(9):
        box("hall_post", "wood_dark", (0.14, 0.14, 2.0), (*local(x, z, th, -w / 2 + 0.1 + k * (w - 0.2) / 8, d / 2 + 0.05), y + 1.37), th)
    box("hall_engawa", "wood", (w + 0.4, 1.1, 0.12), (*local(x, z, th, 0, d / 2 + 0.6), y + 0.45), th)
    hip_roof("hall_roof", "tile", w, d, 2.1, (x, z, y + 2.37), th, overhang=0.8)
    box("hall_ridge", "tile_ridge", (w * 0.55, 0.2, 0.14), (x, z, y + 4.47), th)
    for s_ in (-1, 1):
        gable_roof("hall_gable", "tile", 1.4, d * 0.5, 1.0, (*local(x, z, th, s_ * (w * 0.28), 0), y + 3.6), th, overhang=0.1)
        big_chochin(*local(x, z, th, s_ * (w / 2 + 0.3), d / 2 + 0.9), y + 1.8, 1.6)
    cx, cz = local(x, z, th, w * 0.3, -d / 2 - 0.4)
    box("chimney", "stone_dark", (0.6, 0.6, 4.6), (cx, cz, y + 2.3), th)
    box("chimney_cap", "tile", (0.9, 0.9, 0.12), (cx, cz, y + 4.7), th)
    box("hall_sign", "kanban", (2.4, 0.08, 0.6), (*local(x, z, th, 0, d / 2 + 0.85), y + 2.7), th, bevel=0.02)


def moon_deck(x, z, th, w=3.2, d=2.2):
    """A wooden deck on posts for sitting out in the evening, a bench and a lantern on it."""
    y = height(x, z)
    for lx in (-w / 2 + 0.2, w / 2 - 0.2):
        for lf in (-d / 2 + 0.2, d / 2 - 0.2):
            cylinder("deck_post", "timber", 0.08, 0.6, (*local(x, z, th, lx, lf), y - 0.1), segs=6, smooth=False)
    box("deck", "wood", (w, d, 0.12), (x, z, y + 0.5), th)
    box("deck_bench", "felt", (1.6, 0.5, 0.1), (*local(x, z, th, 0, 0.2), y + 0.92), th)
    box("deck_bench_leg", "wood_dark", (1.5, 0.4, 0.36), (*local(x, z, th, 0, 0.2), y + 0.73), th)
    nodate(*local(x, z, th, -1.1, -0.4), th)
    box("deck_tray", "wood_dark", (0.4, 0.3, 0.05), (*local(x, z, th, 0.5, 0.2), y + 0.99), th)


def yu_shrine(x, z, th):
    """The little shrine of the hot spring's god, up its stone steps under a red torii, with cedars about it."""
    shrine_hall(x, z, th, w=3.2, d=2.6)
    fx, fz = local(x, z, th, 0, 4.6)
    torii(fx, fz, th + math.pi / 2, s=1.1)
    for k in range(5):
        sx, sz = local(x, z, th, 0, 2.2 + k * 0.5)
        box("shrine_step", "step_stone", (1.6, 0.45, 0.14), (sx, sz, height(sx, sz) + 0.04), th)
    for s_ in (-1, 1):
        toro(*local(x, z, th, s_ * 1.7, 3.0), 1.0)


def yu_monument(x, z, th):
    """The spring's stone: a tall rough stone on a plinth, the town's name cut in it, a rope and a lantern by."""
    y = height(x, z)
    box("mon_plinth", "stone_dark", (1.8, 1.4, 0.4), (x, z, y + 0.15), th, bevel=0.04)
    blob("mon_stone", "rock_mountain", 0.75, (x, z, y + 1.45), sub=2, scale=(0.95, 0.5, 1.75), smooth=False)
    box("mon_plate", "kanban", (0.5, 0.05, 1.3), (*local(x, z, th, 0, 0.34), y + 1.5), th)
    box("mon_rope", "rope", (1.45, 0.08, 0.08), (*local(x, z, th, 0, 0.3), y + 2.35), th)
    onsen_sign(*local(x, z, th, 0, 0.4), y + 2.75, th, 0.4)
    toro(*local(x, z, th, 1.4, 0.3), 0.8)


def nomiyu(x, z, th):
    """A drinking spring: a stone basin under a little roof, the hot water running in from a bamboo spout,
    ladles laid across it."""
    y = height(x, z)
    box("nomiyu_basin", "stone", (1.4, 0.9, 0.7), (x, z, y + 0.3), th, bevel=0.05)
    box("nomiyu_water", "onsen_water", (1.15, 0.65, 0.04), (x, z, y + 0.66), th)
    sx, sz = local(x, z, th, 0, -0.55)
    box("nomiyu_back", "stone_dark", (0.5, 0.3, 1.2), (sx, sz, y + 0.6), th)
    box("nomiyu_spout", "bamboo", (0.08, 0.5, 0.08), (*local(x, z, th, 0, -0.25), y + 1.0), th)
    for k in (-0.3, 0.3):
        box("hishaku", "wood", (0.04, 0.85, 0.03), (*local(x, z, th, k, 0.05), y + 0.72), th)
    for lx in (-0.75, 0.75):
        cylinder("nomiyu_post", "timber", 0.06, 2.1, (*local(x, z, th, lx, -0.35), y), segs=6, smooth=False)
    gable_roof("nomiyu_roof", "tile", 1.9, 1.5, 0.5, (*local(x, z, th, 0, -0.1), y + 2.1), th, overhang=0.2)
    steam_at(x, z, y + 0.7, 0.7)


def planter_pine(x, z, th):
    """A clipped pine in a big wooden tub."""
    y = height(x, z)
    box("planter", "wood_dark", (1.1, 1.1, 0.6), (x, z, y + 0.3), th, bevel=0.03)
    blob("planter_soil", "moss_stone", 0.45, (x, z, y + 0.58), sub=1, scale=(1, 1, 0.25))
    pine(x, z, 0.55)


def face_road(x, z):
    """The turn that faces the nearest point of the road."""
    k = road_index(x, z)
    return facing(road[k][0] - x, road[k][1] - z)


def steps_along(points, half=1.6, every=1.5, key="stone_dark"):
    """Low risers across a path, so it reads as a flight of stone steps."""
    run = resample([tuple(p) for p in points], every)
    for i in range(1, len(run) - 1):
        x, z = run[i]
        if water_dist(x, z) < RIVER_W + 0.5:
            continue
        hd = heading(run, i)
        box("riser", key, (0.16, half * 2, 0.09), (x, z, height(x, z) + 0.03), -hd)


def stair_up(x0, z0, dx, dz, length, half=0.9):
    """A flight of stone steps up a slope (from x0, z0 towards dx, dz), lanterns at the foot and the head."""
    n = int(length / 0.65)
    th = facing(-dx, -dz)
    for k in range(n):
        x, z = x0 + dx * k * 0.65, z0 + dz * k * 0.65
        box("stair_step", "step_stone", (half * 2, 0.55, 0.16), (x, z, height(x, z) + 0.03), th)
        OCC.append((x, z, half + 0.2))
    for k in (0, n - 1):
        for side in (-1, 1):
            lx, lz = x0 + dx * k * 0.65 - dz * side * (half + 0.5), z0 + dz * k * 0.65 + dx * side * (half + 0.5)
            toro(lx, lz, 0.8)
            OCC.append((lx, lz, 0.4))


# ---------------------------------------------------------------- the dressing

def zone_here(x, z):
    """The area a point is in, or "" where it is in none."""
    zid, w = zone_at(x, z)
    return zid if w > 0.05 else ""


def road_index(x, z):
    return min(range(len(road)), key=lambda i: (road[i][0] - x) ** 2 + (road[i][1] - z) ** 2)


def dress_onsen_town():
    """Hot Spring Town: see the comment in n5-onsen.json."""
    creek = CREEKS[0]["line"]

    # ---------------- the road's crossing of the creek: a red-railed arched bridge; keep the woods off the water
    near = [dist_to(creek, x, z) for x, z in road]
    k = min(range(1, len(road) - 1), key=lambda i: near[i])
    if near[k] < 0.9:
        red_bridge(road[k][0], road[k][1], heading(road, k))
    for x, z in creek[::4]:
        OCC.append((x, z, CREEKS[0]["w"] + 0.8))
    for p in PIERS:
        jetty(p["line"], p["w"], p["y"])
        for x, z in resample([tuple(q) for q in p["line"]], 1.0):
            OCC.append((x, z, p["w"] / 2 + 0.6))

    # ---------------- The landing: the pier, the ferry from the Ferry Landing moored, the tall lantern, the
    # welcome gate with the town's sign and its lanterns.
    (ax, az), (bx, bz) = PIERS[0]["line"]
    out = math.atan2(bz - az, bx - ax)
    pxn, pzn = -math.sin(out), math.cos(out)
    ferry_boat(bx - math.cos(out) * 2.6 + pxn * 2.0, bz - math.sin(out) * 2.6 + pzn * 2.0, out)
    boat(bx - math.cos(out) * 5.0 - pxn * 1.8, bz - math.sin(out) * 5.0 - pzn * 1.8, -out)
    joyato(ax + 1.2 + pxn * 2.8, az + pzn * 2.8, out)
    OCC.append((ax + 1.2 + pxn * 2.8, az + pzn * 2.8, 1.2))
    i = road_index(-44.5, 1.6)
    welcome_gate(road[i][0], road[i][1], facing(-math.cos(heading(road, i)), -math.sin(heading(road, i))))
    for side in (1, -1):
        x, z = road[i][0] + math.cos(heading(road, i)) * 1.5 - math.sin(heading(road, i)) * side * 3.6, road[i][1] + math.sin(heading(road, i)) * 1.5 + math.cos(heading(road, i)) * side * 3.6
        nobori(x, z, facing(0, 1), "nobori_indigo" if side > 0 else "nobori_red")
        OCC.append((x, z, 0.4))

    # ---------------- Bathhouse Square: paved; the grand bathhouse at the back, the hot-water field before it,
    # the bath rules by the rock baths, egg steamers and bun shops round the edge.
    bx_, bz_ = -30.0, -16.6
    bathhouse(bx_, bz_, facing(0, 1))
    OCC.append((bx_, bz_, 8.5))
    yx, yz = -31.5, 7.0
    sq_keep = lambda x, z: (math.hypot(x - bx_, z - bz_) < 7.6 and z < bz_ + 5.4) or (abs(x - yx - 2) < 10.5 and abs(z - yz) < 4.6)
    pave_area(-30.5, -4.0, 25.0, 20.0, 0.0, size=1.0, keep_off=sq_keep,
              keys=("paving", "paving_dark", "paving", "slab_dark"))
    yubatake(yx, yz, 0.0)
    rx_, rz_, rth = beside("Bath rules", 2.2, 1)
    rules_board(-16.0, -4.1, facing(-0.4, 1), w=2.22)
    OCC.append((rx_, rz_, 1.6))
    rotenburo(-15.5, -11.5, 3.4, 2.3, 0.15)
    rotenburo(-21.5, -13.5, 2.0, 1.6, -0.2, screen=False, roof=False)
    for x, z in ((-40.5, -9.0), (-19.8, 4.5)):
        egg_steamer(x, z, facing(0, 1) if z < 0 else facing(0, -1))
        OCC.append((x, z, 1.4))
    for k, (x, z, th) in enumerate(((-44.5, -9.5, facing(0.3, 1)), (-44.8, -15.5, facing(1, 0.2)), (-16.5, 7.5, facing(-1, -0.4)))):
        if free(x, z, 1.4, 2.4):
            manju_stall(x, z, th)
            OCC.append((x, z, 1.8))
            for j in range(2):
                tx, tz = local(x, z, th, -1.7, 0.6 + j * 0.55)
                taru(tx, tz)
    # strings of lanterns over the square, from the bathhouse down to the hot-water field
    for a, b in (((-38.5, -9.6), (-38.5, 2.2)), ((-21.5, -9.6), (-21.5, 2.2)), ((-38.5, 2.2), (-21.5, 2.2))):
        lantern_line(a, b, n=int(math.hypot(b[0] - a[0], b[1] - a[1]) / 1.1), h=3.3)
        for p_ in (a, b):
            OCC.append((p_[0], p_[1], 0.4))
    for x, z in ((-34.0, 1.9), (-26.0, 1.9)):
        gas_lamp(x, z, 1.1)
        OCC.append((x, z, 0.4))
    # the lucky clay tanuki either side of the bathhouse steps, the spring's stone, a drinking spring
    for k in (-1, 1):
        shigaraki_tanuki(bx_ + k * 3.6, -9.9, facing(0, 1), 1.3)
        OCC.append((bx_ + k * 3.6, -9.9, 0.6))
    yu_monument(-36.0, -7.6, facing(0.5, 1))
    OCC.append((-36.0, -7.6, 1.4))
    nomiyu(-24.2, -8.2, facing(-0.4, 1))
    OCC.append((-24.2, -8.2, 1.2))
    # red-parasol benches to sit out on, clipped pines in tubs, a rickshaw waiting
    for x, z, th in ((-42.0, -3.8, facing(1, 0)), (-40.5, -12.2, facing(1, 0.6)), (-19.0, -8.2, facing(-1, 0.3)),
                     (-41.5, 4.5, facing(1, -0.3))):
        if free(x, z, 1.0, 2.0):
            nodate(x, z, th)
            OCC.append((x, z, 1.1))
    for x, z in ((-42.5, -14.5), (-17.8, -15.8), (-43.0, 1.0), (-36.5, -11.0), (-23.5, -11.0)):
        if free(x, z, 0.7, 3.4):
            planter_pine(x, z, 0.0)
            OCC.append((x, z, 0.8))
    if free(-46.5, -5.0, 1.0, 2.0):
        rickshaw(-46.5, -5.0, facing(1, 0.2))
        OCC.append((-46.5, -5.0, 1.2))
    # inns and shops round the square's back and sides
    for x, z, th, w, fl in ((-44.0, -24.5, facing(0.4, 1), 6.0, 3), (-15.8, -24.0, facing(-0.4, 1), 6.0, 3),
                            (-48.5, -2.0, facing(1, 0), 5.0, 2), (-8.5, -11.0, facing(-1, 0.1), 5.0, 3),
                            (-50.5, -12.0, facing(1, 0.3), 5.0, 3), (-48.0, -32.0, facing(0.6, 1), 5.4, 2),
                            (-10.0, -19.5, facing(-1, 0.6), 5.0, 2), (-50.0, 8.5, facing(1, -0.4), 4.8, 2)):
        if free(x, z, 2.6, 2.6):
            ryokan(x, z, th, w=w, d=4.2, floors=fl, gable=fl == 2)
            OCC.append((x, z, 3.4))
    # the stone steps down from the square to the footbath by the creek, lanterns beside them
    i0, i1 = road_index(-17.5, -1.4), road_index(-4.6, 15.6)
    down = road[i0:i1 + 1]
    pave_line(down, half=1.7, every=2)
    steps_along(down, half=1.7, every=1.4)
    for k in range(0, len(down), 14):
        x, z = down[k]
        hd = heading(down, k)
        for side in (-1, 1):
            lx, lz = x - math.sin(hd) * side * 2.5, z + math.cos(hd) * side * 2.5
            if free(lx, lz, 0.3, 2.0):
                (toro if (k // 14) % 2 else gas_lamp)(lx, lz, 0.9 if (k // 14) % 2 else 1.0)
                OCC.append((lx, lz, 0.5))

    # ---------------- The steaming valley behind: sulphur ground, vents, coloured pools, the monkeys.
    jx, jz = -30.0, -40.0
    for k, (x, z, rx, rz, key) in enumerate(((-36, -36, 2.6, 1.8, "pool_blue"), (-24, -44, 2.2, 1.6, "onsen_water"),
                                              (-18, -35, 1.6, 1.2, "pool_red"), (-40, -46, 1.8, 1.4, "onsen_milky"))):
        pool_shape(x, z, rx, rz, random.uniform(0, 3), key, height(x, z) + 0.05)
        rock_ring(x, z, rx, rz, 0.0, s=(0.25, 0.45), keys=("yunohana", "stone_dark", "sulphur"))
        OCC.append((x, z, max(rx, rz) + 0.8))
        for j in range(2):
            steam_at(x + random.uniform(-rx, rx) * 0.4, z + random.uniform(-rz, rz) * 0.4, height(x, z), 1.3)
    for k in range(3):
        a = 0.6 + k * 0.9
        monkey(-24 + math.cos(a) * 1.4, -44 + math.sin(a) * 1.0, facing(math.cos(a), math.sin(a)) + math.pi, y=height(-24, -44) - 0.05)
    monkey(-21.5, -45.5, facing(-1, 0.3), s=1.0)
    for _ in range(26):
        a, rr = random.uniform(0, 2 * math.pi), 16 * math.sqrt(random.random())
        x, z = jx + math.cos(a) * rr, jz + math.sin(a) * rr
        if free(x, z, 1.0, 2.0):
            steam_vent(x, z, random.uniform(0.8, 1.4))
            OCC.append((x, z, 1.1))
    # a boardwalk through it, with a rail
    walk = [(-42, -28), (-36, -31), (-30, -33), (-24, -38), (-19, -41)]
    boardwalk(walk, y=0.4)
    for x, z in resample(walk, 1.0):
        OCC.append((x, z, 1.0))
    for _ in range(40):  # crust and bare rocks
        x, z = jx + random.uniform(-16, 16), jz + random.uniform(-12, 12)
        if zone_here(x, z) == "jigoku" and free(x, z, 0.5, 2.0):
            blob("jigoku_rock", random.choice(("stone_dark", "yunohana", "rock_mountain")), random.uniform(0.3, 0.8),
                 (x, z, height(x, z)), sub=1, scale=(1.3, 1.1, 0.7), smooth=False)
            OCC.append((x, z, 0.6))

    # ---------------- The bath garden and the footbath, down by the creek; the river-beach baths.
    fx, fz, fth = beside("Body", 3.4, -1)
    ashiyu(fx, fz, fth)
    OCC.append((fx, fz, 2.8))
    for x, z, rx, rz, rot in ((-19, 31, 3.6, 2.4, 0.2), (-9.5, 33, 2.4, 1.8, -0.3), (-24.5, 39.5, 2.2, 1.6, 0.5)):
        rotenburo(x, z, rx, rz, rot, screen=rx > 3, roof=rx > 2.3)
    changing_hut(-12.5, 26.5, facing(-0.5, 1))
    OCC.append((-12.5, 26.5, 2.0))
    changing_hut(-27.0, 32.0, facing(1, 0.2))
    OCC.append((-27.0, 32.0, 2.0))
    for x, z in ((-15, 24.5), (-22.5, 26.5), (-5, 28), (-30, 38)):
        if free(x, z, 0.4, 1.5):
            toro(x, z, 1.1)
            OCC.append((x, z, 0.5))
    for x, z, rx, rz in ((-42, 34, 1.6, 1.1), (-38.5, 40, 1.3, 1.0), (-44, 42, 1.4, 1.0)):
        pool_shape(x, z, rx, rz, random.uniform(0, 3), "onsen_water", height(x, z) + 0.04)
        rock_ring(x, z, rx, rz, 0.0, s=(0.22, 0.4), keys=("stone", "stone_dark"))
        OCC.append((x, z, rx + 0.6))
        steam_at(x, z, height(x, z), 0.9)
    for _ in range(50):  # pebbles on the river beach
        x, z = -41 + random.uniform(-9, 9), 38 + random.uniform(-9, 9)
        if zone_here(x, z) == "kawara" and free(x, z, 0.2, 1.0):
            blob("pebble", random.choice(("stone", "stone_dark", "slab")), random.uniform(0.1, 0.25), (x, z, height(x, z)), sub=1,
                 scale=(1.3, 1.0, 0.6), smooth=False)

    # ---------------- The Inn Street: up the creek, inns on both banks, gas lamps and willows along the water,
    # red bridges across it; the clinic, the inns of the places, the game room.
    street_pts = [p for p in road if zone_here(*p) == "street" and -3 < p[0] < 40]
    pave_line(street_pts, half=2.0)
    cpts = [p for p in creek if -6 < p[0] < 40]
    # the far (north) bank: a paved walk, lamps and willows, inns facing the water
    north = []
    for i in range(len(cpts)):
        x0, z0 = cpts[i]
        hd = heading(cpts, i)
        nx, nz = -math.sin(hd), math.cos(hd)  # points to the left of downstream (the north-west bank)
        north.append((x0 + nx * 3.0, z0 + nz * 3.0, nx, nz, hd))
    pave_line([(a, b) for a, b, *_ in north], half=1.0, every=3)
    for k, (x, z, nx, nz, hd) in enumerate(north[::12]):
        if k % 2 == 0:
            gas_lamp(x - nx * 1.2, z - nz * 1.2)
            OCC.append((x - nx * 1.2, z - nz * 1.2, 0.4))
        else:
            wx, wz = x - nx * 1.4, z - nz * 1.4
            willow(wx, wz, random.uniform(0.85, 1.0))
            OCC.append((wx, wz, 1.4))
    for k, (x0, z0) in enumerate(street_pts[::18]):  # the near bank, along the road on the creek side
        i = street_pts.index((x0, z0))
        hd = heading(street_pts, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        lx, lz = x0 + nx * 2.2, z0 + nz * 2.2  # (the creek lies to the left of the road as you walk up it)
        if dist_to(creek, lx, lz) < dist_to(creek, x0 - nx * 2.2, z0 - nz * 2.2):
            pass
        else:
            lx, lz = x0 - nx * 2.2, z0 - nz * 2.2
        if free(lx, lz, 0.3, 1.8) or True:
            gas_lamp(lx, lz)
            OCC.append((lx, lz, 0.4))
    north_inns = []
    for k, (x, z, nx, nz, hd) in enumerate(north[8::22]):
        bx, bz = x + nx * 4.4, z + nz * 4.4
        if not free(bx, bz, 2.2, 2.6) or any(math.hypot(bx - a, bz - b) < 5.2 for a, b in north_inns):
            continue
        north_inns.append((bx, bz))
        ryokan(bx, bz, facing(-nx, -nz), w=4.8, d=4.0, floors=3 + (k % 3 == 1), gable=k % 2 == 0,
               noren=("indigo", "noren_white", "kohaku_red")[k % 3])
        OCC.append((bx, bz, 3.2))
    # red bridges from the road across to the far bank
    for t in (0.2, 0.45, 0.72):
        i = int(len(cpts) * t)
        x0, z0 = cpts[i]
        hd = heading(cpts, i)
        red_bridge(x0, z0, hd + math.pi / 2, span=5.0, width=1.5, lift=0.45, walk=False)
    # the places' own buildings on the road's far side from the creek
    def far_side(name, off):
        x, z, th = beside(name, off, 1)
        if dist_to(creek, x, z) < 6:
            x, z, th = beside(name, off, -1)
        return x, z, th
    mx, mz, mth = far_side("Inn doctor", 3.6)
    medicine_shop(mx + 1.44, mz + 0.7, mth)
    OCC.append((mx, mz, 2.2))
    gx, gz, gth = far_side("Game room", 3.6)
    game_room(gx + 1.25, gz + 1.4, gth)
    # Low roadside annexes leave the traveller visible against the taller inns.
    for name, w, fl, nk in (("Inn room", 4.2, 2, "indigo"), ("Inn hallway", 4.5, 2, "kohaku_red")):
        x, z, th = far_side(name, 5.0)
        ryokan(x + 1.8, z + 0.56, th, w=w, d=3.3, floors=fl, gable=True, noren=nk)
        OCC.append((x, z, 3.4))
    # more inns along the road's far side, a row behind
    south = []
    for k, (x0, z0) in enumerate(street_pts[::20]):
        i = street_pts.index((x0, z0))
        hd = heading(street_pts, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        if dist_to(creek, x0 + nx * 3, z0 + nz * 3) < dist_to(creek, x0 - nx * 3, z0 - nz * 3):
            nx, nz = -nx, -nz  # away from the creek
        for row, off in ((0, 5.0), (1, 11.0)):
            bx, bz = x0 + nx * off, z0 + nz * off
            if not free(bx, bz, 2.2, off - 2.4) or any(math.hypot(bx - a, bz - b) < 5.4 for a, b in south):
                continue
            south.append((bx, bz))
            ryokan(bx, bz, facing(-nx, -nz), w=4.6 + (k % 2) * 0.8, d=4.0, floors=2 + (k + row) % 2 + row,
                   gable=(k + row) % 3 == 0, noren=("indigo", "noren_white")[k % 2])
            OCC.append((bx, bz, 3.2))
    # the creek runs warm: a breath of steam off it here and there
    for x, z in resample([tuple(p) for p in creek], 6.5)[1:-1]:
        steam_at(x, z, WATER_LEVEL + 0.25, 0.75)
    # stone steps from the far bank up to the inns above, lanterns at the foot and the head
    for t in (0.33, 0.6, 0.86):
        x, z, nx, nz, hd = north[int(len(north) * t)]
        if free(x + nx * 2.0, z + nz * 2.0, 0.8, 2.0):
            stair_up(x + nx * 1.2, z + nz * 1.2, nx, nz, 7.0)
    # the back lane: a stepped stone alley behind the street, inns on its far side, lanterns strung across
    lane = resample([(-1.0, 30.0), (8.5, 26.5), (18.0, 21.0), (27.0, 15.0), (35.0, 8.5), (42.0, 1.5)], 0.6)
    pave_line(lane, half=1.2, every=2)
    steps_along(lane, half=1.2, every=1.3)
    for x, z in lane[::3]:
        OCC.append((x, z, 1.4))
    lane_inns = []
    for k in range(4, len(lane) - 4, 9):
        x0, z0 = lane[k]
        hd = heading(lane, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            bx, bz = x0 + nx * side * 4.4, z0 + nz * side * 4.4
            if any(math.hypot(bx - a, bz - b) < 5.3 for a, b in lane_inns) or not free(bx, bz, 2.2, 2.6):
                continue
            lane_inns.append((bx, bz))
            ryokan(bx, bz, facing(-nx * side, -nz * side), w=4.6, d=3.8, floors=2 + (k // 9) % 2,
                   gable=(k // 9) % 3 == 1, noren=("indigo", "kohaku_red", "noren_white")[(k // 9) % 3])
            OCC.append((bx, bz, 3.0))
    for k in range(6, len(lane) - 6, 16):
        x0, z0 = lane[k]
        hd = heading(lane, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        a, b = (x0 + nx * 1.6, z0 + nz * 1.6), (x0 - nx * 1.6, z0 - nz * 1.6)
        lantern_line(a, b, n=3, h=2.8)
    # uptown: inns stepping up behind the far bank
    for x, z, th in ((2, -16, facing(0.6, 0.8)), (12, -22, facing(0.7, 0.7)), (20, -28, facing(0.8, 0.6)),
                     (-4, -24, facing(0.5, 0.9)), (8, -32, facing(0.6, 0.8)), (28, -36, facing(0.9, 0.4)),
                     (-8, -34, facing(0.4, 1)), (18, -40, facing(0.7, 0.7))):
        if free(x, z, 2.4, 2.6):
            ryokan(x, z, th, w=5.0, d=4.0, floors=2 + (int(x) % 2), gable=int(z) % 2 == 0, noren="indigo")
            OCC.append((x, z, 3.2))

    # ---------------- The head of the creek: the falls off the crag into the basin, maples round it.
    basin = PONDS[0]
    bx2, bz2 = basin["at"]
    top = height(bx2, bz2 - basin["r"] - 2.4)
    tall_falls(bx2, bz2 - basin["r"] - 0.6, math.pi / 2, max(3.8, top + 1.0), wide=1.2)
    OCC.append((bx2, bz2 - basin["r"] - 1.5, 4.5))
    pond_life(basin, rocks=30, lilies=0, lotus=0, reeds=6, irises=2)

    # ---------------- The hillside inn: its garden pond with a deck for the evening and fireflies (Before bed),
    # the dining hall (Inn dinner), the inn itself; the path out to Tengu's Pass.
    garden = PONDS[1]
    gpx, gpz = garden["at"]
    pond_life(garden, rocks=22, lilies=8, lotus=4, reeds=6, irises=6)
    dx, dz, dth = beside("Before bed", 3.0, -1)
    if math.hypot(dx - gpx, dz - gpz) > 6:
        dx, dz, dth = beside("Before bed", 3.0, 1)
    moon_deck(dx, dz, dth)
    OCC.append((dx, dz, 1.8))
    fireflies(gpx, gpz, garden["r"] + 2.5, n=40)
    for a in (0.4, 2.0, 3.6, 5.0):
        rr = pond_radius(a, garden) + 1.8
        x, z = gpx + math.cos(a) * rr, gpz + math.sin(a) * rr
        if free(x, z, 0.6, 1.6):
            (toro if a < 1 else maple)(x, z, 1.0)
            OCC.append((x, z, 0.9))
    # (the dining hall and the big inn on the far side of the path, where you see them as you stand there)
    hx, hz, hth = beside("Inn dinner", 6.4, -1)
    hall_ryokan(hx, hz, hth)
    OCC.append((hx, hz, 6.2))
    for k in (-1, 1):  # paper lanterns on posts either side of its steps
        lx, lz = local(hx, hz, hth, k * 2.4, 4.6)
        cylinder("lantern_post", "timber", 0.06, 2.2, (lx, lz, height(lx, lz)), segs=6, smooth=False)
        big_chochin(lx, lz, height(lx, lz) + 2.0, 1.1)
        OCC.append((lx, lz, 0.4))
    ix, iz, ith = beside("Before bed", 6.6, -1)
    if not free(ix, iz, 2.6, 3.0):
        ix, iz, ith = beside("Before bed", 6.4, 1)
    if free(ix, iz, 2.6, 3.0):
        ryokan(ix, iz, ith, w=7.0, d=5.0, floors=4, gable=False, noren="kohaku_red")
        OCC.append((ix, iz, 4.2))
    for x, z, w, fl in ((63.5, -17.0, 5.6, 3), (67.5, -26.0, 6.0, 3), (45.5, -30.0, 5.0, 2), (52.0, -35.0, 5.4, 3),
                        (68.5, -33.5, 5.0, 2), (60.0, -9.0, 5.0, 2), (40.5, -12.0, 5.0, 2), (71.0, -18.5, 5.0, 2)):
        if free(x, z, 2.6, 2.8):
            ryokan(x, z, face_road(x, z), w=w, d=4.4, floors=fl, gable=fl == 2, noren=("kohaku_red", "indigo")[int(x) % 2])
            OCC.append((x, z, 3.4))
    for a, b in (((46.0, -16.2), (52.0, -16.9)), ((55.5, -22.4), (58.0, -25.0))):
        lantern_line(a, b, n=5, h=2.9)
        OCC.append((a[0], a[1], 0.4))
        OCC.append((b[0], b[1], 0.4))
    ex, ez = L["exit"]["at"]
    i = road_index(ex, ez)
    sx, sz, sth = road[i][0] - math.sin(heading(road, i)) * 2.0, road[i][1] + math.cos(heading(road, i)) * 2.0, facing(0, 1)
    signpost(sx, sz, sth)
    OCC.append((sx, sz, 0.8))
    for k in range(i - 60, i + 1, 12):  # stone steps up the path, lanterns beside
        if k < 0:
            continue
        x, z = road[k]
        if k % 24 == 0:
            for side in (-1, 1):
                lx, lz = x - math.sin(heading(road, k)) * side * 2.0, z + math.cos(heading(road, k)) * side * 2.0
                if free(lx, lz, 0.3, 1.6):
                    toro(lx, lz, 0.9)
                    OCC.append((lx, lz, 0.5))

    # ---------------- The grove at the front: the hot spring's shrine among cedars and bamboo.
    yu_shrine(44, 30, facing(-0.4, -1))
    OCC.append((44, 30, 4.0))
    for x, z in ((38, 24), (50, 24), (36, 36), (52, 36)):
        if free(x, z, 1.2, 2.6):
            cedar(x, z, 1.6)
            OCC.append((x, z, 1.4))

    # ---------------- The woods: the valley's steep sides dark with cedar, maples and bamboo; willows by
    # the water.
    for k, (x, z) in enumerate(creek[::10]):
        for side in (-1, 1):
            wx, wz = x + side * 3.2, z + 1.0
            if zone_here(wx, wz) != "street" and free(wx, wz, 1.0, 2.6):
                willow(wx, wz, random.uniform(0.9, 1.1))
                OCC.append((wx, wz, 1.4))
    rim_woods([cedar, cedar, maple, pine, cedar, bamboo], back=(1.4, 2.2))
    scatter("grove", [cedar, bamboo, maple, bush], 30, r=1.0)
    scatter("hill", [maple, cherry, bush, pine], 16, r=1.0)
    scatter("garden", [maple, bush, pine], 12, r=1.0)
    scatter("uptown", [maple, bush, pine], 10, r=1.0)
    for _ in range(140):
        x, z = random.uniform(X0 + 6, X1 - 6), random.uniform(Z0 + 6, Z1 - 6)
        zn = zone_here(x, z)
        if zn not in ("square", "jigoku", "kawara") and free(x, z, 1.0):
            r_ = random.random()
            (cedar if r_ < 0.3 else maple if r_ < 0.55 else pine if r_ < 0.7 else bush)(x, z, random.uniform(0.9, 1.25))
            OCC.append((x, z, 1.0))
    for _ in range(10):
        x, z = random.uniform(X0 + 12, X1 - 12), random.uniform(Z0 + 12, Z1 - 12)
        if zone_here(x, z) in ("grove", "hill", "garden", "") and free(x, z, 2.0):
            bamboo_grove(x, z)
            OCC.append((x, z, 2.2))
    hand_out_steam()
