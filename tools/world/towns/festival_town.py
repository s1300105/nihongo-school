# The Night Festival (n5-festival), the fifth town of N5: run by build.py (see the loader by TOWN_DRESS) with all
# of its helpers at hand. A summer night festival: the town glows with lanterns strung everywhere, stalls shoulder
# to shoulder, the drum tower in its square, riddle lanterns up to Fireworks Hill, and floating lanterns on the
# river at the festival's end.

# ---------------------------------------------------------------- what glows
M.update({
    "lamp_white": lambda: mat("lamp_white", "#fff2d8", 0.5, emit="#ffdca6"),
    "lamp_yellow": lambda: mat("lamp_yellow", "#ffd84f", 0.5, emit="#ffc534"),
    "lamp_blue": lambda: mat("lamp_blue", "#7aaeff", 0.5, emit="#5c8eff"),
    "lamp_green": lambda: mat("lamp_green", "#86e08e", 0.5, emit="#53cf68"),
    "lamp_pink": lambda: mat("lamp_pink", "#ffa3cc", 0.5, emit="#ff78b2"),
    "lamp_purple": lambda: mat("lamp_purple", "#ba92ff", 0.5, emit="#9466ff"),
    "lamp_orange": lambda: mat("lamp_orange", "#ffa448", 0.5, emit="#ff8a2a"),
    "andon": lambda: mat("andon", "#fff5df", 0.6, emit="#ffe1a4"),
    "window_lit": lambda: mat("window_lit", "#ffe1a0", 0.6, emit="#ffc874"),
    "bulb": lambda: mat("bulb", "#fff7dc", 0.4, emit="#fff0c2"),
    "chime": lambda: mat("chime", "#c8ecff", 0.1, emit="#9fd8ff"),
    "gold": lambda: mat("gold", "#d9aa3c", 0.35),
    "goldfish": lambda: mat("goldfish", "#ff6526", 0.4),
    "tub_blue": lambda: mat("tub_blue", "#3a8ad6", 0.25),
    "candy": lambda: mat("candy", "#e3222e", 0.2),
    "ice_red": lambda: mat("ice_red", "#ff5a6e", 0.5),
    "ice_blue": lambda: mat("ice_blue", "#58b8ff", 0.5),
    "ice_green": lambda: mat("ice_green", "#8de07a", 0.5),
    "mask_red": lambda: mat("mask_red", "#d8352b", 0.6),
    "mask_blue": lambda: mat("mask_blue", "#3d7fe0", 0.6),
    "mask_yellow": lambda: mat("mask_yellow", "#f3cf3e", 0.6),
    "mask_skin": lambda: mat("mask_skin", "#f6dcc4", 0.6),
    "goza": lambda: mat("goza", "#c8b07a", 0.95),
    "griddle": lambda: mat("griddle", "#34302e", 0.4),
})
LAMP_COLOURS = ("chochin", "lamp_white", "lamp_yellow", "lamp_blue", "lamp_green", "lamp_pink", "lamp_purple", "lamp_orange")


def _lamp(x, z, s, key):
    y = height(x, z)
    blob("chochin", key, 0.15 * s, (x, z, y), sub=1, scale=(1, 1, 1.3))
    cylinder("chochin_cap", "timber", 0.08 * s, 0.05 * s, (x, z, y + 0.17 * s), segs=6)
    cylinder("chochin_cap", "timber", 0.08 * s, 0.05 * s, (x, z, y - 0.22 * s), segs=6)


@kit("lamp_red", 2)
def lamp_red(x, z, s=1.0):
    """A red paper lantern, hanging (y: where its middle hangs)."""
    _lamp(x, z, s, "chochin")


@kit("lamp_paper", 2)
def lamp_paper(x, z, s=1.0):
    """A white paper lantern, the kind every house hangs at its door for the festival."""
    _lamp(x, z, s, "lamp_white")


@kit("lamp_gold", 2)
def lamp_gold(x, z, s=1.0):
    _lamp(x, z, s, "lamp_yellow")


@kit("toro_float", 3)
def toro_float(x, z, s=1.0):
    """A floating lantern for the river: a paper lantern on a little wooden raft."""
    y = height(x, z)
    box("float_raft", "wood", (0.34 * s, 0.34 * s, 0.05 * s), (x, z, y + 0.02 * s))
    box("float_light", "andon", (0.22 * s, 0.22 * s, 0.26 * s), (x, z, y + 0.18 * s))
    box("float_cap", "timber", (0.26 * s, 0.26 * s, 0.03 * s), (x, z, y + 0.32 * s))


@kit("andon_lamp", 2)
def andon_lamp(x, z, s=1.0):
    """A riddle lantern: a square paper lantern on its stand, a riddle brushed on its sides."""
    y = height(x, z)
    for lx in (-0.18, 0.18):
        for lf in (-0.18, 0.18):
            cylinder("andon_leg", "timber", 0.02, 0.75, (x + lx, z + lf, y), segs=4, smooth=False)
    box("andon_paper", "andon", (0.42, 0.42, 0.55), (x, z, y + 1.0))
    for k in range(3):  # the riddle, in lines of brush strokes on two sides
        box("andon_text", "black", (0.025, 0.43, 0.3 - k * 0.07), (x - 0.1 + k * 0.1, z, y + 1.03 + k * 0.03))
        box("andon_text", "black", (0.43, 0.025, 0.3 - k * 0.06), (x, z - 0.1 + k * 0.1, y + 1.02))
    box("andon_cap", "timber", (0.48, 0.48, 0.05), (x, z, y + 1.3))
    box("andon_base", "timber", (0.48, 0.48, 0.05), (x, z, y + 0.73))


LAMP_KIT = {"chochin": lamp_red, "lamp_white": lamp_paper, "lamp_yellow": lamp_gold}


def hang(x, z, y, key="chochin", s=1.0):
    """One lantern hanging at height y: a kit copy for the common ones, built here for the rest."""
    if key in LAMP_KIT:
        LAMP_KIT[key](x, z, s, y=y)
    else:
        blob("chochin", key, 0.15 * s, (x, z, y), sub=1, scale=(1, 1, 1.3))
        cylinder("chochin_cap", "timber", 0.08 * s, 0.05 * s, (x, z, y + 0.17 * s), segs=6)
        cylinder("chochin_cap", "timber", 0.08 * s, 0.05 * s, (x, z, y - 0.22 * s), segs=6)


def pole(x, z, h=3.6, key="timber"):
    y = height(x, z)
    cylinder("lamp_pole", key, 0.06, h + 0.1, (x, z, y - 0.1), segs=5, smooth=False)
    return y + h


def lamp_string(a, b, ya, yb, gap=0.85, sag=0.45, keys=("chochin", "lamp_white")):
    """A cord from a (at height ya) to b (yb), sagging, a lantern hanging from it every `gap` metres."""
    (ax, az), (bx, bz) = a, b
    ln = math.hypot(bx - ax, bz - az)
    if ln < 0.5:
        return
    toward = math.atan2(bz - az, bx - ax)
    pts = []
    for k in range(3):
        f = k / 2
        pts.append((ax + (bx - ax) * f, az + (bz - az) * f, ya + (yb - ya) * f - math.sin(f * math.pi) * sag))
    for (px, pz, py), (qx, qz, qy) in zip(pts, pts[1:]):
        seg = math.hypot(qx - px, qz - pz)
        rod("lamp_cord", "black", 0.012, math.hypot(seg, qy - py), (px, pz, py), toward, math.atan2(qy - py, seg), segs=4)
    n = max(1, int(ln / gap))
    for k in range(n):
        f = (k + 0.5) / n
        y = ya + (yb - ya) * f - math.sin(f * math.pi) * sag - 0.28
        hang(ax + (bx - ax) * f, az + (bz - az) * f, y, keys[k % len(keys)])


# ---------------------------------------------------------------- the town's own things

def ri(x, z):
    """The road point nearest a map point."""
    return min(range(len(road)), key=lambda i: (road[i][0] - x) ** 2 + (road[i][1] - z) ** 2)


def across(i):
    hd = heading(road, i)
    return hd, -math.sin(hd), math.cos(hd)


def festival_gate(x, z, hd):
    """The great festival gate over the road: two tall posts, two beams and a little roof, the festival's name on
    a board, a giant red lantern hanging in the middle and a row of lanterns along the lower beam."""
    y = height(x, z)
    px, pz = -math.sin(hd), math.cos(hd)
    rot = -hd
    for side in (-1, 1):
        box("gate_post", "timber", (0.38, 0.38, 6.0), (x + px * side * 3.0, z + pz * side * 3.0, y + 3.0), rot)
        box("gate_foot", "stone_dark", (0.7, 0.7, 0.5), (x + px * side * 3.0, z + pz * side * 3.0, y + 0.25), rot)
    box("gate_beam", "timber", (0.4, 7.6, 0.4), (x, z, y + 5.6), rot)
    box("gate_beam_low", "timber", (0.3, 6.4, 0.3), (x, z, y + 4.5), rot)
    gable_roof("gate_roof", "tile", 7.8, 0.9, 0.55, (x, z, y + 5.8), rot - math.pi / 2, overhang=0.3)
    for face in (-1, 1):  # the board with the festival's name, both ways
        fx, fz = x + math.cos(hd) * face * 0.22, z + math.sin(hd) * face * 0.22
        box("gate_board", "kanban", (0.06, 2.2, 0.7), (fx, fz, y + 5.05), rot)
        for k in range(4):
            box("gate_board_text", "black", (0.07, 0.12, 0.5), (fx + px * (k - 1.5) * 0.45, fz + pz * (k - 1.5) * 0.45, y + 5.05), rot)
    blob("great_lantern", "chochin", 0.85, (x, z, y + 3.4), sub=2, scale=(1, 1, 1.25))
    cylinder("great_lantern_cap", "black", 0.62, 0.22, (x, z, y + 4.32), segs=14)
    cylinder("great_lantern_cap", "black", 0.62, 0.22, (x, z, y + 2.27), segs=14)
    for k in range(10):
        f = (k + 0.5) / 10 - 0.5
        if abs(f) < 0.2:
            continue
        hang(x + px * f * 6.0, z + pz * f * 6.0, y + 4.05, "chochin" if k % 2 else "lamp_white", 1.1)
    for side in (-1, 1):
        for k in range(3):
            nx_, nz_ = x + px * side * (3.8 + k * 0.9) - math.cos(hd) * 0.8, z + pz * side * (3.8 + k * 0.9) - math.sin(hd) * 0.8
            nobori(nx_, nz_, facing(math.cos(hd), math.sin(hd)), ("nobori_red", "nobori_white", "nobori_indigo")[k])
    OCC.append((x + px * 3.0, z + pz * 3.0, 0.8))
    OCC.append((x - px * 3.0, z - pz * 3.0, 0.8))


def chime_arbour(x, z, th, w=5.0, d=2.6):
    """An arbour of glass wind chimes: a bamboo frame hung with hundreds of chimes and their paper strips,
    catching the last of the evening light, and a bench under it to watch the sky from."""
    y = height(x, z)
    top = 2.5
    for lx in (-w / 2, 0, w / 2):
        for lf in (-d / 2, d / 2):
            cylinder("arbour_post", "bamboo", 0.06, top, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    for k in range(5):
        lf = -d / 2 + k * d / 4
        box("arbour_pole", "bamboo", (w + 0.3, 0.05, 0.05), (*local(x, z, th, 0, lf), y + top), th)
    strips = ("nobori_red", "kasa_indigo", "flower_yellow", "frog", "hydrangea_purple", "nobori_white")
    for i in range(11):
        for j in range(5):
            lx = -w / 2 + 0.2 + i * (w - 0.4) / 10
            lf = -d / 2 + j * d / 4 + random.uniform(-0.08, 0.08)
            cx, cz = local(x, z, th, lx, lf)
            blob("chime", "chime", 0.075, (cx, cz, y + top - 0.22), sub=1, scale=(1, 1, 0.9))
            box("chime_strip", strips[(i + j) % len(strips)], (0.06, 0.01, 0.24), (cx, cz, y + top - 0.45), th + random.uniform(-0.4, 0.4))
    box("arbour_bench", "wood", (2.2, 0.5, 0.42), (*local(x, z, th, 0, 0), y + 0.21), th)
    box("arbour_bench_felt", "felt", (2.22, 0.52, 0.05), (*local(x, z, th, 0, 0), y + 0.44), th)


def season_lantern(x, z, th, key, season):
    """A great lantern of one season, on a wooden float: a box of glowing paper in the season's colour, its
    frame, and the season itself on top (cherry blossom, a wave, maple leaves, snow)."""
    y = height(x, z)
    box("float_base", "wood_dark", (2.1, 1.6, 0.45), (x, z, y + 0.22), th, bevel=0.03)
    for lx in (-0.9, 0.9):
        for lf in (-0.6, 0.6):
            cylinder("float_wheel", "black", 0.22, 0.12, (*local(x, z, th, lx, lf + (0.05 if lf > 0 else -0.05)), y), segs=10)
    box("season_light", key, (1.7, 1.25, 2.1), (x, z, y + 0.45 + 1.05), th)
    for lx in (-0.86, 0.86):
        for lf in (-0.64, 0.64):
            box("season_frame", "timber", (0.07, 0.07, 2.15), (*local(x, z, th, lx, lf), y + 1.5), th)
    for hy in (0.47, 2.55):
        box("season_rim", "timber", (1.8, 1.34, 0.08), (x, z, y + hy), th)
    for k in range(3):  # brush strokes of the season's picture on its front
        box("season_ink", "black", (0.06 + k * 0.03, 0.02, 0.9 - k * 0.2),
            (*local(x, z, th, -0.45 + k * 0.42, 0.635), y + 1.4 + k * 0.1), th + 0.2 * (k - 1))
    top = y + 2.6
    if season == "spring":
        cylinder("branch", "wood_dark", 0.05, 1.0, (*local(x, z, th, 0.3, 0), top), segs=6)
        for k in range(6):
            blob("blossom", "cherry_deep" if k % 2 else "cherry", 0.32,
                 (*local(x, z, th, random.uniform(-0.5, 0.6), random.uniform(-0.35, 0.35)), top + 0.7 + random.uniform(0, 0.4)), sub=1)
    elif season == "summer":
        for k in range(5):
            blob("wave", "lamp_white" if k % 2 else "ice_blue", 0.28, (*local(x, z, th, -0.6 + k * 0.3, 0), top + 0.2 + (k % 2) * 0.2),
                 sub=1, scale=(1.1, 1.0, 0.8))
        blob("goldfish_kite", "goldfish", 0.2, (*local(x, z, th, 0.1, 0.2), top + 0.75), sub=1, scale=(1.6, 0.6, 0.7))
    elif season == "autumn":
        for k in range(7):
            blob("leaves", random.choice(("mask_red", "fruit_orange", "persimmon")), 0.2,
                 (*local(x, z, th, random.uniform(-0.65, 0.65), random.uniform(-0.4, 0.4)), top + 0.15 + random.uniform(0, 0.35)),
                 sub=1, scale=(1.2, 1.2, 0.4))
        blob("moon", "lamp_yellow", 0.3, (*local(x, z, th, -0.4, 0), top + 0.85), sub=1)
    else:
        for k in range(5):
            blob("snow", "snow", 0.34, (*local(x, z, th, -0.6 + k * 0.3, random.uniform(-0.2, 0.2)), top + 0.12), sub=1,
                 scale=(1.2, 1.2, 0.55))
        blob("snowman", "snow", 0.26, (*local(x, z, th, 0.15, 0), top + 0.45), sub=1)
        blob("snowman", "snow", 0.18, (*local(x, z, th, 0.15, 0), top + 0.78), sub=1)
    nobori(*local(x, z, th, 1.25, 0.4), th, {"spring": "lamp_pink", "summer": "kasa_indigo", "autumn": "nobori_red",
                                          "winter": "nobori_white"}[season])


def bulbs(x, z, th, y, w=1.8, n=3, lf=0.62):
    for k in range(n):
        box("bulb", "bulb", (0.1, 0.1, 0.12), (*local(x, z, th, -w / 2 + (k + 0.5) * w / n, lf), y), th)


def stall_frame(x, z, th, y, stripe):
    for lx in (-0.95, 0.95):
        for lf in (-0.5, 0.5):
            cylinder("yatai_post", "wood", 0.05, 2.1, (*local(x, z, th, lx, lf), y), segs=4, smooth=False)
    gable_roof("yatai_roof", "tile", 2.0, 1.1, 0.42, (x, z, y + 2.1), th, overhang=0.2)
    for k in range(6):
        box("yatai_curtain", stripe[k % 2], (0.34, 0.02, 0.32), (*local(x, z, th, -0.85 + k * 0.34, 0.68), y + 1.92), th)
    bulbs(x, z, th, y + 1.68, 2.0, 4, 0.66)


@kit("festival_frame", 1)
def festival_frame(x, z, s=1.0):
    stall_frame(x, z, 0.0, 0.0, ("kohaku_red", "nobori_white"))


def fest_stall(x, z, th, kind, cloth=None):
    """A festival stall, lit for the night: posts, a counter, a roof with a striped curtain, bare bulbs along the
    eave and lanterns at its corners, and what it sells: goldfish to scoop, yo-yo balloons, candy apples,
    takoyaki, shaved ice, masks, a shooting gallery, cotton candy or yakisoba."""
    y = height(x, z)
    if cloth:
        stall_frame(x, z, th, y, cloth)
    else:
        PLACED.append(("festival_frame", 0, x, y, z, th, 1.0))
    hang(*local(x, z, th, -1.05, 0.7), y + 1.55, "chochin")
    hang(*local(x, z, th, 1.05, 0.7), y + 1.55, "chochin")
    fx, fz = local(x, z, th, 0, 0.32)
    if kind == "goldfish":  # a wide shallow tub of water out front, full of goldfish
        box("tub", "tub_blue", (1.9, 1.0, 0.3), (*local(x, z, th, 0, 0.6), y + 0.15), th, bevel=0.03)
        box("tub_water", "chime", (1.75, 0.85, 0.02), (*local(x, z, th, 0, 0.6), y + 0.31), th)
        for k in range(14):
            blob("goldfish", "goldfish", 0.05, (*local(x, z, th, random.uniform(-0.8, 0.8), 0.6 + random.uniform(-0.35, 0.35)), y + 0.33),
                 sub=1, scale=(1.8, 0.8, 0.5))
        box("bowls", "lamp_white", (0.6, 0.2, 0.1), (*local(x, z, th, 0, 0.0), y + 0.8), th)
    elif kind == "yoyo":  # a tub of water balloons in every colour
        box("tub", "tub_blue", (1.9, 1.0, 0.3), (*local(x, z, th, 0, 0.6), y + 0.15), th, bevel=0.03)
        for k in range(16):
            blob("yoyo", random.choice(("mask_red", "mask_yellow", "mask_blue", "lamp_pink", "fruit_green", "flower_violet")), 0.09,
                 (*local(x, z, th, random.uniform(-0.8, 0.8), 0.6 + random.uniform(-0.35, 0.35)), y + 0.36), sub=1)
    else:
        box("yatai_counter", "wood", (1.9, 0.5, 0.85), (fx, fz, y + 0.42), th, bevel=0.02)
        top = y + 0.86
        if kind == "apple":  # candy apples standing in rows, glossy red
            for i in range(5):
                for j in range(2):
                    px, pz = local(x, z, th, -0.7 + i * 0.35, 0.22 + j * 0.18)
                    cylinder("stick", "bamboo", 0.01, 0.25, (px, pz, top), segs=4, smooth=False)
                    blob("candy_apple", "candy", 0.075, (px, pz, top + 0.28), sub=1)
        elif kind == "takoyaki":  # the griddle of round dimples, the balls turning in it
            box("griddle", "griddle", (1.2, 0.4, 0.08), (*local(x, z, th, 0, 0.3), top + 0.02), th)
            for i in range(6):
                for j in range(3):
                    blob("takoyaki", "fruit_orange", 0.05, (*local(x, z, th, -0.45 + i * 0.18, 0.18 + j * 0.12), top + 0.08), sub=1)
            box("smoke_hood", "black", (1.3, 0.5, 0.05), (*local(x, z, th, 0, 0.3), y + 1.55), th)
        elif kind == "kakigori":  # shaved ice in three colours, and the ice flag
            for k in range(6):
                px, pz = local(x, z, th, -0.75 + k * 0.3, 0.3)
                cylinder("cup", "lamp_white", 0.06, 0.08, (px, pz, top), segs=6, r2=0.08)
                blob("ice", ("ice_red", "ice_blue", "ice_green")[k % 3], 0.1, (px, pz, top + 0.13), sub=1, scale=(1, 1, 0.9))
            fx2, fz2 = local(x, z, th, 0, 0.72)
            box("ice_flag", "nobori_white", (0.7, 0.02, 0.5), (fx2, fz2, y + 1.4), th)
            box("ice_flag_text", "mask_red", (0.3, 0.025, 0.3), (fx2, fz2, y + 1.45), th)
            box("ice_flag_wave", "ice_blue", (0.7, 0.025, 0.1), (fx2, fz2, y + 1.2), th)
        elif kind == "masks":  # masks in rows on the board behind: fox, fire-man, demon, tengu and heroes
            masks(x, z, th, y)
        elif kind == "shooting":  # shelves of prizes, toy rifles on the counter
            for row in range(3):
                box("shelf", "wood_dark", (1.8, 0.3, 0.05), (*local(x, z, th, 0, -0.35), y + 0.95 + row * 0.35), th)
                for k in range(6):
                    box("prize", random.choice(("mask_red", "mask_yellow", "mask_blue", "lamp_pink", "fruit_green", "gold")),
                        (0.14, 0.12, random.uniform(0.12, 0.25)), (*local(x, z, th, -0.75 + k * 0.3, -0.35), y + 1.05 + row * 0.35), th)
            for k in range(3):
                box("rifle", "wood_dark", (0.5, 0.05, 0.05), (*local(x, z, th, -0.6 + k * 0.6, 0.32), top + 0.02), th)
        elif kind == "cotton":  # cotton candy, white and pink clouds on sticks, and printed bags hanging
            for k in range(5):
                px, pz = local(x, z, th, -0.7 + k * 0.35, 0.3)
                cylinder("stick", "bamboo", 0.01, 0.3, (px, pz, top), segs=4, smooth=False)
                blob("cotton", "lamp_pink" if k % 2 else "lamp_white", 0.14, (px, pz, top + 0.38), sub=1)
            for k in range(6):
                box("bag", random.choice(("mask_blue", "mask_yellow", "lamp_pink", "fruit_green")), (0.22, 0.04, 0.32),
                    (*local(x, z, th, -0.85 + k * 0.34, 0.62), y + 1.35), th)
        elif kind == "none":
            pass
        else:  # yakisoba: the big iron plate heaped with noodles
            box("griddle", "griddle", (1.4, 0.45, 0.06), (*local(x, z, th, 0, 0.3), top + 0.02), th)
            blob("noodles", "straw", 0.28, (*local(x, z, th, -0.2, 0.3), top + 0.08), sub=1, scale=(1.8, 1.0, 0.3))
            blob("cabbage", "cabbage", 0.12, (*local(x, z, th, 0.45, 0.3), top + 0.1), sub=1)


def masks(x, z, th, y, cols=6, rows=2, lf=-0.38):
    """Festival masks hung in rows on a board: foxes, fire-men, demons, tengu, heroes in blue and yellow."""
    box("mask_board", "wood_dark", (cols * 0.32 + 0.1, 0.06, rows * 0.36 + 0.2), (*local(x, z, th, 0, lf - 0.05), y + 1.25 + rows * 0.18), th)
    faces = ("fox_white", "mask_red", "mask_skin", "mask_blue", "mask_yellow", "fox_white", "mask_red")
    for r in range(rows):
        for k in range(cols):
            key = faces[(k + r * 3) % len(faces)]
            px, pz = local(x, z, th, -(cols - 1) * 0.16 + k * 0.32, lf)
            hy = y + 1.35 + r * 0.36
            blob("mask", key, 0.13, (px, pz, hy), sub=1, scale=(0.95, 0.45, 1.1))
            if key == "fox_white":
                for side in (-1, 1):
                    cylinder("mask_ear", "mask_red", 0.035, 0.1, (*local(px, pz, th, side * 0.07, 0.02), hy + 0.1), segs=5, r2=0.004, smooth=False)
            elif key == "mask_red":  # the tengu's long nose
                rod("mask_nose", "mask_red", 0.03, 0.16, (*local(px, pz, th, 0, 0.05), hy), th, 0.3, segs=5)
            elif key == "mask_skin":  # the fire-man's pursed mouth
                blob("mask_mouth", "black", 0.03, (*local(px, pz, th, 0.03, 0.06), hy - 0.05), sub=1)


def mask_shop(x, z, th):
    """The mask stall: a big stall walled with masks, rows and rows of them, lit by bulbs."""
    fest_stall(x, z, th, "masks", ("nobori_white", "kasa_indigo"))
    y = height(x, z)
    for side in (-1, 1):  # boards of masks either side
        px, pz = local(x, z, th, side * 1.75, 0.0)
        for lx in (-0.25, 0.25):
            cylinder("mask_post", "timber", 0.04, 2.2, (*local(px, pz, th, lx, -0.3), y), segs=5, smooth=False)
        masks(px, pz, th, y - 0.25, cols=2, rows=4, lf=-0.25)
        hang(px, pz + 0.0, y + 2.2, "lamp_white")


def lantern_shop(x, z, th):
    """The lantern stall: an open shop hung with paper lanterns in every colour, rows of them under its eave
    and on racks out front."""
    y = height(x, z)
    w, d = 3.4, 2.2
    for lx in (-w / 2, 0, w / 2):
        for lf in (-d / 2, d / 2):
            cylinder("shop_post", "timber", 0.07, 2.5, (*local(x, z, th, lx, lf), y), segs=6, smooth=False)
    box("shop_back", "board_fence", (w, 0.1, 2.4), (*local(x, z, th, 0, -d / 2), y + 1.2), th)
    hip_roof("shop_roof", "tile", w, d, 0.8, (x, z, y + 2.5), th, overhang=0.45)
    box("shop_floor", "wood", (w, d, 0.2), (x, z, y + 0.1), th)
    for r, hy in enumerate((2.15, 1.7, 1.25)):  # three rows of lanterns, every colour
        for k in range(8):
            px, pz = local(x, z, th, -w / 2 + 0.25 + k * (w - 0.5) / 7, d / 2 - 0.2 - r * 0.55)
            hang(px, pz, y + hy, LAMP_COLOURS[(k + r * 3) % len(LAMP_COLOURS)], 1.15)
    for side in (-1, 1):  # racks out front
        rx, rz = local(x, z, th, side * (w / 2 + 0.9), d / 2 + 0.2)
        for lx in (-0.5, 0.5):
            cylinder("rack_post", "bamboo", 0.04, 2.3, (*local(rx, rz, th, lx, 0), y), segs=5, smooth=False)
        for r, hy in enumerate((2.15, 1.55)):
            box("rack_bar", "bamboo", (1.2, 0.04, 0.04), (rx, rz, y + hy + 0.2), th)
            for k in range(3):
                hang(*local(rx, rz, th, -0.35 + k * 0.35, 0), y + hy, LAMP_COLOURS[(k * 2 + r + (side > 0) * 3) % len(LAMP_COLOURS)])
    box("shop_sign", "kanban", (1.4, 0.06, 0.4), (*local(x, z, th, 0, d / 2 + 0.25), y + 2.75), th)
    box("shop_sign_text", "black", (1.0, 0.07, 0.12), (*local(x, z, th, 0, d / 2 + 0.25), y + 2.75), th)


@kit("upper_windows", 1)
def upper_windows(x, z, s=1.0):
    for k in (-1, 0, 1):
        box("mado", "timber", (0.45, 0.04, 0.22), (k * 0.7, 0, 0))


def lit_machiya(x, z, th, w=2.6, d=2.2, shop=True, lamps=True):
    """A town house on the festival night: its rooms lit behind the lattice and the upper windows, and a paper
    lantern at its door."""
    machiya(x, z, th, w=w, d=d, shop=shop)
    y = height(x, z)
    box("glow_room", "window_lit", (w - 0.5, 0.02, 0.95), (*local(x, z, th, 0, d / 2 + 0.008), y + 0.68), th)
    box("glow_upper", "window_lit", (w - 0.9, 0.02, 0.18), (*local(x, z, th, 0, (d - 0.3) / 2 - 0.15 + 0.008), y + 1.95), th)
    if lamps:
        for k in (-1, 1):
            hang(*local(x, z, th, k * (w / 2 - 0.35), d / 2 + 0.45), y + 1.4, "lamp_white")


def drum_at(cx, cz, cy, r, h, th, key, segs=16, band=True):
    """A drum lying on its side, its middle at (cx, cz, cy), its skins facing along th's front."""
    bx, bz = local(cx, cz, th, 0, -h / 2)
    ob = cylinder("taiko", key, r, h, (bx, bz, cy), segs=segs)
    ob.rotation_euler = (math.pi / 2, 0, th)
    if band:  # the drum's two skins, pale against its body
        for e in (-1, 1):
            sx, sz = local(cx, cz, th, 0, e * h / 2 - (0.01 if e > 0 else -0.01) - 0.015)
            sk = cylinder("taiko_skin", "kanban", r * 0.95, 0.03, (sx, sz, cy), segs=segs)
            sk.rotation_euler = (math.pi / 2, 0, th)
    return ob


def big_yagura(x, z):
    """The drum tower in the square: four tall legs, a platform skirted in red and white, its drum and its
    roof, lanterns all round its edge (the lines of lanterns out from its top are strung by the square)."""
    y = height(x, z)
    for lx in (-1.7, 1.7):
        for lf in (-1.7, 1.7):
            cylinder("yagura_leg", "timber", 0.15, 5.0, (x + lx, z + lf, y), segs=6, smooth=False)
    for hy in (1.2, 2.3):
        for side in (-1.7, 1.7):
            box("yagura_brace", "timber", (3.4, 0.08, 0.1), (x, z + side, y + hy), 0.0)
            box("yagura_brace", "timber", (0.08, 3.4, 0.1), (x + side, z, y + hy), 0.0)
    box("yagura_stage", "wood", (4.0, 4.0, 0.22), (x, z, y + 3.0), 0.0, bevel=0.03)
    for k in range(16):  # the red-and-white skirt
        side, f = k // 4, (k % 4 + 0.5) / 4 - 0.5
        lx, lf = ((f * 4.0, 2.0), (2.0, f * 4.0), (f * 4.0, -2.0), (-2.0, f * 4.0))[side]
        box("yagura_skirt", "kohaku_red" if k % 2 else "nobori_white", (1.0 if side % 2 == 0 else 0.04, 0.04 if side % 2 == 0 else 1.0, 1.1),
            (x + lx, z + lf, y + 2.4), 0.0)
    for lx, lf in ((-1.8, -1.8), (1.8, -1.8), (1.8, 1.8), (-1.8, 1.8)):
        cylinder("yagura_post", "timber", 0.07, 1.9, (x + lx, z + lf, y + 3.1), segs=6, smooth=False)
    box("yagura_rail", "torii", (3.7, 3.7, 0.08), (x, z, y + 3.75), 0.0)
    drum_at(x, z, y + 3.85, 0.55, 0.9, 0.3, "kohaku_red")
    hip_roof("yagura_roof", "tile", 3.8, 3.8, 1.3, (x, z, y + 5.0), 0.0, overhang=0.55)
    for k in range(16):  # lanterns all round under the platform
        side, f = k // 4, (k % 4 + 0.5) / 4 - 0.5
        lx, lf = ((f * 4.2, 2.25), (2.25, f * 4.2), (f * 4.2, -2.25), (-2.25, f * 4.2))[side]
        hang(x + lx, z + lf, y + 1.55, "chochin" if k % 2 else "lamp_white", 1.2)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        hang(x + math.cos(a) * 2.9, z + math.sin(a) * 2.9, y + 4.75, "lamp_white", 1.3)
    for k in range(9):  # a ladder up the back
        box("ladder", "timber", (0.6, 0.06, 0.06), (x, z - 2.3, y + 0.3 + k * 0.33), 0.0)
    return y + 6.1


def drum_stage(x, z, th):
    """The drum stage: a raised stage under a deep roof, its great drums on their stands, red-and-white bunting
    and lanterns along the eaves."""
    y = height(x, z)
    w, d = 5.6, 3.6
    box("stage_floor", "wood", (w, d, 0.9), (x, z, y + 0.45), th, bevel=0.03)
    for k in range(12):
        lx = -w / 2 + (k + 0.5) * w / 12
        box("stage_skirt", "kohaku_red" if k % 2 else "nobori_white", (w / 12, 0.03, 0.8), (*local(x, z, th, lx, d / 2 + 0.02), y + 0.45), th)
    for lx in (-w / 2, -w / 6, w / 6, w / 2):
        for lf in (-d / 2, d / 2):
            cylinder("stage_pillar", "torii", 0.1, 2.5, (*local(x, z, th, lx, lf), y + 0.9), segs=8)
    box("stage_back", "kohaku_red", (w, 0.05, 2.3), (*local(x, z, th, 0, -d / 2 + 0.05), y + 2.05), th)
    hip_roof("stage_roof", "copper", w, d, 1.4, (x, z, y + 3.4), th, overhang=0.8)
    box("stage_beam", "torii", (w + 0.2, d + 0.2, 0.16), (x, z, y + 3.35), th)
    for k, (lx, r) in enumerate(((-1.6, 0.48), (0.0, 0.7), (1.6, 0.48))):  # the drums, the great one in the middle
        cx, cz = local(x, z, th, lx, 0.1)
        box("drum_stand", "wood_dark", (r * 1.6, 0.4, 0.5), (cx, cz, y + 1.15), th)
        drum_at(cx, cz, y + 1.4 + r, r, r * 1.3, th, "wood")
        drum_at(cx, cz, y + 1.4 + r, r * 0.97, r * 1.34, th, "kanban", segs=16, band=False)
        drum_at(cx, cz, y + 1.4 + r, r * 1.03, 0.12, th, "kohaku_red", band=False)
    for k in range(9):  # lanterns along the front eave
        lx = -w / 2 + 0.2 + k * (w - 0.4) / 8
        hang(*local(x, z, th, lx, d / 2 + 0.6), y + 3.0, "chochin" if k % 2 else "lamp_white")
    for e in (-1, 1):
        nobori(*local(x, z, th, e * (w / 2 + 0.7), d / 2 + 0.3), th, "nobori_red" if e > 0 else "nobori_indigo")


def pagoda(x, z, s=1.0):
    """A five-storey pagoda, lit up for the festival: a stone base, five storeys under wide tiled eaves, the
    bronze spire with its rings, and lanterns at the eaves' corners."""
    y = height(x, z)
    box("pagoda_base", "stone", (4.6 * s, 4.6 * s, 0.6 * s), (x, z, y + 0.2 * s), 0.0, bevel=0.05)
    h = y + 0.5 * s
    for k in range(5):
        w = (3.0 - k * 0.3) * s
        box("pagoda_storey", "torii", (w * 0.72, w * 0.72, 1.15 * s), (x, z, h + 0.57 * s), 0.0)
        box("pagoda_wall", "plaster", (w * 0.74, w * 0.5, 0.6 * s), (x, z, h + 0.6 * s), 0.0)
        box("pagoda_wall", "plaster", (w * 0.5, w * 0.74, 0.6 * s), (x, z, h + 0.6 * s), 0.0)
        box("pagoda_doors", "window_lit", (w * 0.3, w * 0.76, 0.42 * s), (x, z, h + 0.55 * s), 0.0)
        box("pagoda_doors", "window_lit", (w * 0.76, w * 0.3, 0.42 * s), (x, z, h + 0.55 * s), 0.0)
        hip_roof("pagoda_roof", "tile", w, w, 0.55 * s, (x, z, h + 1.15 * s), 0.0, overhang=0.85 * s)
        for cx, cz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            hang(x + cx * (w / 2 + 0.6 * s), z + cz * (w / 2 + 0.6 * s), h + 0.95 * s, "lamp_yellow", 0.9 * s)
        h += 1.45 * s
    cylinder("spire", "copper", 0.09 * s, 3.2 * s, (x, z, h), segs=8)
    for k in range(7):
        cylinder("spire_ring", "gold", 0.24 * s, 0.07 * s, (x, z, h + 0.6 * s + k * 0.3 * s), segs=10)
    blob("spire_jewel", "gold", 0.16 * s, (x, z, h + 3.3 * s), sub=1)


def mikoshi(x, z, th):
    """The portable shrine, out for the festival on its stand: gold and black lacquer, its carrying poles, the
    golden phoenix on its roof."""
    y = height(x, z)
    box("mikoshi_stand", "wood_dark", (2.6, 1.6, 0.5), (x, z, y + 0.25), th)
    for lf in (-0.5, 0.5):
        box("mikoshi_pole", "wood", (3.8, 0.12, 0.12), (*local(x, z, th, 0, lf), y + 0.62), th)
    box("mikoshi_base", "black", (1.2, 1.2, 0.25), (x, z, y + 0.8), th)
    box("mikoshi_body", "gold", (0.85, 0.85, 0.75), (x, z, y + 1.3), th)
    box("mikoshi_rail", "kohaku_red", (1.1, 1.1, 0.06), (x, z, y + 0.98), th)
    hip_roof("mikoshi_roof", "black", 0.85, 0.85, 0.45, (x, z, y + 1.68), th, overhang=0.32)
    blob("phoenix", "gold", 0.16, (x, z, y + 2.25), sub=1, scale=(1.4, 0.6, 1.2))
    for k in range(4):
        a = th + k * math.pi / 2 + math.pi / 4
        cylinder("mikoshi_tassel", "kohaku_red", 0.04, 0.35, (x + math.cos(a) * 0.68, z + math.sin(a) * 0.68, y + 1.45), segs=5)


def lantern_rack(x, z, th, n=8):
    """A frame of votive lanterns (kento) beside the shrine's approach: two rows of white lanterns."""
    y = height(x, z)
    w = n * 0.42
    for lx in (-w / 2, w / 2):
        cylinder("rack_post", "timber", 0.06, 2.8, (*local(x, z, th, lx, 0), y), segs=6, smooth=False)
    for hy in (2.55, 1.85):
        box("rack_bar", "timber", (w + 0.2, 0.06, 0.06), (x, z, y + hy + 0.2), th)
        for k in range(n):
            hang(*local(x, z, th, -w / 2 + 0.21 + k * 0.42, 0), y + hy, "lamp_white", 1.05)
    gable_roof("rack_roof", "tile", w + 0.2, 0.4, 0.2, (x, z, y + 2.9), th, overhang=0.12)


def yakatabune(x, z, th, y=-0.3):
    """A pleasure boat on the river: a long covered boat, its paper windows lit, lanterns along its eaves."""
    rot = -th
    hull = blob("yakata_hull", "wood_dark", 0.5, (x, z, y + 0.05), sub=2, scale=(6.0, 1.6, 0.55))
    hull.rotation_euler = (0, 0, rot)
    box("yakata_deck", "wood", (5.6, 1.4, 0.08), (x, z, y + 0.3), rot)
    box("yakata_cabin", "window_lit", (4.2, 1.25, 0.8), (x, z, y + 0.74), rot)
    for k in range(8):
        bx, bz = x + math.cos(th) * (-1.9 + k * 0.54), z + math.sin(th) * (-1.9 + k * 0.54)
        box("yakata_post", "timber", (0.06, 1.3, 0.85), (bx, bz, y + 0.76), rot)
    gable_roof("yakata_roof", "wood_dark", 4.6, 1.3, 0.35, (x, z, y + 1.16), rot, overhang=0.2)
    for k in range(9):
        for side in (-1, 1):
            bx = x + math.cos(th) * (-2.2 + k * 0.55) - math.sin(th) * side * 0.85
            bz = z + math.sin(th) * (-2.2 + k * 0.55) + math.cos(th) * side * 0.85
            hang(bx, bz, y + 1.02, "chochin", 0.8)


def goza(x, z, th, w=1.8, d=1.4):
    """A straw mat spread out to watch from, with a lantern and a little picnic on it."""
    y = height(x, z)
    box("goza", "goza", (w, d, 0.03), (x, z, y + 0.02), th)
    box("goza_edge", "kasa_indigo", (w + 0.04, 0.06, 0.035), (*local(x, z, th, 0, d / 2), y + 0.02), th)
    box("goza_edge", "kasa_indigo", (w + 0.04, 0.06, 0.035), (*local(x, z, th, 0, -d / 2), y + 0.02), th)
    box("bento", random.choice(("kohaku_red", "black")), (0.3, 0.22, 0.1), (*local(x, z, th, -0.3, 0.1), y + 0.07), th)
    cylinder("ramune", "chime", 0.04, 0.22, (*local(x, z, th, 0.25, -0.2), y + 0.04), segs=6)
    box("float_light", "andon", (0.2, 0.2, 0.28), (*local(x, z, th, 0.6, 0.35), y + 0.16), th)


def launch_racks(x, z, th):
    """Where the fireworks go up from: wooden racks of launch tubes behind a fence, a hut, sandbags."""
    y = height(x, z)
    for k in range(4):
        rx, rz = local(x, z, th, -2.4 + k * 1.6, 0)
        box("rack", "wood_dark", (1.2, 0.8, 0.4), (rx, rz, y + 0.2), th)
        for i in range(3):
            for j in range(2):
                cylinder("tube", "black", 0.1, 0.8, (*local(rx, rz, th, -0.35 + i * 0.35, -0.18 + j * 0.36), y + 0.35), segs=8)
    fence(local(x, z, th, -4.0, 2.0), local(x, z, th, 4.0, 2.0), key="timber")
    hx, hz = local(x, z, th, 4.8, -1.0)
    house(hx, hz, th, w=1.8, d=1.4, h=1.3)
    for k in range(5):
        blob("sandbag", "goza", 0.22, (*local(x, z, th, -3.0 + k * 1.4, 1.3), y + 0.15), sub=1, scale=(1.5, 1.0, 0.6))


def float_stall(x, z, th):
    """The stall that hands out the floating lanterns at the river: lanterns stacked on its counter, unlit, and
    a few lit, ready to go."""
    fest_stall(x, z, th, "none", ("nobori_white", "kasa_indigo"))
    y = height(x, z)
    for k in range(6):
        px, pz = local(x, z, th, -0.75 + k * 0.3, 0.3)
        box("float_light", "andon" if k % 2 else "shoji", (0.2, 0.2, 0.24), (px, pz, y + 0.98), th)


def big_bridge(cx, cz, hd, half):
    """The great red arched bridge over the river: planks rising in an arch, red railings with bronze caps on
    their posts, lanterns on poles at its ends and its crown."""
    n = 22
    for k in range(n):
        s = (k + 0.5) / n * 2 - 1
        x, z = cx + math.cos(hd) * s * half, cz + math.sin(hd) * s * half
        box("bridge_plank", "wood", (2 * half / n + 0.03, 2.6, 0.14), (x, z, bridge_y(s) - 0.07), -hd,
            tilt=0.0)
    for side in (-1, 1):
        prev = None
        for k in range(n + 1):
            s = k / n * 2 - 1
            x = cx + math.cos(hd) * s * half - math.sin(hd) * side * 1.25
            z = cz + math.sin(hd) * s * half + math.cos(hd) * side * 1.25
            yb = bridge_y(s)
            if k % 2 == 0:
                cylinder("bridge_post", "torii", 0.07, 0.85, (x, z, yb - 0.05), segs=8, smooth=False)
                if k % 6 == 0:
                    blob("giboshi", "copper", 0.1, (x, z, yb + 0.85), sub=1, scale=(1, 1, 1.4))
            if prev:
                px, pz, py = prev
                seg = math.hypot(x - px, z - pz)
                rod("bridge_rail", "torii", 0.05, math.hypot(seg, yb - py), (px, pz, py + 0.72), hd, math.atan2(yb - py, seg), segs=6)
            prev = (x, z, yb)
        for s in (-1, 0, 1):  # lanterns on poles at the ends and over the crown
            x = cx + math.cos(hd) * s * (half + 0.3) - math.sin(hd) * side * 1.45
            z = cz + math.sin(hd) * s * (half + 0.3) + math.cos(hd) * side * 1.45
            yb = bridge_y(s * 0.98)
            cylinder("bridge_lamp_pole", "timber", 0.04, 1.7, (x, z, yb), segs=5, smooth=False)
            hang(x, z, yb + 1.55, "chochin", 1.1)
    for e in (-1, 1):  # the stone abutments either end
        x, z = cx + math.cos(hd) * e * (half + 0.2), cz + math.sin(hd) * e * (half + 0.2)
        box("abutment", "stone_dark", (1.0, 3.0, 1.0), (x, z, height(x, z) - 0.3), -hd)


# ---------------------------------------------------------------- the bridge's arch, for the walk over it

BIG_BRIDGE = {}


def bridge_y(s):
    """The deck's height at s (-1 to 1 along the bridge)."""
    return 0.25 + 1.0 * math.cos(s * math.pi / 2) ** 0.8


_walk_height = walk_height


def walk_height(x, z):
    if BIG_BRIDGE:
        cx, cz, hd, half = BIG_BRIDGE["at"]
        along_ = (x - cx) * math.cos(hd) + (z - cz) * math.sin(hd)
        off = abs(-(x - cx) * math.sin(hd) + (z - cz) * math.cos(hd))
        if abs(along_) < half and off < 1.6:
            return max(bridge_y(along_ / half) + 0.04, height(x, z))
    return _walk_height(x, z)


# ---------------------------------------------------------------- the light on the ground

# Lanes of town houses in front, paths behind: shared by the ground's light and the dressing.
LANES = [
    [(-31, 7), (-30, 20), (-29, 33), (-28, 47)],
    [(-3, 4), (-2, 16), (0, 30), (2, 47)],
    [(13, 0), (16, 14), (20, 30), (23, 47)],
    [(-40, 22), (-24, 21), (-8, 19), (8, 18), (24, 14), (34, 10)],
    [(-36, 41), (-18, 40), (0, 39), (16, 37), (34, 34)],
]
APPROACH = [(-5, -4.5), (-5.5, -16), (-6, -28)]  # to the festival's shrine
TEMPLE_PATH = [(-40, 4), (-41, -10), (-43, -26)]  # to the pagoda
PLAZA = (23.0, -30.0)
GLOW = {}
LIT_ZONES = ("gate", "street", "plaza", "riverside", "lanes", "promenade", "hill", "shrine")


def _glow_map():
    """How much lamplight falls on the ground, on a 1 m grid (computed once): along the festival's road and
    lanes, in the square, round the shrine, on the river's banks."""
    lines = [(APPROACH, 3.0, 0.6), (TEMPLE_PATH, 2.6, 0.45)] + [(ln, 3.2, 0.5) for ln in LANES]
    for x in range(int(X0), int(X1) + 1):
        for z in range(int(Z0), int(Z1) + 1):
            g = 0.0
            rd = dist_to(road, x, z)
            zone, w = zone_at(x, z)
            if rd < 6 and zone in LIT_ZONES:
                g = max(g, smoothstep(6.0, 1.0, rd) * (0.85 if zone in ("street", "plaza", "gate") else 0.55))
            for ln, r, s in lines:
                if abs(x - ln[0][0]) < 60:
                    d = dist_to(ln, x, z)
                    if d < r:
                        g = max(g, smoothstep(r, 0.5, d) * s)
            dp = math.hypot(x - PLAZA[0], z - PLAZA[1])
            if dp < 14:
                g = max(g, smoothstep(14, 4, dp) * 1.0)
            if 0 < dist_to(river, x, z) - RIVER_W < 3.5 and z > -6:
                g = max(g, 0.45)
            GLOW[(x, z)] = g


def glow_at(x, z):
    if not GLOW:
        _glow_map()
    x0, z0 = math.floor(x), math.floor(z)
    fx, fz = x - x0, z - z0
    g = lambda a, b: GLOW.get((a, b), 0.0)
    return (g(x0, z0) * (1 - fx) + g(x0 + 1, z0) * fx) * (1 - fz) + (g(x0, z0 + 1) * (1 - fx) + g(x0 + 1, z0 + 1) * fx) * fz


_ground_colour = ground_colour
_WARM = Vector(hexcol("#ffb866")[:3])


def ground_colour(x, z, h):
    c = _ground_colour(x, z, h)
    g = glow_at(x, z)
    if g > 0:
        c = c.lerp(_WARM, min(0.75, g * 0.62))
    return c


# ---------------------------------------------------------------- the grass: more of it, for a bigger town

def ground_cover():
    """Grass and little flowers everywhere but the roads, the water and the bare (paved, trodden) ground."""
    for _ in range(int(9000 * W * D / 16000)):
        x, z = random.uniform(X0 + 0.5, X1 - 0.5), random.uniform(Z0 + 0.5, Z1 - 0.5)
        if dist_to(road, x, z) < 1.3 or water_dist(x, z) < RIVER_W + 0.6 or pond_dist(x, z) < 0.6:
            continue
        if any(math.hypot(x - ox, z - oz) < orr * 0.8 for ox, oz, orr in OCC):
            continue
        zone, w = zone_at(x, z)
        zd = ZONE_BY_ID.get(zone, {})
        if zd.get("bare") and w > 0.4:
            continue
        if RIM and height(x, z) > RIM["h"] * 0.55:
            continue
        key = zd.get("grass", "grass") if w > 0.35 else "grass"
        y = height(x, z)
        PLACED.append((key, random.randrange(3), x, y, z, random.uniform(0, 2 * math.pi), random.uniform(0.85, 1.15)))
        if random.random() < zd.get("flowers", 0.03):
            PLACED.append((random.choice(zd.get("flower_kinds", ["clover"])), 0, x + 0.12, y, z, 0.0, 1.0))


# ---------------------------------------------------------------- the town

def slabs_along(pts, half=3, every=4, keys=("slab", "slab_dark")):
    for i in range(0, len(pts), every):
        x0, z0 = pts[i]
        if water_dist(x0, z0) < RIVER_W + 1.5:
            continue
        hd = heading(pts, i)
        nx, nz = -math.sin(hd), math.cos(hd)
        for j in range(-half, half + 1):
            sx, sz = x0 + nx * j * 0.97 + random.uniform(-0.03, 0.03), z0 + nz * j * 0.97
            if water_dist(sx, sz) < RIVER_W + 1.0:
                continue
            box("slab", keys[0] if (i // every + j) % 3 else keys[1], (round(0.95 + random.uniform(-0.04, 0.03), 2), 0.92, 0.06),
                (sx, sz, height(sx, sz) + random.uniform(0.0, 0.025)), -hd)


def house_rows(line, offs=(3.4,), step=3.3, shop=False, lamps=True, skip=None, w=(2.3, 2.8)):
    """Town houses facing a lane on both sides, lit for the night."""
    pts = resample(catmull([tuple(p) for p in line]), 0.25)
    n = max(1, int(step / 0.25))
    for k in range(0, len(pts), n):
        x0, z0 = pts[k]
        hd = heading(pts, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        for side in (1, -1):
            for off in offs:
                bx, bz = x0 + nx * side * off, z0 + nz * side * off
                if skip and skip(bx, bz):
                    continue
                if not free(bx, bz, 1.3, 2.6):
                    continue
                th = facing(-nx * side, -nz * side)
                ww = random.uniform(*w)
                if random.random() < 0.18:
                    kura(bx, bz, th, w=ww, d=2.0, h=2.2)
                else:
                    lit_machiya(bx, bz, th, w=ww, d=2.1, shop=shop and random.random() < 0.6, lamps=lamps)
                OCC.append((bx, bz, 1.6))
    return pts


def lane(line, every=6.0, slab=True):
    """A lane between the houses: paving, houses either side, lanterns strung across it."""
    pts = resample(catmull([tuple(p) for p in line]), 0.25)
    if slab:
        slabs_along(pts, half=1, every=4)
    for x, z in pts[::4]:
        OCC.append((x, z, 1.3))
    house_rows(line, offs=(3.0,), step=3.0)
    n = int(every / 0.25)
    for k in range(n // 2, len(pts), n):
        x0, z0 = pts[k]
        hd = heading(pts, k)
        nx, nz = -math.sin(hd), math.cos(hd)
        a, b = (x0 + nx * 1.75, z0 + nz * 1.75), (x0 - nx * 1.75, z0 - nz * 1.75)
        lamp_string(a, b, height(*a) + 2.6, height(*b) + 2.6, gap=0.7, sag=0.25, keys=("lamp_white", "chochin"))
    return pts


def street_of_stalls(i0, i1, kinds, poles_every=4.0, gap=2.3, off=2.45, houses=(5.4, 9.2), slabs=True, criss=True):
    """The festival street along the road between two road points: paving wall to wall, stalls shoulder to
    shoulder on both sides, lit town houses behind them, and over it all strings of lanterns criss-crossing
    from poles either side."""
    pts = road[i0:i1]
    if slabs:
        slabs_along(pts, half=3)
    for x, z in pts[::4]:
        OCC.append((x, z, 1.2))
    n = max(1, round(gap / 0.25))
    for k, i in enumerate(range(i0, i1, n)):
        x0, z0 = road[i]
        hd, nx, nz = across(i)
        for side in (1, -1):
            sx, sz = x0 + nx * side * off, z0 + nz * side * off
            if free(sx, sz, 0.9, off - 1.0):
                # Widen the pavement in front of the visitor.
                offset = 0.0
                if nz * side > 0.45:
                    offset = min(1.65, max(0.0, houses[0] - off - 2.05)) if houses else 1.15
                    if abs(sx - place_at("Drum stage")[0]) < 2.0:
                        offset = 1.65
                fest_stall(sx, sz + offset, facing(-nx * side, -nz * side), kinds[(k * 2 + (side > 0)) % len(kinds)])
                OCC.append((sx, sz, 1.1))
    m = max(1, round(9.0 / 0.25))
    for k, i in enumerate(range(i0, i1, m)):
        x0, z0 = road[i]
        hd, nx, nz = across(i)
        for side in (1, -1):
            for row, o in enumerate(houses):
                bx, bz = x0 + nx * side * o, z0 + nz * side * o
                if free(bx, bz, 1.4, o - 1.6):
                    lit_machiya(bx, bz, facing(-nx * side, -nz * side), w=2.6 + random.uniform(-0.2, 0.4), d=2.3, shop=row == 0)
                    OCC.append((bx, bz, 1.7))
    if criss:
        tops = []
        p = max(1, round(poles_every / 0.25))
        for i in range(i0, i1, p):
            x0, z0 = road[i]
            hd, nx, nz = across(i)
            pair = []
            for side in (1, -1):
                px, pz = x0 + nx * side * 3.55, z0 + nz * side * 3.55
                if any(math.hypot(px - ox, pz - oz) < orr * 0.6 for ox, oz, orr in OCC) or water_dist(px, pz) < RIVER_W + 0.5:
                    pair.append(None)
                else:
                    pair.append((px, pz, pole(px, pz, 7.25 if x0 < 38 else 3.7)))
            tops.append(pair)
        for k, (l, r) in enumerate(tops):
            if l and r:
                lamp_string(l[:2], r[:2], l[2], r[2], sag=0.5)
            if k + 1 < len(tops):
                l2, r2 = tops[k + 1]
                if not (l and r and l2 and r2):
                    for a_, b_ in ((l, l2), (r, r2)):
                        if a_ and b_:
                            lamp_string(a_[:2], b_[:2], a_[2], b_[2], sag=0.3, keys=("chochin",))
                    continue
                lamp_string(l[:2], r2[:2], l[2] - 0.1, r2[2] - 0.1, sag=0.6, keys=("lamp_white", "chochin"))
                lamp_string(r[:2], l2[:2], r[2] - 0.1, l2[2] - 0.1, sag=0.6)
                lamp_string(l[:2], l2[:2], l[2], l2[2], sag=0.3, keys=("chochin",))
                lamp_string(r[:2], r2[:2], r[2], r2[2], sag=0.3, keys=("chochin",))


FEST = ("goldfish", "apple", "takoyaki", "yoyo", "kakigori", "shooting", "cotton", "yakisoba")


def dress_festival_town():
    """The Night Festival, the fifth town: in at dusk under the great festival gate, past the arbour of wind
    chimes, the four great lanterns of the seasons and the lantern stall, into the festival street of stalls
    under criss-crossing lanterns, the mask stall and the square of the drum tower with its drum stage; over the
    great red bridge, up the path of riddle lanterns to Fireworks Hill, and down to the river at the festival's
    end, where the floating lanterns drift away. Behind it the shrine and the pagoda, in front the lanes of town
    houses, the paddies with their fireflies and the promenade by the river with its lantern boats."""
    # ---------------- The great bridge first, so everything keeps clear of it.
    best = min(range(len(road)), key=lambda i: dist_to(river, *road[i]))
    bx, bz = road[best]
    hd = heading(road, best)
    half = RIVER_W + 2.6
    BIG_BRIDGE["at"] = (bx, bz, hd, half)
    big_bridge(bx, bz, hd, half)
    for s in range(-3, 4):
        OCC.append((bx + math.cos(hd) * s * half / 3, bz + math.sin(hd) * s * half / 3, 2.2))

    # ---------------- The way in at dusk: the great gate, banners, the arbour of wind chimes.
    gi = ri(-72, 19)
    ghd, gnx, gnz = across(gi)
    festival_gate(road[gi][0], road[gi][1], ghd)
    ax, az, ath = beside("Evening sky", 3.6, 1)
    chime_arbour(ax, az + 1.3, ath)
    OCC.append((ax, az, 3.0))
    for k in range(3):  # a few stalls already, along the way in
        sx, sz, sth = beside("Evening sky", 2.5, -1)
        sx, sz = local(sx, sz, sth, -3.5 + k * 2.4, 0)
        if free(sx, sz, 0.9, 1.4):
            fest_stall(sx, sz, sth, ("kakigori", "cotton", "apple")[k])
            OCC.append((sx, sz, 1.1))
    wx, wz, wth = beside("Evening sky", 7.5, 1)
    if free(wx, wz, 1.0, 3):
        box("bench", "wood", (1.8, 0.5, 0.42), (wx, wz, height(wx, wz) + 0.21), wth)
        OCC.append((wx, wz, 1.0))

    # ---------------- The four great lanterns of the seasons, in a row by the road on their own paved square.
    li = ri(*place_at("Lanterns of the seasons"))
    lhd, lnx, lnz = across(li)
    sq_x, sq_z = road[li][0] + lnx * 5.2, road[li][1] + lnz * 5.2
    sq_th = facing(-lnx, -lnz)
    for a in range(-5, 6):
        for b_ in range(-3, 4):
            px, pz = local(sq_x, sq_z, sq_th, a * 0.9, b_ * 0.9)
            box("slab", "slab" if (a + b_) % 3 else "slab_dark", (0.86, 0.86, 0.06), (px, pz, height(px, pz) + 0.01), sq_th)
    for k, (season, key) in enumerate((("spring", "lamp_pink"), ("summer", "lamp_blue"), ("autumn", "lamp_orange"), ("winter", "lamp_white"))):
        px, pz = local(sq_x, sq_z, sq_th, -3.6 + k * 2.4, -0.6)
        season_lantern(px, pz, sq_th, key, season)
        OCC.append((px, pz, 1.4))
    for k in range(5):
        for e in (-1, 1):
            OCC.append((*local(sq_x, sq_z, sq_th, -4.5 + k * 2.2, e * 2.2), 1.2))

    # ---------------- The lantern stall.
    lx_, lz_, lth = beside("Lantern stall", 4.0, 1)
    lantern_shop(lx_, lz_ + 1.85, lth)
    OCC.append((lx_, lz_, 3.4))

    # ---------------- The mask stall.
    mx, mz, mth = beside("Mask stall", 2.7, 1)
    mask_shop(mx, mz + 1.64, mth)
    OCC.append((mx, mz, 2.6))

    # ---------------- The square: the drum tower, lines of lanterns out from it to a ring of poles, stalls round
    # its edge facing in, and the drum stage by the road.
    px_, pz_ = PLAZA
    dx, dz, dth = beside("Drum stage", 4.6, -1)
    drum_stage(dx, dz, dth)
    OCC.append((dx, dz, 3.4))
    for a in range(-20, 21):
        for b_ in range(-20, 21):
            x, z = px_ + a * 0.6, pz_ + b_ * 0.6
            if math.hypot(x - px_, z - pz_) < 11.5 and random.random() < 0.45:
                box("plaza_slab", "slab" if random.random() < 0.6 else "slab_dark", (0.55, 0.55, 0.05),
                    (x, z, height(x, z) + 0.01), random.uniform(-0.05, 0.05))
    top = big_yagura(px_, pz_)
    OCC.append((px_, pz_, 3.2))
    ring = []
    for k in range(18):
        a = k / 18 * 2 * math.pi
        x, z = px_ + math.cos(a) * 10.5, pz_ + math.sin(a) * 10.5
        if dist_to(road, x, z) < 2.5 or any(math.hypot(x - ox, z - oz) < orr * 0.8 for ox, oz, orr in OCC):
            continue
        ring.append((x, z, pole(x, z, 3.4)))
        lamp_string((px_ + math.cos(a) * 0.6, pz_ + math.sin(a) * 0.6), (x, z), top, ring[-1][2], gap=0.8, sag=0.7,
                    keys=("chochin", "lamp_white", "lamp_yellow"))
        OCC.append((x, z, 0.6))
    for (ax_, az_, ay), (bx_, bz_, by) in zip(ring, ring[1:] + ring[:1]):
        if math.hypot(ax_ - bx_, az_ - bz_) < 6:
            lamp_string((ax_, az_), (bx_, bz_), ay, by, gap=0.8, sag=0.35, keys=("lamp_white",))
    for k in range(12):  # stalls round the back of the square, facing in
        a = math.pi + 0.35 + k / 11 * (math.pi - 0.7)
        x, z = px_ + math.cos(a) * 13.2, pz_ + math.sin(a) * 13.2
        if free(x, z, 0.9, 1.6):
            fest_stall(x, z, facing(px_ - x, pz_ - z), FEST[(k + 3) % len(FEST)])
            OCC.append((x, z, 1.2))

    # ---------------- The festival's shrine behind the street: its torii, the approach of lanterns, votive lantern
    # racks, the hall, the portable shrine out on its stand.
    ap = resample(catmull(APPROACH), 0.25)
    slabs_along(ap, half=1, every=4)
    for x, z in ap[::4]:
        OCC.append((x, z, 1.5))
    torii(ap[12][0], ap[12][1], heading(ap, 12) + math.pi / 2, s=1.5)
    for k in range(20, len(ap) - 4, 14):
        x, z = ap[k]
        h_ = heading(ap, k)
        nx, nz = -math.sin(h_), math.cos(h_)
        for side in (1, -1):
            tx, tz = x + nx * side * 1.8, z + nz * side * 1.8
            if k % 28 == 20:
                toro(tx, tz, 1.15)
            else:
                cylinder("pole", "timber", 0.05, 2.4, (tx, tz, height(tx, tz)), segs=6, smooth=False)
                hang(tx, tz, height(tx, tz) + 2.2, "lamp_white", 1.2)
    for side in (1, -1):
        h_ = heading(ap, len(ap) // 2)
        nx, nz = -math.sin(h_), math.cos(h_)
        x, z = ap[len(ap) // 2]
        lantern_rack(x + nx * side * 3.4, z + nz * side * 3.4, facing(-nx * side, -nz * side))
        OCC.append((x + nx * side * 3.4, z + nz * side * 3.4, 2.0))
    hx, hz = -6.0, -35.5
    shrine_hall(hx, hz, facing(0, 1), w=5.4, d=4.0)
    tamagaki(hx, hz + 0.3, 11.5, 9.0, facing(0, 1), gap=2.6)
    OCC.append((hx, hz, 5.6))
    mikoshi(hx + 3.8, hz + 6.6, facing(-0.3, 1))
    OCC.append((hx + 3.8, hz + 6.6, 2.0))
    for side in (-1, 1):
        toro(hx + side * 2.6, hz + 5.4, 1.25)
        hang(hx + side * 2.2, hz + 2.6, height(hx, hz) + 2.5, "lamp_white", 1.4)
    sacred_tree(hx - 8.5, hz + 2.0)
    OCC.append((hx - 8.5, hz + 2.0, 3.0))

    # ---------------- The pagoda on its hill, behind the way in, and the lantern-lit path up to it.
    pg = (-44.0, -38.0)
    pagoda(*pg, s=1.35)
    OCC.append((*pg, 4.0))
    tp = resample(catmull(TEMPLE_PATH), 0.25)
    slabs_along(tp, half=1, every=4, keys=("step_stone", "slab_dark"))
    for x, z in tp[::4]:
        OCC.append((x, z, 1.4))
    for k in range(6, len(tp), 16):
        x, z = tp[k]
        h_ = heading(tp, k)
        nx, nz = -math.sin(h_), math.cos(h_)
        for side in (1, -1):
            toro(x + nx * side * 1.5, z + nz * side * 1.5, 1.0)
    for k in range(10):
        a = k / 10 * 2 * math.pi
        x, z = pg[0] + math.cos(a) * 5.2, pg[1] + math.sin(a) * 5.2
        if free(x, z, 0.4, 1.0):
            toro(x, z, 1.1)
            OCC.append((x, z, 0.5))
    sx_, sz_ = pg[0] + 7.5, pg[1] + 3.0
    shrine_hall(sx_, sz_, facing(-0.4, 1), w=4.4, d=3.4)
    OCC.append((sx_, sz_, 4.4))

    # ---------------- The lantern path through the woods from the pagoda to the shrine: stone lanterns and paper
    # lanterns on poles, wayside shrines, bamboo, the storehouses of the shrine.
    back = resample(catmull([(-38, -31), (-30, -29), (-22, -31), (-14, -33)]), 0.25)
    slabs_along(back, half=1, every=4, keys=("step_stone", "slab_dark"))
    for x, z in back[::4]:
        OCC.append((x, z, 1.4))
    for k in range(8, len(back), 12):
        x, z = back[k]
        h_ = heading(back, k)
        nx, nz = -math.sin(h_), math.cos(h_)
        for side in (1, -1):
            tx, tz = x + nx * side * 1.5, z + nz * side * 1.5
            if (k // 12) % 2:
                toro(tx, tz, 1.0)
            else:
                cylinder("pole", "timber", 0.05, 2.3, (tx, tz, height(tx, tz)), segs=6, smooth=False)
                hang(tx, tz, height(tx, tz) + 2.1, "lamp_white", 1.2)
            OCC.append((tx, tz, 0.4))
    for x, z, th in ((-30, -26.4, facing(0, -1)), (-22, -35.0, facing(0, 1)), (-34, -34.0, facing(0.3, 1))):
        hokora(x, z, th)
        hang(*local(x, z, th, 0.5, 0.6), height(x, z) + 1.2, "chochin")
        OCC.append((x, z, 0.8))
    for x, z, th in ((-26, -24.0, facing(0, -1)), (-18, -26.0, facing(0, -1)), (-16, -40.0, facing(1, 0))):
        if free(x, z, 1.4, 2.0):
            kura(x, z, th, w=2.6, d=2.0, h=2.3)
            OCC.append((x, z, 1.7))
    for x, z in ((-28, -38), (-24, -42), (-34, -24), (-20, -21)):
        if free(x, z, 2.0, 2.0):
            bamboo_grove(x, z)
            OCC.append((x, z, 2.2))

    # ---------------- Lanes of town houses in front, lit, with lanterns across; the garden pond and its fireflies.
    for ln in LANES:
        lane(ln)

    # ---------------- The festival's street, from the gate to the bridge: stalls, houses and the lanterns over it.
    i_gate, i_street = ri(-69, 18.8), ri(-23, 1.6)
    street_of_stalls(i_gate, ri(-58, 15), ("kakigori", "apple"), gap=3.4, houses=(6.0,))
    street_of_stalls(ri(-58, 15), ri(-40, 7), ("cotton", "yoyo", "shooting"), gap=3.0, houses=(9.5,))
    street_of_stalls(ri(-40, 7), i_street, ("takoyaki", "goldfish", "yakisoba"), gap=2.6, houses=(6.0, 9.6))
    street_of_stalls(i_street, ri(16, -11), FEST, gap=2.3, houses=(5.6, 9.4))
    street_of_stalls(ri(16, -11), ri(36, -12), ("yakisoba", "takoyaki", "kakigori", "goldfish"), gap=2.6, houses=(6.0,))
    pond = PONDS[0]
    pond_life(pond, rocks=22, lilies=14, lotus=6, reeds=10, irises=6)
    fireflies(*pond["at"], 7, 40)
    for a in (0.4, 2.0, 3.6, 5.0):
        rr = pond_radius(a, pond) + 1.6
        x, z = pond["at"][0] + math.cos(a) * rr, pond["at"][1] + math.sin(a) * rr
        if free(x, z, 0.5, 1.5):
            toro(x, z, 1.1)
            OCC.append((x, z, 0.6))

    # ---------------- Behind the street and round the way in: more town, lit.
    house_rows([(-66, 4), (-56, 0), (-44, -6), (-30, -8)], offs=(3.2,), step=3.4)
    house_rows([(-24, -12), (-14, -14)], offs=(3.2,), step=3.4)
    house_rows([(-64, 30), (-50, 27), (-40, 30)], offs=(3.0,), step=3.6)

    # ---------------- Paddies in front of the way in: the water dark, fireflies over it, a farmhouse.
    for k, (cx, cz, w, d) in enumerate(((-66, 39, 7, 5), (-57, 40, 7, 5.5), (-48, 42, 6.5, 5), (-66, 46.5, 7, 4.5),
                                         (-57, 47, 7, 4.5), (-48, 48, 6, 4))):
        if free(cx, cz, 2.0, 2.0):
            paddy(cx, cz, w, d, 0.04 * k)
            for a in range(int(w / 2) + 1):
                for b_ in range(int(d / 2) + 1):
                    OCC.append((cx - w / 2 + a * 2, cz - d / 2 + b_ * 2, 1.4))
    fireflies(-57, 43, 11, 70)
    for x, z, th in ((-72, 31, facing(0.4, -1)), (-40, 46, facing(-0.4, -1))):
        if free(x, z, 1.8, 2.5):
            minka(x, z, th)
            hang(*local(x, z, th, 1.0, 1.7), height(x, z) + 1.3, "lamp_white")
            OCC.append((x, z, 2.4))

    # ---------------- The promenade on the river's near bank: paving, willows, lanterns strung along the bank,
    # stalls facing the water, mats spread out to watch from, the lantern boats moored.
    bank = [(x, z) for x, z, nx, nz in bank_line(-1, 0.5) if -8 < z < 52]
    path = [(x - 2.0, z) for x, z in bank]
    slabs_along(path, half=1, every=4)
    for x, z in path[::4]:
        OCC.append((x, z, 1.3))
    poles_ = []
    for k in range(0, len(path), 8):
        x, z = path[k]
        if free(x - 1.8, z, 0.3, 1.0) or True:
            poles_.append((x - 1.6, z, pole(x - 1.6, z, 3.0)))
    for (ax_, az_, ay), (bx_, bz_, by) in zip(poles_, poles_[1:]):
        lamp_string((ax_, az_), (bx_, bz_), ay, by, gap=0.8, sag=0.35)
    for k in range(4, len(path), 12):
        x, z = path[k]
        if free(x - 5.0, z, 1.0, 1.5):
            fest_stall(x - 5.0, z, facing(1, 0), FEST[k % len(FEST)])
            OCC.append((x - 5.0, z, 1.2))
    for k in range(10, len(path), 18):
        x, z = path[k]
        if free(x - 8.5, z, 1.3, 2.0):
            willow(x - 8.5, z, random.uniform(1.0, 1.2))
            OCC.append((x - 8.5, z, 1.4))
    for k, (x, z) in enumerate(bank[::14]):
        if k % 2 and free(x - 2.0, z, 0.3, 0.5):
            pass
    for z in (6.0, 30.0):
        i = min(range(len(river)), key=lambda j: abs(river[j][1] - z))
        x, zz = river[i]
        yakatabune(x - 0.4, zz, heading(river, i) + math.pi)
    for k in range(9):
        z = -2 + k * 6.0
        i = min(range(len(river)), key=lambda j: abs(river[j][1] - z))
        x = river[i][0] - RIVER_W - 7.0
        if free(x, z, 1.0, 1.5):
            goza(x, z, facing(1, 0) + random.uniform(-0.2, 0.2))
            OCC.append((x, z, 1.0))

    # ---------------- The far bank upstream of the bridge: a line of lanterns strung along the water, mats on the
    # grass to watch the fireworks from below the hill.
    far = [(x, z) for x, z, nx, nz in bank_line(1, 0.5) if -46 < z < -16]
    if far and far[0][0] < river[0][0]:
        far = [(x, z) for x, z, nx, nz in bank_line(-1, 0.5) if -46 < z < -16]
    poles2 = []
    for x, z in far[::7]:
        px, pz = x + 1.4, z
        if free(px, pz, 0.3, 1.0):
            poles2.append((px, pz, pole(px, pz, 2.8)))
            OCC.append((px, pz, 0.4))
    for a_, b_ in zip(poles2, poles2[1:]):
        if math.hypot(a_[0] - b_[0], a_[1] - b_[1]) < 6:
            lamp_string(a_[:2], b_[:2], a_[2], b_[2], gap=0.8, sag=0.35)
    for k in range(12):
        x, z = random.uniform(46, 56), random.uniform(-46, -20)
        if free(x, z, 1.0, 2.2):
            goza(x, z, random.uniform(-0.4, 0.4))
            OCC.append((x, z, 1.1))

    # ---------------- The riddle lanterns: up the path from the bridge, lantern stands both sides.
    i_a, i_b = ri(bx + 5.5, bz - 0.5), ri(60, -28)
    for k, i in enumerate(range(i_a, i_b, 7)):
        x0, z0 = road[i]
        hd2, nx, nz = across(i)
        for side in (1, -1):
            andon_lamp(x0 + nx * side * 1.75, z0 + nz * side * 1.75, 1.0)
        if k % 3 == 1:
            for side in (1, -1):
                tx, tz = x0 + nx * side * 3.6, z0 + nz * side * 3.6
                if free(tx, tz, 0.5, 2.5):
                    pole(tx, tz, 2.8)
                    hang(tx, tz, height(tx, tz) + 2.6, "lamp_white", 1.2)
                    OCC.append((tx, tz, 0.5))
    for x0, z0 in road[i_a:i_b:4]:
        OCC.append((x0, z0, 2.1))
    rx, rz, rth = beside("Riddle lanterns", 4.2, -1)
    if free(rx, rz, 1.2, 2.0):
        notice_board(rx, rz, rth, w=2.2, kind="days")
        OCC.append((rx, rz, 1.3))

    # ---------------- Fireworks Hill: mats spread out over the top to watch from, benches, a stall, lanterns, and
    # the launch racks behind on the far slope.
    hz_ = ZONE_BY_ID["hill"]["at"]
    for k in range(18):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(3.0, 9.0)
        x, z = hz_[0] + math.cos(a) * rr, hz_[1] + 4 + math.sin(a) * rr * 0.8
        if free(x, z, 1.1, 2.4):
            goza(x, z, random.uniform(-0.3, 0.3))
            OCC.append((x, z, 1.2))
    for k in range(5):
        x, z, th = beside("Fireworks hill", 3.2 + k * 0.01, 1 if k % 2 else -1)
        x, z = local(x, z, th, -4 + k * 2.0, 0)
        if free(x, z, 0.9, 2.0):
            box("bench", "wood", (1.6, 0.45, 0.42), (x, z, height(x, z) + 0.21), th)
            OCC.append((x, z, 0.9))
    sx, sz, sth = beside("Fireworks hill", 2.6, 1)
    sx, sz = local(sx, sz, sth, 4.0, 0)
    if free(sx, sz, 0.9, 1.4):
        fest_stall(sx, sz, sth, "kakigori")
        OCC.append((sx, sz, 1.2))
    # a viewing deck on the top, facing the fireworks, a ring of lantern poles strung round the top, more mats
    hx_, hz2 = hz_[0] - 1.0, hz_[1] - 4.5
    if True:
        hy = height(hx_, hz2)
        box("deck", "wood", (6.0, 3.6, 0.25), (hx_, hz2, hy + 0.9), 0.0, bevel=0.02)
        for lx in (-2.8, 0, 2.8):
            for lf in (-1.6, 1.6):
                box("deck_leg", "timber", (0.16, 0.16, 1.0), (hx_ + lx, hz2 + lf, hy + 0.4), 0.0)
        for lf in (-1.75,):
            box("deck_rail", "torii", (6.0, 0.08, 0.08), (hx_, hz2 + lf, hy + 1.85), 0.0)
        for lx in (-3.0, 3.0):
            box("deck_rail", "torii", (0.08, 3.6, 0.08), (hx_ + lx, hz2, hy + 1.85), 0.0)
        for k in range(7):
            box("deck_post", "torii", (0.08, 0.08, 0.95), (hx_ - 3.0 + k, hz2 - 1.75, hy + 1.4), 0.0)
        for k in range(3):
            box("deck_step", "wood", (1.2, 0.4, 0.12), (hx_, hz2 + 2.0 + k * 0.4, hy + 0.75 - k * 0.3), 0.0)
        for k in range(4):
            box("deck_mat", "goza", (1.3, 1.1, 0.03), (hx_ - 2.2 + k * 1.45, hz2 - 0.2, hy + 1.04), 0.0)
        OCC.append((hx_, hz2, 3.6))
    ring2 = []
    for k in range(14):
        a = k / 14 * 2 * math.pi
        x, z = hz_[0] + math.cos(a) * 11.0, hz_[1] + 1 + math.sin(a) * 9.5
        if dist_to(road, x, z) < 2.4 or water_dist(x, z) < RIVER_W + 1 or any(math.hypot(x - ox, z - oz) < orr * 0.7 for ox, oz, orr in OCC):
            ring2.append(None)
            continue
        ring2.append((x, z, pole(x, z, 3.0)))
        OCC.append((x, z, 0.4))
    for a_, b_ in zip(ring2, ring2[1:] + ring2[:1]):
        if a_ and b_ and math.hypot(a_[0] - b_[0], a_[1] - b_[1]) < 7:
            lamp_string(a_[:2], b_[:2], a_[2], b_[2], gap=0.8, sag=0.4, keys=("chochin", "lamp_white", "lamp_yellow"))
    for k in range(40):
        a, rr = random.uniform(0, 2 * math.pi), random.uniform(4.0, 12.0)
        x, z = hz_[0] + math.cos(a) * rr, hz_[1] + math.sin(a) * rr * 0.85
        if free(x, z, 0.9, 2.0):
            goza(x, z, random.uniform(-0.4, 0.4))
            OCC.append((x, z, 1.0))
    for k in range(6):
        a = math.pi * 0.15 + k * 0.32
        x, z = hz_[0] + math.cos(a) * 7.0, hz_[1] + math.sin(a) * 6.0
        if free(x, z, 0.9, 2.0):
            nodate(x, z, random.uniform(0, 6.28))
            OCC.append((x, z, 1.2))
    launch_racks(hz_[0] + 1.0, hz_[1] - 13.0, 0.1)
    OCC.append((hz_[0] + 1.0, hz_[1] - 13.0, 5.0))
    for i in range(ri(*place_at("Fireworks hill")) - 60, min(len(road) - 1, ri(*place_at("Fireworks hill")) + 140), 22):
        x0, z0 = road[i]
        hd2, nx, nz = across(i)
        tx, tz = x0 + nx * 2.2, z0 + nz * 2.2
        if free(tx, tz, 0.3, 1.6):
            pole(tx, tz, 2.6)
            hang(tx, tz, height(tx, tz) + 2.4, "chochin", 1.2)
            OCC.append((tx, tz, 0.4))

    # ---------------- The road down from the hill round the bend: stalls both sides under strings of lanterns, a
    # tea house with red benches and parasols, and people's mats on the grass inside the bend.
    street_of_stalls(ri(66, -26.6), ri(55.5, 8), ("takoyaki", "kakigori", "apple", "yoyo", "cotton", "shooting"), gap=2.8,
                     houses=(), slabs=False)
    cx_, cz_, cth = 56.0, -6.0, facing(1, 0.1)
    if free(cx_, cz_, 1.6, 2.0):
        chaya(cx_, cz_, cth)
        hang(*local(cx_, cz_, cth, 0, 1.6), height(cx_, cz_) + 1.6, "chochin", 1.3)
        OCC.append((cx_, cz_, 3.0))

    # ---------------- The festival's end: steps down into the river where the floating lanterns are set on the
    # water, the stall that hands them out, and the lanterns drifting away downstream; a lantern boat at the jetty.
    ei = ri(*place_at("Festival's end"))
    bi = min(range(len(river)), key=lambda j: math.hypot(river[j][0] - road[ei][0], river[j][1] - road[ei][1]))
    rx_, rz_ = river[bi]
    rhd = heading(river, bi)
    nx, nz = -math.sin(rhd), math.cos(rhd)  # (towards the near bank is +n here: check the side)
    side = 1 if (road[ei][0] - rx_) * nx + (road[ei][1] - rz_) * nz > 0 else -1
    gx, gz = rx_ + nx * side * (RIVER_W + 0.6), rz_ + nz * side * (RIVER_W + 0.6)
    gangi(gx, gz, facing(-nx * side, -nz * side), w=5.0, steps=5)
    OCC.append((gx, gz, 2.6))
    fx_, fz_, fth = beside("Festival's end", 2.6, -1)
    if math.hypot(fx_ - gx, fz_ - gz) < 2.5:
        fx_, fz_, fth = beside("Festival's end", 2.6, 1)
    fsx, fsz = local(fx_, fz_, fth, 2.6, 0)
    if free(fsx, fsz, 0.9, 1.4):
        float_stall(fsx, fsz, fth)
        OCC.append((fsx, fsz, 1.2))
    for k in range(120):  # the lanterns on the water, thick by the steps and thinning out downstream
        f = random.random() ** 1.6
        j = min(len(river) - 1, bi + int(f * (len(river) - bi - 1)))
        x, z = river[j]
        if not (Z0 + 1 < z < Z1 - 6):
            continue
        hdj = heading(river, j)
        o = random.uniform(-RIVER_W + 0.5, RIVER_W - 0.5)
        toro_float(x - math.sin(hdj) * o, z + math.cos(hdj) * o, random.uniform(0.9, 1.15), y=WATER_LEVEL)
    for k in range(30):  # and some upstream of the bridge, drifting down from the shrine's side
        j = random.randrange(0, max(1, bi - 10))
        x, z = river[j]
        if not (bz + 4 < z < rz_ - 4) or abs(z - bz) < 6:
            continue
        o = random.uniform(-RIVER_W + 0.5, RIVER_W - 0.5)
        toro_float(x + o, z, 1.0, y=WATER_LEVEL)
    jx, jz = rx_ + nx * side * (RIVER_W - 0.2), rz_ + nz * side * (RIVER_W - 0.2) + 9.0
    yakatabune(jx - nx * side * 1.6, jz, rhd)
    for k in range(6):
        x, z, th = beside("Festival's end", 4.0 + (k % 2) * 3.0, -side if k < 3 else side)
        x, z = local(x, z, th, -6 + k * 2.5, 0)
        if free(x, z, 0.6, 2.0) and water_dist(x, z) > RIVER_W + 1.5:
            toro(x, z, 1.1)
            OCC.append((x, z, 0.6))
    # houses and willows along the way out, and stalls still open
    i_end = ri(*L["exit"]["at"])
    street_of_stalls(ri(57, 23), i_end - 20, ("yakisoba", "cotton", "kakigori"), gap=3.6, houses=(5.6, 9.4), slabs=False)

    # ---------------- Spectators on the lower slopes of the hill, inside the bend of the road down.
    for k in range(14):
        x, z = random.uniform(48, 64), random.uniform(-10, 8)
        if free(x, z, 1.1, 2.6) and water_dist(x, z) > RIVER_W + 3:
            (goza if k % 3 else bench_)(x, z, random.uniform(-0.3, 0.3))
            OCC.append((x, z, 1.2))

    # ---------------- Willows along the river, the woods round it all, and trees in what open ground is left.
    for k, (x, z) in enumerate(river[::9]):
        hdk = heading(river, k * 9)
        for side2 in (-1, 1):
            wx, wz = x - math.sin(hdk) * side2 * (RIVER_W + 2.4), z + math.cos(hdk) * side2 * (RIVER_W + 2.4)
            if Z0 + 12 < wz < Z1 - 12 and free(wx, wz, 1.0, 2.8):
                willow(wx, wz, random.uniform(0.95, 1.15))
                OCC.append((wx, wz, 1.4))
    rim_woods([cedar, pine, cedar, maple, bamboo, cedar], back=(1.3, 2.0))
    scatter("pagoda", [cedar, pine, maple, bamboo], 22, r=1.0, s=(1.0, 1.5))
    scatter("hill", [pine, bush, pine], 12, r=1.0)
    scatter("paddies", [bush, persimmon], 4, r=1.0)
    for _ in range(140):
        x, z = random.uniform(X0 + 8, X1 - 8), random.uniform(Z0 + 8, Z1 - 8)
        zone, w = zone_at(x, z)
        if (zone in ("street", "plaza", "gate", "lanes", "promenade") and w > 0.3) or not free(x, z, 1.0, 2.9):
            continue
        r_ = random.random()
        (pine if r_ < 0.3 else maple if r_ < 0.55 else cherry if r_ < 0.65 else bush)(x, z, random.uniform(0.9, 1.25))
        OCC.append((x, z, 1.0))
    for _ in range(10):
        x, z = random.uniform(X0 + 12, X1 - 12), random.uniform(Z0 + 12, Z1 - 12)
        if zone_at(x, z)[0] in ("pagoda", "shrine", "hill") and free(x, z, 2.0, 3):
            bamboo_grove(x, z)
            OCC.append((x, z, 2.2))


def bench_(x, z, th):
    box("bench", "wood", (1.6, 0.45, 0.42), (x, z, height(x, z) + 0.21), th)
    box("bench_felt", "felt", (1.62, 0.47, 0.04), (x, z, height(x, z) + 0.44), th)
